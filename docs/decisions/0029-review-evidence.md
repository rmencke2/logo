# 0029: Show the reviewer what we can check about a submission

Date: 1 Jan 2027. Status: built, not deployed.

The review window on `/admin` shows what was checked, when, the result and what we saw. The table shows one status per submission. Code: `services/mcpReviewEvidence.js`.

- Approval stays a decision of a person. A check never approves, dismisses, sends mail or changes the listing.
- "Verified" means that we saw it ourselves. What the submitter says is "Claimed". What we could not find out is "Unknown", and a site that refuses our visit is unknown too. Only when we read the server and its tool list ourselves, and nothing is open, does the table say "Checks passed".
- Sign-in is its own state. A 401 alone does not prove that there is an MCP server.
- A package or repository is read and never installed or run, so it never gets "Checks passed". It says "Package or code only".
- The checks run when a reviewer opens a pending submission whose result is missing or older than a day, with "Check again", and for all unchecked rows with one button. They do not run when something is submitted, so the submit test is not touched.
- Requests use the protection of the submit flow (`safeFetch`): public addresses only, one DNS answer, limits for time, size and redirects. No tool is called. We create no accounts for these checks.
- A stored bearer token is used only when its owner agreed, only for the exact address it was submitted with, and only when that address asks for sign-in.
- We store what we saw (`reviewFacts` in the submission file), not the verdict. Changes that the reviewer types in the form are checked and not stored.

Known limits: a page that loads its text with JavaScript can look as if it does not mention MCP. Repositories are read on GitHub only, container images are not looked up, and the older SSE transport is not tested.
