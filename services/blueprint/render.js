'use strict';

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
}

function money(value) {
  if (value == null || Number.isNaN(Number(value))) return 'unknown';
  return Number(value).toLocaleString('en-US');
}

function statusLabel(value) {
  return ({
    promising_conditional: 'Promising, conditional',
    held_later: 'Held for later',
    available: 'Available',
    verified_ready: 'Verified ready',
    unsupported: 'Unsupported',
    confirmed_incompatible: 'Confirmed incompatible',
    insufficient_evidence: 'Insufficient evidence',
  })[value] || value || '';
}

function customerText(value) {
  return String(value || '');
}

function checklistLine(item) {
  if (typeof item === 'string') return item;
  const task = item.task || item.action || item.step || '';
  const done = item.done_when ? ` Done when: ${item.done_when}` : '';
  return `${item.owner ? `${item.owner}: ` : ''}${task}${done}`.trim();
}

function eligibleLabel(status) {
  if (status === 'stated_workload') return 'stated workload, 100% eligible';
  if (status === 'planning_assumption_not_a_measurement') return 'planning assumption, not a measurement';
  return status || 'stated';
}

function workflowTitle(id) {
  return id === 'support-drafts' ? 'Support drafts' : id === 'sales-notes' ? 'Sales notes' : id;
}

function textOf(item) {
  if (item == null) return '';
  if (typeof item === 'string') return item;
  if (item.action) return `${item.owner ? `${item.owner}: ` : ''}${item.action}${item.depends_on?.length ? ` Depends on: ${item.depends_on.join('; ')}.` : ''}`;
  if (item.role && item.work) return `${item.role}: ${item.work}`;
  if (item.branch) return item.branch;
  if (item.owner && item.action) return `${item.owner}: ${item.action}`;
  return item.label || item.instruction || item.test || JSON.stringify(item);
}

function list(items) {
  return (items || []).map((item) => `- ${textOf(item)}`).join('\n');
}

function workflowBranches(graph) {
  const nodes = graph.proposed?.nodes || [];
  const exceptionIndex = nodes.findIndex((node) => node.role === 'exception');
  if (exceptionIndex < 0) return { success: nodes, exception: [] };
  const successPath = nodes.filter((node, index) => index < exceptionIndex && node.role !== 'exception');
  const laterOutcomes = nodes.slice(exceptionIndex + 1).filter((node) => node.role === 'outcome');
  const sharedOutcome = successPath.some((node) => node.role === 'outcome')
    ? []
    : nodes.filter((node) => node.role === 'outcome').slice(0, 1);
  return {
    success: successPath.concat(sharedOutcome),
    exception: [nodes[exceptionIndex], ...laterOutcomes],
  };
}

function workflowSteps(graph) {
  const current = customerText(typeof graph.current === 'string'
    ? graph.current
    : graph.current?.confirmed || graph.current?.inputs || 'Current workflow was not observed in the account.');
  const manual = graph.improved_manual
    ? (graph.improved_manual.steps || []).map((step, index) => `${index + 1}. ${step}`).join('\n')
    : 'Use the documented manual path and keep a person on the consequential action.';
  const branches = workflowBranches(graph);
  const proposed = [
    'Success path:',
    ...branches.success.map((node, index) => `${index + 1}. ${node.label}`),
    ...(branches.exception.length ? ['Exception branch:', ...branches.exception.map((node) => `- ${node.label}`)] : []),
  ].join('\n');
  return { current, manual, proposed, branches };
}

function comparisonTable(rows) {
  if (!(rows || []).length) return 'No comparison table was available.';
  return [
    '| Option | Status | What is documented | What remains unverified |',
    '| --- | --- | --- | --- |',
    ...rows.map((row) => `| ${row.product || row.option || row.path || 'Option'} | ${statusLabel(row.status || row.rank_class) || row.role || ''} | ${customerText(row.documented || row.tradeoff || '')} | ${customerText(row.gap || row.unverified || row.validation || '')} |`),
  ].join('\n');
}

function commercialTable(rows) {
  if (!(rows || []).length) return 'No published commercial row was available.';
  return [
    '| Product | Published reference | Source |',
    '| --- | --- | --- |',
    ...rows.map((row) => `| ${row.product} | ${(row.plans || []).join('; ')} | ${row.source_url || ''} |`),
  ].join('\n');
}

function chapterMarkdown(title, chapter) {
  if (!chapter || chapter.depth !== 'detailed_playbook') {
    return `### ${title}\n\n${list(chapter?.guidance)}\n`;
  }
  return `### ${title}

${chapter.strategy?.decision || ''}

- Current workflow: ${chapter.current_workflow}
- Improved manual baseline: ${chapter.improved_manual_baseline}
- AI-assisted target: ${chapter.ai_assisted_target}
- Technology and integration: ${chapter.technology_strategy}
- Implementation path: ${chapter.implementation_path}
- Expected outcome: ${chapter.expected_outcome}

Documented path: ${chapter.documented_path?.path || chapter.documented_path || ''}

Human gate: ${chapter.human_gate}

First action: ${chapter.first_action}

#### Technology comparison

${comparisonTable(chapter.comparison_rows)}

#### Alternatives

${(chapter.alternatives || []).map((item) => `- ${item.option || item.path}: ${item.tradeoff || item.use || ''}`).join('\n')}

#### Published commercial references

${commercialTable(chapter.commercial_rows)}

#### Setup

${(chapter.configuration_steps || []).map((item) => `- ${item.product} ${item.feature}: ${item.menu_or_configuration_path}
${(item.setup_instructions || []).map((step) => `  - ${step}`).join('\n')}
  - Expected result: ${item.expected_result || 'A reviewable draft.'}
  - Source: ${item.source_url || 'saved playbook'}`).join('\n')}

${(chapter.configuration_guidance || []).map((item) => `- ${item.owner || item.area}: ${item.instruction}`).join('\n')}

#### Checklist

${(chapter.checklist || []).map((item) => `- ${checklistLine(item)}`).join('\n')}

#### Tests

${(chapter.pilot_tests || []).map((item) => `- ${item.id}: ${item.test} Pass: ${item.pass || item.expected || ''}`).join('\n')}

#### Go / no-go

- Now: ${chapter.go_no_go?.now || chapter.go_no_go?.go_now || ''}
- Limited pilot: ${chapter.go_no_go?.live_pilot_gate || chapter.go_no_go?.go_to_limited_assisted_pilot || ''}
- Expansion: ${chapter.go_no_go?.expansion_gate || chapter.go_no_go?.go_to_expansion || ''}
- Fallback: ${chapter.go_no_go?.fallback || chapter.go_no_go?.no_go || ''}
`;
}

function renderMarkdown(record) {
  const finance = record.combined_finance;
  const base = finance.scenarios.find((row) => row.id === 'base');
  return `# ${record.company_name} AI Business Blueprint

## 1. Executive decision summary

${record.executive_decision_summary}

## 2. Business assessment and AI readiness

${record.business_assessment_and_readiness.summary}

${record.business_assessment_and_readiness.readiness_explanation}

Unknowns:
${list(record.business_assessment_and_readiness.unknowns)}

## 3. Prioritized opportunity portfolio

| Rank | Opportunity | Kind | Depth | Base monthly capacity | Feasibility | Effort |
| --- | --- | --- | --- | ---: | --- | --- |
${record.opportunity_portfolio.map((item) => `| ${item.priority_rank} | ${item.title} | ${item.kind} | ${item.depth === 'detailed_playbook' ? 'detailed implementation playbook' : item.depth === 'exploratory' ? 'concise exploratory guidance' : 'held hypothesis'} | ${item.potential_value?.base_monthly_capacity_usd != null ? `$${money(item.potential_value.base_monthly_capacity_usd)}` : 'not invented'} | ${item.implementation_feasibility} | ${item.required_effort} |`).join('\n')}

${record.opportunity_portfolio.map((item) => `### ${item.priority_rank}. ${item.title}

${item.business_relevance}

- Kind: ${item.kind}
- Depth: ${item.depth === 'detailed_playbook' ? 'detailed implementation playbook' : item.depth === 'exploratory' ? 'concise exploratory guidance' : 'held hypothesis'}
- Material share: ${item.modeled_value_share == null ? 'not applicable' : `${Math.round(item.modeled_value_share * 100)}% of confirmed base capacity`}
- Evidence: ${item.evidence_strength}
- Value: ${item.potential_value?.base_monthly_capacity_usd != null ? `base recoverable capacity $${money(item.potential_value.base_monthly_capacity_usd)} a month, capacity not cash` : item.potential_value?.note}
- Effort: ${item.required_effort}
- Dependencies: ${(item.dependencies || []).join('; ')}
- Feasibility: ${item.implementation_feasibility}
- Oversight: ${item.risk_and_oversight}
`).join('\n')}

The 20% materiality threshold is a proposed research-prioritization rule pending owner approval. It does not invent value.

## 4. Researched technology recommendations

${record.technology_strategy.coherent_stack}

Reuse:
${list(record.technology_strategy.reuse_existing_software)}

Conflicts resolved:
${list(record.technology_strategy.conflicting_recommendations)}

Published references, not purchase recommendations:
${(record.technology_strategy.published_references || []).map((row) => {
        const addOns = (row.add_ons || []).length ? ` Add-ons, not a purchase recommendation: ${(row.add_ons || []).join(' ')}` : '';
        const trial = row.trial ? ` Trial: ${row.trial}` : '';
        return `- ${row.product}: ${(row.plans || []).join('; ')}.${addOns}${trial} Source: ${row.source_url}. ${row.note || ''}`;
      }).join('\n')}

Budget: recommended new spend $${money(record.technology_strategy.budget.recommended_new_spend_monthly_usd)} a month. ${record.technology_strategy.budget.note}

### Current and proposed workflows

${(record.workflows || []).map((graph) => {
        const steps = workflowSteps(graph);
        return `### ${workflowTitle(graph.id)}

Current workflow: ${steps.current}

Improved manual baseline:
${steps.manual}

AI-assisted target workflow:
${steps.proposed}`;
      }).join('\n\n')}

## 5. Detailed implementation playbooks

${chapterMarkdown('Support drafts', record.playbooks.support_drafts)}

Leave Copilot off for the first dry run. Evaluate Copilot later only if approved-source retrieval, sensitive-data exclusion, and human-only sending can be shown. If those requirements cannot be satisfied, stay with the improved manual process. Do not enable automatic customer answers, refunds, or unverified integrations.

${chapterMarkdown('Sales notes', record.playbooks.sales_notes)}

### Billing lookup

${list(record.playbooks.billing_lookup.guidance)}

## 6. Combined financial business case

Confirmed current labor: $${money(finance.confirmed_current_labor_weekly_usd || finance.weekly_labor_usd)} a week. Support is 6 × 5 × $80 = $2,400. Sales is 8 × 3 × $90 = $2,160. Those people differ, so the pools are added once.

${finance.eligible_workload_note}

Recovery shares are planning assumptions: conservative 25%, base 40%, optimistic 55%. Monthly capacity is weekly recoverable capacity × 52 / 12.

| Opportunity | Weekly labor | Eligible workload | Base monthly capacity | Incremental software | Implementation cost | Cash savings | Payback |
| --- | ---: | --- | ---: | ---: | --- | --- | --- |
${finance.pools.map((pool) => {
        const baseRow = (pool.recoverable_capacity || []).find((row) => row.id === 'base');
        return `| ${workflowTitle(pool.opportunity_id)} | $${money(pool.confirmed_current_labor?.weekly_usd || pool.weekly_labor_usd)} | ${eligibleLabel(pool.eligible_workload?.status)} | $${money(baseRow?.monthly_usd)} | $${money(pool.incremental_software_monthly_usd)} | unknown; measure during the dry run | unknown | not calculated |`;
      }).join('\n')}

| Scenario | Monthly capacity | Annual capacity | Incremental software | Cash savings | Payback |
| --- | ---: | ---: | ---: | --- | --- |
${finance.scenarios.map((row) => `| ${row.id} | $${money(row.monthly_capacity_usd)} | $${money(row.annual_capacity_usd)} | $${money(row.incremental_software_monthly_usd)} | unknown | not calculated |`).join('\n')}

Base combined capacity is $${money(base.monthly_capacity_usd)} a month. Capacity is not cash. Realizable cash savings are unknown. Payback is not calculated. Billing lookup is excluded from the total because hours and rate were not stated. Capacity figures apply to the proposed AI-assisted target workflows, not to the improved manual baselines.

${finance.shared_software.note}

${finance.shared_implementation.note}

## 7. Unified implementation roadmap

Immediate:
${list(record.roadmap.immediate)}

Days 1-30:
${list(record.roadmap.days_1_30)}

Days 31-60:
${list(record.roadmap.days_31_60)}

Days 61-90:
${list(record.roadmap.days_61_90)}

Roles:
${list(record.roadmap.roles)}

Go/no-go:
${list(record.roadmap.go_no_go)}

Dependencies:
${list(record.roadmap.dependencies)}

Effort: ${record.roadmap.effort}

Success criteria:
${list(record.roadmap.success_criteria)}

## 8. Downloadable toolkit

Open [the implementation toolkit](toolkit/index.html). Download [the offline toolkit bundle](Fieldnote-blueprint-toolkit.zip). The toolkit includes support and sales-note prompts, synthetic cases, configuration checklists, measurement templates, and go/no-go worksheets.

## 9. Relevant evidence and unresolved questions

Support sources:
${(record.evidence_and_unresolved.support_sources || []).map((item) => `- ${item.id} ${item.claim}: ${item.url} retrieved ${item.retrieved_at || 'unknown'} (${item.verification_status || 'documentation_retrieved'})`).join('\n')}

Sales sources:
${(record.evidence_and_unresolved.sales_sources || []).map((item) => `- ${item.id || ''} ${item.claim || item.question}: ${item.url} retrieved ${item.retrieved_at || 'unknown'} (${item.verification_status || item.evidence_status || 'documentation_retrieved'})`).join('\n') || '- No sales page was retrieved.'}

Unresolved:
${list(record.evidence_and_unresolved.unresolved)}

## Security and privacy

A person sends every customer reply and saves every sales note. Automatic refunds stay off. Payment data stays out of prompts. Automatic customer answers stay off. Leave Copilot off for the first dry run. Do not connect GitHub or a whole Notion workspace. If Intercom hosting or HubSpot permissions cannot be established, keep the exercise offline or stay with the current manual process. Stop if an unapproved source, a payment detail, or an automatic reply appears.

${record.playbooks.support_drafts.exceptions?.responsible_sender || 'An authorized support agent is the only actor who may send a reply.'}
${list(record.playbooks.support_drafts.exceptions?.restricted_case_handling)}

## Sources and methodology

The support playbook and the sales-note playbook were reused. Finance is deterministic. The assembly narrative does not authorize a purchase.
`;
}

function htmlList(items) {
  return `<ul>${(items || []).map((item) => `<li>${escapeHtml(textOf(item))}</li>`).join('')}</ul>`;
}

function htmlTable(headers, rows) {
  return `<div class="table-wrap"><table><thead><tr>${headers.map((cell) => `<th>${escapeHtml(cell)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function workflowHtml(graph) {
  const steps = workflowSteps(graph);
  const success = (steps.branches.success || []).map((node, index) => `<div class="flow-step"><span>${index + 1}. ${escapeHtml(node.role || 'step')}</span><p>${escapeHtml(node.label)}</p></div>`).join('');
  const exception = (steps.branches.exception || []).map((node) => `<div class="flow-step"><span>${escapeHtml(node.role || 'step')}</span><p>${escapeHtml(node.label)}</p></div>`).join('');
  return `<section class="workflow">
    <h3>${escapeHtml(workflowTitle(graph.id))}</h3>
    <div class="workflow-grid">
      <article><h4>Current workflow</h4><p>${escapeHtml(steps.current)}</p></article>
      <article><h4>Improved manual baseline</h4><p>${escapeHtml(steps.manual).replace(/\n/g, '<br>')}</p></article>
    </div>
    <article class="workflow-target"><h4>AI-assisted target</h4><p>Success path</p><div class="flow">${success}</div>${exception ? `<p>Exception branch</p><div class="flow">${exception}</div>` : ''}</article>
  </section>`;
}

function chapterHtml(title, chapter) {
  if (!chapter || chapter.depth !== 'detailed_playbook') {
    return `<h3>${escapeHtml(title)}</h3>${htmlList(chapter?.guidance)}`;
  }
  return `<h3>${escapeHtml(title)}</h3>
    <p>${escapeHtml(chapter.strategy?.decision || '')}</p>
    <div class="cards">
      <article><h4>Current workflow</h4><p>${escapeHtml(chapter.current_workflow)}</p></article>
      <article><h4>Improved manual baseline</h4><p>${escapeHtml(chapter.improved_manual_baseline)}</p></article>
      <article><h4>AI-assisted target</h4><p>${escapeHtml(chapter.ai_assisted_target)}</p></article>
      <article><h4>Technology strategy</h4><p>${escapeHtml(chapter.technology_strategy)}</p></article>
      <article><h4>Implementation path</h4><p>${escapeHtml(chapter.implementation_path)}</p></article>
      <article><h4>Expected outcome</h4><p>${escapeHtml(chapter.expected_outcome)}</p></article>
    </div>
    <p><strong>Documented path.</strong> ${escapeHtml(chapter.documented_path?.path || chapter.documented_path || '')}</p>
    <p><strong>Human gate.</strong> ${escapeHtml(chapter.human_gate)}</p>
    <p><strong>First action.</strong> ${escapeHtml(chapter.first_action || '')}</p>
    <h4>Technology comparison</h4>
    ${htmlTable(['Option', 'Status', 'Documented', 'Unverified'], (chapter.comparison_rows || []).map((row) => [row.product || row.option || row.path || '', statusLabel(row.status || row.rank_class) || row.role || '', customerText(row.documented || row.tradeoff || ''), customerText(row.gap || row.unverified || row.validation || '')]))}
    <h4>Alternatives</h4>
    ${htmlList((chapter.alternatives || []).map((item) => `${item.option || item.path}: ${item.tradeoff || item.use || ''}`))}
    <h4>Published commercial references</h4>
    ${htmlTable(['Product', 'Published reference', 'Source'], (chapter.commercial_rows || []).map((row) => [row.product, (row.plans || []).join('; '), row.source_url || '']))}
    <h4>Setup</h4>
    ${htmlList([
      ...(chapter.configuration_steps || []).map((item) => `${item.product} ${item.feature}: ${item.menu_or_configuration_path}`),
      ...(chapter.configuration_guidance || []).map((item) => `${item.owner || item.area}: ${item.instruction}`),
    ])}
    <h4>Checklist</h4>
    ${htmlList((chapter.checklist || []).map(checklistLine))}
    <h4>Tests</h4>
    ${htmlList((chapter.pilot_tests || []).map((item) => `${item.id}: ${item.test}${item.pass ? ` Pass: ${item.pass}` : ''}`))}
    <h4>Go / no-go</h4>
    ${htmlList([
      `Now: ${chapter.go_no_go?.now || chapter.go_no_go?.go_now || ''}`,
      `Limited pilot: ${chapter.go_no_go?.live_pilot_gate || chapter.go_no_go?.go_to_limited_assisted_pilot || ''}`,
      `Expansion: ${chapter.go_no_go?.expansion_gate || chapter.go_no_go?.go_to_expansion || ''}`,
      `Fallback: ${chapter.go_no_go?.fallback || chapter.go_no_go?.no_go || ''}`,
    ])}`;
}

function renderHtml(record) {
  const finance = record.combined_finance;
  const base = finance.scenarios.find((row) => row.id === 'base');
  const body = `
    <p class="banner">Internal evaluation packet. Synthetic Fieldnote profile. Purchase authorized: no. Commercial release approved: no. Price target: $49. Willingness to pay is not validated.</p>
    <h1>${escapeHtml(record.company_name)} AI Business Blueprint</h1>
    <section class="hero">
      <h2>1. Executive decision summary</h2>
      <p>${escapeHtml(record.executive_decision_summary)}</p>
      <div class="metrics">
        <div><span>Weekly labor</span><strong>$${money(finance.weekly_labor_usd)}</strong></div>
        <div><span>Base monthly capacity</span><strong>$${money(base.monthly_capacity_usd)}</strong></div>
        <div><span>New software</span><strong>$0</strong></div>
        <div><span>Cash savings</span><strong>Unknown</strong></div>
      </div>
    </section>
    <h2>2. Business assessment and AI readiness</h2>
    <p>${escapeHtml(record.business_assessment_and_readiness.summary)}</p>
    <p>${escapeHtml(record.business_assessment_and_readiness.readiness_explanation)}</p>
    ${htmlList(record.business_assessment_and_readiness.unknowns)}
    <h2>3. Prioritized opportunity portfolio</h2>
    ${htmlTable(
      ['Rank', 'Opportunity', 'Depth', 'Base capacity', 'Feasibility', 'Effort'],
      record.opportunity_portfolio.map((item) => [
        String(item.priority_rank),
        item.title,
        item.depth === 'detailed_playbook' ? 'Detailed playbook' : item.depth === 'held_hypothesis' ? 'Held hypothesis' : 'Exploratory',
        item.potential_value?.base_monthly_capacity_usd != null ? `$${money(item.potential_value.base_monthly_capacity_usd)}` : 'Not invented',
        item.implementation_feasibility,
        item.required_effort,
      ]),
    )}
    <h2>4. Researched technology recommendations</h2>
    <p>${escapeHtml(record.technology_strategy.coherent_stack)}</p>
    ${htmlList(record.technology_strategy.reuse_existing_software)}
    ${htmlTable(
      ['Product', 'Published reference', 'Source'],
      (record.technology_strategy.published_references || []).map((row) => [row.product, (row.plans || []).join('; '), row.source_url || '']),
    )}
    <h3>Current and proposed workflows</h3>
    ${(record.workflows || []).map(workflowHtml).join('\n')}
    <h2>5. Detailed implementation playbooks</h2>
    ${chapterHtml('Support drafts', record.playbooks.support_drafts)}
    <p>Leave Copilot off for the first dry run. Evaluate Copilot later only if approved-source retrieval, sensitive-data exclusion, and human-only sending can be shown. If those requirements cannot be satisfied, stay with the improved manual process.</p>
    ${chapterHtml('Sales notes', record.playbooks.sales_notes)}
    <h3>Billing lookup</h3>
    ${htmlList(record.playbooks.billing_lookup.guidance)}
    <h2>6. Combined financial business case</h2>
    <p>Confirmed current labor is $${money(finance.weekly_labor_usd)} a week. Support is 6 × 5 × $80 = $2,400. Sales is 8 × 3 × $90 = $2,160. Eligible share is 100% of the stated workload. Recovery shares are planning assumptions: conservative 25%, base 40%, optimistic 55%. Monthly capacity is weekly recoverable capacity × 52 / 12. Capacity is not cash. These figures apply to the proposed AI-assisted target workflows, not to the improved manual baselines.</p>
    ${htmlTable(
      ['Opportunity', 'Weekly labor', 'Eligible workload', 'Base monthly capacity', 'Software', 'Implementation', 'Cash', 'Payback'],
      finance.pools.map((pool) => {
        const baseRow = (pool.recoverable_capacity || []).find((row) => row.id === 'base');
        return [workflowTitle(pool.opportunity_id), `$${money(pool.weekly_labor_usd)}`, eligibleLabel(pool.eligible_workload?.status), `$${money(baseRow?.monthly_usd)}`, '$0', 'Measure; hours not invented', 'Unknown', 'Not calculated'];
      }),
    )}
    ${htmlTable(
      ['Scenario', 'Monthly capacity', 'Annual capacity', 'Software', 'Cash', 'Payback'],
      finance.scenarios.map((row) => [row.id, `$${money(row.monthly_capacity_usd)}`, `$${money(row.annual_capacity_usd)}`, `$${money(row.incremental_software_monthly_usd)}`, 'Unknown', 'Not calculated']),
    )}
    <h2>7. Unified implementation roadmap</h2>
    <div class="roadmap">
      ${[['Immediate', record.roadmap.immediate], ['Days 1-30', record.roadmap.days_1_30], ['Days 31-60', record.roadmap.days_31_60], ['Days 61-90', record.roadmap.days_61_90]].map(([label, items]) => `<article><h3>${escapeHtml(label)}</h3>${htmlList(items)}</article>`).join('')}
    </div>
    ${htmlList(record.roadmap.dependencies)}
    <h3>Roles</h3>
    ${htmlList(record.roadmap.roles)}
    <h3>Go / no-go</h3>
    ${htmlList(record.roadmap.go_no_go)}
    <p>${escapeHtml(record.roadmap.effort)}</p>
    <h3>Success criteria</h3>
    ${htmlList(record.roadmap.success_criteria)}
    <h2>8. Downloadable toolkit</h2>
    <p><a href="toolkit/index.html">Open the implementation toolkit</a> at <code>toolkit/index.html</code>. <a href="Fieldnote-blueprint-toolkit.zip">Download the offline toolkit bundle</a> at <code>Fieldnote-blueprint-toolkit.zip</code>.</p>
    <h2>9. Relevant evidence and unresolved questions</h2>
    <ul>${(record.evidence_and_unresolved.support_sources || []).map((item) => `<li>${escapeHtml(item.id)} ${escapeHtml(item.claim)}: <a href="${escapeHtml(item.url)}">${escapeHtml(item.url)}</a> retrieved ${escapeHtml(item.retrieved_at || 'unknown')} (${escapeHtml(item.verification_status || 'documentation_retrieved')})</li>`).join('')}</ul>
    <ul>${(record.evidence_and_unresolved.sales_sources || []).map((item) => `<li>${escapeHtml(item.id || '')} ${escapeHtml(item.claim || item.question)}: <a href="${escapeHtml(item.url)}">${escapeHtml(item.url)}</a> retrieved ${escapeHtml(item.retrieved_at || 'unknown')} (${escapeHtml(item.verification_status || item.evidence_status || 'documentation_retrieved')})</li>`).join('')}</ul>
    ${htmlList(record.evidence_and_unresolved.unresolved)}
    <h2>Security and privacy</h2>
    <p>A person sends every customer reply and saves every sales note. Automatic refunds stay off. Payment data stays out of prompts. Automatic customer answers stay off. Leave Copilot off for the first dry run. Do not connect GitHub or a whole Notion workspace. If Intercom hosting or HubSpot permissions cannot be established, keep the exercise offline or stay with the current manual process. Stop if an unapproved source, a payment detail, or an automatic reply appears.</p>
    <p class="footer">Internal release marking: owner-review candidate. Not a customer-approved deliverable. Not approved for purchase.</p>
  `;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(record.company_name)} AI Business Blueprint</title>
<style>
@page { size: letter; margin: 0.65in; }
body{font-family:Georgia,serif;color:#1c1917;background:#f6f1e8;margin:0;line-height:1.45}
main{max-width:920px;margin:0 auto;padding:28px 24px 48px;background:#fffdf9}
h1,h2,h3,h4{font-family:sans-serif}
.banner,.footer{font-family:sans-serif;font-size:12px;color:#57534e}
.hero{background:#f5efe6;padding:16px 18px;margin:12px 0 24px}
.metrics,.cards,.workflow-grid,.roadmap{display:grid;gap:12px}
.metrics{grid-template-columns:repeat(4,minmax(0,1fr))}
.cards,.workflow-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
.roadmap{grid-template-columns:repeat(2,minmax(0,1fr))}
.metrics div,.cards article,.workflow article,.roadmap article,.flow-step{background:#fff;border:1px solid #d6d3d1;padding:10px 12px}
.metrics span,.flow-step span{display:block;font-family:sans-serif;font-size:11px;text-transform:uppercase;color:#57534e}
.workflow-target{margin-top:12px}
.flow{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.flow-step{break-inside:avoid}
table{border-collapse:collapse;width:100%;font-size:13px;margin:12px 0 20px}
th,td{border:1px solid #d6d3d1;padding:6px 8px;vertical-align:top;text-align:left}
th{background:#f5efe6}
a{color:#1d4ed8}
@media (max-width:800px){.metrics,.cards,.workflow-grid,.roadmap{grid-template-columns:1fr}}
@media print{body{background:#fff}main{background:#fff;padding:0}.metrics,.cards,.workflow-grid,.roadmap,.flow{grid-template-columns:1fr 1fr}}
</style></head><body><main>${body}</main></body></html>`;
}

module.exports = { renderMarkdown, renderHtml };
