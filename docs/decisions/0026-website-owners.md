# 0026: Owners of a website edit its description without a review

Date: 30 Dec 2026. Status: decided by the owner.

PRODUCT_SPEC E1 says that changes to verified claims need review and audit. For the description of a WebMCP site:

- The new text is live at once. The review comes after: every change is emailed to Influzer's owner, who can take it back on `/admin/claimed-sites`.
- The audit stays: each change is kept with its time, account, old and new text.
- The server refuses hidden characters, and text that plainly gives orders to AI apps. It cannot catch every such text, which is why each change is emailed.
- Only the description can be edited. Name, tools, category, score and verification cannot.
- Claiming never changes the score. A new scan can change it up or down, and "Verified by Influzer" is only given when the scan found every listed tool, or read the page where it should have been.
- Control of the domain is proved with a file or a DNS record on the exact host. This is stricter than E1, which also allows an email address on the company's domain.

MCP server listings keep their own claim process.
