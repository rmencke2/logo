'use strict';

// Builds the current packets, decision sheets, and matched pairs from saved inputs. It calls no model, fetches no page, and prints no PDF.
//   node scripts/packet-cycle.js            replays everything on the evidence date
//   node scripts/packet-cycle.js --current  judges the evidence today and reports the result without writing
const fs = require('fs');
const path = require('path');
const { northline } = require('../services/assessmentEngine/fixtures');
const { loadCohort, loadStatusSystems, claimIndex, currentSystem } = require('../services/intelligence/aiCohort');
const { normalizeArchitectures, verifyArchitectures } = require('../services/playbook/solutionArchitect');
const { qualifyAssistants } = require('../services/playbook/assistantQualification');
const { discover } = require('../services/discovery/discover');
const { sheet } = require('../services/discovery/sheet');
const { subjectOf, bindRecords } = require('../services/discovery/subject');
const { composeBlueprint } = require('../services/blueprint/compose');
const { applyAssistantIntelligence, evidenceArchive } = require('../services/blueprint/assistantOverlay');
const { renderMarkdown, renderHtml } = require('../services/blueprint/render');
const { toolkit } = require('../services/blueprint/toolkit');
const { writeBlueprint } = require('../services/blueprint/generate');

const root = path.join(__dirname, '..');
const outDir = path.join(root, 'docs/assessment/phase-7i/packets');
const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));

// These replays stand in for the server, which is the only trusted source of customer and assessment ids.
const replay = (profile) => ({ ...profile, assessment: { id: `replay-7i-${profile.id}`, version: 1 } });
// Each saved architect answer was made for one customer. The fingerprint stops it from being used for another.
const CASES = [
  { profile: replay(northline), opportunityId: 'order-status', system: 'shopify', architect: { file: 'docs/assessment/phase-7e/northline-goods-architect-raw.json', subject: '9ec326d6262c8ae01eab1d46' } },
  { profile: replay(read('docs/assessment/phase-7c/unseen-benchmark/PROFILE.json')), opportunityId: 'shipment-status', system: 'shipstation', architect: { file: 'docs/assessment/phase-7e/redcedar-freight-architect-raw.json', subject: '3f3b848c98b9e3e11ea6da76' } },
];
const replayClock = (cohort) => Date.parse(cohort.retrieval.as_of);

// Synthetic variations for the matched pairs. They are not the customers' own figures.
const SPLITS = Object.freeze({ lookup_heavy: { find: 0.7, make: 0.2 }, writing_heavy: { find: 0.2, make: 0.7 } });
function splitObservations(profile, workflowId, { find, make }) {
  return bindRecords(profile, Object.entries({ find, make, check: 0.1, fix: 0, coordinate: 0 }).map(([stage, value]) => ({
    workflow_id: workflowId, metric: `time_share.${stage}`, value, sample: 30, complete: 30, cohort: 'timed', basis: 'measured', source: 'synthetic variation, not a customer measurement', synthetic: true,
  })));
}

function supersededPacket(item, { qualification, system, systems, now }) {
  const { profile, opportunityId } = item;
  const subject = subjectOf(profile, opportunityId);
  if (item.architect?.subject !== subject) return { subject, status: 'none', note: 'No earlier design was made for this customer.', architectures: [] };
  const packet = verifyArchitectures(normalizeArchitectures(read(item.architect.file), opportunityId), {
    pages: systems.sources.map((source) => ({ url: source.url, text: source.passages.join('\n') })),
    allowedAmounts: [String(profile.budget_monthly_usd)],
    qualification,
    statusSystem: currentSystem(system, claimIndex(systems, now)).lookup.some((step) => step.withheld) ? null : system,
  }, opportunityId);
  const { preferred_id: former, architectures, ...rest } = packet;
  return {
    subject, status: 'superseded', note: 'These designs each assumed an AI draft. Discovery replaced them. Do not carry them out.', former_preferred_id: former, ...rest,
    architectures: architectures.map(({ preferred_for_first_pilot: formerFirst, ...row }) => ({ execution_status: 'superseded', former_first_pilot: formerFirst, ...row })),
  };
}

function build(item, { cohort, systems, now, issuance = 'replay', observations = item.observations || [] }) {
  const { profile, opportunityId } = item;
  const system = systems.systems.find((entry) => entry.id === item.system);
  const claims = claimIndex(systems, now);
  const qualification = qualifyAssistants({ profile, opportunityId, cohort, now });
  const decision = discover({ profile, workflowId: opportunityId, observations, statements: item.statements, system: currentSystem(system, claims), qualification });
  const packet = supersededPacket(item, { qualification, system, systems, now });
  const record = applyAssistantIntelligence(composeBlueprint({ profile }), { packet, qualification, decision, system, cohort, systems, now, issuance });
  const assets = toolkit(record);
  record.toolkit_files = Object.keys(assets.files);
  delete record.toolkit_records;
  return {
    record, packet, qualification, decision,
    markdown: renderMarkdown(record), html: renderHtml(record), toolkit: assets,
    evidenceArchive: evidenceArchive(record, cohort, systems),
    manifest: {
      schema_version: record.schema_version, company_name: record.company_name, phase: '7i', subject: record.subject,
      purchase_authorized: false, production_authorized: false, commercial_release_approved: false, commercial_ready: false,
      model_called: false, cost_usd: 0, retrieval_cost_usd: 0,
      discovery_status: decision.status, first_option: decision.option, first_step: decision.experiment.title,
      earlier_designs: packet.status,
      preferred_assistant: qualification.preferred_id, investigate_assistant: qualification.investigate_id,
      issuance: record.evidence_basis.issuance, evaluated_at: record.evidence_basis.evaluated_at, evidence_as_of: record.evidence_basis.evidence_as_of, expired_claims: record.evidence_basis.expired_claims.length,
      score: null,
      outstanding_validation: [
        'NOT RUN: the first sample. It needs the customer\'s own cases.',
        'NOT RUN: account, permission, and lookup checks.',
        'BLOCKED: observed model behavior. No model access or spend was authorized.',
        'BLOCKED: independent commercial review and operator trial. They need other people.',
      ],
    },
  };
}

// Decision sheets with no packet around them: the development fixture and the matched pairs.
function sheetFor(item, { cohort, systems, now, observations = item.observations || [], notice = null }) {
  const claims = claimIndex(systems, now);
  const system = item.system ? currentSystem(systems.systems.find((entry) => entry.id === item.system), claims) : null;
  const qualification = item.system ? qualifyAssistants({ profile: item.profile, opportunityId: item.opportunityId, cohort, now }) : null;
  const decision = discover({ profile: item.profile, workflowId: item.opportunityId, observations, statements: item.statements, system, qualification });
  return { decision, ...sheet(decision, { companyName: item.profile.company_name, claims, system, notice }) };
}

function fixture(file = 'docs/assessment/phase-7i/development-fixture.json') {
  const saved = read(file);
  const own = (rows) => bindRecords(saved.profile, rows);
  return { ...saved, statements: own(saved.statements), observations: own(saved.observations), opportunityId: saved.profile.workflows[0].id };
}

function writeSheet(dir, result) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'decision-sheet.md'), result.markdown);
  fs.writeFileSync(path.join(dir, 'decision-sheet.html'), result.html);
  fs.writeFileSync(path.join(dir, 'decision.json'), JSON.stringify(result.decision, null, 2));
}

function matchedPairs({ cohort, systems, now }) {
  return CASES.map((item) => {
    const row = (observations) => { const { decision } = sheetFor(item, { cohort, systems, now, observations }); return { status: decision.status, first_option: decision.option, first_step: decision.experiment.title, summary: decision.summary, question: decision.question?.text || null }; };
    return {
      customer: item.profile.id, note: 'Synthetic time splits, 30 cases each. They are not the customer\'s figures. Everything else is identical.',
      no_split: row([]), ...Object.fromEntries(Object.entries(SPLITS).map(([name, split]) => [name, { split: { ...split, check: 0.1 }, ...row(splitObservations(item.profile, item.opportunityId, split)) }])),
    };
  });
}

function main() {
  const cohort = loadCohort();
  const systems = loadStatusSystems();
  if (process.argv.includes('--current')) {
    for (const item of CASES) {
      const { qualification, record } = build(item, { cohort, systems, now: Date.now(), issuance: 'current' });
      console.log(`${item.profile.id}: judged ${record.evidence_basis.evaluated_at}, expired claims ${record.evidence_basis.expired_claims.length}, first step "${record.decision.experiment.title}", supported ${qualification.preferred_id}, investigate ${qualification.investigate_id}. Nothing was written.`);
    }
    return;
  }
  const now = replayClock(cohort);
  for (const item of CASES) {
    const result = build(item, { cohort, systems, now });
    const dir = path.join(outDir, `${item.profile.id}-blueprint`);
    writeBlueprint(dir, { ...result, skipPdf: true });
    fs.writeFileSync(path.join(dir, 'qualification.json'), JSON.stringify(result.qualification, null, 2));
    fs.writeFileSync(path.join(dir, 'architectures.json'), JSON.stringify(result.packet, null, 2));
    writeSheet(path.join(outDir, 'decision-sheets', item.profile.id), sheetFor(item, { cohort, systems, now }));
    const expected = new Set(['index.html', ...Object.keys(result.toolkit.files)]);
    const stale = fs.readdirSync(path.join(dir, 'toolkit')).filter((name) => !expected.has(name));
    if (stale.length) console.error(`Stale toolkit files, remove by hand: ${stale.join(', ')}`);
    console.log(`${item.profile.id}: ${result.decision.status}, first step "${result.decision.experiment.title}"`);
  }
  const sample = fixture();
  writeSheet(path.join(outDir, 'decision-sheets', sample.profile.id), sheetFor(sample, { cohort, systems, now, notice: `${sample.label}. ${sample.note}` }));
  fs.writeFileSync(path.join(outDir, 'matched-pairs.json'), JSON.stringify(matchedPairs({ cohort, systems, now }), null, 2));
}

if (require.main === module) main();

module.exports = { CASES, SPLITS, build, replayClock, sheetFor, fixture, splitObservations, matchedPairs };
