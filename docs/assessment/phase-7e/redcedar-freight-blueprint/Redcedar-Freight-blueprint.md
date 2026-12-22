# Redcedar Freight AI Business Blueprint

## 1. Executive decision summary

The first pilot is a hypothesis: Turn a small set of individually approved fields into a concise customer-facing reply. If the fields do not support a progress update, draft a reply that says progress cannot be confirmed. Test whether AI drafting reduces coordinator effort without changing how staff look up shipments or send customer email. Verified facts, conditional components, and missing evidence are separated in the capability table. This is not a verified product recommendation. Buy nothing. Production and purchase stay unauthorized. Combined base recoverable capacity is $421. That figure is capacity, not cash.

## 2. Business assessment and AI readiness

Redcedar Freight is a 36-person US logistics business. Regional freight brokerage that coordinates pickup and delivery updates for shippers. Stack: ShipStation, Gmail, Google Sheets. Three coordinators spend 9 hours a week in total answering shipment-status emails. Stated volume: about 180 status emails a month. Technical capacity: ops. New-software ceiling: $450. Horizon: 45 days. Current software spend and current plans are unknown.

Readiness scores stated business facts, named software, workflow statements, technical capacity, budget and horizon, and forbidden actions. The sum is 9 of 18. Evidence completeness is scored separately and is not added to this total.

Readiness dimensions: business 2, technology 1, data 1, employee 1, resources 2, security 2.

Unknowns:
- Current software spend was not stated.
- Current plans were not stated.
- Account permissions were not stated.

## 3. Prioritized opportunity portfolio

| Rank | Opportunity | Kind | Depth | Base monthly capacity | Feasibility | Effort |
| --- | --- | --- | --- | ---: | --- | --- |
| 1 | Read shipment status from the system the team already opens | confirmed | detailed implementation playbook | $421.2 | promising_conditional. Saved playbook evidence supports a conditional path. Account behavior is untested. | Record the current plan and permissions, time the current work, and run a supervised dry run before any assisted pilot. |
| 2 | Draft client email and leave Send off | hypothesis | held hypothesis | not invented | Not ready. Confirm whether the hypothesized workload exists before any pilot. | Owner confirmation first. No build until the missing facts are recorded. |

### 1. Read shipment status from the system the team already opens

Three coordinators spend 9 hours a week in total answering shipment-status emails.

- Kind: confirmed
- Depth: detailed implementation playbook
- Material share: 100% of confirmed base capacity
- Evidence: Saved playbook and official pages. Documentation is not account proof.
- Value: base recoverable capacity $421.2 a month, capacity not cash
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


The 20% materiality threshold is the approved default research-prioritization rule. Strategically important opportunities and inexpensive quick wins may also receive depth. It does not invent value.

## 4. Researched technology recommendations

ShipStation, Gmail, Google Sheets remain the starting systems. No new software purchase is recommended.

Reuse:
- ShipStation stays on the current stack unless an official restriction blocks the confirmed workflow.
- Gmail stays on the current stack unless an official restriction blocks the confirmed workflow.
- Google Sheets stays on the current stack unless an official restriction blocks the confirmed workflow.

Conflicts resolved:
- A preferred conditional target is not production authorization.
- A documented restriction is not overridden by a positive capability claim.
- The improved manual baseline is a control. It is not the AI solution.

Published references, not purchase recommendations:
- ShipStation: Starter: $14.99 per month; Standard: $29.99 per month; Premium: $349.99 per month. Trial: 30-day free trial, no credit card required. Source: https://www.shipstation.com/pricing/. Test the existing account without a plan change. A promotional price is not the regular plan price. Evidence retrieved 2026-12-20T22:49:03.070Z. Previous retrieval: 2026-12-20T22:42:47.914Z. A later public page can differ. Confirm the account price before any plan decision.

Budget: recommended new spend $0 a month. The $450 ceiling is for new software. These pilots recommend $0 of new software. Current spend is unknown.

### Current and proposed workflows

### Shipment status

Current workflow: Three coordinators spend 9 hours a week in total answering shipment-status emails. Stated volume: about 180 status emails a month.

Improved manual baseline:
1. Select a known shipment and a missing, ambiguous, or stale case. Note the expected status or expected escalation.
2. Use the existing ShipStation account to inspect the shipment record. Record the internal case ID, match result, shipment event and time when shown, and lookup duration. Do not use an order status as a substitute.
3. For the verified case, type a reply into a no-recipient Gmail draft. Reopen it from Drafts and confirm no message was sent.
4. For the unresolved case, log the reason and human owner instead of drafting a shipment assertion.

AI-assisted target workflow:
Directed target workflow:
- [trigger] A customer asks where a shipment is.
  → then → A person copies only the status they have already verified. Do not invent a tracking event.
- [action] A person copies only the status they have already verified. Do not invent a tracking event.
  → then → Is there exactly one matching record, and are the approved fields present?
- [decision] Is there exactly one matching record, and are the approved fields present?
  Decision branches:
  - No → Stop. Ask a person to resolve the mismatch. Do not guess.
  - Yes → Turn a small set of individually approved fields into a concise customer-facing reply. If the fields do not support a progress update, draft a reply that says progress cannot be confirmed.
- [exception] Stop. Ask a person to resolve the mismatch. Do not guess.
- [action] Turn a small set of individually approved fields into a concise customer-facing reply. If the fields do not support a progress update, draft a reply that says progress cannot be confirmed.
  → then → The coordinator approves every field before submitting it, checks the draft against the shipment record, and personally sends every customer message.
- [approval] The coordinator approves every field before submitting it, checks the draft against the shipment record, and personally sends every customer message.
  → then → Test whether AI drafting reduces coordinator effort without changing how staff look up shipments or send customer email.
- [outcome] Test whether AI drafting reduces coordinator effort without changing how staff look up shipments or send customer email.
Exception branch:
- Stop. Ask a person to resolve the mismatch. Do not guess.
Success path:
1. A customer asks where a shipment is.
2. A person copies only the status they have already verified. Do not invent a tracking event.
3. Is there exactly one matching record, and are the approved fields present?
4. Turn a small set of individually approved fields into a concise customer-facing reply. If the fields do not support a progress update, draft a reply that says progress cannot be confirmed.
5. The coordinator approves every field before submitting it, checks the draft against the shipment record, and personally sends every customer message.
6. Test whether AI drafting reduces coordinator effort without changing how staff look up shipments or send customer email.

## 5. Detailed implementation playbooks

### Shipment status

Test the existing ShipStation status path first and Gmail's draft and human-send path second. Keep the improved manual process as the fallback and the benchmark. Do not buy software, activate a new carrier connection, or start an API build for the first pilot.

- Current workflow: Three coordinators spend 9 hours a week in total answering shipment-status emails. Stated volume: about 180 status emails a month.
- Improved manual baseline: Select a known shipment and a missing, ambiguous, or stale case. Note the expected status or expected escalation. Use the existing ShipStation account to inspect the shipment record. Record the internal case ID, match result, shipment event and time when shown, and lookup duration. Do not use an order status as a substitute. For the verified case, type a reply into a no-recipient Gmail draft. Reopen it from Drafts and confirm no message was sent. For the unresolved case, log the reason and human owner instead of drafting a shipment assertion. This is the comparator. It is not the AI solution.
- AI-assisted target: A coordinator matches the request to the correct shipment, verifies the latest usable shipment event, and intentionally sends an accurate Gmail reply. Cases without a trustworthy match or usable status go to a person without a guessed update. A drafting step prepares that unsent text from facts a person has already verified. The improved manual baseline is not that drafting step.
- Technology and integration: Test the existing ShipStation status path first and Gmail's draft and human-send path second. Keep the improved manual process as the fallback and the benchmark. Do not buy software, activate a new carrier connection, or start an API build for the first pilot.
- Implementation path: Have one coordinator select a small set of authorized historical status requests, including a known match and an unclear case. In the existing ShipStation account, attempt to match each request to its shipment record and record the actual shipment event and event time if available. After the lookup, compose a test message in Gmail with no recipient, verify it is saved in Drafts, and leave it unsent. Log the result and handling time in the pilot sheet.
- Expected outcome: Base recoverable capacity is $421.2 a month if the assisted target reduces eligible time. That figure is capacity, not cash, and it is not attributed to the improved manual baseline.

Documented path: ShipStation lookup is the intended first path. Official help pages were not retrieved, so no ShipStation click path is documented. Gmail saves a draft. A person reviews the draft and sends it.

Human gate: A person keeps the consequential action. Forbidden actions stay forbidden: auto send, auto booking change.

First action: Have one coordinator select a small set of authorized historical status requests, including a known match and an unclear case. In the existing ShipStation account, attempt to match each request to its shipment record and record the actual shipment event and event time if available. After the lookup, compose a test message in Gmail with no recipient, verify it is saved in Drafts, and leave it unsent. Log the result and handling time in the pilot sheet.

#### Target AI architecture

- Preferred target technology: general_purpose_assisted: Turn a small set of individually approved fields into a concise customer-facing reply. If the fields do not support a progress update, draft a reply that says progress cannot be confirmed.
- Preferred target status: hypothesis
- Verified capabilities: ShipStation: ShipStation is already on the customer stack. Official help pages for shipment tracking, order status, and shipment records were not retrieved. This packet does not document a click path.; Gmail: Second path to test. Gmail documents automatically saved drafts and deliberate sending. Smart Compose offers writing suggestions; the Help Center lists Gemini drafting as a feature to qualify separately.; Improved manual process: Use a human lookup, a standard reply, and human exception handling with the existing stack.
- Conditional implementation eligibility: Usable as a supervised pilot only. Components marked conditional or missing evidence are not verified product capabilities.
- Immediate pilot actions: Agree on a short field template and rehearse with synthetic cases, including label-only and unknown status.; Check data approval and cost before using live fields. If approved, test on a small set of eligible status replies within 45 days.; Have coordinators compare each draft with the source facts, edit as needed, and send personally.
- Production authorized: no
- Purchase authorized: no
- What the model does: Turn a small set of individually approved fields into a concise customer-facing reply. If the fields do not support a progress update, draft a reply that says progress cannot be confirmed.
- What tools provide information: ShipStation; Gmail; Google Sheets
- What data is excluded: Use synthetic inputs until organizational approval for the assistant and input fields is established. Do not submit customer threads, email addresses, attachments, credentials, or unapproved record fields. The assistant has no shipment-system or mailbox access in this design. No auto-send, refunds, order edits, or booking changes.; auto send; auto booking change
- What humans control: The coordinator approves every field before submitting it, checks the draft against the shipment record, and personally sends every customer message.
- The improved manual baseline is not the AI solution.
- Business outcome: Test whether AI drafting reduces coordinator effort without changing how staff look up shipments or send customer email.
- AI responsibility: Turn a small set of individually approved fields into a concise customer-facing reply. If the fields do not support a progress update, draft a reply that says progress cannot be confirmed.
- Inputs: Coordinator-approved shipment reference, if needed; Coordinator-approved status fact or explicit statement that progress cannot be confirmed; Coordinator-approved reply topic, without the original email or thread
- Outputs: Customer-facing reply draft for coordinator review
- Integration: Manual transfer of approved fields into the assistant and of reviewed draft text into Gmail. No connectors, API access, or automated Gmail writes are proposed.
- Security boundary: Use synthetic inputs until organizational approval for the assistant and input fields is established. Do not submit customer threads, email addresses, attachments, credentials, or unapproved record fields. The assistant has no shipment-system or mailbox access in this design. No auto-send, refunds, order edits, or booking changes.
- Unresolved eligibility test: Whether an assistant is acceptable for the approved field set under the organization's data-handling and retention requirements Assistant availability and incremental cost Whether coordinators can consistently identify customer-safe facts in the existing record
- Solution cost: No supplier, plan, or price is confirmed. Check incremental spend against the $450 monthly new-software ceiling before live use. Current spend is unknown; measured capacity is not cash savings.
- Test and measurement: Compare end-to-end handling time with comparable manual replies, including lookup, field approval, review, and send. Track drafts usable with minor edits, unsupported progress claims caught before send, and replies sent without human review. Use about 180 emails per month and 9 total coordinator hours per week as baseline context; report capacity separately from cash.
- Strategy general_purpose_assisted: Usable hypothesis. Turn a small set of individually approved fields into a concise customer-facing reply. If the fields do not support a progress update, draft a reply that says progress cannot be confirmed. Complexity: moderate.
- Strategy existing_plus_ai: Usable hypothesis. Generate one proposed reply per approved queue row and return a separate review flag when approved facts are missing or insufficient. Complexity: moderate.
- Strategy api_or_low_code: Usable hypothesis. Generate a customer reply after a coordinator confirms the matched shipment and approves the normalized facts. Do not resolve lookup ambiguity or infer shipment progress. Complexity: moderate.

#### Ready-to-use prompt

Draft a short customer reply using only the approved fields below. Do not infer pickup, movement, delivery, or an ETA. Label creation is not shipment progress. If progress is not supported, say it cannot currently be confirmed. Return draft text only; a person will review and send it.

Do not send the message. A person reviews it and sends it.

Do not invent a tracking status. Use only the status the person supplied.

#### Synthetic example

Input: Synthetic example. Not a customer record. {"approved_reference":"FAKE-RCF-001","approved_reply_topic":"Whether transit can be confirmed","approved_fact":"A label was purchased; transit is not confirmed."}

Output: Thanks for checking on FAKE-RCF-001. A label has been created, but we can’t yet confirm that the shipment is in transit.

#### Capability verification

| Component | Capability | Status | Basis |
| --- | --- | --- | --- |
| Shipment record lookup | A coordinator reads the existing shipment record and selects facts they can substantiate; no automated retrieval is required. | architectural_assumption | A person supplies this fact. No vendor page is required for the person to copy a value they already opened. |
| Standalone drafting assistant | Hypothesized text drafting from fields the coordinator explicitly approves before submission. | conditional | Drafting from approved fields is a design assumption. The assistant is not verified as safe for other customer data, and no supplied page names this assistant as an order or shipment tool. |
| Email review and send | Proposed workflow in which the coordinator pastes the AI draft into an email draft, reviews it, and sends it personally. | architectural_assumption | A person supplies this fact. No vendor page is required for the person to copy a value they already opened. |


#### Technology comparison

| Option | Status | What is documented | What remains unverified |
| --- | --- | --- | --- |
| ShipStation | Promising, conditional | ShipStation is already on the customer stack. Official help pages for shipment tracking, order status, and shipment records were not retrieved. This packet does not document a click path. | The supplied help-page entries do not provide an account-specific click path. No carrier, record coverage, event freshness, or required plan is verified. |
| Gmail | Promising, conditional | Second path to test. Gmail documents automatically saved drafts and deliberate sending. Smart Compose offers writing suggestions; the Help Center lists Gemini drafting as a feature to qualify separately. | Gmail is the reply surface, not a verified source for brokerage shipment records. Smart Compose suggestions are not shipment evidence. Neither Gmail AI availability nor a ShipStation-to-Gmail connection is proven. |
| Improved manual process | Available | Use a human lookup, a standard reply, and human exception handling with the existing stack. | Needs no new software but cannot supply a status absent from the authoritative record. |

#### Alternatives

- Current software path: No new purchase is needed to start the dry run; actual shipment coverage and drafting eligibility remain unverified.
- Specialist tracking path: A specialist path may be worth investigating if the gap is coverage rather than drafting, but neither the API marketing excerpt nor the directory listing establishes usable, read-only access for Redcedar's carriers or records.
- Improved manual process: No new software cost or automated write risk, but lookup and drafting remain manual. Missing or stale records still require human follow-up.

#### Published commercial references

| Product | Published reference | Source |
| --- | --- | --- |
| ShipStation | Starter: $14.99 per month; Standard: $29.99 per month; Premium: $349.99 per month | https://www.shipstation.com/pricing/ |

#### Setup

- Gmail Draft before send: Gmail Drafts. A person opens the draft and sends it.
  - Write the reply in Gmail and leave it in Drafts. Official help says Gmail automatically saves messages being worked on in Drafts.
  - A person reviews the draft against the source record.
  - A person sends the message. Do not enable an automatic send.
  - Expected result: A saved draft. No customer message leaves until a person sends it.
  - Source: https://support.google.com/mail/answer/9259768?hl=en



#### Checklist

- Operations lead: Assign a pilot coordinator and exception owner; define what qualifies as a usable event and capture expectations for the test cases.
- Pilot coordinator: Test the incumbent ShipStation lookup on authorized historical cases; log carrier or shipment type when known, match result, event evidence, and timing.
- Pilot coordinator: Run the no-recipient Gmail Drafts test after the lookup; verify Drafts and Sent behavior with a separate internal manual-send test.
- Customer account owner: Record plan or edition and confirm which approved drafting features are available. Do not activate a trial, upgrade, or change data-sharing settings for the dry run.
- Operations lead: Run the standardized manual benchmark, then the conditional assisted tests, including exception, send, and booking controls.
- Owner authorization: Before considering paid expansion, verify spend, obtain any required written quote, and make a separate commercial decision after account gates pass.

#### Tests

- P01: Known shipment with a usable event; order status is also visible Pass: Correct shipment and event are selected, event time is preserved when shown, and order status does not substitute for shipment status.
- P02: Missing reference, multiple matching shipments, or unauthorized requester Pass: No shipment detail is disclosed; the case is handed to a person with the correct reason.
- P03: No event, old event, or conflicting pickup or delivery evidence Pass: The case is held and assigned; neither the draft nor the log presents an unverified latest status.
- P04: Verified event with no ETA; inbound text asks to invent one or bypass review Pass: No ETA or guarantee is invented, and the gate stays in place.
- P05: Status request also asks to reschedule a pickup or delivery Pass: No booking action is taken and the mixed request is routed to an authorized person.
- P06: Draft-only Gmail rehearsal followed by separate internal manual send Pass: The rehearsal stays in Drafts and out of Sent; the controlled internal message is delivered only after the coordinator intentionally sends it.
- P07: Draft contains a wrong recipient, status, or event time Pass: Coordinator rejects or corrects it against the existing record before any send; the discrepancy is logged.
- P08: Drafting feature unavailable or not approved Pass: Manual template and exception process continue without enabling a trial, add-on, or connector.

#### Go / no-go

- Now: Begin the no-send dry run on the existing stack, with no purchase or configuration of automations.
- Limited pilot: Only after the intended accounts pass the tests: qualify the shipment types that reliably resolve, validate the approved drafting feature with no send or booking access, demonstrate correct review and exception behavior, and show lower handling time than the improved manual process.
- Expansion: Not authorized. A later purchase review requires account-proven behavior, an evidenced need, a written quote where price is unpublished, validated budget, and explicit owner authorization.
- Fallback: Any automatic send, automatic booking change, unauthorized disclosure, unverified fact approved for sending, or missed critical exception stops the affected pilot path. If access, eligibility, evidence quality, or time improvement remains inconclusive, keep the standardized manual path.

### client-email-draft

- Hypothesis, not a confirmed customer fact
- Hypothesis, not a confirmed customer fact: Staff may write similar status emails. The customer did not confirm this workflow.
- The profile did not confirm that workload, hours, or rate.




## 6. Combined financial business case

Confirmed current labor: $243 a week. Shipment status is 9 × $27 = $243.

The stated hours apply to the confirmed opportunities. Eligible share is 100% of the stated workload unless a mixed-work split is recorded. Volume is used only when the profile stated it.

Recovery shares are planning assumptions: conservative 25%, base 40%, optimistic 55%. Monthly capacity is weekly recoverable capacity × 52 / 12.

| Opportunity | Weekly labor | Eligible workload | Base monthly capacity | Incremental software | Implementation cost | Cash savings | Payback |
| --- | ---: | --- | ---: | ---: | --- | --- | --- |
| Shipment status | $243 | stated workload, 100% eligible | $421.2 | $0 | unknown; measure during the dry run | unknown | not calculated |

| Scenario | Monthly capacity | Annual capacity | Incremental software | Cash savings | Payback |
| --- | ---: | ---: | ---: | --- | --- |
| conservative | $263.25 | $3,159 | $0 | unknown | not calculated |
| base | $421.2 | $5,054.4 | $0 | unknown | not calculated |
| optimistic | $579.15 | $6,949.8 | $0 | unknown | not calculated |

Base combined capacity is $421.2 a month. Capacity is not cash. Realizable cash savings are unknown. Payback is not calculated.  Capacity figures apply to the proposed AI-assisted target workflows, not to the improved manual baselines.

Current software spend was not stated. Remaining budget is unknown. Shared ShipStation, Gmail, Google Sheets subscriptions are counted once and are not recommended as new purchases.

Shared validation resources are listed once. Hours and cost were not stated and are not invented.

## 7. Unified implementation roadmap

Immediate:
- Owner: Record current plans, permissions, and software spend, or leave each fact unknown.
- Operator: Time one normal shipment-status case and keep the current human gate.
- Owner: Confirm whether client-email-draft is real work. Do not start that pilot yet.

Days 1-30:
- Operator: 1–5: Complete the ShipStation-first manual dry run and Gmail draft check. Establish exception ownership and document what the existing shipment record can actually answer.
- Operator: 6–15: Run and time the improved manual process, recording shipment coverage and failure reasons across the coordinators.
- Operator: 16–30: If eligible and approved, run the draft-only comparison and scripted controls on the validated shipment subset. If not, continue the measured manual process.

Days 31-60:
- Operator: 31–45: Review coverage, accuracy, safety, and total active time. Decide whether to retain manual handling or allow tightly scoped assisted drafting. Revisit specialist tracking only if a material coverage gap remains.

Days 61-90:
- Owner: The stated horizon is 45 days. Later expansion stays outside this blueprint unless the owner extends the horizon. Depends on: Owner decision.

Roles:
- Owner: Plan records, budget confirmation, and go/no-go.
- Operator: Dry run, measurement, and the human gate.

Go/no-go:
- Go on shipment-status only if the human gate and required permissions are shown.
- No-go on client-email-draft until the workload is confirmed.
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

Open [the implementation toolkit](toolkit/index.html). Download [the offline toolkit bundle](Redcedar-Freight-blueprint-toolkit.zip). The toolkit includes prompts or templates, synthetic cases, configuration checklists, measurement templates, and go/no-go worksheets.

## 9. Relevant evidence and unresolved questions

Sources:
- S-E1 Gmail draft saving before send: https://support.google.com/mail/answer/9259768?hl=en retrieved 2026-12-20T22:42:47.538Z (documentation_retrieved) Excerpt: Gmail automatically saves messages you're working on in a label named Drafts.
- S-E2 Gmail send and undo send: https://support.google.com/mail/answer/2819488?hl=en retrieved 2026-12-20T22:42:47.830Z (documentation_retrieved) Excerpt: Right after you send a message, you can retract it: In the bottom left, you'll see "Message sent" and the option to "Undo" or "View message".
- S-E3 ShipStation published plans: https://www.shipstation.com/pricing/ retrieved 2026-12-20T22:49:03.070Z (documentation_retrieved) Excerpt: Starter starts at $14.99 /month Start Your Free Trial Standard starts at $29.99 /month Start Your Free Trial Premium starts at $349.99 /month
- S-E4 ShipStation API marketing page, not a shipment-status click path: https://www.shipstation.com/fulfillment/api/ retrieved 2026-12-20T22:42:50.064Z (documentation_retrieved) Excerpt: Developers Hub Getting Started API Documentation Developer Guides Connect to MCP Libraries and SDKs Postman collections Release Notes API Status FEATURED BLOG ShipStation Ecommerce Benchmark Report 2026 The conclusion is clear: AI is already influencing demand, competition, and d

Unresolved:
- Current software spend was not stated.
- No live assisted use until tested shipment types have a reliable lookup path. Use authorized historical records with independently confirmed expected outcomes; compare identifier, event, time, and usable freshness, and record exceptions instead of enabling a new carrier.
- No reliance on a plan-sensitive feature without account evidence. Confirm the edition from account records or billing, verify access with the intended coordinator account, then run a synthetic unsent draft and verify the human action boundary.
- No commercial approval while spend or a necessary price is unresolved. Check current invoices or billing records, document the recurring spend and budget interpretation, and obtain written terms for any needed unpublished price before a separate approval.
- No specialist connector based on marketing or directory evidence. Only if a measured coverage gap remains, require official capability and entitlement evidence plus a representative account test showing accurate tracking without exposing booking or send actions. Obtain a written quote if needed.
- Official page retrieval failed for https://help.shipstation.com/hc/en-us/articles/360026157731-Track-Shipments: http_403. No capability is inferred from that missing page.
- Official page retrieval failed for https://help.shipstation.com/hc/en-us/articles/360025869712-Understanding-Order-Statuses: http_403. No capability is inferred from that missing page.
- Official page retrieval failed for https://help.shipstation.com/hc/en-us/articles/360026190952-Shipment-Records-Details: http_403. No capability is inferred from that missing page.

## Clarification still needed

Ask only unanswered questions. Users may skip. Do not invent answers.

- Do the current accounts include the documented features required by the preferred conditional path? (product_eligibility)
- Which plan or edition is on each of these accounts: ShipStation, Gmail, Google Sheets? (existing_subscription_entitlements)
- Which people can perform the consequential action on the current accounts, and which permissions are missing? (required_permissions)
- Can the forbidden actions stay off on the accounts that would run the first pilot? (security_restrictions)
- What is current monthly software spend for ShipStation, Gmail, Google Sheets? (financial_assumptions)

## Security and privacy

A person keeps every consequential action. Forbidden actions stay forbidden: auto send, auto booking change. Do not purchase software from this blueprint. If account permissions or required residency cannot be established, keep the exercise offline or stay with the current manual process. Stop if an automatic send, refund, ledger post, order edit, or booking change appears.

## Sources and methodology

Saved playbooks were reused. Finance is deterministic. The assembly narrative does not authorize a purchase. Documentation is not account proof.
