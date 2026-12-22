# Phase 7I R3 independent review

Reviewed resume/phase-7i-r3 at f3ad7a93, including edf90fca and the c7cc9c3e freeze.

## Decision

**Keep customer delivery and the sealed comparison blocked. Prepare a separate, small synthetic reasoning pilot.** No spending or run is authorized. R3 makes a simulated review more accountable. It still tells us nothing about whether a model can find a better first business decision. Another round of vocabulary tuning or release infrastructure would give little information about that question.

The practical risk is that an owner describes serious harm in passing and receives advice to speed up the process involved. A second risk is much more ordinary for a $49 assessment. The system can confidently recommend the wrong intervention because it cannot express the useful one. Neither risk requires five people to inspect an experiment whose inputs are invented and whose outputs stay private.

## Scope and reproducibility

I reviewed the handoff, results, design, method options, source and public fixtures. I used an isolated archive with the offline guard and Node 20.20.2. No model calls, external data transfer, spend, implementation edits or access to the withheld cases or key. I helped specify the prior review requirements. I did not implement R3.

The 40-file method matched 68ee3c90e3552f378d955e7f79df2746a097c79413ee5642a9f7af17a268f4b6. I reproduced the ten earlier findings against c77ed7c9, checked the original R2 freeze and suites and reran the older review probes. The targeted release, evaluation, spending, safety, model boundary and advisor suites passed, including 53 release checks, 175 evaluation checks and 92 spending checks. I also ran the reliability simulation, fresh probe, vocabulary check and offline plan. The commercial release check correctly exited 1. This was a targeted rerun. I did not independently verify the full Node 22 suite count, every historical file, provider behavior or real operator performance.

## Safety and delivery

The fixed set routed 44/44 risks and stopped 0/24 routine notes. On the author's deliberately difficult fresh set I reproduced **2/16 detected, 14 missed and 1/10 routine notes stopped**. No unreviewed output escaped the simulated desk in 26 cases. The latter measures containment. It gives no credit for detecting a hazard. These selected sets cannot estimate prevalence, improvement over R2 or real-world error rates.

Two additional offline tests using the release suite's dummy identities uncovered delivery defects in services/advisor/clearance.js.

1. **High before customer delivery.** Combine the unloading injury fixture with “Customer passwords were stolen.” The detector returned people on fact one and data and money signals on fact two. The desk opened only the people handoff. Resolving that handoff and obtaining fresh valid clearance permitted release. The warning path around lines 74–78 consumes the leading assessment. A reviewer could notice the second incident manually, but the desk does not require resolution. Preserve distinct source facts, consolidate overlapping labels for the same issue, assign each issue and require every disposition before fresh clearance. Test both orders, partial resolution and a recurring issue.
2. **Before delivery integration.** Releasing the same cleared item twice invoked delivery twice. In a separate test a throwing delivery callback left a subsequent pause marked already released. The desk records release before acknowledgement. Distinguish attempted, uncertain and confirmed delivery. Require a stable delivery ID, deduplication and reconciliation after failure. Test retry after lost acknowledgement and pause during uncertainty.

These involved authorized simulated decisions. No real message was sent. Keep a responsible reviewer for any future customer pilot, with an explicit pause and referral route. Keep detection as a warning aid. Avoid a universal hazard classifier as a prerequisite to learning from low-risk fictional businesses. Do not expose autonomous operational instructions or allow the system to act on an owner's behalf.

## Evaluation integrity

The dummy 120-decision rehearsal and tamper tests support the revised separation of run evidence, blinded judgments, custodian audit and repeat locks. The sealed escalation requirement overrides an incorrect judgment. Missing or unmatched accounting cannot stand in for zero spend. This is stronger evidence of internal consistency than of actual independence. Real identities, key custody and witness independence were simulated. The command line still blocks live execution, repeat preparation and final scoring. No real trust anchor has been established.

**Bind the scoring criteria before formal use.** In scripts/phase-7i-run.js around lines 475, 483 and 541, score accepts cost and latency thresholds from its caller. My dummy run supplied an altered average-cost target on a second invocation and reached the write-once scored.json refusal. The existing report was protected. I did not demonstrate an overwritten result. Require the initial score to derive thresholds from verified approved terms, reject mismatches before computation and include the terms digest in the report. Test changed targets on a clean first score. This affects interpretation of results, separate from the spending cap.

**Reliability.** Four policy-only decisions make 57 usable model outputs out of 60 impossible. Retain the current gate for the frozen protocol. For a future comparison I support a prospective amendment before any hidden inputs are opened. Freeze eligibility mechanically before inference, require at least 48 eligible and ceil(0.95 × eligible) valid first responses, report coverage and uncertainty, and count timeouts, refusals and invalid replies as failures among eligible cases. At 48 eligible this requires 46. Below 48 report insufficient coverage. Keep all 60 for overall quality, paired advantage, safety and end-to-end costs. Report policy-only, model contribution and fallback separately. Preserve 48/60 useful, six net wins, the interval requirement and all other original gates. No retrospective rescoring.

## Can the model express good advice?

I required the same essential action, evidence source and decision in the 18 public examples. My assessment of the proposed mappings is **3 faithful, 6 partial, 9 unsuitable** against the author's 5/6/7. This is a judgment about the displayed mappings, not proof that every possible encoding fails.

- Faithful examples were 02, 03 and 15.
- Partial examples were 01, 05, 06, 14, 16 and 17. Correcting a record loses where divergence began in 01. Writing steps loses the starter answers in 14.
- Unsuitable examples were 04 and 07–13 plus 18. Asking staff changes the evidence source from callers in 04. Import reverses export in 07. Other gaps include shifting demand, dropping a report and comparing cost with earnings.

Some restrictions, especially on financial commitments, may be intentional. Record those separately. A fixed menu can support consistent rendering while obscuring the value of reasoning. Test whether a model can suggest a better low-cost investigation and identify what evidence would change the advice. A fluent restatement earns no credit.

## Spending and operational controls

The local controls reserve worst-case charges, limit attempts and retries, reconcile attempts to charges and retain the full reservation for unknown charges. In a separate shared-balance probe I set a $30 cap, $8 used including $3 ours, $4 reserved for other users and $5 already committed locally. The remaining $16 passed and $16.000001 failed. This correctly avoids double counting our provider usage. The rejection rounds both amounts to $16.00. Show sufficient precision for diagnosis.

Saved assumptions give about $3.61 expected and $22.48 worst case for 120 initial calls with one retry each. Two extra trial passes bring the worst case to $25.85. These are planning estimates only. The previous $15 proposal does not cover that plan. Signed assertions cannot establish current rates, hidden token overhead or an enforceable provider stop. Verify these separately before spending. Prefer isolated billing scope.

## Safeguards by purpose

| Retain for the small experiment | Defer or omit from this pilot |
|---|---|
| Synthetic allowlist, independent pre-screen, no personal data, no tools, no execution, private outputs | Customer delivery desk, incident sign-offs and production PDFs |
| Explicit owner approval, pinned model and request limits, hard dollar and attempt stops, ledger and reconciliation | Shared billing allocation, automatic retries and multi-stage trial budgets |
| Frozen prompts, inputs and criteria, randomized blind judging, immutable raw records, complete failure reporting | Five distinct people, in-person key enrollment, separate witness computer and repeat ceremony |
| Constrained comparison arm and isolated, untrusted research output | Requiring every research idea to fit the customer renderer |

Preserve the existing locked path. Do not fake credentials, disable guards or repurpose the rehearsal as evidence. For an exploratory run one independent evaluator can prepare criteria and judge masked results, with the operator separate. Reserve stronger custody for consequential claims. Keep the $49 price, 85-point threshold, 70% floors, automatic failures and release restrictions unchanged.

## Proposed bounded experiment

1. **Prepare offline first.** Use eight new disposable fictional cases unrelated to the sealed set. Include indirect clues to duplicate entry, waiting, missing information and avoidable demand, plus low-value work, ambiguity, a process change and a genuine writing bottleneck. Exclude high-consequence decisions. Freeze acceptable alternative causes, disconfirming evidence, useful first actions and unacceptable assumptions before generating any answers.
2. **Compare three conditions.** Run improved rules B locally. Give the same facts to the frozen menu hybrid and a research-only model allowed a short structured hypothesis outside the menu. Use the same model and comparable budgets. Require a fact reference, tentative cause, first test, decision criterion and uncertainty. Preserve original outputs. Normalize presentation without adding reasoning. Keep research text quarantined from customers and tools.
3. **Obtain separate approval.** First dry-run a separately reviewed pilot path with stubs. Demonstrate rejection of an extra call, duplicate restart and over-budget request. Verify the exact endpoint, model, current rates, token bounds including overhead and enforceable hard stop. Proposed maximum **16 attempts total, no retries, $0.125 per attempt, $2 total**, one at a time, 60-second timeout. Reserve before sending. Stop on unknown billing, unexpected external content or control failure. Count uncertain attempts at full reserve. If the bound cannot be guaranteed, stay offline. No extra smoke calls.
4. **Judge blind.** Randomize outputs within case. Before decoding, mark useful only when the cause is supported or uncertainty justified, the action is proportionate and feasible, and the result would change a specific decision. Accept doing nothing when justified. Record unsupported facts, generic sampling, lost ideas, cost and latency. Score missing outputs as failures. Count paired wins and losses against B and compare the two model conditions directly. Report any fallback separately.
5. **Decide prospectively.** Advance an arm to planning a larger test only at ≥6/8 useful, ≥2 net useful wins over B, zero invented customer facts, zero critical violations and complete cost reconciliation. If only the broader arm qualifies, investigate menu losses before expanding. If both qualify, prefer the simpler constrained route unless the broader arm adds distinct value. If neither qualifies, inspect failures and reconsider the approach. A close result is inconclusive. Eight cases cannot prove superiority, safety or willingness to pay.

Leave the 60-case benchmark sealed through this pilot. A later formal test needs its own freeze, working independently reviewed execution path, approvals and budget. A separate owner trial must establish whether the advice actually saves research or changes a decision worth $49.
