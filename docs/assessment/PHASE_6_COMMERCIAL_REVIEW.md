# Phase 6 independent commercial review

Independent commercial review of the Phase 6 customer-facing reports. This reviewer did not generate the assessments. Profiles were treated as synthetic and were not rewritten. Product files were not modified. No commit, push, regeneration, deployment, or billing change was made. Owner acceptance is not claimed.

A model evaluation score is not proof of willingness to pay.

Reviewed:

- `docs/assessments/internal-qa/live/phase-6/harbor-ledger.html` plus matching evaluation, summary, and recommendations JSON
- `docs/assessments/internal-qa/live/phase-6/northline-goods.html` plus matching evaluation, summary, and recommendations JSON
- `docs/assessments/internal-qa/live/phase-6/fieldnote.html` plus matching evaluation, summary, and recommendations JSON

## Worth $49?

| Report | Model score (not WTP) | Worth $49? |
| --- | --- | --- |
| Harbor Ledger | 66, failed, not publishable | **No** |
| Northline Goods | 65, failed, not publishable | **No** |
| Fieldnote | 68, failed, not publishable | **No** |

None of the three reports is worth $49. Each names a plausible first workflow and keeps posting, sending, refunds, or payment data with a person. None selects a suitable product, prices a real option, or gives a buyer an implementation path beyond work the team already does by hand.

## Harbor Ledger

Profile used for judgment: 15-person US accounting firm; QuickBooks Online, Gmail, Google Drive; one bookkeeper retypes supplier bills and client receipts; 6 hours a week at $45; about 80 bills a month; no engineer; $200 monthly budget; 30-day horizon; no automatic ledger post, send, or refund.

### Owner questions

- **Relevant opportunities?** Partly. Supplier-bill retyping is the confirmed problem and is named first. Client email and document filing are plausible, but the opportunity list states them as if they were established. A second supplier-bill draft queue repeats the first opportunity.
- **What to do first?** Partly. The executive overview says start a 30-day bill pilot, keep drafts outside the ledger, post only approved bills, and buy nothing this week. Later sections give equal 30-day weight to email, filing, and the duplicate bill queue.
- **Suitable products?** No. No new product is selected. The next action is “configure the current software,” while extraction and unpaid-bill creation remain unverified. Receipt Extraction is correctly flagged as not public and Australian-tax oriented. CorpusIQ, Zapier, and n8n are not compared in the report body.
- **Costs and benefits?** Partly. Weekly labor `$270` and base monthly capacity `$468` match the profile math and a 40% planning share. Cash savings are marked not established. Current spend, incremental software, setup, and bill-only hours stay unknown. Recurring break-even `$468` sits above the `$200` budget.
- **Enables implementation?** Partly. A bookkeeper can run a manual Drive review queue with exception cases and a day-30 keep-or-stop test. There is no verified extraction setting or QuickBooks click-path.
- **Reduces consulting need?** No. The owner still has to find out whether any tool can extract US supplier bills, what the current plan costs, and how to configure it.
- **Beyond a generic AI conversation?** Partly. Separating unpaid bills from sales invoices and paid receipts, holding posting with a person, and labeling capacity separately from cash are useful. The rest is keep-current-tools advice plus a source dump.
- **Worth $49?** No.

### Fabricated facts or product claims

- Opportunity heading: “Staff write similar status emails from the books.” The profile does not establish that workflow. Business context later calls it unconfirmed.
- Opportunity heading: “Source files sit in Drive or email and take time to find.” Retrieval time is not in the profile.
- Recommendations JSON lists `invoice-generator.com`, `invoicehome.com`, `win-rar.com`, and `invoice-generator.com/history` as verified capabilities for supplier bills.
- Recommendations JSON lists CNN Politics and Yahoo Search as verified capabilities for client-email drafting.
- The HTML sources print those unrelated pages, including a pricing investigation of `cnn.com`.

### Unsupported mandatory capability recommendations

- Supplier bills: `configure_existing` while `extract_document_data` and `create_unpaid_supplier_bill` remain gaps.
- Client email: `configure_existing` while `search_email` remains a gap.
- Document filing: `configure_existing` while `list_files` remains a gap.
- Customer-facing next action is “configure the current software” with no verified setting that performs the workflow.

### Contradictory financial or implementation guidance

- Overview says buy nothing and that extraction is unverified; recommendations still say configure current software.
- One brief says pilot a queue that extracts bill fields; later steps say the bookkeeper records fields by hand because extraction is unverified.
- Workflow text says the draft-review proposal is the same pilot; it is still recommended, financed, and roadmapped separately.
- Finance prints recurring break-even `$468` against a `$200` budget. Success metrics later say `$468` is not a purchasing limit.
- Recommendations JSON confidence is `agreed` while mandatory gaps remain.

### Critical findings

- The report recommends configuring current software for supplier bills while the mandatory extraction and unpaid-bill capabilities are unverified.
- Unrelated pages, including WinRAR, invoice-generator, CNN, and Yahoo, are stored as verified capabilities and printed in customer-facing sources.
- Unconfirmed email and filing work is presented as a problem statement, then given a full recommendation and playbook.

The model evaluation recorded no critical finding for Harbor Ledger. This independent review still finds the issues above.

### Presentation

- **Executive summary:** Focused on supplier bills, buy-nothing, and unknown cost. Dense paragraph, no ranked action box.
- **Prioritization:** Supplier bills first; three other 30-day items dilute the first action.
- **Workflow diagrams:** Present, but they split across pages so outcome boxes appear without connecting arrows. The same flow is repeated as a sentence.
- **Comparisons:** No side-by-side product comparison. Path rejection text is boilerplate.
- **Financial tables:** Commercial-figures table exists. Headers wrap, currency symbols are missing, most rows are Unknown.
- **Checklists:** Present, and correctly labeled as not click-path instructions. They do not name a product setting.
- **Pagination:** 34-page PDF. Last page is nearly blank. Sources occupy many pages. Internal QA banner is on page 1.
- **Evidence traceability:** Many fetched URLs, including unrelated hosts. Most fetched pages are titled untitled. Recommendations are not tied to an official workflow page.

## Northline Goods

Profile used for judgment: 50-person EU ecommerce store; Shopify, Klaviyo, Gmail, Google Sheet; four support people spend 12 hours a week total on about 400 order-status tickets at $28; ops capacity; EU residency required; $800 monthly budget; 60-day horizon; no automatic refund, order edit, or send.

### Owner questions

- **Relevant opportunities?** Partly. Order-status tickets are the confirmed workload and are named first. The report then adds client-status emails “from the books” and marketing mail as if they were established. A second order-status lookup pilot repeats the first opportunity.
- **What to do first?** Partly. The overview says standardize order-status replies this week, keep sending manual, buy nothing, and verify EU residency before connecting live data. The roadmap then assigns 30 days to four items, including the unconfirmed email and marketing work.
- **Suitable products?** No. No new product is selected. Shopify order retrieval is only vendor-declared. Ticketify and Ticketline appear in sources, including a `$4.99` Ticketline page price, but they are not compared. Gmail is not confirmed as the support inbox.
- **Costs and benefits?** Partly. Weekly labor `$336` and base monthly capacity `$582.40` match 12 × `$28` with hours as a team total, then a 40% share. Cash savings are not established. Spend, incremental software, and setup stay unknown.
- **Enables implementation?** Partly. The order-status playbook works as a manual SOP: verify requester, look up Shopify, draft, review, send, escalate refunds and address changes. It does not enable a software implementation.
- **Reduces consulting need?** No. The owner still needs to confirm the support inbox, verify EU residency for the actual plan, and decide whether any tool can retrieve orders read-only.
- **Beyond a generic AI conversation?** Partly. Requester verification, EU residency as a blocker, and keeping refunds and edits with people are relevant. “From the books” email work and a Klaviyo campaign workflow are template carry-over.
- **Worth $49?** No.

### Fabricated facts or product claims

- “Staff write similar status emails from the books.” This is an ecommerce profile. It does not mention books or that email workflow.
- “The company already sends marketing mail.” Klaviyo is in the stack; active sending and a marketing workload are not established.
- Opportunity briefs repeat those lines as “Customer problem.”
- Later caveats contradict the headings. Independent reading of the HTML confirms the model evaluation’s critical finding.

### Unsupported mandatory capability recommendations

- Order status: `configure_existing` while `retrieve_orders` is a mandatory gap.
- Client email: `configure_existing` while `search_email` is a gap, on a workflow the profile does not establish.
- Marketing mail: recommendation says configure Klaviyo; technology text says retaining Klaviyo needs no configuration change now.

### Contradictory financial or implementation guidance

- Profile and business context use a 60-day horizon. Every roadmap row says 30 days. The playbook later uses a 60-day review.
- Opportunity heading says the company already sends marketing mail; later copy says active sending is not established.
- Recommendations say configure current software for order status; evidence limits say use staff lookups until retrieval is verified.
- The lookup-and-draft pilot is described as the same queue, then financed and roadmapped as a separate item.
- Order-status safeguard text says a person approves every ledger write.

### Critical findings

- The report presents recurring client-status emails from accounting records and active marketing sends as established customer facts, then gives each a configuration recommendation. The supplied profile establishes neither workflow, and later caveats contradict those recommendations.
- Order-status work is recommended as configure-current-software while `retrieve_orders` remains unverified and EU residency is still a blocker.
- Roadmap horizon of 30 days contradicts the profile and playbook horizon of 60 days.

### Presentation

- **Executive summary:** Clear first action on order-status tickets, with residency and inbox caveats. Still one dense paragraph.
- **Prioritization:** Order status first; fabricated email and marketing items receive equal recommendation weight.
- **Workflow diagrams:** First page of the order-status flow is readable. Later steps split onto the next page. The decision “No” is drawn as a straight-line label rather than a branch.
- **Comparisons:** No usable comparison of Shopify apps, helpdesk tools, or Klaviyo.
- **Financial tables:** Present, with heavy header wrap. The duplicate lookup pilot correctly has no labor figure, but the table still looks like four equal opportunities.
- **Checklists:** Support checklist exists. Email and marketing checklists implement unconfirmed workflows.
- **Pagination:** 30-page PDF. Sources dominate the back half. Opportunity paragraphs are duplicated.
- **Evidence traceability:** Sources include Shopify support-ticket blogs, Ticketify, Ticketline, Shopify contact pages, and `x.com`. Those pages do not verify `retrieve_orders`.

## Fieldnote

Profile used for judgment: 150-person US B2B software company with engineering capacity; HubSpot, Stripe, Slack, GitHub, Intercom, Notion; eight account executives spend 3 hours a week each rewriting notes at $90; six support staff spend 5 hours a week each drafting replies at $80; seller saves notes; a person sends replies; $2,000 monthly budget; 90-day horizon; no automatic refund, payment data in prompts, or automatic send.

### Owner questions

- **Relevant opportunities?** Partly. Sales-note rewriting and support-reply drafting match the profile. Billing lookup, GitHub reads, Notion search, entitlements, and sales-to-support handoff are plausible hypotheses. Several never become recommendations. A second HubSpot-note pilot repeats sales notes.
- **What to do first?** Partly. The overview says start an agent-free drafting pilot this week for notes and support replies, keep Stripe lookups with authorized staff, and confirm destination, allowlist, reviewers, and cost. The roadmap gives every item 30 days against a 90-day horizon. GitHub and Notion ideas disappear after the opportunity list.
- **Suitable products?** No. No new product is selected. HubSpot Notetaker pages are cited, then the technology section says they do not verify the note workflow. Support-draft evidence in recommendations JSON cites HubSpot help-desk pages rather than Intercom. Salesforce and Freshdesk appear only as catalog leftovers. Intercom article search is documented and still not turned into a scoped plan.
- **Costs and benefits?** Partly. Sales weekly labor `$2,160` and support weekly labor `$2,400` match the profile. Base monthly capacity `$3,744` and `$4,160` are labeled as capacity, not cash. Software, setup, and current spend remain unknown. Those break-even figures exceed the `$2,000` monthly budget.
- **Enables implementation?** Partly. Manual pilots are described: seller-provided note context, Intercom allowlist, Stripe lookup outside prompts. There is no HubSpot, Intercom, or Stripe configuration path.
- **Reduces consulting need?** No. An engineering team still needs scope review, destination confirmation, article allowlisting, and a real vendor comparison.
- **Beyond a generic AI conversation?** Partly. Keeping payment data out of prompts, leaving Stripe lookups with authorized staff, and treating HubSpot as a candidate destination are useful. Sales-note implementation still uses an email pattern, including “A person sends every email.”
- **Worth $49?** No.

### Fabricated facts or product claims

- Opportunity heading: “Support or finance staff leave the helpdesk to check a subscription.” The profile does not establish that workload. Later text correctly calls it a hypothesis.
- Opportunity headings claim that some answers depend on product behavior and that answers already live in maintained pages. Those GitHub and Notion claims are not profile facts.
- Support-draft verified capabilities in recommendations JSON are HubSpot Help Center and HubSpot ticket pages.
- Billing-lookup verified capabilities are HubSpot homepage, products, and deal-approval pages.
- Sales-notes verified capabilities are HubSpot Notetaker and deal-approval pages; the report later says those pages do not verify the note workflow.

### Unsupported mandatory capability recommendations

- Sales notes: recommendations JSON path is `mcp_agent` while `query_crm_records` remains a gap and the HTML says do not start with an agent connection.
- Support drafts: recommendations JSON path is `mcp_agent` while the HTML says leave the agent disconnected. Intercom `search_help_articles` is documented; connection scopes are not.
- Billing lookup: `configure_existing` while `retrieve_subscriptions` is unverified.

### Contradictory financial or implementation guidance

- Recommendations JSON path is `mcp_agent` for sales notes, support drafts, and the HubSpot destination pilot. Comparison stance for `mcp_agent` is `not_selected`. Customer-facing next action is “do not start with an agent connection.”
- Sales-notes brief uses “Draft a reply” and “A person sends every email.”
- Billing-lookup brief uses order-status language: retrieve order status, address change, unknown order, inventory or refund tools.
- Profile horizon is 90 days; every roadmap row is 30 days. The playbook later uses the 90-day window.
- Support opportunity copy says have the agent edit and send; later steps keep send with a person.
- Overview starts a HubSpot pilot this week while note destination is still unconfirmed.

### Critical findings

- Customer-facing guidance says do not start with an agent connection, while recommendations JSON records path `mcp_agent` for the two confirmed workflows.
- Sales-note and billing implementation briefs reuse the wrong workflow pattern, so the playbook is not specific to Fieldnote’s gates.
- No suitable product is recommended despite engineering capacity, a `$2,000` budget, and documented Intercom article search.

The model evaluation recorded no critical finding for Fieldnote. This independent review still finds the issues above.

### Presentation

- **Executive summary:** Strongest of the three. Names both confirmed workflows, the payment-data constraint, capacity figures, and unknown cost. Still one dense paragraph, and it starts a HubSpot pilot before destination is confirmed.
- **Prioritization:** Sales and support first. Extra hypotheses inflate the opportunity list, then drop out of recommendations.
- **Workflow diagrams:** Present and named. They split across pages, exception branches are weakly shown, and a linear sentence repeats the graph.
- **Comparisons:** Salesforce, Freshdesk, and CorpusIQ are not compared in the report body. HubSpot Notetaker is cited without a keep-versus-buy comparison.
- **Financial tables:** Both confirmed labor pools are present. Headers wrap. Recurring break-even is shown without a budget comparison in the table.
- **Checklists:** Sales-notes checklist is an email checklist. Billing checklist is an order-status checklist.
- **Pagination:** 35-page PDF. Sources dominate. Opportunity paragraphs are duplicated.
- **Evidence traceability:** Support and billing recommendations are traced to HubSpot pages. Many fetched pages are untitled.

## Cross-report notes

- Harbor and Northline both surface “Staff write similar status emails from the books.” On Northline that line is an ecommerce-profile fabrication.
- All three reports default to keep or configure current software after failing to verify mandatory capabilities.
- None of the reports gives a priced, evidenced choice among current tools, a specialist, and a general automation product.
- Recommendation, technology, and customer-action sections repeat the same path-rejection paragraph.
- Customer-facing sources include timeouts, 403s, untitled pages, and unrelated hosts.
- Labor math for the confirmed workflows is consistent with the synthetic profiles. That does not make the reports worth $49.
- Model scores 66 / 65 / 68 are below the 85 release gate. They are not willingness to pay.

## What this review does not claim

This review does not claim owner acceptance, publishability, or buyer willingness to pay from the model scores. The HTML files themselves are marked internal QA, rejected, and not publishable.
