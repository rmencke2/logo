# 0003 — Preserve directory and tool URLs

Date: 16 Dec 2026 (Europe/Rome). Status: accepted.

## Context

The spec sketches `/capabilities/[slug]`, `/providers/[slug]`, `/use-cases/[slug]`, `/compare`, `/stack-advisor`, `/for-vendors`, and `/pricing`, and says to adapt paths and preserve old ones.

## Decision

Keep `/`, `/mcp`, `/mcp/:slug`, `/mcp/business`, `/mcp/discovery`, and the logo, favicon, and video routes as they are. Add commercial routes only when a ticket needs them. Do not redirect `/mcp/:slug` to `/providers/:slug` in the first slice.

The nine discovery tool names are a contract (`scripts/test-mcp-tool-contract.js`). New tools are additive.

## Consequences

SEO and MCP client configs keep working. The commercial catalog can deep-link to `/mcp/:slug` as the provider page until a separate decision says otherwise.
