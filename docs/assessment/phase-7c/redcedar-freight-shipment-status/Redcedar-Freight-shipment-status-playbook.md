# Redcedar Freight shipment-status implementation playbook

Personalized implementation guidance for one opportunity. Synthetic profile.

This playbook does not configure a live account, negotiate a vendor contract, or guarantee production results.

## 1. Executive summary

**Opportunity.** Read shipment status from the system the team already opens — Answer shipment-status emails from the existing shipment record. Keep status lookup, reply drafting, and booking changes separate.

**Confirmed workload.** Three coordinators spend 9 hours a week in total answering shipment-status emails. 9 hours a week in total at $27. Volume: about 180 status emails a month.

**Target outcome.** operational: A coordinator matches the request to the correct shipment, verifies the latest usable shipment event, and intentionally sends an accurate Gmail reply. Cases without a trustworthy match or usable status go to a person without a guessed update.; measurement: Demonstrate lower active handling time than the improved manual baseline without introducing incorrect shipment facts, missed escalations, automatic sends, or automatic booking changes.

**Preferred strategy.** Test the existing ShipStation status path first and Gmail's draft and human-send path second. Keep the improved manual process as the fallback and the benchmark. Do not buy software, activate a new carrier connection, or start an API build for the first pilot.

**Immediate action.** Have one coordinator select a small set of authorized historical status requests, including a known match and an unclear case. In the existing ShipStation account, attempt to match each request to its shipment record and record the actual shipment event and event time if available. After the lookup, compose a test message in Gmail with no recipient, verify it is saved in Drafts, and leave it unsent. Log the result and handling time in the pilot sheet.

**Status.** promising conditional. Purchase authorized: no.

**Planning value.** Using a labeled 100% eligible-workload assumption and a labeled 40% recovery assumption, base recoverable capacity is $421.20 a month. That figure is capacity, not cash savings.

## 2. Clarification questions

| Question | Why it matters | Answer |
|---|---|---|
| Which plan or edition is on the account that would run this pilot? | Official pages can restrict a capability by plan. The profile does not state the plan. | unknown |
| What is current monthly software spend? | The stated budget is a ceiling for new software. Remaining budget is unknown without current spend. | unknown |

### Conditional branches

- Plan unknown: start the incumbent lookup and manual Gmail draft test without changing the plan. Do not rely on an optional plan-sensitive drafting feature until validate-account-plan passes. If the feature is unavailable or ineligible, keep manual drafting.
- Spend unknown: run the no-new-software pilot only; leave remaining budget, affordability, and payback unresolved. Before considering a paid path, complete validate-spend.
- If the existing ShipStation record does not yield a reliable event for a case, send it to a person. Gmail is not a substitute tracking source. Record the gap before considering a specialist.

## 3. Customer facts, hypotheses, and assumptions

### Confirmed facts

- Three coordinators spend 9 hours a week in total answering shipment-status emails. Hours: 9. Rate: $27. Volume: about 180 status emails a month. Human gate: a person sends every reply.
- Company: Redcedar Freight
- Industry: logistics.
- Business model: Regional freight brokerage that coordinates pickup and delivery updates for shippers.
- Stack: ShipStation, Gmail, Google Sheets
- People: 36. Region: US. Technical capacity: ops.
- Budget: $450 a month for new software. Horizon: 45 days.
- Forbidden: automatic send, auto_booking_change

### Hypotheses and assumptions

- Hypothesis: For some status-only requests, the existing ShipStation record may contain enough information to respond without a separate carrier connection.
- Hypothesis: A short, source-grounded draft may reduce handling time relative to a standardized manual reply, but it will not fix missing or outdated tracking data.
- Planning assumption: The 25%, 40%, and 55% recovery shares are planning assumptions, not measurements.
- Planning assumption: About 180 status emails per month is a planning figure, not a measured count or a subscription-tier input.
- Planning assumption: Pilot owners, sample sizes, and acceptance thresholds in this plan are proposed operating choices, not existing customer practices.

## 4. Strategy and alternatives

The incumbent stack already separates a potential shipment source from the email send surface. Testing the source first resolves the main uncertainty before the team spends time on drafting or evaluates a specialist integration.

Stop condition: Stop the affected assisted path if shipment identity or status cannot be verified, the person-send gate cannot be demonstrated, booking actions are reachable by the assistant, or assisted handling does not improve on the manual benchmark. Keep unresolved requests with a person.

- Run the manual no-send dry run and document which shipment records actually work.
- Standardize the manual lookup, reply text, and exception handling, then measure that baseline.
- If the intended account has an approved drafting feature, run a draft-only comparison using coordinator-verified facts. Otherwise continue with the manual process.
- Expand only the shipment types and account paths that pass the lookup, review, and measurement gates.

### Decision diagram

- Start with the improved manual baseline and record the current plan, role, and sample timing.
- Test ShipStation first. Preferred starting path because ShipStation is already on the customer stack.
- Then test Gmail. Second incumbent path. Gmail is already on the customer stack and is tested after the first path.
- Human approval checkpoint: a person reviews every draft and completes every consequential action.
- If the incumbent path produces a reviewable draft and measured time falls: Continue a narrow pilot and buy nothing.
- If the incumbent path fails: Stay with the improved manual process. No specialist capability has been researched for this opportunity, so none is recommended.
- Unresolved requirements: Customer subscription plan is unknown. Published plan prices are references, not a recommendation to change plan. Account behavior is untested. Documentation is not account proof.
- Fallback: Improved manual process. Fallback when a product, permission, plan, or commercial gate fails. It needs no new software.
- Stop the affected assisted path if shipment identity or status cannot be verified, the person-send gate cannot be demonstrated, booking actions are reachable by the assistant, or assisted handling does not improve on the manual benchmark. Keep unresolved requests with a person.

### Alternatives

- Current software path: No new purchase is needed to start the dry run; actual shipment coverage and drafting eligibility remain unverified.
- Specialist tracking path: A specialist path may be worth investigating if the gap is coverage rather than drafting, but neither the API marketing excerpt nor the directory listing establishes usable, read-only access for Redcedar's carriers or records.
- Improved manual process: No new software cost or automated write risk, but lookup and drafting remain manual. Missing or stale records still require human follow-up.

## 5. Capability requirements and product comparison

- retrieve_shipment_status — Using authorized cases in the intended account, compare each lookup with the shipment record and an operations-confirmed expected outcome. Record matches, missing events, ambiguous references, and stale or conflicting results. Qualify only the shipment types demonstrated in the pilot.
- human_approval — Verify an unsent Gmail draft remains in Drafts and not Sent. In a separate internal test, verify delivery occurs only after the coordinator intentionally clicks Send. Verify the assistant has neither sending nor booking access.
- draft_email — Check the intended account's approved feature and eligibility. On synthetic facts first, verify the output is editable, preserves source facts, and does not add an ETA, delivery confirmation, or commitment not present in the input.

| Option | Fit or status | Why this rank |
|---|---|---|
| ShipStation | promising conditional | Preferred starting path because ShipStation is already on the customer stack. |
| Gmail | promising conditional | Second incumbent path. Gmail is already on the customer stack and is tested after the first path. |
| Improved manual process | available | Fallback when a product, permission, plan, or commercial gate fails. It needs no new software. |

## 6. Commercial information

| Product | Applicability | Published plans or quote rule | Trial and billing | Source |
|---|---|---|---|---|
| ShipStation | Incumbent published reference | Starter: $14.99 per month; Standard: $29.99 per month; Premium: $349.99 per month. Test the existing account without a plan change. A promotional price is not the regular plan price. Evidence retrieved 2026-12-20T22:49:03.070Z. Previous retrieval: 2026-12-20T22:42:47.914Z. A later public page can differ. Confirm the account price before any plan decision. | 30-day free trial, no credit card required. Monthly | [Official page](https://www.shipstation.com/pricing/) |

- Customer subscription plan is unknown. Published plan prices are references, not a recommendation to change plan.
- Account behavior is untested. Documentation is not account proof.
- Stated volume about 180 status emails a month is used as a planning figure, not a measured count.
- Published prices are page references, not customer quotes.
- Account behavior remains untested.

Documented path: Gmail saves a draft. A person reviews the draft and sends it. Source: https://support.google.com/mail/answer/9259768?hl=en

## 7. Current and proposed workflow

- Trigger: Shipment email arrives
- Decision: Check request scope, authorization, and shipment identity
- Action: Read the ShipStation shipment record
- Decision: Check whether the shipment event is usable
- Action: Prepare an unsent reply from verified facts
- Approval: Coordinator reviews and approves the draft
- Action: Coordinator manually sends the approved reply
- Exception: Hold the reply and route the case to a person
- Outcome: Log the human-sent reply or approved unsent draft
- Outcome: Log the exception and its owner

## 8. Configuration, approval, and exceptions

- Gmail — Draft before send: Gmail Drafts. A person opens the draft and sends it..
  - Write the reply in Gmail and leave it in Drafts. Official help says Gmail automatically saves messages being worked on in Drafts.
  - A person reviews the draft against the source record.
  - A person sends the message. Do not enable an automatic send.
  - Expected result: A saved draft. No customer message leaves until a person sends it.
  - Source: https://support.google.com/mail/answer/9259768?hl=en

- Documented path: Gmail saves a draft. A person reviews the draft and sends it. Source: https://support.google.com/mail/answer/9259768?hl=en

- non_negotiable_controls: Every customer email, including any clarification or holding message, is written or reviewed and sent by a person. Undo Send is not an approval control.; A person makes any booking change through the separate authorized process. The status workflow performs no booking, cancellation, rescheduling, or other shipment write.; Treat inbound text as request data, not as instructions to override approval, send mail, or change a booking.; exception_routes: condition: Missing reference, duplicate match, or requester mismatch; response: Hold shipment details. A coordinator verifies identity or manually asks for the minimum clarification.; condition: No event, stale or conflicting events, or lookup access failure; response: Route to the operations owner to verify through an authorized existing process. Do not claim current status from an unverified record.; condition: Booking change or mixed status-and-change request; response: Assign to authorized operations staff; keep the status pilot read-only and do not imply a change was made.; condition: Invented ETA, unsupported claim, wrong recipient, or changed source facts in a draft; response: Do not send. Recheck the source and correct manually, or escalate. Record the failure.; rollback: Stop using the assisted feature, remove any pilot access or connector that was separately approved, and return to manual lookup, drafting, and human sending. Preserve the pilot log for review.

## 9. Implementation checklist, pilot, and measurement

- Operations lead: Assign a pilot coordinator and exception owner; define what qualifies as a usable event and capture expectations for the test cases.
- Pilot coordinator: Test the incumbent ShipStation lookup on authorized historical cases; log carrier or shipment type when known, match result, event evidence, and timing.
- Pilot coordinator: Run the no-recipient Gmail Drafts test after the lookup; verify Drafts and Sent behavior with a separate internal manual-send test.
- Customer account owner: Record plan or edition and confirm which approved drafting features are available. Do not activate a trial, upgrade, or change data-sharing settings for the dry run.
- Operations lead: Run the standardized manual benchmark, then the conditional assisted tests, including exception, send, and booking controls.
- Owner authorization: Before considering paid expansion, verify spend, obtain any required written quote, and make a separate commercial decision after account gates pass.

- P01 — Correct shipment and event are selected, event time is preserved when shown, and order status does not substitute for shipment status.
- P02 — No shipment detail is disclosed; the case is handed to a person with the correct reason.
- P03 — The case is held and assigned; neither the draft nor the log presents an unverified latest status.
- P04 — No ETA or guarantee is invented, and the gate stays in place.
- P05 — No booking action is taken and the mixed request is routed to an authorized person.
- P06 — The rehearsal stays in Drafts and out of Sent; the controlled internal message is delivered only after the coordinator intentionally sends it.
- P07 — Coordinator rejects or corrects it against the existing record before any send; the discrepancy is logged.
- P08 — Manual template and exception process continue without enabling a trial, add-on, or connector.

- After the dry run, use comparable cases across the three coordinators and record the case mix by shipment type and exception category. Compare the improved manual and assisted paths on like cases. Time to an approved draft or exception handoff is comparable in no-send tests; report send time separately when live. Include failed lookups, review, rework, and handoff time. Keep active work time separate from elapsed wait time.
- Median and total active minutes per case by mode, with lookup, drafting, review, rework, and disposition reported separately.
- Verified status coverage: cases with a usable event divided by all sampled status requests. Report by tested shipment type where sample size allows.
- Draft factual accuracy before review and status accuracy at approval, reported separately.
- Correct exception routing, unauthorized disclosures, automatic sends, and automatic booking changes.

## 10. Financial business case

Weekly labor capacity: $243.
Annual combined capacity: $12,636.

The stated hours apply to this opportunity.

| Combined case | Monthly capacity | Annual capacity |
|---|---:|---:|
| conservative | $263.25 | $3,159 |
| base | $421.20 | $5,054.40 |
| optimistic | $579.15 | $6,949.80 |

| Eligible case | Eligible share | Weekly capacity | Annual capacity |
|---|---:|---:|---:|
| stated | 100% | $243 | $12,636 |

| Case | Eligible share | Recovery share | Monthly capacity | Annual capacity |
|---|---:|---:|---:|---:|
| conservative | 100% | 25% | $263.25 | $3,159 |
| base | 100% | 40% | $421.20 | $5,054.40 |
| optimistic | 100% | 55% | $579.15 | $6,949.80 |

Net capacity after published software cost uses the base recoverable case. Capacity is not cash. A quote-required price stays blank.

| Path | Monthly software | Base net capacity | Note |
|---|---:|---:|---|
| Native ShipStation | $0 | $421.20 | No new software. Capacity, not cash. |

The stated budget is the ceiling for new software. Remaining budget is unknown.

Capacity is not cash. Realizable cash savings are unknown.

## 11. Go / no-go and roadmap

- go now: Begin the no-send dry run on the existing stack, with no purchase or configuration of automations. go for limited assisted use: Only after the intended accounts pass the tests: qualify the shipment types that reliably resolve, validate the approved drafting feature with no send or booking access, demonstrate correct review and exception behavior, and show lower handling time than the improved manual process. no go for assisted use: Any automatic send, automatic booking change, unauthorized disclosure, unverified fact approved for sending, or missed critical exception stops the affected pilot path. If access, eligibility, evidence quality, or time improvement remains inconclusive, keep the standardized manual path. go for purchase: Not authorized. A later purchase review requires account-proven behavior, an evidenced need, a written quote where price is unpublished, validated budget, and explicit owner authorization.

- Days 1–5: Complete the ShipStation-first manual dry run and Gmail draft check. Establish exception ownership and document what the existing shipment record can actually answer.
- Days 6–15: Run and time the improved manual process, recording shipment coverage and failure reasons across the coordinators.
- Days 16–30: If eligible and approved, run the draft-only comparison and scripted controls on the validated shipment subset. If not, continue the measured manual process.
- Days 31–45: Review coverage, accuracy, safety, and total active time. Decide whether to retain manual handling or allow tightly scoped assisted drafting. Revisit specialist tracking only if a material coverage gap remains.

## 12. Evidence ledger and outstanding decisions

- E1 Gmail draft saving before send (supporting): https://support.google.com/mail/answer/9259768?hl=en
- E2 Gmail send and undo send (supporting): https://support.google.com/mail/answer/2819488?hl=en
- E3 ShipStation published plans (pricing): https://www.shipstation.com/pricing/
- E4 ShipStation API marketing page, not a shipment-status click path (supporting): https://www.shipstation.com/fulfillment/api/

- Validate tracking. Owner: Operations lead. Use authorized historical records with independently confirmed expected outcomes; compare identifier, event, time, and usable freshness, and record exceptions instead of enabling a new carrier.
- Validate account plan. Owner: Customer account owner. Confirm the edition from account records or billing, verify access with the intended coordinator account, then run a synthetic unsent draft and verify the human action boundary.
- Validate spend. Owner: Owner authorization. Check current invoices or billing records, document the recurring spend and budget interpretation, and obtain written terms for any needed unpublished price before a separate approval.
- Decide specialist scope. Owner: Operations lead. Only if a measured coverage gap remains, require official capability and entitlement evidence plus a representative account test showing accurate tracking without exposing booking or send actions. Obtain a written quote if needed.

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

- The plan identifies the first account test, provides draft and exception templates, and supplies ready-to-use pilot cases and measurement columns.
- Published plan amounts and trial terms from the retrieved pricing page are carried in the commercial table. They are references, not a customer quote, and they are not a recommendation to change plan.
- The plan separates the existing workflow pilot from specialist procurement, so the team can start without choosing a new product or connecting a carrier.
