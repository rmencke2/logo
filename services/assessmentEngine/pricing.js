'use strict';

// Standard short-context list prices, USD per million tokens.
// Cached input is a read. Cache writes use the 30-minute rate unless the
// usage object splits 30-minute and 12-hour writes. Reasoning tokens are
// already inside completion tokens and are not added again.
// Above 272,000 input tokens the long-context rates apply to that request.

const LONG_INPUT_TOKENS = 272000;

const CARDS = {
  'gpt-6.3-astra': {
    inputPerMillion: 8,
    cachedInputPerMillion: 0.4,
    cacheWritePerMillion: 10,
    outputPerMillion: 40,
    long: {
      inputPerMillion: 16,
      cachedInputPerMillion: 0.8,
      cacheWritePerMillion: 20,
      outputPerMillion: 60,
    },
  },
  'gpt-6.2-sol': {
    inputPerMillion: 2,
    cachedInputPerMillion: 0.1,
    cacheWritePerMillion: 2.5,
    outputPerMillion: 10,
    long: {
      inputPerMillion: 4,
      cachedInputPerMillion: 0.2,
      cacheWritePerMillion: 5,
      outputPerMillion: 15,
    },
  },
};

function roundUsd(value) {
  return Math.round(value * 10000) / 10000;
}

function cardFor(model) {
  const id = String(model || '');
  const key = Object.keys(CARDS).find((name) => id === name || id.startsWith(`${name}-`));
  if (!key) return null;
  return { id: key, ...CARDS[key] };
}

function ratesFor(model, override) {
  if (override && override.inputPerMillion != null && override.outputPerMillion != null) {
    const inputPerMillion = Number(override.inputPerMillion);
    return {
      id: 'override',
      inputPerMillion,
      cachedInputPerMillion: override.cachedInputPerMillion != null ? Number(override.cachedInputPerMillion) : inputPerMillion,
      cacheWritePerMillion: override.cacheWritePerMillion != null ? Number(override.cacheWritePerMillion) : inputPerMillion,
      outputPerMillion: Number(override.outputPerMillion),
      long: null,
    };
  }
  return cardFor(model);
}

function emptyTotals() {
  return {
    input_tokens: 0,
    cached_input_tokens: 0,
    cache_write_tokens: 0,
    output_tokens: 0,
    reasoning_tokens: 0,
  };
}

function priceUsage(usage, model, override) {
  const rates = ratesFor(model, override);
  const prompt = Number(usage?.prompt_tokens ?? usage?.input_tokens) || 0;
  const completion = Number(usage?.completion_tokens ?? usage?.output_tokens) || 0;
  const promptDetails = usage?.prompt_tokens_details || usage?.input_tokens_details || {};
  const completionDetails = usage?.completion_tokens_details || usage?.output_tokens_details || {};
  const cached = Math.max(0, Number(promptDetails.cached_tokens) || 0);
  const writes = Math.max(0, Number(promptDetails.cache_write_tokens) || 0);
  const reasoning = Math.max(0, Number(completionDetails.reasoning_tokens) || 0);
  const ordinary = Math.max(0, prompt - cached - writes);
  const base = {
    ordinary,
    cached_input_tokens: cached,
    cache_write_tokens: writes,
    input_tokens: prompt,
    output_tokens: completion,
    reasoning_tokens: reasoning,
    long_context: false,
    rate_id: rates ? rates.id : null,
  };
  if (!usage || !rates) return { status: 'unknown', usd: null, ...base };
  const long = Boolean(rates.long && prompt > LONG_INPUT_TOKENS);
  const tier = long ? rates.long : rates;
  const writeDetails = promptDetails.cache_write_tokens_details || {};
  const write30 = Number(writeDetails.ttl_30m_tokens);
  const write12 = Number(writeDetails.ttl_12h_tokens);
  let writeCharge;
  if (Number.isFinite(write30) || Number.isFinite(write12)) {
    writeCharge = ((Number.isFinite(write30) ? write30 : 0) * tier.cacheWritePerMillion)
      + ((Number.isFinite(write12) ? write12 : 0) * tier.inputPerMillion * 2.5);
  } else {
    writeCharge = writes * tier.cacheWritePerMillion;
  }
  const usd = (
    ordinary * tier.inputPerMillion
    + cached * tier.cachedInputPerMillion
    + writeCharge
    + completion * tier.outputPerMillion
  ) / 1000000;
  return {
    status: cached + writes > prompt ? 'usage_inconsistent' : 'configured_rate',
    usd: roundUsd(usd),
    ...base,
    long_context: long,
  };
}

function priceUsages(usages, model, override) {
  const parts = (usages || []).filter(Boolean).map((usage) => priceUsage(usage, model, override));
  const totals = emptyTotals();
  for (const part of parts) {
    totals.input_tokens += part.input_tokens;
    totals.cached_input_tokens += part.cached_input_tokens;
    totals.cache_write_tokens += part.cache_write_tokens;
    totals.output_tokens += part.output_tokens;
    totals.reasoning_tokens += part.reasoning_tokens;
  }
  if (!parts.length || parts.some((part) => part.status === 'unknown' || part.usd == null)) {
    return { status: 'unknown', usd: null, rate_id: parts[0]?.rate_id || null, long_context: parts.some((part) => part.long_context), ...totals };
  }
  const status = parts.some((part) => part.status === 'usage_inconsistent') ? 'usage_inconsistent' : 'configured_rate';
  return {
    status,
    usd: roundUsd(parts.reduce((sum, part) => sum + part.usd, 0)),
    rate_id: parts[0].rate_id,
    long_context: parts.some((part) => part.long_context),
    ...totals,
  };
}

function completionCeilingUsd(model, maxTokens, override) {
  const rates = ratesFor(model, override);
  const tokens = Number(maxTokens);
  if (!rates || !Number.isFinite(tokens)) return null;
  return roundUsd(tokens * rates.outputPerMillion / 1000000);
}

module.exports = {
  LONG_INPUT_TOKENS,
  CARDS,
  cardFor,
  priceUsage,
  priceUsages,
  completionCeilingUsd,
  roundUsd,
};
