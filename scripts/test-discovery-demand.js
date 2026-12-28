'use strict';

/** Demand counts, through the real endpoint: right numbers, and nothing a person typed. */

const assert = require('node:assert/strict');
const os = require('os');
const path = require('path');
const fs = require('fs');
const http = require('http');
const express = require('express');

process.env.DB_PATH = path.join(os.tmpdir(), `discovery-demand-${process.pid}-${Date.now()}.db`);

const { getDatabase } = require('../database');
const { registerMcpDiscoveryRoutes } = require('../services/mcpDiscoveryMcpService');
const { ensureDemandTable, recordDemand, toRow, clientFamily, getDemandReport } = require('../services/discoveryDemand');

const SECRET = 'zebra-secret';

async function main() {
  const db = await ensureDemandTable();
  const all = (sql, params = []) => new Promise((done, fail) => { db.db.all(sql, params, (err, rows) => (err ? fail(err) : done(rows))); });
  const total = async () => (await all('SELECT COALESCE(SUM(calls), 0) AS n FROM discovery_demand_daily'))[0].n;

  const app = express();
  app.use(express.json());
  registerMcpDiscoveryRoutes(app);
  const server = http.createServer(app);
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
  let id = 0;
  const call = async (name, args, agent = 'Cursor/1.0 (person@example.com)') => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/mcp/discovery`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'user-agent': agent, 'x-forwarded-for': '203.0.113.77' },
      body: JSON.stringify({ jsonrpc: '2.0', id: (id += 1), method: 'tools/call', params: { name, arguments: args } }),
    });
    return (await res.json()).result;
  };

  await call('resolve_agent_interface', { intent: `flight search ${SECRET}` });
  await call('resolve_agent_interface', { intent: `flight search ${SECRET}` });
  await call('resolve_agent_interface', { intent: `${SECRET} qqqq`, domain: `${SECRET}.example`, runtime: 'browser' }, `Agent ${SECRET}`);
  await call('inspect_vendor_surfaces', { vendor_or_domain: 'docs.stripe.com' }, 'claude-code/2');
  await call('inspect_vendor_surfaces', { vendor_or_domain: SECRET });
  await call('get_vetted_pack', { pack_slug_or_use_case: SECRET });
  await call('search_mcp_servers', { query: `${SECRET} qqqq` });
  await call('search_mcp_servers', { query: 'send invoice' });
  const wanted = 8;
  // Not counted: a refused call, an older tool without free text, an unknown tool.
  await call('resolve_agent_interface', { intent: 'x', runtime: SECRET });
  await call('get_mcp_server', { slug: 'github' });
  await call(SECRET, {});

  for (let tries = 0; tries < 100 && (await total()) < wanted; tries += 1) await new Promise((done) => { setTimeout(done, 20); });
  await new Promise((done) => { setTimeout(done, 100); });
  assert.equal(await total(), wanted);

  const rows = await all('SELECT * FROM discovery_demand_daily');
  assert.ok(!/zebra|qqqq|203\.0\.113|example\.com|@/.test(JSON.stringify(rows)), 'something a person sent was stored');
  const columns = (await all('PRAGMA table_info(discovery_demand_daily)')).map((column) => column.name);
  assert.deepEqual(columns, ['day', 'tool', 'intent_category', 'domain_queried', 'runtime', 'matched_surface_types', 'zero_result', 'client_family', 'calls']);
  assert.ok(rows.every((row) => /^\d{4}-\d\d-\d\d$/.test(row.day)));

  const find = (match) => rows.filter((row) => Object.entries(match).every(([key, value]) => row[key] === value));
  const [flights] = find({ tool: 'resolve_agent_interface', intent_category: 'flight-search' });
  assert.equal(flights?.calls, 2, JSON.stringify(rows));
  assert.deepEqual([flights.client_family, flights.zero_result, flights.runtime], ['cursor', 0, 'any']);
  const [missing] = find({ tool: 'resolve_agent_interface', intent_category: 'other' });
  assert.deepEqual([missing.domain_queried, missing.zero_result, missing.matched_surface_types, missing.client_family, missing.runtime], ['other', 1, 'none', 'other', 'browser']);
  assert.equal(find({ tool: 'inspect_vendor_surfaces', domain_queried: 'stripe.com', client_family: 'claude' }).length, 1);
  assert.equal(find({ tool: 'search_mcp_servers', intent_category: 'other', zero_result: 1 }).length, 1);

  // Only fixed values fit in a row, whatever a caller passes.
  const row = toRow('get_vetted_pack', { intent: SECRET, domain: SECRET, runtime: SECRET, surfaces: [SECRET, 'webmcp', 'mcp', 'mcp'], zero: false }, SECRET, new Date('2026-12-27T23:59:59Z'));
  assert.deepEqual(row, ['2026-12-27', 'get_vetted_pack', 'other', 'other', 'any', 'mcp+webmcp', 0, 'other']);
  assert.equal(clientFamily(undefined), 'other');

  // The admin view
  const report = await getDemandReport(7);
  assert.equal(report.categories.reduce((sum, entry) => sum + entry.calls, 0), 6);
  assert.equal(report.gaps[0].key, 'other');
  const flightRow = report.categories.find((entry) => entry.key === 'flight-search');
  assert.ok(flightRow.mcp_listed > 0 && flightRow.webmcp_listed > 0 && flightRow.label);
  assert.ok(report.domains.some((entry) => entry.key === 'stripe.com'));
  assert.equal((await getDemandReport('nonsense')).days, 30);

  // One request cannot hold any number of calls.
  const batch = (size) => fetch(`http://127.0.0.1:${server.address().port}/mcp/discovery`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Array.from({ length: size }, (_, at) => ({ jsonrpc: '2.0', id: at, method: 'ping' }))),
  });
  assert.equal((await batch(21)).status, 400);
  assert.equal((await (await batch(20)).json()).length, 20);

  // On a full day the count stays and the domain goes.
  const today = new Date().toISOString().slice(0, 10);
  await all("WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 5000) INSERT INTO discovery_demand_daily SELECT ?, 'fill', 'other', 'd' || i, 'any', 'none', 0, 'other', 1 FROM n", [today]);
  await recordDemand('inspect_vendor_surfaces', { intent: null, domain: 'notion.com', runtime: 'any', surfaces: ['mcp'], zero: false }, 'cursor');
  assert.equal((await all("SELECT * FROM discovery_demand_daily WHERE domain_queried = 'notion.com'")).length, 0);
  await all("DELETE FROM discovery_demand_daily WHERE tool = 'fill'");

  // Old rows go. A later process prunes on its first write of the day.
  await all("INSERT INTO discovery_demand_daily VALUES ('2020-01-01', 'x', 'other', 'none', 'any', 'none', 1, 'other', 5)");
  delete require.cache[require.resolve('../services/discoveryDemand')];
  await require('../services/discoveryDemand').recordDemand('get_vetted_pack', { intent: 'sales', domain: null, runtime: 'any', surfaces: [], zero: true }, '');
  assert.equal((await all("SELECT * FROM discovery_demand_daily WHERE day = '2020-01-01'")).length, 0);

  // Counting that fails does not break the answer.
  await all('DROP TABLE discovery_demand_daily');
  const logged = console.error;
  console.error = () => {};
  assert.equal((await call('resolve_agent_interface', { intent: 'flight search' })).isError, false);
  await assert.rejects(recordDemand('get_vetted_pack', { intent: 'sales', domain: null, runtime: 'any', surfaces: [], zero: true }, ''));
  console.error = logged;

  // The report is for admins only.
  const source = fs.readFileSync(path.join(__dirname, '../services/adminService.js'), 'utf8');
  assert.match(source, /'\/admin\/api\/mcp-discovery\/demand', requireAuth, requireAdmin/);

  await new Promise((done) => { server.close(done); server.closeAllConnections(); });
  await getDatabase();
  console.log('discovery demand ok');
}

main().then(() => 0, (err) => { console.error(err); return 1; }).then((code) => {
  fs.rmSync(process.env.DB_PATH, { force: true });
  process.exit(code);
});
