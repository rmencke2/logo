#!/usr/bin/env bash
#
# Publish merged blog posts, news briefs and their images without a deploy.
#
# Copies only the content folders from origin/main to the server. The app reads
# them from disk on every request, so nothing restarts and no code changes.
#
# Usage (from your laptop, after the content is merged to main):
#   npm run content:publish
#   npm run content:publish -- --dry-run    # list what would change
#
# Posts deleted from main are removed too. Files that were never in git, and exist
# only on the server, are left alone.
#
# Settings: PUBLISH_SSH_HOST (influzer), PUBLISH_PATH (logo, relative to the
# server home folder), PUBLISH_BASE_URL (https://www.influzer.ai)
#
set -euo pipefail

HOST="${PUBLISH_SSH_HOST:-influzer}"
REMOTE_PATH="${PUBLISH_PATH:-logo}"
BASE_URL="${PUBLISH_BASE_URL:-https://www.influzer.ai}"
MODE=publish

for arg in "$@"; do
  case "${arg}" in
    --dry-run) MODE=dry-run ;;
    -h|--help) sed -n '3,17p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: ${arg} (try --help)" >&2; exit 1 ;;
  esac
done

echo "==> Checking ${HOST} for new content"
# Prints one changed path per line, with "- " before a removed one. Everything else goes to stderr.
changed="$(ssh "${HOST}" "bash -s -- '${REMOTE_PATH}' '${MODE}'" <<'REMOTE'
set -euo pipefail
cd "$1"
content=(content/blog content/news public/images/blog)
git fetch --quiet origin main >&2
# -R lists what origin/main would add (A) or modify (M).
files="$(git -c core.quotePath=false diff -R --no-renames --name-only --diff-filter=AM origin/main -- "${content[@]}")"
# Tracked here but gone from origin/main: deleted there. Untracked files are not in the index, so never listed.
removed="$(git -c core.quotePath=false diff --cached --no-renames --name-only --diff-filter=A origin/main -- "${content[@]}")"
if [[ -n "${files}" && "$2" == publish ]]; then
  # Checkout, not restore: it also updates the index, so a later pull is clean.
  git checkout --quiet origin/main -- "${content[@]}" >&2
fi
if [[ -n "${removed}" && "$2" == publish ]]; then
  while IFS= read -r file; do git rm --quiet --force -- "${file}" >&2; done <<<"${removed}"
fi
[[ -z "${files}" ]] || printf '%s\n' "${files}"
[[ -z "${removed}" ]] || sed 's/^/- /' <<<"${removed}"
REMOTE
)"

if [[ -z "${changed}" ]]; then
  echo "    Nothing to publish. The server already has the content in main."
  exit 0
fi

sed 's/^/    /' <<<"${changed}"
if [[ "${MODE}" == dry-run ]]; then
  echo "==> Dry run: nothing was changed"
  exit 0
fi

echo "==> Checking the live pages"
failed=0
while IFS= read -r file; do
  case "${file}" in
    content/blog/*.json) url="${BASE_URL}/insights/$(basename "${file}" .json)" ;;
    content/news/*.json) url="${BASE_URL}/news/$(basename "${file}" .json)" ;;
    public/images/blog/*) url="${BASE_URL}/${file#public/}" ;;
    *) continue ;;
  esac
  status="$(curl -s -o /dev/null -m 25 -w '%{http_code}' "${url}" </dev/null || true)"
  echo "    ${status} ${url}"
  [[ "${status}" == 200 ]] || failed=1
done <<<"${changed}"

if [[ "${failed}" == 1 ]]; then
  echo "ERROR: The files are on the server, but not every page loads. Check that the JSON is valid and the slug matches the file name." >&2
  exit 1
fi
echo "==> Published"
