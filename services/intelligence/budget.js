'use strict';

const fs = require('fs');
const path = require('path');
const { storeDir, withLock } = require('./store');

const DEFAULT_LIMITS = Object.freeze({
  per_job_usd: 0.5,
  per_assessment_usd: 1.5,
  aggregate_usd: 5,
  per_product_usd: 0.5,
});

function budgetPath(options = {}) {
  return path.join(options.adaptiveDir || path.join(storeDir(options), 'adaptive'), 'budget.json');
}

function emptyLedger() {
  return {
    schema_version: 1,
    updated_at: null,
    limits: { ...DEFAULT_LIMITS },
    totals: {
      local_jobs: 0,
      hosted_jobs: 0,
      retrieval_requests: 0,
      model_tokens_in: 0,
      model_tokens_out: 0,
      model_cost_usd: 0,
      retry_cost_usd: 0,
      repair_cost_usd: 0,
      refresh_cost_usd: 0,
      cache_hits: 0,
      duplicate_jobs_avoided: 0,
    },
    by_product: {},
    by_level: { 1: 0, 2: 0, 3: 0, 4: 0 },
    by_assessment: {},
    events: [],
  };
}

function readLedger(options = {}) {
  const file = budgetPath(options);
  if (!fs.existsSync(file)) return emptyLedger();
  return { ...emptyLedger(), ...JSON.parse(fs.readFileSync(file, 'utf8')) };
}

function writeLedger(ledger, options = {}) {
  const file = budgetPath(options);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const next = { ...ledger, updated_at: new Date().toISOString() };
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2));
  fs.renameSync(tmp, file);
  return next;
}

function money(value) {
  return Math.round(Number(value || 0) * 10000) / 10000;
}

function remaining(ledger, limits) {
  return {
    aggregate_usd: money((limits.aggregate_usd || 0) - (ledger.totals.model_cost_usd || 0)),
  };
}

function assertBudget(ledger, charge, context = {}) {
  const limits = { ...DEFAULT_LIMITS, ...(ledger.limits || {}), ...(context.limits || {}) };
  const amount = money(charge.model_cost_usd);
  if (amount > limits.per_job_usd) {
    const error = new Error('Job cost exceeds the per-job ceiling.');
    error.code = 'budget_job_ceiling';
    throw error;
  }
  if ((ledger.totals.model_cost_usd || 0) + amount > limits.aggregate_usd) {
    const error = new Error('Aggregate intelligence budget ceiling reached.');
    error.code = 'budget_aggregate_ceiling';
    throw error;
  }
  const product = charge.slug || context.slug;
  if (product) {
    const spent = ledger.by_product[product]?.model_cost_usd || 0;
    if (spent + amount > limits.per_product_usd) {
      const error = new Error('Product intelligence budget ceiling reached.');
      error.code = 'budget_product_ceiling';
      throw error;
    }
  }
  const assessmentId = charge.assessment_id || context.assessment_id;
  if (assessmentId) {
    const spent = ledger.by_assessment[assessmentId]?.model_cost_usd || 0;
    if (spent + amount > limits.per_assessment_usd) {
      const error = new Error('Assessment intelligence budget ceiling reached.');
      error.code = 'budget_assessment_ceiling';
      throw error;
    }
  }
  return limits;
}

function recordCharge(charge, options = {}) {
  return withLock(options, () => {
    const ledger = readLedger(options);
    const amount = money(charge.model_cost_usd);
    if (options.enforce !== false && amount > 0) assertBudget(ledger, charge, options);
    ledger.totals.retrieval_requests += Number(charge.retrieval_requests || 0);
    ledger.totals.model_tokens_in += Number(charge.input_tokens || 0);
    ledger.totals.model_tokens_out += Number(charge.output_tokens || 0);
    ledger.totals.model_cost_usd = money((ledger.totals.model_cost_usd || 0) + amount);
    if (charge.hosted) ledger.totals.hosted_jobs += 1;
    else ledger.totals.local_jobs += 1;
    if (charge.retry) ledger.totals.retry_cost_usd = money(ledger.totals.retry_cost_usd + amount);
    if (charge.repair) ledger.totals.repair_cost_usd = money(ledger.totals.repair_cost_usd + amount);
    if (charge.refresh) ledger.totals.refresh_cost_usd = money(ledger.totals.refresh_cost_usd + amount);
    if (charge.cache_hit) ledger.totals.cache_hits += 1;
    if (charge.duplicate_avoided) ledger.totals.duplicate_jobs_avoided += 1;
    if (charge.slug) {
      const current = ledger.by_product[charge.slug] || { model_cost_usd: 0, jobs: 0, retrieval_requests: 0 };
      current.model_cost_usd = money(current.model_cost_usd + amount);
      current.jobs += 1;
      current.retrieval_requests += Number(charge.retrieval_requests || 0);
      ledger.by_product[charge.slug] = current;
    }
    if (charge.depth_level) {
      const key = String(charge.depth_level);
      ledger.by_level[key] = money((ledger.by_level[key] || 0) + amount);
    }
    if (charge.assessment_id) {
      const current = ledger.by_assessment[charge.assessment_id] || { model_cost_usd: 0, jobs: 0 };
      current.model_cost_usd = money(current.model_cost_usd + amount);
      current.jobs += 1;
      ledger.by_assessment[charge.assessment_id] = current;
    }
    ledger.events.push({
      at: new Date().toISOString(),
      slug: charge.slug || null,
      depth_level: charge.depth_level || null,
      hosted: Boolean(charge.hosted),
      model_cost_usd: amount,
      cache_hit: Boolean(charge.cache_hit),
      duplicate_avoided: Boolean(charge.duplicate_avoided),
      reason: charge.reason || null,
    });
    return writeLedger(ledger, options);
  });
}

function projectCatalogCost(measuredPerProductUsd, counts = [100, 500, 1000, 10000]) {
  return counts.map((count) => ({
    products: count,
    projected_model_usd: money(measuredPerProductUsd * count),
    measured: false,
    note: 'Projection from a measured per-product average. This is not a catalog run.',
  }));
}

module.exports = {
  DEFAULT_LIMITS,
  budgetPath,
  emptyLedger,
  readLedger,
  writeLedger,
  assertBudget,
  recordCharge,
  remaining,
  projectCatalogCost,
};
