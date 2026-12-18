# Sample evaluation — would a business pay $49?

Date: 18 Dec 2026 (Europe/Rome). Evaluator: the same implementing agent that wrote the samples. That is not an independent review. Scores below are arguments with reasons, not a passed release gate.

Profiles are synthetic. Catalog evidence was not re-fetched. No model API was called. Direct generation cost of this package: $0.

## Rubric

| Report | Personalization (20) | Recommendations (20) | Evidence (20) | Actionability (20) | Cost and value (10) | Presentation (10) | Total |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Harbor Ledger | 16 | 16 | 15 | 15 | 8 | 8 | 78 |
| Northline Goods | 17 | 16 | 14 | 14 | 8 | 8 | 77 |
| Fieldnote | 18 | 17 | 16 | 16 | 8 | 8 | 83 |

Average: (78 + 77 + 83) / 3 = 79.333, reported as 79.3. Release target is 85. The target is missed. Evidence moved up after the 18 Dec 2026 fetch because claims were cut to sentences on the pages, and failed fetches were marked failed. It did not reach 20 because prices are still absent and no call was execution-tested. Presentation stays at 8: the PDF has the Influzer mark and a readable layout, and it is still a memo rather than a designed deliverable.

Why the point losses are shared:

- Evidence stays at 10–12 because every material fact is vendor-reported from the seed file, docs were not re-fetched, and no price or execution test exists. Awarding 20 would invent confidence.
- Presentation stays at 8 because the samples are memos. There is no PDF, comparison table in the product UI, or architecture diagram.
- Cost stays at 8 because the formula is fixed and payback is correctly blank, and because software cost is missing so the business-value section cannot close.

Harbor loses personalization points for the unmeasured document search. Northline loses evidence points because the right answer is "not confirmed", which is accurate and still leaves the report thin. Fieldnote is the highest because two timed workflows and an engineering team give the plan something specific to refuse (auto-send, refunds, a CRM migration).

## Critical checks

| Check | Result |
| --- | --- |
| Fabricated provider | None. Slugs are in `data/mcp-business-top100.json`. |
| Fabricated price | None. Software amounts are "not verified" or illustrative internal hours. |
| False compatibility or certification | None. Pilot, Ready*, and homepage-only Zendesk evidence stay labeled. |
| Mandatory constraint treated as passed | Northline's EU rule blocks the agent path. Fieldnote's refund rule blocks Stripe writes. |
| Financial arithmetic | Harbor and Fieldnote scenario rows match weekly × share × 52 and annual / 12, checked by a local Node calculation on 18 Dec 2026. Northline records the formula and does not apply it. |
| Different businesses, different plans | Harbor keeps QuickBooks and refuses a developer MCP install. Northline keeps Shopify and blocks agents. Fieldnote keeps Intercom and HubSpot and scopes an internal draft. |
| Entitlement bypass | Not exercised. No product code changed. |
| Independent reviewer | Not done. |

Labor figures checked:

- Harbor weekly 6 × $45 = $270. Annual at 25/40/55 percent: $3,510, $5,616, $7,722.
- Fieldnote support 6 × 5 × $80 = $2,400 a week. Annual: $31,200, $49,920, $68,640.
- Fieldnote sales 8 × 3 × $90 = $2,160 a week. Annual: $28,080, $44,928, $61,776.
- Northline 12 × $28 = $336 a week, not expanded into a forecast.

## Are the samples worth $49?

Not as a product release. A buyer of the current ten-row ranking would be buying the wrong thing; these memos are a different product, and they are still short of the bar.

Harbor Ledger is worth $49 to an owner who is about to switch to Xero or hand a bookkeeper a GitHub MCP server. The valuable sentences are the refusals and the labor table. It is not worth $49 as an implementation guide, because the connector is unnamed and unpriced.

Northline Goods is worth $49 only if someone is about to connect customer orders to an agent. The residency block is the whole premium insight. A team that already knows that gets a checklist they could have written. The report is honest and commercially thin.

Fieldnote is the closest. A CTO gets two separate hour pools, a 90-day sequence, and a prompt that forbids auto-send and refunds. That can save a scoping meeting. It still has no software price, no engineering estimate, and no re-fetched docs, so it is a scoping memo rather than the assessment a customer should rely on to buy tools.

## What has to change before build

The owner decides which of these decisions are worth paying for. The gaps that hold the score under 85 are the same in all three: a re-fetch of the cited docs with an observed date, a sourced price or an explicit contact-vendor line in the product, and a playbook step that a named role can execute without inventing menu paths. Building the questionnaire and the model caller before that review would automate a 75-point memo.

Willingness to pay is not established by this score. No customer has been shown these files.
