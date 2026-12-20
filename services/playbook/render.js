'use strict';

const { asArray } = require('./contract');

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
}

function textOf(value) {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(textOf).filter(Boolean).join('; ');
  const preferred = [
    'title', 'decision', 'path', 'option', 'name', 'product', 'capability', 'id',
    'action', 'step', 'question', 'claim', 'statement', 'summary', 'evaluation',
    'fit', 'acceptance', 'expected', 'reason', 'note', 'why', 'validation',
    'published_information', 'deliverable', 'scope',
  ];
  const bits = [];
  for (const key of preferred) {
    if (value[key] != null && value[key] !== '') bits.push(textOf(value[key]));
  }
  for (const key of ['published', 'applicability', 'fit', 'supports', 'documented', 'conditional', 'limits']) {
    if (value[key] != null && value[key] !== '' && !preferred.includes(key)) bits.push(textOf(value[key]));
  }
  if (bits.length) return bits.join(' — ');
  return Object.entries(value)
    .filter(([, item]) => item != null && item !== '')
    .map(([key, item]) => `${key}: ${textOf(item)}`)
    .join('; ');
}

function humanGate(value) {
  if (value === 'ledger_post') return 'a person posts the ledger';
  if (value === 'no_refund_no_order_edit') return 'a person handles refunds and order edits';
  return value || 'a person approves the consequential action';
}

function forbiddenLabel(value) {
  return ({
    auto_post_ledger: 'automatic ledger post',
    auto_send: 'automatic send',
    auto_refund: 'automatic refund',
    auto_order_edit: 'automatic order edit',
  })[value] || value;
}

function workloadLine(record) {
  const workflow = (record.customer_facts?.workflows || [])[0];
  if (!workflow) return '';
  return `**Confirmed workload.** ${workflow.statement} ${workflow.hours_per_week} hours a week at $${workflow.hourly_rate_usd}. Volume: ${workflow.volume || 'unknown'}.`;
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
    `**Opportunity.** ${textOf(record.business_opportunity)}`,
    '',
    workloadLine(record),
    '',
    `**Target outcome.** ${textOf(record.target_outcome)}`,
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
    list((record.customer_facts?.workflows || []).map((workflow) => `${workflow.statement} Hours: ${workflow.hours_per_week}. Rate: $${workflow.hourly_rate_usd}. Volume: ${workflow.volume || 'unknown'}. Human gate: ${humanGate(workflow.human_gate)}.`)),
    list([
      `Company: ${record.customer_facts?.company_name}`,
      record.customer_facts?.industry ? `Industry: ${record.customer_facts.industry}.` : '',
      record.customer_facts?.business_model ? `Business model: ${record.customer_facts.business_model}` : '',
      `Stack: ${(record.customer_facts?.stack || []).join(', ')}`,
      `People: ${record.customer_facts?.people}. Region: ${record.customer_facts?.region}. Technical capacity: ${record.customer_facts?.technical}.`,
      `Budget: $${record.customer_facts?.budget_monthly_usd} a month for new software. Horizon: ${record.customer_facts?.horizon_days} days.`,
      `Forbidden: ${(record.customer_facts?.forbidden || []).map(forbiddenLabel).join(', ')}`,
    ].filter(Boolean)),
    '',
    '### Hypotheses and assumptions',
    '',
    list(record.hypotheses_and_assumptions, (item) => textOf(item)),
    '',
    '## 4. Strategy and alternatives',
    '',
    record.strategy?.why || '',
    '',
    `Stop condition: ${record.strategy?.stop_condition || ''}`,
    '',
    list(record.strategy?.sequence, (item) => textOf(item)),
    '',
    '### Alternatives',
    '',
    list(record.alternatives, (item) => textOf(item)),
    '',
    '## 5. Capability requirements and product comparison',
    '',
    list(record.capability_requirements, (item) => textOf(item)),
    '',
    '| Option | Fit or status | Evidence |',
    '|---|---|---|',
    ...asArray(record.product_comparisons).map((item) => `| ${textOf(item.option || item.name || item.product)} | ${textOf(item.disposition || item.fit || item.status || item.applicability || '')} | ${textOf(item.documented || item.extract_document_data || item.evidence || item.note || item.supports || item.unverified || item)} |`),
    '',
    '## 6. Commercial information',
    '',
    typeof record.commercial_information === 'string'
      ? record.commercial_information
      : [
        list(record.commercial_decision_record?.applicable_product_options, (item) => `${item.product}: ${item.status}. ${item.reason}`),
        list(record.commercial_information?.canonical_narrative, (item) => item),
        record.commercial_information?.applicability || '',
        record.configuration_guidance?.documented_path
          ? `Documented path: ${record.configuration_guidance.documented_path.path} Source: ${record.configuration_guidance.documented_path.source_url}`
          : '',
      ].filter(Boolean).join('\n'),
    '',
    '## 7. Current and proposed workflow',
    '',
    textOf(record.workflows?.current),
    '',
    list(record.workflows?.proposed?.nodes, (node) => `${node.role}: ${node.label}`),
    '',
    '## 8. Configuration, approval, and exceptions',
    '',
    Array.isArray(record.configuration_guidance?.steps || record.configuration_guidance)
      ? list(record.configuration_guidance?.steps || record.configuration_guidance, (item) => textOf(item))
      : textOf(record.configuration_guidance),
    '',
    typeof record.human_approval_and_exceptions === 'string'
      ? record.human_approval_and_exceptions
      : Array.isArray(record.human_approval_and_exceptions?.rules || record.human_approval_and_exceptions)
        ? list(record.human_approval_and_exceptions?.rules || record.human_approval_and_exceptions, (item) => textOf(item))
        : textOf(record.human_approval_and_exceptions),
    '',
    '## 9. Implementation checklist, pilot, and measurement',
    '',
    list(record.implementation_checklist, (item) => textOf(item)),
    '',
    list(record.pilot_test_suite, (item) => (typeof item === 'string' ? item : [item.id, item.setup, item.pass || item.expected].filter(Boolean).join(' — '))),
    '',
    textOf(record.measurement_toolkit),
    '',
    '## 10. Financial business case',
    '',
    `Weekly labor capacity: ${money(finance.weekly_labor_usd)}.`,
    finance.annual_labor_capacity_usd != null ? `Annual combined capacity: ${money(finance.annual_labor_capacity_usd)}.` : '',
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
    typeof record.go_no_go === 'string'
      ? record.go_no_go
      : Array.isArray(record.go_no_go?.rules || record.go_no_go)
        ? list(record.go_no_go?.rules || record.go_no_go, (item) => textOf(item))
        : textOf(record.go_no_go),
    '',
    list(record.roadmap, (item) => textOf(item)),
    '',
    '## 12. Evidence ledger and outstanding decisions',
    '',
    list(record.evidence_ledger, (item) => `${item.id || ''} ${item.claim || item.name || 'Official page'}: ${item.url || item.source_url || ''}`),
    '',
    list(record.outstanding_decisions, (item) => textOf(item)),
    '',
    '## 13. Toolkit and customer effort eliminated',
    '',
    'Open the toolkit index delivered with this playbook. Generated files:',
    '',
    list(record.toolkit?.files || record.toolkit, (item) => (typeof item === 'string' ? item : item.file || item.id)),
    '',
    typeof record.customer_effort_eliminated === 'string'
      ? record.customer_effort_eliminated
      : list(record.customer_effort_eliminated?.research_completed || record.customer_effort_eliminated, (item) => textOf(item)),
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
