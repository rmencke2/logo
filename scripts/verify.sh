#!/usr/bin/env bash
# Fail-closed bootstrap wrapper. Lead must supply actual repository-native checks.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"
if [[ ! -x scripts/verify-native.sh ]]; then
  echo 'BLOCKED: configure scripts/verify-native.sh with actual repository checks before claiming verification.' >&2
  exit 2
fi
exec scripts/verify-native.sh
