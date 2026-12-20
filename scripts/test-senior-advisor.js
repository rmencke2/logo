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
const { applyAdvisorOutput, attachCommercial } = require('../services/assessmentEngine/seniorAdvisor');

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

function advisorPayload() {
  return {
    strategy: {
      decision: 'Keep production manual. Evaluate AutoEntry first and Dext second. Do not buy yet.',
      first_action: 'Classify a redacted sample and time the current supplier-bill process.',
      stop_condition: 'Stop if unpaid-bill creation or human posting cannot be verified.',
    },
    recommendations: [
      {
        opportunity_id: 'supplier-bills',
        path: 'specialized_app',
        retain: ['QuickBooks Online', 'Gmail', 'Google Drive'],
        consider: ['AutoEntry', 'Dext'],
        recommended: 'AutoEntry',
      },
    ],
    workflows: [],
    plans: [],
    markdown: 'Harbor Ledger should evaluate AutoEntry first. Hypothesis, not a confirmed customer fact: client email drafts.',
  };
}

function main() {
  const base = deterministicHarbor();
  const applied = applyAdvisorOutput(base, FIXTURE, advisorPayload(), { live: true });
  const bills = applied.report.recommendations.find((item) => item.opportunity_id === 'supplier-bills');
  assert.ok(bills, 'supplier-bills recommendation exists');
  assert.equal(bills.conditional, true);
  assert.equal(bills.path, 'specialized_app');
  assert.equal(bills.new_software[0].name, 'AutoEntry');
  assert.equal(bills.recommendation_status, 'promising_conditional');
  assert.match(bills.next_action, /conditional pilot of AutoEntry/i);
  assert.match(bills.next_action, /extract_document_data/);
  assert.doesNotMatch(bills.next_action, /No official page shows a specialist/);
  assert.doesNotMatch(bills.next_action, /Next action: configure the current software/);
  assert.match(applied.report.markdown, /AutoEntry/);
  assert.match(applied.report.markdown, /\$468/);
  assert.match(applied.report.markdown, /Canonical recommendations/);
  assert.match(applied.report.markdown, /promising_conditional/);
  assert.doesNotMatch(applied.report.markdown, /No official page shows a specialist/);
  assert.ok((applied.report.plans.find((item) => item.opportunity_id === 'supplier-bills').steps || []).length >= 6);
  assert.equal(applied.report.finance.find((item) => item.opportunity_id === 'supplier-bills').commercial.gross_monthly_productivity_usd, 468);
  assert.equal(applied.report.run.live_validation, true);
  assert.equal(applied.report.methodology.live_validation, true);

  const html = renderHtml(applied.report);
  assert.match(html, /This live model output was rejected/);
  assert.doesNotMatch(html, /Not a live model assessment/);
  assert.match(html, /<svg /);
  assert.match(html, />468</);
  assert.doesNotMatch(html, /\*\*Supplier/);
  assert.match(html, /<strong>/);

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
    markdown: 'Harbor Ledger keeps QuickBooks Online. Hypothesis, not a confirmed customer fact: client email drafts.',
  }, { live: true });
  const deniedBills = denied.report.recommendations.find((item) => item.opportunity_id === 'supplier-bills');
  assert.equal(deniedBills.conditional, true);
  assert.notEqual(deniedBills.path, 'configure_existing');
  assert.ok((deniedBills.specialist_candidates || []).some((item) => item.name === 'AutoEntry' || item.name === 'Dext'));
  assert.doesNotMatch(deniedBills.next_action, /No official page shows a specialist/);
  assert.match(denied.report.markdown, /AutoEntry|Dext/);
  assert.doesNotMatch(denied.report.markdown, /No official page shows a specialist/);

  const incompatible = applyAdvisorOutput(base, FIXTURE, {
    ...advisorPayload(),
    recommendations: [{ opportunity_id: 'supplier-bills', path: 'mcp_agent', retain: ['QuickBooks Online'], consider: ['AutoEntry'] }],
  }, { live: true });
  const agentBills = incompatible.report.recommendations.find((item) => item.opportunity_id === 'supplier-bills');
  assert.notEqual(agentBills.path, 'mcp_agent');
  assert.equal(agentBills.conditional, true);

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
  assert.match(enriched.report.markdown, /quickbooks\.intuit\.com/);
  assert.match(enriched.report.markdown, /Validation:/);
  assert.equal(enriched.failures.filter((item) => /unsupported url|unrelated source/.test(item)).length, 0);

  console.log('senior-advisor composition ok');
}

main();
