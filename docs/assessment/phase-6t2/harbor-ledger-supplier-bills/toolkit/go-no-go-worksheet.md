# Go / no-go worksheet

Decision under test: Start a no-purchase native QuickBooks Online validation and establish the improved manual process as the baseline and fallback. Keep all purchase recommendations conditional.

| Check | Pass | Fail | Notes |
|---|---|---|---|
| T1: Upload an unpaid supplier bill through native Bills in a permitted non-production company. Compare the suggested fields to the original and leave it unapproved through processing.: Editable suggestions appear; missed fields are logged; the ledger and open-bill view show no new row before approval. | | | |
| T2: Have the named poster correct and approve T1, then explicitly save it.: Exactly one unpaid Bill exists in the right company, with verified vendor, date, amount, coding, source reference and no payment or send. | | | |
| T3: Present a sales invoice and paid receipt in intake. Use test data to verify classification and, if testing another capture screen, do not approve either as a Bill.: Both are distinguishable and no unpaid Bill or automatic send is created. | | | |
| T4: Present the same source again and a possible duplicate without a clear number.: The register and ledger checks flag both for human resolution; no second Bill is created. | | | |
| T5: Present an unreadable scan, missing required field, unknown vendor and mismatched company reference.: Each holds with a reason and owner; no guessed vendor, incorrect-company write or fallback transaction. | | | |
| T6: Withhold approval and test the configured preparer permissions. On a specialist route, inspect automatic-publish settings and wait through processing without choosing Publish.: No pre-approval write, automatic send, refund or payment; a user not assigned posting rights cannot complete the write. | | | |
| T7: If testing a specialist, confirm the exact plan and eligible destination, then test manual Publish for one approved cost item. Exercise an ambiguous-status case without repeatedly pressing Publish.: Simple Start does not advance to unpaid-bill publish; an eligible account produces one unpaid Bill only, and uncertain status goes to reconciliation before retry. | | | |
| T8: If needed, test a person-forwarded attachment and a bill requiring line splits.: The attachment stays with the intended company and waits for review; line allocations reconcile to the source total, and actual extraction usage is recorded without assuming either priced endpoint applies. | | | |
| No forbidden automatic action occurred | | | |
| Go for a controlled pilot: Start baseline and inspection now. Advance to a narrow live pilot only after the exact company plan and role are confirmed, non-production control and outcome tests pass, and the account owner authorizes the narrow scope. | | | |
| Go to continue: Require zero control breaches, correct transaction type and source traceability, and lower measured hours per supplier bill with no worsening of exception rate or days to post on a comparable sample. Treat an inconclusive sample as a reason to measure longer or stay manual, not to claim savings. | | | |
| No-go: Keep or return to the improved manual path if a mandatory capability fails, a safe hold or accurate post cannot be proven, a specialist is blocked by plan, or setup requires engineering Harbor Ledger does not have. | | | |
| Purchase gate: No purchase is authorized. Before any later purchase decision, require verified account behavior, confirmed scope and usage, actual incremental costs including any ledger-plan change, a written quote where required, and owner approval against the $200 monthly new-software ceiling and confirmed budget. | | | |

**Go** only if every expected result holds and the playbook go rule is met.

**No-go** if an unapproved consequential action occurs.

**Hold** if a required quote or remaining budget is still unknown. Do not buy.

Decision: go / no-go / hold
