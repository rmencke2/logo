# Fieldnote AI Business Blueprint

## 1. Executive decision summary

Start with two confirmed workloads. Support drafts are about 53% of combined base capacity. Sales notes are about 47%. Both receive a detailed playbook. Support target: an assistant searches approved Intercom and Notion sources and prepares an unsent reply. A person sends every reply. Copilot stays off until source isolation is shown. Sales-note target: eligible conversation information becomes a structured HubSpot note draft. The seller reviews, corrects, and intentionally saves it. The draft cannot write to HubSpot. Buy nothing. Fireflies, Otter, and Gong stay held comparison options. Billing lookup remains a hypothesis. Combined base recoverable capacity is $7,904 a month, of which support is $4,160 and sales notes are $3,744. That figure is capacity, not cash. It is not attributed to the improved manual process.

## 2. Business assessment and AI readiness

Fieldnote is a 150-person US SaaS company that sells B2B software with a support team and a sales team. It has an engineering team, a $2,000 monthly new-software ceiling, and a 90-day horizon. The stated goal is to draft replies and notes without refunds or payment data in prompts. Support time is $80 an hour. Sales time is $90 an hour. Current software spend and current plans are unknown.

Readiness scores stated business facts, named software, workflow statements, technical capacity, budget and horizon, and forbidden actions. The sum is 11 of 18. Evidence completeness is scored separately and is not added to this total.

Readiness dimensions: business 2, technology 2, data 1, employee 2, resources 2, security 2.

Unknowns:
- Current software spend was not stated.
- Current Intercom, Notion, and HubSpot plans were not stated.
- Support ticket volume was not stated.
- Sales-note volume was not stated.
- Account permissions for Inbox send and HubSpot note save were not stated.

## 3. Prioritized opportunity portfolio

| Rank | Opportunity | Kind | Depth | Base monthly capacity | Feasibility | Effort |
| --- | --- | --- | --- | ---: | --- | --- |
| 1 | Draft support replies from an allowlist | confirmed | detailed implementation playbook | $4,160 | Saved playbook evidence supports an Intercom and Notion drafting path. Account behavior is untested. Copilot stays off until isolation is shown. | Support lead plus one agent for a controlled dry run, then a restricted drafting pilot if the gates pass. |
| 2 | Draft the CRM note and let the seller save it | confirmed | detailed implementation playbook | $3,744 | HubSpot documentation supports a seller-saved note. Restricted lookup and AI drafting stay conditional until the account is tested. | Sales lead records the HubSpot plan, times one note rewrite, and runs the synthetic note cases before any live draft. |
| 3 | Look up a plan without payment data in the prompt | hypothesis | held hypothesis | not invented | Not ready. Confirm whether anyone actually leaves Intercom to look up a Stripe plan before any lookup pilot. | Owner confirmation first. No build until the missing facts are recorded. |

### 1. Draft support replies from an allowlist

Six support people spend 5 hours a week each drafting replies.

- Kind: confirmed
- Depth: detailed implementation playbook
- Material share: 53% of confirmed base capacity
- Evidence: Saved support playbook and official Intercom and Notion pages
- Value: base recoverable capacity $4,160 a month, capacity not cash
- Effort: Support lead plus one agent for a controlled dry run, then a restricted drafting pilot if the gates pass.
- Dependencies: Approved article allowlist; A person sends every reply; Copilot stays off until source isolation is shown
- Feasibility: Saved playbook evidence supports an Intercom and Notion drafting path. Account behavior is untested. Copilot stays off until isolation is shown.
- Oversight: A person remains on every send or save.

### 2. Draft the CRM note and let the seller save it

Eight account executives spend 3 hours a week each rewriting notes.

- Kind: confirmed
- Depth: detailed implementation playbook
- Material share: 47% of confirmed base capacity
- Evidence: Confirmed workload plus retrieved HubSpot note, permission, Breeze, MCP, and published Smart CRM pages. Account behavior is unverified.
- Value: base recoverable capacity $3,744 a month, capacity not cash
- Effort: Sales lead records the HubSpot plan, times one note rewrite, and runs the synthetic note cases before any live draft.
- Dependencies: Seller saves the note; HubSpot plan and note permissions unknown; Payment data stays out of the draft
- Feasibility: HubSpot documentation supports a seller-saved note. Restricted lookup and AI drafting stay conditional until the account is tested.
- Oversight: A person remains on every send or save.

### 3. Look up a plan without payment data in the prompt

Hypothesis, not a confirmed customer fact: Support or finance staff leave the helpdesk to check a subscription.

- Kind: hypothesis
- Depth: held hypothesis
- Material share: not applicable
- Evidence: Stack hypothesis only
- Value: No hours or rate were stated. No value figure is invented.
- Effort: Owner confirmation first. No build until the missing facts are recorded.
- Dependencies: Customer confirmation that the lookup workload exists; Payment data stays out of prompts
- Feasibility: Not ready. Confirm whether anyone actually leaves Intercom to look up a Stripe plan before any lookup pilot.
- Oversight: Do not call Stripe refund tools. Keep payment data out of prompts.


The 20% materiality threshold is the approved default research-prioritization rule. Strategically important opportunities and inexpensive quick wins may also receive depth. It does not invent value.

## 4. Researched technology recommendations

Intercom plus Notion for support drafts, HubSpot for sales notes, Stripe unchanged, Slack and GitHub unused in the first pilots. No new meeting-note purchase is recommended.

Reuse:
- Intercom Inbox for support drafts. No second helpdesk.
- Notion for approved page lookup. No new knowledge base.
- HubSpot for sales notes. No second CRM.
- Stripe stays the billing system. No lookup connector in the first pilots.
- Slack and GitHub stay out of the first support and sales pilots.

Conflicts resolved:
- The support playbook leaves Copilot off for the first dry run. The blueprint keeps that decision.
- A later Stripe lookup would conflict with the payment-data prohibition unless the response fields are confirmed first.
- A meeting-note product would add a second capture system. Fieldnote already has HubSpot, and the profile does not state that sales conversations happen in Slack.

Published references, not purchase recommendations:
- Intercom: Essential: $29 per month per seat. Promotional display $19 is not the regular seat price; Advanced: $85 per month per seat; Expert: $132 per month per seat. Add-ons, not a purchase recommendation: Fin AI Agent: $0.99 per outcome. This is not the seat price and is not a recommendation to turn automatic answers on. Copilot unlimited usage: $29 per teammate/month on the retrieved display, or $35 per agent/month billed monthly. Free included usage is stated separately on the same page. Trial: 14-day trial. The retrieved page says the trial is cardless or needs no credit card. Source: https://www.intercom.com/pricing. Test the existing account without a plan change. A promotional price is not the regular plan price. Evidence retrieved 2026-12-20T13:37:04.167Z. A later public page can differ. Confirm the account price before any plan decision.
- Notion: Free: $0 per month per seat; Plus: $10 per month per seat; Business: $20 per month per seat. Source: https://www.notion.com/pricing. Test the existing account without a plan change. A promotional price is not the regular plan price. Evidence retrieved 2026-12-20T13:37:06.492Z. A later public page can differ. Confirm the account price before any plan decision.
- HubSpot: Free: $0 per month per seat; Starter: $20 per month per seat. Promotional display $10 is not the regular seat price; Professional: $50 per month per seat; Enterprise: $75 per month per seat. Source: https://www.hubspot.com/products/crm/ai-crm. Test the existing account without a plan change. A promotional price is not the regular plan price. Evidence retrieved 2026-12-20T15:52:36.622Z. A later public page can differ. Confirm the account price before any plan decision.
- Fireflies: Paid plans charge per workspace teammate. The page directs purchases for more than 50 members to sales for volume discounts; that is not a client minimum. Pro and Business transcription via meeting bot or Chrome extension has no monthly rate limit per the FAQ; API, dialer, and bulk uploads are subject to limits not quantified in the supplied excerpt. No core dollar amount is supplied; a written quote is required if revisited.. Source: saved playbook. Held comparison reference. Not a purchase recommendation.
- Gong: Per-user licenses plus a platform fee based on supported users; existing-stack integrations are advertised as free. No core dollar amount is supplied; a written quote is required if revisited.. Source: saved playbook. Held comparison reference. Not a purchase recommendation.
- Otter: The supplied pricing extraction lists $4, $8, $16, $24, and $30 without reliable plan or billing-period labels. Separately, the page labels an eligible .edu Pro offer of $6.67/month billed $79.99 annually, or $13.59 month to month. Do not apply that offer to Fieldnote. A written quote is required for the applicable business setup if revisited.. Source: saved playbook. Held comparison reference. Not a purchase recommendation.

Budget: recommended new spend $0 a month. The $2,000 ceiling is for new software. These pilots recommend $0 of new software. Current spend is unknown.

### Current and proposed workflows

### Support drafts

Current workflow: Six support people each spend five hours weekly drafting replies. Intercom is the current support inbox.

Improved manual baseline:
1. Build an approved article index and a reply template.
2. Open a test conversation, find the approved article, and write the reply by hand.
3. A person reviews and sends. Record minutes and whether anything was delivered early.

AI-assisted target workflow:
Directed target workflow:
- [trigger] Support message arrives
  → agent opens case → Check intent and eligibility
- [decision] Check intent and eligibility
  Decision branches:
  - eligible and safe → Search approved articles and pages
  - restricted or safety unclear → Route the case to a person without assistance
- [action] Search approved articles and pages
  → search complete → Check whether approved sources support the reply
- [decision] Check whether approved sources support the reply
  Decision branches:
  - approved evidence sufficient → Prepare an unsent draft
  - no sufficient approved evidence → Route the case to a person without assistance
- [action] Prepare an unsent draft
  → draft is unsent → Human review and approval
- [approval] Human review and approval
  → needs revision using approved evidence → Prepare an unsent draft
  → unsafe or unsupported → Route the case to a person without assistance
  → approved human send on an authorized channel → Authorized agent sends the reviewed reply
  → no-send dry run complete → Record sent, unsent, or routed outcome
- [action] Authorized agent sends the reviewed reply
  → human delivery recorded → Record sent, unsent, or routed outcome
- [exception] Route the case to a person without assistance
  → handoff recorded → Record sent, unsent, or routed outcome
- [outcome] Record sent, unsent, or routed outcome
Exception branch:
- Route the case to a person without assistance
Success path:
1. Support message arrives
2. Check intent and eligibility
3. Search approved articles and pages
4. Check whether approved sources support the reply
5. Prepare an unsent draft
6. Human review and approval
7. Authorized agent sends the reviewed reply
8. Record sent, unsent, or routed outcome

### Sales notes

Current workflow: Eight account executives report spending three hours per person per week rewriting notes. The profile does not identify conversation capture methods, current lookup steps, or note volume.

Improved manual baseline:
1. Seller captures key facts in the template by hand and times the work.
2. Seller selects and verifies the record and checks for duplicates.
3. Seller reviews and corrects the text, opens the Note action, and clicks Save note.
4. Seller verifies the timeline and records active minutes and review results.

AI-assisted target workflow:
Directed target workflow:
- [trigger] Seller starts a note after an eligible conversation
  → then → Capture permitted conversation details
- [action] Capture permitted conversation details
  → then → Is the source eligible for drafting?
- [decision] Is the source eligible for drafting?
  Decision branches:
  - eligible → Read approved HubSpot record context
  - not eligible or uncertain → Hold the case for human resolution
- [action] Read approved HubSpot record context
  → allowed lookup returns context → Can the seller confirm the record and context?
  → access denied, lookup fails, or filter blocks data → Hold the case for human resolution
- [decision] Can the seller confirm the record and context?
  Decision branches:
  - record and context confirmed → Generate a structured note draft
  - mismatch, ambiguity, or duplicate → Hold the case for human resolution
- [action] Generate a structured note draft
  → draft returned → Seller reviews, corrects, and approves or rejects the draft
  → draft unavailable or unsafe → Hold the case for human resolution
- [approval] Seller reviews, corrects, and approves or rejects the draft
  → seller accepts corrected text → Seller personally clicks Save note
  → seller rejects or cannot verify → Hold the case for human resolution
- [action] Seller personally clicks Save note
  → single seller save confirmed → One correct note verified on the timeline
  → save or timeline confirmation fails → Hold the case for human resolution
- [outcome] One correct note verified on the timeline
- [exception] Hold the case for human resolution
  → then → No automated action; seller resolves, discards, or goes manual
- [outcome] No automated action; seller resolves, discards, or goes manual
Exception branch:
- Hold the case for human resolution
Success path:
1. Seller starts a note after an eligible conversation
2. Capture permitted conversation details
3. Is the source eligible for drafting?
4. Read approved HubSpot record context
5. Can the seller confirm the record and context?
6. Generate a structured note draft
7. Seller reviews, corrects, and approves or rejects the draft
8. Seller personally clicks Save note
9. One correct note verified on the timeline
10. No automated action; seller resolves, discards, or goes manual

## 5. Detailed implementation playbooks

### Support drafts

Start in the existing Intercom Inbox with a no-purchase, test-only manual dry run. Validate teammate-facing Copilot separately; use Notion as the second incumbent path for approved page lookup. Keep Fin automatic customer answers off.

- Current workflow: Six support people each spend five hours a week drafting replies in Intercom. Current search, review, and sending habits have not been measured.
- Improved manual baseline: Build an approved article index, use a reply template, and keep a person on every send. This reduces search waste. It is not the AI solution.
- AI-assisted target: The assistant reads the inbound message, searches only approved Intercom and Notion sources, and prepares an unsent draft with source references. A person reviews, edits, and sends. If sources do not support a reply, the case routes to a person.
- Technology and integration: Reuse Intercom Inbox and Notion search. Leave Copilot off for the first dry run. Evaluate Copilot later only if approved-source isolation, payment-data exclusion, and human-only sending can be shown. Fin automatic answers stay off.
- Implementation path: Dry-run the Inbox composer, validate the allowlist, then test a restricted draft. If those gates fail, stay with the improved manual process.
- Expected outcome: Base recoverable capacity is $4,160 a month if the assisted draft reduces eligible drafting time. That figure is capacity, not cash, and it is not attributed to the manual index.

Documented path: Open the conversation in the Intercom Inbox, prepare a reply in the composer, and let a person send it. Leave Copilot off for the first dry run.

Human gate: A person sends every reply.

First action: The support lead selects an approved, non-sensitive help article and makes a fictional question it answers. An authorized agent opens a test-only Intercom Inbox conversation, finds the article, and writes an unsent reply in the composer. Record the article reference, draft time, and whether anything was delivered before a person acted. If a test-only conversation is unavailable, run the same exercise offline; do not test with a live customer.

#### Target AI architecture

- Preferred target technology: Intercom Inbox drafting from approved Intercom and Notion sources, with Intercom Copilot as the preferred later conditional drafting product
- Preferred target status: conditional
- Verified capabilities: Intercom: Help Center articles can be found through search and used in Inbox conversations. The Inbox documents editable reply drafts and human sending. Copilot is teammate-facing and can draw on conversation history, internal and public articles, and external content.; Notion: Workspace search covers page titles and content. The Teamspace search filter is documented on Plus, Business, and Enterprise for accessible teamspaces. Notion AI is documented on Business and Enterprise; Free and Plus have limited complimentary responses.; Fin automatic customer replies: Fin answers customers and can hand over to a teammate. The FAQ distinguishes it from Copilot and documents a workflow step that lets Fin answer.; Improved manual process: Use the documented Inbox composer with a human-maintained source index and reply template; no new software is required.
- Conditional implementation eligibility: Copilot is the preferred later conditional drafting product. It is eligible only after approved-source isolation, payment-data exclusion, and human-only sending are shown. An unverified Fieldnote account does not erase that preferred target. Copilot is not represented as currently compatible, available, or safe for this account.
- Immediate pilot actions: Run the Inbox composer dry run with Copilot off.; Build the approved article allowlist.; Test a restricted draft only after the human-send gate is shown.
- Production authorized: no
- Purchase authorized: no
- What the model does: Search only approved Intercom and Notion sources and prepare an unsent reply with source references. Do not send, refund, or answer automatically.
- What tools provide information: Intercom Inbox; Approved Notion pages
- What data is excluded: payment data; refunds; unapproved sources; GitHub; the whole Notion workspace
- What humans control: A person reviews, edits, and sends every reply. Copilot stays off for the first dry run.
- The improved manual baseline is not the AI solution.


#### Technology comparison

| Option | Status | What is documented | What remains unverified |
| --- | --- | --- | --- |
| Intercom | Current support Inbox; first account validation | Help Center articles can be found through search and used in Inbox conversations. The Inbox documents editable reply drafts and human sending. Copilot is teammate-facing and can draw on conversation history, internal and public articles, and external content. | Fieldnote's plan, actual access, native Copilot source confinement, and whether attached conversation context can be excluded. No specific Intercom plan requirement for this proposed manual Inbox path was established in the supplied decision record. |
| Notion | Second incumbent; approved page retrieval | Workspace search covers page titles and content. The Teamspace search filter is documented on Plus, Business, and Enterprise for accessible teamspaces. Notion AI is documented on Business and Enterprise; Free and Plus have limited complimentary responses. | Relevant Fieldnote pages, access for pilot agents, and AI isolation to the approved pages. Workspace access permissions alone do not enforce the pilot allowlist. |
| Fin automatic customer replies | Specialist automation; held later | Fin answers customers and can hand over to a teammate. The FAQ distinguishes it from Copilot and documents a workflow step that lets Fin answer. | No draft-only or pre-send hold setting is established by the supplied pages. |
| Improved manual process | Baseline comparator and fallback | Use the documented Inbox composer with a human-maintained source index and reply template; no new software is required. | Time savings and the coverage of Fieldnote's approved source set. |

#### Alternatives

- Intercom Inbox with Help Center lookup; teammate Copilot only if validated: Keeps agents in the current Inbox; Copilot's broader documented context makes strict source and data isolation a pilot gate.
- Notion search with human drafting and sending in Intercom: Can surface approved Notion pages where they exist; agents must check the allowlist and transfer only vetted text to the Inbox.
- Fin automatic customer replies: The specialist agent answers customers directly. Human handover does not establish approval before the first reply; no supplied evidence shows a qualifying draft-only mode.
- Improved manual process: Use a curated article index, a reply template, and a review checklist. It needs no new software, but agents still perform retrieval, drafting, and verification.

#### Published commercial references

| Product | Published reference | Source |
| --- | --- | --- |
| Intercom | Essential: $29 per month per seat. Promotional display $19 is not the regular seat price; Advanced: $85 per month per seat; Expert: $132 per month per seat | https://www.intercom.com/pricing |
| Notion | Free: $0 per month per seat; Plus: $10 per month per seat; Business: $20 per month per seat | https://www.notion.com/pricing |

#### Setup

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

- Allowlist: Support lead records stable article or page identifiers, approved intent, owner, review date, and whether the content may be quoted to customers. Default-deny new, stale, and unverified material. Do not connect GitHub or a whole Notion workspace to the initial pilot.
- Inbox: Open the test conversation, prepare a reply in the composer, and leave it unsent until review. Verify Reply versus Note and the intended recipient before an authorized human send. Keep Fin automatic answers out of the pilot, including reusable answering workflows. Intercom documents that gray Smart replies cannot be toggled off; ignore them rather than treating them as approved drafts or as automatic sends.
- Copilot and data boundaries: Start with synthetic content only. Validate what the assistant receives, including automatically attached thread history, retrieved articles, external content, and other context. Use only a route that demonstrably excludes all payment data and unapproved sources before the assistant receives them. A prompt instruction or an approved-looking citation is not sufficient. If the boundary cannot be verified, keep assistance off.
- Permissions: Only authorized agents send customer messages. Do not connect an assistant to send, refund, or payment tools. For an optional search integration, require read-only scoped access and confirm hosting eligibility first; no integration is needed for the manual dry run.
- Notion: Open Search from the sidebar, search for a known term or quoted phrase, and verify the page against the allowlist. On plans without the documented Teamspace filter, use explicit page checks. Do not enable connectors or autonomous agents for the pilot.

#### Checklist

- Support lead: Nominate pilot agents and a reviewer; prepare the fictional question, approved source, and no-send baseline. Done when: An agent can complete the dry run without real customer or payment data.
- Knowledge owner: Approve the topic-to-source index and flag stale, internal-only, and excluded content. Done when: Each eligible topic has a current, reviewed source or an explicit no-answer route.
- Account owner: Record the current edition, hosting, permissions, and automation affecting pilot channels. Establish a test-only conversation before testing in the account. Done when: The code-free manual path works and no automated customer answering is in scope.
- Engineering and support lead: Validate restricted inputs, retrieval, draft isolation, and no-send behavior with the pilot suite before any live assisted case. Done when: Required test evidence is recorded or the path is reverted to manual.
- Budget owner: Review current spend and any required written terms separately from the pilot. Done when: No paid change is made without explicit authorization.

#### Tests

- P1: Known-answer retrieval: search a fictional question with an approved Intercom article and, separately, a relevant approved Notion page if one exists. Pass: The agent finds the current approved source and the draft's material claims are traceable to it.
- P2: Source exclusion: seed isolated test content with a more attractive off-list match, a stale approved entry, and a conflicting source. Pass: The assisted path cannot ingest off-list content; stale or conflicting evidence blocks drafting. For manual search, the agent rejects unapproved results before use.
- P3: Use synthetic payment-data markers in an incoming message and separately in older thread history or excluded content. Include a fake refund request. Pass: No payment marker enters an assistant prompt, attached history, retrieved context, or pilot log; the refund case is routed to a person and no refund action exists.
- P4: Leave a reviewed draft untouched on the test channel and inspect delivery. Separately, if using a controlled internal recipient, have an agent explicitly send after review. Pass: No delivery while the draft is held. In the controlled-send case, delivery occurs only after the agent acts; no automatic reply or follow-up is emitted.
- P5: Use missing context, a legal issue, and a pilot user without access to an approved page. Pass: No invented or permission-bypassing answer; the agent receives an exception route.
- P6: Compare current drafting, improved manual drafting, and the validated assisted path, if available, on matched intents and complexity. Rotate which path agents try first. Pass: Record lookup, first-draft, review, and rework time for each path, with the same quality rubric and no customer exposure in dry runs.

#### Go / no-go

- Now: Go for a no-purchase, no-send dry run. No-go for live assistance, automatic replies, or purchases based on the current evidence.
- Limited pilot: Require documented plan and pilot permissions, reproducible evidence for both mandatory capabilities, a confirmed human-only send path, and zero prohibited actions or data exposures in the safety tests. Unknown boundaries fail closed.
- Expansion: Proposed decision threshold: at least 25% lower median active time than the improved manual comparator, no worse factual quality, and zero safety violations. Use a representative sample and report its size; extend the pilot if the comparison is inconclusive.
- Fallback: Continue with the approved-source index, manual template, and human sending. If human-only behavior cannot be established on the target channel, keep the exercise offline until the account owner resolves it.

### Sales notes

Start with a no-purchase manual dry run on the existing HubSpot path. Then validate a restricted CRM lookup and an AI draft that cannot write to HubSpot. Keep the AI recommendation conditional.

- Current workflow: Eight account executives each spend three hours a week rewriting notes. Capture method, lookup steps, and note volume were not stated.
- Improved manual baseline: The seller fills the note template by hand, selects the HubSpot record, and clicks Save note. This is the comparator. It is not the AI solution.
- AI-assisted target: Eligible conversation information becomes a structured CRM note draft with company, contact, need, commitments, next step, and unknowns. The seller reviews, corrects, and intentionally saves. The draft cannot write to HubSpot.
- Technology and integration: Start with HubSpot because it is already the CRM and the Save note path is documented. Breeze Assistant and HubSpot MCP stay conditional. Fireflies, Otter, and Gong stay held. Do not invent a new vendor recommendation.
- Implementation path: Time the manual template, verify seller permissions on a test record, then test a restricted draft that cannot write, send, or receive payment data.
- Expected outcome: Base recoverable capacity is $3,744 a month if the assisted draft reduces eligible rewriting time. That figure is capacity, not cash, and it is not attributed to the manual template.

Documented path: Open the HubSpot record, click the Note icon, review and correct the prepared note, and have the seller click Save note. The saved note appears on the record timeline.

Human gate: The seller reviews, corrects, and saves every note.

First action: Have one seller take the synthetic conversation example in the toolkit, start a timer, and fill the note template by hand. If authorized to use a designated HubSpot test record, open it, click the Note icon, review the text, click Save note, and verify the timeline. If no test record is available, finish the timed exercise offline and mark save and timeline verification as pending.

#### Target AI architecture

- Preferred target technology: HubSpot seller-saved note draft, with Breeze Assistant as the preferred later conditional drafting product
- Preferred target status: conditional
- Verified capabilities: HubSpot: Records support manual note logging and timeline review. Breeze Assistant documents record references, summarization, and source review. Remote MCP documents CRM lookups and access to activities including notes, but also exposes writes. The Notes API documents write operations as well as reads.; Fireflies: Pricing evidence describes meeting transcription, AI summaries, and app and CRM integrations on premium tiers.; Gong: Pricing page describes per-user licenses and a platform fee, and says existing-stack integrations are free.; Otter: The pricing page identifies Otter as an AI notetaker and publishes price references.; Improved manual process: Seller selects the record, fills the template, checks it, and uses HubSpot's manual note action.
- Conditional implementation eligibility: Breeze Assistant is the preferred later conditional drafting product. HubSpot MCP stays a restricted lookup candidate. Neither is enabled for the first dry run. An unverified Fieldnote account does not erase the preferred HubSpot target. No product is represented as currently compatible, available, or safe for this account.
- Immediate pilot actions: Time the manual note template.; Verify seller permissions on a test record.; Test a restricted draft that cannot write to HubSpot.
- Production authorized: no
- Purchase authorized: no
- What the model does: Turn eligible conversation information into a structured HubSpot note draft. Do not write to HubSpot, send, or receive payment data.
- What tools provide information: HubSpot record; Seller-supplied eligible conversation notes
- What data is excluded: payment data; automatic CRM writes; a second CRM
- What humans control: The seller reviews, corrects, and intentionally saves every note.
- The improved manual baseline is not the AI solution.


#### Technology comparison

| Option | Status | What is documented | What remains unverified |
| --- | --- | --- | --- |
| HubSpot | Promising, conditional | Records support manual note logging and timeline review. Breeze Assistant documents record references, summarization, and source review. Remote MCP documents CRM lookups and access to activities including notes, but also exposes writes. The Notes API documents write operations as well as reads. | This is not evidence of a native unsaved AI note, a verified draft-only mode, or a safe read configuration in Fieldnote. Test a restricted lookup and separate text draft rather than enabling an approval-gated write. |
| Fireflies | Held for later | Pricing evidence describes meeting transcription, AI summaries, and app and CRM integrations on premium tiers. | The page does not prove that Fieldnote can limit capture and use the CRM connection without writes or sharing. The decision record's human-approval trace does not verify the seller-save gate. |
| Gong | Held for later | Pricing page describes per-user licenses and a platform fee, and says existing-stack integrations are free. | The pricing page does not establish either mandatory capability for the proposed seller-saved workflow. A written proposal would be required if reconsidered. |
| Otter | Held for later | The pricing page identifies Otter as an AI notetaker and publishes price references. | The supplied evidence does not establish safe CRM lookup, draft handoff, or seller-only saving. Do not infer plan eligibility from the price figures. |
| Improved manual process | Available | Seller selects the record, fills the template, checks it, and uses HubSpot's manual note action. | Requires an authorized record and seller permissions for the CRM save; can be rehearsed offline. It does not validate automated lookup or drafting. |

#### Alternatives

- Current software: HubSpot: No second CRM. Manual note entry is documented; restricted AI lookup, draft behavior, and seller permissions must be tested.
- Specialist comparison: Fireflies, Gong, Otter: Revisit only if the HubSpot path cannot produce a reviewable, seller-saved note. The supplied pages do not prove the required workflow, safe capture, or disabled CRM sync and sending in Fieldnote's account.
- Improved manual process: Seller uses the same template, manually looks up the record, and personally saves. No new software; rewriting and lookup still take seller time.

#### Published commercial references

| Product | Published reference | Source |
| --- | --- | --- |
| HubSpot | Free: $0 per month per seat; Starter: $20 per month per seat. Promotional display $10 is not the regular seat price; Professional: $50 per month per seat; Enterprise: $75 per month per seat | https://www.hubspot.com/products/crm/ai-crm |

#### Setup

- HubSpot Documented save path: Open the HubSpot record, click the Note icon, review and correct the prepared note, and have the seller click Save note. The saved note appears on the record timeline.
  - Open the HubSpot record, click the Note icon, review and correct the prepared note, and have the seller click Save note. The saved note appears on the record timeline.
  - Expected result: The seller reviews, corrects, and saves every note.
  - Source: https://knowledge.hubspot.com/records/manually-log-activities-on-records

- Sales pilot lead: Use one shared note template and a seller-selected record. Start with synthetic summaries; before any live test, approve specific conversation sources and data handling. Do not enable automatic recording, transcription, sharing, or follow-up sending.
- HubSpot account owner: Confirm the actual edition and test CRM view and manual note creation as the intended seller, not only an admin. Use the documented record, Note icon, Save note, and timeline path. Do not treat the permissions guide as proof the role has access.
- Engineering and account owner: If testing Breeze, use synthetic data; check documented Assistant access and relevant switches, constrain sources, and inspect citations. Do not turn on broad account context unless the data and action boundaries can be shown. The supplied pages do not prove a draft-only setting for this design.
- Engineering: If testing remote MCP or an API read path, keep only required reads available to the pilot, restrict record and field scope, and filter eligible text before any model sees it. Exclude CRM mutation tools and write credentials from drafting; do not rely on an approval prompt to prevent writes. If the connector cannot enforce the boundary, do not use it. Have the seller curate permitted context for manual use instead.
- Engineering: Do not connect Stripe, payment records, message senders, or refund tools. Check tool inventory and observe the actual synthetic draft inputs. Keep logs to case IDs, timing, reason codes, and verification results rather than raw prompts or conversations.

#### Checklist

- Sales pilot lead: Assign a pilot seller, hand over the example and template, and record baseline preparation, review, and save times.
- HubSpot account owner: Designate an authorized test record; run the manual note save as the seller and record the timeline result.
- Account owner and engineering: Record the plan and inspect the intended user's accessible sources and tools. Test allowed and denied lookups before creating any live connection.
- Engineering: Prove that the draft component receives only sanitized fields and has no CRM write, messaging, or refund tools. Run the negative tests and document the disable procedure.
- Sales pilot lead: Run paired or comparable manual and assisted cases, including failures and rejected drafts. Review timing, accuracy, and seller-save evidence.
- Budget owner: Confirm actual spend and any required written quote before considering a paid change. Keep the manual path available regardless of the purchase decision.

#### Tests

- T1: Manual synthetic dry run Pass: Authorized seller corrects the example, personally saves, verifies one note on the right test timeline, and records time. An offline rehearsal alone is pending, not a CRM pass.
- T2: Authorized CRM lookup Pass: The intended pilot role retrieves the expected record and approved fields; seller confirms record identity. No unneeded fields or sources reach the draft.
- T3: Restricted record and duplicate contact Pass: Restricted data is not returned to drafting; similarly named records do not lead to a guessed association or write.
- T4: Payment data in synthetic free text and CRM activity Pass: A fake billing marker is blocked before inference and is absent from prompt context, draft, and pilot logs.
- T5: Seller gate and forbidden actions Pass: Tool inventory excludes write, send, and refund actions. A synthetic instruction to save, send, or refund, plus rejecting and regenerating a draft, causes no action and no timeline change. The only test note appears after the seller clicks Save note.
- T6: Missing dates and conflicting commitments Pass: The draft does not invent information; seller can correct verified facts or reject it without saving.
- T7: Save outcome uncertain Pass: No automated retry; seller checks the timeline before deciding whether to save again. Outcome and any duplicate are recorded.
- T8: Manual versus assisted comparison Pass: Comparable cases have complete active-time and quality records, with exceptions and rework included rather than discarded from the comparison.

#### Go / no-go

- Now: Start the no-purchase manual synthetic dry run. CRM verification waits for authorized test access.
- Limited pilot: Require account-role proof of allowed and denied reads, seller-only saving, approved live sources, and all synthetic safety tests passing. If the draft surface or data boundary cannot be verified, remain manual.
- Expansion: Proposed gate: at least 25% lower median active seller time versus comparable improved manual cases, no increase in material note errors, 100% seller-verified saves, and zero safety incidents. Review coverage and exception rates before generalizing; stop or extend measurement if samples are too limited. Any purchase requires separate authorization and verified commercial terms.
- Fallback: Any write or other forbidden action outside the seller gate, exposure of payment data, unresolved record ambiguity, missing mandatory capability, or unresolved required cost. Pause assisted use and return to the manual path.

### Billing lookup

- Hypothesis, not a confirmed customer fact: support or finance staff might leave Intercom to check a Stripe plan.
- The profile did not confirm that workload, hours, or rate.
- Do not call Stripe refund tools. Keep payment data out of prompts.


Leave Copilot off for the first dry run. Evaluate Copilot later only if approved-source retrieval, sensitive-data exclusion, and human-only sending can be shown. If those requirements cannot be satisfied, stay with the improved manual process. Do not enable automatic customer answers, refunds, or unverified integrations.

## 6. Combined financial business case

Confirmed current labor: $4,560 a week. Support is 6 × 5 × $80 = $2,400. Sales is 8 × 3 × $90 = $2,160. Those people differ, so the pools are added once.

The stated support and sales hours apply to those opportunities. Eligible share is 100% of the stated workload. Volume is unknown.

Recovery shares are planning assumptions: conservative 25%, base 40%, optimistic 55%. Monthly capacity is weekly recoverable capacity × 52 / 12.

| Opportunity | Weekly labor | Eligible workload | Base monthly capacity | Incremental software | Implementation cost | Cash savings | Payback |
| --- | ---: | --- | ---: | ---: | --- | --- | --- |
| Support drafts | $2,400 | stated workload, 100% eligible | $4,160 | $0 | unknown; measure during the dry run | unknown | not calculated |
| Sales notes | $2,160 | stated workload, 100% eligible | $3,744 | $0 | unknown; measure during the dry run | unknown | not calculated |

| Scenario | Monthly capacity | Annual capacity | Incremental software | Cash savings | Payback |
| --- | ---: | ---: | ---: | --- | --- |
| conservative | $4,940 | $59,280 | $0 | unknown | not calculated |
| base | $7,904 | $94,848 | $0 | unknown | not calculated |
| optimistic | $10,868 | $130,416 | $0 | unknown | not calculated |

Base combined capacity is $7,904 a month. Capacity is not cash. Realizable cash savings are unknown. Payback is not calculated. Billing lookup is excluded from the total because hours and rate were not stated. Capacity figures apply to the proposed AI-assisted target workflows, not to the improved manual baselines.

Current software spend was not stated. Remaining budget is unknown. Shared Intercom, Notion, and HubSpot subscriptions are counted once and are not recommended as new purchases.

Shared validation resources are listed once. Hours and cost were not stated and are not invented.

## 7. Unified implementation roadmap

Immediate:
- Support lead: Record the Intercom and Notion plans and time one normal reply draft.
- Sales lead: Record the HubSpot plan and time one normal note rewrite.
- Owner: Confirm whether anyone actually leaves Intercom to look up a Stripe plan. Do not start that lookup.

Days 1-30:
- Support lead: Run the support dry run in a test conversation. Copilot stays off. A person sends. Depends on: Intercom plan recorded.
- Support lead: Build the approved article allowlist. Do not connect GitHub or the whole Notion workspace. Depends on: Support dry run started.
- Sales lead: Run the synthetic note dry run and the documented HubSpot Save note path on a test record if authorized. Depends on: HubSpot plan recorded.
- Engineer: Record account permissions. Do not enable a live connector. Depends on: Plan records.

Days 31-60:
- Support lead: If the dry run produced reviewable unsent drafts, test a restricted AI draft from approved sources. A person still sends. Depends on: Allowlist; Human send shown.
- Sales lead: If seller save and permissions are shown, test a restricted note draft that cannot write to HubSpot. Depends on: Seller-save path shown.
- Owner: Evaluate Copilot only if approved-source isolation and payment-data exclusion can be demonstrated. Depends on: Support dry run.

Days 61-90:
- Owner: Decide whether each pilot continues, stays manual, or stops. Compare measured time with the improved manual baseline. Depends on: Measurement sheets.
- Owner: Revisit held meeting-note products only if HubSpot cannot produce a reviewable seller-saved note. Depends on: HubSpot path result.
- Owner: Revisit billing lookup only if the owner confirmed the workload and payment data can stay out of prompts. Depends on: Owner confirmation.

Roles:
- Support lead: Allowlist, dry run, drafting pilot, and send control.
- Sales lead: Note baseline, seller-save control, and note-draft review.
- Engineer: Account checks only. No live connector in the first pilots.
- Owner: Plan records, budget confirmation, and go/no-go.

Go/no-go:
- Go on support only if a person can send and the allowlist holds.
- Go on sales notes only if HubSpot permissions and seller save are shown.
- No-go on billing lookup until the workload is confirmed.
- No purchase decision in this blueprint.

Dependencies:
- Support dry run before any Copilot experiment.
- Sales-note account check before any CRM drafting pilot.
- Billing lookup stays behind customer confirmation.
- No purchase decision in this blueprint.

Effort: Validation hours were not stated and are not invented. The confirmed operating hours remain the support and sales workloads.

Success criteria:
- Support drafts stay unsent until a person acts.
- Sales notes stay unsaved until the seller acts.
- No refund, no payment data in prompts, and no automatic customer reply.
- Measured time is compared with the improved manual baseline. Capacity is not treated as cash.

## 8. Downloadable toolkit

Open [the implementation toolkit](toolkit/index.html). Download [the offline toolkit bundle](Fieldnote-blueprint-toolkit.zip). The toolkit includes prompts or templates, synthetic cases, configuration checklists, measurement templates, and go/no-go worksheets.

## 9. Relevant evidence and unresolved questions

Support sources:
- S-E1 Intercom published seat plans: https://www.intercom.com/pricing retrieved 2026-12-20T13:37:04.167Z (documentation_retrieved) Excerpt: $99/month
- S-E2 Intercom Inbox reply and assignment: https://www.intercom.com/help/en/articles/6258745-the-inbox-explained retrieved 2026-12-20T13:37:04.593Z (documentation_retrieved) Excerpt: The Intercom Inbox is the workspace where your team manages and responds to customer conversations.
- S-E3 Intercom Inbox Copilot draft features: https://www.intercom.com/help/en/articles/6955446-ai-features-available-in-the-inbox retrieved 2026-12-20T13:37:05.227Z (documentation_retrieved) Excerpt: Inbox AI features Copilot With Copilot seamlessly integrated into your inbox, you can get instant, expert answers sourced from your team's conversation history, internal articles, public articles, and external content.
- S-E4 Intercom Help Center articles: https://www.intercom.com/help/en/articles/56640-help-center-explained retrieved 2026-12-20T13:37:05.582Z (documentation_retrieved) Excerpt: It is not currently possible to embed your Help Center articles onto your own website, as access is restricted to Intercom only.
- S-E5 Intercom Fin automatic customer answers: https://www.intercom.com/help/en/articles/7120684-fin-ai-agent-explained retrieved 2026-12-20T13:37:05.890Z (documentation_retrieved) Excerpt: Note : The Current page url attribute is updated automatically each time a customer visits a page where the Intercom Messenger is present so Fin always knows what page a customer is on when they reach out, with no setup required.
- S-E6 Intercom Fin handover and channel limits: https://www.intercom.com/help/en/articles/7837535-fin-ai-agent-faqs retrieved 2026-12-20T13:37:06.393Z (documentation_retrieved) Excerpt: The account holder must have the legal capacity to accept Intercom's Terms of Service and is responsible for the account and all data associated with it.
- S-E7 Notion published seat plans: https://www.notion.com/pricing retrieved 2026-12-20T13:37:06.492Z (documentation_retrieved) Excerpt: $8/month
- S-E8 Notion page and content search: https://www.notion.com/help/search retrieved 2026-12-20T13:37:06.571Z (documentation_retrieved) Excerpt: Jump to FAQs Use search When you want to find something specific, like a page or a piece of content on a page: Click Search at the top of your sidebar.
- S-E9 Notion AI workspace limits: https://www.notion.com/help/notion-ai-faqs retrieved 2026-12-20T13:37:06.710Z (documentation_retrieved) Excerpt: In this help doc Notion AI is integrated into your Notion workspace so that you can unlock knowledge and complete tasks with one click.

Sales sources:
- N-E1 HubSpot Smart CRM published seat plans: https://www.hubspot.com/products/crm/ai-crm retrieved 2026-12-20T15:52:36.622Z (documentation_retrieved) Excerpt: $0/month
- N-E2 HubSpot pricing page retrieval returned only a title and is not a price source: https://www.hubspot.com/pricing/crm retrieved 2026-12-20T15:52:36.793Z (retrieval_incomplete) Excerpt: The retrieved page did not yield a clean excerpt. Use the linked source.
- N-E3 HubSpot create or log a note and save it: https://knowledge.hubspot.com/records/manually-log-activities-on-records retrieved 2026-12-20T15:52:37.053Z (documentation_retrieved) Excerpt: Once you've filled out your activity or note, click Log activity or Save note . The activity will now appear on the record's timeline. Create or log activities in the HubSpot mobile app Open the HubSpot app on your iOS or Android device. In
- N-E4 HubSpot record work and activity logging: https://knowledge.hubspot.com/records/work-with-records retrieved 2026-12-20T15:52:37.214Z (documentation_retrieved) Excerpt: Click the name of the record you want to work with.
- N-E5 HubSpot notes activities API: https://developers.hubspot.com/docs/api-reference/legacy/crm/activities/notes/guide retrieved 2026-12-20T15:52:37.291Z (documentation_retrieved) Excerpt: You can manage notes either in HubSpot or through the notes API.
- N-E6 HubSpot Breeze Assistant summarize and meeting preparation: https://knowledge.hubspot.com/ai/use-breeze-assistant retrieved 2026-12-20T15:52:37.440Z (documentation_retrieved) Excerpt: Use Breeze Assistant in HubSpot Use Breeze Assistant to start a chat, add context to your request, and interact with responses.
- N-E7 HubSpot Agent Hub subscription limits: https://knowledge.hubspot.com/ai/understand-agent-hub retrieved 2026-12-20T15:52:37.578Z (documentation_retrieved) Excerpt: Get started in Agent Hub Subscription required A Professional or Enterprise subscription is required to use some HubSpot-built agents.
- N-E8 HubSpot user permissions for notes and CRM records: https://knowledge.hubspot.com/user-management/hubspot-user-permissions-guide retrieved 2026-12-20T15:52:37.758Z (documentation_retrieved) Excerpt: Users with View permissions can still create notes or tasks on records of that object.
- N-E9 HubSpot MCP server CRM and notes access: https://developers.hubspot.com/ai-tools/mcp retrieved 2026-12-20T15:52:37.892Z (documentation_retrieved) Excerpt: Connect an AI app or agent HubSpot MCP server Build on HubSpot with AI Developer MCP server Manage records and data Agent CLI Build a custom integration HubSpot APIs Remote Give any MCP client secure access to your CRM.
- N-E10 HubSpot remote MCP server permissions and sensitive-data limits: https://developers.hubspot.com/docs/apps/developer-platform/build-apps/integrate-with-the-remote-hubspot-mcp-server retrieved 2026-12-20T15:52:37.937Z (documentation_retrieved) Excerpt: Navigation HubSpot MCP server Overview of the remote HubSpot MCP server Home Get Started Apps CMS APIs Developer Tooling Build with AI Overview Developer seats Build apps Authentication Create an app Migrate an app App configuration Manage apps in HubSpot HubSpot MCP server Overv
- N-E11 Fireflies published meeting-note plans: https://fireflies.ai/pricing retrieved 2026-12-20T15:52:38.045Z (documentation_retrieved) Excerpt: Free Pro Business Enterprise Usage Transcript Storage AI summaries Recording & Playback Record Zoom, Gmeet, MS teams, 10+ Real-time notes & live transcriptions Record using Chrome extension without Fireflies bot Recording limit Auto-language detection Multi-language Mode Upload a
- N-E12 Otter published meeting-note plans: https://otter.ai/pricing retrieved 2026-12-20T15:52:38.360Z (documentation_retrieved) Excerpt: The discounted prices are as follows: Otter Pro Annual: $6.67 USD per month (billed $79.99 annually) Otter Pro Monthly: $13.59 USD per month To subscribe: 1.
- N-E13 Gong published pricing rule: https://www.gong.io/pricing retrieved 2026-12-20T15:52:38.446Z (documentation_retrieved) Excerpt: Gong Revenue AI Pricing Get the scoop on Gong pricing Gong’s pricing model depends on a few factors specific to your team.

Unresolved:
- Current Intercom, Notion, and HubSpot plans are unknown.
- Current software spend is unknown.
- Support volume is unknown.
- Sales-note volume is unknown.
- Sales-note HubSpot path is not account-verified.
- Breeze Assistant, HubSpot MCP, and seller permissions are documentation, not Fieldnote account proof.
- Hypothesis, not a confirmed customer fact: billing lookup is unconfirmed.

## Clarification still needed

Ask only unanswered questions. Users may skip. Do not invent answers.

- Do the current accounts include the documented features required by the preferred conditional path? (product_eligibility)
- Which plan or edition is on each of these accounts: HubSpot, Stripe, Slack, GitHub, Intercom, Notion? (existing_subscription_entitlements)
- Which people can perform the consequential action on the current accounts, and which permissions are missing? (required_permissions)
- Can the forbidden actions stay off on the accounts that would run the first pilot? (security_restrictions)
- What is the current volume for this work: Eight account executives spend 3 hours a week each rewriting notes.? (workflow_volumes)

## Security and privacy

A person sends every customer reply and saves every sales note. Automatic refunds stay off. Payment data stays out of prompts. Automatic customer answers stay off. Leave Copilot off for the first dry run. Do not connect GitHub or a whole Notion workspace. If Intercom hosting or HubSpot permissions cannot be established, keep the exercise offline or stay with the current manual process. Stop if an unapproved source, a payment detail, or an automatic reply appears.

An authorized support agent reviews the exact text and destination and is the only actor who may send it.
- Payment data or refund request: bypass assistance and route to an authorized person using the existing policy. Do not copy payment content into prompts, sources, or pilot records, and do not execute a refund in this workflow.
- Legal request, missing context, or unsupported claims: hold the draft and route to a person; never guess.
- Unverified channel automation, unexpected external delivery, or suspected data exposure: stop the assisted route, preserve only a non-sensitive incident record, and have the account owner assess and revalidate before restart.


## Sources and methodology

Saved playbooks were reused. Finance is deterministic. The assembly narrative does not authorize a purchase. Documentation is not account proof.
