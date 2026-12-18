'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { hash, writeCheckpoint, readCheckpoint, reusable } = require('../services/assessmentEngine/checkpoints');
const { runPremiumAssessment } = require('../services/assessmentEngine/premium');
const { harbor } = require('../services/assessmentEngine/fixtures');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'influzer-checkpoints-'));
const record = writeCheckpoint(dir, {
  assessment_id: 'Harbor Ledger',
  stage: 'external-research',
  input_hash: hash({ stage: 'external-research' }),
  prompt_version: null,
  model: null,
  evidence_version: 'pages-1',
  output: { pages: 1 },
  validation_status: 'passed',
  cost_usd: 0,
  latency_ms: 12,
  dependency_ids: ['supplier-bills'],
});
const loaded = readCheckpoint(dir, 'external-research');
assert.equal(loaded.output.pages, 1);
assert.equal(reusable(loaded, {
  assessment_id: 'Harbor Ledger',
  input_hash: record.input_hash,
  evidence_version: 'pages-1',
  dependency_ids: ['supplier-bills'],
}).ok, true);
assert.equal(reusable(loaded, { input_hash: 'other' }).reason, 'stale_input');
assert.equal(reusable(loaded, { evidence_version: 'pages-2' }).reason, 'stale_evidence');
assert.equal(reusable(loaded, { dependency_ids: ['client-email-draft'] }).reason, 'stale_dependencies');
assert.equal(reusable({ ...loaded, validation_status: 'failed' }, {}).reason, 'missing_or_failed');

function supplierGraph() {
  return {
    id: 'supplier-bills',
    nodes: [
      { id: 't', role: 'trigger', label: 'A supplier bill arrives' },
      { id: 'a', role: 'action', label: 'Read the supplier bill. Do not create a sales invoice.' },
      { id: 'p', role: 'approval', label: 'The bookkeeper approves posting the supplier bill' },
      { id: 'x', role: 'exception', label: 'A paid expense is filed and not posted' },
      { id: 'o', role: 'outcome', label: 'A person posted the supplier bill' },
    ],
    edges: [
      { from: 't', to: 'a' },
      { from: 'a', to: 'p' },
      { from: 'p', to: 'o', when: 'approved' },
      { from: 'p', to: 'x', when: 'rejected' },
    ],
  };
}

function steps() {
  return ['a', 'b', 'c', 'd', 'e', 'f'].map((id, index) => `Step ${index + 1} for the bookkeeper on item ${id}, with a check.`);
}

async function main() {
  const calls = [];
  let searches = 0;
  const provider = {
    name: 'openai',
    async complete({ system }) {
      const id = (String(system).match(/^id: (\S+)/m) || [])[1];
      calls.push(id);
      const base = { used: true, model: 'test', cost_usd: 0, cost_status: 'configured_rate', input_tokens: 1, output_tokens: 1 };
      if (id === 'workflow-architecture') return { ...base, json: { workflows: [supplierGraph()] } };
      if (id === 'implementation-roadmap') return { ...base, json: { plans: [{ opportunity_id: 'supplier-bills', steps: steps() }] } };
      if (id === 'report-author') {
        return {
          ...base,
          json: {
            executive: 'Keep QuickBooks Online. A person posts the supplier bill.',
            readiness: 'The team can pilot one client book.',
            opportunities: 'Supplier bills are the priority.',
            recommendations: 'Configure the current software.',
            workflow: 'Read the bill, then a person posts it.',
            finance: 'The financial figure is capacity, not cash savings.',
            roadmap: 'Review one week of bills.',
            playbook: 'The bookkeeper keeps the approval.',
            security: 'Do not share client files outside the firm.',
            sources: 'No new price was verified in this resume.',
          },
        };
      }
      if (id === 'independent-evaluator') {
        return {
          ...base,
          json: {
            total: 90,
            critical: [],
            dimensions: { business: 14, commercial: 14, financial: 14, workflow: 14, technology: 9, roadmap: 9, evidence: 9, presentation: 5, risk: 5 },
          },
        };
      }
      throw new Error(`unexpected stage ${id}`);
    },
  };
  const result = await runPremiumAssessment(harbor, {
    provider,
    resumeFrom: 'workflow-architecture',
    resumeSnapshot: {
      analysis: { summary: 'Saved analysis' },
      proposals: { accepted: [], rejected: [] },
      external_research: [],
    },
    checkpointDir: dir,
    vendorSearch: async () => { searches += 1; return []; },
    maxRepairs: 0,
  });
  assert.equal(searches, 0);
  assert.deepEqual(calls, ['workflow-architecture', 'implementation-roadmap', 'report-author', 'independent-evaluator']);
  assert.ok(result.manifest.resumed.includes('external-research'));
  assert.equal(result.manifest.stages.some((stage) => stage.stage === 'business-analysis'), false);
  assert.equal(result.report.generation_state === 'approved' || result.report.generation_state === 'rejected', true);
  const seeded = readCheckpoint(dir, 'business-analysis');
  assert.equal(seeded.validation_status, 'passed');
  assert.equal(seeded.output.summary, 'Saved analysis');
  writeCheckpoint(dir, { ...seeded, input_hash: 'stale', output: { summary: 'old' } });
  const stale = await runPremiumAssessment(harbor, {
    provider,
    resumeFrom: 'workflow-architecture',
    resumeSnapshot: { analysis: { summary: 'Saved analysis' }, proposals: { accepted: [], rejected: [] }, external_research: [] },
    checkpointDir: dir,
    maxRepairs: 0,
  });
  assert.equal(stale.error.code, 'stale_checkpoint');
  assert.equal(stale.report.generation_state, 'degraded');
  console.log('checkpoints ok');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
