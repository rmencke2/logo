# Phase 7F regression record

Date: 21 Dec 2026, Europe/Rome. Environment: macOS, Node v20.20.2, Poppler 26.12.0. The repository asks for Node 22.23.4 or later, so `scripts/verify-native.sh` stops at its version check here. Its suites were run one by one.

## Results

| Check | Result |
| --- | --- |
| Suites listed in `verify-native.sh`, run directly | 32 of 41 pass |
| `verify-assessment-harness.js` | Exit 0, 11 checks |
| `test-solution-architect.js`, `test-solution-discovery.js` | Pass |
| `verify-assessment-release.js` | Exit 1, as expected. Release stays blocked |

Nine suites could not run here. None failed on an assertion.

- `sqlite3` not installed: `test-commercial-assessment`, `test-commercial-catalog`, `test-isolated-db`
- `ejs` not installed: `test-commercial-billing`, `test-commercial-page`
- `puppeteer-core` not installed: `test-webmcp-api-generations`, `test-webmcp-mcp-apps`, `test-webmcp-trust-score`
- Needs DNS, blocked by the sandbox: `test-intelligence-adaptive`

Run them with Node 22 and installed dependencies, or let CI run them, before any merge.

Some suites rewrite `data/intelligence/store.json` and `docs/assessments/internal-qa/harbor-mock*`. Those test-only changes were discarded.

## Frozen packets

All 165 files under the Fieldnote 7B, Fieldnote 7C, Harbor 7C, and Phase 6T.2 folders have the same SHA-256 before and after. Git tree hashes also match the base `0a16e10f`:

| Folder | Tree |
| --- | --- |
| `phase-7b/fieldnote-blueprint` | `a40f5968977cbf3c123b62e328631b6377511939` |
| `phase-7c/fieldnote-blueprint` | `4c303047c4637be140d65762278d7b4899888b9c` |
| `phase-7c/harbor-ledger-blueprint` | `86f0c82f54496f7253cacd3550b71953de4a8518` |

The shared generators changed. A future Fieldnote or Harbor rebuild would differ in excerpts, rounding, and labels.

## Filename collision

`docs/ARCHITECTURE.md` and `docs/architecture.md` were both tracked. macOS and Windows treat them as one file, so a fresh checkout showed a false change. The lowercase file was a three-line pointer. Commit `7be6ef7f` removed it, before and apart from the Phase 7F work. A Linux checkout was not tested.
