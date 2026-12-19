# 0008 — Treat MCP listing text as untrusted model input

Date: 19 Dec 2026 (Europe/Rome). Status: accepted for the listing-hardening slice.

## Context

The discovery MCP tools return listing names, descriptions, and tool text into other users' model sessions. The catalog is JSON (`data/mcp-servers.json`, generated files, `data/mcp-servers-manual.json`). Submissions are JSON files under `data/mcp-submissions/`. SQLite already holds accounts and commercial tables. There is no official `@modelcontextprotocol/sdk`; `/mcp/discovery` is a hand-rolled Streamable HTTP JSON-RPC server.

The owner asked for sanitising, an `approved_summary`, a database constraint, and later a `submit_mcp_server` tool. Existing conventions keep listings in JSON and apply schema changes through numbered SQL files.

## Decision

- Keep listing bodies in the JSON catalogs. Store safety metadata (`approved_summary`, `risk_flags`, hold/clear state, `claimed_by`) in new SQLite tables created by `scripts/migrations/003_mcp_listing_safety.sql`. Do not rewrite the catalog into SQL.
- One sanitiser module owns listing text. Tools do not sanitise ad hoc.
- Search, recommend, compare, and stack results use `approved_summary` when a reviewer has written one. Existing listings without that field stay live and return a sanitised, capped description flagged `curated: false`.
- Approving a new listing requires `approved_summary`, or an explicit reviewer accept of the sanitised description. SQLite `CHECK` constraints refuse an empty publish row.
- Existing nine tool names stay. Response objects keep `servers` / `server` and add labelled untrusted-text fields. `submit_mcp_server` is additive.
- Domain and pattern blocks for the new submit path live in an editable JSON file, separate from the existing slug blocklist.
- No new third-party dependency. SSRF pinning uses Node `https`/`dns` already in the runtime.

## Consequences

Public MCP payloads change shape in additive and source-of-text ways. Golden tests that assumed raw catalog descriptions must assert sanitised or curated text. Catalog refresh workflows stay untouched.
