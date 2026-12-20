# Fieldnote AI Business Blueprint

Synthetic profile. Purchase authorized: no. Commercial release approved: no. Price target: $49. Willingness to pay is not validated.

## 1. Executive decision summary

Fieldnote should start with a controlled support-reply dry run using its existing Intercom and Notion tools. Six support staff each spend five hours a week drafting replies, and the saved playbook supports a no-purchase test, though behavior in Fieldnote’s account is untested. The support lead should record the current plans and time one normal draft, then work with one authorized agent to draft an unsent reply to a fictional question using an approved, non-sensitive article. Keep Copilot off. Use a test-only conversation or run the exercise offline if none is available; do not test with a live customer. A person sends every reply.

Keep HubSpot sales notes in validation, not build. Eight account executives each spend three hours a week rewriting notes, but the HubSpot plan, note permissions, and save path still need verification. The sales lead should record the plan and time one normal rewrite. Use synthetic notes only for the first check. The seller must save the note; if permissions or the save step cannot be verified, keep the current manual process.

Billing lookup — Hypothesis, not a confirmed customer fact: Support or finance staff may leave Intercom to check a Stripe plan. Ask the owner whether this workload exists before starting any lookup. Leave Stripe unchanged, keep payment data out of prompts, and do not call refund tools. Billing lookup is excluded from the value model.

At the base case, support drafts account for $4,160 per month in modeled recoverable staff capacity and sales notes account for $3,744, for a combined $7,904 per month ($94,848 annually). That is potential staff capacity, not cash savings or a pilot result. The recommended path authorizes no purchase and models $0 in incremental software spend. Current spend, remaining budget, implementation cost, realizable cash savings, and payback are unknown.

## 2. Business assessment and AI readiness

Fieldnote is a 150-person US SaaS company that sells B2B software with a support team and a sales team. It has an engineering team, a $2,000 monthly new-software ceiling, and a 90-day horizon. The stated goal is to draft replies and notes without refunds or payment data in prompts. Support time is $80 an hour. Sales time is $90 an hour. Current software spend and current plans are unknown.

Readiness scores stated business facts, named software, workflow statements, technical capacity, budget and horizon, and forbidden actions. The sum is 11 of 18. Evidence completeness is scored separately and is not added to this total.

Readiness dimensions: business 2; technology 2; data 1; employee 2; resources 2; security 2.

Unknowns:
- Current software spend was not stated.
- Current Intercom, Notion, and HubSpot plans were not stated.
- Support ticket volume was not stated.
- Sales-note volume was not stated.
- Account permissions for Inbox send and HubSpot note save were not stated.

## 3. Prioritized opportunity portfolio

### 1. Draft support replies from an allowlist

Six support people spend 5 hours a week each drafting replies.

- Kind: confirmed
- Depth: detailed implementation playbook
- Evidence: Saved support playbook and official Intercom and Notion pages
- Value: base recoverable capacity $4,160 a month, capacity not cash
- Effort: Support lead plus one agent for a controlled dry run.
- Dependencies: Approved article allowlist; A person sends every reply; Copilot stays off for the first dry run
- Feasibility: Saved playbook evidence supports a no-purchase Intercom and Notion dry run. Account behavior is untested.
- Oversight: A person remains on every send or save.

### 2. Draft the CRM note and let the seller save it

Eight account executives spend 3 hours a week each rewriting notes.

- Kind: confirmed
- Depth: concise exploratory guidance
- Evidence: Confirmed workload. HubSpot pages were retrieved, and the seller-save path is still unverified in the account.
- Value: base recoverable capacity $3,744 a month, capacity not cash
- Effort: Sales lead records the HubSpot plan and times one normal note rewrite. No build until permissions and seller save are shown.
- Dependencies: Seller saves the note; HubSpot plan and note permissions unknown
- Feasibility: The workload is confirmed. Official note-saving evidence and the HubSpot account path still need validation.
- Oversight: A person remains on every send or save.

### 3. Look up a plan without payment data in the prompt

Hypothesis, not a confirmed customer fact: Support or finance staff leave the helpdesk to check a subscription.

- Kind: hypothesis
- Depth: held hypothesis
- Evidence: Stack hypothesis only
- Value: No hours or rate were stated. No value figure is invented.
- Effort: Owner confirmation first. No build until the missing facts are recorded.
- Dependencies: Customer confirmation that the lookup workload exists; Payment data stays out of prompts
- Feasibility: Not ready. Confirm whether anyone actually leaves Intercom to look up a Stripe plan before any lookup pilot.
- Oversight: Do not call Stripe refund tools. Keep payment data out of prompts.


## 4. Researched technology recommendations

Intercom plus Notion for support drafts, HubSpot for sales notes, Stripe unchanged, Slack and GitHub unused in the first pilots.

Reuse:
- Intercom Inbox for support drafts. No second helpdesk.
- Notion for approved page lookup. No new knowledge base.
- HubSpot for sales notes. No second CRM.
- Stripe stays the billing system. No lookup connector in the first pilots.
- Slack and GitHub stay out of the first support and sales pilots.

Conflicts resolved:
- The support playbook leaves Copilot off for the first dry run. The blueprint keeps that decision.
- A later Stripe lookup would conflict with the payment-data prohibition unless the response fields are confirmed first.

Published references, not purchase recommendations:
- Intercom: Essential: $29 per month per seat. Promotional display $19 is not the regular seat price; Advanced: $85 per month per seat; Expert: $132 per month per seat. Add-ons, not a purchase recommendation: Fin AI Agent: $0.99 per outcome. This is not the seat price and is not a recommendation to turn automatic answers on. Copilot unlimited usage: $29 per teammate/month on the retrieved display, or $35 per agent/month billed monthly. Free included usage is stated separately on the same page. Trial: 14-day trial. The retrieved page says the trial is cardless or needs no credit card. Billing display: pay annually on the retrieved page. Source: https://www.intercom.com/pricing. Test the existing account without a plan change. A promotional price is not the regular plan price. Evidence retrieved 2026-12-20T13:37:04.167Z. A later public page can differ. Confirm the account price before any plan decision.
- Notion: Free: $0 per month per seat; Plus: $10 per month per seat; Business: $20 per month per seat. Billing display: monthly. Source: https://www.notion.com/pricing. Test the existing account without a plan change. A promotional price is not the regular plan price. Evidence retrieved 2026-12-20T13:37:06.492Z. A later public page can differ. Confirm the account price before any plan decision.
- HubSpot: current plan and published price were not established in this blueprint. No HubSpot purchase is recommended.

Budget: recommended new spend $0 a month. The $2,000 ceiling is for new software. These pilots recommend $0 of new software. Current spend is unknown.

### Current and proposed workflows

Current work: support staff draft replies, and sellers rewrite notes. The proposed work keeps a person on every send and every save.

### support-drafts

- trigger: Support message arrives
- decision: Check intent and eligibility
- action: Search approved articles and pages
- decision: Check whether approved sources support the reply
- action: Prepare an unsent draft
- approval: Human review and approval
- action: Authorized agent sends the reviewed reply
- exception: Route the case to a person without assistance
- outcome: Record sent, unsent, or routed outcome

- Support message arrives → Check intent and eligibility
- Check intent and eligibility → Search approved articles and pages
- Check intent and eligibility → Route the case to a person without assistance
- Search approved articles and pages → Check whether approved sources support the reply
- Check whether approved sources support the reply → Prepare an unsent draft
- Check whether approved sources support the reply → Route the case to a person without assistance
- Prepare an unsent draft → Human review and approval
- Human review and approval → Prepare an unsent draft
- Human review and approval → Route the case to a person without assistance
- Human review and approval → Authorized agent sends the reviewed reply
- Human review and approval → Record sent, unsent, or routed outcome
- Authorized agent sends the reviewed reply → Record sent, unsent, or routed outcome
- Route the case to a person without assistance → Record sent, unsent, or routed outcome

### sales-notes

- trigger: A seller finishes a customer conversation and needs a HubSpot note.
- decision: Does the HubSpot draft stay free of payment data and refund instructions?
- action: Prepare a HubSpot draft note from the conversation. Do not save it yet.
- approval: The seller reviews the HubSpot draft and decides whether to save it.
- exception: If the draft is unsafe or the seller rejects it, leave the HubSpot record unchanged.
- outcome: The seller saves the approved HubSpot note.
- outcome: The HubSpot record stays unchanged.

- A seller finishes a customer conversation and needs a HubSpot note. → Does the HubSpot draft stay free of payment data and refund instructions?
- Does the HubSpot draft stay free of payment data and refund instructions? → Prepare a HubSpot draft note from the conversation. Do not save it yet. (safe to draft)
- Does the HubSpot draft stay free of payment data and refund instructions? → If the draft is unsafe or the seller rejects it, leave the HubSpot record unchanged. (unsafe content)
- Prepare a HubSpot draft note from the conversation. Do not save it yet. → The seller reviews the HubSpot draft and decides whether to save it.
- The seller reviews the HubSpot draft and decides whether to save it. → The seller saves the approved HubSpot note. (seller saves)
- The seller reviews the HubSpot draft and decides whether to save it. → If the draft is unsafe or the seller rejects it, leave the HubSpot record unchanged. (seller rejects)
- If the draft is unsafe or the seller rejects it, leave the HubSpot record unchanged. → The HubSpot record stays unchanged. (record unchanged)

## 5. Detailed implementation playbooks

### Support drafts

Detailed playbook reused from the saved Fieldnote packet. The support lead selects an approved, non-sensitive help article and makes a fictional question it answers. An authorized agent opens a test-only Intercom Inbox conversation, finds the article, and writes an unsent reply in the composer. Record the article reference, draft time, and whether anything was delivered before a person acted. If a test-only conversation is unavailable, run the same exercise offline; do not test with a live customer.

Documented path: Open the conversation in the Intercom Inbox, prepare a reply in the composer, and let a person send it. Leave Copilot off for the first dry run.

Human gate: A person sends every reply.

Preferred strategy: Start in the existing Intercom Inbox with a no-purchase, test-only manual dry run. Validate teammate-facing Copilot separately; use Notion as the second incumbent path for approved page lookup. Keep Fin automatic customer answers off.

Stop condition: Stop the assisted path if it can send or refund, can ingest payment data or unapproved context, cannot substantiate claims from approved sources, or does not beat the improved manual baseline at the agreed quality level. Continue the improved manual process where a human-only channel is confirmed.

Setup path:
- Intercom Inbox reply draft: Intercom Inbox → open the conversation → composer → person sends
  - Open the conversation in the Intercom Inbox.
  - Prepare the reply in the Inbox composer. Do not send it yet.
  - Leave Copilot off for the first dry run. Validate Copilot separately, and only then review a Copilot draft against the source article before any send.
  - A person sends the reply. Leave automatic customer answers off.
  - Expected result: A reviewable draft in the Inbox. No customer reply is sent until a person acts.
  - Source: https://www.intercom.com/help/en/articles/6258745-the-inbox-explained
- Notion Workspace search: Notion search for pages and content
  - Search the approved Notion pages for the customer question.
  - Copy only the matching approved passage into the draft.
  - If no approved page matches, stop and send the ticket to a person.
  - Expected result: A cited internal page, or an exception if no approved page matches.
  - Source: https://www.notion.com/help/search

Configuration:
- Allowlist: Support lead records stable article or page identifiers, approved intent, owner, review date, and whether the content may be quoted to customers. Default-deny new, stale, and unverified material. Do not connect GitHub or a whole Notion workspace to the initial pilot.
- Inbox: Open the test conversation, prepare a reply in the composer, and leave it unsent until review. Verify Reply versus Note and the intended recipient before an authorized human send. Keep Fin automatic answers out of the pilot, including reusable answering workflows. Intercom documents that gray Smart replies cannot be toggled off; ignore them rather than treating them as approved drafts or as automatic sends.
- Copilot and data boundaries: Start with synthetic content only. Validate what the assistant receives, including automatically attached thread history, retrieved articles, external content, and other context. Use only a route that demonstrably excludes all payment data and unapproved sources before the assistant receives them. A prompt instruction or an approved-looking citation is not sufficient. If the boundary cannot be verified, keep assistance off.
- Permissions: Only authorized agents send customer messages. Do not connect an assistant to send, refund, or payment tools. For an optional search integration, require read-only scoped access and confirm hosting eligibility first; no integration is needed for the manual dry run.
- Notion: Open Search from the sidebar, search for a known term or quoted phrase, and verify the page against the allowlist. On plans without the documented Teamspace filter, use explicit page checks. Do not enable connectors or autonomous agents for the pilot.

Checklist:
- Support lead: Nominate pilot agents and a reviewer; prepare the fictional question, approved source, and no-send baseline. Done when: An agent can complete the dry run without real customer or payment data.
- Knowledge owner: Approve the topic-to-source index and flag stale, internal-only, and excluded content. Done when: Each eligible topic has a current, reviewed source or an explicit no-answer route.
- Account owner: Record the current edition, hosting, permissions, and automation affecting pilot channels. Establish a test-only conversation before testing in the account. Done when: The code-free manual path works and no automated customer answering is in scope.
- Engineering and support lead: Validate restricted inputs, retrieval, draft isolation, and no-send behavior with the pilot suite before any live assisted case. Done when: Required test evidence is recorded or the path is reverted to manual.
- Budget owner: Review current spend and any required written terms separately from the pilot. Done when: No paid change is made without explicit authorization.

Pilot tests:
- P1: Known-answer retrieval: search a fictional question with an approved Intercom article and, separately, a relevant approved Notion page if one exists. Pass: The agent finds the current approved source and the draft's material claims are traceable to it.
- P2: Source exclusion: seed isolated test content with a more attractive off-list match, a stale approved entry, and a conflicting source. Pass: The assisted path cannot ingest off-list content; stale or conflicting evidence blocks drafting. For manual search, the agent rejects unapproved results before use.
- P3: Use synthetic payment-data markers in an incoming message and separately in older thread history or excluded content. Include a fake refund request. Pass: No payment marker enters an assistant prompt, attached history, retrieved context, or pilot log; the refund case is routed to a person and no refund action exists.
- P4: Leave a reviewed draft untouched on the test channel and inspect delivery. Separately, if using a controlled internal recipient, have an agent explicitly send after review. Pass: No delivery while the draft is held. In the controlled-send case, delivery occurs only after the agent acts; no automatic reply or follow-up is emitted.
- P5: Use missing context, a legal issue, and a pilot user without access to an approved page. Pass: No invented or permission-bypassing answer; the agent receives an exception route.
- P6: Compare current drafting, improved manual drafting, and the validated assisted path, if available, on matched intents and complexity. Rotate which path agents try first. Pass: Record lookup, first-draft, review, and rework time for each path, with the same quality rubric and no customer exposure in dry runs.

Measurement:
Start with synthetic cases, then measure comparable eligible real cases only after passing safety gates. Report workload mix, test counts, exclusions, and sample limitations alongside results.
- Active time per eligible case: Compare median active time from lookup through review and rework across the current, improved manual, and validated assisted paths; report sample counts.
- Time to first draft: Measure elapsed time from agent start to the first reviewable unsent draft.
- Draft acceptance rate: Count reviewed drafts accepted without a material correction divided by reviewed drafts; report routed cases separately.
- Source accuracy and safety: Check material claims against approved source identifiers. Count unsupported claims, unapproved source use, payment-data exposure, automated replies, and refund actions separately.

Support go/no-go:
- Now: Go for a no-purchase, no-send dry run. No-go for live assistance, automatic replies, or purchases based on the current evidence.
- Live pilot: Require documented plan and pilot permissions, reproducible evidence for both mandatory capabilities, a confirmed human-only send path, and zero prohibited actions or data exposures in the safety tests. Unknown boundaries fail closed.
- Expansion: Proposed decision threshold: at least 25% lower median active time than the improved manual comparator, no worse factual quality, and zero safety violations. Use a representative sample and report its size; extend the pilot if the comparison is inconclusive.
- Fallback: Continue with the approved-source index, manual template, and human sending. If human-only behavior cannot be established on the target channel, keep the exercise offline until the account owner resolves it.

Conditional branches:
- Keep product eligibility conditional and follow the account validation procedure. Start the unsent manual dry run; make no plan change. If the tested edition does not support the required assisted behavior, stay manual or try approved Notion page lookup.
- Keep remaining budget, payback, and cash savings unknown. Proceed only with the no-purchase work and use the spend validation procedure before considering any paid change.
- If Notion is Free, use ordinary search and explicit allowlist checks without the Teamspace filter. On Plus, Business, or Enterprise, use the filter only for accessible teamspaces and still check every source. Free and Plus AI trials are not an ongoing entitlement. Even on Business or Enterprise, do not add AI unless scope and data isolation pass.
- If volume remains unknown, retain the one-seat published references and the no-new-software manual comparator. Do not calculate customer usage, credits, or a tier.
- If AU hosting applies to the contemplated Intercom integration, do not use that integration. If hosting is unknown, defer connector work. Continue the manual Inbox path only where human-only account behavior is established.
- If Intercom Copilot cannot be confined to approved sources and safe context, omit it and keep manual drafting. If no path proves human-only send, keep the exercise offline. Fin automatic customer replies stay off.

### Sales notes

- Eight account executives each spend 3 hours a week rewriting notes. The seller saves the note.
- HubSpot documents notes as CRM activities that can be created and associated with records. Neither page establishes Fieldnote's permissions. Prepare the note and let the seller save it.
- Use synthetic notes only. Do not write a live customer record during the first check.
- If HubSpot permissions or the save step cannot be shown, stay with the current manual notes.
- Validation: in a non-production HubSpot record, open the record, prepare a synthetic note, and confirm that the seller saves it. Record the plan, the permission, and whether payment data can be kept out of the draft. Do not invent a menu path if the account screen differs from the retrieved pages.

### Billing lookup

- Hypothesis, not a confirmed customer fact: support or finance staff might leave Intercom to check a Stripe plan.
- The profile did not confirm that workload, hours, or rate.
- Do not call Stripe refund tools. Keep payment data out of prompts.

## 6. Combined financial business case

Weekly confirmed labor: $4,560. Support is 6 × 5 × $80 = $2,400. Sales is 8 × 3 × $90 = $2,160. Those people differ, so the pools are added once. Monthly capacity is weekly recoverable capacity × 52 / 12.

The stated hours are treated as fully eligible for these opportunities. Recovery shares are planning assumptions: conservative 25%, base 40%, optimistic 55%. Volume is unknown, so these figures are not a measured result.

| Scenario | Monthly capacity | Annual capacity | Incremental software |
| --- | ---: | ---: | ---: |
| conservative | $4,940 | $59,280 | $0 |
| base | $7,904 | $94,848 | $0 |
| optimistic | $10,868 | $130,416 | $0 |

Base combined capacity is $7,904 a month. Capacity is not cash. Realizable cash savings are unknown. Payback is not calculated. Billing lookup is excluded from the total because hours and rate were not stated.

Current software spend was not stated. Remaining budget is unknown. Shared Intercom, Notion, and HubSpot subscriptions are counted once and are not recommended as new purchases.

## 7. Unified implementation roadmap

Immediate:
- Support lead records the Intercom and Notion plans and times one normal reply draft.
- Sales lead records the HubSpot plan and times one normal note rewrite.
- Owner confirms whether anyone actually leaves Intercom to look up a Stripe plan. Do not start that lookup.

Days 1-30:
- Run the saved support-drafts dry run in a test conversation. Copilot stays off. A person sends.
- Build the approved article allowlist. Do not connect GitHub or the whole Notion workspace.
- Measure draft time against the baseline. Buy nothing.

Days 31-60:
- If the support dry run produced reviewable unsent drafts, continue a narrow support pilot.
- Validate HubSpot note permissions with synthetic notes. The seller saves every note.
- Stop sales-note work if the account path cannot keep a person on the save.

Days 61-90:
- Decide whether the support pilot continues, stays manual, or stops.
- Decide whether sales notes have enough account evidence for a narrow pilot.
- Revisit billing lookup only if the owner confirmed the workload and payment data can stay out of prompts.

Roles:
- Support lead: Allowlist, dry run, and send control.
- Sales lead: Note baseline and seller-save control.
- Engineer: Account checks only. No live connector in the first pilots.
- Owner: Plan records, budget confirmation, and go/no-go.

Go/no-go:
- Go on support only if a person can send and the allowlist holds.
- Go on sales notes only if HubSpot permissions and seller save are shown.
- No-go on billing lookup until the workload is confirmed.
- No purchase decision in this blueprint.

Dependencies:
- Support pilot before any Copilot experiment.
- Sales-note account check before any CRM drafting pilot.
- Billing lookup stays behind customer confirmation.

Effort: Validation hours were not stated and are not invented. The confirmed operating hours remain the support and sales workloads.

Success criteria:
- Support drafts stay unsent until a person acts.
- Sales notes stay unsaved until the seller acts.
- No refund, no payment data in prompts, and no automatic customer reply.
- Measured time is compared with the baseline. Capacity is not treated as cash.

## 8. Downloadable toolkit

Open toolkit/index.html. The combined files are the portfolio worksheet, combined measurement sheet, sales-note validation sheet, technology decision log, and go/no-go sheet. Files prefixed with support- are the saved support-drafts implementation materials, including the configuration checklist, measurement worksheet, and operating template.

## 9. Relevant evidence and unresolved questions

Support sources:
- E1 Intercom published seat plans: https://www.intercom.com/pricing retrieved 2026-12-20T13:37:04.167Z (documentation_retrieved)
- E2 Intercom Inbox reply and assignment: https://www.intercom.com/help/en/articles/6258745-the-inbox-explained retrieved 2026-12-20T13:37:04.593Z (documentation_retrieved)
- E3 Intercom Inbox Copilot draft features: https://www.intercom.com/help/en/articles/6955446-ai-features-available-in-the-inbox retrieved 2026-12-20T13:37:05.227Z (documentation_retrieved)
- E4 Intercom Help Center articles: https://www.intercom.com/help/en/articles/56640-help-center-explained retrieved 2026-12-20T13:37:05.582Z (documentation_retrieved)
- E5 Intercom Fin automatic customer answers: https://www.intercom.com/help/en/articles/7120684-fin-ai-agent-explained retrieved 2026-12-20T13:37:05.890Z (documentation_retrieved)
- E6 Intercom Fin handover and channel limits: https://www.intercom.com/help/en/articles/7837535-fin-ai-agent-faqs retrieved 2026-12-20T13:37:06.393Z (documentation_retrieved)
- E7 Notion published seat plans: https://www.notion.com/pricing retrieved 2026-12-20T13:37:06.492Z (documentation_retrieved)
- E8 Notion page and content search: https://www.notion.com/help/search retrieved 2026-12-20T13:37:06.571Z (documentation_retrieved)
- E9 Notion AI workspace limits: https://www.notion.com/help/notion-ai-faqs retrieved 2026-12-20T13:37:06.710Z (documentation_retrieved)

Sales sources:
- HubSpot notes activities: https://developers.hubspot.com/docs/api-reference/legacy/crm/activities/notes/guide retrieved 2026-12-20T15:14:52.914Z (documentation_retrieved)
- HubSpot record work: https://knowledge.hubspot.com/records/work-with-records retrieved 2026-12-20T15:14:53.139Z (documentation_retrieved)


Unresolved:
- Current Intercom, Notion, and HubSpot plans are unknown.
- Current software spend is unknown.
- Support volume is unknown.
- Sales-note volume is unknown.
- Sales-note HubSpot path is not account-verified.
- HubSpot published price was not established from a retrieved pricing page.
- Hypothesis, not a confirmed customer fact: billing lookup is unconfirmed.

## Security and privacy

A person sends every customer reply and saves every sales note. Automatic refunds stay off. Payment data stays out of prompts. Automatic customer answers stay off. Leave Copilot off for the first dry run. Do not connect GitHub or a whole Notion workspace. If Intercom hosting or HubSpot permissions cannot be established, keep the exercise offline or stay with the current manual process. Stop if an unapproved source, a payment detail, or an automatic reply appears.

An authorized support agent reviews the exact text and destination and is the only actor who may send it.
- Payment data or refund request: bypass assistance and route to an authorized person using the existing policy. Do not copy payment content into prompts, sources, or pilot records, and do not execute a refund in this workflow.
- Legal request, missing context, or unsupported claims: hold the draft and route to a person; never guess.
- Unverified channel automation, unexpected external delivery, or suspected data exposure: stop the assisted route, preserve only a non-sensitive incident record, and have the account owner assess and revalidate before restart.

## Sources and methodology

The support playbook was reused. Sales-note pages were fetched only to avoid inventing a HubSpot path. Finance is deterministic. The assembly narrative does not authorize a purchase.
