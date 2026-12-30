'use strict';

/** What homepage B shows. A part whose data is missing is left out, so one broken source never takes the page down. */

const { MAX_CHECK_AGE_MS } = require('../mcpHandshakeBadge');
const { STATUS } = require('../mcpServerPageView');

const ROWS = 6;
const OWN_LISTING = 'influzer-mcp-discovery'; // the page offers it above already

const JOBS = [
  ['Databases', '/mcp?q=databases'], ['Search & Web', '/mcp?q=search%20%26%20web'], ['Files & Docs', '/mcp?q=files%20%26%20docs'],
  ['AI & Memory', '/mcp?q=ai%20%26%20memory'], ['Browser automation', '/mcp?q=browser%20automation'], ['Business', '/mcp/business'],
];

function part(name, make, fallback) {
  try { return make() ?? fallback; } catch (err) { console.error(`home b: ${name} left out:`, err.code || err.name); return fallback; }
}

/** The result of our own check, in the words of the server page. Empty when we have none from the last two days. */
function statusWords(server, now = Date.now()) {
  const { live_status: status, probed_at: at } = server?.quality || {};
  if (status === 'local_unprobed') return STATUS.local_unprobed.label;
  const age = now - Date.parse(at);
  return ['live_ok', 'auth_required', 'unreachable'].includes(status) && age <= MAX_CHECK_AGE_MS ? STATUS[status].label : '';
}

const count = (n, one, many) => `${Number(n).toLocaleString('en-US')} ${Number(n) === 1 ? one : many}`;

/** Six rows of each kind. The first view mixes them, and fills up with one kind when the other is short. */
function startRows({ picks, sites, findServer, now }) {
  const mcp = picks.filter((pick) => pick.slug !== OWN_LISTING).slice(0, ROWS).map((pick) => ({
    kind: 'mcp', tag: 'MCP', name: pick.name, href: `/mcp/${encodeURIComponent(pick.slug)}`, line: [pick.job || pick.category, statusWords(findServer(pick.slug), now)].filter(Boolean).join(' · '),
  }));
  const web = sites.slice(0, ROWS).map((site) => ({
    kind: 'webmcp', tag: 'WebMCP', name: site.name, href: `/webmcp/sites/${encodeURIComponent(site.slug)}`, line: [site.tool_count ? `${count(site.tool_count, 'tool', 'tools')} listed` : '', 'Needs a browser agent'].filter(Boolean).join(' · '),
  }));
  const rows = [];
  for (let i = 0; i < ROWS; i += 1) rows.push(...[mcp[i], web[i]].filter(Boolean));
  return rows.map((row, i) => ({ ...row, first: i < ROWS }));
}

/**
 * @param {object} sources each one is called once and may throw
 * @returns {object} locals of views/home-b.ejs
 */
function homeB(sources, { now = Date.now() } = {}) {
  const preview = part('websites', sources.preview, null);
  const picks = part('start here', sources.picks, []);
  const servers = part('server count', sources.serverCount, null);
  const offer = part('ai plan', sources.plan, null);
  return {
    counts: [servers ? count(servers, 'MCP server', 'MCP servers') : '', preview?.siteCount ? count(preview.siteCount, 'WebMCP site', 'WebMCP sites') : ''].filter(Boolean).join(' · '),
    rows: part('rows', () => startRows({ picks, sites: preview?.featuredSites || [], findServer: sources.findServer, now }), []),
    sponsors: part('sponsors', () => { const rail = sources.sponsors(); return { items: rail.items, price: rail.price_usd }; }, { items: [], price: null }),
    connect: part('connect links', sources.connect, { installs: [], setupUrl: '/mcp/discovery/setup' }),
    posts: part('insights', sources.posts, []).slice().sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 2),
    plan: offer,
    jobs: JOBS,
  };
}

module.exports = { homeB, startRows, statusWords, JOBS, ROWS };
