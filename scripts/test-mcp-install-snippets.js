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
    slug: 'github-stdio',
    name: 'GitHub stdio',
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
  assert.equal(local.readonly, null);

  const {
    githubReadonlyRemoteUrl,
    classifyWriteTools,
  } = require('../services/mcpInstallSnippets');
  assert.equal(
    githubReadonlyRemoteUrl('https://api.githubcopilot.com/mcp/'),
    'https://api.githubcopilot.com/mcp/readonly',
  );
  assert.equal(
    githubReadonlyRemoteUrl('https://api.githubcopilot.com/mcp/x/issues'),
    'https://api.githubcopilot.com/mcp/x/issues/readonly',
  );
  assert.equal(githubReadonlyRemoteUrl('https://www.influzer.ai/mcp/discovery'), null);

  const writes = classifyWriteTools([
    { name: 'get_file_contents' },
    { name: 'create_issue' },
    { name: 'create_pull_request' },
    { name: 'list_issues' },
  ]);
  assert.equal(writes.has_write_tools, true);
  assert.equal(writes.write_tool_count, 2);
  assert.ok(writes.write_tools.includes('create_issue'));

  const githubRemote = buildInstallSnippets({
    slug: 'github',
    name: 'GitHub',
    mcp_endpoint: 'https://api.githubcopilot.com/mcp/',
    tools: [
      { name: 'get_file_contents' },
      { name: 'create_issue' },
      { name: 'create_pull_request' },
    ],
  });
  assert.ok(githubRemote.readonly);
  assert.equal(githubRemote.readonly.remote_url, 'https://api.githubcopilot.com/mcp/readonly');
  assert.ok(githubRemote.readonly.clients.cursor.code.includes('/mcp/readonly'));
  assert.ok(githubRemote.readonly.clients['cursor-headers'].code.includes('X-MCP-Readonly'));
  assert.ok(githubRemote.markdown.includes('Team / shared config (read-only)'));
  assert.equal(githubRemote.write_surface.has_write_tools, true);

  const { snippetsForSlug } = require('../services/mcpInstallService');
  const live = snippetsForSlug('influzer-mcp-discovery');
  assert.ok(live);
  assert.equal(live.slug, 'influzer-mcp-discovery');
  assert.equal(live.has_remote, true);

  console.log('mcp install snippets tests passed');
}

main();
