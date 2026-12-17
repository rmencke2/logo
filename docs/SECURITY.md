# Security and privacy

## Controls already in the request path

- One trusted proxy hop (`trust proxy` = 1) so clients cannot spoof `X-Forwarded-For` through extra hops.
- CSP script nonce, Helmet, CSRF on mutating auth flows, global rate limit, auth rate limit.
- Password hashes via bcrypt. Session rows in SQLite.
- Generated-image paths reject traversal (`utils/safePath.js`).
- Claim and listing fetches use an SSRF guard (`services/webmcp/ssrf.js`) and a size cap.
- MCP tool text is scanned for hidden Unicode, instruction overrides, and HTML comments (`mcpSourceSafety.js`). Findings do not by themselves unpublish a listing.
- Client error payloads hide internal messages when `NODE_ENV=production`.
- Sponsored placement copy states it does not change handshake status or Top 100 rank.

## Gaps that block a paid launch

| Risk | Current state | Required before production |
|---|---|---|
| Tenant leak | No org boundary exists. Any new table without `org_id` checks will leak. | Membership checks on every assessment read, export, and share. Tests for a second user. |
| Billing spoof | Promote checkout calls Stripe. Nothing verifies a webhook signature or deduplicates events. | Signed webhook, unique event id, amount/currency/price match, failed payment grants nothing. |
| Live charges | Flags default off. A present `STRIPE_SECRET_KEY` does not enable `LIVE_BILLING`. | Owner approval plus sandbox keys in a secret manager. Keys never committed. |
| Prompt injection | Directory text is untrusted and can reach an agent through MCP tools. | Assessment prompts treat retrieved listings as data. No tool execution from the model. |
| Fraudulent claims | Proof match auto-grants ownership and does not change listing copy. There is no admin review queue. | Acceptable for the current claim flow. Assessment entitlements must not follow a claim automatically. |
| Secrets in analytics | Usage logs store IP and endpoint, not prompt bodies. | Assessment events stay allowlisted. No credentials, no full intake text in analytics. |
| Catalog SSRF / metadata | MCP metadata is untrusted. Probe jobs run in CI with network. | New fetchers keep the SSRF guard. No private or link-local targets. |
| Branch protection | Catalog workflows can push to the default branch. This agent cannot enable required reviews. | Owner sets required checks on `main`, including the Verify workflow. |

## Secrets

Do not print `.env`, `.deploy.env`, Stripe keys, or session secrets. `scripts/verify-native.sh` does not need them. Test users use a fake password hash in a temp database.

## Threat model for the first slice

Attacker goals that the slice must resist, once it exists: read another org’s report by id, replay a checkout webhook to unlock twice, flip `LIVE_BILLING` by sending a client flag, and inject listing text that becomes a fabricated price or compatibility result. Until those tests exist, the slice is not done.

## Privacy

The spec forbids requiring confidential documents. Do not add file upload on the assessment form in the first slice. Retention and deletion are owner decisions (`GATE-01` / counsel) before any real customer intake is stored on the production database.
