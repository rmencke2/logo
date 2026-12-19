# 0014 — Keep the JSON intelligence store after Phase 5B measurement

Date: 19 Dec 2026 (Europe/Rome). Status: accepted for the bounded Phase 5B slice.

## Context

Phase 5A stored intelligence in `data/intelligence/store.json` without a lock, atomic replace, or backup. Phase 5B needed to know whether that file store could support deeper records before any database migration.

## Measurement

`node scripts/measure-intelligence-store.js` on 19 Dec 2026:

- Live store after the deep pilot: 100 versioned records, 3,595,983 bytes
- Synthetic 100 records: 55 ms write, 0 ms read, 58,245 bytes
- Synthetic 1,000 records: 2,292 ms write, 2 ms read, 587,445 bytes
- Concurrent writers of three records completed under a file lock
- A corrupt primary file recovered from `store.json.bak`
- An unchanged record did not create a new version

## Decision

Keep the JSON store. Add locking, atomic rename, backup recovery, and content-hash idempotency. Do not migrate to SQLite for this bounded pilot. A later migration still needs owner approval if query volume or file size requires it.

## Consequences

The store remains inspectable in git. Whole-file rewrite will not scale forever. The measured 1,000-record write time does not justify a schema migration now. No unrestricted catalog backfill is authorized.
