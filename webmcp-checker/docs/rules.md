# Rules

Ruleset `chrome-162`, version `2026.12.29-2`. The source is [`rules/chrome-162.json`](../rules/chrome-162.json); a test fails if a rule is missing from this page.

| Rule | Chrome 162 | Spec draft | Points |
| --- | --- | --- | --- |
| `LEGACY_ONLY_ENTRY_POINT` | error | error | -70 |
| `OPTIONS_IN_SECOND_ARG` | error | not used | -35 |
| `OPTIONS_IN_FIRST_ARG` | not used | error | -35 |
| `LEGACY_TOOL_SHAPE` | error | error | -60 |
| `NO_AGENT_DESCRIPTION` | warning | warning | -15 |
| `INCOMPLETE_NATURAL_LANGUAGE_PROPERTIES` | error | error | -50 |
| `DEPRECATED_OPTION_NAME` | warning | warning | -10 |
| `UNREGISTER_TOOL_USED` | warning | warning | -12 |
| `PROVIDE_CONTEXT_USED` | warning | warning | -12 |
| `NO_TOOLS_REGISTERED` | error | not used | -45 |
| `REGISTRATION_REJECTED` | error | not used | -30 |
| `STALE_OR_DUPLICATE_REGISTRATION` | warning | warning | -10 |
| `OUTDATED_POLYFILL` | warning | warning | -10 |
| `POLYFILL_ONLY_REGISTRATION` | error | not used | -45 |
| `DECLARATIVE_TOOLS_TRIAL_ONLY` | warning | warning | -10 |
| `M166_REMOVAL_RISK` | info | info | 0 |

## Why each rule exists

### `LEGACY_ONLY_ENTRY_POINT`

Only the old WebMCP entry point is used.

Neither old entry point exists in Chrome 162 as planned to launch. An origin trial token keeps `document.modelContext` alive, so a site with a working token is rated "Partially works".

### `OPTIONS_IN_SECOND_ARG`

Options are in the second argument, which Chrome 162 ignores.

Chrome's `registerTool()` takes one argument. A second one is dropped without an error, so nothing tells the developer.

### `OPTIONS_IN_FIRST_ARG`

Options are in the first argument, which the spec draft ignores.

The mirror image, for spec mode. Together the two rules show the disagreement in issue #441.

### `LEGACY_TOOL_SHAPE`

The tool uses the old shape, so agents cannot see it.

Added to the brief's list. Chrome accepts the call and loses the description and schema. This is what a simple `window.toolManager ?? document.modelContext` fallback does.

### `NO_AGENT_DESCRIPTION`

A tool has no description, so agents cannot see it.

Added to the brief's list. Both APIs allow such tools for calls between pages, so this is a warning. If no tool on the page is visible to agents, the verdict is "Breaks".

### `INCOMPLETE_NATURAL_LANGUAGE_PROPERTIES`

naturalLanguageProperties is missing a required field.

Added to the brief's list. All three fields are `required` in both IDLs, and Chrome throws a `TypeError`.

### `DEPRECATED_OPTION_NAME`

An option uses its old name.

Renamed in PR #439. WebIDL ignores unknown dictionary keys, so the setting has no effect. `exposedTo` stays correct on `document.modelContext`, and the text says so.

### `UNREGISTER_TOOL_USED`

The code relies on unregisterTool().

No WebMCP object in Chrome 162 has this method.

### `PROVIDE_CONTEXT_USED`

The code relies on provideContext().

Added to the brief's list. Removed from the API, like `unregisterTool()`.

### `NO_TOOLS_REGISTERED`

WebMCP code is present but no tools registered.

Needs a browser run. If the code has a `window.toolManager` path and no other error, the verdict is "Partially works", because the tools may only appear after a sign-in or a click.

### `REGISTRATION_REJECTED`

Chrome rejected a tool registration.

Added to the brief's list. Reports Chrome's own error message.

### `STALE_OR_DUPLICATE_REGISTRATION`

A tool is registered twice or outlives its page.

A duplicate name is certain, because Chrome rejects it. A tool that stays after a route change is low confidence, because site-wide tools are meant to stay.

### `OUTDATED_POLYFILL`

A WebMCP library predates window.toolManager.

Matches the libraries in the ruleset. A version newer than the one we checked is not reported.

### `POLYFILL_ONLY_REGISTRATION`

Tools are registered with a polyfill, not the browser.

Added to the brief's list. A polyfill makes the page's code succeed, but Chrome's agent cannot see the tools.

### `DECLARATIVE_TOOLS_TRIAL_ONLY`

Form-based tools are not part of the default Chrome 162 launch.

Added to the brief's list. Form tools sit behind a separate Chrome feature.

### `M166_REMOVAL_RISK`

Depends on an API Chrome plans to remove.

Costs no points. `LEGACY_ONLY_ENTRY_POINT` already does.

## Confidence

- **High:** seen in the browser, or written directly on a global, such as `window.toolManager.registerTool(...)`.
- **Medium:** followed through variables, helper functions or arguments in minified code.
- **Low:** the object could not be identified, the script did not parse, or the problem is only in the code while the browser showed `window.toolManager` calls without it.

Low-confidence errors are listed but do not change the verdict.

## Verdict

- **No WebMCP detected:** nothing on the page registers a tool. Mentioning the API is not enough.
- **Breaks in Chrome 162:** no tool registers, or none that registers can be used by an agent.
- **Partially works:** at least one tool registers, but there is an error. Also used when the code looks right and no tool appeared.
- **Works in Chrome 162:** tools register and there are no errors. Warnings may remain.

## Score

The score starts at 100. Each rule that matches takes off its points once, however many times it matches. Medium confidence takes 75% of the points and low takes 30%. The verdict then sets a ceiling: 30 for "Breaks" and 85 for "Partially works". Every result lists the points taken. The numbers are a judgment, not a measurement, and can be changed in the ruleset.

## Changing the rules

The analyzers report plain facts, called signals, such as "`signal` is in argument 2 on `window.toolManager`". Each rule lists the signal and the attribute values it matches. If Chrome or the spec moves the options, edit the severities or `where` values in the JSON file, raise `version`, and run the tests. A new kind of fact still needs code.

Library entries hold `checkedVersion`, the newest version we searched for `toolManager`. When a library adds support, set `firstToolManagerVersion`.
