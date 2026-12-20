# Playbook quality standard

Date: 20 Dec 2026, Europe/Rome. Status: Phase 6S evaluation standard for a single-opportunity implementation playbook. This does not replace the complete-assessment 85/100 release gate.

## What Influzer sells

Influzer sells personalized research, recommendations, and implementation guidance. It does not sell a completed consulting engagement, live account configuration, a negotiated vendor contract, or guaranteed production implementation.

The customer pays to avoid dozens of AI conversations and hours of product research, technical analysis, and implementation planning.

A single-opportunity playbook is a quality benchmark and a component of the complete $49 AI Business Blueprint. Do not require each playbook to independently justify the entire $49 price.

## What this standard measures

Assess whether Influzer completed the research and planning that can reasonably be done without customer account access.

Score these five dimensions. Do not inflate the scores. A playbook score is not a complete-assessment score and is not comparable to the 85/100 gate.

| Dimension | Weight | Pass condition |
|---|---:|---|
| Business relevance | 20 | Uses the confirmed problem, stack, constraints, budget, and posting rule. Does not invent customer facts. |
| Decision usefulness | 20 | Names a preferred strategy, alternatives, stop rules, and conditional branches. |
| Evidence quality | 20 | Material claims trace to official sources or labeled assumptions. Published prices, applicable plans, and customer quotes stay distinct. |
| Implementation actionability | 20 | A bookkeeper can start the next action with checklists, tests, and worksheets. Unverified click paths have a validation procedure. |
| Customer effort eliminated | 20 | Research, comparison, pricing conditions, and pilot design are already done. Remaining work is account-specific, not open-ended search. |

Total: 100. This total is a playbook quality score only.

## Automatic failures

Reject a playbook that contains:

- Fabricated claims
- Unsupported unconditional recommendations
- Incorrect financial calculations
- Unsafe workflow designs
- Contradictory advice
- Generic implementation guidance
- Avoidable research work transferred to the customer

## Not automatic failures

Do not reject a playbook solely because:

- No live customer account has been configured
- The customer must execute a supervised pilot
- A vendor requires a personalized sales quote
- A recommendation remains appropriately conditional
- The test artifact has internal QA markings

Internal QA markings are release controls. They are not evidence of low product value. Keep those markings off the opening of the customer-facing layout.

## Review types

Keep these distinct:

- Independent model review
- Human expert review
- Real customer willingness to pay

Do not represent one as another. Willingness to pay remains unknown until a real customer is asked.

## Complete assessments

The complete-assessment release command remains `node scripts/verify-assessment-release.js`. The threshold remains 85/100. A playbook quality score does not authorize release of a complete assessment.
