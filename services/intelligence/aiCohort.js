'use strict';

const fs = require('fs');
const path = require('path');
const { validateClaim } = require('./schema');
const { excerptSupported, amountInText } = require('./evidence');
const { evaluateClaimFreshness } = require('./freshness');

const DATA = path.join(__dirname, '..', '..', 'data', 'intelligence');
const COHORT_FILE = path.join(DATA, 'ai-cohort.json');
const SYSTEMS_FILE = path.join(DATA, 'status-systems.json');

function load(file) {
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const errors = validateEvidence(data);
  if (errors.length) throw new Error(`${path.basename(file)}: ${errors.join(' ')}`);
  return data;
}

function referencedClaims(data) {
  const planRefs = (data.plans || []).flatMap((plan) => [
    ...plan.prices, ...plan.capability, ...plan.plan_claims, ...plan.data, ...plan.permissions, ...(plan.seats.claims || []),
    ...Object.values(plan.residency).flatMap((row) => row.claims),
  ].map((id) => [plan.id, id]));
  const systemRefs = (data.systems || []).flatMap((system) => [
    ...system.lookup_claims, ...system.later_claims, system.not_a_status_claim, ...system.wording.map((row) => row.claim),
  ].map((id) => [system.id, id]));
  return [...planRefs, ...systemRefs];
}

// Every claim must quote its source. The stored passage is what the quote is checked against.
function validateEvidence(data) {
  const errors = [];
  const sources = new Map(data.sources.map((source) => [source.id, source]));
  const ids = new Set();
  for (const claim of data.claims) {
    if (ids.has(claim.id)) errors.push(`${claim.id}: duplicate claim id.`);
    ids.add(claim.id);
    errors.push(...validateClaim(claim).map((message) => `${claim.id}: ${message}`));
    const source = sources.get(claim.source_id);
    if (!source || source.url !== claim.source_url) errors.push(`${claim.id}: source is missing or does not match.`);
    else if (!source.passages.some((passage) => excerptSupported(claim.excerpt, passage))) errors.push(`${claim.id}: excerpt is not in the stored passage.`);
    if (claim.amount != null && !amountInText(claim.amount, claim.excerpt)) errors.push(`${claim.id}: price is not in the excerpt.`);
  }
  for (const [owner, id] of referencedClaims(data)) {
    if (!ids.has(id)) errors.push(`${owner}: unknown claim ${id}.`);
  }
  return errors;
}

function claimIndex(data, now = Date.now()) {
  return new Map(data.claims.map((claim) => [claim.id, { ...claim, stale: evaluateClaimFreshness(claim, now).stale }]));
}

function planSetup(cohort, plan) {
  return Array.isArray(plan.setup) ? plan.setup : planSetup(cohort, cohort.plans.find((item) => item.id === plan.setup));
}

const loadCohort = (file = COHORT_FILE) => load(file);
const loadStatusSystems = (file = SYSTEMS_FILE) => load(file);

module.exports = { loadCohort, loadStatusSystems, validateEvidence, claimIndex, planSetup };
