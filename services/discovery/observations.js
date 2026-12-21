'use strict';

const STAGES = Object.freeze(['find', 'make', 'check', 'fix', 'coordinate']);
const SHARES = Object.freeze([...STAGES.map((stage) => `time_share.${stage}`), 'avoidable_share', 'exception_time_share', 'repeat_share']);
const BASES = Object.freeze(['measured', 'stated']);

// An observation is a number someone recorded. It needs a source and a sample, or it is refused.
function readObservations(rows, workflowId) {
  const errors = [];
  const seen = new Map();
  for (const [index, row] of (rows || []).entries()) {
    const where = `observation ${index + 1}`;
    if (row.workflow_id !== workflowId) errors.push(`${where} belongs to ${row.workflow_id || 'no workflow'}`);
    if (!SHARES.includes(row.metric)) errors.push(`${where} has an unknown metric`);
    if (typeof row.value !== 'number' || !(row.value >= 0 && row.value <= 1)) errors.push(`${where} is not a share between 0 and 1`);
    if (!BASES.includes(row.basis)) errors.push(`${where} does not say if it was measured or stated`);
    if (row.basis === 'measured' && !(Number.isInteger(row.sample) && row.sample > 0)) errors.push(`${where} has no sample size`);
    if (!String(row.source || '').trim()) errors.push(`${where} has no source`);
    if (seen.has(row.metric)) errors.push(`${where} repeats ${row.metric}`);
    seen.set(row.metric, row);
  }
  const total = STAGES.reduce((sum, stage) => sum + (seen.get(`time_share.${stage}`)?.value || 0), 0);
  if (total > 1.005) errors.push('the time shares add up to more than the whole');
  if (errors.length) throw new Error(`Observations refused: ${errors.join('; ')}.`);
  return seen;
}

// 95% sampling error for a share. Time shares are treated the same way, which is a rule of thumb.
// A figure somebody only stated could easily be off by a quarter.
const samplingError = (value, sample) => (sample ? 1.96 * Math.sqrt(Math.max(value * (1 - value), 0.01) / sample) : 0.25);

module.exports = { STAGES, readObservations, samplingError };
