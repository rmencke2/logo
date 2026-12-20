'use strict';

const fs = require('fs');
const path = require('path');
const { renderHtml } = require('../services/assessmentEngine/html');
const { attachCommercial } = require('../services/assessmentEngine/seniorAdvisor');

const ROOT = path.join(__dirname, '..');
const REPORT = path.join(ROOT, 'docs/assessments/internal-qa/live/phase-6r/harbor-ledger-d.json');

function main() {
  const report = JSON.parse(fs.readFileSync(REPORT, 'utf8'));
  report.finance = attachCommercial(JSON.parse(JSON.stringify(report.finance)), report.recommendations, report.profile);
  report.run = { live_validation: true, outcome: 'rejected' };
  report.methodology = { ...(report.methodology || {}), model_called: true, live_validation: true };
  const html = renderHtml(report);
  const checks = {
    live_banner: /This live model output was rejected/.test(html) && !/Not a live model assessment/.test(html),
    monthly_capacity: />468</.test(html),
    workflow_diagram: /<svg /.test(html),
    markdown_bold: /<strong>/.test(html) && !/\*\*Supplier bills/.test(html),
    markdown_table: /<table>/.test(html),
    markdown_links: /<a href="https:\/\/help\.autoentry\.com/.test(html),
    no_unrelated_sources: !/win-rar\.com|cnn\.com|invoice-generator\.com/.test(html),
  };
  const failed = Object.entries(checks).filter(([, ok]) => !ok).map(([name]) => name);
  console.log(JSON.stringify({ checks, failed }, null, 2));
  if (failed.length) process.exit(1);
}

main();
