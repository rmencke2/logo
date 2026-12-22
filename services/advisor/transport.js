'use strict';

// One HTTP request for one reservation. No retry, no redirect, and no other address than the approved one. The caller owns retries and money.
function createTransport({ endpoint, apiKey, fetch: fetchImpl }) {
  if (typeof fetchImpl !== 'function') throw new Error('A transport needs an explicit fetch');
  if (!/^https:\/\/[a-z0-9.-]+\/[a-z0-9/._-]+$/i.test(endpoint || '')) throw new Error('The endpoint must be one https address');
  if (!apiKey) throw new Error('No key');
  return async function send({ body, timeout_ms: timeout }) {
    const fail = (code, extra = {}) => Object.assign(new Error(`Model request failed: ${code}`), { code, ...extra });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    let response;
    let payload;
    try {
      response = await fetchImpl(endpoint, { method: 'POST', redirect: 'error', headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' }, body, signal: controller.signal });
      payload = await response.json();
    } catch (error) {
      if (controller.signal.aborted) throw fail('timeout');
      if (!response) throw fail('network');
      payload = {};
    } finally { clearTimeout(timer); }
    const about = { usage: payload.usage || null, provider_id: payload.id || null, model: payload.model || null };
    if (response.status === 429) throw fail('rate_limit', about);
    if (response.status >= 500) throw fail('server', about);
    if (!response.ok) throw fail('refused', about);
    return { text: payload.choices?.[0]?.message?.content ?? '', ...about };
  };
}

module.exports = { createTransport };
