'use strict';

const { weeklyLabor, money, scenariosFor } = require('../assessmentEngine/finance');

const ELIGIBLE_SHARES = Object.freeze([
  { id: 'conservative', share: 0.4 },
  { id: 'base', share: 0.6 },
  { id: 'optimistic', share: 0.8 },
]);

function workflowFor(profile, opportunityId) {
  return (profile.workflows || []).find((item) => item.id === opportunityId) || profile.workflows?.[0] || null;
}

function mixedWorkload(workflow) {
  const text = String(workflow?.statement || '').toLowerCase();
  return /\band\b/.test(text) && /(receipt|invoice|ticket|note|email)/.test(text);
}

function playbookFinance(profile, opportunityId) {
  const workflow = workflowFor(profile, opportunityId);
  if (!workflow) {
    return {
      status: 'insufficient_workload',
      weekly_labor_usd: null,
      capacity_is_not_cash: true,
      realizable_cash_savings_usd: null,
    };
  }
  const weekly = weeklyLabor({
    people: workflow.people,
    hours_per_week: workflow.hours_per_week,
    hourly_rate_usd: workflow.hourly_rate_usd,
    hours_are_total: workflow.hours_are_total,
  });
  const combinedScenarios = scenariosFor(weekly);
  const mixed = mixedWorkload(workflow);
  const eligible = mixed
    ? ELIGIBLE_SHARES.map((item) => ({
      id: item.id,
      eligible_share: item.share,
      weekly_usd: money(weekly * item.share),
      annual_usd: money(weekly * item.share * 52),
      status: 'planning_assumption_not_a_measurement',
    }))
    : [{
      id: 'stated',
      eligible_share: 1,
      weekly_usd: weekly,
      annual_usd: weekly == null ? null : money(weekly * 52),
      status: 'stated_workload',
    }];
  const recoverable = (combinedScenarios || []).map((scenario) => {
    const eligibleCase = mixed
      ? eligible.find((item) => item.id === scenario.id)
      : eligible[0];
    const eligibleWeekly = eligibleCase?.weekly_usd;
    const monthly = eligibleWeekly == null ? null : money((eligibleWeekly * scenario.share * 52) / 12);
    return {
      id: scenario.id,
      eligible_share: eligibleCase?.eligible_share ?? null,
      recovery_share: scenario.share,
      monthly_usd: monthly,
      annual_usd: monthly == null ? null : money(monthly * 12),
    };
  });
  return {
    workflow_id: workflow.id,
    weekly_labor_usd: weekly,
    annual_labor_capacity_usd: weekly == null ? null : money(weekly * 52),
    combined_scenarios: combinedScenarios,
    mixed_workload: mixed,
    eligible_workload: {
      status: mixed ? 'planning_assumption_not_a_measurement' : 'stated_workload',
      note: mixed
        ? 'The stated hours cover more than this opportunity. Eligible shares are planning assumptions, not measurements.'
        : 'The stated hours apply to this opportunity.',
      cases: eligible,
    },
    recoverable_capacity: recoverable,
    budget: {
      new_software_ceiling_monthly_usd: profile.budget_monthly_usd ?? null,
      current_spend_usd: profile.software_spend_monthly_usd ?? null,
      remaining_budget_usd: profile.software_spend_monthly_usd == null || profile.budget_monthly_usd == null
        ? null
        : money(profile.budget_monthly_usd - profile.software_spend_monthly_usd),
      interpretation: profile.software_spend_monthly_usd == null
        ? 'The stated budget is the ceiling for new software. Remaining budget is unknown.'
        : 'Remaining budget is the stated ceiling minus stated current spend.',
    },
    capacity_is_not_cash: true,
    realizable_cash_savings_usd: null,
    payback_months: null,
  };
}

module.exports = { playbookFinance, mixedWorkload, workflowFor };
