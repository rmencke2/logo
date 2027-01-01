'use strict';

/**
 * Reads the tool list of a remote MCP server: "initialize", the notification that belongs to it, and "tools/list".
 * It never calls a tool. A key is used for this one check: it is not returned, saved or logged.
 */

const { rpcMessage } = require('../mcpTrust/endpoint');
const { safeFetch } = require('./safeFetch');
const { cleanTools, MAX_TOOLS, line } = require('./text');
const { asHttps } = require('./sources');
const { HIDDEN } = require('./secrets');

const VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const CLIENT = { name: 'influzer-mcp-validator', version: '1.0.0' };
const CHECK_MS = 25000;
const MAX_PAGES = 5;

const isStream = (reply) => String(reply.headers['content-type'] || '').includes('text/event-stream');
const isHtml = (reply) => /text\/html/i.test(String(reply.headers['content-type'] || '')) || /^\s*<(?:!doctype|html)/i.test(reply.text || '');

/** Says when a stream holds the answer. Each event is read once, so many small events cost no more than one large one. */
function answered() {
  let waiting = '';
  let tail = '';
  return (text, reply, chunk = '') => {
    if (!isStream(reply)) return false;
    waiting += chunk;
    const ended = /\n\r?\n/.test(tail + chunk);
    tail = (tail + chunk).slice(-3);
    if (!ended) return false;
    const events = waiting;
    const end = Math.max(events.lastIndexOf('\n\n'), events.lastIndexOf('\n\r\n'));
    waiting = events.slice(end + 1);
    return Boolean(rpcMessage(events.slice(0, end + 2)));
  };
}

/**
 * @returns {Promise<{ status: 'ok'|'auth_required'|'sse'|'not_mcp'|'unreachable'|'error', tools: object[], more?: boolean, server?: object, html?: string, reason?: string }>}
 *   Without a key it also says where the answer came from (`url`) and how a login is asked for (`challenge`).
 *   `onTools` gets the list before it is cleaned.
 *   Throws AddressError for an address we do not contact.
 */
async function probeTools(url, { key, timeoutMs = 10000, checkMs = CHECK_MS, resolve, ca, onTools } = {}) {
  const endsAt = Date.now() + checkMs;
  let session = null;
  let version = null;
  const call = async (message) => {
    const headers = {
      'Content-Type': 'application/json', Accept: 'application/json, text/event-stream',
      ...(session ? { 'Mcp-Session-Id': session } : {}), ...(version ? { 'MCP-Protocol-Version': version } : {}),
    };
    const reply = await safeFetch(url, {
      method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', ...message }), bearer: key, timeoutMs, endsAt, resolve, ca, maxBytes: 2 * 1024 * 1024,
      until: message.id === undefined ? () => true : answered(),
    });
    // A server can send the key back. It goes before anything else is done with the text.
    // The answer is read first, because JSON can write the same key in several ways.
    let answer = reply.text ? rpcMessage(reply.text) : null;
    if (key) {
      const forms = [key, encodeURIComponent(key), Buffer.from(key).toString('base64'), JSON.stringify(key).slice(1, -1)];
      const redact = (value) => forms.reduce((text, form) => text.split(form).join(HIDDEN), value);
      reply.text = redact(reply.text || '');
      if (answer) answer = JSON.parse(JSON.stringify(answer), (name, value) => (typeof value === 'string' ? redact(value) : value));
    }
    return { ...reply, message: answer };
  };
  const needsLogin = (reply) => reply.status === 401 || (reply.status === 403 && (key || reply.headers['www-authenticate'] || !isHtml(reply)));

  let first;
  for (const wanted of VERSIONS) {
    first = await call({ id: 1, method: 'initialize', params: { protocolVersion: wanted, capabilities: {}, clientInfo: CLIENT } });
    if (!/unsupported|protocol version/i.test(first.message?.error?.message || '')) break;
  }
  if (first.error === 'KEY_REDIRECT') return { status: 'error', tools: [], reason: 'redirect' };
  if (first.error) return { status: 'unreachable', tools: [], reason: first.error === 'TIMEOUT' ? 'timeout' : /CERT|TLS|SSL|SELF_SIGNED|UNABLE_TO/.test(first.error) ? 'certificate' : 'network' };
  // A redirect or a header can repeat the key, so neither is given back when there was one.
  const from = key ? {} : { url: first.url };
  if (needsLogin(first)) return { status: 'auth_required', tools: [], ...from, challenge: key ? '' : line(first.headers['www-authenticate'], 300) };
  const { result } = first.message || {};
  if (!result?.protocolVersion && !result?.serverInfo) {
    // The older transport is opened with GET and answers with a stream.
    const old = await safeFetch(url, { headers: { Accept: 'text/event-stream, text/html;q=0.9' }, timeoutMs, endsAt, resolve, ca, until: (text, res) => isStream(res) });
    if (old.status === 200 && isStream(old)) return { status: 'sse', tools: [] };
    if (old.status === 401) return { status: 'auth_required', tools: [] };
    if (old.status >= 200 && old.status < 500 && isHtml(old)) return { status: 'not_mcp', tools: [], html: old.status < 400 ? old.text : '', reason: old.status < 400 ? undefined : `http_${old.status}` };
    if (first.message?.error && /auth|token|key|credential|login/i.test(first.message.error.message || '')) return { status: 'auth_required', tools: [] };
    if (first.status >= 500 || old.error) return { status: 'unreachable', tools: [], reason: old.error ? 'network' : 'server_error' };
    return { status: 'not_mcp', tools: [], html: '', reason: `http_${first.status}` };
  }

  session = typeof first.headers['mcp-session-id'] === 'string' ? first.headers['mcp-session-id'] : null;
  version = VERSIONS.includes(result.protocolVersion) ? result.protocolVersion : null;
  const info = result.serverInfo || {};
  const server = { name: line(info.title || info.name, 120), description: line(info.description, 500), version: line(info.version, 60), protocol: line(result.protocolVersion, 40), website: asHttps(typeof info.websiteUrl === 'string' ? info.websiteUrl : '') };
  await call({ method: 'notifications/initialized' });

  const tools = [];
  let cursor;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const reply = await call({ id: 2 + page, method: 'tools/list', params: cursor ? { cursor } : {} });
    if (needsLogin(reply)) return { status: 'auth_required', tools: [], server, ...from };
    const error = reply.message?.error;
    if (error?.code === -32601) return { status: 'ok', tools: [], server, ...from }; // it has no tools
    if (error && /auth|token|api.?key|credential|log.?in|permission/i.test(error.message || '')) return { status: 'auth_required', tools: [], server, ...from };
    if (!Array.isArray(reply.message?.result?.tools)) {
      if (tools.length) break;
      return { status: 'error', tools: [], server, ...from, reason: reply.error === 'TIMEOUT' ? 'timeout' : reply.tooLarge ? 'too_large' : 'tools_list' };
    }
    tools.push(...reply.message.result.tools);
    cursor = reply.message.result.nextCursor;
    if (!cursor || tools.length >= MAX_TOOLS) break;
  }
  onTools?.(tools); // as the server sent them, for a reviewer's text scan
  return { status: 'ok', tools: cleanTools(tools), more: Boolean(cursor) || tools.length > MAX_TOOLS, server, ...from };
}

module.exports = { probeTools };
