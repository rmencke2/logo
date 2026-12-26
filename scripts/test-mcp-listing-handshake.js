'use strict';

const assert = require('node:assert/strict');
const { validateServer } = require('./utils/mcp-validator');
const {
  rememberHandshake,
  peekHandshake,
  handshakeClockStatus,
  mergeHandshakeEntry,
  listingHandshakeSvg,
  refreshListingHandshake,
  clearHandshakeOverlay,
} = require('../services/mcpHandshakeOverlay');
const { computeQualitySignals } = require('./utils/mcp-quality');
const { attachQuality, clearMcpCache, findMcpServerBySlug } = require('../services/mcpDirectoryService');

async function main() {
  const manualOk = await validateServer(
    {
      slug: 'influzer-mcp-discovery',
      name: 'Influzer MCP Discovery',
      source: 'manual',
      mcp_endpoint: 'https://www.influzer.ai/mcp/discovery',
      tools: [{ name: 'search_mcp_servers' }],
    },
    {
      mutate: false,
      fetchLiveMcpTools: async () => ({
        status: 'ok',
        tools: [{ name: 'search_mcp_servers' }],
        httpStatus: 200,
      }),
    },
  );
  assert.equal(manualOk.status, 'handshake_ok');
  assert.equal(manualOk.endpointStatus, 'ok');

  const stdioManual = await validateServer(
    { slug: 'fs', source: 'manual', transport: 'stdio', tools: [{ name: 'read' }] },
    { mutate: false },
  );
  assert.equal(stdioManual.status, 'skipped_manual');

  clearHandshakeOverlay();
  rememberHandshake({
    slug: 'demo-remote',
    url: 'https://example.com/mcp',
    liveStatus: 'live_ok',
    probedAt: '2026-10-07T00:00:00.000Z',
  });
  const peeked = peekHandshake({ slug: 'demo-remote' });
  assert.equal(peeked.endpoint_status, 'ok');
  assert.equal(handshakeClockStatus({ slug: 'demo-remote' }), 'live_ok');
  assert.equal(handshakeClockStatus({ url: 'https://example.com/mcp' }), 'live_ok');

  const merged = mergeHandshakeEntry(
    { slug: 'demo-remote', mcp_endpoint: 'https://example.com/mcp' },
    null,
  );
  assert.equal(merged.endpoint_status, 'ok');

  const today = new Date().toISOString();
  const svg = listingHandshakeSvg({ live_status: 'live_ok', probed_at: today });
  assert.match(svg, />working</);
  assert.match(listingHandshakeSvg({ live_status: 'live_ok' }), />not checked</);
  assert.match(svg, /#4f46e5/);
  assert.equal(listingHandshakeSvg({ live_status: 'local_unprobed' }), '');

  const attached = attachQuality({
    slug: 'demo-remote',
    name: 'Demo',
    transport: 'http',
    mcp_endpoint: 'https://example.com/mcp',
    tools: [{ name: 'a' }, { name: 'b' }],
  });
  assert.equal(attached.quality.live_status, 'live_ok');
  // The check above is from October, so the badge must not call it working.
  assert.match(attached.quality.handshake_svg, />not checked</);

  const refreshed = await refreshListingHandshake(
    attachQuality({
      slug: 'fresh-remote',
      transport: 'http',
      mcp_endpoint: 'https://gated.example.com/mcp',
      tools: [{ name: 'a' }],
    }),
    async () => ({
      ok: true,
      url: 'https://gated.example.com/mcp',
      live_status: 'auth_required',
      probed_at: today,
      catalog: [],
    }),
  );
  assert.equal(refreshed.quality.live_status, 'auth_required');
  assert.match(refreshed.quality.handshake_svg, />needs login</);

  clearHandshakeOverlay();
  let slowProbeStarted = false;
  const remote = (slug) => attachQuality({ slug, transport: 'http', mcp_endpoint: `https://${slug}.example.com/mcp`, tools: [{ name: 'a' }] });
  const failing = (code) => async () => { throw Object.assign(new Error('x'), { code }); };
  assert.equal((await refreshListingHandshake(remote('lookup-trouble'), failing('lookup_failed'))).quality.live_status, 'not_probed', 'our lookup failed');
  assert.equal((await refreshListingHandshake(remote('really-gone'), failing('url_not_allowed'))).quality.live_status, 'unreachable');

  let slowProbeFinished = false;
  const budgeted = await refreshListingHandshake(
    attachQuality({
      slug: 'slow-remote',
      transport: 'http',
      mcp_endpoint: 'https://slow.example.com/mcp',
      tools: [{ name: 'a' }],
    }),
    async () => {
      slowProbeStarted = true;
      await new Promise((resolve) => setTimeout(resolve, 80));
      slowProbeFinished = true;
      return {
        ok: true,
        url: 'https://slow.example.com/mcp',
        live_status: 'live_ok',
        probed_at: '2026-10-07T00:00:00.000Z',
        catalog: [],
      };
    },
    { budgetMs: 20 },
  );
  assert.equal(slowProbeStarted, true);
  assert.equal(slowProbeFinished, false);
  assert.equal(budgeted.quality.live_status, 'not_probed');
  // Background probe should still complete and populate the overlay.
  await new Promise((resolve) => setTimeout(resolve, 120));
  assert.equal(slowProbeFinished, true);
  assert.equal(peekHandshake({ slug: 'slow-remote' })?.endpoint_status, 'ok');

  clearMcpCache();
  const discovery = findMcpServerBySlug('influzer-mcp-discovery');
  assert.ok(discovery);
  assert.equal(discovery.quality.live_status, 'live_ok');
  assert.ok(discovery.quality.handshake_svg);
  assert.equal(discovery.quality.safety_badge, null);

  const localListing = attachQuality({
    slug: 'local-stdio-demo',
    transport: 'stdio',
    tools: [{ name: 'read_file' }],
  });
  assert.equal(localListing.quality.live_status, 'local_unprobed');
  assert.equal(localListing.quality.handshake_svg, '');

  const quality = computeQualitySignals(discovery, { endpoint_status: 'ok', validation_method: 'live_mcp' });
  assert.equal(quality.live_status, 'live_ok');

  console.log('mcp listing handshake tests passed');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
