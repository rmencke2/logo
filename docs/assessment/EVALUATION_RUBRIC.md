# Evaluation rubric

The deterministic gate in `QUALITY_STANDARDS.md` runs in CI. It can reject a report. It cannot award the 85-point release score.

An independent reviewer scores a report the gate has already accepted:

| Area | Points |
| --- | --- |
| Business understanding and personalization | 15 |
| Opportunity discovery | 15 |
| Evidence and factual reliability | 20 |
| Vendor and pricing analysis | 15 |
| Financial modeling | 10 |
| Implementation actionability | 15 |
| Presentation and readability | 10 |

The reviewer records a reason for each score. A missing roadmap, a generic workflow, a fabricated price, a wrong labor figure, or a forbidden tool in the allow list fails the report regardless of the total.

Model-backed scoring is a separate command with a cost ceiling. It is not part of `scripts/verify-native.sh`. No model key is configured in this environment, so that command does not exist yet.

The author of the report does not record the release score alone.
