'use strict';

/**
 * On-disk WebMCP sites catalog.
 *
 * The full catalog embeds every tool schema and outgrew GitHub's 100 MB
 * per-file limit when stored as pretty-printed JSON. Canonical storage is
 * minified JSON compressed with gzip: data/webmcp-sites.json.gz.
 *
 * A small sidecar (data/webmcp-home-preview.json) holds homepage cards so
 * the hot path never gunzips the catalog.
 *
 * Legacy uncompressed data/webmcp-sites.json is still readable for fixtures
 * and one-time migration; writers always emit the gzip form and remove the
 * legacy path when present.
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..', '..');
const SITES_JSON_PATH = path.join(ROOT, 'data', 'webmcp-sites.json');
const SITES_GZ_PATH = path.join(ROOT, 'data', 'webmcp-sites.json.gz');
const HOME_PREVIEW_PATH = path.join(ROOT, 'data', 'webmcp-home-preview.json');
const DEFAULT_HOME_PREVIEW_LIMIT = 12;

const GZIP_MAGIC_0 = 0x1f;
const GZIP_MAGIC_1 = 0x8b;

let rawCache = null;

function isGzipPath(filePath) {
  return String(filePath || '').endsWith('.gz');
}

function looksLikeGzip(buf) {
  return Buffer.isBuffer(buf) && buf.length >= 2 && buf[0] === GZIP_MAGIC_0 && buf[1] === GZIP_MAGIC_1;
}

function resolveSitesPath(preferred) {
  if (preferred) {
    if (fs.existsSync(preferred)) return preferred;
    if (isGzipPath(preferred)) {
      const legacy = preferred.replace(/\.gz$/, '');
      if (fs.existsSync(legacy)) return legacy;
    } else {
      const gz = `${preferred}.gz`;
      if (fs.existsSync(gz)) return gz;
    }
    return preferred;
  }
  if (fs.existsSync(SITES_GZ_PATH)) return SITES_GZ_PATH;
  if (fs.existsSync(SITES_JSON_PATH)) return SITES_JSON_PATH;
  return SITES_GZ_PATH;
}

function sitesCatalogExists(preferred) {
  const resolved = resolveSitesPath(preferred);
  return Boolean(resolved && fs.existsSync(resolved));
}

function clearRawCache() {
  rawCache = null;
}

function decodeSitesBuffer(diskBuf, filePath) {
  if (isGzipPath(filePath) || looksLikeGzip(diskBuf)) {
    return zlib.gunzipSync(diskBuf);
  }
  return diskBuf;
}

function readSitesBuffer(filePath) {
  const resolved = resolveSitesPath(filePath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`WebMCP sites catalog not found at ${resolved}`);
  }
  const stat = fs.statSync(resolved);
  if (
    rawCache &&
    rawCache.path === resolved &&
    rawCache.mtimeMs === stat.mtimeMs &&
    rawCache.size === stat.size
  ) {
    return rawCache.raw;
  }
  const disk = fs.readFileSync(resolved);
  const raw = decodeSitesBuffer(disk, resolved);
  rawCache = {
    path: resolved,
    mtimeMs: stat.mtimeMs,
    size: stat.size,
    raw,
  };
  return raw;
}

function readSitesCatalog(filePath) {
  const raw = readSitesBuffer(filePath);
  return JSON.parse(raw.toString('utf8'));
}

function qualifiesHomePreview(site) {
  return Boolean(
    site && site.host && (site.site_type === 'live' || site.verification_status === 'verified'),
  );
}

function buildHomePreviewSites(sites, limit = DEFAULT_HOME_PREVIEW_LIMIT) {
  const want = Math.max(1, Number(limit) || DEFAULT_HOME_PREVIEW_LIMIT);
  const out = [];
  for (const site of sites || []) {
    if (!qualifiesHomePreview(site)) continue;
    out.push({
      host: site.host,
      slug: site.slug || site.host,
      name: site.name || site.host,
      description: site.description || '',
      site_type: site.site_type || null,
      verification_status: site.verification_status || null,
      favicon_url: site.favicon_url || '',
      tool_count: Number(site.tool_count) || 0,
    });
    if (out.length >= want) break;
  }
  return out;
}

function writeHomePreview(
  sites,
  { limit = DEFAULT_HOME_PREVIEW_LIMIT, generatedAt = null, previewPath = HOME_PREVIEW_PATH } = {},
) {
  const payload = {
    generated_at: generatedAt || new Date().toISOString(),
    limit: Math.max(1, Number(limit) || DEFAULT_HOME_PREVIEW_LIMIT),
    sites: buildHomePreviewSites(sites, limit),
  };
  fs.writeFileSync(previewPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  return payload;
}

function readHomePreviewFile(filePath = HOME_PREVIEW_PATH, limit = 6) {
  if (!fs.existsSync(filePath)) return null;
  const doc = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const want = Math.max(1, Number(limit) || 6);
  const sites = Array.isArray(doc.sites) ? doc.sites : [];
  return sites.slice(0, want);
}

/**
 * Persist the sites catalog as minified JSON.gz and refresh the homepage sidecar.
 * Removes legacy uncompressed webmcp-sites.json when writing the repo default path.
 */
function writeSitesCatalog(data, options = {}) {
  const {
    sitesPath = SITES_GZ_PATH,
    removeLegacyJson = true,
    homePreviewLimit = DEFAULT_HOME_PREVIEW_LIMIT,
    homePreviewPath = null,
    updateHomePreview = true,
  } = options;
  const target = isGzipPath(sitesPath) ? sitesPath : `${sitesPath}.gz`;
  const json = `${JSON.stringify(data)}\n`;
  const uncompressedBytes = Buffer.byteLength(json, 'utf8');
  const gz = zlib.gzipSync(Buffer.from(json, 'utf8'), { level: 9 });
  // GitHub rejects blobs over 100 MB. Fail early with a clear error if we
  // ever approach that again so the weekly refresh does not thrash on push.
  const GITHUB_SOFT_LIMIT = 90 * 1024 * 1024;
  if (gz.length >= GITHUB_SOFT_LIMIT) {
    throw new Error(
      `WebMCP catalog gzip is ${(gz.length / 1048576).toFixed(2)} MB; ` +
        `refusing to write above ${GITHUB_SOFT_LIMIT / 1048576} MB soft limit`,
    );
  }
  fs.writeFileSync(target, gz);
  clearRawCache();

  if (removeLegacyJson) {
    const legacy =
      target === SITES_GZ_PATH
        ? SITES_JSON_PATH
        : target.endsWith('.json.gz')
          ? target.slice(0, -3)
          : null;
    if (legacy && legacy !== target && fs.existsSync(legacy)) {
      fs.unlinkSync(legacy);
    }
  }

  let preview = null;
  if (updateHomePreview) {
    const previewTarget =
      homePreviewPath ||
      (target === SITES_GZ_PATH
        ? HOME_PREVIEW_PATH
        : path.join(path.dirname(target), 'webmcp-home-preview.json'));
    preview = writeHomePreview(Array.isArray(data?.sites) ? data.sites : [], {
      limit: homePreviewLimit,
      generatedAt: data?.generated_at || data?.refreshed_at || null,
      previewPath: previewTarget,
    });
  }

  return {
    path: target,
    bytes: gz.length,
    uncompressedBytes,
    preview,
  };
}

module.exports = {
  ROOT,
  SITES_JSON_PATH,
  SITES_GZ_PATH,
  HOME_PREVIEW_PATH,
  DEFAULT_HOME_PREVIEW_LIMIT,
  resolveSitesPath,
  sitesCatalogExists,
  clearRawCache,
  readSitesBuffer,
  readSitesCatalog,
  writeSitesCatalog,
  writeHomePreview,
  readHomePreviewFile,
  buildHomePreviewSites,
  qualifiesHomePreview,
};
