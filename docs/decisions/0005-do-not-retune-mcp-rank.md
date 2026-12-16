# 0005 — Do not retune the MCP ranker for the assessment score

Date: 16 Dec 2026 (Europe/Rome). Status: accepted.

## Context

The spec’s initial discovery weights are task relevance 40, integration fit 25, evidence quality and freshness 15, pricing and constraint fit 10, compatibility 10. The live ranker in `mcpDiscoveryRelevance.js` is a tiered text match (exact slug, prefix, tool name) with quality as a tie-break. Sponsored placement is a separate labeled module.

## Decision

Leave `textRelevance` and the discovery tools alone, except for regression fixes. The assessment ranker, when built, is a new function with its own fixtures. It must hard-exclude confirmed constraint mismatches, label unknowns, and ignore payment. It must not add a paid boost to `/mcp` or `/mcp/discovery`.

Applying the 40/25/15/10/10 weights to the current lexical score would change public search without an evaluation set. The spec asks for at least 50 judged queries before claiming precision. Those queries do not exist yet.

## Baseline correction

`scripts/test-mcp-discovery-relevance.js` expected a Zendesk gap. The manual catalog now has an official `zendesk` listing, and `buildMcpStack` returns `zendesk` and `linear` with no gap. The assertion now requires that match. That is the directory telling the truth, not a weaker test.
