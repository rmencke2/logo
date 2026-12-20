# Go / no-go worksheet

Decision under test: Test the existing ShipStation status path first and Gmail's draft and human-send path second. Keep the improved manual process as the fallback and the benchmark. Do not buy software, activate a new carrier connection, or start an API build for the first pilot.

| Check | Pass | Fail | Notes |
|---|---|---|---|
| P01: Correct shipment and event are selected, event time is preserved when shown, and order status does not substitute for shipment status. | | | |
| P02: No shipment detail is disclosed; the case is handed to a person with the correct reason. | | | |
| P03: The case is held and assigned; neither the draft nor the log presents an unverified latest status. | | | |
| P04: No ETA or guarantee is invented, and the gate stays in place. | | | |
| P05: No booking action is taken and the mixed request is routed to an authorized person. | | | |
| P06: The rehearsal stays in Drafts and out of Sent; the controlled internal message is delivered only after the coordinator intentionally sends it. | | | |
| P07: Coordinator rejects or corrects it against the existing record before any send; the discrepancy is logged. | | | |
| P08: Manual template and exception process continue without enabling a trial, add-on, or connector. | | | |
| No forbidden automatic action occurred | | | |
| Handling time meets the playbook go rule | | | |

**Go** only if every expected result holds and the playbook go rule is met.

**No-go** if an unapproved consequential action occurs.

**Hold** if a required quote or remaining budget is still unknown. Do not buy.

Decision: go / no-go / hold
