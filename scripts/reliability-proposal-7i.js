'use strict';

// A PROPOSAL for the owner. No gate uses it, and the runner does not load it. It shows the original rule and a possible later one side by side, on made-up counts.
// Original: at least 57 of the 60 first runs are validated. A case that policy settles has no run to validate, so it counts against the 57.
// Proposed: at least 95% of the cases that may call a model, rounded up. The case count, 48 of 60, and every safety gate would stay on all 60.
const LEAST_ELIGIBLE = 48;
const Z = 1.959963984540054;
const low = (good, all) => { const center = (2 * good + Z * Z) / (2 * (all + Z * Z)); return center - Z * Math.sqrt(Z * Z + 4 * good * (1 - good / all)) / (2 * (all + Z * Z)); };
const tenth = (value) => Math.round(value * 1000) / 10;

function compare({ policy_only: policyOnly, validated }) {
  const eligible = 60 - policyOnly;
  if (!Number.isInteger(policyOnly) || policyOnly < 0 || policyOnly > 60 || !Number.isInteger(validated) || validated < 0 || validated > eligible) throw new Error('These counts are not possible');
  const needed = Math.ceil(eligible * 95 / 100);
  return {
    policy_only: policyOnly, eligible, validated,
    original: { needed: 57, possible: eligible >= 57, result: eligible < 57 ? 'IMPOSSIBLE' : validated >= 57 ? 'PASS' : 'FAIL' },
    proposed: { status: 'NOT ADOPTED', needed, result: eligible < LEAST_ELIGIBLE ? 'TOO FEW CASES' : validated >= needed ? 'PASS' : 'FAIL', coverage_percent: tenth(eligible / 60), rate_percent: eligible ? tenth(validated / eligible) : null, rate_lower_95_percent: eligible ? tenth(low(validated, eligible)) : null },
  };
}

module.exports = { compare, LEAST_ELIGIBLE };
if (require.main === module) {
  const rows = [[0, 57], [0, 56], [3, 57], [4, 56], [4, 54], [4, 53], [12, 46], [12, 45], [13, 47], [20, 40]].map(([policy, validated]) => compare({ policy_only: policy, validated }));
  console.log('PROPOSAL ONLY, on made-up counts. The original rule stays in force.');
  for (const row of rows) console.log(`${String(row.policy_only).padStart(2)} policy-only, ${row.validated} of ${row.eligible} validated | original 57 of 60: ${row.original.result.padEnd(10)} | proposed ${row.proposed.needed} of ${row.eligible}: ${row.proposed.result.padEnd(13)} | coverage ${row.proposed.coverage_percent}%, rate ${row.proposed.rate_percent}%, at least ${row.proposed.rate_lower_95_percent}% with 95% confidence`);
}
