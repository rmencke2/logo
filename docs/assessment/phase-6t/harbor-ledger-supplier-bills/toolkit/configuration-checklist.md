# Configuration checklist

Opportunity: supplier-bills
Decision: Start with the improved manual process for baseline and fallback. Validate native QuickBooks Online capture first in an isolated company. Evaluate AutoEntry or Dext only if native capture fails a required test or does not reduce effort enough.

Use a non-production account named by the owner. Keep consequential actions behind a person.

- [ ] {"owner":"Bookkeeper","task":"Start the intake and timing log with the next supplier bill. Record receipt work separately and keep manual posting in place.","completion_evidence":"First classified, timed batch with source and approval references."}
- [ ] {"owner":"Account owner","task":"Identify the pilot company and plan, confirm the designated poster's role, and locate a non-production company. If isolation is unavailable, continue manual logging and offline draft exercises only.","completion_evidence":"Documented plan, role, company, and test boundary."}
- [ ] {"owner":"Bookkeeper","task":"Prepare dummy unpaid bills, sales invoices, and paid receipts. Record the isolated ledger state before upload.","completion_evidence":"Fixture list and before-test accounts-payable and transaction records."}
- [ ] {"owner":"Bookkeeper and account owner","task":"Run the native test suite. Record the displayed extraction, approval steps, final transaction type, and side effects.","completion_evidence":"Completed tests with before/after evidence and unexplained results logged."}
- [ ] {"owner":"Account owner","task":"If native falls short, review specialist scope, applicable terms, and isolation. Allow only disconnected, staff-operated testing; obtain required written quotes without authorizing a purchase.","completion_evidence":"Recorded vendor terms and explicit test boundary, or decision to remain manual."}
- [ ] {"owner":"Bookkeeper and firm owner","task":"Compare the measured results with the manual benchmark and sign the go/no-go record.","completion_evidence":"Safety results, time and accuracy measures, applicable cost, and named decision owner."}

## Stop

- [ ] Stop assisted capture if testing cannot be isolated, upload or review writes to the ledger, a record lands in the wrong client or transaction type, or any send, payment, or refund is triggered. Also stop expansion if essential work still needs a developer or the applicable recurring cost cannot be confirmed and approved. Continue the manual process.
