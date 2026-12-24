# Current state

Later assessment status is in `docs/assessment/PHASE_5A_HANDOFF.md`. This file is the 16 Dec 2026 audit and is not the current Harbor score record. On the assessment branch, commercial SQLite tables exist behind `COMMERCIAL_ASSESSMENTS`. That flag defaults off.

Audit date: 16 Dec 2026 (Europe/Rome). Branch under review: `cursor/engineering-harness-readiness-4211`. Production was not deployed, and production credentials were not read. `.env` and `.deploy.env` were not opened.

## What the product is today

Influzer.ai is a working logo generator plus a public MCP and WebMCP directory. The paid commercial product in `docs/PRODUCT_SPEC.md` (capability graph, business assessment, org entitlements, consented leads) is not built. The directory is the acquisition surface the spec wants to keep.

| Surface | Evidence |
|---|---|
| Runtime | Node `>=22.23.4` (local `v22.24.0`), Express `5.3.0`, CommonJS, EJS. Entry `server.js`. Port 4000. |
| Accounts | SQLite `users`, `sessions`, `usage_logs`, `abuse_tracking`, `password_resets`, `custom_user_limits` in `database.js`. Email/password sessions plus Passport Google and Facebook (`auth.js`). Apple Sign In is only a log line. The strategy is not registered. |
| Plans today | `users.subscription_tier` defaults to `free`. `pro` and `premium` only change logo generation rate limits (`abuseProtection.js`). There is no organization, entitlement, or subscription table. |
| Directory | JSON catalogs, not SQL. `data/mcp-servers.json` curated 100. `data/servers-generated.json` 15,412 servers. `data/servers-top100.json` 100. `data/mcp-business-top100.json` 100 items, 98 `listed`. `data/webmcp-sites.json.gz` 9,276 sites (minified+gzip; homepage cards in `data/webmcp-home-preview.json`). |
| Discovery MCP | `POST/GET /mcp/discovery`. Tools: `search_mcp_servers`, `get_mcp_server`, `recommend_mcp_servers`, `list_mcp_topics`, `compare_mcp_servers`, `generate_mcp_config`, `build_mcp_stack`, `check_mcp_server_health`, `generate_mcp_stack_export`. |
| Public pages | `/`, `/mcp`, `/mcp/business`, `/mcp/browse`, `/mcp/:slug`, `/webmcp`, logo/favicon/video tools, `/blog`, `/news`, `/insights`, legal pages. There is no `/capabilities`, `/providers`, `/use-cases`, `/stack-advisor`, `/for-vendors`, or `/pricing` product. |
| Vendor proof | `services/mcpListingClaimService.js` grants a claim when email-domain, `/.well-known/owners.json`, `/.well-known/influzer-claim.txt`, or GitHub file proof passes. Claims are JSON files under `data/mcp-claims/` (gitignored). |
| Sponsored money | `services/mcpPromoteService.js` can open a Stripe Checkout session when `STRIPE_SECRET_KEY` and `STRIPE_PROMOTE_PRICE_ID` are set. Copy says the placement is labeled and does not buy Top 100 rank. No Stripe webhook handler exists in the repo. |
| Safety already present | Helmet and CSP nonce, CSRF, rate limits, SSRF checks on claim fetches (`assertSafePublicUrl`), MCP listing poison scan (`mcpSourceSafety.js`), path traversal checks on generated images. |
| Admin | `services/adminService.js` lists users and can block accounts. `is_admin` is a user flag, not a separate platform role. |
| Deploy | Lightsail scripts (`npm run deploy:remote`, `deploy:prod`). CI workflows refresh catalogs on a schedule and can commit back to the default branch. No pull-request required check existed before `.github/workflows/verify.yml`. |
| Tests before this audit | Many `npm run test-mcp-*` scripts. `npm test` printed an error and exited 1. `npm run lint:js` crashes. |

## Baseline commands and results

Recorded on this machine before treating the harness as green.

| Command | Result |
|---|---|
| `node --test scripts/test-security-utils.js` | Pass, 7 tests |
| `node scripts/test-mcp-source-safety.js` | Pass |
| `node scripts/test-mcp-pricing.js` | Pass |
| `node scripts/test-mcp-discovery-relevance.js` | Fail on unmodified `main`. Stack for “Zendesk + Linear” returned `zendesk` and `linear` and an empty gap list. The test still required a Zendesk gap from when that listing was missing. This branch updates the assertion to require both official matches and no Zendesk gap. |
| `npx eslint server.js` | Fail. ESLint 8.46.0 has no export `eslint/config`. `eslint.config.js` is an Expo flat config and `eslint-config-expo` is not a dependency of this server. |
| `npm test` (old script) | Fail by design: `echo "Error: no test specified" && exit 1` |

Not run, on purpose: catalog refresh, live MCP probes, newsletter send, deploy, anything that needs secrets or writes to production.

## Gaps against the commercial spec

- No Organization, Membership, Assessment, Evidence, UseCase, Capability, Lead, Consent, Entitlement, APIKey, or AuditLog tables.
- Ranking is lexical MCP search (`mcpDiscoveryRelevance.js`): exact slug, prefix, tool name, then quality as a tie-break. It is not the spec’s 40/25/15/10/10 task-to-capability ranker. Do not pretend those weights are live.
- Discovery is unauthenticated. There are no scoped hashed API keys.
- Billing cannot grant an assessment. Sponsored checkout has no signed, idempotent webhook.
- No sample business assessment, sandbox price IDs, staging host, approval channel, or model-cost ceiling were provided with the spec. See `docs/PROJECT_STATUS.md`.
- `subscription_tier` must not be reused as the commercial plan id. Logo limits and assessment entitlements are different products.

## What to reuse

- Keep `/mcp/*`, `/mcp/discovery` tool names, logo routes, and the JSON catalogs.
- Keep claim proofs, source-safety scans, SSRF guards, and the “sponsored does not change organic rank” rule.
- Add commercial tables in the existing SQLite file via explicit migrations, behind `COMMERCIAL_ASSESSMENTS` (default off).
- Add assessment billing as a new Stripe test-mode price, with a webhook. Do not overload the promote price.

## Rollback

This audit adds docs, a verification script, an unused flag module, and one golden-test correction. Revert the commit. No schema migration and no production config change.
