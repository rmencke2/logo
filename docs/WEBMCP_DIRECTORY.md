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

### Catalog on disk
Full site+tool schemas live in `data/webmcp-sites.json.gz` (minified JSON, gzip). Homepage featured cards are mirrored in `data/webmcp-home-preview.json` so `/` never gunzips the catalog. Writers go through `services/webmcp/catalogStore.js`.

### Rollback
Revert catalog JSON/JSON.GZ commits on `main`.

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
Influzer can verify whether WebMCP *websites* listed elsewhere are already in `data/webmcp-sites.json.gz`, then import missing hosts.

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
2. Headless Chrome (`puppeteer-core`) loads up to 6 pages (starting at the submitted path), installs an early preload shim (`evaluateOnNewDocument`, the puppeteer equivalent of `addInitScript`) for `navigator.modelContext`, `document.modelContext`, and `window.toolManager`, and reads declarative `toolname` forms after idle. The shim records `registerTool`, `getTools()`, `Tool.execute()`, and legacy `executeTool()` without invoking tools for discovery. Each site stores `webmcp_api_versions`, `primary_api_version`, `registration_mode`, `detection_timestamp`, and `detection_method`. Each tool stores `registration_surface`, `discovery_method`, `execution_method`, and `source_frame_url`.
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

## 10. ChatGPT Plugins & MCP Apps

Category slug `chatgpt-plugin-mcp-app` (label **ChatGPT Plugins & MCP Apps**) lists ChatGPT plugins and MCP Apps separately from ordinary WebMCP websites. Each listing stores `entity_type` (`chatgpt_plugin_webmcp` or `mcp_app_webmcp`), `host_platforms`, `platform_support` (`desktop`, `web`, `ios`, `android`), `tool_surfaces` (`webmcp_ui_tools` vs `server_mcp_tools`), `source_url`, `sdk_version`, and `verification_status` (`verified`, `announced`, `unverified`).

Platform support defaults to the OpenAI MCP Extensions v0.3.0 WebMCP row: Desktop supported, Web / iOS / Android not supported. The ingest overwrites that default with the parsed spec table.

```bash
# Read openai/mcp-extensions and print listings. Does not write.
npm run import-mcp-apps

# Write data/webmcp-mcp-apps.json. A second run with the same tools writes nothing.
npm run import-mcp-apps -- --apply

# Compare spec.md, CHANGELOG.md, and the OpenAI WebMCP docs URL.
# The first --apply stores a baseline and does not alert.
npm run monitor-openai-webmcp
npm run monitor-openai-webmcp -- --apply
```

GitHub code search for `@openai/mcp-extensions` or `@modelcontextprotocol/ext-apps` plus `modelContext`, `toolManager`, or `registerTool` runs when `GITHUB_TOKEN` is set. Without a token the official repo seed still runs and the report says `github_code_search_requires_token`.

Builders can submit an implementation at `/webmcp/submit` or `POST /api/webmcp/v1/mcp-apps`. Submissions append to `data/webmcp-submissions/mcp-apps.jsonl` and stay unpublished.

The directory filter is `category=chatgpt-plugin-mcp-app`. Platform badges and UI-vs-server tool labels are on the category, site, and tool pages.

Daily job: `.github/workflows/monitor-openai-webmcp.yml`. It alerts when Web, iOS, or Android WebMCP support becomes Supported, when the spec or changelog WebMCP text changes, or when `https://developers.openai.com/plugins/build/extensions/webmcp` returns HTTP 200 (or llms.txt / the extensions index newly link that path). Optional webhook: `WEBMCP_MONITOR_WEBHOOK_URL` (Slack incoming webhooks get `{text}`).

## 11. Trust & Quality score

`services/webmcp/webmcpScorer.js` (`webmcp-trust-2`) scores a page snapshot without rewriting tool text and without rewriting `data/webmcp-sites.json.gz`. Catalog load attaches `trust` to each slim site. A site page scores the full record again so tool findings stay with the schemas.

`trust` has `overall_score` (0–100), `tier` (`strong`, `good`, `needs-review`, `flagged`), `tier_label`, `tier_reason`, `subscores` (`safety`, `spec_hygiene`, `origin_permissions`, `ui_parity`), `findings`, `scored_at`, and `scorer_version`. A subscore is `null` when that check had no evidence. Null subscores are left out of the total. The older readiness `score` / `grade` is unchanged. Verification stays on the Verified badge and does not change the tier.

The badge follows the score, then safety:

| Badge | Rule |
|---|---|
| Flagged | A critical safety finding, or `overall_score` below 50 |
| Needs Review | `overall_score` 50–74, or safety below 80 |
| Good | `overall_score` 75–89, with safety at least 80 and no critical safety finding |
| Strong | `overall_score` at least 90, with safety at least 90 and no critical safety finding |

`tier_reason` is set only when that safety rule puts the badge below the band the score alone would earn. Origin warnings and an unverified seed import do not lower it.

Checks:

| Group | What it flags | Reference |
|---|---|---|
| Safety | Zero-width characters, bidi overrides, tag characters, non-printable controls, and obvious prompt-injection phrasing. Joiners U+200C and U+200D are warnings because they are also used in ordinary spelling. Characters inside a JSON Schema `pattern` are not treated as hidden prose. Other invisible characters are critical. Nothing is stripped. | WebMCP PR #376 |
| Spec hygiene | Empty descriptions and soft/hard length limits (name 128, description 750, property description 500, property name 128 code points). JSON Schema type, property descriptions, and `required`. Same tool name in two frames. | WebMCP PR #386, webmcp-tools #732 |
| Origin & permissions | Missing behavioral annotations, state-changing tools without `destructiveHint`, and a script origin that is not the page host. | WebMCP #44, #394 |
| UI parity | Registered UI tools with no matching visible control, and `toolname` attributes with no registered tool. | Captured DOM only |

Directory and tool search accept `min_trust`, `trust_tier`, and `sort=trust`.

```bash
node scripts/test-webmcp-trust-score.js
node scripts/report-webmcp-trust.js
node scripts/report-webmcp-trust.js --live
```

`--live` also crawls `https://econaturis.es/` and two Awesome WebMCP queue URLs. It does not publish them. Seeded catalog rows have no DOM snapshot, so their UI parity stays “Not observed”.

APIs: `POST /api/webmcp/v1/scans`, `GET /api/webmcp/v1/scans/:id`  
Store: SQLite `webmcp_scans` · SSRF https-only + private IP DNS block · Rate limit 30 scans/IP/hour (`WEBMCP_SCAN_RATE_LIMIT`)

