# Implementation playbook contract

Schema version: `playbook-1`. Date: 20 Dec 2026, Europe/Rome.

This contract is domain-independent. A playbook covers one business opportunity. Sections that do not reduce customer research or implementation planning for that opportunity may be omitted and must be listed in `omitted_sections` with a reason.

The senior advisor produces one structured implementation plan. Downstream services validate, calculate finance, generate the toolkit, and render HTML and PDF. Downstream services must not rewrite the recommendation.

## Required record fields

- `schema_version`
- `company_name`, `opportunity_id`, `synthetic_profile`
- `recommendation_status`: `verified_ready`, `promising_conditional`, `unsupported`, `confirmed_incompatible`, or `insufficient_evidence`
- `verified_ready`, `purchase_authorized`, `implementation_ready`
- `preferred_product`: a product name only when the evidence supports a purchase recommendation; otherwise `null`
- `business_opportunity`
- `customer_facts`
- `hypotheses_and_assumptions`
- `target_outcome`
- `strategy`
- `alternatives`
- `capability_requirements`
- `product_comparisons`
- `commercial_information`
- `workflows.current` and `workflows.proposed`
- `configuration_guidance`
- `human_approval_and_exceptions`
- `finance`
- `implementation_checklist`
- `pilot_test_suite`
- `measurement_toolkit`
- `go_no_go`
- `roadmap`
- `evidence_ledger`
- `outstanding_decisions`
- `clarification_questions`
- `conditional_branches`
- `toolkit`
- `customer_effort_eliminated`

## Section purpose

Each included section must eliminate customer research or implementation planning.

| Section | Customer effort removed |
| --- | --- |
| Business opportunity | Restates the confirmed problem and why it is worth a pilot |
| Confirmed customer facts | Separates profile facts from unknowns |
| Hypotheses and assumptions | Labels planning assumptions so they are not treated as measurements |
| Target outcome | Names the business result and the control that must remain |
| Strategy | Gives one first action, sequence, and stop condition |
| Alternatives | Records options that were considered and why they wait or fail |
| Capability requirements | Names mandatory capabilities and whether each is documented, unknown, or incompatible |
| Product comparisons | Completes the comparison from official evidence |
| Commercial information | Separates published prices, plan limits, and quotes still required |
| Workflows | Shows current work and the proposed human-approved path |
| Configuration guidance | Gives the settings and checks the implementer can start |
| Human approval and exceptions | Keeps consequential actions with a person and names the exception queue |
| Finance | Recomputable capacity scenarios from the eligible workload |
| Checklist, pilot, measurement, go/no-go, roadmap | Lets the customer run a supervised test without designing the test |
| Evidence ledger | Traces material claims to sources |
| Outstanding decisions | Lists only decisions that need the customer or a vendor |

## Clarification

Ask a question only when the answer could change product eligibility, pricing applicability, implementation feasibility, financial estimates, or security and approval requirements. Maximum five questions. Do not invent answers for a synthetic profile. Where an answer is unavailable, record a labeled conditional branch.

## Evidence and safety

- Do not invent capabilities, account behavior, prices, or customer data.
- A retrieved help page is documentation, not proof of the customer's account.
- An untested customer account keeps the recommendation conditional. It does not by itself reject a useful research and planning deliverable.
- Missing evidence must not produce a generic fallback playbook marked implementation-ready.
- `implementation_ready` means the customer can start the documented next action. It does not mean a live account has been configured or a purchase is authorized.
- Consequential actions require human approval.
- Published prices are not customer-specific quotes.

## Toolkit

Generate only assets that materially reduce effort for this opportunity. Supported types: synthetic test documents, measurement worksheets, configuration checklists, vendor demonstration questionnaires, quotation request templates, go/no-go worksheets, and operating templates. Every synthetic document must say that it is synthetic. Toolkit content must agree with the canonical playbook.

## Delivery

Deliver the playbook as HTML and PDF, with the canonical JSON, evidence ledger, and a toolkit folder whose index lists every generated asset. The HTML playbook links to that index.

## Commercial boundary

The `$49` AI Business Blueprint price is unchanged. A playbook is a blueprint component. Commercial release is not approved by this contract. The complete-assessment gate remains 85/100.
