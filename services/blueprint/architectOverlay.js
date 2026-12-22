'use strict';

const { commercialAcceptance } = require('./commercialAcceptance');
const { forbiddenNouns, scopeSentences } = require('../playbook/scopedActions');

function workflowGraph(preferred, opportunityId) {
  const lookup = opportunityId === 'shipment-status'
    ? 'A person copies only the status they have already verified. Do not invent a tracking event.'
    : 'A person opens the matching order and copies only the approved status fields.';
  const draft = preferred.ai_responsibility || 'The assistant drafts an unsent reply from the approved fields.';
  return {
    nodes: [
      { id: 'trigger', role: 'trigger', label: opportunityId === 'shipment-status' ? 'A customer asks where a shipment is.' : 'A customer asks for an order status.' },
      { id: 'lookup', role: 'action', label: lookup },
      { id: 'match', role: 'decision', label: 'Is there exactly one matching record, and are the approved fields present?' },
      { id: 'stop', role: 'exception', label: 'Stop. Ask a person to resolve the mismatch. Do not guess.' },
      { id: 'draft', role: 'action', label: draft },
      { id: 'approve', role: 'approval', label: preferred.human_approval || 'A person reviews the draft and sends it.' },
      { id: 'done', role: 'outcome', label: 'The customer receives a reply that a person checked and sent.' },
    ],
    edges: [
      { from: 'trigger', to: 'lookup' },
      { from: 'lookup', to: 'match' },
      { from: 'match', to: 'stop', label: 'No' },
      { from: 'match', to: 'draft', label: 'Yes' },
      { from: 'draft', to: 'approve' },
      { from: 'approve', to: 'done' },
    ],
  };
}

function applyArchitectOverlay(record, packet) {
  const preferred = (packet.architectures || []).find((item) => item.id === packet.preferred_id) || null;
  const chapterKey = Object.keys(record.playbooks || {}).find((key) => record.playbooks[key]?.solution_architecture);
  const chapter = chapterKey ? record.playbooks[chapterKey] : null;
  if (!chapter || !preferred) return record;
  const forbidden = record.customer_facts?.forbidden || [];
  const boundary = scopeSentences(preferred.security_boundary, forbidden);
  const safeguards = [
    boundary,
    'Paste only the approved fields. A general-purpose assistant is not verified as safe for other customer data.',
    `A person sends the message.${forbidden.length ? ` These stay off: ${forbiddenNouns(forbidden)}.` : ''}`,
  ].filter(Boolean);
  const architecture = chapter.solution_architecture;
  Object.assign(architecture, {
    preferred_target_technology: `${preferred.strategy_family}: ${preferred.ai_responsibility}`,
    preferred_target_status: 'hypothesis',
    conditional_implementation_eligibility: 'Usable as a supervised pilot only. Components marked conditional or missing evidence are not verified product capabilities.',
    model_role: preferred.ai_responsibility,
    human_controls: preferred.human_approval,
    excluded_data: [boundary, ...(architecture.excluded_data || [])].filter(Boolean),
    immediate_pilot_actions: preferred.pilot_steps.slice(0, 4),
    implementation_prompt: preferred.prompt,
    synthetic_example: preferred.synthetic_example,
    verification_rows: preferred.verification,
    measurement: preferred.measurement,
    cost_statement: preferred.commercial,
    strategy_comparison: packet.architectures.map((item) => ({
      strategy: item.strategy_family,
      finding: `${item.usable ? 'Hypothesis, not tested' : 'Not usable'}. ${item.ai_responsibility} Complexity: ${item.complexity}.`,
    })),
    researched_solution: [
      `Business outcome: ${preferred.business_outcome}`,
      `AI responsibility: ${preferred.ai_responsibility}`,
      `Inputs: ${preferred.inputs.join('; ')}`,
      `Outputs: ${preferred.outputs.join('; ')}`,
      `Integration: ${preferred.integration || 'No new integration is required for the first pilot.'}`,
      `Security boundary: ${boundary}`,
    ],
    eligibility_test: (preferred.claims_requiring_research || []).join(' '),
    production_authorized: false,
    purchase_authorized: false,
    manual_baseline_is_not_the_ai_solution: true,
  });
  if (record.workflows?.[0]) record.workflows[0].proposed = workflowGraph(preferred, packet.opportunity_id);
  const capacity = (record.executive_decision_summary || '').match(/Combined base recoverable capacity is[^.]+\./);
  record.executive_decision_summary = [
    `The first pilot is a hypothesis: ${preferred.ai_responsibility}`,
    preferred.business_outcome,
    'Verified facts, conditional components, and missing evidence are separated in the capability table. This is not a verified product recommendation.',
    'Buy nothing. Production and purchase stay unauthorized.',
    capacity ? capacity[0] : '',
    'That figure is capacity, not cash.',
  ].filter(Boolean).join(' ');
  record.solution_architect = {
    preferred_id: preferred.id,
    prompt: preferred.prompt,
    example: preferred.synthetic_example,
    safeguards,
    architectures: packet.architectures.map((item) => ({
      id: item.id,
      strategy_family: item.strategy_family,
      design_status: item.usable ? 'hypothesis_not_tested' : 'not_usable',
      complexity: item.complexity,
    })),
  };
  record.commercial_acceptance = commercialAcceptance({ numeric_score: null, floors_passed: false });
  record.purchase_authorized = false;
  record.commercial_release_approved = false;
  record.phase_7e = {
    hypothesis_only: true,
    preferred_id: preferred.id,
    model_design: true,
  };
  return record;
}

module.exports = { applyArchitectOverlay, workflowGraph };
