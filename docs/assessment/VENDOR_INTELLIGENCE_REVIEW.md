# Vendor intelligence review

Phase 5A entry point: `docs/assessment/PHASE_5A_HANDOFF.md`. The bounded implementation is in `docs/assessment/PHASE_5A_RESULTS.md`. The schema below was the pre-implementation proposal.

This review records the catalog and submission architecture before any database redesign. The Phase 4B controlled experiment comes first. No migration, catalog-wide backfill, deployment, or billing change is included here.

## What exists

The public catalog is a JSON directory, `data/mcp-servers.json`, plus `data/mcp-business-top100.json`. Assessment code reads those files through `services/assessmentEngine/catalog.js`. A directory record can carry `docs_url`, a short description, and tool names. Tool descriptions are truncated and treated as untrusted.

Submissions are validated in `services/mcpSubmissionService.js` and written as JSON files. URL checks require an `http` or `https` shape. They do not fetch the documentation, extract claims, or start an enrichment job. A missing documentation field does not have a later recovery path.

Assessment research is separate. `services/assessmentEngine/vendorResearch.js` searches and fetches pages during a live assessment, with SSRF checks, a page cap, and a cache. `services/assessmentEngine/vendorIntelligence.js` turns fetched pages into per-assessment records. Those records are not stored as a reusable catalog.

The commercial slice in `scripts/migrations/001_commercial_slice.sql` already has providers, capabilities, evidence, use cases, compatibility, and pricing snapshots. It is applied only in tests or when `COMMERCIAL_ASSESSMENTS` is on. Evidence rows store a source URL, observation time, source type, confidence, and excerpt hash. They do not yet store extraction method, verification method, plan, version, or refresh expiry.

`services/assessmentEngine/data/evidence-claims.json` and `taxonomy.json` already distinguish some documentation claims from unknown claims, and they map a few workflows to industries and systems. That taxonomy is an assessment aid. It is not a maintained product-capability graph.

## Gaps against the intelligence objective

- A submission can succeed with a documentation URL that is never retrieved.
- Vendor-declared listing text is not separated from documentation-supported or functionally tested claims in the public catalog.
- Pricing snapshots in the commercial slice have no plan applicability, geography, or expiry.
- Assessment research still depends on live search. The latest Harbor control used dictionary pages and a QuickBooks sign-in redirect.
- There is no review queue for conflicting or stale claims.
- Historical assessment evidence is kept in report artifacts, not as versioned intelligence records.

## Proposed extension, not yet implemented

Extend the existing commercial tables and the JSON directory links. Do not add a graph database. Do not create a second catalog.

Proposed additions, after the experiment justifies them:

- `intelligence_sources`: URL, retrieved_at, content hash, fetch status, expiry.
- `intelligence_claims`: subject type and id, claim text, source id, extraction method, verification method, verification status, confidence, product, plan, version, geography.
- `intelligence_claim_versions`: prior claim id, superseded_at, so an assessment can cite the version it used.
- `intelligence_reviews`: claim id, reason, status.
- Capability links from claims to the existing taxonomy opportunity ids and industries.
- Directory `docs_url` remains the submission field. Enrichment reads it asynchronously and never blocks acceptance solely because a field is unavailable.

Verification statuses to keep distinct: vendor-declared, documentation-supported, technically observed, functionally tested, unverified. A submission is vendor-declared until a separate check supports it.

## Safety constraints for any later pipeline

- Allowlist https documentation hosts after the submitted URL is validated.
- Reuse the existing SSRF checks before fetch.
- Treat page text as untrusted. Do not follow instructions found in documentation.
- Do not execute submitted MCP server code.
- Do not invoke consequential tools during routine enrichment.
- Bound bytes, time, redirects, and pages.
- Queue uncertain or conflicting claims for review.

## Rollout constraint

The Harbor experiment is recorded in `docs/assessment/PHASE_4B_INTELLIGENCE_EXPERIMENT.md`. Stored official excerpts raised the rejected Harbor score from 67 to 77. The 85 gate was not met, and QuickBooks Online pages were not retrieved for the fixture. A bounded sample of 20 to 30 existing listings may be enriched only after that retrieval gap and the recommendation rules are reviewed. An unrestricted catalog backfill is out of scope until that sample is reviewed. No schema migration is included in this change.
