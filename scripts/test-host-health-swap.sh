#!/usr/bin/env bash
# The swap check of host-health.sh. Only its function is run: the whole script can restart services.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
T="$(mktemp -d "${TMPDIR:-/tmp}/host-health.XXXXXX")"; trap 'rm -rf "${T}"' EXIT
fail() { echo "FAIL: $*" >&2; exit 1; }

eval "$(sed -n '/^swap_active() {/,/^}/p' "${ROOT}/scripts/host-health.sh")"
declare -F swap_active >/dev/null || fail "swap_active not found"

header='Filename Type Size Used Priority'
printf '%s\n/swapfile file 2097148 177152 -2\n' "${header}" > "${T}/on"
printf '%s\n' "${header}" > "${T}/off"
: > "${T}/empty"
swap_active "${T}/on" || fail "active swap reported as missing"
! swap_active "${T}/off" || fail "missing swap not noticed"
! swap_active "${T}/empty" || fail "empty list not noticed"
! swap_active "${T}/none" || fail "unreadable list not noticed"

# Files in /proc have size 0 although they have content, so -s raised an alert every 30 minutes with swap on.
! grep -vE '^[[:space:]]*#' "${ROOT}/scripts/host-health.sh" | grep -qE -- '-s "?/proc/' || fail "-s on a file in /proc"
if [[ -r /proc/swaps ]] && grep -q '^/' /proc/swaps; then swap_active || fail "swap of this machine not seen"; fi
echo "host health swap check ok"
