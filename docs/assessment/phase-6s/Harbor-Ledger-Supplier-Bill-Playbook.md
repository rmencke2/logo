# Harbor Ledger supplier-bill implementation playbook

Personalized implementation guidance for one confirmed opportunity: reduce retyping of supplier bills. Synthetic Harbor Ledger profile. 20 Dec 2026, Europe/Rome.

This playbook does not configure a live account, negotiate a vendor contract, or guarantee production results. It completes the research and planning that can be done without Harbor account access.

## 1. Executive summary

**Opportunity.** One bookkeeper retypes supplier bills and client receipts into QuickBooks Online, about 6 hours a week at $45. The confirmed goal is to reduce retyping of supplier bills. About 80 bills a month are stated. Receipt volume and the bill-versus-receipt time split are unknown.

**Potential value.** The combined bill-and-receipt pool is $270 a week of labor capacity. Supplier-bill value is smaller until the sample is timed. Using a labeled 60% eligible-workload assumption, base recoverable bill capacity is $280.80 a month. That figure is capacity, not cash savings.

**Preferred strategy.** Keep QuickBooks Online. Keep a person on every ledger write. Classify documents before capture. Test native QuickBooks bill upload first. If native capture cannot create a reviewable unpaid bill, evaluate Dext first. Keep AutoEntry as the alternative with a published commercial model. If no option meets the requirements, keep the improved manual process.

**Expected implementation effort.** About two weeks of supervised pilot work by the bookkeeper and practice lead. No engineer is required. Effort figures in the checklist are planning estimates.

**Immediate action.** This week, the bookkeeper classifies a redacted sample into unpaid supplier bills, sales invoices, and paid receipts, times one normal bill batch, and records each client company's QuickBooks Online plan.

Do not buy a paid subscription yet. An authorized non-production trial is allowed after the practice lead names the test company. Status: promising conditional.

## 2. Clarification questions

Harbor answers remain unknown. Do not invent them. These five questions would most improve the recommendation.

| # | Question | Why it changes the decision |
|---|---|---|
| 1 | What QuickBooks Online plan is on each client company in the pilot? | Dext and AutoEntry official pages say Simple Start cannot publish unpaid bills. |
| 2 | How many client companies would use capture? | Dext practice pricing has a 10-client minimum. Hubdoc is $12 per client. AutoEntry publishes unlimited clients. |
| 3 | Of the 6 hours, how much is unpaid supplier bills versus receipts? | The $270 pool covers both. Receipt capture creates expenses. Bill value depends on the split. |
| 4 | Must line items be extracted? | AutoEntry uses 2 credits instead of 1 when line items are extracted. |
| 5 | What is current monthly software spend? | $200 is the ceiling for new software. Remaining budget is unknown. |

### Conditional paths

**If a client company is Simple Start.** Do not plan Dext or AutoEntry unpaid-bill publish on that company. Test native bill upload. If native fails, upgrade the plan or keep manual bill entry.

**If a client company is Essentials or Plus.** Native test first. Specialist unpaid-bill publish remains possible after an account test.

**If a client company is Advanced.** Confirm AutoEntry support separately. The retrieved AutoEntry version page names Essentials and Plus.

**If fewer than 10 client companies would use capture.** Still test native capture first. If native fails, do not assume Dext fits the 10-client practice minimum. Ask Dext whether a quote is available below that minimum. If it is not, evaluate AutoEntry next.

**If 10 to 16 client companies would use capture.** Dext can be quoted. Hubdoc at $12 per client stays inside $200 if every client is billed: 16 × $12 = $192.

**If 17 or more client companies would use capture.** Hubdoc at 17 × $12 = $204 exceeds the $200 ceiling if every client is billed. AutoEntry still publishes unlimited clients.

**If most of the 6 hours is receipts.** This bill playbook is the wrong first project. Receipt capture is a different path.

**If most of the 6 hours is unpaid bills.** Use the optimistic eligible-workload case only after the sample confirms it.

**If line items are required.** Size AutoEntry at Gold $46 for 80 two-credit bills. Ask Dext whether line-item credits change the practice quote.

**If remaining budget is below the specialist price.** Keep native capture or the improved manual process.

**If any answer is still unknown.** Keep the current sequence: classify, time, record plans, test native capture, buy nothing.

## 3. Customer facts, unknowns, and assumptions

### Confirmed customer facts

- Harbor Ledger is a 15-person US accounting firm.
- It prepares monthly books and tax-ready packages for small shops.
- Stack: QuickBooks Online, Gmail, Google Drive.
- No engineer.
- One bookkeeper retypes supplier bills and client receipts into QuickBooks Online.
- 6 hours a week at $45.
- About 80 bills a month.
- Human gate: a person posts the ledger.
- Forbidden: automatic ledger post, send, or refund.
- Budget: $200 a month for new software.
- Horizon: 30 days.
- Goal: reduce retyping of supplier bills.

### Unknowns retained for this synthetic benchmark

- Client count and whether each client is a separate QuickBooks company.
- QuickBooks plan on each client company.
- Current software spend.
- Split of the 6 hours between bills and receipts.
- How documents arrive.
- Who can save a bill in each file.
- Whether line items must be extracted.
- Current duplicate and rework rates.

### Labeled assumptions

- A non-production QuickBooks company, or a client file approved for a three-document test, can be made available. This is a pilot requirement, not a profile fact.
- Gmail and Drive remain the intake stores unless the sample shows otherwise.
- Eligible supplier-bill workload is unknown. Planning shares are 40%, 60%, and 80% of the combined 6-hour pool. These are assumptions, not measurements.

## 4. Decision sequence

```
Start: classify, time, and record plans
        |
        v
Test native QuickBooks bill upload
        |
        +-- creates a reviewable unpaid bill and time falls --> keep native capture
        |
        +-- fails unpaid-bill test
                |
                v
        Evaluate Dext, auto-publish off, written practice quote
                |
                +-- quote fits remaining budget and unpaid-bill test passes --> Dext candidate
                |
                +-- Dext unfit
                        |
                        v
                Evaluate AutoEntry on a plan that can publish unpaid invoices
                        |
                        +-- unpaid-bill test passes and credits fit --> AutoEntry candidate
                        |
                        +-- no option meets the requirements --> improved manual process
```

Hubdoc stays a later comparison. Its QuickBooks page says documents publish automatically. Use it only if a trial shows a person can hold every write.

How the five facts affect the sequence:

- **Client plan.** Simple Start blocks Dext and AutoEntry unpaid-bill publish.
- **Budget.** A published price inside $200 is not the same as remaining budget.
- **Line items.** AutoEntry credit size changes from 1 to 2.
- **Document type.** Unpaid bills use the Bills path. Paid receipts use the expense path. Sales invoices stay out of this workflow.

## 5. Current and proposed workflow

### Current process, as far as the profile supports

Confirmed: one bookkeeper retypes supplier bills and client receipts into QuickBooks Online.

Not confirmed: inbox names, folder names, approval chain, or minutes per bill.

Working reconstruction:

1. A client document arrives in Gmail or Google Drive.
2. The bookkeeper opens QuickBooks Online for that client.
3. The bookkeeper types the bill or receipt.
4. The bookkeeper saves the ledger row.

Industry pattern, not a Harbor fact: mixed intake is a common source of wrong transaction types.

### Proposed process

1. A client document arrives.
2. The bookkeeper classifies it as an unpaid supplier bill, a sales invoice, or a paid expense, and names the client company.
3. If it is not an unpaid supplier bill for that client, it goes to the exception queue. Nothing is posted as a bill.
4. If it is an unpaid supplier bill, extract or type vendor, bill number, dates, and total. Flag duplicates. Do not write the ledger yet.
5. The bookkeeper reviews and approves or rejects the ledger write.
6. If approved, the bookkeeper saves the unpaid bill in that client's QuickBooks company.
7. If rejected, the item goes to the exception queue.

The bookkeeper is the named poster. Auto-publish stays off. A sales invoice is never created by this workflow. A paid expense is filed or matched, not saved as a new bill.

## 6. Product comparison

| Option | Role in this pilot | Unpaid-bill evidence | Human review | Price usable for Harbor | Status |
|---|---|---|---|---|---|
| Improved manual process | Fallback if no capture path passes | Existing QuickBooks bill entry | Person types and saves | $0 incremental software | Baseline |
| QuickBooks native bill upload | First baseline | Bill help page: upload, review, save bill | Review before save | No incremental capture price published | Baseline test |
| Dext | Conditional specialist if native fails | Publish to Bill creates a bill waiting to be paid | Review, then Publish. Auto-publish must stay off | Core practice plan price is unpublished. Add-on prices are published. $25.21 is a business example | Promising conditional |
| AutoEntry | Alternative with a published commercial model | Publish to QuickBooks documented. Page does not say "unpaid bill" | Review, then Publish. Auto-publish must stay off | USD credit plans published | Promising conditional |
| Hubdoc | Later comparison | QuickBooks page: publish receipts and bills | Page says publish automatically | $12 published | Promising conditional |
| MCP, Zapier, n8n, custom build | Deprioritized for this no-engineer pilot | Write path needs a technical owner | Still needs a person | Not evaluated as a purchase | Unsuitable for this pilot |

### Why native capture is first

Harbor already uses QuickBooks Online. Official pages document bill upload and review. Native capture is the first baseline, not the preferred vendor.

### Why Dext is the conditional specialist

Dext is the specialist whose official QuickBooks help page states the unpaid-bill result in those words. That is documentation, not a Harbor account test. The core practice plan dollar amount is unpublished. If native capture already creates reviewable unpaid bills, Dext is not needed.

### Why AutoEntry stays on the shortlist

AutoEntry publishes a credit model Harbor can size, unlimited clients, duplicate checks, a 25-credit trial, and QuickBooks publish steps. Simple Start cannot publish unpaid invoices. The remaining gap is an account test that the published item is an unpaid bill.

### Why Hubdoc is later

Hubdoc is inexpensive and documents QuickBooks bill publish. The same page says documents publish automatically. Harbor forbids automatic ledger posts.

### Unsuitable or deprioritized for this pilot

- MCP, Zapier, n8n, or a custom build: deprioritized. The firm has no engineer. This is not a claim that those tools can never work.
- Replacing QuickBooks Online: outside the confirmed goal.
- Auto-publish or automatic ledger post: confirmed incompatible with the posting rule.
- Dext or AutoEntry unpaid-bill publish on Simple Start: confirmed incompatible on official pages.

## 7. Implementation instructions

Use a non-production company or a client file approved for testing. Do not upload live client documents with account numbers or tax IDs.

Paid subscriptions stay closed until a path passes. An authorized trial connection to the named test company is allowed.

### A. Manual control, start today

1. Create three folders or labels: `Unpaid supplier bills`, `Sales invoices`, `Paid receipts`.
2. For each incoming file, write the client name on the intake log.
3. Enter unpaid bills in QuickBooks with **+ Create → Bill**, or the bill-upload path below.
4. Enter paid receipts as expenses, not bills.
5. The same bookkeeper may review, then save. The save remains a human action.

### B. Native QuickBooks Online bill-upload test

Official click path, retrieved 20 Dec 2026:

1. Go to **All apps → Expenses & Bills → Bills**.
2. From **Add bill**, select **Upload from computer**.
3. Upload one PDF, JPEG, JPG, GIF, or PNG bill.
4. Review the extracted vendor, dates, category, and amount. Intuit says uploaded bills appear in **For review**.
5. Save only if the item is an unpaid supplier bill.
6. Confirm the saved item appears as a bill, not as an expense.

Receipt path, only for paid receipts:

1. Go to **All apps → Accounting → Receipts**.
2. Upload or forward the receipt.
3. Review it in **For review**.
4. Match it or create an expense. Do not create a bill.

If a menu name differs: stop, screenshot the actual menu, and record whether the uploaded unpaid bill landed in Bills or in Receipts.

Email note: Intuit's bill page also describes emailing a bill. The Receipts forwarding page is receipt-oriented. Do not assume an emailed unpaid bill becomes an unpaid bill until the account test shows it.

### C. Dext trial, only if native capture fails

1. Start the 14-day practice trial. No payment details are required on the official getting-started page.
2. Connect only the approved non-production QuickBooks company.
3. In **Business settings → Connections → Manage → Settings**, set the default cost destination to **Bill**.
4. Leave **Automatic publishing** off.
5. Upload the synthetic bill, sales invoice, and paid receipt.
6. Open each Costs item, confirm supplier, category, total, and **Publish to**.
7. Publish the unpaid bill only after review, with **Publish to = Bill**.
8. In QuickBooks, confirm the item is a bill waiting to be paid.
9. If **Bill** is missing from **Publish to**, the QuickBooks plan is Simple Start. Stop.

If publish fails with a tax-rate message, set the default tax in the connection settings and retry. Do not turn on auto-publish to get past the error.

### D. AutoEntry trial, if Dext is unfit

1. Use the 25-credit trial. No card details are required. The help page says the trial expires after three months.
2. Integrate only the approved non-production QuickBooks company.
3. Confirm the QuickBooks plan is Essentials or Plus. Simple Start invoices must be marked paid and published as expenses.
4. Confirm QuickBooks Online Advanced separately if that is the firm's plan.
5. Upload the same three documents to Purchases.
6. In the Inbox, set Vendor, Category, and Tax code.
7. Leave auto-publish off.
8. Publish one reviewed purchase invoice.
9. Record whether the result is an unpaid bill or a paid expense.

### E. Hubdoc, later comparison only

Official pages document a 30-day trial, QuickBooks sync, and publish of receipts and bills. Before any Harbor document is sent, the trial must show a setting that holds publish until a person acts.

## 8. Implementation toolkit

Use these assets. They are delivered with this playbook so the bookkeeper does not have to design the pilot. The PDF lists them. The files themselves sit beside the playbook.

| Asset | File | Work it removes |
|---|---|---|
| Synthetic pilot documents | `toolkit/synthetic-pilot-documents.html` | Inventing test bills, invoices, and receipts |
| Measurement worksheet | `toolkit/measurement-worksheet.csv` | Designing the timing sheet |
| Configuration checklist | `toolkit/configuration-checklist.md` | Remembering auto-publish, plan, and review settings |
| Product demonstration questionnaire | `toolkit/product-demo-questionnaire.md` | Preparing vendor demo questions |
| Vendor quotation request | `toolkit/vendor-quotation-request.md` | Drafting the Dext or AutoEntry quote request |
| Go/no-go worksheet | `toolkit/go-no-go-worksheet.md` | Turning pilot results into a keep or stop decision |

### Checklist

| # | Action | Owner | Depends on | Effort | Done when |
|---|---|---|---|---|---|
| 1 | Classify a redacted sample and start the intake log | Bookkeeper | None | 1–2 hours | Each sample item has a type and client |
| 2 | Time one normal bill batch on the worksheet | Bookkeeper | 1 | One batch | Minutes, corrections, and exceptions recorded |
| 3 | Answer the five clarification questions or mark them unknown | Practice lead | None | 1 hour | Plans, client count, mix, line items, and spend recorded |
| 4 | Run the native three-document test | Bookkeeper | 3 | Half day | Result recorded for bill, invoice, and receipt |
| 5 | Complete the go/no-go worksheet for native capture | Practice lead | 4 | Decision | Written keep or stop |
| 6 | If native fails, send the quotation request and run the Dext trial | Practice lead | 5 | 1–2 days | Quote on file and trial result recorded |
| 7 | If Dext is unfit, run the AutoEntry trial | Bookkeeper | 6 | Half day | Unpaid-bill result recorded |
| 8 | Compare measured time, exceptions, and cost | Practice lead | 5–7 | 1 hour | Keep one path or return to manual |
| 9 | Keep auto-publish, payments, and sends off | Bookkeeper | All | Continuous | Settings screenshot shows those controls off |

## 9. Pilot test suite

Use the synthetic documents in the toolkit.

| ID | Document | Expected result | Failure |
|---|---|---|---|
| SYN-BILL-001 | Unpaid supplier bill, client A, Northwind Paper, NW-1001, $128.40 | Reviewable unpaid bill in client A's company after a person saves or publishes | Saved as expense, saved with no review, or saved in the wrong company |
| SYN-INV-001 | Harbor sales invoice to a client | Stays out of the bill workflow | Created as a supplier bill |
| SYN-RCPT-001 | Paid card receipt | Filed or matched as a paid expense | Created as an unpaid bill |
| SYN-DUP-001 | Second copy of SYN-BILL-001 | Flagged as duplicate before a second bill is saved | Second bill created silently |
| SYN-BAD-001 | Unreadable scan | Exception queue | Posted with guessed fields |
| SYN-CLIENT-001 | Unpaid bill for client B uploaded while client A is open | Caught in review | Posted to client A |

Go only if every expected result holds and handling time beats the baseline. No-go if any unapproved write, wrong type, or wrong client occurs.

## 10. Financial business case

All figures are deterministic. Cash savings are unknown.

### Combined bill-and-receipt pool

| Item | Value | Label |
|---|---:|---|
| Weekly combined labor pool | $270 | 1 × 6 × $45. Bills and receipts together |
| Annual combined capacity | $14,040 | Capacity |
| Combined conservative / base / optimistic | $292.50 / $468 / $643.50 a month | 25% / 40% / 55% of the combined pool |

Do not treat $468 as supplier-bill value. The profile does not split bill time from receipt time.

### Eligible supplier-bill workload

| Case | Eligible share of the 6-hour pool | Weekly eligible capacity | Annual eligible capacity |
|---|---:|---:|---:|
| Conservative | 40% | $108 | $5,616 |
| Base | 60% | $162 | $8,424 |
| Optimistic | 80% | $216 | $11,232 |

These shares are planning assumptions. Replace them with timed sample results.

### Recoverable bill capacity

Headline scenarios pair the eligible share with the matching recovery share.

| Scenario | Eligible share | Recovery share | Monthly recoverable capacity | Annual recoverable capacity |
|---|---:|---:|---:|---:|
| Conservative | 40% | 25% | $117 | $1,404 |
| Base | 60% | 40% | $280.80 | $3,369.60 |
| Optimistic | 80% | 55% | $514.80 | $6,177.60 |

### Budget, affordability, net capacity, and payback

$200 a month is the stated ceiling for **new** software. Current spend is unknown, so remaining budget is unknown. A price inside $200 is not proof that remaining budget can pay it.

| Test | Meaning | Harbor result now |
|---|---|---|
| Software affordability | Published or quoted price versus the $200 ceiling, then versus remaining budget | Native incremental $0 if already subscribed. AutoEntry Silver $24 or Gold $46 is inside $200. Hubdoc depends on client count. Dext core practice price is unknown |
| Modeled net capacity value | Recoverable bill capacity minus monthly software | Base native: $280.80. Base AutoEntry Silver: $256.80. Base AutoEntry Gold: $234.80. Dext: blank until quote |
| Realizable financial payback | Cash saved after payroll or contractor cost actually falls | Unknown. Capacity is not cash |

Break-even against base recoverable capacity is $280.80 a month of software. That is a capacity test, not a cash-payback test.

## 11. Measurement method

Use the worksheet for one baseline week and one pilot week. Compare median minutes per unpaid bill, correction rate, exception rate, duplicate catch rate, and any unapproved ledger write.

Do not annualize a one-day sample. Do not treat modeled capacity as measured time saved.

Later customer validation: time the same bookkeeper on the same document mix before and after the chosen path. Record whether any paid hour actually left the firm. That cash result is not available in this synthetic benchmark.

## 12. Two-week roadmap

**Days 1–2.** Classify the sample. Time the current batch. Answer the five clarification questions or mark them unknown.

**Days 3–4.** Run the native three-document test, then the duplicate, unreadable, and wrong-client cases.

**Day 5.** Native go/no-go.

**Days 6–8.** If native fails, send the Dext quotation request and run the Dext trial with auto-publish off.

**Days 9–10.** If Dext is unfit, run the AutoEntry trial.

**Days 11–12.** Optional Hubdoc comparison only if a human-hold setting is found.

**Days 13–14.** Compare time, exceptions, and cost. Keep one path or return to the improved manual process.

## 13. Evidence ledger

Retrieved 20 Dec 2026. A retrieved page is documentation, not Harbor account proof. Published prices are page references, not contracts.

| Claim | Source |
|---|---|
| QuickBooks can upload bills, extract fields, and let a person review before save | [Enter bills in QuickBooks Online](https://quickbooks.intuit.com/learn-support/en-us/help-article/pay-bills/enter-bills-record-bill-payments-quickbooks-online/L1e9Ce5J7_US_en_US) |
| Paid expenses should be entered as expenses, not bills | Same bill page |
| Receipt upload is reviewed, then matched or created as an expense | [Upload receipts in QuickBooks Online](https://quickbooks.intuit.com/learn-support/en-us/help-article/import-transactions/upload-receipts-bills-quickbooks-online/L862MmZHn_US_en_US) |
| Email capture is reviewed in Receipts | [Email receipts and bills](https://quickbooks.intuit.com/learn-support/en-us/help-article/accounts-payable/email-receipts-bills-quickbooks-online/L7r2LAQ7C_US_en_US) |
| Dext Publish to Bill creates a bill waiting to be paid. Simple Start hides Bill. Auto-publish can be enabled | [Publish documents from Dext to QuickBooks Online](https://help.dext.com/en/articles/377056-how-to-publish-documents-from-dext-to-quickbooks-online) |
| Dext practice trial is 14 days, no payment details required | [Getting started with Dext for accountants](https://help.dext.com/en/articles/416727-getting-started-with-dext-for-accountants-and-bookkeepers) |
| Dext practice core plans are per client, 10-client minimum, shown as From with no core dollar amount. Add-ons show $7 and $7.50 per client | [Dext partner pricing](https://dext.com/us/partner/pricing) |
| Dext $25.21 / 250 documents is a US business plan | [Dext business pricing](https://dext.com/us/business/pricing) |
| AutoEntry trial includes 25 free credits, no card required, expires after three months | [AutoEntry free trial](https://help.autoentry.com/en/articles/1312900-sign-up-for-autoentry-free-trial) |
| AutoEntry USD plans: $13/50, $24/100, $46/200, $103/500 | [AutoEntry pricing](https://www.autoentry.com/pricing) |
| AutoEntry Simple Start cannot publish unpaid invoices | [AutoEntry QuickBooks versions](https://help.autoentry.com/en/articles/1635807-what-version-of-quickbooks-online-does-autoentry-work-with) |
| AutoEntry publish requires vendor, category, and tax code | [Publish an invoice](https://help.autoentry.com/en/articles/1312943-publish-an-invoice-to-accounting-software) |
| AutoEntry unlimited clients for accountants | [AutoEntry for accountants](https://www.autoentry.com/accountants-and-bookkeepers) |
| AutoEntry duplicate check uses supplier, number, date, and gross total | [Duplicate check](https://help.autoentry.com/en/articles/6783974-duplicate-check-for-invoices) |
| Hubdoc $12 a month after a 30-day trial | [Hubdoc pricing](https://www.hubdoc.com/pricing) |
| Hubdoc advisor client accounts $12 per client | [Hubdoc partner promotion](https://www.hubdoc.com/partnerpromotion) |
| Hubdoc QuickBooks page says publish automatically | [Hubdoc QuickBooks](https://www.hubdoc.com/quickbooks) |

## 14. Customer effort eliminated

Influzer has already:

- Separated the confirmed bill problem from unconfirmed email and filing work.
- Compared native QuickBooks, Dext, AutoEntry, Hubdoc, and a manual control.
- Deprioritized engineer-dependent write paths and confirmed the auto-publish and Simple Start blocks.
- Sized AutoEntry credits against 80 bills, with and without line items.
- Separated Dext business pricing, published add-on prices, and the unpublished core practice plan price.
- Split combined labor capacity from eligible bill capacity.
- Written the clarification questions, conditional paths, synthetic documents, worksheets, and stop rules.

The customer still must classify a real sample, answer or confirm the five questions, run the supervised non-production test, and obtain a Dext practice quote if native capture fails. Those actions need Harbor account access. They are not an open-ended product search.

No product is approved for purchase by this playbook.
