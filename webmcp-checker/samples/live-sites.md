# WebMCP check: https://gitbook.com/docs

Checked 2026-12-29T08:58:54.999Z with Chrome 162.0.8243.0, ruleset chrome-162 2026.12.29-2.

| Checked against | Result | Score |
| --- | --- | --- |
| Chrome 162 | Breaks in Chrome 162 | 0 |
| Spec draft | Does not match the spec draft | 30 |

**Ready for Chrome 166:** No. The page has no window.toolManager path, so its tools stop working when Chrome removes the old API, planned for around Chrome 166.

**Tools registered in Chrome 162:** 0 (3 with the old API turned back on)

## Chrome 162: Breaks in Chrome 162

No tools registered. Main problem: Only the old WebMCP entry point is used.

Score 0: Starting score 100, LEGACY_ONLY_ENTRY_POINT -70, NO_TOOLS_REGISTERED -45, Scores stop at 0 +15.

### ERROR: Only the old WebMCP entry point is used

`LEGACY_ONLY_ENTRY_POINT`, high confidence

The page registers tools through document.modelContext and never through window.toolManager. navigator.modelContext does not exist in Chrome 162. document.modelContext exists only behind a flag or with a valid WebMCP origin trial token.

**Fix:** Register through window.toolManager first and keep the old entry point only as a fallback. The tool shape changed too: description and schemas now go inside naturalLanguageProperties.

```js
if (window.toolManager) {
  await window.toolManager.registerTool({
    name: 'search',
    execute,
    naturalLanguageProperties: { description, inputSchema, outputSchema },
    signal,
  });
} else if (document.modelContext) {
  await document.modelContext.registerTool({ name: 'search', description, inputSchema, execute }, { signal });
}
```

- https://static-2v.gitbook.com/\_next/static/chunks/5319-79dd20266a7cf717.js?dpl=p-9cb7e14072d609c63ca9af2d2a9622:1:3094 \(offset 3093\)<br>`function i(e){let{mcpURL:t}=e;return a.useEffect(()=>{let e=document.modelContext;if(!e)return;let a=new AbortController,`
- Seen in the browser: Called document.modelContext.registerTool\("searchDocumentation"\)
- Seen in the browser: Called document.modelContext.registerTool\("getPage"\)
- Seen in the browser: Called document.modelContext.registerTool\("sendFeedback"\)

### ERROR: WebMCP code is present but no tools registered

`NO_TOOLS_REGISTERED`, high confidence

The page contains WebMCP code, but no tool was registered with the browser while the checker watched. Tools that need a sign-in, a click or a longer wait would not appear.

**Fix:** Register tools on page load where possible. If they load late, tell the browser to wait with waitForToolsUntil\(\).

```js
window.toolManager.waitForToolsUntil(registerAllTools());
```

### INFO: Depends on an API Chrome plans to remove

`M166_REMOVAL_RISK`, high confidence

document.modelContext is available only through an origin trial extended to milestone 166. Chrome plans to remove it around then.

**Fix:** Add a window.toolManager path before Chrome 166.

```js
const usesNewApi = 'toolManager' in window;
```

## Spec draft: Does not match the spec draft

Main problem: Only the old WebMCP entry point is used.

Score 30: Starting score 100, LEGACY_ONLY_ENTRY_POINT -70.

### ERROR: Only the old WebMCP entry point is used

`LEGACY_ONLY_ENTRY_POINT`, high confidence

The page registers tools through document.modelContext and never through window.toolManager. navigator.modelContext does not exist in Chrome 162. document.modelContext exists only behind a flag or with a valid WebMCP origin trial token.

**Fix:** Register through window.toolManager first and keep the old entry point only as a fallback. The tool shape changed too: description and schemas now go inside naturalLanguageProperties.

```js
if (window.toolManager) {
  await window.toolManager.registerTool({
    name: 'search',
    execute,
    naturalLanguageProperties: { description, inputSchema, outputSchema },
    signal,
  });
} else if (document.modelContext) {
  await document.modelContext.registerTool({ name: 'search', description, inputSchema, execute }, { signal });
}
```

- https://static-2v.gitbook.com/\_next/static/chunks/5319-79dd20266a7cf717.js?dpl=p-9cb7e14072d609c63ca9af2d2a9622:1:3094 \(offset 3093\)<br>`function i(e){let{mcpURL:t}=e;return a.useEffect(()=>{let e=document.modelContext;if(!e)return;let a=new AbortController,`
- Seen in the browser: Called document.modelContext.registerTool\("searchDocumentation"\)
- Seen in the browser: Called document.modelContext.registerTool\("getPage"\)
- Seen in the browser: Called document.modelContext.registerTool\("sendFeedback"\)

### INFO: Depends on an API Chrome plans to remove

`M166_REMOVAL_RISK`, high confidence

document.modelContext is available only through an origin trial extended to milestone 166. Chrome plans to remove it around then.

**Fix:** Add a window.toolManager path before Chrome 166.

```js
const usesNewApi = 'toolManager' in window;
```

## Notes

- 97 of 122 scripts are minified. Code findings in them are less certain than what the checker saw in the browser.

This describes one page load at one point in time. The WebMCP spec and Chrome may both change before Chrome 162 ships.

# WebMCP check: https://heroesprint.eu/

Checked 2026-12-29T08:58:56.325Z with Chrome 162.0.8243.0, ruleset chrome-162 2026.12.29-2.

| Checked against | Result | Score |
| --- | --- | --- |
| Chrome 162 | Partially works | 20 |
| Spec draft | Does not match the spec draft | 20 |

**Ready for Chrome 166:** No. The page has no window.toolManager path, so its tools stop working when Chrome removes the old API, planned for around Chrome 166.

**Tools registered in Chrome 162:** 19 (19 with the old API turned back on)

- `accept_cart_review`
- `cancel_cart_review`
- `confirm_order_for_payment`
- `find_checkout_location`
- `get_cart_handoff_status`
- `get_order_result`
- `get_product_options`
- `get_registration_status`
- `open_checkout`
- `open_registration`
- `prepare_cart`
- `prepare_registration`
- `quote_product`
- `quote_shipping`
- `registration_requirements`
- `review_order`
- `search_catalog`
- `set_order_delivery`
- `show_catalog_results`

## Chrome 162: Partially works

19 tools registered. Main problem: Only the old WebMCP entry point is used.

Score 20: Starting score 100, LEGACY_ONLY_ENTRY_POINT -70, DECLARATIVE_TOOLS_TRIAL_ONLY -10.

### ERROR: Only the old WebMCP entry point is used

`LEGACY_ONLY_ENTRY_POINT`, high confidence

The page registers tools through document.modelContext, navigator.modelContext and never through window.toolManager. navigator.modelContext does not exist in Chrome 162. document.modelContext exists only behind a flag or with a valid WebMCP origin trial token.

**Fix:** Register through window.toolManager first and keep the old entry point only as a fallback. The tool shape changed too: description and schemas now go inside naturalLanguageProperties.

```js
if (window.toolManager) {
  await window.toolManager.registerTool({
    name: 'search',
    execute,
    naturalLanguageProperties: { description, inputSchema, outputSchema },
    signal,
  });
} else if (document.modelContext) {
  await document.modelContext.registerTool({ name: 'search', description, inputSchema, execute }, { signal });
}
```

- https://www.heroesprint.eu/assets/index-C9v4SUow.js:69:47025 \(offset 740938\)<br>`thname:I.pathname,search:I.search},{replace:!0})},_t)}),m&&(document.modelContext||navigator.modelContext)?.registerTool&`
- https://www.heroesprint.eu/assets/index-C9v4SUow.js:69:47048 \(offset 740961\)<br>`h:I.search},{replace:!0})},_t)}),m&&(document.modelContext||navigator.modelContext)?.registerTool&&document.getElementById`
- https://www.heroesprint.eu/api/catalog-assistant/browser.js:3:19<br>`const context = document.modelContext || navigator.modelContext; if (!conte`
- https://www.heroesprint.eu/api/catalog-assistant/browser.js:3:44<br>`const context = document.modelContext || navigator.modelContext; if (!context?.registerTool) return;`
- https://www.heroesprint.eu/assets/WebMcpShopping-BplCJb5k.js:2:17469 \(offset 17776\)<br>`ted:ae}=F(),U=(0,h.useRef)(null);(0,h.useEffect)(()=>{let t=document.modelContext||navigator.modelContext,n=document.getE`
- https://www.heroesprint.eu/assets/WebMcpShopping-BplCJb5k.js:2:17492 \(offset 17799\)<br>`ef)(null);(0,h.useEffect)(()=>{let t=document.modelContext||navigator.modelContext,n=document.getElementById('hp-commerce-`

### WARNING: Form-based tools are not part of the default Chrome 162 launch

`DECLARATIVE_TOOLS_TRIAL_ONLY`, high confidence

The page marks up "show\_catalog\_results" with toolname. In Chrome 162.0.8243.0 this needs a flag or the WebMCP origin trial, separate from window.toolManager. The spec draft does not define it yet; only an explainer does.

**Fix:** Also register the same action through window.toolManager.

```js
<form toolname="search" tooldescription="Search the catalog">
  <input name="q" toolparamdescription="Search words">
</form>
```

- Seen in the browser: Form with toolname="show\_catalog\_results" in the rendered page

### INFO: Depends on an API Chrome plans to remove

`M166_REMOVAL_RISK`, high confidence

document.modelContext is available only through an origin trial extended to milestone 166. Chrome plans to remove it around then.

**Fix:** Add a window.toolManager path before Chrome 166.

```js
const usesNewApi = 'toolManager' in window;
```

## Spec draft: Does not match the spec draft

Main problem: Only the old WebMCP entry point is used.

Score 20: Starting score 100, LEGACY_ONLY_ENTRY_POINT -70, DECLARATIVE_TOOLS_TRIAL_ONLY -10.

### ERROR: Only the old WebMCP entry point is used

`LEGACY_ONLY_ENTRY_POINT`, high confidence

The page registers tools through document.modelContext, navigator.modelContext and never through window.toolManager. navigator.modelContext does not exist in Chrome 162. document.modelContext exists only behind a flag or with a valid WebMCP origin trial token.

**Fix:** Register through window.toolManager first and keep the old entry point only as a fallback. The tool shape changed too: description and schemas now go inside naturalLanguageProperties.

```js
if (window.toolManager) {
  await window.toolManager.registerTool({
    name: 'search',
    execute,
    naturalLanguageProperties: { description, inputSchema, outputSchema },
    signal,
  });
} else if (document.modelContext) {
  await document.modelContext.registerTool({ name: 'search', description, inputSchema, execute }, { signal });
}
```

- https://www.heroesprint.eu/assets/index-C9v4SUow.js:69:47025 \(offset 740938\)<br>`thname:I.pathname,search:I.search},{replace:!0})},_t)}),m&&(document.modelContext||navigator.modelContext)?.registerTool&`
- https://www.heroesprint.eu/assets/index-C9v4SUow.js:69:47048 \(offset 740961\)<br>`h:I.search},{replace:!0})},_t)}),m&&(document.modelContext||navigator.modelContext)?.registerTool&&document.getElementById`
- https://www.heroesprint.eu/api/catalog-assistant/browser.js:3:19<br>`const context = document.modelContext || navigator.modelContext; if (!conte`
- https://www.heroesprint.eu/api/catalog-assistant/browser.js:3:44<br>`const context = document.modelContext || navigator.modelContext; if (!context?.registerTool) return;`
- https://www.heroesprint.eu/assets/WebMcpShopping-BplCJb5k.js:2:17469 \(offset 17776\)<br>`ted:ae}=F(),U=(0,h.useRef)(null);(0,h.useEffect)(()=>{let t=document.modelContext||navigator.modelContext,n=document.getE`
- https://www.heroesprint.eu/assets/WebMcpShopping-BplCJb5k.js:2:17492 \(offset 17799\)<br>`ef)(null);(0,h.useEffect)(()=>{let t=document.modelContext||navigator.modelContext,n=document.getElementById('hp-commerce-`

### WARNING: Form-based tools are not part of the default Chrome 162 launch

`DECLARATIVE_TOOLS_TRIAL_ONLY`, high confidence

The page marks up "show\_catalog\_results" with toolname. In Chrome 162.0.8243.0 this needs a flag or the WebMCP origin trial, separate from window.toolManager. The spec draft does not define it yet; only an explainer does.

**Fix:** Also register the same action through window.toolManager.

```js
<form toolname="search" tooldescription="Search the catalog">
  <input name="q" toolparamdescription="Search words">
</form>
```

- Seen in the browser: Form with toolname="show\_catalog\_results" in the rendered page

### INFO: Depends on an API Chrome plans to remove

`M166_REMOVAL_RISK`, high confidence

document.modelContext is available only through an origin trial extended to milestone 166. Chrome plans to remove it around then.

**Fix:** Add a window.toolManager path before Chrome 166.

```js
const usesNewApi = 'toolManager' in window;
```

## Notes

- 58 of 78 scripts are minified. Code findings in them are less certain than what the checker saw in the browser.
- 70 linked scripts that the page did not load were left unread, to limit requests to the site.

This describes one page load at one point in time. The WebMCP spec and Chrome may both change before Chrome 162 ships.

# WebMCP check: https://iquota.io/

Checked 2026-12-29T08:58:49.772Z with Chrome 162.0.8243.0, ruleset chrome-162 2026.12.29-2.

| Checked against | Result | Score |
| --- | --- | --- |
| Chrome 162 | Breaks in Chrome 162 | 0 |
| Spec draft | Does not match the spec draft | 30 |

**Ready for Chrome 166:** No. The page has no window.toolManager path, so its tools stop working when Chrome removes the old API, planned for around Chrome 166.

**Tools registered in Chrome 162:** 0 (1 with the old API turned back on)

## Chrome 162: Breaks in Chrome 162

No tools registered. Main problem: Only the old WebMCP entry point is used.

Score 0: Starting score 100, LEGACY_ONLY_ENTRY_POINT -70, NO_TOOLS_REGISTERED -45, Scores stop at 0 +15.

### ERROR: Only the old WebMCP entry point is used

`LEGACY_ONLY_ENTRY_POINT`, high confidence

The page registers tools through document.modelContext and never through window.toolManager. navigator.modelContext does not exist in Chrome 162. document.modelContext exists only behind a flag or with a valid WebMCP origin trial token.

**Fix:** Register through window.toolManager first and keep the old entry point only as a fallback. The tool shape changed too: description and schemas now go inside naturalLanguageProperties.

```js
if (window.toolManager) {
  await window.toolManager.registerTool({
    name: 'search',
    execute,
    naturalLanguageProperties: { description, inputSchema, outputSchema },
    signal,
  });
} else if (document.modelContext) {
  await document.modelContext.registerTool({ name: 'search', description, inputSchema, execute }, { signal });
}
```

- https://iquota.io/static/webmcp.js?v=1:6:12<br>`var mc = document.modelContext; if (!mc || typeof mc.registerTool !=`
- Seen in the browser: Called document.modelContext.registerTool\("search\_stays"\)

### ERROR: WebMCP code is present but no tools registered

`NO_TOOLS_REGISTERED`, high confidence

The page contains WebMCP code, but no tool was registered with the browser while the checker watched. Tools that need a sign-in, a click or a longer wait would not appear.

**Fix:** Register tools on page load where possible. If they load late, tell the browser to wait with waitForToolsUntil\(\).

```js
window.toolManager.waitForToolsUntil(registerAllTools());
```

### INFO: Depends on an API Chrome plans to remove

`M166_REMOVAL_RISK`, high confidence

document.modelContext is available only through an origin trial extended to milestone 166. Chrome plans to remove it around then.

**Fix:** Add a window.toolManager path before Chrome 166.

```js
const usesNewApi = 'toolManager' in window;
```

## Spec draft: Does not match the spec draft

Main problem: Only the old WebMCP entry point is used.

Score 30: Starting score 100, LEGACY_ONLY_ENTRY_POINT -70.

### ERROR: Only the old WebMCP entry point is used

`LEGACY_ONLY_ENTRY_POINT`, high confidence

The page registers tools through document.modelContext and never through window.toolManager. navigator.modelContext does not exist in Chrome 162. document.modelContext exists only behind a flag or with a valid WebMCP origin trial token.

**Fix:** Register through window.toolManager first and keep the old entry point only as a fallback. The tool shape changed too: description and schemas now go inside naturalLanguageProperties.

```js
if (window.toolManager) {
  await window.toolManager.registerTool({
    name: 'search',
    execute,
    naturalLanguageProperties: { description, inputSchema, outputSchema },
    signal,
  });
} else if (document.modelContext) {
  await document.modelContext.registerTool({ name: 'search', description, inputSchema, execute }, { signal });
}
```

- https://iquota.io/static/webmcp.js?v=1:6:12<br>`var mc = document.modelContext; if (!mc || typeof mc.registerTool !=`
- Seen in the browser: Called document.modelContext.registerTool\("search\_stays"\)

### INFO: Depends on an API Chrome plans to remove

`M166_REMOVAL_RISK`, high confidence

document.modelContext is available only through an origin trial extended to milestone 166. Chrome plans to remove it around then.

**Fix:** Add a window.toolManager path before Chrome 166.

```js
const usesNewApi = 'toolManager' in window;
```

This describes one page load at one point in time. The WebMCP spec and Chrome may both change before Chrome 162 ships.

# WebMCP check: https://thumbgate.ai/

Checked 2026-12-29T08:59:02.058Z with Chrome 162.0.8243.0, ruleset chrome-162 2026.12.29-2.

| Checked against | Result | Score |
| --- | --- | --- |
| Chrome 162 | Partially works | 30 |
| Spec draft | Does not match the spec draft | 30 |

**Ready for Chrome 166:** No. The page has no window.toolManager path, so its tools stop working when Chrome removes the old API, planned for around Chrome 166.

**Tools registered in Chrome 162:** 6 (6 with the old API turned back on)

- `thumbgate_get_discovery_links`
- `thumbgate_get_install_command`
- `thumbgate_get_pricing_summary`
- `thumbgate_get_product_overview`
- `thumbgate_get_service_health`
- `thumbgate_list_blocked_actions`

## Chrome 162: Partially works

6 tools registered. Main problem: Only the old WebMCP entry point is used.

Score 30: Starting score 100, LEGACY_ONLY_ENTRY_POINT -70.

### ERROR: Only the old WebMCP entry point is used

`LEGACY_ONLY_ENTRY_POINT`, high confidence

The page registers tools through document.modelContext and never through window.toolManager. navigator.modelContext does not exist in Chrome 162. document.modelContext exists only behind a flag or with a valid WebMCP origin trial token.

**Fix:** Register through window.toolManager first and keep the old entry point only as a fallback. The tool shape changed too: description and schemas now go inside naturalLanguageProperties.

```js
if (window.toolManager) {
  await window.toolManager.registerTool({
    name: 'search',
    execute,
    naturalLanguageProperties: { description, inputSchema, outputSchema },
    signal,
  });
} else if (document.modelContext) {
  await document.modelContext.registerTool({ name: 'search', description, inputSchema, execute }, { signal });
}
```

- https://thumbgate.ai/js/webmcp.js:17:48<br>`var ctx = typeof document !== 'undefined' && document.modelContext; if (!ctx || typeof ctx.registerTool`
- Seen in the browser: Called document.modelContext.registerTool\("thumbgate\_get\_product\_overview"\)
- Seen in the browser: Called document.modelContext.registerTool\("thumbgate\_get\_install\_command"\)
- Seen in the browser: Called document.modelContext.registerTool\("thumbgate\_list\_blocked\_actions"\)
- Seen in the browser: Called document.modelContext.registerTool\("thumbgate\_get\_pricing\_summary"\)
- Seen in the browser: Called document.modelContext.registerTool\("thumbgate\_get\_service\_health"\)

### INFO: Depends on an API Chrome plans to remove

`M166_REMOVAL_RISK`, high confidence

document.modelContext is available only through an origin trial extended to milestone 166. Chrome plans to remove it around then.

**Fix:** Add a window.toolManager path before Chrome 166.

```js
const usesNewApi = 'toolManager' in window;
```

## Spec draft: Does not match the spec draft

Main problem: Only the old WebMCP entry point is used.

Score 30: Starting score 100, LEGACY_ONLY_ENTRY_POINT -70.

### ERROR: Only the old WebMCP entry point is used

`LEGACY_ONLY_ENTRY_POINT`, high confidence

The page registers tools through document.modelContext and never through window.toolManager. navigator.modelContext does not exist in Chrome 162. document.modelContext exists only behind a flag or with a valid WebMCP origin trial token.

**Fix:** Register through window.toolManager first and keep the old entry point only as a fallback. The tool shape changed too: description and schemas now go inside naturalLanguageProperties.

```js
if (window.toolManager) {
  await window.toolManager.registerTool({
    name: 'search',
    execute,
    naturalLanguageProperties: { description, inputSchema, outputSchema },
    signal,
  });
} else if (document.modelContext) {
  await document.modelContext.registerTool({ name: 'search', description, inputSchema, execute }, { signal });
}
```

- https://thumbgate.ai/js/webmcp.js:17:48<br>`var ctx = typeof document !== 'undefined' && document.modelContext; if (!ctx || typeof ctx.registerTool`
- Seen in the browser: Called document.modelContext.registerTool\("thumbgate\_get\_product\_overview"\)
- Seen in the browser: Called document.modelContext.registerTool\("thumbgate\_get\_install\_command"\)
- Seen in the browser: Called document.modelContext.registerTool\("thumbgate\_list\_blocked\_actions"\)
- Seen in the browser: Called document.modelContext.registerTool\("thumbgate\_get\_pricing\_summary"\)
- Seen in the browser: Called document.modelContext.registerTool\("thumbgate\_get\_service\_health"\)

### INFO: Depends on an API Chrome plans to remove

`M166_REMOVAL_RISK`, high confidence

document.modelContext is available only through an origin trial extended to milestone 166. Chrome plans to remove it around then.

**Fix:** Add a window.toolManager path before Chrome 166.

```js
const usesNewApi = 'toolManager' in window;
```

## Notes

- 2 of 20 scripts are minified. Code findings in them are less certain than what the checker saw in the browser.

This describes one page load at one point in time. The WebMCP spec and Chrome may both change before Chrome 162 ships.

# WebMCP check: https://the40thieves.dev/

Checked 2026-12-29T08:59:08.111Z with Chrome 162.0.8243.0, ruleset chrome-162 2026.12.29-2.

| Checked against | Result | Score |
| --- | --- | --- |
| Chrome 162 | Works in Chrome 162 | 100 |
| Spec draft | Matches the spec draft | 89 |

**Ready for Chrome 166:** Yes. Tools register through window.toolManager and do not need the old API.

**Tools registered in Chrome 162:** 2 (2 with the old API turned back on)

- `get_install`
- `search_projects`

## Chrome 162: Works in Chrome 162

2 tools registered.

Score 100: Starting score 100.

## Spec draft: Matches the spec draft

The code matches the current spec draft.

Score 89: Starting score 100, OPTIONS_IN_FIRST_ARG -11.

### ERROR: Options are in the first argument, which the spec draft ignores

`OPTIONS_IN_FIRST_ARG`, low confidence

The spec draft reads signal from the second argument of registerTool\(\). A browser that follows the draft would ignore them in the first argument. This is correct for Chrome 162.

**Fix:** Pass the options in both places until Chrome and the spec agree.

```js
const options = { signal, exposedToOrigins };
await window.toolManager.registerTool({ ...tool, ...options }, options);
```

- https://the40thieves.dev/\_astro/Base.astro\_astro\_type\_script\_index\_2\_lang.CcmU\_ltl.js:2:1185 \(offset 1328\): signal is in the first argument<br>`eturn e.registerTool({name:t,execute:n,...o?.signal?{signal:o.signal}:{},naturalLanguageProperties:{descript`

## Notes

- 29 of 39 scripts are minified. Code findings in them are less certain than what the checker saw in the browser.

This describes one page load at one point in time. The WebMCP spec and Chrome may both change before Chrome 162 ships.

