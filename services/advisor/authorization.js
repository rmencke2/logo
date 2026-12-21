'use strict';

// What an owner must approve before a model can be called, and the arithmetic that proves the whole plan fits inside it.
const crypto = require('crypto');

const DAY = 86400000;
const RATE_MAX_AGE_DAYS = 7;
// One token covers at least one byte of the request in the byte-based tokenizers this provider family is known for. The allowance covers framing that the provider may add and that we cannot see.
// Both are assumptions until a provider statement confirms them. A charge above its reservation freezes the ledger.
const FRAMING_TOKENS = 2000;
const LONG_CONTEXT_TOKENS = 272000;
const sha = (value) => crypto.createHash('sha256').update(typeof value === 'string' ? value : JSON.stringify(value)).digest('hex');
const HEX = /^[0-9a-f]{64}$/;
const day = (text) => (/^\d{4}-\d{2}-\d{2}$/.test(text || '') && Number.isFinite(Date.parse(text)) ? Date.parse(text) : null);
const positive = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0;
const wholeUp = (value, least) => Number.isSafeInteger(value) && value >= least;
const micros = (usd) => Math.floor(usd * 1e6 + 1e-6);

// The highest input price applies to every input token, so a cached or written token can never cost more than was reserved.
function createBound(rates) {
  const input = Math.max(rates.input_usd_per_million_tokens, rates.cache_write_usd_per_million_tokens);
  const output = rates.output_usd_per_million_tokens;
  const count = (value) => (Number.isSafeInteger(value) && value >= 0 ? value : null);
  return {
    // Whole micro-dollars, rounded up. Null means no safe bound, so nothing may be sent.
    reserve(bytes, maxOutput) {
      if (!wholeUp(bytes, 1) || !wholeUp(maxOutput, 1) || !positive(input) || !positive(output)) return null;
      const tokens = bytes + FRAMING_TOKENS;
      return tokens >= LONG_CONTEXT_TOKENS ? null : Math.ceil(tokens * input + maxOutput * output);
    },
    // The charge from reported usage. Null when the report is missing or does not add up.
    settle(usage) {
      const read = count(usage?.prompt_tokens);
      const written = count(usage?.completion_tokens);
      if (!read || written == null || (usage.total_tokens != null && usage.total_tokens !== read + written)) return null;
      const reasoning = usage.completion_tokens_details?.reasoning_tokens;
      if (reasoning != null && !(count(reasoning) != null && reasoning <= written)) return null;
      return Math.ceil(read * input + written * output);
    },
  };
}

const LIMIT_FIELDS = Object.freeze({
  hard_total_usd: positive, hard_per_decision_usd: positive, hard_total_attempts: (value) => wholeUp(value, 1), max_total_retries: (value) => wholeUp(value, 0),
  attempt_timeout_ms: (value) => wholeUp(value, 1000), gate_average_usd_per_primary_case: positive, gate_p95_decision_ms: (value) => wholeUp(value, 1),
});

// `plan` is what will run. `now` is a time in milliseconds. Returns every reason to refuse. An empty list is needed to spend.
function checkAuthorization(terms, { settings, method_sha256: method, input_list_sha256: inputs, run_manifest_sha256: manifest, purpose, plan, now }) {
  const found = [];
  if (!terms || typeof terms !== 'object') return ['no approval was given'];
  const need = (ok, text) => { if (!ok) found.push(text); };
  need(typeof terms.approved_by === 'string' && terms.approved_by.trim().length > 1, 'no owner is named');
  const from = day(terms.approved_on);
  const until = day(terms.expires_on);
  need(from != null && from <= now, 'the approval date is missing or in the future');
  need(until != null && until + DAY > now, 'the approval has expired or has no end date');
  need(from != null && until != null && until >= from && until - from <= 31 * DAY, 'the approval must cover at most 31 days');
  need(Array.isArray(terms.purposes) && terms.purposes.includes(purpose), `the approval does not cover ${purpose}`);
  for (const [name, value] of [['provider', settings.provider], ['endpoint', settings.endpoint], ['model', settings.model]]) need(terms[name] === value, `the approved ${name} is not the frozen ${name}`);
  need(HEX.test(terms.method_sha256 || '') && terms.method_sha256 === method, 'the approval is for another version of the method');
  need(HEX.test(terms.input_list_sha256 || '') && terms.input_list_sha256 === inputs, 'the approval is for another input list');
  need(Array.isArray(terms.run_manifest_sha256) && terms.run_manifest_sha256.includes(manifest), 'the approval does not name this run manifest');
  need(terms.data_boundary === 'synthetic cases only', 'the data boundary must be "synthetic cases only"');
  need(terms.independent_review?.verdict === 'approved to run' && terms.independent_review?.method_sha256 === method && Boolean(terms.independent_review?.reviewer), 'no independent reviewer has approved this version for a run');
  const rates = terms.rates || {};
  for (const name of ['input_usd_per_million_tokens', 'cache_write_usd_per_million_tokens', 'output_usd_per_million_tokens']) need(positive(rates[name]), `the rate ${name} is missing or not a positive number`);
  const checked = day(rates.verified_on);
  need(checked != null && checked <= now && now - checked < (RATE_MAX_AGE_DAYS + 1) * DAY, `the rates were not verified in the last ${RATE_MAX_AGE_DAYS} days`);
  need(Boolean(rates.source) && Boolean(rates.verified_by), 'the rates have no source or no name');
  need(rates.model === settings.model, 'the rates are for another model');
  need(rates.output_limit_includes_reasoning === true && rates.token_is_at_least_one_byte === true, 'nobody has confirmed the two facts that the cost bound depends on');
  // Our own record can only stop our own calls. A hard ceiling has to be set at the provider.
  need(terms.external_ceiling?.kind && positive(terms.external_ceiling?.usd) && terms.external_ceiling.usd <= (terms.limits?.hard_total_usd ?? 0) + 1e-9 && terms.external_ceiling?.confirmed_by, 'no spending ceiling at the provider is confirmed, or it is above the total limit');
  const limits = terms.limits || {};
  for (const name of Object.keys(limits)) need(name in LIMIT_FIELDS, `unknown limit ${name}`);
  for (const [name, test] of Object.entries(LIMIT_FIELDS)) need(test(limits[name]), `the limit ${name} is missing or has the wrong type`);
  need(settings.attempt_timeout_ms === limits.attempt_timeout_ms, 'the approved timeout is not the frozen timeout');
  if (found.length) return found;
  return planFits(plan, limits, createBound(rates), settings).problems;
}

// Proves that every planned call can finish at its worst price. `plan.decisions` lists the request size of each decision that may call a model.
function planFits(plan, limits, bound, settings) {
  const problems = [];
  const worst = plan.decisions.map((row) => ({ ...row, micros: bound.reserve(row.bytes, settings.max_tokens) }));
  if (worst.some((row) => row.micros == null)) return { problems: ['a request has no safe cost bound'], attempts: null, micros: null };
  const perDecision = 1 + settings.max_retries;
  const full = worst.length * settings.max_retries;
  // A smaller number of retries is allowed only if it was approved beforehand. When they are used up, a failed call falls back and stays in the count.
  const retries = Math.min(full, limits.max_total_retries);
  const byPrice = worst.map((row) => row.micros).sort((a, b) => b - a);
  let extra = 0;
  for (let index = 0, left = retries; left > 0; index += 1) { const take = Math.min(left, settings.max_retries); extra += take * byPrice[index]; left -= take; }
  const earlier = plan.earlier || { attempts: 0, micros: 0 };
  const attempts = earlier.attempts + worst.length + retries;
  const total = earlier.micros + byPrice.reduce((sum, value) => sum + value, 0) + extra;
  if (attempts > limits.hard_total_attempts) problems.push(`the plan may need ${attempts} attempts and ${limits.hard_total_attempts} are approved`);
  if (total > micros(limits.hard_total_usd)) problems.push(`the plan may cost $${(total / 1e6).toFixed(2)} and $${limits.hard_total_usd.toFixed(2)} is approved`);
  if (byPrice.length && byPrice[0] * perDecision > micros(limits.hard_per_decision_usd)) problems.push(`one decision may cost $${(byPrice[0] * perDecision / 1e6).toFixed(4)} and $${limits.hard_per_decision_usd} is approved`);
  return { problems, attempts, micros: total, retries, full_retries: full };
}

const ledgerLimits = (limits) => ({ total_micros: micros(limits.hard_total_usd), per_decision_micros: micros(limits.hard_per_decision_usd), attempts: limits.hard_total_attempts, retries: limits.max_total_retries });

module.exports = { FRAMING_TOKENS, RATE_MAX_AGE_DAYS, LIMIT_FIELDS, createBound, checkAuthorization, planFits, ledgerLimits, sha };
