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
  /news/*) f="${s}/content/news/${path#/news/}.json" ;;
  *) f="${s}/public${path}" ;;
esac
if [[ -f "${f}" ]] && ! grep -q broken "${f}"; then printf 200; else printf 404; fi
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

if PUBLISH_PATH=missing publish; then fail "server error must fail"; fi; ok "a server error fails the publish"
