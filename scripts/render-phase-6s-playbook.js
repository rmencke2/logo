#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { weeklyLabor, money } = require('../services/assessmentEngine/finance');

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
  return `<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

function renderMarkdown(markdown) {
  const lines = String(markdown || '').split('\n');
  const parts = [];
  let index = 0;
  let inCode = false;
  let code = [];
  let list = [];
  let ordered = [];

  function flushList() {
    if (list.length) {
      parts.push(`<ul>${list.map((item) => `<li>${inline(item)}</li>`).join('')}</ul>`);
      list = [];
    }
    if (ordered.length) {
      parts.push(`<ol>${ordered.map((item) => `<li>${inline(item)}</li>`).join('')}</ol>`);
      ordered = [];
    }
  }

  while (index < lines.length) {
    const line = lines[index];
    if (line.startsWith('```')) {
      flushList();
      if (inCode) {
        parts.push(`<pre class="tree">${escapeHtml(code.join('\n'))}</pre>`);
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
      if (ordered.length) flushList();
      list.push(line.replace(/^\s*[-*] /, ''));
      index += 1;
      continue;
    }
    if (/^\s*\d+\. /.test(line)) {
      if (list.length) flushList();
      ordered.push(line.replace(/^\s*\d+\. /, ''));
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

function wrap(label, width) {
  const words = String(label || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > width && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

function box(x, y, w, h, role, label) {
  const lines = wrap(label, 42);
  const text = lines.map((line, index) => (
    `<text x="${x + 10}" y="${y + 28 + index * 14}" font-size="12" font-family="sans-serif" fill="#1c1917">${escapeHtml(line)}</text>`
  )).join('');
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#fffdf9" stroke="#C65D3B"/><text x="${x + 10}" y="${y + 14}" font-size="10" font-family="sans-serif" fill="#C65D3B">${escapeHtml(role)}</text>${text}`;
}

function renderWorkflowDiagram(graph) {
  const nodes = Object.fromEntries((graph.nodes || []).map((node) => [node.id, node]));
  const width = 760;
  const height = 620;
  const main = ['t', 'c', 'd', 'x', 'p', 'o'];
  const boxes = main.map((id, index) => box(24, 16 + index * 96, 430, 72, nodes[id].role, nodes[id].label)).join('');
  const exception = box(490, 208, 246, 120, nodes.e.role, nodes.e.label);
  const arrows = main.slice(0, -1).map((_, index) => {
    const y1 = 88 + index * 96;
    const y2 = 112 + index * 96;
    return `<line x1="239" y1="${y1}" x2="239" y2="${y2}" stroke="#C65D3B" stroke-width="1.6" marker-end="url(#arrow)"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Supplier bill workflow">
    <defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#C65D3B"/></marker></defs>
    ${boxes}${exception}${arrows}
    <line x1="454" y1="244" x2="490" y2="244" stroke="#C65D3B" stroke-width="1.6" marker-end="url(#arrow)"/>
    <text x="458" y="236" font-size="11" font-family="sans-serif" fill="#44403c">no / reject</text>
    <text x="250" y="104" font-size="11" font-family="sans-serif" fill="#44403c">received</text>
    <text x="250" y="200" font-size="11" font-family="sans-serif" fill="#44403c">classified</text>
    <text x="250" y="296" font-size="11" font-family="sans-serif" fill="#44403c">yes</text>
    <text x="250" y="392" font-size="11" font-family="sans-serif" fill="#44403c">draft ready</text>
    <text x="250" y="488" font-size="11" font-family="sans-serif" fill="#44403c">approved</text>
  </svg>`;
}

function renderDecisionTree() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="360" viewBox="0 0 760 360" role="img" aria-label="Decision sequence">
    ${box(20, 16, 230, 70, 'start', 'Classify, time, and record QuickBooks plans')}
    ${box(270, 16, 230, 70, '1', 'Test native QuickBooks bill upload')}
    ${box(520, 16, 220, 70, 'keep', 'If native creates a reviewable unpaid bill and time falls, keep native capture')}
    ${box(20, 150, 230, 78, '2', 'If native fails, evaluate Dext with a written quote')}
    ${box(270, 150, 230, 78, '3', 'If Dext is unfit, evaluate AutoEntry')}
    ${box(520, 150, 220, 78, 'fallback', 'If no option passes, keep improved manual processing')}
    <line x1="250" y1="51" x2="270" y2="51" stroke="#C65D3B" stroke-width="1.6"/>
    <line x1="500" y1="51" x2="520" y2="51" stroke="#C65D3B" stroke-width="1.6"/>
    <line x1="385" y1="86" x2="135" y2="150" stroke="#C65D3B" stroke-width="1.6"/>
    <line x1="250" y1="189" x2="270" y2="189" stroke="#C65D3B" stroke-width="1.6"/>
    <line x1="500" y1="189" x2="520" y2="189" stroke="#C65D3B" stroke-width="1.6"/>
    <text x="300" y="120" font-size="11" font-family="sans-serif" fill="#44403c">native fails</text>
  </svg>`;
}

function assertRecord(record, markdown) {
  const failures = [];
  const combined = weeklyLabor({ people: 1, hours_per_week: 6, hourly_rate_usd: 45 });
  if (combined !== 270) failures.push('combined_weekly_math');
  if (record.recommendation_status !== 'promising_conditional') failures.push('status');
  if (record.preferred_product !== null) failures.push('preferred_product');
  if (record.purchase_authorized !== false) failures.push('purchase');
  if (record.finance.combined_weekly_labor_usd !== 270) failures.push('weekly');
  if (record.finance.combined_scenarios.find((item) => item.id === 'base').monthly_usd !== 468) failures.push('combined_monthly');
  if (record.finance.recoverable_bill_capacity.find((item) => item.id === 'base').monthly_usd !== 280.8) failures.push('bill_base');
  if (money(270 * 0.6) !== 162) failures.push('eligible_base');
  if (record.clarification_questions.some((item) => item.harbor_answer !== null)) failures.push('invented_answers');
  if (record.clarification_questions.length > 5) failures.push('too_many_questions');
  if (!markdown.includes('classifies a redacted sample into unpaid supplier bills, sales invoices, and paid receipts')) failures.push('first_action');
  if (!markdown.includes('evaluate Dext first')) failures.push('specialist');
  if (!markdown.includes('$280.80')) failures.push('finance_print');
  if (markdown.includes('services/assessmentEngine/fixtures.js')) failures.push('repo_path');
  if (markdown.startsWith('# Harbor Ledger supplier-bill implementation playbook') === false) failures.push('title');
  if (/^Internal candidate/m.test(markdown.split('\n').slice(0, 4).join('\n'))) failures.push('qa_opening');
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
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Harbor Ledger supplier bill playbook</title>
  <style>
    @page { size: letter; margin: 0.65in; }
    body { font-family: Georgia, serif; color: #1c1917; background: #f6f1e8; margin: 0; }
    main { max-width: 920px; margin: 0 auto; padding: 28px 24px 48px; background: #fffdf9; }
    h1 { font-family: sans-serif; font-size: 28px; line-height: 1.2; margin: 0 0 12px; }
    h2 { font-family: sans-serif; font-size: 20px; margin: 28px 0 10px; page-break-after: avoid; }
    h3 { font-family: sans-serif; font-size: 16px; margin: 18px 0 8px; page-break-after: avoid; }
    p, li { line-height: 1.45; }
    .table-wrap { overflow-x: auto; margin: 12px 0 20px; }
    table { border-collapse: collapse; width: 100%; font-size: 12.5px; }
    th, td { border: 1px solid #d6d3d1; padding: 6px 8px; vertical-align: top; text-align: left; }
    th { background: #f5efe6; }
    pre.tree { background: #f5efe6; padding: 12px; overflow: auto; font-size: 12px; page-break-inside: avoid; }
    .diagram { margin: 12px 0 20px; page-break-inside: avoid; }
    .footer { margin-top: 36px; padding-top: 12px; border-top: 1px solid #d6d3d1; font-family: sans-serif; font-size: 12px; color: #57534e; }
    @media print {
      body { background: white; }
      main { max-width: none; padding: 0; }
      h2 { break-after: avoid; }
      table, .diagram, pre.tree { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <main>
    ${renderMarkdown(markdown.split('## 5. Current and proposed workflow')[0])}
    <h2>Decision and workflow diagrams</h2>
    <div class="diagram">${renderDecisionTree()}</div>
    <div class="diagram">${renderWorkflowDiagram(record.workflow)}</div>
    ${renderMarkdown(`## 5. Current and proposed workflow${markdown.split('## 5. Current and proposed workflow')[1] || ''}`)}
    <p class="footer">Internal release marking: owner-review candidate. Not a customer-approved deliverable. Not approved for purchase. Synthetic Harbor Ledger profile. Promising conditional. Preferred product for purchase: none.</p>
  </main>
</body>
</html>
`;
  fs.writeFileSync(HTML, html);
  process.stdout.write(`${HTML}\n`);
}

main();
