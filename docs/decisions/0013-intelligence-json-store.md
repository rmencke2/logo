# 0013 — Store Phase 5A intelligence as versioned JSON

Date: 19 Dec 2026 (Europe/Rome). Status: accepted for the bounded Phase 5A slice.

## Context

The handoff left the store open: commercial SQLite, versioned JSON, or both. Public listings already live in JSON. Commercial tables are behind a flag that defaults off. A production SQLite migration needs owner approval.

## Decision

Keep catalog identity in the existing JSON directories. Store versioned intelligence records in `data/intelligence/store.json`, linked by listing slug. Do not add a graph database. Do not apply a commercial schema migration on boot.

## Consequences

Assessment lookup can read the store without turning `COMMERCIAL_ASSESSMENTS` on. A later migration can copy the same claim fields into SQLite if query volume requires it. The bounded pilot is inspectable in git. An unrestricted backfill still needs owner approval.
