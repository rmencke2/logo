'use strict';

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
const REPORT = path.join(ROOT, 'docs/assessments/internal-qa/live/phase-6r/harbor-ledger-d.json');
const FIXTURE = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/assessment/fixtures/harbor-verified-research.json'), 'utf8'));
const ENRICHMENT = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/assessment/phase-6r-harbor-enrichment.json'), 'utf8'));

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

function firstCandidate(text, names) {
  return names
    .map((name) => ({ name, index: String(text).search(new RegExp(`\\b${name}\\b`, 'i')) }))
    .filter((item) => item.index >= 0)
    .sort((left, right) => left.index - right.index)[0]?.name || null;
}

function main() {
  const stored = JSON.parse(fs.readFileSync(REPORT, 'utf8'));
  const storedHtml = renderHtml({
    ...stored,
    finance: attachCommercial(JSON.parse(JSON.stringify(stored.finance)), stored.recommendations, stored.profile),
    run: { live_validation: true, outcome: 'rejected' },
    methodology: { ...(stored.methodology || {}), model_called: true, live_validation: true },
  });
  const recomposed = applyAdvisorOutput(deterministicHarbor(), FIXTURE, {
    strategy: { decision: stored.summary || stored.markdown },
    recommendations: [{
      opportunity_id: 'supplier-bills',
      path: 'specialized_app',
      retain: ['QuickBooks Online', 'Gmail', 'Google Drive'],
      consider: ['AutoEntry', 'Dext'],
      recommended: 'AutoEntry',
    }],
    workflows: stored.workflows,
    plans: stored.plans,
    markdown: stored.markdown,
  }, {
    live: true,
    enrichment_pages: ENRICHMENT.pages,
    enrichment_unresolved: ENRICHMENT.unresolved,
  });
  const html = renderHtml(recomposed.report);
  const bills = recomposed.report.recommendations.find((item) => item.opportunity_id === 'supplier-bills');
  const checks = {
    stored_renderer_live_banner: /This live model output was rejected/.test(storedHtml) && !/Not a live model assessment/.test(storedHtml),
    stored_renderer_monthly_capacity: />468</.test(storedHtml),
    stored_renderer_workflow_diagram: /<svg /.test(storedHtml),
    stored_renderer_markdown_bold: /<strong>/.test(storedHtml) && !/\*\*Supplier bills/.test(storedHtml),
    stored_renderer_markdown_table: /<table>/.test(storedHtml),
    stored_renderer_markdown_links: /<a href="https:\/\/help\.autoentry\.com/.test(storedHtml),
    stored_renderer_no_unrelated_sources: !/win-rar\.com|cnn\.com|invoice-generator\.com/.test(storedHtml),
    recomposed_autoentry_first: bills?.new_software?.[0]?.name === 'AutoEntry',
    recomposed_dext_retained: (bills?.specialist_candidates || []).some((item) => item.name === 'Dext'),
    recomposed_conditional: bills?.conditional === true && bills?.recommendation_status === 'promising_conditional',
    recomposed_markdown_matches_json: firstCandidate(recomposed.report.markdown, ['AutoEntry', 'Dext']) === bills?.new_software?.[0]?.name,
    recomposed_html_matches_json: firstCandidate(html, ['AutoEntry', 'Dext']) === bills?.new_software?.[0]?.name,
    recomposed_no_failures: recomposed.failures.length === 0,
    stored_artifacts_still_disagree: (stored.recommendations || []).some((item) => /No official page shows a specialist/.test(item.next_action || '')),
  };
  const failed = Object.entries(checks).filter(([name, ok]) => name !== 'stored_artifacts_still_disagree' && !ok).map(([name]) => name);
  console.log(JSON.stringify({ checks, failed, failures: recomposed.failures }, null, 2));
  if (failed.length) process.exit(1);
}

main();
