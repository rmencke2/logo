#!/usr/bin/env bash
# The starter checker is Harbor-specific. It must pass the vendored golden PDF
# and fail the rejected V2 PDF. It is not the gate for any other business.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"
checker="docs/assessment/golden/verify_golden.py"
golden_pdf="docs/assessment/golden/Harbor-Ledger-Golden-Assessment.pdf"
golden_json="docs/assessment/golden/Harbor-Ledger-Golden-Content.json"
rejected="docs/assessments/v2/harbor-ledger.pdf"

if ! command -v pdftotext >/dev/null 2>&1; then
  echo "BLOCKED: pdftotext is required to run the golden reference checker." >&2
  exit 2
fi

python3 "$checker" "$golden_pdf" --json "$golden_json"

if python3 "$checker" "$rejected"; then
  echo "The rejected V2 Harbor PDF passed the golden reference checker." >&2
  exit 1
fi

if grep -R --include='*.js' -n 'Harbor-Ledger-Golden' services; then
  echo "The assessment generator imports the golden Harbor reference." >&2
  exit 1
fi

echo "golden reference passed; rejected V2 failed; generator does not import the reference"
