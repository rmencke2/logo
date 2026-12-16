# 0007 — Run the commercial slice locally, do not charge

Date: 16 Dec 2026 (Europe/Rome). Status: accepted for local execution.

## Context

The owner asked to keep executing the harness without waiting, except for a decision that actually needs approval. `GATE-01` still has no sandbox Stripe secret, sample customer assessment, or production sign-off.

## Decision

- Build the catalog, ranker, assessment, and webhook entitlement path on this branch.
- Apply `scripts/migrations/001_commercial_slice.sql` only from tests or when `COMMERCIAL_ASSESSMENTS` is on. Server boot with the flag off does not migrate the production database.
- Seed providers only from business Top 100 rows whose slug already exists in the MCP directory. The file has 98 listed rows, one repeated `azure` slug, and two rows with no slug. The seed stores 97 providers and 19 category use cases. It does not invent rows to reach 100 or 25.
- Report labels stay `vendor_claimed` or `unknown`. Marketing price text does not become a numeric snapshot.
- Report text is deterministic matching. No model is called, so there is no spend against an unset cost ceiling.
- `POST /api/v1/billing/checkout` does not call Stripe. Live-mode webhooks are rejected unless `LIVE_BILLING` is on.
- There is no intake page in this change. Accessibility of a form is not claimed.

## Still needs the owner

Live billing, a real hosted checkout, production deploy, destructive migration, and contacting customers. Local SQLite and synthetic tests are the stand-in for staging until a host is named.
