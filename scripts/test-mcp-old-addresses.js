'use strict';

/**
 * Old listing addresses keep working when a listing is replaced or renamed.
 * data/*.json is replaced by small made-up files in memory, and nothing is written to disk.
 */

const assert = require('node:assert/strict');
const fs = require('fs');
const http = require('http');
const { spawnSync } = require('child_process');
const os = require('os');
const path = require('path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-old-addresses-'));
process.env.DB_PATH = path.join(tmp, 'test.db');
process.env.MCP_CLAIMS_DIR = path.join(tmp, 'claims');
process.env.MCP_PROBE_HISTORY_PATH = path.join(tmp, 'history.json');
fs.writeFileSync(process.env.MCP_PROBE_HISTORY_PATH, '{"samples":{}}');
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));

const email = require('../emailService');
const mails = [];
email.sendMcpApprovalEmail = async (mail) => { mails.push(mail); };
require('../services/newsletterService').subscribeToNewsletter = async () => ({ success: true });

const dataDir = path.join(__dirname, '..', 'data') + path.sep;
const files = new Map();
const inMemory = (file) => typeof file === 'string' && path.resolve(file).startsWith(dataDir) && file.endsWith('.json');
const real = { existsSync: fs.existsSync, readFileSync: fs.readFileSync, writeFileSync: fs.writeFileSync };
fs.existsSync = (file) => (inMemory(file) ? files.has(path.resolve(file)) : real.existsSync(file));
fs.readFileSync = (file, ...rest) => {
  if (!inMemory(file)) return real.readFileSync(file, ...rest);
  if (files.has(path.resolve(file))) return files.get(path.resolve(file));
  throw Object.assign(new Error(`ENOENT ${file}`), { code: 'ENOENT' });
};
fs.writeFileSync = (file, body, ...rest) => {
  if (inMemory(file)) files.set(path.resolve(file), String(body));
  else real.writeFileSync(file, body, ...rest);
};
const put = (name, value) => files.set(dataDir + name, JSON.stringify(value));
const get = (name) => JSON.parse(files.get(dataDir + name));

const directory = require('../services/mcpDirectoryService');
const admin = require('../services/mcpCatalogAdminService');
const find = (slug) => directory.findMcpServerBySlug(slug)?.slug || null;

const repo = (name) => `https://github.com/acme/${name}`;
const row = (slug, repoName, address, extra) => ({
  slug, id: slug, name: slug, description: `About ${slug}`, category: 'Dev Tools', transport: 'http',
  tools: [{ name: 'one', description: 'Does one thing' }], github_url: repoName && repo(repoName), mcp_endpoint: address, ...extra,
});

function catalog({ generated = [], discovered = [], manual = [], blocked = [] }) {
  files.clear();
  put('servers-generated.json', { categories: ['Dev Tools'], servers: generated });
  put('mcp-servers-discovered.json', { servers: discovered });
  put('mcp-servers-manual.json', { categories: ['Dev Tools'], servers: manual });
  put('mcp-listing-blocklist.json', { slugs: blocked });
  put('mcp-curated-slugs.json', { slugs: ['kept'] });
  put('mcp-top100-pinned.json', { slugs: [] });
  require('../services/mcpAddressChange').clearAddressChanges();
  directory.clearMcpCache();
}

const was = (slug, repoName, address, at = '2026-01-01T00:00:00Z') => ({ slug, repository: repo(repoName), addresses: address ? [address] : [], at });
const change = (from, to, name, address = `https://${name}.test/mcp`, by = admin.updateCatalogServer) => by(from, {
  serverName: 'Name', slug: to, description: 'About', category: 'Dev Tools', transport: 'http', githubUrl: repo(name), mcpEndpoint: address, tools: [{ name: 'one' }],
});

const submit = (id, fields) => put(`mcp-submissions/${id}.json`, {
  serverName: 'New name', description: 'A server for tests', category: 'Dev Tools', transport: 'http',
  submitterEmail: 'owner@example.com', tools: [{ name: 'one', description: 'Does one thing' }], ...fields,
});

function testMerges() {
  catalog({
    generated: [row('kept', 'same', 'https://a.test/mcp'), row('grep', 'mono', 'https://grep.test/mcp'), row('glean', 'glean'), row('plain-a', 'plain')],
    discovered: [
      row('twin', 'same', 'https://a.test/mcp/'), row('directory', 'mono', 'https://directory.test/mcp'),
      row('com-glean', 'glean'), row('plain-b', 'plain'), row('com-late', 'late', 'https://late.test/mcp'), row('gone', 'gone', 'https://gone.test/mcp'),
    ],
    manual: [row('glean', 'glean', 'https://glean.test/mcp'), row('late', 'late', 'https://late.test/mcp'), row('gone-new', 'gone', 'https://gone.test/mcp')],
    blocked: ['gone'],
  });
  assert.equal(find('twin'), 'kept', 'same repository and address');
  assert.equal(find('directory'), 'directory', 'same repository, another address: another server');
  assert.equal(find('grep'), 'grep');
  assert.equal(find('com-glean'), 'glean', 'a listing we chose ourselves');
  assert.equal(find('com-late'), 'late');
  assert.equal(find('COM-LATE'), 'late');
  assert.equal(find('plain-b'), null, 'a shared repository alone does not show that it is the same server');
  assert.equal(find('gone'), null, 'the blocklist wins');
  const slugs = directory.getAllMcpServers().map((s) => s.slug).sort();
  assert.deepEqual(slugs, ['directory', 'glean', 'gone-new', 'grep', 'kept', 'late', 'plain-a'], 'every server is listed once');
}

function testWhichRowIsReplaced() {
  catalog({
    generated: [row('no-address', 'r', undefined), row('same', 'r', 'https://s.test/mcp')],
    manual: [row('new', 'r', 'https://s.test/mcp')],
  });
  assert.equal(find('same'), 'new', 'the row with the same address, not the first in the repository');
  assert.equal(find('no-address'), 'no-address');

  const rich = row('com-glean', 'glean', 'https://glean.test/mcp', { tools: [{ name: 'a' }, { name: 'b' }] });
  catalog({
    generated: [row('glean', 'glean', 'https://glean.test/mcp')], discovered: [rich],
    manual: [row('glean', 'glean', 'https://glean.test/mcp')],
  });
  assert.equal(find('com-glean'), 'glean', 'replaced twice');

  // A person decided that these two are one server, although the addresses differ.
  catalog({ generated: [row('com-agentxhq-agentx', 'x', 'https://x.test/mcp')], manual: [row('agentx', 'x', 'https://x.test')] });
  assert.equal(find('com-agentxhq-agentx'), 'agentx');
}

async function testApproval() {
  const old = row('registry-name', 'app', 'https://app.test/mcp');
  catalog({ generated: [old, row('other-server', 'mono', 'https://one.test/mcp')] });
  submit('s1', { githubUrl: repo('app'), primaryUrl: 'https://app.test/mcp', suggestedSlug: 'nice-name' });
  await admin.approveSubmission('s1', {}, 'admin');
  assert.equal(mails.length, 1);
  assert.equal(find('nice-name'), 'nice-name');
  assert.equal(find('registry-name'), 'nice-name');

  // The registry later drops the old row, so only what we wrote down is left.
  put('servers-generated.json', { categories: ['Dev Tools'], servers: [row('other-server', 'mono', 'https://one.test/mcp')] });
  directory.clearMcpCache();
  assert.equal(find('registry-name'), 'nice-name');

  submit('s4', { githubUrl: repo('app'), primaryUrl: 'https://app.test/v2/mcp', suggestedSlug: 'nice-name' });
  await admin.approveSubmission('s4', {}, 'admin');
  assert.equal(admin.findManualServer('nice-name').address_change.from, 'https://app.test/mcp', 'an approval can change the address too');
  mails.length = 1;

  submit('s2', { githubUrl: repo('mono'), primaryUrl: 'https://two.test/mcp', suggestedSlug: 'second-server' });
  await admin.approveSubmission('s2', {}, 'admin');
  assert.equal(find('other-server'), 'other-server', 'a second server in the repository replaces nothing');
  assert.equal(find('second-server'), 'second-server');
}

function testRename() {
  catalog({ generated: [row('from-registry', 'reg', 'https://reg.test/mcp')], manual: [row('first', 'mine', 'https://mine.test/mcp', { owner_user_id: 7 })] });
  const edit = (slug, to, name, address) => admin.updateCatalogServer(slug, {
    serverName: 'Name', slug: to, description: 'About', category: 'Dev Tools', transport: 'http', githubUrl: repo(name), mcpEndpoint: address, tools: [{ name: 'one', description: 'Does one thing' }],
  });
  const mine = (from, to) => edit(from, to, 'mine', 'https://mine.test/mcp');
  mine('first', 'second');
  mine('second', 'third');
  assert.deepEqual([find('first'), find('second'), find('third')], ['third', 'third', 'third']);
  assert.equal(admin.findManualServer('third').owner_user_id, 7, 'the owner keeps the listing');
  assert.throws(() => mine('third', 'from-registry'), /already uses that slug/);
  mine('third', 'first');
  assert.deepEqual([find('first'), find('second'), find('third')], ['first', 'first', 'first'], 'renamed back');
  assert.ok(!admin.findManualServer('first').previous_slugs.some((old) => old.slug === 'first'));

  edit('from-registry', 'renamed', 'reg', 'https://reg.test/mcp');
  assert.equal(find('from-registry'), 'renamed');
  edit('from-registry', 'renamed', 'reg', 'https://reg.test/mcp');
  assert.equal(find('renamed'), 'renamed', 'an edit through the old slug changes the current listing');
  assert.ok(!directory.getAllMcpServers().some((s) => s.slug === 'from-registry'));

  // Claimed, renamed and moved: the registry still has the old name and address.
  for (const steps of [['newname'], ['newname', 'newname']]) {
    catalog({ generated: [row('reg', 'reg', 'https://reg.test/mcp')], manual: [row('reg', 'reg', 'https://reg.test/mcp', { owner_user_id: 7 })] });
    if (steps.length === 1) edit('reg', 'newname', 'reg', 'https://moved.test/mcp');
    else {
      edit('reg', 'newname', 'reg', 'https://reg.test/mcp');
      edit('newname', 'newname', 'reg', 'https://moved.test/mcp');
    }
    assert.deepEqual(directory.getAllMcpServers().map((s) => s.slug), ['newname']);
    assert.equal(find('reg'), 'newname');
    assert.equal(admin.findManualServer('newname').owner_user_id, 7);
  }

  // Only the address changes, for a listing that took the place of a registry row.
  catalog({ generated: [row('com-app', 'app', 'https://app.test/mcp')], manual: [row('app', 'app', 'https://app.test/mcp')] });
  edit('app', 'app', 'app', 'https://moved.test/mcp');
  assert.deepEqual(directory.getAllMcpServers().map((s) => s.slug), ['app']);
  assert.equal(find('com-app'), 'app');

  // A loop in stored names must not hang the site.
  catalog({ manual: [row('a', 'a', 'https://a.test/mcp', { previous_slugs: [was('b', 'a'), was('x', 'a'), was('a', 'a')] }), row('b', 'b', 'https://b.test/mcp', { previous_slugs: [was('a', 'b')] })] });
  assert.deepEqual([find('a'), find('b'), find('x')], ['a', 'b', 'a']);
}

async function testReusedSlug() {
  catalog({ generated: [row('d', 'd', 'https://d.test/mcp')], manual: [row('b', 'b', 'https://b.test/mcp', { owner_user_id: 1 })] });
  const edit = (from, to, name) => admin.updateCatalogServer(from, {
    serverName: 'Name', slug: to, description: 'About', category: 'Dev Tools', transport: 'http', githubUrl: repo(name), mcpEndpoint: `https://${name}.test/mcp`, tools: [{ name: 'one' }],
  });
  edit('b', 'c', 'b');
  assert.equal(find('b'), 'c');
  submit('s3', { githubUrl: repo('d'), primaryUrl: 'https://d.test/mcp', suggestedSlug: 'b' });
  await admin.approveSubmission('s3', {}, 'admin');
  assert.deepEqual([find('b'), find('c'), find('d')], ['b', 'c', 'b'], 'd leads to the server at its own address');
  assert.deepEqual(admin.findManualServer('b').previous_slugs.map((old) => old.slug), ['d']);
  edit('b', 'e', 'd');
  assert.deepEqual([find('b'), find('c'), find('d')], ['e', 'c', 'e'], 'the slug follows the listing that had it last');

  const { isVerifiedOwner } = require('../services/mcpOwnerAlertService');
  const claims = [{ slug: 'b', userId: 1, status: 'approved' }];
  assert.equal(isVerifiedOwner(1, 'c', { claims }), true, 'the claim follows the rename');
  assert.equal(isVerifiedOwner(1, 'e', { claims }), false, 'and gives no right to the other listing');
}

/** The registry can give a slug to another server later. That server gets its own page. */
function testRegistryReusesSlug() {
  const later = (extra) => { put('servers-generated.json', { categories: ['Dev Tools'], servers: extra }); directory.clearMcpCache(); };
  catalog({ manual: [row('pg', 'mine', 'https://mine.test/mcp')] });
  change('pg', 'mypg', 'mine');
  assert.equal(find('pg'), 'mypg');
  later([row('pg', 'postgres', 'https://pg.test/mcp')]);
  assert.deepEqual([find('pg'), find('mypg')], ['pg', 'mypg']);

  catalog({ generated: [row('plain', 'p')], manual: [row('chosen', 'p', 'https://p.test/mcp')] });
  change('chosen', 'chosen', 'p');
  assert.equal(find('plain'), 'chosen');
  later([row('plain', 'p', 'https://plain.test/mcp')]);
  assert.deepEqual([find('plain'), find('chosen')], ['plain', 'chosen']);

  // The owner moved to a new address first and renamed later. The registry has the first address.
  catalog({ generated: [row('reg', 'reg', 'https://reg.test/mcp')], manual: [row('reg', 'reg', 'https://reg.test/mcp')] });
  change('reg', 'reg', 'reg', 'https://moved.test/mcp');
  change('reg', 'newname', 'reg', 'https://moved.test/mcp');
  assert.deepEqual(directory.getAllMcpServers().map((s) => s.slug), ['newname']);
}

/** The registry files hold copies of listings from here, and rows with neither repository nor address. */
function testBareRegistryRows() {
  for (const copy of [row('old', 'old', undefined, { source: 'manual' }), row('old', '', undefined), row('old', '', undefined, { source: 'manual' })]) {
    catalog({ generated: [copy], manual: [{ ...copy, owner_user_id: 7 }] });
    admin.updateCatalogServer('old', {
      serverName: 'Name', slug: 'new', description: 'About', category: 'Dev Tools', transport: 'stdio', githubUrl: copy.github_url, tools: [{ name: 'one' }],
    });
    assert.deepEqual(directory.getAllMcpServers().map((s) => s.slug), ['new']);
    assert.equal(find('old'), 'new');
  }
}

/** The registry can add a repository to a row that had none. It is still the row that was replaced here. */
function testRegistryRowGetsRepository() {
  const address = 'https://one.test/mcp';
  const kept = { ...row('kept', 'kept', address), previous_slugs: [{ slug: 'reg', repository: '', addresses: [address], at: '2026-12-30T09:00:00.000Z' }] };
  const slugs = () => directory.getAllMcpServers().map((s) => s.slug).sort();
  for (const repository of ['', 'manifest']) {
    catalog({ generated: [row('reg', repository, address)], manual: [kept] });
    assert.deepEqual(slugs(), ['kept'], repository || 'no repository');
    assert.equal(find('reg'), 'kept');
  }
  catalog({ generated: [row('reg', 'other', 'https://two.test/mcp')], manual: [kept] });
  assert.deepEqual(slugs(), ['kept', 'reg'], 'another server under that slug stays');
}

/** A deploy resets the file to the one in git, then puts the server's changes back. */
function testDeploy() {
  const root = path.join(__dirname, '..');
  const deploy = fs.mkdtempSync(path.join(tmp, 'deploy-'));
  fs.mkdirSync(path.join(deploy, 'scripts', 'utils'), { recursive: true });
  fs.mkdirSync(path.join(deploy, 'data'));
  fs.mkdirSync(path.join(deploy, 'services'));
  const files = ['merge-preserved-mcp-manual.js', 'utils/mcp-listing-blocklist.js', 'utils/mcp-listing-edits.js', 'utils/mcp-tool-repairs.js', 'utils/mcp-address-repairs.js'];
  for (const file of [...files.map((name) => `scripts/${name}`), 'services/mcpAddressChange.js']) {
    fs.copyFileSync(path.join(root, file), path.join(deploy, file));
  }
  const run = (inGit, onServer) => {
    fs.writeFileSync(path.join(deploy, 'data', 'mcp-servers-manual.json'), JSON.stringify({ servers: inGit }));
    fs.writeFileSync(path.join(deploy, 'preserved.json'), JSON.stringify({ servers: onServer }));
    const result = spawnSync(process.execPath, [path.join(deploy, 'scripts', 'merge-preserved-mcp-manual.js'), path.join(deploy, 'preserved.json')], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    catalog({ manual: JSON.parse(fs.readFileSync(path.join(deploy, 'data', 'mcp-servers-manual.json'), 'utf8')).servers });
  };

  testDeployKeepsNewAddress(run);
  testDeployKeepsEdits(run);

  const first = row('first', 'mine', 'https://mine.test/mcp', { owner_user_id: 7 });
  catalog({ manual: [first] });
  admin.updateCatalogServer('first', {
    serverName: 'Name', slug: 'second', description: 'About', category: 'Dev Tools', transport: 'http', githubUrl: repo('mine'), mcpEndpoint: 'https://mine.test/mcp', tools: [{ name: 'one' }],
  });
  run([first], get('mcp-servers-manual.json').servers);
  assert.deepEqual([find('first'), find('second')], ['second', 'second'], 'a rename survives');
  assert.equal(admin.findManualServer('second').owner_user_id, 7);

  // The old name went to another server, also one that is not in git, and the deploy runs twice.
  const b = row('b', 'one', 'https://one.test/mcp', { owner_user_id: 1 });
  for (const inGit of [[b], []]) {
    catalog({ manual: [b] });
    change('b', 'c', 'one');
    admin.upsertManualServer(row('b', 'two', 'https://two.test/mcp', { owner_user_id: 2 }));
    for (let i = 0; i < 2; i += 1) {
      run(inGit, get('mcp-servers-manual.json').servers);
      assert.deepEqual([find('b'), find('c')], ['b', 'c']);
      assert.deepEqual([admin.findManualServer('b').github_url, admin.findManualServer('b').owner_user_id], [repo('two'), 2]);
      assert.equal(admin.findManualServer('c').owner_user_id, 1);
    }
    change('b', 'e', 'two');
    for (let i = 0; i < 3; i += 1) {
      assert.deepEqual([find('b'), find('c'), find('e')], ['e', 'c', 'e'], 'the last listing with the name keeps it');
      const order = get('mcp-servers-manual.json').servers.map((s) => s.slug).join();
      run(inGit, get('mcp-servers-manual.json').servers);
      if (!inGit.length) assert.equal(get('mcp-servers-manual.json').servers.map((s) => s.slug).join(), order);
    }
  }

  run([row('nice', 'app', 'https://app.test/mcp')], [row('nice', 'app', 'https://app.test/mcp', { previous_slugs: [was('com-app', 'app', 'https://app.test/mcp')] })]);
  assert.equal(find('com-app'), 'nice', 'old slugs survive for a listing that is also in git');

  run([first, row('second', 'two', 'https://two.test/mcp')], [row('second', 'two', 'https://two.test/mcp', { previous_slugs: [was('first', 'two')] })]);
  assert.equal(find('first'), 'first', 'a listing added in git is not taken for a rename');
}

/** An owner must not reach somebody else's listing through an old address or a shared repository. */
function testOwners() {
  const { updateOwnedListing } = require('../services/mcpOwnerService');
  const body = (slug, extra) => ({
    serverName: 'Changed', slug, description: 'About', category: 'Dev Tools', transport: 'http',
    githubUrl: repo('shared'), mcpEndpoint: 'https://shared.test/mcp', tools: [{ name: 'one' }], ...extra,
  });
  // The later manual row takes the place of the earlier one, but not from another owner.
  const rows = (newOwner) => [
    row('replaced', 'shared', 'https://shared.test/mcp', { owner_user_id: 1 }),
    row('current', 'shared', 'https://shared.test/mcp', { owner_user_id: newOwner }),
  ];
  catalog({ manual: rows(2) });
  assert.deepEqual([find('replaced'), find('current')], ['replaced', 'current']);
  catalog({ manual: rows(1).concat(row('theirs', 'theirs', 'https://theirs.test/mcp', { owner_user_id: 2, previous_slugs: [was('before', 'theirs')] })) });
  assert.throws(() => updateOwnedListing(1, 'before', body('before')), /permission/);
  assert.throws(() => change('current', 'replaced', 'shared'), /already uses that slug/, 'a stored row is not overwritten');
  catalog({ manual: rows(2) });
  updateOwnedListing(2, 'current', body('current'));
  assert.equal(directory.findMcpServerBySlug('current').name, 'Changed');
  catalog({ manual: rows(1) });
  updateOwnedListing(1, 'replaced', body('current'));
  assert.equal(directory.findMcpServerBySlug('current').name, 'Changed', 'the same owner may use the old address');

  // Renaming moves a row to the front of the file. That must not decide who keeps a listing.
  catalog({ manual: [row('mine', 'both', 'https://both.test/mcp', { owner_user_id: 1 }), row('victim', 'both', undefined, { owner_user_id: 2 })] });
  assert.deepEqual([find('mine'), find('victim')], ['mine', 'victim']);
  updateOwnedListing(2, 'victim', body('victim2', { githubUrl: repo('both'), transport: 'stdio', mcpEndpoint: '' }));
  assert.deepEqual([find('mine'), find('victim'), find('victim2')], ['mine', 'victim2', 'victim2']);

  catalog({ generated: [row('victim', 'victim', 'https://victim.test/mcp')], manual: [row('mine', 'mine', 'https://mine.test/mcp', { owner_user_id: 1 })] });
  const takeover = body('mine', { githubUrl: repo('Victim'), mcpEndpoint: 'https://victim.test/mcp' });
  assert.throws(() => updateOwnedListing(1, 'mine', takeover), /already uses that/);
  assert.equal(find('victim'), 'victim');
  // The same, for a listing in the same repository, with and without saying the repository again.
  for (const victimRow of [{ generated: 1 }, { first: 1 }, { last: 1 }]) {
    const victim = row('victim', 'shared', 'https://victim.test/mcp', victimRow.generated ? {} : { owner_user_id: 2 });
    const own = row('mine', 'shared', 'https://mine.test/mcp', { owner_user_id: 1 });
    catalog(victimRow.generated ? { generated: [victim], manual: [own] } : { manual: victimRow.first ? [victim, own] : [own, victim] });
    for (const extra of [{}, { githubUrl: '' }, { slug: 'mine-2' }]) {
      assert.throws(() => updateOwnedListing(1, 'mine', body('mine', { mcpEndpoint: 'https://victim.test/mcp/', ...extra })), /already uses that/);
    }
    updateOwnedListing(1, 'mine', body('mine', { mcpEndpoint: 'https://mine.test/mcp' }));
    assert.deepEqual([find('victim'), find('mine')], ['victim', 'mine']);
  }

  catalog({ manual: [row('mine', 'mine', 'https://mine.test/mcp', { owner_user_id: 1 })] });
  updateOwnedListing(1, 'mine', body('mine', { githubUrl: repo('moved'), mcpEndpoint: 'https://mine.test/mcp' }));
  assert.equal(directory.findMcpServerBySlug('mine').github_url, repo('moved'));
}

/** Results of the old address say nothing about the new one. */
function testNewAddressStartsClean() {
  const { latestCheck, rememberHandshake, clearHandshakeOverlay } = require('../services/mcpHandshakeOverlay');
  const ago = (hours) => new Date(Date.now() - hours * 3600e3).toISOString();
  const daily = (slugs, at) => {
    real.writeFileSync(process.env.MCP_PROBE_HISTORY_PATH, JSON.stringify({ samples: Object.fromEntries(slugs.map((slug) => [slug, [{ at, status: 'unreachable', latency_ms: null }]])) }));
    put('mcp-validation-state.json', { servers: Object.fromEntries(slugs.map((slug) => [slug, { validated_at: at, validation_method: 'live_mcp', endpoint_status: 'unreachable' }])) });
    directory.clearMcpCache();
  };
  const status = (slug) => latestCheck({ slug, url: directory.findMcpServerBySlug(slug).mcp_endpoint })?.status || null;
  const quality = (slug) => directory.findMcpServerBySlug(slug).quality.live_status;
  const root = 'https://site.test';
  const start = () => { clearHandshakeOverlay(); catalog({ manual: [row('site', 'site', root), row('other', 'other', 'https://other.test/mcp')] }); daily(['site', 'site-2', 'other'], ago(1)); };

  start();
  assert.deepEqual([status('site'), quality('site')], ['unreachable', 'unreachable']);
  rememberHandshake({ slug: 'site', url: root, liveStatus: 'unreachable', probedAt: ago(0.5) });
  change('site', 'site', 'site', `${root}/`);
  assert.equal(status('site'), 'unreachable', 'the same address, written differently');
  change('site', 'site', 'site', `${root}/mcp`);
  assert.deepEqual([status('site'), quality('site')], [null, 'not_probed']);
  assert.deepEqual([status('other'), quality('other')], ['unreachable', 'unreachable']);
  daily(['site', 'site-2', 'other'], ago(0));
  assert.deepEqual([status('site'), quality('site')], [null, 'not_probed'], 'the daily check still tests the old address');
  rememberHandshake({ slug: 'site', url: `${root}/mcp`, liveStatus: 'auth_required', probedAt: ago(0) });
  assert.deepEqual([status('site'), quality('site')], ['auth_required', 'auth_required'], 'a check of the new address counts');

  change('site', 'site-2', 'site', `${root}/mcp`);
  assert.equal(admin.findManualServer('site-2').address_change.from, root, 'a rename keeps the note');
  clearHandshakeOverlay();
  assert.deepEqual([status('site'), status('site-2')], [null, null]);
  change('site-2', 'site-2', 'site', root);
  assert.equal(status('site-2'), null, 'back at the first address: earlier results can be about the other one');
  daily(['site-2'], new Date(Date.now() + 1000).toISOString());
  assert.equal(status('site-2'), 'unreachable', 'the next daily check counts');

  start();
  change('site', 'site', 'site', 'https://wrong.test/mcp');
  rememberHandshake({ slug: 'site', url: 'https://wrong.test/mcp', liveStatus: 'unreachable', probedAt: ago(0) });
  assert.equal(status('site'), 'unreachable');
  change('site', 'site', 'site', root);
  assert.deepEqual([status('site'), quality('site')], [null, 'not_probed'], 'a typing mistake leaves no trace');

  start();
  change('site', 'site', 'site', 'https://host.test');
  rememberHandshake({ slug: 'site', url: 'https://host.test/', liveStatus: 'live_ok', probedAt: ago(0) });
  assert.deepEqual([status('site'), quality('site')], ['live_ok', 'live_ok'], 'a checked URL can end in a slash');

  start();
  change('site', 'site-2', 'site', root);
  assert.equal(status('site-2'), 'unreachable', 'a rename alone changes nothing');
}

function testDeployKeepsNewAddress(run) {
  const { storedResultCounts } = require('../services/mcpAddressChange');
  const address = () => admin.findManualServer('site').mcp_endpoint;
  const root = row('site', 'site', 'https://site.test');
  const fixed = row('site', 'site', 'https://site.test/mcp');
  const onServer = () => get('mcp-servers-manual.json').servers;
  const past = new Date(Date.now() - 3600e3).toISOString();
  const later = new Date(Date.now() + 3600e3).toISOString();

  catalog({ manual: [root] });
  change('site', 'site', 'site', 'https://site.test/mcp');
  for (let i = 0; i < 2; i += 1) {
    run([{ ...root, description: 'Better text' }], onServer());
    assert.equal(address(), 'https://site.test/mcp', 'the address an owner corrected survives a deploy');
    assert.equal(admin.findManualServer('site').description, 'Better text', 'other text still comes from git');
    assert.equal(storedResultCounts('site', later), false);
  }
  for (let i = 0; i < 2; i += 1) {
    run([fixed], onServer());
    assert.deepEqual([storedResultCounts('site', past), storedResultCounts('site', later)], [false, true], 'git has it now, so the daily check does too');
  }

  catalog({ manual: [root] });
  change('site', 'site', 'site', 'https://owner.test/mcp');
  run([fixed], onServer());
  assert.equal(address(), 'https://site.test/mcp', 'a newer address in git wins');

  run([fixed], [root]);
  assert.deepEqual([storedResultCounts('site', past), storedResultCounts('site', later)], [false, true], 'an address corrected in git');
  run([fixed], [fixed]);
  assert.equal(admin.findManualServer('site').address_change, undefined, 'nothing changed');
}

/** What an owner changes on the site stays, until git changes the same field. */
function testDeployKeepsEdits(run) {
  const { updateOwnedListing } = require('../services/mcpOwnerService');
  const onServer = () => get('mcp-servers-manual.json').servers;
  const now = () => admin.findManualServer('site');
  const inGit = row('site', 'site', 'https://site.test/mcp', {
    icon: 'star', featured: true, docs_url: 'https://site.test/docs', tools: [{ name: 'one', description: 'Does one thing', inputSchema: { type: 'object' } }],
  });
  const save = (extra) => updateOwnedListing(1, 'site', { ...admin.catalogServerToEditPayload(directory.findMcpServerBySlug('site')), pricing: undefined, tools: [{ name: 'one', description: 'Does one thing' }], ...extra });
  const start = () => { catalog({ manual: [inGit] }); admin.upsertManualServer({ slug: 'site', owner_user_id: 1 }); };

  start();
  save({});
  run([inGit], onServer());
  assert.equal(now().edited, undefined, 'saving without a change is no edit');
  assert.ok(now().tools[0].inputSchema, 'details that the form does not show come back from git');

  start();
  save({ description: 'Written by the owner', pricingModel: 'paid', pricingSummary: 'From $5', featured: false, icon: 'x', stars: 999 });
  save({ category: 'Design' });
  for (let i = 0; i < 3; i += 1) {
    run([inGit], onServer());
    assert.deepEqual([now().description, now().category, now().pricing.summary, now().owner_user_id], ['Written by the owner', 'Design', 'From $5', 1]);
    assert.deepEqual([now().featured, now().icon, now().stars], [true, 'star', undefined], 'not the owner to decide');
  }
  run([{ ...inGit, description: 'New in git' }], onServer());
  assert.deepEqual([now().description, now().category], ['New in git', 'Design'], 'git wins for the field it changed');
  assert.deepEqual(Object.keys(now().edited).sort(), ['category', 'pricing']);
  run([{ ...inGit, category: 'Design' }], onServer());
  run([{ ...inGit, category: 'Databases' }], onServer());
  assert.equal(now().category, 'Databases', 'after git took the edit over, git decides again');

  start();
  save({ description: 'Another text' });
  save({ description: inGit.description });
  assert.equal(now().edited, null, 'changed back');

  // Only admins decide on these marks, also after a rename and when the form does not send them.
  const marks = () => [Boolean(now().official), Boolean(now().featured), now().icon];
  start();
  save({ official: true });
  assert.deepEqual(marks(), [false, true, 'star'], 'an owner cannot make a listing official');
  admin.updateCatalogServer('site', { ...admin.catalogServerToEditPayload(directory.findMcpServerBySlug('site')), pricing: undefined, official: true });
  assert.deepEqual(marks(), [true, true, 'star'], 'an admin can');
  save({ official: undefined, featured: undefined, icon: undefined });
  assert.deepEqual(marks(), [true, true, 'star'], 'and an owner does not remove it by saving');
  save({ slug: 'tmpname', official: false, featured: false, icon: 'x' });
  const renamed = admin.findManualServer('tmpname');
  assert.deepEqual([renamed.official, renamed.featured, renamed.icon], [true, true, 'star']);
  const pins = () => get('mcp-top100-pinned.json').slugs;
  start();
  save({ pinToTop100: true });
  assert.deepEqual(pins(), [], 'an owner cannot pin');
  put('mcp-top100-pinned.json', { slugs: ['other', 'site'] });
  save({ description: 'Saved by the owner', pinToTop100: false });
  assert.deepEqual(pins(), ['other', 'site'], 'and does not lose the pin by saving');
  save({ slug: 'tmpname' });
  assert.deepEqual(pins(), ['other', 'tmpname']);
  for (const [featured, shown] of [[undefined, true], [false, false]]) {
    catalog({ manual: [{ ...inGit, featured, owner_user_id: 1 }] });
    assert.equal(directory.findMcpServerBySlug('site').featured, shown);
    save({ featured: !shown });
    assert.equal(directory.findMcpServerBySlug('site').featured, shown);
  }

  start();
  save({ pricingModel: 'paid', pricingSummary: 'From $5' });
  run([{ ...inGit, pricing: { model: 'free', summary: 'Free' } }], onServer());
  assert.equal(now().pricing.summary, 'Free');
  save({ clearPricing: true });
  run([{ ...inGit, pricing: { model: 'free', summary: 'Free' } }], onServer());
  assert.ok(!now().pricing, 'a cleared field stays cleared');

  // A row copied from the server into git brings its note along.
  start();
  save({ description: 'Text number one here' });
  const copied = { ...now() };
  run([copied], onServer());
  assert.equal(now().edited, undefined);
  save({ description: 'Text number two here' });
  run([copied], onServer());
  run([copied], onServer());
  assert.equal(now().description, 'Text number two here');

  // Renamed and back again.
  start();
  save({ description: 'Before the rename' });
  save({ slug: 'tmpname', category: 'Design' });
  updateOwnedListing(1, 'tmpname', { ...admin.catalogServerToEditPayload(directory.findMcpServerBySlug('tmpname')), pricing: undefined, slug: 'site' });
  run([inGit], onServer());
  assert.deepEqual([now().description, now().category], ['Before the rename', 'Design']);

  // After a deploy the transport is still known as an edit.
  for (const next of ['git takes the address', 'the owner restores the address']) {
    start();
    save({ transport: 'sse', mcpEndpoint: 'https://owner.test/sse' });
    run([inGit], onServer());
    if (next === 'git takes the address') run([{ ...inGit, mcp_endpoint: 'https://owner.test/sse' }], onServer());
    else { save({ mcpEndpoint: inGit.mcp_endpoint }); run([inGit], onServer()); }
    assert.equal(now().transport, 'sse', next);
  }

  // The address and the way to connect belong together.
  start();
  save({ transport: 'sse', mcpEndpoint: 'https://owner.test/sse' });
  run([inGit], onServer());
  assert.deepEqual([now().transport, now().mcp_endpoint], ['sse', 'https://owner.test/sse']);
  run([{ ...inGit, mcp_endpoint: 'https://git.test/mcp' }], onServer());
  assert.deepEqual([now().transport, now().mcp_endpoint], ['http', 'https://git.test/mcp']);
}

async function testPages() {
  catalog({ generated: [row('registry-name', 'app', 'https://app.test/mcp')], manual: [row('nice-name', 'app', 'https://app.test/mcp')] });
  const express = require('express');
  const { rememberHandshake, clearHandshakeOverlay } = require('../services/mcpHandshakeOverlay');
  clearHandshakeOverlay();
  const app = express();
  app.use((req, res, next) => { res.locals.cspNonce = 'n'; next(); });
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, '..', 'views'));
  require('../services/staticService').initializeStaticService(app);
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const open = (url) => fetch(base + url, { redirect: 'manual' });
  try {
    const moved = await open('/mcp/registry-name?utm_source=readme-badge');
    assert.equal(moved.status, 301);
    assert.equal(moved.headers.get('location'), '/mcp/nice-name?utm_source=readme-badge');
    assert.equal((await open('/mcp/registry-name')).headers.get('location'), '/mcp/nice-name');
    assert.equal((await open('/mcp/not-a-listing')).status, 404);
    assert.equal((await open('/mcp/macaly?utm_source=readme-badge')).headers.get('location'), '/mcp/macaly-cloud?utm_source=readme-badge');

    rememberHandshake({ slug: 'nice-name', url: 'https://app.test/mcp', liveStatus: 'live_ok', probedAt: new Date().toISOString() });
    const badge = async (slug) => {
      const res = await open(`/api/v1/probe/badge?slug=${slug}&preview=1`);
      return `${res.status} ${(await res.text()).match(/<title>([^—]*)/)[1]}`;
    };
    assert.match(await badge('nice-name'), /^200 MCP server: working/);
    assert.equal(await badge('registry-name'), await badge('nice-name'), 'a badge already in a README');

    // Renamed to a slug that has a fixed redirect to the old name.
    catalog({ manual: [row('com-agentxhq-agentx', 'x', 'https://x.test/mcp', { previous_slugs: [was('agentx', 'x', 'https://x.test/mcp')] })] });
    assert.equal((await open('/mcp/agentx')).headers.get('location'), '/mcp/com-agentxhq-agentx');
    assert.equal((await open('/mcp/com-agentxhq-agentx')).status, 200, 'no endless redirect');
  } finally {
    server.close();
  }
}

(async () => {
  testMerges();
  testWhichRowIsReplaced();
  await testApproval();
  testRename();
  await testReusedSlug();
  testRegistryReusesSlug();
  testBareRegistryRows();
  testRegistryRowGetsRepository();
  testDeploy();
  testNewAddressStartsClean();
  testOwners();
  await testPages();
  console.log('mcp old addresses ok');
  process.exit(0);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
