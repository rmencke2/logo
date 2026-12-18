# Influzer WebMCP Directory — Architecture findings & Phase 1 plan

**Date:** 2026-08-17  
**Spec:** WebMCP Directory Product & Technical Specification v1.0  
**Status:** Phase 1 implemented on branch `cursor/webmcp-directory-phase1-f241`

## 1. Repository architecture findings

| Area | Current Influzer pattern | Implication for WebMCP |
|------|--------------------------|------------------------|
| Framework | Express 5 + EJS + plain CSS | Same stack; no new framework |
| MCP catalog | JSON files on disk + service cache (`mcpDirectoryService`) | Prefer **JSON catalog** for sites/tools in Phase 1 |
| SQLite | Auth, sessions, analytics, newsletter only | Use SQLite later for submissions/scans (Phase 1.5), not the public catalog |
| Migrations | `CREATE TABLE IF NOT EXISTS` / ad-hoc scripts | No ORM; follow same style when SQLite is needed |
| Routing | `initialize*Service(app)` in `server.js`; static paths before `:slug` | `registerWebmcpRoutes` from `webmcpDirectoryService` |
| Search | Client/server filter on catalog payload | Server-side filter + pagination for WebMCP |
| Admin | `/admin` + `/admin/api/*` | Manual overlays via `webmcp-manual.json` for Phase 1 |
| Jobs | GitHub Actions refresh/validate | `refresh-webmcp-catalog.yml` |
| Analytics | `page_views` middleware | Covered by existing page-view tracking |
| Tests | Essentially none | `scripts/test-webmcp-normalize.js` |
| OpenAPI | None historically | `public/api/webmcp/openapi.json` |
| Nav | `site-header.ejs` / `home-header.ejs` | **MCP Servers** + **WebMCP** |

## 2. Spec ↔ stack mapping (ambiguities resolved)

| Spec item | Decision |
|-----------|----------|
| SQLite-heavy data model (§8) | **Phase 1:** Influzer-owned JSON snapshot. Matches MCP directory pattern. |
| `/webmcp/tools` in MVP vs Phase 2 | **Included in Phase 1.** |
| Ecosystem + Resources | Thin editorial seed pages shipped. |
| Scoring | “Not yet scored” placeholder; heuristics/scorecards later. |
| Influzer verification | Seed imports are **`unverified`**; provenance shown separately. |
| Scanner | Deferred to Phase 1.5; submit form captures review leads only. |
| External API | `WebMcpDiscoveryProvider` — server-side only. |

## 3. Naming & IA

- Product label: **WebMCP Directory**
- Code prefix: `webmcp`
- Live routes: `/webmcp`, `/webmcp/sites/:host`, `/webmcp/tools`, `/webmcp/categories/:category`, `/webmcp/ecosystem`, `/webmcp/resources`, `/webmcp/submit`, `/webmcp/about`, `/api/webmcp/v1/*`

## 4. Phase 1 delivered files

See git diff on this branch. Key modules:

- `services/webmcp/normalize.js`, `discoveryProvider.js`
- `services/webmcpDirectoryService.js`
- `scripts/refresh-webmcp-catalog.js`, `scripts/test-webmcp-normalize.js`
- `data/webmcp-*.json`
- `views/webmcp-*.ejs`, `public/css/webmcp-directory.css`
- `.github/workflows/refresh-webmcp-catalog.yml`

## 5. Deferred (Phase 1.5 / 2)

- Chromium scanner + SSRF-safe worker
- SQLite submissions/scans/scorecards tables
- Auto verification badge from Influzer scans
- Compare UI, claimed profiles, alerts
- LLM-assisted scoring
- Tool pattern SEO pages
- Full admin `/admin/api/webmcp/*` UI

## 6. Risks

- Upstream API shape/terms change → adapter isolation + last-good snapshot.
- Favicons from upstream may be relative → rewritten to absolute where needed.
- Do not confuse `/mcp` servers named `webmcp-*` with `/webmcp` website directory.

## 7. Runbook

### Refresh catalog
```bash
npm run refresh-webmcp
```

### Publish / unpublish
Edit `data/webmcp-manual.json` then re-run refresh.

### Rollback
Revert catalog JSON commits on `main`.

### Submissions
`data/webmcp-submissions/submissions.jsonl` (gitignored). No auto-publish.

### Tests
```bash
node scripts/test-webmcp-normalize.js
node scripts/test-influzer-webmcp.js
node scripts/test-webmcp-scan.js
node scripts/test-webmcp-external-sources.js
```

### External directories → Influzer gap check / import
Influzer can verify whether WebMCP *websites* listed elsewhere are already in `data/webmcp-sites.json`, then import missing hosts.

Source registry: `data/webmcp-external-sources.json`  
(webmcp.com, webmcp.cool, webmcpdirectory.com, webmcp-registry.dev, Awesome WebMCP, monitors, optional GitHub code search)

```bash
# Report coverage gaps (network)
npm run verify-webmcp-sources

# Dry-run import of missing hosts
npm run import-webmcp-sources

# Write missing hosts into the catalog JSON
node scripts/import-webmcp-external-sources.js --apply

# Prefer full schemas from primary API first
npm run refresh-webmcp
node scripts/import-webmcp-external-sources.js --apply --with-tools-only
```

GitHub code search requires `GITHUB_TOKEN`. These sources grow the **/webmcp** website directory — not the classic **/mcp** server catalog.

## 8. Influzer first-party WebMCP

Influzer.ai itself exposes WebMCP tools via `document.modelContext.registerTool()`:

| Surface | Path |
|---------|------|
| Interactive demo | `/webmcp/demo` |
| Tool manifest API | `GET /api/webmcp/v1/self` |
| Client registration | `public/js/influzer-webmcp.js` |
| Tool schema source | `data/influzer-webmcp-tools.json` |
| Catalog upsert | `npm run upsert-influzer-webmcp` |
| HTTP smoke demo | `npm run demo-influzer-webmcp` |

Browsers without native WebMCP get a **local demo polyfill** on Influzer pages so `getTools()` / `executeTool()` still work for testing. Native `document.modelContext` is preferred when present.

Catalog refresh always re-injects the Influzer showcase from `data/influzer-webmcp-tools.json` so upstream imports cannot drop it.

## 9. Scan-gated listing (Phase 1.5)

`/webmcp/submit` runs a live Chromium scan:

1. Capture email (+ newsletter opt-in, default on) via `subscribeToNewsletter(..., 'webmcp-submit')`
2. Headless Chrome (`puppeteer-core`) loads up to 6 pages (starting at the submitted path), installs an early preload shim (`evaluateOnNewDocument`, the puppeteer equivalent of `addInitScript`) for `navigator.modelContext`, `document.modelContext`, and `window.toolManager`, and reads declarative `toolname` forms after idle. Each site stores `webmcp_api_versions`, `primary_api_version`, `registration_mode`, `detection_timestamp`, and `detection_method`.
3. Influzer scorecard + suggested journeys
4. Auto-publish when ≥1 tool is found (`verification_status: verified`, provenance `influzer-scan`)

### Awesome WebMCP crawl queue

```bash
# Fetch https://github.com/webmachinelearning/awesome-webmcp README,
# skip hosts already in the domain index, enqueue the rest. Safe to re-run.
npm run import-awesome-webmcp

# Detect API versions on econaturis.es and a few queued sites. Does not publish.
npm run crawl-webmcp-dry-run
```

Queue file: `data/webmcp-crawl-queue.json` (source tag `awesome-webmcp`). Re-runs keep `status` and `crawled_at`.

APIs: `POST /api/webmcp/v1/scans`, `GET /api/webmcp/v1/scans/:id`  
Store: SQLite `webmcp_scans` · SSRF https-only + private IP DNS block · Rate limit 30 scans/IP/hour (`WEBMCP_SCAN_RATE_LIMIT`)

