#!/usr/bin/env bash
#
# Take a committed branch live: open the pull request, wait for its checks,
# merge it, then do only what the change needs on the server.
#
#   Posts, briefs, images and recipes    copied to the server, no restart
#   Docs, tests and CI only              nothing to do on the server
#   Anything else                        full deploy, which restarts the app
#
# Usage (from your laptop):
#   npm run ship                       # the branch you are on
#   npm run ship -- my-branch          # another branch, without switching to it
#   npm run ship -- 314                # a pull request; if it is merged already, only the server step runs
#
# Options:
#   --dry-run     show the plan and change nothing
#   --yes         do not ask before starting
#   --redeploy    deploy even if the server already has this change (after a failed deploy)
#
# It never commits for you, never force-pushes and never merges on a failed check.
#
# Settings: PUBLISH_SSH_HOST (influzer), PUBLISH_PATH (logo, relative to the
# server home folder), PUBLISH_BASE_URL (https://www.influzer.ai)
#
set -euo pipefail

HOST="${PUBLISH_SSH_HOST:-influzer}"
REMOTE_PATH="${PUBLISH_PATH:-logo}"
BASE_URL="${PUBLISH_BASE_URL:-https://www.influzer.ai}"
POLL_S="${SHIP_POLL_S:-5}"
DRY_RUN=0 YES=0 REDEPLOY=0 TARGET=""

die() { echo "ERROR: $*" >&2; exit 1; }

for arg in "$@"; do
  case "${arg}" in
    --dry-run) DRY_RUN=1 ;;
    --yes) YES=1 ;;
    --redeploy) REDEPLOY=1 ;;
    -h|--help) sed -n '3,24p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    -*) die "Unknown option: ${arg} (try --help)" ;;
    *) [[ -z "${TARGET}" ]] || die "Give one branch or pull request"; TARGET="${arg}" ;;
  esac
done

# What one changed file needs. Anything not listed here gets a full deploy.
# Keep the content folders the same as in publish-content.sh.
needs() {
  case "$1" in
    content/blog/*|content/news/*|public/images/blog/*|content/recipes/*|scripts/publish-recipes.js) echo content ;;
    docs/*.md|docs/TASKS.yaml|README.md|AGENTS.md|.github/*|scripts/test-*|scripts/testing/*) echo nothing ;; # not all of docs/: the app reads a logo there
    scripts/ship.sh|scripts/publish-content.sh|scripts/verify*.sh) echo nothing ;; # run on a laptop or in CI only
    *) echo deploy ;;
  esac
}

git fetch --quiet origin main
PR="" BRANCH="" STATE=NEW HEAD_SHA="" MERGE_SHA="" PUSH=0

if [[ "${TARGET}" =~ ^[0-9]+$ ]]; then
  PR="${TARGET}"
  info="$(gh pr view "${PR}" --json state,headRefOid,baseRefName,headRefName,mergeCommit --jq '[.state, .headRefOid, .baseRefName, .headRefName, (.mergeCommit.oid // "")] | join(" ")')"
  read -r STATE HEAD_SHA base BRANCH MERGE_SHA <<<"${info}"
  [[ "${base}" == main ]] || die "Pull request ${PR} goes into ${base}, not main"
  [[ "${STATE}" != CLOSED ]] || die "Pull request ${PR} was closed without merging"
  [[ "${STATE}" == MERGED ]] || git fetch --quiet origin "refs/pull/${PR}/head"
else
  BRANCH="${TARGET:-$(git symbolic-ref --quiet --short HEAD || true)}"
  [[ -n "${BRANCH}" ]] || die "No branch is checked out. Name one: npm run ship -- my-branch"
  [[ "${BRANCH}" != main ]] || die "You are on main. Put the change on its own branch first"
  local_sha="$(git rev-parse --verify --quiet "refs/heads/${BRANCH}^{commit}" || true)"
  remote_sha="$(git ls-remote origin "refs/heads/${BRANCH}" | cut -f1)"
  [[ -n "${local_sha}${remote_sha}" ]] || die "There is no branch called ${BRANCH}"
  [[ -z "${remote_sha}" ]] || git fetch --quiet origin "refs/heads/${BRANCH}"
  HEAD_SHA="${local_sha:-${remote_sha}}"
  if [[ -n "${local_sha}" && "${local_sha}" != "${remote_sha}" ]]; then
    if [[ -z "${remote_sha}" ]] || git merge-base --is-ancestor "${remote_sha}" "${local_sha}"; then PUSH=1
    elif git merge-base --is-ancestor "${local_sha}" "${remote_sha}"; then HEAD_SHA="${remote_sha}"
    else die "${BRANCH} here and on GitHub have different commits. Bring them together first"; fi
  fi
  if git merge-base --is-ancestor "${HEAD_SHA}" origin/main; then
    die "Everything on ${BRANCH} is already in main. Commit your change first, or give the pull request number to run its server step"
  fi
  PR="$(gh pr list --head "${BRANCH}" --base main --state open --json number --jq '.[0].number // empty')"
  if [[ "${BRANCH}" == "$(git symbolic-ref --quiet --short HEAD || true)" && -n "$(git status --porcelain)" ]]; then
    echo "NOTE: You have uncommitted changes. They are not included."
  fi
fi

if [[ "${STATE}" == MERGED ]]; then
  range=("${MERGE_SHA}^1" "${MERGE_SHA}")
else
  range=("$(git merge-base origin/main "${HEAD_SHA}")" "${HEAD_SHA}")
fi
files="$(git -c core.quotePath=false diff --no-renames --name-only "${range[@]}")"
[[ -n "${files}" ]] || die "This change contains no files"

PLAN=nothing reason=""
while IFS= read -r file; do
  case "$(needs "${file}")" in
    deploy) PLAN=deploy; [[ -n "${reason}" ]] || reason="${file}" ;;
    content) [[ "${PLAN}" == deploy ]] || PLAN=content ;;
  esac
done <<<"${files}"

count="$(wc -l <<<"${files}" | tr -d ' ')"
echo "==> ${BRANCH}${PR:+ (pull request ${PR})}: ${count} file(s)"
sed -n '1,15s/^/    /p' <<<"${files}"
(( count <= 15 )) || echo "    and $((count - 15)) more"
echo "==> Plan"
if [[ "${STATE}" != MERGED ]]; then
  (( PUSH == 0 )) || echo "    push the branch"
  [[ -n "${PR}" ]] || echo "    open a pull request"
  echo "    wait for the checks, then merge"
fi
case "${PLAN}" in
  deploy) echo "    FULL DEPLOY: pages do not answer for up to a minute or so (because of ${reason})" ;;
  content) echo "    publish content only: no deploy, no restart" ;;
  nothing) echo "    nothing to do on the server" ;;
esac
if (( DRY_RUN )); then echo "==> Dry run: nothing was changed"; exit 0; fi
if (( ! YES )); then
  [[ -t 0 ]] || die "Nobody is here to confirm. Add --yes to go ahead"
  read -r -p "Go ahead? [y/N] " answer
  [[ "${answer}" =~ ^[Yy] ]] || { echo "Stopped. Nothing was changed."; exit 1; }
fi

if [[ "${STATE}" != MERGED ]]; then
  if (( PUSH )); then
    echo "==> Pushing ${BRANCH}"
    git push --quiet origin "${HEAD_SHA}:refs/heads/${BRANCH}"
  fi
  if [[ -z "${PR}" ]]; then
    echo "==> Opening the pull request"
    title="$(git log -1 --format=%s "${HEAD_SHA}")"
    if [[ "$(git rev-list --count "${range[0]}..${HEAD_SHA}")" == 1 ]]; then
      body="$(git log -1 --format=%b "${HEAD_SHA}" | sed '/^Co-Authored-By:/d')"
    else
      body="$(git log --reverse --no-merges --format='- %s' "${range[0]}..${HEAD_SHA}")"
    fi
    url="$(gh pr create --base main --head "${BRANCH}" --title "${title}" --body "${body}")"
    PR="${url##*/}"
    [[ "${PR}" =~ ^[0-9]+$ ]] || die "Could not read the pull request number from: ${url}"
    echo "    ${url}"
  fi

  echo "==> Waiting for the checks"
  # They take a moment to appear after a push. No checks at all is never treated as a pass.
  ready=0
  for _ in $(seq 1 24); do
    seen="$(gh pr view "${PR}" --json headRefOid,statusCheckRollup --jq '"\(.headRefOid) \(.statusCheckRollup | length)"')"
    if [[ "${seen%% *}" == "${HEAD_SHA}" && "${seen##* }" != 0 ]]; then ready=1; break; fi
    sleep "${POLL_S}"
  done
  (( ready )) || die "No checks started for pull request ${PR}. It may conflict with main. Nothing was merged"
  gh pr checks "${PR}" --watch --fail-fast || die "The checks did not pass. Nothing was merged or deployed"

  echo "==> Merging"
  # Only the commit shown in the plan can be merged.
  gh pr merge "${PR}" --merge --match-head-commit "${HEAD_SHA}"
  MERGE_SHA="$(gh pr view "${PR}" --json mergeCommit --jq '.mergeCommit.oid // empty')"
  [[ -n "${MERGE_SHA}" ]] || die "GitHub has not merged pull request ${PR} yet. Once it has, run: npm run ship -- ${PR}"
fi

retry="To try again: npm run ship -- ${PR}"
publish_content() {
  # Run the copy in main, so this works from a branch that does not have it.
  git fetch --quiet origin main
  script="$(mktemp "${TMPDIR:-/tmp}/publish-content.XXXXXX")"
  trap 'rm -f "${script}"' EXIT
  git show origin/main:scripts/publish-content.sh > "${script}"
  bash "${script}" || die "It is merged, but publishing failed. ${retry}"
}
case "${PLAN}" in
  nothing) echo "==> Done. It is in main, and the server needs nothing."; exit 0 ;;
  content) publish_content; exit 0 ;;
esac

if (( ! REDEPLOY )) && ssh "${HOST}" "cd '${REMOTE_PATH}' && git merge-base --is-ancestor ${MERGE_SHA} HEAD 2>/dev/null" </dev/null; then
  echo "==> The server already has this change, so it was not deployed again. To deploy anyway, add --redeploy"
  exit 0
fi
echo "==> Deploying"
ssh "${HOST}" "cd '${REMOTE_PATH}' && ./scripts/deploy.sh main logo-generator --server" </dev/null || die "It is merged, but the deploy failed. ${retry} --redeploy"

echo "==> Checking ${BASE_URL}"
# /healthz answers while the app is still loading and pages wait. /readyz answers 200 once they do not.
for _ in $(seq 1 12); do
  status="$(curl -s -o /dev/null -m 10 -w '%{http_code}' "${BASE_URL}/readyz" </dev/null || true)"
  # An older version, for example after a revert, has no /readyz. deploy.sh has already checked it.
  if [[ "${status}" == 404 ]]; then status="$(curl -s -o /dev/null -m 10 -w '%{http_code}' "${BASE_URL}/healthz" </dev/null || true)"; fi
  if [[ "${status}" == 200 ]]; then
    echo "==> Live"
    # A deploy brings the recipe files but does not put them in the database.
    if grep -q '^content/recipes/' <<<"${files}"; then publish_content; fi
    exit 0
  fi
  sleep "${POLL_S}"
done
die "The deploy finished, but ${BASE_URL} is not ready: it answers ${status}"
