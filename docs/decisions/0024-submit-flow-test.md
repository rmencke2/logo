# 0024 — A new submit flow, tested against the current pages

29 Dec 2026. Status: in review. Off by default. Brief: `docs/submit-flow/PROMPT.md`.

## Decision

- `/mcp/submit` and `/webmcp/submit` keep their addresses. While the test is on, the server gives half of the visitors the new flow (B) and the other half the current page (A).
- The switch is on `/admin/submit-test`. It works without a restart. Off means that everyone gets A with the next page view, no cookie is set and nothing is counted. It refuses to start until the policy pages name the cookie and the Turnstile keys are set.
- B writes the same submission files and uses the same review queue. New fields: `variant`, `detectedType`, `check`, `newsletterOptIn`, and for websites `kind`, `siteUrl`, `scanId`.
- A label says how a listing was checked, never that it is safe. It goes to the listing with its date, on websites too, and disappears when the tools change.
- An approved listing may have no tools only with the label "Login needed" or "Not tested".
- A website from B waits for a review. A still publishes by itself, so the report shows websites separately.
- B subscribes to the newsletter only people who tick the box.

## Fetching for strangers

- Nothing pasted is ever run. Commands and configuration are parsed.
- Only https, port 443 or 1024 and up. The name is looked up once, the answer is checked, and the connection uses that answer. Each redirect goes through the same steps. Time and size are limited.
- MCP servers get `initialize`, the `initialized` note and `tools/list`. Never a tool call.
- A test key lives in one request. It goes only to the origin it was given for, and is removed from whatever that server sends back.
- Websites open in Chrome with its own sandbox, through a proxy that refuses private addresses, and with reading requests only.
- Anonymous checks need Cloudflare Turnstile once an hour and have limits for each network (`services/submitFlow/limits.js`). Without Turnstile people can still submit by hand, twice an hour.

## Reading the result

At least 42 days, no changes to B in between. The weekly look is for health: split (warning at p < 0.001), errors, approval rate, review time. The winner is read once, at the end: visitors with an approved **new** listing, of all visitors who first came to `/mcp/submit`.

- Something that is listed already does not count, in both versions. A lets people submit it again, B sends them to the listing.
- People who first came to `/webmcp/submit` are shown apart, without a comparison. A counts a started scan and publishes by itself, B needs a form and a review, so A is higher there by design.
- Switched off, only decisions about earlier submissions are still counted.

## Keys in what people paste

- Commands keep the program, the names of flags, the public package and values that say nothing, such as a port. Addresses lose every query value outside a short list. Everything else is replaced, and the owner is told and can type it again.
- Free text (descriptions, tool lists) loses known key shapes only. A password in a normal sentence stays, so the reviewer still reads it.
- Patterns have a limited length, and a test with inputs of 100 KB checks their time.

## Approval

- A new submission from B cannot be approved on the slug of another listing. In both versions it cannot move a listing to another account.
- Switched off: checks and draft emails stop. A form that is already open can still be sent, so nobody loses their work.

## Known limits

- Tools of servers with the older SSE connection are not read. A key is sent only as `Authorization: Bearer`.
- People who block cookies count as new visitors each time, in both versions.
- A's own checks in the browser are not counted as errors, only refusals by the server.
- B does not load Google Analytics, because people paste keys there. Page views of the submit pages in Analytics will drop.
- Rejected submissions have no reason, so spam is not a separate number.

## Rollback

Switch the test off. To remove it, revert the commit. The new tables (`submit_flow_*`) and fields can stay, nothing else reads them.
