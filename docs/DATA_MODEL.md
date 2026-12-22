# Data model

## Stored today

SQLite path: `DB_PATH` or `logo_generator.db` next to `database.js`. Tables created in `initDatabase()`:

- `users` — integer id, unique email, password hash, OAuth provider, `subscription_tier` default `free`, `is_admin`, `is_blocked`.
- `sessions` — session id, user id, expiry.
- `usage_logs` — rate-limit counters for logo endpoints.
- `custom_user_limits`, `abuse_tracking`, `password_resets`.

Directory data is JSON:

- Server listings: slug, name, category, description, transport, tools, docs URL, `official`, pricing object when present (`free|freemium|paid|usage|contact` plus summary text, not a numeric amount).
- Business Top 100: rank, service, category, slug, access, auth, official and readiness labels. Those labels are report-sourced. The file says they are not a SAFE badge.
- Claims: one JSON file per claim id, gitignored.
- Promote requests: gitignored JSON list. Not a ledger.

No foreign keys tie a listing to a user except claim files that store an email and slug.

## Assessment intelligence

Implemented assessment evidence today is per report: fetched page URL, excerpt, retrieval time, and price status. `services/assessmentEngine/data/evidence-claims.json` holds a small dated claim set.

Phase 5A stores versioned intelligence in `data/intelligence/store.json`. Each claim keeps source URL, excerpt, retrieval time, extraction method, verification method, verification status, product, plan, version, geography, and refresh days. A verified claim cannot be stored without source, time, and evidence. Listings stay in the existing JSON catalogs and are linked by slug. See `docs/decisions/0013-intelligence-json-store.md`. Do not add a graph database.

Phase 5B keeps that JSON store and adds lock, atomic replace, backup recovery, and content-hash idempotency. Deep profiles live under `data/intelligence/deep/profiles/`. See `docs/decisions/0014-keep-json-intelligence-store.md`.

Phase 5C keeps the JSON store and adds adaptive job, budget, fingerprint, and benchmark files under `data/intelligence/adaptive/`. Intelligence depth is stored separately from claim verification status. See `docs/decisions/0015-adaptive-intelligence-local-first.md`.

## Commercial slice tables

`scripts/migrations/001_commercial_slice.sql` and `scripts/migrations/002_assessment_versions.sql` define commercial providers, capabilities, evidence, pricing snapshots, organizations, assessments, reports, entitlements, and payment events. They are applied in tests or when `COMMERCIAL_ASSESSMENTS` is on. They are not the public JSON directory. Phase 5A did not migrate those tables. Intelligence versions live in the JSON store.

## Target entities still outside the first public product

Map the spec onto this store. Do not introduce a second database. The rows below remain the product mapping. Some commercial tables already exist behind the flag. Do not recreate them.

| Spec entity | Mapping |
|---|---|
| User | existing `users` |
| Organization, Membership | `commercial_orgs` and `commercial_memberships` exist behind `COMMERCIAL_ASSESSMENTS`. Roles in the spec remain `owner`, `admin`, `member`, `vendor_analyst`. `users.is_admin` remains the platform admin bit. |
| Provider | MCP server slug. `commercial_providers` exists behind the same flag. Do not rewrite `servers-generated.json`. |
| Integration | the server row’s transport, endpoint, auth. One integration per listing until a listing exposes more than one. |
| Capability, UseCase | new tables. Seed from real tool names and the business Top 100 categories. Unknown tools stay uncategorized. |
| Evidence | source URL, observed time, type, confidence, excerpt hash. Manual catalog text is `vendor_claimed` or `report_sourced`, not `verified`, unless a probe recorded a pass. |
| PricingSnapshot | only when a source gives currency and amount. Missing price is null. The existing pricing summary string is a claim, not a snapshot. |
| Assessment, Recommendation, Report | `commercial_assessments` and `commercial_reports` exist behind `COMMERCIAL_ASSESSMENTS`, with organization scope. |
| Event | allowlisted names only. No raw prompt text. |
| Lead, Consent, LeadDelivery | not in the first slice. |
| Subscription, Entitlement, PaymentEvent | `commercial_entitlements` and `commercial_payment_events` exist behind the flag. `subscription_tier` stays the logo quota field. Live billing stays off. |
| APIKey | hash only, prefix, scopes, `revoked_at`. Not in the first slice. |
| AuditLog, IngestionRun | audit when claims or entitlements change. Ingestion runs already exist as GitHub Actions logs, not as rows. |

## Isolation and retention

Every assessment and entitlement query filters by organization membership. Exports use the same filter. Personal data retention is not defined. Do not collect assessment inputs beyond the first slice until `docs/decisions/` records a retention period and the owner accepts it. The first slice should store only the structured intake the user typed, not uploaded documents.

## Isolated test database

`scripts/test-isolated-db.js` sets `DB_PATH` to a temp file, inserts one user, reads it back, and deletes the file. `npm test` does not open the repo `logo_generator.db`.
