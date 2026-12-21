'use strict';

const { subjectOf } = require('../discovery/subject');
const { RESIDENCY_REQUIREMENTS, checkGroup, checkPrice, checkSeats, appliesTo, claimIndex, currentSteps } = require('../intelligence/aiCohort');

// candidate: every published requirement is documented. unresolved_constraint: a mandatory requirement is still open.
const DISPOSITIONS = Object.freeze(['candidate', 'unresolved_constraint', 'quote_required', 'insufficient_evidence', 'excluded']);

const cents = (value) => Math.round(value * 100) / 100;

function residencyCheck(plan, required, claims) {
  if (!required) return { status: 'not_required', satisfied: null, summary: 'The customer stated no residency requirement.', requirements: [], open_requirements: [], claims: [] };
  const row = plan.residency?.[required];
  const requirements = RESIDENCY_REQUIREMENTS.map(({ id, label }) => {
    const entry = row?.requirements?.[id];
    const usable = (entry?.claims || []).filter((claimId) => {
      const claim = claims.get(claimId);
      return claim && !claim.stale && appliesTo(claim, plan) && claim.dimension === 'residency';
    });
    const settled = usable.some((claimId) => claims.get(claimId).topic === id);
    const expired = (entry?.claims || []).some((claimId) => claims.get(claimId)?.stale);
    // A partly expired answer is an open question, not a weaker yes.
    const status = entry && settled && !expired ? entry.status : 'unresolved';
    return { id, label, status, evidence_expired: expired, claims: expired ? [] : usable };
  });
  const conflicts = requirements.filter((item) => item.status === 'conflict');
  const open = requirements.filter((item) => item.status !== 'documented' && item.status !== 'conflict');
  const satisfied = !conflicts.length && !open.length;
  const names = (items) => items.map((item) => item.label.toLowerCase()).join('; ');
  const status = conflicts.length ? 'conflict' : satisfied ? 'satisfied' : 'unresolved';
  const documented = requirements.filter((item) => item.status === 'documented');
  return {
    status,
    satisfied,
    region_name: row?.region_name || null,
    summary: {
      conflict: `Official pages conflict with ${required} residency on: ${names(conflicts)}.`,
      satisfied: `Official pages document every ${required} residency requirement checked here. The account still needs a check.`,
      unresolved: documented.length ? `Not shown to meet ${required} residency. Documented for ${row.region_name}: ${names(documented)}. Still open: ${names(open)}.` : `Not shown to meet ${required} residency. No requirement is documented.`,
    }[status],
    requirements,
    open_requirements: open.map((item) => item.id),
    claims: [...new Set(requirements.flatMap((item) => item.claims))],
  };
}

function planCost(plan, people, profile, workflow, claims, now) {
  const problems = [];
  const prices = [];
  let stale = false;
  for (const id of plan.prices || []) {
    const problem = checkPrice(plan, id, claims);
    const claim = claims.get(id);
    if (problem) problems.push(problem);
    else if (claim.stale || (claim.terms || []).some((term) => claims.get(term)?.stale)) stale = true;
    else prices.push(claim);
  }
  const quote = (plan.quote_claims || []).filter((id) => claims.get(id) && !claims.get(id).stale);
  const inRegion = (claim) => claim.price_region === '*' || !profile.region || claim.price_region === profile.region;
  // Dollars are only comparable with the ceiling when the price is offered to this customer.
  const regional = (claim) => (profile.region && claim.price_region === profile.region ? 0 : inRegion(claim) ? 1 : 2);
  const order = (claim) => [regional(claim), claim.currency === 'USD' ? 0 : 1, claim.commitment === 'annual' ? 1 : 0];
  const [price] = prices.sort((a, b) => order(a).map((value, index) => value - order(b)[index]).find(Boolean) || 0);
  if (!price) {
    return { status: problems.length ? 'invalid' : stale ? 'stale' : 'quote_required', issues: problems, claims: quote };
  }
  const seats = Math.max(people, plan.seats?.min || 1);
  const applicable = inRegion(price);
  const comparable = applicable && price.currency === 'USD';
  const monthly = cents(price.amount * seats);
  const ceiling = profile.budget_monthly_usd ?? null;
  const promotion = price.promotion;
  const promotionCurrent = promotion
    && promotion.claims.every((id) => claims.get(id) && !claims.get(id).stale)
    && now <= Date.parse(`${promotion.valid_until}T23:59:59Z`);
  return {
    status: 'published',
    kind: 'list_price',
    account_quote: false,
    seat_price: price.amount,
    currency: price.currency,
    billing: price.billing,
    commitment: price.commitment || 'none',
    price_region: price.price_region,
    applies_to_customer_region: applicable,
    seats,
    monthly,
    first_payment: price.billing === 'annual' ? cents(monthly * 12) : monthly,
    comparable_with_budget: comparable,
    over_budget: comparable && ceiling != null ? monthly > ceiling : null,
    break_even_hours_month: comparable && workflow.hourly_rate_usd ? Math.round((monthly / workflow.hourly_rate_usd) * 10) / 10 : null,
    promotion: promotionCurrent ? { seat_price: promotion.amount, monthly: cents(promotion.amount * seats), valid_until: promotion.valid_until, eligibility: 'not_confirmed', claims: promotion.claims } : null,
    claims: [price.id, ...(price.terms || [])],
  };
}

// Seven questions stay separate. A yes on one never implies a yes on another.
function qualifyPlan(plan, context) {
  const { profile, workflow, claims, now } = context;
  const groups = Object.fromEntries(['capability', 'plan', 'data', 'permissions'].map((name) => [name, checkGroup(plan, name, claims)]));
  const onStack = (profile.stack || []).some((item) => item.slug && plan.stack_slugs.includes(item.slug));
  const cost = planCost(plan, workflow.people, profile, workflow, claims, now);
  const residency = residencyCheck(plan, profile.residency_required, claims);
  const seatsStale = (plan.seats?.claims || []).some((id) => !claims.get(id) || claims.get(id).stale);
  const seats = checkSeats(plan, claims);
  const seatsFit = plan.seats?.max == null || workflow.people <= plan.seats.max;
  const dimension = (group) => ({ status: group.status === 'documented' ? 'documented' : 'unknown', evidence: group.status, summary: group.summary, claims: group.claims });
  const topics = new Set(groups.data.claims.map((id) => claims.get(id).topic));
  const dimensions = {
    product_capability: dimension(groups.capability),
    plan_eligibility: { ...dimension(groups.plan), ...(!seatsFit && !seatsStale ? { status: 'does_not_fit', summary: 'The plan does not cover the number of people.' } : {}) },
    account_eligibility: {
      status: 'unknown',
      summary: onStack ? 'The vendor is already on the stack. The edition and admin rights on this account were not stated.' : 'The customer has not stated an account with this vendor.',
      claims: [],
    },
    data_handling: { ...dimension(groups.data), not_documented: ['retention', 'agreement'].filter((topic) => !topics.has(topic)) },
    access_control: dimension(groups.permissions),
    residency,
    production_authorization: { status: 'not_authorized', summary: 'This report authorizes no purchase and no live use.', claims: [] },
  };
  const gaps = Object.values(groups).filter((group) => group.status !== 'documented').map((group) => group.summary);
  if (seats.issues.length) gaps.push(`The seat limits are not supported: ${seats.issues.join('; ')}.`);
  if (seatsStale) gaps.push('The evidence for seat limits is out of date.');
  if (cost.status === 'stale') gaps.push('The price evidence is out of date.');
  if (cost.status === 'invalid') gaps.push(`The price evidence does not fit this plan: ${cost.issues.join('; ')}.`);

  const conflicts = [];
  if (residency.status === 'conflict') conflicts.push(residency.summary);
  if (dimensions.plan_eligibility.status === 'does_not_fit') conflicts.push('The plan does not cover the number of people.');
  if (cost.over_budget) conflicts.push('The published price is above the stated software ceiling.');

  const quote = [];
  if (cost.status === 'quote_required') quote.push('No price was on a retrieved official page. A written quote is needed.');
  if (cost.status === 'published' && !cost.applies_to_customer_region) quote.push(`The only retrieved price is for another region (${cost.price_region}). A price for ${profile.region} is needed.`);

  if (seats.status === 'not_documented') quote.push('No retrieved page states the seat limits.');

  const open = residency.status === 'unresolved' ? [residency.summary] : [];
  const disposition = conflicts.length ? 'excluded'
    : gaps.length ? 'insufficient_evidence'
      : open.length ? 'unresolved_constraint'
        : quote.length ? 'quote_required' : 'candidate';
  const reasons = [...conflicts, ...gaps, ...open, ...quote];
  if (disposition === 'candidate') reasons.push(onStack ? 'The vendor is already on the stack, so no new vendor is needed.' : 'This would add a new vendor.');
  return {
    id: plan.id, product: plan.product, vendor: plan.vendor, plan: plan.plan, on_stack: onStack,
    disposition, reasons,
    unresolved_constraints: open.length ? [{ constraint: `${profile.residency_required} residency`, open_requirements: residency.open_requirements }] : [],
    cost, dimensions,
    permission_claims: groups.permissions.claims,
    setup: currentSteps(plan.setup || [], claims),
  };
}

function rank(a, b) {
  const state = (item) => DISPOSITIONS.indexOf(item.disposition);
  const known = (item) => (item.cost.status === 'published' ? 0 : 1);
  return Number(b.on_stack) - Number(a.on_stack)
    || state(a) - state(b)
    || known(a) - known(b)
    || Number(b.cost.comparable_with_budget === true) - Number(a.cost.comparable_with_budget === true)
    || Number(a.cost.commitment === 'annual') - Number(b.cost.commitment === 'annual')
    || (a.cost.monthly ?? Infinity) - (b.cost.monthly ?? Infinity) || 0
    || (a.cost.seats ?? 0) - (b.cost.seats ?? 0)
    || a.id.localeCompare(b.id);
}

const INVESTIGABLE = new Set(['candidate', 'unresolved_constraint', 'quote_required']);

function qualifyAssistants({ profile, opportunityId, cohort, now = Date.now() }) {
  const workflow = (profile.workflows || []).find((item) => item.id === opportunityId);
  if (!workflow) throw new Error(`No confirmed workflow named ${opportunityId}`);
  const claims = claimIndex(cohort, now);
  const options = cohort.plans.map((plan) => qualifyPlan(plan, { profile, workflow, claims, now }));
  // Only a candidate can be preferred or offered as a fallback. Being on the stack or cheap does not change that.
  const candidates = options.filter((item) => item.disposition === 'candidate').sort(rank);
  const preferred = candidates[0] || null;
  const alternatives = candidates.filter((item, index) => preferred && item.product !== preferred.product
    && candidates.findIndex((other) => other.product === item.product) === index);
  const investigate = options.filter((item) => INVESTIGABLE.has(item.disposition)).sort(rank)[0] || null;
  return {
    subject: subjectOf(profile, opportunityId),
    opportunity_id: opportunityId,
    people: workflow.people,
    region: profile.region || null,
    residency_required: profile.residency_required || null,
    budget_monthly_usd: profile.budget_monthly_usd ?? null,
    evaluated_at: new Date(now).toISOString(),
    evidence_as_of: cohort.retrieval.as_of,
    preferred_id: preferred?.id || null,
    alternative_ids: alternatives.map((item) => item.id),
    strict_residency_id: profile.residency_required ? preferred?.id || null : null,
    investigate_id: investigate?.id || null,
    investigation: investigate ? {
      status: investigate.disposition === 'candidate' ? 'published_requirements_documented' : 'open_questions',
      open_questions: investigate.disposition === 'candidate' ? [] : investigate.reasons,
      restrictions: ['Synthetic cases only', 'No customer data', 'No purchase or upgrade', 'No live use'],
    } : null,
    options,
    ranking_rule: 'An option can be preferred only when every published requirement is documented for it. Among those, a vendor already on the stack comes first, then a price in the budget currency, no annual commitment, the lowest monthly cost, and the fewest seats. The account to investigate first uses the same order but may have open questions.',
    purchase_authorized: false,
    production_authorized: false,
  };
}

module.exports = { DISPOSITIONS, qualifyAssistants, qualifyPlan, residencyCheck };
