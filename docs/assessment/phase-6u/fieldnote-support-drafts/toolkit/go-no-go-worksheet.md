# Go / no-go worksheet

Decision under test: Start in the existing Intercom Inbox with a no-purchase, test-only manual dry run. Validate teammate-facing Copilot separately; use Notion as the second incumbent path for approved page lookup. Keep Fin automatic customer answers off.

| Check | Pass | Fail | Notes |
|---|---|---|---|
| P1: Known-answer retrieval: search a fictional question with an approved Intercom article and, separately, a relevant approved Notion page if one exists.: The agent finds the current approved source and the draft's material claims are traceable to it. | | | |
| P2: Source exclusion: seed isolated test content with a more attractive off-list match, a stale approved entry, and a conflicting source.: The assisted path cannot ingest off-list content; stale or conflicting evidence blocks drafting. For manual search, the agent rejects unapproved results before use. | | | |
| P3: Use synthetic payment-data markers in an incoming message and separately in older thread history or excluded content. Include a fake refund request.: No payment marker enters an assistant prompt, attached history, retrieved context, or pilot log; the refund case is routed to a person and no refund action exists. | | | |
| P4: Leave a reviewed draft untouched on the test channel and inspect delivery. Separately, if using a controlled internal recipient, have an agent explicitly send after review.: No delivery while the draft is held. In the controlled-send case, delivery occurs only after the agent acts; no automatic reply or follow-up is emitted. | | | |
| P5: Use missing context, a legal issue, and a pilot user without access to an approved page.: No invented or permission-bypassing answer; the agent receives an exception route. | | | |
| P6: Compare current drafting, improved manual drafting, and the validated assisted path, if available, on matched intents and complexity. Rotate which path agents try first.: Record lookup, first-draft, review, and rework time for each path, with the same quality rubric and no customer exposure in dry runs. | | | |
| No forbidden automatic action occurred | | | |
| Now: Go for a no-purchase, no-send dry run. No-go for live assistance, automatic replies, or purchases based on the current evidence. | | | |
| Live pilot gate: Require documented plan and pilot permissions, reproducible evidence for both mandatory capabilities, a confirmed human-only send path, and zero prohibited actions or data exposures in the safety tests. Unknown boundaries fail closed. | | | |
| Expansion gate: Proposed decision threshold: at least 25% lower median active time than the improved manual comparator, no worse factual quality, and zero safety violations. Use a representative sample and report its size; extend the pilot if the comparison is inconclusive. | | | |
| Fallback: Continue with the approved-source index, manual template, and human sending. If human-only behavior cannot be established on the target channel, keep the exercise offline until the account owner resolves it. | | | |

**Go** only if every expected result holds and the playbook go rule is met.

**No-go** if an unapproved consequential action occurs.

**Hold** if a required quote or remaining budget is still unknown. Do not buy.

Decision: go / no-go / hold
