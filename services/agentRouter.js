'use strict';

/**
 * Three tools for agents that need to act now: which MCP server or WebMCP site fits a task, what one vendor offers,
 * and a curated pack as a ready config.
 *
 * Ranking: how well the listing fits the request, then evidence level, then the text score. Payment is not an input.
 * Nothing is padded: no match means an empty list. Names of tools and listings come from other people, so they are
 * cut short and stripped, and their descriptions are never passed on.
 */

const { getAllMcpServers, findMcpServerBySlug, isInTop100 } = require('./mcpDirectoryService');
const { loadCatalog: loadWebmcpCatalog } = require('./webmcpDirectoryService');
const { getVendor, getVendorOfServer, findCapabilities, findVendorsByName, capabilitiesOf, getSurface } = require('./vendorGraphService');
const { textRelevance, isGeneratedOrLowQuality } = require('./mcpDiscoveryRelevance');
const { httpsRemoteUrl, httpsRemoteTemplate, parseStdioFromInstall, configKey, isPublicServerUrl } = require('./mcpInstallSnippets');
const { loadAllowlistPacks, getAllowlistPackById } = require('./mcpAllowlistService');
const { trustBrief } = require('./mcpTrustView');
const { READ_ONLY_ANNOTATIONS, workbenchToolMeta } = require('./mcpDiscoveryApps');

const MAX_BYTES = 4096;
const DEFAULT_LIMIT = 5;
const MAX_LIMIT = 10;
const MAX_VENDOR_ROWS = 5;
const MAX_WORDS = 12;
const RECENT_DAYS = 30;
const DAY_MS = 86400000;
const RUNTIMES = ['headless', 'browser', 'any'];
const EVIDENCE_LEVELS = ['listed', 'live', 'verified'];
const FORMATS = ['raw', 'claude', 'cursor', 'vscode'];
/** The trust layer (decision 0017) found a problem, such as a known vulnerability. Never set while that layer is off. */
const CAUTION = 'trust_tier_caution';
const NOTE = 'evidence_level says what Influzer checked, not that a tool is safe. Review access before you connect.';

// --- What the tools promise ------------------------------------------------------------------------------------

const text = { type: 'string' };
const nullable = { type: ['string', 'null'] };
const count = { type: 'integer' };
const listOf = (items) => ({ type: 'array', items });
const object = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required, additionalProperties: false });

const CONNECT = {
  type: 'object',
  description: 'http: connect to url. http_template: fill the {parts} of url first. stdio: run command with args. webmcp: open page_url in a browser session and use the tools the page registers.',
  properties: { type: { type: 'string', enum: ['http', 'http_template', 'stdio', 'webmcp'] }, url: text, command: text, args: listOf(text), page_url: text },
  required: ['type'],
  additionalProperties: false,
};
const SURFACE = {
  kind: { type: 'string', enum: ['mcp', 'webmcp'] },
  id: { ...text, description: 'MCP server slug or website host' },
  name: text,
  vendor: { ...nullable, description: 'Vendor domain, when known' },
  surface_type: { type: ['string', 'null'], enum: ['mcp_remote', 'mcp_local', 'webmcp_declarative', 'webmcp_imperative', null] },
  requires_browser_session: { type: 'boolean' },
  connect: CONNECT,
  tools: { ...listOf(text), description: 'Some known tool names, best matches first' },
  evidence_level: { type: 'string', enum: EVIDENCE_LEVELS, description: 'verified: recent live check and evidence that the vendor publishes it. live: recent live check. listed: neither.' },
  official: { type: 'boolean', description: 'True only with evidence that the vendor publishes it' },
  checked_at: nullable,
  risk_flags: listOf(text),
  page_url: text,
};

const DEFINITIONS = [
  {
    name: 'resolve_agent_interface',
    description:
      'Find how an agent can do a task right now: a remote or local MCP server, or a website with WebMCP tools. Returns connection details, known tool names, evidence level, risk flags and why each was selected. runtime "headless" returns MCP only, "browser" returns WebMCP only. Returns an empty list when nothing fits. Not a safety verdict.',
    annotations: READ_ONLY_ANNOTATIONS,
    _meta: workbenchToolMeta(),
    inputSchema: {
      type: 'object',
      properties: {
        intent: { type: 'string', minLength: 2, maxLength: 200, description: 'The task in a few words, e.g. "flight search" or "create a github issue". Leave out personal details.' },
        domain: { type: 'string', maxLength: 253, description: 'Only this vendor, e.g. "stripe.com"' },
        runtime: { type: 'string', enum: RUNTIMES, default: 'any', description: 'headless: no browser. browser: a page is or can be open. any: both.' },
        min_evidence_level: { type: 'string', enum: EVIDENCE_LEVELS, default: 'listed' },
        official_only: { type: 'boolean', default: false },
        allowlist_pack: { type: 'string', maxLength: 60, description: 'Only listings in this Influzer pack, e.g. "sales"' },
        limit: { type: 'integer', minimum: 1, maximum: MAX_LIMIT, default: DEFAULT_LIMIT },
        cursor: { type: 'string', maxLength: 8, description: 'next_cursor of the previous answer' },
      },
      required: ['intent'],
      additionalProperties: false,
    },
    outputSchema: object({
      results: listOf(object({ ...SURFACE, why_selected: text })),
      total: { ...count, description: 'Matches before paging' },
      zero_result: { type: 'boolean' },
      next_cursor: nullable,
      hint: nullable,
      note: text,
    }),
  },
  {
    name: 'inspect_vendor_surfaces',
    description:
      'Everything Influzer lists for one vendor: its MCP servers and its websites with WebMCP tools, who publishes each, the last live check, and which one to use with and without a browser.',
    annotations: READ_ONLY_ANNOTATIONS,
    _meta: workbenchToolMeta(),
    inputSchema: {
      type: 'object',
      properties: { vendor_or_domain: { type: 'string', minLength: 2, maxLength: 253, description: 'A domain ("notion.com") or a product name ("notion")' } },
      required: ['vendor_or_domain'],
      additionalProperties: false,
    },
    outputSchema: object({
      vendor: { type: ['object', 'null'], properties: { domain: text, mcp_count: count, webmcp_count: count }, required: ['domain', 'mcp_count', 'webmcp_count'], additionalProperties: false },
      mcp: listOf(object({ ...SURFACE, status: text })),
      webmcp: listOf(object({ ...SURFACE, status: text })),
      recommended_path: object({ headless: nullable, browser: nullable }),
      candidates: { ...listOf(text), description: 'Vendor domains to choose from when the name fits several' },
      hint: nullable,
      note: text,
    }),
  },
  {
    name: 'get_vetted_pack',
    description:
      'A curated Influzer pack or reviewed recipe as a ready config, plus websites to use in a browser session. Pass a pack ("sales", "support", "finance", "ops"), a recipe slug, or a use case. Servers that did not answer the last check are left out and listed under skipped. Never contains credentials.',
    annotations: READ_ONLY_ANNOTATIONS,
    _meta: workbenchToolMeta(),
    inputSchema: {
      type: 'object',
      properties: {
        pack_slug_or_use_case: { type: 'string', minLength: 2, maxLength: 120 },
        client_format: { type: 'string', enum: FORMATS, default: 'raw', description: 'claude (Claude Code .mcp.json), cursor and vscode return the JSON config of that client. raw returns connection details per server.' },
      },
      required: ['pack_slug_or_use_case'],
      additionalProperties: false,
    },
    outputSchema: object({
      pack: { type: ['object', 'null'], properties: { id: text, title: text, kind: { type: 'string', enum: ['pack', 'recipe'] }, page_url: text }, required: ['id', 'title', 'kind', 'page_url'], additionalProperties: false },
      client_format: { type: 'string', enum: FORMATS },
      config: { type: ['object', 'null'] },
      servers: listOf(object({ id: text, evidence_level: { type: 'string', enum: EVIDENCE_LEVELS }, risk_flags: listOf(text), connect: CONNECT }, ['id', 'evidence_level', 'risk_flags'])),
      browser_sites: listOf(object({ id: text, page_url: text, evidence_level: { type: 'string', enum: EVIDENCE_LEVELS } })),
      skipped: listOf(object({ id: text, reason: { type: 'string', enum: ['not_listed', 'unreachable', 'no_connection_details', 'needs_setup', 'too_long', 'left_out_after_review', CAUTION] } })),
      available_packs: listOf(text),
      note: text,
    }),
  },
];

// --- One listing, as an agent sees it --------------------------------------------------------------------------

/** Text from a listing: one line, no control or invisible characters, short. */
function clean(value, max) {
  const line = String(value ?? '').replace(/[\p{C}\p{Zl}\p{Zp}<>`]+/gu, ' ').replace(/\s+/g, ' ').trim();
  return [...line].slice(0, max).join('');
}

/** Tool names an agent can call as they are. One we would have to change is left out: it would not work. */
const toolNames = (tools) => [...new Set((tools || []).map((tool) => String(tool?.name ?? '')).filter((name) => /^[\w.:/-]{1,100}$/.test(name)))];

const PLAIN_URL = /^https:\/\/[\x21-\x7e]{1,480}$/i;
const NPM_PACKAGE = /^(?:@[a-z0-9~-][\w.~-]*\/)?[a-z0-9~][\w.~-]*(?:@[\w.^~-]+)?$/i;

/** An address we would hand to an agent: public, no spaces or odd characters, no sign-in inside. */
function isPlainUrl(value) {
  if (!PLAIN_URL.test(value || '') || !isPublicServerUrl(value)) return false;
  const { username, password } = new URL(value);
  return !username && !password;
}

function isRecent(date, now = Date.now()) {
  const at = Date.parse(date || '');
  // A day of tolerance for clocks. A date further ahead is wrong, not recent.
  return Number.isFinite(at) && now - at <= RECENT_DAYS * DAY_MS && at - now <= DAY_MS;
}

/** @returns {{connect: object, needsSetup: boolean} | null} */
function mcpConnect(server) {
  const url = httpsRemoteUrl(server);
  if (url && isPlainUrl(url)) return { connect: { type: 'http', url }, needsSetup: false };
  const template = url ? null : httpsRemoteTemplate(server);
  if (template) return PLAIN_URL.test(template) ? { connect: { type: 'http_template', url: template }, needsSetup: true } : null;
  const stdio = parseStdioFromInstall(server.install_command);
  const name = stdio?.args.at(-1);
  if (!name || name.length > 214 || !NPM_PACKAGE.test(name)) return null;
  // Anything after the package is a path, a config file or an address the person must fill in.
  const rest = server.install_command.slice(server.install_command.lastIndexOf(name) + name.length).trim();
  return { connect: { type: 'stdio', command: stdio.command, args: stdio.args }, needsSetup: Boolean(rest) };
}

function levelOf(live, official) {
  if (!live) return 'listed';
  return official ? 'verified' : 'live';
}

/** @returns {object | null} null when the listing is gone or an agent could not connect to it */
function describeMcp(server) {
  const found = server.slug.length <= 200 && mcpConnect(server);
  if (!found) return null;
  const { connect, needsSetup } = found;
  const surface = getSurface('mcp', server.slug, server);
  const status = server.quality?.live_status || 'not_probed';
  const official = surface?.relationship === 'official';
  const live = (status === 'live_ok' || status === 'auth_required') && isRecent(server.quality?.probed_at);
  const flags = [];
  if (server.quality?.auth_gate === 'required') flags.push('sign_in_required');
  if (connect.type === 'stdio') flags.push('runs_code_on_your_machine');
  if (needsSetup) flags.push('needs_setup');
  if (!official) flags.push('publisher_not_confirmed');
  if (surface?.published_by.uses_name) flags.push('uses_the_name_of_another_vendor');
  if (!live) flags.push('no_recent_live_check');
  if (trustBrief(server)?.tier === 'caution') flags.push(CAUTION);
  return {
    kind: 'mcp',
    id: server.slug,
    name: clean(server.name, 80),
    vendor: surface?.vendor_domain || null,
    surface_type: connect.type === 'stdio' ? 'mcp_local' : 'mcp_remote',
    requires_browser_session: false,
    connect,
    tools: toolNames(server.tools),
    evidence_level: levelOf(live, official),
    official,
    checked_at: server.quality?.probed_at || null,
    risk_flags: flags,
    page_url: `https://www.influzer.ai/mcp/${server.slug}`,
    status,
  };
}

function describeSite(site) {
  const surface = getSurface('webmcp', site.host);
  if (!surface || !isPlainUrl(site.canonical_url)) return null;
  const official = surface.relationship === 'official';
  const live = surface.live_status === 'verified_live' && isRecent(surface.checked_at);
  const flags = ['acts_in_your_browser_session'];
  if (site.transact_count > 0) flags.push('has_payment_or_order_tools');
  if (surface.live_status === 'degraded') flags.push('some_listed_tools_missing');
  if (surface.live_status === 'not_detected') flags.push('no_tools_seen_last_time');
  if (site.trust?.tier === 'needs-review' || site.trust?.tier === 'flagged') flags.push('tool_definitions_need_review');
  if (surface.live_status === 'not_checked') flags.push('no_recent_live_check');
  return {
    kind: 'webmcp',
    id: site.host,
    name: clean(site.name, 80),
    vendor: surface.vendor_domain,
    surface_type: site.implementation === 'declarative' ? 'webmcp_declarative' : 'webmcp_imperative',
    requires_browser_session: true,
    connect: { type: 'webmcp', page_url: site.canonical_url },
    tools: toolNames(site.tools),
    evidence_level: levelOf(live, official),
    official,
    checked_at: surface.checked_at,
    risk_flags: flags,
    page_url: `https://www.influzer.ai/webmcp/sites/${site.host}`,
    status: surface.live_status,
  };
}

/** Worth an agent's time: it answered, and the site had tools, the last time we looked. */
const isUsable = (row) => row && row.status !== 'unreachable' && row.status !== 'not_detected';
/** A tool definition with a critical finding. */
const isFlagged = (site) => site.trust?.tier === 'flagged';

const publicRow = ({ status, ...row }) => row;

// --- resolve_agent_interface -----------------------------------------------------------------------------------

/**
 * How well a listing fits. 4: the request names it. 3: a tool does this and the text fits too.
 * 2: one of the two, clearly. 1: the words are there. 0: no match.
 */
function fitOf(listing, tags, intent, wanted, named) {
  const text_ = textRelevance(listing, intent);
  const tag = wanted.map(({ id }) => tags.find((row) => row.id === id)).find(Boolean);
  const byTool = tag?.basis === 'tools';
  let level = 0;
  if (named) level = 4;
  else if (byTool && text_.tier > 0) level = 3;
  else if (byTool || text_.tier >= 2) level = 2;
  else if (text_.tier > 0) level = 1;
  return { level, score: text_.score, tag: byTool ? tag : null };
}

function whySelected(row, fit, wanted) {
  const reasons = [];
  if (fit.level === 4) reasons.push('Your request names it');
  if (fit.tag) reasons.push(`${row.tools.includes(fit.tag.tool) ? `Tool ${fit.tag.tool}` : 'One of its tools'} fits "${wanted.find(({ id }) => id === fit.tag.id).label}"`);
  else if (fit.level < 4) reasons.push('Its name, description or tools match your words');
  if (row.evidence_level !== 'listed') reasons.push(row.kind === 'mcp' ? `it answered on ${row.checked_at.slice(0, 10)}` : `we saw its tools on ${row.checked_at}`);
  // The domain by name: a lookalike is "official" too, for its own domain.
  if (row.official) reasons.push(row.kind === 'mcp' ? `${getSurface('mcp', row.id).published_by.name || row.vendor} publishes it` : `it is a site of ${row.vendor}`);
  return `${reasons.join('; ')}.`;
}

/** Best tool names for this request first. */
function topTools(row, fit, intent) {
  const words = new Set(intent.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 2));
  const points = (name) => (fit.tag && name === fit.tag.tool ? 10 : 0)
    + name.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase().split(/[^a-z0-9]+/).filter((word) => words.has(word)).length;
  return row.tools.map((name, at) => ({ name, at, points: points(name) }))
    .sort((a, b) => b.points - a.points || a.at - b.at).slice(0, 5).map(({ name }) => name);
}

/** Matching costs time per word, for every listing. Past a dozen words, more of them only cost. */
function shorten(intent) {
  const words = [...new Set(intent.split(/[^\p{L}\p{N}.]+/u).filter(Boolean))];
  return words.length > MAX_WORDS ? words.slice(0, MAX_WORDS).join(' ') : intent;
}

/** Every listing that fits, best first. It pauses now and then: there are 25,000 listings and one thread for all visitors. */
async function rankedMatches({ intent: asked, runtime, pack, vendor }) {
  const intent = shorten(asked);
  const wanted = findCapabilities(intent).slice(0, 2);
  const words = new Set(intent.toLowerCase().split(/[^a-z0-9-]+/));
  const only = (kind) => vendor && new Set(vendor[kind].map((row) => row.slug || row.host));
  const found = [];
  let looked = 0;
  const pause = async () => {
    looked += 1;
    if (looked % 500 === 0) await new Promise((next) => { setImmediate(next); });
  };
  const consider = (listing, kind, describe, named) => {
    const tags = capabilitiesOf(kind, listing.slug);
    const fit = fitOf(listing, tags, intent, wanted, named);
    if (!fit.level) return;
    const row = describe();
    if (isUsable(row)) found.push({ row, fit });
  };

  if (runtime !== 'browser') {
    const mine = only('mcp');
    const allowed = pack && new Set(pack.slugs || []);
    for (const server of getAllMcpServers()) {
      await pause();
      if (mine && !mine.has(server.slug)) continue;
      if (allowed && !allowed.has(server.slug)) continue;
      // Who asks for one vendor or pack gets all of it.
      if (!mine && !allowed && isGeneratedOrLowQuality(server)) continue;
      consider(server, 'mcp', () => describeMcp(server), words.has(server.slug) && isInTop100(server.slug));
    }
  }
  if (runtime !== 'headless') {
    const mine = only('webmcp');
    const allowed = pack && new Set(pack.sites || []);
    for (const site of loadWebmcpCatalog().sites) {
      await pause();
      if (mine && !mine.has(site.host)) continue;
      if ((allowed && !allowed.has(site.host)) || isFlagged(site)) continue;
      const listing = { slug: site.host, name: site.name, description: site.description, category: site.category, tools: site.tools };
      consider(listing, 'webmcp', () => describeSite(site), words.has(site.host));
    }
  }
  found.sort((a, b) => b.fit.level - a.fit.level
    || EVIDENCE_LEVELS.indexOf(b.row.evidence_level) - EVIDENCE_LEVELS.indexOf(a.row.evidence_level)
    || b.fit.score - a.fit.score
    || (a.row.id < b.row.id ? -1 : 1));
  return { found, wanted };
}

const bytes = (value) => Buffer.byteLength(JSON.stringify(value));

async function resolveAgentInterface(args) {
  const { intent, domain, runtime = 'any', min_evidence_level: minLevel = 'listed', official_only: officialOnly = false, limit = DEFAULT_LIMIT } = args;
  const start = args.cursor === undefined ? 0 : Number(args.cursor);
  if (!Number.isInteger(start) || start < 0) throw new InputError('cursor is not one of ours');
  const pack = args.allowlist_pack === undefined ? null : getAllowlistPackById(args.allowlist_pack);
  if (args.allowlist_pack !== undefined && !pack) throw new InputError(`Unknown allowlist_pack. Use one of: ${packIds().join(', ')}`);
  // The full vendor, not the first page of it.
  const vendor = domain === undefined ? null : getVendor(domain, { all: true });

  const { found, wanted } = domain !== undefined && !vendor ? { found: [], wanted: findCapabilities(intent) } : await rankedMatches({ intent, runtime, pack, vendor });
  const matches = found.filter(({ row }) => EVIDENCE_LEVELS.indexOf(row.evidence_level) >= EVIDENCE_LEVELS.indexOf(minLevel) && (!officialOnly || row.official));

  let hint = null;
  if (domain !== undefined && !vendor) hint = 'We list nothing for this domain.';
  else if (!matches.length && vendor) hint = 'This vendor is listed, but nothing fits these limits. Try inspect_vendor_surfaces.';
  else if (!matches.length && found.length) hint = `${found.length} listings fit the task but not min_evidence_level or official_only.`;
  else if (!matches.length && pack) hint = 'Nothing in this pack fits. Try without allowlist_pack.';
  else if (!matches.length) hint = 'No match. Try two or three plain words, such as "flight search".';

  const payload = { results: [], total: matches.length, zero_result: matches.length === 0, next_cursor: null, hint, note: NOTE };
  for (const { row, fit } of matches.slice(start, start + limit)) {
    payload.results.push({ ...publicRow(row), tools: topTools(row, fit, intent), why_selected: whySelected(row, fit, wanted) });
    // Room for a cursor and a hint that are still to come.
    if (bytes(payload) > MAX_BYTES - 80) {
      payload.results.pop();
      break;
    }
  }
  // A page of one kind should not hide that the other kind fits too.
  if (!hint && runtime === 'any' && start === 0) {
    const missing = ['webmcp', 'mcp'].find((kind) => !payload.results.some((row) => row.kind === kind) && matches.some(({ row }) => row.kind === kind));
    if (missing) payload.hint = missing === 'webmcp' ? 'Websites fit too: set runtime to "browser".' : 'MCP servers fit too: set runtime to "headless".';
  }
  const end = start + payload.results.length;
  if (end < matches.length && payload.results.length) payload.next_cursor = String(end);
  return {
    payload,
    demand: {
      intent, domain: vendor?.domain || (domain === undefined ? null : 'other'), runtime,
      surfaces: matches.map(({ row }) => row.kind), zero: matches.length === 0,
    },
  };
}

// --- inspect_vendor_surfaces -----------------------------------------------------------------------------------

function findVendor(value) {
  if (/[.:/]/.test(value)) return { vendor: getVendor(value, { all: true }), candidates: [] };
  const name = value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const byListing = getVendorOfServer(name, { all: true });
  if (byListing && isInTop100(name)) return { vendor: byListing, candidates: [] };
  const domains = [...new Set([...(byListing ? [byListing.domain] : []), ...findVendorsByName(name.replace(/-/g, ''))])];
  if (domains.length === 1) return { vendor: getVendor(domains[0], { all: true }), candidates: [] };
  return { vendor: null, candidates: domains.slice(0, 8) };
}

function inspectVendorSurfaces({ vendor_or_domain: value }) {
  const { vendor, candidates } = findVendor(value.trim());
  const order = (a, b) => EVIDENCE_LEVELS.indexOf(b.evidence_level) - EVIDENCE_LEVELS.indexOf(a.evidence_level) || Number(b.official) - Number(a.official) || Number(isUsable(b)) - Number(isUsable(a));
  const sites = loadWebmcpCatalog().byHost;
  const mcp = (vendor?.mcp || []).map((row) => describeMcp(findMcpServerBySlug(row.slug))).filter(Boolean).sort(order);
  const webmcp = (vendor?.webmcp || []).map((row) => sites.get(row.host)).filter((site) => !isFlagged(site)).map(describeSite).filter(Boolean).sort(order);
  const best = (rows) => {
    const good = rows.filter((row) => isUsable(row) && !row.risk_flags.includes(CAUTION));
    return (good.find((row) => row.official) || good[0])?.id || null;
  };

  let hint = null;
  if (candidates.length) hint = 'Several vendors have this name. Pass one of the candidates.';
  else if (!vendor) hint = 'We list nothing for this vendor.';
  const payload = {
    vendor: vendor && { domain: vendor.domain, mcp_count: vendor.mcp_count, webmcp_count: vendor.webmcp_count },
    mcp: [], webmcp: [],
    recommended_path: { headless: best(mcp), browser: best(webmcp) },
    candidates, hint, note: NOTE,
  };
  // One of each in turn, so a vendor with many servers still shows its site.
  for (let at = 0; at < MAX_VENDOR_ROWS; at += 1) {
    for (const [kind, rows] of [['mcp', mcp], ['webmcp', webmcp]]) {
      if (!rows[at]) continue;
      payload[kind].push({ ...rows[at], tools: rows[at].tools.slice(0, 5) });
      if (bytes(payload) > MAX_BYTES - 80) payload[kind].pop();
    }
  }
  const usable = (rows) => rows.filter(isUsable).length;
  if (usable(payload.mcp) < usable(mcp) || usable(payload.webmcp) < usable(webmcp)) payload.hint = 'More exist. Use resolve_agent_interface with domain.';
  else if (vendor && payload.mcp.length + payload.webmcp.length < vendor.mcp_count + vendor.webmcp_count) payload.hint = 'Not shown: listings that did not answer, have no usable connection details, or were left out after review.';
  return {
    payload,
    demand: { intent: null, domain: vendor?.domain || 'other', runtime: 'any', surfaces: [...mcp, ...webmcp].map((row) => row.kind), zero: !vendor },
  };
}

// --- get_vetted_pack -------------------------------------------------------------------------------------------

const packIds = () => loadAllowlistPacks().map((pack) => pack.id);

const PACK_WORDS = {
  sales: ['crm', 'sale', 'sales', 'outreach', 'revenue'],
  support: ['support', 'helpdesk', 'customer', 'tickets'],
  finance: ['finance', 'accounting', 'bookkeeping', 'invoices', 'invoicing'],
  ops: ['ops', 'devops', 'engineering', 'infrastructure', 'incident', 'incidents'],
};

const FILLER = new Set(['a', 'an', 'the', 'and', 'for', 'my', 'our', 'team', 'work', 'pack', 'tools', 'servers', 'mcp']);

/** Every word must fit one pack. "search engine for customer data" is not a support team. */
function findPackByUse(value) {
  const words = value.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word && !FILLER.has(word));
  if (!words.length) return null;
  const fits = loadAllowlistPacks().filter((pack) => words.every((word) => (PACK_WORDS[pack.id] || [pack.id]).includes(word)));
  return fits.length === 1 ? fits[0] : null; // two packs would be a guess
}

/** Only recipes an Influzer reviewer marked as verified. */
async function findRecipe(value) {
  const { getDatabase } = require('../database');
  const { getPublishedRecipeBySlug } = require('./mcpRecipeService');
  try {
    const recipe = await getPublishedRecipeBySlug(await getDatabase(), value.toLowerCase());
    if (!recipe?.verified_by_influzer) return null;
    return { id: recipe.slug, title: recipe.revision.title, slugs: recipe.revision.server_slugs, sites: recipe.revision.site_hosts, page_url: recipe.canonical_url };
  } catch (err) {
    if (/no such table/.test(err.message)) return null;
    throw err;
  }
}

function configFor(format, rows) {
  if (format === 'raw') return null;
  const entries = {};
  for (const { id, connect } of rows) {
    const remote = connect.type === 'http';
    const entry = remote ? { url: connect.url } : { command: connect.command, args: connect.args };
    if (format !== 'cursor') entry.type = remote ? 'http' : 'stdio';
    entries[configKey(id)] = entry;
  }
  return format === 'vscode' ? { servers: entries } : { mcpServers: entries };
}

async function getVettedPack({ pack_slug_or_use_case: value, client_format: format = 'raw' }) {
  const wanted = value.trim();
  const named = getAllowlistPackById(wanted);
  const recipe = named ? null : await findRecipe(wanted);
  const pack = named || (recipe ? null : findPackByUse(wanted));
  const source = pack || recipe;
  const skipped = [];
  const rows = [];
  for (const slug of source?.slugs || []) {
    const server = findMcpServerBySlug(slug);
    const row = server && describeMcp(server);
    if (!server) skipped.push({ id: slug, reason: 'not_listed' });
    else if (!row) skipped.push({ id: slug, reason: 'no_connection_details' });
    else if (!isUsable(row)) skipped.push({ id: slug, reason: 'unreachable' });
    else if (row.risk_flags.includes(CAUTION)) skipped.push({ id: slug, reason: CAUTION });
    else if (row.risk_flags.includes('needs_setup') && format !== 'raw') skipped.push({ id: slug, reason: 'needs_setup' });
    else rows.push(row);
  }
  const sites = (source?.sites || []).map((host) => {
    const site = loadWebmcpCatalog().byHost.get(host);
    const row = site && describeSite(site);
    if (!site) skipped.push({ id: host, reason: 'not_listed' });
    else if (isFlagged(site)) skipped.push({ id: host, reason: 'left_out_after_review' });
    else if (!isUsable(row)) skipped.push({ id: host, reason: row ? 'unreachable' : 'no_connection_details' });
    return isUsable(row) && !isFlagged(site) ? { id: row.id, page_url: row.connect.page_url, evidence_level: row.evidence_level } : null;
  }).filter(Boolean);

  const build = () => ({
    pack: source && {
      id: source.id, title: clean(source.title, 100), kind: pack ? 'pack' : 'recipe',
      page_url: pack ? `https://www.influzer.ai/mcp/allowlist?pack=${pack.id}` : source.page_url,
    },
    client_format: format,
    config: source ? configFor(format, rows) : null,
    servers: rows.map((row) => ({ id: row.id, evidence_level: row.evidence_level, risk_flags: row.risk_flags, ...(format === 'raw' ? { connect: row.connect } : {}) })),
    browser_sites: sites,
    skipped,
    available_packs: source ? [] : packIds(),
    note: NOTE,
  });
  let payload = build();
  while (bytes(payload) > MAX_BYTES && rows.length) {
    skipped.push({ id: rows.pop().id, reason: 'too_long' });
    payload = build();
  }
  const surfaces = [...rows.map(() => 'mcp'), ...sites.map(() => 'webmcp')];
  return { payload, demand: { intent: wanted, domain: null, runtime: 'any', surfaces, zero: !source } };
}

// --- Calls -----------------------------------------------------------------------------------------------------

class InputError extends Error {}

/** Checks arguments against the tool's own inputSchema, so what we publish and what we accept cannot differ. */
function checkInput(schema, args) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw new InputError('arguments must be an object');
  for (const name of schema.required) if (args[name] === undefined) throw new InputError(`${name} is required`);
  for (const [name, value] of Object.entries(args)) {
    const rule = Object.hasOwn(schema.properties, name) ? schema.properties[name] : null;
    if (!rule) throw new InputError(`Unknown argument. Use: ${Object.keys(schema.properties).join(', ')}`);
    const right = rule.type === 'integer' ? Number.isInteger(value) : typeof value === rule.type;
    if (!right) throw new InputError(`${name} must be of type ${rule.type}`);
    if (rule.enum && !rule.enum.includes(value)) throw new InputError(`${name} must be one of: ${rule.enum.join(', ')}`);
    if (rule.type === 'string' && (value.trim().length < (rule.minLength || 0) || value.length > rule.maxLength)) throw new InputError(`${name} must have ${rule.minLength || 0} to ${rule.maxLength} characters`);
    if (rule.type === 'integer' && (value < rule.minimum || value > rule.maximum)) throw new InputError(`${name} must be ${rule.minimum} to ${rule.maximum}`);
  }
}

const HANDLERS = {
  resolve_agent_interface: resolveAgentInterface,
  inspect_vendor_surfaces: inspectVendorSurfaces,
  get_vetted_pack: getVettedPack,
};

const isRouterTool = (name) => typeof name === 'string' && Object.hasOwn(HANDLERS, name);

/** @returns {Promise<{result: object, demand: object | null}>} an MCP tool result, and what to count */
async function callRouterTool(name, args) {
  try {
    checkInput(DEFINITIONS.find((tool) => tool.name === name).inputSchema, args);
    const { payload, demand } = await HANDLERS[name](args);
    return { result: { content: [{ type: 'text', text: JSON.stringify(payload) }], structuredContent: payload, isError: false }, demand };
  } catch (err) {
    if (!(err instanceof InputError)) throw err;
    return { result: { content: [{ type: 'text', text: `Error: ${err.message}` }], isError: true }, demand: null };
  }
}

module.exports = { DEFINITIONS, MAX_BYTES, EVIDENCE_LEVELS, CAUTION, isRouterTool, callRouterTool, describeMcp, describeSite, isFlagged };
