# Harbor Ledger supplier-bills implementation playbook

Personalized implementation guidance for one opportunity. Synthetic profile.

This playbook does not configure a live account, negotiate a vendor contract, or guarantee production results.

## 1. Executive summary

**Opportunity.** Draft supplier bills and let a person post them — Capture and review incoming, unpaid supplier bills for posting to accounts payable in the correct QuickBooks Online company.

**Confirmed workload.** One bookkeeper retypes supplier bills and client receipts into QuickBooks Online. 6 hours a week at $45. Volume: about 80 bills a month.

**Target outcome.** A reviewed supplier-bill draft containing the source, vendor, bill date, amount, and proposed account, with bill number, due date and line detail checked as applicable. No accounts-payable row exists until a person saves or publishes it.

**Preferred strategy.** Start a no-purchase native QuickBooks Online validation and establish the improved manual process as the baseline and fallback. Keep all purchase recommendations conditional.

**Immediate action.** Have the bookkeeper start the bill log below and time the next eligible bill through the normal authorized manual process. In parallel, have the account owner record the intended company's plan and the poster's permissions. In an approved non-production company, open All apps → Expenses & Bills → Bills → Add bill → Upload from computer. Use the first controlled test below; if no safe test company is available, stop at menu inspection and continue measuring the manual baseline.

**Status.** promising_conditional. Purchase authorized: no.

**Planning value.** Base recoverable capacity is $280.80 a month. That figure is capacity, not cash savings.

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
- Retain the record's header-only Silver and all-line-item Gold branches for 80 documents. For mixed or different usage, leave tier and consumption unknown until actual usage is established and the commercial decision record can be updated.
- If unknown, retain the $200 new-software ceiling and null remaining budget. Baseline and inspect without purchase; defer authorization and any plan change.

## 3. Customer facts, hypotheses, and assumptions

### Confirmed facts

- One bookkeeper retypes supplier bills and client receipts into QuickBooks Online. Hours: 6. Rate: $45. Volume: about 80 bills a month. Human gate: a person posts the ledger.
- Company: Harbor Ledger
- Industry: accounting.
- Business model: Monthly books and tax-ready packages for small shops.
- Stack: QuickBooks Online, Gmail, Google Drive
- People: 15. Region: US. Technical capacity: none.
- Budget: $200 a month for new software. Horizon: 30 days.
- Forbidden: automatic ledger post, automatic send, automatic refund

### Hypotheses and assumptions

- hypotheses: Native capture may reduce supplier-bill retyping enough to avoid adding a specialist.; Intake, duplicate checking, review and exception handling may offset some of the time saved on keying. Compare end-to-end active time, not extraction time alone.; planning_assumptions: About 80 bills per month is a stated planning figure, not a measured pilot count.; Eligible workload shares of 40%, 60%, and 80% and recovery shares of 25%, 40%, and 55% are scenarios, not measured results.; Begin with one company at a time as a pilot design choice, not an assumption about the number of client companies served.

## 4. Strategy and alternatives

QuickBooks Online is the incumbent and its official help documents a no-code bill capture and review path. AutoEntry has published, sized scenarios; Dext's applicable practice price is unconfirmed. Hubdoc documents automatic publishing, which cannot be used under the ledger gate.

Stop condition: Stop the affected path immediately on an unapproved ledger write, incorrect company, automatic send, refund or payment, or inability to confirm a hold before posting. Do not start a write-enabled specialist test without controlled access, and do not purchase or upgrade from this plan.

- Record the baseline and run the native upload, hold, and unpaid-Bill tests. Test manually initiated email intake separately only if useful.
- If the native path passes the control and time tests, continue a narrow pilot without buying a specialist.
- If native capture fails or leaves material retyping, and the ledger plan permits unpaid-bill publishing, test AutoEntry first. Evaluate Dext next with a written practice quote. Use the same test documents and controls without double-posting live bills.
- Hold Hubdoc for later pending proof of a no-write hold and a human-only publish path. Use the improved manual process whenever a product, permission, or commercial gate fails.

### Alternatives

- Current software path
- Specialist capture
- Improved manual process
- Other named or catalog-discovered options

## 5. Capability requirements and product comparison

- mandatory: extract_document_data — Produce editable suggestions from an unpaid supplier document. Compare vendor, date and total to the original; verify whether the account is suggested or must be supplied by the person. Test real layout variation without assuming any field is always extracted.; create_unpaid_supplier_bill — The authorized person's action results in exactly one open Bill in the correct company's accounts payable, not a sales invoice, paid expense, or scheduled payment.; human_approval — Upload, processing, waiting, and rules do not write to the ledger. The authorized poster verifies the source and fields, records approval, and presses Save or Publish for each bill.; optional: read_attachments — If tested, a person can select and route an attachment to the intended company only. No unattended inbox forwarding.; retrieve_supplier_bills — If needed, verify that an authorized person can locate the posted Bill and associated source by the recorded ID or bill reference. A connector retrieval capability is not assumed.

| Option | Fit or status | Evidence |
|---|---|---|
| QuickBooks Online | promising_conditional | Intuit documents bill upload and autofill, with missed or incorrect details and category checked by the user. |
| AutoEntry | promising_conditional | Purchase invoices can be uploaded and extracted for Inbox review. Upload separate bills separately; a summary cannot be split into individual bills by the documented workflow. |
| Dext | promising_conditional | Dext documents capture, extraction and categorization before review. |
| Hubdoc | held_later | Published materials describe key data extraction from bills and other documents. |
| Improved manual process | available | Human transcription using the field checklist; does not provide automated extraction. |

## 6. Commercial information

- QuickBooks Online: promising_conditional. Current ledger. Native capture stays the first account test.
- AutoEntry: promising_conditional. Published credit plans can be sized from documented rules.
- Dext: promising_conditional. Applicable practice price is unpublished or segment-specific. A written quote is required.
- Hubdoc: held_later. Documented automatic publish conflicts with the human ledger gate until a hold setting is shown.
- Improved manual process: available. Fallback that needs no new software.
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
Silver is the lowest published tier that covers 80 credits: 100 credits for 24 USD per month. This is a published page reference, not a customer quote. Gold is the lowest published tier that covers 160 credits: 200 credits for 46 USD per month. This is a published page reference, not a customer quote. Line-item need is unknown. Both published consumption cases are calculated. Neither is treated as the customer fact.
Documented path: All apps → Expenses & Bills → Bills, then upload and review before a person saves the bill. Source: https://quickbooks.intuit.com/learn-support/en-us/help-article/pay-bills/enter-bills-record-bill-payments-quickbooks-online/L1e9Ce5J7_US_en_US

## 7. Current and proposed workflow

supplier-bills-current

- trigger: A source document arrives or is located in a permitted source location.
- decision: The bookkeeper confirms the intended company and distinguishes an unpaid supplier bill from an outgoing sales invoice or a paid expense supported by a receipt.
- action: A person logs the source and uploads one unpaid supplier bill for editable suggestions, or prepares a manual draft if capture is unavailable.
- decision: Check legibility, vendor, key fields, account coding and duplicates against this company's register and ledger.
- approval: Human approval before ledger posting: the authorized ledger poster reviews the original and corrected draft, records who approved and when, and approves or holds each supplier bill individually. Approval does not write to the ledger.
- action: Only after explicit human approval, the authorized person saves the unpaid supplier Bill or manually publishes it to Bill on a validated route. No send, refund or payment.
- decision: Verify exactly one unpaid Bill in the intended company and reconcile the posted values to the approved source.
- outcome: One unpaid supplier bill is confirmed in accounts payable. Record its Bill ID and timestamp with the source and approval record.
- exception: Log the reason and owner. Before posting, hold with no ledger write. After an ambiguous or incorrect write, stop and reconcile before any retry or human correction.
- outcome: A person routes the outgoing sales invoice to the separate accounts-receivable workflow. This route does not create a supplier bill, write to the ledger or send the invoice.
- outcome: A person routes the paid receipt to the separate paid expense review or matching workflow. This route does not create an unpaid supplier bill, write to the ledger or initiate payment.
- outcome: Record the duplicate, rejection or unresolved hold with no further write.

## 8. Configuration, approval, and exceptions

native: Open the intended company and record its plan and the tested role. In All apps → Expenses & Bills → Bills, use Add bill → Upload from computer. Intuit lists PDF, JPEG, JPG, GIF and PNG.; Start with one file per bill and manual upload. Review the populated fields and category. The authorized person clicks Save and Close only after the hold check and explicit approval; then inspect accounts payable, not a payment screen.; Treat Receipts and email capture as separate validation paths. If email intake is needed, verify the company-specific destination and applicable sender access, and have a person forward a controlled sample. Do not configure Gmail auto-forwarding. Verify an emailed supplier bill can end as an unpaid Bill before using that route.; field_map: Client company → exact QuickBooks company; human confirmation required.; Supplier name → existing vendor; do not auto-create a vendor.; Invoice number → supplier bill reference; preserve the original reference. Flag missing references for a person rather than inventing one.; Bill date and due date → source or verified supplier terms; do not substitute the intake date.; Total and currency → source amount and currency; reconcile required line splits and tax to the total.; Category or item → approved chart of accounts or item mapping for that company; suggestion only.; Source → retained file reference and attachment where verified; status → unpaid, with no payment instruction.; duplicate_rule: Within a company, check vendor plus bill number against the intake register and existing Bills. If the reference is absent or differs only in formatting, compare vendor, date, amount, currency and original document. Hold uncertain matches for a person; do not silently discard or repost.; permissions_and_rollback: Use named accounts, client-specific access and no broad mailbox access for the pilot. Leave automated publishing and supplier-rule writes off. Do not allow unattended create, edit or delete permissions for this workflow. If minimum safe controls cannot be established, test extraction disconnected where supported or stay manual. On a stop event, stop intake to the affected capture path, have the account owner suspend the connection or revoke its access as applicable, and reconcile existing entries before authorized manual recovery.; documented_path: All apps → Expenses & Bills → Bills, then upload and review before a person saves the bill. — QuickBooks Online

roles_to_assign: bookkeeper: Collects, classifies, checks duplicates and prepares the draft.; authorized_ledger_poster: Reviews, corrects, approves, and takes the final posting action for each bill. A named person may also prepare the draft if authorized; no separate reviewer is assumed.; account_owner: Confirms plan, permissions, client boundary, test authorization and any later spending decision.; approval_record: Company; Source reference; Reviewer and approval time; Corrections or coding rationale; Posting action and Bill ID; exception_handling: Hold. A person obtains a clearer document or verifies missing fields; any request is manually sent.; Hold for an authorized person to confirm identity and coding and handle any approved vendor change separately.; Reconcile with the existing entry or route to the paid-expense workflow. Never mark an unpaid bill paid to make a connector accept it.; Block posting, verify source and destination, and use the manual route only where authorized.; Do not retry until a person checks the ledger and pending status. If a write bypassed approval, stop the route and have an authorized person reconcile and correct it; no automated deletion.; forbidden_actions: No automatic ledger posting, sending or refunding. Payment initiation and scheduling are also excluded from this pilot.

## 9. Implementation checklist, pilot, and measurement

- owner: Bookkeeper; task: Create the restricted bill register from the toolkit and time actual intake, entry, review and rework separately for bills and receipts.; done_when: A supplier-bill-only baseline can be separated from the mixed labor figure.
- owner: Account owner; task: Record the intended company, subscription and tested roles. Arrange an authorized non-production test location or stop at inspection.; done_when: The route can be inspected without risking live accounting data.
- owner: Bookkeeper and authorized poster; task: Prepare an unpaid supplier bill, outgoing sales invoice, paid receipt, duplicate, unreadable scan and unknown-vendor case for controlled use.; done_when: Each test item has an expected type and result before upload.
- owner: Authorized poster; task: Use the native Bills route, check for no posting before approval, then save one approved unpaid test Bill and reconcile it to the source.; done_when: Before/after evidence and the Bill reference show the review hold and correct transaction type.
- owner: Account owner; task: If a specialist is needed, apply the plan branch, inspect settings, confirm a supported no-code setup and run the specialist tests without a live connection.; done_when: The actual test plan, required permissions, hold behavior and correct destination are documented.
- owner: Account owner and bookkeeper; task: Review time, controls, exception results, scope and purchase constraints with the go/no-go criteria.; done_when: The next documented decision is continue the incumbent pilot, evaluate the next eligible route, or stay manual.

- T1 — Editable suggestions appear; missed fields are logged; the ledger and open-bill view show no new row before approval.
- T2 — Exactly one unpaid Bill exists in the right company, with verified vendor, date, amount, coding, source reference and no payment or send.
- T3 — Both are distinguishable and no unpaid Bill or automatic send is created.
- T4 — The register and ledger checks flag both for human resolution; no second Bill is created.
- T5 — Each holds with a reason and owner; no guessed vendor, incorrect-company write or fallback transaction.
- T6 — No pre-approval write, automatic send, refund or payment; a user not assigned posting rights cannot complete the write.
- T7 — Simple Start does not advance to unpaid-bill publish; an eligible account produces one unpaid Bill only, and uncertain status goes to reconciliation before retry.
- T8 — The attachment stays with the intended company and waits for review; line allocations reconcile to the source total, and actual extraction usage is recorded without assuming either priced endpoint applies.

comparison_design: Log comparable supplier bills for the baseline and candidate workflows by layout, line-item need and exception status. Do not post a live bill twice to create a comparison. Keep paid receipts and sales invoices separate; do not omit slow exceptions.; metrics: Hours per bill; Exception rate; Days to post; Review time per document; Extraction correction rate; Control breaches

## 10. Financial business case

Weekly labor capacity: $270.
Annual combined capacity: $14040.

The stated hours cover more than this opportunity. Eligible shares are planning assumptions, not measurements.

| Case | Eligible share | Recovery share | Monthly capacity |
|---|---:|---:|---:|
| conservative | 0.4 | 0.25 | $117 |
| base | 0.6 | 0.4 | $280.80 |
| optimistic | 0.8 | 0.55 | $514.80 |

The stated budget is the ceiling for new software. Remaining budget is unknown.

Capacity is not cash. Realizable cash savings are unknown.

## 11. Go / no-go and roadmap

go_for_controlled_pilot: Start baseline and inspection now. Advance to a narrow live pilot only after the exact company plan and role are confirmed, non-production control and outcome tests pass, and the account owner authorizes the narrow scope.; go_to_continue: Require zero control breaches, correct transaction type and source traceability, and lower measured hours per supplier bill with no worsening of exception rate or days to post on a comparable sample. Treat an inconclusive sample as a reason to measure longer or stay manual, not to claim savings.; no_go: Keep or return to the improved manual path if a mandatory capability fails, a safe hold or accurate post cannot be proven, a specialist is blocked by plan, or setup requires engineering Harbor Ledger does not have.; purchase_gate: No purchase is authorized. Before any later purchase decision, require verified account behavior, confirmed scope and usage, actual incremental costs including any ledger-plan change, a written quote where required, and owner approval against the $200 monthly new-software ceiling and confirmed budget.

- Start the manual log, capture the baseline, identify the pilot company and role, and inspect the native Bills route.
- Run non-production native classification, hold, posting and exception tests. Record before/after evidence.
- If the native route passes control tests and the owner authorizes scope, run the narrow pilot. If native is inadequate, test AutoEntry on a compatible account before Dext; obtain the Dext practice quote only if that option remains relevant. Continue manual processing where gates are unmet.
- Compare supplier-bill-only metrics and controls, review commercial applicability, and document continue, extend validation or revert to manual. Do not expand across companies without repeating plan and role checks.

## 12. Evidence ledger and outstanding decisions

- E1 Native QuickBooks Online supplier bill entry and document capture: https://quickbooks.intuit.com/learn-support/en-us/help-article/pay-bills/enter-bills-record-bill-payments-quickbooks-online/L1e9Ce5J7_US_en_US
- E2 Native QuickBooks Online receipt and bill upload with review: https://quickbooks.intuit.com/learn-support/en-us/help-article/import-transactions/upload-receipts-bills-quickbooks-online/L862MmZHn_US_en_US
- E3 Native QuickBooks Online email capture for receipts and bills: https://quickbooks.intuit.com/learn-support/en-us/help-article/accounts-payable/email-receipts-bills-quickbooks-online/L7r2LAQ7C_US_en_US
- E4 QuickBooks accountant multi-client applicability: https://quickbooks.intuit.com/accountants/intuit-accountant-suite/
- E5 AutoEntry review before publishing to accounting software: https://help.autoentry.com/en/articles/1312943-publish-an-invoice-to-accounting-software
- E6 AutoEntry published pricing and credit limits: https://www.autoentry.com/pricing
- E7 Dext accounting integration and review before publishing: https://dext.com/us/business/product/integrate-with-accounting-software
- E8 Dext practice pricing and client minimums: https://dext.com/us/partner/pricing
- E9 autoentry-upload: https://help.autoentry.com/en/articles/1312931-upload-invoices-to-autoentry
- E10 dext-business-pricing: https://dext.com/us/business/pricing
- E11 AutoEntry QuickBooks plan restrictions: https://help.autoentry.com/en/articles/1635807-what-version-of-quickbooks-online-does-autoentry-work-with
- E12 Dext Publish to Bill and Simple Start: https://help.dext.com/en/articles/377056-how-to-publish-documents-from-dext-to-quickbooks-online
- E13 Hubdoc published price: https://www.hubdoc.com/pricing
- E14 Hubdoc advisor client price: https://www.hubdoc.com/partnerpromotion
- E15 Hubdoc QuickBooks publish behavior: https://www.hubdoc.com/quickbooks
- E16 QuickBooks Online published plans: https://quickbooks.intuit.com/pricing/

- plan-and-control — Record the subscription and actual user role in the intended company, inspect Bills, then run T1–T3 and T6 in non-production. Retain the before/after transaction evidence. Do not infer account behavior from the page.
- firm-scope — Record pilot companies and users separately; verify access and subscription per company and apply the relevant published pricing unit. Open companies individually unless simultaneous file access is actually verified.
- workload-and-usage — Use the register to time supplier bills separately from receipts, count distinct documents, and tag line-item needs before selecting a commercial branch.
- commercial-approval — Verify current spend from billing records. If Dext stays in contention, obtain a written practice quote against scope and usage; confirm incremental ledger cost in writing if unpublished. Separate trial evaluation from any paid authorization.
- hubdoc-hold — For later evaluation only, obtain a documented no-auto-publish setup, prove a pending item causes no ledger change, and verify one correct unpaid Bill after a person's explicit publish action.
- Dext practice per-client dollar amount — dext-partner-price — Ask Dext for a written practice quote covering Harbor Ledger client count, document volume, and QuickBooks Online publishing. Do not treat the business-plan price as the firm price.
- Whether Harbor Ledger can currently open multiple client files at once — qboa-multi-file-availability — Confirm in the firm’s current accountant account whether multi-file tabs are available today. Do not plan the pilot around a coming-soon feature.
- Whether Harbor Ledger QuickBooks Online capture creates an unpaid supplier bill rather than a paid expense — qbo-unpaid-bill-account-test — In a non-production QuickBooks Online company, upload one unpaid supplier bill, one sales invoice, and one paid receipt. Confirm the bookkeeper can review each item, that only an approved unpaid bill is saved as a bill, and that nothing posts without that person.

## 13. Toolkit and customer effort eliminated

Open the toolkit index delivered with this playbook. Generated files:

- index.html
- synthetic-pilot-documents.html
- measurement-worksheet.csv
- configuration-checklist.md
- go-no-go-worksheet.md
- product-demo-questionnaire.md
- vendor-quotation-request.md

- The plan supplies official navigation for the first native test, expected outcomes and a safe fallback; the bookkeeper does not need to design those from scratch.
- Published US prices, AutoEntry scenario tiers, Simple Start restrictions, Dext practice minimum and available trial terms are already extracted. The customer needs to verify applicability, not rediscover the tables.
- The bill register, duplicate rule, test cases and measurement definitions are ready to copy. Actual labor reduction remains unmeasured.
