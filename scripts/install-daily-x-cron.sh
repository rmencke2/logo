#!/usr/bin/env bash
#
# Hourly cron. scripts/post-mcp-daily-x.js posts only at 15:00 Europe/Rome.
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
MARKER="# influzer-daily-x"
LOG_DIR="${PROJECT_ROOT}/logs"
LOG_FILE="${LOG_DIR}/daily-x.log"
NODE_BIN="$(command -v node || true)"

if [[ -z "${NODE_BIN}" ]]; then
  echo "WARN: node not on PATH; daily X cron not installed"
  exit 0
fi

mkdir -p "${LOG_DIR}"
chmod +x "${PROJECT_ROOT}/scripts/post-mcp-daily-x.js" 2>/dev/null || true

CRON_ENTRY="0 * * * * cd ${PROJECT_ROOT} && ${NODE_BIN} scripts/post-mcp-daily-x.js --send >> ${LOG_FILE} 2>&1 ${MARKER}"

existing="$(crontab -l 2>/dev/null || true)"
filtered="$(printf '%s\n' "${existing}" | grep -v 'influzer-daily-x' || true)"
{
  printf '%s\n' "${filtered}"
  printf '%s\n' "${CRON_ENTRY}"
} | sed '/^$/N;/^\n$/D' | crontab -

echo "==> Daily X cron installed"
crontab -l | grep 'influzer-daily-x' || true
echo "    log: ${LOG_FILE}"
