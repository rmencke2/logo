'use strict';

const crypto = require('crypto');

const names = (stack) => (stack || []).map((item) => (typeof item === 'string' ? item : item.name));
const word = (value) => typeof value === 'string' && value.trim() !== '';

// Who the work is for, from the trusted profile. Company facts can match by chance, so they never identify a customer.
function bindingOf(facts) {
  const customer = facts.customer_id ?? facts.id;
  const { id, version } = facts.assessment || {};
  return word(customer) && word(id) && Number.isInteger(version) && version > 0 ? { customer_id: customer, assessment_id: id, assessment_version: version } : null;
}

// One fingerprint for one customer, assessment version, and workflow. Works on a profile and on the facts saved in a report.
// Without trusted ids the result is marked unbound, and nothing unbound can be combined.
function subjectOf(facts, workflowId) {
  const workflow = (facts.workflows || []).find((item) => item.id === workflowId);
  if (!workflow) throw new Error(`No workflow named ${workflowId}`);
  const binding = bindingOf(facts);
  const key = [
    binding && [binding.customer_id, binding.assessment_id, binding.assessment_version],
    facts.company_name, facts.region || null, facts.residency_required || null, facts.budget_monthly_usd ?? null, names(facts.stack), facts.forbidden || [],
    ['id', 'statement', 'people', 'hours_per_week', 'hourly_rate_usd', 'volume'].map((name) => workflow[name] ?? null), Boolean(workflow.hours_are_total),
  ];
  return `${binding ? '' : 'unbound-'}${crypto.createHash('sha256').update(JSON.stringify(key)).digest('hex').slice(0, 24)}`;
}

// Records made for different customers, assessments, or workflows must never be combined, however similar they look.
function assertSameSubject(expected, records) {
  if (/^unbound/.test(expected || 'unbound')) throw new Error('The profile has no trusted customer and assessment id, so no records can be combined');
  for (const [name, record] of Object.entries(records)) {
    if (!record || record.subject !== expected) throw new Error(`The ${name} record was not made for this customer and workflow`);
  }
}

// Says why a row does not belong to this customer, assessment, and version. The ids must be present and identical.
function ownerProblem(row, binding) {
  if (!binding) return 'the profile has no trusted customer and assessment id';
  const wrong = Object.keys(binding).find((key) => row?.[key] !== binding[key]);
  return wrong ? `${wrong.replace(/_/g, ' ')} ${row?.[wrong] == null ? 'is missing' : 'does not match'}` : null;
}

// For the one place where a customer's own rows enter. It never relabels a row that already names an owner.
function bindRecords(profile, rows) {
  const binding = bindingOf(profile);
  if (!binding) throw new Error('The profile has no trusted customer and assessment id');
  return (rows || []).map((row) => {
    if (Object.keys(binding).some((key) => row[key] != null && row[key] !== binding[key])) throw new Error('Records refused: a row already belongs to another customer or assessment');
    return { ...row, ...binding };
  });
}

module.exports = { bindingOf, subjectOf, assertSameSubject, ownerProblem, bindRecords };
