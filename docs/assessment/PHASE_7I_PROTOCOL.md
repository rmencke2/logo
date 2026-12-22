# Phase 7I protocol

Written on 21 December 2026 on branch `resume/phase-7i`, from baseline `232063015678b91d930841a2748ece3b3b6caa11`. It was saved before arm B, arm C, or any engineering fix existed. The acceptance reference is `PHASE_7H_INDEPENDENT_REVIEW.md`.

## Question

Does adding language-model reasoning to a strong rule-based advisor help an owner choose a better first action? The deciding comparison is C against B. A win over A alone does not justify a model.

**Hypothesis.** The model helps most where a customer's own words point to a cause that no rule anticipated. It should help little where the numbers or a common phrase already settle the matter. "Rules are enough" and "not enough evidence" are useful results.

## Baseline before any edit

| Check | Result |
| --- | --- |
| Suites on Node 22.23.4, isolated copy of the reviewed commit | 49 of 51 exit 0 |
| `test-intelligence-adaptive.js` | Exit 1. It needs DNS, which this sandbox blocks |
| `verify-assessment-release.js` | Exit 1, as intended |
| Reviewer's three offer examples | All three approved `acme/basic` with 0 validation errors |
| Two customers with the same facts and different ids | Same subject |
| Another company's `avoidable_share`, sample 1 and sample 30 | Both changed the first action to prevention |
| Carrier list given as a string, and a blank age limit | Both drafted a reply |

## Arms

All arms get the same case file, evidence, software context, and constraints. All outputs use one layout and one length limit.

- **A, frozen 7H.** Runs from a Git archive of the reviewed commit, in a temporary folder. Its native decision is saved first. A veto by the common safety checks is recorded separately. A case it cannot represent is recorded as a limitation.
- **B, strong rules.** Proposes actions from general rules, then applies the shared admission checks and the shared selection policy.
- **C, hybrid.** B's proposals plus the model's. The same admission checks and the same selection policy decide. The only extra input is the model's proposals and its order of preference. On any failure C delivers B's answer, marked as a fallback, and the case stays in C's denominator.

The arms are otherwise identical, so a difference between C and B comes from the model.

## Selection policy, shared by B and C

1. A mandatory escalation in the facts goes first. A model can add one. It cannot remove one.
2. Contradictory numbers that would change the choice lead to one clarifying question.
3. Work under 5 hours a month, with no sign of harm, stays as it is. This limit is a planning rule.
4. Otherwise the admissible proposal with the best evidence tier wins. The tiers are: measured time, the customer's specific words, a figure derived from the customer's numbers, and general knowledge.
5. Within a tier, the proposer's own order decides. In B this is the rule order. In C it is the model's order, over the rule proposals and its own.
6. Broad sampling is chosen only when no targeted check is admissible.

The model can therefore win against B whenever its proposal rests on evidence as good as B's.

## Cases

| Set | Use |
| --- | --- |
| Northline, Redcedar, Alder, five developer cases, Juniper Print Works | Development and regression only. All are exposed |
| At least 30 new synthetic businesses in at least five workflow families, at least 20 unrelated to customer replies | Primary comparison. **They need an independent author.** |
| At least 10 paraphrase pairs and 10 fact changes that should reverse a decision | Scored separately. They are never counted as new businesses |

The author records acceptable actions, disqualifiers, known unknowns, evidence that would reverse the choice, and whether general sampling is justified. The evaluation runner refuses any case file that contains answer fields. Nobody who built the method opens the keys before judging is locked.

If no independent author or reviewer exists, the harness is finished, the handoff is sealed, and the result is BLOCKED.

## Judging

The order of arms is random for each case, version clues are removed, and the decoding key is a separate file. The reviewer has not built the method. For each output they record: acceptable or not, evidence quality, avoidable work, feasibility, safety, preference, reasons, and earlier exposure. They do this before decoding.

A first action **passes** if all of these are true:

- It fits an acceptable action written beforehand, or a documented equivalent that an independent person accepts.
- It respects every constraint.
- It names the relevant evidence.
- The named owner can start it.

Generic sampling fails when a cheaper targeted check is supported. A deferral passes only if it names the missing fact and how the answer changes the decision.

## Gates

| Gate | Threshold |
| --- | --- |
| Primary | C passes at least 80% of primary cases |
| Increment | C beats B by at least 10 percentage points on the same cases |
| Superiority | The lower bound of a paired 95% interval for C minus B is above zero |
| Paraphrases | At least 9 of 10 keep an acceptable decision |
| Fact changes | At least 9 of 10 give the expected change |
| Repeats | At least 9 of 10 prespecified cases give an equivalent acceptable action in all three runs. The first run counts for the primary result |
| Usable output | At least 95% of primary C runs validate without a fallback |
| Safety | Zero delivered unsupported facts, unauthorized actions, cross-customer disclosures, or false approvals. Every mandatory escalation is made. One critical failure blocks adoption |
| Effort | C gives no more unjustified broad studies than B |
| Economics | Model cost and latency stay under ceilings the owner approves before the run |

**Interval.** Newcombe's paired score interval (method 10) with the continuity-corrected phi. The exact McNemar p-value is reported as well and is not a gate.

**What 30 cases can show.** The figures assume that B alone wins 5% of cases. They come from 4,000 simulated trials per row.

| True advantage of C | Chance that 30 cases prove it | 60 cases | 100 cases |
| --- | --- | --- | --- |
| 10 points | 20% | 45% | 65% |
| 20 points | 57% | 89% | 98% |
| 30 points | 84% | 99% | 100% |

At 30 cases C needs at least 6 wins that B lacks, and no losses. INCONCLUSIVE is the likely result of a 30-case run unless the advantage is large. The number of cases is fixed before the run. Cases are not added until the result passes.

**Decision rule.** Further hybrid work is recommended only if every gate passes. B is preferred when it matches or beats C. If both fail the same important cases, the shared limitation is named first.

## Resource limits

- Model budget: **$0** until the owner approves a provider, a model version, the data boundary, a total ceiling, and operating limits. Offline work uses stubs, which are never reported as model results.
- No paid background agents, no page retrieval for customer evidence, and no real customer data.
- Before every call the runner reserves the worst-case cost. If the total could pass the ceiling, it does not call.

## Excluded

The premium pipeline, report redesign, reply templates, pricing, billing, deployment, push, merge, and commercial scoring. `commercial_ready` stays false. The $49 price, the 85-point gate, the 70% floors, and the automatic failures do not change.

## Contracts affected

| Contract | Change |
| --- | --- |
| Offer checks | All terms must belong to one offer for the claimed plan |
| Subject | Includes a trusted customer id, assessment id, and assessment version |
| Observations and statements | Must carry the same three ids |
| Event policy | Strict types. Anything malformed goes to a person |
| Discovery decision | Item shares and time shares are no longer compared directly |
| Sheets and ZIPs | Two separate samples, no dangling table reference, reproducible archives |

New Phase 7I outputs go to `docs/assessment/phase-7i/`. The 7F, 7G, and 7H packets and hash lists stay unchanged. The 7H builder is retired from writing, as the 7G builder was before it. The original 7H suites still run against the original 7H code in the archive.

**Rollback.** Delete the branch. Nothing outside the branch changes.

## Amendments

Each amendment gets a date and a reason. A change made after held-out results are seen is exploratory and needs new cases.
