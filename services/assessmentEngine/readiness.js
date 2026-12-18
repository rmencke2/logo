'use strict';

function scoreReadiness(profile, designs) {
  const business = profile.workflows.some((item) => item.hours_per_week != null && item.hourly_rate_usd != null)
    ? 2
    : profile.workflows.length ? 1 : null;
  const named = profile.stack.length;
  const resolved = profile.stack.filter((item) => item.slug).length;
  const technology = named === 0 ? null : resolved === named ? 2 : resolved > 0 ? 1 : 0;
  const data = profile.workflows.some((item) => item.statement) ? 1 : null;
  const employee = profile.technical == null ? null : profile.technical === 'engineering' ? 2 : 1;
  const resources = profile.budget_monthly_usd != null && profile.horizon_days != null
    ? 2
    : profile.budget_monthly_usd != null ? 1 : null;
  const security = profile.forbidden.length || profile.residency_required ? 2 : null;
  const dimensions = { business, technology, data, employee, resources, security };
  const assessed = Object.entries(dimensions).filter(([, value]) => value != null);
  const blocker = designs.find((item) => item.blocker)?.blocker || null;
  return {
    dimensions,
    assessed_sum: assessed.reduce((sum, [, value]) => sum + value, 0),
    assessed_max: assessed.length * 3,
    unassessed: Object.entries(dimensions).filter(([, value]) => value == null).map(([key]) => key),
    confidence: profile.gaps.length > 3 ? 'low' : 'medium',
    blocker,
    overall_hides_blocker: false,
    rule: 'Unassessed dimensions are excluded. Evidence and confidence are not added to the total. A blocker is shown beside the total.',
  };
}

module.exports = { scoreReadiness };
