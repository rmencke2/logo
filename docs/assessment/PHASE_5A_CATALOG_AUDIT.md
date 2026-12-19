# Phase 5A catalog audit

Audited: 19 Dec 2026, Europe/Rome. Base: `origin/main` at `3e389a6`, which already contains the assessment stack. The 19 Dec handoff still said `main` lacked that stack. That sentence is stale.

This audit uses the published in-repo catalogs. It does not invent submission counts.

## Production submissions

Live MCP submission files live in `data/mcp-submissions/*.json` and are gitignored because they can contain emails and test credentials. This environment had **0** submission files and no authorized production export. WebMCP submissions are also gitignored and were absent.

The enrichment pilot therefore used published catalog rows, which are the durable result of earlier submissions, manual curation, and registry imports. That is a deviation from a live-inbox sample. It is recorded here rather than replaced with synthetic listings.

## Catalog inventory

Machine-readable counts: `docs/assessment/phase-5a-catalog-audit.json`.

| Catalog | Rows | Documentation field | Usable product text | Technical capability metadata |
|---|---:|---|---|---|
| Curated MCP `data/mcp-servers.json` | 100 | 62 `docs_url` (62%) | 100 descriptions | 100 rows have tools |
| Manual MCP `data/mcp-servers-manual.json` | 313 | 279 `docs_url` (89.1%) | 313 descriptions | 313 rows have tools; 2 pricing objects |
| Generated MCP `data/servers-generated.json` | 15,412 | 15,003 `docs_url` (97.3%) | 15,408 descriptions | 536 rows have tools (3.5%) |
| Business Top 100 | 100 | 99 `docs_url` (99%) | service names and labels | no tool lists |
| WebMCP sites | 9,276 | 9,276 canonical URLs | 8,871 descriptions | all rows have `tool_count`; 1 verified |
| MCP Apps | 2 | source URLs present | present | 1 listing stores tools |

Official versus community on the curated file: 9 official, 91 community. Manual file: 216 official.

## Data-quality issues

- A documentation URL is often a repository, a marketing homepage, or a developer portal, not a capability page.
- Generated listings usually have no tool metadata.
- Directory tool lists are vendor-declared. The QuickBooks listing stores four tools. The official README lists a much larger bill, attachment, and payment surface.
- Pricing is almost absent. Unknown price is not zero.
- WebMCP rows are almost all `unverified`. Tool counts are directory observations, not business-capability proofs.
- Xero official MCP docs returned an empty body in earlier assessment work. The generated listing pointed at a Smithery URL that 404'd. The Top 100 official docs URL is the better starting point.
- Salesforce, NetSuite, and Zapier documentation fetches failed in the pilot (403 or redirect loop).
- Sign-in pages and GitHub chrome can look like documentation if a fetcher follows them.

## Reusable components

- JSON catalogs and slug identity.
- `services/webmcp/ssrf.js` for public HTTPS checks.
- Assessment research fetch bounds, page classification, and price parsing.
- `evidence-claims.json` and `taxonomy.json` as a small claim and opportunity seed.
- Commercial SQLite tables behind `COMMERCIAL_ASSESSMENTS`. They still lack extraction method, verification method, plan, version, and expiry.
- Submission validation in `services/mcpSubmissionService.js`. Acceptance stays independent of enrichment.

## Gaps

- No reusable intelligence store existed before this phase.
- Submissions were saved and never enriched.
- Assessment research did not read stored vendor intelligence first.
- Capability matching was catalog keyword and taxonomy lookup, not evidence-backed operations.

## Store decision

Intelligence records are versioned JSON under `data/intelligence/`. The public catalogs stay the listing source of truth. A graph database was not added. Commercial SQLite was not migrated on boot, because that flag stays off and a production schema change needs owner approval.

## Pilot selection

See `scripts/select-intelligence-pilot.js`. Twenty-five published rows were chosen to mix official MCP, community MCP, WebMCP, one MCP App, accounting, commerce, support, and weak documentation. The live submission inbox was not available.
