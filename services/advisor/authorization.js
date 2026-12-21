'use strict';

// What must be signed before a model can be called, and the arithmetic that proves the whole plan fits.
//   approval            by the owner: this method, these inputs and manifests, these people, these limits, this cost basis
//   independent_review  by the independent reviewer, for the same method and manifests
//   cost_basis          by the billing verifier: prices, and evidence for every assumption that the cost bound needs
//   external_balance    by the billing verifier, less than an hour old: what is left under the hard limit at the provider
const { envelopeSha, sha } = require('./trust');

const DAY = 86400000;
const RATE_MAX_AGE_DAYS = 7;
const BALANCE_MAX_AGE_MS = 3600000;
// One token is taken to cover at least one byte. The allowance covers what the provider adds and we cannot see. Neither is known here. Without signed evidence for both, nothing may be sent.
const FRAMING_TOKENS = 2000;
const LONG_CONTEXT_TOKENS = 272000;
const HEX = /^[0-9a-f]{64}$/;
const day = (text) => (/^\d{4}-\d{2}-\d{2}$/.test(text || '') && Number.isFinite(Date.parse(text)) ? Date.parse(text) : null);
const positive = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0;
const wholeUp = (value, least) => Number.isSafeInteger(value) && value >= least;
const filled = (value) => typeof value === 'string' && value.trim().length > 2;
const micros = (usd) => Math.floor(usd * 1e6 + 1e-6);
const dollars = (value) => `$${(value / 1e6).toFixed(2)}`;

// The highest input price applies to every input token, so a cached or written token can never cost more than was reserved.
function createBound(rates) {
  const input = Math.max(rates.input_usd_per_million_tokens, rates.cache_write_usd_per_million_tokens);
  const output = rates.output_usd_per_million_tokens;
  const longFrom = Math.min(LONG_CONTEXT_TOKENS, rates.long_context_from_tokens ?? LONG_CONTEXT_TOKENS);
  const count = (value) => (Number.isSafeInteger(value) && value >= 0 ? value : null);
  return {
    // Whole micro-dollars, rounded up. Null means no safe bound, so nothing may be sent.
    reserve(bytes, maxOutput) {
      if (!wholeUp(bytes, 1) || !wholeUp(maxOutput, 1) || !positive(input) || !positive(output)) return null;
      const tokens = bytes + FRAMING_TOKENS;
      return tokens >= longFrom ? null : Math.ceil(tokens * input + maxOutput * output);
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

// What we may use in total under the limit at the provider, and how much of it the provider already counts as ours.
// What others used, and the most that they may still use, is taken off first. Our own use is compared later with our own record, so it is never counted twice.
function externalRoom(row) {
  const amounts = [row.limit_micros, row.used_micros, row.ours_micros, row.others_may_spend_micros];
  if (amounts.some((value) => !wholeUp(value, 0)) || row.ours_micros > row.used_micros) return { problem: 'the balance at the provider is not complete' };
  if (row.hard_stop !== true || !filled(row.hard_stop_evidence)) return { problem: 'there is no evidence that the provider stops at its limit' };
  if (row.scope_kind === 'dedicated' ? row.ours_micros !== row.used_micros || row.others_may_spend_micros !== 0 : row.scope_kind !== 'shared') return { problem: 'the balance does not say correctly who else can spend from it' };
  return { external: { ceiling_micros: Math.max(0, row.limit_micros - (row.used_micros - row.ours_micros) - row.others_may_spend_micros), ours_micros: row.ours_micros } };
}

// `docs` holds the four signed statements. Returns every reason to refuse. An empty list is needed to spend. Without a `plan`, only the papers are checked.
function checkAuthorization(docs, { trust, settings, method_sha256: method, input_list_sha256: inputs, run_manifest_sha256: manifest, purpose, people = {}, plan, now }) {
  const found = [];
  const need = (ok, text) => { if (!ok) found.push(text); };
  if (!docs || typeof docs !== 'object') return { problems: ['no approval was given'] };
  if (!trust) return { problems: ['Trust is BLOCKED: there is no list of trusted people'] };
  const read = (name, type, role) => { try { return trust.verify(docs[name], { type, role, now }); } catch (error) { found.push(error.message); return null; } };
  const terms = read('approval', 'run_approval', 'owner');
  const review = read('independent_review', 'independent_review', 'independent_reviewer');
  const cost = read('cost_basis', 'cost_basis', 'billing_verifier');
  const balance = read('external_balance', 'external_balance', 'billing_verifier');
  if (!terms || !review || !cost || !balance) return { problems: found };

  const from = day(terms.approved_on);
  const until = day(terms.expires_on);
  need(from != null && from <= now, 'the approval date is missing or in the future');
  need(until != null && until + DAY > now, 'the approval has expired or has no end date');
  need(from != null && until != null && until >= from && until - from <= 31 * DAY, 'the approval must cover at most 31 days');
  need(Array.isArray(terms.purposes) && terms.purposes.includes(purpose), `the approval does not cover ${purpose}`);
  for (const [name, value] of [['provider', settings.provider], ['endpoint', settings.endpoint], ['model', settings.model]]) { need(terms[name] === value, `the approved ${name} is not the frozen ${name}`); need(cost[name] === value, `the cost basis is for another ${name}`); }
  need(HEX.test(terms.method_sha256 || '') && terms.method_sha256 === method, 'the approval is for another version of the method');
  need(HEX.test(terms.input_list_sha256 || '') && terms.input_list_sha256 === inputs, 'the approval is for another input list');
  need(Array.isArray(terms.run_manifest_sha256) && terms.run_manifest_sha256.includes(manifest), 'the approval does not name this run manifest');
  need(terms.data_boundary === 'synthetic cases only', 'the data boundary must be "synthetic cases only"');
  need(review.verdict === 'approved to run' && review.method_sha256 === method && Array.isArray(review.run_manifest_sha256) && review.run_manifest_sha256.includes(manifest), 'no independent reviewer has approved this version and this manifest for a run');
  // The same people in the approval and in the manifest, each trusted for exactly that part.
  for (const [role, id] of Object.entries(people)) { need(terms.people?.[role] === id, `the approval names another ${role}`); need(trust.holds(id, role), `${id} is not trusted as ${role}`); }

  for (const name of ['input_usd_per_million_tokens', 'cache_write_usd_per_million_tokens', 'output_usd_per_million_tokens']) need(positive(cost[name]), `the rate ${name} is missing or not a positive number`);
  need(now - Date.parse(cost.signed_at) < RATE_MAX_AGE_DAYS * DAY, `the rates were not verified in the last ${RATE_MAX_AGE_DAYS} days`);
  need(terms.cost_basis_sha256 === envelopeSha(docs.cost_basis), 'the prices are not the ones that the owner approved');
  need(filled(cost.pricing_tier) && wholeUp(cost.long_context_from_tokens, 1), 'the price tier, or the size at which it changes, is unknown');
  need(cost.token_is_at_least_one_byte === true && cost.output_limit_includes_reasoning === true && wholeUp(cost.framing_tokens_max, 0) && cost.framing_tokens_max <= FRAMING_TOKENS, 'nobody has confirmed the facts that the cost bound depends on');
  for (const name of ['rates', 'tokenizer', 'framing', 'output', 'tier']) need(filled(cost.sources?.[name]), `there is no source for ${name}`);

  const limits = terms.limits || {};
  for (const name of Object.keys(limits)) need(name in LIMIT_FIELDS, `unknown limit ${name}`);
  for (const [name, test] of Object.entries(LIMIT_FIELDS)) need(test(limits[name]), `the limit ${name} is missing or has the wrong type`);
  need(settings.attempt_timeout_ms === limits.attempt_timeout_ms, 'the approved timeout is not the frozen timeout');

  // Our own record can only stop our own calls. A hard limit has to be set at the provider, and someone other than the owner has to have looked at it.
  const scope = terms.external_scope || {};
  need(filled(scope.id) && positive(scope.usd) && balance.scope_id === scope.id && balance.scope_kind === scope.kind && balance.provider === settings.provider && balance.limit_micros === micros(scope.usd ?? 0), 'the limit at the provider is not the one that the owner approved');
  need(scope.kind !== 'dedicated' || micros(scope.usd ?? 0) <= micros(limits.hard_total_usd ?? 0), 'the limit at the provider is above the total limit');
  const age = now - Date.parse(balance.signed_at);
  need(age < BALANCE_MAX_AGE_MS, 'the balance at the provider is too old');
  const room = externalRoom(balance);
  if (room.problem) found.push(room.problem);
  if (found.length || !plan) return { problems: found, terms, rates: cost, external: room.external };
  const fit = planFits({ ...plan, external: room.external }, limits, createBound(cost), settings);
  return { problems: fit.problems, terms, rates: cost, external: room.external, fit };
}

// Proves that every decision that is still open can finish at its worst price. `plan.decisions` lists the request size of each one.
// `plan.earlier` is what the ledger already holds: attempts, retries, and committed money. Money for unknown and open calls is in it at the full reservation.
// `plan.external` is the room at the provider. Without it, only our own limits are checked, which is enough for a planning table and never for a run.
function planFits(plan, limits, bound, settings) {
  const problems = [];
  const prices = plan.decisions.map((row) => bound.reserve(row.bytes, settings.max_tokens));
  if (prices.some((value) => value == null)) return { problems: ['a request has no safe cost bound'], attempts: null, micros: null };
  prices.sort((a, b) => b - a);
  const { attempts: used = 0, retries: retried = 0, micros: committed = 0 } = plan.earlier || {};
  // A decision may be retried as often as the settings allow, and only while approved retries are left. When they are used up, a failed call falls back and stays in the count.
  const pool = Math.max(0, limits.max_total_retries - retried);
  const each = Math.min(settings.max_retries, pool);
  const full = prices.length * settings.max_retries;
  const retries = Math.min(full, pool);
  // The most expensive decisions are assumed to need the retries.
  let extra = 0;
  for (let index = 0, left = retries; left > 0; index += 1) { const take = Math.min(left, each); extra += take * prices[index]; left -= take; }
  const attempts = used + prices.length + retries;
  const rest = prices.reduce((sum, value) => sum + value, 0) + extra;
  const total = committed + rest;
  if (attempts > limits.hard_total_attempts) problems.push(`the plan may need ${attempts} attempts and ${limits.hard_total_attempts} are approved`);
  if (total > micros(limits.hard_total_usd)) problems.push(`the plan may cost ${dollars(total)} and $${limits.hard_total_usd.toFixed(2)} is approved`);
  if (prices.length && prices[0] * (1 + each) > micros(limits.hard_per_decision_usd)) problems.push(`one decision may cost $${(prices[0] * (1 + each) / 1e6).toFixed(4)} and $${limits.hard_per_decision_usd} is approved`);
  if (plan.external) {
    const { ceiling_micros: ceiling, ours_micros: ours } = plan.external;
    if (ours > committed) problems.push(`the provider counts ${dollars(ours)} as ours and our record shows ${dollars(committed)}`);
    const left = Math.max(0, ceiling - Math.max(committed, ours));
    if (rest > left) problems.push(`the rest of the plan may cost ${dollars(rest)} and ${dollars(left)} is left at the provider`);
  }
  return { problems, attempts, micros: total, rest_micros: rest, retries, full_retries: full };
}

// Checks everything again before each attempt. `read` returns the four statements as they are now. The approval itself may not change during a run.
function createAuthorizer({ read, context, now = Date.now }) {
  const first = envelopeSha(read().approval);
  return function authorize() {
    let docs;
    try { docs = read(); } catch { return { ok: false, reason: 'the approval cannot be read' }; }
    const { problems, external } = checkAuthorization(docs, { ...context, plan: null, now: now() });
    // The money itself is checked in the ledger, under its lock.
    if (envelopeSha(docs.approval) !== first) problems.push('the approval changed during the run');
    return problems.length ? { ok: false, reason: problems.join('; ') } : { ok: true, external };
  };
}

const ledgerLimits = (limits) => ({ total_micros: micros(limits.hard_total_usd), per_decision_micros: micros(limits.hard_per_decision_usd), attempts: limits.hard_total_attempts, retries: limits.max_total_retries });

module.exports = { FRAMING_TOKENS, RATE_MAX_AGE_DAYS, BALANCE_MAX_AGE_MS, LIMIT_FIELDS, createBound, checkAuthorization, createAuthorizer, externalRoom, planFits, ledgerLimits, sha };
