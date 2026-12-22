# Phase 6T generalization proposal

Date: 20 Dec 2026, Europe/Rome. Status: proposal for owner review. These cases were not generated.

Do not hardcode the Harbor supplier-bill sequence, QuickBooks capture path, or Harbor finance figures into these cases. Each playbook should use that profile, its confirmed opportunity, and the reusable contract.

## Northline Goods — order-status tickets

Profile support: four support people spend 12 hours a week on order-status tickets, about 400 tickets a month, EU residency required, Shopify, Klaviyo, Gmail, and a Google Sheet. Forbidden: automatic refund, order edit, or send. Budget `$800`. Technical capacity: ops.

Why this opportunity: it is the confirmed workflow on the profile. The customer needs a way to answer order status without an agent that edits orders or issues refunds.

What the playbook must decide from evidence, not from Harbor:
- Whether Shopify order lookup and a human-approved draft reply can reduce ticket handling.
- Which current tools can retrieve order status, and which actions stay forbidden.
- Whether EU residency and send controls change product eligibility.
- Finance from the stated 12-hour total pool, without Harbor eligible-share assumptions unless the profile later splits the work.

Clarification only if needed: Shopify plan or API access, whether the Google Sheet is the current status source, and current software spend.

Toolkit likely needed: synthetic order-status cases, measurement sheet, configuration checklist, go/no-go worksheet, and an operating template for draft replies. Quotation request only if a candidate price is unpublished.

## Fieldnote — support drafts

Profile support: six support people spend 5 hours a week each drafting replies. Stack includes HubSpot, Stripe, Slack, GitHub, Intercom, and Notion. Forbidden: automatic refund, payment data in prompts, and automatic send. Budget `$2000`. Technical capacity: engineering.

Why this opportunity: drafting support replies is a confirmed workload with a person-sends gate. Sales notes are a second confirmed opportunity and should stay out of this first Fieldnote playbook.

What the playbook must decide from evidence, not from Harbor:
- Whether Intercom, Notion, or HubSpot help content can support a draft that a person sends.
- How payment data stays out of prompts.
- Whether engineering capacity changes the implementation path without making an agent connection the default.
- Finance from 6 people × 5 hours × `$80`.

Clarification only if needed: which helpdesk is the system of record, whether Notion is the approved knowledge source, and current software spend.

Toolkit likely needed: synthetic support threads labeled synthetic, measurement sheet, approval checklist, go/no-go worksheet, and an operating prompt or draft template. Do not generate supplier-bill documents.

## Stop

Do not generate these playbooks or complete assessments until the owner reviews this proposal.
