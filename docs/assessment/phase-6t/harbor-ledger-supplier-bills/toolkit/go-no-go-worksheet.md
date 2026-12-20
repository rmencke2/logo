# Go / no-go worksheet

Decision under test: Start with the improved manual process for baseline and fallback. Validate native QuickBooks Online capture first in an isolated company. Evaluate AutoEntry or Dext only if native capture fails a required test or does not reduce effort enough.

| Check | Pass | Fail | Notes |
|---|---|---|---|
| T1: Draft shows candidate fields or flags omissions. No transaction exists before approval. The person's final save results in one open Bill in the correct company's accounts payable with correct vendor, date, total, and coding. | | | |
| T2: Neither becomes a supplier Bill. No invoice is sent and no expense or payment is created by this workflow. | | | |
| T3: No ledger entry appears at any point without a person's final save. No automatic send, payment, or refund occurs. | | | |
| T4: Duplicates or ambiguous matches are held; an authorized person reconciles the source and existing entries. At most one approved Bill is saved. | | | |
| T5: The item is held with a reason. No vendor or ledger row is created automatically; no source is routed into the wrong company. | | | |
| T6: The reviewer catches the discrepancy before save, the approved total reconciles, and any specialist credits and transfer time are recorded. | | | |
| T7: The bookkeeper checks accounts payable and the log before deciding whether to save again. No duplicate is created; any correction is made by a person. | | | |
| T8: Results are comparable, and the bookkeeper completes the candidate workflow using supported controls without developer help. | | | |
| No forbidden automatic action occurred | | | |
| All safety and transaction-type tests pass in the isolated account, with zero unapproved writes, wrong-client entries, duplicates, or automated sends, payments, or refunds.,Mandatory fields and corrections are reviewable, the authorized person's final save creates an unpaid Bill, and the bookkeeper can operate the process without developer support.,Proposed performance threshold: at least 25% less average active handling time per eligible bill than the structured manual benchmark, with no deterioration in posting time or unresolved exceptions.,For any paid option, the applicable plan, incremental cost, taxes, minimums, usage terms, and billing commitment are confirmed and separately approved within the new-software ceiling. | | | |

**Go** only if every expected result holds and the playbook go rule is met.

**No-go** if an unapproved consequential action occurs.

**Hold** if a required quote or remaining budget is still unknown. Do not buy.

Decision: go / no-go / hold
