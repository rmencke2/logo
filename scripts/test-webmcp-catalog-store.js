#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const {
  writeSitesCatalog,
  readHomePreviewFile,
  clearRawCache,
  sitesCatalogExists,
  resolveSitesPath,
} = require('../services/webmcp/catalogStore');
const { loadSlimCatalog, readSiteRange } = require('../services/webmcp/catalogIndex');
const { readHomePreviewSync } = require('../services/webmcp/homePreview');

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'webmcp-catalog-store-'));
const sitesGz = path.join(tmpRoot, 'webmcp-sites.json.gz');
const sitesJson = path.join(tmpRoot, 'webmcp-sites.json');
const previewPath = path.join(tmpRoot, 'webmcp-home-preview.json');

const sample = {
  version: 1,
  generated_at: '2026-12-24T00:00:00.000Z',
  source: { name: 'fixture' },
  sites: [
    {
      host: 'big.example',
      slug: 'big.example',
      name: 'Big',
      description: 'Has many tools',
      site_type: 'live',
      verification_status: 'unverified',
      favicon_url: 'https://example/b.png',
      tool_count: 50,
      published: true,
      tools: [
        {
          name: 'do_thing',
          description: 'Does a thing',
          host: 'big.example',
          input_schema: { type: 'object', properties: { q: { type: 'string', description: 'Query' } } },
        },
      ],
    },
    {
      host: 'demo.example',
      slug: 'demo.example',
      name: 'Demo',
      description: 'Demo only',
      site_type: 'demo',
      verification_status: 'unverified',
      favicon_url: '',
      tool_count: 1,
      published: true,
      tools: [],
    },
  ],
};

// Isolate catalogStore paths by writing through options, then asserting shape.
clearRawCache();
const written = writeSitesCatalog(sample, {
  sitesPath: sitesGz,
  removeLegacyJson: true,
  homePreviewLimit: 6,
  homePreviewPath: previewPath,
});
assert.ok(fs.existsSync(sitesGz), 'gzip catalog written');
assert.ok(fs.existsSync(previewPath), 'home preview sidecar written beside catalog');
assert.ok(written.bytes > 0);
assert.ok(written.uncompressedBytes > written.bytes, 'gzip should shrink minified JSON');
assert.ok(!fs.existsSync(sitesJson), 'legacy json should not appear for fresh gzip write');

const sidecar = readHomePreviewFile(previewPath, 6);
assert.strictEqual(sidecar.length, 1);
assert.strictEqual(sidecar[0].host, 'big.example');

const roundTrip = JSON.parse(zlib.gunzipSync(fs.readFileSync(sitesGz)).toString('utf8'));
assert.strictEqual(roundTrip.sites.length, 2);
assert.strictEqual(roundTrip.sites[0].host, 'big.example');
const storedText = zlib.gunzipSync(fs.readFileSync(sitesGz)).toString('utf8');
assert.ok(!storedText.includes('\n  "'), 'stored catalog JSON is minified');

// Index + range read against the gzip file
clearRawCache();
const slim = loadSlimCatalog(sitesGz);
assert.strictEqual(slim.sites.length, 2);
assert.strictEqual(slim.sites[0].tools[0].name, 'do_thing');
assert.strictEqual(Object.prototype.hasOwnProperty.call(slim.sites[0].tools[0], 'input_schema'), false);
const full = readSiteRange(sitesGz, slim.rangeByHost.get('big.example'), slim.raw);
assert.ok(full.tools[0].input_schema);
assert.strictEqual(full.tools[0].input_schema.properties.q.description, 'Query');

// Legacy pretty JSON still indexes
const prettyPath = path.join(tmpRoot, 'pretty-sites.json');
fs.writeFileSync(
  prettyPath,
  `${JSON.stringify(sample, null, 2)}\n`,
  'utf8',
);
clearRawCache();
const prettySlim = loadSlimCatalog(prettyPath);
assert.strictEqual(prettySlim.sites.length, 2);
assert.strictEqual(readSiteRange(prettyPath, prettySlim.rangeByHost.get('big.example')).host, 'big.example');

// Homepage preview prefers sidecar when present
const repoPreview = path.join(__dirname, '..', 'data', 'webmcp-home-preview.json');
if (fs.existsSync(repoPreview)) {
  const preview = readHomePreviewSync(repoPreview, 3);
  assert.ok(Array.isArray(preview));
  assert.ok(preview.length <= 3);
  if (preview.length) assert.ok(preview[0].host);
}

// Pretty fixture line scanner still works for tests without sidecar
const fixturePreview = readHomePreviewSync(prettyPath, 1);
assert.strictEqual(fixturePreview.length, 1);
assert.strictEqual(fixturePreview[0].host, 'big.example');

// resolveSitesPath prefers .gz when both exist
fs.writeFileSync(sitesJson, '{"sites":[]}\n');
assert.strictEqual(resolveSitesPath(sitesGz), sitesGz);
assert.ok(sitesCatalogExists(sitesGz));

console.log(
  `webmcp catalog store tests ok (gzip ${written.bytes} B, uncompressed ${written.uncompressedBytes} B)`,
);

// Cleanup temp dir best-effort
try {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
} catch {
  /* ignore */
}
