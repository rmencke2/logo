/**
 * Influzer MCP Discovery — Streamable HTTP JSON-RPC endpoint (stateless, read-only).
 *
 * Endpoint: POST/GET https://www.influzer.ai/mcp/discovery
 * Cursor config example:
 *   { "mcpServers": { "influzer-discovery": { "url": "https://www.influzer.ai/mcp/discovery" } } }
 */

const rateLimit = require('express-rate-limit');
const fs = require('fs');
const path = require('path');
const { TOOL_DEFINITIONS, handleToolCall } = require('./mcpDiscoveryTools');
const { tryMarkdown } = require('./agentReadability');
const { discoverySetupPage, webPage } = require('./pageJsonLd');
const { getDiscoverySetupGuide, getDiscoveryStarterKits, MCP_DISCOVERY_SETUP, MCP_DISCOVERY_STARTERS, MCP_DISCOVERY_ENDPOINT } = require('../data/mcp-discovery-promo');
const {
  ensureMcpDiscoveryAnalyticsTables,
  recordMcpDiscoveryCall,
} = require('./mcpDiscoveryAnalytics');

function getSetupAssetVersion() {
  try {
    const files = ['home.css', 'mcp-setup-page.css'];
    let latest = 0;
    for (const file of files) {
      latest = Math.max(
        latest,
        fs.statSync(path.join(__dirname, '..', 'public', 'css', file)).mtimeMs,
      );
    }
    return String(Math.floor(latest));
  } catch {
    return String(Date.now());
  }
}

const PROTOCOL_VERSION = '2024-11-05';
const SERVER_INFO = {
  name: 'influzer-mcp-discovery',
  version: '1.0.0',
};

const discoveryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.MCP_DISCOVERY_RATE_LIMIT) || 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many MCP discovery requests — try again later.' },
});

function setDiscoveryCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Mcp-Session-Id');
}

function jsonRpcResult(id, result) {
  return { jsonrpc: '2.0', id, result };
}

function jsonRpcError(id, code, message) {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

async function dispatchMethod(method, params) {
  switch (method) {
    case 'initialize':
      return {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      };
    case 'notifications/initialized':
      return null;
    case 'tools/list':
      return { tools: TOOL_DEFINITIONS };
    case 'tools/call': {
      const toolName = params?.name;
      const args = params?.arguments || {};
      if (!toolName) {
        throw Object.assign(new Error('tools/call requires params.name'), { code: -32602 });
      }
      return handleToolCall(toolName, args);
    }
    case 'ping':
      return {};
    default:
      throw Object.assign(new Error(`Method not found: ${method}`), { code: -32601 });
  }
}

/**
 * @param {import('express').Request} req
 * @returns {object[]}
 */
function parseJsonRpcBatch(req) {
  const body = req.body;
  if (!body) return [];
  return Array.isArray(body) ? body : [body];
}

function registerMcpDiscoveryRoutes(app) {
  ensureMcpDiscoveryAnalyticsTables().catch(() => {});

  app.get('/mcp/discovery/setup', (req, res) => {
    if (tryMarkdown(req, res)) return;
    res.setHeader('Cache-Control', 'public, max-age=3600');
    const guide = getDiscoverySetupGuide();
    res.render('mcp-discovery-setup', {
      guide,
      canonicalUrl: MCP_DISCOVERY_SETUP,
      assetVersion: getSetupAssetVersion(),
      jsonLd: discoverySetupPage({
        pageUrl: MCP_DISCOVERY_SETUP,
        name: 'Connect Influzer MCP Discovery',
        description:
          'Add Influzer MCP Discovery to Claude, ChatGPT, or Cursor in minutes. Search MCP servers by tool capability from inside your AI client.',
        clients: guide.clients,
      }),
    });
  });

  app.get('/mcp/discovery/starters', (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.render('mcp-discovery-starters', {
      kits: getDiscoveryStarterKits(),
      endpoint: MCP_DISCOVERY_ENDPOINT,
      canonicalUrl: MCP_DISCOVERY_STARTERS,
      assetVersion: getSetupAssetVersion(),
      jsonLd: webPage({
        url: MCP_DISCOVERY_STARTERS,
        name: 'MCP stacks that start with Discovery',
        description:
          'Copy-paste .cursor/mcp.json starter kits with Influzer MCP Discovery: coding agent, browser automation, and research stacks.',
      }),
    });
  });

  app.options('/mcp/discovery', (req, res) => {
    setDiscoveryCors(res);
    res.status(204).end();
  });

  app.get('/mcp/discovery', discoveryLimiter, (req, res) => {
    setDiscoveryCors(res);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.json({
      name: SERVER_INFO.name,
      version: SERVER_INFO.version,
      description:
        'Read-only Influzer.ai MCP server directory — search by capability, get setup details, browse topic guides.',
      transport: 'streamable-http',
      protocol: PROTOCOL_VERSION,
      endpoint: 'https://www.influzer.ai/mcp/discovery',
      stateless: true,
      tools: TOOL_DEFINITIONS.map((t) => ({
        name: t.name,
        description: t.description,
      })),
      cursor_config: {
        mcpServers: {
          'influzer-discovery': {
            url: 'https://www.influzer.ai/mcp/discovery',
          },
        },
      },
      docs: 'https://www.influzer.ai/insights/what-is-model-context-protocol',
      getting_started: 'https://www.influzer.ai/insights/get-started-with-mcp-servers',
      setup_guide: MCP_DISCOVERY_SETUP,
      directory: 'https://www.influzer.ai/mcp',
      probe_api: 'https://www.influzer.ai/api/v1/probe',
      probe_docs: 'https://www.influzer.ai/mcp/probe',
      skill_url: 'https://www.influzer.ai/skills/influzer-mcp/SKILL.md',
      skill_page: 'https://www.influzer.ai/mcp/discovery/skill',
    });
  });

  app.post('/mcp/discovery', discoveryLimiter, async (req, res) => {
    setDiscoveryCors(res);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');

    const messages = parseJsonRpcBatch(req);
    if (!messages.length) {
      return res.status(400).json(jsonRpcError(null, -32600, 'Invalid JSON-RPC request'));
    }

    const responses = [];

    for (const msg of messages) {
      if (!msg || msg.jsonrpc !== '2.0' || !msg.method) continue;

      const started = Date.now();
      const toolName = msg.method === 'tools/call' ? msg.params?.name || null : null;
      const isNotification = msg.id === undefined || msg.id === null;
      if (isNotification) {
        recordMcpDiscoveryCall(req, {
          rpcMethod: msg.method,
          toolName,
          success: true,
          durationMs: Date.now() - started,
          params: msg.params,
        });
        continue;
      }

      try {
        const result = await dispatchMethod(msg.method, msg.params);
        recordMcpDiscoveryCall(req, {
          rpcMethod: msg.method,
          toolName,
          success: true,
          durationMs: Date.now() - started,
          params: msg.params,
        });
        if (result !== null) {
          responses.push(jsonRpcResult(msg.id, result));
        }
      } catch (err) {
        recordMcpDiscoveryCall(req, {
          rpcMethod: msg.method,
          toolName,
          success: false,
          errorMessage: err.message || 'Internal error',
          durationMs: Date.now() - started,
          params: msg.params,
        });
        responses.push(jsonRpcError(msg.id, err.code || -32603, err.message || 'Internal error'));
      }
    }

    if (!responses.length) {
      return res.status(202).end();
    }

    if (responses.length === 1) {
      return res.json(responses[0]);
    }
    return res.json(responses);
  });
}

module.exports = {
  registerMcpDiscoveryRoutes,
  SERVER_INFO,
  PROTOCOL_VERSION,
};
