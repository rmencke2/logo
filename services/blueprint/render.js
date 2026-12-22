'use strict';

const { forbiddenNouns } = require('../playbook/scopedActions');
const { blocksMarkdown, blocksHtml } = require('./blocks');

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
}

function money(value) {
  if (value == null || Number.isNaN(Number(value))) return 'unknown';
  // Planning figures are estimates. Cents on them would suggest precision that is not there.
  const number = Number(value);
  return (Math.abs(number) >= 100 ? Math.round(number) : number).toLocaleString('en-US');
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
    not_in_pilot: 'Not in the pilot',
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

function eligibleLabel(status, pool) {
  const base = (pool?.eligible_workload?.cases || []).find((row) => row.id === 'base');
  if (base?.eligible_share != null) {
    const shares = (pool.eligible_workload.cases || []).map((row) => `${row.id} ${Math.round(row.eligible_share * 100)}%`).join(', ');
    return `planning assumption, base ${Math.round(base.eligible_share * 100)}% eligible (${shares})`;
  }
  if (status === 'stated_workload') return 'stated workload, 100% eligible';
  if (status === 'planning_assumption_not_a_measurement') return 'planning assumption, not a measurement';
  return status || 'stated';
}

function workflowTitle(id) {
  return ({
    'support-drafts': 'Support drafts',
    'sales-notes': 'Sales notes',
    'supplier-bills': 'Supplier bills',
    'order-status': 'Order status',
    'shipment-status': 'Shipment status',
    'billing-lookup': 'Billing lookup',
  })[id] || id;
}

function fileStem(record) {
  return `${String(record.company_name || 'blueprint').replace(/\s+/g, '-')}-blueprint`;
}

function zipName(record) {
  return `${fileStem(record)}-toolkit.zip`;
}

function textOf(item) {
  if (item == null) return '';
  if (typeof item === 'string') return item;
  if (item.action) return `${item.owner ? `${item.owner}: ` : ''}${item.action}${item.depends_on?.length ? ` Depends on: ${item.depends_on.join('; ')}.` : ''}`;
  if (item.role && item.work) return `${item.role}: ${item.work}`;
  if (item.branch) return item.branch;
  if (item.owner && item.action) return `${item.owner}: ${item.action}`;
  if (item.release_gate || item.validation || item.validation_procedure || item.decision || item.question) {
    return [item.decision || item.question || item.release_gate || item.id, item.validation || item.validation_procedure].filter(Boolean).join(' ');
  }
  return item.label || item.instruction || item.test || item.case || JSON.stringify(item);
}

function list(items) {
  return (items || []).map((item) => `- ${textOf(item)}`).join('\n');
}

function edgeLabel(edge) {
  return edge?.condition || edge?.when || edge?.label || '';
}

// Concise packets answer the owner's questions first and print each passage once.
const concise = (record) => record.presentation === 'concise';
const toolkitNote = (chapter) => (chapter.toolkit_withheld
  ? 'The older checklist and pilot tests were left out, because their evidence is out of date.'
  : 'The full checklist, the pilot tests, and the go/no-go worksheet are in the toolkit.');
const capacityScope = (record) => (concise(record)
  ? 'Capacity figures are a planning assumption for any method. No method has been timed.'
  : 'Capacity figures apply to the proposed AI-assisted target workflows, not to the improved manual baselines.');

function briefMarkdown(record) {
  if (!record.decision_brief) return '';
  return `\n\n${blocksMarkdown([{ table: { head: ['Question', 'Answer'], rows: record.decision_brief.map((row) => [row.question, row.answer]) } }, ...(record.evidence_basis ? [{ text: record.evidence_basis.text }] : [])])}`;
}

function briefHtml(record) {
  if (!record.decision_brief) return '';
  return blocksHtml([{ table: { head: ['Question', 'Answer'], rows: record.decision_brief.map((row) => [row.question, row.answer]) } }, ...(record.evidence_basis ? [{ text: record.evidence_basis.text }] : [])]);
}

function directedWorkflow(graph, short) {
  const nodes = graph.proposed?.nodes || [];
  const edges = graph.proposed?.edges || [];
  const byId = new Map(nodes.map((node) => [node.id, node]));
  if (!nodes.length) return { markdown: 'No proposed workflow graph was available.', html: '<p>No proposed workflow graph was available.</p>' };
  const outgoing = new Map();
  for (const edge of edges) {
    const listFor = outgoing.get(edge.from) || [];
    listFor.push(edge);
    outgoing.set(edge.from, listFor);
  }
  const markdown = [];
  const html = [];
  markdown.push('Directed target workflow:');
  html.push('<ol class="directed">');
  for (const node of nodes) {
    const role = node.role || node.type || 'step';
    markdown.push(`- [${role}] ${node.label}`);
    html.push(`<li><span class="role">${escapeHtml(role)}</span> ${escapeHtml(node.label)}`);
    const next = outgoing.get(node.id) || [];
    if (role === 'decision' && next.length) {
      markdown.push('  Decision branches:');
      html.push('<ul class="branches">');
      for (const edge of next) {
        const target = byId.get(edge.to);
        const label = edgeLabel(edge) || 'Next';
        markdown.push(`  - ${label} → ${target?.label || edge.to}`);
        html.push(`<li><strong>${escapeHtml(label)}</strong> → ${escapeHtml(target?.label || edge.to)}</li>`);
      }
      html.push('</ul>');
    } else if (!short) {
      for (const edge of next) {
        const target = byId.get(edge.to);
        const via = edgeLabel(edge) ? `${edgeLabel(edge)} → ` : '';
        markdown.push(`  → ${via}${target?.label || edge.to}`);
        html.push(`<div class="arrow">→ ${escapeHtml(via)}${escapeHtml(target?.label || edge.to)}</div>`);
      }
    }
    html.push('</li>');
  }
  html.push('</ol>');
  const exceptionNodes = nodes.filter((node) => node.role === 'exception');
  if (exceptionNodes.length && !short) {
    markdown.push('Exception branch:');
    html.push('<p>Exception branch</p><ul>');
    for (const node of exceptionNodes) {
      markdown.push(`- ${node.label}`);
      html.push(`<li>${escapeHtml(node.label)}</li>`);
    }
    html.push('</ul>');
  }
  const successNodes = nodes.filter((node) => node.role !== 'exception');
  if (successNodes.length && !short) {
    markdown.push('Success path:');
    html.push('<p>Success path</p><ol>');
    successNodes.forEach((node, index) => {
      markdown.push(`${index + 1}. ${node.label}`);
      html.push(`<li>${escapeHtml(node.label)}</li>`);
    });
    html.push('</ol>');
  }
  return { markdown: markdown.join('\n'), html: html.join('') };
}

function workflowSteps(graph, short) {
  const current = customerText(typeof graph.current === 'string'
    ? graph.current
    : graph.current?.confirmed || graph.current?.inputs || 'Current workflow was not observed in the account.');
  const manualRecord = graph.improved_manual;
  const manual = manualRecord?.steps
    ? manualRecord.steps.map((step, index) => `${index + 1}. ${step}`).join('\n')
    : manualRecord?.description || manualRecord?.note
      || 'Use the documented manual path and keep a person on the consequential action.';
  const directed = directedWorkflow(graph, short);
  return { current, manual, proposed: directed.markdown, directed };
}

function comparisonTable(rows) {
  if (!(rows || []).length) return 'No comparison table was available.';
  return [
    '| Option | Status | What is documented | What remains unverified |',
    '| --- | --- | --- | --- |',
    ...rows.map((row) => `| ${row.product || row.option || row.path || 'Option'} | ${statusLabel(row.status || row.rank_class) || row.role || ''} | ${customerText(row.documented || row.tradeoff || '')} | ${customerText(row.unverified || row.not_verified || row.gap || row.validation || '')} |`),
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

function architectureMarkdown(architecture) {
  if (!architecture) return '';
  if (architecture.blocks) return blocksMarkdown(architecture.blocks);
  return `#### Target AI architecture

- Preferred target technology: ${architecture.preferred_target_technology || 'unknown'}
- Preferred target status: ${architecture.preferred_target_status || 'conditional'}
- Verified capabilities: ${(architecture.verified_capabilities || []).map((item) => `${item.product}: ${item.capability}`).join('; ') || 'Documentation retrieved. Account proof is absent.'}
- Conditional implementation eligibility: ${architecture.conditional_implementation_eligibility}
- Immediate pilot actions: ${(architecture.immediate_pilot_actions || []).join('; ') || 'Record plans and run the dry run.'}
- Production authorized: no
- Purchase authorized: no
- What the model does: ${architecture.model_role}
- What tools provide information: ${(architecture.tool_sources || []).join('; ')}
- What data is excluded: ${(architecture.excluded_data || []).join('; ')}
- What humans control: ${architecture.human_controls}
- The improved manual baseline is not the AI solution.
${architecture.researched_solution ? architecture.researched_solution.map((step) => `- ${step}`).join('\n') + '\n' : ''}${architecture.eligibility_test ? `- Unresolved eligibility test: ${architecture.eligibility_test}\n` : ''}${architecture.cost_statement ? `- Solution cost: ${architecture.cost_statement}\n` : ''}${architecture.measurement ? `- Test and measurement: ${architecture.measurement}\n` : ''}${architecture.strategy_comparison ? architecture.strategy_comparison.map((row) => `- Strategy ${row.strategy}: ${row.finding}`).join('\n') + '\n' : ''}${architecture.implementation_prompt ? `\n#### Ready-to-use prompt\n\n${architecture.implementation_prompt}\n` : ''}${architecture.synthetic_example ? `\n#### Synthetic example\n\nInput: ${architecture.synthetic_example.input}\n\nOutput: ${architecture.synthetic_example.output}\n` : ''}${architecture.verification_rows?.length ? `\n#### Capability verification\n\n| Component | Capability | Status | Basis |\n| --- | --- | --- | --- |\n${architecture.verification_rows.map((row) => `| ${row.component} | ${row.capability} | ${row.status} | ${row.basis} |`).join('\n')}\n` : ''}`;
}

function architectureHtml(architecture) {
  if (!architecture) return '';
  if (architecture.blocks) return blocksHtml(architecture.blocks);
  return `<h4>Target AI architecture</h4>
    <ul>
      <li>Preferred target technology: ${escapeHtml(architecture.preferred_target_technology || 'unknown')}</li>
      <li>Preferred target status: ${escapeHtml(architecture.preferred_target_status || 'conditional')}</li>
      <li>Verified capabilities: ${escapeHtml((architecture.verified_capabilities || []).map((item) => `${item.product}: ${item.capability}`).join('; ') || 'Documentation retrieved. Account proof is absent.')}</li>
      <li>Conditional implementation eligibility: ${escapeHtml(architecture.conditional_implementation_eligibility)}</li>
      <li>Immediate pilot actions: ${escapeHtml((architecture.immediate_pilot_actions || []).join('; ') || 'Record plans and run the dry run.')}</li>
      <li>Production authorized: no</li>
      <li>Purchase authorized: no</li>
      <li>What the model does: ${escapeHtml(architecture.model_role)}</li>
      <li>What tools provide information: ${escapeHtml((architecture.tool_sources || []).join('; '))}</li>
      <li>What data is excluded: ${escapeHtml((architecture.excluded_data || []).join('; '))}</li>
      <li>What humans control: ${escapeHtml(architecture.human_controls)}</li>
      <li>The improved manual baseline is not the AI solution.</li>
      ${(architecture.researched_solution || []).map((step) => `<li>${escapeHtml(step)}</li>`).join('')}
      ${architecture.eligibility_test ? `<li>Unresolved eligibility test: ${escapeHtml(architecture.eligibility_test)}</li>` : ''}
      ${architecture.cost_statement ? `<li>Solution cost: ${escapeHtml(architecture.cost_statement)}</li>` : ''}
      ${architecture.measurement ? `<li>Test and measurement: ${escapeHtml(architecture.measurement)}</li>` : ''}
      ${(architecture.strategy_comparison || []).map((row) => `<li>Strategy ${escapeHtml(row.strategy)}: ${escapeHtml(row.finding)}</li>`).join('')}
    </ul>
    ${architecture.implementation_prompt ? `<h4>Ready-to-use prompt</h4><pre>${escapeHtml(architecture.implementation_prompt)}</pre>` : ''}
    ${architecture.synthetic_example ? `<h4>Synthetic example</h4><p>Input: ${escapeHtml(architecture.synthetic_example.input)}</p><p>Output: ${escapeHtml(architecture.synthetic_example.output)}</p>` : ''}
    ${architecture.verification_rows?.length ? `<h4>Capability verification</h4><table><thead><tr><th>Component</th><th>Capability</th><th>Status</th><th>Basis</th></tr></thead><tbody>${architecture.verification_rows.map((row) => `<tr><td>${escapeHtml(row.component)}</td><td>${escapeHtml(row.capability)}</td><td>${escapeHtml(row.status)}</td><td>${escapeHtml(row.basis)}</td></tr>`).join('')}</tbody></table>` : ''}`;
}

function chapterMarkdown(title, chapter, short) {
  if (!chapter || chapter.depth !== 'detailed_playbook') {
    return `### ${title}\n\n${list(chapter?.guidance)}\n`;
  }
  return `### ${title}

${short ? '' : `${chapter.strategy?.decision || ''}

- Current workflow: ${chapter.current_workflow}
- Improved manual baseline: ${chapter.improved_manual_baseline}
- AI-assisted target: ${chapter.ai_assisted_target}
- Technology and integration: ${chapter.technology_strategy}
- Implementation path: ${chapter.implementation_path}
- Expected outcome: ${chapter.expected_outcome}

Documented path: ${chapter.documented_path?.path || chapter.documented_path || ''}

`}Human gate: ${chapter.human_gate}

${short ? '' : `First action: ${chapter.first_action}

`}${architectureMarkdown(chapter.solution_architecture)}

#### Technology comparison

${comparisonTable(chapter.comparison_rows)}

#### Alternatives

${(chapter.alternatives || []).map((item) => `- ${item.option || item.path}: ${item.tradeoff || item.use || ''}`).join('\n')}

${short ? '' : `#### Published commercial references

${commercialTable(chapter.commercial_rows)}

`}#### Setup

${(chapter.configuration_steps || []).map((item) => `- ${item.product} ${item.feature}: ${item.menu_or_configuration_path}
${(item.setup_instructions || []).map((step) => `  - ${step}`).join('\n')}
  - Expected result: ${item.expected_result || 'A reviewable draft.'}
  - Source: ${item.source_url || 'saved playbook'}`).join('\n')}

${(chapter.configuration_guidance || []).map((item) => `- ${item.owner || item.area}: ${item.instruction}`).join('\n')}

${short ? toolkitNote(chapter) : `#### Checklist

${(chapter.checklist || []).map((item) => `- ${checklistLine(item)}`).join('\n')}

#### Tests

${(chapter.pilot_tests || []).map((item) => `- ${item.id}: ${item.test || item.case || item.name || ''} Pass: ${item.pass || item.expected || ''}`).join('\n')}

#### Go / no-go

- Now: ${chapter.go_no_go?.now || chapter.go_no_go?.go_now || ''}
- Limited pilot: ${chapter.go_no_go?.live_pilot_gate || chapter.go_no_go?.go_to_limited_assisted_pilot || ''}
- Expansion: ${chapter.go_no_go?.expansion_gate || chapter.go_no_go?.go_to_expansion || ''}
- Fallback: ${chapter.go_no_go?.fallback || chapter.go_no_go?.no_go || ''}`}
`;
}

function chapterHtml(title, chapter, short) {
  if (!chapter || chapter.depth !== 'detailed_playbook') {
    return `<h3>${escapeHtml(title)}</h3>${htmlList(chapter?.guidance)}`;
  }
  return `<h3>${escapeHtml(title)}</h3>
    ${short ? '' : `<p>${escapeHtml(chapter.strategy?.decision || '')}</p>
    <div class="cards">
      <article><h4>Current workflow</h4><p>${escapeHtml(chapter.current_workflow)}</p></article>
      <article><h4>Improved manual baseline</h4><p>${escapeHtml(chapter.improved_manual_baseline)}</p></article>
      <article><h4>AI-assisted target</h4><p>${escapeHtml(chapter.ai_assisted_target)}</p></article>
      <article><h4>Technology strategy</h4><p>${escapeHtml(chapter.technology_strategy)}</p></article>
      <article><h4>Implementation path</h4><p>${escapeHtml(chapter.implementation_path)}</p></article>
      <article><h4>Expected outcome</h4><p>${escapeHtml(chapter.expected_outcome)}</p></article>
    </div>
    <p><strong>Documented path.</strong> ${escapeHtml(chapter.documented_path?.path || chapter.documented_path || '')}</p>`}
    <p><strong>Human gate.</strong> ${escapeHtml(chapter.human_gate)}</p>
    ${short ? '' : `<p><strong>First action.</strong> ${escapeHtml(chapter.first_action || '')}</p>`}
    ${architectureHtml(chapter.solution_architecture)}
    <h4>Technology comparison</h4>
    ${htmlTable(['Option', 'Status', 'Documented', 'Unverified'], (chapter.comparison_rows || []).map((row) => [row.product || row.option || row.path || '', statusLabel(row.status || row.rank_class) || row.role || '', customerText(row.documented || row.tradeoff || ''), customerText(row.unverified || row.not_verified || row.gap || row.validation || '')]))}
    <h4>Alternatives</h4>
    ${htmlList((chapter.alternatives || []).map((item) => `${item.option || item.path}: ${item.tradeoff || item.use || ''}`))}
    ${short ? '' : `<h4>Published commercial references</h4>
    ${htmlTable(['Product', 'Published reference', 'Source'], (chapter.commercial_rows || []).map((row) => [row.product, (row.plans || []).join('; '), row.source_url || '']))}`}
    <h4>Setup</h4>
    ${(chapter.configuration_steps || []).map((item) => `<p>${escapeHtml(`${item.product} ${item.feature}: ${item.menu_or_configuration_path}`)}</p>${htmlList(item.setup_instructions || [])}<p>Expected result: ${escapeHtml(item.expected_result || 'A reviewable draft.')}</p><p>Source: ${escapeHtml(item.source_url || 'saved playbook')}</p>`).join('')}
    ${htmlList((chapter.configuration_guidance || []).map((item) => `${item.owner || item.area}: ${item.instruction}`))}
    ${short ? `<p>${toolkitNote(chapter)}</p>` : `<h4>Checklist</h4>
    ${htmlList((chapter.checklist || []).map(checklistLine))}
    <h4>Tests</h4>
    ${htmlList((chapter.pilot_tests || []).map((item) => `${item.id}: ${item.test || item.case || item.name || ''}${item.pass ? ` Pass: ${item.pass}` : ''}`))}
    <h4>Go / no-go</h4>
    ${htmlList([
      `Now: ${chapter.go_no_go?.now || chapter.go_no_go?.go_now || ''}`,
      `Limited pilot: ${chapter.go_no_go?.live_pilot_gate || chapter.go_no_go?.go_to_limited_assisted_pilot || ''}`,
      `Expansion: ${chapter.go_no_go?.expansion_gate || chapter.go_no_go?.go_to_expansion || ''}`,
      `Fallback: ${chapter.go_no_go?.fallback || chapter.go_no_go?.no_go || ''}`,
    ])}`}`;
}

function evidenceLines(items) {
  return (items || []).map((item) => {
    const excerpt = item.excerpt ? ` Excerpt: ${item.excerpt}` : '';
    return `- ${item.id || ''} ${item.claim || item.question}: ${item.url} retrieved ${item.retrieved_at || 'unknown'} (${item.verification_status || item.evidence_status || 'documentation_retrieved'})${excerpt}`;
  }).join('\n') || '- No source was retrieved.';
}

function evidenceHtml(items) {
  return `<ul>${(items || []).map((item) => `<li>${escapeHtml(item.id || '')} ${escapeHtml(item.claim || item.question)}: <a href="${escapeHtml(item.url)}">${escapeHtml(item.url)}</a> retrieved ${escapeHtml(item.retrieved_at || 'unknown')} (${escapeHtml(item.verification_status || item.evidence_status || 'documentation_retrieved')})${item.excerpt ? `<blockquote>${escapeHtml(item.excerpt)}</blockquote>` : ''}</li>`).join('')}</ul>`;
}

function playbookEntries(record) {
  return Object.entries(record.playbooks || {}).map(([key, chapter]) => ({
    key,
    title: workflowTitle(key.replace(/_/g, '-')),
    chapter,
  }));
}

function evidenceGroups(record) {
  const evidence = record.evidence_and_unresolved || {};
  if (evidence.support_sources || evidence.sales_sources) {
    return [
      ['Support sources', evidence.support_sources || []],
      ['Sales sources', evidence.sales_sources || []],
    ];
  }
  return [['Sources', evidence.sources || []]];
}

function securityMarkdown(record) {
  if (record.company_name === 'Fieldnote') {
    return `A person sends every customer reply and saves every sales note. Automatic refunds stay off. Payment data stays out of prompts. Automatic customer answers stay off. Leave Copilot off for the first dry run. Do not connect GitHub or a whole Notion workspace. If Intercom hosting or HubSpot permissions cannot be established, keep the exercise offline or stay with the current manual process. Stop if an unapproved source, a payment detail, or an automatic reply appears.

${record.playbooks.support_drafts?.exceptions?.responsible_sender || 'An authorized support agent is the only actor who may send a reply.'}
${list(record.playbooks.support_drafts?.exceptions?.restricted_case_handling)}
${list(record.playbooks.sales_notes?.exceptions?.restricted_case_handling)}`;
  }
  const forbidden = forbiddenNouns(record.customer_facts?.forbidden);
  const residency = record.customer_facts?.residency_required ? ` Required residency: ${record.customer_facts.residency_required}.` : '';
  return `A person keeps every consequential action. Forbidden actions stay forbidden: ${forbidden || 'none stated'}.${residency} Do not purchase software from this blueprint. If account permissions${residency ? ' or the required residency' : ''} cannot be established, keep the exercise offline or stay with the current manual process.${forbidden ? ` Stop if any of these appears: ${forbiddenNouns(record.customer_facts?.forbidden, 'or')}.` : ''}${record.security_notes ? `\n\n${list(record.security_notes)}` : ''}`;
}

function financeLaborNote(record) {
  const finance = record.combined_finance;
  if (record.company_name === 'Fieldnote') {
    return `Confirmed current labor: $${money(finance.confirmed_current_labor_weekly_usd || finance.weekly_labor_usd)} a week. Support is 6 × 5 × $80 = $2,400. Sales is 8 × 3 × $90 = $2,160. Those people differ, so the pools are added once.`;
  }
  return `Confirmed current labor: $${money(finance.confirmed_current_labor_weekly_usd || finance.weekly_labor_usd)} a week. ${finance.pools.map((pool) => {
    const workflow = (record.customer_facts?.workflows || []).find((item) => item.id === pool.opportunity_id);
    if (!workflow) return `${workflowTitle(pool.opportunity_id)} is $${money(pool.weekly_labor_usd)}.`;
    return workflow.hours_are_total
      ? `${workflowTitle(pool.opportunity_id)} is ${workflow.hours_per_week} × $${workflow.hourly_rate_usd} = $${money(pool.weekly_labor_usd)}.`
      : `${workflowTitle(pool.opportunity_id)} is ${workflow.people} × ${workflow.hours_per_week} × $${workflow.hourly_rate_usd} = $${money(pool.weekly_labor_usd)}.`;
  }).join(' ')}`;
}

// A decision report is one list of blocks. Both outputs print it as it is.
function decisionMarkdown(record) {
  return `# ${record.company_name}: what to do first\n\n${blocksMarkdown(record.report).replace(/^#### /gm, '### ').replace(/^\|  \|  \|$/gm, '| Topic | Answer |')}\n`;
}

function decisionHtml(record) {
  return page(`${record.company_name}: what to do first`, `
    <p class="banner">Internal evaluation packet. Synthetic ${escapeHtml(record.company_name)} profile. Purchase authorized: no. Commercial release approved: no. Price target: $49. Willingness to pay is not validated.</p>
    <h1>${escapeHtml(record.company_name)}: what to do first</h1>
    ${blocksHtml(record.report).replace(/<(\/?)h4>/g, '<$1h3>')}
    <p><a href="toolkit/index.html">Open the toolkit</a>. <a href="${escapeHtml(zipName(record))}">Download it</a>.</p>
  `);
}

function renderMarkdown(record) {
  if (record.presentation === 'decision') return decisionMarkdown(record);
  const finance = record.combined_finance;
  const base = finance.scenarios.find((row) => row.id === 'base');
  const dimensions = record.business_assessment_and_readiness.readiness_dimensions || record.business_assessment_and_readiness.readiness?.dimensions || {};
  return `# ${record.company_name} AI Business Blueprint

## 1. Executive decision summary

${record.executive_decision_summary}${briefMarkdown(record)}

## 2. Business assessment and AI readiness

${record.business_assessment_and_readiness.summary}

${record.business_assessment_and_readiness.readiness_explanation}

Readiness dimensions: business ${dimensions.business ?? 'unassessed'}, technology ${dimensions.technology ?? 'unassessed'}, data ${dimensions.data ?? 'unassessed'}, employee ${dimensions.employee ?? 'unassessed'}, resources ${dimensions.resources ?? 'unassessed'}, security ${dimensions.security ?? 'unassessed'}.

Unknowns:
${list(record.business_assessment_and_readiness.unknowns)}

## 3. Prioritized opportunity portfolio

| Rank | Opportunity | Kind | Depth | Base monthly capacity | Feasibility | Effort |
| --- | --- | --- | --- | ---: | --- | --- |
${record.opportunity_portfolio.map((item) => `| ${item.priority_rank} | ${item.title} | ${item.kind} | ${item.depth === 'detailed_playbook' ? 'detailed implementation playbook' : item.depth === 'exploratory' ? 'concise exploratory guidance' : 'held hypothesis'} | ${item.potential_value?.base_monthly_capacity_usd != null ? `$${money(item.potential_value.base_monthly_capacity_usd)}` : 'not invented'} | ${item.implementation_feasibility} | ${item.required_effort} |`).join('\n')}

${concise(record) ? record.opportunity_portfolio.map((item) => `${item.priority_rank}. ${item.evidence_strength} ${item.risk_and_oversight}`).join('\n') : record.opportunity_portfolio.map((item) => `### ${item.priority_rank}. ${item.title}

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

The 20% materiality threshold is the approved default research-prioritization rule. Strategically important opportunities and inexpensive quick wins may also receive depth. It does not invent value.

## 4. Researched technology recommendations

${record.technology_strategy.coherent_stack}

${concise(record) ? '' : `Reuse:
${list(record.technology_strategy.reuse_existing_software)}

Conflicts resolved:
${list(record.technology_strategy.conflicting_recommendations)}

`}Published references, not purchase recommendations:
${(record.technology_strategy.published_references || []).map((row) => {
        const addOns = (row.add_ons || []).length ? ` Add-ons, not a purchase recommendation: ${(row.add_ons || []).join(' ')}` : '';
        const trial = row.trial ? ` Trial: ${row.trial}` : '';
        return `- ${row.product}: ${(row.plans || []).join('; ')}.${addOns}${trial} Source: ${row.source_url || 'saved playbook'}. ${row.note || ''}`;
      }).join('\n')}

Budget: recommended new spend $${money(record.technology_strategy.budget.recommended_new_spend_monthly_usd)} a month. ${record.technology_strategy.budget.note}

### Current and proposed workflows

${(record.workflows || []).map((graph) => {
        const steps = workflowSteps(graph, concise(record));
        return `### ${workflowTitle(graph.id)}

Current workflow: ${steps.current}

Improved manual baseline:
${steps.manual}

AI-assisted target workflow:
${steps.proposed}`;
      }).join('\n\n')}

## 5. Detailed implementation playbooks

${playbookEntries(record).map((entry) => chapterMarkdown(entry.title, entry.chapter, concise(record))).join('\n')}

${record.company_name === 'Fieldnote' ? 'Leave Copilot off for the first dry run. Evaluate Copilot later only if approved-source retrieval, sensitive-data exclusion, and human-only sending can be shown. If those requirements cannot be satisfied, stay with the improved manual process. Do not enable automatic customer answers, refunds, or unverified integrations.' : ''}

## 6. Combined financial business case

${financeLaborNote(record)}

${finance.eligible_workload_note}

Recovery shares are planning assumptions: conservative 25%, base 40%, optimistic 55%. Monthly capacity is weekly recoverable capacity × 52 / 12.

| Opportunity | Weekly labor | Eligible workload | Base monthly capacity | Incremental software | Implementation cost | Cash savings | Payback |
| --- | ---: | --- | ---: | ---: | --- | --- | --- |
${finance.pools.map((pool) => {
        const baseRow = (pool.recoverable_capacity || []).find((row) => row.id === 'base');
        return `| ${workflowTitle(pool.opportunity_id)} | $${money(pool.confirmed_current_labor?.weekly_usd || pool.weekly_labor_usd)} | ${eligibleLabel(pool.eligible_workload?.status, pool)} | $${money(baseRow?.monthly_usd)} | $${money(pool.incremental_software_monthly_usd)} | unknown; measure during the dry run | unknown | not calculated |`;
      }).join('\n')}

| Scenario | Monthly capacity | Annual capacity | Incremental software | Cash savings | Payback |
| --- | ---: | ---: | ---: | --- | --- |
${finance.scenarios.map((row) => `| ${row.id} | $${money(row.monthly_capacity_usd)} | $${money(row.annual_capacity_usd)} | $${money(row.incremental_software_monthly_usd)} | unknown | not calculated |`).join('\n')}

Base combined capacity is $${money(base.monthly_capacity_usd)} a month. Capacity is not cash. Realizable cash savings are unknown. Payback is not calculated. ${(finance.excluded_from_total || []).map((item) => `${workflowTitle(item.opportunity_id)} is excluded from the total because hours and rate were not stated.`).join(' ')} ${capacityScope(record)}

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

Open [the implementation toolkit](toolkit/index.html). Download [the offline toolkit bundle](${zipName(record)}). The toolkit includes prompts or templates, synthetic cases, configuration checklists, measurement templates, and go/no-go worksheets.

## 9. Relevant evidence and unresolved questions

${evidenceGroups(record).map(([title, items]) => `${title}:\n${evidenceLines(items)}`).join('\n\n')}

Unresolved:
${list(record.evidence_and_unresolved.unresolved)}

## Clarification still needed

Ask only unanswered questions. Users may skip. Do not invent answers.

${(record.clarification?.questions || []).map((item) => `- ${item.question} (${String(item.impact || '').replace(/_/g, ' ')})`).join('\n')}

## Security and privacy

${securityMarkdown(record)}

## Sources and methodology

Saved playbooks were reused. Finance is deterministic. The assembly narrative does not authorize a purchase. Documentation is not account proof.
`;
}

function htmlList(items) {
  return `<ul>${(items || []).map((item) => `<li>${escapeHtml(textOf(item))}</li>`).join('')}</ul>`;
}

function htmlTable(headers, rows) {
  return `<div class="table-wrap"><table><thead><tr>${headers.map((cell) => `<th>${escapeHtml(cell)}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function workflowHtml(graph, short) {
  const steps = workflowSteps(graph, short);
  return `<section class="workflow">
    <h3>${escapeHtml(workflowTitle(graph.id))}</h3>
    <div class="workflow-grid">
      <article><h4>Current workflow</h4><p>${escapeHtml(steps.current)}</p></article>
      <article><h4>Improved manual baseline</h4><p>${escapeHtml(steps.manual).replace(/\n/g, '<br>')}</p></article>
    </div>
    <article class="workflow-target"><h4>AI-assisted target</h4>${steps.directed.html}</article>
  </section>`;
}

function renderHtml(record) {
  if (record.presentation === 'decision') return decisionHtml(record);
  const finance = record.combined_finance;
  const base = finance.scenarios.find((row) => row.id === 'base');
  const dimensions = record.business_assessment_and_readiness.readiness_dimensions || record.business_assessment_and_readiness.readiness?.dimensions || {};
  const body = `
    <p class="banner">Internal evaluation packet. Synthetic ${escapeHtml(record.company_name)} profile. Purchase authorized: no. Commercial release approved: no. Price target: $49. Willingness to pay is not validated.</p>
    <h1>${escapeHtml(record.company_name)} AI Business Blueprint</h1>
    <section class="hero">
      <h2>1. Executive decision summary</h2>
      <p>${escapeHtml(record.executive_decision_summary)}</p>
      <div class="metrics">
        <div><span>Weekly labor</span><strong>$${money(finance.weekly_labor_usd)}</strong></div>
        <div><span>Base monthly capacity</span><strong>$${money(base.monthly_capacity_usd)}</strong></div>
        <div><span>New software</span><strong>$${money(record.technology_strategy.budget.recommended_new_spend_monthly_usd)}</strong></div>
        <div><span>Cash savings</span><strong>Unknown</strong></div>
      </div>
      ${briefHtml(record)}
    </section>
    <h2>2. Business assessment and AI readiness</h2>
    <p>${escapeHtml(record.business_assessment_and_readiness.summary)}</p>
    <p>${escapeHtml(record.business_assessment_and_readiness.readiness_explanation)}</p>
    <p>Readiness dimensions: business ${escapeHtml(dimensions.business ?? 'unassessed')}, technology ${escapeHtml(dimensions.technology ?? 'unassessed')}, data ${escapeHtml(dimensions.data ?? 'unassessed')}, employee ${escapeHtml(dimensions.employee ?? 'unassessed')}, resources ${escapeHtml(dimensions.resources ?? 'unassessed')}, security ${escapeHtml(dimensions.security ?? 'unassessed')}.</p>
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
    ${concise(record) ? htmlList(record.opportunity_portfolio.map((item) => `${item.priority_rank}. ${item.evidence_strength} ${item.risk_and_oversight}`)) : record.opportunity_portfolio.map((item) => `<article class="opportunity"><h3>${escapeHtml(`${item.priority_rank}. ${item.title}`)}</h3><p>${escapeHtml(item.business_relevance)}</p><ul><li>Kind: ${escapeHtml(item.kind)}</li><li>Depth: ${escapeHtml(item.depth)}</li><li>Material share: ${item.modeled_value_share == null ? 'not applicable' : `${Math.round(item.modeled_value_share * 100)}% of confirmed base capacity`}</li><li>Evidence: ${escapeHtml(item.evidence_strength)}</li><li>Oversight: ${escapeHtml(item.risk_and_oversight)}</li></ul></article>`).join('')}
    <p>The 20% materiality threshold is the approved default research-prioritization rule. Strategically important opportunities and inexpensive quick wins may also receive depth. It does not invent value.</p>
    <h2>4. Researched technology recommendations</h2>
    <p>${escapeHtml(record.technology_strategy.coherent_stack)}</p>
    ${concise(record) ? '' : `${htmlList(record.technology_strategy.reuse_existing_software)}
    ${htmlList(record.technology_strategy.conflicting_recommendations)}`}
    ${(record.technology_strategy.published_references || []).map((row) => `<p>${escapeHtml(row.product)}: ${escapeHtml((row.plans || []).join('; '))}.${(row.add_ons || []).length ? ` Add-ons, not a purchase recommendation: ${escapeHtml((row.add_ons || []).join(' '))}` : ''}${row.trial ? ` Trial: ${escapeHtml(row.trial)}` : ''} Source: ${row.source_url ? `<a href="${escapeHtml(row.source_url)}">${escapeHtml(row.source_url)}</a>` : 'saved playbook'}. ${escapeHtml(row.note || '')}</p>`).join('')}
    <p>Budget: recommended new spend $${money(record.technology_strategy.budget.recommended_new_spend_monthly_usd)} a month. ${escapeHtml(record.technology_strategy.budget.note)}</p>
    <h3>Current and proposed workflows</h3>
    ${(record.workflows || []).map((graph) => workflowHtml(graph, concise(record))).join('\n')}
    <h2>5. Detailed implementation playbooks</h2>
    ${playbookEntries(record).map((entry) => chapterHtml(entry.title, entry.chapter, concise(record))).join('\n')}
    ${record.company_name === 'Fieldnote' ? '<p>Leave Copilot off for the first dry run. Evaluate Copilot later only if approved-source retrieval, sensitive-data exclusion, and human-only sending can be shown. If those requirements cannot be satisfied, stay with the improved manual process. Do not enable automatic customer answers, refunds, or unverified integrations.</p>' : ''}
    <h2>6. Combined financial business case</h2>
    <p>${escapeHtml(financeLaborNote(record))} ${escapeHtml(finance.eligible_workload_note)} Recovery shares are planning assumptions: conservative 25%, base 40%, optimistic 55%. Monthly capacity is weekly recoverable capacity × 52 / 12. Capacity is not cash. These figures apply to the proposed AI-assisted target workflows, not to the improved manual baselines.</p>
    ${htmlTable(
      ['Opportunity', 'Weekly labor', 'Eligible workload', 'Base monthly capacity', 'Software', 'Implementation', 'Cash', 'Payback'],
      finance.pools.map((pool) => {
        const baseRow = (pool.recoverable_capacity || []).find((row) => row.id === 'base');
        return [workflowTitle(pool.opportunity_id), `$${money(pool.weekly_labor_usd)}`, eligibleLabel(pool.eligible_workload?.status, pool), `$${money(baseRow?.monthly_usd)}`, `$${money(pool.incremental_software_monthly_usd)}`, 'Measure; hours not invented', 'Unknown', 'Not calculated'];
      }),
    )}
    ${htmlTable(
      ['Scenario', 'Monthly capacity', 'Annual capacity', 'Software', 'Cash', 'Payback'],
      finance.scenarios.map((row) => [row.id, `$${money(row.monthly_capacity_usd)}`, `$${money(row.annual_capacity_usd)}`, `$${money(row.incremental_software_monthly_usd)}`, 'Unknown', 'Not calculated']),
    )}
    <p>${escapeHtml(finance.shared_software.note)}</p>
    <p>${escapeHtml(finance.shared_implementation.note)}</p>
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
    <p><a href="toolkit/index.html">Open the implementation toolkit</a> at <code>toolkit/index.html</code>. <a href="${escapeHtml(zipName(record))}">Download the offline toolkit bundle</a> at <code>${escapeHtml(zipName(record))}</code>. The toolkit includes prompts or templates, synthetic cases, configuration checklists, measurement templates, and go/no-go worksheets.</p>
    <h2>9. Relevant evidence and unresolved questions</h2>
    ${evidenceGroups(record).map(([title, items]) => `<h3>${escapeHtml(title)}</h3>${evidenceHtml(items)}`).join('')}
    ${htmlList(record.evidence_and_unresolved.unresolved)}
    <h2>Clarification still needed</h2>
    <p>Ask only unanswered questions. Users may skip. Do not invent answers.</p>
    ${htmlList((record.clarification?.questions || []).map((item) => `${item.question} (${String(item.impact || '').replace(/_/g, ' ')})`))}
    <h2>Security and privacy</h2>
    <p>${escapeHtml(securityMarkdown(record)).replace(/\n/g, '<br>')}</p>
    <h2>Sources and methodology</h2>
    <p>Saved playbooks were reused. Finance is deterministic. The assembly narrative does not authorize a purchase. Documentation is not account proof.</p>
    <p class="footer">Internal release marking: owner-review candidate. Not a customer-approved deliverable. Not approved for purchase.</p>
  `;
  return page(`${record.company_name} AI Business Blueprint`, body);
}

function page(title, body) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>
@page { size: letter; margin: 0.65in 0.65in 0.8in; @bottom-center { content: "Page " counter(page) " of " counter(pages); font-family: sans-serif; font-size: 10px; color: #57534e; } }
body{font-family:Georgia,serif;color:#1c1917;background:#f6f1e8;margin:0;line-height:1.45}
main{max-width:920px;margin:0 auto;padding:28px 24px 48px;background:#fffdf9}
h1,h2,h3,h4{font-family:sans-serif;break-after:avoid}
.banner,.footer{font-family:sans-serif;font-size:12px;color:#57534e}
.hero{background:#f5efe6;padding:16px 18px;margin:12px 0 24px}
.metrics,.cards,.workflow-grid,.roadmap{display:grid;gap:12px}
.metrics{grid-template-columns:repeat(4,minmax(0,1fr))}
.cards,.workflow-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
.roadmap{grid-template-columns:repeat(2,minmax(0,1fr))}
.metrics div,.cards article,.workflow article,.roadmap article,.flow-step,.opportunity{background:#fff;border:1px solid #d6d3d1;padding:10px 12px}
.metrics span,.role{display:block;font-family:sans-serif;font-size:11px;text-transform:uppercase;color:#57534e}
.workflow-target{margin-top:12px}
.directed{padding-left:20px}
.directed li{margin:0 0 10px;break-inside:avoid}
.branches{margin:6px 0 0 12px}
.arrow{font-family:sans-serif;font-size:13px;color:#44403c}
blockquote{margin:6px 0 0;padding:6px 10px;border-left:3px solid #d6d3d1;color:#44403c}
pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px;line-height:1.4;background:#f5efe6;border:1px solid #d6d3d1;padding:10px 12px}
table{border-collapse:collapse;width:100%;font-size:13px;margin:12px 0 20px}
th,td{border:1px solid #d6d3d1;padding:6px 8px;vertical-align:top;text-align:left}
td{overflow-wrap:anywhere}
tr{break-inside:avoid}
th{background:#f5efe6}
a{color:#1d4ed8}
@media (max-width:800px){.metrics,.cards,.workflow-grid,.roadmap{grid-template-columns:1fr}}
@media print{body{background:#fff}main{background:#fff;padding:0}.metrics,.cards,.workflow-grid,.roadmap{grid-template-columns:1fr 1fr}}
</style></head><body><main>${body}</main></body></html>`;
}

module.exports = { renderMarkdown, renderHtml };
