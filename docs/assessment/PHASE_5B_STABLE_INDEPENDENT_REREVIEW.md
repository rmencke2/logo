# Independent re-review — current stable Phase 5B documentation-supported claims

- Generated: 2026-12-19T12:32:20+01:00 (Europe/Rome)
- Reviewer: independent agent, not the extractor author, not the Phase 6 downgrade author, and not the QuickBooks restore author
- Subject: remaining documentation-supported claims on `cursor/phase-6-assessment-intelligence-34b4`
- Verdict: **approve**
- Independent acceptance claimed: false
- Owner acceptance claimed: false

## Counts

| Measure | Value |
|---|---:|
| Documentation-supported claims checked | 166 |
| Excerpt present in stored page | 166 |
| Excerpt supports the specific claim | 166 |
| Accurate | 166 |
| Inaccurate | 0 |
| Accuracy | 166/166 (100%) |
| Documentation-supported pricing claims checked | 27 |
| Pricing applicable | 27 |
| Live store latest documentation-supported | 166 |
| Deep export documentation-supported | 166 |
| Nested `deep.profile.evidence_ledger` documentation-supported | 166 |
| `data/intelligence/deep/profiles/*.json` documentation-supported | 166 |

Live store latest records, deep exports, nested evidence ledgers, and profile ledgers all contain **166** documentation-supported claims. The claim IDs, texts, excerpts, and source URLs match across those four surfaces.

## Store snapshot

`data/intelligence/store.json` stayed unchanged during this review.

- SHA-256: `a717514b6b4ac06764653e51b97845e589f8294ec9f3add0cd49bd6efe79ccc7`
- `updated_at`: 2026-12-19T12:29:37+01:00 (Europe/Rome)
- Records: 114

Latest records reviewed:

| Product | Latest store record | Documentation-supported |
|---|---|---:|
| quickbooks | `mcp_server:quickbooks:v15` | 30 |
| xero | `mcp_server:xero:v11` | 22 |
| shopify | `mcp_server:shopify:v9` | 10 |
| klaviyo | `mcp_server:klaviyo:v8` | 15 |
| gmail | `mcp_server:gmail:v11` | 22 |
| google-drive | `mcp_server:google-drive:v10` | 13 |
| hubspot | `mcp_server:hubspot:v8` | 16 |
| stripe | `mcp_server:stripe:v7` | 11 |
| intercom | `mcp_server:intercom:v10` | 18 |
| zapier | `mcp_server:zapier:v6` | 9 |

QuickBooks v13, the live refresh that restored unsupported claims, is superseded. v14 had 31 documentation-supported claims. v15 has 30 after the Essentials claim was downgraded.

Deep export version IDs still lag the live store on several products. The documentation-supported claim sets still match. Store latest records do not embed page text; excerpt checks used the stored pages in `data/intelligence/deep/*.json`.

## Required unverified IDs

All nine IDs are `unverified` on every surface where they exist: live store latest, deep export claims, nested `deep.profile.evidence_ledger`, and `data/intelligence/deep/profiles/*.json`.

| ID | Product | Status on all four surfaces |
|---|---|---|
| `9a55e776654d7e67` | quickbooks | unverified |
| `3981e41e99a10fcd` | quickbooks | unverified |
| `29a3deccbd78f616` | quickbooks | unverified |
| `c7f0c73b01271072` | quickbooks | unverified |
| `e288b4c31c50d96e` | quickbooks | unverified |
| `13cd9c81055fb2cc` | xero | unverified |
| `70c7db5e0b79f7cb` | klaviyo | unverified |
| `2e283d9a78b809cd` | klaviyo | unverified |
| `b948ae8319ac8bef` | quickbooks | unverified |

The six title-only QuickBooks claims restored on v13 are also `unverified` on current latest: `9d81203bb3110954`, `fa033a9ee38cdbdd`, `9570083e5f32ce37`, `a0c0736c9f7b96b3`, `35d09f3294880191`, `340428463f4ef4b7`.

## Claim review

Every remaining documentation-supported claim was checked against the stored page for its `source_url`. Each excerpt is present on that page and supports the specific claim, including plan name and distinctive wording where the claim asserts them.

Priority claims reviewed include:

- QuickBooks bill retrieval, `create_bill`, invoice create/update, sales-invoice mention, Simple Start / Plus / Advanced plan capabilities, and the five remaining QuickBooks prices
- Xero MCP list operations, payroll region limit, purchase orders, US accounting prices, developer plan prices, OAuth security standard, and granular-scope migration
- Stripe MCP auth, OAuth session limit, payment and subscription capabilities, ecommerce plugins, Tax Complete, and custom pricing
- Shopify MCP access limits, Admin API writes, and Agentic pricing
- Klaviyo MCP remote/local setup, read-only reporting, SOC 2 / residency, and Free / Email / Custom prices
- Gmail and Google Drive official MCP read/write operations, OAuth, and form-elicitation excerpts
- HubSpot Payment Links, CRM sharing properties, and Dev MCP tools
- Intercom MCP workspace geography, conversation/contact/article tools, Fin helpdesk integration, and seat prices
- Zapier MCP app actions, Next Gen Zaps on all four plans, Enterprise opt-in, token rotation, Free 100 tasks, and Enterprise custom pricing

The previously rejected unpaid-bill, initiate-payment, Solopreneur invoice, Custom Connections, remote-hosted role, Composer, and Essentials claims are not in the remaining documentation-supported set.

## Material failures

None.

## Pricing

27 remaining documentation-supported pricing claims were inspected. All 27 have the named plan and amount, or quote/custom language, in the cited excerpt.

- QuickBooks Simple Start, Essentials, Plus, and Advanced are three-month promotional prices; the claim texts say so.
- Xero Early and Growing store the listed usual prices. Established stores the post-introductory $97 price.
- Intercom Essential stores the new-customer annual $19 seat rate, with $29 shown alongside it.
- Zapier Free is 100 tasks per month. Enterprise is custom.

Geography is still thinner than some stored fields. QuickBooks prices store US without US in the excerpts. Xero accounting claim texts say US; the excerpts name the plans and amounts, and the source URL is the US pricing page. Established does not repeat USD. Klaviyo Free and Email store “United States pricing display” without that phrase in the excerpts. Those geography notes are not material failures of the remaining documentation-supported claim texts.

## Limitations

- Review used stored exports only.
- `store.json` did not change during this review.
- Independent acceptance is not claimed.
- Owner acceptance is not claimed.
- Product files were not modified.
- This approve verdict covers the current stable documentation-supported claim set only. It is not owner acceptance and not independent acceptance of the phase.
