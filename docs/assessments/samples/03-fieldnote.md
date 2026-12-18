# Influzer AI Business Assessment — Fieldnote

Sample. Synthetic profile, not a customer. Generated 18 Dec 2026 (Europe/Rome) from `data/mcp-business-top100.json`. No model API was called. No price was verified by fetching a vendor page. Figures are not a quotation and not a promise of savings.

**What a free preview of this profile would show.** The summary, the readiness score, three opportunity titles with why they differ, and the roadmap headlines. **What $49 would add.** Separate labor math for support and sales, the keep-Intercom comparison, three playbooks, and the engineering prompt.

## A. Executive summary

Fieldnote is a 150-person B2B software company in the United States. The tools they named are HubSpot, Stripe, Slack, GitHub, Intercom, and Notion. Six support engineers each spend 5 hours a week searching Notion and GitHub to answer repeat product questions, at a loaded cost of $80 an hour. Eight account executives each spend 3 hours a week updating HubSpot after calls, at $90 an hour. Engineering can build. They prefer a developer-led setup inside 90 days. The new-software budget is $2,000 a month. Customer payment data must not go into prompts. Refunds in Stripe require a person. A security questionnaire exists; this report does not treat that as evidence that any vendor is certified.

The bottleneck is repeated lookup in support, and late CRM notes in sales. These are separate pools of time and must not be added into one savings claim.

Keep Intercom, HubSpot, Notion, GitHub, and Stripe. Do not replace Intercom with another helpdesk. Do not add Salesforce. Do not buy Intercom Fin from this assessment: the catalog names Fin in the product string, and it does not contain a price or a test result.

Next actions:

1. Have support tag one week of repeat questions against the Notion page or GitHub doc that should have answered them.
2. Draft answers only from those approved pages, and send them only when a person clicks send in Intercom.
3. Keep Stripe reads separate, and keep refunds on the existing human step.

## B. AI readiness

| Dimension | Result | Why |
| --- | --- | --- |
| Process maturity | 3 of 3 | Two workflows have people, weekly hours, and rates. |
| Technology integration | 3 of 3 | The named products are in the catalog, and engineering capacity was stated as available. |
| Data availability | 2 of 3 | Answers depend on Notion and GitHub, tickets on Intercom, pipeline on HubSpot, billing on Stripe. Whether the docs are current was not checked. |
| Employee capability | 2 of 3 | Engineers are available. Support skill with an assistant was not measured. |
| Automation maturity | 1 of 3 | No current automation of these two loops was described. |
| Security and governance | 2 of 3 | Prompt and refund rules were stated. Vendor certifications were not evidenced. |

Assessed total: 13 of 18. The score is higher than the other two samples because the inputs are more complete. It is not a certification and it is not a probability of success.

## C. Opportunities

### 1. Support answers from approved docs

Recommended. Support searches Notion and GitHub for questions the docs already answer. Proposed workflow: retrieve only from pages the team has marked current, draft the reply, a person sends it in Intercom. Benefit is a share of 30 hours a week (6 × 5), not of the sales hours. Prerequisites: a list of approved pages, and a week of tagged questions. Effort is an internal engineering project; the engineering hourly rate was not given, so implementation cost is unassessed. Technology: Notion (`notion`), GitHub (`github`), Intercom (`intercom`). Relevant because they named those three and the 5 hours.

Risks: an outdated doc produces a confident wrong answer; Intercom write tools go beyond notes if scopes are wide. The catalog says Intercom write is limited to notes and articles. Do not expand past that without a separate decision.

### 2. Call notes drafted into HubSpot

Recommended, separately. Account executives write HubSpot updates late. Proposed workflow: the AE's own notes become a draft company update, and the AE saves it. Do not scrape a call the AE did not agree to store. Prerequisites: AEs will paste or file their notes. Technology: HubSpot (`hubspot`). Slack (`slack`) is already the team chat and is not required for this draft. Relevant because they gave 8 people, 3 hours, and $90.

Risks: a draft that overwrites fields the AE did not review. HubSpot's catalog entry says some objects are read-only and others are read/write. The save stays a human action.

### 3. Read the plan, do not touch the refund

Conditional. Support sometimes needs the customer's plan. Proposed workflow: a read of subscription status inside the same draft as opportunity 1. Refunds, cancels, and Treasury actions stay out. Prerequisites: a restricted key or OAuth scope that cannot refund, and a check that payment card data never enters the prompt. Technology: Stripe (`stripe`). The catalog says read/write, and refunds and Treasury tools are in preview. That is why this is conditional rather than part of the first deploy. Relevant because Stripe was named and the refund rule was explicit.

### Rejected: replace the suite

Salesforce is a listed CRM with vendor-reported production MCP servers. Fieldnote already runs HubSpot. A migration is not justified by slow notes. Zendesk and Freshdesk are listed helpdesks. Intercom is already the queue. Switching queues does not fix doc search.

## D. Recommended stack

Retain HubSpot, Stripe, Slack, GitHub, Intercom, and Notion. Use Notion and GitHub as the answer sources, Intercom as the queue, HubSpot as the CRM, and Stripe as a read-only reference. Use engineering to build the draft step. Add no CRM and no second helpdesk.

Agents: one internal drafting assistant with a fixed source list. MCP servers are how engineering would connect Notion, GitHub, Intercom, and Stripe. They are not the product the support team buys. Docs: Notion https://developers.notion.com/guides/mcp/overview, GitHub https://github.com/github/github-mcp-server, Intercom https://developers.intercom.com/docs/guides/mcp, Stripe https://docs.stripe.com/mcp, HubSpot https://developers.hubspot.com/ai-tools/mcp.

How it connects: approved docs in, draft out, human send. Stripe status is a field on the draft, not a billing action. HubSpot receives a draft the AE saves. Slack remains chat.

## E. Comparison

Decision: where should the support draft live?

| Option | Price | Compatibility | Implementation | Security note | Fit |
| --- | --- | --- | --- | --- | --- |
| Intercom, already in place, human sends | Pricing not verified | Fetched 18 Dec 2026: US and EU endpoints, AU not supported. The write-limited-to-notes catalog sentence was not on that page. | Engineering already planned | Use the US endpoint for a US workspace. Send stays human. | Recommended queue |
| Intercom Fin, named in the catalog product string | Pricing not verified. Contact vendor. | No test result in the catalog | A vendor product, not this team's first build | Would process tickets inside Intercom. Certification not evidenced. | Do not buy from this assessment |
| Move the queue to Zendesk or Freshdesk | Pricing not verified. Freshdesk's page points at a pricing article that was not opened. | Zendesk's fetched URL is a marketing homepage. Freshdesk's fetched article says the integration is generally available starting 10 Sep 2026. | Migration of 150 people's support | Another processor, no certification claim | Do not switch |

Recommendation: keep Intercom and draft beside it. Fin may be worth a later price check. It is not a finding of this report. Listing rank was not a factor.

Second decision, sales notes: HubSpot draft versus Salesforce. HubSpot's page, fetched 18 Dec 2026, says writes wait for approval and every change is logged, and that the server has been in production for over a year. That matches a human save. It is not a price and it is not a test Influzer ran. The Salesforce blog returned HTTP 403, so its GA claim stays catalog-only and was not re-verified. Fit for a company already on HubSpot remains poor, because the stated problem is late notes. Price comparison: not available.

## F. Estimated investment

Currency: USD. Not a quotation.

| Line | Status | Amount |
| --- | --- | --- |
| New monthly software | Not recommended | $0 in this plan. Budget ceiling if a later tool is priced: $2,000. |
| Fin or any other vendor AI seat | Pricing not verified | Unknown |
| Stripe or HubSpot plan change | Pricing not verified | Unknown. Do not assume the current contract includes MCP. |
| Internal engineering | Unassessed | Hours not estimated. The $80 and $90 rates are support and sales rates and are not reused as an engineering rate. |
| Usage fees | Unassessed | No model was priced |
| Consultancy | Unassessed | Engineering capacity was stated as available |

No three-point software range. There is no verified price.

## G. Potential value

Status: illustrative, and only as two separate labor pools. Not guaranteed. Not additive in a single "AI ROI" line.

Formula for a pool: weekly value = people × hours each × rate. Scenario = weekly × share × 52. Monthly = annual / 12. Shares 25%, 40%, 55% are planning assumptions. Payback is blank because software price and engineering cost are unknown.

Support pool: 6 × 5 × $80 = $2,400 a week.

| Scenario | Share | Hours / week | Weekly | Monthly | Annual | Payback |
| --- | --- | --- | --- | --- | --- | --- |
| Conservative | 25% | 7.5 | $600 | $2,600 | $31,200 | Not estimated |
| Base | 40% | 12.0 | $960 | $4,160 | $49,920 | Not estimated |
| Optimistic | 55% | 16.5 | $1,320 | $5,720 | $68,640 | Not estimated |

Sales pool: 8 × 3 × $90 = $2,160 a week.

| Scenario | Share | Hours / week | Weekly | Monthly | Annual | Payback |
| --- | --- | --- | --- | --- | --- | --- |
| Conservative | 25% | 6.0 | $540 | $2,340 | $28,080 | Not estimated |
| Base | 40% | 9.6 | $864 | $3,744 | $44,928 | Not estimated |
| Optimistic | 55% | 13.2 | $1,188 | $5,148 | $61,776 | Not estimated |

These hours are theoretical capacity, not cash. Support still reviews the answer. AEs still save the note. If the docs are wrong, the support figure does not apply. The two annual figures must not be summed and presented as expected return.

## H. 30 / 60 / 90 days

**30 days.** Support tags repeat questions for one week and names the Notion or GitHub source that should answer each. Engineering reads the Intercom and Notion auth docs and writes the scope they intend to request. No customer traffic is answered by a draft yet. Success: a list of approved URLs, and a scope list that excludes Intercom send and Stripe refunds. Owner: support lead and one engineer.

**60 days.** Drafts appear for the approved URLs on an internal review queue. A person sends anything that leaves the building. Ten answers are checked against the source page. Success: every checked draft either matches the page or is rejected, and none were auto-sent. Dependency: the approved list from day 30.

**90 days.** If the ten checks passed, support uses drafts for the tagged question types and records hours against 5 per person. AEs try the HubSpot draft on their own notes for two weeks. Stripe remains read-only and only if the restricted credential exists. Success: hours written down, zero auto-sent replies, zero refunds from the assistant, and a keep-or-stop note for each of the three opportunities.

## I. Playbooks

### Support drafts

1. Objective: answer repeat questions from approved docs, with a person sending.
2. Tools: Notion, GitHub, Intercom.
3. Data: the question and the approved pages. Not billing data.
4. Current workflow: 5 hours of search per support engineer per week.
5. Proposed workflow: retrieve, draft, human send.
6. Prerequisites: the tagged week and the approved URL list.
7. Steps: freeze the URL list; request the narrowest Intercom and Notion access the docs allow; generate drafts only for tagged question types; compare 10 drafts to the source; turn on human send for those types only.
8. Options: Notion MCP, GitHub MCP, Intercom MCP, using the URLs in section D. Intercom writes stay inside notes and articles unless a later decision says otherwise.
9. Prompt for the team's coding agent:

```
Build a read-only draft helper. Sources are an allowlist of Notion and GitHub URLs I will provide. Given a support question, quote the source URL and draft a reply. If the allowlist does not contain the answer, say you do not know. Do not send Intercom messages. Do not request or store access tokens in the prompt or the repository. Do not add a Stripe refund, cancel, or payment-method call. Leave a human send button outside this helper.
```

10. Acceptance: 10 drafts match or are rejected; zero auto-sends; unknown questions return "not in the allowlist".
11. Security: no payment data in the prompt; credentials in the platform's secret store; outdated docs are an operator problem, so the allowlist has an owner.
12. Metrics: hours per support engineer against 5; mismatch count; auto-send count, target zero.

### HubSpot notes

1. Objective: shorter time from a call to a saved HubSpot note, without silent overwrites.
2. Tools: HubSpot. The AE's notes.
3. Data: what the AE submits. Not a hidden recording.
4. Current workflow: 3 hours a week per AE updating HubSpot.
5. Proposed workflow: draft fields, AE saves.
6. Prerequisites: AEs agree which fields the draft may suggest.
7. Steps: list the fields; draft from a pasted note; AE compares; save is a button the AE presses; run two weeks and record time.
8. Options: HubSpot MCP at the docs URL in section D. Some objects are read-only in the catalog note. Do not write those.
9. Prompt:

```
Turn the call note I paste into suggested HubSpot fields I will name. Do not invent attendees, amounts, or next steps that are not in the note. Do not save or update HubSpot. I will save it.
```

10. Acceptance: no field contains a fact absent from the note; the AE can reject the draft; two-week hours are recorded.
11. Security: notes may contain customer names. Keep them in HubSpot's existing account. No token in the prompt.
12. Metrics: hours per AE against 3; rejected drafts; fields overwritten without a save.

### Stripe plan lookup

Conditional. Do not build this in the first 60 days.

1. Objective: show plan name and status on a support draft.
2. Tools: Stripe with a credential that cannot refund.
3. Data: customer id and subscription status. Not the card number.
4. Current workflow: not separately timed. Do not borrow the 5 support hours as if this were a third pool.
5. Proposed workflow: one read, displayed as a field, no write tools.
6. Prerequisites: refund and Treasury tools absent from the credential, confirmed by a person against Stripe's current docs.
7. Steps: read https://docs.stripe.com/mcp; create the narrow credential; call one known test customer; confirm a refund call is rejected; only then attach the field to the draft.
8. Options: Stripe MCP. Catalog access is read/write and refunds are in preview, so the default is not safe enough.
9. Prompt:

```
Add a Stripe read for subscription status using a restricted key from the environment, never from the prompt. Do not implement refunds, cancels, payment-method changes, or Treasury calls. If the key can perform those actions, stop and report that instead of shipping.
```

10. Acceptance: test customer status matches the Stripe dashboard; a refund attempt with the same key fails; card numbers do not appear in logs.
11. Security: restricted key, no payment data in prompts, human refunds unchanged.
12. Metrics: lookup mismatches; refunds attributed to the helper, target zero.

## Depth

The business Top 100 is not the directory. The generated catalog has 15,412 servers. The stored tools on the systems Fieldnote already runs are the deeper layer.

Intercom's stored tools are `list_conversations`, `get_conversation`, `search_contacts`, `add_note`, and `search_articles`. There is no send tool in that record. `search_articles` is the in-product source when the answer lives in an Intercom article. `add_note` is a write and stays off until a person is sending the reply. Notion's stored tools are `search`, `get_page`, and `create_page`. The draft may `search` and `get_page`. `create_page` stays off. GitHub's stored tools include `get_file_contents` and `list_issues`, and also `create_issue` and `create_pull_request`. The support draft may read a file. It may not open an issue or a pull request.

Stripe's stored tools are `list_customers`, `get_payment`, and `list_subscriptions`. The Stripe docs fetched the same day list "Create a refund", which is not one of those three stored tools. A tool that appears only on the vendor page is not enabled until the directory record and the page agree.

CorpusIQ (`corpusiq`) is outside the Top 100. Its docs site lists "Connect HubSpot to ChatGPT" and "Connect Stripe to ChatGPT." No price and no write rule were on the fetched text. Fieldnote already has engineers and the stored read tools above, so a second gateway is not the first build.

## J. Risks

Wrong docs create wrong answers that a tired reviewer may send. Intercom, HubSpot, and Stripe can all write if the credential is wide. Stripe's MCP docs, fetched 18 Dec 2026, label the server Public preview and list "Create a refund" among supported methods. Treasury send and transfer tools on that page are marked Human confirmation. The refund line sits in a tool list, and this report does not claim the page attaches Human confirmation to the refund itself. Customer names in notes and tickets are personal data. US-only was stated; no finer residency rule was stated, so none was invented. Vendor SOC reports were not read. A questionnaire the company sends to vendors is not a certification of those vendors. Slack was retained and not given new scopes, so it is not a new risk in this plan.

## K. Sources and methodology

Generated 18 Dec 2026. The headcount, hours, and rates are synthetic profile inputs. Omitted: engineering rate, whether current contracts include MCP, doc freshness, and any certified security report.

| Source | Subject | Confidence | Observed |
| --- | --- | --- | --- |
| https://developers.notion.com/guides/mcp/overview | Notion MCP overview. The catalog sentence about Business or Enterprise tokens was not on this page. | Verified documentation that an MCP overview exists. Token claim not re-verified. | Fetched 18 Dec 2026 |
| https://github.com/github/github-mcp-server README | Official server. Can read repositories and manage issues and pull requests. | Verified documentation of the README. Not an execution test. | Fetched 18 Dec 2026 |
| https://developers.intercom.com/docs/guides/mcp | US and EU endpoints. AU not supported. Notes-only write was not on this page. | Verified documentation of the region sentence. | Fetched 18 Dec 2026 |
| https://docs.stripe.com/mcp | Public preview. "Create a refund" is listed. Treasury sends are marked Human confirmation. | Verified documentation of those words. Refund confirmation was not clearly attached. | Fetched 18 Dec 2026 |
| https://developers.hubspot.com/ai-tools/mcp | Writes wait for approval and are logged. OAuth. In production for over a year, as the page states. | Verified documentation. Not an Influzer test. | Fetched 18 Dec 2026 |
| https://docs.slack.dev/ai/slack-mcp-server | Slack MCP overview. Not given new scopes in this plan. | Verified documentation that the page exists. | Fetched 18 Dec 2026 |
| https://developer.salesforce.com/blogs/2026/04/salesforce-hosted-mcp-servers-are-now-generally-available | Salesforce GA blog | Not re-verified. HTTP 403. | Fetch failed 18 Dec 2026 |
| https://support.freshdesk.com/support/solutions/articles/50000012670-model-context-protocol-mcp-integration-in-freshdesk | Generally available starting 10 Sep 2026. Price is on a page that was not opened. | Verified documentation of the availability date. Price unknown. | Fetched 18 Dec 2026 |

Methodology: two labor pools were calculated separately with the shared formula. Providers came from the catalog, then the pages were fetched and claims were cut back to sentences on those pages. Fin was not given a price. The Stripe playbook stays conditional because the fetched page lists Create a refund. Further validation: open Freshdesk's pricing page before anyone quotes it, confirm a Stripe credential cannot call Create a refund, and replace the 25/40/55 shares with timed hours.
