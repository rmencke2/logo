#!/usr/bin/env bash
# The switch for trust tiers must keep every other setting and cron job, and undo itself when the site does not answer.
# Works on a copy, with stand-ins for crontab, pm2, curl and node. Contacts nothing.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
T="$(mktemp -d "${TMPDIR:-/tmp}/trust-rollout.XXXXXX")"
trap 'rm -rf "${T}"' EXIT
export T
fail() { echo "FAILED: $1"; cat "${T}/out" 2>/dev/null; exit 1; }

node -e '
const assert = require("node:assert/strict");
const { reasonsToWait } = require(process.argv[1]);
assert.deepEqual(reasonsToWait({ ageHours: 5, unverified: 50 }), []);
assert.equal(reasonsToWait({ ageHours: null, unverified: 0 }).length, 1);
assert.equal(reasonsToWait({ ageHours: 60, unverified: 96 }).length, 2);
' "${ROOT}/scripts/mcp-trust-report.js" || fail "when it is too early"

# Every byte but the switches stays, also bytes that are not text
printf 'A=1\n\0\xe9\xff=x\nexport MCP_TRUST_LAYER=1\nMCP_STRICT_OFFICIAL = 1\n#MCP_TRUST_LAYER=0\nB=2' > "${T}/odd"
printf 'A=1\n\0\xe9\xff=x\n#MCP_TRUST_LAYER=0\nB=2\n' > "${T}/odd.off"
printf 'A=1\n\0\xe9\xff=x\n#MCP_TRUST_LAYER=0\nB=2\nMCP_STRICT_OFFICIAL=1\nMCP_TRUST_LAYER=1\n' > "${T}/odd.on"
chmod 640 "${T}/odd"; ln -s "${T}/odd" "${T}/link"
node "${ROOT}/scripts/mcp-trust-env.js" on "${T}/link" && cmp "${T}/odd" "${T}/odd.on" || fail "switches on"
node "${ROOT}/scripts/mcp-trust-env.js" off "${T}/link" && cmp "${T}/odd" "${T}/odd.off" || fail "switches off"
[[ -L "${T}/link" && -n "$(find "${T}/odd" -perm 640)" ]] || fail "link and mode stay"

mkdir -p "${T}/bin" "${T}/app/scripts"
cp "${ROOT}/scripts/deploy-marker.sh" "${ROOT}/scripts/mcp-trust-env.js" "${T}/app/scripts/"
export REAL_NODE="$(command -v node)"
# The script puts the system folders first in PATH, so the copy gets the stand-ins before them.
sed "s|^export PATH=\"|export PATH=\"${T}/bin:|" "${ROOT}/scripts/mcp-trust.sh" > "${T}/app/scripts/mcp-trust.sh"
grep -q "^export PATH=\"${T}/bin:" "${T}/app/scripts/mcp-trust.sh" || fail "the stand-ins are not used"
cat > "${T}/bin/crontab" <<'S'
#!/usr/bin/env bash
if [[ "$1" == -l ]]; then [[ -z "${CRON_ERROR:-}" ]] || { echo "${CRON_ERROR}" >&2; exit 1; }; cat "${T}/cron"; else cat > "${T}/cron.new"; mv "${T}/cron.new" "${T}/cron"; fi
S
printf '#!/usr/bin/env bash\necho "node $*" >> "${T}/calls"\n[[ "$1" != *mcp-trust-env* ]] || exec "${REAL_NODE}" "$@"\n[[ "$*" != *"${BREAK:-nothing}"* ]]\n' > "${T}/bin/node"
# A restart makes the app read .env. PM2_FAILS: the old app keeps running
cat > "${T}/bin/pm2" <<'S'
#!/usr/bin/env bash
echo "pm2 $*" >> "${T}/calls"
[[ -f "${T}/app/logs/watchdog/deploying" ]] || echo "no marker for the watchdog" >> "${T}/calls"
[[ -z "${PM2_FAILS:-}" ]] || exit 1
if grep -q "^MCP_TRUST_LAYER=1" "${T}/app/.env"; then echo on; else echo off; fi > "${T}/running"
S
# DOWN_WITH_TIERS: the site answers only while the tiers are off
cat > "${T}/bin/curl" <<'S'
#!/usr/bin/env bash
running="$(cat "${T}/running")"
[[ -z "${DOWN_WITH_TIERS:-}" || "${running}" == off ]] || exit 7
if [[ "${running}" == on ]]; then echo '{"slug":"stripe","trust":{"tier":"x"}}'; else echo '{"slug":"stripe"}'; fi
S
echo off > "${T}/running"
chmod +x "${T}/bin/"*
trust() { : > "${T}/calls"; MCP_TRUST_POLL_S=0 bash "${T}/app/scripts/mcp-trust.sh" "$@" > "${T}/out" 2>&1; }

SETTINGS=$'SECRET=a b$c"\\\\n#x\n\n# note\nMCP_TRUST_LAYER=0\nLAST=1'
CLEAN=$'SECRET=a b$c"\\\\n#x\n\n# note\nLAST=1'
printf '%s' "${SETTINGS}" > "${T}/app/.env"; chmod 600 "${T}/app/.env"
printf '* * * * * other # influzer-watchdog\n' > "${T}/cron"

trust start && trust start || fail "start"
[[ "$(grep -c influzer-mcp-trust "${T}/cron")" == 1 && "$(grep -c influzer-watchdog "${T}/cron")" == 1 ]] || fail "start adds one job and keeps the others"
trust stop || fail "stop"
[[ "$(cat "${T}/cron")" == '* * * * * other # influzer-watchdog' ]] || fail "stop removes only our job"

if CRON_ERROR="permission denied" trust start; then fail "an unreadable crontab must stop it"; fi
[[ "$(cat "${T}/cron")" == '* * * * * other # influzer-watchdog' ]] || fail "an unreadable crontab is left alone"
CRON_ERROR="no crontab for x" trust start && [[ "$(wc -l < "${T}/cron")" -eq 1 ]] || fail "start without a crontab"
printf '* * * * * other # influzer-watchdog\n' > "${T}/cron"

cat > "${T}/bin/grep" <<'S'
#!/usr/bin/env bash
exit 2
S
chmod +x "${T}/bin/grep"
if trust start; then rm "${T}/bin/grep"; fail "a failing filter must stop it"; fi
rm "${T}/bin/grep"
[[ "$(cat "${T}/cron")" == '* * * * * other # influzer-watchdog' ]] || fail "a failing filter leaves the crontab alone"

trust run || fail "run"
grep -q sync-mcp-registry "${T}/calls" && grep -q enrich-mcp-trust "${T}/calls" || fail "run copies the registry, then checks"
BREAK=sync-mcp trust run && grep -q enrich-mcp-trust "${T}/calls" && grep -q WARNING "${T}/out" || fail "the checks run after a failed copy"
if BREAK=enrich trust run; then fail "failed checks must be reported"; fi

if BREAK=mcp-trust-report trust on; then fail "on must refuse while it is too early"; fi
[[ "$(cat "${T}/app/.env")" == "${SETTINGS}" ]] && ! grep -q pm2 "${T}/calls" || fail "a refusal changes nothing"
if trust on; then fail "on needs the daily checks"; fi
trust start
mkdir -p "${T}/app/logs/watchdog"; echo "$$ $(date +%s)" > "${T}/app/logs/watchdog/deploying"
if trust on; then fail "on must wait for a deploy"; fi
[[ "$(cat "${T}/app/.env")" == "${SETTINGS}" ]] || fail "nothing changes during a deploy"
rm "${T}/app/logs/watchdog/deploying"
trust on || fail "on"
! grep -q "no marker" "${T}/calls" && [[ ! -e "${T}/app/logs/watchdog/deploying" ]] || fail "the watchdog waits during the restart only"
[[ "$(cat "${T}/app/.env")" == "${CLEAN}"$'\nMCP_STRICT_OFFICIAL=1\nMCP_TRUST_LAYER=1' ]] || fail "on changes only the switches"
[[ -n "$(find "${T}/app/.env" -perm 600)" ]] || fail "the mode of .env stays"
! grep -q SECRET "${T}/out" || fail "nothing from .env is printed"
[[ ! -e "${T}/app/.env.local.new" ]] || fail "no copy of .env stays behind"
if PM2_FAILS=1 trust off; then fail "off must not claim success when the restart failed"; fi
trust off || fail "off"
[[ "$(cat "${T}/app/.env")" == "${CLEAN}" ]] || fail "off removes only the switches"
if DOWN_WITH_TIERS=1 trust on; then fail "on must fail when the site does not answer"; fi
[[ "$(cat "${T}/app/.env")" == "${CLEAN}" ]] && grep -q "off again and the site works" "${T}/out" || fail "a failed start undoes itself"

if PM2_FAILS=1 trust on; then fail "on must not claim success when the restart failed"; fi

echo "mcp trust rollout ok"
