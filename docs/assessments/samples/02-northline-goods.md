# Influzer AI Business Assessment — Northline Goods

Sample. Synthetic profile, not a customer. Generated 18 Dec 2026 (Europe/Rome) from `data/mcp-business-top100.json`. No model API was called. No price was verified by fetching a vendor page. Figures are not a quotation and not a promise of savings.

**What a free preview of this profile would show.** The summary, the readiness score, both opportunity titles, and the statement that an agent connection is not confirmed while EU residency is unverified. **What $49 would add.** The labor math, the keep-or-buy comparison, the manual playbook, and the conditional prompt.

## A. Executive summary

Northline Goods is a 50-person e-commerce company. Customer data must stay in the European Union. The stack they named is Shopify, Klaviyo, Gmail, and a Google Sheet of problem orders. Four support people spend 12 hours a week, at $28 an hour, copying order status into replies and into that sheet. They handle about 400 tickets a month. One operations person can configure apps. There is no software engineer. The stated budget for new software is $800 a month. They want this addressed in 60 days. Refunds and order edits must not be made by an agent. Current total software spend was not provided.

The bottleneck is lookup and copy, not the lack of a helpdesk product. Keep Shopify and Klaviyo. Do not add Mailchimp or a new support suite in this window.

The agent path is not confirmed suitable. Pages for Shopify, Klaviyo, and Gmail were fetched on 18 Dec 2026. None of those pages states where order or mailbox data is processed. Intercom's fetched page does name US and EU endpoints, and says AU workspaces are not supported. Northline does not use Intercom, and a new helpdesk is still the wrong project for this 60-day window. Until a page for a tool they already use states the processing location, do not connect an agent to orders or customer mail.

The action that does not wait on that evidence is a manual change: a Shopify search the support team repeats the same way, and a stop to maintaining a second list in the sheet when Shopify already shows the order.

Next actions:

1. Treat every agent, MCP, and third-party connector as blocked for customer orders until residency is evidenced.
2. Write a 5-line reply checklist that starts with the Shopify order search.
3. Time one week after the checklist before any purchase.

## B. AI readiness

| Dimension | Result | Why |
| --- | --- | --- |
| Process maturity | 2 of 3 | Hours, people, ticket volume, and rate were given. The split between replies and the sheet was not. |
| Technology integration | 2 of 3 | Shopify, Klaviyo, and Gmail are in the catalog. The sheet was described; a separate Google Sheets slug was not used. |
| Data availability | 2 of 3 | Orders are in Shopify, replies in Gmail, exceptions in a sheet. Data quality was not checked. |
| Employee capability | 1 of 3 | An operations person can configure apps. No engineer. Support skill with new tools was not measured. |
| Automation maturity | 1 of 3 | The work described is copy and paste. |
| Security and governance | 2 of 3 | EU residency and a ban on agent refunds or order edits were stated. The catalog cannot show that current tools meet the residency rule. |

Assessed total: 10 of 18. The residency gap blocks a suitability claim. It does not erase the manual fix.

## C. Opportunities

### 1. One way to look up an order

Recommended, and it does not require a new vendor. Support staff retype Shopify status into Gmail and into a sheet. Proposed workflow: open the order in Shopify, use a fixed reply skeleton, and stop copying the same facts into the sheet when the order record is enough. Benefit is a share of the stated 12 hours only after a timed week; section G does not assign those hours to this manual path in advance. Prerequisites: the team agrees which sheet rows are truly absent from Shopify. Effort is a checklist, owned by the operations person. Technology: retain Shopify (`shopify`). This is relevant because they named that copy loop, the sheet, and the people who do it.

### 2. An agent that drafts the status reply

Not confirmed. Proposed workflow: read the Shopify order, draft the reply, a person sends it, and the tool cannot refund or edit the order. Prerequisites: a vendor source for EU processing of the order and mailbox data, plus a published price inside $800. Technology would be Shopify and Gmail (`gmail`), possibly Klaviyo (`klaviyo`) only if the reply is a marketing message, which these support replies are not. Status stays not confirmed because residency is unverified. Do not present this as suitable.

### Rejected for this 60-day window: a new helpdesk or a second marketing platform

They did not name Zendesk, Freshdesk, or Intercom. The pain is status lookup, not ticket routing. The Zendesk catalog docs URL is the public homepage, which is too weak to recommend from. Klaviyo is already the marketing tool. Mailchimp (`mailchimp`) is listed and is not a reason to migrate. Amazon Selling Partner is a different channel; they did not say they sell there.

## D. Recommended stack

Retain Shopify, Klaviyo, and Gmail. Use Shopify as the order record so the sheet is not a second system of record. Add no support suite and no second email tool. Add no agent until residency evidence exists.

How the manual path connects: the person searches Shopify, writes the reply in Gmail from the checklist, and leaves Klaviyo for the marketing mail it already sends. No MCP server is in this path. The Shopify page fetched on 18 Dec 2026 is the developer AI Toolkit, listing Shopify MCP next to the CLI, Admin API, and app packages. It does not say an operations person can turn on an EU-resident agent, and it does not state a processing region. Klaviyo's MCP page, fetched the same day, says it was last updated 2026-09-04 and points at a tool list that marks some tools read-only. That is not a residency statement.

## E. Comparison

Decision: what should happen to the 12 hours in the next 60 days?

| Option | Price | Compatibility | Implementation | Security note | Fit |
| --- | --- | --- | --- | --- | --- |
| Shopify checklist, no new tool | No new software price | Already in use. Not execution-tested. | Operations person writes the checklist | No new processor | Recommended first step |
| Agent or MCP draft using Shopify and Gmail | Pricing not verified | Vendor-reported docs only. Region not stored. | Developer-oriented docs, and this team has no engineer | Residency unverified. Refund and edit tools must stay unavailable. | Not confirmed. Blocked. |
| New helpdesk | Pricing not verified | Would be a new system. Zendesk's stored docs URL is only https://www.zendesk.com | A migration during a 60-day support fix | Another processor, residency still unknown | Do not add |

Recommendation: keep Shopify. Do not buy a helpdesk to solve copy-paste. Payment and listing rank were not used.

Klaviyo's catalog entry is official, OAuth or a private API key, read/write, docs at https://developers.klaviyo.com/en/docs/klaviyo_mcp_server. A private API key in a support agent is a credential risk. This report does not recommend connecting Klaviyo to order replies.

## F. Estimated investment

Currency: USD. Not a quotation.

| Line | Status | Amount |
| --- | --- | --- |
| New monthly software | Not verified, and not recommended in the first 60 days | $0 planned. Any later tool must be published at or under $800. |
| Implementation fee | Unassessed | None quoted |
| Usage fees | Unassessed | No model selected |
| Internal effort | Illustrative assumption | 6 hours of the operations person's time to write and try the checklist. Their rate was not given. The $28 rate is the support rate and is not applied to this line. |
| Consultancy | Unassessed | Not requested |

No low, base, or high software range. There is no verified price, and the recommended path adds no subscription.

## G. Potential value

Status: not estimated for the recommended path. The 12 hours and $28 rate would support an illustration only for a path that is allowed to run. The agent path is not allowed yet, so those dollars are not a forecast.

If residency were later verified and a timed pilot existed, the formula would be weekly value = 12 × $28 = $336, then × 0.25, 0.40, or 0.55, then × 52. That formula is recorded so a later run does not invent a different one. It is not applied here. The manual checklist has no measured hour saving, so it is not given a substitute percentage.

The 12 hours are one pool. Reply copying and sheet copying are not split, because the profile did not split them. They must not be added together as 24 hours.

Payback: not estimated. Guaranteed savings: none.

## H. 30 / 60 / 90 days

They asked for 60 days. The 90-day slot is only the decision to reopen the agent question.

**30 days.** Operations writes the checklist: search Shopify by order number, copy status from that screen only, do not update the sheet unless the order is missing. Support uses it for one week. Success: the team can follow the checklist, and someone recorded hours. Owner: operations person. Tool: Shopify. Effort: the illustrative 6 hours, unverified. Dependency: none outside the current tools.

**60 days.** Compare that week with 12 hours. Keep the checklist if hours fell and replies stayed accurate on a sample of tickets. Ask Shopify and any proposed connector, in writing, where order and mailbox data are processed. Success: a keep-or-drop note, and either a residency source or a continued block. Do not start a helpdesk migration.

**90 days.** If a residency source exists and names a processing location that meets the EU requirement, reopen opportunity 2. If it does not, leave the agent closed. Success: the block stays until the document exists. Owner: the person who accepts data-processing terms.

## I. Playbook — the order-status checklist

The agent does not get a build playbook while it is blocked. The checklist does.

1. Objective: answer order-status tickets from Shopify without a second copy in the sheet.
2. Tools: Shopify admin, Gmail. No new account.
3. Data: order number, fulfillment status, the customer's question. Not the full customer export.
4. Current workflow: staff retype status into the reply and the sheet, 12 hours a week across 4 people.
5. Proposed workflow: one search, one reply skeleton, sheet only for orders Shopify cannot show.
6. Prerequisites: agreement on which sheet columns are redundant.
7. Steps: pick 20 recent tickets; mark which facts were already on the Shopify order; delete those fields from the sheet for a one-week trial; give the four people the skeleton; time the week; restore the sheet if orders were missed.
8. Integration options: none in this playbook. Shopify MCP docs stay on the blocked list: https://shopify.dev/docs/api/ai-toolkit. Gmail docs, also blocked for an agent connection until residency is known: https://developers.google.com/workspace/guides/configure-mcp-servers.
9. Prompt, for a person drafting a reply locally, without connecting an agent to the store:

```
Draft a short order-status reply from the order facts I paste. Do not invent tracking numbers, refunds, or delivery dates. If a fact is missing, say it is missing. Do not include a payment card number even if I paste one. This draft is not sent until I send it.
```

10. Acceptance tests: 20 tickets reviewed; no invented tracking number in the sample; the sheet did not lose an order that Shopify lacked; hours for the week written down.
11. Security: no store token in a prompt; no refund; no order edit; no new processor.
12. Metrics: hours against 12; tickets where the reply contradicted Shopify; sheet rows that still had to exist.

## Depth

The business Top 100 is not the directory. The generated catalog has 15,412 servers. Shopify, as stored, has three tools: `list_products`, `get_order`, and `update_inventory`. The checklist uses `get_order`. `update_inventory` stays off. That is the depth that matters this month, and it is already on a tool they own.

Klaviyo's stored tools are `list_profiles`, `get_campaign`, `list_flows`, and `query_metrics`. None of those is an order-status reply, so Klaviyo stays on marketing mail.

CorpusIQ (`corpusiq`) is outside the Top 100. Its docs site loaded on 18 Dec 2026 and lists "Connect Shopify to ChatGPT." No price and no write rule were on that text, and it is not a substitute for the checklist. Aide's directory blurb says it can look up orders and answer customers. The MCP URL returned 405, so Aide is not recommended until a public page loads.

## J. Risks

Order and mailbox data are personal data. An unverified residency claim would be a false assurance, so this report does not make one. A connector with write access can refund or edit if those tools are enabled. The fetched Shopify page does not list a refund tool, and it also does not promise that writes are absent. Klaviyo's private API key must not be placed in a support prompt. The catalog's private-key sentence was not the sentence on the fetched MCP page, so it is not treated as re-verified. The sheet can drift from Shopify and cause a wrong reply. No certification is claimed for Shopify, Klaviyo, or Gmail.

## K. Sources and methodology

Generated 18 Dec 2026. The EU rule, the 12 hours, the $28 rate, the 400 tickets, the $800 budget, and the no-refund rule are synthetic profile inputs. The 6 checklist hours are a planning assumption. Omitted: software spend, the split of the 12 hours, and an operations hourly rate.

| Source | Subject | Confidence | Observed |
| --- | --- | --- | --- |
| https://shopify.dev/docs/api/ai-toolkit | Developer AI Toolkit. No processing region on the page. | Verified documentation of what the page is. Not a residency pass. | Fetched 18 Dec 2026 |
| https://developers.klaviyo.com/en/docs/klaviyo_mcp_server | Page last updated 2026-09-04. Some tools are described as read-only. No processing region. | Verified documentation of those sentences. OAuth-or-key catalog sentence not re-verified. | Fetched 18 Dec 2026 |
| https://developers.google.com/workspace/guides/configure-mcp-servers | Remote servers, tools rolling out. No EU processing statement. | Verified documentation | Fetched 18 Dec 2026 |
| https://developers.intercom.com/docs/guides/mcp | US and EU endpoints exist. AU is not supported. | Verified documentation. Not a recommendation to buy Intercom. | Fetched 18 Dec 2026 |
| https://www.zendesk.com | Marketing homepage. No MCP setup steps. | Unknown as MCP evidence | Fetched 18 Dec 2026 |
| https://mailchimp.com/developer/mcp/guides/connect | Read is on by default. Write and Send stay off until sign-in. | Verified documentation. Still not a tool to add. | Fetched 18 Dec 2026 |

Methodology: the pages were fetched before the agent path was called suitable. None of the tools Northline already uses states an EU processing location, so the agent path stays not confirmed. Intercom's region sentence shows what a passing page looks like, and it does not justify a new helpdesk. Labor math stays withheld. No price was filled in. Further validation: a data-processing statement for Shopify or Gmail, and one timed week of the checklist.
