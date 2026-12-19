'use strict';

const PROFILES = ['reasoning', 'extraction', 'research', 'evaluation', 'embedding'];

function numberFrom(value, fallback) {
  if (value == null || value === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function loadConfig(env = process.env) {
  const models = {};
  for (const name of PROFILES) {
    const key = `ASSESSMENT_MODEL_${name.toUpperCase()}`;
    models[name] = {
      provider: env.ASSESSMENT_MODEL_PROVIDER || 'deterministic',
      model: env[key] || null,
      max_tokens: numberFrom(env.ASSESSMENT_MAX_TOKENS, 2000),
      timeout_ms: numberFrom(env.ASSESSMENT_TIMEOUT_MS, 20000),
      concurrency: numberFrom(env.ASSESSMENT_CONCURRENCY, 2),
    };
  }
  return {
    models,
    max_cost_usd: numberFrom(env.ASSESSMENT_MAX_COST_USD, 3),
    allow_model_spend: env.ASSESSMENT_ALLOW_MODEL_SPEND === '1',
  };
}

module.exports = { PROFILES, loadConfig };
