'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const {
  buildCodeModeSummary,
  buildCodeModeZip,
  readStoredZip,
  tokenCount,
} = require('../services/mcpCodeModeExport');

function main() {
  assert.equal(tokenCount('ping'), 1);
  assert.equal(tokenCount(''), 0);

  const server = {
    slug: 'Demo Server',
    name: 'Demo',
    tools: [
      {
        name: 'search',
        description: 'Find pages',
        inputSchema: {
          type: 'object',
          required: ['q'],
          properties: {
            q: { type: 'string', description: 'Query' },
            limit: { type: 'integer' },
          },
        },
      },
      { name: 'ping' },
      { name: '../../x', description: 'ends */ here\nnext' },
      { name: 'x' },
    ],
  };

  const summary = buildCodeModeSummary(server);
  assert.equal(summary.toolCount, 4);
  assert.equal(summary.withSchema, 1);
  assert.equal(summary.allTokens, 19 + tokenCount('../../x\nends */ here next') + tokenCount('x'));
  assert.equal(summary.downloadPath, '/mcp/Demo%20Server/code-mode.zip');

  const zip = buildCodeModeZip(server);
  assert.equal(zip.filename, 'influzer-demo-server-code-mode.zip');
  const entries = readStoredZip(zip.buffer);
  const paths = entries.map((entry) => entry.path).sort();
  assert.deepEqual(paths, [
    'servers/demo-server/README.md',
    'servers/demo-server/index.ts',
    'servers/demo-server/ping.ts',
    'servers/demo-server/search.ts',
    'servers/demo-server/x.ts',
    'servers/demo-server/x2.ts',
  ]);
  assert.ok(paths.every((entry) => entry.startsWith('servers/demo-server/')));

  const search = entries.find((entry) => entry.path.endsWith('/search.ts')).contents;
  assert.match(search, /import \{ callMCPTool \} from "\.\.\/\.\.\/\.\.\/client\.js"/);
  assert.match(search, /q: string;/);
  assert.match(search, /limit\?: number;/);
  assert.match(search, /callMCPTool<unknown>\("search", input\)/);
  assert.doesNotMatch(search, /\[key: string\]/);

  const ping = entries.find((entry) => entry.path.endsWith('/ping.ts')).contents;
  assert.match(ping, /\[key: string\]: unknown;/);
  assert.match(ping, /callMCPTool<unknown>\("ping", input\)/);

  const sneaky = entries.find((entry) => entry.path.endsWith('/x.ts')).contents;
  assert.match(sneaky, /callMCPTool<unknown>\("\.\.\/\.\.\/x", input\)/);
  assert.match(sneaky, /ends \* \/ here next/);
  assert.doesNotMatch(sneaky, /\*\/ here/);

  const index = entries.find((entry) => entry.path.endsWith('/index.ts')).contents;
  assert.match(index, /export \{ search \} from "\.\/search\.js"/);
  assert.match(index, /export \{ x2 \} from "\.\/x2\.js"/);

  const readme = entries.find((entry) => entry.path.endsWith('/README.md')).contents;
  assert.match(readme, /https:\/\/www\.influzer\.ai\/mcp\/Demo%20Server/);
  assert.match(readme, /does not include a sandbox or credentials/);
  assert.match(readme, /Handshake the server before you connect it/);

  assert.equal(buildCodeModeSummary({ slug: 'empty', tools: [] }), null);
  assert.equal(buildCodeModeZip({ slug: 'empty', tools: [{ name: '' }] }), null);

  const page = fs.readFileSync(path.join(__dirname, '..', 'views', 'mcp-server.ejs'), 'utf8');
  assert.match(page, /code-mode\.zip/);
  assert.match(page, /Download code-mode files/);
  const route = fs.readFileSync(path.join(__dirname, '..', 'services', 'staticService.js'), 'utf8');
  assert.match(route, /\/mcp\/:slug\/code-mode\.zip/);

  console.log('mcp code-mode export ok');
}

main();
