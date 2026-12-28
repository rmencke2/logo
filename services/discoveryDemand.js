'use strict';

/**
 * What agents look for through Discovery, as daily counts per category.
 *
 * The words of a request are never stored: they are turned into one of our own capability ids, or "other", before
 * anything is written. A domain is kept only when it is a vendor we list. A row says "on this day, this kind of client
 * asked for this category N times". It has no IP address, time or full client string.
 */

const { getDatabase } = require('../database');
const { findCapabilities, listCapabilities, loadGraph } = require('./vendorGraphService');

const KEEP_DAYS = 400;
const MAX_ROWS_A_DAY = 5000;
const RUNTIMES = new Set(['headless', 'browser', 'any']);
const CLIENTS = [['cursor', /cursor/i], ['claude', /claude|anthropic/i], ['chatgpt', /chatgpt|openai/i], ['vscode', /vscode|visual studio code/i]];

const COLUMNS = ['day', 'tool', 'intent_category', 'domain_queried', 'runtime', 'matched_surface_types', 'zero_result', 'client_family'];

const run = (db, sql, params = []) => new Promise((resolve, reject) => { db.db.run(sql, params, (err) => (err ? reject(err) : resolve())); });
const all = (db, sql, params = []) => new Promise((resolve, reject) => { db.db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows))); });

async function ensureDemandTable() {
  const db = await getDatabase();
  await run(db, `CREATE TABLE IF NOT EXISTS discovery_demand_daily (
    day TEXT NOT NULL, tool TEXT NOT NULL, intent_category TEXT NOT NULL, domain_queried TEXT NOT NULL,
    runtime TEXT NOT NULL, matched_surface_types TEXT NOT NULL, zero_result INTEGER NOT NULL,
    client_family TEXT NOT NULL, calls INTEGER NOT NULL,
    PRIMARY KEY (day, tool, intent_category, domain_queried, runtime, matched_surface_types, zero_result, client_family)
  ) WITHOUT ROWID`);
  return db;
}

const clientFamily = (userAgent) => CLIENTS.find(([, pattern]) => pattern.test(String(userAgent || '')))?.[0] || 'other';

/** The older tools that take free text. Their answers are only read here, never changed. */
const OLDER_TOOLS = {
  search_mcp_servers: (args, data) => ({ intent: args.query, found: data.shown }),
  recommend_mcp_servers: (args, data) => ({ intent: args.use_case, found: (data.servers || []).length }),
  build_mcp_stack: (args, data) => ({ intent: args.goal, found: (data.servers || []).length }),
};

function demandOfOlderTool(name, args, data) {
  if (!Object.hasOwn(OLDER_TOOLS, name) || !data) return null;
  const { intent, found } = OLDER_TOOLS[name](args || {}, data);
  if (!intent) return null;
  return { intent, domain: null, runtime: 'any', surfaces: found ? ['mcp'] : [], zero: !found };
}

/** Everything that can be stored, chosen from fixed lists. */
function toRow(tool, demand, userAgent, now = new Date()) {
  const category = demand.intent === null ? 'none' : findCapabilities(demand.intent)[0]?.id || 'other';
  let domain = 'none';
  if (demand.domain) domain = loadGraph().byDomain.has(demand.domain) ? demand.domain : 'other';
  const surfaces = [...new Set(demand.surfaces)].filter((kind) => kind === 'mcp' || kind === 'webmcp').sort().join('+') || 'none';
  return [now.toISOString().slice(0, 10), tool, category, domain, RUNTIMES.has(demand.runtime) ? demand.runtime : 'any', surfaces, demand.zero ? 1 : 0, clientFamily(userAgent)];
}

let prunedOn = null;

async function recordDemand(tool, demand, userAgent) {
  const row = toRow(tool, demand, userAgent);
  const db = await getDatabase();
  // Someone who walks through every vendor should not fill the table. The count stays, the domain goes.
  const [{ rows }] = await all(db, 'SELECT COUNT(*) AS rows FROM discovery_demand_daily WHERE day = ?', [row[0]]);
  if (rows >= MAX_ROWS_A_DAY && row[3] !== 'none') row[3] = 'other';
  await run(db, `INSERT INTO discovery_demand_daily (${COLUMNS.join(', ')}, calls) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
    ON CONFLICT (${COLUMNS.join(', ')}) DO UPDATE SET calls = calls + 1`, row);
  if (prunedOn !== row[0]) {
    prunedOn = row[0];
    await run(db, "DELETE FROM discovery_demand_daily WHERE day < date('now', ?)", [`-${KEEP_DAYS} days`]);
  }
}

/** For the admin page: what is asked for, how often nothing fitted, and how much we list for it. */
async function getDemandReport(days = 30) {
  const window = Math.min(Math.max(Number.parseInt(days, 10) || 30, 1), KEEP_DAYS);
  const db = await ensureDemandTable();
  const since = [`-${window - 1} days`];
  const group = (column, extra = '') => all(db, `SELECT ${column} AS key, SUM(calls) AS calls, SUM(CASE WHEN zero_result = 1 THEN calls ELSE 0 END) AS no_match
    FROM discovery_demand_daily WHERE day >= date('now', ?) ${extra} GROUP BY ${column} ORDER BY calls DESC, key LIMIT 100`, since);
  const [categories, domains, runtimes, clients] = await Promise.all([
    group('intent_category', "AND intent_category <> 'none'"),
    group('domain_queried', "AND domain_queried <> 'none'"),
    group('runtime'),
    group('client_family'),
  ]);
  const listed = new Map(listCapabilities().map((capability) => [capability.id, capability]));
  const withSupply = categories.map((row) => {
    const capability = listed.get(row.key);
    return { ...row, label: capability?.label || (row.key === 'other' ? 'Other (not in our list)' : row.key), mcp_listed: capability?.mcp_count ?? null, webmcp_listed: capability?.webmcp_count ?? null };
  });
  const gaps = withSupply
    .filter((row) => row.no_match > 0 || row.webmcp_listed === 0 || row.mcp_listed === 0)
    .sort((a, b) => b.no_match - a.no_match || b.calls - a.calls || a.key.localeCompare(b.key))
    .slice(0, 25);
  return { days: window, gaps, categories: withSupply, domains: domains.slice(0, 25), runtimes, clients };
}

module.exports = { ensureDemandTable, recordDemand, demandOfOlderTool, toRow, clientFamily, getDemandReport };
