'use strict';

const finite = (value) => typeof value === 'number' && Number.isFinite(value);

// A share of cases becomes a share of time only when somebody timed both groups.
// 80 one-minute cases and 20 twenty-minute cases are 80% of the cases and 16.7% of the time.
function timeShare(caseShare, minutes) {
  if (!finite(caseShare) || !(minutes?.these > 0) || !(minutes?.others > 0)) return null;
  const these = caseShare * minutes.these;
  return these / (these + (1 - caseShare) * minutes.others);
}

// Minutes a change could free, after the extra steps it adds and the time to set it up.
// Returns null when a denominator is missing. Groups overlap, so results for two causes are never added.
function netMinutes({ monthly_minutes: monthly, time_share: share, coverage, extra_minutes: extra = 0, setup_minutes: setup = 0, months = 3 }) {
  if (![monthly, share, coverage, extra, setup, months].every(finite)) return null;
  const perMonth = monthly * share * coverage - extra;
  return { per_month: perMonth, over_period: perMonth * months - setup };
}

module.exports = { timeShare, netMinutes };
