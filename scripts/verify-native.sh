#!/usr/bin/env bash
# Repository-native checks for Influzer. Fail closed. No placeholder success.
# See docs/decisions/0004-verification-gates.md for checks that are intentionally absent.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"

echo "node $(node -v)"
node -e 'const [maj,min,pat]=process.versions.node.split(".").map(Number); if (maj<22 || (maj===22 && (min<23 || (min===23 && pat<4)))) { console.error("node must be >=22.23.4"); process.exit(1); }'

echo "== security utils =="
node --test scripts/test-security-utils.js

echo "== mcp source safety =="
node scripts/test-mcp-source-safety.js

echo "== mcp listing sanitiser and injection fixtures =="
node scripts/test-mcp-listing-sanitizer.js

echo "== mcp submit_mcp_server =="
node scripts/test-mcp-submit-server.js

echo "== mcp submit assessment profile =="
node scripts/test-mcp-submit-profile.js

echo "== mcp listing backfill =="
node scripts/test-mcp-listing-backfill.js

echo "== mcp install snippets =="
node scripts/test-mcp-install-snippets.js

echo "== mcp pricing =="
node scripts/test-mcp-pricing.js

echo "== listing claim proofs =="
node scripts/test-mcp-listing-claims.js

echo "== agent readability =="
node scripts/test-agent-readability.js

echo "== mcp discovery relevance =="
node scripts/test-mcp-discovery-relevance.js

echo "== mcp tool contract =="
node scripts/test-mcp-tool-contract.js

echo "== commercial flags =="
node scripts/test-commercial-flags.js

echo "== commercial catalog =="
node scripts/test-commercial-catalog.js

echo "== commercial rank =="
node scripts/test-commercial-rank.js

echo "== commercial assessment =="
node scripts/test-commercial-assessment.js

echo "== commercial billing =="
node scripts/test-commercial-billing.js

echo "== commercial page =="
node scripts/test-commercial-page.js

echo "== isolated sqlite =="
node scripts/test-isolated-db.js

echo "== webmcp api generations =="
node scripts/test-webmcp-api-generations.js

echo "== webmcp chatgpt plugin category =="
node scripts/test-webmcp-mcp-apps.js

echo "== webmcp trust score =="
node scripts/test-webmcp-trust-score.js

echo "verify-native ok"
