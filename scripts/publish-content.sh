#!/usr/bin/env bash
#
# Publish merged blog posts, news briefs, blog images and recipes without a deploy.
#
# Copies only the content folders from origin/main to the server. The app reads
# them from disk on every request, so nothing restarts and no code changes.
# Recipes are the exception: the app reads them from its database, so
# publish-recipes.js is copied too and puts new and edited ones there.
#
# Usage (from your laptop, after the content is merged to main):
#   npm run content:publish
#   npm run content:publish -- --dry-run    # list what would change
#
# Posts deleted from main are removed too. Files that were never in git, and exist
# only on the server, are left alone. A recipe deleted from main stays live until an
# admin unpublishes it.
#
# Settings: PUBLISH_SSH_HOST (influzer), PUBLISH_PATH (logo, relative to the
# server home folder), PUBLISH_BASE_URL (https://www.influzer.ai)
#
# For .github/workflows/publish-content.yml:
#   --articles-only          only content/blog, content/news and public/images/blog:
#                            no recipes, no scripts/publish-recipes.js, no database
#   PUBLISH_VERIFY_ATTEMPTS  tries per live page (1)
#   PUBLISH_VERIFY_DELAY_SEC seconds between tries (2)
#   PUBLISH_VERIFY_FILES     more paths to check, one per line, even when already copied
#
set -euo pipefail

HOST="${PUBLISH_SSH_HOST:-influzer}"
REMOTE_PATH="${PUBLISH_PATH:-logo}"
BASE_URL="${PUBLISH_BASE_URL:-https://www.influzer.ai}"
MODE=publish
SCOPE=all

for arg in "$@"; do
  case "${arg}" in
    --dry-run) MODE=dry-run ;;
    --articles-only) SCOPE=articles ;;
    -h|--help) sed -n '3,27p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: ${arg} (try --help)" >&2; exit 1 ;;
  esac
done

echo "==> Checking ${HOST} for new content"
# Prints one changed path per line, with "- " before a removed one. Everything else goes to stderr.
changed="$(ssh "${HOST}" "bash -s -- '${REMOTE_PATH}' '${MODE}' '${SCOPE}'" <<'REMOTE'
set -euo pipefail
cd "$1"
content=(content/blog content/news public/images/blog)
if [[ "$3" != articles ]]; then content+=(content/recipes scripts/publish-recipes.js); fi
git fetch --quiet origin main >&2
# -R lists what origin/main would add (A) or modify (M).
files="$(git -c core.quotePath=false diff -R --no-renames --name-only --diff-filter=AM origin/main -- "${content[@]}")"
# Tracked here but gone from origin/main: deleted there. Untracked files are not in the index, so never listed.
removed="$(git -c core.quotePath=false diff --cached --no-renames --name-only --diff-filter=A origin/main -- "${content[@]}")"
if [[ -n "${files}" && "$2" == publish ]]; then
  # Checkout, not restore: it also updates the index, so a later pull is clean.
  # Only the paths main has: checkout fails on one it does not know.
  present=()
  for path in "${content[@]}"; do if git cat-file -e "origin/main:${path}" 2>/dev/null; then present+=("${path}"); fi; done
  git checkout --quiet origin/main -- "${present[@]}" >&2
fi
if [[ -n "${removed}" && "$2" == publish ]]; then
  while IFS= read -r file; do git rm --quiet --force -- "${file}" >&2; done <<<"${removed}"
fi
[[ -z "${files}" ]] || printf '%s\n' "${files}"
[[ -z "${removed}" ]] || sed 's/^/- /' <<<"${removed}"
# Every time, not only when a file changed, so a run that failed here can be repeated.
if [[ "$3" != articles && "$2" == publish && -d content/recipes && -f scripts/publish-recipes.js ]]; then
  # stdin is this script, so node must not read it.
  node scripts/publish-recipes.js </dev/null || echo "! recipes"
fi
REMOTE
)"
# A recipe can be listed twice: once as a copied file and once as published.
changed="$(awk '!seen[$0]++' <<<"${changed}")"
failed=0
if grep -qx '! recipes' <<<"${changed}"; then
  failed=1
  changed="$(grep -vx '! recipes' <<<"${changed}" || true)"
  echo "ERROR: The recipes were not published. The reason is above." >&2
fi

# A repeated run finds the files already copied, but its pages may still not be live.
recheck=""
if [[ "${MODE}" == publish && -n "${PUBLISH_VERIFY_FILES:-}" ]]; then
  recheck="$(grep -v '^$' <<<"${PUBLISH_VERIFY_FILES}" || true)"
fi

if [[ -z "${changed}" && -z "${recheck}" && "${failed}" == 0 ]]; then
  echo "    Nothing to publish. The server already has the content in main."
  exit 0
fi

[[ -z "${changed}" ]] || sed 's/^/    /' <<<"${changed}"
if grep -q '^- content/recipes/' <<<"${changed}"; then
  echo "NOTE: A deleted recipe is still live. Unpublish it in the admin."
fi
if [[ "${MODE}" == dry-run ]]; then
  echo "==> Dry run: nothing was changed"
  exit 0
fi

echo "==> Checking the live pages"
ATTEMPTS="${PUBLISH_VERIFY_ATTEMPTS:-1}"
DELAY_SEC="${PUBLISH_VERIFY_DELAY_SEC:-2}"
while IFS= read -r file; do
  case "${file}" in
    content/blog/*.json) url="${BASE_URL}/insights/$(basename "${file}" .json)" ;;
    content/news/*.json) url="${BASE_URL}/news/$(basename "${file}" .json)" ;;
    content/recipes/*.json) url="${BASE_URL}/recipes/$(basename "${file}" .json)" ;;
    public/images/blog/*) url="${BASE_URL}/${file#public/}" ;;
    *) continue ;;
  esac
  status=000
  attempt=1
  while (( attempt <= ATTEMPTS )); do
    status="$(curl -s -o /dev/null -m 25 -w '%{http_code}' "${url}" </dev/null || true)"
    if [[ "${status}" == 200 || "${attempt}" -eq "${ATTEMPTS}" ]]; then
      break
    fi
    sleep "${DELAY_SEC}"
    attempt=$((attempt + 1))
  done
  echo "    ${status} ${url}"
  [[ "${status}" == 200 ]] || failed=1
done < <(printf '%s\n%s\n' "${changed}" "${recheck}" | awk '!seen[$0]++')

if [[ "${failed}" == 1 ]]; then
  echo "ERROR: The files are on the server, but not everything is live. Check that the JSON is valid and the slug matches the file name." >&2
  exit 1
fi
echo "==> Published"
