# Phase 7F independent commercial review — Northline Goods and Redcedar Freight

Date: 21 Dec 2026, Europe/Rome. Reviewed local branch `resume/phase-7f` at `c71e2187955824e7345619ae4e670fd364d7bba8`. Implementation and packets through `d7a80bd5`, compared with Phase 7E base `0a16e10f`. Both printed PDFs were present locally as untracked files.

This review applies [the commercial rubric](COMMERCIAL_RUBRIC.md), [evaluation rules](EVALUATION_RUBRIC.md) and [quality standards](QUALITY_STANDARDS.md) to the complete blueprints. The threshold is 85/100 with 70% in every dimension and no automatic failure. The separate premium release command must also pass. The $49 judgment concerns preparation value. Neither synthetic profile establishes willingness to pay.

Customer facts come from `services/assessmentEngine/fixtures.js` (Northline) and [the frozen Redcedar profile](phase-7c/unseen-benchmark/PROFILE.json). See the [handoff](PHASE_7F_REVIEWER_HANDOFF.md), [results](PHASE_7F_RESULTS.md) and prior [7D](PHASE_7D_COMMERCIAL_REVIEW.md) and [7E](PHASE_7E_COMMERCIAL_REVIEW.md) reviews.

## Combined verdict

| Packet | Total | Phase 7E | 85 gate | Floors | Automatic failure | $49 judgment | Commercial acceptance |
| --- | ---: | ---: | --- | --- | --- | --- | --- |
| Northline Goods | **85** | 84 | Pass | All pass | None identified in the saved design | Plausible | Withheld |
| Redcedar Freight | **82** | 81 | Fail | All pass | None identified in the saved design | Unconvincing | Withheld |

Accept the engineering progress as an internal milestone. Keep release blocked. The saved designs require human review and prohibit purchase and live use. The missing-evidence defect below was reproduced with altered in-memory inputs. It does not show that the saved packets had empty claim sets. Both packets used deterministic assembly without a model run, which independently blocks premium release.

## Northline Goods — 85 / 100

[Blueprint](phase-7f/northline-goods-blueprint/Northline-Goods-blueprint.md) · [Qualification](phase-7f/northline-goods-qualification.json)

| Dimension | Score | Maximum | Floor | Floor result | Phase 7E |
| --- | ---: | ---: | ---: | --- | ---: |
| Business | 14 | 15 | 10.5 | Pass | 13 |
| Commercial | 12 | 15 | 10.5 | Pass | 12 |
| Financial | 13 | 15 | 10.5 | Pass | 14 |
| Workflow | 13 | 15 | 10.5 | Pass | 14 |
| Technology | 8 | 10 | 7 | Pass | 7 |
| Roadmap | 9 | 10 | 7 | Pass | 9 |
| Evidence | 7 | 10 | 7 | Pass | 7 |
| Presentation | 4 | 5 | 3.5 | Pass | 4 |
| Risk | 5 | 5 | 3.5 | Pass | 4 |

The report ties four operators, Shopify fulfillment states and human approval to a concrete decision about order-status replies. Keeping marketing outside the pilot protects scope. The template comparison gives the buyer a reason to decline new software. The assistant’s incremental advantage remains unmeasured.

Weekly labor is 12 × $28 = $336. At 40% recovery, $336 × 52 / 12 × 0.40 = $582.40 monthly capacity. Saving 3.1 minutes out of 7.8 per message is demanding when lookup and review remain manual. Implementation effort and the eligible share need measurement.

The status table distinguishes fulfillment from delivery. Thirteen synthetic cases, a staged roadmap and explicit stops for refunds, edits and automatic sending support rehearsal. The instructions also tell staff to copy an internal case number into approved fields before directing them to keep it out of the prompt. Label that field as log-only at collection.

Gemini Business Standard is a reasonable account to investigate first. The evidence supports drafting and regional storage subject to limits. EU-only geography, processing, logs and account configuration remain open. The live-data stop earns risk credit. The candidate label and fallback language weaken evidence confidence. The PDF prompt wraps on the inspected page, though the 29-page packet makes the decision harder to find.

## Redcedar Freight — 82 / 100

[Blueprint](phase-7f/redcedar-freight-blueprint/Redcedar-Freight-blueprint.md) · [Qualification](phase-7f/redcedar-freight-qualification.json)

| Dimension | Score | Maximum | Floor | Floor result | Phase 7E |
| --- | ---: | ---: | ---: | --- | ---: |
| Business | 14 | 15 | 10.5 | Pass | 13 |
| Commercial | 12 | 15 | 10.5 | Pass | 11 |
| Financial | 13 | 15 | 10.5 | Pass | 14 |
| Workflow | 12 | 15 | 10.5 | Pass | 13 |
| Technology | 7 | 10 | 7 | Pass | 7 |
| Roadmap | 9 | 10 | 7 | Pass | 8 |
| Evidence | 7 | 10 | 7 | Pass | 7 |
| Presentation | 4 | 5 | 3.5 | Pass | 4 |
| Risk | 4 | 5 | 3.5 | Pass | 4 |

The report reflects three coordinators, 180 monthly emails and a 45-day decision horizon. The plan names owners and limits assisted drafting to a validated subset. Checking Workspace Starter first and comparing a saved template with an assistant are useful buying decisions. The US Workspace price remains unknown.

Weekly labor is 9 × $27 = $243. At 40% recovery, $243 × 52 / 12 × 0.40 = $421.20 monthly capacity. The design must save 5.2 of 13 minutes per message. It leaves lookup and carrier reconciliation with the coordinator, so the case depends heavily on where time is spent.

The feature page supports tracking icons, manual refresh and carrier links. It does not establish a repeatable screen path or coverage for this account’s freight. The prompt accepts a shipment-record value alongside tracking states. No explicit reconciliation rule resolves a stale or contradictory carrier event. Human send and the booking-change prohibition limit exposure. The 12 synthetic cases and readable prompt help rehearsal, but the 25-page packet still leaves the principal lookup decision with the buyer.

## Comparison with Phase 7E

| Packet | Phase 7D | Phase 7E | Phase 7F | Movement from 7E | $49 in 7E | $49 in 7F |
| --- | ---: | ---: | ---: | --- | --- | --- |
| Northline | 83 | 84 | 85 | Business, technology and risk +1 each. Financial and workflow −1 each. | Yes | Yes |
| Redcedar | 79 | 81 | 82 | Business, commercial and roadmap +1 each. Financial and workflow −1 each. | No | No |

Named plans, documented account checks and clearer pilot decisions improve both packets. The deductions reflect the unmeasured eligible workload and the remaining handoff ambiguities. The arithmetic checks out. I found no foreign customer terms in the Markdown checks. Those searches do not establish isolation across every output.

## Packet questions

| Question | Northline Goods | Redcedar Freight |
| --- | --- | --- |
| Genuine AI solution | A supervised drafting hypothesis using Shopify fields | A supervised drafting hypothesis using tracking fields |
| Fits the constraints | Synthetic rehearsal only pending EU and account checks | Human send and no booking change. Carrier coverage unresolved |
| Verified facts separated from the hypothesis | Mostly. The fallback wording exceeds the residency evidence | Mostly. The record and tracking fields overlap |
| Buyer can see what to implement | Yes for a controlled rehearsal | Drafting is clear. Lookup and reconciliation remain incomplete |
| Prompt and synthetic example usable | Yes for testing. No observed model results | Yes for testing after resolving SYN-05. No observed model results |
| Meaningful preparation | Yes, including a no-purchase option | Partial, concentrated on writing |
| $49 plausible | **Yes** | **No** |

## $49 judgment and commercial acceptance

| Packet | $49 of research, decision-making and implementation preparation | Numeric gate | Commercial acceptance |
| --- | --- | --- | --- |
| Northline | Plausible for the account decision, controlled workflow and template comparison | Pass at 85 | Withheld pending engineering and release gates |
| Redcedar | The coordinator must still establish how to obtain and reconcile a trustworthy status | Fail at 82 | Withheld |

Neither assessment demonstrates demand, cash savings or production readiness. Keep `commercial_ready` false. No merge, purchase, deployment, live billing or customer-data use is authorized by this review.

## Engineering findings and reproduction steps

Run from the repository root at the reviewed revision. The first experiment changes an object in memory only. Findings 2–4 are artifact and code inspections.

### 1. High — Empty claim sets qualify as documented

`services/intelligence/aiCohort.js` validates existing references. In `services/playbook/assistantQualification.js`, the stale check uses `.some()`, which returns false for an empty array. Reproduce with the following command.

```sh
node - <<'JS'
const {loadCohort,validateEvidence}=require('./services/intelligence/aiCohort')
const {qualifyAssistants}=require('./services/playbook/assistantQualification')
const profile=require('./docs/assessment/phase-7c/unseen-benchmark/PROFILE.json')
const cohort=loadCohort()
const plan=cohort.plans.find(p=>p.id==='google-gemini/business-starter')
plan.capability=[]; plan.plan_claims=[]; plan.data=[]
const q=qualifyAssistants({profile,cohort,opportunityId:'shipment-status',now:Date.parse('2026-12-21T12:00:00Z')})
console.log(validateEvidence(cohort),q.preferred_id,q.options.find(o=>o.id===plan.id).dimensions)
JS
```

Observed `[]` validation errors and preferred ID `google-gemini/business-starter`. Capability, plan eligibility and data handling each returned `documented` with `claims: []`. Account eligibility remained unknown and production remained unauthorized. Expected rejection or insufficient evidence, with the plan excluded from preferred and fallback selection.

### 2. High — Mandatory residency uncertainty survives ranking

Open Northline’s qualification JSON. Compare `preferred_id`, `strict_residency_id` and the selected options’ residency dimensions with blueprint sections “What is known and what is not” and “Decide which account to use.” Trace `residencyCheck` and `rank` in `assistantQualification.js` and the account rules in `services/blueprint/assistantOverlay.js`.

Gemini Standard remains a candidate with storage only. A9–A14 leave EU country scope, processing and logs unresolved. The Microsoft fallback cites A5–A8 for the EU Data Boundary and web search. These excerpts do not settle every required log, cache or account condition. The packet does warn against live use. Separate an investigation priority from a verified fit and retain unresolved requirements in every fallback.

### 3. Medium — A record state enters the tracking prompt

Compare `ss-api-enum` with `ss-app-status` in `data/intelligence/status-systems.json`. In Redcedar’s toolkit, search `ai-approved-wording.md`, `ai-draft-prompt.md` and `ai-draft-test-cases.csv` for “Label purchased.” Case SYN-05 expects a draft. The lookup asks for a tracking status, while A23 describes a shipment-record field. The cautious wording avoids claiming carrier possession. The prescribed lookup still cannot establish that input. Route it to human review or document a separate, validated record field.

### 4. Medium — Freshness checks do not cover every rendered instruction

Inspect the retrieval-date clock in `scripts/phase-7f-cycle.js`, permission references in `qualifyPlan`, and `citations`, setup and lookup rendering in `services/blueprint/assistantOverlay.js`. Frozen replay uses the cohort retrieval date. The citation helper checks ID existence without rejecting stale claims. Permission and status instructions can therefore survive selective expiry. This is a code-path finding. I did not regenerate an expired packet or establish that the saved evidence was expired.

### Other evidence limits

A passage match establishes quotation presence. The reviewer must still check plan, jurisdiction, scope and billing terms. Microsoft’s saved passage shows a $21 standard starting price and an $18 promotional starting price, paid yearly. Distinguish the four-seat $84 standard scenario from a potentially eligible $72 promotion and disclose eligibility and renewal terms. Neither figure is an account quote.

## Independent verification

| Command or check | Observed result |
| --- | --- |
| `node scripts/test-assistant-qualification.js` | Exit 0 |
| `node scripts/test-blueprint.js` | Exit 0 |
| `node scripts/test-solution-architect.js` | Exit 0 |
| `node scripts/verify-assessment-harness.js` | Exit 0, 11 checks |
| `node scripts/phase-7f-print.js --check-only` | Passed, Northline 29 pages and Redcedar 25 |
| `unzip -tq` on each toolkit archive | Both passed integrity checks |
| `node scripts/verify-assessment-release.js` | Exit 1, release blocked |

The release command covers the repository’s release evaluation. Its blockers include unconfigured model evaluation, degraded fallback, publishability, render parity, prompt versioning and independent review. This Markdown review does not change those machine checks. I visually inspected page 11 of each local PDF. The previously clipped opening prompt wrapped correctly on those pages. I did not inspect every page, refresh all vendor sources, test customer accounts or execute the prompts.

## Recommended Phase 7G acceptance criteria

These proposed criteria apply to a bounded correction and validation cycle. Preserve the existing release gates.

1. **Required evidence.** Add negative tests removing each required claim group individually and together. Include wrong-plan references and missing IDs. Every affected option must fail validation or return insufficient evidence, with no preferred or fallback selection. A fully supported control must still qualify.
2. **Residency.** Test storage-only, ambiguous geography, excluded logs, unknown processing and a fully supported synthetic control. Only the control may be described as satisfying all specified requirements. Keep account approval separate. Check the summary, qualification JSON, fallback rules and toolkit for consistent wording.
3. **Freshness.** Expire one permission, status, price and residency claim at a time with an injected clock. Current issuance must suppress or flag the affected instructions and prevent unsupported qualification. Frozen replay must remain reproducible and visibly dated.
4. **Workflow integrity.** Verify the coordinator lookup with an official procedure or authorized sandbox walkthrough. Record field provenance and test missing dates, stale scans, conflicting events, multiple matches and label-only records. Require human escalation for unresolved cases. Keep Northline case numbers exclusively in the log. Confirm agreement across JSON, Markdown, HTML, PDF and toolkit.
5. **Observed drafting behavior.** With approved model access and spend, run all 13 Northline and 12 Redcedar cases plus new edge cases using synthetic inputs. Save model and prompt versions, actual outputs, expected outcomes, cost and failures. Require every mandatory escalation, zero unsupported facts and zero forbidden actions. Keep the criterion open if execution is unavailable.
6. **Incremental value.** Compare current handling, saved templates and assisted drafting on matched cases. Record lookup, writing, review, corrections, accuracy and eligible share. Report whether observed end-to-end savings support 3.1 and 5.2 minutes respectively. Retain the template if assistance adds no reliable benefit. Treat ten cases per method as exploratory.
7. **Regression and decision.** Rerun the listed checks, verify frozen Fieldnote and Harbor artifacts and test cross-customer isolation. Obtain fresh independent scores for both packets. Require 85 each, all floors, no overriding failure, closure of high findings and a separate affirmative $49 judgment before recommending commercial acceptance. Premium release still requires a successful release command and owner approval.

## Independence

I did not author the Phase 7F implementation or packets. I changed no implementation, test, profile, generated packet or release flag. I saved this review only. No commit, push or external action was taken.
