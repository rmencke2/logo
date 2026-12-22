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
  if (value === 'person_sends') return 'a person sends every reply';
  if (value === 'seller_saves') return 'a person saves the note';
  return value || 'a person approves the consequential action';
}

function forbiddenLabel(value) {
  return ({
    auto_post_ledger: 'automatic ledger post',
    auto_send: 'automatic send',
    auto_refund: 'automatic refund',
    auto_order_edit: 'automatic order edit',
    payment_data: 'payment data in prompts',
  })[value] || value;
}

function workloadLine(record) {
  const workflows = record.customer_facts?.workflows || [];
  const workflow = workflows.find((item) => item.id === record.opportunity_id) || workflows[0];
  if (!workflow) return '';
  const hours = workflow.hours_are_total
    ? `${workflow.hours_per_week} hours a week in total`
    : (workflow.people > 1 ? `${workflow.hours_per_week} hours a week each` : `${workflow.hours_per_week} hours a week`);
  return `**Confirmed workload.** ${workflow.statement} ${hours} at $${workflow.hourly_rate_usd}. Volume: ${workflow.volume || 'unknown'}.`;
}

function money(value) {
  if (value == null || Number.isNaN(Number(value))) return 'unknown';
  const amount = Number(value);
  const formatted = amount.toLocaleString('en-US', { minimumFractionDigits: amount % 1 ? 2 : 0, maximumFractionDigits: 2 });
  return `$${formatted}`;
}

function percent(value) {
  if (value == null || Number.isNaN(Number(value))) return 'unknown';
  return `${Math.round(Number(value) * 100)}%`;
}

function sentenceCase(value) {
  const text = String(value || '');
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

function technicalLabel(value) {
  return value === 'none' ? 'no in-house engineer' : (value || 'unknown');
}

function plainBranch(value) {
  return String(value || '')
    .replace(/the record's/gi, 'the')
    .replace(/null remaining budget/gi, 'unknown remaining budget');
}

function plainKeys(text) {
  return String(text || '')
    .replace(/authorized_ledger_poster/g, 'authorized ledger poster')
    .replace(/ledger_post/g, 'a person posts the ledger')
    .replace(/auto_post_ledger/g, 'automatic ledger post')
    .replace(/auto_send/g, 'automatic send')
    .replace(/auto_refund/g, 'automatic refund');
}

function labelOf(value) {
  return plainKeys(String(value || '')).replace(/_/g, ' ');
}

function humanHypothesis(value) {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(humanHypothesis).filter(Boolean).join(' ');
  if (typeof value === 'object') {
    if (Array.isArray(value.hypotheses) || Array.isArray(value.planning_assumptions)) {
      return [
        ...(value.hypotheses || []).map((item) => `Hypothesis: ${humanHypothesis(item)}`),
        ...(value.planning_assumptions || []).map((item) => `Planning assumption: ${humanHypothesis(item)}`),
      ].join(' ');
    }
    return Object.entries(value)
      .filter(([, item]) => item != null && item !== '')
      .map(([key, item]) => `${labelOf(key)}: ${humanHypothesis(item)}`)
      .join(' ');
  }
  return String(value);
}

function hypothesisLines(value) {
  const items = Array.isArray(value) ? value : [value];
  const lines = [];
  for (const item of items) {
    if (item && typeof item === 'object' && (Array.isArray(item.hypotheses) || Array.isArray(item.planning_assumptions))) {
      for (const hypothesis of item.hypotheses || []) lines.push(`Hypothesis: ${hypothesis}`);
      for (const assumption of item.planning_assumptions || []) lines.push(`Planning assumption: ${assumption}`);
    } else if (item) {
      lines.push(humanHypothesis(item));
    }
  }
  return lines;
}

function capabilityLines(value) {
  const items = Array.isArray(value) ? value : [value];
  const lines = [];
  for (const item of items) {
    if (!item || typeof item !== 'object') {
      if (item) lines.push(String(item));
      continue;
    }
    if (Array.isArray(item.mandatory) || Array.isArray(item.optional)) {
      for (const row of item.mandatory || []) {
        lines.push(`Required: ${labelOf(row.id || row.capability)}. ${row.acceptance || row.requirement || row.note || ''}`.trim());
      }
      for (const row of item.optional || []) {
        lines.push(`Optional: ${labelOf(row.id || row.capability)}. ${row.acceptance || row.requirement || row.note || ''}`.trim());
      }
      continue;
    }
    lines.push(item.capability
      ? `${item.priority || item.status || 'requirement'}: ${labelOf(item.capability)}${item.requirement || item.note ? ` — ${item.requirement || item.note}` : ''}`
      : textOf(item));
  }
  return lines;
}

function workflowCurrent(value) {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  if (value.description || value.label) return value.description || value.label;
  const bits = [value.confirmed, value.not_observed].filter(Boolean);
  return bits.length ? bits.join(' ') : textOf(value);
}

function configurationLines(value) {
  if (value == null) return [];
  if (Array.isArray(value)) return value.map((item) => checklistLine(item));
  if (typeof value !== 'object') return [String(value)];
  const lines = [];
  if (Array.isArray(value.native)) {
    lines.push(value.native_label || 'Native QuickBooks Online path:');
    lines.push(...value.native);
  }
  if (Array.isArray(value.field_map)) {
    lines.push('Field map:');
    lines.push(...value.field_map);
  }
  if (value.duplicate_rule) lines.push(`Duplicate rule: ${value.duplicate_rule}`);
  if (value.permissions_and_rollback) lines.push(`Permissions and rollback: ${value.permissions_and_rollback}`);
  if (value.documented_path?.path) {
    lines.push(`Documented path: ${value.documented_path.path} Source: ${value.documented_path.source_url || ''}`);
  }
  if (Array.isArray(value.steps)) lines.push(...value.steps.map((item) => checklistLine(item)));
  return lines.length ? lines : [humanHypothesis(value)];
}

function approvalLines(value) {
  if (value == null) return [];
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.map((item) => textOf(item));
  const lines = [];
  if (value.roles_to_assign && typeof value.roles_to_assign === 'object') {
    lines.push('Roles to assign:');
    for (const [role, duty] of Object.entries(value.roles_to_assign)) {
      lines.push(`${labelOf(role)}: ${duty}`);
    }
  }
  if (Array.isArray(value.approval_record)) {
    lines.push(`Approval record: ${value.approval_record.join('; ')}.`);
  }
  if (Array.isArray(value.exception_handling)) {
    lines.push('Exception handling:');
    for (const item of value.exception_handling) {
      lines.push(`${item.case || item.id || 'Exception'}: ${item.action || textOf(item)}`);
    }
  }
  if (value.forbidden_actions) lines.push(`Forbidden actions: ${value.forbidden_actions}`);
  if (Array.isArray(value.rules)) lines.push(...value.rules.map((item) => textOf(item)));
  if (value.responsible_sender) lines.push(`Responsible sender: ${value.responsible_sender}`);
  if (Array.isArray(value.restricted_case_handling)) {
    lines.push('Restricted cases:');
    lines.push(...value.restricted_case_handling.map((item) => textOf(item)));
  }
  return lines.length ? lines : [textOf(value)];
}

function measurementLines(value) {
  if (value == null) return [];
  if (typeof value === 'string') return [value];
  const lines = [];
  if (value.comparison_design || value.design) lines.push(value.comparison_design || value.design);
  const rawMetrics = value.metrics;
  const metricList = Array.isArray(rawMetrics)
    ? rawMetrics
    : rawMetrics && typeof rawMetrics === 'object'
      ? Object.entries(rawMetrics).map(([name, definition]) => ({ name, definition }))
      : [];
  for (const metric of metricList) {
    if (typeof metric === 'string') lines.push(metric);
    else lines.push(`${metric.name}: ${metric.definition || metric.method || ''}`.trim());
  }
  return lines.length ? lines : [humanHypothesis(value)];
}

function goNoGoLines(value) {
  if (value == null) return [];
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.map((item) => textOf(item));
  if (Array.isArray(value.rules)) return value.rules.map((item) => textOf(item));
  const labels = {
    go_for_controlled_pilot: 'Go for a controlled pilot',
    go_to_continue: 'Go to continue',
    no_go: 'No-go',
    purchase_gate: 'Purchase gate',
    now: 'Now',
    live_pilot_gate: 'Live pilot gate',
    expansion_gate: 'Expansion gate',
    fallback: 'Fallback',
  };
  const lines = [];
  for (const [key, label] of Object.entries(labels)) {
    if (value[key]) lines.push(`${label}: ${value[key]}`);
  }
  return lines.length ? lines : [humanHypothesis(value)];
}

function outstandingLine(item) {
  if (typeof item === 'string') return item;
  const rawTitle = item.decision || labelOf(item.id).replace(/-/g, ' ');
  const title = rawTitle ? rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1) : rawTitle;
  const owner = item.owner ? ` Owner: ${labelOf(item.owner)}.` : '';
  const validation = item.validation || item.validation_procedure ? ` ${item.validation || item.validation_procedure}` : '';
  return `${title}.${owner}${validation}`.replace(/\.\./g, '.');
}

function applicabilityLabel(value) {
  return ({
    applicable_published_reference: 'Applicable published reference',
    applicable_quote_required: 'Applicable; written quote required',
    non_applicable_example: 'Non-applicable example',
    incumbent_published_reference: 'Incumbent published reference',
    held_published_reference: 'Held published reference',
  })[value] || labelOf(value);
}

function statusLabel(value) {
  return ({
    promising_conditional: 'promising conditional',
    held_later: 'held later',
    verified_ready: 'verified ready',
    confirmed_incompatible: 'confirmed incompatible',
    insufficient_evidence: 'insufficient evidence',
    available: 'available',
    unsupported: 'unsupported',
  })[value] || labelOf(value);
}

function billingLabel(value) {
  return ({
    month: 'Monthly',
    year_billed_or_shown_monthly: 'Annual plan shown as a monthly amount',
    pay_annually_display: 'Pay annually display on the retrieved page',
  })[value] || labelOf(value);
}

function implementationLines(facts) {
  const lines = [];
  for (const item of facts || []) {
    lines.push(`${item.product} — ${item.feature}: ${item.menu_or_configuration_path || 'No documented menu path'}.`);
    for (const step of item.setup_instructions || []) lines.push(step);
    if (item.expected_result) lines.push(`Expected result: ${item.expected_result}`);
    if (item.source_url) lines.push(`Source: ${item.source_url}`);
  }
  return lines;
}

function implementationMarkdown(facts) {
  return (facts || []).map((item) => {
    const lines = [`- ${item.product} — ${item.feature}: ${item.menu_or_configuration_path || 'No documented menu path'}.`];
    for (const step of item.setup_instructions || []) lines.push(`  - ${step}`);
    if (item.expected_result) lines.push(`  - Expected result: ${item.expected_result}`);
    if (item.source_url) lines.push(`  - Source: ${item.source_url}`);
    return lines.join('\n');
  }).join('\n');
}

function checklistLine(item) {
  if (typeof item === 'string') return item;
  const owner = item.owner ? `${item.owner}: ` : '';
  const task = item.task || item.step || item.action || item.instruction || '';
  const area = item.area ? `${item.area}: ` : '';
  const done = item.done_when ? ` Done when: ${item.done_when}` : '';
  return `${owner}${area}${task}${done}`.trim();
}

function testLine(item) {
  if (typeof item === 'string') return item;
  return [item.id, item.test || item.setup, item.pass || item.expected].filter(Boolean).join(' — ');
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
    `**Opportunity.** ${record.business_opportunity?.problem || textOf(record.business_opportunity)}`,
    '',
    workloadLine(record),
    '',
    `**Target outcome.** ${textOf(record.target_outcome)}`,
    '',
    `**Preferred strategy.** ${record.strategy?.decision || ''}`,
    '',
    `**Immediate action.** ${record.strategy?.first_action || ''}`,
    '',
    `**Status.** ${statusLabel(record.recommendation_status)}. ${record.implementation_ready ? 'The next action can start.' : ''} Purchase authorized: no.`.replace(/\s+/g, ' '),
    '',
    base ? `**Planning value.** Using a labeled ${percent(base.eligible_share)} eligible-workload assumption and a labeled ${percent(base.recovery_share)} recovery assumption, base recoverable ${record.opportunity_id === 'supplier-bills' ? 'bill ' : ''}capacity is ${money(base.monthly_usd)} a month. That figure is capacity, not cash savings.` : '',
    '',
    '## 2. Clarification questions',
    '',
    '| Question | Why it matters | Answer |',
    '|---|---|---|',
    ...asArray(record.clarification_questions).map((item) => `| ${item.question} | ${item.why} | unknown |`),
    '',
    '### Conditional branches',
    '',
    list(record.conditional_branches, (item) => plainBranch(item.branch || item)),
    '',
    '## 3. Customer facts, hypotheses, and assumptions',
    '',
    '### Confirmed facts',
    '',
    list((record.customer_facts?.workflows || []).map((workflow) => {
      const scope = workflow.id && workflow.id !== record.opportunity_id ? ' Outside this playbook.' : '';
      return `${workflow.statement} Hours: ${workflow.hours_per_week}. Rate: $${workflow.hourly_rate_usd}. Volume: ${workflow.volume || 'unknown'}. Human gate: ${humanGate(workflow.human_gate)}.${scope}`;
    })),
    list([
      `Company: ${record.customer_facts?.company_name}`,
      record.customer_facts?.industry ? `Industry: ${record.customer_facts.industry}.` : '',
      record.customer_facts?.business_model ? `Business model: ${record.customer_facts.business_model}` : '',
      `Stack: ${(record.customer_facts?.stack || []).join(', ')}`,
      `People: ${record.customer_facts?.people}. Region: ${record.customer_facts?.region}. Technical capacity: ${technicalLabel(record.customer_facts?.technical)}.`,
      `Budget: $${record.customer_facts?.budget_monthly_usd} a month for new software. Horizon: ${record.customer_facts?.horizon_days} days.`,
      `Forbidden: ${(record.customer_facts?.forbidden || []).map(forbiddenLabel).join(', ')}`,
    ].filter(Boolean)),
    '',
    '### Hypotheses and assumptions',
    '',
    list(hypothesisLines(record.hypotheses_and_assumptions)),
    '',
    '## 4. Strategy and alternatives',
    '',
    record.strategy?.why || '',
    '',
    `Stop condition: ${record.strategy?.stop_condition || ''}`,
    '',
    list(record.strategy?.sequence, (item) => textOf(item)),
    '',
    '### Decision diagram',
    '',
    diagramMarkdown(record),
    '',
    '### Alternatives',
    '',
    list(record.alternatives, (item) => {
      const name = item.option || item.name || item.path;
      const detail = item.use || item.role || item.tradeoff || item.disposition || '';
      return name ? `${name}: ${detail}` : textOf(item);
    }),
    '',
    '## 5. Capability requirements and product comparison',
    '',
    list(capabilityLines(record.capability_requirements)),
    '',
    '| Option | Fit or status | Why this rank |',
    '|---|---|---|',
    ...asArray(record.deliverable_completeness?.comparison_rows || record.commercial_decision_record?.applicable_product_options).map((item) => `| ${item.product} | ${statusLabel(item.status)} | ${item.rationale || item.reason || ''} |`),
    '',
    '## 6. Commercial information',
    '',
    '| Product | Applicability | Published plans or quote rule | Trial and billing | Source |',
    '|---|---|---|---|---|',
    ...asArray(record.deliverable_completeness?.commercial_rows).map((item) => `| ${item.product} | ${applicabilityLabel(item.applicability)} | ${[(item.plans || []).map((plan) => String(plan).replace(/\.$/, '')).join('; '), (item.add_ons || []).length ? `${/dext/i.test(item.product) ? 'Published add-ons, not the core practice price' : 'Published add-ons, not the core plan price'}: ${(item.add_ons || []).join('; ')}` : '', item.note].filter(Boolean).join('. ')} | ${[String(item.trial || '').replace(/\.$/, ''), billingLabel(item.billing_period)].filter(Boolean).map((part, index) => (index === 0 && part && !/[.!?]$/.test(part) ? `${part}.` : part)).join(' ')} | ${item.source_url ? `[Official page](${item.source_url})` : ''} |`),
    '',
    list(record.commercial_information?.canonical_narrative, (item) => item),
    '',
    list(record.published_residency_terms, (item) => `${item.published_term} Source: ${item.source_url}. This is documentation, not account proof.`),
    '',
    asArray(record.commercial_information?.canonical_narrative).some((item) => /Simple Start cannot publish|automatic publish|Fin answering/i.test(item))
      ? ''
      : list(record.deliverable_completeness?.restrictions, (item) => `${item.product}: ${item.documented_restriction} Required plan: ${item.required_subscription_plan || 'none stated'}. Source: ${item.source_url}`),
    '',
    list([
      ...(record.deliverable_completeness?.uncertainties || []),
      (record.deliverable_completeness?.commercial_rows || []).some((item) => item.product === 'Dext practice')
        ? 'If the firm has fewer than 10 clients, ask Dext whether a written practice quote is available below the published 10-client minimum. Do not assume a below-minimum price.'
        : '',
    ].filter(Boolean), (item) => item),
    '',
    record.configuration_guidance?.documented_path && !(record.implementation_facts || []).some((item) => item.menu_or_configuration_path && record.configuration_guidance.documented_path.path.includes(item.menu_or_configuration_path.split('→')[0].trim()))
      ? `Documented path: ${record.configuration_guidance.documented_path.path} Source: ${record.configuration_guidance.documented_path.source_url}`
      : '',
    '',
    '## 7. Current and proposed workflow',
    '',
    workflowCurrent(record.workflows?.current),
    '',
    list(record.workflows?.proposed?.nodes, (node) => `${sentenceCase(labelOf(node.role))}: ${node.label}`),
    '',
    '## 8. Configuration, approval, and exceptions',
    '',
    implementationMarkdown(record.implementation_facts),
    '',
    list(configurationLines(record.configuration_guidance)),
    '',
    list(approvalLines(record.human_approval_and_exceptions)),
    '',
    '## 9. Implementation checklist, pilot, and measurement',
    '',
    list(record.implementation_checklist, (item) => checklistLine(item)),
    '',
    list(record.pilot_test_suite, (item) => testLine(item)),
    '',
    list(measurementLines(record.measurement_toolkit)),
    '',
    '## 10. Financial business case',
    '',
    `Weekly labor capacity: ${money(finance.weekly_labor_usd)}.`,
    finance.annual_labor_capacity_usd != null ? `Annual combined capacity: ${money(finance.annual_labor_capacity_usd)}.` : '',
    '',
    finance.eligible_workload?.note || '',
    '',
    asArray(finance.combined_scenarios).length ? '| Combined case | Monthly capacity | Annual capacity |' : '',
    asArray(finance.combined_scenarios).length ? '|---|---:|---:|' : '',
    ...asArray(finance.combined_scenarios).map((item) => `| ${item.id} | ${money(item.monthly_usd)} | ${money(item.annual_usd)} |`),
    '',
    asArray(finance.eligible_workload?.cases).length ? '| Eligible case | Eligible share | Weekly capacity | Annual capacity |' : '',
    asArray(finance.eligible_workload?.cases).length ? '|---|---:|---:|---:|' : '',
    ...asArray(finance.eligible_workload?.cases).map((item) => `| ${item.id} | ${percent(item.eligible_share)} | ${money(item.weekly_usd)} | ${money(item.annual_usd)} |`),
    '',
    '| Case | Eligible share | Recovery share | Monthly capacity | Annual capacity |',
    '|---|---:|---:|---:|---:|',
    ...asArray(finance.recoverable_capacity).map((item) => `| ${item.id} | ${percent(item.eligible_share)} | ${percent(item.recovery_share)} | ${money(item.monthly_usd)} | ${money(item.annual_usd)} |`),
    '',
    ...laterComparisonLines(record),
    finance.budget?.interpretation || '',
    '',
    'Capacity is not cash. Realizable cash savings are unknown.',
    '',
    '## 11. Go / no-go and roadmap',
    '',
    list(goNoGoLines(record.go_no_go)),
    '',
    list(record.roadmap, (item) => (item.days ? `Days ${item.days}: ${item.deliverable || item.focus || item.milestone || textOf(item)}` : textOf(item))),
    '',
    '## 12. Evidence ledger and outstanding decisions',
    '',
    list(record.evidence_ledger, (item) => `${item.id || ''} ${item.claim || item.name || 'Official page'} (${item.role || 'supporting'}): ${item.url || item.source_url || ''}`),
    '',
    list(record.outstanding_decisions, (item) => outstandingLine(item)),
    '',
    '## 13. Toolkit and customer effort eliminated',
    '',
    'Open the toolkit index delivered with this playbook. Generated files:',
    '',
    list(record.toolkit?.files || record.toolkit, (item) => {
      const file = typeof item === 'string' ? item : item.file || item.id;
      return file ? `[${file}](toolkit/${file})` : '';
    }),
    '',
    typeof record.customer_effort_eliminated === 'string'
      ? record.customer_effort_eliminated
      : list(record.customer_effort_eliminated?.research_completed || record.customer_effort_eliminated, (item) => textOf(item)),
    '',
  ];
  return plainKeys(lines.filter((line, index, all) => !(line === '' && all[index - 1] === '')).join('\n'));
}

function wrapUrl(url) {
  return String(url).replace(/\//g, '/<wbr>');
}

function inline(text) {
  return escapeHtml(text)
    .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, (_, label, url) => `<a href="${url}">${label}</a>`)
    .replace(/\[([^\]]+)\]\((toolkit\/[^)\s]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s>])(https:\/\/[^\s<]+)/g, (_, prefix, url) => `${prefix}<a href="${url}">${wrapUrl(url)}</a>`);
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
        parts.push(`<div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`);
      }
      continue;
    }
    if (/^### /.test(line)) parts.push(`<h3>${inline(line.slice(4))}</h3>`);
    else if (/^## /.test(line)) parts.push(`<h2>${inline(line.slice(3))}</h2>`);
    else if (/^# /.test(line)) parts.push(`<h1>${inline(line.slice(2))}</h1>`);
    else     if (/^- /.test(line) || /^  - /.test(line)) {
      const items = [];
      while (index < lines.length && (/^- /.test(lines[index]) || /^  - /.test(lines[index]))) {
        if (/^  - /.test(lines[index])) {
          const nested = [];
          while (index < lines.length && /^  - /.test(lines[index])) {
            nested.push(`<li>${inline(lines[index].slice(4))}</li>`);
            index += 1;
          }
          if (items.length) items[items.length - 1] = items[items.length - 1].replace(/<\/li>$/, `<ul>${nested.join('')}</ul></li>`);
          else items.push(`<li><ul>${nested.join('')}</ul></li>`);
          continue;
        }
        items.push(`<li>${inline(lines[index].slice(2))}</li>`);
        index += 1;
      }
      parts.push(`<ul>${items.join('')}</ul>`);
      continue;
    }
    else if (line.trim()) parts.push(`<p>${inline(line)}</p>`);
    index += 1;
  }
  return parts.join('\n');
}

function diagramMarkdown(record) {
  const branches = record.decision_diagram?.branches || [];
  if (!branches.length) return list(record.decision_diagram?.steps, (item) => item.label || item);
  return branches.map((item) => {
    const head = item.when ? `- ${item.when}: ${item.label}` : `- ${item.label}`;
    const children = (item.children || []).map((child) => `  - ${child.label}`).join('\n');
    return children ? `${head}\n${children}` : head;
  }).join('\n');
}

function laterComparisonLines(record) {
  const later = record.deliverable_completeness?.later_comparison || {};
  const lines = [];
  if (asArray(later.net_capacity).length) {
    lines.push(
      'Net capacity after published software cost uses the base recoverable case. Capacity is not cash. A quote-required price stays blank.',
      '',
      '| Path | Monthly software | Base net capacity | Note |',
      '|---|---:|---:|---|',
      ...later.net_capacity.map((item) => `| ${item.path} | ${item.monthly_software_usd == null ? 'quote required' : money(item.monthly_software_usd)} | ${item.net_capacity_usd == null ? 'blank until quote' : money(item.net_capacity_usd)} | ${item.note} |`),
      '',
    );
  }
  const ceiling = later.hubdoc_ceiling;
  if (ceiling) {
    lines.push(
      `Hubdoc ceiling check, client count unknown: ${ceiling.inside_clients} × $${ceiling.price_usd} = $${ceiling.inside_total_usd} stays inside the $${ceiling.budget_usd} new-software ceiling. ${ceiling.exceed_clients} × $${ceiling.price_usd} = $${ceiling.exceed_total_usd} exceeds it. ${ceiling.note}`,
      '',
    );
  }
  return lines;
}

function diagramKind(kind) {
  return ({
    start: 'Start',
    path: 'Starting path',
    next_path: 'Next path',
    approval: 'Human approval',
    condition: 'Condition',
    restriction: 'Restriction',
    alternative: 'Alternative',
    held: 'Held',
    unresolved: 'Unresolved',
    fallback: 'Fallback',
    stop: 'Stop',
    unknown: 'Unresolved',
  })[kind] || 'Step';
}

function renderDecisionDiagram(record) {
  const branches = record.decision_diagram?.branches || [];
  const steps = branches.length ? branches : (record.decision_diagram?.steps || []);
  if (!steps.length) return '';
  const box = (step) => {
    const kind = escapeHtml(step.kind || 'step');
    const title = step.when ? `${step.when}: ${step.label}` : (step.label || step);
    const children = (step.children || []).map((child) => `<div class="decision-box decision-${escapeHtml(child.kind || 'alternative')}"><p>${escapeHtml(child.label)}</p></div>`).join('');
    return `<div class="decision-box decision-${kind}"><span class="decision-kind">${escapeHtml(diagramKind(step.kind))}</span><p>${escapeHtml(title)}</p>${children ? `<div class="decision-children">${children}</div>` : ''}</div>`;
  };
  const splitIds = new Set(['native-success', 'plan-block', 'specialist-branch']);
  const parts = [];
  let index = 0;
  while (index < steps.length) {
    if (splitIds.has(steps[index].id)) {
      const group = [];
      while (index < steps.length && splitIds.has(steps[index].id)) {
        group.push(box(steps[index]));
        index += 1;
      }
      parts.push(`<div class="decision-split">${group.join('')}</div>`);
      if (index < steps.length) parts.push('<div class="decision-arrow">↓</div>');
      continue;
    }
    parts.push(box(steps[index]));
    index += 1;
    if (index < steps.length) parts.push('<div class="decision-arrow">↓</div>');
  }
  return `<section class="decision-diagram" aria-label="Decision diagram"><h3>Decision diagram from the commercial decision record</h3>${parts.join('')}</section>`;
}

function renderHtml(record, markdown) {
  const body = renderMarkdownHtml(markdown).replace(
    /<h3>Decision diagram<\/h3>[\s\S]*?(?=<h3>Alternatives<\/h3>)/,
    renderDecisionDiagram(record),
  );
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(record.company_name)} ${escapeHtml(record.opportunity_id)} playbook</title>
  <style>
    @page { size: letter; margin: 0.7in 0.65in 0.75in; @bottom-center { content: "Page " counter(page) " of " counter(pages); font-size: 10px; color: #57534e; } }
    body { font-family: Georgia, serif; color: #1c1917; background: #f6f1e8; margin: 0; }
    main { max-width: 920px; margin: 0 auto; padding: 28px 24px 48px; background: #fffdf9; box-sizing: border-box; }
    img, table { max-width: 100%; }
    td, th, p, li { overflow-wrap: break-word; word-break: normal; hyphens: none; }
    a { overflow-wrap: break-word; }
    .table-wrap { overflow-x: auto; max-width: 100%; margin: 12px 0 20px; }
    .table-wrap table { margin: 0; }
    h1, h2, h3 { font-family: sans-serif; }
    ul { margin: 8px 0 16px 1.2em; padding: 0; }
    li { margin: 0 0 6px; }
    table { border-collapse: collapse; width: 100%; font-size: 13px; margin: 12px 0 20px; }
    th, td { border: 1px solid #d6d3d1; padding: 6px 8px; vertical-align: top; text-align: left; }
    th:last-child, td:last-child { min-width: 4.5em; }
    td:first-child, th:first-child { white-space: nowrap; }
    th { background: #f5efe6; }
    .decision-diagram { margin: 12px 0 20px; }
    .decision-box { border: 1px solid #d6d3d1; background: #fff; padding: 10px 12px; }
    .decision-kind { display: block; font-family: sans-serif; font-size: 11px; letter-spacing: 0.04em; text-transform: uppercase; color: #57534e; }
    .decision-box p { margin: 6px 0 0; }
    .decision-arrow { text-align: center; color: #78716c; line-height: 1.4; }
    .decision-children { margin-top: 8px; display: grid; gap: 8px; }
    .decision-split { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 8px 0; }
    @media (max-width: 800px) { .decision-split { grid-template-columns: 1fr; } }
    @media print { .decision-split { grid-template-columns: 1fr; } }
    .decision-approval { background: #f5efe6; }
    .decision-held, .decision-restriction, .decision-stop { background: #faf5f0; }
    .footer { margin-top: 36px; font-family: sans-serif; font-size: 12px; color: #57534e; }
  </style>
</head>
<body>
  <main>
    ${body}
    <p><a href="toolkit/index.html">Open the implementation toolkit</a></p>
    <p class="footer">Internal release marking: owner-review candidate. Not a customer-approved deliverable. Not approved for purchase. Status: ${escapeHtml(statusLabel(record.recommendation_status))}.</p>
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
  if (record.decision_diagram?.steps?.length && !markdown.includes(record.decision_diagram.steps[0].label.slice(0, 24))) {
    failures.push('markdown missing decision diagram');
  }
  if (record.decision_diagram?.steps?.length && !html.includes('decision-diagram')) {
    failures.push('html missing decision diagram');
  }
  if ((record.deliverable_completeness?.commercial_rows || []).some((item) => item.product === 'Hubdoc') && !/\$12/.test(markdown)) {
    failures.push('markdown missing published Hubdoc price');
  }
  if (markdown.includes('services/') || markdown.includes('docs/assessment/phase-6s')) failures.push('repository path in customer markdown');
  return failures;
}

module.exports = { renderMarkdown, renderHtml, assertParity };
