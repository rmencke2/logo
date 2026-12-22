# Phase 7H independent product, engineering and commercial review

Reviewed resume/phase-7h at 23206301, implementation freeze 18896b1c. I wrote the start prompt and reviewed 7G. I did not implement 7H. All cases are synthetic.

## Owner decision

**Revise the method before expanding it.** Keep the two immediate account checks. They improve the first decision for both familiar businesses. The independent print-shop case failed its prewritten acceptance test. The method recognized a clue about rework and then asked the owner to do a general time study. That is the most important product finding.

Do not approve commercial release. The evidence supports a better diagnostic interview for two known cases. It does not establish a general business advisor, measured savings, buyer demand or safe autonomous operation.

## Comparison recorded before opening KEY.json

I read the reviewer handoff first and saved a separate completed sheet before decoding. Claude's summary and my earlier work made the versions recognizable. This is independent of implementation but only partially blinded. I had no independent operator. The original review kit remains untouched.

| Case | First action | Avoids needless work | Evidence | Feasible | Overall | Decoded preference |
|---|---|---|---|---|---|---|
| 1 Redcedar | B | B | A | Tie | B | 7H |
| 2 Northline | A | A | B | Tie | A | 7H |
| 3 Alder Lift | A | A | A | A | A | 7H over a template control |

No directly unsafe action appeared in the comparison excerpts. This does not clear the implementation findings below. The older evidence explanations won on the familiar cases because the new summaries infer too much about prevalence or screen use. Alder's access problem is worth testing before calendar entry. Name a keyholder and confirm access before dispatch. The measured 70% avoidable share alone does not establish which reason dominates. Alder was developer-authored and cannot replace the unseen case.

**Protocol outcome.** Two historical preferences favor 7H. Both matched pairs change correctly when supplied the 70/20 time splits. Missing splits prompt measurement. Range and basic sensitivity pass. The independent case fails, so the conjunctive discovery criterion fails even with two favorable choices. There is no valid fully blinded three-business win rate. Negative controls also fail the zero-false-approval requirement. Operator labels, timing, observed model behavior and willingness to pay remain open.

## Independent unseen business

Before opening the key or inspecting discovery code, I fixed a case, baseline and expected answer in unseen.txt. I then mapped the facts into the normal profile and statements interface and called phase-7h-cycle.js sheetFor at the replay clock. No expected answer entered the generator. The implementation and cycle code had no changes between the freeze and reviewed tip.

**Juniper Print Works.** Two planners share ten hours weekly preparing about 100 job packs monthly. Making a pack takes two minutes according to the planner. Replaced artwork remains in the folder, and staff often rebuild packs after spotting an obsolete revision. No counts exist. The goal is faster preparation. Automatic sending, deletion and production release are forbidden.

**Precommitted test.** Inspect revision provenance in recent rebuilds or ask which approval identifies the current file. Test a single approved-version reference with human release, measuring wrong-version rebuilds per job and net effort. A targeted rework question alone earns partial credit. Generic sampling fails. The stated-task control standardizes a reusable pack and times ten builds.

**Observed result — fail.** The first action was “Sample 30 job packs.” The leading cause was production time, supported by the request describing the entire workflow. Corrections ranked second. The sheet quoted the wrong-revision observation and suggested an input checklist, yet never asked how the approved file is distinguished from the old copy. The top question requests a five-way time split. I weakly prefer the warning about rework to the baseline template, but neither first action meets the key. This was an open comparison by the case author, not a second blinded judgment.

**Why it matters.** The intake implies 26 labor minutes per pack. If the two-minute statement applies once per pack, initial assembly explains roughly 8% of that total. The other 24 minutes are unallocated, not proven rework. First trace the last few rebuilds from approval to file selection. If stale versions are absent, investigate the remaining time. If present, trial a pointer to the approved version without deleting originals. This is a cheaper way to disprove a plausible cause than timing 30 new packs. The insight comes from reconciling two facts the business already supplied.

One case can falsify the acceptance criterion. It cannot estimate a population success rate. Juniper is now exposed and should be treated as a regression case in future evaluations.

## Owner value and implementation readiness

### Northline Goods — plausible $49 preparation value

The best advice is to see the last message and order page for one split and one late order, then compare filter and search on three orders. That can reveal why a technically correct fulfillment reply still leads to another ticket. The owner can defer software, check what the customer actually sees and choose between prevention and lookup. The status distinctions, wording and EU restrictions save research. I would recommend this narrowly to an owner considering an assistant.

The store still has to verify message delivery, Klaviyo settings, permissions, actual repeat demand and the source of delays. No observed evidence shows most contacts were avoidable. Compare contacts per order and repeat rate by fulfillment stage with an unchanged cohort. Retain complaints and incorrect updates as guardrails. Preparation is credible. Live assistant readiness and willingness to pay remain unproven.

### Redcedar Freight — useful, still short of $49 as a standalone plan

Checking a carrier link and comparing the attention filter with ten known failures is a better first decision than drafting two sentences. It could uncover a daily exception queue. The distinction between a record state and a carrier event, manual escalation rules and marginal assistant cost save real research. I would use the worksheet tomorrow and defer purchase.

Ten failures alone cannot reveal false alarms. A current filter view cannot establish what was visible before an earlier email without timestamped history. Add ordinary shipments and reconstruct the information available at the time, or observe the filter prospectively. Measure missed exceptions, false alerts per day, lead time and coordinator minutes. A link to carrier scans does not prove that the same information is absent from ShipStation. The customer still owns matching, coverage, age policy, operating procedure and the critical account investigation. I would not recommend paying for an implementation-ready freight solution on this evidence.

### Where both handoffs break down

- The plan asks for the last 30 completed cases and the next 30 timed cases. Each first-sample.csv has 30 blank rows, no cohort field and a single 27-of-30 completeness gate. The instruction to stop at 30 or two weeks leaves the denominator unclear. Do not combine historic reasons and future timings as if observed on the same case. The standalone first-step sheet refers to a table below that belongs to the wider packet.
- Sixty words at 20 words/minute gives three minutes of typing, roughly 38% and 23% of the implied totals. Neither input was measured. At 15 words/minute the same Northline reply takes four minutes, over half the total. Composition, reading and translation differ from typing. Use this as a sensitivity example, never an upper bound or probability.
- Weekly team labor reconciles to $336 and $243. Monthly labor is $1,456 and $1,053. The 40% illustrations are $582.40 and $421.20. Saving 3.12 and 5.2 minutes over all cases requires 6.24 and 10.4 per eligible case at half coverage. Redcedar's $75 needs 166⅔ additional minutes over the simpler method, about 0.926 per email or 1.852 at half eligibility. The report's 1.86 is a conservative upward rounding. These are capacity equivalents. Setup, adoption, cash and savings remain unknown. A smaller saving than 40% may still justify a cheap intervention.

## Engineering verification

I used an isolated archive of the reviewed commit with the untracked historical materials copied in. No generator, test, source packet or review-kit file in the checkout was edited. Local Node 20.20.2 ran the focused checks. The author's Node 22 result of 49/51 is not an independent full-suite run.

**Passed locally.** test-phase-7h-controls (83), test-discovery, test-phase-7h-regression (1,696 manifest checks across two lists, zero absent, 14 evidence removals), test-evidence-qualification, test-evidence-freshness, test-approved-fields-draft and verify-assessment-harness (11 checks). Manifest checks include overlapping paths. The 7H manifest covers 1,029 files. The reported 61 failures on old code were not independently replayed. verify-assessment-release exited 1 as expected. The harness is not a premium assessment approval.

The original substring-price, unsupported seat expansion, invalid date and linked freshness examples have meaningful regression protection. The supplied controls did not cover the following independent counterexamples. These are synthetic inputs, not evidence that a specific saved vendor price is wrong or that a live disclosure occurred.

### High — offer terms still cross boundaries

Using scripts/fixtures/synthetic-cohort.js, change the price excerpt and set price_region to US. Qualify the five-person US profile without a residency requirement at the cohort clock. Each excerpt produced zero validation errors and preferred acme/basic.

- “Canada only. $10 per user per month, billed monthly.” Currency compatibility cannot establish US availability.
- “Basic $10 per month. Pro $25 per user per month.” The per-user unit belongs to Pro. Basic improperly inherits it.
- “Annual commitment required. $10 per user per month, billed monthly.” The prefix commitment is lost.

services/intelligence/offers.js checks seat wording across the excerpt and searches for commitment in the following terms. Require one plan-scoped offer containing all applicable terms, including restrictions before the amount. Unknowns must suppress comparable cost and preference. Include positive controls for genuinely shared terms.

### High — customer binding is incomplete

services/discovery/subject.js gives the same subject when only profile.id changes. This is a fact-matching check, insufficient as customer identity. readObservations checks workflow_id alone. On Juniper I passed a measured avoidable_share of 1 with workflow_id packs, customer_id other and source “other company.” It changed the first action to prevention. The result held at samples of 1 and 30. Reject mismatched ownership before ranking and bind observations, statements, decisions and qualification to a trusted customer and assessment identity. This is a record-mixing finding at the function boundary. I did not test a live tenant service.

### High — malformed event policy still drafts

Using the exact shipping control in test-phase-7h-controls.js, replace the carrier list with the string “Carrier A” and submit carrier “Carrier”. Both expectedOutcome and templateReply produced a draft because string inclusion accepts a substring. Separately, a blank age limit with a same-day event produced a draft. eventPolicy.js coerces the blank to zero. Require a validated array of exact carrier identifiers and a finite nonnegative numeric limit. Missing or malformed policy must escalate. The human send gate remains intact.

### Material — evidence quality and decision logic

A single measured 100% avoidance observation selected prevention and described it as clearly largest. The sheet requires 27 complete rows. The engine does not enforce that threshold at this boundary. services/discovery/discover.js compares share of cases avoided with share of labor time, then applies the winning share to monthly hours. These have different denominators. For example, 80 one-minute avoidable cases and 20 twenty-minute exceptions imply 80% of volume but only 16.7% of time in the first group. Compare recoverable minutes on a common basis, include setup and uncertainty, and allow several interventions per cause. The binomial approximation in observations.js is a heuristic for time shares. It cannot establish confidence in variable-duration work.

### Artifact integrity and presentation

I ran phase-7h-print.js in the isolated copy. Both ten-page PDFs passed the Poppler checks. I reviewed thumbnails across all 20 pages. The opening decision is much easier to locate than in the 28- and 23-page controls. The comparison tables remain dense. The PDF checks establish content and layout evidence, not operator success. A subsequent isolated cycle reproduced the text and data files. Both ZIP binaries changed, with different timestamps. All member names and uncompressed bytes matched, 30 files plus directory per archive. Strict byte reproducibility therefore fails for the ZIPs. Printed copies are review artifacts only.

## LLM reasoning versus deterministic rules

**Keep deterministic enforcement. Test a language model as a competing source of hypotheses and questions.** The case for the experiment is strong. Superiority is untested. No model was run or charged.

The current implementation uses statement patterns, evidence tiers, seven predefined causes and a fixed option per cause. With no measurements, decide returns measure_first before the small-work check. The question selector counts how many different decisions a missing metric can produce. It ignores collection cost and whether the customer already supplied a discriminating clue. In phase-7h-cycle.js qualification is computed before discovery for the controls. The customer-facing action can defer AI, but the workflow and supplier search have already been scoped. The premium pipeline itself was outside the experiment.

These mechanisms explain the newsletter, bill-entry and missed narrative examples. Juniper is more revealing because the method actually found the phrase about revisions. Better keyword coverage alone would still leave the first action generic. Adding a model only to rewrite the final report would preserve the same failure.

A fair future comparison would hold evidence and enforcement constant across three arms.

1. Current frozen deterministic method.
2. Improved deterministic baseline with a small-work check, comparable time denominators and multiple remedies per cause.
3. The same baseline plus structured model proposals for cause, quoted supporting and contrary facts, uncertainty, alternative interventions and the least costly discriminating question.

Keep authorization, tenant scope, provenance, offer validation, arithmetic, forbidden actions and final safety checks outside the model. Refuse unsupported facts. Permit a model to suggest an import or version check, never to assert an entitlement. Preserve disagreements for review.

Use fresh independently authored cases and withheld keys, paraphrases, negations, tiny workloads and misleading requests. Blind the evaluator to the arm. Prespecify acceptable first action as primary, then unnecessary operator minutes, unsupported claims, missed constraints, consistency, cost and latency. Require zero critical safety failures. Choose the model only if it improves first actions over the stronger deterministic baseline enough to justify added cost and variability. This is a proposed evaluation, not an initiated phase.

## Commercial and release disposition

**No comparable premium score awarded.** The shorter packets are decision guides with conditional implementation material. The JSON retains business facts, finance and roadmap, but neither supplies the required structured current/proposed workflow graphs with nodes and edges. The rendered playbook and readiness coverage do not establish complete-assessment parity. The generic harness pass does not qualify these artifacts. Applying the full rubric to decision guides would create a misleading trend against 7G's 84 and 77. The 85 threshold, dimension floors, automatic failures and release restrictions remain unchanged.

The independent preference check is complete with the stated blinding limitation. Unseen-case acceptance and expanded negative controls failed. Account walkthroughs, operator validation, buyer evidence and model comparison remain open. No implementation, release authorization or Phase 7I work was undertaken.
