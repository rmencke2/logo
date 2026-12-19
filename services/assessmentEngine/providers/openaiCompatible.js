'use strict';

const { loadConfig } = require('../config');
const { deterministicProvider } = require('../model');
const { priceUsages } = require('../pricing');

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function costOf(usage, rates) {
  const priced = priceUsages(usage ? [usage] : [], null, rates);
  return { status: priced.status, usd: priced.usd };
}

function createOpenAICompatible(options) {
  const fetchImpl = options.fetch || global.fetch;
  const maxAttempts = options.maxAttempts || 3;
  return {
    name: 'openai-compatible',
    async complete({ system, input, model, max_tokens, timeout_ms, reasoning_effort }) {
      const selectedModel = model || options.model;
      const body = {
        model: selectedModel,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: typeof input === 'string' ? input : JSON.stringify(input) },
        ],
        max_completion_tokens: max_tokens || options.maxTokens || 2000,
        response_format: { type: 'json_object' },
      };
      const effort = reasoning_effort || options.reasoningEffort;
      if (effort) body.reasoning_effort = effort;
      const usages = [];
      const requestIds = [];
      let unmetered = 0;
      let last = null;

      function billed(attempt, extra) {
        const priced = priceUsages(usages, selectedModel, options.rates);
        let costStatus = priced.status;
        if (unmetered > 0 && costStatus === 'configured_rate') costStatus = 'partial_unknown';
        if (unmetered > 0 && priced.usd == null) costStatus = 'unknown';
        return {
          used: extra.used === true,
          text: extra.text || '',
          json: extra.json || null,
          model: extra.model || selectedModel,
          provider: 'openai-compatible',
          request_id: requestIds[requestIds.length - 1] || null,
          request_ids: requestIds.slice(),
          input_tokens: priced.input_tokens,
          cached_input_tokens: priced.cached_input_tokens,
          cache_write_tokens: priced.cache_write_tokens,
          output_tokens: priced.output_tokens,
          reasoning_tokens: priced.reasoning_tokens,
          long_context: priced.long_context === true,
          rate_id: priced.rate_id,
          cost_usd: priced.usd,
          cost_status: costStatus,
          attempts: attempt,
          unmetered_attempts: unmetered,
        };
      }

      function note(payload, response) {
        if (payload?.usage) usages.push(payload.usage);
        if (payload?.id) requestIds.push(payload.id);
        const header = response?.headers?.get?.('x-request-id');
        if (header && !requestIds.includes(header)) requestIds.push(header);
      }

      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeout_ms || options.timeoutMs || 20000);
        try {
          const response = await fetchImpl(`${String(options.baseUrl).replace(/\/$/, '')}/chat/completions`, {
            method: 'POST',
            headers: {
              authorization: `Bearer ${options.apiKey}`,
              'content-type': 'application/json',
              connection: 'close',
            },
            body: JSON.stringify(body),
            signal: controller.signal,
          });
          const payload = await response.json().catch(() => ({}));
          note(payload, response);
          if (response.status === 429 || response.status >= 500) {
            last = new Error(`Model request returned ${response.status}`);
            last.code = response.status === 429 ? 'rate_limit' : 'server';
            last.attempt = attempt;
            last.result = billed(attempt, { used: false, model: payload.model });
            if (attempt < maxAttempts) {
              await delay(options.retryDelayMs == null ? 200 * attempt : options.retryDelayMs);
              continue;
            }
            throw last;
          }
          if (!response.ok) {
            const error = new Error(`Model request returned ${response.status}`);
            error.code = 'server';
            error.result = billed(attempt, { used: false, model: payload.model });
            throw error;
          }
          const text = payload.choices?.[0]?.message?.content || '';
          let json;
          try {
            json = JSON.parse(text);
          } catch (parseFailure) {
            const parseError = new Error('Model response was not JSON');
            parseError.code = 'bad_response';
            parseError.result = billed(attempt, { used: true, text, model: payload.model || body.model });
            throw parseError;
          }
          return billed(attempt, { used: true, text, json, model: payload.model || body.model });
        } catch (error) {
          if (error.name === 'AbortError') {
            unmetered += 1;
            last = new Error('Model request timed out');
            last.code = 'timeout';
            last.attempt = attempt;
            last.result = billed(attempt, { used: false });
            if (attempt < maxAttempts) continue;
            throw last;
          }
          if (error.result) error.result = billed(attempt, error.result);
          throw error;
        } finally {
          clearTimeout(timer);
        }
      }
      if (last) last.result = billed(maxAttempts, last.result || { used: false });
      throw last || new Error('Model request failed');
    },
  };
}

function createProvider(env = process.env) {
  const config = loadConfig(env);
  const providerName = config.models.reasoning.provider;
  const apiKey = env.ASSESSMENT_MODEL_API_KEY || env.OPENAI_API_KEY || env.XAI_API_KEY || '';
  if (!config.allow_model_spend || providerName === 'deterministic' || !apiKey) {
    return deterministicProvider();
  }
  const baseUrl = env.ASSESSMENT_MODEL_BASE_URL || (providerName === 'xai' ? 'https://api.x.ai/v1' : 'https://api.openai.com/v1');
  return createOpenAICompatible({
    apiKey,
    baseUrl,
    model: config.models.reasoning.model,
    maxTokens: config.models.reasoning.max_tokens,
    timeoutMs: config.models.reasoning.timeout_ms,
    reasoningEffort: config.models.reasoning.reasoning_effort,
  });
}

module.exports = { createOpenAICompatible, createProvider, costOf };
