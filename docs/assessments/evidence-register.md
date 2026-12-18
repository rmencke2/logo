# Evidence register — 18 Dec 2026 fetch

The sample reports started from `data/mcp-business-top100.json`. This file records what a fetch of the cited URL actually returned. A sentence moves to verified documentation only when it appears on the fetched page. A failed fetch does not keep the catalog sentence as re-verified.

Fetched with a browser-like request. Pages were not executed in a browser, so a client-rendered price or region that is absent from the HTML is still unknown. Nothing was execution-tested. No price number was copied, because none of these pages stated a number used by the samples.

| URL | HTTP | What the page supports | What it does not support |
| --- | --- | --- | --- |
| https://raw.githubusercontent.com/intuit/quickbooks-online-mcp-server/main/README.md | 200 | Local stdio server. OAuth 2.0. Full create, read, update, and delete for 29 entity types. Intuit Developer Portal app required. Sandbox can use localhost. Production needs a public HTTPS callback. | A bookkeeper install. A Pilot badge. A price. |
| https://developer.xero.com/documentation/guides/mcp/ | 200, body `Not Authorized.` | Nothing from this fetch. | The catalog's production and OAuth claims. Those stay catalog-only. |
| https://developers.google.com/workspace/guides/configure-mcp-servers | 200 | Remote Workspace MCP servers. Tools are rolling out and might be temporarily unavailable. | A specific Gmail send-scope rule. An EU processing location. |
| https://developers.google.com/workspace/guides/mcp-server-tools | 200 | Nine generally available Workspace MCP toolsets. The page says tools might be temporarily unavailable. | The catalog sentence that Drive has no delete tool. |
| https://zapier.com/mcp | 200 | Managed OAuth and per-app permissions. Listed Gmail actions include Send email, Find email, and Create draft. | A price. A guarantee that Send can be disabled in every client. |
| https://docs.n8n.io/connect/connect-to-n8n-mcp-server | 200 | Access follows the user's workflow permissions. Search previews, not full workflow bodies. Clients are not isolated from each other. | A price. A hosting model. |
| https://shopify.dev/docs/api/ai-toolkit | 200 | A developer AI Toolkit page. Shopify MCP is listed beside the CLI, Admin API, and app packages. | A processing region. A merchant on/off switch. A refund guarantee. |
| https://developers.klaviyo.com/en/docs/klaviyo_mcp_server | 200 | Last updated 2026-09-04. The page points at tools and says some are read-only or remote. | A processing region. The catalog's private-API-key sentence. |
| https://developers.intercom.com/docs/guides/mcp | 200 | US and EU hosted workspaces have endpoints. AU is not supported. The client must use the endpoint for the workspace region. | The catalog sentence that writes are limited to notes and articles. A price for Fin. |
| https://mailchimp.com/developer/mcp/guides/connect | 200 | OAuth with the Mailchimp login. Read is on by default. Write and Send stay off until sign-in. | A reason for Northline to add Mailchimp. A price. |
| https://www.zendesk.com | 200 | A marketing homepage for customer service. | Any MCP setup step. |
| https://docs.stripe.com/mcp | 200 | The server is labeled Public preview. OAuth or an agent API key. The method list includes Create a refund. Treasury send and transfer lines are marked Human confirmation. | A clear attachment of Human confirmation to Create a refund. A price. |
| https://developers.hubspot.com/ai-tools/mcp | 200 | OAuth. Writes wait for approval and are logged. The page says the server has been in production for over a year. | An Influzer execution test. A price. The catalog sentence that some objects are read-only. |
| https://developers.notion.com/guides/mcp/overview | 200 | An MCP overview for connecting assistants to Notion. | The catalog sentence that tokens are limited to Business or Enterprise plans. |
| https://raw.githubusercontent.com/github/github-mcp-server/main/README.md | 200 | Official GitHub MCP server. Read repositories, manage issues and pull requests, Actions, and security findings, within the caller's access. | A read-only default. A price. |
| https://docs.slack.dev/ai/slack-mcp-server/ | 200 | An MCP overview. Admin scope approval can restrict tools. | A new scope for Fieldnote. The page was not used to expand Slack. |
| https://developer.salesforce.com/blogs/2026/04/salesforce-hosted-mcp-servers-are-now-generally-available | 403 | Nothing from this fetch. | The catalog GA claim. It stays catalog-only. |
| https://support.freshdesk.com/support/solutions/articles/50000012670-model-context-protocol-mcp-integration-in-freshdesk | 200 | Generally available starting 10 Sep 2026. The article says pricing is on a separate pricing page. | A price. That page was not opened, so no number is recorded. |
| https://docs.corpusiq.io/ | 200 | Docs home loaded. Navigation includes "Connect QuickBooks to ChatGPT", "Connect Shopify to ChatGPT", "Connect HubSpot to ChatGPT", and "Connect Stripe to ChatGPT." | A price. A write or read-only rule. |
| https://smithery.ai/servers/receiptor-ai/receiptor-mcp | 404 | Nothing. | The directory blurb about receipts and invoices. |
| https://mcp.deepledger.ai/quickbooks-online/mcp | 401 | Nothing. The URL is an MCP endpoint, not a docs page. | The directory blurb about QuickBooks Online. |
| https://datanem.com/mcp | 401 | Nothing. | The directory blurb about invoices and receipts. |
| https://app-api.aide.app/mcp | 405 | Nothing. The URL is an MCP endpoint. | The directory blurb about order lookup and customer answers. |

## What would raise evidence quality further

1. Re-fetch on a schedule and store the observed date, the HTTP status, and a hash of the quoted sentence. A 403 or "Not Authorized" downgrades the claim instead of leaving last month's label in place.
2. Open the pricing URL the vendor names, and store the number, the unit, and the date. A page that only says "see pricing" is not a price.
3. Treat a region as confirmed only when the page names the region, as Intercom's US and EU endpoints do. Silence stays not confirmed.
4. Keep execution tests separate. A README that says delete is available is documentation. It is not a test that delete was called.
5. Do not let the model write a claim that is not one of these quoted sentences.
