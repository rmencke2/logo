'use strict';

/**
 * Homepage preview of the WebMCP sites catalog.
 *
 * Production stores the full catalog as data/webmcp-sites.json.gz (tool schemas
 * make it tens of MB). Homepage cards come from the small sidecar
 * data/webmcp-home-preview.json written whenever the catalog is saved.
 *
 * Legacy pretty-printed data/webmcp-sites.json is still scanned line-by-line
 * for fixtures and migration so tests do not need the sidecar.
 */

const fs = require('fs');
const path = require('path');
const {
  HOME_PREVIEW_PATH,
  readHomePreviewFile,
  qualifiesHomePreview,
  resolveSitesPath,
} = require('./catalogStore');

const HEADER_KEYS = new Set([
  'host',
  'slug',
  'name',
  'description',
  'site_type',
  'verification_status',
  'favicon_url',
  'tool_count',
]);

function qualifies(site) {
  return qualifiesHomePreview(site);
}

function parseJsonValue(raw) {
  const trimmed = raw.endsWith(',') ? raw.slice(0, -1) : raw;
  return JSON.parse(trimmed);
}

/**
 * Legacy scanner for pretty-printed uncompressed JSON fixtures.
 * @param {string} filePath
 * @param {number} [limit]
 * @returns {Array<object>}
 */
function readPrettyPrintedHomePreviewSync(filePath, limit = 6) {
  const want = Math.max(1, Number(limit) || 6);
  const fd = fs.openSync(filePath, 'r');
  const chunk = Buffer.alloc(128 * 1024);
  let pending = Buffer.alloc(0);
  let filePos = 0;
  let header = null;
  const picked = [];

  function consider(line) {
    if (header == null) {
      if (line === '    {') header = {};
      return false;
    }
    if (line.startsWith('      "tools"') || line === '    },' || line === '    }') {
      if (qualifies(header)) picked.push(header);
      header = null;
      return picked.length >= want;
    }
    const match = line.match(/^      "([a-z_]+)": (.*)$/);
    if (!match || !HEADER_KEYS.has(match[1])) return false;
    try {
      header[match[1]] = parseJsonValue(match[2]);
    } catch {
      /* skip values that are objects or broken lines */
    }
    return false;
  }

  try {
    for (;;) {
      const n = fs.readSync(fd, chunk, 0, chunk.length, filePos);
      if (n > 0) {
        filePos += n;
        pending = pending.length ? Buffer.concat([pending, chunk.subarray(0, n)]) : Buffer.from(chunk.subarray(0, n));
      }
      let nl = pending.indexOf(0x0a);
      while (nl !== -1) {
        const line = pending.subarray(0, nl).toString('utf8').replace(/\r$/, '');
        pending = pending.subarray(nl + 1);
        if (consider(line)) return picked;
        nl = pending.indexOf(0x0a);
      }
      if (n === 0) {
        if (pending.length && consider(pending.toString('utf8').replace(/\r$/, ''))) return picked;
        return picked;
      }
    }
  } finally {
    fs.closeSync(fd);
  }
}

/**
 * @param {string} [filePath] catalog path, preview sidecar path, or omitted for defaults
 * @param {number} [limit]
 * @returns {Array<object>}
 */
function readHomePreviewSync(filePath, limit = 6) {
  const want = Math.max(1, Number(limit) || 6);

  if (filePath && String(filePath).endsWith('webmcp-home-preview.json')) {
    const fromSidecar = readHomePreviewFile(filePath, want);
    return fromSidecar || [];
  }

  if (!filePath || filePath === HOME_PREVIEW_PATH) {
    const fromSidecar = readHomePreviewFile(HOME_PREVIEW_PATH, want);
    if (fromSidecar) return fromSidecar;
  }

  if (filePath) {
    const resolved = resolveSitesPath(filePath);
    if (resolved && resolved.endsWith('.gz')) {
      const sibling = path.join(path.dirname(resolved), 'webmcp-home-preview.json');
      const fromSibling = readHomePreviewFile(sibling, want);
      if (fromSibling) return fromSibling;
      return [];
    }
    if (resolved && fs.existsSync(resolved)) {
      return readPrettyPrintedHomePreviewSync(resolved, want);
    }
  }

  const fromDefault = readHomePreviewFile(HOME_PREVIEW_PATH, want);
  if (fromDefault) return fromDefault;
  return [];
}

module.exports = {
  readHomePreviewSync,
  readPrettyPrintedHomePreviewSync,
  qualifies,
};
