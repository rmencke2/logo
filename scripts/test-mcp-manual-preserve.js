#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { mergeManualInto, clearMcpCache } = require('../services/mcpDirectoryService');

const { oddToolNames } = require('../services/mcpToolText');

const ROOT = path.join(__dirname, '..');

function testMergeKeepsApprovedSlug() {
  clearMcpCache();
  const generated = [
    {
      id: 'com-agentxhq-agentx',
      slug: 'com-agentxhq-agentx',
      name: 'AgentX',
      description: 'stub',
      github_url: 'https://github.com/agentxhq/agentx-mcp',
      tools: [],
      source: 'official-registry',
    },
  ];
  const manual = {
    servers: [
      {
        name: 'AgentX',
        slug: 'agentx',
        category: 'Dev Tools',
        description: 'Approved listing',
        transport: 'http',
        mcp_endpoint: 'https://www.agentxhq.com/mcp',
        github_url: 'https://github.com/agentxhq/agentx-mcp',
        tools: [{ name: 'list_agents', description: 'List agents' }],
      },
    ],
  };
  const merged = mergeManualInto(generated, manual);
  assert.ok(
    merged.some((s) => s.slug === 'agentx' && s.tools?.length === 1),
    'approved slug agentx must remain public',
  );
  assert.ok(
    !merged.some((s) => s.slug === 'com-agentxhq-agentx'),
    'registry slug should be replaced by the approved manual slug',
  );
}

function testPreserveScriptRestoresLocalOnly() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-manual-preserve-'));
  const committedPath = path.join(ROOT, 'data', 'mcp-servers-manual.json');
  const backup = fs.readFileSync(committedPath, 'utf8');
  try {
    const committed = JSON.parse(backup);
    committed.servers = committed.servers.filter((s) => s.slug !== 'local-only-test-server');
    fs.writeFileSync(committedPath, `${JSON.stringify(committed, null, 2)}\n`);

    const preserved = JSON.parse(backup);
    preserved.servers.unshift({
      name: 'Local Only',
      slug: 'local-only-test-server',
      category: 'Dev Tools',
      description: 'Should survive deploy reset',
      transport: 'http',
      mcp_endpoint: 'https://example.com/mcp',
      tools: [],
    });
    const preservedPath = path.join(tmp, 'mcp-servers-manual.json');
    fs.writeFileSync(preservedPath, `${JSON.stringify(preserved, null, 2)}\n`);

    const result = spawnSync('node', [path.join(ROOT, 'scripts/merge-preserved-mcp-manual.js'), preservedPath], {
      encoding: 'utf8',
    });
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const after = JSON.parse(fs.readFileSync(committedPath, 'utf8'));
    assert.ok(
      after.servers.some((s) => s.slug === 'local-only-test-server'),
      'local-only slug must be restored',
    );
  } finally {
    fs.writeFileSync(committedPath, backup);
  }
}

function testAgentxManualPresent() {
  const manual = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/mcp-servers-manual.json'), 'utf8'));
  const agentx = manual.servers.find((s) => s.slug === 'agentx');
  assert.ok(agentx, 'agentx must be in mcp-servers-manual.json');
  assert.strictEqual(agentx.mcp_endpoint, 'https://www.agentxhq.com/mcp');
  assert.ok(agentx.tools?.length >= 10, 'agentx should list its documented tools');
}

function testImagesvgManualPresent() {
  const manual = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/mcp-servers-manual.json'), 'utf8'));
  const imagesvg = manual.servers.find((s) => s.slug === 'imagesvg');
  assert.ok(imagesvg, 'imagesvg must be in mcp-servers-manual.json');
  assert.strictEqual(imagesvg.mcp_endpoint, 'https://imagesvg.com/mcp');
  assert.strictEqual(imagesvg.docs_url, 'https://imagesvg.com/en/developers');
  assert.ok(imagesvg.tools?.some((t) => t.name === 'imagesvg_vectorize'));
}

function testPreserveKeepsOwnerOnExistingSlug() {
  const committedPath = path.join(ROOT, 'data', 'mcp-servers-manual.json');
  const backup = fs.readFileSync(committedPath, 'utf8');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-manual-owner-'));
  try {
    const preserved = JSON.parse(backup);
    const row = preserved.servers.find((server) => server.slug === 'nanoparse');
    assert.ok(row, 'nanoparse fixture');
    row.owner_user_id = 4242;
    row.description = 'this local description must not replace the committed one';
    const preservedPath = path.join(tmp, 'mcp-servers-manual.json');
    fs.writeFileSync(preservedPath, `${JSON.stringify(preserved, null, 2)}\n`);
    const result = spawnSync('node', [path.join(ROOT, 'scripts/merge-preserved-mcp-manual.js'), preservedPath], {
      encoding: 'utf8',
    });
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const after = JSON.parse(fs.readFileSync(committedPath, 'utf8'));
    const kept = after.servers.find((server) => server.slug === 'nanoparse');
    assert.strictEqual(kept.owner_user_id, 4242);
    assert.notStrictEqual(kept.description, row.description);
  } finally {
    fs.writeFileSync(committedPath, backup);
  }
}

function testPreserveSkipsBlocklistedSlug() {
  const committedPath = path.join(ROOT, 'data', 'mcp-servers-manual.json');
  const backup = fs.readFileSync(committedPath, 'utf8');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-manual-block-'));
  try {
    const preserved = JSON.parse(backup);
    preserved.servers.unshift({
      name: 'Lead Gen Marketing Intelligence',
      slug: 'lead-gen-marketing-intelligence',
      category: 'Data & Analytics',
      description: 'Must not come back from a deploy preserve.',
      transport: 'http',
      mcp_endpoint: 'https://lead-gen-system.upapi.io/api/mcp',
      tools: [],
    });
    const preservedPath = path.join(tmp, 'mcp-servers-manual.json');
    fs.writeFileSync(preservedPath, `${JSON.stringify(preserved, null, 2)}\n`);
    const result = spawnSync('node', [path.join(ROOT, 'scripts/merge-preserved-mcp-manual.js'), preservedPath], {
      encoding: 'utf8',
    });
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    assert.match(result.stdout, /lead-gen-marketing-intelligence/);
    const after = JSON.parse(fs.readFileSync(committedPath, 'utf8'));
    assert.ok(
      !after.servers.some((server) => server.slug === 'lead-gen-marketing-intelligence'),
      'blocklisted slug must not be restored',
    );
  } finally {
    fs.writeFileSync(committedPath, backup);
  }
}

function testToolRepairs() {
  const committedPath = path.join(ROOT, 'data', 'mcp-servers-manual.json');
  const backup = fs.readFileSync(committedPath, 'utf8');
  const repairs = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/mcp-tool-repairs.json'), 'utf8'));
  const inGit = new Set(JSON.parse(backup).servers.map((server) => server.slug));
  const names = (tools) => tools.map((tool) => tool.name);
  for (const [slug, { from, tools }] of Object.entries(repairs)) {
    assert.ok(!inGit.has(slug), `${slug}: a listing in git is repaired in git`);
    assert.ok(from.length, `${slug}: says which tools it replaces`);
    assert.deepStrictEqual(oddToolNames(tools), [], `${slug}: every tool has a plain name`);
    assert.strictEqual(new Set(names(tools)).size, tools.length, `${slug}: no tool twice`);
    assert.ok(tools.every((tool) => tool.description), `${slug}: every tool has a description`);
  }

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-manual-repair-'));
  const preservedPath = path.join(tmp, 'mcp-servers-manual.json');
  const deploy = (servers) => {
    fs.writeFileSync(committedPath, backup);
    fs.writeFileSync(preservedPath, JSON.stringify({ servers }));
    const result = spawnSync('node', [path.join(ROOT, 'scripts/merge-preserved-mcp-manual.js'), preservedPath], { encoding: 'utf8' });
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const after = JSON.parse(fs.readFileSync(committedPath, 'utf8')).servers;
    return { out: result.stdout, rows: servers.map((server) => after.find((row) => row.slug === server.slug)) };
  };
  try {
    const stored = Object.entries(repairs).map(([slug, { from }]) => ({
      slug, name: slug, description: 'Stays', mcp_endpoint: 'https://own.example/mcp', tools: from.map((name) => ({ name })), listing_check: { label: 'x' },
    }));
    const first = deploy(stored);
    first.rows.forEach((row) => {
      assert.deepStrictEqual(row.tools, repairs[row.slug].tools, `${row.slug}: repaired`);
      assert.strictEqual(row.description, 'Stays');
      assert.ok(!row.listing_check, `${row.slug}: the old check was about other tools`);
    });
    assert.match(first.out, new RegExp(`Repaired the tool list of ${stored.length} listing`));

    const second = deploy(first.rows);
    assert.deepStrictEqual(second.rows, first.rows, 'a second deploy changes nothing');
    assert.doesNotMatch(second.out, /Repaired/);

    const own = { ...stored[0], tools: [{ name: 'typed_by_the_owner', description: 'New' }] };
    const third = deploy([own]);
    assert.deepStrictEqual(third.rows, [own], 'tools that were changed since stay');
    assert.match(third.out, /Left the tool list of 1 listing/);
  } finally {
    fs.writeFileSync(committedPath, backup);
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function testAddressRepairs() {
  const committedPath = path.join(ROOT, 'data', 'mcp-servers-manual.json');
  const backup = fs.readFileSync(committedPath, 'utf8');
  const repairs = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/mcp-address-repairs.json'), 'utf8'));
  const inGit = JSON.parse(backup).servers;
  const packagePage = /^https?:\/\/(www\.)?(npmjs\.com|github\.com|pypi\.org)\//;
  for (const row of inGit) {
    assert.doesNotMatch(row.mcp_endpoint || '', packagePage, `${row.slug}: a package page is no server address`);
    assert.doesNotMatch(row.mcp_endpoint || '', /[?&]utm_/, `${row.slug}: a link to a web page is no server address`);
  }
  for (const [slug, { from, to }] of Object.entries(repairs)) {
    assert.ok(!inGit.some((row) => row.slug === slug), `${slug}: a listing in git is repaired in git`);
    assert.strictEqual(new URL(to).protocol, 'https:', slug);
    assert.doesNotMatch(to, packagePage, slug);
    assert.notStrictEqual(from, to, slug);
  }

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-manual-address-'));
  const preservedPath = path.join(tmp, 'mcp-servers-manual.json');
  const deploy = (servers) => {
    fs.writeFileSync(committedPath, backup);
    fs.writeFileSync(preservedPath, JSON.stringify({ servers }));
    const result = spawnSync('node', [path.join(ROOT, 'scripts/merge-preserved-mcp-manual.js'), preservedPath], { encoding: 'utf8' });
    assert.strictEqual(result.status, 0, result.stderr || result.stdout);
    const after = JSON.parse(fs.readFileSync(committedPath, 'utf8')).servers;
    return { out: result.stdout, rows: servers.map((server) => after.find((row) => row.slug === server.slug)) };
  };
  try {
    const stored = Object.entries(repairs).map(([slug, { from }]) => ({
      slug, name: slug, description: 'Stays.', transport: from ? 'http' : 'stdio', owner_user_id: 7, ...(from ? { mcp_endpoint: from } : {}),
    }));
    const first = deploy(stored);
    first.rows.forEach((row) => {
      const { from, to, add_to_description: extra } = repairs[row.slug];
      assert.strictEqual(row.mcp_endpoint, to, row.slug);
      assert.strictEqual(row.transport, 'http', row.slug);
      assert.strictEqual(row.address_change.from, from, `${row.slug}: results from before are about the old address`);
      assert.strictEqual(row.description, extra ? `Stays. ${extra}` : 'Stays.');
      assert.strictEqual(row.owner_user_id, 7);
    });
    assert.match(first.out, new RegExp(`Repaired the server address of ${stored.length} listing`));

    const second = deploy(first.rows);
    assert.deepStrictEqual(second.rows, first.rows, 'a second deploy changes nothing');
    assert.doesNotMatch(second.out, /server address of/);

    const { nextAddressChange } = require('../services/mcpAddressChange');
    const repaired = first.rows.find((row) => repairs[row.slug].from);
    const { from, to } = repairs[repaired.slug];
    const restored = { ...repaired, mcp_endpoint: from, address_change: nextAddressChange(repaired.address_change, to, from) };
    assert.deepStrictEqual(deploy([restored]).rows, [restored], 'the old address stays when somebody put it back');
    const renamed = { ...stored.find((row) => !row.mcp_endpoint), hidden: true };
    assert.deepStrictEqual(deploy([renamed]).rows, [renamed], 'what a rename left behind gets no address');

    const own = { ...stored[0], mcp_endpoint: 'https://owner.example/mcp' };
    const local = { ...stored.find((row) => !row.mcp_endpoint), install_command: 'npx own-server' };
    const third = deploy([own, local]);
    assert.deepStrictEqual(third.rows, [own, local], 'an address or a command that was entered since stays');
    assert.match(third.out, /Left the server address of 2 listing/);
  } finally {
    fs.writeFileSync(committedPath, backup);
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

/** The registry's own row for CorpusIQ is the same server, so its page leads to the listing here. */
function testCorpusiqIsOneListing() {
  clearMcpCache();
  const { getAllMcpServers, findMcpServerBySlug } = require('../services/mcpDirectoryService');
  const slugs = getAllMcpServers().filter((row) => /corpusiq\.io/.test(row.mcp_endpoint || '')).map((row) => row.slug);
  assert.deepStrictEqual(slugs, ['corpusiq']);
  assert.strictEqual(findMcpServerBySlug('io-corpusiq-multi-source-mcp').slug, 'corpusiq');
}

testMergeKeepsApprovedSlug();
testCorpusiqIsOneListing();
testToolRepairs();
testAddressRepairs();
testPreserveScriptRestoresLocalOnly();
testPreserveKeepsOwnerOnExistingSlug();
testPreserveSkipsBlocklistedSlug();
testAgentxManualPresent();
testImagesvgManualPresent();
console.log('mcp manual preserve ok');
