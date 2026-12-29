# Policy texts for the submit test

Status: approved by the owner on 29 Dec 2026 and added to `views/cookie.ejs` and `views/privacy.ejs`. They are public after the next deploy. `/admin/submit-test` checks for `submit_ab` in both pages. Written by an engineer, not legal advice.

## Does the test need consent?

The cookie only decides which version of a page someone sees and counts visits to it. It holds a random number, the letter a or b, and a signature. It is ours, no other company receives it, and nothing is shared with advertisers. It is not needed for the page to work, though. In the EU a cookie like that generally needs consent, unless a country's own exemption for simple audience measurement applies. France and Italy have such exemptions, with conditions. The site has no consent banner today and already sets Google Analytics cookies without one, so this test does not create a new kind of gap, but it adds to it. The owner accepted a policy update without a banner. If a banner comes later, this cookie belongs in its "statistics" group.

## Cookie Policy (`views/cookie.ejs`)

New row in section 1:

| Name | Purpose | Lasts |
|---|---|---|
| `submit_ab` | Set when you open a page to submit a listing, while we compare two versions of it. It keeps you on the same version and lets us count visits, submissions and approvals for each. It holds a random number, not your name, email or what you submit. HttpOnly. | 90 days |

New line in section 2: "Compare two versions of our submit page, to see which one works better".

## Privacy Policy (`views/privacy.ejs`)

Section 2, add to **MCP listing**: "On the new version of the submit page we add your email to the newsletter only if you tick the box. If you give a test key there, we use it for one check of that server and do not store it. We remove keys and passwords that we recognise from commands, configuration and links before we store them."

Section 2, new item: "**Saved draft.** If you ask us to email you a link to finish later, we keep what you typed and a scrambled form of your email address for 7 days, then delete it."

Section 2, new item: "**Suggestion for a listing.** The text you write, without your name or email. Deleted after 30 days."

Section 3, new item: "**Submit page test.** Which of two versions of the submit page you saw (`submit_ab` cookie, see the [Cookie Policy](/cookie)), and whether you started a check, submitted, or met an error. We store a random number with it, not your IP address, email, or the links you paste. To see whether listings from each version are approved, we link that number to the submission you send."

Section 3, new item: "**Checks before you submit.** When you paste an address, package or repository, our server contacts that server, npm, PyPI or GitHub and reads public information. We keep the result for 24 hours."

Section 7, change Cloudflare Turnstile to: "spam check on insight comments and on the new submit page". Change Google Fonts to: "fonts on the business assessment page and the new submit page".

Section 8, add: "While we compare two versions of our submit page, the `submit_ab` cookie keeps you on one of them for 90 days."

Section 9, add: "Counts of the submit page test are deleted after 400 days."
