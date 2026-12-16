'use strict';

const assert = require('node:assert/strict');
const {
  fetchLiveMcpTools,
  parseMcpResponseBody,
  humanizeHandshakeFailure,
  suggestApiMcpUrl,
  looksLikeWebsiteOrCdnError,
} = require('./utils/mcp-live-client');

async function main() {
  const json = parseMcpResponseBody('{"jsonrpc":"2.0","id":1,"result":{}}', 'application/json');
  assert.equal(json[0].id, 1);

  const sse = parseMcpResponseBody(
    'event: message\ndata: {"jsonrpc":"2.0","id":1,"result":{"ok":true}}\n\n',
    'text/event-stream',
  );
  assert.equal(sse[0].result.ok, true);

  assert.throws(() => parseMcpResponseBody('Unauthorized', 'text/plain; charset=utf-8'));

  const originalFetch = global.fetch;
  global.fetch = async () =>
    new Response('Unauthorized', {
      status: 401,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'www-authenticate':
          'Bearer resource_metadata="https://mcp.figma.com/.well-known/oauth-protected-resource"',
      },
    });
  try {
    const gated = await fetchLiveMcpTools('https://mcp.figma.com/mcp');
    assert.equal(gated.status, 'auth_required');
    assert.equal(gated.httpStatus, 401);
    assert.match(String(gated.reason), /Unauthorized/i);
    assert.match(String(gated.wwwAuthenticate), /resource_metadata=/);
  } finally {
    global.fetch = originalFetch;
  }

  const xml =
    '<?xml version="1.0" encoding="UTF-8"?><Error><Code>InvalidRequest</Code><Message>Couldn&apos;t route the request.</Message></Error>';
  assert.equal(looksLikeWebsiteOrCdnError(xml, 'application/xml'), true);
  const human = humanizeHandshakeFailure({
    rawError: xml,
    contentType: 'application/xml',
    status: 400,
  });
  assert.match(human, /not a Streamable HTTP MCP endpoint/i);
  assert.equal(human.includes('<?xml'), false);
  assert.equal(suggestApiMcpUrl('https://arvow.com/mcp'), 'https://api.arvow.com/mcp');
  assert.equal(suggestApiMcpUrl('https://www.arvow.com/mcp/'), 'https://api.arvow.com/mcp');
  assert.equal(suggestApiMcpUrl('https://api.arvow.com/mcp'), null);

  global.fetch = async (url) => {
    if (String(url).includes('arvow.com/mcp')) {
      return new Response(xml, { status: 400, headers: { 'content-type': 'application/xml' } });
    }
    return new Response('Unauthorized', { status: 401, headers: { 'content-type': 'text/plain' } });
  };
  try {
    const docsPage = await fetchLiveMcpTools('https://arvow.com/mcp');
    assert.equal(docsPage.status, 'error');
    assert.match(docsPage.reason, /not a Streamable HTTP MCP endpoint/i);
    assert.equal(docsPage.reason.includes('<?xml'), false);
  } finally {
    global.fetch = originalFetch;
  }

  let protocolAttempts = [];
  global.fetch = async (_url, init) => {
    const payload = JSON.parse(String(init.body || '{}'));
    const version = payload?.params?.protocolVersion;
    protocolAttempts.push(version);
    if (version === '2025-06-18') {
      return new Response(
        JSON.stringify({
          jsonrpc: '2.0',
          error: { code: -32022, message: 'Unsupported/unrecognized protocol version' },
        }),
        { status: 400, headers: { 'content-type': 'application/json' } },
      );
    }
    return new Response('Unauthorized', {
      status: 401,
      headers: { 'content-type': 'text/plain' },
    });
  };
  try {
    const retried = await fetchLiveMcpTools('https://mcp.example.com/');
    assert.deepEqual(protocolAttempts, ['2025-06-18', '2025-03-26']);
    assert.equal(retried.status, 'auth_required');
  } finally {
    global.fetch = originalFetch;
  }

  global.fetch = async () =>
    new Response('', {
      status: 307,
      headers: { location: '/login?redirectTo=%2Fmcp' },
    });
  try {
    const gatedRedirect = await fetchLiveMcpTools('https://mcp.zapier.com/mcp', {
      redirect: 'manual',
    });
    assert.equal(gatedRedirect.status, 'auth_required');
    assert.match(String(gatedRedirect.reason), /login/i);
  } finally {
    global.fetch = originalFetch;
  }

  console.log('mcp live client tests passed');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
