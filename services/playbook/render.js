'use strict';

const { asArray } = require('./contract');

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
}

function money(value) {
  if (value == null || Number.isNaN(Number(value))) return 'unknown';
  return `$${Number(value).toFixed(2).replace(/\.00$/, '')}`;
}

function list(items, render) {
  return asArray(items).map((item) => `- ${render ? render(item) : item}`).join('\n');
}

function renderMarkdown(record) {
  const finance = record.finance || {};
  const base = asArray(finance.recoverable_capacity).find((item) => item.id === 'base');
  const lines = [
    `# ${record.company_name} ${record.opportunity_id} implementation playbook`,
    '',
    `Personalized implementation guidance for one opportunity. ${record.synthetic_profile ? 'Synthetic profile.' : ''}`.trim(),
    '',
    'This playbook does not configure a live account, negotiate a vendor contract, or guarantee production results.',
    '',
    '## 1. Executive summary',
    '',
    `**Opportunity.** ${record.business_opportunity || ''}`,
    '',
    `**Target outcome.** ${record.target_outcome || ''}`,
    '',
    `**Preferred strategy.** ${record.strategy?.decision || ''}`,
    '',
    `**Immediate action.** ${record.strategy?.first_action || ''}`,
    '',
    `**Status.** ${record.recommendation_status}. Purchase authorized: no.`,
    '',
    base ? `**Planning value.** Base recoverable capacity is ${money(base.monthly_usd)} a month. That figure is capacity, not cash savings.` : '',
    '',
    '## 2. Clarification questions',
    '',
    '| Question | Why it matters | Answer |',
    '|---|---|---|',
    ...asArray(record.clarification_questions).map((item) => `| ${item.question} | ${item.why} | unknown |`),
    '',
    '### Conditional branches',
    '',
    list(record.conditional_branches, (item) => item.branch || item),
    '',
    '## 3. Customer facts, hypotheses, and assumptions',
    '',
    '### Confirmed facts',
    '',
    list(Object.entries(record.customer_facts || {}).map(([key, value]) => `${key}: ${Array.isArray(value) ? JSON.stringify(value) : value}`)),
    '',
    '### Hypotheses and assumptions',
    '',
    list(record.hypotheses_and_assumptions, (item) => (typeof item === 'string' ? item : item.statement || JSON.stringify(item))),
    '',
    '## 4. Strategy and alternatives',
    '',
    record.strategy?.why || '',
    '',
    `Stop condition: ${record.strategy?.stop_condition || ''}`,
    '',
    list(record.strategy?.sequence, (item) => (typeof item === 'string' ? item : item.step || JSON.stringify(item))),
    '',
    '### Alternatives',
    '',
    list(record.alternatives, (item) => `${item.name || item.product}: ${item.role || item.status || ''} ${item.reason || ''}`.trim()),
    '',
    '## 5. Capability requirements and product comparison',
    '',
    list(record.capability_requirements, (item) => `${item.capability || item.id}: ${item.status || ''} ${item.note || ''}`.trim()),
    '',
    '| Option | Status | Evidence | Commercial note |',
    '|---|---|---|---|',
    ...asArray(record.product_comparisons).map((item) => `| ${item.name || item.product} | ${item.status || ''} | ${item.evidence || item.note || ''} | ${item.commercial || ''} |`),
    '',
    '## 6. Commercial information',
    '',
    typeof record.commercial_information === 'string'
      ? record.commercial_information
      : list(Object.entries(record.commercial_information || {}).map(([key, value]) => `${key}: ${typeof value === 'string' ? value : JSON.stringify(value)}`)),
    '',
    '## 7. Current and proposed workflow',
    '',
    record.workflows?.current || '',
    '',
    list(record.workflows?.proposed?.nodes, (node) => `${node.role}: ${node.label}`),
    '',
    '## 8. Configuration, approval, and exceptions',
    '',
    list(record.configuration_guidance?.steps || record.configuration_guidance, (item) => (typeof item === 'string' ? item : item.step || JSON.stringify(item))),
    '',
    typeof record.human_approval_and_exceptions === 'string'
      ? record.human_approval_and_exceptions
      : list(record.human_approval_and_exceptions?.rules || record.human_approval_and_exceptions, (item) => (typeof item === 'string' ? item : JSON.stringify(item))),
    '',
    '## 9. Implementation checklist, pilot, and measurement',
    '',
    list(record.implementation_checklist, (item) => (typeof item === 'string' ? item : item.step || JSON.stringify(item))),
    '',
    list(record.pilot_test_suite, (item) => (typeof item === 'string' ? item : `${item.id || ''} ${item.expected || item.test || ''}`.trim())),
    '',
    typeof record.measurement_toolkit === 'string' ? record.measurement_toolkit : JSON.stringify(record.measurement_toolkit),
    '',
    '## 10. Financial business case',
    '',
    `Weekly labor capacity: ${money(finance.weekly_labor_usd)}.`,
    '',
    finance.eligible_workload?.note || '',
    '',
    '| Case | Eligible share | Recovery share | Monthly capacity |',
    '|---|---:|---:|---:|',
    ...asArray(finance.recoverable_capacity).map((item) => `| ${item.id} | ${item.eligible_share} | ${item.recovery_share} | ${money(item.monthly_usd)} |`),
    '',
    finance.budget?.interpretation || '',
    '',
    'Capacity is not cash. Realizable cash savings are unknown.',
    '',
    '## 11. Go / no-go and roadmap',
    '',
    typeof record.go_no_go === 'string' ? record.go_no_go : list(record.go_no_go?.rules || record.go_no_go, (item) => (typeof item === 'string' ? item : JSON.stringify(item))),
    '',
    list(record.roadmap, (item) => (typeof item === 'string' ? item : `${item.when || ''} ${item.action || item.step || ''}`.trim())),
    '',
    '## 12. Evidence ledger and outstanding decisions',
    '',
    list(record.evidence_ledger, (item) => `${item.claim || item.id}: ${item.url || ''}`),
    '',
    list(record.outstanding_decisions, (item) => `${item.decision || item.question}: ${item.validation || item.owner || ''}`),
    '',
    '## 13. Toolkit and customer effort eliminated',
    '',
    'Open the toolkit index delivered with this playbook. Generated files:',
    '',
    list(record.toolkit?.files || record.toolkit, (item) => (typeof item === 'string' ? item : item.file || item.id)),
    '',
    typeof record.customer_effort_eliminated === 'string'
      ? record.customer_effort_eliminated
      : list(record.customer_effort_eliminated?.research_completed || record.customer_effort_eliminated, (item) => (typeof item === 'string' ? item : JSON.stringify(item))),
    '',
  ];
  return lines.filter((line, index, all) => !(line === '' && all[index - 1] === '')).join('\n');
}

function inline(text) {
  return escapeHtml(text)
    .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

function isTableSeparator(line) {
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
}

function renderMarkdownHtml(markdown) {
  const lines = String(markdown || '').split('\n');
  const parts = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (/^\|/.test(line)) {
      const table = [];
      while (index < lines.length && /^\|/.test(lines[index])) {
        table.push(lines[index]);
        index += 1;
      }
      const rows = table.filter((row) => !isTableSeparator(row)).map((row) => row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim()));
      if (rows.length) {
        const head = rows[0].map((cell) => `<th>${inline(cell)}</th>`).join('');
        const body = rows.slice(1).map((row) => `<tr>${row.map((cell) => `<td>${inline(cell)}</td>`).join('')}</tr>`).join('');
        parts.push(`<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`);
      }
      continue;
    }
    if (/^### /.test(line)) parts.push(`<h3>${inline(line.slice(4))}</h3>`);
    else if (/^## /.test(line)) parts.push(`<h2>${inline(line.slice(3))}</h2>`);
    else if (/^# /.test(line)) parts.push(`<h1>${inline(line.slice(2))}</h1>`);
    else if (/^- /.test(line)) parts.push(`<p>• ${inline(line.slice(2))}</p>`);
    else if (line.trim()) parts.push(`<p>${inline(line)}</p>`);
    index += 1;
  }
  return parts.join('\n');
}

function renderHtml(record, markdown) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(record.company_name)} ${escapeHtml(record.opportunity_id)} playbook</title>
  <style>
    @page { size: letter; margin: 0.65in; }
    body { font-family: Georgia, serif; color: #1c1917; background: #f6f1e8; margin: 0; }
    main { max-width: 920px; margin: 0 auto; padding: 28px 24px 48px; background: #fffdf9; }
    h1, h2, h3 { font-family: sans-serif; }
    table { border-collapse: collapse; width: 100%; font-size: 13px; margin: 12px 0 20px; }
    th, td { border: 1px solid #d6d3d1; padding: 6px 8px; vertical-align: top; text-align: left; }
    th { background: #f5efe6; }
    .footer { margin-top: 36px; font-family: sans-serif; font-size: 12px; color: #57534e; }
  </style>
</head>
<body>
  <main>
    ${renderMarkdownHtml(markdown)}
    <p><a href="toolkit/index.html">Open the implementation toolkit</a></p>
    <p class="footer">Internal release marking: owner-review candidate. Not a customer-approved deliverable. Not approved for purchase. Status: ${escapeHtml(record.recommendation_status)}.</p>
  </main>
</body>
</html>`;
}

function assertParity(record, markdown, html) {
  const failures = [];
  const decision = record.strategy?.decision || '';
  if (decision && !markdown.includes(decision.slice(0, 40))) failures.push('markdown missing decision');
  if (decision && !html.includes(escapeHtml(decision.slice(0, 40))) && !html.includes(decision.slice(0, 40))) {
    failures.push('html missing decision');
  }
  if (record.finance?.weekly_labor_usd != null && !markdown.includes(String(record.finance.weekly_labor_usd)) && !markdown.includes(money(record.finance.weekly_labor_usd))) {
    failures.push('markdown missing weekly labor');
  }
  if (!html.includes('toolkit/index.html')) failures.push('html missing toolkit link');
  if (markdown.includes('services/') || markdown.includes('docs/assessment/phase-6s')) failures.push('repository path in customer markdown');
  return failures;
}

module.exports = { renderMarkdown, renderHtml, assertParity };
