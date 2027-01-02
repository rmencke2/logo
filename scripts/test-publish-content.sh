#!/usr/bin/env bash
# Publishing content must copy only content, keep server-only data, and fail when a page is not live.
# Uses temporary git repositories and stand-ins for ssh and curl. Contacts no server.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
T="$(mktemp -d "${TMPDIR:-/tmp}/publish-test.XXXXXX")"
trap 'rm -rf "${T}"' EXIT
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@example.com GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@example.com
fail() { echo "FAILED: $1"; [[ ! -f "${T}/out" ]] || cat "${T}/out"; exit 1; }
ok() { echo "ok: $1"; }

mkdir -p "${T}/bin" "${T}/home"
cat > "${T}/bin/ssh" <<'S'
#!/usr/bin/env bash
cd "${FAKE_HOME}" && exec bash -c "$2"
S
cat > "${T}/bin/curl" <<'C'
#!/usr/bin/env bash
url="${!#}"; path="${url#http://site}"; s="${FAKE_HOME}/logo"
case "${path}" in
  /insights/*) f="${s}/content/blog/${path#/insights/}.json" ;;
  /recipes/*) f="${s}/db/${path#/recipes/}" ;;
  /news/*) f="${s}/content/news/${path#/news/}.json" ;;
  *) f="${s}/public${path}" ;;
esac
if [[ -f "${f}" ]] && grep -q slow "${f}" && [[ ! -e "${FAKE_HOME}/tried" ]]; then touch "${FAKE_HOME}/tried"; printf 503
elif [[ -f "${f}" ]] && ! grep -q broken "${f}"; then printf 200; else printf 404; fi
C
chmod +x "${T}/bin/ssh" "${T}/bin/curl"
publish() { PATH="${T}/bin:${PATH}" FAKE_HOME="${T}/home" PUBLISH_BASE_URL=http://site bash "${ROOT}/scripts/publish-content.sh" "$@" > "${T}/out" 2>&1; }

git init -q --bare "${T}/origin"; git -C "${T}/origin" symbolic-ref HEAD refs/heads/main
git init -q "${T}/dev"; cd "${T}/dev"; git symbolic-ref HEAD refs/heads/main; git remote add origin "${T}/origin"
mkdir -p content/blog content/news public/images/blog data
echo '{}' > content/blog/old.json; echo '{}' > content/news/n.json; echo x > public/images/blog/a.png; echo x > public/images/blog/b.png
echo v1 > server.js; echo main > data/manual.json
git add .; git commit -qm one; git push -q origin main
git clone -q "${T}/origin" "${T}/home/logo"; S="${T}/home/logo"
echo local-listing > "${S}/data/manual.json"; echo '{}' > "${S}/content/blog/server-only.json"

publish && grep -q 'Nothing to publish' "${T}/out" || fail "up to date"; ok "nothing to publish when up to date"

echo '{}' > content/blog/new.json; echo '{"v":2}' > content/news/n.json; echo y > "public/images/blog/new cover.png"
git rm -q content/blog/old.json; echo v2 > server.js
git add .; git commit -qm two; git push -q origin main

publish --dry-run || fail "dry run"
grep -q content/blog/new.json "${T}/out" && [[ ! -e "${S}/content/blog/new.json" ]] || fail "dry run changed files"; ok "dry run lists and changes nothing"

publish || fail "publish"
[[ -e "${S}/content/blog/new.json" && -e "${S}/public/images/blog/new cover.png" ]] || fail "new files missing"
grep -q '"v":2' "${S}/content/news/n.json" || fail "update missing"; ok "new and edited content is copied"
[[ "$(cat "${S}/server.js")" == v1 ]] || fail "app code changed"; ok "app code is untouched"
[[ "$(cat "${S}/data/manual.json")" == local-listing && -e "${S}/content/blog/server-only.json" ]] || fail "server data lost"; ok "server-only data is kept"
[[ ! -e "${S}/content/blog/old.json" ]] && grep -q -- '- content/blog/old.json' "${T}/out" || fail "post not removed"; ok "deleted posts are removed"
publish && grep -q 'Nothing to publish' "${T}/out" || fail "second run"; ok "a second run has nothing to do"
git rm -q content/blog/new.json; git commit -qm two-b; git push -q origin main
publish && [[ ! -e "${S}/content/blog/new.json" && -e "${S}/content/blog/server-only.json" ]] || fail "removing a post added by an earlier publish"; ok "a post added without a deploy can be removed without one"
git -C "${S}" pull -q --ff-only origin main || fail "later pull"; ok "a later catalog sync still pulls cleanly"

mkdir -p content/blog; echo broken > content/blog/bad.json; git add .; git commit -qm three; git push -q origin main
if publish; then fail "a page that does not load must fail"; fi
grep -q '404 http://site/insights/bad' "${T}/out" || fail "missing 404 line"; ok "a page that does not load fails the publish"
if PUBLISH_VERIFY_FILES=content/blog/bad.json publish --articles-only; then fail "a repeated run must check the page again"; fi
grep -q '404 http://site/insights/bad' "${T}/out" || fail "missing 404 line on repeat"; ok "a repeated run checks the listed pages again"
git rm -q content/blog/bad.json; git commit -qm four; git push -q origin main; publish || fail "clean again"

# The stand-in publisher "publishes" a recipe by writing it to db/, as the real one does to the database.
mkdir -p content/recipes scripts
cat > scripts/publish-recipes.js <<'J'
const fs = require('fs'); fs.mkdirSync('db', { recursive: true });
if (fs.existsSync('break-recipes')) { console.error('reason'); process.exit(1); }
for (const f of fs.readdirSync('content/recipes')) {
  const to = 'db/' + f.replace('.json', ''); const text = fs.readFileSync('content/recipes/' + f, 'utf8');
  if (!fs.existsSync(to) || fs.readFileSync(to, 'utf8') !== text) { fs.writeFileSync(to, text); console.log('content/recipes/' + f); }
}
J
echo '{}' > content/recipes/r.json; git add .; git commit -qm five; git push -q origin main
mkdir -p content/blog; echo slow > content/blog/slow.json; git add .; git commit -qm five-b; git push -q origin main
PUBLISH_VERIFY_ATTEMPTS=3 PUBLISH_VERIFY_DELAY_SEC=0 publish --articles-only || fail "articles only"
grep -q '200 http://site/insights/slow' "${T}/out" || fail "no retry"; ok "a page that loads on a later try passes"
[[ ! -e "${S}/content/recipes/r.json" && ! -e "${S}/scripts/publish-recipes.js" && ! -e "${S}/db" ]] || fail "articles only touched recipes"; ok "articles only leaves recipes and their publisher alone"
publish --dry-run && [[ ! -e "${S}/db" ]] || fail "dry run published a recipe"
touch "${S}/break-recipes"
if publish; then fail "a recipe failure must fail"; fi; grep -q 'recipes were not published' "${T}/out" || fail "recipe failure message"; ok "a recipe that cannot be published fails the publish"
rm "${S}/break-recipes"
publish && grep -q '200 http://site/recipes/r' "${T}/out" || fail "recipe retry"; ok "running it again publishes the recipe, without a deploy"
[[ "$(cat "${S}/server.js")" == v1 || "$(cat "${S}/server.js")" == v2 ]] && publish && grep -q 'Nothing to publish' "${T}/out" || fail "recipe second run"; ok "an unchanged recipe is left alone"
git rm -q content/recipes/r.json; git commit -qm six; git push -q origin main
publish && grep -q 'still live' "${T}/out" || fail "deleted recipe"; ok "a deleted recipe says it is still live"

mkdir -p content/recipes; echo '{}' > content/recipes/again.json; git add .; git commit -qm seven; git push -q origin main
mkdir -p "${S}/content/recipes"; publish --articles-only && [[ ! -e "${S}/db/again" ]] || fail "articles only ran the recipe publisher"; ok "articles only never runs the recipe publisher"
if PUBLISH_PATH=missing publish; then fail "server error must fail"; fi; ok "a server error fails the publish"
