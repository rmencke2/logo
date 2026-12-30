'use strict';

/**
 * What the page of one MCP server shows, and in which words. The template only lays it out.
 * Each fact has one place: the status line, the side list or the Status tab.
 */

const { httpsRemoteTemplate } = require('./mcpInstallSnippets');
const { MAX_CHECK_AGE_MS } = require('./mcpHandshakeBadge');

const STATUS = {
  live_ok: { key: 'working', label: 'Working', result: 'Answered, no sign-in needed', history: 'working' },
  auth_required: { key: 'sign-in', label: 'Sign-in needed', result: 'Answered, sign-in needed', history: 'sign-in needed' },
  unreachable: { key: 'down', label: 'Not responding', result: 'No working answer', history: 'no working answer' },
  not_probed: { key: 'unknown', label: 'Not checked', result: 'Not checked yet', history: 'no clear answer' },
  local_unprobed: { key: 'local', label: 'Runs on your computer', result: 'We cannot check a server that runs on your computer' },
};
/** The daily check writes its own words into the history. */
const SAMPLE_STATUS = { ok: 'live_ok', ok_empty: 'live_ok', error: 'unreachable', failed: 'unreachable' };
const SIGN_IN = { live_ok: 'None seen', auth_required: 'Required' };

/** How sure we are about a listing: the levels of the vendor pages. */
const LEVELS = {
  verified: { value: 'Verified', note: 'A check in the last 30 days worked, and the owner of the domain publishes it. It is not a safety rating.' },
  live: { value: 'Live' },
  listed: { value: 'Listed' },
};

const MAIN_CLIENTS = ['claude', 'chatgpt', 'cursor', 'vscode'];
const MORE_CLIENTS = ['claude-code', 'acp'];
const FIRST_TOOLS = 4;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "29 Dec 2026", or with the time "29 Dec 2026, 08:30 UTC". Empty for anything that is not a date. */
function day(value, { time = false } = {}) {
  const ms = Date.parse(value || '');
  if (Number.isNaN(ms)) return '';
  const date = new Date(ms);
  const text = `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
  return time ? `${text}, ${date.toISOString().slice(11, 16)} UTC` : text;
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/**
 * The newest check with a clear answer, by the same rules as the README badge: after two days it is no longer
 * the status of today, only the last thing we know.
 */
function statusView(server, latest, now) {
  const quality = server.quality || {};
  const daily = { status: STATUS[quality.live_status] ? quality.live_status : 'not_probed', checkedAt: quality.probed_at };
  const isNewer = daily.status !== 'not_probed' && Date.parse(daily.checkedAt) > Date.parse(latest?.checkedAt);
  const check = latest && STATUS[latest.status] && !isNewer ? latest : daily;
  const id = check.status;
  const at = check.checkedAt;
  const answered = id !== 'not_probed' && id !== 'local_unprobed';
  const stale = answered && !(now - Date.parse(at) <= MAX_CHECK_AGE_MS);
  return {
    ...STATUS[id],
    ...(stale && { key: 'unknown', label: 'Not checked recently' }),
    id,
    at: at || null,
    result: id === 'not_probed' && day(at) ? 'No clear answer' : STATUS[id].result,
    // A try without a clear answer is not a check, so the status line has no date then
    checked: answered ? day(at) : '',
    checkedAt: id === 'local_unprobed' ? '' : day(at, { time: true }),
  };
}

/** Where the server runs. Null when the listing does not say. */
function runsOf(server, snippets) {
  const transport = String(server.transport || '').toLowerCase();
  if (snippets?.has_remote || httpsRemoteTemplate(server)) return 'Remote';
  if (transport === 'stdio' || transport === 'local') return 'On your computer';
  // An address on the reader's own computer, or only a command
  if (server.install_command) return 'On your computer';
  return ['http', 'sse', 'streamable-http'].includes(transport) ? 'Remote' : null;
}

function sideFacts({ server, snippets, status, publishedBy, relatedSurfaces }) {
  const runs = runsOf(server, snippets);
  const domain = relatedSurfaces?.domain || hostOf(snippets?.remote_url);
  const pricing = server.pricing;
  const rows = [
    runs && { label: 'Runs', value: runs },
    domain && { label: 'Domain', value: domain, href: relatedSurfaces?.href },
    // On Overview the WebMCP section has this link
    relatedSurfaces && !relatedSurfaces.webmcp.length && { label: 'Same vendor', value: `All ${relatedSurfaces.total} listings`, href: relatedSurfaces.href },
    // The rest of the label, "Runs on example.com", is the line above
    publishedBy && { label: 'Publisher', value: publishedBy.name ? publishedBy.label.replace(/^Published by (the )?/, '') : 'Not confirmed' },
    (SIGN_IN[status.id] || runs !== 'On your computer') && { label: 'Sign-in', value: SIGN_IN[status.id] || 'Not known' },
    server.category && { label: 'Category', value: server.category, href: `/mcp/all?category=${encodeURIComponent(server.category)}` },
    pricing && {
      label: 'Pricing',
      value: [pricing.model_label, pricing.starting_price].filter(Boolean).join(' · ') || pricing.glance_value || 'See the note',
      href: pricing.url,
      external: true,
      note: pricing.summary,
    },
  ];
  return rows.filter(Boolean);
}

/**
 * The text blocks for Claude and ChatGPT mix steps with the address. Here they are apart, so "Copy address" copies only that.
 * @returns {{ id, label, help, steps, code, copyLabel }}
 */
function clientView(id, client, snippets) {
  const view = { id, label: client.label, help: client.summary, steps: [], code: client.code, copyLabel: client.language === 'bash' ? 'Copy command' : 'Copy setup' };
  if (id !== 'claude' && id !== 'chatgpt') return view;
  return {
    ...view,
    help: '',
    steps: client.code.split('\n').filter((line) => line && !/^Name: /.test(line)).map((line) => (line.includes(snippets.remote_url) ? 'Paste the address below' : line)),
    code: snippets.remote_url,
    copyLabel: 'Copy address',
  };
}

function connectView(server, snippets) {
  if (!snippets) return { clients: [], more: [], command: '', note: '' };
  const pick = (ids) => ids.filter((id) => snippets.clients[id]?.available).map((id) => clientView(id, snippets.clients[id], snippets));
  const command = !snippets.has_remote && server.install_command ? server.install_command : '';
  const template = snippets.has_remote ? null : httpsRemoteTemplate(server);
  let note = '';
  if (template) note = snippets.clients.claude.summary;
  else if (command) note = 'This server runs on your computer. Claude and ChatGPT on the web cannot reach it.';
  return {
    clients: pick(MAIN_CLIENTS),
    // The same command is already above the client list
    more: pick(MORE_CLIENTS).filter((client) => client.code !== command),
    command,
    note,
  };
}

function toolsView(server) {
  const tools = (server.tools || []).filter((tool) => tool?.name);
  return {
    all: tools,
    first: tools.slice(0, FIRST_TOOLS),
    more: tools.length > FIRST_TOOLS,
    count: `${tools.length} tool${tools.length === 1 ? '' : 's'}`,
    described: tools.some((tool) => tool.description),
  };
}

function statusFacts({ server, snippets, status, verification, listingLabel, current, tools }) {
  const quality = server.quality || {};
  const large = (quality.badges || []).find((badge) => badge.key === 'large_tool_surface');
  const rows = [
    { label: 'Result', value: status.result },
    status.checkedAt && { label: status.id === 'not_probed' ? 'Last try' : 'Checked', value: status.checkedAt, datetime: status.at },
    // A server without a working answer can still send an error quickly
    status.id !== 'unreachable' && verification?.latency_ms > 0 && { label: 'Response time', value: `${verification.latency_ms} ms` },
    verification?.uptime_label && { label: 'Uptime, 30 days', value: verification.uptime_label.replace(' samples ', ' checks ') },
    verification?.grade_letter && { label: 'Verification grade', value: `${verification.grade_letter} (${verification.grade})` },
    snippets?.has_remote && verification?.transport && !/^(unknown|stdio|local)/.test(verification.transport) && { label: 'Connection', value: verification.transport.replace(/^(streamable-)?http, HTTPS$/, 'HTTPS').replace(/^sse, HTTPS$/, 'SSE over HTTPS') },
    quality.demoware_tier_label && { label: 'Listing', value: quality.demoware_tier_label },
    { label: 'Tool list', value: tools.all.length ? quality.tools_source_label : 'None yet. Look at what the server offers before you connect.' },
    tools.all.length && quality.tool_desc_label && { label: 'Tool descriptions', value: quality.tool_desc_label },
    large && { label: 'Number of tools', value: large.label },
    current && LEVELS[current.evidence_level] && { label: 'Evidence', ...LEVELS[current.evidence_level] },
    listingLabel && { label: 'Check when it was submitted', value: [listingLabel.text, day(listingLabel.date)].filter(Boolean).join(', '), note: listingLabel.help },
  ];
  return rows.filter((row) => row && row.value);
}

function historyView(verification) {
  return (verification?.history || []).map((sample) => {
    const status = STATUS[SAMPLE_STATUS[sample.status] || sample.status] || STATUS.not_probed;
    return { at: sample.at, text: [day(sample.at, { time: true }), status.history, status !== STATUS.unreachable && sample.latency_ms > 0 && `${sample.latency_ms} ms`].filter(Boolean).join(' · ') };
  });
}

/** @param {{ server: object, installSnippets?: object, latestCheck?: object, verification?: object, listingLabel?: object, publishedBy?: object, relatedSurfaces?: object }} data */
function buildServerPageView({ server, installSnippets: snippets = null, latestCheck: latest = null, verification = null, listingLabel = null, publishedBy = null, relatedSurfaces = null, now = Date.now() }) {
  const status = statusView(server, latest, now);
  const tools = toolsView(server);
  const current = relatedSurfaces?.mcp.find((row) => row.current);
  return {
    status,
    tools,
    connect: connectView(server, snippets),
    side: sideFacts({ server, snippets, status, publishedBy, relatedSurfaces }),
    statusRows: statusFacts({ server, snippets, status, verification, listingLabel, current, tools }),
    history: historyView(verification),
    checkAgain: snippets?.probe_url ? `/mcp/probe?url=${encodeURIComponent(snippets.remote_url)}` : '',
    docsUrl: server.docs_url && server.docs_url !== server.github_url ? server.docs_url : '',
    webmcp: (relatedSurfaces?.webmcp || []).map((site) => ({
      name: site.name,
      href: site.href,
      flagged: site.flagged || site.needs_review,
      text: [
        site.tool_count ? `${site.tool_count} tool${site.tool_count === 1 ? '' : 's'} for agents in the browser` : '',
        site.checked_on ? `${site.status} on ${day(site.checked_on)}` : site.status.toLowerCase(),
        site.needs_review && !site.flagged ? 'tool definitions need a review' : '',
      ].filter(Boolean).join(' · '),
    })),
  };
}

module.exports = { buildServerPageView, day, FIRST_TOOLS, STATUS };
