'use strict';

const path = require('path');
const { findMcpServerBySlug } = require('./mcpDirectoryService');
const { buildInstallSnippets } = require('./mcpInstallSnippets');
const { publicListingText, sanitizeListingText } = require('./mcpListingSanitizer');
const {
  ensureListingSafetyReady,
  getCachedSafety,
  isListingHeld,
} = require('./mcpListingSafetyDb');

const SITE_BASE = 'https://www.influzer.ai';

function setInstallCors(res) {
  // Global middleware sets Allow-Credentials: true; * + credentials is rejected by browsers.
  res.removeHeader('Access-Control-Allow-Credentials');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
}

function listingForPublicInstall(server) {
  if (!server || isListingHeld(server.slug)) return null;
  const text = publicListingText(server, getCachedSafety(server.slug));
  return {
    ...server,
    name: text.name,
    description: text.curated ? text.approved_summary : text.long_description,
    tools: text.tools,
    quality: server.quality
      ? {
          ...server.quality,
          note: server.quality.note
            ? sanitizeListingText(server.quality.note, 'short_description')
            : server.quality.note,
        }
      : server.quality,
  };
}

async function snippetsForSlug(slug) {
  await ensureListingSafetyReady();
  const server = listingForPublicInstall(
    findMcpServerBySlug(String(slug || '').trim().toLowerCase()),
  );
  if (!server) return null;
  return buildInstallSnippets(server);
}

async function handleInstallJson(req, res) {
  setInstallCors(res);
  const snippets = await snippetsForSlug(req.params.slug);
  if (!snippets) {
    res.setHeader('Cache-Control', 'public, max-age=60');
    return res.status(404).json({
      ok: false,
      error: 'not_found',
      safety_badge: null,
      directory: `${SITE_BASE}/mcp`,
    });
  }
  const format = String(req.query.format || '').toLowerCase();
  if (format === 'md' || format === 'markdown') {
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.type('text/markdown; charset=utf-8');
    return res.send(snippets.markdown);
  }
  res.setHeader('Cache-Control', 'public, max-age=300');
  return res.json(snippets);
}

function registerMcpInstallRoutes(app) {
  app.options('/api/v1/install/:slug', (req, res) => {
    setInstallCors(res);
    res.status(204).end();
  });
  app.options('/api/mcp/v1/install/:slug', (req, res) => {
    setInstallCors(res);
    res.status(204).end();
  });

  app.get('/api/v1/install/:slug', handleInstallJson);
  app.get('/api/mcp/v1/install/:slug', handleInstallJson);

  app.options('/embed/mcp/:file', (req, res) => {
    setInstallCors(res);
    res.status(204).end();
  });
  app.options('/embed/install.js', (req, res) => {
    setInstallCors(res);
    res.status(204).end();
  });

  app.get('/embed/mcp/:file', async (req, res) => {
    setInstallCors(res);
    const snippets = await snippetsForSlug(String(req.params.file || '').replace(/\.md$/i, ''));
    if (!snippets) {
      return res.status(404).type('text/plain').send('MCP listing not found');
    }
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.type('text/markdown; charset=utf-8');
    return res.send(snippets.markdown);
  });

  app.get('/embed/install.js', (req, res) => {
    setInstallCors(res);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.type('application/javascript; charset=utf-8');
    res.sendFile(path.join(__dirname, '..', 'public', 'js', 'influzer-install-embed.js'));
  });
}

module.exports = {
  registerMcpInstallRoutes,
  snippetsForSlug,
  listingForPublicInstall,
};
