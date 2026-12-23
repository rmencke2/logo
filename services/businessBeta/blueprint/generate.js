'use strict';

// Writes the engine draft for a paid Blueprint order, once. Deterministic: the engine runs with an empty configuration, so
// the deterministic provider is used whatever the server's environment says, and no model is called. A failure is recorded
// on the order (without customer text) and never loses the order; the founder can run it again or write the Blueprint.
const { run, get } = require('../db');
const { engineInput } = require('./questionnaire');
const { fromEngine, sha } = require('./document');

async function generateDraft(db, reference, { now, runner } = {}) {
  const order = await get(db, 'SELECT * FROM business_blueprint_orders WHERE reference = ?', [reference]);
  if (!order || order.state !== 'paid' || !order.intake_json) return { status: 'skipped' };
  if (order.engine_status === 'complete') return { status: 'complete', already: true };
  const at = new Date(now ? now() : Date.now()).toISOString();
  try {
    const intake = JSON.parse(order.intake_json);
    const { runAssessment } = require('../../assessmentEngine/pipeline');
    const { loadConfig } = require('../../assessmentEngine/config');
    const job = (runner || runAssessment)(engineInput(intake, reference), { config: loadConfig({}) });
    if (job.status !== 'complete') throw Object.assign(new Error(`engine stopped at ${job.error?.stage || 'unknown stage'}: ${job.error?.code || 'failed'}`), { code: 'engine_failed' });
    if (job.cost_usd !== 0 || (job.model_calls || []).some((call) => call.used)) throw Object.assign(new Error('the engine reported model use'), { code: 'engine_failed' });
    job.finished_at = Date.parse(at);
    const content = JSON.stringify(fromEngine(job, intake));
    await run(db, "UPDATE business_blueprint_orders SET engine_status = 'complete', engine_json = ?, engine_sha256 = ?, engine_at = ?, engine_error = NULL WHERE id = ?", [content, sha(content), at, order.id]);
    return { status: 'complete' };
  } catch (err) {
    const why = err.code === 'engine_failed' ? err.message : 'the draft could not be built';
    await run(db, "UPDATE business_blueprint_orders SET engine_status = 'failed', engine_error = ?, engine_at = ? WHERE id = ?", [why.slice(0, 200), at, order.id]);
    console.error('blueprint engine draft failed');
    return { status: 'failed', error: why };
  }
}

module.exports = { generateDraft };
