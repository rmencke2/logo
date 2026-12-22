# Configuration checklist

Purpose: give the bookkeeper and account owner the next setup actions without opening raw playbook JSON.

Opportunity: supplier-bills
Decision: Start a no-purchase native QuickBooks Online validation and establish the improved manual process as the baseline and fallback. Keep all purchase recommendations conditional.

Use a non-production account named by the owner. Keep consequential actions behind a person.

- [ ] Bookkeeper: Create the restricted bill register from the toolkit and time actual intake, entry, review and rework separately for bills and receipts. Done when: A supplier-bill-only baseline can be separated from the mixed labor figure.
- [ ] Account owner: Record the intended company, subscription and tested roles. Arrange an authorized non-production test location or stop at inspection. Done when: The route can be inspected without risking live accounting data.
- [ ] Bookkeeper and authorized poster: Prepare an unpaid supplier bill, outgoing sales invoice, paid receipt, duplicate, unreadable scan and unknown-vendor case for controlled use. Done when: Each test item has an expected type and result before upload.
- [ ] Authorized poster: Use the native Bills route, check for no posting before approval, then save one approved unpaid test Bill and reconcile it to the source. Done when: Before/after evidence and the Bill reference show the review hold and correct transaction type.
- [ ] Account owner: If a specialist is needed, apply the plan branch, inspect settings, confirm a supported no-code setup and run the specialist tests without a live connection. Done when: The actual test plan, required permissions, hold behavior and correct destination are documented.
- [ ] Account owner and bookkeeper: Review time, controls, exception results, scope and purchase constraints with the go/no-go criteria. Done when: The next documented decision is continue the incumbent pilot, evaluate the next eligible route, or stay manual.

## Documented product steps

- [ ] QuickBooks Online: All apps → Expenses & Bills → Bills → Add bill → Upload from computer
  - [ ] Open the intended QuickBooks Online company.
  - [ ] Go to All apps, then Expenses & Bills, then Bills.
  - [ ] From the Add bill dropdown, select Upload from computer.
  - [ ] Upload one PDF, JPEG, JPG, GIF, or PNG bill.
  - [ ] Review and verify the suggested fields before a person saves the bill.
  - [ ] Open the For review tab for uploaded bills and confirm no bill is saved before approval.
  - [ ] After approval, the authorized person selects Save and Close.
- [ ] Confirm expected result: A reviewable unpaid bill draft. No accounts-payable row exists until a person saves it.
- [ ] AutoEntry: AutoEntry Purchases folder → Inbox review → Publish
  - [ ] Visit the AutoEntry sign-up page and click Try for Free. The official help page says no credit card is required to start the trial.
  - [ ] Upload the purchase invoice to the AutoEntry Purchases folder, or use the company email-in address if that path is already approved.
  - [ ] If line items are required, enable Capture line items before upload.
  - [ ] Wait until the item appears for review. Do not publish from an unattended setting.
  - [ ] Review the extracted fields in the Inbox against the source document.
  - [ ] Code vendor, category, and tax.
  - [ ] A person selects Publish only after review. Leave auto-publish off.
- [ ] Confirm expected result: A reviewed purchase invoice published only after a person acts.
- [ ] Dext: Costs inbox → open the item → Publish to = Bill → Publish
  - [ ] If a practice trial is needed, start the published 14-day trial from the Dext practice pricing page. Do not treat a trial as a purchase.
  - [ ] Open the item in the Costs inbox.
  - [ ] Set Publish to as Bill.
  - [ ] A person selects Publish only after review.
  - [ ] Confirm the item appears in QuickBooks Online as a bill waiting to be paid.
- [ ] Confirm expected result: One unpaid bill waiting to be paid, created only after a person publishes.
- [ ] Hubdoc: Held later. Do not start a write-enabled trial until a hold setting is shown.
  - [ ] Do not connect Hubdoc for ledger writes while automatic publish remains the documented behavior.
  - [ ] If a hold setting is later shown, prove that a pending item causes no ledger change before any publish test.
- [ ] Confirm expected result: No Hubdoc ledger write during the current pilot.

## Restrictions

- [ ] AutoEntry: Simple Start cannot publish an unpaid bill. A paid-expense publish is not an unpaid supplier bill.
- [ ] Dext: Simple Start cannot publish an unpaid bill. A paid-expense publish is not an unpaid supplier bill.
- [ ] Hubdoc: The page documents automatic publish. A person must still hold every ledger write.

## Stop

- [ ] Stop the affected path immediately on an unapproved ledger write, incorrect company, automatic send, refund or payment, or inability to confirm a hold before posting. Do not start a write-enabled specialist test without controlled access, and do not purchase or upgrade from this plan.
