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
| `GET /api/v1/probe/badge` (also `.svg` and `/api/mcp/v1/...`) | README badge image. `?slug=` and `?url=` both keep working. Labels are working, needs login, not responding and not checked, with the date of the check. A check older than 48 hours (`MCP_BADGE_MAX_AGE_HOURS`) or without a date shows as not checked. `&preview=1` marks our own pages and is not counted. Without a recent stored check it checks live, at most 4 at once and 30 a minute for all visitors together (`MCP_BADGE_LIVE_CHECKS_AT_ONCE`, `MCP_BADGE_LIVE_CHECKS_PER_MINUTE`). Over that it says not checked for 60 seconds. An unclear reply, such as a rate limit or a redirect, also shows as not checked; `/api/v1/probe` marks it with `inconclusive: true` and keeps its other fields. |

Error and pagination shapes on these routes stay as they are. Additive response fields are allowed. Removing or renaming a field is a breaking change and needs an explicit decision.

## Not implemented yet

Vendor analytics, consented leads, and scoped API keys. `POST /api/v1/billing/checkout` records a local intent. While `LIVE_BILLING` is off it returns `checkout_url: null` with `delivery: "not_sent"` and does not call Stripe. A Stripe secret does not turn that flag on.

## Listing owners

| Method/path | Behavior |
|---|---|
| POST /api/mcp/claims | Session, verified email and CSRF. Only `slug` is required. Ownership is granted when one proof passes. An approved claim returns `badge`. |
| GET /api/mcp/my-listings | Adds `badge`, `verified` and `alertsOn` per listing. |
| POST /api/mcp/alerts/:slug | `{ "enabled": true }` or `false`. Session, verified email and CSRF. Turning on needs an approved claim by the current owner. |
| GET /mcp/alerts/unsubscribe?token= | Asks for confirmation and changes nothing, because mail scanners open links. |
| POST /mcp/alerts/unsubscribe?token= | Turns that alert off. Also the one-click address in the `List-Unsubscribe` header. |
| GET /admin/api/mcp/owner-growth | Admin only. Badge views, badge clicks, claims, alert sign-ups and progress to the targets. |

`MCP_OWNER_ALERTS=0` stops all alert emails.

## Implemented behind COMMERCIAL_ASSESSMENTS

The flag defaults off. While it is off these routes respond 404 and do not open the commercial tables.

| Method/path | Behavior |
|---|---|
| POST /api/v1/assessments | Session auth and CSRF. Idempotency-Key header. Creates a deterministic report from the catalog. Free response is a preview of at most 3 matches. |
| GET /api/v1/assessments/{id} | Member of the owning org only. Other orgs get 404. Full recommendations require an `assessment_report` entitlement. |
| POST /api/v1/billing/checkout | Local intent. With `LIVE_BILLING` off, `checkout_url` is null and Stripe is not called. With `LIVE_BILLING` on and `STRIPE_SECRET_KEY` plus `STRIPE_ASSESSMENT_PRICE_ID` set, it creates a payment Checkout Session for that price. Session metadata is `product=assessment` and the local intent id. A session URL outside `https://checkout.stripe.com/` returns 502 `checkout_unavailable` and grants nothing. |
| POST /api/v1/billing/webhook | Raw body, Stripe signature, 5 minute tolerance. Live-mode events are rejected unless `LIVE_BILLING` is on. Amount, currency, product, and intent must match or nothing is granted. Duplicate event ids grant once. |
| GET /assessments | HTML form. Lists saved assessments for the signed-in member only. A member of more than one organization chooses one before a new assessment is stored. 404 while the flag is off. Anonymous visitors redirect to `/login`. |
| GET /assessments/{id} | HTML for that assessment. Members see the preview until `assessment_report` exists, then the full ranked list. Assumptions are on both. Each shown match lists its stored ranking reason, the task terms that matched catalog text, the goal terms that did not match when that list is not empty, whether any matched terms appear in the stored use case and why that makes fit the stored points, the five score parts against the weights stored on that report, whether a stored evidence link is vendor-claimed or verified, why a vendor-claimed or verified compatibility status scores the points it does, why a known or unknown price scores the stored pricing points, and how many task terms matched so relevance scores the stored points. That sentence replaces the ranking-reason bullet when the bullet only restates the term count. The vendor-claimed compatibility limitation and the unknown-price limitation are shown as those sentences instead of second bullets. Other limitations stay listed, and each match links to its own evidence. The combined source list stays on the full report. Both reports list next steps drawn only from the matches on that report. Another tenant gets 404. |
| POST /assessments | Same form, CSRF, and a hidden idempotency key. Renders the preview or a field error. |
| POST /assessments/{id}/revise | Saves the current version, then ranks the edited goal as the next version. The same idempotency key does not create another version. |
| POST /assessments/{id}/checkout | Renders the local `not_sent` note while `LIVE_BILLING` is off. When a Checkout Session exists, the page links to it and does not charge a card itself. |

`npm test` covers the flag-off 404, tenant isolation, idempotency, signature, unpaid and mismatched payments, and live-mode rejection.

## Vendor graph

Public, read-only, no sign-in. 300 requests per 15 minutes. See `docs/decisions/0018-vendor-graph.md`.

| Method/path | Behavior |
|---|---|
| GET /api/v1/vendors/{domain} | The vendor's MCP servers and WebMCP sites. Any host of the vendor works. At most 50 of each; `mcp_count` and `webmcp_count` are the full numbers. 404 when unknown. |
| GET /api/v1/vendors?mcp={slug} or ?webmcp={host} | The vendor behind one listing. 400 unless exactly one is given. |
| GET /api/v1/capabilities | All capabilities with counts. `?q=` returns those a phrase asks for, best first. |
| GET /api/v1/capabilities/{id} | MCP servers and WebMCP sites side by side. `limit` (default 10, max 25) and `offset` apply to each kind. |

`surface_type` is `mcp_remote`, `mcp_local`, `webmcp_declarative`, `webmcp_imperative`, or null when the catalog does not say. `relationship` is `official`, `third_party` or `unknown`, always with `link_basis`. It is not the catalog's `official` field. MCP rows also have `publisher`: `official`, `basis`, `name`, `uses_name` (another vendor's name in the listing), `source` (the vendor's page, for listings a person confirmed) and `label`, the sentence shown on the pages. See `docs/decisions/0022-one-publisher-answer.md`.

WebMCP rows in the API above have `live_status`, `checked_at` and `last_live_at`. The sites API (`/api/webmcp/v1/sites`) has the same facts in `live_check`, with `tools_listed`, `tools_found` and `reason`. Statuses: `verified_live`, `degraded`, `not_detected`, `unreachable`, `not_checked`. They say what a page registered when we opened it, not that a tool works or is safe. See `docs/decisions/0019-webmcp-live-checks.md`.

## Vendor pages, packs and recipes with websites

See `docs/decisions/0021-vendor-pages.md`. Everything here is an addition; existing fields and exports keep their meaning.

| Method/path | Behavior |
|---|---|
| GET /vendors/{domain} | HTML. Another host of the vendor redirects (301) to its domain. 404 when unknown. `noindex` unless the vendor has an MCP server and a WebMCP site. |
| GET /sitemap-vendors.xml | The vendors with both. |
| GET /api/v1/mcp/allowlist?pack={id} | Also returns `browser_sites[]`: `host`, `name`, `url`, `evidence_level`, `publisher`, `last_check`, `checked_at`, `tool_count`, `page_url`. Empty without a pack. The filters do not apply to it. The Markdown export lists them; the CSV and Cursor exports hold MCP servers only. `available_packs[]` has `site_count`. |
| GET /api/recipes, GET /recipes | Also takes `site={host}`. A revision has `site_hosts[]` and `sites[]`. |
| POST /api/recipes, PUT /api/recipes/{id} | Also take `site_hosts[]`, at most 12 listed hosts. A recipe needs one MCP server or one website. Hosts that are not listed or are flagged give 400 with their names. A PUT without `site_hosts` keeps the recipe's websites; send `[]` to remove them. |
| GET /api/recipes/sites/search?q= | Signed-in. At most 12 `{host, name}`. |

## Discovery MCP: tools for agents

`POST /mcp/discovery`. This work does not change the nine earlier tools; with `MCP_TRUST_LAYER=1` some take trust filters, see `docs/decisions/0017-show-trust-tiers.md`. Three were added at the end of the list. Each has an `outputSchema`, and answers with the same JSON as text and as `structuredContent`, at most 4 KB. See `docs/decisions/0020-agent-router.md`.

| Tool | Input | Output |
|---|---|---|
| resolve_agent_interface | `intent`, and optionally `domain`, `runtime` (`headless`: MCP only, `browser`: WebMCP only, `any`), `min_evidence_level`, `official_only`, `allowlist_pack`, `limit` (default 5, max 10), `cursor` | `results[]`, `total`, `zero_result`, `next_cursor`, `hint`, `note` |
| inspect_vendor_surfaces | `vendor_or_domain` | `vendor`, `mcp[]`, `webmcp[]`, `recommended_path`, `candidates[]`, `hint`, `note` |
| get_vetted_pack | `pack_slug_or_use_case`, `client_format` (`raw`, `claude`, `cursor`, `vscode`) | `pack`, `config`, `servers[]`, `browser_sites[]`, `skipped[]`, `available_packs[]`, `note` |

`evidence_level` is not the trust tier of decision 0016, which covers MCP servers only and looks at more. A server with the trust tier `caution` gets the risk flag `trust_tier_caution`, is never the `recommended_path`, and is left out of packs. `evidence_level`: `verified` is a recent live check plus evidence that the vendor publishes it, `live` is a recent live check, `listed` is neither. None of them says a tool is safe. One request holds at most 20 JSON-RPC messages; more gives 400. The risk flag `uses_the_name_of_another_vendor` means that the listing is named after a vendor who did not publish it. A wrong argument gives `isError: true` with a sentence that says what is allowed.

GET /admin/api/mcp-discovery/demand?days={n} (admins only) returns the daily counts added up: `gaps`, `categories`, `domains`, `runtimes`, `clients`.

## Rules these routes follow

- One membership stores the assessment there. More than one membership requires `org_id` for that member. A body `org_id` the caller does not belong to is rejected and does not create an organization.
- Assessment create requires an `Idempotency-Key` header. The same key returns the same assessment.
- A member without the report entitlement receives the preview. Another tenant, or a guessed id, gets 404.
- Match payloads include `pricing_status` and `compatibility_status`. Unknown stays `unknown`. The catalog seed never writes `verified_pass`.
- Scores are ranking signals. An empty match list is an empty list plus limitations.
- Webhooks verify the Stripe signature, store `external_event_id` unique, and no-op duplicates. Amount, currency, product, and local intent must match before an entitlement is written.
- `LIVE_BILLING` unset refuses live-mode events. A Stripe secret does not turn that flag on, and this slice does not call the Stripe API.

## MCP additions, later

`discover_capabilities` and `get_provider_capabilities` may be added. They call the same ranker as the website. Existing nine tools stay. No tool installs or executes a remote server.

## Compatibility status vocabulary

`unknown`, `verified_pass`, `verified_fail`, `vendor_claimed`. A docs review is not `verified_pass`.
