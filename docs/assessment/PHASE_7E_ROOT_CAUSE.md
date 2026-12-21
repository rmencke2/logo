# Phase 7E root cause: missing solution design

Date: 21 Dec 2026, Europe/Rome. Phase 7D retrieved more pages and refused to call a manual draft an AI solution. The reports still did not design a useful AI-assisted workflow. The constraint is in how a recommendation is allowed to start.

## Where design stops

The opportunity map in `services/assessmentEngine/intelligenceIntegration.js` requires `retrieve_orders` before an order-status opportunity can match, and `retrieve_shipment_status` before a shipment-status opportunity can match. Drafting is optional. A general-purpose assistant that writes from facts a person already copied does not satisfy the mandatory catalog capability, so it never becomes a candidate.

`services/playbook/researchCatalog.js` selects pages by product name on the customer stack. Research starts from Shopify, Gmail, or ShipStation, not from the business outcome "prepare a status reply a person can send."

The senior advisor in `services/playbook/advisor.js` may use only supplied official pages and may not name a preferred product unless the evidence supports `verified_ready`. That rule correctly blocks fabricated product claims. It also leaves no place for a multi-component hypothesis whose pieces are verified separately.

When a help page returns HTTP 403, the blueprint states that no click path is documented and stops. One missing vendor capability is treated as the failure of the whole solution. The customer-facing fallback is the manual lookup plus a human-written draft.

## Answers to the diagnosis questions

The current system cannot propose a useful AI solution before every component is matched to a catalog record. The mandatory capability list is the gate.

Closed mappings constrain discovery. Order status is `retrieve_orders` plus human approval. Shipment status is `retrieve_shipment_status` plus human approval. The implementation pattern `support-classify-escalate` assumes an order lookup tool.

Missing vendor evidence ends exploration. An unavailable ShipStation help page, or an API enum that is not customer tracking, becomes the conclusion. No later component is designed.

Manual fallbacks replace AI-assisted solutions. The saved Northline strategy tells the team to test the Shopify order view and Gmail drafts and to keep the checklist process.

The comparison is one product at a time. A person looking up an order, plus a separate assistant drafting from those fields, has no row.

General-purpose assistants are absent from the research catalog. They are not rejected by a retrieved restriction. They are never asked.

Research follows vendor names. Redcedar's required pages are ShipStation pricing and three help articles. The outcome, a reviewed status email, is not the search key.

## What a design step has to do

Propose several architectures as hypotheses. Name what the model does, what a person supplies, and what stays unverified. Then check each component against the evidence already retrieved. A gap in one vendor does not discard a component a person or another tool can cover. Generic text generation stays conditional and is not treated as safe for arbitrary customer data.
