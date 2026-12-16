# Design system

Commercial pages must use the existing homepage and directory theme, not a new visual language.

## Tokens

Scoped on `.home-page` and `.registry-page` in `public/css/home.css`:

- Background `#fafaf8`, cards `#fff`, borders `#e6e4dd`, text `#16181d`, muted `#4b4e57`.
- Accent `#4f46e5` (hover `#4338ca`).
- Display and UI font: Bricolage Grotesque. Mono: Martian Mono.
- Older generators still use Inter, Poppins, and other faces under `fonts/` and `public/css`. Do not restyle those tools in commercial tickets.

## Patterns to follow

- Server-rendered EJS in `views/`, with page CSS in `public/css/`.
- Directory pages are indexable, canonical, and have markdown variants for agents (`agentReadability.js`).
- Sponsored modules are visually labeled. A paid assessment upsell uses the same rule: payment is not a rank or a verification badge.
- Empty and insufficient-data states say so. Do not ship sample numbers as if they were the customer’s analytics.

## Accessibility bar for new pages

Keyboard reach to intake fields, preview, and checkout. Visible focus. Form errors tied to fields. Loading, empty, and error states. Responsive layout at a narrow width and a desktop width. This repo has no browser test runner, so those checks are manual until a later ticket adds one. `REL-01` cannot be accepted on a screenshot of the happy path only.

## Out of scope

Do not introduce a component framework or a new font for the assessment page.
