# Influzer.ai — Master product and engineering implementation plan

Current assessment handoff: `docs/assessment/PHASE_7C_HANDOFF.md`. Historical Phase 6S product direction remains in `docs/assessment/PHASE_6S_PRODUCT_DIRECTION.md`. This file remains the directory and platform spec. Influzer sells a `$49` personalized AI Business Blueprint: researched analysis, technology recommendations, financial cases, and implementation playbooks. It is not merely an MCP directory or an AI-generated report service. Assessment prices stay hypotheses until willingness to pay is validated. The `$49` Blueprint price is a firm product target.

## 0. Instructions to the lead coding agent

Act as principal engineer and product implementation lead. Extend the existing Influzer application into a commercial AI capability discovery and intelligence platform. Treat this document as the product specification, not as permission to replace working infrastructure. First inspect the repository, migrations, deployment configuration, existing MCP tools, authentication, data ingestion, search, tests and UI conventions. Do not assume a framework, database or payment provider. Produce `docs/current-state.md`, `docs/architecture.md`, `docs/implementation-backlog.md` and `docs/decisions/` before implementation. Identify reuse opportunities, gaps, risks, dependencies and migrations. Never expose secrets, deploy to production, run destructive migrations or activate live billing without explicit owner approval. Use feature flags, staging, synthetic fixtures and test-mode billing. Preserve existing public URLs and API contracts, or provide backward-compatible migrations. Do not fabricate providers, compatibility results, customer activity or traffic metrics.

Assign work by the workstreams below. Keep each PR scoped, tested and reversible. Use repository conventions; new dependencies require justification. If a noncritical choice is ambiguous, document a reasonable assumption and continue. If an irreversible operation or material privacy/security decision is required, stop that operation and request approval. The lead agent owns integration, contracts and release gates. All prices in USD are hypotheses, not validated willingness to pay.

## 1. Product thesis and scope

Influzer helps businesses find, evaluate and connect the AI services they need, and helps vendors understand and acquire qualified demand. The directory is a free acquisition channel; the paid product is intelligence, assessment and distribution. Initial buyers: AI consultancies/MSPs, AI transformation leaders at 50–500 employee companies, and commercial SaaS/AI vendors with integration or developer-relations teams. The end user can be a human or an authorized AI application.

MVP: commercial capability catalog; business-needs search; AI Stack Advisor and paid assessment; vendor claiming and intelligence; consent-based introductions; subscriptions and internal admin; instrumented discovery API. Defer automated marketplace settlement, full execution gateway, credential brokering, enterprise SSO, cross-platform private telemetry and runtime governance until validated. No claim to measure ChatGPT/Claude activity unless an authorized integration supplies it. No arbitrary remote code execution or unreviewed connector installation.

Commercial targets (validation hypotheses): 10 paying accounts and $5k MRR; 100 curated commercial providers and 25 use cases; later 25–40 paying accounts and $10–20k MRR. Product success is paid conversion and retention, not catalog size.

## 2. Product surfaces and journeys

Public: `/` with business and vendor entry points; existing directory and `/capabilities/[slug]`, `/providers/[slug]`, `/use-cases/[slug]`, `/compare`, `/stack-advisor`, `/for-vendors`, `/pricing`. Adapt paths to current router. Public pages must be indexable, canonicalized, fast, accessible and grounded in catalog data. Preserve old paths.

Business: create organization -> enter business goals, existing software, company size band, industry, region, budget and constraints -> receive free summary and ranked options -> unlock full assessment -> save/share/export report -> optionally request vendor introduction -> receive ongoing monitoring on subscription. Report includes explicit assumptions, evidence links, limitations and next steps. Users can edit inputs and regenerate with version history. Do not require confidential documents or credentials.

Vendor: claim listing -> verify control/affiliation -> edit proposed profile changes -> view first-party discovery funnel, competitive category benchmarks and unmet demand -> buy plan -> receive consented leads and export reports. Claiming or paying does not alter organic ranking. Paid placements, if later enabled, must be labeled separately.

Admin: review ingestion, duplicate candidates, claims, source evidence, compatibility tests, consented leads, report quality, billing and feature flags; audit actions; suspend abusive accounts.

Developer: discover capabilities through versioned API and existing MCP interface; authenticate with scoped key, inspect documentation, quotas and usage. Free API initially if needed for adoption; paid limits after demand validation.

## 3. Architecture and data contracts

Prefer current stack and a modular monolith initially. Separate catalog, search/ranking, assessment, organizations/authorization, vendor analytics, leads, billing, API and ingestion modules. Use asynchronous jobs for ingestion and report generation; idempotent retries, bounded concurrency, job status and dead-letter handling. Use existing relational store if available; add full-text/vector retrieval only where measurable. Store normalized data and provenance separately from raw ingestion. Use UTC timestamps, stable IDs, schema migrations and soft deletion where appropriate. Keep tenant data isolated in every query and export.

Logical entities (map to existing tables; UUID or existing ID conventions):

- Organization(id, name, type, created_at); User; Membership(org_id, user_id, role); roles owner, admin, member, vendor_analyst; separate platform_admin.
- Provider(id, slug, name, website, description, commercial_status, verification_status, updated_at); ProviderClaim(provider_id, org_id, method, status, evidence_ref, reviewed_at); approved claims unique by provider unless explicit shared ownership.
- Integration(id, provider_id, name, protocol, transport, endpoint_or_docs_url, auth_type, status, version, last_seen_at); existing MCP server records linked rather than duplicated.
- Capability(id, slug, category_id, name, description, input_schema, output_schema); IntegrationCapability(integration_id, capability_id, evidence_id).
- UseCase(id, slug, industry, function, problem, requirements); UseCaseCapability(use_case_id, capability_id, importance).
- Evidence(id, subject_type, subject_id, source_url, observed_at, source_type, confidence, excerpt_or_hash); never present inferred facts as verified.
- CompatibilityCheck(id, integration_id, client, check_type, status, checked_at, evidence_id); status unknown, verified_pass, verified_fail, vendor_claimed. Distinguish static docs review from actual execution tests.
- PricingSnapshot(provider_id, currency, unit, amount_min, amount_max, source_id, observed_at); unknown pricing stays null, not zero.
- Assessment(id, org_id, created_by, input_json, status, version, created_at); AssessmentRecommendation(assessment_id, provider_id, capability_id, score, reason, evidence_ids); AssessmentReport(assessment_id, schema_version, content_json, generated_at).
- Event(id, event_type, actor_id_nullable, org_id_nullable, session_id, provider_id_nullable, capability_id_nullable, search_id_nullable, properties_allowlisted, occurred_at, idempotency_key); avoid raw confidential queries in analytics.
- Lead(id, buyer_org_id, provider_id, status, consent_id, qualification_json, created_at); Consent(id, user_id, scope, recipient_provider_ids, policy_version, granted_at, revoked_at); LeadDelivery(id, lead_id, channel, status, idempotency_key).
- Subscription(org_id, billing_customer_id, billing_subscription_id, plan_id, status); Entitlement(org_id, feature, limit, expires_at); PaymentEvent(external_event_id unique, processed_at); APIKey(org_id, key_hash, prefix, scopes, revoked_at); APIUsage(org_id, key_id, period, count).
- AuditLog(actor_id, org_id, action, object_type, object_id, timestamp, sanitized_metadata); IngestionRun(source, status, counters, started_at, finished_at).

Index slugs, provider/capability mappings, tenant IDs, search fields, event times, unique external IDs. Establish retention and deletion policies before collecting personal data. Never store secrets in analytics or reports.

## 4. API contract (illustrative; adapt existing routes)

All responses use stable schemas and documented error codes. Public endpoints enforce pagination, rate limits and bounded query size. Authenticated endpoints derive tenant from verified membership rather than trusting request-supplied IDs. Use idempotency for purchases, report generation and lead creation.

| Method/path | Purpose |
|---|---|
| GET /api/v1/providers | Filtered provider catalog |
| GET /api/v1/providers/{id} | Provider, capabilities, evidence |
| POST /api/v1/discover | Ranked task-to-capability discovery |
| POST /api/v1/assessments | Create assessment and queue report |
| GET /api/v1/assessments/{id} | Status and entitled report |
| POST /api/v1/providers/{id}/claims | Start vendor verification |
| GET /api/v1/vendor/analytics | First-party aggregate funnel |
| GET /api/v1/vendor/leads | Authorized, consented introductions |
| POST /api/v1/leads | Create opted-in introduction |
| POST /api/v1/billing/checkout | Test/live checkout as configured |
| POST /api/v1/billing/webhook | Signed, idempotent billing events |
| POST /api/v1/keys | Create scoped API key |
| DELETE /api/v1/keys/{id} | Revoke key |

Discovery request: `{ "task": "Automate invoice reconciliation", "constraints": { "region": "EU", "protocols": ["mcp"], "existing_software": ["Xero"], "commercial_only": true }, "limit": 10 }`.
Response: `{ "request_id": "...", "matches": [{ "provider_id": "...", "capability_id": "...", "score": 0.83, "reasons": ["..."], "evidence": [{"url":"...","observed_at":"..."}], "pricing_status":"unknown", "compatibility_status":"vendor_claimed" }], "limitations": [] }`. Scores are ranking signals, not calibrated probabilities. Return empty results honestly. Existing MCP search/compare/config functionality must continue working. Add `discover_capabilities` and optionally `get_provider_capabilities` using the same service layer and scoped auth. Never embed credentials in generated configurations.

## 5. Workstreams and implementation tickets

### A — Foundation and contracts (lead agent; blocks other streams)
- A1 inventory repository and existing data; write current-state and gap assessment.
- A2 establish shared schemas, event taxonomy, OpenAPI contract, tenant authorization rules, feature flags and migration strategy.
- A3 create CI checks, staging fixtures, test-mode configuration and release checklist.
Acceptance: existing tests pass; documented modules and ownership; additive migrations tested against a representative sanitized dataset; no breaking existing routes or MCP tools.

### B — Commercial catalog and ingestion (data agent)
- B1 normalize providers, integrations, capabilities, categories and evidence; link existing server records.
- B2 build ingestion adapters for permitted official registries, vendor docs and existing sources. Respect terms, rate limits and source licenses; deduplicate by verified identity and canonical URLs, not name alone. Queue uncertain matches for review.
- B3 seed 100 real commercial providers across sales, support, marketing, finance, commerce, data, productivity, development, AI infrastructure and automation; seed 25 business use cases. Prioritize verified quality over count. Track coverage and freshness.
- B4 admin evidence review and correction workflow; public provider and capability pages.
Acceptance: no invented listings; every material claim has evidence or explicit unknown status; repeated ingestion creates no duplicates; existing records retained; stale evidence flagged.

### C — Business-needs discovery (search agent; depends A,B)
- C1 structured filters and lexical search; optional embeddings/hybrid retrieval behind flag.
- C2 rank by task relevance, integration fit, evidence quality and freshness, transparent pricing/constraint fit and documented compatibility. Initial weights 40/25/15/10/10 respectively; renormalize or penalize uncertainty explicitly, not silently; hard constraints exclude confirmed mismatches, flag unknowns. No paid ranking boost.
- C3 explain matches with source-backed reasons and missing information. Implement comparisons with consistent fields.
- C4 evaluation set: at least 50 human-reviewed queries spanning 10 categories, including no-match, ambiguous and adversarial queries; measure precision@5 and nDCG@10, latency and coverage; compare baseline and changes.
Acceptance: target >=80% precision@5 on judged queries (report sample size and actual result), zero fabricated evidence in fixture checks, no known hard-constraint violation, p95 search latency target <2s excluding optional generative explanations. If target missed, document and iterate before broad release.

### D — AI Stack Advisor (product agent; depends A,B,C)
- D1 guided intake: industry, company size, existing tools, goal, workflow, region, budget, constraints. Allow free text and editable structured inputs.
- D2 deterministic matching to use cases and capabilities; retrieve eligible providers and evidence before calling model. Treat retrieved content as untrusted data. Use validated JSON output, bounded tokens, retry/fallback, no autonomous tool execution.
- D3 report: executive summary, prioritized workflows, current stack compatibility, gaps, ranked recommendations, pricing where known, security questions, deployment sequence, estimated costs with assumptions, limitations and sources. Do not claim ROI without explicit assumptions. Avoid arbitrary readiness percentages; use transparent checklist scoring if needed.
- D4 free preview (top 3 workflows and selected recommendations); full report behind entitlement. Save/version reports, authenticated sharing and PDF or print export using current stack. Monitor changes to selected integrations and provide meaningful diffs on paid plan.
Acceptance: 10 end-to-end realistic fixtures; all provider IDs exist; sources are traceable; paid report cannot be accessed through direct API or share links without entitlement; report generation failures recover; cost and latency measured; no confidential data in prompts unless approved policy permits it.

### E — Vendor portal and analytics (growth agent; depends A,B)
- E1 listing claim via verified company-domain email or manual documentary review; no automatic ownership from login alone. Changes to verified claims require review and audit.
- E2 instrument first-party events: search_submitted, result_impression, provider_viewed, compare_added, outbound_clicked, connection_confirmed (only when observed), assessment_started, assessment_completed, lead_requested, lead_delivered, checkout_started, subscription_activated/canceled. Define distinct sessions and deduplicate. Separate outbound clicks from actual connections and installations.
- E3 dashboard: impressions, unique visitors where measurable, click-through rate, outbound clicks, consented leads, trends and category aggregates. Show time window and metric definitions. Suppress small cohorts (initial minimum 10 distinct organizations or sessions as appropriate; validate privacy policy). No cross-vendor individual buyer data without consent.
- E4 unmet demand summaries from sanitized/aggregated intent categories; vendor weekly report, opt-in delivery; claim/profile UX.
Acceptance: seeded events reconcile against dashboard totals; tenant boundaries tested; empty state says insufficient data rather than showing demo numbers; unauthorized vendor access returns 403/404; paid status does not change organic results.

### F — Billing, entitlements and paid introductions (commercial agent; depends A; integrates D,E)
- F1 use existing billing provider or select one after audit. Start in sandbox. Server-owned plan/price mapping; signed webhook verification, event idempotency, retries, reconciliation, cancellation, refunds via approved workflows and access rules. Use hosted checkout, not card storage.
- F2 plans: free business summary; one-off full assessment $499; business intelligence $499/month; agency/MSP pilot $1,499/month; vendor Growth $299/month; vendor Scale $999/month only after qualified lead/advanced reporting value exists. All price IDs configurable. Enterprise and API paid plans behind flags until validated.
- F3 entitlement matrix enforced on server: free listing/claim; Growth first-party analytics and monitoring; Scale adds qualified demand/CRM export when implemented; business plan report/monitoring; agency adds client workspaces with explicit client access boundaries. Define quotas in config, not hard-coded UI. Manual pilot invoices may be supported via audited admin grants.
- F4 buyer introduction flow: choose specific vendors, display data to be shared and purpose, capture affirmative consent, allow cancellation before delivery. Vendor sees only approved fields. Deduplicate leads; statuses requested, consented, delivered, accepted, rejected, withdrawn. Start with manual lead review; do not charge per lead automatically in MVP.
Acceptance: test checkout, activation, duplicate/out-of-order webhook, cancellation and failed payment; unauthorized feature denied; no lead delivered without valid consent; no duplicate delivery or charge; pricing UI matches configured entitlements.

### G — Discovery API and MCP integration (platform agent; depends A,C)
- G1 publish API docs and sample calls; scoped hashed keys, one-time reveal, rotation, revocation, rate limits and metering. Existing MCP compatibility maintained.
- G2 add structured capability discovery and evidence output; use same ranking logic as website. Return limitations and pagination. No automatic installation/execution.
- G3 usage dashboard; pilot API clients; future tier hypotheses $99/$499/$1,999 per month with configurable quotas, disabled until load/cost validation.
Acceptance: contract tests; revoked keys rejected; quotas atomic and tested under concurrency; no secret leakage; API and website return equivalent results for same constraints; documented backward compatibility.

### H — Admin, analytics and hardening (QA/security agent; continuous)
- H1 admin review queues, ingestion health, audit, support tools, feature flag controls.
- H2 analytics funnel and business metrics: visitor -> assessment -> paid -> retained; vendor claim -> activation -> paid; leads requested -> consented -> accepted. Separate subscriptions ARR from one-off assessment fees, lead fees and marketplace GMV; exclude test and refunded payments as appropriate; reconcile billing source of truth.
- H3 threat model: tenant leaks, SSRF from provider URLs, malicious MCP metadata, prompt injection, stored XSS, webhook spoofing, API abuse, secret leakage, fraudulent claims and consent violations. Reject private/link-local network targets, unsafe redirects and unauthorized remote execution; sanitize rendered content; use allowlisted or sandboxed fetches; enforce auth, rate limits and least privilege.
- H4 accessibility, performance, backup/restore, data deletion/export, observability, alert thresholds and rollback runbooks. Privacy review before live collection and counsel review as needed.
Acceptance: critical security tests pass; no known critical/high severity exploitable issue unresolved before production; recovery drill documented; staging QA signed off; production deployment separately approved.

## 6. Delivery sequence and dependencies

Wave 0: A and H threat model. Audit, contracts, staging and baseline tests.
Wave 1: B plus E event instrumentation; C can develop against fixtures; F billing skeleton in sandbox. Deliver curated catalog and search.
Wave 2: D free/paid report plus F checkout/entitlements. Deliver first paid assessment path and concierge pilot. E vendor claim/analytics runs in parallel.
Wave 3: E paid dashboard, F consented leads, G discovery API. Deliver paid vendor pilots and agency workspaces after tenant tests.
Wave 4: monitoring, retention, onboarding refinement and hardening. Enterprise catalog and transactional marketplace remain gated by commercial evidence.

No calendar promises without repository audit and team capacity. Suggested business cadence: 30-day commercial foundation, 60-day paid pilots, 90-day repeatable acquisition attempt. Lead agent should estimate effort after audit and flag scope reductions instead of sacrificing security.

## 7. Commercial validation and launch gates

First sell concierge assessments to 10 AI consultancies/MSPs or business buyers; interview 15 vendors and offer first-party visibility/benchmarking pilots. Charge real money when buyer agrees and live billing is approved; track willingness to pay and repeat use. Do not require large traffic before selling assessment intelligence. Avoid pitching lead volume to vendors before demand exists.

Illustrative $5k MRR path: 5 business subscriptions x $499 + 5 vendor subscriptions x $299 + 1 agency subscription x $1,499 = $5,489 MRR from 11 accounts. One-off reports are cash revenue, not MRR. Track gross margin per report, acquisition source, activation, time to first value, churn, expansion and support cost. Revisit pricing after pilots. If no repeat demand or willingness to pay, narrow the product rather than adding infrastructure.

Launch gates: catalog/search quality measured; assessment paywall tested; billing reconciliation verified; consent and tenant isolation tested; admin and rollback ready; real data only; product owner accepts staging. Vendor Scale unlocks only when actual value exists. API paid plans unlock after pilot adoption and measured unit economics. Transaction marketplace requires repeat transaction demand, provider agreements, payment/compliance review and viable margins.

## 8. Definition of done for every ticket

Implementation follows existing conventions; reviewed migration if applicable; unit/integration/end-to-end tests as appropriate; authorization and failure paths tested; analytics schema documented; accessibility and responsive behavior checked; docs and changelog updated; no secrets or fabricated data; scoped PR with screenshots for UI, test commands/results, known limitations, dependencies, and rollback. Report what was not tested. Do not claim a feature complete merely because mock UI exists.

## 9. Required lead-agent handoff output

After audit, return: (1) current architecture and what can be reused; (2) proposed changes with alternatives and rationale; (3) ticket backlog with dependencies, owner, effort estimate and acceptance tests; (4) migration and release strategy; (5) security/privacy risks and mitigations; (6) MVP scope cuts; (7) first PR plan. Then implement Wave 0 and the first independently testable vertical slice in staging. Update progress in repository docs and mark blocked work explicitly. Each agent must read the master spec and shared contracts before coding. Do not run overlapping migrations or edit shared contracts without lead coordination.

## 10. AI Business Assessment revision (18 Dec 2026)

The owner replaced the one-time assessment hypothesis of $499 with a $49 Influzer AI Business Assessment. Decision `docs/decisions/0008-ai-business-assessment.md` records that change. Sections 5.D, 5.F, and 7 stay the historical plan. Where they conflict with this section on the one-time report, this section wins. Subscription prices in those sections are unchanged and are out of scope.

The paid report is a personalized implementation plan: summary, readiness rubric, opportunities, stack, comparisons, investment, deterministic labor value, a 30/60/90 roadmap, playbooks, risks, and sources. The free preview is a real summary of the same inputs, not a truncated vendor list. The current ranker remains the shipped baseline and is not the paid product.

Schema: `docs/assessments/report-schema.json`. Pipeline: `docs/assessments/evidence-pipeline.md`. Gap: `docs/assessments/gap-analysis.md`. Sample reports and the score against the 85/100 bar: `docs/assessments/sample-evaluation.md`.

The 18 Dec V2 assignment adds `services/assessmentEngine/` and decision `docs/decisions/0009-assessment-engine-v2.md`. Generated samples and the automated score live in `docs/assessments/v2/`. The engine does not call a model, does not change the live assessment page, and does not change the 49900-cent default. `LIVE_BILLING` stays off. The automated score is 70/100. The 85 bar is not met.
