# 0025: The WebMCP compatibility checker is a separate workspace

Date: 29 December 2026. Status: proposed, awaiting owner review.

## Decision

The Chrome 162 checker lives in `webmcp-checker/`, a pnpm workspace with its own lockfile and Node version. It does not import from or change the existing app.

## Why

- The owner asked for a TypeScript monorepo with a Hono or Fastify API and a Next.js page. The existing app is Express with npm.
- It loads untrusted pages in a browser, so it should run and deploy apart from the main site.
- The existing scanner (`services/webmcp/scanner.js`) stays as it is. It lists a site's tools by adding its own `modelContext`. The checker answers a different question: what Chrome 162 itself does with the page.

## New dependencies

- `acorn`, `parse5`: parse scripts and HTML
- `playwright-core`, `@puppeteer/browsers`: drive and install a pinned Chrome
- `hono`, `@hono/node-server`: API
- `next`, `react`, `react-dom`: web page
- `typescript`, `vitest`, `esbuild`: development only

The queue and history use Node's built-in SQLite, which avoids a native module.

## Rollback

Delete `webmcp-checker/`, `.github/workflows/webmcp-checker.yml` and this file. Nothing else depends on them.
