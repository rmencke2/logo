/** The running site saves probe samples together, not with a rewrite of the whole history file on every page view. */
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-probe-queue-'));
const file = path.join(tmp, 'history.json');
process.env.MCP_PROBE_HISTORY_PATH = file;
fs.writeFileSync(file, '{"samples":{}}');

require('../services/webmcp/ssrf').assertSafePublicUrl = async (url) => new URL(url); // no lookups in a test
const history = require('../services/mcpProbeHistory');
const { probeMcpUrl } = require('../services/mcpProbeService');
const { getAllMcpServers } = require('../services/mcpDirectoryService');

const saved = () => JSON.parse(fs.readFileSync(file, 'utf8')).samples;
const at = (minute) => new Date(Date.UTC(2026, 11, 30, 10, minute)).toISOString();

async function main() {
  // A probe of a listed server waits, and the next save has it
  const listed = getAllMcpServers().filter((s) => /^https:/.test(s.mcp_endpoint || '')).slice(0, 3);
  assert.equal(listed.length, 3);
  const before = fs.readFileSync(file, 'utf8');
  for (const server of listed) {
    await probeMcpUrl(server.mcp_endpoint, { fetchLiveMcpTools: async () => ({ status: 'ok', httpStatus: 200, latency_ms: 5, tools: [] }) });
  }
  assert.equal(fs.readFileSync(file, 'utf8'), before, 'a probe does not write the file');
  for (const server of listed) assert.equal(history.samplesForSlug(server.slug).at(-1).latency_ms, 5, 'but pages show it at once');
  assert.ok(history.flushProbeSamples() >= 3);
  for (const server of listed) assert.equal(history.samplesForSlug(server.slug).length, 1, 'and not twice after saving');
  for (const server of listed) assert.equal(saved()[server.slug.toLowerCase()].length, 1, server.slug);

  // Samples queued together are written once, by the timer
  const { writeFileSync } = fs;
  let writes = 0;
  fs.writeFileSync = (...args) => { writes += 1; return writeFileSync(...args); };
  for (let i = 0; i < 20; i += 1) history.queueProbeSamples([{ slug: 'demo', at: at(i), status: 'live_ok', latency_ms: i }], { waitMs: 30 });
  assert.equal(writes, 0);
  await new Promise((resolve) => { setTimeout(resolve, 200); });
  assert.equal(writes, 1);
  assert.deepEqual(saved().demo.map((s) => s.latency_ms), [...Array(20).keys()]);
  assert.equal(history.flushProbeSamples(), 0, 'nothing is saved twice');

  // A failed write does not stop the site, and later samples are still saved
  fs.writeFileSync = () => { throw new Error('disk full (expected in this test)'); };
  history.queueProbeSamples([{ slug: 'lost', at: at(1), status: 'live_ok' }]);
  assert.equal(history.flushProbeSamples(), 0);
  fs.writeFileSync = writeFileSync;
  history.queueProbeSamples([{ slug: 'later', at: at(2), status: 'live_ok' }]);
  assert.equal(history.flushProbeSamples(), 1);
  assert.equal(saved().later.length, 1);

  // A script that probes ends without waiting for the timer, and its samples are saved
  const started = Date.now();
  execFileSync(process.execPath, ['-e', `require('./services/mcpProbeHistory').queueProbeSamples([{ slug: 'script', at: '${at(3)}', status: 'live_ok' }])`], { cwd: path.join(__dirname, '..'), timeout: 20000 });
  assert.ok(Date.now() - started < 20000);
  assert.equal(saved().script.length, 1);
}

main().then(() => {
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('mcp probe queue tests passed');
  process.exit(0);
}, (err) => { console.error(err); process.exit(1); });
