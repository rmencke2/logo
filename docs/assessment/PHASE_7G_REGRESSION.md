# Phase 7G regression

Date: 21 Dec 2026. Status words: PASS, FAIL, BLOCKED, NOT RUN.

## Environments

| Name | Setup |
| --- | --- |
| Machine | macOS, Node v20.20.2. The repository requires Node 22.23.4 or later |
| Isolated copy | Node v22.23.4, checksum verified, with `npm ci` from the lockfile, in a temporary folder. No network name lookup |

## Baseline, before any edit (commit `656d1009`)

| Check | Result |
| --- | --- |
| Five focused suites and harness checks, machine | Exit 0 |
| Phase 7F print check | Exit 0, 29 and 25 pages |
| 41 repository suites, isolated copy | 40 exit 0. `test-intelligence-adaptive.js` exit 1, could not resolve a public hostname |
| `verify-assessment-release.js` | Exit 1, expected |

## Final

| Command | Machine | Isolated copy |
| --- | --- | --- |
| `test-evidence-qualification.js` | 0 | 0 |
| `test-evidence-freshness.js` | 0 | 0 |
| `test-approved-fields-draft.js` | 0 | 0 |
| `test-phase-7g-regression.js` | 0 | 0 |
| `test-assistant-qualification.js` | 0 | 0 |
| `test-blueprint.js` | 0 | 0 |
| `test-solution-architect.js` | 0 | 0 |
| `test-solution-discovery.js` | 0 | 0 |
| `test-playbook.js`, `-commercial`, `-completeness`, `-generalization` | 0 each | 0 each |
| `verify-assessment-harness.js` | 0 | 0 |
| All 48 suites and checks, run one by one | Not run, needs Node 22 | 46 exit 0, 2 exit 1 |
| `verify-assessment-release.js` | 1 | 1 |
| `verify-native.sh` | 1, Node too old | Not run directly. `verify.sh` runs it |
| `verify.sh` | 1, Node too old | 1, stops at the adaptive suite |
| `draft-model-experiment.js` | 0 | Not run |
| `draft-model-experiment.js --execute` | 2, no approval | Not run |
| `phase-7g-cycle.js` | 0 | Not run |
| `phase-7g-print.js` | Not run | Not run |
| `phase-7g-print.js --check-only` | 1, no PDFs | Not run |
| `unzip -tq`, both toolkits | 0 | Not run |
| `git diff --check` | 0 | Not run |
| `git diff --check 656d1009 HEAD` | 2, whitespace in four generated packet files | Not run |

The two failures in the isolated copy are the same as at baseline:

- **BLOCKED:** `test-intelligence-adaptive.js` needs to resolve `example.com`. The sandbox has no name lookup. The rest of that suite after the lookup did not run.
- **Expected:** the release check blocks premium release. It was not changed.

The whitespace is in both report HTML files and both `portfolio-worksheet.md` files. It comes from the shared report template, as in Phase 7F, and does not show in the report. No source file or record has any.

`verify.sh` stops at its first failure. The suites after that point were run one by one instead.

## Frozen files

All 668 baseline files have the same SHA-256 as before the first edit. They cover the Phase 7B and 7C Fieldnote, 7C Harbor, 6T.2, 7D, 7E, and 7F packets, the benchmark profiles, the rubrics, the quality standards, the release check, and both local Phase 7F PDFs. `test-phase-7g-regression.js` keeps checking 667 of them from `phase-7g/frozen-hashes.json`. The untracked start prompt is the one left out.

The same suite rebuilds both packets and compares them with the saved files. It also checks that no customer's details appear in the other packet or in the shared code.

## Changed test

`test-assistant-qualification.js` read the Phase 7F generator and expected Microsoft to rank first and storage-only residency to pass. Those expectations were the defects under review, so they now assert the corrected behavior. Its evidence checks were kept.

`phase-7f-cycle.js` no longer rebuilds Phase 7F, because the shared code has changed. It exits 1 and names the commit to use.
