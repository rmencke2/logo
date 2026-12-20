# 0018 — Automate single-opportunity implementation playbooks

Date: 20 Dec 2026 (Europe/Rome). Status: accepted for Phase 6T engineering. Commercial release is not approved.

## Context

The revised Harbor supplier-bill playbook is the frozen engineering reference. The next objective is repeatable automated generation of comparable playbooks. The complete-assessment 85/100 gate stays in place. The `$49` blueprint price stays in place.

## Decision

Freeze the Harbor reference as `harbor-supplier-bill-v1`. Generate playbooks from the customer profile, business library, vendor intelligence, stored research, adaptive enrichment, capability matching, implementation patterns, the senior-advisor architecture, deterministic finance, and existing rendering. Do not pass the reference playbook to the advisor.

The advisor returns one structured plan. Downstream code validates the plan, recomputes finance, generates only relevant toolkit assets, and renders the deliverable. A failed validation is repaired once. If it still fails, the playbook is not marked implementation-ready and no generic fallback is substituted.

Model spend stays fail-closed unless `ASSESSMENT_ALLOW_MODEL_SPEND=1`. A Phase 6T generation run may enable spend only for that command, with a bounded ceiling.

## Consequences

Harbor-specific vendors, prices, and workflow steps stay in the frozen reference and in Harbor evidence. They are not the template for Northline Goods or Fieldnote. Generalization cases are proposed for owner review and are not generated in this phase.
