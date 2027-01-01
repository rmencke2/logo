#!/usr/bin/env bash
# When npm ci fails in a deploy, npm install must run. Runs the real deploy.sh in a throwaway repository with a stand-in npm, pm2 and timeout.
set -euo pipefail
unset DEPLOY_SERVER GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE # so it stays in its own folder
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
T="$(mktemp -d "${TMPDIR:-/tmp}/deploy-install-test.XXXXXX")"
trap 'rm -rf "${T}"' EXIT
mkdir -p "${T}/bin" "${T}/app/scripts"
cat > "${T}/bin/npm" <<'P'
#!/usr/bin/env bash
echo "$*" >> "${CALLS}"
[[ " ${FAILS} " != *" $1 "* ]]
P
# Like the real one, it starts a program and knows nothing of the functions in the script.
printf '#!/usr/bin/env bash\nwhile [[ "$1" == --* ]]; do shift; done\nshift\nexec "$@"\n' > "${T}/bin/timeout"
printf '#!/usr/bin/env bash\necho "pm2 $*" >> "${CALLS}"\n' > "${T}/bin/pm2"
chmod +x "${T}/bin/"*
cp "${ROOT}/scripts/deploy.sh" "${T}/app/scripts/"
cp "${ROOT}/ecosystem.config.cjs" "${T}/app/"
echo 'process.exit(0)' > "${T}/app/scripts/verify-native-deps.js"
echo '{}' > "${T}/app/package-lock.json"
echo .deploy-deps-hash > "${T}/app/.gitignore"
git() { command git -c user.name=test -c user.email=test@example.com -c commit.gpgsign=false "$@"; }
git init -q -b main "${T}/app"
git -C "${T}/app" add -A && git -C "${T}/app" commit -qm start
git clone -q --bare "${T}/app" "${T}/origin.git"
git -C "${T}/app" remote add origin "${T}/origin.git"

run() { # $1: the npm commands that fail. Leaves the exit code in ${code}
  : > "${T}/calls"; code=0
  CALLS="${T}/calls" FAILS="$1" PATH="${T}/bin:${PATH}" bash "${T}/app/scripts/deploy.sh" > "${T}/out" 2>&1 || code=$?
}
check() { if eval "$2"; then echo "ok: $1"; else echo "FAILED: $1"; cat "${T}/calls" "${T}/out"; exit 1; fi; }
run ""
check "npm ci works: no second install" '[[ ${code} == 0 ]] && grep -q "^ci --omit=dev" "${T}/calls" && ! grep -q "^install" "${T}/calls"'
run "ci"
check "npm ci fails: npm install runs and the app starts" '[[ ${code} == 0 ]] && grep -q "^install --omit=dev" "${T}/calls" && grep -q "^pm2 start" "${T}/calls"'
run "ci install"
check "both fail: the deploy stops and does not start the app" '[[ ${code} == 1 ]] && grep -q "^install --omit=dev" "${T}/calls" && ! grep -q "^pm2 start" "${T}/calls"'
