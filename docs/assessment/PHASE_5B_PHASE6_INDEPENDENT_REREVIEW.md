# Independent re-review — Phase 5B claims after round-3 author downgrade

- Generated: 2026-12-19T12:21:30+01:00 (Europe/Rome)
- Reviewer: independent agent, not the extractor author
- Subject: remaining documentation-supported claims on `cursor/phase-6-assessment-intelligence-34b4`
- Verdict: **reject**
- Independent acceptance claimed: false
- Owner acceptance claimed: false

## Counts

| Measure | Value |
|---|---:|
| Documentation-supported claims checked | 175 |
| Excerpt present in stored page | 175 |
| Excerpt supports the specific claim | 167 |
| Accurate | 167 |
| Inaccurate | 8 |
| Accuracy | 167/175 (95.4%) |
| Documentation-supported pricing claims checked | 27 |
| Pricing applicable | 27 |

Live store latest records, deep exports, and profile evidence ledgers all contain **175** documentation-supported claims. The claim IDs, texts, and excerpts match across those three surfaces.

Round 3 checked 186 documentation-supported claims. The author then downgraded 11 claims. 186 − 11 = 175.

## Round-3 failures and Klaviyo $1 promo

All 10 round-3 failures are `unverified` in the live store and the deep exports:

1. quickbooks `77fbe90a5a681f95`
2. quickbooks `4c159d6525ff5aa5`
3. xero `9821683b53030ead`
4. xero `9ae6862bae092870`
5. xero `a7d6df4bfbe99189`
6. xero `1ff61572ca9ffedc`
7. xero `2fd7bf9bbaf4f36b`
8. klaviyo `6657e5ab2b401b40`
9. stripe `0930d4f3f6914728`
10. stripe `9ba35b501b3eb9f4`

Klaviyo `$1` first-month promo `240c5d5c285f16d9` is also `unverified` in both surfaces.

## Material failures

Eight remaining documentation-supported claims use excerpts that do not support the specific claim.

1. **quickbooks `9a55e776654d7e67`** — “create unpaid supplier bill” cites `create_bill` / “Create a new bill”. The excerpt and stored pages do not say unpaid. The record unknown says create_bill’s initial payment status is not established.
2. **quickbooks `3981e41e99a10fcd`** — same unpaid-bill claim on the README excerpt.
3. **quickbooks `29a3deccbd78f616`** — “initiate payment” cites `create_bill_payment` / “Create a bill payment”. The excerpt does not say initiate payment. The record unknown says MCP payment tools do not establish funds movement.
4. **quickbooks `c7f0c73b01271072`** — same initiate-payment claim on the README excerpt.
5. **quickbooks `e288b4c31c50d96e`** — “create sales invoice” is taken from the Solopreneur page and stored as QuickBooks Online. That page distinguishes Solopreneur from QuickBooks Online.
6. **xero `13cd9c81055fb2cc`** — Custom Connections V1/V2 scope cutoff. The excerpt has the dates and scope labels, not the Custom Connections name.
7. **klaviyo `70c7db5e0b79f7cb`** — Owner/Admin/Manager role excerpt does not say remote-hosted.
8. **klaviyo `2e283d9a78b809cd`** — campaign-approval excerpt does not name Composer.

Because unsupported documentation-supported claims remain, including consequential QuickBooks bill and payment claims, the set is rejected.

## Pricing

27 remaining documentation-supported pricing claims were inspected. All 27 have the named plan and amount, or quote/custom language, in the cited excerpt, and the claim texts distinguish promotional and standing prices where the page shows both.

- QuickBooks Simple Start, Essentials, Plus, and Advanced are three-month promotional prices; the claim texts say so.
- Xero Early and Growing store the listed usual prices. Established stores the post-introductory $97 price.
- Intercom Essential stores the new-customer annual $19 seat rate, with $29 shown alongside it.
- Zapier Free is 100 tasks per month, not a subscription amount. Enterprise is custom.

Geography is still thinner than the stored fields. QuickBooks prices store US without US in the excerpts. Xero accounting claim texts say US; the excerpts do not repeat US. Klaviyo Free and Email store “United States pricing display” without that phrase in the excerpts.

## Count notes

Deep export version IDs lag the live store on several repaired products. The documentation-supported claim sets still match. Store latest records do not embed page text; excerpt checks used the stored pages in `data/intelligence/deep/*.json`.

## Limitations

- Review used stored exports only.
- Independent acceptance is not claimed.
- Product files were not modified.
