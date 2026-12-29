# Sample run: fixtures

Chrome for Testing 162.0.8243.0. Each fixture runs as readable modules and as a minified bundle (`-min`).

| Fixture | Chrome 162 | Score | Spec draft | Score | Tools | With old API | Chrome 162 findings |
| --- | --- | --- | --- | --- | --- | --- | --- |
| navigator-only | Breaks in Chrome 162 | 0 | Does not match the spec draft | 30 | 0 | 1 | `LEGACY_ONLY_ENTRY_POINT`, `NO_TOOLS_REGISTERED` |
| navigator-only-min | Breaks in Chrome 162 | 0 | Does not match the spec draft | 30 | 0 | 1 | `LEGACY_ONLY_ENTRY_POINT`, `NO_TOOLS_REGISTERED` |
| document-only | Breaks in Chrome 162 | 0 | Does not match the spec draft | 30 | 0 | 1 | `LEGACY_ONLY_ENTRY_POINT`, `NO_TOOLS_REGISTERED`, `M166_REMOVAL_RISK` |
| document-only-min | Breaks in Chrome 162 | 0 | Does not match the spec draft | 30 | 0 | 1 | `LEGACY_ONLY_ENTRY_POINT`, `NO_TOOLS_REGISTERED`, `M166_REMOVAL_RISK` |
| first-arg | Works in Chrome 162 | 100 | Partially matches the spec draft | 65 | 1 | – | none |
| first-arg-min | Works in Chrome 162 | 100 | Partially matches the spec draft | 65 | 1 | – | none |
| second-arg | Partially works | 65 | Matches the spec draft | 100 | 1 | – | `OPTIONS_IN_SECOND_ARG` |
| second-arg-min | Partially works | 65 | Matches the spec draft | 100 | 1 | – | `OPTIONS_IN_SECOND_ARG` |
| fallback-chain | Works in Chrome 162 | 100 | Matches the spec draft | 100 | 2 | 2 | none |
| fallback-chain-min | Works in Chrome 162 | 100 | Matches the spec draft | 100 | 2 | 2 | none |
| naive-fallback | Breaks in Chrome 162 | 30 | Does not match the spec draft | 30 | 1 | 1 | `LEGACY_TOOL_SHAPE` |
| naive-fallback-min | Breaks in Chrome 162 | 30 | Does not match the spec draft | 30 | 1 | 1 | `LEGACY_TOOL_SHAPE` |
| deprecated-names | Works in Chrome 162 | 90 | Matches the spec draft | 90 | 1 | – | `DEPRECATED_OPTION_NAME` |
| deprecated-names-min | Works in Chrome 162 | 90 | Matches the spec draft | 90 | 1 | – | `DEPRECATED_OPTION_NAME` |
| unregister-tool | Works in Chrome 162 | 88 | Matches the spec draft | 88 | 1 | – | `UNREGISTER_TOOL_USED` |
| unregister-tool-min | Works in Chrome 162 | 88 | Matches the spec draft | 88 | 1 | – | `UNREGISTER_TOOL_USED` |
| duplicate | Works in Chrome 162 | 90 | Matches the spec draft | 90 | 1 | – | `STALE_OR_DUPLICATE_REGISTRATION` |
| duplicate-min | Works in Chrome 162 | 90 | Matches the spec draft | 90 | 1 | – | `STALE_OR_DUPLICATE_REGISTRATION` |
| polyfill | Breaks in Chrome 162 | 0 | Does not match the spec draft | 30 | 0 | 1 | `LEGACY_ONLY_ENTRY_POINT`, `NO_TOOLS_REGISTERED`, `POLYFILL_ONLY_REGISTRATION`, `M166_REMOVAL_RISK` |
| polyfill-min | Breaks in Chrome 162 | 0 | Does not match the spec draft | 30 | 0 | 1 | `LEGACY_ONLY_ENTRY_POINT`, `NO_TOOLS_REGISTERED`, `POLYFILL_ONLY_REGISTRATION`, `M166_REMOVAL_RISK` |
| no-webmcp | No WebMCP detected | – | No WebMCP detected | – | 0 | – | none |
| no-webmcp-min | No WebMCP detected | – | No WebMCP detected | – | 0 | – | none |
| shadow-form | Works in Chrome 162 | 100 | Matches the spec draft | 100 | 1 | – | none |
| shadow-form-min | Works in Chrome 162 | 100 | Matches the spec draft | 100 | 1 | – | none |
| undescribed | Breaks in Chrome 162 | 30 | Matches the spec draft | 85 | 1 | – | `NO_AGENT_DESCRIPTION` |
| undescribed-min | Breaks in Chrome 162 | 30 | Matches the spec draft | 85 | 1 | – | `NO_AGENT_DESCRIPTION` |
| assigned-polyfill | Breaks in Chrome 162 | 0 | Does not match the spec draft | 30 | 0 | 1 | `LEGACY_ONLY_ENTRY_POINT`, `NO_TOOLS_REGISTERED`, `M166_REMOVAL_RISK` |
| assigned-polyfill-min | Breaks in Chrome 162 | 0 | Does not match the spec draft | 30 | 0 | 1 | `LEGACY_ONLY_ENTRY_POINT`, `NO_TOOLS_REGISTERED`, `M166_REMOVAL_RISK` |
| compared-fallback | Works in Chrome 162 | 100 | Matches the spec draft | 100 | 1 | 1 | none |
| compared-fallback-min | Works in Chrome 162 | 100 | Matches the spec draft | 100 | 1 | 1 | none |
| hostile-builtins | Works in Chrome 162 | 100 | Matches the spec draft | 100 | 1 | – | none |
| hostile-builtins-min | Works in Chrome 162 | 100 | Matches the spec draft | 100 | 1 | – | none |
| delayed | Works in Chrome 162 | 100 | Matches the spec draft | 100 | 2 | – | none |
| delayed-min | Works in Chrome 162 | 100 | Matches the spec draft | 100 | 2 | – | none |
| spa | Works in Chrome 162 | 100 | Matches the spec draft | 100 | 1 | – | none |
| spa-min | Works in Chrome 162 | 100 | Matches the spec draft | 100 | 1 | – | none |
| declarative | Breaks in Chrome 162 | 30 | Partially matches the spec draft | 85 | 0 | 1 | `NO_TOOLS_REGISTERED`, `DECLARATIVE_TOOLS_TRIAL_ONLY` |
| declarative-min | Breaks in Chrome 162 | 30 | Partially matches the spec draft | 85 | 0 | 1 | `NO_TOOLS_REGISTERED`, `DECLARATIVE_TOOLS_TRIAL_ONLY` |

The `delayed` rows found their tools because the default settings wait and scroll. The tests also cover the case where the checker leaves too early.
