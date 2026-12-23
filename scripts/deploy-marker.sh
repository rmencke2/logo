# Sourced by deploy.sh and watchdog-health.sh. While a deploy has the app stopped, the watchdog must not start it on
# half-installed packages. The marker holds the deploy's process id and start time, and counts only while that process is
# alive and younger than the limit, so a deploy that dies or hangs cannot switch the watchdog off.
DEPLOY_MARKER="${WATCHDOG_STATE_DIR:-${PROJECT_ROOT}/logs/watchdog}/deploying"
DEPLOY_MARKER_MAX_S="${DEPLOY_MARKER_MAX_S:-1500}"

deploy_marker_begin() {
  mkdir -p "$(dirname "${DEPLOY_MARKER}")"
  echo "$$ $(date +%s)" > "${DEPLOY_MARKER}"
  trap 'rm -f "${DEPLOY_MARKER}"' EXIT
}

deploy_in_progress() {
  local pid started
  [[ -f "${DEPLOY_MARKER}" ]] || return 1
  read -r pid started < "${DEPLOY_MARKER}" || return 1
  [[ "${pid}" =~ ^[0-9]+$ && "${started}" =~ ^[0-9]+$ ]] || return 1
  (( $(date +%s) - started < DEPLOY_MARKER_MAX_S )) || return 1
  kill -0 "${pid}" 2>/dev/null
}
