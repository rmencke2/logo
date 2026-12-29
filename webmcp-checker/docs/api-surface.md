# WebMCP API surface: Chrome 162 and the spec draft

Checked on 29 December 2026 against these pinned sources:

- Chromium tag `162.0.8243.0`, folder [`core/script_tools`](https://github.com/chromium/chromium/tree/162.0.8243.0/third_party/blink/renderer/core/script_tools)
- Spec `index.bs` at [`33c77fa`](https://github.com/webmachinelearning/webmcp/blob/33c77fa7c2a20c1fec95dfae0eb287041d5b7980/index.bs), which was `main` on that date
- Issues [#441](https://github.com/webmachinelearning/webmcp/issues/441) and [#392](https://github.com/webmachinelearning/webmcp/issues/392) (both open), and [PR #439](https://github.com/webmachinelearning/webmcp/pull/439) (merged 24 December 2026)
- [Chrome Status entry](https://chromestatus.com/feature/5117755740913664) and the [Intent to Ship](https://groups.google.com/a/chromium.org/d/msgid/blink-dev/6b2c43b9.f867d218.4557.05a3.GAE%40google.com) of 23 December 2026

"Observed" means we ran the call in `chrome-headless-shell` 162.0.8243.0 (macOS arm64) and recorded the result.

## Where this contradicts the project brief

1. **`navigator.modelContext` is already gone in Chrome 162.** The only `modelContext` attribute is on `Document` ([IDL](https://github.com/chromium/chromium/blob/162.0.8243.0/third_party/blink/renderer/core/script_tools/model_context_supplement.idl#L10-L12)). Observed: `'modelContext' in navigator` is `false` with every WebMCP flag we tried. A site that uses only this entry point breaks now, not in M166.
2. **`window.toolManager` is off by default in 162.0.8243.0.** `WebMCPv2` has status `experimental` ([source](https://github.com/chromium/chromium/blob/162.0.8243.0/third_party/blink/renderer/platform/runtime_enabled_features.json5#L8755-L8765)). Observed: with no flags, none of the three entry points exist. Shipping in M162 is still a plan. The checker passes `--enable-features=WebMCPv2` to model it.
3. **The tool shape changed as well as the entry point.** `description` and `inputSchema` moved into `naturalLanguageProperties`, where `outputSchema` is also required. Observed: the old shape is accepted by `toolManager.registerTool()`, but the tool ends up with an empty description and no schema. The spec says only tools with natural language properties reach the browser's agent. This is the easiest mistake to miss, so it has its own rule, `LEGACY_TOOL_SHAPE`.
4. **`composedUnderAncestorOrigins` is also in the first argument in Chrome**, along with `signal` and `exposedToOrigins`.
5. **Form-based tools are not in `index.bs`.** They are described only in [`declarative-api-explainer.md`](https://github.com/webmachinelearning/webmcp/blob/33c77fa7c2a20c1fec95dfae0eb287041d5b7980/declarative-api-explainer.md). In Chrome they sit behind a separate feature, `DeclarativeWebMCP`, which the origin trial also turns on.
6. **The M166 date is the end of an origin trial.** Chrome Status extends the old API's trial to milestone 166, and also says "removal in M166". Whether 166 is the last version with the API or the first without it is not clear, so the checker says "around" 166.

The rest of the brief matches the sources: options are in the first argument in Chrome and the second in the spec, PR #439 made both renames, and aborting `signal` is the only way to unregister.

## Entry points in Chrome 162.0.8243.0

| Entry point | No flags | `WebMCPv2` on (planned launch) | Origin trial or `WebMCP` flag |
| --- | --- | --- | --- |
| `window.toolManager` | absent | present | absent unless `WebMCPv2` is also on |
| `document.modelContext` | absent | absent | present |
| `navigator.modelContext` | absent | absent | absent |

The flag columns are observed. The origin trial mapping comes from `origin_trial_feature_name: "WebMCP"` in [the feature list](https://github.com/chromium/chromium/blob/162.0.8243.0/third_party/blink/renderer/platform/runtime_enabled_features.json5#L8706-L8723).

## `toolManager.registerTool()`

Chrome ([`tool_manager.idl` line 13](https://github.com/chromium/chromium/blob/162.0.8243.0/third_party/blink/renderer/core/script_tools/tool_manager.idl#L13), [`tool_manager_tool.idl` lines 7–27](https://github.com/chromium/chromium/blob/162.0.8243.0/third_party/blink/renderer/core/script_tools/tool_manager_tool.idl#L7-L27)):

```webidl
Promise<undefined> registerTool(ToolManagerTool tool);

dictionary ToolManagerTool {
  required DOMString name;
  required ToolExecuteCallback execute;
  NaturalLanguageProperties naturalLanguageProperties;
  sequence<USVString> exposedToOrigins = [];
  sequence<USVString> composedUnderAncestorOrigins = [];
  AbortSignal signal;
};
```

Spec draft ([line 1078](https://github.com/webmachinelearning/webmcp/blob/33c77fa7c2a20c1fec95dfae0eb287041d5b7980/index.bs#L1078), [lines 1357–1361](https://github.com/webmachinelearning/webmcp/blob/33c77fa7c2a20c1fec95dfae0eb287041d5b7980/index.bs#L1357-L1361), [lines 1554–1558](https://github.com/webmachinelearning/webmcp/blob/33c77fa7c2a20c1fec95dfae0eb287041d5b7980/index.bs#L1554-L1558)):

```webidl
Promise<undefined> registerTool(ToolManagerTool tool, optional ToolManagerRegisterToolOptions options = {});

dictionary ToolManagerTool {
  required DOMString name;
  NaturalLanguageProperties naturalLanguageProperties;
  required ToolExecuteCallback execute;
};

dictionary ToolManagerRegisterToolOptions {
  sequence<USVString> exposedToOrigins = [];
  sequence<USVString> composedUnderAncestorOrigins = [];
  AbortSignal signal;
};
```

Both define the same `NaturalLanguageProperties`: `description`, `inputSchema` and `outputSchema` are required, `title` and `annotations` are optional.

### Observed results

| Call to `toolManager.registerTool()` | Result in 162.0.8243.0 |
| --- | --- |
| `signal` in the first argument, then abort | Registers, and the abort removes the tool |
| `signal` in the second argument, then abort | Registers, and the tool **stays** after the abort |
| Insecure origin in first-argument `exposedToOrigins` | `SecurityError` |
| Insecure origin in second-argument `exposedToOrigins` | Registers, because the argument is never read |
| `exposedTo` in the first argument | Registers, because the unknown key is ignored |
| Old shape with top-level `description` and `inputSchema` | Registers with an empty description and `inputSchema: null` |
| `naturalLanguageProperties` without `outputSchema` | `TypeError` |
| Name already registered | `InvalidStateError: Duplicate tool name` |
| Name containing a space | `InvalidStateError: Invalid tool name` |

`ToolManager` has `registerTool` and `waitForToolsUntil` (plus `resumeTool` behind another flag). It has no `unregisterTool`, `provideContext` or `getTools`.

## `document.modelContext` in Chrome 162

[`model_context.idl`](https://github.com/chromium/chromium/blob/162.0.8243.0/third_party/blink/renderer/core/script_tools/model_context.idl#L7-L63) keeps the old two-argument form, `registerTool(tool, { signal, exposedTo })`, with top-level `description` and `inputSchema`. Second-argument options and the name `exposedTo` are therefore **correct on this entry point**. The checker reports `OPTIONS_IN_SECOND_ARG` only for calls that can reach `toolManager`. This interface has no `unregisterTool` or `provideContext` either.

## Reading tools without running them

`new ToolSource(window).tools` lists registered tools with their name, description and schemas ([`tool_source.idl`](https://github.com/chromium/chromium/blob/162.0.8243.0/third_party/blink/renderer/core/script_tools/tool_source.idl#L12-L24)). The checker reads this list and never calls `Tool.execute()`.

## Form markup

Chromium recognizes `toolname`, `tooltitle`, `tooldescription`, `toolautosubmit` and `toolparamdescription` ([attribute list](https://github.com/chromium/chromium/blob/162.0.8243.0/third_party/blink/renderer/core/html/html_attribute_names.json5#L391-L395)). Observed: a `toolname` form is not listed as a tool with only `WebMCPv2` on, and is listed with experimental features on.

## Libraries

We searched the latest published packages for `toolManager` on 29 December 2026: `@mcp-b/global` 7.1.2, `@mcp-b/webmcp-polyfill` 7.1.2, `@mcp-b/react-webmcp` 7.1.2, `@w3c/webmcp-polyfill` 0.2.2 and `use-webmcp-tool` 0.5.0. None mention it. See [rules.md](rules.md) for how versions are matched.
