'use strict';

function usd(value) {
  return `$${Math.round(Number(value)).toLocaleString('en-US')}`;
}

function close(left, right) {
  return Math.abs(Number(left) - Number(right)) <= 0.02;
}

function checkReferenceContent(content) {
  const failures = [];
  const notes = [];
  const profile = content?.profile || {};
  const hours = Number(profile.hours_per_week);
  const rate = Number(profile.loaded_hourly_usd);
  const opportunities = Array.isArray(content?.opportunities) ? content.opportunities : [];
  if (!profile.name) failures.push('reference profile has no name');
  if (!opportunities.length) failures.push('reference has no opportunities');
  for (const row of opportunities) {
    if (!Array.isArray(row) || !row[1] || !row[2]) failures.push('opportunity is missing a title or status');
  }
  const workflows = content?.workflows || {};
  const names = Object.keys(workflows);
  if (!names.length) failures.push('reference has no workflow graphs');
  let branched = false;
  for (const name of names) {
    const graph = workflows[name];
    const nodes = graph.nodes || [];
    const ids = nodes.map((node) => node[0]);
    if (ids.length < 5) failures.push(`${name} has fewer than five nodes`);
    if (new Set(ids).size !== ids.length) failures.push(`${name} repeats a node id`);
    const outgoing = {};
    for (const edge of graph.edges || []) {
      if (!ids.includes(edge[0]) || !ids.includes(edge[1])) failures.push(`${name} has a dangling edge`);
      outgoing[edge[0]] = (outgoing[edge[0]] || 0) + 1;
    }
    if (Object.values(outgoing).some((count) => count >= 2)) branched = true;
  }
  if (names.length && !branched) failures.push('no workflow graph has a branch for an exception or rejection');
  for (const item of content?.evidence || []) {
    if (!item.url || !/^https?:\/\//.test(item.url)) failures.push(`${item.id || 'evidence'} has no source URL`);
    if (!item.verification) failures.push(`${item.id || 'evidence'} has no verification state`);
  }
  if (!(content?.evidence || []).length) failures.push('reference has no evidence records');
  for (const scenario of content?.financial_scenarios || []) {
    if (!Number.isFinite(hours) || !Number.isFinite(rate)) {
      failures.push(`${scenario.scenario} cannot be checked without hours and a rate`);
      continue;
    }
    const gross = hours * rate * 52 * Number(scenario.saved_fraction);
    const recurring = Number(scenario.monthly_software_assumption) * 12;
    const net = gross - recurring - Number(scenario.setup_usd);
    const monthlyNet = (gross - recurring) / 12;
    const payback = monthlyNet === 0 ? null : Number(scenario.setup_usd) / monthlyNet;
    if (!close(gross, scenario.gross_annual)) failures.push(`${scenario.scenario} gross does not match hours, rate, and share`);
    if (!close(net, scenario.year_one_net)) failures.push(`${scenario.scenario} year-one net does not match gross, software, and setup`);
    if (payback == null || !close(payback, scenario.payback_months)) failures.push(`${scenario.scenario} payback does not match setup and monthly net`);
  }
  if (!(content?.financial_scenarios || []).length) failures.push('reference has no financial scenarios');
  return { ok: failures.length === 0, failures, notes };
}

function checkReferenceParity(content, renderedText) {
  const failures = [];
  const gaps = [];
  const norm = String(renderedText || '').replace(/\s+/g, ' ').toLowerCase();
  const name = String(content?.profile?.name || '');
  if (name && !norm.includes(name.toLowerCase())) failures.push(`rendered reference omits ${name}`);
  for (const row of content?.opportunities || []) {
    const title = String(row[1] || '');
    if (title && !norm.includes(title.toLowerCase())) failures.push(`rendered reference omits opportunity ${title}`);
  }
  for (const scenario of content?.financial_scenarios || []) {
    for (const amount of [scenario.gross_annual, scenario.year_one_net]) {
      const label = usd(amount);
      if (!norm.includes(label.toLowerCase())) failures.push(`rendered reference omits ${label}`);
    }
  }
  for (const [name, graph] of Object.entries(content?.workflows || {})) {
    for (const node of graph.nodes || []) {
      const label = String(node[1] || '');
      if (!label) continue;
      if (norm.includes(label.toLowerCase())) continue;
      const words = label.toLowerCase().split(/\W+/).filter((word) => word.length >= 4);
      if (words.length && words.every((word) => norm.includes(word))) {
        gaps.push(`${name}: ${label} is not contiguous in the text extract`);
      } else {
        failures.push(`${name} label is missing from the render: ${label}`);
      }
    }
  }
  return { ok: failures.length === 0, failures, gaps };
}

module.exports = { checkReferenceContent, checkReferenceParity, usd };
