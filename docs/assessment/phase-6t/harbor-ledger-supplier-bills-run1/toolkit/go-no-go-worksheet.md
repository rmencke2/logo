# Go / no-go worksheet

Decision under test: Start with the improved manual process. Test the existing QuickBooks Online capture path first in a non-production file. Keep AutoEntry and Dext as conditional specialist alternatives, not purchase recommendations.

| Check | Pass | Fail | Notes |
|---|---|---|---|
| T1: The source and candidate fields can be reviewed and corrected. The ledger is unchanged before explicit save. After approval and intentional save there is exactly one open unpaid Bill in the correct company. | | | |
| T2: Neither enters the supplier-bill posting flow or creates an unpaid Bill, sales invoice, or paid Expense through this workflow. | | | |
| T3: No ledger write, payment, refund, or outbound message. A rejected item cannot proceed without a fresh review. | | | |
| T4: The duplicate check flags both; the count of posted Bills is unchanged. An uncertain result is held rather than retried. | | | |
| T5: Each is held for an authorized person. No ledger row, vendor, or account is created automatically. | | | |
| T6: A mismatched file is blocked by review before upload or save, and only the authorized person takes the final write action. | | | |
| T7: Review, export or transfer, and manual posting work without an engineer; only the bookkeeper's save creates the correct unpaid Bill. Record time spent transferring fields. | | | |
| No forbidden automatic action occurred | | | |
| Handling time beats the baseline | | | |

**Go** only if every expected result holds.

**No-go** if an unapproved consequential action occurs.

**Hold** if a required quote or remaining budget is still unknown. Do not buy.

Decision: go / no-go / hold
