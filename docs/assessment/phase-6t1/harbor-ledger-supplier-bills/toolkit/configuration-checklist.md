# Configuration checklist

Opportunity: supplier-bills
Decision: Start a no-purchase native QuickBooks Online validation and establish the improved manual process as the baseline and fallback. Keep all purchase recommendations conditional.

Use a non-production account named by the owner. Keep consequential actions behind a person.

- [ ] {"owner":"Bookkeeper","task":"Create the restricted bill register from the toolkit and time actual intake, entry, review and rework separately for bills and receipts.","done_when":"A supplier-bill-only baseline can be separated from the mixed labor figure."}
- [ ] {"owner":"Account owner","task":"Record the intended company, subscription and tested roles. Arrange an authorized non-production test location or stop at inspection.","done_when":"The route can be inspected without risking live accounting data."}
- [ ] {"owner":"Bookkeeper and authorized poster","task":"Prepare an unpaid supplier bill, outgoing sales invoice, paid receipt, duplicate, unreadable scan and unknown-vendor case for controlled use.","done_when":"Each test item has an expected type and result before upload."}
- [ ] {"owner":"Authorized poster","task":"Use the native Bills route, check for no posting before approval, then save one approved unpaid test Bill and reconcile it to the source.","done_when":"Before/after evidence and the Bill reference show the review hold and correct transaction type."}
- [ ] {"owner":"Account owner","task":"If a specialist is needed, apply the plan branch, inspect settings, confirm a supported no-code setup and run the specialist tests without a live connection.","done_when":"The actual test plan, required permissions, hold behavior and correct destination are documented."}
- [ ] {"owner":"Account owner and bookkeeper","task":"Review time, controls, exception results, scope and purchase constraints with the go/no-go criteria.","done_when":"The next documented decision is continue the incumbent pilot, evaluate the next eligible route, or stay manual."}
- [ ] Follow the documented path: All apps → Expenses & Bills → Bills, then upload and review before a person saves the bill.
- [ ] Check restriction: AutoEntry — Simple Start cannot publish an unpaid bill. A paid-expense publish is not an unpaid supplier bill.
- [ ] Check restriction: Dext — Simple Start cannot publish an unpaid bill. A paid-expense publish is not an unpaid supplier bill.
- [ ] Check restriction: Hubdoc — The page documents automatic publish. A person must still hold every ledger write.

## Stop

- [ ] Stop the affected path immediately on an unapproved ledger write, incorrect company, automatic send, refund or payment, or inability to confirm a hold before posting. Do not start a write-enabled specialist test without controlled access, and do not purchase or upgrade from this plan.
