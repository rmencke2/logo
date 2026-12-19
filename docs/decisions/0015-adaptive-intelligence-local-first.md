# 0015 — Local-first adaptive intelligence

Date: 19 Dec 2026 (Europe/Rome). Status: accepted for the bounded Phase 5C slice.

## Context

Phase 5B showed that deep hosted extraction can add documentation-supported claims, at a measured final-pilot cost of about $0.075 per product. Running that path for every catalog listing would spend money before demand exists. The catalog has more than 15,000 generated MCP rows.

## Decision

Keep retrieval, parsing, schema extraction, excerpt validation, change detection, deduplication, and finance deterministic and local. Use local lexical and hashed-embedding search over stored pages. Call a hosted model only when an assessment or explicit research request still lacks required evidence, spend is explicitly allowed, and a budget ceiling remains.

Do not replace `gpt-6.2-sol` with a local open-weight model on this hardware. The Phase 5C machine has 4 CPUs, no GPU, and no cached local model. Quality would be unmeasured and likely worse.

Keep the JSON intelligence store. Add job, budget, and fingerprint files beside it. Do not migrate to SQLite.

Intelligence depth stays separate from verification status. Payment never changes ranking, verification, or assessment inclusion.

## Consequences

Long-tail listings stay at basic or standard depth. A strategic segment of about 100 business-relevant products can be queued for deeper intelligence when demand or gaps justify it. Listing page views do not start billable enrichment. `LIVE_BILLING` and `SPONSORED_ENRICHMENT` stay off.
