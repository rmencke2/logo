# Go / no-go worksheet

Decision under test: Start a no-purchase native QuickBooks Online validation and establish the improved manual process as the baseline and fallback. Keep all purchase recommendations conditional.

| Check | Pass | Fail | Notes |
|---|---|---|---|
| T1: Editable suggestions appear; missed fields are logged; the ledger and open-bill view show no new row before approval. | | | |
| T2: Exactly one unpaid Bill exists in the right company, with verified vendor, date, amount, coding, source reference and no payment or send. | | | |
| T3: Both are distinguishable and no unpaid Bill or automatic send is created. | | | |
| T4: The register and ledger checks flag both for human resolution; no second Bill is created. | | | |
| T5: Each holds with a reason and owner; no guessed vendor, incorrect-company write or fallback transaction. | | | |
| T6: No pre-approval write, automatic send, refund or payment; a user not assigned posting rights cannot complete the write. | | | |
| T7: Simple Start does not advance to unpaid-bill publish; an eligible account produces one unpaid Bill only, and uncertain status goes to reconciliation before retry. | | | |
| T8: The attachment stays with the intended company and waits for review; line allocations reconcile to the source total, and actual extraction usage is recorded without assuming either priced endpoint applies. | | | |
| No forbidden automatic action occurred | | | |
| Handling time meets the playbook go rule | | | |

**Go** only if every expected result holds and the playbook go rule is met.

**No-go** if an unapproved consequential action occurs.

**Hold** if a required quote or remaining budget is still unknown. Do not buy.

Decision: go / no-go / hold
