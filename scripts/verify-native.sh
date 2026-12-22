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

echo "== assessment harness =="
node scripts/verify-assessment-harness.js

echo "== assessment premium mock path =="
node scripts/test-assessment-premium.js

echo "== assessment commercial intelligence =="
node scripts/test-assessment-commercial.js

echo "== opportunity evaluation =="
node scripts/test-opportunity-evaluation.js

echo "== research diagnostics =="
node scripts/test-research-diagnostics.js

echo "== workflow semantics =="
node scripts/test-workflow-semantics.js

echo "== recommendation consistency =="
node scripts/test-recommendation-consistency.js

echo "== senior advisor composition =="
node scripts/test-senior-advisor.js
node scripts/check-phase-6r-d-render.js

echo "== implementation playbooks =="
node scripts/test-playbook.js
node scripts/test-playbook-commercial.js
node scripts/test-playbook-completeness.js
node scripts/test-playbook-generalization.js
node scripts/test-blueprint.js

echo "== commercial advisory =="
node scripts/test-commercial-advisory.js

echo "== intelligence experiment fixture =="
node scripts/test-intelligence-experiment.js

echo "== intelligence foundation =="
node scripts/test-intelligence-foundation.js

echo "== intelligence store =="
node scripts/test-intelligence-store.js

echo "== intelligence deep extraction =="
node scripts/test-intelligence-deep.js

echo "== intelligence adaptive architecture =="
node scripts/test-intelligence-adaptive.js

echo "== assessment intelligence integration =="
node scripts/test-assessment-intelligence.js

echo "== pricing research =="
node scripts/test-pricing-research.js

echo "== assessment checkpoints =="
node scripts/test-checkpoints.js

echo "== isolated sqlite =="
node scripts/test-isolated-db.js

echo "== webmcp api generations =="
node scripts/test-webmcp-api-generations.js

echo "== webmcp chatgpt plugin category =="
node scripts/test-webmcp-mcp-apps.js

echo "== webmcp trust score =="
node scripts/test-webmcp-trust-score.js

echo "== assistant qualification =="
node scripts/test-assistant-qualification.js

echo "== evidence qualification =="
node scripts/test-evidence-qualification.js

echo "== evidence freshness =="
node scripts/test-evidence-freshness.js

echo "== approved fields draft =="
node scripts/test-approved-fields-draft.js

echo "== phase 7g regression =="
node scripts/test-phase-7g-regression.js

echo "== phase 7h controls, discovery, regression =="
node scripts/test-phase-7h-controls.js
node scripts/test-discovery.js
node scripts/test-phase-7h-regression.js

echo "== phase 7i controls, packets, advisor, model boundary =="
node scripts/test-phase-7i-controls.js
node scripts/test-phase-7i-packets.js
node scripts/test-advisor.js
node scripts/test-model-boundary.js
node scripts/test-phase-7i-safety.js
node scripts/test-phase-7i-spending.js
node scripts/test-phase-7i-evaluation.js
node scripts/test-phase-7i-release.js
node scripts/test-reasoning-pilot.js
node scripts/test-business-beta.js

echo "verify-native ok"
