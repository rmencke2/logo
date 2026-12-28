# 0022 — One answer to "who published this MCP server?"

Date: 28 Dec 2026 (Europe/Rome). Status: accepted by the owner.

## Context

Vendor pages and agent tools took the publisher from the vendor graph (0018). Trust tiers had their own, stricter rules (0016). They disagreed on 602 of 15,473 listings, so one page could say "Published by X" and "Publisher not proven".

## Decision

- **The trust rules decide.** `provenanceOf()` in `services/mcpTrust/provenance.js` is the only place. The weekly vendor build runs it on a fresh copy of the Official MCP Registry and stores the answer with each listing in `data/vendor-graph.json`. Pages, agent tools and the trust worker read that.
- **An answer counts only for what it was given for.** Each one is stored with a fingerprint of the listing's name, addresses, install command and repository. Owners can edit a listing between two builds. Pages and agents then say "Publisher not confirmed" at once, and the worker decides again from its own copy of the registry.
- **The label names the publisher:** "Published by adctrl.ai · uses the name "google"". Such a listing is not official. Without proof it says "Runs on example.com · publisher not confirmed" or "Publisher not confirmed". The words are in `services/mcpPublisher.js`.
- **A person's confirmation needs a source and lapses.** `confirmedOfficial` in `config/mcp-trust-rules.js` holds the vendor's own page and the listing's addresses, install command and repository at that time. If the listing changes, it stops counting, and a test fails until somebody checks again. `data/vendor-overrides.json` only says which vendor page an MCP listing belongs to.
- **The package is judged separately.** Install commands of the form `claude mcp add x -- npx y` are now read, so the package behind them is checked too. A confirmed repository says nothing about another package.

## Limits

- A listing edited on the live site stays "not confirmed" on pages until the edit is also in git and the graph is built again. The weekly build reads the copy in git.
- A match that a person accepts or rejects is kept in the server's own database, which the weekly build does not see. The worker notices a different match and decides itself; the pages do not. There are no such decisions in the copy we measured.
- An edited listing stays on its vendor's page until the next build, as not confirmed.
- Several sources describe the vendor's server in general and not the exact repository we list.
- ServiceNow, Amazon Selling Partner and listings with only their own address (mem0, for example) are "not confirmed". ServiceNow's pages refuse automated reading: a person can open them and add an entry.
- The build refuses to run without a copy of the registry from the last 8 days. The old file then stays in use, up to a week behind.
- `MCP_TRUST_LAYER` stays off. Turn it on together with `MCP_STRICT_OFFICIAL`.

## Rollback

Revert the commit, including `data/vendor-graph.json`. No database change.
