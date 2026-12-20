'use strict';

const { semanticFailures, workflowReachabilityFailures } = require('./workflowSemantics');

const ROLES = ['trigger', 'action', 'decision', 'approval', 'exception', 'outcome'];
const DIMENSIONS = {
  business: 15,
  commercial: 15,
  financial: 15,
  workflow: 15,
  technology: 10,
  roadmap: 10,
  evidence: 10,
  presentation: 5,
  risk: 5,
};

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

const ROLE_ALIASES = Object.freeze({
  process: 'action',
  step: 'action',
  task: 'action',
  human_approval: 'approval',
  'human-approval': 'approval',
});

function normalizeWorkflows(payload) {
  return asArray(payload?.workflows).map((graph) => ({
    ...graph,
    nodes: asArray(graph.nodes).map((node) => {
      const aliased = ROLE_ALIASES[node.role] || node.role;
      const stopLike = /\b(exception|stop without|without posting|without sending|do not (?:post|send|refund))\b/i.test(String(node.label || ''));
      return {
        ...node,
        role: aliased === 'action' && stopLike ? 'exception' : aliased,
      };
    }),
  }));
}

function validateWorkflows(payload, context = {}) {
  const failures = [];
  const workflows = normalizeWorkflows(payload);
  if (!workflows.length) failures.push('no workflow graph');
  const allowedIds = new Set(context.opportunityIds || []);
  for (const graph of workflows) {
    if (allowedIds.size && !allowedIds.has(graph.id)) failures.push(`unexpected workflow ${graph.id}`);
    const ids = [];
    for (const node of asArray(graph.nodes)) {
      if (!node.id || ids.includes(node.id)) failures.push(`${graph.id || 'workflow'} has a bad node id`);
      ids.push(node.id);
      if (!ROLES.includes(node.role)) failures.push(`${graph.id} node ${node.id} has role ${node.role}`);
      if (!String(node.label || '').trim()) failures.push(`${graph.id} node ${node.id} has no label`);
    }
    const edges = asArray(graph.edges);
    for (const edge of edges) {
      if (!ids.includes(edge.from) || !ids.includes(edge.to)) failures.push(`${graph.id} has a dangling edge`);
    }
    failures.push(...semanticFailures(graph));
    if (graph.id === 'supplier-bills') {
      const blob = JSON.stringify(graph).toLowerCase();
      if (!blob.includes('supplier') || !blob.includes('sales invoice') || !blob.includes('expense')) {
        failures.push('supplier-bills graph collapses supplier bills, sales invoices, and paid expenses');
      }
    }
  }
  return { ok: failures.length === 0, failures, workflows };
}

function validatePlans(payload, context = {}) {
  const failures = [];
  const plans = asArray(payload?.plans);
  const allowedIds = new Set(context.opportunityIds || []);
  if (!plans.length) failures.push('no plan');
  for (const plan of plans) {
    if (allowedIds.size && !allowedIds.has(plan.opportunity_id)) failures.push(`unexpected plan ${plan.opportunity_id}`);
    if (asArray(plan.steps).length < 6) failures.push(`${plan.opportunity_id || 'plan'} has fewer than six steps`);
    if (asArray(plan.steps).some((step) => String(step).trim().length < 12)) {
      failures.push(`${plan.opportunity_id || 'plan'} has an empty step`);
    }
  }
  return { ok: failures.length === 0, failures, plans };
}

function interpretEvaluation(evaluation) {
  const dimensions = evaluation?.dimensions || {};
  const failures = [];
  for (const [name, max] of Object.entries(DIMENSIONS)) {
    const score = Number(dimensions[name]);
    if (!Number.isFinite(score)) failures.push(`missing dimension ${name}`);
    else if (score < Math.ceil(max * 0.7)) failures.push(`${name} is below 70 percent of ${max}`);
  }
  const critical = asArray(evaluation?.critical).filter(Boolean);
  if (critical.length) failures.push(`critical: ${critical.join('; ')}`);
  const total = Number(evaluation?.total);
  if (!(total >= 85)) failures.push(`total ${total} is below 85`);
  return {
    ok: failures.length === 0,
    failures,
    total: Number.isFinite(total) ? total : null,
    dimensions,
    critical,
    independent: false,
  };
}

module.exports = {
  ROLES,
  DIMENSIONS,
  validateWorkflows,
  normalizeWorkflows,
  validatePlans,
  interpretEvaluation,
  workflowReachabilityFailures,
};
