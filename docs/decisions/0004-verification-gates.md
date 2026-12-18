# 0004 — Verification gates

Date: 16 Dec 2026 (Europe/Rome). Status: accepted.

## What `scripts/verify.sh` runs

`scripts/verify-native.sh` runs, in order:

- Node `>=22.23.4`
- `scripts/test-security-utils.js`
- `scripts/test-mcp-source-safety.js`
- `scripts/test-mcp-pricing.js`
- `scripts/test-mcp-listing-claims.js`
- `scripts/test-agent-readability.js`
- `scripts/test-mcp-discovery-relevance.js`
- `scripts/test-mcp-tool-contract.js`
- `scripts/test-commercial-flags.js`
- `scripts/test-isolated-db.js` (temp SQLite file, then deleted)

`npm test` calls that script. `.github/workflows/verify.yml` runs it on pull requests. It does not replace the scheduled catalog workflows.

## Intentionally not gated

| Check | Why it is not a pass-through |
|---|---|
| `npm run lint:js` | Fails before linting. ESLint 8.46.0 cannot load `eslint.config.js`, which imports `eslint/config` and an Expo config this server does not depend on. Wiring it into verify would make every run red for an unrelated toolchain bug. Fixing that config is its own ticket, not a silenced error. |
| `tsc` | `tsconfig.json` extends `expo/tsconfig.base` and includes only TS files. The application is CommonJS JavaScript. Typecheck is not applicable until a TS toolchain exists. |
| End-to-end browser | No runner in the repo. New UI still needs a manual pass, recorded in the task, before `REL-01`. |
| Migration dry run | No migration files yet. The isolated-db test covers the current `initDatabase()` path. The first real migration must add a check here. |
| Live catalog probe | Network and write-back. Out of scope for a pull-request gate. |

These are recorded gaps, not successful checks. A later change that claims lint or typecheck is clean has to run the real command.

## Update, 18 Dec 2026 (Europe/Rome)

`scripts/verify-native.sh` is the source of truth for the command list. It now includes the commercial checks and `node scripts/verify-assessment-harness.js`. The gaps in the table above are still gaps. Assessment release is a separate command and is specified in `docs/decisions/0011-assessment-harness.md`.

## Branch protection

This agent cannot require the Verify workflow on `main`. The owner does that in GitHub. Catalog workflows still have permission to commit to the default branch; that is pre-existing and was not changed.
