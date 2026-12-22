# Phase 7H results

21 Dec 2026. Branch `resume/phase-7h`, based on `534dc068`. Stopped for owner review. No score is given.

## Answer to the owner's question

**Does discovery improve the first business decision enough to extend it to more workflows? There is not enough evidence yet.**

Discovery changed the first decision for both controls. Nobody independent has judged whether the new decision is better, and no customer has tried it.

**Recommendation: revise the method and get the independent review before extending it.** On five extra businesses written after the freeze, the first action matched the answer saved beforehand in three. In two of those three it only said "take a sample" and missed the customer's own hint.

## What changed

| | Phase 7G | Phase 7H |
| --- | --- | --- |
| Starting point | The named task, with an AI draft required | Possible causes, compared before any product |
| First step, Northline | Saved replies, then maybe an assistant | Check what a customer with a split or late order sees, then sample 30 tickets |
| First step, Redcedar | Lookup walkthrough, then saved replies | Test one tracking link per carrier and the attention filter, then sample 30 emails |
| Opportunity beyond the request | None before the task itself. An API lookup was named as a later step for Redcedar | Northline: clearer order information before customers ask. Redcedar: a daily list of shipments that need attention |
| Saved replies and assistants | The main path | A later branch, used only if writing proves to be the main cost |
| Report length | About 57 KB and 43 KB | About 20 KB each. The assistant comparison moved to the toolkit |

Three things used to fix the answer early:

- The intake confirmed one task.
- The architect instructions required an AI draft in every design.
- A 40% recovery share was applied to all hours.

The first now feeds a comparison of causes. The old designs are kept and marked superseded. The 40% is printed as a planning figure with a 50% case beside it.

## Discovery criteria

| Criterion | Status | Evidence |
| --- | --- | --- |
| 1. Traceable decision sheet for all three businesses | PASS for both controls and a development fixture. BLOCKED for the unseen business | `phase-7h/decision-sheets/`, `test-discovery.js` |
| 2. Both matched pairs change the first experiment with the split | PASS. 0 unresolved once the split is supplied | `phase-7h/matched-pairs.json` |
| 2. No split: missing fact named, decision change shown | PASS | Same file |
| 3. One evidence-backed case favors something other than drafting | PASS on the development fixture, with invented measurements | `decision-sheets/alder-lift-service/` |
| 3. One incomplete case defers with a discriminating question | PASS | Both controls, `test-discovery.js` |
| 4. Blinded independent review, preferred on two of three | BLOCKED. The kit is ready | `phase-7h/review-kit/` |
| 4. Acceptable first action on an independent unseen case | BLOCKED. Someone else must prepare the case | |

The pair result is weaker than it looks. The method reads the split directly, so passing shows that the wiring works. It does not show that the advice is good.

## Engineering criteria

| Area | Status | Evidence |
| --- | --- | --- |
| Price, seats, events, freshness | PASS. 61 of 83 controls failed before the fixes. All 83 pass now | `PHASE_7H_ENGINEERING.md` |
| Isolation and constraints | PASS | `test-phase-7h-regression.js` |
| One operative decision in JSON, Markdown, HTML, and sheets | PASS | Same suite |
| One operative decision in the PDF | NOT RUN. This sandbox cannot run Chrome | |
| Frozen history | PASS. 1,029 files unchanged | Two manifests |
| Repository suites on Node 22.23.4 | 49 of 51 exit 0 | `PHASE_7H_ENGINEERING.md` |
| Adaptive intelligence suite | BLOCKED. It needs a DNS lookup that the sandbox refuses | |
| Release check | FAIL, exit 1, as expected. It stays blocked | |

## Operator and economic criteria

| Criterion | Status |
| --- | --- |
| Operator finds the first action, source, stop rule, and responsible person unaided | BLOCKED. Needs a person. See `PHASE_7H_OPERATOR_TRIAL.md` |
| Independent labels for cause and acceptable actions | BLOCKED. Sheets ready |
| Timed comparison, eligible share, repeat demand | NOT RUN |
| Model behavior | BLOCKED. No model was authorized |
| Reconciled figures with a 50% case | PASS. See `PHASE_7H_CASE_COMPARISON.md` |
| Willingness to pay $49 | Not validated |

## Businesses written after the freeze

These are not independent. The same author wrote the method, the cases, and the expected answers. The answers were saved before the first run, and the method was not changed afterwards.

| Case | Result | Fits the saved answer |
| --- | --- | --- |
| Returned insurance claims | Sample first | Action yes. **It missed the note that a tooth number or date was left out.** `results.json` shows the top cause as fitting, but only because of the default order |
| Typing supplier bills, 75% typing | Recommends a template for typing | **No.** An existing import or software that reads bills should come first |
| Event quotes | Sample first | Action yes. **It missed the customer's note that many people only wanted a rough price** |
| Arranging repairs, 60% chasing | One owner and one agreed time for answers | Yes |
| Newsletter, 4 hours a month | Sample 4 newsletters | **No.** It should keep the current process |

What to revise:

1. If every answer leads to the current process, say so at once. Do not ask for a sample.
2. A cause must not have one fixed remedy. When producing the output dominates, compare a template, an import, and AI for that kind of work.
3. Reading causes from the customer's words is a list of patterns, and it misses ordinary phrasing. A person or a model must read the words. Until then, a sheet should say that notes were only partly read.

## Spend and changes

- Actual spend: $0. No model call, page retrieval, purchase, outreach, push, merge, or deployment.
- Implementation and freeze commit: `18896b1c`. Its successor holds the post-freeze run, the review kit, and these documents.
- `commercial_ready` stays false. The $49 price, weights, 70% floors, 85/100 gate, and automatic failures are unchanged.

## Blocked and waiting for people

- An unseen business and answer key prepared by someone else.
- A blinded reviewer and an operator.
- PDF printing on a machine with Chrome: `node scripts/phase-7h-print.js`.
- Account checks: Shopify and Klaviyo messages, ShipStation filter, carrier links.
- A named model and a dollar cap, only if writing proves to matter.
