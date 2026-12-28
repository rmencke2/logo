#!/usr/bin/env bash
#
# The switch for the trust tiers, on the server. The checks behind them run every night: run-mcp-nightly.sh.
# Plan and what to expect: docs/MCP_TRUST_ROLLOUT.md
#
#   scripts/mcp-trust.sh status   changes nothing
#   scripts/mcp-trust.sh on       show the tiers. Refuses while it is too early; --force skips that
#   scripts/mcp-trust.sh off      hide them again
#
set -euo pipefail
export PATH="/opt/bitnami/node/bin:/usr/local/bin:/usr/bin:/bin:${PATH:-}"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "${ROOT}"
JOB="^[^#].*# influzer-mcp-nightly$" # not one that is switched off with a #
TOKEN_FILE="${MCP_INTEL_ENV_FILE:-${HOME}/.mcp-intel.env}"
APP="${PM2_APP_NAME:-logo-generator}"
PROJECT_ROOT="${ROOT}"
source scripts/deploy-marker.sh
die() { echo "ERROR: $1" >&2; exit 1; }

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
    if crontab -l 2>/dev/null | grep -q "${JOB}"; then echo "Nightly checks: on"; else echo "Nightly checks: off"; fi
    if grep -qE '^MCP_TRUST_LAYER=1$' .env 2>/dev/null; then echo "Tiers on the site: on"; else echo "Tiers on the site: off"; fi
    # The same pattern as in run-mcp-nightly.sh
    if grep -qE "^[[:space:]]*(export[[:space:]]+)?MCP_INTEL_GITHUB_TOKEN=[[:space:]]*[\"']?[A-Za-z0-9_]" "${TOKEN_FILE}" 2>/dev/null; then echo "GitHub token: set"; else echo "GitHub token: missing (only 60 GitHub calls an hour)"; fi
    node scripts/mcp-trust-report.js
    ;;
  on)
    [[ "${2:-}" == --force ]] || node scripts/mcp-trust-report.js --check || die "Nothing changed. To turn them on anyway: scripts/mcp-trust.sh on --force"
    crontab -l 2>/dev/null | grep -q "${JOB}" || die "The nightly checks are off, so the tiers would disappear after 7 days. First: bash scripts/install-mcp-nightly-cron.sh"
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
  *) die "Unknown command: $1 (status, on, off)" ;;
esac
