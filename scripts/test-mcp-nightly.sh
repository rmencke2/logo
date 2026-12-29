#!/usr/bin/env bash
# The nightly MCP job, its cron and its warnings. Uses a stand-in node and crontab, and a temporary git repository.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
T="$(mktemp -d "${TMPDIR:-/tmp}/nightly-test.XXXXXX")"
trap 'rm -rf "${T}"' EXIT
fail() { echo "FAILED: $1"; exit 1; }
G=(git -c user.name=t -c user.email=t@example.test -c commit.gpgsign=false)

# The stand-in node writes down what it was asked to do. FAIL and SAY make a script fail or print a line.
mkdir "${T}/bin"
cat > "${T}/bin/node" <<'N'
#!/usr/bin/env bash
T="$(cd "$(dirname "$0")/.." && pwd)"
if [[ "$1" == *watchdog-alert-email.js ]]; then printf '%s\n' "$2" "$3" "$4" >> "${T}/mail"; exit 0; fi
shift # the memory cap
echo "$* token=${MCP_INTEL_GITHUB_TOKEN:-none} history=$(grep -c at "${MCP_PROBE_HISTORY_PATH:-/dev/null}")" >> "${T}/calls"
[[ -z "${SAY:-}" ]] || echo "${SAY}"
[[ "$1" != *"${FAIL:-nothing}"* ]]
N
cat > "${T}/bin/crontab" <<'C'
#!/usr/bin/env bash
F="$(cd "$(dirname "$0")/.." && pwd)/crontab"
if [[ "$1" == -l ]]; then [[ -z "${CRON_ERROR:-}" ]] || { echo "${CRON_ERROR}" >&2; exit 1; }; cat "${F}"; else cat > "${F}.new"; mv "${F}.new" "${F}"; fi
C
chmod +x "${T}/bin/node" "${T}/bin/crontab"

"${G[@]}" init -q --bare "${T}/origin.git"
"${G[@]}" init -q -b main "${T}/dev"
publish() { # a daily check with this date reaches main
  mkdir -p "${T}/dev/data"; echo "{\"samples\":{\"a\":[{\"at\":\"$1T08:00:00.000Z\"}]}}" > "${T}/dev/data/mcp-probe-history.json"
  "${G[@]}" -C "${T}/dev" add -A; "${G[@]}" -C "${T}/dev" commit -qm "$1"; "${G[@]}" -C "${T}/dev" push -q "${T}/origin.git" main
}
today="$(date -u +%Y-%m-%d)"
publish 2020-01-01
git clone -q -b main "${T}/origin.git" "${T}/app"
publish "${today}"
echo 'MCP_INTEL_GITHUB_TOKEN=secret_token' > "${T}/env"

S="${T}/state"
night() { # night [NAME=value ...]
  rm -f "${T}/calls" "${T}/mail" "${S}/last_ok" "${S}"/*.log
  code=0
  env MCP_NIGHTLY_ROOT="${T}/app" MCP_NIGHTLY_DIR="${S}" MCP_INTEL_ENV_FILE="${T}/env" MCP_NIGHTLY_MEMORY_MB=1000 MCP_NIGHTLY_WEEKDAY=2 \
    NODE_BIN="${T}/bin/node" WATCHDOG_ALERT_EMAIL=a@example.test "$@" bash "${ROOT}/scripts/run-mcp-nightly.sh" || code=$?
}
bad() { # bad <text in the mail>
  [[ "${code}" == 1 && ! -e "${S}/last_ok" ]] || fail "a problem is not a good night: $1"
  grep -q "$1" "${T}/mail" || fail "mail about: $1"
}

night
[[ "${code}" == 0 && -s "${S}/last_ok" && ! -e "${T}/mail" ]] || { cat "${S}"/*.log; fail "a good night"; }
printf '%s\n' "scripts/sync-mcp-registry.js --mode auto token=none history=1" "scripts/enrich-mcp-trust.js token=secret_token history=1" > "${T}/expected"
cmp -s "${T}/expected" "${T}/calls" || fail "first the registry, then the checks"
grep -q "${today}" "${S}/probe-history.json" || fail "the newest results come from main"
grep -q 2020-01-01 "${T}/app/data/mcp-probe-history.json" && [[ -z "$(git -C "${T}/app" status --porcelain)" ]] || fail "no file of the site changes"
! grep -rq secret_token "${S}" || fail "the token is in a log"
echo "ok: a good night"

night MCP_NIGHTLY_WEEKDAY=7
grep -q -- "--mode backfill" "${T}/calls" || fail "a full copy on Sunday"
echo "ok: a full copy on Sunday"

night FAIL=sync-mcp-registry; bad "registry copy failed (exit 1)"
grep -q enrich-mcp-trust "${T}/calls" || fail "the checks run after a failed copy"
night FAIL=enrich-mcp-trust; bad "trust checks failed (exit 1)"
night SAY="endpoint: only 1 of 10 answered. That is a fault on our side, so this batch was not saved"; bad "stopped early"
night SAY="repo: 900 due, 0 checked, 900 faults, 0 not supported, 0 left"; bad "Most repo checks did not work: 900 due, 0 done, 900 faults"
night SAY="package: 900 due, 100 checked, 5 faults, 700 not supported, 95 left"
[[ "${code}" == 0 && ! -e "${T}/mail" ]] || fail "some faults are normal"
night MCP_NIGHTLY_MEMORY_MB=300; bad "Only 300 MB"
[[ ! -e "${T}/calls" ]] || fail "nothing runs without memory"
night MCP_INTEL_ENV_FILE="${T}/no-such-file"; bad "No GitHub token"
grep -q "enrich-mcp-trust.js token=none" "${T}/calls" || fail "the checks run without a token"
printf 'MCP_INTEL_GITHUB_TOKEN= secret_token\r\n' > "${T}/env2"
night MCP_INTEL_ENV_FILE="${T}/env2" FAIL=sync-mcp-registry; bad "registry copy failed"
grep -q "enrich-mcp-trust.js token=secret_token " "${T}/calls" || fail "a space or a Windows line end in the file"
! grep -rq secret_token "${S}" "${T}/mail" || fail "the token is in a log or a mail"
publish 2020-01-02; night; bad "no results after 2020-01-02"
mv "${T}/origin.git" "${T}/gone.git"; night; bad "could not be fetched"
grep -q "enrich-mcp-trust.js token=secret_token history=1" "${T}/calls" || fail "the last results are used again"
night WATCHDOG_ALERT_EMAIL=
[[ "${code}" == 1 && ! -e "${T}/mail" ]] || fail "no address, no mail"
echo "ok: every problem is mailed, and is not a good night"

if command -v flock >/dev/null 2>&1; then
  ( flock 8; night; [[ "${code}" == 0 && ! -e "${T}/calls" && ! -e "${T}/mail" ]] || fail "two at a time" ) 8>"${S}/lock"
  echo "ok: one at a time"
fi

install() { PATH="${T}/bin:${PATH}" MCP_NIGHTLY_DIR="${S}" WATCHDOG_ALERT_EMAIL=a@example.test bash "${ROOT}/scripts/install-mcp-nightly-cron.sh" >/dev/null; }
OTHERS=$'MAILTO=x\n\n0 * * * * other # keep-me'
printf '%s\n' "${OTHERS}" > "${T}/crontab"
if CRON_ERROR="permission denied" install; then fail "an unreadable crontab must stop it"; fi
printf '#!/bin/sh\nexit 2\n' > "${T}/bin/grep"; chmod +x "${T}/bin/grep"
if install; then rm "${T}/bin/grep"; fail "a failing filter must stop it"; fi
rm "${T}/bin/grep"
[[ "$(cat "${T}/crontab")" == "${OTHERS}" ]] || fail "then the other jobs stay"
echo "0 7 * * * x/scripts/mcp-trust.sh run # influzer-mcp-trust" >> "${T}/crontab"
rm -f "${S}/last_ok"
install && install || fail "install"
[[ "$(grep -c influzer-mcp-nightly "${T}/crontab")" == 1 ]] && [[ "$(sed '$d' "${T}/crontab")" == "${OTHERS}" ]] || fail "one entry, without the job it replaced, and the others stay"
grep -q "^20 2 \* \* \* WATCHDOG_ALERT_EMAIL=a@example.test NODE_BIN=${T}/bin/node bash ${ROOT}/scripts/run-mcp-nightly.sh " "${T}/crontab" || fail "the cron entry"
cp "${T}/crontab" "${T}/before"; env -u WATCHDOG_ALERT_EMAIL PATH="${T}/bin:${PATH}" MCP_NIGHTLY_DIR="${S}" bash "${ROOT}/scripts/install-mcp-nightly-cron.sh" >/dev/null
cmp -s "${T}/before" "${T}/crontab" || fail "installing it by hand keeps the address"
[[ -s "${S}/last_ok" ]] || fail "the warning starts to count at the installation"
CRON_ERROR="no crontab for x" install && [[ "$(wc -l < "${T}/crontab")" -eq 1 ]] || fail "install without a crontab"
echo "ok: the cron"

# host-health.sh finds node in PATH. Its other checks are about a Linux server and may fail here.
host() {
  sed 's#^export PATH=.*#export PATH="'"${T}/bin"':${PATH}"#' "${ROOT}/scripts/host-health.sh" > "${T}/scripts/host-health.sh"
  rm -f "${T}/mail"
  WATCHDOG_STATE_DIR="${T}/watch" MCP_NIGHTLY_DIR="${S}" WATCHDOG_ALERT_EMAIL=a@example.test bash "${T}/scripts/host-health.sh" >/dev/null 2>&1 || true
  grep -c 'have not worked for 3 days' "${T}/mail" 2>/dev/null || true
}
mkdir -p "${T}/scripts"; for s in ensure-swap.sh watchdog-alert-email.js; do printf '#!/bin/sh\n' > "${T}/scripts/${s}"; done; chmod +x "${T}/scripts/ensure-swap.sh"
for c in sudo ss systemctl pm2 mail; do printf '#!/bin/sh\nexit 0\n' > "${T}/bin/${c}"; done; printf '#!/bin/sh\necho nginx already running\n' > "${T}/bin/sudo"
printf '#!/bin/sh\necho checked >> "%s/pm2"\n' "${T}" > "${T}/bin/pm2"
chmod +x "${T}"/bin/*
mail_count() { local n; n="$(host)"; echo "${n:-0}"; }
ago() { echo $(( $(date +%s) - $1 )); }
ago 200000 > "${S}/last_ok"; [[ "$(mail_count)" == 0 ]] || fail "two bad nights are not three days"
ago 260000 > "${S}/last_ok"; [[ "$(mail_count)" == 1 ]] || fail "a warning after 3 days"
[[ "$(mail_count)" == 0 ]] || fail "one warning a day"
ago 90000 > "${S}/last_alert"; [[ "$(mail_count)" == 1 ]] || fail "again the next day"
rm "${S}/last_alert"; mkdir "${S}/last_alert"; [[ "$(mail_count)" == 0 ]] || fail "no mail every 5 minutes when it cannot be noted"
[[ "$(grep -c checked "${T}/pm2")" == 5 ]] || fail "the checks of the host always run"
rmdir "${S}/last_alert"; rm "${S}/last_ok"; [[ "$(mail_count)" == 0 ]] || fail "no warning where the job is not installed"
echo "ok: a warning when it stops"
echo "mcp nightly OK"
