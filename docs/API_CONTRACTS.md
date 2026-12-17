# API contracts

Illustrative `/api/v1` routes in the product spec are not implemented. This file freezes what already works and the rules for anything new.

## Preserve

| Contract | Behavior that must keep working |
|---|---|
| `GET/POST /mcp/discovery` | Streamable HTTP discovery. Tool names and order are locked by `scripts/test-mcp-tool-contract.js`. |
| `GET /api/mcp/search`, `/api/mcp/catalog`, `/api/mcp/server/:slug`, `/api/mcp/preview` | Directory JSON used by the site. |
| `GET /mcp`, `/mcp/business`, `/mcp/browse`, `/mcp/:slug` | Public indexable directory. Sponsored units stay labeled and out of organic rank. |
| `GET /`, `/logo-generator`, `/favicon-generator`, `/video-converter` | Existing tools. |
| Auth routes in `routes/auth.js` | Session cookie login. New commercial auth must accept the same session. |
| `generate_mcp_config` | Config generation must not embed customer secrets. |

Error and pagination shapes on these routes stay as they are. Additive response fields are allowed. Removing or renaming a field is a breaking change and needs an explicit decision.

## Not implemented (do not advertise)

`GET /api/v1/providers`, `POST /api/v1/discover`, `POST /api/v1/assessments`, `GET /api/v1/assessments/{id}`, claim, vendor analytics, leads, `POST /api/v1/billing/checkout`, `POST /api/v1/billing/webhook`, API key create/revoke.

When those routes land:

- Authenticated handlers resolve the organization from the session membership. A body or query `org_id` cannot widen access.
- Assessment create, checkout, and lead create require an idempotency key.
- Premium report bodies are omitted unless the server entitlement says the org may read them. A guessed id returns 404 for non-members and 403 for members without the entitlement, so existence of another tenant’s report is not confirmed.
- Discovery responses include `pricing_status` and `compatibility_status`. Unknown stays `unknown`, never `0` and never `verified`.
- Scores are ranking signals. Empty matches are an empty list plus limitations, not invented providers.
- Billing webhooks verify the Stripe signature, store `external_event_id` unique, and no-op duplicates. Amount, currency, and price id must match the configured assessment product before an entitlement is written.
- `LIVE_BILLING` unset means test-mode secrets only. The route refuses a live-mode event.

## MCP additions, later

`discover_capabilities` and `get_provider_capabilities` may be added. They call the same ranker as the website. Existing nine tools stay. No tool installs or executes a remote server.

## Compatibility status vocabulary

`unknown`, `verified_pass`, `verified_fail`, `vendor_claimed`. A docs review is not `verified_pass`.
