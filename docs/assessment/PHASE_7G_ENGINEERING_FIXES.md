# Phase 7G engineering fixes

Status words: PASS, FAIL, BLOCKED, NOT RUN. PASS means the named test ran and exited 0. It does not mean a customer account was checked.

## 1. High: empty evidence groups qualified as documented. PASS

- **Finding.** With capability, plan, and data evidence emptied, Gemini Business Starter still became the preferred product.
- **Root cause.** The stale check used `.some()`, which is false for an empty list. Validation checked only that referenced claims existed.
- **Correction.** `aiCohort.js` defines four required groups: capability, plan, data, and access control. Each needs a current claim of the right product or plan, category, and kind. Prices must belong to the exact plan and state amount, currency, billing period, and region. A quote must also mention its own subject. A known gap can be declared in the data, and it never qualifies.
- **Regression test.** `scripts/test-evidence-qualification.js`.
- **Outcome.** The original reproduction now gives three validation errors, `insufficient_evidence`, and no preferred, fallback, or investigation use of that plan.
- **Limits.** The subject check is a word test. A person still has to read whether a quote supports a claim.

## 2. High: open residency questions survived ranking. PASS

- **Finding.** A storage-only option was preferred for a customer that requires EU residency, and Microsoft was offered as the strict fallback.
- **Root cause.** Residency was one status with a partial value that ranking accepted.
- **Correction.** Seven requirements are judged separately: geography, storage, processing, logs, backups, subprocessors, and web search or connected services. An option can be preferred or offered as a fallback only when all seven are documented. `investigate_id` names the account worth checking first and carries its open questions and restrictions.
- **Regression test.** `scripts/test-evidence-qualification.js`, `scripts/test-phase-7g-regression.js`.
- **Outcome.** Northline has no preferred option and no fallback. Gemini Business Standard is the account to investigate.
- **Limits.** Contract terms and account settings cannot be proven from public pages.

## 3. Medium: a shipment-record state entered the prompt. PASS for the restriction, NOT RUN for the walkthrough

- **Finding.** "Label purchased" was approved wording, and SYN-05 expected a draft.
- **Root cause.** One status list mixed ShipStation record states with carrier tracking states.
- **Correction.** Record states are stored apart and always go to a person. A `check` field stops no match, several matches, old events, conflicts, and untested carriers. Each lookup question has a provenance status. The internal case number goes only in the pilot log, for both customers.
- **Regression test.** `scripts/test-approved-fields-draft.js`.
- **Outcome.** All listed edge cases go to a person.
- **Limits.** Five of six ShipStation lookup questions stay unresolved. The help centre refused both requests in this phase. The toolkit has a walkthrough sheet for the coordinator.

## 4. Medium: freshness did not reach every instruction. PASS

- **Finding.** Setup steps, permissions, and wording could outlive their evidence.
- **Root cause.** Only some groups checked age, and the citation helper checked only that a claim existed.
- **Correction.** The citation helper refuses expired claims. Setup steps, lookup steps, wording, provenance, prices, promotions, and integration advice are withdrawn when their evidence expires. Prices and steps from earlier research are withdrawn too. Packets state the evidence date and whether they are a replay.
- **Regression test.** `scripts/test-evidence-freshness.js` expires every one of the 91 claims, one at a time, in both packets.
- **Outcome.** No expired statement was left in a report or toolkit.
- **Limits.** Some narrative text from the Phase 6U and 7C playbooks has no claim link. It is not checked line by line.

## Also found

| Problem | Correction |
| --- | --- |
| Google prices were presented as plain monthly billing. The page shows them under a one-year commitment | Stated with the commitment |
| Microsoft drafting evidence describes Outlook, which the quoted plan does not include | Declared as a gap. The option is not usable |
| Microsoft evidence did not show that mail and file access can be turned off | Declared as a gap |
| A ChatGPT Business claim was used for Enterprise | Moved to the product, which the quote covers |
| Older toolkit sheets contradicted the approved rules. Northline reply templates, ticket classification, and record cards said "shipped". The Redcedar record cards drafted a delivered reply without an event date | Left out when saved replies exist. The test-case sheet covers the same situations |

## Test strength

Fourteen deliberate faults were put into a scratch copy. Thirteen were caught, and an unmodified copy passed. The fourteenth showed a missing case, one of two claims for a requirement expiring. That case was added and is now caught.
