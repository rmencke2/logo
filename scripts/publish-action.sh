#!/usr/bin/env bash
#
# Publish integrations/check-mcp-server as its own public repository, so owners do not download
# this whole site on every run. Uses the copy in main. Run it again after a change.
#
# Usage: npm run publish-action -- 1.0.0
#
# Moves the tag v1 to the new version, because owners' workflows use @v1.
#
set -euo pipefail
FOLDER=integrations/check-mcp-server
REPO="${ACTION_REPO:-rmencke2/check-mcp-server}"
SOURCE="${ACTION_SOURCE:-origin/main}"
VERSION="${1:-}"

[[ "${VERSION}" =~ ^1\.[0-9]+\.[0-9]+$ ]] || { echo "Give a version that starts with 1, for example 1.0.0" >&2; exit 1; }
cd "$(dirname "${BASH_SOURCE[0]}")/.."
# Connect to GitHub the same way as this repository does, so the same login works.
origin="$(git remote get-url origin 2>/dev/null || true)"
case "${origin}" in
  git@*|ssh://*) URL="git@github.com:${REPO}.git" ;;
  *) URL="https://github.com/${REPO}.git" ;;
esac
URL="${ACTION_REPO_URL:-${URL}}"
[[ "${SOURCE}" != origin/main ]] || git fetch --quiet origin main
git cat-file -e "${SOURCE}:${FOLDER}/action.yml" 2>/dev/null || { echo "${FOLDER} is not in ${SOURCE} yet. Ship it first" >&2; exit 1; }

if ! error="$(GIT_TERMINAL_PROMPT=0 git ls-remote "${URL}" 2>&1 >/dev/null)"; then
  [[ "${error}" =~ "not found"|"could not read Username" ]] || { echo "Could not reach ${URL}: ${error}" >&2; exit 1; }
  read -r -p "Create the PUBLIC repository ${REPO} on GitHub? [y/N] " answer
  [[ "${answer}" =~ ^[Yy] ]] || { echo "Stopped. Nothing was published."; exit 1; }
  gh repo create "${REPO}" --public --description "GitHub Action: check that your MCP server answers after a release, and add a status badge" --homepage "https://www.influzer.ai/mcp/badge"
fi
if [[ -n "$(git ls-remote "${URL}" "refs/tags/v${VERSION}")" ]]; then
  echo "Version ${VERSION} is already published. Use the next number" >&2; exit 1
fi

work="$(mktemp -d "${TMPDIR:-/tmp}/publish-action.XXXXXX")"
trap 'cd / && rm -rf "${work}"' EXIT
name="$(git config user.name)" email="$(git config user.email)"
git archive "${SOURCE}:${FOLDER}" | tar -x -C "${work}"
cd "${work}"
git init --quiet
git remote add origin "${URL}"
git symbolic-ref HEAD refs/heads/main
# Add to what is published already. The first time there is nothing yet.
if [[ -n "$(git ls-remote origin refs/heads/main)" ]]; then
  git fetch --quiet --no-tags origin main
  git update-ref refs/heads/main FETCH_HEAD
fi
git add -A
# Also commits when nothing was published before.
[[ -z "$(git status --porcelain)" ]] || git -c user.name="${name}" -c user.email="${email}" commit --quiet -m "Version ${VERSION}"
git tag "v${VERSION}"
git tag --force v1 >/dev/null
git push --quiet --atomic origin main "refs/tags/v${VERSION}" "+refs/tags/v1"
echo "Published ${REPO} ${VERSION}"
