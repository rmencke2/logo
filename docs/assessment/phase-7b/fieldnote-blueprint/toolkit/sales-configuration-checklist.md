# Configuration checklist

Purpose: give the support lead and account owner the next setup actions without opening raw playbook JSON.

Opportunity: sales-notes
Decision: Start with a no-purchase manual dry run on the existing HubSpot path. Then validate a restricted CRM lookup and an AI draft that cannot write to HubSpot. Keep the AI recommendation conditional.

Use a non-production account named by the owner. Keep consequential actions behind a person.

- [ ] Sales pilot lead: Assign a pilot seller, hand over the example and template, and record baseline preparation, review, and save times.
- [ ] HubSpot account owner: Designate an authorized test record; run the manual note save as the seller and record the timeline result.
- [ ] Account owner and engineering: Record the plan and inspect the intended user's accessible sources and tools. Test allowed and denied lookups before creating any live connection.
- [ ] Engineering: Prove that the draft component receives only sanitized fields and has no CRM write, messaging, or refund tools. Run the negative tests and document the disable procedure.
- [ ] Sales pilot lead: Run paired or comparable manual and assisted cases, including failures and rejected drafts. Review timing, accuracy, and seller-save evidence.
- [ ] Budget owner: Confirm actual spend and any required written quote before considering a paid change. Keep the manual path available regardless of the purchase decision.

## Documented product steps

- [ ] HubSpot: Open the HubSpot record, click the Note icon, review and correct the prepared note, and have the seller click Save note. The saved note appears on the record timeline.
  - [ ] Source: https://knowledge.hubspot.com/records/manually-log-activities-on-records

## Restrictions


## Stop

- [ ] Stop the assisted path if it can write to CRM, send externally, refund, or receive payment data; if lookup or record association cannot be verified; or if the seller cannot personally save the note. Continue the manual or offline path as permissions allow. Do not commit spend while cost, budget, or authorization is unresolved.
