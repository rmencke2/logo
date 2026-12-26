'use strict';

const assert = require('node:assert/strict');
const { buildMcpApprovalEmailContent } = require('../emailService');

function main() {
  const content = buildMcpApprovalEmailContent({
    submission: {
      submitterName: 'Alex',
      submitterEmail: 'alex@example.com',
      serverName: 'Example MCP',
      category: 'Dev Tools',
    },
    server: {
      name: 'Example MCP',
      slug: 'example-mcp',
      category: 'Dev Tools',
      tools: [{ name: 'ping' }, { name: 'pong' }],
    },
    pageUrl: '/mcp/example-mcp',
    baseUrl: 'https://www.influzer.ai',
  });

  assert.match(content.subject, /Example MCP/);
  assert.match(content.html, /View your listing/);
  assert.match(content.html, /Sponsored placement/);
  assert.match(content.html, /Share a recipe/);
  assert.match(content.html, /mcp\/promote\?slug=example-mcp/);
  assert.match(content.html, /recipes\/new\?server=example-mcp/);
  assert.match(content.text, /Grow the listing/);
  assert.match(content.text, /mcp\/promote\?slug=example-mcp/);
  assert.match(content.text, /recipes\/new\?server=example-mcp/);
  assert.equal(
    content.nextSteps.promoteUrl,
    'https://www.influzer.ai/mcp/promote?slug=example-mcp',
  );
  assert.equal(
    content.nextSteps.recipeUrl,
    'https://www.influzer.ai/recipes/new?server=example-mcp',
  );
  assert.ok(content.nextSteps.priceUsd >= 1);

  // This listing has no web address, so there is nothing for a badge to show.
  assert.equal(content.nextSteps.badgeMarkdown, null);
  assert.ok(!/badge/i.test(content.html + content.text));

  const remote = buildMcpApprovalEmailContent({
    submission: { submitterName: 'Alex' },
    server: { name: 'A <b>name</b>', slug: 'example-mcp', transport: 'http', mcp_endpoint: 'https://mcp.example.com/mcp?key=PRIVATE' },
    baseUrl: 'https://www.influzer.ai',
  });
  const code = '[![MCP server status](https://www.influzer.ai/api/v1/probe/badge?slug=example-mcp)](https://www.influzer.ai/mcp/example-mcp?utm_source=readme-badge)';
  for (const body of [remote.html, remote.text]) {
    assert.ok(body.includes(code));
    assert.ok(body.includes('https://www.influzer.ai/mcp/badge?server=example-mcp'));
    assert.ok(body.includes('https://www.influzer.ai/mcp/claim/example-mcp'));
    assert.ok(!body.includes('PRIVATE'));
  }
  assert.ok(!remote.html.includes('<b>name</b>'));
  assert.ok(!remote.html.includes('<img'), 'mail apps do not show the SVG');
  assert.match(remote.html, /Sponsored placement/);

  console.log('MCP approval email CTA tests passed');
}

main();
