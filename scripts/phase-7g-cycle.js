'use strict';

// Rebuilds the two Phase 7G packets from saved inputs. It calls no model, fetches no page, and prints no PDF.
//   node scripts/phase-7g-cycle.js            replays the packets on the evidence date
//   node scripts/phase-7g-cycle.js --current  judges the evidence today and reports the result without writing
const fs = require('fs');
const path = require('path');
const { northline } = require('../services/assessmentEngine/fixtures');
const { loadCohort, loadStatusSystems, claimIndex, currentSystem } = require('../services/intelligence/aiCohort');
const { normalizeArchitectures, verifyArchitectures } = require('../services/playbook/solutionArchitect');
const { qualifyAssistants } = require('../services/playbook/assistantQualification');
const { composeBlueprint } = require('../services/blueprint/compose');
const { applyArchitectOverlay } = require('../services/blueprint/architectOverlay');
const { applyAssistantIntelligence, evidenceArchive } = require('../services/blueprint/assistantOverlay');
const { renderMarkdown, renderHtml } = require('../services/blueprint/render');
const { toolkit } = require('../services/blueprint/toolkit');
const { writeBlueprint } = require('../services/blueprint/generate');

const root = path.join(__dirname, '..');
const outDir = path.join(root, 'docs/assessment/phase-7g');
const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));

const CASES = [
  { profile: northline, opportunityId: 'order-status', system: 'shopify' },
  { profile: read('docs/assessment/phase-7c/unseen-benchmark/PROFILE.json'), opportunityId: 'shipment-status', system: 'shipstation' },
];
const replayClock = (cohort) => Date.parse(cohort.retrieval.as_of);

function build(item, { cohort, systems, now, issuance = 'replay' }) {
  const { profile, opportunityId } = item;
  const system = systems.systems.find((entry) => entry.id === item.system);
  const qualification = qualifyAssistants({ profile, opportunityId, cohort, now });
  const raw = read(`docs/assessment/phase-7e/${profile.id}-architect-raw.json`);
  const packet = verifyArchitectures(normalizeArchitectures(raw, opportunityId), {
    pages: systems.sources.map((source) => ({ url: source.url, text: source.passages.join('\n') })),
    allowedAmounts: [String(profile.budget_monthly_usd)],
    qualification,
    statusSystem: currentSystem(system, claimIndex(systems, now)).lookup.some((step) => step.withheld) ? null : system,
  }, opportunityId);
  const composed = composeBlueprint({ profile });
  const record = applyAssistantIntelligence(applyArchitectOverlay(composed, packet), { packet, qualification, system, cohort, systems, now, issuance });
  const failures = record.playbook_sources.flatMap((source) => (source.archive ? JSON.parse(fs.readFileSync(source.archive, 'utf8')).pages : [])
    .filter((page) => page.refresh_failed).map((page) => ({ url: page.url, reason: page.refresh_failed })));
  // Older checklists rest on the older research. When that has expired they are left out.
  record.playbook_sources = record.evidence_basis.earlier_research_expired ? [] : record.playbook_sources.map((source) => ({ ...source, regenerate: true }));
  const assets = toolkit(record);
  record.toolkit_files = Object.keys(assets.files);
  delete record.playbook_sources;
  delete record.solution_architect.toolkit_files;
  return {
    record, packet, qualification,
    markdown: renderMarkdown(record),
    html: renderHtml(record),
    toolkit: assets,
    evidenceArchive: evidenceArchive(record, cohort, systems, failures),
    manifest: {
      schema_version: record.schema_version, company_name: record.company_name, phase: '7g',
      purchase_authorized: false, production_authorized: false, commercial_release_approved: false, commercial_ready: false,
      model_called: false, cost_usd: 0, retrieval_cost_usd: 0,
      architect_input: `docs/assessment/phase-7e/${profile.id}-architect-raw.json`,
      preferred_design: packet.preferred_id,
      preferred_assistant: qualification.preferred_id,
      investigate_assistant: qualification.investigate_id,
      first_method: record.phase_7g.first_method,
      issuance: record.evidence_basis.issuance,
      evaluated_at: record.evidence_basis.evaluated_at,
      evidence_as_of: record.evidence_basis.evidence_as_of,
      expired_claims: record.evidence_basis.expired_claims.length,
      score: null,
      outstanding_validation: [
        'BLOCKED: observed model behavior. No model access or spend was authorized.',
        'NOT RUN: timed comparison of the three methods. It needs people.',
        'NOT RUN: account, edition, permission, and lookup walkthrough checks.',
        'NOT RUN: independent commercial review.',
      ],
    },
  };
}

function main() {
  const cohort = loadCohort();
  const systems = loadStatusSystems();
  if (process.argv.includes('--current')) {
    const now = Date.now();
    for (const item of CASES) {
      const { qualification, record } = build(item, { cohort, systems, now, issuance: 'current' });
      console.log(`${item.profile.id}: judged ${record.evidence_basis.evaluated_at}, expired claims ${record.evidence_basis.expired_claims.length}, supported ${qualification.preferred_id}, investigate ${qualification.investigate_id}. Nothing was written.`);
    }
    return;
  }
  // The packets are a replay: judging them on the evidence date gives the same files on any later day.
  const now = replayClock(cohort);
  for (const item of CASES) {
    const result = build(item, { cohort, systems, now, issuance: 'replay' });
    const dir = path.join(outDir, `${item.profile.id}-blueprint`);
    writeBlueprint(dir, { ...result, skipPdf: true });
    fs.writeFileSync(path.join(dir, 'qualification.json'), JSON.stringify(result.qualification, null, 2));
    fs.writeFileSync(path.join(dir, 'architectures.json'), JSON.stringify(result.packet, null, 2));
    const expected = new Set(['index.html', ...Object.keys(result.toolkit.files)]);
    const stale = fs.readdirSync(path.join(dir, 'toolkit')).filter((name) => !expected.has(name));
    if (stale.length) console.error(`Stale toolkit files, remove by hand: ${stale.join(', ')}`);
    console.log(`${item.profile.id}: supported ${result.qualification.preferred_id}, investigate ${result.qualification.investigate_id}`);
  }
}

if (require.main === module) main();

module.exports = { CASES, build, replayClock };
