'use strict';

const fs = require('fs');
const path = require('path');
const { validateClaim } = require('./schema');
const { excerptSupported, amountInText } = require('./evidence');
const { offerProblem, statesDate, seatBounds } = require('./offers');
const { evaluateClaimFreshness } = require('./freshness');

const DATA = path.join(__dirname, '..', '..', 'data', 'intelligence');
const COHORT_FILE = path.join(DATA, 'ai-cohort.json');
const SYSTEMS_FILE = path.join(DATA, 'status-systems.json');

// What a plan must prove. An empty or misplaced group is a gap, never a pass.
const REQUIRED_GROUPS = Object.freeze({
  capability: { field: 'capability', dimension: 'capability', topics: ['drafting'], kinds: ['capability'], label: 'that the product drafts text' },
  plan: { field: 'plan_claims', dimension: 'plan', topics: ['inclusion', 'seats'], kinds: ['segment', 'limitation'], label: 'what the plan includes' },
  data: { field: 'data', dimension: 'data', topics: ['training'], kinds: ['security', 'limitation'], label: 'whether prompts are used for training' },
  permissions: { field: 'permissions', dimension: 'permissions', topics: ['isolation'], kinds: ['permission', 'implementation', 'limitation'], label: 'that access to other apps can be turned off' },
});

const RESIDENCY_REQUIREMENTS = Object.freeze([
  { id: 'geography', label: 'The region means only the required countries' },
  { id: 'storage', label: 'Storage at rest' },
  { id: 'processing', label: 'Processing' },
  { id: 'logs', label: 'Logs and cached content' },
  { id: 'backups', label: 'Backups' },
  { id: 'subprocessors', label: 'Subprocessors' },
  { id: 'external', label: 'Web search and connected services' },
]);
const RESIDENCY_STATUS = Object.freeze(['documented', 'not_covered', 'unresolved', 'conflict']);

// A quotation can be on the page and still say nothing about the claim. It must at least name the subject.
const TOPIC_TERMS = Object.freeze({
  drafting: /draft|respon|write|compos/i,
  seats: /seat|member|user|employee/i,
  inclusion: /includ|purchase|customers can/i,
  training: /train/i,
  retention: /retention|delet|history/i,
  agreement: /addendum|agreement/i,
  geography: /region|location|countries|europe/i,
  storage: /stor|region|boundary/i,
  processing: /process|rout|traffic|inference/i,
  logs: /\blogs?\b|cached|pseudonymi[sz]ed/i,
  backups: /backup|replica/i,
  subprocessors: /subprocessor|processed by|access to customer data/i,
  external: /search|plugin|third-party/i,
  isolation: /app|connector/i,
});

const productOf = (plan) => plan.id.split('/')[0];
const appliesTo = (claim, plan) => claim.subject_id === plan.id || claim.subject_id === productOf(plan);

function load(file) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const errors = validateEvidence(data);
  if (errors.length) throw new Error(`${path.basename(file)}: ${errors.join(' ')}`);
  return data;
}

// Judges one required group. `claims` may or may not carry freshness.
function checkGroup(plan, name, claims) {
  const rule = REQUIRED_GROUPS[name];
  const ids = Array.isArray(plan[rule.field]) ? plan[rule.field] : [];
  const issues = [];
  const usable = [];
  let stale = false;
  for (const id of ids) {
    const claim = claims.get(id);
    if (!claim) issues.push(`unknown claim ${id}`);
    else if (!appliesTo(claim, plan)) issues.push(`${id} is about ${claim.subject_id}`);
    else if (claim.dimension !== rule.dimension || !rule.kinds.includes(claim.kind)) issues.push(`${id} is not ${rule.dimension} evidence`);
    else if (claim.stale) stale = true;
    else usable.push(id);
  }
  const proven = usable.some((id) => rule.topics.includes(claims.get(id).topic));
  const gap = plan.gaps?.[name] || null;
  const status = issues.length ? 'invalid' : gap ? 'gap' : proven ? 'documented' : stale ? 'stale' : 'missing';
  const summary = {
    invalid: `The evidence does not fit this plan: ${issues.join('; ')}.`,
    gap,
    stale: `The evidence for ${rule.label} is out of date.`,
    missing: `No retrieved page shows ${rule.label}.`,
    documented: '',
  }[status];
  return { status, claims: usable, summary, issues };
}

function checkPrice(plan, id, claims) {
  const claim = claims.get(id);
  if (!claim) return `unknown claim ${id}`;
  if (claim.subject_id !== plan.id) return `${id} is a price for ${claim.subject_id}`;
  if (claim.dimension !== 'price' || claim.kind !== 'pricing' || claim.topic !== 'amount') return `${id} is not a price`;
  if (!(claim.amount > 0) || !claim.currency) return `${id} has no usable amount or currency`;
  if (!['monthly', 'annual'].includes(claim.billing)) return `${id} has no billing period`;
  if (!claim.price_region) return `${id} does not say which region it applies to`;
  const terms = (claim.terms || []).map((term) => claims.get(term));
  if (terms.some((term) => !term || !appliesTo(term, plan) || term.dimension !== 'price')) return `${id}: its terms are missing or belong to something else`;
  const problem = offerProblem(claim, terms.map((term) => term.excerpt), plan);
  if (problem) return `${id}: ${problem}`;
  if (claim.promotion && !promotionTerms(claim, plan, claims)) return `${id}: no cited term states when the promotion ends`;
  return null;
}

// A promotion counts only when a cited term for this plan gives its last day.
function promotionTerms(claim, plan, claims) {
  const cited = (claim.promotion.claims || []).map((id) => claims.get(id));
  return cited.length > 0 && cited.every((item) => item && appliesTo(item, plan)) && cited.some((item) => statesDate(claim.promotion.valid_until, item.excerpt));
}

// Seat limits must match what the cited pages state. An unstated limit is unknown, not unlimited.
function checkSeats(plan, claims) {
  const seats = plan.seats || {};
  const issues = [];
  const texts = [];
  for (const id of seats.claims || []) {
    const claim = claims.get(id);
    if (!claim) issues.push(`unknown claim ${id}`);
    else if (!appliesTo(claim, plan)) issues.push(`${id} is about ${claim.subject_id}`);
    else if (claim.dimension !== 'plan' || claim.topic !== 'seats') issues.push(`${id} is not about seats`);
    else texts.push(claim.excerpt);
  }
  const bounds = seatBounds(texts.join(' \n '));
  for (const [side, fallback] of [['min', 1], ['max', null]]) {
    const stated = [...new Set(bounds[side])];
    const value = seats[side] ?? fallback;
    if (stated.length > 1) issues.push(`the cited pages give different ${side}imum seat counts: ${stated.join(', ')}`);
    else if (stated.length ? stated[0] !== value : value !== fallback) issues.push(`the ${side}imum of ${value ?? 'none'} is not what the cited pages state`);
  }
  return { status: issues.length ? 'invalid' : bounds.max.length || bounds.min.length ? 'documented' : 'not_documented', issues };
}

function planErrors(plan, claims) {
  const errors = [];
  for (const name of Object.keys(REQUIRED_GROUPS)) {
    const result = checkGroup(plan, name, claims);
    if (['invalid', 'missing'].includes(result.status)) errors.push(`${plan.id}: ${name}: ${result.summary}`);
  }
  const seats = checkSeats(plan, claims);
  if (seats.issues.length) errors.push(`${plan.id}: seats: ${seats.issues.join('; ')}.`);
  for (const id of plan.prices || []) {
    const problem = checkPrice(plan, id, claims);
    if (problem) errors.push(`${plan.id}: price: ${problem}.`);
  }
  for (const [region, row] of Object.entries(plan.residency || {})) {
    for (const [requirement, entry] of Object.entries(row.requirements || {})) {
      const where = `${plan.id}: ${region} ${requirement}`;
      if (!RESIDENCY_REQUIREMENTS.some((item) => item.id === requirement) || !RESIDENCY_STATUS.includes(entry.status)) errors.push(`${where}: unknown requirement or status.`);
      const matching = (entry.claims || []).filter((id) => claims.get(id) && appliesTo(claims.get(id), plan) && claims.get(id).dimension === 'residency' && claims.get(id).topic === requirement);
      if (entry.status !== 'unresolved' && !matching.length) errors.push(`${where}: ${entry.status} needs a claim about ${requirement}.`);
    }
  }
  return errors;
}

function referencedClaims(data) {
  const promotions = data.claims.flatMap((claim) => [...(claim.terms || []), ...(claim.promotion?.claims || [])].map((id) => [claim.id, id]));
  const planRefs = (data.plans || []).flatMap((plan) => [
    ...(plan.quote_claims || []), ...(plan.seats?.claims || []),
    ...(plan.setup || []).flatMap((step) => step.claims || []),
    ...Object.values(plan.residency || {}).flatMap((row) => Object.values(row.requirements || {}).flatMap((entry) => entry.claims || [])),
  ].map((id) => [plan.id, id]));
  const systemRefs = (data.systems || []).flatMap((system) => [
    ...system.lookup.flatMap((step) => step.claims || []), ...system.provenance.flatMap((row) => row.claims), ...system.later_claims, ...[...(system.levers || []), ...(system.cause_evidence || [])].flatMap((row) => row.claims),
    ...(system.record_states?.claims || []), ...system.wording.map((row) => row.claim),
  ].map((id) => [system.id, id]));
  return { planRefs, systemRefs, promotions };
}

// Every claim must quote its source. The stored passage is what the quote is checked against.
function validateEvidence(data) {
  const errors = [];
  const sources = new Map(data.sources.map((source) => [source.id, source]));
  const claims = new Map();
  for (const claim of data.claims) {
    if (claims.has(claim.id)) errors.push(`${claim.id}: duplicate claim id.`);
    claims.set(claim.id, claim);
    errors.push(...validateClaim(claim).map((message) => `${claim.id}: ${message}`));
    const source = sources.get(claim.source_id);
    if (!source || source.url !== claim.source_url) errors.push(`${claim.id}: source is missing or does not match.`);
    else if (!source.passages.some((passage) => excerptSupported(claim.excerpt, passage))) errors.push(`${claim.id}: excerpt is not in the stored passage.`);
    if (claim.amount != null && !amountInText(claim.amount, claim.excerpt)) errors.push(`${claim.id}: price is not in the excerpt.`);
    if (claim.promotion && !amountInText(claim.promotion.amount, claim.excerpt)) errors.push(`${claim.id}: promotional price is not in the excerpt.`);
    if (!claim.topic) errors.push(`${claim.id}: topic is missing.`);
    else if (claim.subject_type === 'assistant' && TOPIC_TERMS[claim.topic] && !TOPIC_TERMS[claim.topic].test(claim.excerpt)) errors.push(`${claim.id}: the excerpt does not mention ${claim.topic}.`);
  }
  // A step either rests on evidence or is marked as the operator's own rule.
  for (const [owner, steps] of [...(data.plans || []).map((plan) => [plan.id, plan.setup]), ...(data.systems || []).map((system) => [system.id, system.lookup])]) {
    for (const step of steps || []) {
      if (!step.claims?.length && !step.policy) errors.push(`${owner}: "${step.text}" has no evidence and is not marked as an operator rule.`);
    }
  }
  for (const system of data.systems || []) {
    for (const row of system.provenance) if (row.status === 'documented' && !row.claims.length) errors.push(`${system.id}: "${row.question}" is documented without a claim.`);
  }
  const { planRefs, systemRefs, promotions } = referencedClaims(data);
  const plans = new Map((data.plans || []).map((plan) => [plan.id, plan]));
  for (const [owner, id] of [...planRefs, ...systemRefs, ...promotions]) {
    if (!claims.has(id)) errors.push(`${owner}: unknown claim ${id}.`);
  }
  for (const [owner, id] of planRefs) {
    if (claims.has(id) && !appliesTo(claims.get(id), plans.get(owner))) errors.push(`${owner}: ${id} is about ${claims.get(id).subject_id}.`);
  }
  for (const [owner, id] of systemRefs) {
    if (claims.has(id) && claims.get(id).subject_id !== owner) errors.push(`${owner}: ${id} is about ${claims.get(id).subject_id}.`);
  }
  for (const plan of plans.values()) errors.push(...planErrors(plan, claims));
  return errors;
}

function claimIndex(data, now = Date.now()) {
  return new Map(data.claims.map((claim) => [claim.id, { ...claim, stale: evaluateClaimFreshness(claim, now).stale }]));
}

const day = (iso) => String(iso || '').slice(0, 10) || 'an unknown date';

// An instruction rests on every claim it names. One expired claim withdraws the instruction.
function currentSteps(steps, claims) {
  return steps.map((step) => {
    if (!step.claims?.length) {
      return step.policy ? { ...step, claims: [], withheld: false }
        : { text: 'Withheld. No evidence supports this step. Check the vendor\'s page before you do it.', claims: [], withheld: true };
    }
    const expired = step.claims.map((id) => claims.get(id)).filter((claim) => !claim || claim.stale);
    if (!expired.length) return { ...step, withheld: false };
    return { text: `Withheld. The evidence for this step is dated ${day(expired[0]?.retrieved_at)} and is out of date. Check the vendor's page before you do it.`, claims: [], withheld: true };
  });
}

// The same system with every expired instruction, wording, and provenance answer withdrawn.
function currentSystem(system, claims) {
  const fresh = (ids) => ids.length > 0 && ids.every((id) => claims.get(id) && !claims.get(id).stale);
  const recordStates = system.record_states && !fresh(system.record_states.claims)
    ? { ...system.record_states, claims: [], stale: true, text: `${system.record_states.text} This list is unverified, because its evidence is out of date. Keep stopping on it.` } : system.record_states;
  const later = system.later_integration && fresh(system.later_claims);
  return {
    ...system,
    lookup: currentSteps(system.lookup, claims),
    provenance: system.provenance.map((row) => (fresh(row.claims) || (!row.claims.length && row.status === 'unresolved') ? row
      : { ...row, status: 'unresolved', finding: 'The evidence is out of date.', action: 'A person checks this on the account. Until then, a person handles the message.', claims: [] })),
    record_states: recordStates,
    wording: system.wording.map((row) => (fresh([row.claim]) ? { ...row, withheld: false }
      : { ...row, action: 'person', wording: 'Withheld. The definition of this status is out of date.', claim: null, withheld: true })),
    levers: (system.levers || []).filter((lever) => fresh(lever.claims)),
    cause_evidence: (system.cause_evidence || []).filter((row) => fresh(row.claims)),
    later_integration: later ? system.later_integration : null,
    later_claims: later ? system.later_claims : [],
  };
}

function staleClaims(claims) {
  return [...claims.values()].filter((claim) => claim.stale).map((claim) => ({ id: claim.id, subject_id: claim.subject_id, dimension: claim.dimension, topic: claim.topic, retrieved_at: claim.retrieved_at }));
}

const loadCohort = (file = COHORT_FILE) => load(file);
const loadStatusSystems = (file = SYSTEMS_FILE) => load(file);

module.exports = {
  REQUIRED_GROUPS, RESIDENCY_REQUIREMENTS, loadCohort, loadStatusSystems, validateEvidence, checkGroup, checkPrice, checkSeats, promotionTerms, appliesTo, claimIndex, currentSteps, currentSystem, staleClaims,
};
