# 0001 — Keep Express, SQLite, and the JSON catalogs

Date: 16 Dec 2026 (Europe/Rome). Status: accepted for Wave 0.

## Context

The product spec says to extend the current application and not assume a framework, database, or payment provider. The repo is Express 5, CommonJS, SQLite for accounts, and large JSON files for the MCP and WebMCP catalogs.

## Decision

Stay on that stack. Add commercial tables to the same SQLite database. Keep directory listings in JSON and link them by slug. Do not import all 15,412 generated servers into SQL as the first migration.

## Alternatives

- New hosted Postgres and a rewrite. Rejected: it throws away working auth, directory, and deploy, and the spec forbids a wholesale rewrite without owner approval.
- JSON files for assessments. Rejected: tenant isolation and idempotent billing need transactions and unique constraints.

## Consequences

The first schema change needs an explicit migration path. `CREATE TABLE IF NOT EXISTS` is not enough once columns must change. One owner edits that migration at a time.
