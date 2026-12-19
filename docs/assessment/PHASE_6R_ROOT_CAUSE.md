# Phase 6R root-cause analysis

Date: 19 Dec 2026, Europe/Rome. Status: forensic review complete. Assessments remain rejected and unreleased.

Phase 6 failed commercially because the pipeline collected more intelligence than it used when choosing a path, and because later composition treated discovered industry patterns as customer facts. The 77-point Phase 4B Harbor report is still the strongest generated Harbor assessment. The golden Harbor reference remains a quality contract, not generated output.

Successful CI is not product validation. The 85/100 gate is unchanged.

## What was read

- `docs/assessment/PHASE_6_RESULTS.md`
- `docs/assessment/PHASE_6_COMMERCIAL_REVIEW.md`
- `docs/assessment/PHASE_6_INDEPENDENT_CODE_REVIEW.md`
- `docs/assessment/PHASE_4B_INTELLIGENCE_EXPERIMENT.md` and `docs/assessments/internal-qa/live/experiment/harbor-ledger-b.*`
- `docs/assessment/golden/Harbor-Ledger-Golden-Assessment.pdf` and `Harbor-Ledger-Golden-Content.json`
- Phase 6 PDFs and canonical JSON under `docs/assessments/internal-qa/live/phase-6/`

## Failure classes

| Class | Meaning in this review |
|---|---|
| Missing information | The profile or evidence never contained the fact |
| Ignored information | The fact was present and a later stage did not use it |
| Incorrect interpretation | A present fact was treated as a different fact |
| Downstream composition | A later stage wrote a claim the earlier stage did not support |

## Harbor Ledger — supplier bills

1. Customer input: one bookkeeper retypes supplier bills and client receipts into QuickBooks Online; 6 hours a week at $45; about 80 bills a month; no engineer; $200 budget; a person posts every ledger row.
2. Opportunity: confirmed `supplier-bills`.
3. Required capabilities: `extract_document_data`, `create_unpaid_supplier_bill`, with human approval as a process safeguard.
4. Available intelligence: QuickBooks, Gmail, and Google Drive were reused. Receipt Extraction and Receiptor MCP were discovered. Receipt Extraction is not public. QuickBooks unpaid-bill claim `9a55e776654d7e67` is unverified. The Phase 4B fixture already contained AutoEntry and Dext capture pages; Phase 6 live research did not reuse that fixture.
5. Selected product: none. Path stored as `configure_existing`.
6. Supporting evidence stored as verified capabilities: `invoice-generator.com`, `invoicehome.com`, `win-rar.com`. Those hosts do not describe Harbor’s retained software.
7. Workflow: manual Drive draft queue, person posts unpaid bills. This is a safe fallback, not a verified product implementation.
8. Final report claim: “Next action: configure the current software” while the opportunity brief lists the two mandatory gaps.

Where it was introduced:

- Matching correctly recorded the gaps. That information was then ignored by `applyMatchConstraints()`, which only appended an unresolved note.
- `reconcileRecommendation()` set path `configure_existing` and confidence `agreed` because the proposal kept current software.
- `pageStatus()` marked any non-thin page `fetched_page`. `verified_capabilities` copied every usable page, including unrelated hosts. This is a downstream composition error on top of weak retrieval.
- The confirmed workload was not missing. The failure is ignored gap information plus irrelevant evidence.

Phase 4B arm B scored 77 because the frozen fixture supplied official capture pages and the report recommended a Dext pilot. Phase 6 scored 66 because live research did not produce a usable specialist comparison, and the canonical path still told the bookkeeper to configure current software. The golden reference says keep QuickBooks, try native capture first, and pilot a specialist only if native capture cannot handle unpaid bills. Phase 6 never reached that comparison.

## Harbor Ledger — discovered email and filing

1. Customer input: the profile states only the supplier-bill and receipt workload. It does not state client-email hours or filing time.
2. Opportunities: `client-email-draft` and `document-filing`, kind `discovered`.
3. Required capabilities include `search_email` and `list_files`, both unverified.
4. Intelligence: Gmail and Drive records were reused. Live search also fetched CNN, Yahoo, and accounting blogs.
5. Selected product: none. Path `configure_existing`.
6. Evidence: CNN and Yahoo were stored as verified capabilities for client email.
7. Workflow: full draft and filing playbooks were generated.
8. Report claim: opportunity heading “Staff write similar status emails from the books.” Business context later calls the workflow unconfirmed.

Where it was introduced:

- Discovery from industry and stack is allowed. The profile did not confirm these workflows. That is missing customer information.
- The measured report used older taxonomy copy that stated the work as fact. Current taxonomy text is softer, and `composeMarkdown()` now prefixes non-confirmed hypotheses. The scored HTML still contains the old fact wording. That is a downstream composition error on the measured artifact.
- Giving discovered work equal recommendation weight is ignored prioritization: the confirmed supplier-bill opportunity was present and was not kept as the only first action.

## Northline Goods — order status and invented workflows

1. Customer input: four support people spend 12 hours a week total on about 400 order-status tickets; Shopify, Klaviyo, Gmail, Google Sheet; EU residency required; 60-day horizon; no refunds, order edits, or automatic sends.
2. Confirmed opportunity: `order-status`. Discovered: `client-email-draft`, `marketing-mail`.
3. Required capability for the confirmed work: `retrieve_orders`, still unverified.
4. Intelligence: Shopify, Klaviyo, and Gmail reused. Shopify blog and app-store pages were fetched. Those pages do not verify read-only order retrieval.
5. Selected product: none. Path `configure_existing`.
6. Evidence includes Shopify marketing blogs and app listings: `shopify.com/blog/support-ticket`, `apps.shopify.com/ticketify`, and `apps.shopify.com/support-ticket`. Those pages do not verify `retrieve_orders`.
7. Workflow: a usable manual order-status SOP. Email and marketing playbooks were also written.
8. Report claims: “Staff write similar status emails from the books” and “The company already sends marketing mail.” Roadmap rows use 30 days against a 60-day profile.

Where it was introduced:

- Order retrieval is missing from verified evidence. The recommendation still says configure current software. Matching recorded the gap and the path ignored it.
- The books-email line is an incorrect interpretation of an accounting taxonomy item applied to an ecommerce profile.
- Marketing mail is an industry pattern. The profile lists Klaviyo and does not confirm sending. Treating that as a customer fact is incorrect interpretation, then downstream composition repeated it as a customer problem.
- The 30-day roadmap is a downstream composition error. The profile horizon was present and unused. `plan.js` defaulted every plan to 30 days unless the path was `mcp_agent`.

## Fieldnote — agent path contradiction

1. Customer input: B2B software company with engineering capacity; HubSpot, Stripe, Slack, GitHub, Intercom, Notion; sales-note rewriting and support-reply drafting are confirmed; $2,000 budget; 90-day horizon; no payment data in prompts.
2. Confirmed opportunities: `sales-notes`, `support-drafts`. Discovered: billing lookup and others.
3. Sales notes still have mandatory gap `query_crm_records`. Support drafts had no recorded mandatory gap in the recommendations file.
4. Intelligence: HubSpot, Stripe, and Intercom reused. Slack, GitHub, and Notion were researched. Support-draft evidence cites HubSpot help-desk pages.
5. Selected path stored as `mcp_agent` for sales notes, support drafts, and the HubSpot-note pilot. Sales notes still list mandatory gap `query_crm_records`.
6. Evidence does not establish connection scopes.
7. Workflow: customer text says do not start with an agent connection. Sales-note steps reuse an email pattern.
8. Report claim: agent-free pilot this week, while recommendations JSON stores `mcp_agent`.

Where it was introduced:

- `architecture.js` recommends `mcp_agent` when the profile has engineering capacity.
- `sentenceFor('mcp_agent')` then tells the customer not to start with an agent connection.
- `comparisonFor()` marks `mcp_agent` as `not_selected`.
- Advisory withdrawal of `mcp_agent` runs only when `technical === 'none'`. Fieldnote has engineering capacity, so the stored path stayed `mcp_agent`.
- This is a downstream composition conflict. The engineering capacity was present and was interpreted as permission to store an agent path that the customer sentence rejects.
- Support-draft evidence pointing at HubSpot is incorrect interpretation of fetched pages. Intercom is the support stack.

## Cross-cutting commercial failures

- No report selected a product with verified mandatory capabilities and a usable price.
- Finance math for confirmed workloads is reproducible. Cash savings stay unknown. Presentation stayed at 2/5. Reports are 30 to 35 pages.
- Phase 4B already showed that official evidence can raise Harbor from 67 to 77. Phase 6 added intelligence records and still scored 66. The extra store did not repair path selection, evidence filtering, or fact labeling.
- On-demand extraction stored generic claims such as “Documentation mentions extract document data” as `documentation_supported`. Receipt Extraction v1 has 12 documentation-supported claims. That overstates verification after the 166-claim review.

## What this does not claim

This analysis does not claim that a repaired pipeline will reach 85/100. It identifies where the measured failures entered. Owner review is required. No assessment is released.
