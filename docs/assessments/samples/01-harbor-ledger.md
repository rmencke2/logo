# Influzer AI Business Assessment — Harbor Ledger

Sample. Synthetic profile, not a customer. Generated 18 Dec 2026 (Europe/Rome) from `data/mcp-business-top100.json`. No model API was called. No price was verified by fetching a vendor page. Figures are not a quotation and not a promise of savings.

**What a free preview of this profile would show.** The summary, the readiness score, the two opportunity titles and why they apply, and the 30/60/90 task titles. **What $49 would add.** The comparison, the labor math, the playbook, and the copyable prompt.

## A. Executive summary

Harbor Ledger is a 15-person bookkeeping firm in the United States. It sells monthly books and tax-ready packages to small shops. One bookkeeper spends 6 hours a week retyping supplier bills and client receipts into QuickBooks Online, about 80 bills a month, at an internal cost of $45 an hour. Source documents also sit in Gmail and Google Drive. The firm has no engineer and a stated software budget of $200 a month. Anything posted to the ledger needs a human approval. Current software spend was not provided.

The useful opportunity is draft bill entry that a person posts. A second, unquantified opportunity is filing source documents into a client-and-month Drive folder. The bottleneck is retyping, not the choice of accounting system.

Keep QuickBooks. Do not switch to Xero for this problem. Do not install the QuickBooks MCP server as the first step: the catalog marks it Pilot and the evidence URL is a GitHub repository, which is a developer install. Do not buy a CRM. The firm did not describe a sales workflow.

Next actions:

1. Write the rule that nothing reaches the ledger without the bookkeeper's post.
2. Time one normal week of the 80 bills before connecting any new tool.
3. Trial a no-code connection from Gmail to QuickBooks only if the bookkeeper can turn it off without an engineer, and only if the published price is inside $200 a month. That price is not verified here.

## B. AI readiness

Each scored dimension is 0 to 3 from the answers. Missing answers are unassessed and are not given a zero that pretends to be a measurement.

| Dimension | Result | Why |
| --- | --- | --- |
| Process maturity | 2 of 3 | Hours, headcount, monthly volume, and rate were given for bill entry. The document-search hours were not. |
| Technology integration | 2 of 3 | QuickBooks, Gmail, and Google Drive are named and are in the catalog. |
| Data availability | 2 of 3 | Bills arrive by email and Drive, and the books live in QuickBooks. Completeness of those files was not checked. |
| Employee capability | 1 of 3 | The firm said it has no engineer. Bookkeeper skill with new software was not measured. |
| Automation maturity | 1 of 3 | The described work is manual retyping. |
| Security and governance | 2 of 3 | Client financial data and a human post were stated. No certification was claimed or checked. |

Assessed total: 10 of 18. All six dimensions had some evidence. Confidence is medium for bill entry and low for document search.

## C. Opportunities

### 1. Draft the bill, let the bookkeeper post it

Recommended. The bookkeeper retypes bills from email and Drive into QuickBooks. The proposed workflow reads the bill, prepares the vendor, date, amount, and account suggestion, and stops. The bookkeeper posts it. The benefit, if the stated 6 hours shrink, is the labor math in section G. Prerequisites are the approval rule and a timed baseline week. Effort is a short trial, not a system replacement. It depends on Gmail and QuickBooks access remaining with the firm. Technology: retain QuickBooks (`quickbooks`) and Gmail (`gmail`). A connector is a trial, not a purchase decision. This is relevant because the firm described this exact loop, with a person, a volume, and a rate.

Risks: a wrong suggestion that gets posted; a write scope used without the approval step; a developer-only MCP install abandoned by the bookkeeper.

### 2. File source documents by client and month

Conditional. Staff look through email for last month's documents. Hours for that search were not given, so no labor value is calculated. Proposed workflow: when a bill email is identified, file the attachment in a Drive folder named by client and month. Prerequisites: a folder pattern the firm already understands. Technology: Google Drive (`google-drive`) and Gmail. Relevant because those two systems were named. It is conditional because the time cost is unknown, so it must not outrank bill entry.

### Rejected: a new CRM, and an accounting-system migration

The firm did not describe pipeline, leads, or a reason to leave QuickBooks. Adding Salesforce, HubSpot, or Pipedrive, or moving the books to Xero, would add a migration the stated problem does not require.

Two opportunities are the set. A third was not invented to fill a quota.

## D. Recommended stack

Retain QuickBooks Online, Gmail, and Google Drive. Use QuickBooks as the ledger and Drive as the file cabinet. Add nothing until a trial meets the tests in the playbook. Do not add a CRM, Xero, or a helpdesk.

How the work would connect, if a trial is allowed: Gmail is read for bill messages, a draft is prepared, the bookkeeper posts in QuickBooks, and the attachment is filed in Drive. Zapier's page, fetched 18 Dec 2026, lists Gmail actions that include Send email, Find email, and Create draft. The trial must leave Send email off. The Google Workspace configure page fetched the same day describes remote MCP servers and says tools are rolling out and might be unavailable. It did not restate a specific Gmail send-scope rule, so that catalog sentence is not treated as re-verified.

An agent is optional and later. The QuickBooks README was fetched on 18 Dec 2026 from `intuit/quickbooks-online-mcp-server`. It says the server is local, runs as a stdio process on a developer or partner machine, uses OAuth 2.0, and exposes full create, read, update, and delete for 29 entity types. Intuit's developer-portal app setup is required before it runs. That is an implementer's project, and delete access is the wrong first week for a firm with no engineer. The catalog's Pilot label was not on this README.

## E. Comparison

Decision: how should bill entry be automated, if at all?

| Option | Price | Compatibility | Implementation | Security note | Fit for Harbor Ledger |
| --- | --- | --- | --- | --- | --- |
| Keep QuickBooks and change nothing yet | Pricing not verified | Already in use. Not execution-tested by Influzer. | No install | Human post can be a written rule today | Right baseline. Measure the 6 hours before buying. |
| No-code workflow tool, Zapier (`zapier`) or n8n (`n8n`) | Pricing not verified. Contact vendor. | Both are listed with vendor-reported read/write. Neither is execution-tested. Hosting model is not in the catalog. | Only if the bookkeeper can connect and disconnect it | Writes to the ledger stay behind the bookkeeper | Trial candidate. Do not pick a winner without that trial. |
| QuickBooks MCP server | Pricing not verified. The evidence is a public GitHub repo, not a priced plan. | Vendor-reported Pilot, not an execution test | Developer install | Write is configurable and must stay off until a human posts | Exclude as the first step. |

Recommendation: do not switch accounting products. Xero (`xero`) is a listed alternative with vendor-reported production readiness and OAuth, documented at the Xero MCP guide. Moving 80 bills a month of history to Xero is a different project from stopping retyping. Price for both products is not verified, so a cost comparison is not available.

Payment or listing status did not affect this choice.

## F. Estimated investment

Currency: USD. These lines are not a vendor quotation.

| Line | Status | Amount |
| --- | --- | --- |
| Monthly software for a connector | Pricing not verified | Unknown. Exclude any published price above the stated $200 budget. |
| One-time vendor implementation | Unassessed | Not quoted. |
| Usage-based model fees | Unassessed | No model was selected. |
| Internal setup | Illustrative assumption | 8 bookkeeper hours × $45 = $360. The 8 hours are a planning assumption, not a customer measurement. |
| Consultancy | Unassessed | Not requested. |

Low, base, and high software scenarios are omitted because no published price was verified. The $360 assumption is the only numeric setup figure.

## G. Potential value

Status: illustrative labor value from the customer's stated bill-entry hours. This is not realizable savings and it is not guaranteed.

Formula: weekly value = 6 hours × $45 = $270. Scenario value = weekly value × share × 52. Monthly = annual / 12. Shares are planning assumptions of 25%, 40%, and 55% of the stated hours, not a measured result. Payback is blank because software price is unverified. Payback months would be setup amount / (monthly labor value − monthly software), and only when the software price is known and lower than the monthly labor value.

| Scenario | Share | Hours / week | Weekly | Monthly | Annual | Payback |
| --- | --- | --- | --- | --- | --- | --- |
| Conservative | 25% | 1.5 | $67.50 | $292.50 | $3,510 | Not estimated |
| Base | 40% | 2.4 | $108.00 | $468.00 | $5,616 | Not estimated |
| Optimistic | 55% | 3.3 | $148.50 | $643.50 | $7,722 | Not estimated |

Document-search time was not provided, so it is not added. Theoretical time in the table is not cash. If the bookkeeper still reviews every bill, part of the 6 hours remains, which is why the conservative share is 25%.

## H. 30 / 60 / 90 days

The timeframe they asked for is 90 days. The first month is a measurement and a rule, not a tool install.

**30 days.** The owner writes the approval rule: a draft may be prepared, and only the bookkeeper posts. The bookkeeper times the next week of bills and records hours against the stated 6. Success: one timed week on file, and zero posts that skipped the bookkeeper. Owner role: owner for the rule, bookkeeper for the timing. Effort: inside the current week of work. Tool: QuickBooks, already in place.

**60 days.** If the week confirms a real time cost, the bookkeeper attempts one no-code trial on 10 bills, read first, post by hand. Stop if they cannot disconnect it alone. Success: 10 drafts reviewed, any error caught before post, and a yes or no on whether the bookkeeper will run it. Dependency: published price inside $200, still to be checked with the vendor.

**90 days.** Keep the trial only if the timed hours fell and no unapproved post occurred. Otherwise stop. Do not open a second project. Success: a written keep-or-stop decision.

## I. Playbook — bill drafts

This is the only playbook. The document-filing opportunity has no hour baseline, so it does not get a build guide yet.

1. Objective: fewer retyped bills, with every post still made by the bookkeeper.
2. Tools: QuickBooks Online, Gmail. A connector only after day 60's test.
3. Data: vendor, date, amount, attachment. Account codes only as a suggestion.
4. Current workflow: bill arrives, bookkeeper retypes it, about 80 a month.
5. Proposed workflow: a draft is prepared, the bookkeeper compares it to the attachment, then posts.
6. Prerequisites: approval rule, timed baseline, a mailbox that actually receives the bills.
7. Steps: export or count one week of bills; write the three fields the draft must show; review 10 historical bills against those fields; only then connect a tool in read mode; post the 10 by hand; record minutes and errors.
8. Integration options: Zapier or n8n if the bookkeeper can operate the connection. The QuickBooks and Gmail MCP docs are the developer path, not this playbook's first step. QuickBooks evidence: https://github.com/intuit/quickbooks-online-mcp-server. Gmail evidence: https://developers.google.com/workspace/guides/configure-mcp-servers. Drive evidence, if filing is added later: https://developers.google.com/workspace/guides/mcp-server-tools.
9. Prompt the firm can give its own assistant, if it uses one:

```
You prepare bill drafts for a bookkeeper. Use only the attachment and email I paste. Return vendor, date, amount, and a suggested account. Do not claim the amount if the attachment is unreadable. Do not post, pay, or send email. Do not ask me to paste passwords, API keys, or OAuth tokens. I will post the bill myself in QuickBooks.
```

10. Acceptance tests: 10 bills drafted; every error found before post; the bookkeeper can name the off switch; Gmail send scope was not granted.
11. Security: client financial data stays in the firm's existing accounts; no credentials in the prompt; write access to QuickBooks stays off until the human post is proven.
12. Metrics: hours per week against the baseline of 6; count of unapproved posts, target zero; drafts abandoned as wrong.

## Depth

The business Top 100 is the evidence-rich list. It is not the directory. The generated catalog has 15,412 servers. This report started from the 97 seeded business listings because that file carries the auth and readiness notes. The stored tool names are the next layer.

QuickBooks, as stored, has four tools: `list_customers`, `list_invoices`, `create_invoice`, and `run_report`. A trial may call `list_invoices`. `create_invoice` stays off. The README fetched the same day claims 145 tools, including delete. Those extra tools are not in the directory record, so this recommendation does not offer them until the two sources agree.

Gmail's stored tools are `search_messages`, `send_email`, and `read_thread`. `send_email` stays off. Google Drive's stored tools are `search`, `read_file`, and `list_files`. No upload tool is stored, so the filing idea cannot assume one.

Outside that hundred, CorpusIQ (`corpusiq`) has a docs site that loaded on 18 Dec 2026 and lists "Connect QuickBooks to ChatGPT." The fetched text has no price and no write rule. It answers questions over QuickBooks. It does not post bills, and it is not the first week. Receiptor, DeepLedger for QuickBooks Online, and Datanem describe receipts or invoices in the directory. Their URLs returned 404 or 401, so they are not recommended until a public page loads.

## J. Risks

Client ledgers are sensitive. A helpful wrong account code is still wrong if it is posted. Gmail write scope can send mail and is unnecessary here. The fetched QuickBooks README describes delete access on a local developer server. It does not describe a bookkeeper feature. Vendor dependency starts the moment the draft lives in a third-party workflow tool. No tool in this report is certified by Influzer. Compliance with any client engagement letter was not assessed.

## K. Sources and methodology

Generated 18 Dec 2026. Inputs are the synthetic profile in this file. Assumptions that were not supplied: the 8 setup hours, and the 25/40/55 shares. Omitted by the profile: current software spend, document-search hours, and a measured skill level.

| Source | Subject | Confidence | Observed |
| --- | --- | --- | --- |
| https://github.com/intuit/quickbooks-online-mcp-server and the raw README | Local stdio server, OAuth, full CRUD including delete, Intuit developer app required | Verified documentation | Fetched 18 Dec 2026 |
| https://developer.xero.com/documentation/guides/mcp/ | Xero MCP guide | Not re-verified. The fetch returned the text "Not Authorized." | Fetch failed 18 Dec 2026. Catalog claim only. |
| https://developers.google.com/workspace/guides/configure-mcp-servers | Remote Workspace MCP servers, tools rolling out | Verified documentation of that sentence. Send-scope rule not on the fetched page. | Fetched 18 Dec 2026 |
| https://developers.google.com/workspace/guides/mcp-server-tools | Nine generally available Workspace toolsets. Drive delete behavior was not restated. | Verified documentation of the toolset sentence. Catalog delete claim not re-verified. | Fetched 18 Dec 2026 |
| https://zapier.com/mcp | Managed OAuth, and Gmail actions that include Send email | Verified documentation of the marketing page. Not an execution test. | Fetched 18 Dec 2026 |
| https://docs.n8n.io/connect/connect-to-n8n-mcp-server | User-scoped workflow access, previews rather than full workflow data | Verified documentation | Fetched 18 Dec 2026 |

Methodology: the catalog supplied the candidate list. The pages above were fetched on 18 Dec 2026 and the claims were narrowed to sentences on those pages. No provider was added. No price was filled in. Compatibility was not execution-tested. ROI cannot be estimated until a software price and a timed pilot exist. The fetch log is `docs/assessments/evidence-register.md`.
