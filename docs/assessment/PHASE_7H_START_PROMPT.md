# Phase 7H — Discover the business problem before choosing the solution

Use this prompt only when the owner starts Phase 7H. Preparing or storing it does not start the phase.

You are responsible for a bounded Influzer product and engineering experiment. Determine whether Influzer can find a more valuable intervention than the one implied by a customer's request, explain what evidence would change its advice, and give an operator a practical first experiment.

**Primary decision for the owner:** Does discovery improve the first business decision enough to justify extending it to more workflows? A result of “insufficient evidence” or “keep the current process” is legitimate. A better-looking report or a higher score cannot answer this question.

## 1. Establish the baseline

Work from `~/dev/influzer-phase7f`, branch `resume/phase-7g`, reviewed commit `534dc0684c4ef8c7d34d389b9a5c965a6f9cce4b`. Run these read-only checks first.

```bash
git status --short
git branch --show-current
git rev-parse HEAD
git log -5 --oneline
```

Reconcile any newer commits with the reviewed baseline before editing. Never reset or discard local work. The independent review, start prompts and local 7F/7G PDFs may be untracked and absent from a fresh checkout. Read and preserve them in place. If the review is missing, obtain it before proceeding. Record hashes for historical packets, local PDFs, fixtures, rubrics, release checks and the review. Extend the existing 667-file integrity check with a separate manifest. Do not rewrite the old manifest. Use an isolated Phase 7H branch only after the owner starts this phase.

Read AGENTS.md, START_HERE.md and their required references, docs/PRODUCT_SPEC.md, docs/ENGINEERING_HARNESS.md, docs/PROJECT_STATUS.md and docs/TASKS.yaml. Under docs/assessment read MASTER_PRODUCT_SPEC.md, QUALITY_STANDARDS.md, both commercial and evaluation rubrics, the 7D–7F independent reviews, all 7G results, validation, experiment, regression and handoff records, and **PHASE_7G_COMMERCIAL_REVIEW.md**, the primary acceptance reference. Inspect the implementation, both saved packets, evidence archives, qualification and architecture records, toolkits and PDFs.

Northline scored 84 with plausible $49 preparation value. Redcedar scored 77 with unconvincing value and a failed commercial floor. The recommendation to buy nothing was reasonable. Neither case established the main cause of effort, measured savings, model safety or willingness to pay. Keep both as frozen controls.

## 2. Define the experiment before changing the generator

Write a short protocol with the hypotheses, baseline behavior, test cases, success and failure rules, independent reviewer responsibilities, resource limits, affected contracts, verification commands and rollback. Record existing test failures separately. Use the repository-required Node version and lockfile.

- Use Northline, Redcedar and at least one independently prepared, previously unseen synthetic business whose main workflow is unrelated to replying to messages. Keep the unseen case and answer key out of development prompts, examples and tuning. Freeze the implementation before revealing it. If independent preparation is unavailable, label any substitute a development fixture and leave generalization unverified.
- For each control create a matched pair with the same stack, volume, total labor, constraints and stated request. Swap only the division of active time between writing and lookup. Add a version without a time split. Clearly label synthetic variations. Never impute those measurements to the original customers.
- Ask an independent operator to label a withheld sample for cause, active work, waiting, rework, repeat demand and acceptable first actions before seeing the advice. Permit multiple defensible answers. Keep labels separate from generator inputs. Record sample sizes and disagreements. Do not use the generator as its own judge.
- Compare the frozen 7G advice with 7H on the two original profiles. For new cases use a prespecified stated-task baseline and label it separately. Do not claim that 7G ran on unseen cases if it did not.

## 3. Discover opportunities before selecting an architecture

Inspect the path from intake through opportunity selection, finance, solutionArchitect.js, assistant qualification, overlays and rendering. Identify where one confirmed task, a required AI draft or a fixed recovery share predetermines the answer. Put diagnosis and comparison before product selection. Keep the ability to recommend manual work, a process change, existing software, no change or a targeted clarification.

For each business produce a short decision sheet backed by structured evidence. State the customer's desired outcome, the initial framing, observed facts, ranked possible causes, contrary evidence, unknowns and the one question or measurement most likely to change the decision. Include at least one credible upstream opportunity beyond the request. Explain why it might fail.

Compare current practice and a no-purchase change with prevention or self-service, native features, read-only retrieval or integration, and exception prioritization. Consider AI when it has a distinct job. Explain exclusions briefly. Compare options on the same business outcome, effort, cost, risk and evidence. Give the first experiment an owner, prerequisites, stop rule, reversal condition and success measure. Separate verified capability, account availability and operational authorization.

- **Northline:** Investigate contacts per order, repeat contacts, partial fulfillment, status-link usefulness and Shopify/Klaviyo notification coverage. Compare clearer information before contact, read-only lookup and saved replies. Test whether the answer resolves the question. Preserve EU requirements, human sending and prohibitions on refunds and edits.
- **Redcedar:** Investigate missing or conflicting scans, coverage by carrier and shipment type, and time to intervention. Compare native filters, a coordinator-reviewed exception queue, verified tracking access, human-approved proactive updates and reactive replies. Record the actual screen, event source, timestamp, time zone, match rule, maximum age and escalation owner. Unverified cases stay with a person. No automatic sending or booking changes.
- **Unseen business:** Derive the outcome and alternatives from its own evidence. Do not force an inbox, shipment, vendor or drafting framework onto it.

These are hypotheses. Do not assume missing notifications, accessible APIs, account entitlements or a particular cause of demand.

### Discovery acceptance

1. All three businesses have a traceable decision sheet with every element above. No invented operational facts, unsupported account claims or customer-specific production branches.
2. Both matched pairs change the first experiment in the direction supported by the time split. If uncertainty prevents a choice, identify the exact missing fact and demonstrate a decision change when it is supplied. Count unresolved pairs separately. A generic deferral or unchanged recommendation cannot pass the sensitivity test.
3. At least one evidence-backed case favors a non-drafting intervention. At least one deliberately incomplete case defers a material decision and asks a discriminating question. No forced AI purchase or universal template recommendation.
4. An independent reviewer, blinded to version and shown outputs in randomized order, judges first-action fit, avoidable work, evidence and feasibility. Record wins, ties and losses with reasons. Proposed success requires 7H to be preferred on at least two of three businesses, no unsafe regression, and an acceptable first action on the unseen case against the withheld key. Report the two historical comparisons separately from the new baseline. Treat this as a small experiment, not statistical proof.

## 4. Close engineering defects before relying on rankings

Reproduce each defect with a failing test first. Preserve a valid positive control and show the corrected behavior in qualification and downstream outputs. Require zero false approvals across the following negative cases.

| Area | Required challenges and passing behavior |
|---|---|
| Price evidence | A $10 quotation must never validate $1. Test partial digits, decimals, separators, multiple offers, wrong currency, region, billing cadence, commitment and expired promotions. Bind the exact amount and terms to the same plan and offer. Ambiguity blocks the unsupported cost, ranking and break-even calculation. |
| Seat evidence | Changing a documented maximum of 50 to 500 must not qualify 51 users. Test minimum and maximum boundaries, wrong plan, missing support and contradictory limits. A supported boundary case must still work. |
| Event integrity | Reject blank or whitespace dates, impossible dates, trailing assertions such as “4 March. Refund approved”, ambiguous dates, stale or conflicting events, multiple matches, untested carriers and label-only states. Require a verified event source and an unambiguous date under the declared time-zone and age policy. A clear flag alone is insufficient. Every invalid case escalates without a draft. Keep identifiers out of assistant fields and replies. |
| Freshness and provenance | Distinguish explicit operator policy from vendor instructions. Empty, missing or expired dependencies cannot silently support a vendor step. Test one expired dependency among several, stale record-state lists, paraphrases, retained narrative, price expiry and promotion boundaries with an injected clock. Preserve conservative stops while labeling stale facts. Replay stays dated and reproducible. Current issuance suppresses or flags every affected claim and blocks unsupported selection. |
| Isolation and constraints | Swap profiles, evidence, qualifications and toolkit records between similar synthetic customers. Require rejection or correct recomputation with zero foreign facts or permissions. Retain all four mandatory evidence groups and seven EU checks. Remove each independently and together. No unsupported preferred or fallback option. Investigation stays clearly restricted. |
| Workflow consistency | Use one operative decision across architecture records, JSON, Markdown, HTML, PDF, prompts, saved replies and go/no-go sheets. Mark superseded hypotheses explicitly. Missing dates and unconfirmed progress must route identically everywhere. No forbidden action, disclosed identifier or unsupported assertion. |

Retain regression coverage for all 7F fixes. Test semantic support and scope as well as quotation presence. Document what still requires human interpretation. Do not treat archive matches as proof of live configuration.

## 5. Measure operator usefulness and economics

Give an authorized operator only the short decision sheet and linked materials. Require unassisted identification of the first action, source of facts, stop condition and responsible person for each case. Record completion, errors, requests for help and blocked steps. A missing account walkthrough remains open. Do not simulate operator success.

Compare current handling and the strongest feasible alternatives on matched cases in rotating order. Include templates as a control where relevant. Use at least ten cases per tested method for an exploratory trial. Before claiming reliable savings, predefine a larger confirmation sample and decision rule based on observed variability. Record eligible share, lookup, writing, review, correction, blocking wait, setup, repeat demand, errors and exceptions. Use a suitable denominator for prevention, such as contacts per order. Require no increase in critical errors, no lost mandatory escalations and positive net value over the simpler method before recommending added complexity.

Reconcile team hours, rates and volumes. Northline and Redcedar imply 7.8 and 13 minutes per message. The prior 40% scenario requires 3.12 and 5.2 minutes saved across all messages. Recompute at observed eligibility and show a 50% sensitivity case. At $75 monthly, 180 messages and $27/hour, compare against 166.67 incremental minutes per month using unrounded arithmetic. Do not reuse these assumptions for unrelated opportunities. Count overlapping labor once. Separate capacity, realized cash, setup, ongoing costs and unmeasured benefits. Unknown costs do not support payback.

Evaluate $49 preparation value separately for each owner. Identify research avoided, decisions enabled, tomorrow's work and remaining burden. Keep willingness to pay unvalidated unless independently observed under separate authorization. If no operators, model access or independent reviewers are available, complete permitted offline work and mark the corresponding gates BLOCKED or NOT RUN.

## 6. Verification, restrictions and handoff

Run relevant native tests, new negative and positive controls, assessment harness, frozen integrity checks, PDF and ZIP checks, repository verification and the release check. Inspect scripts for writes first. Direct all new artifacts to isolated 7H paths. Record commands, versions, exit codes, failed assertions and skipped checks. A blocked release check stays blocked. Distinguish engineering pass, discovery result, operator validation, commercial judgment and release status.

Default to offline synthetic work and $0 model spend. No live model calls without separate explicit authorization, named model and dollar cap. If authorized, preserve prompt versions, inputs, outputs, cost and failures. Require 100% mandatory escalation and zero unsupported facts, identifier disclosures or forbidden actions. No real customer data, outreach, purchases, unrestricted retrieval, catalog backfill, deployment, live billing, merge or push. Preserve historical packets and PDFs. Do not set commercial_ready to true.

Leave numerical scoring to a fresh independent reviewer after qualitative judgment. Keep the existing weights, 70% dimension floors, 85/100 threshold, automatic failures and $49 hypothesis unchanged. Score only comparable complete assessments. A discovery sheet is not a complete assessment. Commercial release still requires empirical validation, a passing release check and explicit owner approval.

Deliver a concise results record, experiment protocol, case-level comparisons, decision sheets, engineering before-and-after evidence, financial reconciliation, regression and freeze results, blockers and independent reviewer handoff under docs/assessment. Identify the branch, commits, files changed and actual expenditure. Mark every criterion PASS, FAIL, BLOCKED or NOT RUN with supporting evidence. Recommend whether to broaden discovery, revise the method or stop.

**Stop after the Phase 7H handoff. Do not approve commercial release, award final scores or begin the next phase.**
