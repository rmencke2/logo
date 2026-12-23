#!/usr/bin/env bash
#
# Local liveness watchdog for logo-generator.
# If /healthz does not return 200 within TIMEOUT, restart PM2 after
# CONSECUTIVE_FAILS failures (avoids flapping on single blips).
#
# Install (on the server):
#   ./scripts/install-watchdog.sh
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${PROJECT_ROOT}"

# Cron has a minimal PATH — ensure Bitnami node/pm2 and common bins are visible.
export PATH="/opt/bitnami/node/bin:/usr/local/bin:/usr/bin:/bin:${PATH:-}"

PORT="${PORT:-4000}"
PM2_APP_NAME="${PM2_APP_NAME:-logo-generator}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:${PORT}/healthz}"
TIMEOUT_S="${WATCHDOG_TIMEOUT_S:-5}"
CONSECUTIVE_FAILS="${WATCHDOG_CONSECUTIVE_FAILS:-2}"
COOLDOWN_S="${WATCHDOG_COOLDOWN_S:-120}"
STATE_DIR="${WATCHDOG_STATE_DIR:-${PROJECT_ROOT}/logs/watchdog}"
LOG_FILE="${WATCHDOG_LOG:-${STATE_DIR}/watchdog.log}"
FAIL_FILE="${STATE_DIR}/fail_count"
COOLDOWN_FILE="${STATE_DIR}/last_restart"
ALERT_EMAIL="${WATCHDOG_ALERT_EMAIL:-}"

# Resolve pm2 once so later calls don't depend on interactive shell PATH.
PM2_BIN="${PM2_BIN:-$(command -v pm2 || true)}"
if [[ -z "${PM2_BIN}" && -x /opt/bitnami/node/bin/pm2 ]]; then
  PM2_BIN=/opt/bitnami/node/bin/pm2
fi
if [[ -z "${PM2_BIN}" ]]; then
  echo "[watchdog] ERROR: pm2 not found in PATH=${PATH}" >&2
  exit 1
fi

mkdir -p "${STATE_DIR}"

log() {
  local msg="[$(date -u +%Y-%m-%dT%H:%M:%SZ)] $*"
  echo "${msg}" | tee -a "${LOG_FILE}" >/dev/null
}

read_fail_count() {
  if [[ -f "${FAIL_FILE}" ]]; then
    cat "${FAIL_FILE}"
  else
    echo 0
  fi
}

write_fail_count() {
  echo "$1" > "${FAIL_FILE}"
}

in_cooldown() {
  if [[ ! -f "${COOLDOWN_FILE}" ]]; then
    return 1
  fi
  local last now
  last="$(cat "${COOLDOWN_FILE}")"
  now="$(date +%s)"
  if (( now - last < COOLDOWN_S )); then
    return 0
  fi
  return 1
}

mark_restart() {
  date +%s > "${COOLDOWN_FILE}"
}

send_alert() {
  local subject="$1"
  local body="$2"
  if [[ -z "${ALERT_EMAIL}" ]]; then
    return 0
  fi
  if command -v mail >/dev/null 2>&1; then
    printf '%s\n' "${body}" | mail -s "${subject}" "${ALERT_EMAIL}" || true
  fi
  # Optional Resend via local helper (best-effort; never fail the watchdog)
  if [[ -x "${SCRIPT_DIR}/watchdog-alert-email.js" ]]; then
    node "${SCRIPT_DIR}/watchdog-alert-email.js" "${ALERT_EMAIL}" "${subject}" "${body}" >/dev/null 2>&1 || true
  fi
}

# Skip while a deploy has the app stopped on purpose (see deploy-marker.sh)
source "${SCRIPT_DIR}/deploy-marker.sh"
if deploy_in_progress; then
  write_fail_count 0
  exit 0
fi

# Skip while cooling down after a restart (app may still be booting)
if in_cooldown; then
  exit 0
fi

# If PM2 says the process is stopped/errored, count as failure.
# Note: env must be on `node`, not only on `pm2` (pipes don't inherit VAR= for the RHS).
NODE_BIN="$(command -v node || true)"
if [[ -z "${NODE_BIN}" && -x /opt/bitnami/node/bin/node ]]; then
  NODE_BIN=/opt/bitnami/node/bin/node
fi
pm2_status="$(
  "${PM2_BIN}" jlist 2>/dev/null | PM2_APP_NAME="${PM2_APP_NAME}" "${NODE_BIN}" -e '
    let raw = "";
    process.stdin.on("data", (d) => { raw += d; });
    process.stdin.on("end", () => {
      try {
        const list = JSON.parse(raw || "[]");
        const app = list.find((p) => p.name === process.env.PM2_APP_NAME);
        if (!app) return console.log("missing");
        console.log(app.pm2_env && app.pm2_env.status ? app.pm2_env.status : "unknown");
      } catch {
        console.log("unknown");
      }
    });
  ' 2>/dev/null || echo unknown
)"
pm2_status="$(printf '%s' "${pm2_status}" | tr -d '\r' | head -n 1)"

# Always probe healthz. Stale bodies from prior runs must not decide status alone.
: > "${STATE_DIR}/healthz.body"
http_code="000"
set +e
http_code="$(
  curl -sS -o "${STATE_DIR}/healthz.body" -w '%{http_code}' \
    --connect-timeout "${TIMEOUT_S}" \
    --max-time "${TIMEOUT_S}" \
    "${HEALTH_URL}" 2>/dev/null
)"
curl_rc=$?
set -e
if [[ -z "${http_code}" || "${curl_rc}" -ne 0 ]]; then
  http_code="000"
fi

# PM2 in a bad state counts as unhealthy even if a stale process still answers.
case "${pm2_status}" in
  errored|stopped|stopping|waiting\ restart|one-launch-status)
    log "PM2 unhealthy status=${pm2_status} — forcing fail"
    http_code="000"
    ;;
esac

# Trust a live /healthz 200 over a false pm2 "missing" (common when cron PATH lacks pm2).
if [[ "${http_code}" == "200" ]]; then
  write_fail_count 0
  exit 0
fi

fails="$(read_fail_count)"
fails=$((fails + 1))
write_fail_count "${fails}"
body="$(head -c 400 "${STATE_DIR}/healthz.body" 2>/dev/null || true)"
log "FAIL ${fails}/${CONSECUTIVE_FAILS} status=${http_code} pm2=${pm2_status} url=${HEALTH_URL} body=${body}"

if (( fails < CONSECUTIVE_FAILS )); then
  exit 0
fi

log "RESTART ${PM2_APP_NAME} after ${fails} consecutive health failures"
mark_restart
write_fail_count 0

if "${PM2_BIN}" describe "${PM2_APP_NAME}" >/dev/null 2>&1; then
  if [[ "${pm2_status}" == "stopped" || "${pm2_status}" == "missing" ]]; then
    "${PM2_BIN}" start "${PM2_APP_NAME}" || "${PM2_BIN}" start "${PROJECT_ROOT}/ecosystem.config.cjs"
  else
    "${PM2_BIN}" restart "${PM2_APP_NAME}" --update-env
  fi
else
  "${PM2_BIN}" start "${PROJECT_ROOT}/ecosystem.config.cjs"
fi
"${PM2_BIN}" save >/dev/null 2>&1 || true

send_alert \
  "[influzer] watchdog restarted ${PM2_APP_NAME}" \
  "Health check failed (${fails}x). http=${http_code} pm2=${pm2_status}
URL: ${HEALTH_URL}
Host: $(hostname)
Time: $(date -u +%Y-%m-%dT%H:%M:%SZ)
Body: ${body}"

log "RESTART complete"
exit 0
