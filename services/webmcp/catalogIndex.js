'use strict';

/**
 * Index the WebMCP sites catalog without keeping every tool schema in the heap.
 *
 * One JSON.parse of the whole file (~60MB+ of schemas) crosses Node's heap
 * limit on the 1GB production instance and the process dies. This reads the
 * (possibly gzipped) catalog as a buffer, parses one site object at a time,
 * and retains a slim record plus the byte range of the original object so a
 * site page can load full schemas on demand.
 */

const { readSitesBuffer } = require('./catalogStore');

function toolSearchText(tool) {
  const props = tool.input_schema?.properties || {};
  const propText = Object.entries(props)
    .map(([key, value]) => `${key} ${value && value.description ? value.description : ''}`)
    .join(' ');
  return [tool.name, tool.description, tool.host, ...(tool.required || []), propText]
    .join(' ')
    .toLowerCase();
}

function slimTool(tool) {
  return {
    name: tool.name,
    description: tool.description,
    kind: tool.kind,
    implementation_type: tool.implementation_type,
    required: Array.isArray(tool.required) ? tool.required : [],
    host: tool.host,
    page_url: tool.page_url,
    source_frame_url: tool.source_frame_url || null,
    registration_surface: tool.registration_surface || null,
    stable_key: tool.stable_key,
    search: toolSearchText(tool),
  };
}

function slimSite(site) {
  const { applyTrust } = require('./webmcpScorer');
  applyTrust(site, { findingsLimit: 8, toolFindingsLimit: 4 });
  const tools = Array.isArray(site.tools)
    ? site.tools.map((tool) => ({ ...slimTool(tool), trust: tool.trust || null }))
    : [];
  return { ...site, tools, trust: site.trust || null };
}

function findSitesArrayStart(raw) {
  const markers = [
    Buffer.from('\n  "sites": ['),
    Buffer.from('\n  "sites":['),
    Buffer.from('"sites": ['),
    Buffer.from('"sites":['),
  ];
  for (const marker of markers) {
    const i = raw.indexOf(marker);
    if (i >= 0) return i + marker.length;
  }
  throw new Error('webmcp sites array not found');
}

const SITE_START = Buffer.from('{"host":');
const NEXT_SITE = Buffer.from('},{"host":');

/** After this many nested lists in one file, the slow way is quicker than trying again. */
const MAX_NESTED = 50;

/**
 * Yields one site at a time, fast for files as catalogStore writes them. Inside a JSON string every quote has a backslash, so
 * NEXT_SITE is never text. It can be in a nested list, and then the piece before it is not valid JSON and is continued to the
 * next one. From the first site that does not look as expected, scanSites takes over. It reads any file.
 */
function* splitSites(raw, from) {
  let start = from;
  let search = from;
  let nested = 0;
  const looksRight = (at) => raw.subarray(at, at + SITE_START.length).equals(SITE_START); // also at the end of the file
  while (nested <= MAX_NESTED && looksRight(start)) {
    const next = raw.indexOf(NEXT_SITE, search);
    if (next < 0) break; // the last site, and whatever follows the list
    let site;
    try {
      site = JSON.parse(raw.toString('utf8', start, next + 1));
    } catch {
      nested += 1;
      search = next + 1;
      continue;
    }
    yield { site, start, end: next + 1 };
    start = next + 2;
    search = start;
  }
  yield* scanSites(raw, start);
}

function indexSitesBuffer(raw) {
  const sites = [];
  const ranges = [];
  for (const { site, start, end } of splitSites(raw, findSitesArrayStart(raw))) {
    if (!site || !site.host || site.published === false) continue;
    sites.push(slimSite(site));
    ranges.push({ host: site.host, start, end });
  }
  return { sites, ranges };
}

/** Finds each site by counting brackets. */
function* scanSites(raw, from) {
  let i = from;
  let inString = false;
  let escape = false;
  let depth = 0;
  let objStart = -1;

  while (i < raw.length) {
    const c = raw[i];
    if (inString) {
      if (escape) escape = false;
      else if (c === 0x5c) escape = true;
      else if (c === 0x22) inString = false;
      i += 1;
      continue;
    }
    if (c === 0x22) {
      inString = true;
      i += 1;
      continue;
    }
    if (c === 0x7b) {
      if (depth === 0) objStart = i;
      depth += 1;
      i += 1;
      continue;
    }
    if (c === 0x7d) {
      depth -= 1;
      if (depth === 0 && objStart >= 0) {
        const objEnd = i + 1;
        yield { site: JSON.parse(raw.toString('utf8', objStart, objEnd)), start: objStart, end: objEnd };
        objStart = -1;
      }
      i += 1;
      continue;
    }
    if (c === 0x5d && depth === 0) break;
    i += 1;
  }
}

function loadSlimCatalog(filePath) {
  const raw = readSitesBuffer(filePath);
  const { sites, ranges } = indexSitesBuffer(raw);
  const byHost = new Map();
  const rangeByHost = new Map();
  for (let n = 0; n < sites.length; n += 1) {
    byHost.set(sites[n].host, sites[n]);
    rangeByHost.set(ranges[n].host, ranges[n]);
  }
  return { sites, byHost, rangeByHost, raw };
}

function readSiteRange(filePath, range, rawBuffer) {
  const raw = rawBuffer || readSitesBuffer(filePath);
  const len = range.end - range.start;
  return JSON.parse(raw.toString('utf8', range.start, range.start + len));
}

module.exports = {
  splitSites,
  scanSites,
  loadSlimCatalog,
  readSiteRange,
  indexSitesBuffer,
  findSitesArrayStart,
  slimTool,
  toolSearchText,
};
