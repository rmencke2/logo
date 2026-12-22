# Phase 7D commercial root cause

Date: 21 Dec 2026, Europe/Rome. This analysis uses the frozen Phase 7C packets and the official pages retrieved in this phase. It does not change company facts. A numeric score is not the diagnosis.

## Northline Goods

Material opportunity: order-status support. About 400 tickets a month, four support people, 12 hours a week, $28 an hour, EU residency, and a prohibition on automatic refunds, order edits, and sending.

The business problem is understood. The Phase 7C packet names the workflow, the volume, the labor pool, and the forbidden actions.

No AI-powered solution was identified. The packet documented a Shopify Orders lookup and a Gmail draft that a person sends. A later sentence said a drafting step would prepare the reply. That sentence did not name a product, a configuration, a permission, or a source. A manual lookup plus a human draft is not a completed AI solution.

Implementation preparation was partial. The lookup path and the human send gate were specific. The AI step, its price, and its exclusions were not.

Mandatory capabilities:

| Capability | Phase 7C state | Class |
| --- | --- | --- |
| Obtain the order | Shopify Orders search is documented | Evidence present |
| Identify the correct order | Search is documented; no matcher is documented | Partial |
| Exclude sensitive or unauthorized information | Refunds, edits, and automatic send are forbidden | Customer rule, not a product control |
| Prepare an AI response | No product documented | Missing solution discovery |
| Person reviews and sends | Gmail draft path is documented | Evidence present |
| Software, permissions, and cost | Plans and permissions unknown; no AI price | Missing customer account facts and missing vendor evidence |
| Test and measure | Dry-run checklist exists | Partial |

Public vendor facts that were unresolved: whether Shopify Sidekick or Shopify Magic can open one order, read fulfillment status, and draft a reply, and whether Gmail documents an AI drafting control. Private account facts that were unresolved: current Shopify, Gmail, and Klaviyo plans, role permissions, and EU handling for the drafting tool.

The customer would still have had to find a drafting product, compare it with the manual path, and design the eligibility test. That is the work a $49 report was supposed to do.

Phase 7D distinction after one retrieval pass: Shopify Sidekick and Shopify Magic help pages returned HTTP 403 (`unavailable_page`). The Shopify marketing pages name Sidekick as a commerce AI assistant and do not document drafting, exclusions, permissions, or price (`vendor_declared` identity, not a capability). The tried Gmail help URL returned HTTP 404 (`missing_documentation`). The Shopify Admin REST order resource returned HTTP 200 and is developer documentation, not the support click path. No specialist product was retrieved, and none is recommended. The conditional target is Sidekick, unqualified, with one explicit eligibility test.

## Redcedar Freight

Material opportunity: shipment-status email. The frozen synthetic profile has 36 people, three coordinators, 9 hours a week, $27 an hour, about 180 emails a month, and prohibitions on automatic sending and booking changes. Those facts were not changed.

The business problem is understood. The company facts and the labor math were not the failure.

ShipStation was named because it is on the stack. The three official help pages returned HTTP 403. A blocked help page is an unavailable page, not confirmed incompatibility and not a documented click path. The pricing page and the API marketing page do not establish shipment-status capability.

No alternative was investigated after the 403 responses, so discovery stopped too early. That is missing evidence plus missing solution discovery. Gemini was named only as something to qualify later.

Phase 7D retrieved `https://docs.shipstation.com/openapi/shipments/list_shipments`. It documents `GET /v2/shipments` and a `shipment_status` enum of `pending`, `processing`, `label_purchased`, and `cancelled`, with API key security. That is developer documentation. It is not a coordinator screen, and the enum is not a customer tracking status. It does not pass the eligibility test. The tried Gmail drafting URL returned HTTP 404. No configuration instruction, product capability, or financial value was added beyond the existing capacity model.

Public vendor facts still unresolved: the coordinator lookup path and any official drafting control. Private account facts still unresolved: current ShipStation plan, carrier coverage, permissions, and which records the account contains.

## What the customer would still do

Northline: retrieve the Sidekick or Shopify Magic help article named in the eligibility test, record the current plans and permissions, and run the supervised dry run.

Redcedar: retrieve an official ShipStation page that shows one shipment's customer-facing status, record the current plan and permissions, and run the supervised dry run. The v2 status enum does not replace that page.
