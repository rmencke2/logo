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

for gone in start stop run; do if trust "${gone}"; then fail "the nightly job replaced ${gone}"; fi; done
[[ "$(cat "${T}/cron")" == '* * * * * other # influzer-watchdog' ]] || fail "the switch never changes the crontab"

if BREAK=mcp-trust-report trust on; then fail "on must refuse while it is too early"; fi
[[ "$(cat "${T}/app/.env")" == "${SETTINGS}" ]] && ! grep -q pm2 "${T}/calls" || fail "a refusal changes nothing"
if trust on; then fail "on needs the nightly checks"; fi
grep -q "nightly checks are off" "${T}/out" || fail "it says why"
trust status && grep -q "Nightly checks: off" "${T}/out" || fail "status without the job"
printf '#20 2 * * * x # influzer-mcp-nightly\n' >> "${T}/cron"
if trust on; then fail "an entry behind a # does not run"; fi
printf '* * * * * other # influzer-watchdog\n' > "${T}/cron"
# The entry that the installer really writes
mkdir -p "${T}/nightly"
PATH="${T}/bin:${PATH}" MCP_NIGHTLY_DIR="${T}/nightly" bash "${ROOT}/scripts/install-mcp-nightly-cron.sh" > /dev/null || fail "install the nightly job"
echo 'MCP_INTEL_GITHUB_TOKEN=hidden' > "${T}/token"
MCP_INTEL_ENV_FILE="${T}/token" trust status && grep -q "Nightly checks: on" "${T}/out" && grep -q "GitHub token: set" "${T}/out" || fail "status with the job"
! grep -q hidden "${T}/out" || fail "the token is never printed"
for empty in '#MCP_INTEL_GITHUB_TOKEN=x' 'MCP_INTEL_GITHUB_TOKEN=""' 'MCP_INTEL_GITHUB_TOKEN= ' 'OLD_MCP_INTEL_GITHUB_TOKEN=x'; do
  echo "${empty}" > "${T}/token"
  MCP_INTEL_ENV_FILE="${T}/token" trust status && grep -q "GitHub token: missing" "${T}/out" || fail "no token: ${empty}"
done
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
