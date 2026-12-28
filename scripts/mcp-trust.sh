#!/usr/bin/env bash
#
# Trust tiers on the server: the daily checks behind them, and the switch.
# Plan and what to expect: docs/MCP_TRUST_ROLLOUT.md
#
#   scripts/mcp-trust.sh status   changes nothing
#   scripts/mcp-trust.sh start    run the checks every day (07:00 server time). Visitors see no difference
#   scripts/mcp-trust.sh stop     no more daily checks
#   scripts/mcp-trust.sh run      the checks once, now
#   scripts/mcp-trust.sh on       show the tiers. Refuses while it is too early; --force skips that
#   scripts/mcp-trust.sh off      hide them again
#
set -euo pipefail
export PATH="/opt/bitnami/node/bin:/usr/local/bin:/usr/bin:/bin:${PATH:-}"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT}"
MARKER="# influzer-mcp-trust"
LOG="logs/mcp-trust.log"
APP="${PM2_APP_NAME:-logo-generator}"
PROJECT_ROOT="${ROOT}"
source scripts/deploy-marker.sh
die() { echo "ERROR: $1" >&2; exit 1; }

# Stops when the list cannot be read or filtered: writing it back would delete the other jobs.
write_cron() {
  local jobs kept="" code=0
  if ! jobs="$(crontab -l 2>&1)"; then
    [[ "${jobs}" == *"no crontab"* ]] || die "Cannot read the crontab, so nothing changed"
    jobs=""
  fi
  if [[ -n "${jobs}" ]]; then kept="$(grep -avF "${MARKER}" <<<"${jobs}")" || code=$?; fi
  (( code < 2 )) || die "Cannot filter the crontab, so nothing changed"
  if [[ -n "$1" ]]; then kept+="${kept:+$'\n'}$1"; fi
  printf '%s' "${kept:+${kept}$'\n'}" | crontab -
}

run_checks() {
  mkdir -p logs
  # The log is for the last weeks only.
  if [[ -f "${LOG}" ]] && (( $(wc -c < "${LOG}") > 5000000 )); then mv "${LOG}" "${LOG}.old"; fi
  {
    echo "== $(date -u +%Y-%m-%dT%H:%M:%SZ)"
    # After a failed copy the checks still run, on the copy from before.
    nice -n 15 node scripts/sync-mcp-registry.js || echo "WARNING: the registry copy failed. The checks used the copy from before"
    nice -n 15 node scripts/enrich-mcp-trust.js
  } >> "${LOG}" 2>&1
}

set_flags() { node scripts/mcp-trust-env.js "$1" .env || die "Nothing was restarted"; }

# Restarts, then asks the site for a listing until the tiers are really there (on) or gone (off). An answer from
# /healthz is not enough: it comes before the app has loaded, and a failed restart leaves the old app answering.
restart_and_see() {
  deploy_marker_begin # so that the watchdog does not restart it as well
  pm2 restart "${APP}" >/dev/null || return 1
  local tries=0 body
  while (( ++tries <= 45 )); do
    body="$(curl -s --max-time 20 "http://127.0.0.1:${PORT:-4000}/api/mcp/server/stripe" 2>/dev/null || true)"
    if [[ "${body}" == *'"slug":"stripe"'* ]]; then
      if [[ "${body}" == *'"trust":{'* ]]; then [[ "$1" != on ]] || return 0; else [[ "$1" != off ]] || return 0; fi
    fi
    sleep "${MCP_TRUST_POLL_S:-2}"
  done
  return 1
}

no_deploy_running() { ! deploy_in_progress || die "A deploy is running. Nothing changed. Try again when it is done"; }

case "${1:-status}" in
  status)
    if crontab -l 2>/dev/null | grep -q "${MARKER}"; then echo "Daily checks: on"; else echo "Daily checks: off"; fi
    if grep -qE '^MCP_TRUST_LAYER=1$' .env 2>/dev/null; then echo "Tiers on the site: on"; else echo "Tiers on the site: off"; fi
    if grep -qE '^MCP_INTEL_GITHUB_TOKEN=.+' .env 2>/dev/null; then echo "GitHub token: set"; else echo "GitHub token: missing (only 60 GitHub calls an hour)"; fi
    node scripts/mcp-trust-report.js
    ;;
  start)
    write_cron "0 7 * * * ${ROOT}/scripts/mcp-trust.sh run ${MARKER}"
    echo "The checks run every day at 07:00 server time (it is now $(date '+%H:%M %Z')). Log: ${ROOT}/${LOG}"
    ;;
  stop)
    write_cron ""
    echo "No more daily checks. After 7 days without them the site hides the tiers by itself."
    ;;
  run)
    run_checks || die "The checks failed. See ${ROOT}/${LOG}"
    # Only this run: everything after the last "== " line.
    if awk '/^== /{bad=0} /^WARNING: the registry copy/{bad=1} END{exit !bad}' "${LOG}"; then echo "WARNING: the registry copy failed. The checks used the copy from before."; fi
    echo "Done. Log: ${ROOT}/${LOG}"
    ;;
  on)
    [[ "${2:-}" == --force ]] || node scripts/mcp-trust-report.js --check || die "Nothing changed. To turn them on anyway: scripts/mcp-trust.sh on --force"
    crontab -l 2>/dev/null | grep -qF "${MARKER}" || die "The daily checks are off, so the tiers would disappear after 7 days. First: scripts/mcp-trust.sh start"
    no_deploy_running
    set_flags on
    if ! restart_and_see on; then
      set_flags off
      restart_and_see off || die "The switches are off again, but the restart failed or the site does not answer. Look at: pm2 logs ${APP}"
      die "The tiers did not appear. They are off again and the site works"
    fi
    echo "Trust tiers are on. To hide them: scripts/mcp-trust.sh off"
    ;;
  off)
    no_deploy_running
    set_flags off
    restart_and_see off || die "The switches in .env are off, but the restart failed or the site still shows the tiers. Look at: pm2 logs ${APP}"
    echo "Trust tiers are off."
    ;;
  *) die "Unknown command: $1 (status, start, stop, run, on, off)" ;;
esac
