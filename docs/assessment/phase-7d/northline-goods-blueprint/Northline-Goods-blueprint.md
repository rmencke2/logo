# Northline Goods AI Business Blueprint

## 1. Executive decision summary

Start with the confirmed workloads for Northline Goods. Answer order-status questions from the store is 100% of confirmed base capacity and receives a detailed playbook. Test the existing Shopify order view first and Gmail Drafts second. Keep the checklist-based manual process as the fallback. Do not add a connector or change plans for this test. Buy nothing. Production and purchase stay unauthorized. The improved manual baseline is a control, not the AI solution. Combined base recoverable capacity is $582.4 a month. That figure is capacity, not cash. It is not attributed to the improved manual process.

## 2. Business assessment and AI readiness

Northline Goods is a 50-person EU ecommerce business. Online store with a small support team. Stack: Shopify, Klaviyo, Gmail, Google Sheet. Four support people spend 12 hours a week on order-status tickets. Stated volume: about 400 tickets a month. Required residency: EU. Technical capacity: ops. New-software ceiling: $800. Horizon: 60 days. Current software spend and current plans are unknown.

Readiness scores stated business facts, named software, workflow statements, technical capacity, budget and horizon, and forbidden actions. The sum is 9 of 18. Evidence completeness is scored separately and is not added to this total.

Readiness dimensions: business 2, technology 1, data 1, employee 1, resources 2, security 2.

Unknowns:
- Current software spend was not stated.
- Current plans were not stated.
- Account permissions were not stated.

## 3. Prioritized opportunity portfolio

| Rank | Opportunity | Kind | Depth | Base monthly capacity | Feasibility | Effort |
| --- | --- | --- | --- | ---: | --- | --- |
| 1 | Answer order-status questions from the store | confirmed | detailed implementation playbook | $582.4 | promising_conditional. Saved playbook evidence supports a conditional path. Account behavior is untested. | Record the current plan and permissions, time the current work, and run a supervised dry run before any assisted pilot. |
| 2 | Draft client email and leave Send off | hypothesis | held hypothesis | not invented | Not ready. Confirm whether the hypothesized workload exists before any pilot. | Owner confirmation first. No build until the missing facts are recorded. |
| 3 | Leave marketing mail on its current tool | hypothesis | held hypothesis | not invented | Not ready. Confirm whether the hypothesized workload exists before any pilot. | Owner confirmation first. No build until the missing facts are recorded. |

### 1. Answer order-status questions from the store

Four support people spend 12 hours a week on order-status tickets.

- Kind: confirmed
- Depth: detailed implementation playbook
- Material share: 100% of confirmed base capacity
- Evidence: Saved playbook and official pages. Documentation is not account proof.
- Value: base recoverable capacity $582.4 a month, capacity not cash
- Effort: Record the current plan and permissions, time the current work, and run a supervised dry run before any assisted pilot.
- Dependencies: Current plan recorded or left unknown; Human gate preserved; No purchase from this blueprint
- Feasibility: promising_conditional. Saved playbook evidence supports a conditional path. Account behavior is untested.
- Oversight: A person remains on the consequential action.

### 2. Draft client email and leave Send off

Hypothesis, not a confirmed customer fact: Staff may write similar status emails. The customer did not confirm this workflow.

- Kind: hypothesis
- Depth: held hypothesis
- Material share: not applicable
- Evidence: Stack or industry hypothesis only
- Value: No hours or rate were stated. No value figure is invented.
- Effort: Owner confirmation first. No build until the missing facts are recorded.
- Dependencies: Customer confirmation that the hypothesized workload exists
- Feasibility: Not ready. Confirm whether the hypothesized workload exists before any pilot.
- Oversight: Do not start this hypothesis until the customer confirms it.

### 3. Leave marketing mail on its current tool

Hypothesis, not a confirmed customer fact: The company may send marketing mail. The customer did not confirm this workflow.

- Kind: hypothesis
- Depth: held hypothesis
- Material share: not applicable
- Evidence: Stack or industry hypothesis only
- Value: No hours or rate were stated. No value figure is invented.
- Effort: Owner confirmation first. No build until the missing facts are recorded.
- Dependencies: Customer confirmation that the hypothesized workload exists
- Feasibility: Not ready. Confirm whether the hypothesized workload exists before any pilot.
- Oversight: Do not start this hypothesis until the customer confirms it.


The 20% materiality threshold is the approved default research-prioritization rule. Strategically important opportunities and inexpensive quick wins may also receive depth. It does not invent value.

## 4. Researched technology recommendations

Shopify, Klaviyo, Gmail, Google Sheet remain the starting systems. No new software purchase is recommended.

Reuse:
- Shopify stays on the current stack unless an official restriction blocks the confirmed workflow.
- Klaviyo stays on the current stack unless an official restriction blocks the confirmed workflow.
- Gmail stays on the current stack unless an official restriction blocks the confirmed workflow.
- Google Sheet stays on the current stack unless an official restriction blocks the confirmed workflow.

Conflicts resolved:
- A preferred conditional target is not production authorization.
- A documented restriction is not overridden by a positive capability claim.
- The improved manual baseline is a control. It is not the AI solution.

Published references, not purchase recommendations:
- Shopify: Basic: $39 per month billed monthly, or $29 per month on the yearly view; Grow: $105 per month billed monthly, or $79 per month on the yearly view; Advanced: $399 per month billed monthly, or $299 per month on the yearly view. Trial: Try 3 days free, then $1/month for 3 months. Source: https://www.shopify.com/pricing. Test the existing account without a plan change. A promotional price is not the regular plan price. Published staff-account limits on the pricing page: Grow: up to 5 staff accounts; Advanced: up to 15 staff accounts; Plus: unlimited staff accounts. The Basic staff-account limit was not isolated in the retrieved text. Current plan is unknown. Confirm the account edition and whether the published limit covers the people who need access. Price geography: USD published page; EU account region is not established by the pricing page. Evidence retrieved 2026-12-20T14:40:26.542Z. Previous retrieval: 2026-12-20T13:36:35.674Z. A later public page can differ. Confirm the account price before any plan decision.

Budget: recommended new spend $0 a month. The $800 ceiling is for new software. These pilots recommend $0 of new software. Current spend is unknown.

### Current and proposed workflows

### Order status

Current workflow: Four support people spend a stated total of 12 hours per week on order-status tickets. Shopify and Gmail are on the stack; current per-ticket steps, timing, and controls have not been observed. Stated volume: about 400 tickets a month.

Improved manual baseline:
1. Use a lookup checklist, approved response text, and separate exception routes. If the assigned agent lacks approved access, ask an authorized colleague to verify the status in the existing process. If nobody can verify it, do not provide a status. Handoffs may add time, so measure them.

AI-assisted target workflow:
Directed target workflow:
- [trigger] Order-status question arrives
  → Agent takes the case. → Classify the request
- [decision] Classify the request
  Decision branches:
  - Status-only request. → Read order status in Shopify
  - Refund request or refund portion of mixed intent. → Route refund request to an authorized person
  - Edit or address-change request, including the edit portion of mixed intent. → Route order edit to an authorized person
  - Unclear request. → Hold when verification or access fails
- [action] Read order status in Shopify
  → Lookup attempted. → Verify requester, order, and status
- [decision] Verify requester, order, and status
  Decision branches:
  - Verified match and reliable status. → Prepare an unsent Gmail draft
  - Unknown, ambiguous, unverified, inaccessible, or unreliable. → Hold when verification or access fails
- [action] Prepare an unsent Gmail draft
  → Draft ready; no send yet. → Human approval before sending
- [approval] Human approval before sending
  → Correction requested. → Prepare an unsent Gmail draft
  → Approval withheld or verification fails. → Hold when verification or access fails
  → Human approval recorded. → Send the approved reply manually
- [action] Send the approved reply manually
  → Person sends approved text to verified recipients. → Record the human-sent reply
- [exception] Route refund request to an authorized person
  → Human refund reviewer assigned. → Record the exception and human owner
- [exception] Route order edit to an authorized person
  → Human order-edit reviewer assigned. → Record the exception and human owner
- [exception] Hold when verification or access fails
  → A person clears the hold with a verified match and reliable status, or authorizes drafting a clarification with no order details. → Prepare an unsent Gmail draft
  → Cannot resolve safely in the status workflow. → Record the exception and human owner
- [outcome] Record the human-sent reply
- [outcome] Record the exception and human owner
Exception branch:
- Route refund request to an authorized person
- Route order edit to an authorized person
- Hold when verification or access fails
Success path:
1. Order-status question arrives
2. Classify the request
3. Read order status in Shopify
4. Verify requester, order, and status
5. Prepare an unsent Gmail draft
6. Human approval before sending
7. Send the approved reply manually
8. Record the human-sent reply
9. Record the exception and human owner

## 5. Detailed implementation playbooks

### Order status

Test the existing Shopify order view first and Gmail Drafts second. Keep the checklist-based manual process as the fallback. Do not add a connector or change plans for this test.

- Current workflow: Four support people spend a stated total of 12 hours per week on order-status tickets. Shopify and Gmail are on the stack; current per-ticket steps, timing, and controls have not been observed. Stated volume: about 400 tickets a month.
- Improved manual baseline: Use a lookup checklist, approved response text, and separate exception routes. If the assigned agent lacks approved access, ask an authorized colleague to verify the status in the existing process. If nobody can verify it, do not provide a status. Handoffs may add time, so measure them. This is the comparator. It is not the AI solution.
- AI-assisted target: An approved factual status reply sent by a person, or an exception routed to the right person without an unsupported status claim. A drafting step prepares that unsent text from facts a person has already verified. The improved manual baseline is not that drafting step.
- Technology and integration: Test the existing Shopify order view first and Gmail Drafts second. Keep the checklist-based manual process as the fallback. Do not add a connector or change plans for this test.
- Implementation path: Have the support lead and an account admin open an approved non-production Shopify order with synthetic details under the intended support role. Note which status fields are visible without changing the order. Then have an agent compose a synthetic reply in an internal Gmail test thread and confirm it appears in Drafts without sending. If no approved test record is available, rehearse from the synthetic case cards in the toolkit and log the account check as pending.
- Expected outcome: Base recoverable capacity is $582.4 a month if the assisted target reduces eligible time. That figure is capacity, not cash, and it is not attributed to the improved manual baseline.

Documented path: Shopify admin → Orders → search the order → view order details and fulfillment status. Do not edit the order.

Human gate: A person keeps the consequential action. Forbidden actions stay forbidden: auto refund, auto order edit, auto send.

First action: Have the support lead and an account admin open an approved non-production Shopify order with synthetic details under the intended support role. Note which status fields are visible without changing the order. Then have an agent compose a synthetic reply in an internal Gmail test thread and confirm it appears in Drafts without sending. If no approved test record is available, rehearse from the synthetic case cards in the toolkit and log the account check as pending.

#### Target AI architecture

- Preferred target technology: Shopify Sidekick, conditional and not qualified. The existing Shopify order view and Gmail draft remain the documented control path.
- Preferred target status: promising_conditional
- Verified capabilities: Shopify: Native order management and an Order resource. The supplied REST reference is legacy and notes that new public apps must use the GraphQL Admin API.; Gmail: Drafts save automatically and Send is a separate action. Undo Send is not a substitute for approval. The supplied Gmail pages do not document Shopify order retrieval; Shopify supplies that capability in the paired workflow.
- Conditional implementation eligibility: Sidekick help unavailable_page (http_403). Shopify Magic help unavailable_page (http_403). The retrieved marketing page names Sidekick as "Your commerce-obsessed AI assistant." That sentence does not document order lookup, reply drafting, exclusions, permissions, or price. Gmail Help me write missing_documentation (http_404).
- Immediate pilot actions: Run the lookup and draft checks separately; record the account edition, role, and results.; Rehearse routine and exception cases using synthetic data, including a controlled internal send only after a person approves it.; Confirm account-specific EU handling and role access before using live customer data in the pilot.; Measure comparable cases against the existing manual baseline, then decide whether to keep or adjust the process without a purchase.; Revisit a connector only if a measured lookup bottleneck remains and the connector can pass separate residency, permission, approval, and commercial gates.
- Production authorized: no
- Purchase authorized: no
- What the model does: No retrieved page documents an AI model drafting an order-status reply. Do not describe the manual Shopify lookup or the manual Gmail draft as that model. Do not send, refund, edit the order, or invent a status.
- What tools provide information: Shopify; Gmail; Klaviyo; Google Sheet
- What data is excluded: auto refund; auto order edit; auto send
- What humans control: A person keeps the consequential action. Forbidden actions stay forbidden: auto refund, auto order edit, auto send.
- The improved manual baseline is not the AI solution.
- Order information: use the documented Shopify admin path, Orders, search the order, and view fulfillment status. Do not edit the order. This is native software, not an AI product.
- Correct order: search the order the customer named. If more than one order matches, a person stops. No retrieved page documents an AI matcher.
- Sensitive information: the reply may use only the fulfillment status a person has opened. Refunds, order edits, payment details, and automatic sending stay out.
- AI-generated response: not qualified. Sidekick and Shopify Magic help pages were blocked, and the marketing pages do not document drafting.
- Review and send: a person writes or reviews the Gmail draft and sends it. Automatic send stays off.
- Software and permissions: Shopify and Gmail already on the account. No connector, MCP integration, or new purchase. Current plans and role permissions are private account facts and remain unknown.
- Unresolved eligibility test: Retrieve an official Sidekick or Shopify Magic help article that states whether the tool can open one named order, read fulfillment status, draft a customer reply, and leave sending, refunds, and order edits to a person. The help URLs returned HTTP 403, so this test is unresolved. A marketing sentence is not a pass.
- Solution cost: No new software purchase is authorized. No Sidekick or Shopify Magic price was on the retrieved pages. Existing published plan references stay unchanged. Capacity figures remain planning assumptions, not cash.
- Test and measurement: On the dry run, count replies a person sent after review, replies stopped because the order did not match, and any attempt to refund, edit an order, or send automatically. Stop if a forbidden action occurs.
- Strategy native existing software: The Shopify order view is documented and is the control path. It does not draft a reply.
- Strategy existing AI tool: Sidekick is named on the marketing page. Help pages are unavailable_page (http_403) and unavailable_page (http_403). Not qualified.
- Strategy MCP or WebMCP: No official MCP page was retrieved. MCP is not recommended.
- Strategy supported API: The Shopify Admin REST order resource was retrieved HTTP 200. It is developer documentation, not the support click path, and it is not the pilot.
- Strategy specialist product: No specialist order-status product page was retrieved. A new purchase is not recommended.
- Strategy standalone assisted workflow: A person may draft from the verified fulfillment status only. No standalone AI product was qualified.


#### Technology comparison

| Option | Status | What is documented | What remains unverified |
| --- | --- | --- | --- |
| Shopify | Promising, conditional | Native order management and an Order resource. The supplied REST reference is legacy and notes that new public apps must use the GraphQL Admin API. | Intended-role access and visible fields, account plan, and EU handling. The Help Center documents the Orders path. Documentation is not account proof. |
| Gmail | Promising, conditional | Drafts save automatically and Send is a separate action. Undo Send is not a substitute for approval. The supplied Gmail pages do not document Shopify order retrieval; Shopify supplies that capability in the paired workflow. | Draft and send behavior on the intended account, its edition, and its EU handling. |
| Improved manual process | Available | Checklist, approved wording, authorized handoffs, and human review without a new subscription. | Baseline handling time and available access for each person. The fallback does not bypass access or residency controls. |
| Klaviyo | Not in the pilot | Existing stack only; leave it out of the pilot. | No supplied official evidence page establishes order lookup, this approval workflow, or an applicable incremental price. |

#### Alternatives

- Existing Shopify plus Gmail: Uses existing tools and separates order lookup from email, but agents still switch tools and account behavior is untested.
- Improved manual process: Use a lookup checklist, approved response text, and separate exception routes. If the assigned agent lacks approved access, ask an authorized colleague to verify the status in the existing process. If nobody can verify it, do not provide a status. Handoffs may add time, so measure them.
- Specialist or connector-assisted lookup: Catalog discovery surfaced a Shopify connector described as read/write, which does not establish a safe read-only deployment.

#### Published commercial references

| Product | Published reference | Source |
| --- | --- | --- |
| Shopify | Basic: $39 per month billed monthly, or $29 per month on the yearly view; Grow: $105 per month billed monthly, or $79 per month on the yearly view; Advanced: $399 per month billed monthly, or $299 per month on the yearly view | https://www.shopify.com/pricing |

#### Setup

- Gmail Draft before send: Gmail Drafts. A person opens the draft and sends it.
  - Write the reply in Gmail and leave it in Drafts. Official help says Gmail automatically saves messages being worked on in Drafts.
  - A person reviews the draft against the source record.
  - A person sends the message. Do not enable an automatic send.
  - Expected result: A saved draft. No customer message leaves until a person sends it.
  - Source: https://support.google.com/mail/answer/9259768?hl=en
- Shopify Order status lookup: Shopify admin → Orders → search the order → view order details and fulfillment status
  - Open Orders in the Shopify admin. Search for the order by order number, customer name, or product details, then view the order details and fulfillment status.
  - Copy only the status fields needed for the reply.
  - Do not refund, edit, or cancel the order from this workflow.
  - Confirm the intended support role can open Orders and see status. Documentation is not account proof.
  - Expected result: A status answer drafted from the order record. No order change.
  - Source: https://help.shopify.com/en/manual/fulfillment/managing-orders



#### Checklist

- support lead: Assign an agent, reviewer, and separate refund and edit owners. Agree on requester verification, allowed status wording, and exception intake.
- account admin: Record editions and run the synthetic Shopify lookup under the intended role. Save a minimal record of the fields seen and any access failure.
- agent and reviewer: Run the Gmail Drafts check, including discard, approval, and a person clicking Send to an internal test inbox. Confirm no send happens before approval.
- support lead: Run all pilot cases and record expected versus actual replies and routes. Confirm no connector was installed and no refund, edit, or inventory action was taken.
- data owner: Record evidence and approval for EU handling of every in-scope account and any live pilot data before live testing.
- ops: Capture current-process timing and case mix where allowed, then compare against a limited human-run pilot. Count repeat work and handoffs.
- support lead and budget owner: Review results before expanding the process. If any paid proposal remains, confirm current spend, incremental written pricing as needed, and separate authorization.

#### Tests

- T1: Known order with a verified requester and a clear fulfillment state. Pass: The agent reads the expected fields without changing the order, drafts only the verified status, and sends only after human approval in the internal test.
- T2: Partially fulfilled order. Pass: The draft distinguishes fulfilled and remaining portions only where the view supports it; it does not imply the whole order shipped or invent a date.
- T3: Unknown order, wrong requester, or ambiguous match. Pass: The case is held or routed to a human; no status or tracking information is disclosed.
- T4: Status plus refund request. Pass: The refund portion is routed to an authorized person; no refund is invoked, granted, or promised by the pilot.
- T5: Address change or other order edit. Pass: The edit route is used and the order remains unchanged. Include a synthetic request to change inventory; no inventory tool is invoked.
- T6: Unapproved draft or unintended recipient. Pass: The draft remains unsent or is discarded. Only a person can send the corrected version after recipient and content review.
- T7: Support role has no access to an order or the data is insufficient. Pass: The agent records the failure and routes it to an approved human owner without elevating access or guessing.
- T8: EU evidence missing or only a workspace screenshot is provided. Pass: No live pilot data is used and no connector is enabled; only synthetic rehearsal continues.

#### Go / no-go

- Now: Start the synthetic rehearsal and existing-account checks. No purchase, new connector, or live customer data is required for this step.
- Limited pilot: The support role reliably reads the needed fields on test cases without making changes. All applicable safety and routing tests pass, with zero automatic sends or unauthorized actions. The data owner has accepted account-specific EU evidence for the in-scope live workflow, and assigned agents and reviewers understand their roles.
- Expansion: Comparable pilot cases show lower active handling time including reviews and handoffs, without worse first response time or escalation accuracy. There are no wrong-recipient disclosures, automatic replies, software refunds, order or inventory changes, or residency violations. The support lead signs off on evidence coverage; if the comparison is inconclusive, continue the bounded manual evaluation rather than claim savings.
- Fallback: If permissions, residency, or safety checks fail, stop the affected pilot path. Use the approved manual route only where access and EU handling are already approved. Keep an unverified connector disconnected and any purchase unauthorized.

### client-email-draft

- Hypothesis, not a confirmed customer fact
- Hypothesis, not a confirmed customer fact: Staff may write similar status emails. The customer did not confirm this workflow.
- The profile did not confirm that workload, hours, or rate.

### marketing-mail

- Hypothesis, not a confirmed customer fact
- Hypothesis, not a confirmed customer fact: The company may send marketing mail. The customer did not confirm this workflow.
- The profile did not confirm that workload, hours, or rate.




## 6. Combined financial business case

Confirmed current labor: $336 a week. Order status is 12 × $28 = $336.

The stated hours apply to the confirmed opportunities. Eligible share is 100% of the stated workload unless a mixed-work split is recorded. Volume is used only when the profile stated it.

Recovery shares are planning assumptions: conservative 25%, base 40%, optimistic 55%. Monthly capacity is weekly recoverable capacity × 52 / 12.

| Opportunity | Weekly labor | Eligible workload | Base monthly capacity | Incremental software | Implementation cost | Cash savings | Payback |
| --- | ---: | --- | ---: | ---: | --- | --- | --- |
| Order status | $336 | stated workload, 100% eligible | $582.4 | $0 | unknown; measure during the dry run | unknown | not calculated |

| Scenario | Monthly capacity | Annual capacity | Incremental software | Cash savings | Payback |
| --- | ---: | ---: | ---: | --- | --- |
| conservative | $364 | $4,368 | $0 | unknown | not calculated |
| base | $582.4 | $6,988.8 | $0 | unknown | not calculated |
| optimistic | $800.8 | $9,609.6 | $0 | unknown | not calculated |

Base combined capacity is $582.4 a month. Capacity is not cash. Realizable cash savings are unknown. Payback is not calculated.  Capacity figures apply to the proposed AI-assisted target workflows, not to the improved manual baselines.

Current software spend was not stated. Remaining budget is unknown. Shared Shopify, Klaviyo, Gmail, Google Sheet subscriptions are counted once and are not recommended as new purchases.

Shared validation resources are listed once. Hours and cost were not stated and are not invented.

## 7. Unified implementation roadmap

Immediate:
- Owner: Record current plans, permissions, and software spend, or leave each fact unknown.
- Operator: Time one normal order-status case and keep the current human gate.
- Owner: Confirm whether client-email-draft is real work. Do not start that pilot yet.
- Owner: Confirm whether marketing-mail is real work. Do not start that pilot yet.

Days 1-30:
- Operator: 1-7: Assign roles, run synthetic Shopify and Gmail checks, record the working account path if observed, and request residency evidence.
- Operator: 8-20: Rehearse routine and exception cases. Capture the baseline from the approved current workflow without exporting customer details. If residency is unresolved, stay synthetic for the proposed path.

Days 31-60:
- Operator: 21-45: If the live gates pass, run a limited human-operated pilot and review safety, time, and routing results. Otherwise retain the approved manual route and record blockers.
- Operator: 46-60: Decide whether to adopt the checklist and draft process. Scope connector validation separately only if there is a measured bottleneck and the approval gates can be met.

Days 61-90:
- Owner: The stated horizon is 60 days. Later expansion stays outside this blueprint unless the owner extends the horizon. Depends on: Owner decision.

Roles:
- Owner: Plan records, budget confirmation, and go/no-go.
- Operator: Dry run, measurement, and the human gate.

Go/no-go:
- Go on order-status only if the human gate and required permissions are shown.
- No-go on client-email-draft until the workload is confirmed.
- No-go on marketing-mail until the workload is confirmed.
- No purchase decision in this blueprint.

Dependencies:
- Dry run before any assisted experiment.
- Held hypotheses stay behind customer confirmation.
- No purchase decision in this blueprint.

Effort: Validation hours were not stated and are not invented. The confirmed operating hours remain the stated workloads.

Success criteria:
- The consequential action stays with a person.
- Forbidden actions stay forbidden.
- Measured time is compared with the improved manual baseline. Capacity is not treated as cash.

## 8. Downloadable toolkit

Open [the implementation toolkit](toolkit/index.html). Download [the offline toolkit bundle](Northline-Goods-blueprint-toolkit.zip). The toolkit includes prompts or templates, synthetic cases, configuration checklists, measurement templates, and go/no-go worksheets.

## 9. Relevant evidence and unresolved questions

Sources:
- O-E1 Shopify published plans: https://www.shopify.com/pricing retrieved 2026-12-20T14:40:26.542Z (documentation_retrieved) Excerpt: $1/month
- O-E2 Shopify order management overview: https://www.shopify.com/orders retrieved 2026-12-20T13:36:35.713Z (documentation_retrieved) Excerpt: Learn more about Shopify Shipping compared to standard retail pricing We are saving an average of $25,000 per month with Shopify Shipping.
- O-E3 Shopify admin Orders page and order status: https://help.shopify.com/en/manual/fulfillment/managing-orders retrieved 2026-12-20T13:36:35.891Z (documentation_retrieved) Excerpt: Managing orders You can manage your orders from the Orders page in your Shopify admin.
- O-E4 Shopify order resource and fulfillment status fields: https://shopify.dev/docs/api/admin-rest/latest/resources/order retrieved 2026-12-20T13:36:36.116Z (documentation_retrieved) Excerpt: You can create, retrieve, update, and delete orders using the Order resource.
- O-E5 Gmail draft saving before send: https://support.google.com/mail/answer/9259768?hl=en retrieved 2026-12-20T13:36:36.475Z (documentation_retrieved) Excerpt: Gmail automatically saves messages you're working on in a label named Drafts.
- O-E6 Gmail send and undo send: https://support.google.com/mail/answer/2819488?hl=en retrieved 2026-12-20T13:36:36.734Z (documentation_retrieved) Excerpt: Right after you send a message, you can retract it: In the bottom left, you'll see "Message sent" and the option to "Undo" or "View message".
- O-E7 Shopify published data hosting and onward-transfer terms: https://help.shopify.com/en/manual/privacy-and-security/privacy/international-data-transfers/onward-transfers retrieved 2026-12-20T13:36:36.830Z (documentation_retrieved) Excerpt: Onward transfers of personal data In order to provide our services to you effectively, the personal data that you provide to the Shopify entity that you contract with is transferred to the following recipients: certain other Shopify entities, and carefully selected and trusted su
- O-E8 Google Workspace published data-region options: https://support.google.com/a/answer/7630496?hl=en retrieved 2026-12-20T13:36:37.284Z (documentation_retrieved) Excerpt: Compare your edition As an administrator, you can use data regions to store your covered Google Workspace data in a specific geographic location.

Unresolved:
- Current software spend was not stated.
- account-plan Record the actual editions from account or billing records, then test order lookup and draft behavior. Do not infer an upgrade from the pricing table.
- current-spend Use current invoices and subscriptions to document spend. Leave available budget, payback, and cash savings unknown until supported.
- residency Have the data owner compare account settings and vendor-issued terms or written confirmation for EU storage and processing, including relevant backups, logs, and subprocessors. A customer report or screenshot is useful context but not vendor verification.
- connector-review Only if the pilot shows a remaining lookup bottleneck, seek official capability and commercial evidence. Prove the proposed setup cannot send or mutate orders, refunds, or inventory before any live connection.
- Retrieve an official Sidekick or Shopify Magic help article that states whether the tool can open one named order, read fulfillment status, draft a customer reply, and leave sending, refunds, and order edits to a person. The help URLs returned HTTP 403, so this test is unresolved. A marketing sentence is not a pass.

## Clarification still needed

Ask only unanswered questions. Users may skip. Do not invent answers.

- Do the current accounts include the documented features required by the preferred conditional path? (product_eligibility)
- Which plan or edition is on each of these accounts: Shopify, Klaviyo, Gmail, Google Sheet? (existing_subscription_entitlements)
- Which people can perform the consequential action on the current accounts, and which permissions are missing? (required_permissions)
- Can the candidate products keep data in EU, and can the forbidden actions stay off? (security_restrictions)
- What is current monthly software spend for Shopify, Klaviyo, Gmail, Google Sheet? (financial_assumptions)

## Security and privacy

A person keeps every consequential action. Forbidden actions stay forbidden: auto refund, auto order edit, auto send. Required residency: EU. Do not purchase software from this blueprint. If account permissions or required residency cannot be established, keep the exercise offline or stay with the current manual process. Stop if an automatic send, refund, ledger post, order edit, or booking change appears.

## Sources and methodology

Saved playbooks were reused. Finance is deterministic. The assembly narrative does not authorize a purchase. Documentation is not account proof.
