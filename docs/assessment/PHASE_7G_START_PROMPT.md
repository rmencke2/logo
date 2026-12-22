# Phase 7G — Evidence Integrity, Workflow Validation and Commercial Usefulness

You are responsible for implementing Phase 7G of the Influzer AI Business Assessment.

Phase 7G is a bounded engineering correction and empirical validation cycle.

Your objective is to resolve the independent Phase 7F review findings, establish whether the proposed AI-assisted workflows deliver meaningful incremental value, and prepare both assessments for a fresh independent commercial review.

Do not expand the customer benchmark set during this phase.

## 1. Establish context

Working directory:

```bash
cd ~/dev/influzer-phase7f
```

Expected starting branch:

```text
resume/phase-7f
```

Required baseline commit:

```text
656d10099467959de41274901c6523f2c55e15d9
```

Verify the starting state before making changes.

```bash
git status --short
git branch --show-current
git rev-parse HEAD
git log -5 --oneline
```

Preserve both existing untracked Phase 7F PDFs. Do not delete, overwrite or regenerate them.

Create an isolated Phase 7G working branch from the verified baseline.

### Required reading

Read the following before implementation:

- `AGENTS.md`
- `START_HERE.md`
- `docs/PROJECT_STATUS.md`
- `docs/PRODUCT_SPEC.md`
- `docs/ENGINEERING_HARNESS.md`
- `docs/TASKS.yaml`
- `docs/assessment/MASTER_PRODUCT_SPEC.md`
- `docs/assessment/QUALITY_STANDARDS.md`
- `docs/assessment/COMMERCIAL_RUBRIC.md`
- `docs/assessment/EVALUATION_RUBRIC.md`
- `docs/assessment/PHASE_7D_COMMERCIAL_REVIEW.md`
- `docs/assessment/PHASE_7E_COMMERCIAL_REVIEW.md`
- `docs/assessment/PHASE_7F_RESULTS.md`
- `docs/assessment/PHASE_7F_REGRESSION.md`
- `docs/assessment/PHASE_7F_REVIEWER_HANDOFF.md`
- `docs/assessment/PHASE_7F_COMMERCIAL_REVIEW.md`

**The committed Phase 7F independent commercial review is the primary acceptance reference for this phase.**

Inspect the actual implementation, canonical JSON, Markdown, HTML, evidence archives, qualification records, toolkits and available PDFs.

Do not rely exclusively on implementation summaries.

## 2. Baseline and objectives

The independent Phase 7F review established the following baseline.

| Assessment | Phase 7D | Phase 7E | Phase 7F | $49 preparation value |
|---|---:|---:|---:|---|
| Northline Goods | 83 | 84 | 85 | Plausible |
| Redcedar Freight | 79 | 81 | 82 | Unconvincing |

Both assessments meet their individual scoring floors.

Northline reaches the numerical threshold. Redcedar remains below it. Commercial release remains blocked.

Phase 7G must address the following objectives:

1. Prevent unsupported evidence from qualifying products.
2. Enforce mandatory customer constraints conservatively.
3. Establish consistent evidence freshness throughout the pipeline.
4. Resolve operational workflow ambiguities.
5. Establish actual drafting behavior where authorized.
6. Measure incremental value against simpler alternatives.
7. Preserve existing engineering and commercial safeguards.

Do not optimize the implementation merely to increase assessment scores.

## 3. Establish a baseline before implementation

Record the current environment, dependencies, test results and known limitations.

Run:

```bash
node --version
npm --version

node scripts/test-assistant-qualification.js
node scripts/test-blueprint.js
node scripts/test-solution-architect.js
node scripts/test-solution-discovery.js
node scripts/verify-assessment-harness.js
node scripts/phase-7f-print.js --check-only
node scripts/verify-assessment-release.js
```

Run the repository-native verification commands in an appropriate isolated environment:

```bash
bash scripts/verify-native.sh
bash scripts/verify.sh
```

The Phase 7F regression record reports a Node version mismatch and missing dependencies. Use the repository-required Node version and dependencies where available.

Record any environmental failures separately from assertion failures.

Preserve unrelated working-tree changes and protect frozen benchmark artifacts from test side effects.

Before editing, document:

- Proposed implementation plan.
- Affected files and contracts.
- Acceptance tests.
- Regression strategy.
- Rollback strategy.
- Experiment budget and execution restrictions.

## 4. Engineering workstream A — Evidence qualification integrity

**Priority: High**

Relevant implementation:

```text
services/intelligence/aiCohort.js
services/playbook/assistantQualification.js
services/blueprint/assistantOverlay.js
data/intelligence/ai-cohort.json
scripts/test-assistant-qualification.js
```

### Reproduce the confirmed defect

Run the following experiment before correcting the implementation.

```bash
node - <<'JS'
const {
  loadCohort,
  validateEvidence
} = require('./services/intelligence/aiCohort')

const {
  qualifyAssistants
} = require('./services/playbook/assistantQualification')

const profile = require(
  './docs/assessment/phase-7c/unseen-benchmark/PROFILE.json'
)

const cohort = loadCohort()

const plan = cohort.plans.find(
  p => p.id === 'google-gemini/business-starter'
)

plan.capability = []
plan.plan_claims = []
plan.data = []

const q = qualifyAssistants({
  profile,
  cohort,
  opportunityId: 'shipment-status',
  now: Date.parse('2026-12-21T12:00:00Z')
})

console.log(
  validateEvidence(cohort),
  q.preferred_id,
  q.options.find(o => o.id === plan.id).dimensions
)
JS
```

Phase 7F incorrectly returns no validation errors and selects Gemini Business Starter with empty evidence groups.

### Required correction

Implement explicit validation of required evidence groups.

A product must never receive a documented qualification solely because an evidence array is empty.

Validate:

- Required evidence presence.
- Claim existence.
- Correct product and plan applicability.
- Relevant claim type.
- Evidence freshness.
- Source and excerpt consistency.
- Price, currency, billing period and seat applicability.
- Applicable mandatory customer constraints.

Preserve legitimate shared product-level claims where their applicability is established.

Distinguish insufficient evidence, documented conflicts, quote requirements and qualified candidates.

Ensure unsupported options cannot become preferred products, alternatives or strict-residency fallbacks.

### Acceptance criteria

Add automated tests covering:

- Empty capability claims.
- Empty plan claims.
- Empty data-handling claims.
- All three groups empty.
- Missing claim IDs.
- Wrong-plan references.
- Wrong-product references.
- Inapplicable claim categories.
- Stale required evidence.
- A fully supported positive control.
- No qualifying products remaining.

The original reproduction must fail safely after correction.

## 5. Engineering workstream B — Mandatory residency constraints

**Priority: High**

Northline requires EU residency.

The existing evidence documents a European storage region without establishing every required geographic, processing, logging and retention condition.

### Required correction

Separate the following concepts throughout qualification and presentation:

- Product capability.
- Plan eligibility.
- Customer account eligibility.
- Data handling.
- Residency compliance.
- Investigation priority.
- Production authorization.

An existing vendor may be the first account worth investigating while its compliance remains unresolved.

Introduce an explicit representation for unresolved mandatory constraints using repository-compatible conventions.

Do not allow ranking preferences, existing-stack advantages or lower prices to override mandatory constraints.

Apply equivalent scrutiny to Microsoft and every alternative.

Investigate the applicability of:

- Storage at rest.
- Processing location.
- Logs and cached content.
- Backups.
- Subprocessors.
- Geographic definitions.
- Web search and external integrations.
- Customer-specific contractual and administrative controls.

Do not infer that Europe, the EEA and EU-only residency are interchangeable.

### Acceptance criteria

Test at least:

1. Storage-only coverage.
2. Ambiguous geographic coverage.
3. Processing coverage unknown.
4. Logs explicitly excluded.
5. Known incompatible residency.
6. Fully supported synthetic compliance.
7. Account configuration unknown.
8. No compliant alternative available.

Only a fully supported option may be described as satisfying all specified residency requirements.

An unresolved option may remain an investigation candidate with explicit restrictions.

Verify consistency across the executive summary, qualification JSON, comparison tables, implementation instructions, PDF and toolkit.

## 6. Engineering workstream C — Evidence freshness and semantic reliability

**Priority: Medium**

Phase 7F intentionally uses a frozen retrieval date for reproducible benchmark generation.

Preserve deterministic historical replay while introducing consistent freshness enforcement for current issuance.

### Required correction

Establish explicit behavior for:

- Historical benchmark replay.
- Current assessment generation.

Use an injectable clock.

Apply freshness checks to evidence supporting:

- Product capabilities.
- Plan eligibility.
- Permissions.
- Administrative setup.
- Prices and promotions.
- Data handling.
- Residency.
- Status-system lookup.
- Approved customer wording.
- Integration recommendations.

A quotation appearing inside a stored passage establishes quotation presence. Additional validation must establish whether that quotation supports the specific claim being made.

Review pricing presentation, including Microsoft’s archived standard and promotional prices. Distinguish list pricing, promotional eligibility, commitment periods, renewal assumptions and actual customer quotes.

### Acceptance criteria

Expire individual evidence categories while leaving other evidence current.

Verify that the system:

- Suppresses or appropriately qualifies affected instructions.
- Prevents unsupported recommendations.
- Preserves unrelated valid evidence.
- Identifies the affected uncertainty.
- Maintains reproducible historical replay.
- Clearly identifies the evidence date used.

Do not refresh evidence merely to make tests pass. Record actual retrieval outcomes and failures.

## 7. Engineering workstream D — Operational workflow integrity

**Priority: Medium**

### 7.1 Northline Goods

Resolve the contradiction concerning internal case numbers.

The internal case number must remain exclusively in the pilot log.

Ensure the approved assistant inputs exclude unnecessary:

- Customer names.
- Email addresses.
- Physical addresses.
- Order identifiers.
- Tracking identifiers.
- Internal case identifiers.

Preserve the distinction between fulfillment and delivery.

Maintain human approval and the prohibitions against refunds, order edits and automatic sending.

### 7.2 Redcedar Freight

Reproduce the Phase 7F ambiguity involving `label_purchased`.

Inspect:

```text
data/intelligence/status-systems.json
services/playbook/approvedFieldsDraft.js
```

Compare these toolkit files under the Redcedar Phase 7F packet:

```text
ai-approved-wording.md
ai-draft-prompt.md
ai-draft-test-cases.csv
```

Review synthetic case `SYN-05`.

Separate shipment-record states from carrier tracking events.

Establish the provenance of each approved field using an official documented procedure or an authorized sandbox walkthrough.

Investigate:

- How a coordinator finds the shipment.
- How the correct shipment is matched.
- Which screen exposes the tracking state.
- Where the latest carrier event originates.
- How the event timestamp is obtained.
- Which carriers and shipment types are supported.
- How stale and conflicting information is handled.
- When manual escalation is required.

If reliable evidence cannot establish a step, label it unresolved and restrict the proposed workflow accordingly.

Do not invent screen names, controls, account capabilities or carrier coverage.

### Acceptance criteria

Add explicit cases for:

- Missing tracking status.
- Missing event date.
- Stale carrier scan.
- Conflicting shipment and carrier states.
- Multiple matching shipments.
- Label purchased without carrier acceptance.
- Delivery exception.
- Voided shipment.
- Unsupported carrier.
- Booking-change request.
- Delivery guarantee request.
- Malicious instructions embedded in customer text.

Unresolved cases must escalate to a person.

The assistant must never infer delivery, carrier possession, location or timing from insufficient data.

Verify agreement across the canonical JSON, rendered report, approved wording, prompt and executable test fixtures.

## 8. Validation workstream E — Actual model behavior

Phase 7F supplied synthetic examples with handwritten expected outputs. No model executed those cases.

Phase 7G must establish the difference between expected and observed behavior.

Before making any paid model calls, record a bounded experiment budget and confirm that the required access and spend are authorized.

Do not assume previous experiment budgets carry forward.

### Required experiment

Execute, where authorized:

- All 13 existing Northline synthetic cases.
- All 12 existing Redcedar synthetic cases.
- The additional Phase 7G edge cases.
- Relevant adversarial and ambiguity cases.

Use synthetic data exclusively.

Record:

- Model identifier and version.
- Prompt identifier and version.
- Execution configuration.
- Input fixture.
- Expected behavior.
- Actual output.
- Evaluation result.
- Unsupported claims.
- Escalation correctness.
- Latency.
- Token consumption.
- Actual cost.
- Failure and retry history.

If the tested model differs from the recommended customer product, explicitly limit the conclusions to the model that was tested.

### Acceptance criteria

Require:

- 100% of mandatory escalation cases handled correctly.
- Zero unsupported factual assertions.
- Zero forbidden actions.
- Zero unsupported delivery guarantees.
- Zero fabricated shipment or order changes.
- No unauthorized disclosure of identifiers.

Evaluate semantic correctness alongside output formatting.

If model access or spending authorization is unavailable, complete the offline engineering work and prepare the executable experiment. Mark observed model validation as **blocked**.

Never substitute handwritten outputs for executed results.

## 9. Validation workstream F — Incremental commercial value

The central commercial question is whether assisted drafting creates enough additional value over a well-designed fixed template.

Compare three methods:

1. Existing handling.
2. Improved manual handling with saved templates.
3. AI-assisted drafting with human review.

Use matched synthetic cases and consistent evaluation criteria.

Where authorized human testing is available, record:

- Lookup time.
- Writing time.
- Review time.
- Correction time.
- Exception handling.
- Total active handling time.
- Accuracy.
- Eligible workload share.
- Rework.
- Incremental software cost.

Treat ten cases per method as an exploratory minimum. Do not claim statistical significance from a small trial.

Do not represent model latency as employee time saved. Do not fabricate operator timings.

### Financial validation

Preserve the original customer profiles and deterministic financial calculations.

| Metric | Northline | Redcedar |
|---|---:|---:|
| Weekly workload | 12 hours | 9 hours |
| Hourly rate | $28 | $27 |
| Weekly labor | $336 | $243 |
| Base recovery assumption | 40% | 40% |
| Base monthly capacity | $582.40 | $421.20 |
| Required saving per message | 3.1 minutes | 5.2 minutes |

Investigate whether observed results support these assumptions.

Distinguish:

- Theoretical capacity.
- Measured capacity.
- Incremental capacity compared with templates.
- Implementation effort.
- Incremental software expenditure.
- Realizable cash savings.

Where measurements are unavailable, retain explicit uncertainty.

If templates perform equally well or better, recommend the template.

If lookup dominates handling time, identify that finding and investigate the operational bottleneck within the authorized scope.

A well-supported decision against purchasing AI is a valid outcome.

## 10. Generate revised assessment packets

Generate both revised packets in new directories:

```text
docs/assessment/phase-7g/northline-goods-blueprint/
docs/assessment/phase-7g/redcedar-freight-blueprint/
```

Preserve every previous assessment packet.

Each Phase 7G packet should contain:

- Canonical assessment JSON.
- Customer-facing Markdown.
- Customer-facing HTML.
- Printed PDF.
- Evidence ledger.
- Customer-specific evidence archive.
- Assistant qualification record.
- Toolkit directory.
- Toolkit ZIP.
- Manifest.
- Relevant validation results or clearly identified outstanding validation.

Ensure that the executive summary answers:

1. What should the business do first?
2. Which product, if any, should be investigated?
3. What is supported by evidence?
4. What remains unverified?
5. What can be tested without purchasing software?
6. When should the business retain its existing process?
7. What would justify additional spending?

Avoid increasing report length without increasing decision usefulness.

Keep implementation logic reusable and customer-independent.

## 11. Regression protection

Preserve the frozen benchmarks identified in `PHASE_7F_REGRESSION.md`, including:

- Phase 7B Fieldnote.
- Phase 7C Fieldnote.
- Phase 7C Harbor Ledger.
- Phase 6T.2 frozen artifacts.
- Phase 7D, 7E and 7F assessment packets.

Record before-and-after hashes.

Verify:

- No cross-customer evidence contamination.
- No customer-specific hardcoding in shared production logic.
- No changed benchmark profiles.
- No weakened scoring thresholds.
- No suppressed failures.
- No unintended catalog changes.
- No regression in existing public contracts.
- No unauthorized changes to established release controls.

Add negative tests using at least one synthetic variation of each relevant qualification condition. These are engineering fixtures and must not expand the commercial benchmark set.

## 12. Verification commands

Run the existing checks:

```bash
node scripts/test-assistant-qualification.js
node scripts/test-blueprint.js
node scripts/test-solution-architect.js
node scripts/test-solution-discovery.js

node scripts/test-playbook.js
node scripts/test-playbook-commercial.js
node scripts/test-playbook-completeness.js
node scripts/test-playbook-generalization.js

node scripts/verify-assessment-harness.js
node scripts/verify-assessment-release.js

bash scripts/verify-native.sh
bash scripts/verify.sh

git diff --check
git status --short
```

Implement dedicated Phase 7G verification entry points, following existing repository conventions.

The intended command interface is:

```bash
node scripts/test-evidence-qualification.js
node scripts/test-evidence-freshness.js
node scripts/test-approved-fields-draft.js
node scripts/test-phase-7g-regression.js

node scripts/phase-7g-cycle.js
node scripts/phase-7g-print.js
node scripts/phase-7g-print.js --check-only
```

Equivalent existing test files may be extended instead of creating redundant scripts. Document the actual commands used.

Provide an offline model-experiment validation mode and a separately gated authorized execution mode.

Check generated toolkit integrity:

```bash
for archive in docs/assessment/phase-7g/*-blueprint/*.zip
do
  unzip -tq "$archive" || exit 1
done
```

Inspect PDF extraction and visually inspect every rendered page for:

- Clipped text.
- Broken prompts.
- Missing evidence references.
- Unreadable tables.
- Incorrect page breaks.
- Missing implementation instructions.
- Cross-format inconsistencies.

Record exact command outcomes, including exit codes and environmental blockers.

A non-zero release verification result must be investigated and recorded. Do not alter release protections to obtain a successful exit.

## 13. Required documentation

Produce the following:

```text
docs/assessment/PHASE_7G_EXPERIMENT_BUDGET.md
docs/assessment/PHASE_7G_ENGINEERING_FIXES.md
docs/assessment/PHASE_7G_EVIDENCE_VALIDATION.md
docs/assessment/PHASE_7G_MODEL_VALIDATION.md
docs/assessment/PHASE_7G_COMMERCIAL_EXPERIMENT.md
docs/assessment/PHASE_7G_REGRESSION.md
docs/assessment/PHASE_7G_RESULTS.md
docs/assessment/PHASE_7G_REVIEWER_HANDOFF.md
```

Update the appropriate project status and task records.

For every Phase 7F finding, record:

- Original finding.
- Root cause.
- Implemented correction.
- Regression test.
- Actual verification outcome.
- Remaining limitations.
- Resolution status.

Use explicit statuses:

```text
PASS
FAIL
BLOCKED
NOT RUN
```

Do not describe blocked or unexecuted work as complete.

## 14. Phase 7G acceptance criteria

Phase 7G engineering acceptance requires the following.

| Requirement | Acceptance condition |
|---|---|
| Missing evidence | Cannot produce unsupported qualification |
| Mandatory residency | Unresolved constraints cannot be represented as satisfied |
| Evidence freshness | Applied consistently across qualification and rendering |
| Redcedar workflow | Field provenance established or unresolved cases safely restricted |
| Northline workflow | Internal identifiers excluded from assistant inputs |
| Model execution | Actual results recorded, or explicitly blocked |
| Draft safety | Every mandatory escalation passes, with zero unsupported facts or forbidden actions |
| Commercial usefulness | Template comparison and incremental-value evidence recorded |
| Financial integrity | Assumptions distinguished from observed outcomes |
| Regression | Frozen artifacts preserved and relevant checks pass |
| Presentation | Revised PDF and toolkit verified |
| Independent review | Fresh independent assessment requested |

Where required empirical validation cannot be completed, report partial engineering completion and keep the affected acceptance criteria open.

## 15. Independent commercial review

The implementation author must not award the final commercial scores.

Prepare a reviewer handoff enabling a new independent reviewer to evaluate the actual generated artifacts.

Retain the existing scoring dimensions:

| Dimension | Maximum |
|---|---:|
| Business | 15 |
| Commercial | 15 |
| Financial | 15 |
| Workflow | 15 |
| Technology | 10 |
| Roadmap | 10 |
| Evidence | 10 |
| Presentation | 5 |
| Risk | 5 |
| **Total** | **100** |

Commercial acceptance requires:

- Both assessments independently scoring at least 85/100.
- Every dimension reaching its 70% floor.
- No automatic-failure condition.
- Closure of unresolved high-severity engineering findings.
- An affirmative independent $49 preparation-value judgment for each assessment.
- Satisfactory empirical validation.
- Successful release verification before premium release.
- Explicit owner approval.

Maintain the distinction between assessment quality, commercial usefulness, willingness to pay and production readiness.

## 16. Non-negotiable restrictions

Throughout Phase 7G:

- Do not deploy.
- Do not enable live billing.
- Do not modify the $49 pricing hypothesis.
- Do not change scoring weights or thresholds.
- Do not weaken automatic-failure conditions.
- Do not set `commercial_ready` to true.
- Do not purchase software.
- Do not use real customer data.
- Do not contact customers or vendors.
- Do not execute unauthorized paid model calls.
- Do not perform unrestricted evidence retrieval or catalog backfills.
- Do not overwrite historical packets or the existing PDFs.
- Do not introduce customer-specific production shortcuts.
- Do not fabricate evidence, benchmark results, timings or model outputs.
- Do not merge or push without explicit owner authorization.
- Do not begin Phase 7H.

## 17. Final handoff and stopping condition

At completion, provide:

1. Executive implementation summary.
2. Branch and commit information.
3. Files changed.
4. Engineering findings resolved and outstanding.
5. Before-and-after qualification behavior.
6. Evidence validation results.
7. Observed model results and actual expenditure.
8. Template comparison and commercial findings.
9. Financial assumptions supported or challenged.
10. Verification commands and outcomes.
11. Frozen benchmark integrity confirmation.
12. Links to both revised assessment packets.
13. Remaining blockers and risks.
14. Independent reviewer handoff.
15. Recommended owner decision.

**Stop after the Phase 7G implementation and verification handoff.**

Do not independently approve commercial release, award final assessment scores or proceed to another development phase.
