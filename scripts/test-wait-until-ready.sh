#!/usr/bin/env bash
# A deploy waits for pages, not only for the health check, and says how long they took. Uses a stand-in for curl.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
T="$(mktemp -d "${TMPDIR:-/tmp}/ready-test.XXXXXX")"
trap 'rm -rf "${T}"' EXIT
mkdir "${T}/bin"
# /healthz answers HEALTH. /readyz answers 503 for the first BUSY calls, then READY.
cat > "${T}/bin/curl" <<'C'
#!/usr/bin/env bash
case "$*" in
  */healthz) printf "${HEALTH}" ;;
  */readyz) echo x >> "${T}/asked"; if (( $(wc -l < "${T}/asked") <= BUSY )); then printf 503; else printf "${READY}"; fi ;;
esac
[[ "${HEALTH}" != 000 ]] || exit 7
C
chmod +x "${T}/bin/curl"
export T PATH="${T}/bin:${PATH}" READY_POLL_S=0.05
fail() { echo "FAILED: $1"; cat "${T}/out"; exit 1; }
wait_for() { rm -f "${T}/asked"; HEALTH=$1 BUSY=$2 READY=$3 READY_TIMEOUT_S=$4 bash "${ROOT}/scripts/wait-until-ready.sh" http://127.0.0.1:1 > "${T}/out" 2>&1; }
said() { grep -q -- "$1" "${T}/out"; }

wait_for 200 3 200 20 && [[ "$(wc -l < "${T}/asked" | tr -d ' ')" == 4 ]] && said 'the app is up after' && said 'Visitors waited about' || fail "waits for pages"
wait_for 200 0 404 20 && said 'no /readyz' || fail "an older version"
if wait_for 200 9999 200 1; then fail "pages never answer"; fi; said 'pages still wait after 1s' || fail "pages never answer"
if wait_for 000 9999 000 1; then fail "app is down"; fi; said '/healthz did not return 200' || fail "app is down"
echo "wait until ready: ok"
