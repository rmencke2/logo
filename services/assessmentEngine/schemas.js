'use strict';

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

function reachableFrom(start, edges) {
  const seen = new Set();
  const stack = start ? [start] : [];
  while (stack.length) {
    const current = stack.pop();
    if (seen.has(current)) continue;
    seen.add(current);
    for (const edge of edges) {
      if (edge.from === current && !seen.has(edge.to)) stack.push(edge.to);
    }
  }
  return seen;
}

function workflowReachabilityFailures(graph) {
  const failures = [];
  const nodes = asArray(graph?.nodes);
  const edges = asArray(graph?.edges);
  const id = graph?.id || 'workflow';
  const trigger = nodes.find((node) => node.role === 'trigger');
  const outcome = nodes.find((node) => node.role === 'outcome');
  const approval = nodes.find((node) => node.role === 'approval');
  const reached = reachableFrom(trigger && trigger.id, edges);
  for (const node of nodes) {
    if (node.id && !reached.has(node.id)) failures.push(`${id} node ${node.id} is unreachable from the trigger`);
  }
  if (outcome && !reached.has(outcome.id)) failures.push(`${id} outcome is unreachable`);
  if (approval && (!outcome || !reachableFrom(approval.id, edges).has(outcome.id))) {
    failures.push(`${id} approval does not reach the outcome`);
  }
  return failures;
}

function validateWorkflows(payload, context = {}) {
  const failures = [];
  const workflows = asArray(payload?.workflows);
  if (!workflows.length) failures.push('no workflow graph');
  const allowedIds = new Set(context.opportunityIds || []);
  for (const graph of workflows) {
    if (allowedIds.size && !allowedIds.has(graph.id)) failures.push(`unexpected workflow ${graph.id}`);
    const ids = [];
    const roles = new Set();
    for (const node of asArray(graph.nodes)) {
      if (!node.id || ids.includes(node.id)) failures.push(`${graph.id || 'workflow'} has a bad node id`);
      ids.push(node.id);
      if (!ROLES.includes(node.role)) failures.push(`${graph.id} node ${node.id} has role ${node.role}`);
      roles.add(node.role);
      if (!String(node.label || '').trim()) failures.push(`${graph.id} node ${node.id} has no label`);
    }
    for (const role of ROLES) {
      if (!roles.has(role)) failures.push(`${graph.id} is missing a ${role} node`);
    }
    const edges = asArray(graph.edges);
    for (const edge of edges) {
      if (!ids.includes(edge.from) || !ids.includes(edge.to)) failures.push(`${graph.id} has a dangling edge`);
    }
    for (const node of asArray(graph.nodes)) {
      if (node.role !== 'decision') continue;
      if (edges.filter((edge) => edge.from === node.id).length < 2) {
        failures.push(`${graph.id} decision ${node.id} has no reject path`);
      }
    }
    failures.push(...workflowReachabilityFailures(graph));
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
  validatePlans,
  interpretEvaluation,
  workflowReachabilityFailures,
};
