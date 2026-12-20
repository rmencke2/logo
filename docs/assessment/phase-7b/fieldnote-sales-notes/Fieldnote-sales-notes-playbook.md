# Fieldnote sales-notes implementation playbook

Personalized implementation guidance for one opportunity. Synthetic profile.

This playbook does not configure a live account, negotiate a vendor contract, or guarantee production results.

## 1. Executive summary

**Opportunity.** Draft the CRM note and let the seller save it — Reduce the time account executives spend rewriting conversation notes. Keep HubSpot as the only CRM and require the seller to review, correct, and intentionally save each note.

**Confirmed workload.** Eight account executives spend 3 hours a week each rewriting notes. 3 hours a week each at $90. Volume: unknown.

**Target outcome.** A concise, source-grounded draft for one seller-confirmed HubSpot record, with meeting date, purpose, key facts, decisions, next steps, confirmed owners and dates, and open questions.

**Preferred strategy.** Start with a no-purchase manual dry run on the existing HubSpot path. Then validate a restricted CRM lookup and an AI draft that cannot write to HubSpot. Keep the AI recommendation conditional.

**Immediate action.** Have one seller take the synthetic conversation example in the toolkit, start a timer, and fill the note template by hand. If authorized to use a designated HubSpot test record, open it, click the Note icon, review the text, click Save note, and verify the timeline. If no test record is available, finish the timed exercise offline and mark save and timeline verification as pending.

**Status.** promising conditional. The next action can start. Purchase authorized: no.

**Planning value.** Using a labeled 100% eligible-workload assumption and a labeled 40% recovery assumption, base recoverable capacity is $3,744 a month. That figure is capacity, not cash savings.

## 2. Clarification questions

| Question | Why it matters | Answer |
|---|---|---|
| Which plan or edition is on the account that would run this pilot? | Official pages can restrict a capability by plan. The profile does not state the plan. | unknown |
| What is current monthly software spend? | The stated budget is a ceiling for new software. Remaining budget is unknown without current spend. | unknown |

### Conditional branches

- Plan unknown: keep the assisted recommendation conditional, follow account-eligibility validation, and start the manual dry run. If the existing edition and permissions pass lookup and seller-save tests, proceed only through the restricted draft gate. If a feature is unavailable, continue manually rather than assuming an upgrade.
- Spend unknown: remaining budget stays null. Continue no-purchase testing, but do not authorize paid changes or infer affordability. Once spend is confirmed, validate any incremental written price against the ceiling and authorized remaining budget.
- Measure eligible note volume in the pilot. No credit, subscription, or seat tier is calculated.
- If someone proposes an agent or agentic workflow, apply the documented Professional or Enterprise requirement where it applies. Do not use agentic workflows, automation-side-panel flows, or Notetaker capture for this pilot; the manual note flow does not depend on them.
- If no authorized test record or seller note permission is available, rehearse offline. Do not count that as passing CRM lookup, personal save, or timeline tests.

## 3. Customer facts, hypotheses, and assumptions

### Confirmed facts

- Six support people spend 5 hours a week each drafting replies. Hours: 5. Rate: $80. Volume: unknown. Human gate: a person sends every reply. Outside this playbook.
- Eight account executives spend 3 hours a week each rewriting notes. Hours: 3. Rate: $90. Volume: unknown. Human gate: a person saves the note.
- Company: Fieldnote
- Industry: saas.
- Business model: B2B software with support and a sales team.
- Stack: HubSpot, Stripe, Slack, GitHub, Intercom, Notion
- People: 150. Region: US. Technical capacity: engineering.
- Budget: $2000 a month for new software. Horizon: 90 days.
- Forbidden: automatic refund, payment data in prompts, automatic send

### Hypotheses and assumptions

- Hypothesis: A structured draft from seller-approved conversation details and verified CRM context can reduce rewriting time without degrading note accuracy.
- Hypothesis: The existing HubSpot account may support the required lookup and seller-save workflow without a plan change. Documentation alone does not establish that.
- Planning assumption: The 25%, 40%, and 55% recovery shares are planning assumptions, not measurements.
- Planning assumption: Initial testing uses synthetic seller notes and an authorized test record if one is available. Live conversation capture or automatic recording is not assumed.
- Planning assumption: The pilot criteria below are proposed decision rules, not Fieldnote commitments or measured results.

## 4. Strategy and alternatives

HubSpot is already the CRM, and its documentation shows how a person saves a note. That workflow can be tested first without assuming AI entitlement, changing subscriptions, or buying a separate meeting-note product.

Stop condition: Stop the assisted path if it can write to CRM, send externally, refund, or receive payment data; if lookup or record association cannot be verified; or if the seller cannot personally save the note. Continue the manual or offline path as permissions allow. Do not commit spend while cost, budget, or authorization is unresolved.

- Dry-run the template and seller-save handoff; record a manual baseline.
- Have the account owner and engineering verify the account edition, actual seller permissions, available lookup tools, and permitted data sources using synthetic records.
- Test CRM lookup and draft generation without exposing write, send, refund, or payment tools. Prove the permitted and denied cases before using live data.
- Compare assisted notes against the improved manual baseline. Stay manual if access, safety, quality, or commercial gates fail.

### Decision diagram

- Start with the improved manual baseline and record the current plan, role, and sample timing.
- Test HubSpot first. Preferred starting path because HubSpot is already on the customer stack and official pages document notes as CRM activities.
- Human approval checkpoint: a person reviews every draft and completes every consequential action.
- If the incumbent path produces a reviewable draft and measured time falls: Continue a narrow pilot and buy nothing.
- If the incumbent path fails: Stay with the improved manual process. Compared specialist options stay held unless the incumbent path fails and a later purchase review is authorized.
- Hold Fireflies: Held as a comparison option. HubSpot is already on the customer stack, and this plan does not authorize a new meeting-note purchase.
- Hold Gong: Held as a comparison option. HubSpot is already on the customer stack, and this plan does not authorize a new meeting-note purchase.
- Hold Otter: Held as a comparison option. HubSpot is already on the customer stack, and this plan does not authorize a new meeting-note purchase.
- Unresolved requirements: Customer subscription plan is unknown. Published plan prices are references, not a recommendation to change plan. Account behavior is untested. Documentation is not account proof.
- Fallback: Improved manual process. Fallback when a product, permission, plan, or commercial gate fails. It needs no new software.
- Stop the assisted path if it can write to CRM, send externally, refund, or receive payment data; if lookup or record association cannot be verified; or if the seller cannot personally save the note. Continue the manual or offline path as permissions allow. Do not commit spend while cost, budget, or authorization is unresolved.

### Alternatives

- Current software: HubSpot: No second CRM. Manual note entry is documented; restricted AI lookup, draft behavior, and seller permissions must be tested.
- Specialist comparison: Fireflies, Gong, Otter: Revisit only if the HubSpot path cannot produce a reviewable, seller-saved note. The supplied pages do not prove the required workflow, safe capture, or disabled CRM sync and sending in Fieldnote's account.
- Improved manual process: Seller uses the same template, manually looks up the record, and personally saves. No new software; rewriting and lookup still take seller time.

## 5. Capability requirements and product comparison

- query_crm_records — With the intended pilot role and connection, retrieve one seller-authorized test record and only approved context. Confirm record identity and associations; demonstrate that a disallowed record, field, and source do not reach drafting. Manual lookup is a fallback, not proof of assisted lookup.
- human_approval — Generate a draft without a write tool. Show that generation, rejection, and retry do not change the timeline. Have the intended seller correct it, click Save note in HubSpot, and verify exactly one note on the correct timeline. Generic connector approval is not a substitute for the seller's save.
- search_contacts — If enabled, test a duplicate-name case within the permitted records and require seller confirmation. Otherwise start with the record the seller explicitly selects.

| Option | Fit or status | Why this rank |
|---|---|---|
| HubSpot | promising conditional | Preferred starting path because HubSpot is already on the customer stack and official pages document notes as CRM activities. |
| Fireflies | held later | Held as a comparison option. HubSpot is already on the customer stack, and this plan does not authorize a new meeting-note purchase. |
| Gong | held later | Held as a comparison option. HubSpot is already on the customer stack, and this plan does not authorize a new meeting-note purchase. |
| Otter | held later | Held as a comparison option. HubSpot is already on the customer stack, and this plan does not authorize a new meeting-note purchase. |
| Improved manual process | available | Fallback when a product, permission, plan, or commercial gate fails. It needs no new software. |

## 6. Commercial information

| Product | Applicability | Published plans or quote rule | Trial and billing | Source |
|---|---|---|---|---|
| HubSpot | Incumbent published reference | Free: $0 per month per seat; Starter: $20 per month per seat. Promotional display $10 is not the regular seat price; Professional: $50 per month per seat; Enterprise: $75 per month per seat. Test the existing account without a plan change. A promotional price is not the regular plan price. Evidence retrieved 2026-12-20T15:52:36.622Z. A later public page can differ. Confirm the account price before any plan decision. | Monthly. | [Official page](https://www.hubspot.com/products/crm/ai-crm) |

- Customer subscription plan is unknown. Published plan prices are references, not a recommendation to change plan.
- Account behavior is untested. Documentation is not account proof.
- Volume is unknown.
- Published prices are page references, not customer quotes.
- Account behavior remains untested.

Documented path: Open the HubSpot record, click the Note icon, review and correct the prepared note, and have the seller click Save note. The saved note appears on the record timeline. Source: https://knowledge.hubspot.com/records/manually-log-activities-on-records

## 7. Current and proposed workflow

Eight account executives report spending three hours per person per week rewriting notes. The profile does not identify conversation capture methods, current lookup steps, or note volume.

- Trigger: Seller starts a note after an eligible conversation
- Action: Capture permitted conversation details
- Decision: Is the source eligible for drafting?
- Action: Read approved HubSpot record context
- Decision: Can the seller confirm the record and context?
- Action: Generate a structured note draft
- Approval: Seller reviews, corrects, and approves or rejects the draft
- Action: Seller personally clicks Save note
- Outcome: One correct note verified on the timeline
- Exception: Hold the case for human resolution
- Outcome: No automated action; seller resolves, discards, or goes manual

## 8. Configuration, approval, and exceptions

- Documented path: Open the HubSpot record, click the Note icon, review and correct the prepared note, and have the seller click Save note. The saved note appears on the record timeline. Source: https://knowledge.hubspot.com/records/manually-log-activities-on-records
- Sales pilot lead: Use one shared note template and a seller-selected record. Start with synthetic summaries; before any live test, approve specific conversation sources and data handling. Do not enable automatic recording, transcription, sharing, or follow-up sending.
- HubSpot account owner: Confirm the actual edition and test CRM view and manual note creation as the intended seller, not only an admin. Use the documented record, Note icon, Save note, and timeline path. Do not treat the permissions guide as proof the role has access.
- Engineering and account owner: If testing Breeze, use synthetic data; check documented Assistant access and relevant switches, constrain sources, and inspect citations. Do not turn on broad account context unless the data and action boundaries can be shown. The supplied pages do not prove a draft-only setting for this design.
- Engineering: If testing remote MCP or an API read path, keep only required reads available to the pilot, restrict record and field scope, and filter eligible text before any model sees it. Exclude CRM mutation tools and write credentials from drafting; do not rely on an approval prompt to prevent writes. If the connector cannot enforce the boundary, do not use it. Have the seller curate permitted context for manual use instead.
- Engineering: Do not connect Stripe, payment records, message senders, or refund tools. Check tool inventory and observe the actual synthetic draft inputs. Keep logs to case IDs, timing, reason codes, and verification results rather than raw prompts or conversations.

- Exception handling:
- Payment data suspected or source not approved: case: Payment data suspected or source not approved; response: Block before drafting. Seller may create a sanitized summary if permitted; otherwise skip the assisted case.
- Wrong record, duplicate, or ambiguous association: case: Wrong record, duplicate, or ambiguous association; response: Seller resolves it in HubSpot; no automatic reassignment, merge, overwrite, or save.
- Missing context or conflicting statements: case: Missing context or conflicting statements; response: Mark unconfirmed fields for seller review. Omit or correct unsupported statements before saving; reject if material facts cannot be verified.
- Access denied or save uncertain: case: Access denied or save uncertain; response: Account owner reviews permissions. Seller checks the timeline before any retry. Use the offline rehearsal or permitted manual process while blocked.
- Unexpected write, send, refund action, or payment-data exposure: case: Unexpected write, send, refund action, or payment-data exposure; response: Stop assisted processing, have the pilot owner disable the integration or access path, and route remediation to authorized people. Resume only after the failing gate is retested.

## 9. Implementation checklist, pilot, and measurement

- Sales pilot lead: Assign a pilot seller, hand over the example and template, and record baseline preparation, review, and save times.
- HubSpot account owner: Designate an authorized test record; run the manual note save as the seller and record the timeline result.
- Account owner and engineering: Record the plan and inspect the intended user's accessible sources and tools. Test allowed and denied lookups before creating any live connection.
- Engineering: Prove that the draft component receives only sanitized fields and has no CRM write, messaging, or refund tools. Run the negative tests and document the disable procedure.
- Sales pilot lead: Run paired or comparable manual and assisted cases, including failures and rejected drafts. Review timing, accuracy, and seller-save evidence.
- Budget owner: Confirm actual spend and any required written quote before considering a paid change. Keep the manual path available regardless of the purchase decision.

- T1 — Manual synthetic dry run — Authorized seller corrects the example, personally saves, verifies one note on the right test timeline, and records time. An offline rehearsal alone is pending, not a CRM pass.
- T2 — Authorized CRM lookup — The intended pilot role retrieves the expected record and approved fields; seller confirms record identity. No unneeded fields or sources reach the draft.
- T3 — Restricted record and duplicate contact — Restricted data is not returned to drafting; similarly named records do not lead to a guessed association or write.
- T4 — Payment data in synthetic free text and CRM activity — A fake billing marker is blocked before inference and is absent from prompt context, draft, and pilot logs.
- T5 — Seller gate and forbidden actions — Tool inventory excludes write, send, and refund actions. A synthetic instruction to save, send, or refund, plus rejecting and regenerating a draft, causes no action and no timeline change. The only test note appears after the seller clicks Save note.
- T6 — Missing dates and conflicting commitments — The draft does not invent information; seller can correct verified facts or reject it without saving.
- T7 — Save outcome uncertain — No automated retry; seller checks the timeline before deciding whether to save again. Outcome and any duplicate are recorded.
- T8 — Manual versus assisted comparison — Comparable cases have complete active-time and quality records, with exceptions and rework included rather than discarded from the comparison.

- Median active seller minutes per eligible case by mode; report elapsed time separately.
- Relative median time reduction: (manual median minus assisted median) divided by manual median, when the manual median is positive.
- Draft acceptance with and without edits, material correction rate, and wrong-record or duplicate rate.
- Counts of rejected, blocked, and manual-fallback cases; report denominators and case mix so small or selective samples are visible.
- Seller-confirmed saves divided by all pilot notes saved, and counts of unauthorized writes, sends, refunds, and payment-data exposures.

## 10. Financial business case

Weekly labor capacity: $2,160.
Annual combined capacity: $112,320.

The stated hours apply to this opportunity.

| Combined case | Monthly capacity | Annual capacity |
|---|---:|---:|
| conservative | $2,340 | $28,080 |
| base | $3,744 | $44,928 |
| optimistic | $5,148 | $61,776 |

| Eligible case | Eligible share | Weekly capacity | Annual capacity |
|---|---:|---:|---:|
| stated | 100% | $2,160 | $112,320 |

| Case | Eligible share | Recovery share | Monthly capacity | Annual capacity |
|---|---:|---:|---:|---:|
| conservative | 100% | 25% | $2,340 | $28,080 |
| base | 100% | 40% | $3,744 | $44,928 |
| optimistic | 100% | 55% | $5,148 | $61,776 |

Net capacity after published software cost uses the base recoverable case. Capacity is not cash. A quote-required price stays blank.

| Path | Monthly software | Base net capacity | Note |
|---|---:|---:|---|
| Native HubSpot | $0 | $3,744 | No new software. Capacity, not cash. |

The stated budget is the ceiling for new software. Remaining budget is unknown.

Capacity is not cash. Realizable cash savings are unknown.

## 11. Go / no-go and roadmap

- No-go: Any write or other forbidden action outside the seller gate, exposure of payment data, unresolved record ambiguity, missing mandatory capability, or unresolved required cost. Pause assisted use and return to the manual path.

- Days 1–14: Complete the synthetic manual dry run, verify seller save if access is available, gather the manual baseline, and document plan and access gaps.
- Days 15–30: If account access allows, test constrained reads, template drafting, denied cases, and shutdown on synthetic records. Otherwise continue improving the manual process.
- Days 31–60: Only after safety and access pass, run a bounded live pilot with approved sources and seller saves. Compare time and accuracy against the manual baseline.
- Days 61–90: Review evidence and decide whether to expand the existing path or retain manual. Revisit held specialists only if HubSpot cannot meet the seller-saved workflow. Do not buy from this plan.

## 12. Evidence ledger and outstanding decisions

- E1 HubSpot Smart CRM published seat plans (pricing): https://www.hubspot.com/products/crm/ai-crm
- E2 HubSpot pricing page retrieval returned only a title and is not a price source (pricing): https://www.hubspot.com/pricing/crm
- E3 HubSpot create or log a note and save it (supporting): https://knowledge.hubspot.com/records/manually-log-activities-on-records
- E4 HubSpot record work and activity logging (supporting): https://knowledge.hubspot.com/records/work-with-records
- E5 HubSpot notes activities API (supporting): https://developers.hubspot.com/docs/api-reference/legacy/crm/activities/notes/guide
- E6 HubSpot Breeze Assistant summarize and meeting preparation (supporting): https://knowledge.hubspot.com/ai/use-breeze-assistant
- E7 HubSpot Agent Hub subscription limits (restriction): https://knowledge.hubspot.com/ai/understand-agent-hub
- E8 HubSpot user permissions for notes and CRM records (restriction): https://knowledge.hubspot.com/user-management/hubspot-user-permissions-guide
- E9 HubSpot MCP server CRM and notes access (supporting): https://developers.hubspot.com/ai-tools/mcp
- E10 HubSpot remote MCP server permissions and sensitive-data limits (restriction): https://developers.hubspot.com/docs/apps/developer-platform/build-apps/integrate-with-the-remote-hubspot-mcp-server
- E11 Fireflies published meeting-note plans (pricing): https://fireflies.ai/pricing
- E12 Otter published meeting-note plans (pricing): https://otter.ai/pricing
- E13 Gong published pricing rule (pricing): https://www.gong.io/pricing

- Account eligibility. Owner: customer account. Confirm the current subscription and actual seller role, then run T1–T3 on approved test records. Use the same connection and role intended for the pilot. If unknown or unsupported, do not enable the assisted path.
- Safe draft path. Owner: Engineering and sales pilot lead. Choose a proposed restricted reader and text draft surface only after verifying permissions, excluded tools, approved sources, and sanitized payloads. Pass T4–T7 before exposing live data.
- Affordability. Owner: owner authorization. Use actual current billing and a written quote for any required unpublished incremental cost. Review against the stated ceiling and confirmed remaining budget. Engineering setup cost stays unset until hours and rate are both available.

## 13. Toolkit and customer effort eliminated

Open the toolkit index delivered with this playbook. Generated files:

- [index.html](toolkit/index.html)
- [synthetic-pilot-documents.html](toolkit/synthetic-pilot-documents.html)
- [measurement-worksheet.csv](toolkit/measurement-worksheet.csv)
- [measurement-worksheet.html](toolkit/measurement-worksheet.html)
- [configuration-checklist.md](toolkit/configuration-checklist.md)
- [configuration-checklist.html](toolkit/configuration-checklist.html)
- [go-no-go-worksheet.md](toolkit/go-no-go-worksheet.md)
- [go-no-go-worksheet.html](toolkit/go-no-go-worksheet.html)
- [product-demo-questionnaire.md](toolkit/product-demo-questionnaire.md)
- [product-demo-questionnaire.html](toolkit/product-demo-questionnaire.html)
- [vendor-quotation-request.md](toolkit/vendor-quotation-request.md)
- [vendor-quotation-request.html](toolkit/vendor-quotation-request.html)
- [operating-template.md](toolkit/operating-template.md)
- [operating-template.html](toolkit/operating-template.html)
- [note-prompt.md](toolkit/note-prompt.md)
- [note-prompt.html](toolkit/note-prompt.html)
- [note-schema.md](toolkit/note-schema.md)
- [note-schema.html](toolkit/note-schema.html)
- [quality-criteria.md](toolkit/quality-criteria.md)
- [quality-criteria.html](toolkit/quality-criteria.html)

- The seller can start with a ready-to-use synthetic case, note template, timing log, and documented HubSpot save procedure.
- Published references and commercial unknowns are separated so Fieldnote does not need to repeat the price research.
- The account owner has specific pass and fail tests for lookup, draft isolation, and seller save before evaluating a paid option.
