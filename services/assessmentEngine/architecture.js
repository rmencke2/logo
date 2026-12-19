'use strict';

const PATHS = [
  'configure_existing',
  'native_ai',
  'specialized_app',
  'nocode',
  'mcp_agent',
  'custom',
];

function design(profile, opportunity, research) {
  const inStack = research.vendors.filter((vendor) => vendor.in_stack);
  const alternatives = research.vendors.filter((vendor) => !vendor.in_stack);
  const regionBlocked = inStack.some((vendor) => vendor.region && vendor.region.clears === false && vendor.region.required);
  const auBlocked = inStack.some((vendor) => vendor.region && vendor.region.status === 'contradicted');
  const developerOnly = inStack.some((vendor) => vendorText(vendor).some((line) => /developer/i.test(line)));
  const noEngineer = profile.technical === 'none';
  const priceKnown = research.vendors.some((vendor) => vendor.price != null);
  const withinBudget = priceKnown && research.vendors.every((vendor) => vendor.price == null || profile.budget_monthly_usd == null || vendor.price <= profile.budget_monthly_usd);

  const paths = PATHS.map((id) => ({ id, status: 'not_fit', reason: 'Not the path for this workflow.' }));
  const byId = Object.fromEntries(paths.map((item) => [item.id, item]));

  byId.configure_existing.status = inStack.length ? 'candidate' : 'not_fit';
  byId.configure_existing.reason = inStack.length
    ? `Keep ${inStack.map((item) => item.name).join(', ')}. No new system is required for a person to keep doing the work.`
    : 'No existing system was named for this workflow.';

  byId.native_ai.status = 'not_confirmed';
  byId.native_ai.reason = 'No fetched page confirms a native AI feature that performs this workflow.';

  const specialized = alternatives.find((item) => item.claims.some((claim) => claim.state === 'verified_documentation'));
  byId.specialized_app.status = specialized ? 'conditional' : 'not_confirmed';
  byId.specialized_app.reason = specialized
    ? `${specialized.name} has a fetched page and no verified price or write rule. It is not a purchase.`
    : 'No specialized product has a fetched page for this workflow.';

  const connectorFit = opportunity.systems.some((slug) => ['gmail', 'quickbooks', 'shopify'].includes(slug));
  byId.nocode.status = connectorFit ? 'conditional' : 'not_fit';
  byId.nocode.reason = connectorFit
    ? 'Zapier or n8n can be tried only after a published price is inside the budget, and Send stays off. No price is verified.'
    : 'A no-code connector is not the fit for this workflow.';

  if (opportunity.id === 'billing-lookup') {
    byId.mcp_agent.status = 'blocked';
    byId.mcp_agent.reason = 'Create a refund is on the Stripe method list, and payment payloads are not confirmed. Stripe tools stay off.';
  }

  let agentStatus = 'conditional';
  let agentReason = 'A read-only trial can be scoped from stored tool names. Writes on the deny list stay off.';
  if (auBlocked || regionBlocked) {
    agentStatus = 'blocked';
    agentReason = auBlocked
      ? 'The fetched page says this hosting region is not supported.'
      : 'The fetched page does not confirm the required processing region, so an agent connection stays blocked.';
  } else if (developerOnly && noEngineer) {
    agentStatus = 'blocked';
    agentReason = 'The fetched page describes a developer install, and this team has no engineer.';
  } else if (profile.technical !== 'engineering') {
    agentStatus = 'conditional';
    agentReason = 'An agent connection waits on an owner who can review scopes. It is not the first step.';
  }
  if (opportunity.id !== 'billing-lookup') {
    byId.mcp_agent.status = agentStatus;
    byId.mcp_agent.reason = agentReason;
  }

  byId.custom.status = profile.technical === 'engineering' ? 'conditional' : 'not_fit';
  byId.custom.reason = profile.technical === 'engineering'
    ? 'Custom work stays uncosted until engineering hours and a rate are both supplied. Unknown cost is not zero.'
    : 'Custom software does not fit a team without an engineer.';

  if (profile.budget_monthly_usd === 0) {
    for (const id of ['specialized_app', 'nocode', 'custom']) {
      byId[id].status = 'blocked';
      byId[id].reason = 'The stated budget is zero, so a new paid product is blocked.';
    }
  }

  let recommended = 'configure_existing';
  if (opportunity.id !== 'billing-lookup' && byId.mcp_agent.status === 'conditional' && profile.technical === 'engineering' && !regionBlocked && !auBlocked) {
    recommended = 'configure_existing';
    byId.mcp_agent.status = 'conditional';
    byId.configure_existing.status = 'recommended';
  } else if (byId.configure_existing.status === 'candidate') {
    byId.configure_existing.status = 'recommended';
  } else {
    recommended = null;
  }

  const researchedAlternatives = alternatives.map((item) => ({
    slug: item.slug,
    name: item.name,
    state: item.claims[0]?.state || 'unknown',
    price: null,
    clears_constraint: profile.residency_required ? Boolean(item.region && item.region.clears) : null,
  }));

  return {
    opportunity_id: opportunity.id,
    recommended,
    paths,
    alternatives: researchedAlternatives,
    within_budget: withinBudget,
    blocker: byId.mcp_agent.status === 'blocked' ? byId.mcp_agent.reason : null,
  };
}

function vendorText(vendor) {
  return [
    ...(vendor.limitations || []),
    ...(vendor.claims || []).flatMap((claim) => claim.supports || []),
  ];
}

module.exports = { design, PATHS };
