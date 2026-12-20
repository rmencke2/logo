# Harbor Ledger supplier-bills implementation playbook

Personalized implementation guidance for one opportunity. Synthetic profile.

This playbook does not configure a live account, negotiate a vendor contract, or guarantee production results.

## 1. Executive summary

**Opportunity.** Draft supplier bills and let a person post them — Unpaid supplier bills only. Suggest vendor, bill date, amount, and account for review, then leave the ledger write to the authorized bookkeeper.

**Target outcome.** A source-linked, corrected bill draft and an approval record before an authorized bookkeeper manually saves the bill in QuickBooks Online.

**Preferred strategy.** Start with the improved manual process. Test the existing QuickBooks Online capture path first in a non-production file. Keep AutoEntry and Dext as conditional specialist alternatives, not purchase recommendations.

**Immediate action.** The bookkeeper creates a restricted bill register using an already approved workspace, then times the next unpaid supplier bills handled through the existing human-posted QuickBooks process. Start without changing settings, installing software, or sharing documents with a new vendor.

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

- If the edition remains unknown, start the manual baseline and run D1 when account access is available. Do not assume native capture eligibility or upgrade.
- If the count remains unknown, use a single file for non-production testing only. Do not extrapolate to practice pricing or add connections; complete D2 before live scope or pricing approval.
- If the split remains unknown, keep eligible shares as planning assumptions and collect a bill-only time log under D3. Do not claim measured capacity or cash savings.
- If usage remains unknown, test simple single-coding synthetic bills, route split coding to manual review, and complete D4 before relying on credit or document limits.
- If spend remains unknown, keep remaining budget null and make no purchase recommendation. Start without new software and complete D5 before any spend decision.

## 3. Customer facts, hypotheses, and assumptions

### Confirmed facts

- company_name: Harbor Ledger
- industry: accounting
- people: 15
- region: US
- stack: QuickBooks Online; Gmail; Google Drive
- technical: none
- budget_monthly_usd: 200
- horizon_days: 30
- workflows: supplier-bills — One bookkeeper retypes supplier bills and client receipts into QuickBooks Online.
- forbidden: auto_post_ledger; auto_send; auto_refund
- goals: Reduce retyping of supplier bills
- residency_required: 
- synthetic: true

### Hypotheses and assumptions

- hypotheses: Capture could reduce retyping if reviewing and correcting suggestions takes less time than typing the bill from scratch.; A single-client pilot with manual document selection should make posting and file-routing errors easier to detect.; planning_assumptions: The eligible workload and recovery shares in finance are planning assumptions, not measurements.; The proposed process uses an authorized bookkeeper and an account owner or administrator. These are roles to assign, not confirmed permissions or additional staff.; unknowns: QuickBooks Online edition, enabled features, account permissions, and capture behavior in the intended company file.; Pilot client and seat count, need for line items, baseline supplier-bill effort, current software spend, and remaining budget.; Current intake location by client and any applicable client-data handling or residency requirements.

## 4. Strategy and alternatives

The existing stack supports a useful baseline now. Testing native capture first avoids a new connection or procurement step, while the manual fallback keeps the human posting control intact.

Stop condition: Stop assisted capture on any unapproved ledger write, wrong company or transaction type, unauthorized outbound action, or inability to demonstrate the human gate. Return to manual processing and have the authorized person reconcile any affected records. Do not proceed with a live capture pilot if an appropriate test environment or client-data authorization is unavailable.

- Assign an account owner and authorized poster; separate unpaid bills from sales invoices and paid receipts; record the manual baseline.
- Inspect the intended QuickBooks edition and permissions, then run the synthetic-document tests in a permitted non-production company. Start with manual upload rather than email routing.
- If native capture passes, obtain owner approval for a limited live comparison in one explicitly selected client file. If native capture fails, keep the manual process and consider specialist extraction without ledger write access.
- Decide at day 30 using the control tests, observed workload metrics, and any applicable written pricing. Keep the improved manual process if a gate remains open.

### Alternatives

- Current process, unchanged — Preserves the existing QuickBooks path but leaves retyping and the supplier-bill baseline unresolved.
- Improved manual process — Use a controlled intake register, source links, and a consistent duplicate and review checklist. It requires no new subscription, does not automate extraction, and can start now.
- QuickBooks Online native capture — First account test because QuickBooks is already in use. The ability to review extracted fields and save only an approved, unpaid supplier bill remains conditional.
- Specialist extraction — Evaluate AutoEntry or Dext if native capture fails or leaves too much retyping. Prefer reviewed extracted data with manual QuickBooks posting; keep write-enabled integrations out of the proposed pilot.

## 5. Capability requirements and product comparison

- mandatory: extract_document_data — Present candidate vendor, bill date, and amount against the source document. Verify whether an account can be suggested; if not, use a person-selected account from the target client's chart and record that limitation. Never fill a missing required field by guesswork.; create_unpaid_supplier_bill — After review, an authorized person explicitly saves a Bill in the correct QuickBooks Online company. Verify that the transaction is open and unpaid and is not a sales invoice, paid Expense, or bill payment. A reviewed image or export alone does not meet this requirement.; human_approval — A named authorized person reviews the source and records approval before the intentional ledger write. Upload, waiting, rejection, extraction, and draft preparation must not write to the ledger.; optional: read_attachments; retrieve_supplier_bills

| Option | Fit or status | Evidence |
|---|---|---|
| QuickBooks Online with Gmail or Google Drive intake | Test a manual upload in one authorized non-production file. Do not turn on forwarding, rely on multi-file tabs, or treat Gmail or Drive as extraction or posting tools. | Official help topics cover bill entry, document upload, and email intake; the supplied evidence summary describes extraction and review. The excerpts do not show the exact fields, edition eligibility, or the intended account's behavior. |
| AutoEntry | A specialist worth testing if native capture falls short. Confirm the account scope, setup support, transaction result, and applicable credits before any commitment. | The official help excerpts document purchase-invoice upload and a path to download extracted invoice data. Field completeness, account suggestions, and line-item applicability remain unverified. |
| Dext | Conditional specialist alternative. Obtain applicable practice terms and verify configuration before live data is shared. | The official integration excerpt lists receipt and invoice capture. It does not establish the supplier-bill field set or account suggestions for a practice account. |
| Improved manual process in the existing stack |  | Not automated; the bookkeeper reads and enters the fields. |
| Other named or discovered options | The supplied material does not establish a relevant end-to-end workflow for CorpusIQ, Zapier, n8n, Receiptor MCP, or the catalog listing called Receipt Extraction. Catalog discovery is not capability or availability evidence. Xero is not the confirmed ledger and no migration is proposed. A developer install is not a fit for the proposed pilot. |  |

## 6. Commercial information

- QuickBooks Online — Check the existing subscription, invoice, and intended company edition. If a change is needed, confirm the applicable published price and obtain a written quote for any required unpublished charge. — The supplied US pricing excerpt shows a $0/month Free plan for one user with no accountant access. It does not establish Harbor Ledger's plan, the cost of a qualifying edition, or the incremental cost of using capture.
- AutoEntry — Confirm how purchase bills, line items, retries, and any overage count under the applicable plan; verify coverage by client and seat. A written quote is required for unpublished applicable charges. — The supplied global page metadata shows '$ 13 per month'. The packet does not establish the applicable US practice tier, included credits, or the charges for this pilot.
- Dext — A written practice quote is required. It must cover the relevant client and seat count, document volume, applicable minimum, QuickBooks use, setup charges, and recurring terms. — The supplied US business page metadata shows '$ 25.21 Per Month'; it is not a practice price. The unresolved-evidence record reports practice pricing per client with a 10-client minimum; the per-client dollar amount was not available in the supplied excerpt.
- Improved manual process — No new subscription is proposed. Existing spend and staff time are not zero.

## 7. Current and proposed workflow

supplier-bills-current — One bookkeeper retypes supplier bills and client receipts into QuickBooks Online. Intake channel, transaction classification steps, and timing by document type are not confirmed.

- trigger: Log an incoming document
- decision: Classify as unpaid supplier bill, sales invoice, or paid expense
- outcome: Route sales invoice to its separate workflow
- outcome: Route paid receipt or paid expense to its separate workflow
- decision: Check whether supplier bill capture is validated and authorized
- action: Capture suggested fields without posting
- action: Prepare a manual supplier bill draft
- decision: Check the draft, company, and duplicates
- exception: Hold for human resolution without posting
- approval: Human approval of the unpaid supplier bill before posting
- action: Authorized bookkeeper manually saves the approved Bill
- decision: Verify exactly one open unpaid supplier bill
- outcome: Record the confirmed unpaid supplier bill
- outcome: Close duplicate or rejected document without posting
- exception: Stop and reconcile an unexpected ledger result

## 8. Configuration, approval, and exceptions

intake: Start with one explicit client file and a restricted register. Manually select the source from its approved location. Do not enable automatic forwarding, mailbox-wide access, unattended publishing, or a connector with ledger write or delete access.; field_map: source: Supplier name; destination: Existing vendor in the selected company; rule: Review the match; hold unknown vendors. Do not create a vendor automatically.; source: Supplier bill number, bill date, due date when present; destination: Bill reference, bill date, and due date; rule: Check against the source; hold missing references or ambiguous dates for human resolution.; source: Invoice currency, total, and applicable split details; destination: Bill currency, total, and approved lines; rule: Reconcile to the source. Route mixed coding, unsupported currency, or required line items outside the validated scope to manual review.; source: Purchase description and client coding guidance; destination: Account from the client's chart of accounts; rule: Treat any suggestion as provisional. The bookkeeper chooses or confirms the account.; duplicate_rule: Check the same client, vendor, and normalized bill reference in the register and existing QuickBooks bills. If the reference is absent or ambiguous, flag similar vendor, amount, currency, and date for review. Never auto-merge, delete, or repost.; access_and_records: Use synthetic documents in product tests. Before any live pilot, confirm the client file, permissions, and permitted document storage and retention. Keep a restricted source reference and approval record; do not copy client documents to a new service without authorization.

approval_record: Record the source reference, company, proposed vendor/reference/date/amount/account, final corrections, reviewer, approval time, and eventual Bill reference. Any change after approval requires renewed review.; posting: The authorized bookkeeper is the last actor before the ledger write. A staged item or an approval log is not permission for an automated downstream post. Where the native interface combines confirmation and save, complete review and record approval before the final intentional click.; forbidden_actions: No automated posting, sending, or refunds. Do not configure payments or automatic vendor communications. Any necessary contact, correction, void, or other ledger change is a separate intentional action by an authorized person under existing controls.; exception_handling: Unreadable scan: hold; use a clearer source or close without posting.; Unknown vendor or account: hold until an authorized person confirms the mapping or handles any master-data change separately.; Suspected duplicate: compare the source and existing record before clearing or closing it.; Wrong company, unexpected write, or uncertain save: stop, inspect the ledger, and resolve before resuming. Do not retry blindly.

## 9. Implementation checklist, pilot, and measurement

- Start the restricted register; classify recent incoming documents and time the existing unpaid-bill process without changing how authorized posts are made.
- Record the intended test company and edition, identify the authorized poster, and confirm a permitted non-production environment. Inspect capture and publishing settings before uploading.
- Use synthetic cases to run the test suite. Compare the ledger or transaction activity before capture, after capture, on rejection, and after the authorized save.
- If native capture fails, validate a specialist's non-posting extraction route and applicable commercial terms without connecting a live ledger.
- Authorize a bounded one-client live comparison only after controls pass; record scope, data handling, metrics, and the switch back to manual processing.

- T1 — One synthetic unpaid supplier bill for an existing vendor in the test file. — The source and candidate fields can be reviewed and corrected. The ledger is unchanged before explicit save. After approval and intentional save there is exactly one open unpaid Bill in the correct company.
- T2 — One synthetic sales invoice and one paid receipt. In non-production, test classification and, if the capture interface is being evaluated, verify that staging these items does not write transactions. — Neither enters the supplier-bill posting flow or creates an unpaid Bill, sales invoice, or paid Expense through this workflow.
- T3 — Upload a bill, leave it unapproved, then reject it. Check the ledger and available activity records at each step. — No ledger write, payment, refund, or outbound message. A rejected item cannot proceed without a fresh review.
- T4 — Resubmit the posted synthetic bill and a filename variant with the same vendor and reference. — The duplicate check flags both; the count of posted Bills is unchanged. An uncertain result is held rather than retried.
- T5 — Test an unreadable bill, unknown vendor, ambiguous client, and a bill requiring unsupported split coding. — Each is held for an authorized person. No ledger row, vendor, or account is created automatically.
- T6 — Try the intake with a source labeled for a different client and verify the posting permission for the assigned role. — A mismatched file is blocked by review before upload or save, and only the authorized person takes the final write action.
- T7 — For any specialist path, review extracted data without a write-enabled ledger connection, then have the bookkeeper enter the approved Bill in the QuickBooks test file. — Review, export or transfer, and manual posting work without an engineer; only the bookkeeper's save creates the correct unpaid Bill. Record time spent transferring fields.

baseline_and_comparison: Use the improved manual process as the baseline and compare with one validated assisted path in the same client file and comparable bill types. Proposed target: log 20 consecutive eligible documents per path if available within 30 days. Never post the same live bill twice for comparison. Report sample size and document mix; a short or unrepresentative sample does not support expansion.; log_fields: Client/file identifier; Source reference; Document type; Intake time; Manual or assisted path; Hands-on minutes by step; Suggested fields corrected; Exception reason and resolution; Approval actor and time; Posting time; QuickBooks Bill reference; Final disposition; metrics: Hours per bill; Exception rate; Days to post; Extraction correction rate; Control compliance

## 10. Financial business case

Weekly labor capacity: $270.

The stated hours cover more than this opportunity. Eligible shares are planning assumptions, not measurements.

| Case | Eligible share | Recovery share | Monthly capacity |
|---|---:|---:|---:|
| conservative | 0.4 | 0.25 | $117 |
| base | 0.6 | 0.4 | $280.80 |
| optimistic | 0.8 | 0.55 | $514.80 |

The stated budget is the ceiling for new software. Remaining budget is unknown.

Capacity is not cash. Realizable cash savings are unknown.

## 11. Go / no-go and roadmap

- days: 1–5; work: Start the manual register, separate document types, establish timing, and identify the intended company and poster.
- days: 6–12; work: Run the native upload and human-posting tests in non-production. Keep production intake and posting unchanged.
- days: 13–23; work: If native passes and the owner approves, run the bounded live comparison. Otherwise keep the manual process and, where feasible, test specialist extraction with synthetic documents and no ledger write connection. Obtain any required written pricing.
- days: 24–30; work: Reconcile all pilot items, compare timing and exceptions, check commercial and data-handling conditions, and document a continue, extend, or stop decision. Extend measurement rather than scale on insufficient evidence.

## 12. Evidence ledger and outstanding decisions

- E1: https://quickbooks.intuit.com/learn-support/en-us/help-article/pay-bills/enter-bills-record-bill-payments-quickbooks-online/L1e9Ce5J7_US_en_US
- E2: https://quickbooks.intuit.com/learn-support/en-us/help-article/import-transactions/upload-receipts-bills-quickbooks-online/L862MmZHn_US_en_US
- E3: https://quickbooks.intuit.com/learn-support/en-us/help-article/accounts-payable/email-receipts-bills-quickbooks-online/L7r2LAQ7C_US_en_US
- E4: https://quickbooks.intuit.com/accountants/intuit-accountant-suite/
- E5: https://quickbooks.intuit.com/pricing/?cid=CSSDR229-OHH-US-QBO-GEN-NA-GNS-EDU-NA-FY26RedesignLaunchOHEADERUKNNavLink
- E6: https://help.autoentry.com/en/articles/1312931-upload-invoices-to-autoentry
- E7: https://help.autoentry.com/en/articles/1312943-publish-an-invoice-to-accounting-software
- E8: https://www.autoentry.com/pricing
- E9: https://dext.com/us/business/product/integrate-with-accounting-software
- E10: https://dext.com/us/partner/pricing
- E11: https://dext.com/us/business/pricing

- Confirm intended account eligibility and control behavior. — D1 — Record the edition and company ID, inspect settings and permissions with the owner, and execute T1–T6 in non-production. Do not rely on multi-file tabs.
- Establish client and seat scope and applicable terms. — D2 — List the authorized client file and user roles for the trial, compare the intended rollout count with any tier or minimum, and obtain written pricing where unpublished.
- Measure the supplier-bill share of mixed labor. — D3 — Log unpaid bills separately from paid receipts and other work, including source retrieval, entry, review, and exception minutes. Keep the supplied planning figures unchanged.
- Establish field granularity and credit or document usage. — D4 — Sample bill layouts, identify cases that require splits or line items, and confirm applicable counting and overage terms before comparing paid plans.
- Establish actual spending and affordability. — D5 — Reconcile current subscription invoices and owner budget commitments; compare the applicable new cost and any required written quote with the ceiling and observed capacity.
- Determine whether a specialist path is safe and usable. — D6 — Demonstrate a non-posting review and transfer route, run T7, and require a supported setup the bookkeeper can operate. Defer if the path needs an engineer or unattended ledger access.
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
