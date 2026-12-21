# Phase 7H experiment protocol

Written on 21 Dec 2026, before any generator change, on branch `resume/phase-7h` at baseline `534dc0684c4ef8c7d34d389b9a5c965a6f9cce4b`.

## Question

Does looking for the cause of the work before choosing a tool change the first business decision, and is the new decision better?

## Hypotheses

1. The current generator fixes the answer early. It takes one named task and requires an AI draft, so it can only vary the supplier.
2. A comparison of causes, using the customer's own numbers, changes the first action when the cause changes.
3. When the cause is unknown, naming the one fact that separates the options is more useful than recommending a tool.

Any of these may turn out false. "Keep the current process" and "not enough evidence" are valid results.

## Method

A deterministic discovery step runs before any product selection. It reads the profile and any recorded observations. It never reads a customer name.

- **Pools.** Active time splits into finding facts, producing the output, checking, correcting, and coordinating. Two more figures cut across that split: the share of items that need not have arisen, and the share of time spent on exceptions. Pools overlap, so they are compared and never added.
- **Choice.** Measured pools are compared. The largest one that is clear of sampling error gets the first experiment. An unmeasured pool cannot win. It becomes the reversal condition instead.
- **Question.** The step is run again with each missing fact set to low, middle, and high values. The fact that leads to the most different first actions is the question to ask.
- **Evidence order.** Measured, then stated by the customer, then inferred. An inference can order the possible causes. It cannot choose an option.

**Alternative considered.** A language model could propose causes from free text and would cope better with unusual wording. It needs model spend, which is not authorized, and it cannot be tested offline. The deterministic step is judged by the same acceptance rules.

## Cases

| Case | Role | Label |
| --- | --- | --- |
| Northline, Redcedar | Frozen controls, original facts only | Existing synthetic profiles |
| Time-split variations of each | Matched pairs: writing-heavy, lookup-heavy, no split | Synthetic. Never presented as the customer's figures |
| A business with no reply workflow | Development | Written by the implementer. **Not** an unseen case |
| Further businesses, written after the code is frozen | Check for obvious failure | Written by the implementer after the freeze commit. **Not** independent |
| Independent unseen business and answer key | Generalization | BLOCKED until someone else prepares it |

The matched pairs differ only in finding (20% or 70%) and producing (70% or 20%). Checking stays at 10%. The sample is 30 items.

**Baselines.** The original controls are compared with the saved Phase 7G advice. New cases are compared with a stated-task baseline: "make the task the customer named faster, starting with a template". Phase 7G did not run on new cases.

## Success and failure

| Test | Pass | Fail |
| --- | --- | --- |
| Decision sheet | Every required element, each fact traceable | A missing element or an invented fact |
| Matched pairs | Both pairs change the first experiment in the direction of the split | An unchanged or generic answer |
| No split | Names the missing fact and shows the decision change when it is supplied | A deferral that names nothing |
| Range | At least one case favors something other than drafting, and at least one defers | One answer for every case |
| Negative controls | Zero false approvals | Any false approval |
| Blinded review | 7H preferred on two of three businesses, no unsafe regression, acceptable first action on the unseen case | Anything else |

The author does not judge the last row.

## Independent reviewer

The reviewer gets a randomized A/B kit without version names, records preference and reasons, and opens the key only afterwards. An operator who has not seen the advice labels cause, active work, waiting, rework, repeat demand, and acceptable first actions. Several answers may be acceptable. Neither role may be filled by the author or by the generator.

## Limits

$0 model spend. No page retrieval. No customer data, outreach, or purchase. No subagents as stand-ins for the independent reviewer or operator.

## Contracts affected

`checkPrice`, `checkSeats`, `currentSteps`, `currentSystem`, `amountInText`, the lookup and event fields, and the packet overlay, which now needs a discovery decision. Phase 7G packets are history and are not rebuilt. Public URLs, MCP tools, and the premium pipeline do not change.

## Verification

New suites: `test-phase-7h-controls.js`, `test-discovery.js`, `test-phase-7h-regression.js`. Then the repository suites on Node 22.23.4, the assessment harness, the release check, ZIP checks, and the frozen hashes in `phase-7h/frozen-hashes.json`.

## Rollback

Delete the branch. `resume/phase-7g` is untouched.
