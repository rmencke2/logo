# Phase 7G evidence validation

Retrieval used 7 of 12 allowed requests on 21 Dec 2026, at $0. Only new claims carry the new date. Older claims keep theirs.

| Page | Result | Used for |
| --- | --- | --- |
| Microsoft, EU Data Boundary | 200 | The boundary covers the EU and EFTA, which is wider than the EU |
| Microsoft, continuing transfers | 200 | Security transfers, and Claude models processed in the United States |
| Microsoft, manage web access | 200 | Read, no new claim |
| Google Workspace subprocessors | 200 | Support subprocessors outside the EU |
| ShipStation docs, track shipments | 404 | Nothing |
| ShipStation help centre, two articles | 403, 403 | Nothing. Not retried another way |

Pages saved in Phase 7F were read again for ChatGPT Enterprise limits, Microsoft renewal terms, Google's commitment terms, and ShipStation event times. The Shopify order search steps come from a page archived in Phase 6U on 20 Dec 2026.

## Residency for a customer that requires the EU

| Option | Documented | Excluded or limited | Open | Result |
| --- | --- | --- | --- | --- |
| Gemini, Business Standard | Storage | Processing, logs | Geography, backups, subprocessors, web | Investigate only |
| Gemini, Enterprise Plus | Storage | Logs | Geography, processing, backups, subprocessors, web | Open, no price |
| ChatGPT Enterprise | Storage, backups | Geography, processing, logs | Subprocessors, web | Open, no price |
| Microsoft 365 Copilot Business | Storage, processing | Geography, logs, subprocessors, web | Backups | Not enough evidence |
| Gemini Starter, ChatGPT Business, Claude Team | None | | | Conflict on storage |

## Prices

These are list prices, not account quotes.

| Option | Terms |
| --- | --- |
| Microsoft 365 Copilot Business | $21 list, paid yearly. Four users: $84 a month, $1,008 a year. Promotion $18, or $72 a month, until 31 Dec 2026, first year only, with an annual commitment and automatic renewal. Eligibility not confirmed. US price page |
| Gemini, Business Standard and Starter | EUR 13.60 and EUR 6.80, billed monthly with a one-year commitment. No US price was retrieved |
| Claude Team, ChatGPT Business | $25, billed monthly. Three users: $75 a month |

## Clock

`node scripts/phase-7g-cycle.js` replays both packets on 2026-12-21T09:26Z, the recorded evidence date just after the last retrieval. `--current` judges them today and writes nothing. Commercial claims last 14 days and technical claims 30, as before.
