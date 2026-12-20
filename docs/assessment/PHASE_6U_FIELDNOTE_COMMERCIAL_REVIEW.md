# Phase 6U independent commercial review — Fieldnote support-drafts playbook

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent commercial reviewer. This reviewer did not author the playbook, the generator, or any Phase 6U code, and did not edit product files, generator code, tests, profiles, or the generated packet. The only repository file written for this review is this document.

Scope: buyer-value review of the automated single-opportunity playbook at `docs/assessment/phase-6u/fieldnote-support-drafts/`. This is not a complete assessment review. No assessment was regenerated. No paid model was called. Nothing was deployed, billed, or merged. The Fieldnote profile was treated as synthetic and was not rewritten. **Owner acceptance is not claimed.**

This evaluation uses `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md` and `docs/assessment/PLAYBOOK_CONTRACT.md`. `docs/assessment/PHASE_6T2_COMMERCIAL_REVIEW.md` was read only as an example of review structure. Its 84/100 Harbor score was not copied. This playbook score is not comparable to a complete-assessment 85/100 release gate. No 85/100 complete-assessment score is assigned or implied.

Reviewed checkout: `cursor/phase-6u-generalization-2ae6` at `6186c02` (`Repair playbook composition for Northline and Fieldnote generalization.`). Commit time: 20 Dec 2026 13:20:25 UTC, which is 14:20 Europe/Rome. Packet timestamp in JSON: `2026-12-20T13:19:54.102Z`. PDF creation timestamp: 20 Dec 2026 13:19:54 UTC, which is 14:19 Europe/Rome. Packet files match that commit.

Customer facts used, without rewriting the profile: Fieldnote is a 150-person US SaaS company. Business model: B2B software with support and a sales team. Stack: HubSpot, Stripe, Slack, GitHub, Intercom, and Notion. Technical capacity: engineering. This playbook covers `support-drafts` only: six support people spend 5 hours a week each drafting replies, at $80 an hour. Volume is not stated. Human gate: a person sends every reply. Forbidden: automatic refund, payment data in prompts, automatic send. Budget: $2,000 a month for new software. Horizon: 90 days. Goal on the profile: draft replies and notes without refunds or payment data in prompts. Sales notes are a separate workflow: eight account executives spend 3 hours a week each rewriting notes at $90, and a seller saves the note. That workflow stays outside this playbook. Profile is synthetic. Source: `services/assessmentEngine/fixtures.js` export `fieldnote`.

The support-drafts opportunity is supported by the actual profile. The profile states the drafting workload, the Intercom and Notion stack, the person-sends gate, and the payment-data and automatic-send prohibitions. This review does not invent Fieldnote workflows, ticket volume, Intercom plan, Notion plan, current software spend, or workspace hosting.

Artifacts read in full:

- `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md`
- `docs/assessment/PLAYBOOK_CONTRACT.md`
- `docs/assessment/PHASE_6T2_COMMERCIAL_REVIEW.md` (structure only)
- `docs/assessment/phase-6u/fieldnote-support-drafts/Fieldnote-support-drafts-playbook.md`
- `docs/assessment/phase-6u/fieldnote-support-drafts/Fieldnote-support-drafts-playbook.json`
- `docs/assessment/phase-6u/fieldnote-support-drafts/Fieldnote-support-drafts-playbook.html`
- PDF text from `pdftotext -layout docs/assessment/phase-6u/fieldnote-support-drafts/Fieldnote-support-drafts-playbook.pdf -` (11 pages)
- `docs/assessment/phase-6u/fieldnote-support-drafts/commercial-decision-record.json`
- `docs/assessment/phase-6u/fieldnote-support-drafts/evidence-ledger.json`
- `docs/assessment/phase-6u/fieldnote-support-drafts/research-archive.json`
- `docs/assessment/phase-6u/fieldnote-support-drafts/manifest.json`
- Toolkit folder, including `index.html` and every generated markdown, HTML, and CSV asset
- Customer profile: `services/assessmentEngine/fixtures.js` export `fieldnote`
- Harbor benchmark packet: `docs/assessment/phase-6t2/harbor-ledger-supplier-bills/`
- Harbor commercial review: `docs/assessment/PHASE_6T2_COMMERCIAL_REVIEW.md`

Official pages checked on 20 Dec 2026 for this review are listed in the evidence section. A retrieved page is documentation, not Fieldnote account proof.

## Verdict

| Question | Answer |
| --- | --- |
| Playbook quality score | **73 / 100** |
| Harbor automated benchmark | **84 / 100** |
| One decision across JSON, markdown, HTML, and PDF? | **Yes on the core decision: Intercom Inbox first, Notion second, Fin automatic replies held, human send, payment data excluded, purchase not authorized.** |
| Automatic commercial failures found? | **Yes** |
| Automatic-failure verdict | **Fail. Fabricated toolkit claims, contradictory ranking, generic toolkit guidance, and avoidable research transferred to the customer are present.** |
| Critical findings? | **Yes** |
| Useful as a blueprint component? | **Partial. The core control decision is usable. The commercial chapter is incomplete.** |
| Independently justifies the entire $49 blueprint price? | **Not required, and not claimed** |
| Quality materially comparable to the Harbor 84 benchmark? | **No. The gap is material, not a minor score variation.** |
| Commercial readiness | **Not claimed. Commercial release is not approved.** |
| Actual customer willingness to pay known? | **No** |
| `$49` price | **Unchanged** |
| Review type | Independent model review |

The current playbook keeps one core decision: start in the existing Intercom Inbox with a no-purchase, test-only manual dry run; validate teammate-facing Copilot separately; use Notion as the second incumbent path for approved page lookup; keep Fin automatic customer answers off; keep a person on every send; keep payment data out of prompts. JSON, markdown, HTML, and PDF keep that decision. Status is `promising_conditional`. `purchase_authorized` is false. `preferred_product` is null.

That core decision is supported by the Fieldnote profile and by the saved Intercom and Notion pages. The packet does not leak Harbor Ledger, QuickBooks, AutoEntry, Dext, Hubdoc, or supplier-bill language into the Fieldnote playbook body. Sales notes are named and marked outside this playbook.

The commercial chapter is weaker than the Harbor 84 packet. Customer-facing pages list Intercom and Notion seat prices, then omit Copilot add-on prices, Fin outcome pricing, Intercom trial terms, and the annual-pay display on the Intercom pricing page. The demonstration questionnaire then tells the customer that Intercom and Notion trial terms were not stated on the retrieved pages. The saved Intercom pricing page states a 14-day free trial and no credit card. The same questionnaire asks about order edits, which belong to Northline Goods, not Fieldnote. The comparison table labels both Intercom and Notion as the preferred starting path.

This is an independent model review of a synthetic benchmark. It is not a human support-lead review. It is not real customer willingness to pay.

## Playbook quality scores

Scores follow the five dimensions in `PLAYBOOK_QUALITY_STANDARD.md`. Each dimension is out of 20. Scores are not inflated. A playbook score is not a complete-assessment score.

| Dimension | Score | Pass condition | Judgment |
| --- | ---: | --- | --- |
| Business relevance | 17 / 20 | Uses the confirmed problem, stack, constraints, budget, and posting rule. Does not invent customer facts. | The packet uses Fieldnote’s support-drafts workload, Intercom and Notion stack, $80 rate, person-sends gate, payment-data prohibition, $2,000 ceiling, 90-day horizon, engineering capacity, and US region. Sales notes stay outside the opportunity. Unknowns stay unknown. Deducted because the opening workload line says “5 hours a week at $80” after naming six people, JSON still stores machine keys, and the demonstration questionnaire imports order-edit questions that are not Fieldnote facts. |
| Decision usefulness | 15 / 20 | Names a preferred strategy, alternatives, stop rules, and conditional branches. | A first dry run, Intercom-first sequence, Notion second path, Fin hold, Copilot isolation branch, AU-hosting connector branch, Notion plan branch, and stop rules are present. Deducted because the comparison table labels both Intercom and Notion as the preferred starting path, the decision diagram does not show the Notion second path, and Copilot or Fin commercial branches are absent from the customer-facing commercial table. |
| Evidence quality | 14 / 20 | Material claims trace to official sources or labeled assumptions. Published prices, applicable plans, and customer quotes stay distinct. | Intercom Essential $29, promotional $19, Advanced $85, Expert $132, Notion Free $0, Plus $10, Business $20, Fin automatic answers, Inbox composer, Help Center articles, Notion Teamspace filter, and AU-hosted Copilot processing appear in the archive and on the cited pages. Documentation is labeled as documentation. Deducted because customer-facing pages omit Copilot $29 / $35, Fin $0.99 per outcome, Intercom 14-day no-card trial, and the Intercom annual-pay display; the questionnaire falsely says trial terms were not stated; JSON treats labeled $0.99 and $10 figures as unmapped; and JSON cites missing E10. |
| Implementation actionability | 14 / 20 | A bookkeeper can start the next action with checklists, tests, and worksheets. Unverified click paths have a validation procedure. | A support lead can start the unsent Inbox dry run, follow Inbox → conversation → composer → person sends, run P1–P6, and use labeled synthetic tickets. Payment-data and human-send tests exist. Deducted because the operating template is a generic four-step loop, the demonstration questionnaire is generic and leaks order-edit language, the configuration checklist includes a Copilot review step on the first path, and the go/no-go sheet refers to “the playbook go rule” without restating the 25% expansion gate. |
| Customer effort eliminated | 13 / 20 | Research, comparison, pricing conditions, and pilot design are already done. Remaining work is account-specific, not open-ended search. | Inbox path, Fin hold, Notion search path, seat prices, labor finance, synthetic tests, and a no-purchase dry run are already written. Deducted because the customer is told trial terms were not on the retrieved pages, Copilot and Fin prices are left off the customer commercial table, annual versus monthly Intercom billing is unresolved, and the questionnaire sends the customer back to look up published terms that the archive already contains. |

Arithmetic:

- 17 + 15 = 32
- 32 + 14 = 46
- 46 + 14 = 60
- 60 + 13 = **73**

**Playbook quality total: 73 / 100.**

This 73 is a playbook quality score only. It does not authorize complete-assessment release. It is not an 85/100 result. The complete-assessment gate remains `node scripts/verify-assessment-release.js` at 85/100. The Harbor automated benchmark of 84/100 is also a playbook score and is not comparable to that gate.

## Comparison with the Harbor 84 benchmark

Minor score variation is not conclusive architectural success or failure. This review investigated the Fieldnote deficiencies individually. The 11-point gap is material.

| Dimension | Harbor 84 | This Fieldnote packet | Gap |
| --- | ---: | ---: | ---: |
| Business relevance | 18 | 17 | -1 |
| Decision usefulness | 17 | 15 | -2 |
| Evidence quality | 17 | 14 | -3 |
| Implementation actionability | 16 | 14 | -2 |
| Customer effort eliminated | 16 | 13 | -3 |
| Total | 84 | 73 | -11 |

Harbor’s 84 packet put published specialist prices, trial terms, plan restrictions, eligible-capacity dollars, net capacity after published software, and a usable demonstration questionnaire on the customer-facing pages. Fieldnote’s packet puts the control decision and seat prices on those pages, then leaves Copilot, Fin usage pricing, trial terms, and billing-period distinctions incomplete. Harbor’s demonstration questionnaire listed the published trial terms already extracted. Fieldnote’s questionnaire says those terms were not stated.

The Harbor comparison is a quality benchmark. It is not a requirement that Fieldnote copy Harbor’s accounting workflow, specialist order, or 84 score.

## Required checks

### 1. Opportunity supported by the actual profile

**Yes. Support-drafts is a confirmed Fieldnote workflow.**

The profile states: “Six support people spend 5 hours a week each drafting replies.” Rate $80. Human gate `person_sends`. Stack includes Intercom and Notion. Forbidden includes `payment_data` and `auto_send`. This review does not invent ticket volume, article coverage, or current search habits. The packet correctly leaves volume unknown.

### 2. Sales notes stay outside this playbook

**Yes on scope. The sales-notes workflow is named and marked outside this playbook.**

Customer-facing facts list the eight account executives, 3 hours, $90, and seller-saves gate, then say “Outside this playbook.” JSON `business_opportunity.out_of_scope` includes “Sales notes.” Finance uses only the support-drafts pool. The packet does not design a sales-notes implementation.

### 3. Fin automatic replies

**Yes. Fin automatic customer replies are held.**

Official Intercom pages document Fin answering customers, including “Let Fin answer” workflow steps and handover after Fin has already responded. The FAQ distinguishes Fin as customer-facing and Copilot as teammate-facing. Human handover does not establish approval before the first reply. The packet holds Fin, tells the customer not to start a Fin trial, and keeps Fin out of the dry run. JSON alternatives state that no supplied evidence shows a qualifying draft-only mode.

The customer-facing commercial notes repeat the same Fin restriction twice, once for each Fin URL. That duplication is presentation, not a second decision.

### 4. Payment-data exclusion

**Yes on the proposed workflow. The control is a pilot gate, not a proven account result.**

The profile forbids payment data in prompts. The packet routes payment-data and refund cases to a person, forbids copying payment content into prompts, sources, or pilot records, and tests synthetic payment markers in P3. Copilot is documented as drawing on conversation history, internal articles, public articles, and external content. The packet correctly treats a prompt instruction as insufficient and keeps assistance off if the boundary cannot be verified.

The response prompt says not to include payment data. That instruction is not itself an account control. The playbook says that.

### 5. Human send

**Yes. A person remains the sender.**

The Inbox page documents a composer and a teammate send. The packet keeps drafts unsent until an authorized agent acts, tests that a held draft produces no delivery, and stops if human-only send cannot be shown. Fin stays off. Smart replies are documented as gray suggestions that cannot be toggled off; the packet tells agents to ignore them rather than treat them as approved drafts or automatic sends.

### 6. Intercom and Notion prices

**Seat prices on the customer-facing table match the saved pages. Other published prices that affect this opportunity are incomplete on those pages.**

Saved and live Intercom pricing, default “Pay annually” display:

| Plan | Packet | Archive / live visible page |
| --- | --- | --- |
| Essential regular | $29 per month per seat | $29 per seat/mo |
| Essential promotional | $19, labeled not the regular price | $19 per seat/mo, new customers save 35% |
| Advanced | $85 per month per seat | $85 per seat/mo |
| Expert | $132 per month per seat | $132 per seat/mo |

The live page schema metadata also lists Advanced `$99 per seat/month` and Expert `$139 per seat/month`. Those figures are not the default visible annual-pay display. The packet does not mention them. The packet also labels billing “Monthly” while the retrieved Intercom page default display is “Pay annually.”

Saved Notion pricing:

| Plan | Packet | Archive / live page |
| --- | --- | --- |
| Free | $0 per month per seat | $0 per seat / month |
| Plus | $10 per month per seat | $10 per seat / month |
| Business | $20 per month per seat | $20 per seat / month |
| Enterprise | Customer-facing table omits it; JSON says custom quote | Custom pricing |

Omitted from the customer-facing commercial table, although present on the saved Intercom pricing page:

- Copilot add-on: $29 per teammate/month billed annually, or $35 per teammate/month billed monthly; 10 Copilot conversations free per agent/month
- Fin AI Agent: $0.99 per outcome
- Intercom 14-day free trial, no credit card required
- Copilot FAQ monthly figure $35

JSON `other_published_terms` stores the Intercom 14-day trial, Fin 14-day trial, and Pro $100 terms. Those terms do not appear on the customer-facing commercial table. JSON also says the supplied price extraction shows USD 0.99 and USD 10 without sufficient labels. The archive labels $0.99 as Fin per outcome and $10 as Notion Plus. Notion $10 is on the customer table. Fin $0.99 is not.

These published figures are page references, not Fieldnote quotes. Fieldnote already has Intercom and Notion, so the first path is no-purchase. The omitted Copilot and Fin prices still matter because the strategy validates Copilot and holds Fin.

### 7. AU hosting claim

**The packet does not claim that Fieldnote is AU-hosted. It treats AU hosting as a conditional integration blocker.**

Fieldnote’s profile region is US. `residency_required` is null. The packet says: do not infer workspace hosting from Fieldnote’s US region. If AU hosting applies to a contemplated Intercom integration, do not use that integration. If hosting is unknown, defer connector work.

The saved Intercom Inbox AI page and the Fin FAQ both state that AU hosted workspaces can use Copilot, inbox AI features, and Fin, but data processing is currently still US-based. The packet’s AU branch is therefore a documented Intercom restriction applied as a conditional, not a fabricated Fieldnote hosting fact. The outstanding decision calls this “the supplied AU-hosted workspace warning.” That wording is internal. The customer still has to confirm actual workspace hosting before any connector.

### 8. Harbor / accounting leaks

**No Harbor, QuickBooks, AutoEntry, Dext, Hubdoc, supplier-bill, or bookkeeper leak was found in the Fieldnote packet.**

A Northline leak was found: the Fieldnote demonstration questionnaire asks about order edits. Order edits belong to Northline Goods `order-status`, not Fieldnote `support-drafts`.

### 9. Finance

**Labor math is correct. Cash savings remain unknown. $2,000 is treated as the new-software ceiling.**

Independent recomputation:

| Figure | Packet | Recalculation | Result |
| --- | --- | --- | --- |
| Weekly support-drafts pool | $2,400 | 6 × 5 × $80 = $2,400 | Match |
| Annual combined capacity | $124,800 | $2,400 × 52 = $124,800 | Match |
| Conservative 25% | $2,600 monthly / $31,200 annual | $124,800 × 0.25 | Match |
| Base 40% | $4,160 monthly / $49,920 annual | $124,800 × 0.40 | Match |
| Optimistic 55% | $5,720 monthly / $68,640 annual | $124,800 × 0.55 | Match |
| Eligible share | 100% | Profile hours are stated for this opportunity | Labeled assumption |
| Native Intercom net capacity | $4,160 | $4,160 − $0 | Match |
| Sales-notes pool | Not used | 8 × 3 × $90 = $2,160 weekly | Correctly excluded |

The opening planning-value sentence labels the 100% eligible-workload assumption and the 40% recovery assumption. Capacity is labeled as capacity, not cash. Remaining budget is unknown because current spend is unknown.

No Copilot net-capacity row is present. If six support seats later needed unlimited Copilot, published add-on cost would be 6 × $29 = $174 billed annually, or 6 × $35 = $210 billed monthly. Those figures stay inside the $2,000 ceiling. The packet does not need to recommend that purchase. It does need to extract the published add-on price before telling the customer that pricing lookup is done.

### 10. JSON / markdown / HTML / PDF consistency

**Yes on the core decision, labor finance, seat prices, Fin hold, human send, and purchase status.** JSON stores extra machine content that the customer pages do not show: Freshdesk with no evidence, E10, Copilot and Fin commercial terms, and the unmapped-price note. The demonstration questionnaire contradicts the JSON trial terms. See the consistency section below.

### 11. Toolkit usability

The toolkit can start a supervised dry run. Several assets are thinner or generic. See the toolkit review below.

### 12. Evidence filtering

Customer-facing E1–E9 map claims to URLs. The archive contains the nine required official pages and no leftover Harbor pages. Material Fin restriction evidence is retained. See the evidence review below.

### 13. Automatic failures

Automatic failures are present. See the automatic-failure analysis below.

### 14. Official-page checks

Official pages were checked. A retrieved page is documentation, not Fieldnote account proof. See the official-page section below.

## Five value distinctions required by this review

### 1. Value of this playbook as a component of the complete $49 blueprint

Partial, as one opportunity chapter.

As one opportunity chapter, the packet can tell a support lead to keep Intercom, keep a person on every send, keep payment data out of prompts, start an unsent Inbox dry run, hold Fin automatic replies, use Notion only as a second lookup path, and buy nothing yet. Finance uses the confirmed support-drafts workload and labels capacity as capacity. Sales notes stay outside the chapter.

A complete $49 blueprint still has to cover sales notes and the rest of Fieldnote’s confirmed work. This packet covers only support drafts. Inside that narrow scope, the control decision is usable. The commercial research on Copilot, Fin pricing, and trial terms is not complete enough to match the Harbor chapter. Whether the complete blueprint is worth $49 remains unvalidated. This playbook is not required to carry the entire $49 price by itself, and this review does not claim that it does.

### 2. Potential standalone commercial value

Standalone value is partial.

A support lead can start the dry run this week, use the synthetic tickets, and keep Fin off. That is more than a one-line “try Intercom AI” answer. Standalone value still stops before a purchase decision. No product is approved for purchase. Copilot isolation is untested. Account plan, hosting, and current spend are unknown. Cash savings are unknown. A buyer who received the PDF would still have to look up Copilot pricing and trial terms that the archive already retrieved.

This reviewer would not treat the packet as a finished standalone consulting deliverable. Influzer does not sell completed consulting, live account configuration, a negotiated vendor contract, or guaranteed production implementation. Standalone willingness to pay is unknown.

### 3. Product research completed on the customer’s behalf

Influzer completed some of the research that can be done without Fieldnote account access:

- Kept the opportunity on support-drafts and held sales notes outside this playbook.
- Named Intercom Inbox as the first path and wrote Inbox → conversation → composer → person sends.
- Named Notion search as the second incumbent path, including the Teamspace filter on Plus, Business, and Enterprise.
- Held Fin automatic customer replies because official pages document Fin answering customers.
- Distinguished Copilot as teammate-facing and required a source and payment-data isolation test before use.
- Extracted Intercom Essential $29, promotional $19, Advanced $85, and Expert $132.
- Extracted Notion Free $0, Plus $10, and Business $20.
- Recorded Smart replies as non-toggleable gray suggestions.
- Recorded AU-hosted Intercom processing as US-based, as a conditional connector check.
- Wrote clarification questions, labeled unknowns, synthetic tickets, a payment-data test, a human-send test, and a stop rule.
- Calculated $2,400 weekly capacity, $124,800 annual capacity, and $4,160 base recoverable capacity, and labeled cash as unknown.

Research that was retrieved and then not completed on the customer-facing pages:

- Intercom 14-day trial, no credit card.
- Copilot $29 annual / $35 monthly add-on, and 10 free Copilot conversations per agent/month.
- Fin $0.99 per outcome.
- Intercom default annual-pay display versus monthly billing.
- Notion Enterprise custom pricing on the customer commercial table.
- Notion “save up to 20% with yearly.”

A retrieved page is documentation. It is not Fieldnote account proof. The playbook says that.

### 4. Remaining unavoidable customer-specific actions

These actions need Fieldnote access or Fieldnote answers. They are not open-ended product search:

- Record the Intercom and Notion plans, roles, and current automation, or mark those answers unknown.
- Record current monthly software spend and remaining budget.
- Confirm workspace hosting before any connector. Do not infer hosting from the US region.
- Approve the article and page allowlist. Confirm that relevant Notion pages exist and that pilot agents can open them.
- Name a test-only Intercom conversation, or run the dry run offline.
- Run P1–P6 with synthetic cases. Keep Fin off. Keep payment data out of prompts.
- Count eligible volume during the baseline. Do not size Fin outcomes from unknown volume.
- Decide go, no-go, or hold. Buy nothing while remaining budget is unknown.

A supervised pilot is expected. Missing live account configuration, a supervised pilot, a conditional recommendation, and internal QA markings are not automatic failures.

The customer should not have to rediscover Intercom trial terms, Copilot add-on prices, or Fin outcome pricing. Those items were already on the retrieved pages.

### 5. Actual customer willingness to pay

**Unknown.**

No Fieldnote customer was asked to pay $49. No support lead ran this playbook. No live Intercom or Notion account was tested by this reviewer. This reviewer’s commercial judgment is not a substitute for a real purchase decision.

## Fieldnote unknowns

**Fieldnote unknowns were not invented as confirmed facts.**

Confirmed facts in JSON match `fixtures.js` export `fieldnote`: 150 people, US, SaaS, HubSpot / Stripe / Slack / GitHub / Intercom / Notion, engineering capacity, six support people, 5 hours each, $80, person sends, $2,000 monthly budget, 90-day horizon, forbidden automatic refund, payment data, and automatic send.

Unknowns retained:

- Intercom and Notion plans
- Ticket volume
- Current software spend and remaining budget
- Workspace hosting
- Whether approved Help Center articles or Notion pages cover recurring questions
- Whether Copilot can be confined to approved sources and exclude payment data
- Whether a test-only conversation exists

JSON clarification answers are all `null`. Synthetic tickets SYN-SUP-001 through SYN-SUP-005 are labeled synthetic.

JSON still stores `human_gate: person_sends` and forbidden keys `auto_refund`, `payment_data`, and `auto_send`. The customer-facing facts render those controls in plain language.

The packet does not invent that Fieldnote currently uses Fin, Copilot, or Notion AI. It also does not invent that Fieldnote is AU-hosted.

## Finance

**Labor math is correct. Cash savings remain unknown. Combined and recoverable tables currently show the same figures because eligible share is labeled 100%.**

See the finance table above. The pairing of a 100% eligible share with 25/40/55 recovery shares is a planning construction. It is labeled. It is not a calculation error. Combined annual base `$49,920` equals recoverable annual base `$49,920` because the packet treats the stated hours as this opportunity. A hurried reader can still mix combined and recoverable labels.

JSON `finance` stores the labor, eligible, and recoverable figures. The commercial decision record stores weekly `$2,400` and base recoverable `$4,160`. Net capacity after native Intercom is customer-facing. Copilot net capacity is absent.

## Packet cost metadata

Manifest `cost_usd` is 0. `budget_usd` is 3. `calls` is empty. `pages_fetched` is 9. `reused_pages` is 0. `retrieval_cost_usd` is 0. JSON `evidence_reused_pages` is 0. Archive pages are marked `reused: true` and `refreshed: true`, retrieved `2026-12-20T13:19:51.834Z` through `2026-12-20T13:19:54.091Z`.

This review does not treat the empty `calls` list as proof of model spend. It records the manifest figures as stored. The reuse flags in the archive and the `reused_pages: 0` manifest field do not agree.

## Official-page spot checks

Network access was available. Pages were checked on 20 Dec 2026 for this review.

| Claim | Result |
| --- | --- |
| Intercom seat prices | Checked. Default visible display is Pay annually. Essential $29 / promotional $19, Advanced $85, Expert $132 per seat/mo. Schema metadata also lists Advanced $99 and Expert $139. Packet uses $29, $19, $85, and $132, and labels billing Monthly. |
| Intercom trial | Checked. 14-day free trial, no credit card required, includes features, Fin, and add-ons. JSON stores this. Customer-facing commercial table omits it. Questionnaire says trial terms were not stated. |
| Fin $0.99 | Checked. Fin AI Agent $0.99 per outcome on all listed plans. Packet customer commercial table omits it. JSON calls $0.99 unmapped. |
| Copilot price | Checked. $29 per agent/month billed annually, or $35 billed monthly. 10 Copilot conversations free per agent/month. Packet strategy validates Copilot. Customer commercial table omits the add-on price. |
| Intercom Inbox | Checked. Inbox is the teammate workspace for customer conversations. Composer, Reply or Note, and teammate send are documented. Packet writes Inbox → conversation → composer → person sends. |
| Copilot context | Checked. Copilot sources conversation history, internal articles, public articles, and external content. Packet treats that broader context as a pilot gate. |
| Smart replies | Checked. Gray Smart replies cannot be toggled off. Packet tells agents to ignore them. |
| AU hosting | Checked. AU hosted workspaces can use Copilot and Fin, with data processing currently still US-based. Packet does not claim Fieldnote is AU-hosted. |
| Fin answers customers | Checked. Fin resolves queries on customer channels, can be added with a “Let Fin answer” workflow step, and hands over to a human. FAQ distinguishes Fin from Copilot. Packet holds Fin. |
| Fin trial | Checked. FAQ: 14-day Fin trial starts when Fin is set live. JSON says do not start it. Customer commercial table omits it. |
| Help Center | Checked. Teammates can insert articles in Inbox conversations. Articles also power Fin and Copilot. Packet uses Help Center lookup. |
| Notion seat prices | Checked. Free $0, Plus $10, Business $20 per seat/month. Enterprise custom. Archive also shows pay monthly / pay yearly and save up to 20% with yearly. Packet lists $0 / $10 / $20. |
| Notion Teamspace filter | Checked. Teamspace filter is visible in Plus, Business, or Enterprise. Packet writes that branch. |
| Notion AI | Checked. Notion AI is available on Business and Enterprise. Free and Plus get limited complimentary responses. Packet says Free and Plus AI trials are not an ongoing entitlement. |
| Notion search click path | Checked. Click Search at the top of the sidebar. Packet says open Search from the sidebar. |

No fabricated Fieldnote customer fact was found. The $29, $19, $85, $132, $0, $10, and $20 figures appear on the cited pages. The remaining defects are omitted published prices, a false toolkit statement about trial terms, billing-period labeling, and the Northline order-edit leak.

## JSON / HTML / PDF consistency

JSON, markdown, HTML, and PDF keep one core decision.

| Decision | JSON | Markdown | HTML | PDF |
| --- | --- | --- | --- | --- |
| First action | Unsent Intercom Inbox dry run | Same | Same | Same |
| First baseline | Improved manual Inbox path | Same | Same | Same |
| Second path | Notion approved-page lookup | Same | Same | Same |
| Fin | Held | Same | Same | Same |
| Preferred product for purchase | `null` | Purchase authorized: no | Same | Same |
| Status | `promising_conditional` | promising conditional | Same | Same |
| Purchase | `purchase_authorized: false` | Purchase authorized: no | Same | Same |
| Weekly capacity | $2,400 | Same | Same | Same |
| Base recoverable | $4,160 | Same | Same | Same |
| Intercom seats | $29 / $19 / $85 / $132 | Same | Same | Same |
| Notion seats | $0 / $10 / $20 | Same | Same | Same |
| Human send | Required | Same | Same | Same |
| Payment data | Excluded | Same | Same | Same |
| Sales notes | Out of scope | Outside this playbook | Same | Same |

Consistency gaps:

- Comparison table labels both Intercom and Notion “Preferred starting path.” Strategy and the decision diagram test Intercom first.
- JSON `product_comparisons` includes Freshdesk with no supplied official evidence. Customer-facing comparison omits Freshdesk.
- JSON Intercom `evidence_ids` include E10. The customer ledger stops at E9.
- JSON stores Intercom trial terms. Customer commercial table says billing “Monthly” and omits the trial. Questionnaire says trial terms were not stated.
- JSON stores Copilot and Fin commercial notes in `other_published_terms`. Customer commercial table omits them.
- Toolkit index lists HTML for operating template, response prompt, knowledge checklist, and quality criteria, and omits their markdown companions. The playbook markdown and HTML list both.

HTML includes working toolkit links. Markdown lists toolkit files as relative links. PDF lists toolkit filenames. Internal release markings remain in the HTML and PDF footer, off the opening.

## Toolkit review

| Asset | Usable? | Notes |
| --- | --- | --- |
| `index.html` | Yes, with omissions | Restates the Intercom-first, Fin-off decision. Lists HTML for four assets and omits their markdown companions. |
| `synthetic-pilot-documents.html` | Yes | Five labeled synthetic cases: known article, missing article, refund, payment data, automatic-reply bait. Expected results keep a person on send and keep payment data out of prompts. |
| `measurement-worksheet.csv` | Yes | Blank rows with the JSON record fields. Header comments carry the metric definitions. |
| `measurement-worksheet.html` | Yes | Same metrics and blank rows, with a CSV download link. |
| `configuration-checklist.md` | Partial | Usable Inbox and Notion steps. Includes “If Copilot is available… review the Copilot draft” on the first path. Repeats the Fin restriction twice. |
| `configuration-checklist.html` | Partial | Same checks, with working checkboxes. |
| `go-no-go-worksheet.md` | Partial | P1–P6 are present. “Handling time meets the playbook go rule” does not restate the 25% expansion gate. |
| `go-no-go-worksheet.html` | Partial | Same checks. |
| `product-demo-questionnaire.md` | No, not as delivered | Asks about order edits. Says Intercom and Notion trial terms were not stated on the retrieved pages. Seat prices are listed. |
| `product-demo-questionnaire.html` | No, not as delivered | Same defects. |
| `operating-template.md` | Partial | First action is Fieldnote-specific. Steps 1–4 are a generic classify / draft / approve / record loop. |
| `operating-template.html` | Partial | Same text. |
| `response-prompt.md` | Yes | Draft from approved articles only. No payment data. Do not send. Exception if no article matches. |
| `response-prompt.html` | Yes | Same prompt. |
| `knowledge-checklist.md` | Yes | Allowlist, payment-data removal, owner, missing-article exception. |
| `knowledge-checklist.html` | Yes | Same checks. |
| `quality-criteria.md` | Yes | Approved source, no payment data, no refund, person is sender. |
| `quality-criteria.html` | Yes | Same checks. |

The toolkit agrees with the core no-send decision. It does not agree with the claim that published trial terms are already collected for the customer.

## Evidence review

Customer-facing evidence maps E1–E9 to claim titles and URLs. Restriction claims for Fin automatic answers are present. Pricing claims for Intercom and Notion seat plans are cited.

Material negative evidence retained on the customer-facing pages:

- Fin answers customers. Automatic replies conflict with a person-sends gate until a draft-only hold is shown.
- Copilot can draw on conversation history and external content.
- Smart replies cannot be toggled off.
- AU-hosted Intercom AI processing is currently US-based.
- Account plan, hosting, and Copilot isolation remain untested.

The stored `evidence-ledger.json` is the customer ledger. The stored `research-archive.json` contains the nine required official pages. No Harbor leftover pages were found. Archive unresolved and failures are empty.

JSON cites E10 for a developer Help Center `search_articles` claim. That page is not in the customer ledger or the nine-page archive. The customer-facing playbook does not rely on that click path. The missing citation is a machine-field defect.

The commercial decision record excerpts for Fin are navigation chrome, not the restriction sentences. The restriction claim itself is still supported by the archived Fin pages.

## Automatic-failure analysis

| Reject condition | Found? |
| --- | --- |
| Fabricated claims | **Yes, in the toolkit.** The demonstration questionnaire states that Intercom and Notion trial terms were not stated on the retrieved pages. The saved Intercom pricing page states a 14-day free trial and no credit card. No fabricated Fieldnote customer fact was found. |
| Unsupported unconditional recommendations | No. Recommendation remains conditional. Purchase is not authorized. |
| Incorrect financial calculations | No. Labor math matches. Capacity is labeled as capacity. |
| Unsafe workflow designs | No on the core path. A person remains on every send. Fin stays off. Payment data is excluded from the proposed assisted path. Copilot remains gated. |
| Contradictory advice | **Yes.** Strategy tests Intercom first and Notion second. The comparison table labels both as the preferred starting path. JSON stores Intercom trial terms. The questionnaire says those terms were not stated. |
| Generic implementation guidance | **Yes.** The operating template is a generic four-step loop. The demonstration questionnaire uses generic questions and Northline order-edit language. |
| Avoidable research work transferred to the customer | **Yes.** Trial terms, Copilot add-on prices, and Fin outcome pricing were on the retrieved pages and are left for the customer to record. The packet also claims that no published pricing-table lookup is needed. |

Not treated as automatic failures: no live account configured; supervised pilot required; recommendation conditional; internal QA markings present in the footer, off the opening; AU hosting left as a customer confirmation rather than inferred from the US region.

**Automatic-failure verdict: Fail.** Reject conditions are present. Commercial release is still not approved.

## Answers to the commercial questions

### Business relevance

High within the confirmed opportunity. The packet uses the Fieldnote stack, support-drafts workload, rate, budget, engineering capacity, and person-sends rule. It does not invent volume, plan, spend, or hosting. Sales notes stay outside. The opening workload line is incomplete. The questionnaire imports a Northline control.

### Decision usefulness

Usable for a support lead who reads the strategy section. The first action this week is specific. Fin stays off. Notion is the second path in the strategy. Stop rules cover send, refund, payment data, unapproved context, and failure to beat the manual baseline.

Confidence is high in the control decision. Confidence is low in any product purchase, which is appropriate. The comparison table weakens the ranking by calling both incumbents the preferred starting path.

### Evidence quality

Cautious on Fin, Inbox, Notion search, and seat prices. Incomplete on Copilot pricing, Fin usage pricing, trial terms, and Intercom billing period. The questionnaire’s trial statement is false relative to the saved Intercom page.

### Implementation actionability

A support lead can start the dry run, use the synthetic tickets, and run P1–P6. Unverified Copilot and hosting behavior have validation procedures. The packet still does not configure a live account. That is outside the product Influzer sells.

The operating template and demonstration questionnaire are not yet Fieldnote-complete implementation assets.

### Customer effort eliminated

Partial. Inbox path, Fin hold, Notion search, seat prices, labor finance, and pilot design are already done. Remaining account work is legitimate. Remaining published-price and trial lookup is avoidable.

### Safety of the workflow

The proposed workflow keeps a person on every send, holds Fin automatic replies, excludes payment data from prompts, routes refunds to a person, and stops on unexpected delivery. Copilot stays off until source and payment-data isolation is shown. No automatic send or refund is recommended.

## Remaining defects

### Critical

- Demonstration questionnaire states that Intercom and Notion trial terms were not stated on the retrieved pages. The saved Intercom pricing page states a 14-day free trial and no credit card.
- Demonstration questionnaire asks about order edits. That control belongs to Northline Goods, not Fieldnote support-drafts.
- Customer-facing packet claims published prices and trial terms are collected, while Copilot, Fin outcome pricing, and Intercom trial terms are omitted from the commercial table and transferred to the customer.

### High

- Comparison table labels both Intercom and Notion as the preferred starting path.
- Intercom customer commercial table labels billing Monthly. The retrieved pricing page default display is Pay annually. Live schema metadata also lists Advanced $99 and Expert $139, which the packet does not reconcile.
- Copilot add-on price is absent from the customer commercial table even though the strategy validates Copilot.
- JSON says USD 0.99 and USD 10 were unlabeled. The archive labels Fin $0.99 per outcome and Notion Plus $10.

### Medium

- Opening confirmed-workload line says “5 hours a week at $80” after naming six people. Finance correctly uses 6 × 5 × $80.
- Decision diagram does not show the Notion second path.
- Configuration checklist includes a Copilot review step on the first path, while strategy says validate Copilot separately.
- Go/no-go worksheet refers to “the playbook go rule” without the 25% expansion threshold.
- Operating template steps 1–4 are generic.
- JSON cites E10, which is absent from the customer ledger and archive.
- JSON `product_comparisons` includes Freshdesk with no evidence.
- Duplicate Fin restriction sentences appear on customer commercial pages and the configuration checklist.
- Notion Enterprise custom pricing is in JSON and absent from the customer commercial table.
- Manifest `reused_pages` is 0 while archive pages are marked reused.
- Combined and recoverable finance tables show the same figures. The 100% eligible share is labeled.
- PDF clarification table is readable. PDF toolkit line is not a working file link.
- `implementation_ready` is true in JSON. The customer-facing status is `promising_conditional`. The contract allows implementation-ready to mean the next action can start.
- Toolkit index omits markdown companions for four assets that the playbook lists.

### Low

- Internal release markings remain in the HTML and PDF footer. They are off the opening. They are release controls.
- Recovery shares are planning assumptions. The packet labels them as such.
- Measurement worksheet rows are blank templates. That is usable.
- JSON still stores `person_sends` and `payment_data`. Customer-facing facts use plain language.
- Outstanding hosting text says “the supplied AU-hosted workspace warning.”
- Help Center search click path is thinner than Harbor’s native bill-upload path. Inbox composer steps are present.

## What this review does not claim

This review does not claim owner acceptance, publishability, or that any buyer has agreed to pay $49. It does not claim human support-lead review. It does not claim real customer willingness to pay. It does not claim that Intercom Inbox, Copilot, Notion search, or Fin will behave a particular way in a Fieldnote account. It does not claim that Fieldnote is AU-hosted. It does not assign or imply a complete-assessment 85/100 score. It does not treat the 73/100 playbook quality score as comparable to the complete-assessment gate. It does not treat the Harbor 84/100 score as comparable to that gate. It does not claim that remaining account tests or a supervised pilot are product defects. It does not claim commercial readiness. It does not claim that this playbook independently justifies the entire $49 blueprint price. It does not recommend releasing the playbook. Commercial release is not approved. Human expert review is still required. Willingness to pay remains unknown. The $49 price is unchanged. No playbook is released.

## Commands and artifacts read

- Confirmed branch `cursor/phase-6u-generalization-2ae6` and commit `6186c02`.
- Read the quality standard, playbook contract, Harbor 84 review structure, current markdown, JSON, HTML, commercial decision record, customer evidence ledger, research archive, manifest, and every toolkit file.
- Extracted PDF text with `pdftotext -layout`. PDF is 11 pages.
- Read `services/assessmentEngine/fixtures.js` export `fieldnote`.
- Read the Harbor 84 packet only as a quality benchmark.
- Recomputed finance figures independently.
- Fetched the official pages named in the spot-check table, and inspected the live Intercom pricing HTML for visible $85 / $132 figures and schema $99 / $139 figures.
- Wrote this review to `docs/assessment/PHASE_6U_FIELDNOTE_COMMERCIAL_REVIEW.md`. No product file was modified.
