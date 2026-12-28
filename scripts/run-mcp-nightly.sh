#!/usr/bin/env bash
#
# Nightly server job: copy the changes in the Official MCP Registry, then run the trust checks.
# Installed by install-mcp-nightly-cron.sh. Changes no listing and restarts nothing.
#
# A problem is mailed to WATCHDOG_ALERT_EMAIL. host-health.sh warns when no night has worked for 3 days.
# GitHub token: MCP_INTEL_GITHUB_TOKEN in ~/.mcp-intel.env (MCP_INTEL_ENV_FILE).
#
set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="${MCP_NIGHTLY_ROOT:-$(cd "${SCRIPT_DIR}/.." && pwd)}"
cd "${PROJECT_ROOT}" || exit 1
export PATH="/opt/bitnami/node/bin:/usr/local/bin:/usr/bin:/bin:${PATH:-}"

STATE_DIR="${MCP_NIGHTLY_DIR:-${PROJECT_ROOT}/logs/mcp-nightly}"
NODE_BIN="${NODE_BIN:-node}"
ENV_FILE="${MCP_INTEL_ENV_FILE:-${HOME}/.mcp-intel.env}"
MIN_MEMORY_MB="${MCP_NIGHTLY_MIN_MB:-600}"
mkdir -p "${STATE_DIR}"

# One at a time. A second start is no problem to report.
if command -v flock >/dev/null 2>&1; then
  exec 9>"${STATE_DIR}/lock"
  flock -n 9 || { echo "Already running"; exit 0; }
fi

LOG="${STATE_DIR}/$(date -u +%Y-%m-%d).log"
find "${STATE_DIR}" -maxdepth 1 -name '20??-??-??.log' -mtime +30 -exec rm -f {} +
exec >>"${LOG}" 2>&1
echo "== $(date -u +%Y-%m-%dT%H:%M:%SZ) start"

problems=()
limit() { # limit <time> <command>: stops a command that hangs
  local time="$1"; shift
  if command -v timeout >/dev/null 2>&1; then timeout -k 30 "${time}" "$@"; else "$@"; fi
}
run() { # run <time> <script> [options]: the site comes first
  local time="$1"; shift
  limit "${time}" nice -n 19 "${NODE_BIN}" --max-old-space-size=384 "$@"
}

memory_mb="$(awk '/MemAvailable:/ {print int($2 / 1024)}' /proc/meminfo 2>/dev/null || true)"
memory_mb="${MCP_NIGHTLY_MEMORY_MB:-${memory_mb}}"
if [[ -n "${memory_mb}" ]] && (( memory_mb < MIN_MEMORY_MB )); then
  problems+=("Only ${memory_mb} MB of memory was available, so nothing ran")
else
  # Read, not run: a typing mistake in the file would make the shell print the token. Only the checks get it.
  unset MCP_INTEL_GITHUB_TOKEN
  token=""
  [[ ! -f "${ENV_FILE}" ]] || token="$(sed -nE "s/^[[:space:]]*(export[[:space:]]+)?MCP_INTEL_GITHUB_TOKEN=[[:space:]]*[\"']?([A-Za-z0-9_]+).*/\\2/p" "${ENV_FILE}" | tail -n 1)"
  [[ -n "${token}" ]] || problems+=("No GitHub token in ${ENV_FILE}, so few repositories were checked")

  # The daily check runs on GitHub and commits its results. The files here can be older, so read them from
  # main, without changing any file of the site.
  history="${STATE_DIR}/probe-history.json"
  if limit 5m git fetch --quiet origin main && git show FETCH_HEAD:data/mcp-probe-history.json > "${history}.tmp" && [[ -s "${history}.tmp" ]]; then
    mv "${history}.tmp" "${history}"
  else
    rm -f "${history}.tmp"
    problems+=("The results of the daily check could not be fetched")
  fi
  if [[ -s "${history}" ]]; then
    export MCP_PROBE_HISTORY_PATH="${history}"
    newest="$(grep -oE '"at":"[0-9]{4}-[0-9]{2}-[0-9]{2}' "${history}" | cut -c7- | sort | tail -n 1)"
    oldest_allowed="$(date -u -d '3 days ago' +%Y-%m-%d 2>/dev/null || date -u -v-3d +%Y-%m-%d)"
    [[ ! "${newest}" < "${oldest_allowed}" ]] || problems+=("The daily check on GitHub has no results after ${newest:-the start}")
  fi

  # On Sundays everything is read again: only a full copy shows which servers disappeared.
  mode=auto
  [[ "${MCP_NIGHTLY_WEEKDAY:-$(date -u +%u)}" != 7 ]] || mode=backfill
  echo "-- registry (${mode})"
  run 90m scripts/sync-mcp-registry.js --mode "${mode}" || problems+=("The registry copy failed (exit $?)")

  # Also after a failed copy: the last good copy is still there.
  echo "-- trust checks"
  checks="${STATE_DIR}/checks.tmp"
  MCP_INTEL_GITHUB_TOKEN="${token}" run 150m scripts/enrich-mcp-trust.js > "${checks}" 2>&1 || problems+=("The trust checks failed (exit $?)")
  cat "${checks}"
  ! grep -q 'fault on our side' "${checks}" || problems+=("Checks of server addresses stopped early, because our own network seemed to be at fault")
  # The run itself succeeds when a service refuses everything, for example after the token has expired.
  while read -r kind due done_count faults unsupported; do
    if (( due >= 10 && (done_count + unsupported) * 2 < due )); then
      problems+=("Most ${kind} checks did not work: ${due} due, ${done_count} done, ${faults} faults")
    fi
  done < <(sed -nE 's/^([a-z]+): ([0-9]+) due, ([0-9]+) checked, ([0-9]+) faults, ([0-9]+) not supported, .*/\1 \2 \3 \4 \5/p' "${checks}")
  rm -f "${checks}"
fi

if (( ${#problems[@]} == 0 )); then
  date +%s > "${STATE_DIR}/last_ok"
  echo "== $(date -u +%Y-%m-%dT%H:%M:%SZ) ok"
  exit 0
fi

printf 'PROBLEM: %s\n' "${problems[@]}"
echo "== $(date -u +%Y-%m-%dT%H:%M:%SZ) ended with ${#problems[@]} problem(s)"
if [[ -n "${WATCHDOG_ALERT_EMAIL:-}" ]]; then
  body="$(printf '%s\n' "${problems[@]}"; printf '\nThe website is not affected. Log on the server: %s\n\nLast lines:\n' "${LOG}"; tail -n 15 "${LOG}" | cut -c1-200)"
  "${NODE_BIN}" "${SCRIPT_DIR}/watchdog-alert-email.js" "${WATCHDOG_ALERT_EMAIL}" "[influzer] nightly MCP checks: ${#problems[@]} problem(s)" "${body}" || echo "The mail could not be sent"
fi
exit 1
