# Submit flow: design guide

The screenshots show layout, hierarchy and tone. All names, data and addresses in them are examples. Where a screenshot and PROMPT.md disagree, PROMPT.md wins.

## Principles
1. One thing to do per screen.
2. Fill in for the owner; ask only for what we cannot find.
3. Every failure has a way to finish.
4. Say plainly how a listing was checked. Never imply it is safe.

## Colours
| Use | Text | Background |
|---|---|---|
| Body | #17181D | #FAFAF7 |
| Secondary text | #5C5E66 | |
| Primary button, links | #FFFFFF / #2456D6 | #2456D6 (button) |
| Card | #17181D | #FFFFFF, border #E4E3DD |
| Input border | | #C9C8C1 |
| Code block | #FFFFFF | #17181D |
| MCP tag | #1B3F9C | #E7EDFC |
| WebMCP tag | #0B5F63 | #DDF1F1 |
| Label: checked | #11603A | #E2F4E9 |
| Label: from owner | #1B3F9C | #E7EDFC |
| Label: login needed | #8A4B00 | #FFF1DC |
| Label: neutral | #45474F | #ECEBE6 |

## Type
Bricolage Grotesque (400, 600, 700). DM Mono (400, 500) for pasted input, code and tool names.
- Page heading: 48px desktop / 34px mobile on step 1; 30px on later steps.
- Body 15–17px. Field labels 14px semibold. Never below 13px, tags excepted (12px).

## Layout
- One centred column, max 640px, 20px side padding, 16px between blocks.
- Radius: cards 14px, buttons and inputs 8px, tags 6px.
- Inputs 48px high. Buttons at least 46px, primary 50px. Tap targets at least 44px.
- On mobile the step 1 button stacks under the input, and the header keeps only the logo and "+ Add yours".

## Components
- **Primary button:** solid blue, one per screen. In step 2 it is "Submit listing".
- **Secondary button:** white with a dark border.
- **Option card:** title, one line of explanation, then its control.
- **Tool list:** bordered card, tool name in mono, description below.
- **Label line:** "Listing will show: [label]" above the email field.

## Every step 2 ends the same way
Name, what it does, category, label line, email, unchecked newsletter box, "Submit listing".

## States not shown in the screenshots (build them)
- **Checking:** disable the button, say what is happening ("Connecting…", "Reading the tools…"). No counters starting at zero. After 15 seconds offer "Fill it in myself".
- **Field errors:** under the field, saying how to fix it. Keep what was typed.
- **Check failed:** say what failed in plain words and show the manual way to finish.
- **Submitting:** block double submits.
- **Focus:** a visible outline on every control.

## Screens
| File | Screen |
|---|---|
| 01-start | Step 1 |
| 02-remote-no-login | Step 2, server answered |
| 03-remote-needs-login | Step 2, login needed |
| 04-local-server | Step 2, local server |
| 05-github-repo | Step 2, GitHub repo |
| 06-other-cases | A collection of separate states, not one page: already listed, WebMCP, private address, no answer |
| 07-done | Step 3 (use the site's existing badge code, not the one shown) |
