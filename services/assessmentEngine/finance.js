'use strict';

const SHARES = [
  { id: 'conservative', share: 0.25 },
  { id: 'base', share: 0.4 },
  { id: 'optimistic', share: 0.55 },
];

function money(value) {
  return Math.round(value * 100) / 100;
}

function weeklyLabor(pool) {
  const people = Number(pool.people);
  const hours = Number(pool.hours_per_week);
  const rate = Number(pool.hourly_rate_usd);
  if (!Number.isFinite(hours) || !Number.isFinite(rate) || hours < 0 || rate < 0) return null;
  if (pool.hours_are_total) return money(hours * rate);
  if (!Number.isFinite(people) || people < 0) return null;
  return money(people * hours * rate);
}

function scenariosFor(weekly) {
  if (weekly == null) return null;
  return SHARES.map((item) => {
    const annual = money(weekly * item.share * 52);
    return {
      id: item.id,
      share: item.share,
      annual_usd: annual,
      monthly_usd: money(annual / 12),
    };
  });
}

function poolValue(pool) {
  const weekly = weeklyLabor(pool);
  return {
    id: pool.id,
    label: pool.label || pool.id,
    weekly_usd: weekly,
    rate_status: pool.rate_status || 'customer_supplied',
    scenarios: scenariosFor(weekly),
    overlap_group: pool.overlap_group || null,
  };
}

function assertNoDoubleCount(pools) {
  const groups = new Map();
  for (const pool of pools) {
    if (!pool.overlap_group) continue;
    const seen = groups.get(pool.overlap_group) || [];
    seen.push(pool.id);
    groups.set(pool.overlap_group, seen);
  }
  for (const [group, ids] of groups) {
    if (ids.length > 1) {
      const error = new Error(`Labor pools overlap in ${group}: ${ids.join(', ')}`);
      error.code = 'overlapping_labor';
      throw error;
    }
  }
}

function paybackMonths({ annualBenefit, monthlySoftware, setupCost }) {
  if (monthlySoftware == null || annualBenefit == null) return null;
  const monthlyBenefit = annualBenefit / 12;
  const net = monthlyBenefit - monthlySoftware;
  if (net <= 0) return null;
  const setup = setupCost == null ? 0 : setupCost;
  return money(setup / net);
}

function breakEvenMonthly(annualBenefit) {
  if (annualBenefit == null) return null;
  return money(annualBenefit / 12);
}

function commercialTerms({ annualCapacity, monthlySoftware, setupCost, priceStatus, realizableCash = null }) {
  const grossMonthly = breakEvenMonthly(annualCapacity);
  const softwareYear = monthlySoftware == null ? null : money(monthlySoftware * 12);
  const setupKnown = setupCost != null;
  const firstYear = softwareYear == null ? null : money(softwareYear + (setupKnown ? setupCost : 0));
  const net = annualCapacity == null || firstYear == null ? null : money(annualCapacity - firstYear);
  const firstYearBreakEven = !setupKnown || annualCapacity == null ? null : money((annualCapacity - setupCost) / 12);
  return {
    gross_monthly_productivity_usd: grossMonthly,
    incremental_monthly_software_usd: monthlySoftware,
    one_time_setup_usd: setupKnown ? money(setupCost) : null,
    first_year_investment_usd: firstYear,
    annual_capacity_usd: annualCapacity,
    conditional_net_capacity_usd: net,
    first_year_modeled_net_productivity_usd: net,
    recurring_break_even_monthly_usd: grossMonthly,
    first_year_break_even_monthly_usd: firstYearBreakEven,
    break_even_monthly_software_usd: grossMonthly,
    realizable_cash_savings_usd: realizableCash == null ? null : money(realizableCash),
    payback_months: paybackMonths({ annualBenefit: annualCapacity, monthlySoftware, setupCost }),
    payback_note: !setupKnown && monthlySoftware != null ? 'Payback assumes no setup fee because none was published.' : null,
    purchasing_threshold_note: setupKnown
      ? 'First-year break-even monthly software is below gross monthly productivity once setup is included.'
      : 'Recurring break-even equals gross monthly productivity. It is not the first-year purchasing limit once setup is known.',
    price_status: priceStatus || 'unknown',
    guaranteed_cash_savings: false,
  };
}

function modelPools(pools, { conditional = false } = {}) {
  assertNoDoubleCount(pools);
  const valued = pools.map(poolValue);
  return {
    conditional,
    guaranteed: false,
    combined: null,
    pools: valued,
    note: conditional
      ? 'The labor pool is a conditional opportunity because a mandatory constraint blocks the agent path. It is not a forecast.'
      : 'Shares are planning assumptions applied to this pool only. They are not a measured saving.',
  };
}

module.exports = {
  SHARES,
  weeklyLabor,
  scenariosFor,
  modelPools,
  paybackMonths,
  breakEvenMonthly,
  commercialTerms,
  assertNoDoubleCount,
  money,
};
