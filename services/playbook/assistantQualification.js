'use strict';

const { claimIndex, planSetup } = require('../intelligence/aiCohort');

const DISPOSITIONS = Object.freeze(['candidate', 'quote_required', 'insufficient_evidence', 'excluded']);

function residencyCheck(plan, required, claims) {
  if (!required) return { status: 'not_required', summary: 'The customer stated no residency requirement.', claims: [] };
  const row = plan.residency[required];
  if (!row || row.claims.some((id) => claims.get(id).stale)) {
    return { status: 'unknown', summary: `No current official page settles ${required} residency for this plan.`, claims: row?.claims || [] };
  }
  const [status, summary] = ({
    stored_outside: ['conflict', `Data is stored outside the ${required}.`],
    copy_outside: ['conflict', `Content can be stored in the ${required}, but a copy of every prompt and response is also kept outside it.`],
    not_covered: ['conflict', `This plan has no documented ${required} storage option.`],
  })[row.at_rest] || (row.in_use === 'covered'
    ? ['storage_and_processing', `Official pages document storage and processing in ${row.region_name}. Read the listed exceptions.`]
    : ['storage_only', `Official pages document storage at rest in ${row.region_name}. They do not cover data while it is processed.`]);
  return { status, summary, claims: row.claims };
}

function planCost(plan, people, profile, workflow, claims) {
  const prices = plan.prices.map((id) => claims.get(id));
  const usable = prices.filter((claim) => !claim.stale);
  const price = usable.find((claim) => claim.currency === 'USD' && claim.billing === 'monthly')
    || usable.find((claim) => claim.currency === 'USD')
    || usable[0];
  if (!price) return { status: prices.length ? 'stale' : 'quote_required', claims: plan.prices };
  const seats = Math.max(people, plan.seats.min || 1);
  const monthly = Math.round(price.amount * seats * 100) / 100;
  const comparable = price.currency === 'USD';
  const ceiling = profile.budget_monthly_usd ?? null;
  return {
    status: 'published',
    seat_price: price.amount,
    currency: price.currency,
    billing: price.billing,
    seats,
    monthly,
    comparable_with_budget: comparable,
    over_budget: comparable && ceiling != null ? monthly > ceiling : null,
    break_even_hours_month: comparable && workflow.hourly_rate_usd ? Math.round((monthly / workflow.hourly_rate_usd) * 10) / 10 : null,
    claims: [price.id],
  };
}

// Six questions stay separate. A yes on one never implies a yes on another.
function qualifyPlan(plan, context) {
  const { profile, workflow, claims, cohort } = context;
  const stale = (ids) => ids.some((id) => claims.get(id).stale);
  const onStack = (profile.stack || []).some((item) => plan.stack_slugs.includes(item.slug));
  const cost = planCost(plan, workflow.people, profile, workflow, claims);
  const residency = residencyCheck(plan, profile.residency_required, claims);
  const seatsFit = (plan.seats.max == null || workflow.people <= plan.seats.max);
  const dimensions = {
    product_capability: { status: stale(plan.capability) ? 'unknown' : 'documented', claims: plan.capability },
    plan_eligibility: { status: !seatsFit ? 'does_not_fit' : stale(plan.plan_claims) ? 'unknown' : 'documented', claims: plan.plan_claims },
    account_eligibility: {
      status: 'unknown',
      summary: onStack ? 'The vendor is already on the stack. The edition and admin rights on this account were not stated.' : 'The customer has not stated an account with this vendor.',
      claims: [],
    },
    data_handling: { status: stale(plan.data) || plan.training !== 'not_by_default' ? 'unknown' : 'documented', claims: plan.data },
    residency,
    production_authorization: { status: 'not_authorized', summary: 'This report authorizes no purchase and no live use.', claims: [] },
  };
  const reasons = [];
  let disposition = 'candidate';
  if (residency.status === 'conflict') { disposition = 'excluded'; reasons.push(residency.summary); }
  else if (!seatsFit) { disposition = 'excluded'; reasons.push('The plan does not cover the number of people.'); }
  else if (cost.over_budget) { disposition = 'excluded'; reasons.push('The published price is above the stated software ceiling.'); }
  else if ([dimensions.product_capability, dimensions.plan_eligibility, dimensions.data_handling, residency].some((item) => item.status === 'unknown') || cost.status === 'stale') {
    disposition = 'insufficient_evidence';
    reasons.push('A required claim is missing or out of date.');
  } else if (cost.status === 'quote_required') { disposition = 'quote_required'; reasons.push('No price was on a retrieved official page. A written quote is needed.'); }
  else reasons.push(onStack ? 'The vendor is already on the stack, so no new vendor is needed.' : 'This would add a new vendor.');
  return {
    id: plan.id, product: plan.product, vendor: plan.vendor, plan: plan.plan, on_stack: onStack,
    disposition, reasons, cost, dimensions, permission_claims: plan.permissions, setup: planSetup(cohort, plan),
  };
}

function rank(a, b) {
  return Number(b.on_stack) - Number(a.on_stack)
    || Number(b.cost.comparable_with_budget) - Number(a.cost.comparable_with_budget)
    || Number(a.cost.billing === 'annual') - Number(b.cost.billing === 'annual')
    || a.cost.monthly - b.cost.monthly
    || a.cost.seats - b.cost.seats
    || a.id.localeCompare(b.id);
}

function qualifyAssistants({ profile, opportunityId, cohort, now = Date.now() }) {
  const workflow = (profile.workflows || []).find((item) => item.id === opportunityId);
  if (!workflow) throw new Error(`No confirmed workflow named ${opportunityId}`);
  const claims = claimIndex(cohort, now);
  const options = cohort.plans.map((plan) => qualifyPlan(plan, { profile, workflow, claims, cohort }));
  const candidates = options.filter((item) => item.disposition === 'candidate').sort(rank);
  const preferred = candidates[0] || null;
  // One entry per other product: the fallback when the preferred account turns out not to qualify.
  const alternatives = candidates.filter((item, index) => preferred && item.product !== preferred.product
    && candidates.findIndex((other) => other.product === item.product) === index);
  const strictResidency = preferred?.dimensions.residency.status === 'storage_only'
    ? candidates.find((item) => item.dimensions.residency.status === 'storage_and_processing') || null
    : null;
  return {
    opportunity_id: opportunityId,
    people: workflow.people,
    residency_required: profile.residency_required || null,
    budget_monthly_usd: profile.budget_monthly_usd ?? null,
    preferred_id: preferred?.id || null,
    alternative_ids: alternatives.map((item) => item.id),
    strict_residency_id: strictResidency?.id || null,
    options,
    ranking_rule: 'Exclude documented conflicts. Then prefer a vendor already on the stack, a price in the budget currency, monthly billing over an annual commitment, the lowest monthly cost, and the fewest seats.',
    purchase_authorized: false,
    production_authorized: false,
  };
}

module.exports = { DISPOSITIONS, qualifyAssistants, qualifyPlan };
