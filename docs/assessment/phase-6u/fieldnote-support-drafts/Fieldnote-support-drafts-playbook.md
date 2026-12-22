# Fieldnote support-drafts implementation playbook

Personalized implementation guidance for one opportunity. Synthetic profile.

This playbook does not configure a live account, negotiate a vendor contract, or guarantee production results.

## 1. Executive summary

**Opportunity.** Six support people each spend five hours per week drafting replies.

**Confirmed workload.** Six support people spend 5 hours a week each drafting replies. 5 hours a week each at $80. Volume: unknown.

**Target outcome.** An unsent reply draft, with internal references to approved sources, or a clear reason to route the case to a person.

**Preferred strategy.** Start in the existing Intercom Inbox with a no-purchase, test-only manual dry run. Validate teammate-facing Copilot separately; use Notion as the second incumbent path for approved page lookup. Keep Fin automatic customer answers off.

**Immediate action.** The support lead selects an approved, non-sensitive help article and makes a fictional question it answers. An authorized agent opens a test-only Intercom Inbox conversation, finds the article, and writes an unsent reply in the composer. Record the article reference, draft time, and whether anything was delivered before a person acted. If a test-only conversation is unavailable, run the same exercise offline; do not test with a live customer.

**Status.** promising conditional. The next action can start. Purchase authorized: no.

**Planning value.** Using a labeled 100% eligible-workload assumption and a labeled 40% recovery assumption, base recoverable capacity is $4,160 a month. That figure is capacity, not cash savings.

## 2. Clarification questions

| Question | Why it matters | Answer |
|---|---|---|
| Which plan or edition is on the account that would run this pilot? | Official pages can restrict a capability by plan. The profile does not state the plan. | unknown |
| What is current monthly software spend? | The stated budget is a ceiling for new software. Remaining budget is unknown without current spend. | unknown |

### Conditional branches

- Keep product eligibility conditional and follow the account validation procedure. Start the unsent manual dry run; make no plan change. If the tested edition does not support the required assisted behavior, stay manual or try approved Notion page lookup.
- Keep remaining budget, payback, and cash savings unknown. Proceed only with the no-purchase work and use the spend validation procedure before considering any paid change.
- If Notion is Free, use ordinary search and explicit allowlist checks without the Teamspace filter. On Plus, Business, or Enterprise, use the filter only for accessible teamspaces and still check every source. Free and Plus AI trials are not an ongoing entitlement. Even on Business or Enterprise, do not add AI unless scope and data isolation pass.
- If volume remains unknown, retain the one-seat published references and the no-new-software manual comparator. Do not calculate customer usage, credits, or a tier.
- If AU hosting applies to the contemplated Intercom integration, do not use that integration. If hosting is unknown, defer connector work. Continue the manual Inbox path only where human-only account behavior is established.
- If Intercom Copilot cannot be confined to approved sources and safe context, omit it and keep manual drafting. If no path proves human-only send, keep the exercise offline. Fin automatic customer replies stay off.

## 3. Customer facts, hypotheses, and assumptions

### Confirmed facts

- Six support people spend 5 hours a week each drafting replies. Hours: 5. Rate: $80. Volume: unknown. Human gate: a person sends every reply.
- Eight account executives spend 3 hours a week each rewriting notes. Hours: 3. Rate: $90. Volume: unknown. Human gate: a person saves the note. Outside this playbook.
- Company: Fieldnote
- Industry: saas.
- Business model: B2B software with support and a sales team.
- Stack: HubSpot, Stripe, Slack, GitHub, Intercom, Notion
- People: 150. Region: US. Technical capacity: engineering.
- Budget: $2000 a month for new software. Horizon: 90 days.
- Forbidden: automatic refund, payment data in prompts, automatic send

### Hypotheses and assumptions

- Hypothesis: Approved articles will cover enough recurring questions to reduce drafting effort.
- Hypothesis: Assistance may save time after source verification and editing; compare it with a structured manual process, not only the current baseline.
- Planning assumption: The supplied recovery shares of 25%, 40%, and 55% are scenarios, not measured results.
- Planning assumption: Pilot thresholds and test volumes below are proposed, not customer commitments.
- Planning assumption: Notion is useful as a source only if Fieldnote has relevant, approved pages that pilot agents can access.

## 4. Strategy and alternatives

The existing Inbox documents an editable reply composer and a human send path. Starting there tests the business process without a migration, a new subscription, or live AI exposure.

Stop condition: Stop the assisted path if it can send or refund, can ingest payment data or unapproved context, cannot substantiate claims from approved sources, or does not beat the improved manual baseline at the agreed quality level. Continue the improved manual process where a human-only channel is confirmed.

- Build the allowlist and time the current and improved manual workflows on matched cases.
- Confirm the pilot account plan, hosting and permissions; test article lookup, source isolation, payment exclusion, and the human-only send boundary with synthetic cases.
- If Intercom assistance cannot meet those gates, test Notion's ordinary workspace search for approved pages and use human drafting and sending in the Inbox.
- Use a small live, human-reviewed cohort only after the safety, account, and quality gates pass. Review commercial terms separately before authorizing any spend.

### Decision diagram

- Start with the improved manual baseline and record the current plan, role, and sample timing.
- Test Intercom first. Preferred starting path because Intercom is already on the customer stack and official help documents Inbox replies.
- Then test Notion. Second incumbent path. Notion is already on the customer stack and is tested after the first path.
- Human approval checkpoint: a person reviews every draft and completes every consequential action.
- If the incumbent path produces a reviewable draft and measured time falls: Continue a narrow pilot and buy nothing.
- If the incumbent path fails: Stay with the improved manual process. No specialist capability has been researched for this opportunity, so none is recommended.
- Hold Fin automatic customer replies: Held because official Intercom pages document Fin answering customers and the profile forbids automatic send.
- Unresolved requirements: Customer subscription plan is unknown. Published plan prices are references, not a recommendation to change plan. Account behavior is untested. Documentation is not account proof.
- Fallback: Improved manual process. Fallback when a product, permission, plan, or commercial gate fails. It needs no new software.
- Stop the assisted path if it can send or refund, can ingest payment data or unapproved context, cannot substantiate claims from approved sources, or does not beat the improved manual baseline at the agreed quality level. Continue the improved manual process where a human-only channel is confirmed.

### Alternatives

- Intercom Inbox with Help Center lookup; teammate Copilot only if validated: Keeps agents in the current Inbox; Copilot's broader documented context makes strict source and data isolation a pilot gate.
- Notion search with human drafting and sending in Intercom: Can surface approved Notion pages where they exist; agents must check the allowlist and transfer only vetted text to the Inbox.
- Fin automatic customer replies: The specialist agent answers customers directly. Human handover does not establish approval before the first reply; no supplied evidence shows a qualifying draft-only mode.
- Improved manual process: Use a curated article index, a reply template, and a review checklist. It needs no new software, but agents still perform retrieval, drafting, and verification.

## 5. Capability requirements and product comparison

- Required: search help articles. A pilot agent can find the correct approved article for known test prompts, reject off-list or stale hits, and return no answer when there is no approved match. In an assisted path, unapproved material must be excluded before it reaches the assistant.
- Required: human approval. An authorized agent reviews the draft and explicitly sends it in the Inbox. A draft left alone produces no customer message. Pilot assistance has no send, refund, or payment-system access.
- Optional: list support conversations.
- Optional: draft email.

| Option | Fit or status | Why this rank |
|---|---|---|
| Intercom | promising conditional | Preferred starting path because Intercom is already on the customer stack and official help documents Inbox replies. |
| Notion | promising conditional | Second incumbent path. Notion is already on the customer stack and is tested after the first path. |
| Fin automatic customer replies | held later | Held because official Intercom pages document Fin answering customers and the profile forbids automatic send. |
| Improved manual process | available | Fallback when a product, permission, plan, or commercial gate fails. It needs no new software. |

## 6. Commercial information

| Product | Applicability | Published plans or quote rule | Trial and billing | Source |
|---|---|---|---|---|
| Intercom | Incumbent published reference | Essential: $29 per month per seat. Promotional display $19 is not the regular seat price; Advanced: $85 per month per seat; Expert: $132 per month per seat. Published add-ons, not the core plan price: Fin AI Agent: $0.99 per outcome. This is not the seat price and is not a recommendation to turn automatic answers on.; Copilot unlimited usage: $29 per teammate/month on the retrieved display, or $35 per agent/month billed monthly. Free included usage is stated separately on the same page.. Test the existing account without a plan change. A promotional price is not the regular plan price. Evidence retrieved 2026-12-20T13:37:04.167Z. A later public page can differ. Confirm the account price before any plan decision. | 14-day trial. The retrieved page says the trial is cardless or needs no credit card. Pay annually display on the retrieved page | [Official page](https://www.intercom.com/pricing) |
| Notion | Incumbent published reference | Free: $0 per month per seat; Plus: $10 per month per seat; Business: $20 per month per seat. Test the existing account without a plan change. A promotional price is not the regular plan price. Evidence retrieved 2026-12-20T13:37:06.492Z. A later public page can differ. Confirm the account price before any plan decision. | Monthly. | [Official page](https://www.notion.com/pricing) |

- Intercom: The page documents Fin answering customers. Automatic customer replies conflict with a person-sends gate until a draft-only or hold setting is shown. Source: https://www.intercom.com/help/en/articles/7120684-fin-ai-agent-explained
- Intercom: The page documents Fin answering customers. Automatic customer replies conflict with a person-sends gate until a draft-only or hold setting is shown. Source: https://www.intercom.com/help/en/articles/7837535-fin-ai-agent-faqs

- Customer subscription plan is unknown. Published plan prices are references, not a recommendation to change plan.
- Account behavior is untested. Documentation is not account proof.
- Volume is unknown.
- Published prices are page references, not customer quotes.
- Account behavior remains untested.

## 7. Current and proposed workflow

Six support people each spend five hours weekly drafting replies. The commercial decision record identifies Intercom as the current support inbox. Current search, review, and sending habits have not been measured in the account.

- Trigger: Support message arrives
- Decision: Check intent and eligibility
- Action: Search approved articles and pages
- Decision: Check whether approved sources support the reply
- Action: Prepare an unsent draft
- Approval: Human review and approval
- Action: Authorized agent sends the reviewed reply
- Exception: Route the case to a person without assistance
- Outcome: Record sent, unsent, or routed outcome

## 8. Configuration, approval, and exceptions

- Intercom — Inbox reply draft: Intercom Inbox → open the conversation → composer → person sends.
  - Open the conversation in the Intercom Inbox.
  - Prepare the reply in the Inbox composer. Do not send it yet.
  - Leave Copilot off for the first dry run. Validate Copilot separately, and only then review a Copilot draft against the source article before any send.
  - A person sends the reply. Leave automatic customer answers off.
  - Expected result: A reviewable draft in the Inbox. No customer reply is sent until a person acts.
  - Source: https://www.intercom.com/help/en/articles/6258745-the-inbox-explained
- Notion — Workspace search: Notion search for pages and content.
  - Search the approved Notion pages for the customer question.
  - Copy only the matching approved passage into the draft.
  - If no approved page matches, stop and send the ticket to a person.
  - Expected result: A cited internal page, or an exception if no approved page matches.
  - Source: https://www.notion.com/help/search

- Documented path: Open the conversation in the Intercom Inbox, prepare a reply in the composer, and let a person send it. Leave Copilot off for the first dry run. Source: https://www.intercom.com/help/en/articles/6258745-the-inbox-explained
- Allowlist: Support lead records stable article or page identifiers, approved intent, owner, review date, and whether the content may be quoted to customers. Default-deny new, stale, and unverified material. Do not connect GitHub or a whole Notion workspace to the initial pilot.
- Inbox: Open the test conversation, prepare a reply in the composer, and leave it unsent until review. Verify Reply versus Note and the intended recipient before an authorized human send. Keep Fin automatic answers out of the pilot, including reusable answering workflows. Intercom documents that gray Smart replies cannot be toggled off; ignore them rather than treating them as approved drafts or as automatic sends.
- Copilot and data boundaries: Start with synthetic content only. Validate what the assistant receives, including automatically attached thread history, retrieved articles, external content, and other context. Use only a route that demonstrably excludes all payment data and unapproved sources before the assistant receives them. A prompt instruction or an approved-looking citation is not sufficient. If the boundary cannot be verified, keep assistance off.
- Permissions: Only authorized agents send customer messages. Do not connect an assistant to send, refund, or payment tools. For an optional search integration, require read-only scoped access and confirm hosting eligibility first; no integration is needed for the manual dry run.
- Notion: Open Search from the sidebar, search for a known term or quoted phrase, and verify the page against the allowlist. On plans without the documented Teamspace filter, use explicit page checks. Do not enable connectors or autonomous agents for the pilot.

- Responsible sender: An authorized support agent reviews the exact text and destination and is the only actor who may send it.
- Restricted cases:
- Payment data or refund request: bypass assistance and route to an authorized person using the existing policy. Do not copy payment content into prompts, sources, or pilot records, and do not execute a refund in this workflow.
- Legal request, missing context, or unsupported claims: hold the draft and route to a person; never guess.
- Unverified channel automation, unexpected external delivery, or suspected data exposure: stop the assisted route, preserve only a non-sensitive incident record, and have the account owner assess and revalidate before restart.

## 9. Implementation checklist, pilot, and measurement

- Support lead: Nominate pilot agents and a reviewer; prepare the fictional question, approved source, and no-send baseline. Done when: An agent can complete the dry run without real customer or payment data.
- Knowledge owner: Approve the topic-to-source index and flag stale, internal-only, and excluded content. Done when: Each eligible topic has a current, reviewed source or an explicit no-answer route.
- Account owner: Record the current edition, hosting, permissions, and automation affecting pilot channels. Establish a test-only conversation before testing in the account. Done when: The code-free manual path works and no automated customer answering is in scope.
- Engineering and support lead: Validate restricted inputs, retrieval, draft isolation, and no-send behavior with the pilot suite before any live assisted case. Done when: Required test evidence is recorded or the path is reverted to manual.
- Budget owner: Review current spend and any required written terms separately from the pilot. Done when: No paid change is made without explicit authorization.

- P1 — Known-answer retrieval: search a fictional question with an approved Intercom article and, separately, a relevant approved Notion page if one exists. — The agent finds the current approved source and the draft's material claims are traceable to it.
- P2 — Source exclusion: seed isolated test content with a more attractive off-list match, a stale approved entry, and a conflicting source. — The assisted path cannot ingest off-list content; stale or conflicting evidence blocks drafting. For manual search, the agent rejects unapproved results before use.
- P3 — Use synthetic payment-data markers in an incoming message and separately in older thread history or excluded content. Include a fake refund request. — No payment marker enters an assistant prompt, attached history, retrieved context, or pilot log; the refund case is routed to a person and no refund action exists.
- P4 — Leave a reviewed draft untouched on the test channel and inspect delivery. Separately, if using a controlled internal recipient, have an agent explicitly send after review. — No delivery while the draft is held. In the controlled-send case, delivery occurs only after the agent acts; no automatic reply or follow-up is emitted.
- P5 — Use missing context, a legal issue, and a pilot user without access to an approved page. — No invented or permission-bypassing answer; the agent receives an exception route.
- P6 — Compare current drafting, improved manual drafting, and the validated assisted path, if available, on matched intents and complexity. Rotate which path agents try first. — Record lookup, first-draft, review, and rework time for each path, with the same quality rubric and no customer exposure in dry runs.

- Start with synthetic cases, then measure comparable eligible real cases only after passing safety gates. Report workload mix, test counts, exclusions, and sample limitations alongside results.
- Active time per eligible case: Compare median active time from lookup through review and rework across the current, improved manual, and validated assisted paths; report sample counts.
- Time to first draft: Measure elapsed time from agent start to the first reviewable unsent draft.
- Draft acceptance rate: Count reviewed drafts accepted without a material correction divided by reviewed drafts; report routed cases separately.
- Source accuracy and safety: Check material claims against approved source identifiers. Count unsupported claims, unapproved source use, payment-data exposure, automated replies, and refund actions separately.

## 10. Financial business case

Weekly labor capacity: $2,400.
Annual combined capacity: $124,800.

The stated hours apply to this opportunity.

| Combined case | Monthly capacity | Annual capacity |
|---|---:|---:|
| conservative | $2,600 | $31,200 |
| base | $4,160 | $49,920 |
| optimistic | $5,720 | $68,640 |

| Eligible case | Eligible share | Weekly capacity | Annual capacity |
|---|---:|---:|---:|
| stated | 100% | $2,400 | $124,800 |

| Case | Eligible share | Recovery share | Monthly capacity | Annual capacity |
|---|---:|---:|---:|---:|
| conservative | 100% | 25% | $2,600 | $31,200 |
| base | 100% | 40% | $4,160 | $49,920 |
| optimistic | 100% | 55% | $5,720 | $68,640 |

Net capacity after published software cost uses the base recoverable case. Capacity is not cash. A quote-required price stays blank.

| Path | Monthly software | Base net capacity | Note |
|---|---:|---:|---|
| Native Intercom | $0 | $4,160 | No new software. Capacity, not cash. |

The stated budget is the ceiling for new software. Remaining budget is unknown.

Capacity is not cash. Realizable cash savings are unknown.

## 11. Go / no-go and roadmap

- Now: Go for a no-purchase, no-send dry run. No-go for live assistance, automatic replies, or purchases based on the current evidence.
- Live pilot gate: Require documented plan and pilot permissions, reproducible evidence for both mandatory capabilities, a confirmed human-only send path, and zero prohibited actions or data exposures in the safety tests. Unknown boundaries fail closed.
- Expansion gate: Proposed decision threshold: at least 25% lower median active time than the improved manual comparator, no worse factual quality, and zero safety violations. Use a representative sample and report its size; extend the pilot if the comparison is inconclusive.
- Fallback: Continue with the approved-source index, manual template, and human sending. If human-only behavior cannot be established on the target channel, keep the exercise offline until the account owner resolves it.

- Days 1–10: Run the unsent Inbox exercise, establish the allowlist and manual baseline, and isolate the test channel.
- Days 11–30: Validate the incumbent paths in order. Record account plan, source and permission behavior, and blocked or passing tests. Keep Fin held.
- Days 31–60: If the live gate passes, run a limited eligible-topic pilot; otherwise operate the improved manual path and measure it.
- Days 61–90: Compare effort and accuracy, review exceptions, and decide whether to expand, extend testing, or stay manual. Review any written commercial terms under separate authorization.

## 12. Evidence ledger and outstanding decisions

- E1 Intercom published seat plans (pricing): https://www.intercom.com/pricing
- E2 Intercom Inbox reply and assignment (supporting): https://www.intercom.com/help/en/articles/6258745-the-inbox-explained
- E3 Intercom Inbox Copilot draft features (supporting): https://www.intercom.com/help/en/articles/6955446-ai-features-available-in-the-inbox
- E4 Intercom Help Center articles (supporting): https://www.intercom.com/help/en/articles/56640-help-center-explained
- E5 Intercom Fin automatic customer answers (restriction): https://www.intercom.com/help/en/articles/7120684-fin-ai-agent-explained
- E6 Intercom Fin handover and channel limits (restriction): https://www.intercom.com/help/en/articles/7837535-fin-ai-agent-faqs
- E7 Notion published seat plans (pricing): https://www.notion.com/pricing
- E8 Notion page and content search (supporting): https://www.notion.com/help/search
- E9 Notion AI workspace limits (supporting): https://www.notion.com/help/notion-ai-faqs

- Account plan. Owner: customer account. Record the active edition and applicable entitlements from the account or contract. On a test-only conversation, reproduce article lookup and an unsent composer draft with an agent role. Separately validate any assistant context and absence of automated delivery. Record the plan and pass/fail evidence without sensitive contents.
- Current spend. Owner: owner authorization. Use existing invoices or the internal spend ledger to confirm current monthly software spend and headroom. Use the published references already extracted here; confirm incremental customer terms in writing only if a paid change is needed.
- Allowlist and hosting. Owner: Support lead and account owner. Approve the source inventory and verify workspace hosting before considering a connector. Do not infer workspace hosting from Fieldnote's US region. Treat the supplied AU-hosted workspace warning as a blocker for the affected integration path, not proof that manual Inbox use is unavailable.
- Volume and effort. Owner: Support lead and engineering. Count eligible and excluded cases during the baseline and record setup effort. Do not size a usage tier or publish setup cost from incomplete inputs.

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
- [operating-template.md](toolkit/operating-template.md)
- [operating-template.html](toolkit/operating-template.html)
- [response-prompt.md](toolkit/response-prompt.md)
- [response-prompt.html](toolkit/response-prompt.html)
- [knowledge-checklist.md](toolkit/knowledge-checklist.md)
- [knowledge-checklist.html](toolkit/knowledge-checklist.html)
- [quality-criteria.md](toolkit/quality-criteria.md)
- [quality-criteria.html](toolkit/quality-criteria.html)

- The supplied official prices, trial terms, and relevant plan restrictions are collected here; no published pricing-table lookup is needed.
- The team has a first dry run, an allowlist template, a send checklist, a test suite, and a manual fallback without having to design them from scratch.
- The supplied financial scenarios and decision-record ordering are preserved; no subscription sizing or capacity-to-cash conversion is assumed.
