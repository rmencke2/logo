'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { harbor } = require('../services/assessmentEngine/fixtures');
const { playbookFinance } = require('../services/playbook/finance');
const { clarificationFor } = require('../services/playbook/clarify');
const { storedPages } = require('../services/playbook/research');
const { generatePlaybook, prepareContext, spendAllowed } = require('../services/playbook/generate');
const { validatePlaybook } = require('../services/playbook/validate');
const { generateToolkit } = require('../services/playbook/toolkit');
const { analyzeProfile } = require('../services/assessmentEngine/profile');

const ROOT = path.join(__dirname, '..');

function validAuthored() {
  return {
    schema_version: 'playbook-1',
    recommendation_status: 'promising_conditional',
    verified_ready: false,
    purchase_authorized: false,
    implementation_ready: true,
    preferred_product: null,
    business_opportunity: 'Reduce retyping of unpaid supplier bills while a person still posts the ledger.',
    hypotheses_and_assumptions: ['Eligible bill workload is a planning assumption until the sample is timed.'],
    target_outcome: 'Less retyping, same human posting control, new software inside the stated ceiling.',
    strategy: {
      decision: 'Keep the current ledger, keep a person on every write, and test the incumbent capture path before any specialist purchase.',
      first_action: 'Classify a sample and time one normal batch.',
      why: 'The confirmed problem is retyping. Account behavior is untested.',
      sequence: ['Classify documents', 'Test incumbent capture', 'Evaluate a specialist only if the incumbent fails'],
      stop_condition: 'Stop if an unapproved item reaches the ledger.',
    },
    alternatives: [{ name: 'Improved manual process', role: 'fallback', status: 'available' }],
    capability_requirements: [
      { capability: 'extract_document_data', status: 'documented_unverified_in_account' },
      { capability: 'create_unpaid_supplier_bill', status: 'unknown_until_account_test' },
      { capability: 'human_approval', status: 'required' },
    ],
    product_comparisons: [
      { name: 'Current ledger capture', status: 'promising_conditional', evidence: 'Official upload and review pages', commercial: 'Included if already subscribed' },
    ],
    commercial_information: {
      published_prices: 'Published page references are not customer quotes.',
      quote_required: 'A written quote is required when the practice price is unpublished.',
    },
    workflows: {
      current: 'A bookkeeper retypes supplier bills and client receipts.',
      proposed: {
        id: 'supplier-bills',
        nodes: [
          { id: 't', role: 'trigger', label: 'A client document arrives' },
          { id: 'c', role: 'action', label: 'Classify the document as an unpaid supplier bill, a sales invoice, or a paid expense' },
          { id: 'd', role: 'decision', label: 'Is this an unpaid supplier bill and not a sales invoice or paid expense?' },
          { id: 'x', role: 'action', label: 'Extract vendor, bill number, dates, and total. Do not write the ledger yet.' },
          { id: 'p', role: 'approval', label: 'Bookkeeper reviews the draft unpaid supplier bill and approves or rejects the ledger write' },
          { id: 'o', role: 'outcome', label: 'Bookkeeper saves the approved unpaid supplier bill' },
          { id: 'e', role: 'exception', label: 'Hold sales invoices, paid expenses, duplicates, and unreadable files off the bill ledger' },
        ],
        edges: [
          { from: 't', to: 'c', when: 'received' },
          { from: 'c', to: 'd', when: 'classified' },
          { from: 'd', to: 'x', when: 'yes' },
          { from: 'x', to: 'p', when: 'draft ready' },
          { from: 'p', to: 'o', when: 'approved' },
          { from: 'd', to: 'e', when: 'no' },
          { from: 'p', to: 'e', when: 'rejected' },
        ],
      },
    },
    configuration_guidance: { steps: ['Name a non-production company', 'Leave automatic publish off'] },
    human_approval_and_exceptions: { rules: ['A person approves every ledger write', 'Wrong type goes to the exception queue'] },
    implementation_checklist: ['Classify a sample', 'Time the baseline', 'Run the synthetic pilot'],
    pilot_test_suite: [{ id: 'SYN-BILL-001', expected: 'reviewable unpaid bill after a person approves' }],
    measurement_toolkit: 'Record minutes, corrections, and exceptions.',
    go_no_go: { rules: ['Go only if human approval held and time fell', 'Hold if a required quote is unknown'] },
    roadmap: [{ when: 'week 1', action: 'Classify, time, and test incumbent capture' }],
    evidence_ledger: [],
    outstanding_decisions: [{ id: 'account-test', decision: 'Confirm unpaid-bill behavior in a non-production company', owner: 'customer' }],
    customer_effort_eliminated: { research_completed: ['Compared incumbent capture from stored official pages'] },
    omitted_sections: [],
  };
}

async function main() {
  const profile = analyzeProfile(harbor);
  profile.id = harbor.id;
  const finance = playbookFinance(profile, 'supplier-bills');
  assert.equal(finance.weekly_labor_usd, 270);
  assert.equal(finance.mixed_workload, true);
  assert.equal(finance.recoverable_capacity.find((item) => item.id === 'base').monthly_usd, 280.8);
  assert.equal(finance.capacity_is_not_cash, true);
  assert.equal(finance.realizable_cash_savings_usd, null);

  const productionStored = storedPages(profile, 'supplier-bills');
  assert.equal(productionStored.pages.length, 0, 'normal research must not load the frozen Harbor fixture');
  const stored = storedPages(profile, 'supplier-bills', { benchmarkFixture: true });
  assert.ok(stored.pages.length >= 4, 'benchmark fixture reuse stays available when explicitly requested');

  const clarification = clarificationFor(profile, { id: 'supplier-bills' }, stored);
  assert.ok(clarification.questions.length > 0 && clarification.questions.length <= 5);
  assert.ok(clarification.questions.every((item) => item.answer == null));

  const context = prepareContext(harbor, 'supplier-bills');
  const authored = validAuthored();
  const evidence = { pages: stored.pages, unresolved: stored.unresolved, reused_pages: stored.pages.length, retrieval_cost_usd: 0, latency_ms: 0 };
  const result = await generatePlaybook(harbor, 'supplier-bills', {
    authored,
    evidence,
    fetch: false,
    env: { ASSESSMENT_ALLOW_MODEL_SPEND: '0', ASSESSMENT_MODEL_PROVIDER: 'deterministic' },
  });
  assert.equal(result.failures.length, 0, result.failures.join('; '));
  assert.equal(result.record.finance.weekly_labor_usd, 270);
  assert.equal(result.record.purchase_authorized, false);
  assert.equal(result.record.verified_ready, false);
  assert.ok(result.markdown.includes(result.record.strategy.decision.slice(0, 40)));
  assert.ok(result.html.includes('toolkit/index.html'));
  assert.ok(result.toolkit.assets.some((asset) => asset.file === 'synthetic-pilot-documents.html'));
  assert.ok(result.toolkit.assets.find((asset) => asset.file === 'synthetic-pilot-documents.html').body.includes('SYNTHETIC'));
  assert.ok(result.toolkit.assets.some((asset) => asset.file === 'vendor-quotation-request.md'));

  const fabricated = { ...result.record, recommendation_status: 'verified_ready', verified_ready: true, purchase_authorized: true };
  const fabricatedFailures = validatePlaybook(fabricated, { ...context, finance, evidence });
  assert.ok(fabricatedFailures.some((item) => /verified_ready|purchase/.test(item)));

  const unsupported = {
    ...result.record,
    capability_requirements: [{ capability: 'create_unpaid_supplier_bill', status: 'unknown' }],
    recommendation_status: 'verified_ready',
    verified_ready: true,
  };
  assert.ok(validatePlaybook(unsupported, { ...context, finance, evidence }).length > 0);

  const cash = { ...result.record, finance: { ...result.record.finance, realizable_cash_savings_usd: 100, capacity_is_not_cash: false } };
  assert.ok(validatePlaybook(cash, { ...context, finance, evidence }).some((item) => /cash/.test(item)));

  const generic = {
    ...result.record,
    strategy: { ...result.record.strategy, decision: 'Use AI to improve the process' },
    implementation_ready: true,
    generic_fallback: true,
  };
  const genericFailures = validatePlaybook(generic, { ...context, finance, evidence });
  assert.ok(genericFailures.some((item) => /generic/.test(item)));

  const invented = {
    ...result.record,
    clarification_questions: result.record.clarification_questions.map((item) => ({ ...item, answer: 'invented' })),
  };
  assert.ok(validatePlaybook(invented, { ...context, finance, evidence }).some((item) => /invented/.test(item)));

  const toolkit = generateToolkit(result.record);
  assert.ok(toolkit.index.includes(result.record.strategy.decision));
  assert.equal(toolkit.assets.some((asset) => asset.file === 'operating-template.md'), false);

  const generatorSource = fs.readFileSync(path.join(ROOT, 'services/playbook/generate.js'), 'utf8')
    + fs.readFileSync(path.join(ROOT, 'services/playbook/advisor.js'), 'utf8')
    + fs.readFileSync(path.join(ROOT, 'services/playbook/research.js'), 'utf8');
  assert.equal(generatorSource.includes('Harbor-Ledger-Supplier-Bill-Playbook'), false);
  assert.equal(generatorSource.includes('harbor-supplier-bill-playbook.json'), false);
  assert.equal(generatorSource.includes('reference/harbor-supplier-bill-v1'), false);

  assert.equal(spendAllowed({ ASSESSMENT_ALLOW_MODEL_SPEND: '0' }), false);
  const denied = spawnSync(process.execPath, [path.join(ROOT, 'scripts/generate-playbook.js')], {
    cwd: ROOT,
    env: { ...process.env, ASSESSMENT_ALLOW_MODEL_SPEND: '0', ASSESSMENT_MODEL_PROVIDER: '' },
    encoding: 'utf8',
  });
  assert.equal(denied.status, 2);
  assert.match(denied.stderr, /No model call was made/);

  const frozen = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/assessment/reference/harbor-supplier-bill-v1/MANIFEST.json'), 'utf8'));
  assert.equal(frozen.reference_id, 'harbor-supplier-bill-v1');
  assert.equal(frozen.commercial_release_approved, false);
  assert.ok(frozen.files.length >= 12);

  console.log('playbook tests ok');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
