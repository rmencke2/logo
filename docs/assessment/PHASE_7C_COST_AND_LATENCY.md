# Phase 7C cost and latency

Date: 20 Dec 2026, Europe/Rome.

The budget was declared before live execution in `docs/assessment/PHASE_7C_EXPERIMENT_BUDGET.md`. Combined ceiling `$9`. Model `gpt-6.2-sol`. Retrieval cost recorded as `$0`.

Full attributable generation cost is recorded separately from blueprint assembly cost.

| Item | Model cost | Retrieval cost | Latency | Notes |
| --- | ---: | ---: | ---: | --- |
| Fieldnote recompose | `$0` | `$0` | `354` ms assembly | No model call. Accepted Phase 7B packet was not overwritten |
| Harbor Ledger blueprint assembly | `$0` | `$0` | `191` ms | Reused Phase 6T.2 playbook |
| Northline Goods blueprint assembly | `$0` | `$0` | `108` ms | Reused Phase 6U playbook |
| Redcedar playbook generation | `$0.3099` | `$0` | `195245` ms | Two `gpt-6.2-sol` calls. Retrieval `2904` ms. 11 pages fetched |
| Redcedar playbook recompose | `$0` | `$0` | `1349` ms | No model call. 14 pages reused |
| Redcedar blueprint assembly | `$0` | `$0` | `93` ms | Deterministic composition |
| Independent reviews | `$0` | `$0` | not a generation cost | Reviewers did not call a paid authoring model |

## Generation calls

- Senior advisor: `$0.1444`, request `req_e72061f4007643f388e4fd3d5ff9acec`
- Repair: `$0.1655`, request `req_d33f42eb3a47431b9e3261933645f908`

The first generation failed validation because workflow node `P1` used role `human_approval`. The role was aliased to `approval` and the saved advisor output was recomposed. No second senior-advisor call was made.

## Reuse, failures, and retries

- Harbor and Northline reused accepted playbooks and cached official pages.
- Redcedar reused 14 stored pages on recompose.
- Three required ShipStation help pages failed with `http_403`: tracking, order status, and shipment records.
- A later browser fetch of the tracking help page still received the Cloudflare challenge. No click path was invented.
- Pricing refresh recovered ShipStation starting amounts: Starter `$14.99`, Standard `$29.99`, Premium `$349.99` per month, and a 30-day free trial with no credit card. Those amounts are references, not a plan-change recommendation.
- Complete reports were not regenerated to chase a higher evaluator score.

## Totals

- Attributable generation cost: `$0.3099`
- Blueprint assembly cost: `$0`
- Combined Phase 7C spend: `$0.3099`, under the `$9` ceiling
- Spend stayed fail-closed unless `ASSESSMENT_ALLOW_MODEL_SPEND=1` was set for the generation command
