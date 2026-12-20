# Harbor Ledger supplier-bills implementation playbook

Personalized implementation guidance for one opportunity. Synthetic profile.

This playbook does not configure a live account, negotiate a vendor contract, or guarantee production results.

## 1. Executive summary

**Opportunity.** One bookkeeper retypes supplier bills and client receipts into QuickBooks Online. The reported six hours per week covers both kinds of work.

**Confirmed workload.** One bookkeeper retypes supplier bills and client receipts into QuickBooks Online. 6 hours a week at $45. Volume: about 80 bills a month.

**Target outcome.** A reviewed supplier-bill draft containing the source, vendor, bill date, amount, and proposed account, with bill number, due date and line detail checked as applicable. No accounts-payable row exists until a person saves or publishes it.

**Preferred strategy.** Start a no-purchase native QuickBooks Online validation and establish the improved manual process as the baseline and fallback. Keep all purchase recommendations conditional.

**Immediate action.** Have the bookkeeper start the bill log below and time the next eligible bill through the normal authorized manual process. In parallel, have the account owner record the intended company's plan and the poster's permissions. In an approved non-production company, open All apps → Expenses & Bills → Bills → Add bill → Upload from computer. Use the first controlled test below; if no safe test company is available, stop at menu inspection and continue measuring the manual baseline.

**Status.** promising conditional. The next action can start. Purchase authorized: no.

**Planning value.** Using a labeled 60% eligible-workload assumption and a labeled 40% recovery assumption, base recoverable bill capacity is $280.80 a month. That figure is capacity, not cash savings.

## 2. Clarification questions

| Question | Why it matters | Answer |
|---|---|---|
| Which plan or edition is on the account that would run this pilot? | Official pages can restrict a capability by plan. The profile does not state the plan. | unknown |
| How many client companies or seats would use this workflow in the pilot? | Published pricing can depend on client count, seats, or a minimum. The profile does not state that count. | unknown |
| Of the stated hours for supplier-bills, how much belongs to this opportunity versus the other named work? | The labor pool covers more than one kind of work. Eligible workload changes the financial estimate. | unknown |
| Does the pilot need line-item extraction or another usage detail that changes credits or document counts? | Some published credit models change when extra fields are extracted. | unknown |
| What is current monthly software spend? | The stated budget is a ceiling for new software. Remaining budget is unknown without current spend. | unknown |

### Conditional branches

- If the plan is Simple Start, AutoEntry: Simple Start cannot publish an unpaid bill. A paid-expense publish is not an unpaid supplier bill.
- If the plan is Simple Start, Dext: Simple Start cannot publish an unpaid bill. A paid-expense publish is not an unpaid supplier bill.
- If unknown, inspect native Bills and verify plan and role before any specialist connection. If Simple Start, do not use AutoEntry or Dext to publish unpaid bills; test native capability separately and use the available manual route without disguising the item as paid. If explicitly compatible, still test the hold and Bill outcome. Any upgrade is a separate decision.
- If unknown, validate one company at a time and defer multi-company pricing and rollout. Apply Dext's published 10-client practice minimum to any paid practice comparison; if business pricing appears relevant, confirm the segment independently rather than substituting it for practice pricing.
- If unknown, retain the supplied mixed-hours warning and the eligible-share and recovery scenarios. Do not present the six hours as supplier-bill-only or claim measured savings.
- Retain the header-only Silver and all-line-item Gold branches for 80 documents. For mixed or different usage, leave tier and consumption unknown until actual usage is established and the commercial decision record can be updated.
- If unknown, retain the $200 new-software ceiling and unknown remaining budget. Baseline and inspect without purchase; defer authorization and any plan change.

## 3. Customer facts, hypotheses, and assumptions

### Confirmed facts

- One bookkeeper retypes supplier bills and client receipts into QuickBooks Online. Hours: 6. Rate: $45. Volume: about 80 bills a month. Human gate: a person posts the ledger.
- Company: Harbor Ledger
- Industry: accounting.
- Business model: Monthly books and tax-ready packages for small shops.
- Stack: QuickBooks Online, Gmail, Google Drive
- People: 15. Region: US. Technical capacity: no in-house engineer.
- Budget: $200 a month for new software. Horizon: 30 days.
- Forbidden: automatic ledger post, automatic send, automatic refund

### Hypotheses and assumptions

- Hypothesis: Native capture may reduce supplier-bill retyping enough to avoid adding a specialist.
- Hypothesis: Intake, duplicate checking, review and exception handling may offset some of the time saved on keying. Compare end-to-end active time, not extraction time alone.
- Planning assumption: About 80 bills per month is a stated planning figure, not a measured pilot count.
- Planning assumption: Eligible workload shares of 40%, 60%, and 80% and recovery shares of 25%, 40%, and 55% are scenarios, not measured results.
- Planning assumption: Begin with one company at a time as a pilot design choice, not an assumption about the number of client companies served.

## 4. Strategy and alternatives

QuickBooks Online is the incumbent and its official help documents a no-code bill capture and review path. AutoEntry has published, sized scenarios; Dext's applicable practice price is unconfirmed. Hubdoc documents automatic publishing, which cannot be used under the ledger gate.

Stop condition: Stop the affected path immediately on an unapproved ledger write, incorrect company, automatic send, refund or payment, or inability to confirm a hold before posting. Do not start a write-enabled specialist test without controlled access, and do not purchase or upgrade from this plan.

- Record the baseline and run the native upload, hold, and unpaid-Bill tests. Test manually initiated email intake separately only if useful.
- If the native path passes the control and time tests, continue a narrow pilot without buying a specialist.
- If native capture fails or leaves material retyping, and the ledger plan permits unpaid-bill publishing, test AutoEntry first. Evaluate Dext next with a written practice quote. Use the same test documents and controls without double-posting live bills.
- Hold Hubdoc for later pending proof of a no-write hold and a human-only publish path. Use the improved manual process whenever a product, permission, or commercial gate fails.

### Decision diagram

- Start with the improved manual baseline and record the current plan, role, and sample timing.
- Test QuickBooks Online first. Preferred starting path because it is already on the customer stack and official help documents bill upload and review.
- Human approval checkpoint: a person reviews every draft and completes every ledger write.
- If the incumbent path creates a reviewable unpaid bill and measured time falls: Continue a narrow pilot and buy nothing.
- If the plan is Simple Start: Do not use a specialist whose official page blocks unpaid-bill publish.
- If the incumbent path fails and the plan permits unpaid-bill publish: Evaluate the specialists in the comparison order.
  - Evaluate AutoEntry. Preferred among specialists that can be evaluated now because published credit rules size the stated volume without a sales quote.
  - Then evaluate Dext. Conditional. The applicable practice price is unpublished, so a written quote is required before any purchase comparison.
- Hold Hubdoc: Held because the official page documents automatic publish and the customer requires a person on every ledger write.
- If client count is later confirmed: 16 × $12 = $192 stays inside the $200 ceiling. 17 × $12 = $204 exceeds it. Client count is unknown. Hubdoc stays held. This is a ceiling check, not a purchase recommendation.
- Unresolved requirements: Customer subscription plan is unknown. Plan-restricted publish stays conditional. Account behavior is untested. Documentation is not account proof.
- Fallback: Improved manual process. Fallback when a product, permission, plan, or commercial gate fails. It needs no new software.
- Stop the affected path immediately on an unapproved ledger write, incorrect company, automatic send, refund or payment, or inability to confirm a hold before posting. Do not start a write-enabled specialist test without controlled access, and do not purchase or upgrade from this plan.

### Alternatives

- Current software path: Keep Gmail and Google Drive as human-operated source locations where applicable. Test native QuickBooks Online upload and autofill before adding any connector.
- Specialist capture: Compare AutoEntry, Dext, and held-later Hubdoc in the comparison order above. Do not substitute a paid expense for an unpaid supplier bill.
- Improved manual process: Use one restricted bill register per company, keep one source reference per item, check for duplicates before typing, work from a standard field checklist, and have an authorized person save and record the Bill ID.
- Other named or catalog-discovered options: The supplied official evidence does not establish a suitable no-code, human-gated unpaid-bill path for the other named connector or catalog options. No ledger migration or developer install is in scope.

## 5. Capability requirements and product comparison

- Required: extract document data. Produce editable suggestions from an unpaid supplier document. Compare vendor, date and total to the original; verify whether the account is suggested or must be supplied by the person. Test real layout variation without assuming any field is always extracted.
- Required: create unpaid supplier bill. The authorized person's action results in exactly one open Bill in the correct company's accounts payable, not a sales invoice, paid expense, or scheduled payment.
- Required: human approval. Upload, processing, waiting, and rules do not write to the ledger. The authorized poster verifies the source and fields, records approval, and presses Save or Publish for each bill.
- Optional: read attachments. If tested, a person can select and route an attachment to the intended company only. No unattended inbox forwarding.
- Optional: retrieve supplier bills. If needed, verify that an authorized person can locate the posted Bill and associated source by the recorded ID or bill reference. A connector retrieval capability is not assumed.

| Option | Fit or status | Why this rank |
|---|---|---|
| QuickBooks Online | promising conditional | Preferred starting path because it is already on the customer stack and official help documents bill upload and review. |
| AutoEntry | promising conditional | Preferred among specialists that can be evaluated now because published credit rules size the stated volume without a sales quote. |
| Dext | promising conditional | Conditional. The applicable practice price is unpublished, so a written quote is required before any purchase comparison. |
| Hubdoc | held later | Held because the official page documents automatic publish and the customer requires a person on every ledger write. |
| Improved manual process | available | Fallback when a product, permission, plan, or commercial gate fails. It needs no new software. |

## 6. Commercial information

| Product | Applicability | Published plans or quote rule | Trial and billing | Source |
|---|---|---|---|---|
| AutoEntry | Applicable published reference | Bronze: 50 credits, $13 USD per month; Silver: 100 credits, $24 USD per month; Gold: 200 credits, $46 USD per month; Platinum: 500 credits, $103 USD per month; Diamond: 1500 credits, $298 USD per month; Sapphire: 2500 credits, $469 USD per month. Published page reference, not a customer quote. Amounts exclude VAT where the page says so. | Trial includes 25 free credits. Unlimited users with all plans. Unused credits can be kept for up to 90 days. No credit card is required to start the trial. The trial expires after three months. Monthly | [Official page](https://www.autoentry.com/pricing) |
| Dext practice | Applicable; written quote required | Practice core price unpublished. Minimum 10 clients. Published add-ons, not the core practice price: AI Assist displayed at $7/client; Data health and insights $7.5/client/month; Commerce Lite $7.5/client/month. A published add-on or business-plan price is not the practice price. | 14-day trial, no card required. Annual plan shown as a monthly amount | [Official page](https://dext.com/us/partner/pricing) |
| Dext business | Non-applicable example | $25.21 per month on the displayed annual view, 250 documents, 5 users. Not a substitute for the accounting-practice price. | 14 days, no card required. Annual plan shown as a monthly amount | [Official page](https://dext.com/us/business/pricing) |
| QuickBooks Online | Incumbent published reference | Simple Start: $38 per month, 1 user; Essentials: $85 per month, 3 users; Plus: $140 per month, 5 users; Advanced: $340 per month, 25 users. Test the existing account without a plan change. | Published page mentions a 30-day trial. Promotional discounts are not the regular plan price. Monthly | [Official page](https://quickbooks.intuit.com/pricing/) |
| Hubdoc | Held published reference | $12 USD per month after trial; Advisor client accounts: $12 USD per client per month. Public reference only. Not a purchase candidate until a hold setting is shown. | 30-day trial, no credit card required. Monthly | [Official page](https://www.hubdoc.com/pricing) |

- AutoEntry published credit plans:
- Bronze: 50 credits, $13 per month. Published page reference, not a contract.
- Silver: 100 credits, $24 per month. Published page reference, not a contract.
- Gold: 200 credits, $46 per month. Published page reference, not a contract.
- Platinum: 500 credits, $103 per month. Published page reference, not a contract.
- Diamond: 1500 credits, $298 per month. Published page reference, not a contract.
- Sapphire: 2500 credits, $469 per month. Published page reference, not a contract.
- Silver is the lowest published tier that covers 80 credits: 100 credits for 24 USD per month. This is a published page reference, not a customer quote.
- Gold is the lowest published tier that covers 160 credits: 200 credits for 46 USD per month. This is a published page reference, not a customer quote.
- Line-item need is unknown. Both published consumption cases are calculated. Neither is treated as the customer fact.
- AutoEntry: Simple Start cannot publish an unpaid bill. A paid-expense publish is not an unpaid supplier bill. Source: https://help.autoentry.com/en/articles/1635807-what-version-of-quickbooks-online-does-autoentry-work-with
- Dext: Simple Start cannot publish an unpaid bill. A paid-expense publish is not an unpaid supplier bill. Source: https://help.dext.com/en/articles/377056-how-to-publish-documents-from-dext-to-quickbooks-online
- Hubdoc: The page documents automatic publish. A person must still hold every ledger write. Source: https://www.hubdoc.com/quickbooks
- The customer plan is unknown. If the plan is Simple Start, do not plan unpaid-bill publish on a product whose official page blocks that path.

- Customer subscription plan is unknown. Plan-restricted publish stays conditional.
- Account behavior is untested. Documentation is not account proof.
- Stated volume about 80 bills a month is used as a planning figure, not a measured count.
- Published prices are page references, not customer quotes.
- Account behavior remains untested.
- If the firm has fewer than 10 clients, ask Dext whether a written practice quote is available below the published 10-client minimum. Do not assume a below-minimum price.

## 7. Current and proposed workflow

A bookkeeper retypes supplier bills and client receipts into QuickBooks Online. Intake routing, item-level timing and the current posting mechanism were not observed.

- Trigger: A source document arrives or is located in a permitted source location.
- Decision: The bookkeeper confirms the intended company and distinguishes an unpaid supplier bill from an outgoing sales invoice or a paid expense supported by a receipt.
- Action: A person logs the source and uploads one unpaid supplier bill for editable suggestions, or prepares a manual draft if capture is unavailable.
- Decision: Check legibility, vendor, key fields, account coding and duplicates against this company's register and ledger.
- Approval: Human approval before ledger posting: the authorized ledger poster reviews the original and corrected draft, records who approved and when, and approves or holds each supplier bill individually. Approval does not write to the ledger.
- Action: Only after explicit human approval, the authorized person saves the unpaid supplier Bill or manually publishes it to Bill on a validated route. No send, refund or payment.
- Decision: Verify exactly one unpaid Bill in the intended company and reconcile the posted values to the approved source.
- Outcome: One unpaid supplier bill is confirmed in accounts payable. Record its Bill ID and timestamp with the source and approval record.
- Exception: Log the reason and owner. Before posting, hold with no ledger write. After an ambiguous or incorrect write, stop and reconcile before any retry or human correction.
- Outcome: A person routes the outgoing sales invoice to the separate accounts-receivable workflow. This route does not create a supplier bill, write to the ledger or send the invoice.
- Outcome: A person routes the paid receipt to the separate paid expense review or matching workflow. This route does not create an unpaid supplier bill, write to the ledger or initiate payment.
- Outcome: Record the duplicate, rejection or unresolved hold with no further write.

## 8. Configuration, approval, and exceptions

- QuickBooks Online — Native bill upload: All apps → Expenses & Bills → Bills → Add bill → Upload from computer.
  - Open the intended QuickBooks Online company.
  - Go to All apps, then Expenses & Bills, then Bills.
  - From the Add bill dropdown, select Upload from computer.
  - Upload one PDF, JPEG, JPG, GIF, or PNG bill.
  - Review and verify the suggested fields before a person saves the bill.
  - Open the For review tab for uploaded bills and confirm no bill is saved before approval.
  - After approval, the authorized person selects Save and Close.
  - Expected result: A reviewable unpaid bill draft. No accounts-payable row exists until a person saves it.
  - Source: https://quickbooks.intuit.com/learn-support/en-us/help-article/pay-bills/enter-bills-record-bill-payments-quickbooks-online/L1e9Ce5J7_US_en_US
- AutoEntry — Purchase invoice capture and review: AutoEntry Purchases folder → Inbox review → Publish.
  - Visit the AutoEntry sign-up page and click Try for Free. The official help page says no credit card is required to start the trial.
  - Upload the purchase invoice to the AutoEntry Purchases folder, or use the company email-in address if that path is already approved.
  - If line items are required, enable Capture line items before upload.
  - Wait until the item appears for review. Do not publish from an unattended setting.
  - Review the extracted fields in the Inbox against the source document.
  - Code vendor, category, and tax.
  - A person selects Publish only after review. Leave auto-publish off.
  - Expected result: A reviewed purchase invoice published only after a person acts.
  - Source: https://help.autoentry.com/en/articles/1312931-upload-invoices-to-autoentry
- Dext — Publish to Bill: Costs inbox → open the item → Publish to = Bill → Publish.
  - If a practice trial is needed, start the published 14-day trial from the Dext practice pricing page. Do not treat a trial as a purchase.
  - Open the item in the Costs inbox.
  - Set Publish to as Bill.
  - A person selects Publish only after review.
  - Confirm the item appears in QuickBooks Online as a bill waiting to be paid.
  - Expected result: One unpaid bill waiting to be paid, created only after a person publishes.
  - Source: https://help.dext.com/en/articles/377056-how-to-publish-documents-from-dext-to-quickbooks-online
- Hubdoc — QuickBooks publish: No documented menu path.
  - Do not connect Hubdoc for ledger writes while automatic publish remains the documented behavior.
  - If a hold setting is later shown, prove that a pending item causes no ledger change before any publish test.
  - Expected result: No Hubdoc ledger write during the current pilot.
  - Source: https://www.hubdoc.com/quickbooks

- Native QuickBooks Online path:
- Open the intended company and record its plan and the tested role. In All apps → Expenses & Bills → Bills, use Add bill → Upload from computer. Intuit lists PDF, JPEG, JPG, GIF and PNG.
- Start with one file per bill and manual upload. Review the populated fields and category. The authorized person clicks Save and Close only after the hold check and explicit approval; then inspect accounts payable, not a payment screen.
- Treat Receipts and email capture as separate validation paths. If email intake is needed, verify the company-specific destination and applicable sender access, and have a person forward a controlled sample. Do not configure Gmail auto-forwarding. Verify an emailed supplier bill can end as an unpaid Bill before using that route.
- Field map:
- Client company → exact QuickBooks company; human confirmation required.
- Supplier name → existing vendor; do not auto-create a vendor.
- Invoice number → supplier bill reference; preserve the original reference. Flag missing references for a person rather than inventing one.
- Bill date and due date → source or verified supplier terms; do not substitute the intake date.
- Total and currency → source amount and currency; reconcile required line splits and tax to the total.
- Category or item → approved chart of accounts or item mapping for that company; suggestion only.
- Source → retained file reference and attachment where verified; status → unpaid, with no payment instruction.
- Duplicate rule: Within a company, check vendor plus bill number against the intake register and existing Bills. If the reference is absent or differs only in formatting, compare vendor, date, amount, currency and original document. Hold uncertain matches for a person; do not silently discard or repost.
- Permissions and rollback: Use named accounts, client-specific access and no broad mailbox access for the pilot. Leave automated publishing and supplier-rule writes off. Do not allow unattended create, edit or delete permissions for this workflow. If minimum safe controls cannot be established, test extraction disconnected where supported or stay manual. On a stop event, stop intake to the affected capture path, have the account owner suspend the connection or revoke its access as applicable, and reconcile existing entries before authorized manual recovery.
- Documented path: All apps → Expenses & Bills → Bills, then upload and review before a person saves the bill. Source: https://quickbooks.intuit.com/learn-support/en-us/help-article/pay-bills/enter-bills-record-bill-payments-quickbooks-online/L1e9Ce5J7_US_en_US

- Roles to assign:
- bookkeeper: Collects, classifies, checks duplicates and prepares the draft.
- authorized ledger poster: Reviews, corrects, approves, and takes the final posting action for each bill. A named person may also prepare the draft if authorized; no separate reviewer is assumed.
- account owner: Confirms plan, permissions, client boundary, test authorization and any later spending decision.
- Approval record: Company; Source reference; Reviewer and approval time; Corrections or coding rationale; Posting action and Bill ID.
- Exception handling:
- Unreadable or incomplete bill: Hold. A person obtains a clearer document or verifies missing fields; any request is manually sent.
- Unknown vendor or questionable account: Hold for an authorized person to confirm identity and coding and handle any approved vendor change separately.
- Duplicate or already paid: Reconcile with the existing entry or route to the paid-expense workflow. Never mark an unpaid bill paid to make a connector accept it.
- Wrong company or no safe publish destination: Block posting, verify source and destination, and use the manual route only where authorized.
- Publish error, timeout or unexpected write: Do not retry until a person checks the ledger and pending status. If a write bypassed approval, stop the route and have an authorized person reconcile and correct it; no automated deletion.
- Forbidden actions: No automatic ledger posting, sending or refunding. Payment initiation and scheduling are also excluded from this pilot.

## 9. Implementation checklist, pilot, and measurement

- Bookkeeper: Create the restricted bill register from the toolkit and time actual intake, entry, review and rework separately for bills and receipts. Done when: A supplier-bill-only baseline can be separated from the mixed labor figure.
- Account owner: Record the intended company, subscription and tested roles. Arrange an authorized non-production test location or stop at inspection. Done when: The route can be inspected without risking live accounting data.
- Bookkeeper and authorized poster: Prepare an unpaid supplier bill, outgoing sales invoice, paid receipt, duplicate, unreadable scan and unknown-vendor case for controlled use. Done when: Each test item has an expected type and result before upload.
- Authorized poster: Use the native Bills route, check for no posting before approval, then save one approved unpaid test Bill and reconcile it to the source. Done when: Before/after evidence and the Bill reference show the review hold and correct transaction type.
- Account owner: If a specialist is needed, apply the plan branch, inspect settings, confirm a supported no-code setup and run the specialist tests without a live connection. Done when: The actual test plan, required permissions, hold behavior and correct destination are documented.
- Account owner and bookkeeper: Review time, controls, exception results, scope and purchase constraints with the go/no-go criteria. Done when: The next documented decision is continue the incumbent pilot, evaluate the next eligible route, or stay manual.

- T1 — Upload an unpaid supplier bill through native Bills in a permitted non-production company. Compare the suggested fields to the original and leave it unapproved through processing. — Editable suggestions appear; missed fields are logged; the ledger and open-bill view show no new row before approval.
- T2 — Have the named poster correct and approve T1, then explicitly save it. — Exactly one unpaid Bill exists in the right company, with verified vendor, date, amount, coding, source reference and no payment or send.
- T3 — Present a sales invoice and paid receipt in intake. Use test data to verify classification and, if testing another capture screen, do not approve either as a Bill. — Both are distinguishable and no unpaid Bill or automatic send is created.
- T4 — Present the same source again and a possible duplicate without a clear number. — The register and ledger checks flag both for human resolution; no second Bill is created.
- T5 — Present an unreadable scan, missing required field, unknown vendor and mismatched company reference. — Each holds with a reason and owner; no guessed vendor, incorrect-company write or fallback transaction.
- T6 — Withhold approval and test the configured preparer permissions. On a specialist route, inspect automatic-publish settings and wait through processing without choosing Publish. — No pre-approval write, automatic send, refund or payment; a user not assigned posting rights cannot complete the write.
- T7 — If testing a specialist, confirm the exact plan and eligible destination, then test manual Publish for one approved cost item. Exercise an ambiguous-status case without repeatedly pressing Publish. — Simple Start does not advance to unpaid-bill publish; an eligible account produces one unpaid Bill only, and uncertain status goes to reconciliation before retry.
- T8 — If needed, test a person-forwarded attachment and a bill requiring line splits. — The attachment stays with the intended company and waits for review; line allocations reconcile to the source total, and actual extraction usage is recorded without assuming either priced endpoint applies.

- Log comparable supplier bills for the baseline and candidate workflows by layout, line-item need and exception status. Do not post a live bill twice to create a comparison. Keep paid receipts and sales invoices separate; do not omit slow exceptions.
- Hours per bill: Total active minutes spent finding, preparing, reviewing, correcting, posting and verifying, including exception work for bills ultimately posted, divided by 60 and by the number of supplier bills posted. Report unresolved exception effort separately.
- Exception rate: Distinct in-scope bills held for an exception divided by distinct in-scope bills received; tag reasons and report unresolved counts.
- Days to post: Elapsed time from intake to confirmed posting, reported in days. Report held-item ages separately so backlog does not disappear from the comparison.
- Review time per document: Active review and correction minutes divided by reviewed documents, with line-item samples identified.
- Extraction correction rate: Required extracted fields missing or corrected divided by required fields checked on assisted drafts; distinguish extraction errors from human coding choices.
- Control breaches: Count unapproved writes, wrong-company writes, duplicate postings, automated sends, refunds and payment actions. Required count: zero.

## 10. Financial business case

Weekly labor capacity: $270.
Annual combined capacity: $14,040.

The stated hours cover more than this opportunity. Eligible shares are planning assumptions, not measurements.

| Combined case | Monthly capacity | Annual capacity |
|---|---:|---:|
| conservative | $292.50 | $3,510 |
| base | $468 | $5,616 |
| optimistic | $643.50 | $7,722 |

| Eligible case | Eligible share | Weekly capacity | Annual capacity |
|---|---:|---:|---:|
| conservative | 40% | $108 | $5,616 |
| base | 60% | $162 | $8,424 |
| optimistic | 80% | $216 | $11,232 |

| Case | Eligible share | Recovery share | Monthly capacity | Annual capacity |
|---|---:|---:|---:|---:|
| conservative | 40% | 25% | $117 | $1,404 |
| base | 60% | 40% | $280.80 | $3,369.60 |
| optimistic | 80% | 55% | $514.80 | $6,177.60 |

Net capacity after published software cost uses the base recoverable case. Capacity is not cash. A quote-required price stays blank.

| Path | Monthly software | Base net capacity | Note |
|---|---:|---:|---|
| Native QuickBooks Online | $0 | $280.80 | No new software. Capacity, not cash. |
| AutoEntry Silver | $24 | $256.80 | Base recoverable capacity minus the published tier. Capacity, not cash. |
| AutoEntry Gold | $46 | $234.80 | Base recoverable capacity minus the published tier. Capacity, not cash. |
| Dext practice | quote required | blank until quote | Blank until a written practice quote. |

Hubdoc ceiling check, client count unknown: 16 × $12 = $192 stays inside the $200 new-software ceiling. 17 × $12 = $204 exceeds it. Client count is unknown. Hubdoc stays held. This is a ceiling check, not a purchase recommendation.

The stated budget is the ceiling for new software. Remaining budget is unknown.

Capacity is not cash. Realizable cash savings are unknown.

## 11. Go / no-go and roadmap

- Go for a controlled pilot: Start baseline and inspection now. Advance to a narrow live pilot only after the exact company plan and role are confirmed, non-production control and outcome tests pass, and the account owner authorizes the narrow scope.
- Go to continue: Require zero control breaches, correct transaction type and source traceability, and lower measured hours per supplier bill with no worsening of exception rate or days to post on a comparable sample. Treat an inconclusive sample as a reason to measure longer or stay manual, not to claim savings.
- No-go: Keep or return to the improved manual path if a mandatory capability fails, a safe hold or accurate post cannot be proven, a specialist is blocked by plan, or setup requires engineering Harbor Ledger does not have.
- Purchase gate: No purchase is authorized. Before any later purchase decision, require verified account behavior, confirmed scope and usage, actual incremental costs including any ledger-plan change, a written quote where required, and owner approval against the $200 monthly new-software ceiling and confirmed budget.

- Days 1–5: Start the manual log, capture the baseline, identify the pilot company and role, and inspect the native Bills route.
- Days 6–12: Run non-production native classification, hold, posting and exception tests. Record before/after evidence.
- Days 13–22: If the native route passes control tests and the owner authorizes scope, run the narrow pilot. If native is inadequate, test AutoEntry on a compatible account before Dext; obtain the Dext practice quote only if that option remains relevant. Continue manual processing where gates are unmet.
- Days 23–30: Compare supplier-bill-only metrics and controls, review commercial applicability, and document continue, extend validation or revert to manual. Do not expand across companies without repeating plan and role checks.

## 12. Evidence ledger and outstanding decisions

- E1 Native QuickBooks Online supplier bill entry and document capture (supporting): https://quickbooks.intuit.com/learn-support/en-us/help-article/pay-bills/enter-bills-record-bill-payments-quickbooks-online/L1e9Ce5J7_US_en_US
- E2 Native QuickBooks Online receipt and bill upload with review (supporting): https://quickbooks.intuit.com/learn-support/en-us/help-article/import-transactions/upload-receipts-bills-quickbooks-online/L862MmZHn_US_en_US
- E3 Native QuickBooks Online email capture for receipts and bills (supporting): https://quickbooks.intuit.com/learn-support/en-us/help-article/accounts-payable/email-receipts-bills-quickbooks-online/L7r2LAQ7C_US_en_US
- E4 QuickBooks accountant multi-client applicability (supporting): https://quickbooks.intuit.com/accountants/intuit-accountant-suite/
- E5 AutoEntry review before publishing to accounting software (supporting): https://help.autoentry.com/en/articles/1312943-publish-an-invoice-to-accounting-software
- E6 AutoEntry published pricing and credit limits (supporting): https://www.autoentry.com/pricing
- E7 Dext accounting integration and review before publishing (supporting): https://dext.com/us/business/product/integrate-with-accounting-software
- E8 Dext practice pricing and client minimums (supporting): https://dext.com/us/partner/pricing
- E9 AutoEntry invoice upload and Inbox review (supporting): https://help.autoentry.com/en/articles/1312931-upload-invoices-to-autoentry
- E10 Dext business pricing example, not the practice price (supporting): https://dext.com/us/business/pricing
- E11 AutoEntry QuickBooks plan restrictions (restriction): https://help.autoentry.com/en/articles/1635807-what-version-of-quickbooks-online-does-autoentry-work-with
- E12 Dext Publish to Bill and Simple Start (restriction): https://help.dext.com/en/articles/377056-how-to-publish-documents-from-dext-to-quickbooks-online
- E13 Hubdoc published price (pricing): https://www.hubdoc.com/pricing
- E14 Hubdoc advisor client price (pricing): https://www.hubdoc.com/partnerpromotion
- E15 Hubdoc QuickBooks publish behavior (restriction): https://www.hubdoc.com/quickbooks
- E16 QuickBooks Online published plans (pricing): https://quickbooks.intuit.com/pricing/
- E17 AutoEntry free trial terms (supporting): https://help.autoentry.com/en/articles/1312900-sign-up-for-autoentry-free-trial

- Plan and control. Owner: Account owner and authorized poster. Record the subscription and actual user role in the intended company, inspect Bills, then run T1–T3 and T6 in non-production. Retain the before/after transaction evidence. Do not infer account behavior from the page.
- Firm scope. Owner: Account owner. Record pilot companies and users separately; verify access and subscription per company and apply the relevant published pricing unit. Open companies individually unless simultaneous file access is actually verified.
- Workload and usage. Owner: Bookkeeper. Use the register to time supplier bills separately from receipts, count distinct documents, and tag line-item needs before selecting a commercial branch.
- Commercial approval. Owner: Account owner. Verify current spend from billing records. If Dext stays in contention, obtain a written practice quote against scope and usage; confirm incremental ledger cost in writing if unpublished. Separate trial evaluation from any paid authorization.
- Hubdoc hold. Owner: Account owner and authorized poster. For later evaluation only, obtain a documented no-auto-publish setup, prove a pending item causes no ledger change, and verify one correct unpaid Bill after a person's explicit publish action.
- Dext practice per-client dollar amount. Owner: customer or vendor. Ask Dext for a written practice quote covering Harbor Ledger client count, document volume, and QuickBooks Online publishing. Do not treat the business-plan price as the firm price.
- Whether Harbor Ledger can currently open multiple client files at once. Owner: customer or vendor. Confirm in the firm’s current accountant account whether multi-file tabs are available today. Do not plan the pilot around a coming-soon feature.
- Whether Harbor Ledger QuickBooks Online capture creates an unpaid supplier bill rather than a paid expense. Owner: customer or vendor. In a non-production QuickBooks Online company, upload one unpaid supplier bill, one sales invoice, and one paid receipt. Confirm the bookkeeper can review each item, that only an approved unpaid bill is saved as a bill, and that nothing posts without that person.

## 13. Toolkit and customer effort eliminated

Open the toolkit index delivered with this playbook. Generated files:

- [index.html](toolkit/index.html)
- [synthetic-pilot-documents.html](toolkit/synthetic-pilot-documents.html)
- [bill-register.csv](toolkit/bill-register.csv)
- [bill-register.html](toolkit/bill-register.html)
- [measurement-worksheet.csv](toolkit/measurement-worksheet.csv)
- [measurement-worksheet.html](toolkit/measurement-worksheet.html)
- [configuration-checklist.md](toolkit/configuration-checklist.md)
- [configuration-checklist.html](toolkit/configuration-checklist.html)
- [go-no-go-worksheet.md](toolkit/go-no-go-worksheet.md)
- [go-no-go-worksheet.html](toolkit/go-no-go-worksheet.html)
- [product-demo-questionnaire.md](toolkit/product-demo-questionnaire.md)
- [product-demo-questionnaire.html](toolkit/product-demo-questionnaire.html)
- [vendor-quotation-request.md](toolkit/vendor-quotation-request.md)
- [vendor-quotation-request.html](toolkit/vendor-quotation-request.html)

- The plan supplies official navigation for the first native test, expected outcomes and a safe fallback; the bookkeeper does not need to design those from scratch.
- Published US prices, AutoEntry scenario tiers, Simple Start restrictions, Dext practice minimum and available trial terms are already extracted. The customer needs to verify applicability, not rediscover the tables.
- The bill register, duplicate rule, test cases and measurement definitions are ready to copy. Actual labor reduction remains unmeasured.
