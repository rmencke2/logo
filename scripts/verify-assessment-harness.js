'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const { checkReport, checkRenderedParity } = require('../services/assessmentEngine/quality');
const { checkReferenceContent, checkReferenceParity } = require('../services/assessmentEngine/referenceCheck');
const { modelStatus, traceGeneration, releaseDecision } = require('../services/assessmentEngine/harness');
const { harbor, northline } = require('../services/assessmentEngine/fixtures');

const root = path.join(__dirname, '..');
const results = [];

function record(name, status, detail) {
  results.push({ name, status, detail: detail || '' });
  console.log(`${status.padEnd(13)} ${name}${detail ? ` — ${detail}` : ''}`);
}

function runNode(script) {
  execFileSync(process.execPath, [path.join(root, script)], { stdio: 'inherit', cwd: root });
}

function pdfText(file) {
  return execFileSync('pdftotext', [file, '-'], { encoding: 'utf8' });
}

function otherBusiness() {
  const gross = 4 * 50 * 52 * 0.5;
  const recurring = 20 * 12;
  const setup = 100;
  const net = gross - recurring - setup;
  return {
    profile: { name: 'Example Press', hours_per_week: 4, loaded_hourly_usd: 50 },
    opportunities: [
      ['P1', 'Classify incoming proofs', 'Confirmed', 'High', 'Low', 'Now', 'One person sorts proofs by hand.'],
      ['P2', 'Chase missing fonts', 'Discovery hypothesis', 'Low', 'Low', 'Ask', 'Volume is not measured.'],
    ],
    workflows: {
      proofs: {
        nodes: [
          ['a', 'Proof arrives', 'Inbox'],
          ['b', 'Read the proof', 'Producer'],
          ['c', 'Accept proof?', 'Producer'],
          ['d', 'File the proof', 'Archive'],
          ['e', 'Return the proof', 'Producer'],
        ],
        edges: [['a', 'b'], ['b', 'c'], ['c', 'd', 'yes'], ['c', 'e', 'no']],
      },
    },
    financial_scenarios: [{
      scenario: 'Base',
      saved_fraction: 0.5,
      monthly_software_assumption: 20,
      setup_usd: setup,
      gross_annual: gross,
      year_one_net: net,
      payback_months: setup / ((gross - recurring) / 12),
    }],
    evidence: [{
      id: 'E1',
      title: 'Example documentation',
      url: 'https://example.com/docs',
      verification: 'public_documentation_only',
      observed: '2026-12-18',
    }],
  };
}

function main() {
  if (spawnSync('pdftotext', ['-v']).error) {
    record('pdf tools', 'FAIL', 'pdftotext is not installed');
    process.exit(1);
  }

  record('engineering verification', 'SEPARATE', 'bash scripts/verify.sh is the general command. This command does not count that run as its own result.');

  try {
    runNode('scripts/test-assessment-engine.js');
    record('structural and financial validation', 'PASS', 'scripts/test-assessment-engine.js');
  } catch (error) {
    record('structural and financial validation', 'FAIL', error.message);
  }

  try {
    runNode('scripts/test-assessment-quality.js');
    runNode('scripts/verify-assessment-quality.js');
    record('workflow graph validation', 'PASS', 'quality rules reject a graph with no reject path');
  } catch (error) {
    record('workflow graph validation', 'FAIL', error.message);
  }

  const other = checkReferenceContent(otherBusiness());
  if (other.ok) record('reference schema, non-Harbor business', 'PASS', 'Example Press');
  else record('reference schema, non-Harbor business', 'FAIL', other.failures.join('; '));

  const goldenJson = path.join(root, 'docs/assessment/golden/Harbor-Ledger-Golden-Content.json');
  const goldenPdf = path.join(root, 'docs/assessment/golden/Harbor-Ledger-Golden-Assessment.pdf');
  const golden = JSON.parse(fs.readFileSync(goldenJson, 'utf8'));
  const goldenText = pdfText(goldenPdf);
  const goldenStructure = checkReferenceContent(golden);
  const goldenParity = checkReferenceParity(golden, goldenText);
  if (goldenStructure.ok && goldenParity.ok) {
    record('golden reference', 'PASS', goldenParity.gaps.length ? `text-extract gaps: ${goldenParity.gaps.join(' | ')}` : 'content, math, and render agree');
  } else {
    record('golden reference', 'FAIL', [...goldenStructure.failures, ...goldenParity.failures].join('; '));
  }

  try {
    execFileSync('bash', [path.join(root, 'scripts/verify-golden-reference.sh')], { stdio: 'inherit', cwd: root });
    record('golden starter checker', 'PASS', 'pack checker passes the golden PDF and fails the V2 PDF');
  } catch (error) {
    record('golden starter checker', 'FAIL', error.message);
  }

  const rejectedPath = path.join(root, 'docs/assessments/v2/harbor-ledger.json');
  const rejectedPdf = path.join(root, 'docs/assessments/v2/harbor-ledger.pdf');
  const rejected = JSON.parse(fs.readFileSync(rejectedPath, 'utf8'));
  const rejectedText = pdfText(rejectedPdf);
  const rejectedQuality = checkReport(rejected, { renderedText: rejectedText });
  const rejectedParity = checkRenderedParity(rejected, rejectedText);
  const rejectedFails = !rejectedQuality.acceptable && rejectedParity.failures.some((item) => item.code === 'rendered_generic_workflow');
  if (rejectedFails) {
    record('rejected V2 negative control', 'PASS', `${rejectedQuality.failures.length} quality findings; render adds a placeholder workflow`);
  } else {
    record('rejected V2 negative control', 'FAIL', 'the rejected V2 assessment was not rejected');
  }

  const traces = [harbor, northline].map((input) => traceGeneration(input));
  for (const trace of traces) {
    const badPremium = trace.publishable && trace.fallback;
    if (trace.pipeline_status !== 'complete' || badPremium) {
      record(`generation ${trace.company}`, 'FAIL', JSON.stringify(trace));
    } else {
      record(
        `generation ${trace.company}`,
        'EVALUATED',
        `publishable=${trace.publishable}; fallback=${trace.fallback}; cost_usd=${trace.cost_usd}; latency_ms=${trace.latency_ms}; research_requests=${trace.research_requests}; tokens=0; pdf_written=false; stages=${trace.stages.join(',')}`,
      );
    }
  }

  const model = modelStatus();
  record('model evaluation', model.status === 'configured' ? 'PASS' : 'UNCONFIGURED', model.reason || model.provider);

  const release = releaseDecision({ traces, model, rubric: null });
  if (release.approved) record('release approval', 'FAIL', 'approval must stay closed while generation is a fallback or review is missing');
  else record('release approval', 'BLOCKED', release.blockers.map((item) => item.code).join(', '));

  const failed = results.filter((item) => item.status === 'FAIL');
  console.log(`assessment-harness ${failed.length ? 'FAILED' : 'ok'} (${results.length} checks)`);
  if (failed.length) process.exit(1);
}

main();
