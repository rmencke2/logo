# Task: build a simpler homepage and A/B test it 50/50 against the current one

Page: https://www.influzer.ai/ (English homepage only)

Goal: get more visitors to do something useful: search, open a listing, connect their AI, or add a listing.

## Before writing code
1. Look at both images in `docs/homepage/screenshots/`.
2. Explore the repository. Report how the homepage is built and cached, what search, the AI connect buttons and the submit flow call, how sponsor slots work, and which A/B or feature-flag mechanism exists. Check whether a homepage test is already running (the $49 link carries `from=home-a`) and whether the submit-flow test is running.
3. Measure the current homepage for the last 14 days: unique visitors, and the share doing a useful action (see Measure). Estimate how long the test needs.
4. Give me a short plan and your questions, and wait for my approval.

Work on a branch. Do not deploy, turn the test on, change production data or run migrations without my approval.

## A = today's homepage, unchanged

## B = the new homepage, in this order
1. Header: logo, MCP servers, WebMCP, Guides, **+ Add yours**. Reuse the header from the new server pages if it is built. Keep login, dark mode and every current menu destination reachable (menu or footer).
2. Headline "Give your AI the right tools", sub "Find MCP servers and websites with WebMCP tools."
3. One search box, "What should your AI do?", searching both MCP servers and WebMCP sites. Under it, live counts of each.
4. "Or ask from your AI app": Add to Claude, Add to ChatGPT, Cursor / Claude Code. Same targets as today.
5. Sponsored: the two existing $249 slots, compact, showing the real sponsor when sold. Labelled, external links `rel="sponsored noopener"`.
6. One line: "Want a plan for your business? Get your AI plan, $49" linking to `/business-assessment?from=home-b`.
7. "Start here": filter All / MCP servers / WebMCP sites, six rows from real data, then a link to the full directory.
8. Add yours: one field ("URL, repo, package or command") and a button. It hands the value to the existing submit flow, pre-filled. If the current flow cannot accept that kind of value, tell me and propose the closest option.
9. Browse by job: six categories, real category links.
10. Read: the two newest insights and "All insights".
11. Footer: newsletter line, Directory / For owners / More link columns, language selector, login, funding note.

## What moves off the homepage
Stats strip, the large $49 banner, agent-ready site cards, business packs, top servers, recipes, around the web, ModelSpend card, funding section, workflow cards and indexing ticker.

- The pages stay. Before release, list every internal link on homepage A, and show where each one is in B (page, footer or "not linked"). Ask me before leaving any unlinked.
- Put the full link list in the footer columns where the screenshots show only a sample.
- Do not add a "No tracking" claim.

## Design
Screenshots show layout and style; names, counts and statuses are examples, so use real data. Never show a status that we have not measured. Text `#17181D`, muted `#5C5E66`, action `#2456D6`, page `#FAFAF7`, lines `#E4E3DD`, inputs `#C9C8C1`. Bricolage Grotesque, DM Mono for tags. One solid blue button. Support dark mode, keyboard use, labelled inputs and WCAG AA. No sideways scrolling from 320px.

## States to handle
No search results, empty search, search or data source down, both sponsor slots sold, one sold, long names, fewer than six rows, fewer than two insights.

## SEO and speed
- Same URL, title, meta description, canonical and structured data in A and B.
- Search engine and AI crawlers always get A.
- Render content in the server HTML. No flicker. Cache A and B separately so one visitor never gets the other's cached page.
- B must not be slower than A (compare LCP, INP and layout shift).

## A/B test
- 50/50, assigned on the server or edge at the first homepage visit, stored in a first-party cookie.
- Exclude bots, staff and QA. `?home_variant=a|b` for QA, left out of results.
- Behind a flag with an instant switch back to A. Default off.
- If another homepage test is running, ask me before starting this one. Store this cookie separately from the submit test's, and record both variants on submissions.
- Tell me if the cookie or events need a consent or privacy policy update.

## Measure
Track with `variant`, for both A and B: `home_view`, `home_search`, `home_listing_open`, `home_ai_connect` (app), `home_submit_start`, `home_sponsor_view`, `home_sponsor_click`, `home_ai_plan_click`, `newsletter_signup`, and later completed submissions and $49 purchases tied to the visitor's variant. Never send search text, emails or URLs typed by visitors to analytics.

- **Primary:** share of unique homepage visitors who search, open a listing, click an AI connect option or start a submission.
- **Guardrails:** completed submissions per visitor, sponsor clicks per visitor, $49 purchases, newsletter signups, speed.

## How to decide (agree this before turning it on)
- Run at least two full weeks, and until the planned sample is reached. Do not change B meanwhile.
- Sample guide: about 16 × p × (1 − p) / d² visitors per variant, where p is today's rate and d the smallest difference worth acting on. Example: p = 30%, d = 3 points gives about 3,700 per variant.
- Ship B if the primary metric is clearly up and no guardrail is clearly down. $49 purchases are too few to prove much, so show me the raw counts.
- Stop early only if something is broken.
- Report visitors and every metric per variant, split by desktop and mobile, and flag a split that drifts far from 50/50.

## Done when
Every state has a test, A is unchanged, assignment is sticky and near 50/50 in a test run, and you give me desktop and mobile screenshots in light and dark mode plus a list of anything skipped or assumed.
