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

echo "== mcp validation targets =="
node scripts/test-mcp-validate-targets.js

echo "== mcp manual stars =="
node scripts/test-mcp-manual-stars.js

echo "== mcp top 100 curated =="
node scripts/test-mcp-top100-curated.js

echo "== mcp top 100 reachability =="
node scripts/test-mcp-top100-reachability.js

echo "== mcp source fallback =="
node scripts/test-mcp-source-fallback.js

echo "== mcp server page =="
node scripts/test-mcp-server-page.js

echo "== header section =="
node scripts/test-header-section.js

echo "== mcp pricing =="
node scripts/test-mcp-pricing.js

echo "== listing claim proofs =="
node scripts/test-mcp-listing-claims.js

echo "== status badge =="
node scripts/test-mcp-badge.js
node scripts/test-mcp-badge-page.js
node scripts/test-check-mcp-server-action.js
node scripts/test-mcp-badge-after-submit.js
node scripts/test-mcp-old-addresses.js
node scripts/test-mcp-probe-queue.js
node scripts/test-mcp-manual-preserve.js
node scripts/test-mcp-approval-email.js

echo "== listing owner alerts =="
node scripts/test-mcp-owner-alerts.js

echo "== agent readability =="
node scripts/test-agent-readability.js

echo "== mcp discovery relevance =="
node scripts/test-mcp-discovery-relevance.js

echo "== mcp directory search =="
node scripts/test-mcp-directory-query.js
node scripts/test-mcp-directory-search.js
node scripts/test-mcp-list-order.js

echo "== mcp discovery promo =="
node scripts/test-mcp-discovery-promo.js

echo "== vendor graph =="
node scripts/test-vendor-graph.js
node scripts/test-mcp-publisher.js
bash scripts/test-mcp-trust-rollout.sh

echo "== webmcp live checks =="
node scripts/test-webmcp-live-checks.js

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

echo "== commercial advisory =="
node scripts/test-commercial-advisory.js

echo "== intelligence experiment fixture =="
node scripts/test-intelligence-experiment.js

echo "== intelligence foundation =="
node scripts/test-intelligence-foundation.js

echo "== pricing research =="
node scripts/test-pricing-research.js

echo "== assessment checkpoints =="
node scripts/test-checkpoints.js

echo "== search console =="
node scripts/test-search-console.js

echo "== isolated sqlite =="
node scripts/test-isolated-db.js

echo "== mcp registry mirror =="
node scripts/test-mcp-registry-sync.js
node scripts/test-mcp-registry-match.js

echo "== mcp trust =="
node scripts/test-mcp-trust-verdict.js
node scripts/test-mcp-trust-checks.js
node scripts/test-mcp-trust-view.js

echo "== webmcp api generations =="
node scripts/test-webmcp-api-generations.js

echo "== webmcp chatgpt plugin category =="
node scripts/test-webmcp-mcp-apps.js

echo "== sponsor spot =="
node scripts/test-sponsor-spot.js
echo "== webmcp website claims =="
node scripts/test-webmcp-claims.js
echo "== webmcp tool inspector =="
node scripts/test-webmcp-inspector.js

echo "== webmcp trust score =="
node scripts/test-webmcp-trust-score.js

node scripts/test-business-beta.js
node scripts/test-business-beta-prelaunch.js
node scripts/test-business-beta-retention.js
node scripts/test-business-assessment-founder.js
node scripts/test-business-blueprint.js
bash scripts/test-watchdog-deploy-pause.sh
bash scripts/test-host-health-swap.sh
bash scripts/test-deploy-install-fallback.sh
bash scripts/test-publish-content.sh
bash scripts/test-ship.sh
node scripts/test-publish-recipes.js
bash scripts/test-mcp-nightly.sh
node scripts/test-startup-gate.js
node scripts/test-directory-load.js
bash scripts/test-wait-until-ready.sh
node scripts/test-keep-fresh.js
node scripts/test-mcp-listing-traffic.js
echo "== analytics queries =="
node scripts/test-analytics-queries.js
node scripts/test-agent-router.js
node scripts/test-discovery-demand.js
node scripts/test-vendor-pages.js
node scripts/test-mcp-recipes.js
node scripts/test-mcp-allowlist.js
node scripts/test-install-packages.js
node scripts/test-submit-flow.js
node scripts/test-submit-flow-pages.js
node scripts/test-mcp-review-evidence.js
node scripts/test-home-test.js
node scripts/test-voice-search.js

echo "verify-native ok"
