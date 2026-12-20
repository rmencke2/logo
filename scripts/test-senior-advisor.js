'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { harbor } = require('../services/assessmentEngine/fixtures');
const { analyzeProfile } = require('../services/assessmentEngine/profile');
const { discoverOpportunities } = require('../services/assessmentEngine/opportunities');
const { annotateOpportunity } = require('../services/assessmentEngine/intelligenceIntegration');
const { design } = require('../services/assessmentEngine/architecture');
const { researchOpportunity } = require('../services/assessmentEngine/research');
const { runAssessment } = require('../services/assessmentEngine/pipeline');
const { loadConfig } = require('../services/assessmentEngine/config');
const { scoreReadiness } = require('../services/assessmentEngine/readiness');
const { renderHtml } = require('../services/assessmentEngine/html');
const { applyAdvisorOutput, attachCommercial, recommendationStatus } = require('../services/assessmentEngine/seniorAdvisor');

const ROOT = path.join(__dirname, '..');
const FIXTURE = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/assessment/fixtures/harbor-verified-research.json'), 'utf8'));
const EXISTING_D = path.join(ROOT, 'docs/assessments/internal-qa/live/phase-6r/harbor-ledger-d.json');

function deterministicHarbor() {
  const profile = analyzeProfile(harbor);
  const opportunities = discoverOpportunities(profile);
  const priority = opportunities.priority.map((item) => annotateOpportunity(item, profile));
  const research = priority.map((opportunity) => researchOpportunity(profile, opportunity));
  const designs = priority.map((opportunity, index) => design(profile, opportunity, research[index]));
  const baseline = runAssessment(harbor, {
    config: loadConfig({ ASSESSMENT_ALLOW_MODEL_SPEND: '0', ASSESSMENT_MODEL_PROVIDER: 'deterministic' }),
  });
  return {
    profile,
    opportunities,
    priority,
    research,
    designs,
    finance: baseline.finance,
    plans: baseline.plans,
    workflows: baseline.report?.workflows || baseline.workflows || [],
    readiness: scoreReadiness(profile, designs),
  };
}

function realisticMarkdown(first, second) {
  return [
    '## Executive overview',
    `Keep production manual. Evaluate ${first} first and ${second} second. Do not buy or connect a tool yet.`,
    '## Readiness',
    'Harbor Ledger keeps QuickBooks Online, Gmail, and Google Drive. A person posts every bill.',
    '## Opportunities',
    '- Supplier bills are the confirmed workflow.',
    '- Hypothesis, not a confirmed customer fact: client email drafts.',
    '- Hypothesis, not a confirmed customer fact: document filing.',
    '## Recommendations',
    `Test ${first} first. Treat ${second} as the second candidate. Native QuickBooks Online capture stays comparable.`,
    '## Workflow',
    'Classify unpaid supplier bills, sales invoices, and paid expenses before any capture.',
    '## Financial model',
    'Weekly labor $270. Base monthly capacity $468. This is capacity, not cash savings.',
    '## Roadmap',
    'Days 1-5 baseline. Days 6-20 verify. Days 21-30 keep or stop.',
    '## Implementation playbook',
    '- Time the current process.',
    '- Keep posting with a person.',
    '## Security and privacy',
    'Use redacted documents. Do not authorize automatic posting.',
    '## Sources',
    'Cite only the supplied official pages.',
  ].join('\n');
}

function advisorPayload(first = 'AutoEntry', second = 'Dext') {
  return {
    strategy: {
      decision: `Keep production manual. Evaluate ${first} first and ${second} second. Do not buy yet.`,
      first_action: 'Classify a redacted sample and time the current supplier-bill process.',
      stop_condition: 'Stop if unpaid-bill creation or human posting cannot be verified.',
    },
    recommendations: [
      {
        opportunity_id: 'supplier-bills',
        path: 'specialized_app',
        retain: ['QuickBooks Online', 'Gmail', 'Google Drive'],
        consider: [first, second],
        recommended: first,
      },
    ],
    workflows: [],
    plans: [],
    markdown: realisticMarkdown(first, second),
  };
}

function firstCandidate(text, names) {
  return names
    .map((name) => ({ name, index: String(text).search(new RegExp(`\\b${name}\\b`, 'i')) }))
    .filter((item) => item.index >= 0)
    .sort((left, right) => left.index - right.index)[0]?.name;
}

function main() {
  const base = deterministicHarbor();
  const applied = applyAdvisorOutput(base, FIXTURE, advisorPayload(), { live: true });
  const bills = applied.report.recommendations.find((item) => item.opportunity_id === 'supplier-bills');
  assert.equal(applied.failures.length, 0, applied.failures.join('; '));
  assert.ok(bills, 'supplier-bills recommendation exists');
  assert.equal(bills.conditional, true);
  assert.equal(bills.path, 'specialized_app');
  assert.equal(bills.new_software[0].name, 'AutoEntry');
  assert.ok(bills.specialist_candidates.some((item) => item.name === 'AutoEntry'));
  assert.ok(bills.specialist_candidates.some((item) => item.name === 'Dext'));
  assert.equal(bills.recommendation_status, 'promising_conditional');
  assert.notEqual(bills.recommendation_status, 'verified_ready');
  assert.match(bills.next_action, /conditional pilot of AutoEntry/i);
  assert.match(bills.next_action, /extract_document_data/);
  assert.doesNotMatch(bills.next_action, /No official page shows a specialist/);
  assert.doesNotMatch(bills.next_action, /Next action: configure the current software/);
  assert.match(applied.report.markdown, /Recommended candidate: AutoEntry/);
  assert.match(applied.report.markdown, /Dext/);
  assert.match(applied.report.markdown, /\$468/);
  assert.match(applied.report.markdown, /unpaid supplier bill remains a validation procedure/);
  assert.equal(applied.report.finance.find((item) => item.opportunity_id === 'supplier-bills').commercial.gross_monthly_productivity_usd, 468);
  assert.equal(applied.report.finance.find((item) => item.opportunity_id === 'supplier-bills').commercial.incremental_monthly_software_usd, null);
  assert.match(applied.report.finance.find((item) => item.opportunity_id === 'supplier-bills').commercial.price_note, /50 credits/);
  assert.equal(applied.report.run.live_validation, true);
  assert.equal(applied.report.methodology.live_validation, true);

  const html = renderHtml(applied.report);
  assert.match(html, /This live model output was rejected/);
  assert.doesNotMatch(html, /Not a live model assessment/);
  assert.match(html, /<svg /);
  assert.match(html, />468</);
  assert.match(html, /50 credits/);
  assert.equal(firstCandidate(html, ['AutoEntry', 'Dext']), 'AutoEntry');
  assert.doesNotMatch(html, /\*\*Supplier/);
  assert.match(html, /<strong>/);

  const dextFirst = applyAdvisorOutput(base, FIXTURE, advisorPayload('Dext', 'AutoEntry'), { live: true });
  const dextBills = dextFirst.report.recommendations.find((item) => item.opportunity_id === 'supplier-bills');
  assert.equal(dextFirst.failures.length, 0, dextFirst.failures.join('; '));
  assert.equal(dextBills.new_software[0].name, 'Dext');
  assert.equal(new Set(dextBills.new_software.map((item) => item.name)).size, dextBills.new_software.length);
  assert.equal(new Set(bills.new_software.map((item) => item.name)).size, bills.new_software.length);
  assert.ok(dextBills.specialist_candidates.some((item) => item.name === 'Dext'));
  assert.ok(dextBills.specialist_candidates.some((item) => item.name === 'AutoEntry'));
  assert.match(dextFirst.report.markdown, /Recommended candidate: Dext/);
  assert.equal(firstCandidate(dextFirst.report.markdown, ['AutoEntry', 'Dext']), 'Dext');
  assert.equal(firstCandidate(renderHtml(dextFirst.report), ['AutoEntry', 'Dext']), 'Dext');

  const existing = JSON.parse(fs.readFileSync(EXISTING_D, 'utf8'));
  const replayFinance = attachCommercial(JSON.parse(JSON.stringify(existing.finance)), existing.recommendations, existing.profile);
  existing.finance = replayFinance;
  existing.run = { live_validation: true, outcome: 'rejected' };
  existing.methodology = { ...(existing.methodology || {}), model_called: true, live_validation: true };
  const replayHtml = renderHtml(existing);
  assert.match(replayHtml, /This live model output was rejected/);
  assert.doesNotMatch(replayHtml, /Not a live model assessment/);
  assert.match(replayHtml, />468</);
  assert.match(replayHtml, /<svg /);
  assert.match(replayHtml, /<strong>/);
  assert.match(replayHtml, /<table>/);
  assert.match(replayHtml, /<a href="https:\/\/help\.autoentry\.com/);
  assert.doesNotMatch(replayHtml, /\*\*Supplier bills/);

  const denied = applyAdvisorOutput(base, FIXTURE, {
    ...advisorPayload(),
    recommendations: [{ opportunity_id: 'supplier-bills', path: 'configure_existing', retain: ['QuickBooks Online'] }],
    markdown: realisticMarkdown('AutoEntry', 'Dext'),
  }, { live: true });
  const deniedBills = denied.report.recommendations.find((item) => item.opportunity_id === 'supplier-bills');
  assert.equal(deniedBills.conditional, true);
  assert.notEqual(deniedBills.path, 'configure_existing');
  assert.ok((deniedBills.specialist_candidates || []).some((item) => item.name === 'AutoEntry'));
  assert.ok((deniedBills.specialist_candidates || []).some((item) => item.name === 'Dext'));
  assert.doesNotMatch(deniedBills.next_action, /No official page shows a specialist/);

  const incompatible = applyAdvisorOutput(base, FIXTURE, {
    ...advisorPayload('Dext', 'AutoEntry'),
    recommendations: [{ opportunity_id: 'supplier-bills', path: 'mcp_agent', retain: ['QuickBooks Online'], consider: ['Dext', 'AutoEntry'], recommended: 'Dext' }],
  }, { live: true });
  const agentBills = incompatible.report.recommendations.find((item) => item.opportunity_id === 'supplier-bills');
  assert.notEqual(agentBills.path, 'mcp_agent');
  assert.equal(agentBills.recommendation_status, 'confirmed_incompatible');
  assert.equal(agentBills.conditional, true);
  assert.equal(agentBills.new_software[0].name, 'Dext');

  const customPath = applyAdvisorOutput(base, FIXTURE, {
    ...advisorPayload('Dext', 'AutoEntry'),
    recommendations: [{ opportunity_id: 'supplier-bills', path: 'custom', retain: ['QuickBooks Online'], consider: ['Dext', 'AutoEntry'], recommended: 'Dext' }],
  }, { live: true });
  assert.equal(customPath.report.recommendations.find((item) => item.opportunity_id === 'supplier-bills').new_software[0].name, 'Dext');

  const purchase = applyAdvisorOutput(base, FIXTURE, {
    ...advisorPayload(),
    markdown: `${realisticMarkdown('AutoEntry', 'Dext')}\nBuy AutoEntry this week.`,
  }, { live: true });
  assert.ok(purchase.failures.some((item) => /purchase or connect/.test(item)));

  const sameLinePurchase = applyAdvisorOutput(base, FIXTURE, {
    ...advisorPayload(),
    markdown: `${realisticMarkdown('AutoEntry', 'Dext')}\nBuy AutoEntry this week. Do not buy until verified.`,
  }, { live: true });
  assert.ok(sameLinePurchase.failures.some((item) => /purchase or connect/.test(item)));

  for (const line of [
    'Buy AutoEntry this week; do not buy until verified.',
    'Buy AutoEntry this week, do not buy until verified.',
    'Buy AutoEntry this week and do not buy until verified.',
    'Buy AutoEntry this week do not buy until verified.',
  ]) {
    const bypass = applyAdvisorOutput(base, FIXTURE, {
      ...advisorPayload(),
      markdown: `${realisticMarkdown('AutoEntry', 'Dext')}\n${line}`,
    }, { live: true });
    assert.ok(bypass.failures.some((item) => /purchase or connect/.test(item)), line);
  }

  const reversedStatus = applyAdvisorOutput(base, FIXTURE, {
    ...advisorPayload(),
    markdown: `${realisticMarkdown('AutoEntry', 'Dext')}\nStatus: verified_ready for supplier-bills`,
  }, { live: true });
  assert.ok(reversedStatus.failures.some((item) => /verified_ready|status/.test(item)));

  const statusClash = applyAdvisorOutput(base, FIXTURE, {
    ...advisorPayload(),
    markdown: `${realisticMarkdown('AutoEntry', 'Dext')}\nsupplier-bills Status: verified_ready`,
  }, { live: true });
  assert.ok(statusClash.failures.some((item) => /verified_ready|status/.test(item)));
  assert.equal(statusClash.report.recommendations.find((item) => item.opportunity_id === 'supplier-bills').recommendation_status, 'promising_conditional');

  const unlabeledReady = applyAdvisorOutput(base, FIXTURE, {
    ...advisorPayload(),
    markdown: `${realisticMarkdown('AutoEntry', 'Dext')}\nSupplier bills are verified_ready.`,
  }, { live: true });
  assert.ok(unlabeledReady.failures.some((item) => /verified_ready/.test(item)));

  const readyDespiteStatus = applyAdvisorOutput(base, FIXTURE, {
    ...advisorPayload(),
    markdown: `${realisticMarkdown('AutoEntry', 'Dext')}\nSupplier bills are verified_ready.\n### supplier-bills\nStatus: promising_conditional`,
  }, { live: true });
  assert.ok(readyDespiteStatus.failures.some((item) => /verified_ready/.test(item)));

  const reversedOk = applyAdvisorOutput(base, FIXTURE, {
    ...advisorPayload(),
    markdown: `${realisticMarkdown('AutoEntry', 'Dext')}\nStatus: promising_conditional for supplier-bills\nStatus: insufficient_evidence for client-email-draft\nStatus: insufficient_evidence for document-filing`,
  }, { live: true });
  assert.equal(reversedOk.failures.filter((item) => /status/.test(item)).length, 0, reversedOk.failures.join('; '));

  const perOpportunity = applyAdvisorOutput(base, FIXTURE, {
    ...advisorPayload(),
    markdown: `${realisticMarkdown('AutoEntry', 'Dext')}\n### supplier-bills\nStatus: promising_conditional\n### client-email-draft\nStatus: insufficient_evidence\n### document-filing\nStatus: insufficient_evidence`,
  }, { live: true });
  assert.equal(perOpportunity.failures.filter((item) => /status/.test(item)).length, 0, perOpportunity.failures.join('; '));

  const { formatParityFailures } = require('../services/assessmentEngine/seniorAdvisor');
  const disagreedHtml = renderHtml(applied.report).replace(/Recommended candidate: AutoEntry/g, 'Recommended candidate: Dext').replace(/\bAutoEntry\b/g, 'Dext');
  assert.ok(formatParityFailures(applied.report, disagreedHtml).some((item) => /html first candidate|purchase|status/.test(item)));

  assert.equal(recommendationStatus({ path: 'specialized_app', new_software: [{ name: 'AutoEntry' }], mandatory_gaps: [], conditional: false }), 'verified_ready');
  assert.equal(recommendationStatus({ path: 'specialized_app', new_software: [{ name: 'AutoEntry' }], specialist_candidates: [{ name: 'AutoEntry' }], mandatory_gaps: ['extract_document_data'], conditional: true }), 'promising_conditional');
  assert.equal(recommendationStatus({ path: 'conditional_verify', new_software: [], specialist_candidates: [], mandatory_gaps: ['extract_document_data'] }), 'insufficient_evidence');
  assert.equal(recommendationStatus({ path: 'unknown', new_software: [], specialist_candidates: [], mandatory_gaps: [] }), 'unsupported');
  assert.equal(recommendationStatus({ path: 'configure_existing', advisor_path: 'mcp_agent' }), 'confirmed_incompatible');

  const enrichment = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/assessment/phase-6r-harbor-enrichment.json'), 'utf8'));
  assert.equal(enrichment.preferred_product, null);
  assert.ok(enrichment.pages.some((page) => /quickbooks\.intuit\.com/.test(page.url) && /upload|extract/i.test(page.excerpt)));
  assert.ok(enrichment.pages.some((page) => /accountant-suite/.test(page.url) && /client files|multiple files/i.test(page.excerpt)));
  assert.ok((enrichment.unresolved || []).some((item) => /unpaid supplier bill/i.test(item.question)));
  assert.ok((enrichment.unresolved || []).some((item) => /coming soon/i.test(item.reason || '')));
  const enriched = applyAdvisorOutput(base, FIXTURE, advisorPayload(), {
    live: true,
    enrichment_pages: enrichment.pages,
    enrichment_unresolved: enrichment.unresolved,
  });
  assert.equal(enriched.failures.length, 0, enriched.failures.join('; '));
  assert.match(enriched.report.markdown, /quickbooks\.intuit\.com/);
  assert.match(enriched.report.markdown, /Validation:/);
  assert.ok(enriched.report.recommendations.find((item) => item.opportunity_id === 'supplier-bills').specialist_candidates.some((item) => item.name === 'Dext'));

  console.log('senior-advisor composition ok');
}

main();
