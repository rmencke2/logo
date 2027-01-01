# 0029: Show the reviewer what we can check about a submission

Date: 1 Jan 2027. Status: live since 1 Jan 2027. The part "Found for this listing" is built, not deployed.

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

## Found for this listing

The checks also look for what a submission leaves out, and list it above the form.

- Docs link: what the server, package and repository name, links on the website, and a few usual addresses, at most 8 pages. A page counts only when it passes the same test as a submitted link. Otherwise the README of the repository is used.
- GitHub stars: the count of GitHub, for the submitted repository or the one that the package names.
- A page of npm or PyPI as the server address: it is not asked for a handshake. The install command comes from the package name, after the registry shows the package and, for npm, a command that npx can start. We read the public registry, because npmjs.com refuses automatic visits. The command in the README is only shown: a stranger wrote it.
- An empty field is filled when we are sure: the package and repository name each other, and the docs page shows this server or package or is the MCP page that the website links to. An address that we guessed must show the server or package. The README is not filled when nothing in the repository names the domain of the server.
- The star count is always set to what GitHub says for the submitted repository, also over a number from the submitter. The reason says so when nothing connects the repository with the server. Transport and server address are corrected for an npm page. Everything else waits for "Use this". A submitted docs link, and anything the reviewer typed or cleared, is never replaced without a click. An approved submission is not filled by itself.
- Filled values are in the form only. They are saved when the reviewer publishes.

Without a `GITHUB_TOKEN`, GitHub allows 60 calls an hour. One repository takes about 5.
