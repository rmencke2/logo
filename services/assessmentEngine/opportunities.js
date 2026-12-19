'use strict';

const { TAXONOMY } = require('./catalog');

function discoverOpportunities(profile) {
  const stated = new Set(profile.workflows.map((item) => item.id));
  const slugs = new Set(profile.stack.map((item) => item.slug).filter(Boolean));
  const found = [];

  for (const item of TAXONOMY.opportunities) {
    const workflow = profile.workflows.find((entry) => entry.id === item.id);
    const industryHit = item.industries.includes(profile.industry);
    const stackHit = item.stack_any.some((slug) => slugs.has(slug));
    let kind = null;
    if (workflow) kind = 'confirmed';
    else if (stackHit) kind = 'discovered';
    else if (industryHit && profile.people != null && profile.people >= 200) kind = 'strategic';
    else if (industryHit) kind = 'discovered';
    if (!kind) continue;
    if (kind !== 'confirmed' && stated.has(item.id)) kind = 'confirmed';

    const weeklySignal = workflow && workflow.hours_per_week != null && workflow.hourly_rate_usd != null;
    const priority = kind === 'confirmed'
      ? (weeklySignal ? 100 : 80)
      : kind === 'discovered'
        ? (stackHit ? 40 : 25)
        : 10;

    found.push({
      id: item.id,
      function: item.function,
      title: item.title,
      kind,
      priority,
      complexity: item.complexity,
      hypothesis: kind === 'confirmed' && workflow?.statement
        ? workflow.statement
        : (kind === 'confirmed' ? item.hypothesis : `Hypothesis, not a confirmed customer fact: ${item.hypothesis}`),
      proposed: item.proposed,
      benefits: item.benefits,
      risks: item.risks,
      human_gate: item.human_gate,
      systems: item.systems,
      alternatives: item.alternatives,
      search_terms: item.search_terms,
      stated: kind === 'confirmed',
      unanswered: kind === 'confirmed' ? [] : ['The customer did not describe this workflow.'],
    });
  }

  found.sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id));
  const portfolio = found.slice(0, 12);
  return {
    portfolio,
    priority: portfolio.slice(0, 3),
    omitted: found.length - portfolio.length,
  };
}

module.exports = { discoverOpportunities };
