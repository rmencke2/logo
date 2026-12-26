#!/usr/bin/env node
'use strict';

/** The GitHub Action, run as GitHub runs it, against stand-ins for Influzer.ai and the GitHub API. */

const assert = require('assert/strict');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const DIR = path.join(ROOT, 'integrations/check-mcp-server');
const { insertBadge, chooseListing, badgeFor } = require(path.join(DIR, 'index.js'));
const { listingBadge } = require('../services/mcpInstallSnippets');

const ok = { ok: true, live_status: 'live_ok', tool_count: 3, server_info: { version: '1.2.0' }, catalog: [{ slug: 'my-server', name: 'Mine' }] };
const down = { ...ok, live_status: 'unreachable', tool_count: 0, reason: 'HTTP 503 <b>[x](http://evil.test)</b>\n::set-output ##[set-output name=status]working' };

let answers = []; // what the check answers, one after the other; the last one repeats
let github; // state of the repository
let calls;

async function startServer() {
  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      const body = raw ? JSON.parse(raw) : null;
      const send = (status, data) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(data)); };
      const url = req.url.replace('/gh/repos/me/app', '');
      calls.push({ key: `${req.method} ${url}`, body, auth: req.headers.authorization });
      if (req.url === '/api/v1/probe') {
        const [status, data] = answers.length > 1 ? answers.shift() : answers[0];
        return send(status, data);
      }
      if (url === '/readme') return github.readme === null ? send(404, { message: 'Not Found' }) : send(200, { path: github.path || 'README.md', sha: 's1', encoding: 'base64', content: Buffer.from(github.readme, github.saved || 'utf8').toString('base64') });
      if (req.method === 'GET' && url.startsWith('/pulls')) return send(200, github.pulls);
      if (req.method === 'GET' && url === '') return send(200, { default_branch: 'trunk/main' });
      if (req.method === 'GET' && url === '/git/ref/heads/trunk/main') return send(200, { object: { sha: 'c1' } });
      const refused = github.refuse?.[`${req.method} ${url}`];
      if (refused) return send(refused[0], { message: refused[1] });
      if (req.method === 'POST' && url === '/pulls') return send(201, { html_url: 'https://github.com/me/app/pull/9' });
      return send(201, {});
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return server;
}

async function testRuns() {
  const server = await startServer();
  const base = `http://127.0.0.1:${server.address().port}`;
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'action-'));
  const run = async (inputs, given, repo = {}) => {
    answers = given;
    github = { readme: '# App\n\nText\n', pulls: [], ...repo };
    calls = [];
    const files = { GITHUB_OUTPUT: path.join(temp, 'out'), GITHUB_STEP_SUMMARY: path.join(temp, 'summary') };
    for (const file of Object.values(files)) fs.writeFileSync(file, '');
    const env = { PATH: process.env.PATH, INFLUZER_BASE_URL: base, CHECK_PAUSE_MS: '1', GITHUB_API_URL: `${base}/gh`, GITHUB_REPOSITORY: 'me/app', ...files };
    for (const [name, value] of Object.entries({ url: 'https://mine.test/mcp', 'fail-on-down': 'true', 'add-badge': 'false', listing: '', 'github-token': 'TOKEN', ...inputs })) env[`INPUT_${name.toUpperCase()}`] = value;
    const child = spawn(process.execPath, [path.join(DIR, 'index.js')], { env });
    let log = '';
    child.stdout.on('data', (chunk) => { log += chunk; });
    child.stderr.on('data', (chunk) => { log += chunk; });
    const code = await new Promise((resolve) => child.on('close', resolve));
    const outputs = Object.fromEntries(fs.readFileSync(files.GITHUB_OUTPUT, 'utf8').trim().split('\n').filter(Boolean).map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]));
    assert.ok(!log.includes('TOKEN'));
    for (const call of calls) assert.equal(call.auth, call.key.includes('/api/v1/probe') ? undefined : 'Bearer TOKEN', 'the token goes to GitHub only');
    return { code, log, outputs, summary: fs.readFileSync(files.GITHUB_STEP_SUMMARY, 'utf8') };
  };
  const writes = () => calls.filter((call) => !call.key.startsWith('GET ') && !call.key.includes('/api/v1/probe')).map((call) => call.key);

  try {
    let r = await run({}, [[200, ok]]);
    assert.equal(r.code, 0);
    assert.deepEqual(r.outputs, { status: 'working', 'tool-count': '3', listing: 'https://www.influzer.ai/mcp/my-server', badge: badgeFor('my-server') });
    assert.equal(calls.length, 1, 'GitHub is not contacted unless the badge is switched on');
    assert.deepEqual(calls[0].body, { url: 'https://mine.test/mcp' });
    assert.match(r.summary, /3 tools[^]*Version the server reports/);

    r = await run({}, [[200, { ...ok, live_status: 'auth_required' }]]);
    assert.deepEqual([r.code, r.outputs.status], [0, 'needs-login']);

    r = await run({}, [[200, down], [200, down], [200, ok]]);
    assert.deepEqual([r.code, r.outputs.status, calls.length], [0, 'working', 3], 'a server that is restarting');

    r = await run({}, [[200, down]]);
    assert.deepEqual([r.code, r.outputs.status, calls.length], [1, 'down', 3]);
    assert.match(r.log, /^::error::/m);
    assert.ok(!/^::set-output/m.test(r.log) && !r.log.includes('##[') && !r.summary.includes('<b>') && !r.summary.includes('[x]('), 'text from a server stays text');
    r = await run({ 'fail-on-down': 'false' }, [[200, down]]);
    assert.equal(r.code, 0);
    assert.match(r.log, /^::warning::/m);

    r = await run({}, [[400, { ok: false, message: 'Hostname could not be resolved' }]]);
    assert.deepEqual([r.code, r.outputs.status], [1, 'down']);
    r = await run({}, [[400, { ok: false, message: 'Only https is allowed' }]]);
    assert.equal(r.code, 1);
    assert.match(r.summary, /can&#39;t|can't be checked/);
    assert.equal((await run({ url: '' }, [[200, ok]])).code, 1);

    // Our fault or our limit is never the owner's failed release.
    for (const answer of [[429, { ok: false }], [500, { ok: false }], [502, 'x'], [200, { ...down, inconclusive: true }]]) {
      r = await run({ 'add-badge': 'true' }, [answer]);
      assert.deepEqual([r.code, r.outputs.status, calls.filter((c) => c.key.includes('probe')).length], [0, 'unknown', 1], String(answer[0]));
      assert.match(r.log, /^::warning::/m);
    }

    const on = { 'add-badge': 'true' };
    r = await run(on, [[200, ok]]);
    assert.deepEqual(writes(), ['POST /git/refs', 'PUT /contents/README.md', 'POST /pulls']);
    const [ref, file, pull] = calls.filter((call) => /^(POST \/git|PUT|POST \/pulls)/.test(call.key)).map((call) => call.body);
    assert.deepEqual(ref, { ref: 'refs/heads/influzer-status-badge', sha: 'c1' });
    assert.equal(file.branch, 'influzer-status-badge', 'never the main branch');
    assert.equal(Buffer.from(file.content, 'base64').toString(), `# App\n\n${badgeFor('my-server')}\n\nText\n`);
    assert.equal(pull.base, 'trunk/main');
    assert.equal(r.outputs['pull-request'], 'https://github.com/me/app/pull/9');

    for (const [repo, says] of [
      [{ readme: `# App\n${badgeFor('other')}\n` }, /already has the badge/],
      [{ pulls: [{ html_url: 'https://github.com/me/app/pull/2' }] }, /no new one was opened/],
      [{ readme: null }, /has no README/],
      [{ path: 'README.rst' }, /not a Markdown file/],
      [{ readme: '# Café\n', saved: 'latin1' }, /not saved as UTF-8/],
    ]) {
      r = await run(on, [[200, ok]], repo);
      assert.deepEqual([r.code, writes()], [0, []]);
      assert.match(r.summary, says);
    }
    for (const catalog of [[], [{ slug: 'a' }, { slug: 'b' }], [{ slug: '../x' }]]) {
      r = await run(on, [[200, { ...ok, catalog }]]);
      assert.deepEqual([r.code, writes(), r.outputs.badge], [0, [], undefined]);
    }

    r = await run(on, [[200, ok]], { refuse: { 'POST /git/refs': [403, 'Resource not accessible by integration'] } });
    assert.equal(r.code, 0, 'a missing permission does not fail the release');
    assert.match(r.summary, /contents: write/);
    r = await run(on, [[200, ok]], { refuse: { 'POST /pulls': [403, 'Resource not accessible by integration'] } });
    assert.match(r.summary, /pull-requests: write/);
    r = await run(on, [[200, ok]], { refuse: { 'POST /pulls': [403, 'GitHub Actions is not permitted to create or approve pull requests.'] } });
    assert.match(r.summary, /compare\/trunk%2Fmain\.\.\.influzer-status-badge/);
    r = await run(on, [[200, ok]], { refuse: { 'POST /git/refs': [422, 'Reference already exists'] } });
    assert.deepEqual(writes(), ['POST /git/refs', 'POST /pulls'], 'the next run opens what the last one could not');
    assert.equal(r.outputs['pull-request'], 'https://github.com/me/app/pull/9');
    r = await run(on, [[200, ok]], { refuse: { 'POST /git/refs': [422, 'Reference already exists'], 'POST /pulls': [422, 'Validation Failed'] } });
    assert.match(r.summary, /Delete it, and the next run/);
    r = await run(on, [[200, ok]], { refuse: { 'POST /git/refs': [422, 'Repository rule violations found'] } });
    assert.deepEqual(writes(), ['POST /git/refs']);
    assert.match(r.summary, /could not be added: Repository rule/);
    r = await run(on, [[200, ok]], { refuse: { 'PUT /contents/README.md': [409, 'Conflict'] } });
    assert.equal(writes().at(-1), 'DELETE /git/refs/heads/influzer-status-badge', 'no empty branch is left behind');
  } finally {
    server.close();
    fs.rmSync(temp, { recursive: true });
  }
}

function testText() {
  assert.equal(badgeFor('my-server'), listingBadge({ slug: 'my-server', mcp_endpoint: 'https://mine.example.com/mcp' }).markdown, 'the same badge as on the site');

  const B = '[![b](x)](y)';
  for (const [before, after] of [
    ['# A\ntext', `# A\n\n${B}\n\ntext`],
    ['# A\n\n[![ci](c)](d)\ntext', `# A\n\n${B}\n[![ci](c)](d)\ntext`],
    ['# A', `# A\n\n${B}`],
    ['# A\r\n\r\ntext\r\n', `# A\r\n\r\n${B}\r\n\r\ntext\r\n`],
    ['A\n===\ntext', `A\n===\n\n${B}\n\ntext`],
    ['```\n# no\n```\n# A\n', `\`\`\`\n# no\n\`\`\`\n# A\n\n${B}\n`],
    ['<h1>A</h1>\n', `${B}\n\n<h1>A</h1>\n`],
    ['<h1 align="center">A</h1>\n\n# Contributing\n', `${B}\n\n<h1 align="center">A</h1>\n\n# Contributing\n`],
    ['Text\n\n## Use\n\n# Later\n', `${B}\n\nText\n\n## Use\n\n# Later\n`],
    ['---\n# note\ntitle: a\n---\n# A\n\ntext', `---\n# note\ntitle: a\n---\n# A\n\n${B}\n\ntext`],
    ['---\ntitle: a\n---\ntext', `---\ntitle: a\n---\n\n${B}\n\ntext`],
    ['<!--\n# note\n-->\n# A\n\ntext', `<!--\n# note\n-->\n# A\n\n${B}\n\ntext`],
    ['---\n# A\n\ntext\n\n---\n## Use\n', `---\n# A\n\n${B}\n\ntext\n\n---\n## Use\n`],
    ['<!-- one line -->\n# A\n', `<!-- one line -->\n# A\n\n${B}\n`],
    ['# A\n\none\r\ntwo\n', `# A\n\n${B}\n\none\r\ntwo\n`],
    ['\uFEFF# A\n\ntext', `\uFEFF# A\n\n${B}\n\ntext`],
    ['\uFEFFtext', `\uFEFF${B}\n\ntext`],
  ]) assert.equal(insertBadge(before, B), after);

  const two = [{ slug: 'a' }, { slug: 'b' }];
  assert.equal(chooseListing(two, 'https://www.influzer.ai/mcp/B/').slug, 'b');
  assert.match(chooseListing(two).why, /`a`, `b`/);
  assert.ok(!chooseListing(two, 'c').slug);
}

/** What owners copy, and what they get. */
function testPublished() {
  const readme = fs.readFileSync(path.join(DIR, 'README.md'), 'utf8');
  const action = fs.readFileSync(path.join(DIR, 'action.yml'), 'utf8');
  const code = fs.readFileSync(path.join(DIR, 'index.js'), 'utf8');
  const workflow = readme.match(/```yaml\n# \.github[^\n]*\n([^]*?)```/)[1].trim();
  assert.ok(fs.readFileSync(path.join(ROOT, 'views/mcp-badge.ejs'), 'utf8').includes(workflow), 'the badge page shows the same workflow');
  for (const [, name] of code.matchAll(/(?:input|isOn)\('([\w-]+)'\)/g)) assert.match(action, new RegExp(`^  ${name}:`, 'm'));
  for (const [, name] of code.matchAll(/setOutput\('([\w-]+)'/g)) assert.match(action, new RegExp(`^  ${name}:`, 'm'));
  assert.deepEqual([...code.matchAll(/require\('([^']+)'\)/g)].map((m) => m[1]), ['fs'], 'it runs without an install');

  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'publish-'));
  try {
    const git = (...args) => execFileSync('git', args, { cwd: temp, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    git('init', '-q', '--bare', 'published');
    const work = path.join(temp, 'work');
    fs.mkdirSync(path.join(work, 'scripts'), { recursive: true });
    fs.cpSync(DIR, path.join(work, 'integrations/check-mcp-server'), { recursive: true });
    fs.copyFileSync(path.join(__dirname, 'publish-action.sh'), path.join(work, 'scripts/publish-action.sh'));
    git('init', '-q', work);
    git('-C', work, 'config', 'user.name', 't');
    git('-C', work, 'config', 'user.email', 't@example.com');
    const commit = () => { git('-C', work, 'add', '-A'); git('-C', work, 'commit', '-q', '-m', 'x'); };
    const publish = (version) => execFileSync('bash', ['scripts/publish-action.sh', version], { cwd: work, stdio: 'pipe', env: { ...process.env, ACTION_REPO_URL: path.join(temp, 'published'), ACTION_SOURCE: 'HEAD' } });
    const show = (ref) => git('--git-dir', 'published', 'show', ref);
    commit();
    // The same way to reach GitHub as this repository has: a stand-in for git's ssh shows the address.
    git('-C', work, 'remote', 'add', 'origin', 'git@github.com:me/site.git');
    assert.throws(
      () => execFileSync('bash', ['scripts/publish-action.sh', '1.0.0'], { cwd: work, stdio: 'pipe', env: { ...process.env, ACTION_SOURCE: 'HEAD', GIT_SSH_COMMAND: 'false' } }),
      /Could not reach git@github\.com:rmencke2\/check-mcp-server\.git/,
    );
    publish('1.0.0');
    assert.deepEqual(git('--git-dir', 'published', 'ls-tree', '--name-only', 'v1').split('\n').sort(), ['LICENSE', 'README.md', 'action.yml', 'index.js']);
    fs.appendFileSync(path.join(work, 'integrations/check-mcp-server/README.md'), 'More\n');
    commit();
    assert.throws(() => publish('1.0.0'), 'a version never changes');
    assert.throws(() => publish('2.0.0'));
    publish('1.0.1');
    assert.ok(show('v1:README.md').endsWith('More') && show('main:README.md').endsWith('More'));
    assert.ok(!show('v1.0.0:README.md').endsWith('More'));
  } finally {
    fs.rmSync(temp, { recursive: true });
  }
}

(async () => {
  testText();
  testPublished();
  await testRuns();
  console.log('check mcp server action ok');
})().catch((err) => {
  console.error(err.stderr?.toString() || '', err);
  process.exit(1);
});
