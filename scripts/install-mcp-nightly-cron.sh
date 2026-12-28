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

ALERT_LINE=""
[[ -z "${WATCHDOG_ALERT_EMAIL:-}" ]] || ALERT_LINE="WATCHDOG_ALERT_EMAIL=${WATCHDOG_ALERT_EMAIL} "
CRON_ENTRY="20 2 * * * ${ALERT_LINE}NODE_BIN=${NODE_BIN} bash ${PROJECT_ROOT}/scripts/run-mcp-nightly.sh >> ${STATE_DIR}/cron.log 2>&1 ${MARKER}"

existing="$(crontab -l 2>/dev/null || true)"
filtered="$(printf '%s\n' "${existing}" | grep -v 'influzer-mcp-nightly' || true)"
{
  printf '%s\n' "${filtered}"
  printf '%s\n' "${CRON_ENTRY}"
} | sed '/^$/N;/^\n$/D' | crontab -

echo "==> Nightly MCP cron installed"
crontab -l | grep 'influzer-mcp-nightly' || true
echo "    logs: ${STATE_DIR}"
