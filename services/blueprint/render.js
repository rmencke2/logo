'use strict';

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
}

function list(items) {
  return (items || []).map((item) => `- ${typeof item === 'string' ? item : item.role ? `${item.role}: ${item.work}` : JSON.stringify(item)}`).join('\n');
}

function money(value) {
  if (value == null || Number.isNaN(Number(value))) return 'unknown';
  return Number(value).toLocaleString('en-US');
}

function renderMarkdown(record) {
  const finance = record.combined_finance;
  const base = finance.scenarios.find((row) => row.id === 'base');
  return `# ${record.company_name} AI Business Blueprint

Synthetic profile. Purchase authorized: no. Commercial release approved: no. Price target: $49. Willingness to pay is not validated.

## 1. Executive decision summary

${record.executive_decision_summary}

## 2. Business assessment and AI readiness

${record.business_assessment_and_readiness.summary}

${record.business_assessment_and_readiness.readiness_explanation}

Readiness dimensions: ${Object.entries(record.business_assessment_and_readiness.readiness.dimensions || {}).map(([key, value]) => `${key} ${value == null ? 'unassessed' : value}`).join('; ')}.

Unknowns:
${list(record.business_assessment_and_readiness.unknowns)}

## 3. Prioritized opportunity portfolio

${record.opportunity_portfolio.map((item) => `### ${item.priority_rank}. ${item.title}

${item.business_relevance}

- Kind: ${item.kind}
- Depth: ${item.depth === 'detailed_playbook' ? 'detailed implementation playbook' : item.depth === 'exploratory' ? 'concise exploratory guidance' : 'held hypothesis'}
- Evidence: ${item.evidence_strength}
- Value: ${item.potential_value?.base_monthly_capacity_usd != null ? `base recoverable capacity $${money(item.potential_value.base_monthly_capacity_usd)} a month, capacity not cash` : item.potential_value?.note}
- Effort: ${item.required_effort}
- Dependencies: ${(item.dependencies || []).join('; ')}
- Feasibility: ${item.implementation_feasibility}
- Oversight: ${item.risk_and_oversight}
`).join('\n')}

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
        const billingLabel = row.billing_period === 'pay_annually_display'
          ? 'pay annually on the retrieved page'
          : row.billing_period === 'month'
            ? 'monthly'
            : row.billing_period;
        const billing = billingLabel ? ` Billing display: ${billingLabel}.` : '';
        return `- ${row.product}: ${(row.plans || []).join('; ')}.${addOns}${trial}${billing} Source: ${row.source_url}. ${row.note || ''}`;
      }).join('\n')}
- HubSpot: current plan and published price were not established in this blueprint. No HubSpot purchase is recommended.

Budget: recommended new spend $${money(record.technology_strategy.budget.recommended_new_spend_monthly_usd)} a month. ${record.technology_strategy.budget.note}

### Current and proposed workflows

Current work: support staff draft replies, and sellers rewrite notes. The proposed work keeps a person on every send and every save.

${(record.workflows || []).map((graph) => `### ${graph.id}

${(graph.nodes || []).map((node) => `- ${node.role}: ${node.label}`).join('\n')}

${(graph.edges || []).map((edge) => {
        const from = (graph.nodes || []).find((node) => node.id === edge.from);
        const to = (graph.nodes || []).find((node) => node.id === edge.to);
        return `- ${from?.label || edge.from} → ${to?.label || edge.to}${edge.when ? ` (${edge.when})` : ''}`;
      }).join('\n')}`).join('\n\n')}

## 5. Detailed implementation playbooks

### Support drafts

Detailed playbook reused from the saved Fieldnote packet. ${record.playbooks.support_drafts.first_action}

Documented path: ${record.playbooks.support_drafts.documented_path?.path || record.playbooks.support_drafts.documented_path}

Human gate: ${record.playbooks.support_drafts.human_gate}

Preferred strategy: ${record.playbooks.support_drafts.strategy?.decision || 'Start in the existing Intercom Inbox. Buy nothing. A person sends.'}

Stop condition: ${record.playbooks.support_drafts.strategy?.stop_condition || 'Stop if a person cannot stay on every send.'}

Setup path:
${(record.playbooks.support_drafts.configuration_steps || []).map((item) => `- ${item.product} ${item.feature}: ${item.menu_or_configuration_path}
${(item.setup_instructions || []).map((step) => `  - ${step}`).join('\n')}
  - Expected result: ${item.expected_result || 'A reviewable unsent draft.'}
  - Source: ${item.source_url || 'saved playbook'}`).join('\n')}

Configuration:
${(record.playbooks.support_drafts.configuration_guidance || []).map((item) => `- ${item.area}: ${item.instruction}`).join('\n')}

Checklist:
${(record.playbooks.support_drafts.checklist || []).map((item) => `- ${item.owner}: ${item.action} Done when: ${item.done_when}`).join('\n')}

Pilot tests:
${(record.playbooks.support_drafts.pilot_tests || []).map((item) => `- ${item.id}: ${item.test} Pass: ${item.pass}`).join('\n')}

Measurement:
${record.playbooks.support_drafts.measurement?.design || 'Measure draft time against the baseline.'}
${(record.playbooks.support_drafts.measurement?.metrics || []).map((item) => `- ${item.name}: ${item.method}`).join('\n')}

Support go/no-go:
- Now: ${record.playbooks.support_drafts.go_no_go?.now || 'Go for a no-purchase dry run.'}
- Live pilot: ${record.playbooks.support_drafts.go_no_go?.live_pilot_gate || 'Unknown boundaries fail closed.'}
- Expansion: ${record.playbooks.support_drafts.go_no_go?.expansion_gate || 'Compare measured time with the manual baseline.'}
- Fallback: ${record.playbooks.support_drafts.go_no_go?.fallback || 'Stay with the improved manual process.'}

Conditional branches:
${(record.playbooks.support_drafts.conditional_branches || []).map((item) => `- ${item.branch}`).join('\n')}

### Sales notes

${list(record.playbooks.sales_notes.guidance)}

### Billing lookup

${list(record.playbooks.billing_lookup.guidance)}

## 6. Combined financial business case

Weekly confirmed labor: $${money(finance.weekly_labor_usd)}. Support is 6 × 5 × $80 = $2,400. Sales is 8 × 3 × $90 = $2,160. Those people differ, so the pools are added once. Monthly capacity is weekly recoverable capacity × 52 / 12.

The stated hours are treated as fully eligible for these opportunities. Recovery shares are planning assumptions: conservative 25%, base 40%, optimistic 55%. Volume is unknown, so these figures are not a measured result.

| Scenario | Monthly capacity | Annual capacity | Incremental software |
| --- | ---: | ---: | ---: |
${finance.scenarios.map((row) => `| ${row.id} | $${money(row.monthly_capacity_usd)} | $${money(row.annual_capacity_usd)} | $${money(row.incremental_software_monthly_usd)} |`).join('\n')}

Base combined capacity is $${money(base.monthly_capacity_usd)} a month. Capacity is not cash. Realizable cash savings are unknown. Payback is not calculated. Billing lookup is excluded from the total because hours and rate were not stated.

${finance.shared_software.note}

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

Open toolkit/index.html. The combined files are the portfolio worksheet, combined measurement sheet, sales-note validation sheet, technology decision log, and go/no-go sheet. Files prefixed with support- are the saved support-drafts implementation materials, including the configuration checklist, measurement worksheet, and operating template.

## 9. Relevant evidence and unresolved questions

Support sources:
${(record.evidence_and_unresolved.support_sources || []).map((item) => `- ${item.id} ${item.claim}: ${item.url} retrieved ${item.retrieved_at || 'unknown'} (${item.verification_status || 'documentation_retrieved'})`).join('\n')}

Sales sources:
${(record.evidence_and_unresolved.sales_sources || []).map((item) => `- ${item.question}: ${item.url} retrieved ${item.retrieved_at} (${item.evidence_status || 'documentation_retrieved'})`).join('\n') || '- No sales page was retrieved.'}
${(record.evidence_and_unresolved.sales_retrieval_failures || []).map((item) => `- Retrieval failed for ${item.url}: ${item.reason}`).join('\n')}

Unresolved:
${list(record.evidence_and_unresolved.unresolved)}

## Security and privacy

A person sends every customer reply and saves every sales note. Automatic refunds stay off. Payment data stays out of prompts. Automatic customer answers stay off. Leave Copilot off for the first dry run. Do not connect GitHub or a whole Notion workspace. If Intercom hosting or HubSpot permissions cannot be established, keep the exercise offline or stay with the current manual process. Stop if an unapproved source, a payment detail, or an automatic reply appears.

${record.playbooks.support_drafts.exceptions?.responsible_sender || 'An authorized support agent is the only actor who may send a reply.'}
${list(record.playbooks.support_drafts.exceptions?.restricted_case_handling)}

## Sources and methodology

The support playbook was reused. Sales-note pages were fetched only to avoid inventing a HubSpot path. Finance is deterministic. The assembly narrative does not authorize a purchase.
`;
}

function renderHtml(record, markdown) {
  const lines = String(markdown || '').split('\n');
  const html = [];
  let inList = false;
  let inTable = false;
  const closeList = () => { if (inList) { html.push('</ul>'); inList = false; } };
  const closeTable = () => { if (inTable) { html.push('</tbody></table>'); inTable = false; } };
  for (const line of lines) {
    if (/^\|/.test(line)) {
      closeList();
      const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
      if (cells.every((cell) => /^:?-+:?$/.test(cell))) continue;
      if (!inTable) {
        html.push('<table><thead><tr>' + cells.map((cell) => `<th>${escapeHtml(cell)}</th>`).join('') + '</tr></thead><tbody>');
        inTable = true;
      } else {
        html.push('<tr>' + cells.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('') + '</tr>');
      }
      continue;
    }
    closeTable();
    if (/^# /.test(line)) { closeList(); html.push(`<h1>${escapeHtml(line.slice(2))}</h1>`); continue; }
    if (/^## /.test(line)) { closeList(); html.push(`<h2>${escapeHtml(line.slice(3))}</h2>`); continue; }
    if (/^### /.test(line)) { closeList(); html.push(`<h3>${escapeHtml(line.slice(4))}</h3>`); continue; }
    if (/^- /.test(line)) {
      if (!inList) { html.push('<ul>'); inList = true; }
      html.push(`<li>${escapeHtml(line.slice(2))}</li>`);
      continue;
    }
    closeList();
    if (!line.trim()) continue;
    html.push(`<p>${escapeHtml(line)}</p>`);
  }
  closeList();
  closeTable();
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(record.company_name)} AI Business Blueprint</title>
<style>body{font-family:Georgia,serif;max-width:860px;margin:32px auto;color:#1c1917;line-height:1.45} h1,h2,h3{font-family:sans-serif} table{border-collapse:collapse;width:100%;margin:12px 0} th,td{border:1px solid #d6d3d1;padding:6px 8px;text-align:left} th{background:#f5f5f4}</style>
</head><body>${html.join('\n')}</body></html>`;
}

module.exports = { renderMarkdown, renderHtml };
