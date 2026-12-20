# Phase 7B cost and latency comparison

Date: 20 Dec 2026, Europe/Rome. Commercial release is not approved.

The Phase 7B budget was declared before live calls in `docs/assessment/PHASE_7B_EXPERIMENT_BUDGET.md`. Combined ceiling `$6`. Retrieval `$0`.

| Item | Phase 7A | Phase 7B |
| --- | --- | --- |
| Support playbook | Reused. Historical generation `$0.3273` | Reused. Not regenerated |
| Sales-note work | Two HubSpot pages. Exploratory guidance | Detailed playbook. Generation `$0.372`. Requests `req_f2ecca045771408e9410e16bacea23ee` and `req_ac38ca7023ae45fa96b48a55e4fd2cb0`. Generation latency `231549` ms |
| Sales-note pages | 2 | 21 fetched, including 8 follow-up pages. Retrieval `$0`. One page over the declared 20-page ceiling |
| Blueprint assembly | `$0.009`. Request `req_6ad6d8a56ac047ba869ee1c8d38c5f03`. Latency `7152` ms | `$0`. Deterministic composition. Latency `34` ms |
| Blueprint retrieval | `$0` | `$0`. Saved sales-note archive reused |
| Combined Phase 7B model cost | — | `$0.372` |
| Harbor / Northline blueprints | Not regenerated | Not regenerated |

The sales-note playbook was later recomposed without a model call. Recompose cost `$0`. The recorded generation cost remains `$0.372`.

The 21-page fetch exceeded the declared 20-page ceiling by one follow-up page. Unrelated HubSpot marketing and title-only pricing pages were later removed from the customer evidence ledger. No second research pass was run.
