# Phase 4B — Controlled intelligence experiment

Next-session entry point: `docs/assessment/PHASE_5A_HANDOFF.md`.

The release gate stays 85/100. Rubric weights are unchanged. `independent` stays false. These reports are rejected internal QA. They are not customer deliverables.

The question was whether Harbor quality is limited mainly by research, by model effort, or by downstream decision logic. The customer profile, finance rules, rubric, and report requirements stayed the same. Experiment A reused the scored 67-point report. Experiments B and C injected the same verified research fixture. No live search ran in B, C, or D.

## Fixture

`docs/assessment/fixtures/harbor-verified-research.json` was built on 19 Dec 2026 at 08:45 Europe/Rome. It stores retrieved excerpts, source URLs, and retrieval times. It does not name a preferred product. It is seeded test data, not production intelligence.

Kept pages, each checked for required phrases in the excerpt:

- AutoEntry help: upload purchase invoices and receipts; review an invoice before publishing.
- AutoEntry pricing: US Dollar Bronze, `$ 13 per month`, excluding VAT, 50 credits.
- Dext integration page: publishes to accounting software; nothing publishes without review.
- Dext business pricing: `$ 25.21` per month, 250 documents, 5 users, billed annually. The page is labeled for businesses.
- Dext partner pricing: per client, 10-client minimum. The per-client dollar amount was not in the retrieved HTML.
- Gmail Help: drafts are saved automatically; Compose and Send; attachments.
- Google Drive Help: naming, folders, file upload, and folder upload.

QuickBooks Online help, pricing, and the manage-bills page timed out during the fixture build. The Intuit developer bill page returned a script shell with no bill text. Native QuickBooks bill entry and the QuickBooks price stay unknown. Earlier in the same morning the QuickBooks help center loaded once and then timed out again. That intermittent retrieval is recorded. No QuickBooks capability was filled in from the golden assessment.

Unresolved items stay in the fixture: firm versus business plan, missing partner price, VAT and geography on AutoEntry, credits per Harbor bill, and no official page for the monthly completeness check.

## Results

| Arm | Research | Model effort | Score | Cost | Latency | Outcome |
|---|---|---|---:|---:|---:|---|
| A | Low-quality snapshot: dictionary pages and a QuickBooks sign-in redirect | Current medium | 67 | reused | reused | Rejected. Commercial 7, evidence 3, presentation 2. |
| B | Verified fixture | Current medium | 77 | $1.0363 | 245549 ms | Rejected. Commercial 9, evidence 7, technology 7, presentation 3. No critical findings. |
| C | Same fixture | High requested for discovery, synthesis, and advisory | 73 | $0.8611 | 231517 ms | Rejected. Commercial 8, evidence 6, presentation 3. No critical findings. |
| D | Same fixture, after help-article URLs were allowed as capability evidence | Current medium | not scored | $1.0037 | 251036 ms | Blocked after two repairs. Supplier bills had no approval role. |

B finished at about 08:50 Europe/Rome. C finished at about 08:57 Europe/Rome. D finished at about 09:02 Europe/Rome. Combined live cost for B, C, and D was $2.9011, under the $25 ceiling. Each run stayed under $3 and took a little over four minutes.

B dimensions: business 13, commercial 9, financial 11, workflow 14, technology 7, roadmap 9, evidence 7, presentation 3, risk 4.

C dimensions: business 13, commercial 8, financial 11, workflow 13, technology 7, roadmap 8, evidence 6, presentation 3, risk 4.

The C manifest stored `medium` on every stage because recording used the model default. The runner requested `high` for opportunity discovery, research synthesis, and advisory review. Those three stages used more reasoning tokens than B: discovery 127 versus 0, synthesis 29 versus 0, advisory 407 versus 144. Recording now stores the effort that was requested. C was not rerun solely to rewrite that label.

## What the comparison shows

Research quality was the main reason the control scored 67. Replacing dictionary and sign-in pages with official excerpts raised the score by 10 points. Evidence moved from 3 to 7. The B report kept QuickBooks Online, described a Dext pilot, left the firm price unknown, and kept a person on ledger posting. The PDF is 16 A4 pages. Page 1 states the $468 monthly figure as recoverable capacity. Page 2 is still a long missing-information list.

Stronger effort on discovery, synthesis, and advisory did not beat B. C scored 73, wrote a longer report, and added another opportunity. Model effort at those stages is not the primary remaining constraint.

Downstream logic still decided the product from URL shape. Before the fix, `reconcileRecommendation` treated every `/articles/` URL as a roundup. AutoEntry help articles use that path, so B and C could not select AutoEntry from those pages. They selected Dext from a marketing integration page. After the fix, D selected AutoEntry from the AutoEntry upload help article. D then failed workflow validation because the supplier-bill graph used decision nodes and never assigned an approval role. The validator was left unchanged.

Both B and C recommended a specialist pilot. QuickBooks native capture could not be compared, because no QuickBooks capability page was in the fixture. The golden quality reference is to keep QuickBooks Online and try native capture before buying a specialist. That comparison is still blocked by retrieval, and the selection rule still prefers a specialist page when retained-software evidence is absent.

Commercial stayed below 12/15. Presentation stayed at 3/5. The 85 gate was not met. A buyer-value claim is not supported by these rejected reports.

## What this does not authorize

No database migration was made. No catalog backfill was started. Billing stayed off. Nothing was deployed. The catalog review and the proposed schema are in `docs/assessment/VENDOR_INTELLIGENCE_REVIEW.md`. A broad intelligence redesign should wait until QuickBooks retrieval and the remaining recommendation rules are checked on a scored report.

Human review is still required. Independent review was unavailable in this run.

## Commands

```bash
node scripts/test-intelligence-experiment.js
node scripts/test-recommendation-consistency.js
bash scripts/verify-native.sh
ASSESSMENT_MODEL_PROVIDER=openai ASSESSMENT_ALLOW_MODEL_SPEND=1 ASSESSMENT_MODEL_REASONING=gpt-6.3-astra ASSESSMENT_MODEL_EVALUATION=gpt-6.2-sol node scripts/run-intelligence-experiment.js --arm b
```

`bash scripts/verify-native.sh` passed after the fixture and help-article checks were added. Live model evaluation is not part of that script.
