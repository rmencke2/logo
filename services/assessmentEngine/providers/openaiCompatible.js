'use strict';

const { loadConfig } = require('../config');
const { deterministicProvider } = require('../model');

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function costOf(usage, rates) {
  if (!usage || !rates || rates.inputPerMillion == null || rates.outputPerMillion == null) {
    return { status: 'unknown', usd: null };
  }
  const input = (Number(usage.prompt_tokens) || 0) * Number(rates.inputPerMillion) / 1000000;
  const output = (Number(usage.completion_tokens) || 0) * Number(rates.outputPerMillion) / 1000000;
  return { status: 'configured_rate', usd: Math.round((input + output) * 10000) / 10000 };
}

function createOpenAICompatible(options) {
  const fetchImpl = options.fetch || global.fetch;
  const maxAttempts = options.maxAttempts || 3;
  return {
    name: 'openai-compatible',
    async complete({ system, input, model, max_tokens, timeout_ms }) {
      const body = {
        model: model || options.model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: typeof input === 'string' ? input : JSON.stringify(input) },
        ],
        temperature: 0,
        max_tokens: max_tokens || options.maxTokens || 2000,
        response_format: { type: 'json_object' },
      };
      let last = null;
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
          if (response.status === 429 || response.status >= 500) {
            last = new Error(`Model request returned ${response.status}`);
            last.code = response.status === 429 ? 'rate_limit' : 'server';
            last.attempt = attempt;
            if (attempt < maxAttempts) {
              await delay(options.retryDelayMs == null ? 200 * attempt : options.retryDelayMs);
              continue;
            }
            throw last;
          }
          if (!response.ok) {
            const error = new Error(`Model request returned ${response.status}`);
            error.code = 'server';
            throw error;
          }
          const payload = await response.json();
          const text = payload.choices?.[0]?.message?.content || '';
          let json;
          try {
            json = JSON.parse(text);
          } catch (error) {
            const parseError = new Error('Model response was not JSON');
            parseError.code = 'bad_response';
            throw parseError;
          }
          const usage = payload.usage || {};
          const cost = costOf(usage, options.rates);
          return {
            used: true,
            text,
            json,
            model: payload.model || body.model,
            provider: 'openai-compatible',
            request_id: payload.id || null,
            input_tokens: usage.prompt_tokens || 0,
            output_tokens: usage.completion_tokens || 0,
            cost_usd: cost.usd,
            cost_status: cost.status,
            attempts: attempt,
          };
        } catch (error) {
          if (error.name === 'AbortError') {
            last = new Error('Model request timed out');
            last.code = 'timeout';
            last.attempt = attempt;
            if (attempt < maxAttempts) continue;
            throw last;
          }
          throw error;
        } finally {
          clearTimeout(timer);
        }
      }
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
  const rates = env.ASSESSMENT_INPUT_USD_PER_MILLION == null ? null : {
    inputPerMillion: Number(env.ASSESSMENT_INPUT_USD_PER_MILLION),
    outputPerMillion: Number(env.ASSESSMENT_OUTPUT_USD_PER_MILLION),
  };
  return createOpenAICompatible({
    apiKey,
    baseUrl,
    model: config.models.reasoning.model,
    maxTokens: config.models.reasoning.max_tokens,
    timeoutMs: config.models.reasoning.timeout_ms,
    rates,
  });
}

module.exports = { createOpenAICompatible, createProvider, costOf };
