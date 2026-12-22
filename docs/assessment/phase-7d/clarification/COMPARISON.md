# Adaptive clarification experiment

Benchmark: Harbor Ledger. The accepted Phase 7C packet was not overwritten.

Arm A uses the frozen profile. Arm B uses the same profile plus the answers in `ARM_B_FROZEN_ANSWERS.json`. Those answers were frozen before Arm B composition. They are synthetic test data, not verified customer facts.

| Measure | Arm A | Arm B |
| --- | --- | --- |
| Recommendation | preferred QuickBooks path retained | preferred QuickBooks path retained |
| Eligibility mode | conditional | account_facts_recorded |
| Pilot actions | 4 | 4 |
| Finance | current spend unknown | synthetic spend of 90 USD/month recorded; capacity tables were not recalculated and are not cash |
| Remaining unanswered questions | 5 | 0 |
| Research calls | 0 | 0 |
| Model cost | $0 | $0 |
| Compose latency | 111 ms | 85 ms |

Arm B records who can post, which plans are claimed, and a synthetic current spend. It removes those items from the unanswered list and keeps production and purchase unauthorized. It does not add a new researched capability, so the questions are worth asking before a pilot and are not a substitute for the missing vendor evidence on other benchmarks. The answers are synthetic test data.

Production authorized: no. Purchase authorized: no.
