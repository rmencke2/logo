# Independent review round 3 — repaired Phase 5B deep intelligence

- Generated: 19 Dec 2026, 11:30 Europe/Rome
- Reviewer: independent agent, not the extractor author
- Subject: repaired Phase 5B deep intelligence dataset
- Verdict: **reject**
- Independent acceptance claimed: false
- Owner review required: true

## Counts

| Measure | Value |
|---|---:|
| Documentation-supported claims checked | 186 |
| Excerpt present in stored page | 186 |
| Excerpt supports the specific claim | 176 |
| Accurate | 176 |
| Inaccurate | 10 |
| Accuracy | 94.6% |
| Documentation-supported pricing claims checked | 31 |
| Pricing applicable | 28 |
| Downgrades confirmed | 15 |
| Downgrades incorrect | 0 |

All 186 remaining `documentation_supported` claims were checked. Every cited excerpt is a contiguous whitespace-normalized quote from the stored page at `source_url`. Containment is not semantic support.

## Failures

Ten remaining documentation-supported claims use excerpts that do not support the specific claim, plan, or product name.

1. **quickbooks `77fbe90a5a681f95`** — Attachable matrix excerpt is checkmarks only. Get and Search are not in the cited excerpt.
2. **quickbooks `4c159d6525ff5aa5`** — Two-invoice limit excerpt does not name the Free plan.
3. **xero `9821683b53030ead`** — Claude Desktop excerpt does not mention Custom Connections.
4. **xero `9ae6862bae092870`** — Invoice and bill limits excerpt does not name Early.
5. **xero `a7d6df4bfbe99189`** — Multicurrency and project-tracking excerpt does not name Established.
6. **xero `1ff61572ca9ffedc`** — Payroll add-on excerpt does not name Established or Growing.
7. **xero `2fd7bf9bbaf4f36b`** — Remote MCP access row does not name Free, Maker, or Builder.
8. **klaviyo `6657e5ab2b401b40`** — Marketing `$25` / `$1 /month` excerpt does not say first-month.
9. **stripe `0930d4f3f6914728`** — `$10` pay-monthly excerpt does not name Radar.
10. **stripe `9ba35b501b3eb9f4`** — `$620` pay-monthly excerpt does not name Subscriptions.

Because unsupported documentation-supported claims remain, the set is rejected.

## Downgrades

The five repair IDs are unverified: QuickBooks `create_payment`/`create_bill_payment`, the old Gmail human-approval claim, and three Stripe `stripe_api_read` listing claims.

Validator downgrades from the 199-claim set remain unverified, including Shopify named-plan prices whose excerpts omitted the plan name, Intercom thin `search_contacts` evidence, and amount-only or plan-missing price claims.

Round 2 reported 16 failures. The stored review file does not list those 16 IDs. Current counts are consistent with 15 downgrades plus 2 added approval claims: 199 − 15 + 2 = 186. No inspected downgraded claim was left `documentation_supported`.

## Pricing

31 documentation-supported pricing claims were inspected.

Applicable as named plan plus amount, or as quote/custom plan language in the excerpt: 28.

Not fully applicable:

- Stripe Radar `$10` and Subscriptions `$620`, because the product names are missing from the excerpts.
- Klaviyo `$1` first-month Marketing promo, because a `$1` promo is not a fully verified commercial plan.

QuickBooks Simple Start, Essentials, Plus, and Advanced prices are three-month promotional prices, and the claim texts say so. Xero US Early and Growing claims use the listed usual prices present in the excerpts. Geography and customer type that are not in the excerpt stay noted as unknown or page-display labels, not as verified customer contracts.

## Gmail and Google Drive approval claims

Gmail `2f391e143b4bbc2e` and Google Drive `973b1ce759f1b7da` cite official stored excerpts that say Google Workspace MCP servers return form elicitation prompts for human-in-the-loop confirmation. Those excerpts describe human-in-the-loop / form elicitation approval.

The cited sentence is scoped to domain-wide delegation troubleshooting. The same stored pages also contain a broader server-driven approval sentence that was not the cited excerpt. The cited excerpts still meet the approval test used in this review.

Klaviyo Composer copy that says nothing goes live without human approval remains a separate marketing claim, not MCP form elicitation.

## Truncated or incomplete stored pages

These stored pages are 40,000 characters and are truncated by the retrieval cap:

- QuickBooks pricing and Intuit get-started
- Xero changelog
- HubSpot docs and API overview
- Stripe docs home (stored twice) and Stripe MCP docs
- Zapier integrations, build-integration, and llms-full.txt

No cited excerpt for the 186 claims was missing from the stored text. Truncation still limits what those pages can prove beyond the stored slice.

## Limitations

- Review used stored exports only. Live pages were not re-fetched.
- Round-2 16 IDs are not in the stored review record.
- Independent acceptance is not claimed.
- Product files were not modified.
