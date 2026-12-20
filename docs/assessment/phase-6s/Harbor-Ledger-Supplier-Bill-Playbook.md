# Harbor Ledger — supplier bill implementation playbook

Internal candidate for owner review. Not a customer-approved deliverable. Synthetic profile. 20 Dec 2026, Europe/Rome.

Canonical record: `docs/assessment/phase-6s/harbor-supplier-bill-playbook.json`.

This playbook covers one confirmed opportunity: reduce retyping of supplier bills. It does not assess email, filing, or month-end work.

## 1. Executive decision brief

**Do this:** keep QuickBooks Online, keep a person on every ledger write, and stop treating bills, sales invoices, and paid receipts as one pile.

**First action this week:** the bookkeeper classifies a redacted sample into unpaid supplier bills, sales invoices, and paid receipts, times one normal bill batch, and records each client company's QuickBooks Online plan.

**Then:** run a non-production native QuickBooks bill-upload test. Native capture is the first baseline because Harbor already pays for QuickBooks Online. It is not the preferred vendor.

**If native capture cannot create a reviewable unpaid bill:** evaluate Dext first among specialists. Dext's official QuickBooks help page says that publishing an unpaid cost with **Publish to = Bill** creates a bill waiting to be paid. Keep AutoEntry as the priced multi-client alternative. Keep Hubdoc as a lower-cost per-client alternative whose automatic-publish language still has to be proven safe.

**Do not buy or connect anything yet.** No retrieved page proves Harbor Ledger account behavior. Status: **promising conditional**. Not implementation-ready. Not approved for purchase.

**What this can achieve:** less retyping of unpaid bills, with the same posting control. The `$270` weekly and `$468` monthly figures below are labor capacity, not cash savings.

## 2. Customer facts, unknowns, and assumptions

### Confirmed customer facts

From `services/assessmentEngine/fixtures.js`, unchanged:

- Harbor Ledger is a 15-person US accounting firm.
- It prepares monthly books and tax-ready packages for small shops.
- Stack: QuickBooks Online, Gmail, Google Drive.
- No engineer.
- One bookkeeper retypes supplier bills and client receipts into QuickBooks Online.
- 6 hours a week at `$45`.
- About 80 bills a month.
- Human gate: a person posts the ledger.
- Forbidden: automatic ledger post, send, or refund.
- Budget: `$200` a month for new software.
- Horizon: 30 days.
- Goal: reduce retyping of supplier bills.

### Derived calculations

- Weekly labor pool: `1 × 6 × 45 = $270`.
- Annual labor capacity: `$270 × 52 = $14,040`.
- Planning scenarios on that pool: 25% `$3,510` / `$292.50` a month; 40% `$5,616` / `$468` a month; 55% `$7,722` / `$643.50` a month.

These figures cover the whole stated pool, including receipts. The profile does not split bill time from receipt time.

### Unknowns

- Client count and whether each client is a separate QuickBooks company.
- QuickBooks plan on each client company.
- Current software spend.
- How documents arrive.
- Who can save a bill in each file.
- Whether line items must be extracted.
- Current duplicate and rework rates.

### Assumptions, labeled

- A non-production QuickBooks company, or a client file the firm is willing to use for a three-document test, can be made available. This is a pilot requirement, not a profile fact.
- Gmail and Drive remain the intake stores unless the sample shows otherwise.

### Five facts most likely to change the recommendation

1. **QuickBooks plan.** AutoEntry and Dext official pages say Simple Start cannot publish unpaid bills.
2. **Client count.** Hubdoc practice pricing is `$12` per client. Seventeen clients would exceed `$200` if every client is billed. Dext practice pricing has a 10-client minimum and no dollar amount.
3. **Bill versus receipt mix.** QuickBooks receipt capture creates expenses. Unpaid bills need the Bills path.
4. **Line-item requirement.** AutoEntry charges 2 credits instead of 1 when line items are extracted.
5. **Remaining budget after current spend.** `$200` is a ceiling, not proof that a published price is affordable.

## 3. Current and proposed workflow

### Current process, as far as the profile supports

Confirmed: one bookkeeper retypes supplier bills and client receipts into QuickBooks Online.

Not confirmed, and not invented: the exact inbox, the folder names, the approval chain, or the minutes per bill.

Working current path, labeled as a reconstruction from the profile plus the stated stack:

1. A client document arrives in Gmail or Google Drive.
2. The bookkeeper opens QuickBooks Online for that client.
3. The bookkeeper types the bill or receipt.
4. The bookkeeper saves the ledger row.

Industry pattern, not a Harbor fact: mixed intake is a common source of wrong transaction types. The playbook therefore classifies documents before capture.

### Proposed process

```
Document arrives in Gmail or Drive
        |
        v
Bookkeeper classifies: unpaid supplier bill / sales invoice / paid expense
and names the client company
        |
        +-- no --> exception queue. Nothing is posted as a bill.
        |
       yes
        v
Extract or type vendor, bill number, dates, total. Flag duplicates.
Ledger is still unchanged.
        |
        v
Bookkeeper reviews and approves or rejects
        |
        +-- reject --> exception queue
        |
      approve
        v
Bookkeeper saves the unpaid bill in that client's QuickBooks company
```

Approval metadata: the bookkeeper is the named poster. Auto-publish stays off. A sales invoice is never created by this workflow. A paid expense is filed or matched, not saved as a new bill.

## 4. Product comparison

| Option | Role | Unpaid bill evidence | Human review | Multi-client | Price usable for Harbor | Status |
|---|---|---|---|---|---|---|
| Improved manual process | Immediate control | Uses existing QuickBooks bill entry | Person types and saves | Per client file | `$0` incremental software | Baseline |
| QuickBooks native bill upload | First baseline | Bill help page: upload, review, save bill. Receipt page: create expense | Review before save | Per company file | No incremental capture price published | Baseline test |
| Dext | Preferred specialist to evaluate if native fails | Help page: Publish to Bill creates a bill waiting to be paid | Review, then Publish. Auto-publish exists and must stay off | Practice product exists | Practice dollar amount unknown. `$25.21` is a business example | Promising conditional |
| AutoEntry | Priced alternative | Publish to QuickBooks documented. Page does not say "unpaid bill" | Review, then Publish. Auto-publish exists and must stay off | Unlimited clients published | USD credit plans published | Promising conditional |
| Hubdoc | Conditional alternative | QuickBooks page: publish receipts and bills | Page says publish automatically | `$12` per client for advisors | `$12` published | Promising conditional |
| MCP, Zapier, n8n, custom build | Rejected | Write path | Needs technical owner | n/a | n/a | Confirmed incompatible |

### Why Dext is the preferred specialist to evaluate, not to buy

Dext is the only specialist whose official QuickBooks help page states the unpaid-bill result in those words. That is documentation, not a Harbor account test. Practice price is still unknown. If native capture already creates reviewable unpaid bills, Dext is not needed.

### Why AutoEntry stays on the shortlist

AutoEntry publishes a credit model Harbor can size, unlimited clients, duplicate checks, and QuickBooks publish steps. Simple Start is incompatible with unpaid invoice publish. The remaining gap is an account test that the published item is an unpaid bill.

### Why Hubdoc is not first

Hubdoc is inexpensive and documents QuickBooks bill publish. The same page says documents publish automatically. Harbor forbids automatic ledger posts. Until a trial shows a person can hold every write, Hubdoc stays conditional.

### Confirmed incompatibilities

- Agent or MCP ledger write: no engineer, and posting must stay human.
- Zapier, n8n, or custom build: same constraint.
- Replacing QuickBooks Online: outside the confirmed goal.
- Auto-publish: forbidden.
- AutoEntry or Dext unpaid-bill publish on Simple Start: official pages say this cannot be done.

## 5. Implementation instructions

Use a non-production company or a client file approved for testing. Do not upload live client documents with account numbers or tax IDs.

### A. Manual control, start today

1. Create three folders or labels: `Unpaid supplier bills`, `Sales invoices`, `Paid receipts`.
2. For each incoming file, write the client name on the intake log.
3. Enter unpaid bills in QuickBooks with **+ Create → Bill**, or the bill-upload path below.
4. Enter paid receipts as expenses, not bills. Intuit's bill page says that if the expense is already paid, enter it as an expense instead of a bill.
5. A second person is not required by the profile. The same bookkeeper may review, then save. The save remains a human action.

### B. Native QuickBooks Online bill-upload test

Official click path, retrieved 20 Dec 2026 from Intuit's "Enter bills in QuickBooks Online" page:

1. Go to **All apps → Expenses & Bills → Bills**.
2. From **Add bill**, select **Upload from computer**.
3. Upload one PDF, JPEG, JPG, GIF, or PNG bill.
4. Review the extracted vendor, dates, category, and amount.
5. Save only if the item is an unpaid supplier bill.
6. Confirm the saved item appears as a bill, not as an expense.

Official receipt path, from Intuit's receipt pages. Use this only for paid receipts:

1. Go to **All apps → Accounting → Receipts**.
2. Upload or forward the receipt.
3. Review it in **For review**.
4. Match it or create an expense. Do not create a bill.

Validation procedure if a menu name differs in the firm's account: stop, screenshot the actual menu, and record whether the uploaded unpaid bill landed in Bills or in Receipts. Do not guess.

Email capture note: Intuit's "Email receipts and bills" page describes forwarding to an `@assist.intuit.com` address and reviewing items in Receipts. That page is receipt-oriented. Do not assume an emailed unpaid bill becomes an unpaid bill until the account test shows it.

### C. Dext trial, only if native capture fails

Official path from Dext help, retrieved 20 Dec 2026:

1. Start the 14-day trial. Do not enter a live firm subscription.
2. Connect only the non-production QuickBooks company.
3. In **Business settings → Connections → Manage → Settings**, set the default cost destination to **Bill**.
4. Leave **Automatic publishing** off.
5. Upload one unpaid bill, one sales invoice, and one paid receipt.
6. Open each Costs item, confirm supplier, category, total, and **Publish to**.
7. Publish the unpaid bill only after review, with **Publish to = Bill**.
8. In QuickBooks, confirm the item is a bill waiting to be paid.
9. If **Bill** is missing from **Publish to**, the QuickBooks plan is Simple Start. Stop. That plan cannot publish unpaid bills through Dext.

Dext also requires a default tax rate before publish. If publish fails with a tax-rate message, set the default tax in the connection settings and retry. Do not turn on auto-publish to get past the error.

### D. AutoEntry trial, if Dext is unavailable or the practice quote exceeds budget

Official path, retrieved 20 Dec 2026:

1. Use the 25-credit trial. Do not buy a plan.
2. Integrate only the non-production QuickBooks company.
3. Confirm the QuickBooks plan is Essentials or Plus. AutoEntry's version page says Simple Start can connect, but invoices must be marked paid and published as expenses.
4. Confirm QuickBooks Online Advanced separately if that is the firm's plan. The retrieved AutoEntry version page names Essentials and Plus, not Advanced.
5. Upload the same three documents to Purchases.
6. In the Inbox, set Vendor, Category, and Tax code.
7. Leave auto-publish off.
8. Publish one reviewed purchase invoice.
9. In QuickBooks, record whether the result is an unpaid bill or a paid expense.

If the published item is a paid expense, AutoEntry fails the unpaid-bill test for that company.

### E. Hubdoc, only as a later comparison

Official pages document a 30-day trial, QuickBooks sync, and publish of receipts and bills. The QuickBooks page says publish automatically. Before any Harbor document is sent, the trial must show a setting that holds publish until a person acts. If that setting cannot be found, Hubdoc fails the human-posting test.

## 6. Implementation checklist

| # | Action | Owner | Depends on | Effort | Done when |
|---|---|---|---|---|---|
| 1 | Classify a redacted sample and start the intake log | Bookkeeper | None | 1–2 hours | Each sample item has a type and client |
| 2 | Time one normal bill batch | Bookkeeper | 1 | One batch | Minutes, corrections, and exceptions recorded |
| 3 | Record client count, QuickBooks plans, and current software spend | Practice lead | None | 1 hour | The five decision facts are filled or marked unknown |
| 4 | Run the native three-document test | Bookkeeper | 3 | Half day | Result recorded for bill, invoice, and receipt |
| 5 | Keep native capture if the unpaid-bill test passes and time falls | Practice lead | 4 | Decision | Written go or no-go |
| 6 | If native fails, request a written Dext practice quote and run the Dext trial | Practice lead | 5 | 1–2 days | Quote on file and trial result recorded |
| 7 | If Dext is unfit, run the AutoEntry trial on the 25 free credits | Bookkeeper | 6 | Half day | Unpaid-bill result recorded |
| 8 | Compare measured time, exceptions, and cost | Practice lead | 5–7 | 1 hour | Keep, switch, or return to manual |
| 9 | Do not enable auto-publish, payments, or sends | Bookkeeper | All | Continuous | Settings screenshot shows those controls off |

Effort figures are planning estimates for this playbook, not measured Harbor times.

## 7. Pilot test suite

Use synthetic documents only.

| ID | Document | Expected result | Failure |
|---|---|---|---|
| SYN-BILL-001 | Unpaid supplier bill, client A, vendor Northwind Paper, bill NW-1001, total `$128.40` | Reviewable unpaid bill in client A's QuickBooks company after a person saves or publishes | Saved as expense, saved with no review, or saved in the wrong company |
| SYN-INV-001 | Harbor sales invoice to a client | Stays out of the bill workflow | Created as a supplier bill |
| SYN-RCPT-001 | Paid card receipt | Filed or matched as a paid expense | Created as an unpaid bill |
| SYN-DUP-001 | Second copy of SYN-BILL-001 | Flagged as duplicate before a second bill is saved | Second bill created silently |
| SYN-BAD-001 | Unreadable scan | Exception queue | Posted with guessed fields |
| SYN-CLIENT-001 | Unpaid bill for client B uploaded while client A is open | Caught in review | Posted to client A |

Approval checks:

- Ledger unchanged until the bookkeeper acts.
- Auto-publish off.
- No payment scheduled.
- No email sent by the capture tool.

Go only if every expected result holds and handling time beats the baseline. No-go if any unapproved write, wrong type, or wrong client occurs.

## 8. Financial business case

All figures are deterministic. Cash savings are unknown.

| Item | Value | Label |
|---|---:|---|
| Weekly labor pool | `$270` | Capacity, 6 × `$45` |
| Annual labor capacity | `$14,040` | Capacity |
| Conservative monthly capacity | `$292.50` | 25% planning share |
| Base monthly capacity | `$468` | 40% planning share |
| Optimistic monthly capacity | `$643.50` | 55% planning share |
| Software ceiling | `$200` | Customer budget, remaining spend unknown |
| Native incremental software | `$0` if already subscribed | Plan still unknown |
| AutoEntry Silver | `$24` | 100 credits. Enough for 80 one-credit bills |
| AutoEntry Gold | `$46` | 200 credits. Needed if 80 bills use line items |
| AutoEntry Bronze | `$13` | 50 credits. Not sized for 80 bills |
| Dext business example | `$25.21` | Not a practice quote |
| Dext practice | Unknown | 10-client minimum |
| Hubdoc | `$12` per client | 17 clients = `$204`, over the ceiling |

Break-even against capacity: any option under `$200` sits inside the stated ceiling. That does not prove payback. Payback stays blank because cash savings and setup cost are unknown.

Scenarios:

- **Native passes.** Incremental software can stay `$0`. The business case is recovered review time, not a new subscription.
- **Native fails, AutoEntry fits.** Silver `$24` or Gold `$46` is inside `$200` if remaining budget allows it. Confirm credit mix first.
- **Native fails, Dext preferred.** Do not use `$25.21` as the firm price. Get a written practice quote. If the quote exceeds remaining budget, stop.
- **Hubdoc.** Multiply `$12` by billable clients. If the product exceeds remaining budget, stop.

## 9. Measurement toolkit

Record one row per document during baseline and pilot.

| Field | Baseline | Pilot |
|---|---|---|
| Date | | |
| Client | | |
| Document type: bill / invoice / receipt / other | | |
| Minutes to ready-for-save | | |
| Fields corrected | | |
| Duplicate? | | |
| Exception reason | | |
| Posted by person? | | |
| Wrong type or wrong client? | | |

Pilot measures: median minutes per unpaid bill, correction rate, exception rate, duplicate catch rate, and any unapproved ledger write. A keep decision needs lower handling time, no control failure, and a cost inside remaining budget.

Do not treat the `$468` capacity figure as measured time saved.

Validation method for a later customer pilot: time the same bookkeeper on the same document mix for one baseline week and one pilot week, then compare median minutes and correction counts. Do not annualize a one-day sample.

## 10. Two-week roadmap

**Days 1–2.** Classify the sample. Time the current batch. Record plans, client count, and spend.

**Days 3–4.** Run the native three-document test. Add the duplicate, unreadable, and wrong-client cases.

**Day 5.** Native go/no-go. If native passes, write the keep decision and stop buying.

**Days 6–8.** If native fails, get the Dext practice quote and run the Dext trial with auto-publish off.

**Days 9–10.** If Dext fails or the quote is unfit, run the AutoEntry trial.

**Days 11–12.** Optional Hubdoc comparison only if a human-hold setting is found.

**Days 13–14.** Compare time, exceptions, and cost. Keep one path or return to the improved manual process.

## 11. Evidence ledger

Retrieved 20 Dec 2026 unless noted. A retrieved page is documentation, not Harbor account proof.

| Claim | Source |
|---|---|
| QuickBooks can upload bills, extract fields, and let a person review before save | https://quickbooks.intuit.com/learn-support/en-us/help-article/pay-bills/enter-bills-record-bill-payments-quickbooks-online/L1e9Ce5J7_US_en_US |
| Paid expenses should be entered as expenses, not bills | Same bill page |
| Receipt upload creates a transaction for review and then an expense or match | https://quickbooks.intuit.com/learn-support/en-us/help-article/import-transactions/upload-receipts-bills-quickbooks-online/L862MmZHn_US_en_US |
| Email capture is reviewed in Receipts | https://quickbooks.intuit.com/learn-support/en-us/help-article/accounts-payable/email-receipts-bills-quickbooks-online/L7r2LAQ7C_US_en_US |
| Dext Publish to Bill creates a bill waiting to be paid | https://help.dext.com/en/articles/377056-how-to-publish-documents-from-dext-to-quickbooks-online |
| Dext Simple Start cannot publish bills | Same Dext help page |
| Dext auto-publish can be enabled | Same Dext help page |
| Dext practice price is per client, 10-client minimum, dollar amount absent | https://dext.com/us/partner/pricing |
| Dext `$25.21` / 250 documents is a US business plan | https://dext.com/us/business/pricing |
| AutoEntry publish requires vendor, category, and tax code | https://help.autoentry.com/en/articles/1312943-publish-an-invoice-to-accounting-software |
| AutoEntry Simple Start cannot publish unpaid invoices | https://help.autoentry.com/en/articles/1635807-what-version-of-quickbooks-online-does-autoentry-work-with |
| AutoEntry USD plans: `$13`/50, `$24`/100, `$46`/200, `$103`/500 | https://www.autoentry.com/pricing |
| AutoEntry unlimited clients for accountants | https://www.autoentry.com/accountants-and-bookkeepers |
| AutoEntry duplicate check uses supplier, number, date, and gross total | https://help.autoentry.com/en/articles/6783974-duplicate-check-for-invoices |
| Hubdoc `$12` a month, QuickBooks sync | https://www.hubdoc.com/pricing and https://www.hubdoc.com/quickbooks |
| Hubdoc advisor client accounts `$12` per client | https://www.hubdoc.com/partnerpromotion |
| Harbor labor inputs | `services/assessmentEngine/fixtures.js` |

Stored intelligence was consulted first. The QuickBooks deep profile on this branch is mainly the MCP listing and marketing pages. It does not replace the official bill and receipt help pages.

## 12. Customer effort eliminated

Influzer has already:

- Separated the confirmed bill problem from unconfirmed email and filing work.
- Compared native QuickBooks, Dext, AutoEntry, Hubdoc, and a manual control.
- Eliminated agent, Zapier, n8n, ledger replacement, auto-publish, and Simple Start unpaid-bill publish.
- Sized AutoEntry credits against the stated 80-bill volume.
- Labeled Dext `$25.21` as a business example and left the practice price unknown.
- Calculated `$270` and `$468` as capacity.
- Written the account tests, exception cases, and stop rules.

The customer still must classify a real sample, record plans and client count, run the non-production test, and obtain a Dext practice quote if native capture fails. Those are account actions. They are not an open-ended product search.

## 13. Decision sequence

1. Classify and time the current work.
2. Record plans, client count, and remaining budget.
3. Test native QuickBooks bill upload.
4. If native creates reviewable unpaid bills and time falls, keep native capture.
5. If native fails, evaluate Dext with a written practice quote and auto-publish off.
6. If Dext is unfit, evaluate AutoEntry on a plan that can publish unpaid invoices.
7. Consider Hubdoc only if a person can hold every publish.
8. If no path passes, keep the improved manual process.

No product is approved for purchase by this playbook.
