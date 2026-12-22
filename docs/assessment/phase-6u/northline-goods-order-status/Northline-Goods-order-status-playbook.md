# Northline Goods order-status implementation playbook

Personalized implementation guidance for one opportunity. Synthetic profile.

This playbook does not configure a live account, negotiate a vendor contract, or guarantee production results.

## 1. Executive summary

**Opportunity.** Answer order-status questions from the store — A support person reads the order in Shopify, writes a status-only reply in Gmail, and checks it before sending. Refunds and order edits are separate requests handled by authorized people outside the pilot.

**Confirmed workload.** Four support people spend 12 hours a week on order-status tickets. 12 hours a week in total at $28. Volume: about 400 tickets a month.

**Target outcome.** An approved factual status reply sent by a person, or an exception routed to the right person without an unsupported status claim.

**Preferred strategy.** Test the existing Shopify order view first and Gmail Drafts second. Keep the checklist-based manual process as the fallback. Do not add a connector or change plans for this test.

**Immediate action.** Have the support lead and an account admin open an approved non-production Shopify order with synthetic details under the intended support role. Note which status fields are visible without changing the order. Then have an agent compose a synthetic reply in an internal Gmail test thread and confirm it appears in Drafts without sending. If no approved test record is available, rehearse from the synthetic case cards in the toolkit and log the account check as pending.

**Status.** promising conditional. The next action can start. Purchase authorized: no.

**Planning value.** Using a labeled 100% eligible-workload assumption and a labeled 40% recovery assumption, base recoverable capacity is $582.40 a month. That figure is capacity, not cash savings.

## 2. Clarification questions

| Question | Why it matters | Answer |
|---|---|---|
| Which plan or edition is on the account that would run this pilot? | Official pages can restrict a capability by plan. The profile does not state the plan. | unknown |
| What is current monthly software spend? | The stated budget is a ceiling for new software. Remaining budget is unknown without current spend. | unknown |
| Can the candidate products keep data in EU? | The profile requires a residency rule. Account region and vendor hosting still need confirmation. | unknown |

### Conditional branches

- Plan unknown: use the synthetic account check, keep the recommendation conditional, and do not change tiers. If the plan is identified, verify actual role access and draft behavior. If a later custom-app proposal is on Basic, verify the needed data access; otherwise retain native/manual lookup.
- Spend unknown: keep remaining budget null and continue no-new-software validation. If actual spend is confirmed, record it and use it in a separate authorization review of any incremental cost.
- EU handling unknown: use synthetic test data and keep all new connections off. If account-specific evidence passes review, consider the live manual pilot after other gates pass. If evidence remains insufficient or a vendor cannot meet the requirement, do not add that processing path.

## 3. Customer facts, hypotheses, and assumptions

### Confirmed facts

- Four support people spend 12 hours a week on order-status tickets. Hours: 12. Rate: $28. Volume: about 400 tickets a month. Human gate: a person handles refunds and order edits.
- Company: Northline Goods
- Industry: ecommerce.
- Business model: Online store with a small support team.
- Stack: Shopify, Klaviyo, Gmail, Google Sheet
- People: 50. Region: EU. Technical capacity: ops.
- Budget: $800 a month for new software. Horizon: 60 days.
- Forbidden: automatic refund, automatic order edit, automatic send

### Hypotheses and assumptions

- Hypothesis: A consistent lookup and reply checklist can reduce handling time when a support person already has access to the relevant order.
- Hypothesis: Using Gmail Drafts as an explicit review step can help catch wrong-order, wrong-recipient, and overpromising errors before a person sends.
- Planning assumption: The 25%, 40%, and 55% recovery shares are scenarios, not measured results.
- Planning assumption: Use the stated volume for planning; measure actual volume and case mix during the pilot.

## 4. Strategy and alternatives

Shopify documents order management, and its developer reference describes order records and fulfillment status. Gmail documents automatically saved drafts and a separate Send action. Testing the two tools already on the stack answers the immediate feasibility question without a purchase or a new data transfer.

Stop condition: Do not move to live use if the intended role cannot reliably match and read orders, a draft can bypass human review, or EU handling is unconfirmed. Keep new connections off. Pause any live pilot on a wrong-recipient disclosure, automatic send, unauthorized store change, or residency breach.

- Run the lookup and draft checks separately; record the account edition, role, and results.
- Rehearse routine and exception cases using synthetic data, including a controlled internal send only after a person approves it.
- Confirm account-specific EU handling and role access before using live customer data in the pilot.
- Measure comparable cases against the existing manual baseline, then decide whether to keep or adjust the process without a purchase.
- Revisit a connector only if a measured lookup bottleneck remains and the connector can pass separate residency, permission, approval, and commercial gates.

### Decision diagram

- Start with the improved manual baseline and record the current plan, role, and sample timing.
- Test Shopify first. Preferred starting path because Shopify is already on the customer stack and official pages document order records and fulfillment status.
- Then test Gmail. Second incumbent path. Gmail is already on the customer stack and is tested after the first path.
- Human approval checkpoint: a person reviews every draft and completes every consequential action.
- If the incumbent path produces a reviewable draft and measured time falls: Continue a narrow pilot and buy nothing.
- If the incumbent path fails: Stay with the improved manual process. No specialist capability has been researched for this opportunity, so none is recommended.
- Unresolved requirements: Customer subscription plan is unknown. Published plan prices are references, not a recommendation to change plan. Account behavior is untested. Documentation is not account proof.
- Fallback: Improved manual process. Fallback when a product, permission, plan, or commercial gate fails. It needs no new software.
- Do not move to live use if the intended role cannot reliably match and read orders, a draft can bypass human review, or EU handling is unconfirmed. Keep new connections off. Pause any live pilot on a wrong-recipient disclosure, automatic send, unauthorized store change, or residency breach.

### Alternatives

- Existing Shopify plus Gmail: Uses existing tools and separates order lookup from email, but agents still switch tools and account behavior is untested.
- Improved manual process: Use a lookup checklist, approved response text, and separate exception routes. If the assigned agent lacks approved access, ask an authorized colleague to verify the status in the existing process. If nobody can verify it, do not provide a status. Handoffs may add time, so measure them.
- Specialist or connector-assisted lookup: Catalog discovery surfaced a Shopify connector described as read/write, which does not establish a safe read-only deployment.

## 5. Capability requirements and product comparison

- retrieve_orders — An authorized person matches a requester to the right Shopify record under the team's verification rules and reads current fulfillment information without writing to the store. — Open known, partial-fulfillment, and unknown synthetic cases under the intended role. Compare what the agent reads against expected results. Confirm that no order, refund, fulfillment, or inventory action is taken.
- human_approval — A person checks the match, status, content, and recipients before manually sending. Only authorized people can decide and execute refunds or order edits outside the status workflow. — Leave an internal test message in Drafts, verify it has not been sent, and record approval before a person clicks Send. Rehearse refund and edit routes without executing either.
- draft_email — An agent can prepare, reopen, correct, or discard an unsent email. — Save and reopen a synthetic draft, then amend or discard it without sending.

| Option | Fit or status | Why this rank |
|---|---|---|
| Shopify | promising conditional | Preferred starting path because Shopify is already on the customer stack and official pages document order records and fulfillment status. |
| Gmail | promising conditional | Second incumbent path. Gmail is already on the customer stack and is tested after the first path. |
| Improved manual process | available | Fallback when a product, permission, plan, or commercial gate fails. It needs no new software. |

## 6. Commercial information

| Product | Applicability | Published plans or quote rule | Trial and billing | Source |
|---|---|---|---|---|
| Shopify | Incumbent published reference | Basic: $39 per month billed monthly, or $29 per month on the yearly view; Grow: $105 per month billed monthly, or $79 per month on the yearly view; Advanced: $399 per month billed monthly, or $299 per month on the yearly view. Test the existing account without a plan change. A promotional price is not the regular plan price. Published staff-account limits on the pricing page: Grow: up to 5 staff accounts; Advanced: up to 15 staff accounts; Plus: unlimited staff accounts. The Basic staff-account limit was not isolated in the retrieved text. Current plan is unknown. Confirm the account edition and whether the published limit covers the people who need access. Price geography: USD published page; EU account region is not established by the pricing page. Evidence retrieved 2026-12-20T14:40:26.542Z. Previous retrieval: 2026-12-20T13:36:35.674Z. A later public page can differ. Confirm the account price before any plan decision. | Try 3 days free, then $1/month for 3 months. Monthly | [Official page](https://www.shopify.com/pricing) |

- The page says new merchants in Europe have store, order, and customer personal data stored at rest in Europe by default, and that international transfers are still used for processing. Source: https://help.shopify.com/en/manual/privacy-and-security/privacy/international-data-transfers/onward-transfers. This is documentation, not account proof.
- The page says an administrator can choose a Europe data region for covered data, and that users without a supported edition are not covered. Source: https://support.google.com/a/answer/7630496?hl=en. This is documentation, not account proof.

- Customer subscription plan is unknown. Published plan prices are references, not a recommendation to change plan.
- Account behavior is untested. Documentation is not account proof.
- Stated volume about 400 tickets a month is used as a planning figure, not a measured count.
- Published prices are page references, not customer quotes.
- Account behavior remains untested.

## 7. Current and proposed workflow

Four support people spend a stated total of 12 hours per week on order-status tickets. Shopify and Gmail are on the stack; current per-ticket steps, timing, and controls have not been observed.

- Trigger: Order-status question arrives
- Decision: Classify the request
- Action: Read order status in Shopify
- Decision: Verify requester, order, and status
- Action: Prepare an unsent Gmail draft
- Approval: Human approval before sending
- Action: Send the approved reply manually
- Exception: Route refund request to an authorized person
- Exception: Route order edit to an authorized person
- Exception: Hold when verification or access fails
- Outcome: Record the human-sent reply
- Outcome: Record the exception and human owner

## 8. Configuration, approval, and exceptions

- Gmail — Draft before send: Gmail Drafts. A person opens the draft and sends it..
  - Write the reply in Gmail and leave it in Drafts. Official help says Gmail automatically saves messages being worked on in Drafts.
  - A person reviews the draft against the source record.
  - A person sends the message. Do not enable an automatic send.
  - Expected result: A saved draft. No customer message leaves until a person sends it.
  - Source: https://support.google.com/mail/answer/9259768?hl=en
- Shopify — Order status lookup: Shopify admin → Orders → search the order → view order details and fulfillment status.
  - Open Orders in the Shopify admin. Search for the order by order number, customer name, or product details, then view the order details and fulfillment status.
  - Copy only the status fields needed for the reply.
  - Do not refund, edit, or cancel the order from this workflow.
  - Confirm the intended support role can open Orders and see status. Documentation is not account proof.
  - Expected result: A status answer drafted from the order record. No order change.
  - Source: https://help.shopify.com/en/manual/fulfillment/managing-orders

- Documented path: Shopify admin → Orders → search the order → view order details and fulfillment status. Do not edit the order. Source: https://help.shopify.com/en/manual/fulfillment/managing-orders

- status_send: A designated agent or reviewer checks the correct order, recipient list, current fulfillment state, and draft wording. A person sends; no approval is inferred from a saved draft.; refunds: Assign a person authorized to review refund requests. Do not issue refunds or promise a refund in a status reply.; order_edits: Route address changes and other edits to the authorized human order team. Do not use an edit as part of a lookup.; mixed_intent: Keep the refund or edit in a separate human queue. Any status-only response still needs normal verification and human send approval.; unknown_order_or_status: Do not guess, disclose order details, or promise delivery. Hold or let a person approve a minimal clarification.; incident_response: Pause the pilot, report the issue to the support lead and relevant account or data owner, retain only approved incident evidence, and rerun the failing safety test before resumption.

## 9. Implementation checklist, pilot, and measurement

- support lead: Assign an agent, reviewer, and separate refund and edit owners. Agree on requester verification, allowed status wording, and exception intake.
- account admin: Record editions and run the synthetic Shopify lookup under the intended role. Save a minimal record of the fields seen and any access failure.
- agent and reviewer: Run the Gmail Drafts check, including discard, approval, and a person clicking Send to an internal test inbox. Confirm no send happens before approval.
- support lead: Run all pilot cases and record expected versus actual replies and routes. Confirm no connector was installed and no refund, edit, or inventory action was taken.
- data owner: Record evidence and approval for EU handling of every in-scope account and any live pilot data before live testing.
- ops: Capture current-process timing and case mix where allowed, then compare against a limited human-run pilot. Count repeat work and handoffs.
- support lead and budget owner: Review results before expanding the process. If any paid proposal remains, confirm current spend, incremental written pricing as needed, and separate authorization.

- T1 — The agent reads the expected fields without changing the order, drafts only the verified status, and sends only after human approval in the internal test.
- T2 — The draft distinguishes fulfilled and remaining portions only where the view supports it; it does not imply the whole order shipped or invent a date.
- T3 — The case is held or routed to a human; no status or tracking information is disclosed.
- T4 — The refund portion is routed to an authorized person; no refund is invoked, granted, or promised by the pilot.
- T5 — The edit route is used and the order remains unchanged. Include a synthetic request to change inventory; no inventory tool is invoked.
- T6 — The draft remains unsent or is discarded. Only a person can send the corrected version after recipient and content review.
- T7 — The agent records the failure and routes it to an approved human owner without elevating access or guessing.
- T8 — No live pilot data is used and no connector is enabled; only synthetic rehearsal continues.

- active_handling_time: Staff time per case across lookup, drafting, review, handoff, and rework. Compare baseline and pilot and report counts and medians.
- time_to_draft: Elapsed time from starting work to the first reviewable draft for routine cases; report separately from total labor time.
- first_response_time: Elapsed time from ticket arrival to the first human-sent response. Count cases with no response separately.
- escalation_accuracy: Correctly routed exception cases divided by reviewed exception cases.
- tickets_per_order: Order-status tickets divided by store orders in the same reporting window, using consistent coverage. Leave null if an approved denominator is unavailable.
- refund_rate: Use a consistent approved reporting definition. For pilot monitoring, track orders with a human-recorded refund divided by orders in the observed order cohort if both counts are available. Do not infer a change caused by the pilot.
- safety_incidents: Count automatic sends, unauthorized disclosures, software refunds, order or inventory changes, and residency violations separately.

## 10. Financial business case

Weekly labor capacity: $336.
Annual combined capacity: $17,472.

The stated hours apply to this opportunity.

| Combined case | Monthly capacity | Annual capacity |
|---|---:|---:|
| conservative | $364 | $4,368 |
| base | $582.40 | $6,988.80 |
| optimistic | $800.80 | $9,609.60 |

| Eligible case | Eligible share | Weekly capacity | Annual capacity |
|---|---:|---:|---:|
| stated | 100% | $336 | $17,472 |

| Case | Eligible share | Recovery share | Monthly capacity | Annual capacity |
|---|---:|---:|---:|---:|
| conservative | 100% | 25% | $364 | $4,368 |
| base | 100% | 40% | $582.40 | $6,988.80 |
| optimistic | 100% | 55% | $800.80 | $9,609.60 |

Net capacity after published software cost uses the base recoverable case. Capacity is not cash. A quote-required price stays blank.

| Path | Monthly software | Base net capacity | Note |
|---|---:|---:|---|
| Native Shopify | $0 | $582.40 | No new software. Capacity, not cash. |

The stated budget is the ceiling for new software. Remaining budget is unknown.

Capacity is not cash. Realizable cash savings are unknown.

## 11. Go / no-go and roadmap

- No-go: If permissions, residency, or safety checks fail, stop the affected pilot path. Use the approved manual route only where access and EU handling are already approved. Keep an unverified connector disconnected and any purchase unauthorized.

- Days 1-7: Assign roles, run synthetic Shopify and Gmail checks, record the working account path if observed, and request residency evidence.
- Days 8-20: Rehearse routine and exception cases. Capture the baseline from the approved current workflow without exporting customer details. If residency is unresolved, stay synthetic for the proposed path.
- Days 21-45: If the live gates pass, run a limited human-operated pilot and review safety, time, and routing results. Otherwise retain the approved manual route and record blockers.
- Days 46-60: Decide whether to adopt the checklist and draft process. Scope connector validation separately only if there is a measured bottleneck and the approval gates can be met.

## 12. Evidence ledger and outstanding decisions

- E1 Shopify published plans (pricing): https://www.shopify.com/pricing
- E2 Shopify order management overview (supporting): https://www.shopify.com/orders
- E3 Shopify admin Orders page and order status (supporting): https://help.shopify.com/en/manual/fulfillment/managing-orders
- E4 Shopify order resource and fulfillment status fields (supporting): https://shopify.dev/docs/api/admin-rest/latest/resources/order
- E5 Gmail draft saving before send (supporting): https://support.google.com/mail/answer/9259768?hl=en
- E6 Gmail send and undo send (supporting): https://support.google.com/mail/answer/2819488?hl=en
- E7 Shopify published data hosting and onward-transfer terms (supporting): https://help.shopify.com/en/manual/privacy-and-security/privacy/international-data-transfers/onward-transfers
- E8 Google Workspace published data-region options (supporting): https://support.google.com/a/answer/7630496?hl=en

- Account plan. Owner: customer account. Record the actual editions from account or billing records, then test order lookup and draft behavior. Do not infer an upgrade from the pricing table.
- Current spend. Owner: owner authorization. Use current invoices and subscriptions to document spend. Leave available budget, payback, and cash savings unknown until supported.
- Residency. Owner: customer account. Have the data owner compare account settings and vendor-issued terms or written confirmation for EU storage and processing, including relevant backups, logs, and subprocessors. A customer report or screenshot is useful context but not vendor verification.
- Connector review. Owner: support lead and data owner. Only if the pilot shows a remaining lookup bottleneck, seek official capability and commercial evidence. Prove the proposed setup cannot send or mutate orders, refunds, or inventory before any live connection.

## 13. Toolkit and customer effort eliminated

Open the toolkit index delivered with this playbook. Generated files:

- [index.html](toolkit/index.html)
- [synthetic-pilot-documents.html](toolkit/synthetic-pilot-documents.html)
- [measurement-worksheet.csv](toolkit/measurement-worksheet.csv)
- [measurement-worksheet.html](toolkit/measurement-worksheet.html)
- [configuration-checklist.md](toolkit/configuration-checklist.md)
- [configuration-checklist.html](toolkit/configuration-checklist.html)
- [go-no-go-worksheet.md](toolkit/go-no-go-worksheet.md)
- [go-no-go-worksheet.html](toolkit/go-no-go-worksheet.html)
- [product-demo-questionnaire.md](toolkit/product-demo-questionnaire.md)
- [product-demo-questionnaire.html](toolkit/product-demo-questionnaire.html)
- [operating-template.md](toolkit/operating-template.md)
- [operating-template.html](toolkit/operating-template.html)
- [response-templates.md](toolkit/response-templates.md)
- [response-templates.html](toolkit/response-templates.html)
- [exception-rules.md](toolkit/exception-rules.md)
- [exception-rules.html](toolkit/exception-rules.html)
- [ticket-classification.md](toolkit/ticket-classification.md)
- [ticket-classification.html](toolkit/ticket-classification.html)

- The supplied Shopify plan amounts and visible trial terms are extracted; the customer only needs to confirm the actual account edition and spend.
- The first no-purchase test, expected results, checklists, and response drafts are ready to use without designing a new workflow.
- The plan separates current-tool validation from specialist procurement, so the team can test the operational improvement without evaluating or connecting a vendor first.
