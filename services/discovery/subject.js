'use strict';

const crypto = require('crypto');

const names = (stack) => (stack || []).map((item) => (typeof item === 'string' ? item : item.name));

// One fingerprint for one customer and one workflow. Works on a profile and on the facts saved in a report.
function subjectOf(facts, workflowId) {
  const workflow = (facts.workflows || []).find((item) => item.id === workflowId);
  if (!workflow) throw new Error(`No workflow named ${workflowId}`);
  const key = [
    facts.company_name, facts.region || null, facts.residency_required || null, facts.budget_monthly_usd ?? null, names(facts.stack), facts.forbidden || [],
    ['id', 'statement', 'people', 'hours_per_week', 'hourly_rate_usd', 'volume'].map((name) => workflow[name] ?? null), Boolean(workflow.hours_are_total),
  ];
  return crypto.createHash('sha256').update(JSON.stringify(key)).digest('hex').slice(0, 24);
}

// Records made for different customers or workflows must never be combined, however similar they look.
function assertSameSubject(expected, records) {
  for (const [name, record] of Object.entries(records)) {
    if (!record || record.subject !== expected) throw new Error(`The ${name} record was not made for this customer and workflow`);
  }
}

module.exports = { subjectOf, assertSameSubject };
