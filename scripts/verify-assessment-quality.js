'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { checkReport } = require('../services/assessmentEngine/quality');

const root = path.join(__dirname, '..');
const rejectedJson = path.join(root, 'docs/assessments/v2/harbor-ledger.json');
const rejectedHtml = path.join(root, 'docs/assessments/v2/harbor-ledger.html');
const rejectedPdf = path.join(root, 'docs/assessments/v2/harbor-ledger.pdf');

function renderedText() {
  const html = fs.readFileSync(rejectedHtml, 'utf8');
  let pdfText = '';
  try {
    pdfText = execFileSync('pdftotext', [rejectedPdf, '-'], { encoding: 'utf8' });
  } catch (error) {
    pdfText = '';
  }
  return `${html}\n${pdfText}`;
}

function main() {
  const report = JSON.parse(fs.readFileSync(rejectedJson, 'utf8'));
  const result = checkReport(report, { renderedText: renderedText() });
  const codes = new Set(result.failures.map((item) => item.code));
  const required = ['degraded_fallback', 'missing_workflow_graph', 'generic_workflow', 'missing_section', 'thin_playbook', 'pricing_not_modeled', 'supplier_bill_collapsed'];
  const missing = required.filter((code) => !codes.has(code));
  if (result.acceptable || missing.length) {
    console.error('quality gate did not reject the V2 Harbor report', missing, result.failures);
    process.exit(1);
  }
  console.log(`assessment-quality rejected V2 Harbor with ${result.failures.length} findings, ${result.word_count} words`);
  for (const code of required) console.log(`  ${code}`);
}

main();
