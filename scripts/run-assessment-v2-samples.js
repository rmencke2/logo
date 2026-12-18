'use strict';

const fs = require('fs');
const path = require('path');
const { loadConfig } = require('../services/assessmentEngine/config');
const { runAssessment, projectReport, evaluateReport, renderHtml, applyAnswers, harbor, northline, fieldnote } = require('../services/assessmentEngine');
const { assertPublishable } = require('../services/assessmentEngine/quality');

const out = path.join(__dirname, '..', 'docs', 'assessments', 'v2');
fs.mkdirSync(out, { recursive: true });

const config = loadConfig({});
const samples = [harbor, northline, fieldnote];
const evaluations = [];

for (const input of samples) {
  const started = Date.now();
  const job = runAssessment(input, { config });
  if (job.status !== 'complete') {
    console.error(input.id, job.error);
    process.exit(1);
  }
  const report = job.report;
  try {
    assertPublishable(report, { renderedText: renderHtml(report) });
  } catch (error) {
    console.error(`${input.id} is a degraded draft and was not written.`);
    console.error(error.quality.failures.map((item) => item.code).join(', '));
    process.exit(1);
  }
  const evaluation = evaluateReport(report);
  const stem = input.id;
  fs.writeFileSync(path.join(out, `${stem}.json`), JSON.stringify(report, null, 2));
  fs.writeFileSync(path.join(out, `${stem}.md`), report.markdown);
  fs.writeFileSync(path.join(out, `${stem}.html`), renderHtml(report));
  fs.writeFileSync(path.join(out, `${stem}.free.json`), JSON.stringify(projectReport(report, { entitled: false }), null, 2));
  evaluations.push({
    id: input.id,
    duration_ms: Date.now() - started,
    cost_usd: job.cost_usd,
    model_called: false,
    total: evaluation.total,
    passes: evaluation.passes,
    critical: evaluation.critical,
    scores: evaluation.scores,
    recommended: report.designs.map((item) => ({ id: item.opportunity_id, path: item.recommended, blocker: item.blocker })),
    opportunities: report.opportunities.map((item) => ({ id: item.id, kind: item.kind })),
  });
}

const followInput = applyAnswers(harbor, {
  workflows: [{
    id: 'document-filing',
    function: 'knowledge',
    statement: 'Finding source documents takes two hours a week.',
    people: 1,
    hours_per_week: 2,
    hourly_rate_usd: 45,
  }],
});
const follow = runAssessment(followInput, { config });
fs.writeFileSync(path.join(out, 'harbor-ledger-followup.json'), JSON.stringify({
  question: 'How many hours a week go to finding source documents, and at what rate?',
  answer: { hours_per_week: 2, hourly_rate_usd: 45, people: 1 },
  verifies_a_vendor: false,
  document_filing: follow.report.opportunities.find((item) => item.id === 'document-filing').kind,
  weekly_usd: follow.report.finance.find((item) => item.opportunity_id === 'document-filing').pools[0].weekly_usd,
}, null, 2));

const regionAnswer = applyAnswers(northline, { shopify_processing_region: 'EU' });
const regionJob = runAssessment(regionAnswer, { config });
fs.writeFileSync(path.join(out, 'northline-goods-followup.json'), JSON.stringify({
  question: 'Which admin screen shows where Shopify stores the workspace?',
  answer: 'EU',
  customer_claim_verifies_vendor: regionAnswer.customer_claims[0].verifies_vendor,
  agent_status: regionJob.report.designs.find((item) => item.opportunity_id === 'order-status').paths.find((item) => item.id === 'mcp_agent').status,
}, null, 2));

fs.writeFileSync(path.join(out, 'evaluation.json'), JSON.stringify({
  bar: 85,
  generated_at: '2026-12-18',
  model_called: false,
  cost_note: 'No model provider was called. Measured model cost is $0. The $3 target was not tested with a live model.',
  samples: evaluations,
}, null, 2));

console.log(JSON.stringify(evaluations, null, 2));
