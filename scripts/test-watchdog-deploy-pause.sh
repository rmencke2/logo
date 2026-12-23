#!/usr/bin/env bash
# The watchdog must leave the app alone during a deploy, and work normally otherwise. Uses a stand-in pm2 and a closed port.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
T="$(mktemp -d "${TMPDIR:-/tmp}/watchdog-test.XXXXXX")"
trap 'rm -rf "${T}"' EXIT
cat > "${T}/pm2" <<'P'
#!/usr/bin/env bash
echo "$*" >> "$(dirname "$0")/calls"
[[ "$1" == jlist ]] && echo '[{"name":"logo-generator","pm2_env":{"status":"stopped"}}]'
exit 0
P
chmod +x "${T}/pm2"
twice() { # two checks with the app stopped; prints how many times it was started
  rm -f "${T}/calls" "${T}/state/fail_count" "${T}/state/last_restart"
  for _ in 1 2; do PM2_BIN="${T}/pm2" WATCHDOG_STATE_DIR="${T}/state" WATCHDOG_LOG="${T}/log" WATCHDOG_ALERT_EMAIL= HEALTH_URL=http://127.0.0.1:9/ bash "${ROOT}/scripts/watchdog-health.sh"; done
  grep -c '^start ' "${T}/calls" 2>/dev/null || true
}
expect() { [[ "${2:-0}" == "$3" ]] || { echo "FAILED: $1 (started ${2:-0}, expected $3)"; exit 1; }; echo "ok: $1"; }
mkdir -p "${T}/state"; M="${T}/state/deploying"
expect "no deploy: a stopped app is started" "$(twice)" 1
echo "$$ $(date +%s)" > "${M}"; expect "deploy running: left alone" "$(twice)" 0
echo "$$ $(( $(date +%s) - 1600 ))" > "${M}"; expect "deploy hanging too long: started" "$(twice)" 1
bash -c 'exit 0' & dead=$!; wait "${dead}"
echo "${dead} $(date +%s)" > "${M}"; expect "deploy died: started" "$(twice)" 1
echo "garbage" > "${M}"; expect "unreadable marker: started" "$(twice)" 1
rm -f "${M}"
begin() { WATCHDOG_STATE_DIR="${T}/state" PROJECT_ROOT="${T}" bash -c "source '${ROOT}/scripts/deploy-marker.sh'; deploy_marker_begin; deploy_in_progress && echo paused; exit $1" || true; }
[[ "$(begin 1)" == paused && ! -e "${M}" ]] || { echo 'FAILED: a failed deploy must clear its marker'; exit 1; }
echo "ok: a failed deploy clears its marker"
