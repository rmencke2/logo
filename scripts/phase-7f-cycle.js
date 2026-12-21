'use strict';

// Rebuilds the two Phase 7F packets from saved inputs. It calls no model, fetches no page, and prints no PDF.
// Run scripts/phase-7f-print.js afterwards to print and check the PDFs.
const fs = require('fs');
const path = require('path');
const { northline } = require('../services/assessmentEngine/fixtures');
const { loadCohort, loadStatusSystems } = require('../services/intelligence/aiCohort');
const { normalizeArchitectures, verifyArchitectures } = require('../services/playbook/solutionArchitect');
const { qualifyAssistants } = require('../services/playbook/assistantQualification');
const { composeBlueprint } = require('../services/blueprint/compose');
const { applyArchitectOverlay } = require('../services/blueprint/architectOverlay');
const { applyAssistantIntelligence, evidenceArchive } = require('../services/blueprint/assistantOverlay');
const { renderMarkdown, renderHtml } = require('../services/blueprint/render');
const { toolkit } = require('../services/blueprint/toolkit');
const { writeBlueprint } = require('../services/blueprint/generate');

const root = path.join(__dirname, '..');
const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));

const CASES = [
  { profile: northline, opportunityId: 'order-status', system: 'shopify' },
  { profile: read('docs/assessment/phase-7c/unseen-benchmark/PROFILE.json'), opportunityId: 'shipment-status', system: 'shipstation' },
];

function build(item, { cohort, systems, now }) {
  const { profile, opportunityId } = item;
  const system = systems.systems.find((entry) => entry.id === item.system);
  const qualification = qualifyAssistants({ profile, opportunityId, cohort, now });
  const raw = read(`docs/assessment/phase-7e/${profile.id}-architect-raw.json`);
  const packet = verifyArchitectures(normalizeArchitectures(raw, opportunityId), {
    pages: systems.sources.map((source) => ({ url: source.url, text: source.passages.join('\n') })),
    allowedAmounts: [String(profile.budget_monthly_usd)],
    qualification,
    statusSystem: system,
  }, opportunityId);
  const composed = composeBlueprint({ profile });
  const record = applyAssistantIntelligence(applyArchitectOverlay(composed, packet), { packet, qualification, system, cohort, systems, now });
  const failures = record.playbook_sources.flatMap((source) => (source.archive ? JSON.parse(fs.readFileSync(source.archive, 'utf8')).pages : [])
    .filter((page) => page.refresh_failed).map((page) => ({ url: page.url, reason: page.refresh_failed })));
  record.playbook_sources = record.playbook_sources.map((source) => ({ ...source, regenerate: true }));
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
      schema_version: record.schema_version, company_name: record.company_name, phase: '7f',
      purchase_authorized: false, production_authorized: false, commercial_release_approved: false, commercial_ready: false,
      model_called: false, cost_usd: 0, retrieval_cost_usd: 0,
      architect_input: `docs/assessment/phase-7e/${profile.id}-architect-raw.json`,
      preferred_design: packet.preferred_id, preferred_assistant: qualification.preferred_id,
      evidence_retrieved: cohort.retrieval.date, score: null,
    },
  };
}

function main() {
  const outDir = path.join(root, 'docs/assessment/phase-7f');
  const cohort = loadCohort();
  const systems = loadStatusSystems();
  // Judge freshness on the retrieval date, so a later rebuild gives the same packet.
  const now = Date.parse(`${cohort.retrieval.date}T12:00:00Z`);
  for (const item of CASES) {
    const result = build(item, { cohort, systems, now });
    const dir = path.join(outDir, `${item.profile.id}-blueprint`);
    writeBlueprint(dir, { ...result, skipPdf: true });
    const expected = new Set(['index.html', ...Object.keys(result.toolkit.files)]);
    const stale = fs.readdirSync(path.join(dir, 'toolkit')).filter((name) => !expected.has(name));
    if (stale.length) console.error(`Stale toolkit files, remove by hand: ${stale.join(', ')}`);
    fs.writeFileSync(path.join(outDir, `${item.profile.id}-qualification.json`), JSON.stringify(result.qualification, null, 2));
    fs.writeFileSync(path.join(outDir, `${item.profile.id}-architectures.json`), JSON.stringify(result.packet, null, 2));
    console.log(`${item.profile.id}: ${result.packet.preferred_id}, ${result.qualification.preferred_id}`);
  }
}

if (require.main === module) main();

module.exports = { CASES, build };
