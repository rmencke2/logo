# Influzer Logo Generator

Logo generator and MCP directory platform for [Influzer.ai](https://www.influzer.ai).

## Quick start

```bash
npm install
cp .env.example .env   # edit as needed
npm start
```

Open http://localhost:4000

See [LOCAL_SETUP.md](LOCAL_SETUP.md) for full local development setup and [DEPLOY_INSTRUCTIONS.md](DEPLOY_INSTRUCTIONS.md) for production deploy.

## Engineering harness

Commercial work starts from [START_HERE.md](START_HERE.md), [AGENTS.md](AGENTS.md), and [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md). The current assessment handoff is [docs/assessment/PHASE_5A_HANDOFF.md](docs/assessment/PHASE_5A_HANDOFF.md). The 16 Dec 2026 audit remains in [docs/CURRENT_STATE.md](docs/CURRENT_STATE.md).

```bash
npm test   # scripts/verify.sh → scripts/verify-native.sh
```

`npm test` uses a temporary SQLite file (`DB_PATH` in the isolated-db check). It does not read production credentials. Assessment routes stay 404 unless `COMMERCIAL_ASSESSMENTS` is set. `LIVE_BILLING` defaults off and is required before a live-mode webhook can grant access. Neither flag is implied by a Stripe secret. Sponsored-placement checkout is a separate existing flow and is not gated by those flags. The assessment checkout route does not call Stripe.

## Influzer MCP Discovery

Public endpoint: `https://www.influzer.ai/mcp/discovery` (read-only Streamable HTTP).

Add it from a directory: [ChatGPT](https://chatgpt.com/plugins/plugin_asdk_app_6b1d8d0de6e081918352b2ac568f19a0) · [Claude](https://claude.ai/plugins/id/plugin_01UDJbMuGNwgNu8VeCmspC1R?via=directory). Other clients: [setup guide](https://www.influzer.ai/mcp/discovery/setup).

Tools search / recommend / compare servers and generate install configs. On **MCP Apps** hosts (Claude / ChatGPT developer mode) they can also open an interactive workbench UI; text clients still get concise tool text. Details: [docs/mcp-discovery-apps.md](docs/mcp-discovery-apps.md).

```bash
npm run test-mcp-discovery-apps
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm start` | Start the server |
| `npm run ship` | Pull request, checks, merge, then only the server step the change needs (`-- --help`) |
| `npm run deploy:remote` | Pull + restart on Lightsail |
| `npm run content:publish` | Publish merged posts, briefs, blog images and recipes (`content/recipes`) without a restart |
| `npm run deploy:prod` | Push main + deploy |
| `npm run test-mcp-discovery-apps` | Discovery tools + MCP Apps UI resource tests |
| `node --test scripts/test-security-utils.js` | Security utility tests |
| `node scripts/test-mcp-submit-rate-limit.js` | MCP submit rate limit tests |
