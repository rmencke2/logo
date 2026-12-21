## Assistants compared

Do not start here. Use this part only if the sample shows that writing takes most of the time.

Test an assistant only if writing is the main cost, saved replies did not fix it, and every synthetic case passes. The data owner must first accept written EU terms. The owner must approve any purchase.

| Assistant and plan | Published price, not a quote | Result | Reason |
| --- | --- | --- | --- |
| Google Gemini: Google Workspace Business Standard | List price EUR 13.60 per user a month, billed monthly with a one-year commitment. 4 users: EUR 54.40 a month before tax. [A19, A20] | Mandatory requirement open. Investigate first | Not shown to meet EU residency. Documented for Europe: storage at rest. Still open: the region means only the required countries; processing; logs and cached content; backups; subprocessors; web search and connected services. [A6, A7, A8, A9, A10, A11, A12] |
| Google Gemini: Google Workspace Business Starter | List price EUR 6.80 per user a month, billed monthly with a one-year commitment. 4 users: EUR 27.20 a month before tax. [A21, A20] | Does not fit | Official pages conflict with EU residency on: storage at rest. [A22] |
| Google Gemini: Google Workspace Enterprise Plus | Price not published. Ask for a quote. | Mandatory requirement open | Not shown to meet EU residency. Documented for Europe: storage at rest. Still open: the region means only the required countries; processing; logs and cached content; backups; subprocessors; web search and connected services. No price was on a retrieved official page. A written quote is needed. No retrieved page states the seat limits. [A6, A23, A24, A11, A12] |
| ChatGPT: ChatGPT Business, Standard seat | List price EUR 26 per user a month, billed monthly. 4 users: EUR 104 a month before tax. [A25] | Does not fit | Official pages conflict with EU residency on: storage at rest. [A26, A27, A28] |
| ChatGPT: ChatGPT Enterprise | Price not published. Ask for a quote. | Mandatory requirement open | Not shown to meet EU residency. Documented for Europe: storage at rest; backups. Still open: the region means only the required countries; processing; logs and cached content; subprocessors; web search and connected services. No price was on a retrieved official page. A written quote is needed. No retrieved page states the seat limits. [A29, A30, A31, A32, A33, A34] |
| Claude: Claude Team, Standard seat | List price $25 per user a month, billed monthly. 4 users: $100 a month before tax. This price is for another region (US). [A35] | Does not fit | Official pages conflict with EU residency on: storage at rest. The only retrieved price is for another region (US). A price for EU is needed. [A36, A37] |
| Microsoft Copilot: Microsoft 365 Copilot Business | List price $21 per user a month, paid yearly. 4 users: $84 a month before tax, or $1,008 for the year. Promotional price $18, or $72 a month for 4 users, until 2026-12-31. Eligibility is not confirmed. This price is for another region (US). [A38, A39, A40] | Not enough evidence | The retrieved drafting page describes Outlook. This plan does not include the Microsoft 365 apps. No retrieved page shows that access to work mail and files can be turned off for a pilot group. Not shown to meet EU residency. Documented for the EU Data Boundary: storage at rest; processing. Still open: the region means only the required countries; logs and cached content; backups; subprocessors; web search and connected services. The only retrieved price is for another region (US). A price for EU is needed. No retrieved page states the seat limits. [A41, A42, A43, A44, A45, A46] The plan does not include Microsoft 365 apps. [A47] |

A plan is supported only when every published requirement is documented for it. Being on the stack or cheap does not change that.

#### EU residency: Google Gemini on Google Workspace Business Standard

| Requirement | Status | Evidence |
| --- | --- | --- |
| The region means only the required countries | Open | The region choice is the United States or Europe. The quoted text does not say that Europe means EU countries only. [A6] |
| Storage at rest | Documented | Business Standard includes Fundamental Data Regions at no additional cost. [A7] Gemini app prompts and responses are covered at rest by Fundamental Data Regions. [A8] |
| Processing | Excluded or limited | Fundamental Data Regions does not cover data while it is processed. [A9] Editions with Fundamental Data Regions can add Enterprise Data Regions as a paid add-on. [A10] |
| Logs and cached content | Excluded or limited | Data Regions does not cover logs or cached content. [A11] |
| Backups | Open | No retrieved page answers this. |
| Subprocessors | Open | Google lists technical support subprocessors in countries outside the EU. It says they get customer data only if the customer allows it in a support case. [A12] |
| Web search and connected services | Open | No retrieved page answers this. |

#### Official pages

- A1. "Displayed as Fulfilled . All the items in the order have been fulfilled." https://shopify.dev/docs/api/admin-graphql/latest/enums/OrderDisplayFulfillmentStatus, read 2026-12-21
- A2. "Displayed as Partially fulfilled . Some of the items in the order have been fulfilled." https://shopify.dev/docs/api/admin-graphql/latest/enums/OrderDisplayFulfillmentStatus, read 2026-12-21
- A3. "Send order updates to customers automatically with the Shop app or via email with branded order notification emails" https://www.shopify.com/orders, read 2026-12-20
- A4. "customers can submit return requests directly from their order status page" https://help.shopify.com/en/manual/fulfillment/managing-orders, read 2026-12-20
- A5. "Search for orders by order number, customer name, or product details. Filter orders by fulfillment status, payment method, or date range." https://help.shopify.com/en/manual/fulfillment/managing-orders, read 2026-12-20
- A6. "in a specific geographic location (the United States or Europe)" https://knowledge.workspace.google.com/admin/compliance/data-covered-by-data-regions, read 2026-12-21
- A7. "include the version of Data Regions identified below at no additional cost. Google Workspace edition Data Regions version included Business Standard Fundamental Data Regions*" https://knowledge.workspace.google.com/admin/compliance/data-covered-by-data-regions, read 2026-12-21
- A8. "Gemini app Prompts and responses ✔ Fundamental Data Regions" https://knowledge.workspace.google.com/admin/compliance/data-covered-by-data-regions, read 2026-12-21
- A9. "Versions of Data Regions not listed in this column do not cover data processed in use." https://knowledge.workspace.google.com/admin/compliance/data-covered-by-data-regions, read 2026-12-21
- A10. "can upgrade to Enterprise Data Regions by purchasing the Enterprise Data Regions add-on." https://knowledge.workspace.google.com/admin/compliance/data-covered-by-data-regions, read 2026-12-21
- A11. "or logs or cached content." https://knowledge.workspace.google.com/admin/compliance/data-covered-by-data-regions, read 2026-12-21
- A12. "They only have access to Customer Data if Customer explicitly elects to enable such access in the course of a support case" https://workspace.google.com/terms/subprocessors/, read 2026-12-21
- A13. "You can manage your orders from the Orders page in your Shopify admin." https://help.shopify.com/en/manual/fulfillment/managing-orders, read 2026-12-20
- A14. "Displayed as Unfulfilled . None of the items in the order have been fulfilled." https://shopify.dev/docs/api/admin-graphql/latest/enums/OrderDisplayFulfillmentStatus, read 2026-12-21
- A15. "Displayed as In progress . All of the items in the order have had a request for fulfillment sent to the fulfillment service or all of the items have been marked as in progress." https://shopify.dev/docs/api/admin-graphql/latest/enums/OrderDisplayFulfillmentStatus, read 2026-12-21
- A16. "Displayed as Scheduled . All of the unfulfilled items in this order are scheduled for fulfillment at later time." https://shopify.dev/docs/api/admin-graphql/latest/enums/OrderDisplayFulfillmentStatus, read 2026-12-21
- A17. "Displayed as On hold . All of the unfulfilled items in this order are on hold." https://shopify.dev/docs/api/admin-graphql/latest/enums/OrderDisplayFulfillmentStatus, read 2026-12-21
- A18. "Displayed as Request declined . Some of the items in the order have been rejected for fulfillment by the fulfillment service." https://shopify.dev/docs/api/admin-graphql/latest/enums/OrderDisplayFulfillmentStatus, read 2026-12-21
- A19. "€13.60 • Price is per user/month and does not include tax" https://workspace.google.com/pricing, read 2026-12-21
- A20. "Annual ( Save 16% with 1 year commitment) All plans billed monthly, all prices €EUR" https://workspace.google.com/pricing, read 2026-12-21
- A21. "€6.80 • Price is per user/month and does not include tax" https://workspace.google.com/pricing, read 2026-12-21
- A22. "Data Regions is not supported for Google Workspace editions, Core Services, Other Services, data types, or data states that are not specifically identified on this page." https://knowledge.workspace.google.com/admin/compliance/data-covered-by-data-regions, read 2026-12-21
- A23. "Enterprise Plus Enterprise Data Regions" https://knowledge.workspace.google.com/admin/compliance/data-covered-by-data-regions, read 2026-12-21
- A24. "Set data region processing policies" https://knowledge.workspace.google.com/admin/compliance/data-covered-by-data-regions, read 2026-12-21
- A25. "Standard seat €21 / month Best for everyday work €21/month if billed annually. €26/month if billed monthly." https://openai.com/business/pricing/, read 2026-12-21
- A26. "If you choose a region outside the United States, a copy of every prompt and response is also stored in the United States for a limited time for safety, abuse monitoring, and enforcement." https://help.openai.com/en/articles/20001418-where-your-chatgpt-business-content-is-stored, read 2026-12-21
- A27. "You cannot turn on data residency or change the region for an existing Business workspace." https://help.openai.com/en/articles/20001418-where-your-chatgpt-business-content-is-stored, read 2026-12-21
- A28. "It does not include inference residency or determine where ChatGPT processes requests and generates responses." https://help.openai.com/en/articles/20001418-where-your-chatgpt-business-content-is-stored, read 2026-12-21
- A29. "Europe (EEA + Switzerland)" https://help.openai.com/en/articles/9903489-data-residency-and-inference-residency-for-chatgpt, read 2026-12-21
- A30. "Data residency for ChatGPT is currently available in the following regions: Australia Canada Europe (EEA + Switzerland)" https://help.openai.com/en/articles/9903489-data-residency-and-inference-residency-for-chatgpt, read 2026-12-21
- A31. "Inference residency requires data residency to be enabled in the same region: Europe (EEA + Switzerland)" https://help.openai.com/en/articles/9903489-data-residency-and-inference-residency-for-chatgpt, read 2026-12-21
- A32. "Other processing (for example, authentication, routing, indexing, logging without content) may still occur outside the region." https://help.openai.com/en/articles/9903489-data-residency-and-inference-residency-for-chatgpt, read 2026-12-21
- A33. "Out of scope: Account data, billing details, high-level usage statistics, logs without content, and other metadata used to operate and secure the service." https://help.openai.com/en/articles/9903489-data-residency-and-inference-residency-for-chatgpt, read 2026-12-21
- A34. "Backups and replicas of customer content are also stored in-region." https://help.openai.com/en/articles/9903489-data-residency-and-inference-residency-for-chatgpt, read 2026-12-21
- A35. "$25 per member per month, billed monthly" https://support.claude.com/en/articles/9266767-what-is-the-team-plan, read 2026-12-21
- A36. "Note that data is stored in the US." https://privacy.claude.com/en/articles/7996890-where-are-your-servers-located-do-you-host-your-models-on-eu-servers, read 2026-12-21
- A37. "By default, we may route customer traffic to select countries in the US, Europe, Asia and Australia, unless otherwise agreed upon or at your instructions." https://privacy.claude.com/en/articles/7996890-where-are-your-servers-located-do-you-host-your-models-on-eu-servers, read 2026-12-21
- A38. "Originally starting from $21.00 now starting from $18.00 $21.00 $18.00 user/month, paid yearly" https://www.microsoft.com/en-us/copilot/pricing/business, read 2026-12-21
- A39. "This discount offer is available between July 1, 2026, and December 31, 2026." https://www.microsoft.com/en-us/copilot/pricing/business, read 2026-12-21
- A40. "An annual commitment is required, and promotional pricing applies to the first year only. This subscription automatically renews" https://www.microsoft.com/en-us/copilot/pricing/business, read 2026-12-21
- A41. "The EU Data Boundary consists of the countries in the European Union (EU) and the European Free Trade Association (EFTA)." https://learn.microsoft.com/en-us/privacy/eudb/eu-data-boundary-learn, read 2026-12-21
- A42. "For EU customers, Microsoft Copilot is an EU Data Boundary service." https://learn.microsoft.com/en-us/copilot/plan/microsoft-365-copilot-privacy, read 2026-12-21
- A43. "EU traffic stays within the EU Data Boundary while worldwide traffic can be sent to the EU and other countries or regions for LLM processing." https://learn.microsoft.com/en-us/copilot/plan/microsoft-365-copilot-privacy, read 2026-12-21
- A44. "limited pseudonymized personal data and Professional Services Data outside of the EU Data Boundary and, in rare situations, limited Customer Data." https://learn.microsoft.com/en-us/privacy/eudb/eu-data-boundary-transfers-for-all-services, read 2026-12-21
- A45. "For all other Claude models from Anthropic, Customer Data is processed by Anthropic in the United States." https://learn.microsoft.com/en-us/privacy/eudb/eu-data-boundary-transfers-for-all-services, read 2026-12-21
- A46. "The EU Data Boundary doesn't apply to web search queries." https://learn.microsoft.com/en-us/copilot/plan/enterprise-data-protection, read 2026-12-21
- A47. "AI chat, pre-built agents, and advanced AI experiences 1 —Microsoft 365 apps not included." https://www.microsoft.com/en-us/copilot/pricing/business, read 2026-12-21
- A48. "Workspace does not use customer data for training models without customer's prior permission or instruction." https://knowledge.workspace.google.com/admin/generative-ai/generative-ai-in-google-workspace-privacy-hub, read 2026-12-21
- A49. "conversation history is saved by default for 18 months. Your administrator can change the auto-delete setting to delete activity after 3, 18, or 36 months or turn history off altogether." https://knowledge.workspace.google.com/admin/generative-ai/gemini-app/turn-the-gemini-app-on-or-off, read 2026-12-21
- A50. "User prompts are considered customer data under the Cloud Data Processing Addendum" https://knowledge.workspace.google.com/admin/generative-ai/generative-ai-in-google-workspace-privacy-hub, read 2026-12-21
- A51. "Create first drafts of outlines, emails, blog posts, and much more." https://knowledge.workspace.google.com/admin/generative-ai/gemini-app/turn-the-gemini-app-on-or-off, read 2026-12-21
- A52. "The Gemini app is included as a core service with business and enterprise editions of Google Workspace" https://knowledge.workspace.google.com/admin/generative-ai/gemini-app/turn-google-apps-in-gemini-on-or-off, read 2026-12-21
- A53. "Starter, Standard, and Plus plans can be purchased for a maximum of 300 users." https://workspace.google.com/pricing, read 2026-12-21
- A54. "This setting is on by default, meaning users can connect Workspace apps to the Gemini app." https://knowledge.workspace.google.com/admin/generative-ai/gemini-app/turn-google-apps-in-gemini-on-or-off, read 2026-12-21
- A55. "Scroll to Apps . Click the setting you want to change: Workspace apps —select to allow access to apps like Gmail, Drive, and Calendar." https://knowledge.workspace.google.com/admin/generative-ai/gemini-app/turn-google-apps-in-gemini-on-or-off, read 2026-12-21
- A56. "Requires having the Gemini Settings administrator privilege." https://knowledge.workspace.google.com/admin/generative-ai/gemini-app/turn-google-apps-in-gemini-on-or-off, read 2026-12-21
- A57. "it proactively takes details from your other emails and Drive files" https://support.google.com/mail/answer/13955415, read 2026-12-21
