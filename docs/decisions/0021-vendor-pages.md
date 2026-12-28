# 0021 — Vendor pages, cross-links, and websites in packs and recipes

Date: 28 Dec 2026 (Europe/Rome). Status: accepted by the owner (Phase 4 of the runtime discovery plan).

## Context

A visitor on an MCP server's page could not see that the same vendor has a website with WebMCP tools, and the other way round. Packs and recipes could only hold MCP servers.

## Decision

- **`/vendors/{domain}`** lists both kinds with the publisher, the last check and the evidence level. The level comes from the agent router (0020), so people and agents are told the same. The page is titled with the domain, because we do not know the vendor's name for certain.
- **Search engines** get only vendors with both kinds, about 245 today. The other 19,000 pages would repeat one listing each. They work, with `noindex`, and we link to them only when a vendor has more than one listing.
- **Listing pages** show up to four of each kind, this listing first. A site with a critical finding is not promoted there.
- **The connect panel** is about our own Discovery server only. Its links go to the setup guide, and a script turns them into a panel. It is a native `<dialog>`, which brings focus handling and Escape. There is no install button for other people's servers: that would look like a recommendation.
- **Install links:** the Cursor format is from its documentation (now at docs.grok.com). The VS Code format is documented with a local command as the example. We use the same format with `type: http`.
- **Packs** have an optional `sites[]`. A website joins only if its vendor is already in the pack and its tools fit the job: Stripe's documentation in finance, Cloudflare Radar in ops.
- **Recipes** store websites in `recipe_revision_sites`. One MCP server or one website is enough. Reviewing and publishing are unchanged.

## Limits

- Few websites have been checked so far, so most rows say "Listed" and "Not checked". This changes by itself as the daily job (0019) runs.
- At most 50 rows of each kind on a vendor page.
- Phone layout and accessibility are checked by hand. There is no browser runner in the repository (0004).

## Rollback

Revert the commit. The table can stay, unused. A published recipe that has only websites would then show no servers, so unpublish such recipes first.
