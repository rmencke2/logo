'use strict';

const assert = require('node:assert/strict');
const {
  buildInstallSnippets,
  configKey,
  httpsRemoteUrl,
  parseStdioFromInstall,
} = require('../services/mcpInstallSnippets');

function main() {
  assert.equal(configKey('Influzer MCP Discovery'), 'influzer-mcp-discovery');
  assert.equal(
    httpsRemoteUrl({ mcp_endpoint: 'https://www.influzer.ai/mcp/discovery' }),
    'https://www.influzer.ai/mcp/discovery',
  );
  assert.equal(httpsRemoteUrl({ mcp_endpoint: 'http://insecure.example/mcp' }), null);

  const stdio = parseStdioFromInstall(
    'claude mcp add github -- npx -y @modelcontextprotocol/server-github',
  );
  assert.deepEqual(stdio, { command: 'npx', args: ['-y', '@modelcontextprotocol/server-github'] });

  assert.deepEqual(parseStdioFromInstall('claude mcp add okta -- uvx okta-mcp-server'), { command: 'uvx', args: ['okta-mcp-server'] });
  assert.deepEqual(parseStdioFromInstall('claude mcp add ga -- pipx run analytics-mcp'), { command: 'pipx', args: ['run', 'analytics-mcp'] });
  for (const command of ['uvx --from git+https://example.com/x tool', 'pipx run --spec x tool', 'pipx install x', 'claude mcp add x --transport http https://x.example/mcp', '']) {
    assert.equal(parseStdioFromInstall(command), null, command);
  }

  const remote = buildInstallSnippets({
    slug: 'influzer-mcp-discovery',
    name: 'Influzer MCP Discovery',
    mcp_endpoint: 'https://www.influzer.ai/mcp/discovery',
    quality: {
      demoware_tier: 'ready',
      demoware_tier_label: 'Ready surface',
      live_status: 'live_ok',
      live_status_label: 'Live OK',
      auth_gate: 'none_detected',
      note: 'Observable catalog + probe facts — not a safe-to-install badge.',
    },
  });
  assert.equal(remote.ok, true);
  assert.equal(remote.safety_badge, null);
  assert.equal(remote.has_remote, true);
  assert.ok(remote.clients.cursor.code.includes('https://www.influzer.ai/mcp/discovery'));
  assert.equal(remote.clients.vscode.code, remote.clients.cursor.code);
  assert.match(remote.clients.vscode.summary, /\.vscode\/mcp\.json/);
  assert.equal(remote.clients.vscode.label, 'VS Code');
  assert.ok(remote.markdown.includes('VS Code'));
  assert.ok(remote.clients['claude-code'].code.includes('--transport http'));
  assert.ok(remote.clients.acp.code.includes('"type": "http"'));
  assert.equal(remote.clients.claude.available, true);
  assert.ok(remote.markdown.includes('Connect Influzer MCP Discovery'));
  assert.ok(remote.embed_html.includes('data-influzer-install="influzer-mcp-discovery"'));
  assert.ok(remote.badge_url.includes('/api/v1/probe/badge?slug=influzer-mcp-discovery'));
  assert.ok(remote.badge_markdown.includes('MCP server status'));
  assert.ok(remote.badge_markdown.endsWith('(https://www.influzer.ai/mcp/influzer-mcp-discovery?utm_source=readme-badge)'));

  const local = buildInstallSnippets({
    slug: 'github',
    name: 'GitHub',
    transport: 'stdio',
    install_command: 'claude mcp add github -- npx -y @modelcontextprotocol/server-github',
  });
  assert.equal(local.has_remote, false);
  assert.equal(local.stdio_only, true);
  assert.equal(local.clients.claude.available, false);
  assert.equal(local.clients.chatgpt.available, false);
  assert.equal(local.clients.cursor.available, true);
  assert.ok(local.clients.cursor.code.includes('"command": "npx"'));
  assert.equal(local.clients.vscode.code, local.clients.cursor.code);
  assert.match(local.clients.vscode.summary, /Local stdio in \.vscode\/mcp\.json/);
  assert.ok(local.clients.acp.code.includes('"type": "stdio"'));
  assert.equal(local.badge_url, null);
  assert.equal(local.badge_markdown, null);

  // An address with a blank in it is explained, never offered as a config that works.
  const perCustomer = buildInstallSnippets({
    slug: 'desk', name: 'Desk', transport: 'http', mcp_endpoint_template: 'https://{subdomain}.desk.example/mcp',
  });
  assert.equal(perCustomer.has_remote, false);
  assert.equal(perCustomer.probe_url, null);
  assert.equal(perCustomer.badge_url, null);
  for (const client of ['cursor', 'claude', 'chatgpt', 'claude-code']) {
    assert.equal(perCustomer.clients[client].available, false, client);
    assert.match(perCustomer.clients[client].summary, /own address: https:\/\/\{subdomain\}\.desk\.example\/mcp/, client);
  }
  assert.doesNotMatch(perCustomer.markdown, /No public HTTPS/);

  const { snippetsForSlug } = require('../services/mcpInstallService');
  const live = snippetsForSlug('influzer-mcp-discovery');
  assert.ok(live);
  assert.equal(live.slug, 'influzer-mcp-discovery');
  assert.equal(live.has_remote, true);

  // A shell reads ? and & in an address without quotes as its own signs
  const command = (url) => {
    const { clients } = buildInstallSnippets({ slug: 'a', name: 'A', transport: 'http', mcp_endpoint: url });
    return Object.values(clients).map((client) => client.code || '').find((code) => code.startsWith('claude mcp add'));
  };
  assert.match(command('https://a.test/mcp?profile=team&x=1'), /\n  'https:\/\/a\.test\/mcp\?profile=team&x=1'$/);
  assert.match(command('https://a.test/mcp'), /\n  https:\/\/a\.test\/mcp$/);

  console.log('mcp install snippets tests passed');
}

main();
