# ChatGPT / OpenAI plugin package — Influzer MCP Discovery

Ready-to-upload ZIP contents for the OpenAI plugin directory.

Docs: https://developers.openai.com/plugins/deploy/submission

## Files

- `plugin.json` — listing metadata + review cases
- `mcp.json` — remote Streamable HTTP MCP (`https://www.influzer.ai/mcp/discovery`, auth `none`)
- `assets/icon.png` — placeholder icon (replace with a higher-res brand mark before submit if you can)

## Build the ZIP

From this folder:

```bash
cd plugins/chatgpt-influzer-discovery
zip -r ../../influzer-mcp-discovery-openai.zip plugin.json mcp.json assets
```

## Before submit

1. `demo_recording_url` is set to the Loom walkthrough.
2. Display name is `Influzer Discovery` (no “MCP” in the plugin name — OpenAI finding).
3. Complete OpenAI individual identity verification on the Personal - Influzer org.
4. Domain verification: `https://www.influzer.ai/.well-known/openai-apps-challenge`
