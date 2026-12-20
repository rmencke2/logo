'use strict';

const { money } = require('../assessmentEngine/finance');
const { playbookFinance } = require('../playbook/finance');

function opportunityCase(profile, workflow) {
  const finance = playbookFinance(profile, workflow.id);
  return {
    opportunity_id: workflow.id,
    people: workflow.people,
    hours_per_week: workflow.hours_per_week,
    hours_are_total: Boolean(workflow.hours_are_total),
    hourly_rate_usd: workflow.hourly_rate_usd,
    overlap_group: workflow.overlap_group || null,
    confirmed_current_labor: {
      weekly_usd: finance.weekly_labor_usd,
      annual_usd: finance.annual_labor_capacity_usd,
      note: 'Confirmed current labor expenditure for the stated hours and rate. This is not a measured timesheet.',
    },
    eligible_workload: finance.eligible_workload,
    recoverable_capacity: finance.recoverable_capacity,
    weekly_labor_usd: finance.weekly_labor_usd,
    incremental_software_monthly_usd: 0,
    implementation_effort: {
      hours: null,
      cost_usd: null,
      status: 'measurement_required',
      note: 'Validation hours were not stated and are not invented. Measure support-lead, sales-lead, and engineer time during the dry run.',
    },
    pilot_measured_result: null,
    cash_savings_usd: null,
    payback_months: null,
    capacity_is_not_cash: true,
    target_workflow_link: workflow.id === 'sales-notes'
      ? 'Capacity scenarios apply only to the proposed AI-assisted note draft after the seller-save gate. They are not attributed to the improved manual template.'
      : 'Capacity scenarios apply only to the proposed AI-assisted unsent draft after the human-send gate. They are not attributed to the improved manual article index.',
  };
}

function combinedFinance(profile) {
  const confirmed = (profile.workflows || []).filter((item) => item.hours_per_week != null && item.hourly_rate_usd != null);
  const pools = confirmed.map((workflow) => opportunityCase(profile, workflow));
  const groups = new Map();
  for (const pool of pools) {
    if (!pool.overlap_group) continue;
    const seen = groups.get(pool.overlap_group) || [];
    seen.push(pool.opportunity_id);
    groups.set(pool.overlap_group, seen);
  }
  for (const [group, ids] of groups) {
    if (ids.length > 1) {
      const error = new Error(`Labor pools overlap in ${group}: ${ids.join(', ')}`);
      error.code = 'overlapping_labor';
      throw error;
    }
  }
  const weekly = pools.reduce((sum, pool) => sum + (pool.weekly_labor_usd || 0), 0);
  const scenarioIds = ['conservative', 'base', 'optimistic'];
  const scenarios = scenarioIds.map((id) => {
    const monthly = pools.reduce((sum, pool) => {
      const row = (pool.recoverable_capacity || []).find((item) => item.id === id);
      return sum + (row?.monthly_usd || 0);
    }, 0);
    return {
      id,
      monthly_capacity_usd: money(monthly),
      annual_capacity_usd: money(monthly * 12),
      incremental_software_monthly_usd: 0,
      first_year_modeled_capacity_usd: money(monthly * 12),
      cash_savings_usd: null,
      payback_months: null,
      note: 'Capacity, not cash. Incremental software is $0 because the recommended path reuses current tools and authorizes no purchase. These figures are not attributed to the improved manual process.',
    };
  });
  return {
    pools,
    weekly_labor_usd: money(weekly),
    annual_labor_capacity_usd: money(weekly * 52),
    confirmed_current_labor_weekly_usd: money(weekly),
    eligible_workload_note: 'The stated support and sales hours apply to those opportunities. Eligible share is 100% of the stated workload. Volume is unknown.',
    scenarios,
    shared_software: {
      incremental_monthly_usd: 0,
      purchase_authorized: false,
      current_spend_usd: profile.software_spend_monthly_usd ?? null,
      new_software_ceiling_monthly_usd: profile.budget_monthly_usd ?? null,
      remaining_budget_usd: null,
      counted_once: ['Intercom', 'Notion', 'HubSpot'],
      note: 'Current software spend was not stated. Remaining budget is unknown. Shared Intercom, Notion, and HubSpot subscriptions are counted once and are not recommended as new purchases.',
    },
    shared_implementation: {
      resources: ['Support lead', 'Sales lead', 'Engineer', 'Owner'],
      counted_once: true,
      hours: null,
      cost_usd: null,
      note: 'Shared validation resources are listed once. Hours and cost were not stated and are not invented.',
    },
    excluded_from_total: [
      {
        opportunity_id: 'billing-lookup',
        reason: 'Hypothesis, not a confirmed customer fact. Hours and rate were not stated, so no labor figure is added.',
      },
    ],
    capacity_is_not_cash: true,
    realizable_cash_savings_usd: null,
    payback_months: null,
    one_time_implementation_cost_usd: null,
    internal_staff_effort: 'Support lead, sales lead, and an engineer validate the pilots. Hours for that validation were not stated and are not invented.',
  };
}

module.exports = { combinedFinance };
