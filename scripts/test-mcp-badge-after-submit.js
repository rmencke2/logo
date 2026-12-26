'use strict';

/** What a submitter reads about the README badge, from the note to the full submit request. */

const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-badge-submit-'));
process.env.DB_PATH = path.join(dir, 'test.db');
process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));

// Nothing in this test may send mail, subscribe anyone or write to data/.
// Replaced before anything else loads, because other modules keep their own reference.
const email = require('../emailService');
let mails = 0;
email.sendMcpSubmissionEmail = async () => { mails += 1; };
const saved = [];
const isSubmission = (file) => String(file).includes('mcp-submissions');
for (const name of ['writeFileSync', 'mkdirSync']) {
  const real = fs[name];
  fs[name] = (file, ...rest) => {
    if (!isSubmission(file)) return real(file, ...rest);
    if (name === 'writeFileSync') saved.push(file);
    return undefined;
  };
}

const express = require('express');
const directory = require('../services/mcpDirectoryService');
const row = (slug, extra) => ({ slug, name: slug, tools: [], ...extra });
const catalog = [
  row('acme', { name: 'Acme Mail', github_url: 'https://github.com/acme/mail', mcp_endpoint: 'https://mcp.acme.test/mcp' }),
  row('local-only', { github_url: 'https://github.com/acme/local' }),
  row('mono-a', { github_url: 'https://github.com/acme/mono', mcp_endpoint: 'https://a.acme.test/mcp' }),
  row('mono-b', { github_url: 'https://github.com/acme/mono', mcp_endpoint: 'https://b.acme.test/mcp' }),
];
let catalogBroken = false;
directory.getAllMcpServers = () => {
  if (catalogBroken) throw new Error('catalog unreadable');
  return catalog;
};
directory.findMcpServerBySlug = (slug) => catalog.find((s) => s.slug === slug) || null;

const newsletter = require('../services/newsletterService');
newsletter.subscribeToNewsletter = async () => ({ success: true });

const { badgeNote, registerMcpSubmissionRoutes } = require('../services/mcpSubmissionService');

function testNote() {
  const fresh = badgeNote({ transport: 'http', primaryUrl: 'https://new.test/mcp', githubUrl: 'https://github.com/new/server' });
  assert.match(fresh.text, /Once your listing is live/);
  assert.equal(fresh.url, '/mcp/badge');

  const byAddress = badgeNote({ transport: 'http', primaryUrl: 'https://mcp.acme.test/mcp', githubUrl: '' });
  assert.match(byAddress.text, /already list a server with this address: Acme Mail/);
  assert.equal(byAddress.url, '/mcp/badge?server=acme');
  assert.match(badgeNote({ transport: 'stdio', primaryUrl: '', githubUrl: 'https://github.com/acme/mail' }).text, /this repository/);

  const none = [
    { transport: 'stdio', primaryUrl: 'https://new.test/mcp' },
    { transport: 'unknown', primaryUrl: 'https://new.test/mcp' },
    { transport: 'http', primaryUrl: 'http://new.test/mcp' },
    { transport: 'http', primaryUrl: 'https://{tenant}.new.test/mcp' },
    { transport: 'http', primaryUrl: '' },
    { transport: 'stdio', primaryUrl: '', githubUrl: 'https://github.com/acme/local' },
    { transport: 'stdio', primaryUrl: '', githubUrl: 'https://github.com/acme/mono' },
  ];
  for (const data of none) assert.equal(badgeNote(data), null, JSON.stringify(data));
  // Another server on a host we know is still a new server.
  assert.match(badgeNote({ transport: 'http', primaryUrl: 'https://mcp.acme.test/other' }).text, /Once your listing is live/);
}

async function testRequest() {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => { req.session = {}; next(); });
  registerMcpSubmissionRoutes(app);
  const send = async (base, extra) => {
    const res = await fetch(`${base}/api/mcp/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        submitter_email: 'owner@example.com', server_name: 'New server', category: 'Other', transport: 'http',
        description: 'A server that lists repositories for agents.', primary_url: 'https://new.test/mcp', tools: 'list_repos', ...extra,
      }),
    });
    return { status: res.status, body: await res.json() };
  };
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const ok = await send(base);
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.equal(ok.body.success, true);
    assert.equal(ok.body.badge.url, '/mcp/badge');
    assert.equal(mails, 1);
    assert.equal(saved.length, 1);

    // The submission is already saved, so a failing badge lookup must not look like a failed submission.
    catalogBroken = true;
    const broken = await send(base);
    catalogBroken = false;
    assert.equal(broken.status, 200);
    assert.equal(broken.body.badge, null);
  } finally {
    server.close();
  }
}

(async () => {
  testNote();
  await testRequest();
  console.log('mcp badge after submit ok');
  process.exit(0);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
