# Architecture

## Runtime

Modular monolith. `server.js` boots services in order: health, core (session, auth, CSRF, rate limit), analytics, static pages, newsletter and news, MCP submissions and recipes, WebMCP, logo, favicon, video, utilities, admin. Catalog reads are synchronous JSON with in-process caches (`mcpDirectoryService`). Jobs that refresh catalogs run in GitHub Actions, not in the request path.

```
browser / MCP host
        |
   Express (server.js)
        |
        +-- accounts: SQLite users + sessions
        +-- directory: data/*.json  (MCP + WebMCP)
        +-- discovery: mcpDiscoveryTools + relevance ranker
        +-- claims: JSON files + outbound proof fetch
        +-- promote: Stripe Checkout session (no webhook)
        +-- logo / favicon / video generators
```

There is no separate worker process, no vector index, and no migration runner. Schema changes today are `CREATE TABLE IF NOT EXISTS` inside `initDatabase()`.

## Assessment engine, implemented on the assessment branch

The premium path is `services/assessmentEngine/premium.js`. It is present on `cursor/intelligence-experiment-aee2` and is not on `main` at `675472e`. Finance remains deterministic. Live research fetches public pages under SSRF checks. A seeded fixture can replace live search for the Harbor experiment. Stored vendor intelligence, submission enrichment, and assessment lookup of that store are proposed in `docs/assessment/PHASE_5A_HANDOFF.md`. They are not implemented.

## Proposed commercial modules

Add modules beside the directory. Do not replace it.

| Module | Where it lives | Rule |
|---|---|---|
| Catalog read | existing JSON + directory service | Source of provider/integration rows. Link by slug. Do not copy 15,412 servers into new tables in the first slice. |
| Organizations | new SQLite tables | Tenant id comes from membership, never from a client-supplied org id alone. |
| Assessment | new SQLite tables + flag | Intake, preview, report JSON. `COMMERCIAL_ASSESSMENTS` default off. |
| Ranking for assessments | new function | May call the directory. Must not change `textRelevance` weights or MCP tool results. |
| Billing | new webhook route | Test mode until `LIVE_BILLING` is on and the owner approves. Separate from promote checkout. |
| Analytics events | new allowlisted event table | Not a dump of search text. |

Async report generation can start as an in-process status row (`queued`, `running`, `ready`, `failed`) with a single retry. A queue dependency is not justified until a run actually blocks the server.

## Public URL policy

Existing paths stay. New commercial paths are additive (`/stack-advisor`, `/pricing`, `/for-vendors`, `/api/v1/...` when those tickets start). `/mcp/:slug` remains the provider page until a later, explicit redirect decision.

## Alternatives rejected

- Rewrite onto a new framework or hosted database: the spec forbids a wholesale rewrite, and SQLite already holds accounts.
- Treat the 15,412-server file as the commercial catalog of record without evidence status: most rows are not verified business capabilities. The business Top 100 is the seed list, still with unknown pricing and compatibility unless a source says otherwise.
- Reuse `subscription_tier` for $499 assessments: it gates logo quotas only.

## Release and rollback

Feature flags default off, so shipping the schema does not change public behavior until a route reads it. Rollback is revert the migration commit and leave unused tables, or restore the SQLite file from the host backup the owner already uses for `logo_generator.db`. This repo has no tested backup/restore runbook yet. That is a launch blocker (`REL-01`), not a Wave 0 blocker.

Decision records: `docs/decisions/`.
