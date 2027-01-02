#!/usr/bin/env bash
# Shipping must pick the smallest server step, never merge without passing checks, and never deploy the same change twice.
# Uses temporary git repositories and stand-ins for gh, ssh and curl. Contacts nothing.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
T="$(mktemp -d "${TMPDIR:-/tmp}/ship-test.XXXXXX")"
trap 'rm -rf "${T}"' EXIT
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@example.com GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@example.com
fail() { echo "FAILED: $1"; [[ ! -f "${T}/out" ]] || cat "${T}/out"; cat "${T}/calls" 2>/dev/null; exit 1; }
ok() { echo "ok: $1"; }

mkdir -p "${T}/bin" "${T}/home" "${T}/prs"
# Pull requests are files: prs/<number> holds "<state> <branch> <merge commit>". CHECKS is pass, fail or none.
cat > "${T}/bin/gh" <<'G'
#!/usr/bin/env bash
set -euo pipefail
echo "gh $1 $2" >> "${T}/calls"
O="${T}/origin"
head_of() { git -C "${O}" rev-parse "refs/heads/$1"; }
flag() { local want="$1"; shift; while (( $# )); do [[ "$1" == "${want}" ]] && { echo "$2"; return; }; shift; done; }
case "$1 $2" in
  "pr list") b="$(flag --head "$@")"; for f in "${T}"/prs/*; do [[ -f "${f}" ]] || continue; read -r s br _ < "${f}"; [[ "${s} ${br}" != "OPEN ${b}" ]] || basename "${f}"; done ;;
  "pr create") b="$(flag --head "$@")"; n=$(( $(ls "${T}/prs" | wc -l) + 1 )); echo "OPEN ${b}" > "${T}/prs/${n}"; flag --title "$@" > "${T}/title"; flag --body "$@" > "${T}/body"
    git -C "${O}" update-ref "refs/pull/${n}/head" "$(head_of "${b}")"; echo "https://github.com/o/r/pull/${n}" ;;
  "pr view") read -r s b m < "${T}/prs/$3" || true; h="$(head_of "${b}")"
    case "$(flag --json "$@")" in
      state,*) echo "${s} ${h} main ${b} ${m:-}" ;;
      headRefOid,*) if [[ "${CHECKS:-pass}" == none ]]; then echo "${h} 0"; else echo "${h} 1"; fi ;;
      mergeCommit) echo "${m:-}" ;;
    esac ;;
  "pr checks") [[ "${CHECKS:-pass}" == pass ]] ;;
  "pr merge") read -r _ b < "${T}/prs/$3"; h="$(head_of "${b}")"; [[ "$(flag --match-head-commit "$@")" == "${h}" ]] || exit 1
    rm -rf "${T}/m"; git clone -q "${O}" "${T}/m"; git -C "${T}/m" merge -q --no-ff -m merge "${h}"; git -C "${T}/m" push -q origin main
    echo "MERGED ${b} $(git -C "${T}/m" rev-parse HEAD)" > "${T}/prs/$3" ;;
esac
G
cat > "${T}/bin/ssh" <<'S'
#!/usr/bin/env bash
cd "${T}/home" && exec bash -c "$2"
S
# The site: /healthz always answers, /readyz answers READY.
printf '#!/usr/bin/env bash\ncase "$*" in */readyz) printf "${READY:-200}" ;; *) printf 200 ;; esac\n' > "${T}/bin/curl"
chmod +x "${T}/bin/"*
export T PATH="${T}/bin:${PATH}" SHIP_POLL_S=0
unset PUBLISH_SSH_HOST PUBLISH_PATH PUBLISH_BASE_URL
ship() { : > "${T}/calls"; bash "${ROOT}/scripts/ship.sh" "$@" > "${T}/out" 2>&1 </dev/null; }
said() { grep -q -- "$1" "${T}/out"; }
called() { grep -q -- "$1" "${T}/calls"; }

git init -q --bare "${T}/origin"; git -C "${T}/origin" symbolic-ref HEAD refs/heads/main
git init -q "${T}/dev"; cd "${T}/dev"; git symbolic-ref HEAD refs/heads/main; git remote add origin "${T}/origin"
mkdir -p content/blog content/news public/images/blog docs scripts data
echo x | tee content/news/keep.txt public/images/blog/keep.png > content/blog/keep.txt
echo '{}' > content/blog/old.json; echo v1 > server.js; cp "${ROOT}/scripts/publish-content.sh" scripts/
printf '#!/usr/bin/env bash\nset -e\necho "deploy" >> "${T}/calls"\n[[ ! -e "${T}/break-deploy" ]] || exit 1\ngit fetch -q origin main; git reset -q --hard origin/main\n' > scripts/deploy.sh; chmod +x scripts/deploy.sh
git add .; git commit -qm one; git push -q origin main
git clone -q "${T}/origin" "${T}/home/logo"; S="${T}/home/logo"
branch() { git fetch -q origin main; git checkout -q -b "$1" origin/main; }
save() { git add .; git commit -qm "$1"; }
merged() { git fetch -q origin main; git merge-base --is-ancestor "$1" origin/main; }

branch post; echo '{}' > content/blog/new.json; save "Add a post"
ship --dry-run && said 'publish content only' && ! called 'pr create' && [[ -z "$(git ls-remote origin refs/heads/post)" ]] || fail "dry run"; ok "dry run shows the plan and changes nothing"
if ship; then fail "must confirm"; fi; said 'Add --yes' && [[ -z "$(git ls-remote origin refs/heads/post)" ]] || fail "confirm"; ok "nothing happens without a yes"
echo local > stray.txt
ship --yes && merged post && [[ -e "${S}/content/blog/new.json" ]] && ! called '^deploy' && said 'uncommitted changes' || fail "content"; ok "a post goes live without a deploy"
rm stray.txt; [[ "$(cat "${T}/title")" == "Add a post" ]] || fail "title"

branch recipe; mkdir -p content/recipes; echo '{}' > content/recipes/r.json
echo 'require("fs").appendFileSync(process.env.T + "/calls", "recipes\n")' > scripts/publish-recipes.js; save "Add a recipe"
ship --yes && merged recipe && [[ -e "${S}/content/recipes/r.json" ]] && called '^recipes' && ! called '^deploy' || fail "recipe"; ok "a recipe goes live without a deploy"

branch gone; git rm -q content/blog/old.json; save "Remove a post"
ship --yes && [[ ! -e "${S}/content/blog/old.json" ]] && ! called '^deploy' || fail "removing a post"; ok "a removed post goes away without a deploy"

branch words; echo hi > docs/a.md; echo hi > docs/TASKS.yaml; save "Docs"
before="$(git -C "${S}" rev-parse HEAD)"
ship --yes && merged words && ! called '^deploy' && [[ "$(git -C "${S}" rev-parse HEAD)" == "${before}" ]] || fail "docs"; ok "docs are merged and the server is left alone"
branch other; echo hi > docs/other.yaml; save "Another file"
ship --dry-run && said 'FULL DEPLOY' || fail "other files in docs"; ok "other files in docs still get a deploy"; git checkout -q main

branch code; echo v2 > server.js; echo '{}' > content/blog/both.json; save "Change the app"; git checkout -q main
CHECKS=fail; export CHECKS; if ship code --yes; then fail "failed checks"; fi; ! merged code && ! called '^deploy' && ! called 'pr merge' || fail "failed checks merged"; ok "failed checks stop everything"
CHECKS=none; if ship code --yes; then fail "no checks"; fi; ! merged code && ! called 'pr merge' || fail "no checks merged"; ok "no checks is not a pass"
CHECKS=pass; touch "${T}/break-deploy"
if ship code --yes; then fail "broken deploy"; fi; merged code && said -- '--redeploy' && ! called 'pr create' || fail "deploy failure"; ok "a failed deploy says how to try again, and an open pull request is reused"
rm "${T}/break-deploy"; n="$(grep -l ' code ' "${T}"/prs/* | xargs basename)"
ship "${n}" --yes && said 'FULL DEPLOY' && called '^deploy' && ! called 'pr merge' && [[ "$(cat "${S}/server.js")" == v2 && -e "${S}/content/blog/both.json" ]] || fail "resume"; ok "a merged pull request runs only its server step"
ship "${n}" --yes && ! called '^deploy' && said 'already has this change' || fail "second deploy"; ok "the same change is not deployed twice"
READY=503; export READY; if ship "${n}" --yes --redeploy; then fail "pages still wait"; fi; ! said "==> Live" && said "not ready: it answers 503" || fail "not ready"; ok "it is not live while pages still wait"
READY=404; ship "${n}" --yes --redeploy && said "==> Live" || fail "older version"; unset READY; ok "a version without /readyz can still be deployed"
ship "${n}" --yes --redeploy && said "==> Live" && called '^deploy' || fail "redeploy"; ok "--redeploy deploys anyway"

branch mixed; echo v3 > server.js; echo '{"v":2}' > content/recipes/r.json; save "App and recipe"
ship --yes && called '^deploy' && called '^recipes' || fail "recipe with app code"; ok "a recipe shipped with app code is published after the deploy"; git checkout -q main; git reset -q --hard origin/main

if ship --yes; then fail "main"; fi; said 'You are on main' || fail "main"
if ship code --yes; then fail "already merged"; fi; said 'already in main' || fail "already merged"
if ship nope --yes; then fail "unknown branch"; fi; said 'no branch called nope' || fail "unknown branch"; ok "main, merged and unknown branches are refused"
branch split; echo a > data/a.json; save a; git push -q origin split; git commit -q --amend -m b --date=2001-01-01T00:00:00
if ship --yes; then fail "diverged"; fi; said 'different commits' || fail "diverged"; ok "a branch that differs from GitHub is never overwritten"
