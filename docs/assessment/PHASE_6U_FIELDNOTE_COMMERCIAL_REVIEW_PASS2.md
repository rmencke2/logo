# Phase 6U independent commercial review, pass 2 — Fieldnote support-drafts playbook

Date: 20 Dec 2026, Europe/Rome. Reviewer: independent commercial reviewer. This reviewer did not author the playbook, the generator, or any Phase 6U code, and did not edit product files, generator code, tests, profiles, or the generated packet. The only repository file written for this review is this document.

Scope: buyer-value review of the automated single-opportunity playbook at `docs/assessment/phase-6u/fieldnote-support-drafts/`. This is not a complete assessment review. No assessment was regenerated. No paid model was called. Nothing was deployed, billed, or merged. The Fieldnote profile was treated as synthetic and was not rewritten. **Owner acceptance is not claimed.**

This evaluation uses `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md` and `docs/assessment/PLAYBOOK_CONTRACT.md`. The preserved first Fieldnote review at `docs/assessment/PHASE_6U_FIELDNOTE_COMMERCIAL_REVIEW.md` scored 73/100 and failed automatic checks. That 73 was not copied. `docs/assessment/PHASE_6T2_COMMERCIAL_REVIEW.md` was read as the Harbor 84 benchmark. This playbook score is not comparable to a complete-assessment 85/100 release gate. No 85/100 complete-assessment score is assigned or implied.

Reviewed checkout: `cursor/phase-6u-generalization-2ae6` at `f3dc52e` (`Repair generalized playbook evidence extraction and composition.`). Commit time: 20 Dec 2026 13:32:35 UTC, which is 14:32 Europe/Rome. Packet timestamp in JSON: `2026-12-20T13:30:25.386Z`. PDF creation timestamp: 20 Dec 2026 13:30:25 UTC, which is 14:30 Europe/Rome. Packet files match that commit.

Customer facts used, without rewriting the profile: Fieldnote is a 150-person US SaaS company. Business model: B2B software with support and a sales team. Stack: HubSpot, Stripe, Slack, GitHub, Intercom, and Notion. Technical capacity: engineering. This playbook covers `support-drafts` only: six support people spend 5 hours a week each drafting replies, at $80 an hour. Volume is not stated. Human gate: a person sends every reply. Forbidden: automatic refund, payment data in prompts, automatic send. Budget: $2,000 a month for new software. Horizon: 90 days. Goal on the profile: draft replies and notes without refunds or payment data in prompts. Sales notes are a separate workflow: eight account executives spend 3 hours a week each rewriting notes at $90, and a seller saves the note. That workflow stays outside this playbook. Profile is synthetic. Source: `services/assessmentEngine/fixtures.js` export `fieldnote`.

The support-drafts opportunity is supported by the actual profile. The profile states the drafting workload, the Intercom and Notion stack, the person-sends gate, and the payment-data and automatic-send prohibitions. This review does not invent Fieldnote workflows, ticket volume, Intercom plan, Notion plan, current software spend, or workspace hosting.

Artifacts read in full:

- `docs/assessment/PLAYBOOK_QUALITY_STANDARD.md`
- `docs/assessment/PLAYBOOK_CONTRACT.md`
- `docs/assessment/PHASE_6U_FIELDNOTE_COMMERCIAL_REVIEW.md` (first-pass findings only; score not copied)
- `docs/assessment/PHASE_6T2_COMMERCIAL_REVIEW.md`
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
| Playbook quality score | **81 / 100** |
| Harbor automated benchmark | **84 / 100** |
| First Fieldnote review | **73 / 100, automatic checks failed. Not copied.** |
| One decision across JSON, markdown, HTML, and PDF? | **Yes on the core decision: Intercom Inbox first, Notion second, Fin automatic replies held, human send, payment data excluded, purchase not authorized.** |
| Automatic commercial failures found? | **No** |
| Automatic-failure verdict | **Pass. No reject condition is present in the current packet.** |
| First-pass critical findings resolved? | **Yes. False trial-term denial, the Northline order-edit leak, and the omitted Copilot / Fin / Intercom trial commercial chapter are resolved on the customer-facing packet.** |
| Critical findings remaining? | **No remaining critical finding of the first-pass class.** |
| Useful as a blueprint component? | **Yes, as one opportunity chapter.** |
| Independently justifies the entire $49 blueprint price? | **Not required, and not claimed** |
| Quality materially comparable to the Harbor 84 benchmark? | **Not fully. The 3-point gap is small. Remaining Copilot-path sequencing, go/no-go worksheet, and leftover JSON evidence contradictions still leave a usefulness gap.** |
| Commercial readiness | **Not claimed. Commercial release is not approved.** |
| Actual customer willingness to pay known? | **No** |
| `$49` price | **Unchanged** |
| Review type | Independent model review |

The current playbook keeps one core decision: start in the existing Intercom Inbox with a no-purchase, test-only manual dry run; validate teammate-facing Copilot separately; use Notion as the second incumbent path for approved page lookup; keep Fin automatic customer answers off; keep a person on every send; keep payment data out of prompts. JSON, markdown, HTML, and PDF keep that decision. Status is `promising_conditional`. `purchase_authorized` is false. `preferred_product` is null.

That core decision is supported by the Fieldnote profile and by the saved Intercom and Notion pages. The packet does not leak Harbor Ledger, QuickBooks, AutoEntry, Dext, Hubdoc, supplier-bill language, or Northline order-edit language into the Fieldnote playbook. Sales notes are named and marked outside this playbook.

The first-pass commercial chapter defects are repaired on the customer-facing pages. The commercial table now lists Intercom seat prices, Fin $0.99 per outcome, Copilot $29 on the retrieved display or $35 billed monthly, the Intercom 14-day trial, and the Pay annually display. The demonstration questionnaire now records those Intercom trial terms and no longer asks about order edits. The comparison table now labels Intercom as the preferred starting path and Notion as the second incumbent path. Per-person hours now render as each.

This is an independent model review of a synthetic benchmark. It is not a human support-lead review. It is not real customer willingness to pay.

## Playbook quality scores

Scores follow the five dimensions in `PLAYBOOK_QUALITY_STANDARD.md`. Each dimension is out of 20. Scores are not inflated. A playbook score is not a complete-assessment score.

| Dimension | Score | Pass condition | Judgment |
| --- | ---: | --- | --- |
| Business relevance | 18 / 20 | Uses the confirmed problem, stack, constraints, budget, and posting rule. Does not invent customer facts. | The packet uses Fieldnote’s support-drafts workload, Intercom and Notion stack, $80 rate, person-sends gate, payment-data prohibition, $2,000 ceiling, 90-day horizon, engineering capacity, and US region. Hours now render as 5 hours a week each. Sales notes stay outside the opportunity. Unknowns stay unknown. Deducted because JSON still stores `person_sends` and forbidden machine keys, and the confirmed-facts line still says “Hours: 5” after the each-person statement. |
| Decision usefulness | 16 / 20 | Names a preferred strategy, alternatives, stop rules, and conditional branches. | A first dry run, Intercom-first sequence, Notion second path, Fin hold, Copilot isolation branch, AU-hosting connector branch, Notion plan branch, and stop rules are present. The comparison table no longer labels both incumbents as the preferred starting path. Deducted because the decision diagram still titles the Notion box “Starting path,” and the first Intercom path still includes a Copilot review step while the strategy says to validate Copilot separately. |
| Evidence quality | 16 / 20 | Material claims trace to official sources or labeled assumptions. Published prices, applicable plans, and customer quotes stay distinct. | Intercom Essential $29, promotional $19, Advanced $85, Expert $132, Fin $0.99, Copilot $29 / $35, Intercom 14-day cardless trial, Pay annually display, Notion Free $0, Plus $10, Business $20, Inbox composer, Help Center articles, Notion Teamspace filter, and AU-hosted Copilot processing appear on the cited pages. Documentation is labeled as documentation. Deducted because JSON still calls USD 0.99 and USD 10 unmapped, JSON still cites missing E10, the customer Copilot line does not say the $29 display is the annual figure, Fin’s separate 14-day trial stays in JSON, and Notion “trial terms not stated” omits the retrieved “Trial of Notion AI” wording. |
| Implementation actionability | 16 / 20 | A bookkeeper can start the next action with checklists, tests, and worksheets. Unverified click paths have a validation procedure. | A support lead can start the unsent Inbox dry run, follow Inbox → conversation → composer → person sends, run P1–P6, and use labeled synthetic tickets. The operating template now names Intercom and Notion steps. Payment-data and human-send tests exist. Deducted because the first-path checklist still reviews a Copilot draft if Copilot is available, the go/no-go worksheet still says “the playbook go rule” without restating the 25% expansion gate, and the Notion checklist path is thinner than the sidebar-search steps in the playbook body. |
| Customer effort eliminated | 15 / 20 | Research, comparison, pricing conditions, and pilot design are already done. Remaining work is account-specific, not open-ended search. | Inbox path, Fin hold, Notion search path, seat prices, Copilot and Fin outcome prices, Intercom trial terms, annual-pay display, labor finance, synthetic tests, and a no-purchase dry run are already written. Deducted because Fin’s separate trial, Notion yearly billing, Notion Enterprise custom pricing, and the 10 free Copilot conversations are still incomplete on the customer pages, and the go/no-go worksheet still sends the reader back to the playbook for the expansion rule. |

Arithmetic:

- 18 + 16 = 34
- 34 + 16 = 50
- 50 + 16 = 66
- 66 + 15 = **81**

**Playbook quality total: 81 / 100.**

This 81 is a playbook quality score only. It does not authorize complete-assessment release. It is not an 85/100 result. The complete-assessment gate remains `node scripts/verify-assessment-release.js` at 85/100. The Harbor automated benchmark of 84/100 and the first Fieldnote score of 73/100 are also playbook scores and are not comparable to that gate.

## Comparison with the Harbor 84 benchmark

Minor score variation is not conclusive architectural success or failure. This review investigated the Fieldnote deficiencies individually. The remaining 3-point gap is small. Remaining differences still affect commercial usefulness, so this packet is not fully comparable to Harbor 84.

| Dimension | Harbor 84 | First Fieldnote 73 | This Fieldnote packet | Gap to Harbor |
| --- | ---: | ---: | ---: | ---: |
| Business relevance | 18 | 17 | 18 | 0 |
| Decision usefulness | 17 | 15 | 16 | -1 |
| Evidence quality | 17 | 14 | 16 | -1 |
| Implementation actionability | 16 | 14 | 16 | 0 |
| Customer effort eliminated | 16 | 13 | 15 | -1 |
| Total | 84 | 73 | 81 | -3 |

Harbor’s 84 packet put published specialist prices, trial terms, plan restrictions, eligible-capacity dollars, net capacity after published software, and a usable demonstration questionnaire on the customer-facing pages. Fieldnote’s current packet now puts the control decision, seat prices, Copilot and Fin published prices, Intercom trial terms, and the annual-pay display on those pages. Harbor’s demonstration questionnaire listed the published trial terms already extracted. Fieldnote’s questionnaire now lists the Intercom 14-day trial.

Harbor still carries later-comparison arithmetic, including net capacity after published specialist tiers. Fieldnote’s first path is no-purchase native Intercom, so a $0 net-capacity row is appropriate. Copilot net capacity is still absent even though the strategy validates Copilot. Harbor’s go/no-go worksheet restates the test pass text. Fieldnote’s worksheet still points to “the playbook go rule.”

The Harbor comparison is a quality benchmark. It is not a requirement that Fieldnote copy Harbor’s accounting workflow, specialist order, or 84 score.

## First-pass critical findings

### 1. False trial-term denial

**Resolved on the customer-facing packet.**

The first review found that the demonstration questionnaire said Intercom and Notion trial terms were not stated on the retrieved pages, while the saved Intercom pricing page stated a 14-day free trial and no credit card.

The current questionnaire says: “Intercom: 14-day trial. The retrieved page says the trial is cardless or needs no credit card.” The customer commercial table says the same and adds “Pay annually display on the retrieved page.” JSON `other_published_terms` still stores the 14-day no-card trial. The saved and live Intercom pricing pages state a 14-day cardless free trial and, in the FAQ, a 14-day free trial with no credit card required.

The questionnaire still says “Notion: trial terms not stated on the retrieved page.” The retrieved Notion pricing page does not publish an Intercom-style 14-day workspace trial. It does list “Trial of Notion AI” on Plus and “Limited Trial” for Notion AI on Free and Plus. That remaining Notion wording is incomplete. It is not the first-pass false denial of the published Intercom trial.

### 2. Order-edit question leaked into Fieldnote

**Resolved.**

The first review found that the Fieldnote demonstration questionnaire asked about order edits, a Northline Goods `order-status` control. The current questionnaire asks about refunds, payment data, missing approved articles, automatic send, plan restrictions, published prices, and trial terms. No order-edit, Northline, Harbor, QuickBooks, AutoEntry, Dext, Hubdoc, or supplier-bill leak was found in the Fieldnote packet.

### 3. Customer packet claiming prices and trial terms were collected while Copilot, Fin outcome price, and Intercom trial terms were omitted

**Resolved on the customer-facing commercial chapter. Leftover JSON contradictions remain.**

The first review found that customer-facing pages listed seat prices, then omitted Copilot add-on prices, Fin outcome pricing, and Intercom trial terms, while the packet claimed those terms were collected.

The current customer commercial table, HTML, PDF, and demonstration questionnaire now include:

- Fin AI Agent: $0.99 per outcome, labeled as not the seat price and not a recommendation to turn automatic answers on
- Copilot unlimited usage: $29 per teammate/month on the retrieved display, or $35 per agent/month billed monthly
- Intercom 14-day trial, cardless or no credit card
- Pay annually display on the retrieved page

The customer-effort sentence still says the supplied official prices, trial terms, and relevant plan restrictions are collected here. That claim is now substantially true for the published figures that affect this opportunity. JSON `other_published_terms.unmapped_price_figures` still says USD 0.99 and USD 10 were unlabeled. That machine-field contradiction is investigated below. It is not the first-pass customer-facing omission.

## Additional required checks named for this pass

### Both incumbents still labeled the preferred starting path?

**No. The comparison table now ranks Intercom first and Notion second.**

Customer-facing comparison, JSON `product_comparisons` ranking text, the commercial decision record, markdown, HTML, and PDF all say:

- Intercom: preferred starting path because Intercom is already on the customer stack and official help documents Inbox replies
- Notion: second incumbent path; tested after the first path

The decision diagram now shows “Then test Notion. Second incumbent path.” The diagram box title for Notion is still “Starting path.” That is a remaining presentation defect. It is not the first-pass defect of labeling both products the preferred starting path.

### Intercom billing labeled consistently with the retrieved page?

**Yes on the customer-facing Intercom row.**

The retrieved Intercom pricing page default display is “Pay annually.” The current customer commercial table says “Pay annually display on the retrieved page.” JSON and the commercial decision record store `billing_period: pay_annually_display`. The first-pass “Monthly” label is gone.

The live page schema metadata still lists Advanced `$99 per seat/month` and Expert `$139 per seat/month`. Those figures are not the default visible annual-pay display. The visible live page shows Advanced `$85` and Expert `$132`. The packet uses $85 and $132 and does not reconcile the schema figures. That remaining omission is recorded below.

Notion’s customer row still says “Monthly.” The retrieved Notion page shows “Pay monthly” and “Pay yearly,” with “Save up to 20% with yearly,” and lists $0 / $10 / $20 per seat/month. Labeling the displayed Notion seat prices as monthly is closer to the retrieved page than the first-pass Intercom Monthly label. The yearly option is still omitted.

### Per-person hours rendered as each?

**Yes.**

The opening confirmed-workload line now says: “Six support people spend 5 hours a week each drafting replies. 5 hours a week each at $80.” Markdown, HTML, and PDF carry that wording. Finance correctly uses 6 × 5 × $80 = $2,400. The confirmed-facts line still says “Hours: 5” after the each-person statement. That remaining presentation is minor.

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

The customer-facing commercial notes still repeat the same Fin restriction twice, once for each Fin URL. That duplication is presentation, not a second decision.

### 4. Payment-data exclusion

**Yes on the proposed workflow. The control is a pilot gate, not a proven account result.**

The profile forbids payment data in prompts. The packet routes payment-data and refund cases to a person, forbids copying payment content into prompts, sources, or pilot records, and tests synthetic payment markers in P3. Copilot is documented as drawing on conversation history, internal articles, public articles, and external content. The packet correctly treats a prompt instruction as insufficient and keeps assistance off if the boundary cannot be verified.

The response prompt says not to include payment data. That instruction is not itself an account control. The playbook says that.

### 5. Human send

**Yes. A person remains the sender.**

The Inbox page documents a composer and a teammate send. The packet keeps drafts unsent until an authorized agent acts, tests that a held draft produces no delivery, and stops if human-only send cannot be shown. Fin stays off. Smart replies are documented as gray suggestions that cannot be toggled off; the packet tells agents to ignore them rather than treat them as approved drafts or automatic sends.

### 6. Intercom and Notion prices

**Seat prices, Fin outcome price, and Copilot add-on prices on the customer-facing table match the saved and live pages. Some secondary published terms remain incomplete.**

Saved and live Intercom pricing, default “Pay annually” display:

| Plan | Packet | Archive / live visible page |
| --- | --- | --- |
| Essential regular | $29 per month per seat | $29 per seat/mo |
| Essential promotional | $19, labeled not the regular price | $19 per seat/mo, new customers save 35% |
| Advanced | $85 per month per seat | $85 per seat/mo |
| Expert | $132 per month per seat | $132 per seat/mo |
| Fin AI Agent | $0.99 per outcome | $0.99 per outcome |
| Copilot unlimited | $29 on the retrieved display, or $35 billed monthly | Add-on card: $29 per teammate/mo. FAQ: $29 billed annually, or $35 billed monthly |
| Intercom trial | 14-day, cardless or no credit card | 14-day cardless free trial; FAQ: no credit card required |

The live page schema metadata also lists Advanced `$99 per seat/month` and Expert `$139 per seat/month`. Those figures are not the default visible annual-pay display. The packet does not mention them.

Saved and live Notion pricing:

| Plan | Packet | Archive / live page |
| --- | --- | --- |
| Free | $0 per month per seat | $0 per seat / month |
| Plus | $10 per month per seat | $10 per seat / month |
| Business | $20 per month per seat | $20 per seat / month |
| Enterprise | Customer-facing table omits it; JSON says custom quote | Custom pricing |

These published figures are page references, not Fieldnote quotes. Fieldnote already has Intercom and Notion, so the first path is no-purchase. The Copilot and Fin prices now appear because the strategy validates Copilot and holds Fin.

### 7. AU hosting claim

**The packet does not claim that Fieldnote is AU-hosted. It treats AU hosting as a conditional integration blocker.**

Fieldnote’s profile region is US. `residency_required` is null. The packet says: do not infer workspace hosting from Fieldnote’s US region. If AU hosting applies to a contemplated Intercom integration, do not use that integration. If hosting is unknown, defer connector work.

The saved Intercom Inbox AI page and the Fin FAQ both state that AU hosted workspaces can use Copilot, inbox AI features, and Fin, but data processing is currently still US-based. The packet’s AU branch is therefore a documented Intercom restriction applied as a conditional, not a fabricated Fieldnote hosting fact. The outstanding decision still calls this “the supplied AU-hosted workspace warning.” That wording is internal. The customer still has to confirm actual workspace hosting before any connector.

### 8. Harbor / accounting / Northline leaks

**No Harbor, QuickBooks, AutoEntry, Dext, Hubdoc, supplier-bill, bookkeeper, Northline, or order-edit leak was found in the Fieldnote packet.**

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

No Copilot net-capacity row is present. If six support seats later needed unlimited Copilot, published add-on cost would be 6 × $29 = $174 on the annual display, or 6 × $35 = $210 billed monthly. Those figures stay inside the $2,000 ceiling. The packet does not need to recommend that purchase. The published add-on price is now extracted.

### 10. JSON / markdown / HTML / PDF consistency

**Yes on the core decision, ranking, labor finance, seat prices, Copilot and Fin published prices, Intercom trial, annual-pay display, Fin hold, human send, and purchase status.** JSON still stores extra machine content that the customer pages do not show: E10, the unmapped-price note, Fin’s separate trial, and Notion Enterprise custom pricing. See the consistency section below.

### 11. Toolkit usability

The toolkit can start a supervised dry run. Several assets remain thinner than the playbook body. See the toolkit review below.

### 12. Evidence filtering

Customer-facing E1–E9 map claims to URLs. The archive contains the nine required official pages and no leftover Harbor pages. Material Fin restriction evidence is retained. See the evidence review below.

### 13. Automatic failures

No automatic failure is present. See the automatic-failure analysis below.

### 14. Official-page checks

Official pages were checked. A retrieved page is documentation, not Fieldnote account proof. See the official-page section below.

## Five value distinctions required by this review

### 1. Research completed on the customer's behalf

Influzer completed the research that can reasonably be done without Fieldnote account access:

- Kept the opportunity on support-drafts and held sales notes outside this playbook.
- Named Intercom Inbox as the first path and wrote Inbox → conversation → composer → person sends.
- Named Notion search as the second incumbent path, including the Teamspace filter on Plus, Business, and Enterprise.
- Held Fin automatic customer replies because official pages document Fin answering customers.
- Distinguished Copilot as teammate-facing and required a source and payment-data isolation test before use.
- Extracted Intercom Essential $29, promotional $19, Advanced $85, and Expert $132, labeled as the Pay annually display.
- Extracted Fin $0.99 per outcome and labeled it as not a recommendation to turn automatic answers on.
- Extracted Copilot $29 on the retrieved display and $35 billed monthly.
- Extracted the Intercom 14-day cardless trial.
- Extracted Notion Free $0, Plus $10, and Business $20.
- Recorded Smart replies as non-toggleable gray suggestions.
- Recorded AU-hosted Intercom processing as US-based, as a conditional connector check.
- Wrote clarification questions, labeled unknowns, synthetic tickets, a payment-data test, a human-send test, and a stop rule.
- Calculated $2,400 weekly capacity, $124,800 annual capacity, and $4,160 base recoverable capacity, and labeled cash as unknown.

A retrieved page is documentation. It is not Fieldnote account proof. The playbook says that.

### 2. Decisions resolved

The packet resolves the decisions that documentation can resolve without account access:

- Keep the existing Intercom Inbox. Do not migrate for the first test.
- Start with a no-purchase, test-only, unsent dry run.
- Test Intercom first. Test Notion second.
- Hold Fin automatic customer replies.
- Keep a person on every send.
- Keep payment data and refunds out of the assisted path.
- Buy nothing while plan, spend, and remaining budget are unknown.
- Leave Copilot off until source and payment-data isolation is shown.
- Defer connector work while hosting is unknown.

Purchase is not authorized. Status remains `promising_conditional`.

### 3. Unsuitable products eliminated

- Fin automatic customer replies are held because official pages document Fin answering customers, which conflicts with a person-sends gate until a draft-only hold is shown.
- Automatic send, automatic refund, and payment data in prompts are excluded.
- Notion AI, connectors, and autonomous agents stay out of the initial workflow.
- A plan change is not recommended from published prices.
- Freshdesk is no longer listed in JSON `product_comparisons`.

### 4. Implementation work simplified

A support lead does not have to design the first test. The packet already supplies the dry-run script, Inbox path, allowlist rules, payment-data and human-send tests, synthetic tickets, measurement fields, and a stop rule. Unverified Copilot, hosting, and plan behavior have validation procedures. The customer still has to run those account tests.

### 5. Practical assets delivered

The toolkit delivers a synthetic ticket set, measurement worksheet, configuration checklist, go/no-go worksheet, demonstration questionnaire, operating template, response prompt, knowledge checklist, and quality criteria. The synthetic documents are labeled synthetic. The assets agree with the no-send decision.

### 6. Unavoidable remaining customer actions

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

### 7. Value as a component of the complete $49 blueprint

Useful as one opportunity chapter.

As one opportunity chapter, the packet can tell a support lead to keep Intercom, keep a person on every send, keep payment data out of prompts, start an unsent Inbox dry run, hold Fin automatic replies, use Notion only as a second lookup path, and buy nothing yet. Finance uses the confirmed support-drafts workload and labels capacity as capacity. Sales notes stay outside the chapter. Published seat prices, Copilot and Fin prices, and Intercom trial terms are now on the customer pages.

A complete $49 blueprint still has to cover sales notes and the rest of Fieldnote’s confirmed work. This packet covers only support drafts. Inside that narrow scope, the chapter is usable. Whether the complete blueprint is worth $49 remains unvalidated. This playbook is not required to carry the entire $49 price by itself, and this review does not claim that it does.

Standalone willingness to pay is unknown. Influzer does not sell completed consulting, live account configuration, a negotiated vendor contract, or guaranteed production implementation.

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

Manifest `cost_usd` is 0. `budget_usd` is 3. `calls` is empty. `pages_fetched` is 9. `reused_pages` is 0. `retrieval_cost_usd` is 0. JSON `evidence_reused_pages` is 0. Archive pages are marked `reused: true` and `refreshed: true`, retrieved `2026-12-20T13:30:23.233Z` through `2026-12-20T13:30:25.375Z`.

This review does not treat the empty `calls` list as proof of model spend. It records the manifest figures as stored. The reuse flags in the archive and the `reused_pages: 0` manifest field do not agree.

## Official-page spot checks

Network access was available. Pages were checked on 20 Dec 2026 for this review.

| Claim | Result |
| --- | --- |
| Intercom seat prices | Checked. Default visible display is Pay annually. Essential $29 / promotional $19, Advanced $85, Expert $132 per seat/mo. Schema metadata also lists Advanced $99 and Expert $139. Packet uses $29, $19, $85, and $132, and labels Pay annually display. |
| Intercom trial | Checked. 14-day cardless free trial. FAQ: 14-day free trial, no credit card required, includes features, Fin, and add-ons. Customer commercial table and questionnaire now state the 14-day trial. |
| Fin $0.99 | Checked. Fin AI Agent $0.99 per outcome on all listed plans. Packet customer commercial table now states it. |
| Copilot price | Checked. Add-on card: $29 per teammate/mo unlimited usage, 10 Copilot conversations free per agent/month. FAQ: $29 billed annually, or $35 billed monthly. Packet states $29 on the retrieved display or $35 billed monthly, and says free included usage is stated separately. |
| Intercom Inbox | Checked. Inbox is the teammate workspace for customer conversations. Composer, Reply or Note, and teammate send are documented. Packet writes Inbox → conversation → composer → person sends. |
| Copilot context | Checked. Copilot sources conversation history, internal articles, public articles, and external content. Packet treats that broader context as a pilot gate. |
| Smart replies | Checked. Gray Smart replies cannot be toggled off. Packet tells agents to ignore them. |
| AU hosting | Checked. AU hosted workspaces can use Copilot and Fin, with data processing currently still US-based. Packet does not claim Fieldnote is AU-hosted. |
| Fin answers customers | Checked. Fin resolves queries on customer channels, can be added with a “Let Fin answer” workflow step, and hands over to a human. FAQ distinguishes Fin from Copilot. Packet holds Fin. |
| Fin trial | Checked. FAQ: 14-day Fin trial starts when Fin is set live. JSON says do not start it. Customer commercial table still omits this separate Fin trial. |
| Help Center | Checked. Teammates can insert articles in Inbox conversations. Articles also power Fin and Copilot. Packet uses Help Center lookup. |
| Notion seat prices | Checked. Free $0, Plus $10, Business $20 per seat/month. Enterprise custom. Archive also shows pay monthly / pay yearly and save up to 20% with yearly. Packet lists $0 / $10 / $20 and labels Monthly. |
| Notion Teamspace filter | Checked. Teamspace filter is visible in Plus, Business, or Enterprise. Packet writes that branch. |
| Notion AI | Checked. Notion AI is available on Business and Enterprise. Free and Plus get limited complimentary responses. Pricing page lists Trial of Notion AI. Packet says Free and Plus AI trials are not an ongoing entitlement. Questionnaire says Notion trial terms were not stated. |
| Notion search click path | Checked. Click Search at the top of the sidebar. Packet body says open Search from the sidebar. Toolkit checklist says search the approved Notion pages. |

No fabricated Fieldnote customer fact was found. The $29, $19, $85, $132, $0.99, $35, $0, $10, and $20 figures appear on the cited pages.

## JSON / HTML / PDF consistency

JSON, markdown, HTML, and PDF keep one core decision.

| Decision | JSON | Markdown | HTML | PDF |
| --- | --- | --- | --- | --- |
| First action | Unsent Intercom Inbox dry run | Same | Same | Same |
| First baseline | Improved manual Inbox path | Same | Same | Same |
| Second path | Notion approved-page lookup | Same | Same | Same |
| Ranking | Intercom preferred starting path; Notion second | Same | Same | Same |
| Fin | Held | Same | Same | Same |
| Preferred product for purchase | `null` | Purchase authorized: no | Same | Same |
| Status | `promising_conditional` | promising conditional | Same | Same |
| Purchase | `purchase_authorized: false` | Purchase authorized: no | Same | Same |
| Weekly capacity | $2,400 | Same | Same | Same |
| Base recoverable | $4,160 | Same | Same | Same |
| Intercom seats | $29 / $19 / $85 / $132 | Same | Same | Same |
| Fin / Copilot | $0.99; $29 / $35 | Same | Same | Same |
| Intercom trial and billing | 14-day; Pay annually display | Same | Same | Same |
| Notion seats | $0 / $10 / $20 | Same | Same | Same |
| Human send | Required | Same | Same | Same |
| Payment data | Excluded | Same | Same | Same |
| Sales notes | Out of scope | Outside this playbook | Same | Same |
| Hours | 5 hours each | 5 hours a week each | Same | Same |

Consistency gaps:

- JSON Intercom `evidence_ids` still include E10. The customer ledger stops at E9.
- JSON `other_published_terms` still says USD 0.99 and USD 10 were unlabeled. Customer pages now label Fin $0.99 and Notion Plus $10.
- JSON `calculated_commercial_scenarios.other_products[].additional_costs` is still empty. Customer commercial rows and `calculated_scenarios` include Fin and Copilot add-on text.
- JSON stores Fin’s separate 14-day trial and Notion Enterprise custom pricing. Customer commercial table omits them.
- Diagram box title for Notion is still “Starting path,” while the box text says second incumbent path.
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
| `product-demo-questionnaire.md` | Yes, with remaining Notion wording | Order-edit leak is gone. Intercom prices, Copilot, Fin, and 14-day trial are listed. Notion trial terms are still described as not stated. |
| `product-demo-questionnaire.html` | Yes, with remaining Notion wording | Same questions and published terms. |
| `operating-template.md` | Yes, with Copilot step | First action and Intercom / Notion steps are Fieldnote-specific. Step 3 still reviews a Copilot draft if Copilot is available. |
| `operating-template.html` | Yes, with Copilot step | Same text. |
| `response-prompt.md` | Yes | Draft from approved articles only. No payment data. Do not send. Exception if no article matches. |
| `response-prompt.html` | Yes | Same prompt. |
| `knowledge-checklist.md` | Yes | Allowlist, payment-data removal, owner, missing-article exception. |
| `knowledge-checklist.html` | Yes | Same checks. |
| `quality-criteria.md` | Yes | Approved source, no payment data, no refund, person is sender. |
| `quality-criteria.html` | Yes | Same checks. |

The toolkit agrees with the core no-send decision. The first-pass false trial statement and order-edit leak are gone.

## Evidence review

Customer-facing evidence maps E1–E9 to claim titles and URLs. Restriction claims for Fin automatic answers are present. Pricing claims for Intercom and Notion seat plans are cited. Customer commercial rows now also carry Fin and Copilot published prices from E1.

Material negative evidence retained on the customer-facing pages:

- Fin answers customers. Automatic replies conflict with a person-sends gate until a draft-only hold is shown.
- Copilot can draw on conversation history and external content.
- Smart replies cannot be toggled off.
- AU-hosted Intercom AI processing is currently US-based.
- Account plan, hosting, and Copilot isolation remain untested.

The stored `evidence-ledger.json` is the customer ledger. The stored `research-archive.json` contains the nine required official pages. No Harbor leftover pages were found. Archive unresolved and failures are empty.

JSON still cites E10 for a developer Help Center `search_articles` claim. That page is not in the customer ledger or the nine-page archive. The customer-facing playbook does not rely on that click path. The missing citation remains a machine-field defect.

The commercial decision record excerpts for Fin are still navigation chrome, not the restriction sentences. The restriction claim itself is still supported by the archived Fin pages.

## Remaining material deficiencies, investigated individually

### JSON still treats labeled $0.99 and $10 figures as unmapped

JSON `commercial_information.other_published_terms.Intercom.unmapped_price_figures` still says the supplied price extraction shows USD 0.99 and USD 10 without sufficient labels. The archive labels $0.99 as Fin per outcome. Notion Plus $10 is a labeled seat price. Customer-facing pages now label both figures. This is a leftover machine-field contradiction. It does not send the customer back to rediscover those prices. It is not treated as a fabricated customer claim.

### JSON still cites missing E10

JSON Intercom `evidence_ids` still include E10. The customer ledger and nine-page archive stop at E9. The customer playbook does not use the developer `search_articles` click path. This remains a citation-hygiene defect.

### Copilot remains on the first Intercom path

Strategy says validate teammate-facing Copilot separately. The first-path configuration, operating template, and documented path still say to prepare a reply or Copilot draft, and to review a Copilot draft if Copilot is available. Later sections still require source and payment-data isolation before assistance stays on. A support lead can still read the first path as permission to use Copilot before that isolation test. This is a remaining sequencing defect. It does not reverse the human-send or Fin-hold decision.

### Go/no-go worksheet still omits the 25% expansion gate

The playbook body states the proposed 25% expansion threshold. The worksheet still says “Handling time meets the playbook go rule.” A support lead using only the worksheet would have to return to the playbook for the numeric gate. That is remaining avoidable lookup inside the delivered toolkit. It is not open-ended product research.

### Fin separate trial remains off the customer commercial table

The Fin FAQ states a 14-day Fin trial that starts when Fin is set live. JSON stores that term and says not to start it. The customer commercial table now states the Intercom platform trial and Fin $0.99, and the strategy says keep Fin off. The separate Fin trial length is still absent from the customer table. Because Fin stays held, this is a completeness gap rather than a purchase-path omission.

### Notion billing, yearly discount, Enterprise price, and AI-trial wording remain incomplete

The customer Notion row lists $0 / $10 / $20 and says Monthly. The retrieved page also offers yearly billing with up to 20% savings, Enterprise custom pricing, and Trial of Notion AI. JSON stores Enterprise custom pricing. The first path does not require a Notion purchase. These remain secondary published-term gaps.

### Copilot $29 annual label and 10 free conversations remain thin

The live FAQ says Copilot is $29 per agent/month billed annually, or $35 billed monthly, with 10 free Copilot conversations per agent/month. The packet says $29 on the retrieved display, or $35 billed monthly, and that free included usage is stated separately. The Intercom billing cell says Pay annually display. A careful reader can connect those sentences. The packet still does not print “billed annually” or “10” on the customer commercial line.

### Schema $99 / $139 figures remain unreconciled

The live Intercom HTML still contains schema offers of $99 and $139 per seat/month. The visible annual-pay display remains $85 and $132. The packet uses the visible figures and does not mention the schema figures. This is a remaining evidence-completeness note. It is not a fabricated visible price.

### Diagram still titles Notion as a starting path

The Notion diagram box text says second incumbent path. The box title still says “Starting path.” The comparison table ranking is repaired. This remaining title is presentation.

### Other remaining defects that do not change the score class

- Duplicate Fin restriction sentences remain on customer commercial pages and the configuration checklist.
- Toolkit index still omits markdown companions for four assets that the playbook lists.
- Manifest `reused_pages` is 0 while archive pages are marked reused.
- Combined and recoverable finance tables still show the same figures. The 100% eligible share is labeled.
- PDF toolkit line is not a working file link.
- `implementation_ready` is true in JSON. The customer-facing status is `promising_conditional`. The contract allows implementation-ready to mean the next action can start.
- Outstanding hosting text still says “the supplied AU-hosted workspace warning.”
- Commercial table Copilot sentence ends with a double period.
- Trial wording “cardless or needs no credit card” is awkward. Both phrases appear on the retrieved page.

## Automatic-failure analysis

| Reject condition | Found? |
| --- | --- |
| Fabricated claims | No fabricated Fieldnote fact found. The first-pass false trial-term denial is resolved. Published figures used in the decision appear on the cited pages. |
| Unsupported unconditional recommendations | No. Recommendation remains conditional. Purchase is not authorized. |
| Incorrect financial calculations | No. Labor math matches. Capacity is labeled as capacity. |
| Unsafe workflow designs | No on the core path. A person remains on every send. Fin stays off. Payment data is excluded from the proposed assisted path. Copilot remains gated in the strategy and later configuration text. The leftover first-path Copilot step is a sequencing defect, not an automatic-send design. |
| Contradictory advice | No packet-wide contradiction of the core decision, ranking, trial terms, or labor finance. Remaining Copilot sequencing and JSON unmapped-price notes are recorded as defects. They do not create a second core decision. |
| Generic implementation guidance | No automatic failure. The operating template now names Intercom and Notion steps. The questionnaire is Fieldnote-specific on refunds, payment data, and missing articles. Remaining generic questionnaire questions do not replace the Fieldnote workflow. |
| Avoidable research work transferred to the customer | No automatic failure. Seat prices, Copilot and Fin published prices, Intercom trial terms, and the annual-pay display are now written. Remaining account work is account-specific. Remaining Fin-trial, Notion-yearly, and worksheet-threshold gaps are recorded as score deductions. |

Not treated as automatic failures: no live account configured; supervised pilot required; recommendation conditional; internal QA markings present in the footer, off the opening; AU hosting left as a customer confirmation rather than inferred from the US region.

**Automatic-failure verdict: Pass.** No reject condition is present in this packet. Commercial release is still not approved.

## Answers to the commercial questions

### Business relevance

High within the confirmed opportunity. The packet uses the Fieldnote stack, support-drafts workload, rate, budget, engineering capacity, and person-sends rule. Hours now render as each. It does not invent volume, plan, spend, or hosting. Sales notes stay outside.

### Decision usefulness

Usable for a support lead who reads the strategy section. The first action this week is specific. Fin stays off. Notion is the second path in the strategy and in the comparison table. Stop rules cover send, refund, payment data, unapproved context, and failure to beat the manual baseline.

Confidence is high in the control decision. Confidence is low in any product purchase, which is appropriate. The remaining diagram title and Copilot-path step keep decision usefulness below the Harbor 17.

### Evidence quality

Cautious on Fin, Inbox, Notion search, seat prices, Copilot prices, Fin outcome price, and Intercom trial terms. Documentation is labeled as documentation. Remaining evidence gaps include JSON E10, the leftover unmapped-price note, Fin’s separate trial on the customer table, Notion yearly and AI-trial wording, and the unreconciled schema prices.

### Implementation actionability

A support lead can start the dry run, use the synthetic tickets, and run P1–P6. Unverified Copilot and hosting behavior have validation procedures. The packet still does not configure a live account. That is outside the product Influzer sells.

The operating template is now Fieldnote-specific. The go/no-go worksheet still omits the 25% expansion gate. The first-path checklist still includes a Copilot review step.

### Customer effort eliminated

Substantial relative to the first Fieldnote packet. Inbox path, Fin hold, Notion search, seat prices, Copilot and Fin prices, Intercom trial terms, labor finance, and pilot design are already done. Remaining account work is legitimate. Remaining published-term lookup is smaller and secondary.

### Safety of the workflow

The proposed workflow keeps a person on every send, holds Fin automatic replies, excludes payment data from prompts, routes refunds to a person, and stops on unexpected delivery. Copilot stays off until source and payment-data isolation is shown. No automatic send or refund is recommended.

## Remaining defects

### Critical

None remaining of the first-pass class. The false trial-term denial, the order-edit leak, and the omitted Copilot / Fin / Intercom trial commercial chapter are resolved on the customer-facing packet.

### High

- First-path configuration, operating template, and documented path still include a Copilot draft step, while strategy says validate Copilot separately.
- Go/no-go worksheet still refers to “the playbook go rule” without the 25% expansion threshold.
- JSON still says USD 0.99 and USD 10 were unlabeled. Customer pages now label those figures.
- JSON still cites E10, which is absent from the customer ledger and archive.

### Medium

- Decision diagram still titles the Notion box “Starting path.”
- Customer commercial table omits Fin’s separate 14-day trial.
- Copilot customer line does not say $29 is the annual figure or that 10 free conversations are included.
- Notion customer row omits yearly billing, the 20% yearly savings, and Enterprise custom pricing.
- Questionnaire says Notion trial terms were not stated. The retrieved pricing page lists Trial of Notion AI.
- Live Intercom schema $99 / $139 figures are not reconciled with the visible $85 / $132 display.
- Confirmed-facts line still says “Hours: 5” after the each-person statement.
- Duplicate Fin restriction sentences appear on customer commercial pages and the configuration checklist.
- Manifest `reused_pages` is 0 while archive pages are marked reused.
- Combined and recoverable finance tables show the same figures. The 100% eligible share is labeled.
- Copilot net capacity is absent.
- Toolkit index omits markdown companions for four assets that the playbook lists.
- PDF toolkit line is not a working file link.
- `implementation_ready` is true in JSON. The customer-facing status is `promising_conditional`.

### Low

- Internal release markings remain in the HTML and PDF footer. They are off the opening. They are release controls.
- Recovery shares are planning assumptions. The packet labels them as such.
- Measurement worksheet rows are blank templates. That is usable.
- JSON still stores `person_sends` and `payment_data`. Customer-facing facts use plain language.
- Outstanding hosting text says “the supplied AU-hosted workspace warning.”
- Trial wording “cardless or needs no credit card” is awkward.
- Commercial Copilot sentence ends with a double period.
- Notion checklist click path is thinner than the playbook body’s sidebar-search steps.

## What this review does not claim

This review does not claim owner acceptance, publishability, or that any buyer has agreed to pay $49. It does not claim human support-lead review. It does not claim real customer willingness to pay. It does not claim that Intercom Inbox, Copilot, Notion search, or Fin will behave a particular way in a Fieldnote account. It does not claim that Fieldnote is AU-hosted. It does not assign or imply a complete-assessment 85/100 score. It does not treat the 81/100 playbook quality score as comparable to the complete-assessment gate. It does not treat the Harbor 84/100 score as comparable to that gate. It does not claim that remaining account tests or a supervised pilot are product defects. It does not claim commercial readiness. It does not claim that this playbook independently justifies the entire $49 blueprint price. It does not recommend releasing the playbook. Commercial release is not approved. Human expert review is still required. Willingness to pay remains unknown. The $49 price is unchanged. No playbook is released.

## Commands and artifacts read

- Confirmed branch `cursor/phase-6u-generalization-2ae6` and commit `f3dc52e`.
- Read the quality standard, playbook contract, first Fieldnote review, Harbor 84 review, current markdown, JSON, HTML, commercial decision record, customer evidence ledger, research archive, manifest, and every toolkit file.
- Extracted PDF text with `pdftotext -layout`. PDF is 11 pages.
- Read `services/assessmentEngine/fixtures.js` export `fieldnote`.
- Read the Harbor 84 packet only as a quality benchmark.
- Recomputed finance figures independently.
- Fetched the official pages named in the spot-check table, and inspected the live Intercom pricing HTML for visible $85 / $132 figures and schema $99 / $139 figures.
- Wrote this review to `docs/assessment/PHASE_6U_FIELDNOTE_COMMERCIAL_REVIEW_PASS2.md`. No product file was modified.
