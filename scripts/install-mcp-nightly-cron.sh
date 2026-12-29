#!/usr/bin/env bash
#
# Install (or refresh) the nightly cron for run-mcp-nightly.sh: 02:20 server time (UTC), hours before the
# catalog sync of 06:15 restarts the app.
#
# Remove it: crontab -l | grep -v influzer-mcp-nightly | crontab -
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
STATE_DIR="${MCP_NIGHTLY_DIR:-${PROJECT_ROOT}/logs/mcp-nightly}"
MARKER="# influzer-mcp-nightly"
NODE_BIN="$(command -v node || true)"

if [[ -z "${NODE_BIN}" ]]; then
  echo "WARN: node not on PATH; nightly MCP cron not installed"
  exit 0
fi

mkdir -p "${STATE_DIR}"
# The warning about nights that did not work counts from here.
[[ -f "${STATE_DIR}/last_ok" ]] || date +%s > "${STATE_DIR}/last_ok"

# Stops when the list cannot be read or filtered: writing it back would delete the other jobs.
if ! jobs="$(crontab -l 2>/dev/null)"; then
  [[ "$(crontab -l 2>&1 || true)" == *"no crontab"* ]] || { echo "ERROR: cannot read the crontab, so nothing changed"; exit 1; }
  jobs=""
fi

# Installed again by hand, without an address: keep the one it has. Without it no problem is mailed.
ALERT_EMAIL="${WATCHDOG_ALERT_EMAIL:-$(sed -nE 's/^[^#].*WATCHDOG_ALERT_EMAIL=([^ ]+) .*# influzer-mcp-nightly$/\1/p' <<<"${jobs}" | tail -n 1)}"
[[ -n "${ALERT_EMAIL}" ]] || echo "WARN: no WATCHDOG_ALERT_EMAIL, so problems are only in the log"
ALERT_LINE=""
[[ -z "${ALERT_EMAIL}" ]] || ALERT_LINE="WATCHDOG_ALERT_EMAIL=${ALERT_EMAIL} "
CRON_ENTRY="20 2 * * * ${ALERT_LINE}NODE_BIN=${NODE_BIN} bash ${PROJECT_ROOT}/scripts/run-mcp-nightly.sh >> ${STATE_DIR}/cron.log 2>&1 ${MARKER}"

kept=""; code=0
# influzer-mcp-trust: the marker of an earlier job for the same checks, replaced by this one.
if [[ -n "${jobs}" ]]; then kept="$(grep -av -e 'influzer-mcp-nightly' -e '# influzer-mcp-trust$' <<<"${jobs}")" || code=$?; fi
(( code < 2 )) || { echo "ERROR: cannot filter the crontab, so nothing changed"; exit 1; }
printf '%s\n' "${kept:+${kept}$'\n'}${CRON_ENTRY}" | crontab -

echo "==> Nightly MCP cron installed"
crontab -l | grep 'influzer-mcp-nightly' || true
echo "    logs: ${STATE_DIR}"
