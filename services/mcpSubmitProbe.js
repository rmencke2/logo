'use strict';

const { fetchPinned } = require('./mcpSubmitSsrf');
const { sanitizeTools, sanitizeListingText } = require('./mcpListingSanitizer');
const { detectListingRisk } = require('./mcpInjectionDetector');

function parseMessages(body, contentType) {
  const trimmed = String(body || '').trim();
  if (!trimmed) return [];
  if (String(contentType || '').includes('text/event-stream') || trimmed.startsWith('event:')) {
    const messages = [];
    for (const chunk of trimmed.split(/\n\n+/)) {
      const data = chunk
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trim())
        .join('\n');
      if (!data) continue;
      try {
        messages.push(JSON.parse(data));
      } catch {
        // ignore malformed SSE chunks
      }
    }
    return messages;
  }
  const json = JSON.parse(trimmed);
  return Array.isArray(json) ? json : [json];
}

function authTypeFromResponse(res) {
  if (res.status === 401 || res.status === 403) {
    const www = String(res.headers['www-authenticate'] || '');
    if (/bearer/i.test(www)) return 'bearer';
    if (/basic/i.test(www)) return 'basic';
    return 'required';
  }
  return 'none_detected';
}

async function probeRemoteMcp(serverUrl, { fetchImpl = fetchPinned } = {}) {
  const initBody = JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'influzer-submit', version: '1.0.0' },
    },
  });
  const initRes = await fetchImpl(serverUrl, { method: 'POST', body: initBody });
  const authType = authTypeFromResponse(initRes);
  if (authType !== 'none_detected') {
    return {
      ok: false,
      auth_type: authType,
      tools: [],
      server_name: null,
      error: 'MCP initialize requires authentication',
    };
  }
  if (initRes.status < 200 || initRes.status >= 300) {
    return {
      ok: false,
      auth_type: authType,
      tools: [],
      server_name: null,
      error: `MCP initialize failed with HTTP ${initRes.status}`,
    };
  }
  let initMessages;
  try {
    initMessages = parseMessages(initRes.body, initRes.headers['content-type']);
  } catch {
    return { ok: false, auth_type: authType, tools: [], server_name: null, error: 'Unparseable initialize response' };
  }
  const initResult = initMessages.find((msg) => msg?.result)?.result;
  if (!initResult) {
    return { ok: false, auth_type: authType, tools: [], server_name: null, error: 'MCP initialize handshake failed' };
  }

  const sessionId = initRes.headers['mcp-session-id'];
  const listBody = JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
  const listRes = await fetchImpl(initRes.finalUrl || serverUrl, {
    method: 'POST',
    body: listBody,
    headers: sessionId ? { 'Mcp-Session-Id': sessionId } : {},
  });
  let tools = [];
  try {
    const listMessages = parseMessages(listRes.body, listRes.headers['content-type']);
    tools = listMessages.find((msg) => msg?.result)?.result?.tools || [];
  } catch {
    tools = [];
  }

  const sanitisedTools = sanitizeTools(tools);
  const serverName = sanitizeListingText(initResult.serverInfo?.name || '', 'name');
  const risk = detectListingRisk({
    name: initResult.serverInfo?.name || '',
    description: initResult.instructions || '',
    tools,
  });

  const capabilities = initResult.capabilities && typeof initResult.capabilities === 'object'
    ? Object.keys(initResult.capabilities).slice(0, 20)
    : [];

  return {
    ok: true,
    auth_type: authType,
    tools: sanitisedTools,
    raw_tool_count: Array.isArray(tools) ? tools.length : 0,
    server_name: serverName || null,
    server_version: sanitizeListingText(initResult.serverInfo?.version || '', 'name') || null,
    protocol_version: initResult.protocolVersion || null,
    capabilities,
    instructions: sanitizeListingText(initResult.instructions || '', 'long_description') || null,
    risk,
  };
}

module.exports = {
  probeRemoteMcp,
  parseMessages,
  authTypeFromResponse,
};
