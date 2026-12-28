#!/usr/bin/env bash
#
# Waits until the app at the given address serves pages, and says how long that took.
# /healthz is not enough: it answers while the directory is still loading and every page waits.
#
#   ./scripts/wait-until-ready.sh http://127.0.0.1:4000
#
set -euo pipefail
BASE="${1:?address needed}"
LIMIT_S="${READY_TIMEOUT_S:-180}"
POLL_S="${READY_POLL_S:-1}"

code_of() { curl -s -o /dev/null -w '%{http_code}' --connect-timeout 3 --max-time 10 "${BASE}$1" 2>/dev/null || true; }

started=${SECONDS} alive=""
while (( SECONDS - started < LIMIT_S )); do
  if [[ -z "${alive}" && "$(code_of /healthz)" == 200 ]]; then
    alive=$((SECONDS - started))
    echo "    the app is up after ${alive}s, pages wait while it loads the directory"
  fi
  case "$(code_of /readyz)" in
    200) echo "    pages answer. Visitors waited about $((SECONDS - started))s after the restart"; exit 0 ;;
    404) echo "    pages answer (this version has no /readyz)"; exit 0 ;;
  esac
  sleep "${POLL_S}"
done
if [[ -n "${alive}" ]]; then
  echo "ERROR: the app is up, but pages still wait after ${LIMIT_S}s"
else
  echo "ERROR: /healthz did not return 200 within ${LIMIT_S}s"
fi
exit 1
