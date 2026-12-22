'use strict';

// One HTTPS request for one reservation in the reasoning pilot. No SDK, no retry, no redirect, one fixed address.
// It reports anything that a plain JSON answer should not contain, so the runner can stop.
function createPilotTransport({ endpoint, apiKey, fetch: fetchImpl }) {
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
    const about = { usage: payload.usage || null, provider_id: payload.id || null, model: payload.model || null, service_tier: payload.service_tier ?? null };
    if (response.status === 429) throw fail('rate_limit', about);
    if (response.status >= 500) throw fail('server', about);
    if (!response.ok) throw fail('refused', about);
    const choice = payload.choices?.[0] || {};
    const message = choice.message || {};
    const unexpected = [];
    if ((payload.choices || []).length !== 1) unexpected.push('choices');
    if (message.tool_calls?.length || message.function_call) unexpected.push('tool_call');
    if (message.annotations?.length) unexpected.push('annotations');
    if (message.audio) unexpected.push('audio');
    // A refusal or a cut-off answer is the model's failure, not a control failure. It reaches the arm as an unreadable reply.
    return { text: message.refusal ? '' : message.content ?? '', finish_reason: choice.finish_reason ?? null, unexpected, ...about };
  };
}

module.exports = { createPilotTransport };
