# Configuration checklist

Purpose: give the support lead and account owner the next setup actions without opening raw playbook JSON.

Opportunity: order-status
Decision: Test the existing Shopify order view first and Gmail Drafts second. Keep the checklist-based manual process as the fallback. Do not add a connector or change plans for this test.

Use a non-production account named by the owner. Keep consequential actions behind a person.

- [ ] support lead: Assign an agent, reviewer, and separate refund and edit owners. Agree on requester verification, allowed status wording, and exception intake.
- [ ] account admin: Record editions and run the synthetic Shopify lookup under the intended role. Save a minimal record of the fields seen and any access failure.
- [ ] agent and reviewer: Run the Gmail Drafts check, including discard, approval, and a person clicking Send to an internal test inbox. Confirm no send happens before approval.
- [ ] support lead: Run all pilot cases and record expected versus actual replies and routes. Confirm no connector was installed and no refund, edit, or inventory action was taken.
- [ ] data owner: Record evidence and approval for EU handling of every in-scope account and any live pilot data before live testing.
- [ ] ops: Capture current-process timing and case mix where allowed, then compare against a limited human-run pilot. Count repeat work and handoffs.
- [ ] support lead and budget owner: Review results before expanding the process. If any paid proposal remains, confirm current spend, incremental written pricing as needed, and separate authorization.

## Documented product steps

- [ ] Gmail: Gmail Drafts. A person opens the draft and sends it.
  - [ ] Write the reply in Gmail and leave it in Drafts. Official help says Gmail automatically saves messages being worked on in Drafts.
  - [ ] A person reviews the draft against the source record.
  - [ ] A person sends the message. Do not enable an automatic send.
- [ ] Confirm expected result: A saved draft. No customer message leaves until a person sends it.
- [ ] Shopify: Shopify admin → Orders → search the order → view order details and fulfillment status
  - [ ] Open Orders in the Shopify admin. Search for the order by order number, customer name, or product details, then view the order details and fulfillment status.
  - [ ] Copy only the status fields needed for the reply.
  - [ ] Do not refund, edit, or cancel the order from this workflow.
  - [ ] Confirm the intended support role can open Orders and see status. Documentation is not account proof.
- [ ] Confirm expected result: A status answer drafted from the order record. No order change.

## Restrictions

- [ ] Keep these off: refunds, order edits, and automatic sending.

## Stop

- [ ] Do not move to live use if the intended role cannot reliably match and read orders, a draft can bypass human review, or EU handling is unconfirmed. Keep new connections off. Pause any live pilot on a wrong-recipient disclosure, automatic send, unauthorized store change, or residency breach.
