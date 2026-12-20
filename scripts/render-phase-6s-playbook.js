#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { renderWorkflowSvg } = require('../services/assessmentEngine/workflowSvg');

const ROOT = path.join(__dirname, '..');
const RECORD = path.join(ROOT, 'docs/assessment/phase-6s/harbor-supplier-bill-playbook.json');
const MARKDOWN = path.join(ROOT, 'docs/assessment/phase-6s/Harbor-Ledger-Supplier-Bill-Playbook.md');
const HTML = path.join(ROOT, 'docs/assessment/phase-6s/Harbor-Ledger-Supplier-Bill-Playbook.html');

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[char]));
}

function inline(text) {
  return escapeHtml(text)
    .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

function isTableSeparator(line) {
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
}

function isTableRow(line) {
  return /^\s*\|.+\|\s*$/.test(line);
}

function renderTable(lines) {
  const rows = lines
    .filter((line) => !isTableSeparator(line))
    .map((line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim()));
  if (!rows.length) return '';
  const head = rows[0].map((cell) => `<th>${inline(cell)}</th>`).join('');
  const body = rows.slice(1).map((row) => `<tr>${row.map((cell) => `<td>${inline(cell)}</td>`).join('')}</tr>`).join('');
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

function renderMarkdown(markdown) {
  const lines = String(markdown || '').split('\n');
  const parts = [];
  let index = 0;
  let inCode = false;
  let code = [];
  let list = [];

  function flushList() {
    if (!list.length) return;
    parts.push(`<ul>${list.map((item) => `<li>${inline(item)}</li>`).join('')}</ul>`);
    list = [];
  }

  while (index < lines.length) {
    const line = lines[index];
    if (line.startsWith('```')) {
      flushList();
      if (inCode) {
        parts.push(`<pre>${escapeHtml(code.join('\n'))}</pre>`);
        code = [];
        inCode = false;
      } else {
        inCode = true;
      }
      index += 1;
      continue;
    }
    if (inCode) {
      code.push(line);
      index += 1;
      continue;
    }
    if (isTableRow(line) && index + 1 < lines.length && isTableSeparator(lines[index + 1])) {
      flushList();
      const table = [line, lines[index + 1]];
      index += 2;
      while (index < lines.length && isTableRow(lines[index])) {
        table.push(lines[index]);
        index += 1;
      }
      parts.push(renderTable(table));
      continue;
    }
    if (/^\s*[-*] /.test(line)) {
      list.push(line.replace(/^\s*[-*] /, ''));
      index += 1;
      continue;
    }
    flushList();
    if (!line.trim()) {
      index += 1;
      continue;
    }
    if (line.startsWith('# ')) parts.push(`<h1>${inline(line.slice(2))}</h1>`);
    else if (line.startsWith('## ')) parts.push(`<h2>${inline(line.slice(3))}</h2>`);
    else if (line.startsWith('### ')) parts.push(`<h3>${inline(line.slice(4))}</h3>`);
    else parts.push(`<p>${inline(line)}</p>`);
    index += 1;
  }
  flushList();
  return parts.join('\n');
}

function assertRecord(record, markdown) {
  const failures = [];
  if (record.recommendation_status !== 'promising_conditional') failures.push('status');
  if (record.preferred_product !== null) failures.push('preferred_product');
  if (record.purchase_authorized !== false) failures.push('purchase');
  if (record.finance.weekly_labor_usd !== 270) failures.push('weekly');
  if (record.finance.scenarios.find((item) => item.id === 'base').monthly_usd !== 468) failures.push('monthly');
  if (!markdown.includes('classifies a redacted sample into unpaid supplier bills, sales invoices, and paid receipts')) failures.push('first_action');
  if (!markdown.includes('evaluate Dext first')) failures.push('specialist');
  if (!markdown.includes('$270') || !markdown.includes('$468')) failures.push('finance_print');
  if (failures.length) {
    const error = new Error(`Playbook render parity failed: ${failures.join(', ')}`);
    error.failures = failures;
    throw error;
  }
}

function main() {
  const record = JSON.parse(fs.readFileSync(RECORD, 'utf8'));
  const markdown = fs.readFileSync(MARKDOWN, 'utf8');
  assertRecord(record, markdown);
  const diagram = renderWorkflowSvg(record.workflow);
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Harbor Ledger supplier bill playbook</title>
  <style>
    body { font-family: Georgia, serif; color: #1c1917; background: #f6f1e8; margin: 0; }
    main { max-width: 920px; margin: 0 auto; padding: 32px 24px 64px; background: #fffdf9; }
    h1, h2, h3 { font-family: sans-serif; }
    .banner { background: #7f1d1d; color: white; padding: 10px 14px; font-family: sans-serif; font-size: 14px; }
    table { border-collapse: collapse; width: 100%; margin: 12px 0 20px; font-size: 14px; }
    th, td { border: 1px solid #d6d3d1; padding: 6px 8px; vertical-align: top; text-align: left; }
    th { background: #f5efe6; }
    pre { background: #f5efe6; padding: 12px; overflow: auto; }
    .diagram { margin: 16px 0 24px; }
    .meta { font-family: sans-serif; font-size: 13px; color: #44403c; }
  </style>
</head>
<body>
  <main>
    <div class="banner">Internal QA candidate for owner review. Not a customer deliverable. Not approved for purchase. Synthetic Harbor Ledger profile.</div>
    <p class="meta">Canonical status: ${escapeHtml(record.recommendation_status)}. Preferred product: none. Purchase authorized: no. First baseline: native QuickBooks Online bill upload. Preferred specialist to evaluate if native fails: Dext.</p>
    <div class="diagram">${diagram}</div>
    ${renderMarkdown(markdown)}
  </main>
</body>
</html>
`;
  fs.writeFileSync(HTML, html);
  process.stdout.write(`${HTML}\n`);
}

main();
