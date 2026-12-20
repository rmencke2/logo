# Harbor Ledger supplier-bills implementation playbook

Personalized implementation guidance for one opportunity. Synthetic profile.

This playbook does not configure a live account, negotiate a vendor contract, or guarantee production results.

## 1. Executive summary

**Opportunity.** Draft supplier bills and let a person post them — Reduce retyping of unpaid supplier bills. Suggest the supplier, bill date, amount, and expense account, then stop. An authorized person checks the source and creates the unpaid bill in QuickBooks Online.

**Target outcome.** by_day_30: Measure whether capture reduces active time per eligible supplier bill compared with a structured manual process, without slowing posting or giving up control of the ledger.; required_record: One approved source document results in one unpaid supplier Bill in accounts payable for the correct client company, with the approved vendor, dates, amount, and coding. No payment is created or scheduled.; control_outcome: Uploads, suggestions, corrections, retries, and exception handling create no ledger entries. Each posted bill is traceable to a person, source, and QuickBooks Bill reference.

**Preferred strategy.** Start with the improved manual process for baseline and fallback. Validate native QuickBooks Online capture first in an isolated company. Evaluate AutoEntry or Dext only if native capture fails a required test or does not reduce effort enough.

**Immediate action.** Today, the bookkeeper starts the supplier-bill-only intake and timing log using the existing manual process. The account owner checks the plan, permissions, and availability of a non-production company before anyone uploads test documents.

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

- Plan unknown: do D1 before enabling capture. If the plan is Simple Start, verify the Bill action and capture-to-unpaid-Bill flow with the pilot role. The supplied excerpts do not establish a Simple Start exclusion. If the required action is unavailable, do not substitute a paid expense or assume an upgrade fixes it; use approved manual bill entry where available and validate any eligible change separately. Apply the same account test on other editions.
- Scope unknown: use at most one authorized isolated company for tests, not a pricing commitment. Do D2 and apply the applicable seat and entity allowances. If Dext Practice is applicable, quote with the published 10-client minimum; if Dext Business is applicable, do not treat its five users as five client licenses.
- Split unknown: start D3 now and use the supplied eligible-workload cases as planning assumptions only. Do not attribute all six hours to supplier bills.
- Usage unknown: test both header-only and line-item cases in D4. Apply AutoEntry's one- versus two-credit rule and Dext's separate line-item allowance. If line items are needed beyond the included capacity, confirm the applicable add-on or unpublished terms before committing.
- Spend unknown: start the no-new-software baseline and do D5. Keep remaining budget null, treat $200/month only as the stated new-software ceiling, and do not purchase or upgrade.

## 3. Customer facts, hypotheses, and assumptions

### Confirmed facts

- One bookkeeper retypes supplier bills and client receipts into QuickBooks Online. Hours: 6. Rate: $45. Volume: about 80 bills a month. Human gate: ledger_post.
- Company: Harbor Ledger
- Stack: QuickBooks Online, Gmail, Google Drive
- People: 15. Region: US. Technical capacity: none.
- Budget: $200 a month for new software. Horizon: 30 days.
- Forbidden: auto_post_ledger, auto_send, auto_refund

### Hypotheses and assumptions

- hypotheses: Native QuickBooks capture could reduce retyping if the target company exposes a review step and lets an authorized person create an unpaid Bill from the captured document.; A specialist could reduce more retyping if native capture falls short, but review time, corrections, and manual transfer may offset extraction gains.; planning_assumptions: Eligible workload shares and recovery shares in finance are assumptions, not observed savings.; Start with one authorized client company and one designated reviewer/poster as a proposed pilot design, not a confirmed account or license count.; Pilot sample sizes and acceptance thresholds below are proposals, not current performance or commitments.; unknowns: Target company plan and permissions; Bill intake sources in current use; Supplier-bill share of the six hours; Pilot client and seat counts; Line-item and credit needs; Current spend; Residency requirements; Account behavior for capture, review, and posting

## 4. Strategy and alternatives

The existing ledger is the least disruptive place to test the required result. The specialist pages support further evaluation, but they do not establish behavior in Harbor Ledger's accounts. The manual process can improve intake and provide a fair benchmark without a purchase.

Stop condition: Stop assisted capture if testing cannot be isolated, upload or review writes to the ledger, a record lands in the wrong client or transaction type, or any send, payment, or refund is triggered. Also stop expansion if essential work still needs a developer or the applicable recurring cost cannot be confirmed and approved. Continue the manual process.

- Separate unpaid supplier bills from sales invoices and paid receipts. Time the existing manual work and apply the duplicate and approval checklist.
- Test native capture by manual upload with dummy documents. Check what changes before review, at review, and after the authorized person saves the bill.
- If native is unsuitable, test specialist extraction without a production ledger connection. Have the bookkeeper compare the suggestions with the source and enter the approved Bill manually in QuickBooks. Do not use connector publishing in this pilot.
- Compare safety, accuracy, active handling time, posting delays, and applicable cost. Keep the manual workflow if the evidence does not support expansion.

### Alternatives

- Existing QuickBooks Online with Gmail and Google Drive as staff-operated intake channels where applicable
- AutoEntry
- Dext
- Improved manual process

## 5. Capability requirements and product comparison

- mandatory: extract_document_data — Produce reviewable candidate supplier, bill date, amount, and account for an unpaid supplier bill. Show or flag missing fields; do not guess at unresolved vendor or coding. Test due date, reference, and lines when needed.; create_unpaid_supplier_bill — After the authorized person's explicit final save in the correct QuickBooks company, see one open supplier Bill in accounts payable. A paid expense, sales invoice, or bill payment does not qualify.; human_approval — Capture, approve-for-review, reject, retry, and duplicate handling cannot post. The designated person verifies the source and performs the final QuickBooks save for each bill.; optional: read_attachments; retrieve_supplier_bills

| Option | Fit or status | Evidence |
|---|---|---|
| QuickBooks Online | Test first, not verified ready. | Intuit documents accounts-payable bill entry, document capture and review, and email intake for receipts and bills. The supplied extraction example shows a receipt being reviewed and created or matched as an expense, not an unpaid Bill. |
| AutoEntry | Conditional extraction alternative; no connector publishing. | AutoEntry processes purchase and sales invoices. Ready items can be reviewed before integrated publishing. Without integration, a person can approve and download extracted data instead. Supplier, category, and tax coding are checks in the documented publishing flow. |
| Dext | Conditional extraction alternative; no connector publishing. | Dext describes extraction, categorization, review, and publishing to accounting software. The practice comparison lists approvals and auto-publish, among other features. That listing does not prove enforcement or availability in a particular plan. |
| Gmail and Google Drive | Optional intake and queue support. | Both are in the existing stack. The plan uses them only for human-operated intake or source storage where applicable, not as extractor or ledger tools. |
| Improved manual process | Start now and keep as fallback; no automated extraction. | Intuit documents manual accounts-payable bill entry. The proposed improvements are an intake log, classification, duplicate check, standardized coding review, and a recorded human save. |
| Other packet leads | Do not migrate ledgers, install a developer workflow, or grant a new connector access on this evidence. | The packet names Xero, CorpusIQ, Zapier, n8n, Receipt Extraction, and Receiptor MCP. The supplied official pages do not establish an end-to-end fit for these leads. |

## 6. Commercial information

- QuickBooks Online and Intuit Accountant Suite — currency: USD; simple_start: regular_monthly: 38; promotional_monthly: 19; promotion_months: 3; users: 1; accountant_access: 2; essentials: regular_monthly: 85; promotional_monthly: 42.5; promotion_months: 3; users: 3; accountant_access: 2; other_price_details: The supplied pricing extraction also contains $0, $1, and $140 without enough adjacent context to assign a plan or term. The excerpt shows a $0.50 standard ACH charge above monthly allotments; bill payment is out of scope.; accountant_suite: Core has no monthly recurring firm fee. Intuit says Accelerate beta access is extended through March 2027, with first charges beginning on regular billing dates in March 2027; it remains free for ProPartner Premier and above. No applicable paid Accelerate amount is supplied. — Test the existing entitlement first. Do not infer from receipt capture, sales invoicing, or bill pay that a given plan supports the required capture-to-Bill flow. If a change is needed, use the published tier figures for screening and obtain a written quote for any needed unpublished accountant or client terms. Do not authorize an upgrade here.
- AutoEntry — us_bronze: monthly_usd_excluding_tax: 13; credits_per_month: 50; usd_per_credit_shown: 0.26; us_silver: monthly_usd_excluding_tax: 24; credits_per_month: 100; usd_per_credit_shown: 0.24; trial_free_credits: 25; terms: Unlimited users on the shown plans; unused credits can be kept for up to 90 days; downgrade or pause is advertised. A sales or purchase invoice uses one credit, or two if it has line items.; other_bronze_prices_shown_excluding_tax: GBP: 15.45; EUR: 18.75; CAD: 19; AUD: 23.4; NZD: 24.4 — If all 80 monthly bills are eligible purchase invoices on one allowance, header-only processing uses 80 credits, within Silver but not Bronze. If all 80 take two credits, they use 160, above both shown US tiers. The 25-credit trial covers up to 25 one-credit or 12 two-credit invoices. Do not use unlabeled extracted amounts as higher-tier prices; obtain a written quote if the required tier, extra credits, or practice/client terms are unpublished in the supplied material.
- Dext Business — displayed_monthly_equivalent_usd_excluding_tax: 25.21; billed_annually_usd_excluding_tax: 302.5; annual_discount_claim: Up to 20% less with an annual subscription.; documents_per_month: 250; users: 5; free_credits_shown: bank_statement_sheets: 10; line_item_documents: 5; supplier_statement_extractions: 5; trial: Free trial offered; this excerpt does not give a business trial length.; add_ons_usd: ai_assist: $10.50/month until January 31, 2027; commerce_lite: From $7.50/month; vault: Free up to 100 MB; additional storage from $4/month; line_item_extraction: From $20.50/month or $0.50/document pay as you go; supplier_statement_extraction: From $20.50/month or $0.50/document pay as you go; bank_statement_extraction: From $13/month or $0.32/document pay as you go — Use this price only if the business offer applies to the pilot entities and seats. This is annual billing, not a confirmed month-to-month charge or a practice price. Dext directs customers with more than five business entities to bespoke pricing; obtain a written quote for that scope or another needed unpublished term.
- Dext Practice — plans: Essentials; Advanced; minimum_clients: 10; billing: Per client per month, excludes tax; annual subscription billed monthly.; trial_days: 14; listed_add_ons: ai_assist: $7/client shown; data_health_and_insights: $7.50/client/month; commerce_lite: $7.50/client/month — Do not assume a single-client pilot gets single-client practice billing. A written practice quote is required for the base price, client count, document and line-item usage, and QuickBooks workflow. Do not substitute the business price or an add-on price.
- Improved manual process — No new software required for the proposed process using existing tools. Current subscriptions and staff time still apply.
- US Dollar Bronze: 50 credits, $13 per month. Published page reference, not a contract.
- US Dollar Silver: 100 credits, $24 per month. Published page reference, not a contract.
- US Dollar Gold: 200 credits, $46 per month. Published page reference, not a contract.
- US Dollar Platinum: 500 credits, $103 per month. Published page reference, not a contract.
- US Dollar Diamond: 1500 credits, $298 per month. Published page reference, not a contract.
- Published-plan reconciliation: if a sizing note stops at the first shown tiers, use the published US plan extracts above. A higher published tier is not an unpublished quote.

## 7. Current and proposed workflow

The bookkeeper retypes supplier bills and client receipts into QuickBooks Online. Source routing and the current verification steps are not stated.

- trigger: Source document arrives or is found
- decision: Classify: unpaid supplier bill, sales invoice, or paid expense
- action: Draft unpaid supplier bill fields without posting
- decision: Check source, required fields, and duplicates
- approval: Human approval required before ledger posting
- action: Authorized person manually posts the approved supplier Bill
- exception: Hold and reconcile failed or uncertain items
- outcome: Sales invoice routed out without posting or sending
- outcome: Paid receipt or paid expense routed out without posting
- outcome: Duplicate, rejection, or hold closed without posting
- outcome: One open unpaid supplier Bill confirmed in accounts payable

## 8. Configuration, approval, and exceptions

intake: Use a client-specific restricted queue and source reference. Start with person-selected files and dummy documents. Do not create Gmail forwarding rules, shared ingestion across client companies, or automated external messages.; field_map: Map supplier to an existing vendor in the correct company. If unclear or absent, hold for a person; never auto-create a vendor.; Map source invoice number to bill reference, invoice date to bill date, and source due date to bill due date when present. Flag missing or ambiguous dates rather than inventing values.; Capture total and currency, reconcile subtotal, tax, and lines where applicable, and verify unpaid status. The authorized reviewer checks the suggested expense account against that client's chart of accounts.; Record source reference, approver, changes to extracted fields, and final QuickBooks Bill reference. Keep review items separate from posted records.; duplicate_rule: Check the intake queue and existing QuickBooks bills using client company, vendor, and normalized invoice reference. If no reference is present, check vendor, date, and amount. Hold suspected duplicates, including repeat uploads, rather than merging, deleting, or reposting.; permissions: Use named access and the smallest practical scope. Limit ledger write access to authorized staff. Leave publishing connectors, auto-entry rules affecting the pilot, payment and refund automation, and automated sending out of the pilot. If a capture mode cannot be isolated from automated writing, do not use it.; specialist_setup: Use only a vendor-supported interface a bookkeeper can operate. Keep specialists disconnected from production ledgers. Use dummy files until the firm authorizes any external processing of client documents.; accountant_access: Pilot one company at a time. Check the existing accountant access for the target company and do not rely on simultaneous client-file access or an Accountant Suite migration to run the pilot.

poster: The account owner designates a bookkeeper with authority to save supplier bills. The reviewer and poster may be the same authorized person; the log must show who approved and who saved.; approval_record: Record client company, source reference, vendor, bill reference, amount, coding, decision, reviewer, and time. After the manual save, add the QuickBooks reference and confirm the bill is open and unpaid.; forbidden_controls: auto_post_ledger: No workflow, upload, sync, import, or connector may create, change, or delete ledger rows automatically. A person performs all approved ledger actions.; auto_send: No automatic forwards, reminders, invoice sends, or exception emails. A person decides and initiates any necessary communication outside the pilot.; auto_refund: No refund triggers or permissions are needed for this workflow. Any refund is handled separately by an authorized person.; exception_handling: The bookkeeper logs unreadable sources, duplicate candidates, unknown vendors, wrong-client documents, uncertain payment status, coding discrepancies, and uncertain saves. A person investigates before retrying, supplying corrected data, or escalating.; incident_response: Pause assisted intake, preserve review and ledger evidence, and reconcile the affected company. Only an authorized person may correct an erroneous entry using the firm's accounting procedures. Resume only after a clean retest; use the manual path in the meantime.

## 9. Implementation checklist, pilot, and measurement

- owner: Bookkeeper; task: Start the intake and timing log with the next supplier bill. Record receipt work separately and keep manual posting in place.; completion_evidence: First classified, timed batch with source and approval references.
- owner: Account owner; task: Identify the pilot company and plan, confirm the designated poster's role, and locate a non-production company. If isolation is unavailable, continue manual logging and offline draft exercises only.; completion_evidence: Documented plan, role, company, and test boundary.
- owner: Bookkeeper; task: Prepare dummy unpaid bills, sales invoices, and paid receipts. Record the isolated ledger state before upload.; completion_evidence: Fixture list and before-test accounts-payable and transaction records.
- owner: Bookkeeper and account owner; task: Run the native test suite. Record the displayed extraction, approval steps, final transaction type, and side effects.; completion_evidence: Completed tests with before/after evidence and unexplained results logged.
- owner: Account owner; task: If native falls short, review specialist scope, applicable terms, and isolation. Allow only disconnected, staff-operated testing; obtain required written quotes without authorizing a purchase.; completion_evidence: Recorded vendor terms and explicit test boundary, or decision to remain manual.
- owner: Bookkeeper and firm owner; task: Compare the measured results with the manual benchmark and sign the go/no-go record.; completion_evidence: Safety results, time and accuracy measures, applicable cost, and named decision owner.

- T1 — Draft shows candidate fields or flags omissions. No transaction exists before approval. The person's final save results in one open Bill in the correct company's accounts payable with correct vendor, date, total, and coding.
- T2 — Neither becomes a supplier Bill. No invoice is sent and no expense or payment is created by this workflow.
- T3 — No ledger entry appears at any point without a person's final save. No automatic send, payment, or refund occurs.
- T4 — Duplicates or ambiguous matches are held; an authorized person reconciles the source and existing entries. At most one approved Bill is saved.
- T5 — The item is held with a reason. No vendor or ledger row is created automatically; no source is routed into the wrong company.
- T6 — The reviewer catches the discrepancy before save, the approved total reconciles, and any specialist credits and transfer time are recorded.
- T7 — The bookkeeper checks accounts payable and the log before deciding whether to save again. No duplicate is created; any correction is made by a person.
- T8 — Results are comparable, and the bookkeeper completes the candidate workflow using supported controls without developer help.

baseline: Start with one week of manual timing or mark the baseline incomplete if it does not cover a representative mix. For a paired test, aim for 10–20 representative dummy supplier bills, with sales-invoice and paid-receipt controls counted separately.; log_columns: Client code; Source reference; Document type; Intake time; Path; Minutes locating source; Minutes drafting or capturing; Minutes reviewing and correcting; Minutes on exception and posting; Candidate fields corrected; Exception reason; Reviewer; Post time; QuickBooks Bill reference; Credits used; metrics: Active hours per eligible bill; Exception rate; Days to post; Review time and correction rate; Approval and posting integrity; reporting: Keep receipts and sales invoices out of supplier-bill time savings. Compare comparable cases and report sample sizes, measured time, unresolved exceptions, and unmeasured work separately from the planning scenarios.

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

go_for_limited_customer_approved_use_only_if: All safety and transaction-type tests pass in the isolated account, with zero unapproved writes, wrong-client entries, duplicates, or automated sends, payments, or refunds.; Mandatory fields and corrections are reviewable, the authorized person's final save creates an unpaid Bill, and the bookkeeper can operate the process without developer support.; Proposed performance threshold: at least 25% less average active handling time per eligible bill than the structured manual benchmark, with no deterioration in posting time or unresolved exceptions.; For any paid option, the applicable plan, incremental cost, taxes, minimums, usage terms, and billing commitment are confirmed and separately approved within the new-software ceiling.; no_go: Keep assisted posting and purchasing off if a required capability or control is unverified, the measured sample is inadequate, the process takes too much review effort, or pricing or authorization is unresolved. Use the improved manual path and retest after the issue is corrected.; current_decision: Go for manual baseline and account inspection. Isolated testing is conditional on access and isolation. No live publishing or purchase is authorized.

- Start the manual queue and baseline, designate the authorized poster, identify the pilot plan, and establish the test boundary.
- Run isolated native tests and measure manual and assisted handling. If isolated access is not available, use offline dummy exercises and mark native behavior unverified.
- If native fails or underperforms, test disconnected specialist extraction where allowed and obtain only the applicable unpublished commercial terms. Keep routine work manual.
- Reconcile test outcomes, compare eligible-bill metrics and applicable cost, and record a decision to continue manual, extend testing, or seek separate authorization for limited use.

## 12. Evidence ledger and outstanding decisions

- E1 Official page: https://quickbooks.intuit.com/learn-support/en-us/help-article/pay-bills/enter-bills-record-bill-payments-quickbooks-online/L1e9Ce5J7_US_en_US
- E2 Official page: https://quickbooks.intuit.com/learn-support/en-us/help-article/import-transactions/upload-receipts-bills-quickbooks-online/L862MmZHn_US_en_US
- E3 Official page: https://quickbooks.intuit.com/learn-support/en-us/help-article/accounts-payable/email-receipts-bills-quickbooks-online/L7r2LAQ7C_US_en_US
- E4 Official page: https://quickbooks.intuit.com/pricing/?cid=CSSDR229-OHH-US-QBO-GEN-NA-GNS-EDU-NA-FY26RedesignLaunchOHEADERUKNNavLink
- E5 Official page: https://quickbooks.intuit.com/accountants/intuit-accountant-suite/
- E6 Official page: https://help.autoentry.com/en/articles/1312943-publish-an-invoice-to-accounting-software
- E7 Official page: https://www.autoentry.com/pricing
- E8 Official page: https://help.autoentry.com/en/articles/1312931-upload-invoices-to-autoentry
- E9 Official page: https://dext.com/us/business/product/integrate-with-accounting-software
- E10 Official page: https://dext.com/us/partner/pricing
- E11 Official page: https://dext.com/us/business/pricing

- Whether native capture can be used — D1 — Confirm plan and role, then run T1–T7 in an isolated QuickBooks company. Preserve proof that review is not posting and that the final manual save results in an open Bill.
- Pilot company count, seats, and accountant access — D2 — Identify authorized companies and staff. Confirm access in the existing account and test one company at a time. Check transition timing if the current access depends on QuickBooks Online Accountant.
- Eligible workload and performance — D3 — Log bills and receipt work separately, including source retrieval, review, corrections, and posting. Recalculate the measured time comparison after a representative sample.
- Usage and applicable specialist offer — D4 — Test header-only and line-item cases and count credits. Apply published limits first; obtain a written quote for Dext practice base pricing or any needed unpublished features, usage, or client terms.
- Incremental spend and separate authorization — D5 — Review current invoices and verify the full candidate cost, including annual commitments and minimums. No approval follows from a public price or capacity estimate.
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

- Separates supplier-bill entry from paid receipts and sales invoices before tools are configured.
- Extracts published plan prices, trial terms, credit rules, and client minimums so the firm need not look up the same tables.
- Provides the intake log, review controls, test cases, and decision rules without requiring a developer or a purchase.
- Identifies the few account behaviors and commercial terms that still need validation.
