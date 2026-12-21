# Phase 7F results

Date: 21 Dec 2026, Europe/Rome. Status: stopped for owner review. Not scored. The implementer does not score its own work.

## Outcome

Both packets now name an assistant, a plan, a published price, the documented data terms, and what to do if the account does not qualify. Phase 7E left all of these open.

| | Northline Goods | Redcedar Freight |
| --- | --- | --- |
| Check first | Google Gemini on Workspace Business Standard | Google Gemini on Workspace Business Starter |
| Why | Google is already on the stack. Storage in Europe is documented | Google is already on the stack |
| Fallback | Microsoft 365 Copilot Business, $84 a month for 4 users, annual commitment | Claude Team or ChatGPT Business, $75 a month for 3 users |
| Excluded on evidence | ChatGPT Business, Claude Team, and Workspace Business Starter, because of data location | None |
| Main open decision | Does EU residency cover processing and logs, and does Google's Europe region meet it? | Which Workspace edition is in use? |

No account was tested. No purchase or live use is authorized.

## What was built

- **Evidence cohort:** 60 claims on four assistants and 16 on the ShipStation and Shopify status labels. Each quotes an official page. Loading fails if a quote or price is not in the stored passage.
- **Qualification:** product capability, plan, customer account, data terms, residency, and production approval are separate answers. A yes to one never sets another. Evidence older than its time limit qualifies nothing.
- **Drafting pattern:** a person copies a few checked fields. The assistant drafts from approved wording or returns `NEEDS_CHECK`. Each packet includes a wording table, a prompt, examples, and synthetic test cases.
- **One renderer for the new section:** Markdown and HTML come from the same blocks.

## Phase 7E findings and their fixes

| Finding | Fix |
| --- | --- |
| Assistant unnamed, price and data terms missing | Named plans with quoted evidence, a comparison, and account rules |
| Prompt clipped in the PDF | Long lines wrap. Needs the PDF check below to confirm |
| Labels stronger than the evidence | `usable` and `promising_conditional` no longer appear. Parts read "Documented, not tested" |
| Shared, unrelated evidence archives | Each packet has `evidence-archive.json` with only the sources it cites |
| Terms from other companies | Wording comes from each customer's own forbidden list. A test rejects foreign terms |
| ShipStation status said to be undocumented | Corrected. The feature page documents in-app statuses and tracking links. The API documents `GET /v2/tracking` |
| Email hypothesis repeated the confirmed workload | Dropped when a confirmed reply workload covers it |
| No `NEEDS_CHECK` example, empty Restrictions, thin decision log, generic arrows, mismatched rounding | Fixed in the shared generators |

## Known limits

- PDFs have not been printed. The implementer's sandbox cannot run Chrome.
- No model ran, so the prompt has never been tested. Expected outputs were written by hand.
- Google's price page returned euros only. Redcedar's dollar price is unknown.
- Google's region is called Europe. The quoted page does not say it is limited to EU countries.
- The ShipStation status evidence is a product feature page, not a help article. Its help centre returned HTTP 403.
- Shopify's Sidekick and order help pages returned HTTP 403. Status labels come from its developer reference.
- A fixed reply template may work as well as an assistant. The pilot tests that before any spending.
- For Northline, saving 3.1 minutes on each message is needed to reach the $582 base figure. For Redcedar it is 5.2 minutes for $421. Drafting alone may not reach either.

## Cost

Application-model spend: $0. Retrieval cost: $0. 54 page responses were saved, including failures, against a limit of 60. Repeat requests to the same page were not counted separately.

## Unchanged

The $49 price, the 85/100 gate, and every release restriction. Fieldnote and Harbor are byte-identical. See `PHASE_7F_REGRESSION.md`.
