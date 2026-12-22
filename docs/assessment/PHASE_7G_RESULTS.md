# Phase 7G results

Status: **partial engineering completion, stopped for owner review.** Nothing is scored, released, merged, or pushed.

Both packets now tell the customer to start with saved replies and buy nothing. The four Phase 7F findings are corrected in code. Whether an assistant drafts safely, and whether any method saves time, is still unknown.

## Acceptance

| Requirement | Status | Basis |
| --- | --- | --- |
| Missing evidence cannot qualify | PASS | `test-evidence-qualification.js` |
| Open residency is not shown as met | PASS | Northline has no preferred option and no fallback |
| Freshness applied throughout | PASS | Each of 91 claims expired in turn. Unlinked older narrative is not covered |
| Redcedar provenance or safe restriction | PASS by restriction | Five of six lookup questions are unresolved and go to a person or a walkthrough |
| Northline identifiers excluded | PASS | The case number is in the pilot log only |
| Model execution | BLOCKED | No authorization. $0 spent |
| Draft safety | BLOCKED | Needs model results |
| Commercial usefulness | NOT RUN | The comparison is designed. Nobody has timed it |
| Financial integrity | PASS | Capacity, measured value, and cash are separate |
| Regression | PASS with two known exceptions | See `PHASE_7G_REGRESSION.md` |
| Presentation | BLOCKED for PDF, PASS for toolkits | PDFs are not printed |
| Independent review | NOT RUN | Handoff is ready |

## Before and after

| Case | Phase 7F | Phase 7G |
| --- | --- | --- |
| Gemini Starter with no evidence | Preferred | Three errors, not usable |
| Northline | Gemini Business Standard preferred, Microsoft as strict fallback | None preferred. Investigate Gemini Business Standard |
| Redcedar | Gemini Business Starter preferred | Investigate Gemini Starter. Claude Team and ChatGPT Business have complete published terms at $75 a month |
| "Label purchased" | Drafted | A person handles it |
| Expired setup steps | Still shown | Withdrawn |
| First method | Assistant | Saved replies |

Claude is listed before ChatGPT only because of alphabetical order. The published terms do not separate them.

## Finding status

| Finding | Severity | Status |
| --- | --- | --- |
| Empty evidence groups | High | PASS |
| Residency ranking | High | PASS |
| Redcedar lookup and wording | Medium | PASS for restriction, NOT RUN for the account walkthrough |
| Freshness | Medium | PASS |

Root causes, corrections, tests, and limits are in `PHASE_7G_ENGINEERING_FIXES.md`.

## Risks

- The packets are more cautious than before. A reviewer may find less buying guidance worth $49.
- Commercial evidence expires after 14 days, about 4 Jan 2027. The Microsoft promotion ends on 31 Dec 2026.
- Redcedar's main steps depend on a walkthrough nobody has done.
- The code was reviewed only by its author. Independent review is needed.

## Next, for the owner

1. Print both PDFs with `node scripts/phase-7g-print.js` on a machine with Chrome and Poppler, then inspect every page.
2. Ask a new reviewer to use `PHASE_7G_REVIEWER_HANDOFF.md`.
3. Decide whether to authorize the model run, with a named model and a dollar ceiling. The timing trial is the more useful test, because it can show that no assistant is needed.
