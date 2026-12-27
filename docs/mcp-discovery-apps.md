# Influzer MCP Discovery — MCP Apps workbench

Remote endpoint: `https://www.influzer.ai/mcp/discovery`  
Setup: https://www.influzer.ai/mcp/discovery/setup  
ChatGPT listing: https://chatgpt.com/plugins/plugin_asdk_app_6b1d8d0de6e081918352b2ac568f19a0  
Claude listing: https://claude.ai/plugins/id/plugin_01UDJbMuGNwgNu8VeCmspC1R?via=directory

## What it does

Read-only directory tools for searching, comparing, and wiring MCP servers from inside Claude, ChatGPT, Cursor, or any MCP client.

On hosts that implement **MCP Apps** (`io.modelcontextprotocol/ui`), the same tools can open an interactive **workbench** UI (`ui://influzer-discovery/workbench.html`):

1. Server explorer (search / recommend / topics)
2. Server detail + health snapshot
3. Side-by-side compare (2–4)
4. Config generator (Cursor, VS Code, Claude, ChatGPT, Claude Code, ACP)
5. Stack builder + combined export

Every tool still returns concise **text** `content` so non-UI hosts (including Cursor today) keep working unchanged. UI hosts also receive `structuredContent`.

## Supported hosts

| Host | Text tools | Workbench UI |
|------|------------|--------------|
| Cursor | Yes | No (text-only today) |
| Claude custom connector | Yes | When the host supports MCP Apps |
| ChatGPT developer mode | Yes | Yes (MCP Apps + OpenAI compat meta) |
| MCP Apps basic-host / other | Yes | Yes if extension negotiated |

Display modes declared by the view: `inline`, `fullscreen`, `pip`. The host decides what it actually offers.

## Catalog gaps (honest)

Compare / health do **not** invent missing fields:

- `license` → `not_in_catalog`
- `last_commit` → `not_in_catalog`

## Local test

```bash
npm run test-mcp-discovery-apps
```

JSON-RPC smoke (against a running server):

```bash
curl -s https://www.influzer.ai/mcp/discovery | jq .mcp_apps
```

## Security

- Directory names/descriptions are treated as untrusted in the UI (escaped text nodes).
- Config snippets use placeholders only — never real tokens.
- Workbench CSP declares no script CDNs; optional `resourceDomains` limited to `https://www.influzer.ai`.
