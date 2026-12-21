# Phase 7G experiment budget and plan

Date: 21 Dec 2026, Europe/Rome. Declared on branch `resume/phase-7g` at baseline `656d10099467959de41274901c6523f2c55e15d9`, before any 7G retrieval or code change.

## Limits

| Item | Limit |
| --- | --- |
| Paid model calls | `$0`. Not authorized. The experiment is prepared and gated, not run |
| Official page retrieval | At most 12 requests, only for open residency terms and the ShipStation lookup |
| Human timing trial | Not run. No operators are available |
| Packets | Two, Northline and Redcedar, in `phase-7g/` |
| Scoring | None by the implementer |

A refused page is recorded and not retried another way. Evidence that is not refreshed keeps its original date.

## Proposed model experiment, awaiting approval

Running it needs a named model, a key supplied by the owner, and a written dollar ceiling. The runner refuses to start without all three. It reads no key from any file. Earlier budgets do not carry over.

## Plan

| Step | Files | Acceptance test |
| --- | --- | --- |
| Required evidence groups and applicability | `services/intelligence/aiCohort.js`, `services/playbook/assistantQualification.js` | `scripts/test-evidence-qualification.js` |
| Residency by requirement, investigation separate from qualification | same, `data/intelligence/ai-cohort.json` | `scripts/test-evidence-qualification.js` |
| Freshness in every rendered instruction | `services/blueprint/assistantOverlay.js` | `scripts/test-evidence-freshness.js` |
| Field provenance and escalation | `services/playbook/approvedFieldsDraft.js`, `data/intelligence/status-systems.json` | `scripts/test-approved-fields-draft.js` |
| Gated model experiment and method comparison | new scripts | offline mode |
| Packets, print check, frozen hashes | `scripts/phase-7g-cycle.js`, `scripts/phase-7g-print.js` | `scripts/test-phase-7g-regression.js` |

**Contract change:** qualification records gain `investigate_id` and per-requirement residency. `preferred_id` is set only when every mandatory requirement is documented. Phase 7F packets are history and are not rebuilt.

**Regression:** SHA-256 of all 668 baseline files before and after. **Rollback:** delete the branch. The baseline branch `resume/phase-7f` is untouched.
