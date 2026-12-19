'use strict';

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
  const outcomes = nodes.filter((node) => node.role === 'outcome');
  const approval = nodes.find((node) => node.role === 'approval');
  const reached = reachableFrom(trigger && trigger.id, edges);
  for (const node of nodes) {
    if (node.id && !reached.has(node.id)) failures.push(`${id} node ${node.id} is unreachable from the trigger`);
  }
  if (outcomes.length && !outcomes.some((node) => reached.has(node.id))) failures.push(`${id} outcome is unreachable`);
  if (approval && !outcomes.some((node) => reachableFrom(approval.id, edges).has(node.id))) {
    failures.push(`${id} approval does not reach the outcome`);
  }
  return failures;
}

function labelsOf(graph) {
  return asArray(graph?.nodes).map((node) => `${node.role || ''} ${node.label || ''}`).join('\n');
}

function consequential(labels) {
  return /auto(?:matically)?\s+(?:post|send|refund|publish)|(?:post|send|refund|publish)(?:s|ing)?\s+the\b/i.test(labels);
}

function unauthorizedWrite(labels) {
  return /auto(?:matically)?\s+(?:post|send|refund|publish)/i.test(labels)
    && !/person|bookkeeper|approv/i.test(labels);
}

function failureLanguage(graph) {
  const nodes = asArray(graph?.nodes);
  const edges = asArray(graph?.edges);
  return nodes.some((node) => /\b(fail|failed|error|timed out|could not)\b/i.test(node.label || ''))
    || edges.some((edge) => /\b(fail|failed|error|exception)\b/i.test(edge.when || ''));
}

function semanticFailures(graph) {
  const failures = [];
  const nodes = asArray(graph?.nodes);
  const edges = asArray(graph?.edges);
  const id = graph?.id || 'workflow';
  const labels = labelsOf(graph);
  if (!nodes.some((node) => node.role === 'trigger')) failures.push(`${id} is missing a trigger`);
  if (!nodes.some((node) => node.role === 'outcome')) failures.push(`${id} is missing an outcome`);
  failures.push(...workflowReachabilityFailures(graph));

  if (unauthorizedWrite(labels)) failures.push(`${id} permits an unauthorized write`);

  const approval = nodes.find((node) => node.role === 'approval');
  const decisions = nodes.filter((node) => node.role === 'decision');
  if (consequential(labels) && !approval) failures.push(`${id} performs a consequential action without an approval`);
  if (approval) {
    const rejectEdge = edges.some((edge) => {
      if (edge.from !== approval.id) return false;
      const target = nodes.find((node) => node.id === edge.to);
      if (!target) return false;
      const completes = /selects send|posts the approved|files the approved|was sent|is sent|is posted|is recorded|is retrievable|manually files/i.test(target.label || '');
      if (completes) return false;
      return target.role === 'exception'
        || /reject/i.test(String(edge.when || ''))
        || /reject|do not|stop|not sent|not posted|unsent|unposted/i.test(target.label || '');
    });
    const decisionReject = decisions.some((node) => edges.filter((edge) => edge.from === node.id).length >= 2);
    if (!rejectEdge && !decisionReject) failures.push(`${id} approval has no rejection path`);
  }
  for (const node of decisions) {
    if (edges.filter((edge) => edge.from === node.id).length < 2) {
      failures.push(`${id} decision ${node.id} has no reject path`);
    }
  }
  if (failureLanguage(graph) && !nodes.some((node) => node.role === 'exception')) {
    failures.push(`${id} describes a failed operation without an exception path`);
  }
  return failures;
}

module.exports = {
  semanticFailures,
  workflowReachabilityFailures,
  consequential,
  unauthorizedWrite,
};
