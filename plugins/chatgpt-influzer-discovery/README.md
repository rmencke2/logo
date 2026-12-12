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

1. Replace `demo_recording_url` in `plugin.json` with a public video URL.
2. Complete OpenAI org identity verification (individual or business).
3. After upload, complete domain verification at  
   `https://www.influzer.ai/.well-known/openai-apps-challenge`  
   (paste the portal token — ask the agent to host it if needed).
