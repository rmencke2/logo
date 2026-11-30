#!/usr/bin/env bash
#
# Monday hourly cron. scripts/post-mcp-weekly-x.js posts only at 09:00 Europe/Rome.
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
MARKER="# influzer-weekly-x"
LOG_DIR="${PROJECT_ROOT}/logs"
LOG_FILE="${LOG_DIR}/weekly-x.log"
NODE_BIN="$(command -v node || true)"

if [[ -z "${NODE_BIN}" ]]; then
  echo "WARN: node not on PATH; weekly X cron not installed"
  exit 0
fi

mkdir -p "${LOG_DIR}"
chmod +x "${PROJECT_ROOT}/scripts/post-mcp-weekly-x.js" 2>/dev/null || true

CRON_ENTRY="0 * * * 1 cd ${PROJECT_ROOT} && ${NODE_BIN} scripts/post-mcp-weekly-x.js --send >> ${LOG_FILE} 2>&1 ${MARKER}"

existing="$(crontab -l 2>/dev/null || true)"
filtered="$(printf '%s\n' "${existing}" | grep -v 'influzer-weekly-x' || true)"
{
  printf '%s\n' "${filtered}"
  printf '%s\n' "${CRON_ENTRY}"
} | sed '/^$/N;/^\n$/D' | crontab -

echo "==> Weekly X cron installed"
crontab -l | grep 'influzer-weekly-x' || true
echo "    log: ${LOG_FILE}"
