'use strict';

function commercialAcceptance(input = {}) {
  const score = input.numeric_score == null ? null : Number(input.numeric_score);
  const floorsPassed = input.floors_passed === true;
  const judgment = input.independent_commercial_judgment || null;
  const numericPass = score != null && score >= 85 && floorsPassed && input.automatic_failure !== true;
  return {
    schema_version: 'commercial-acceptance-1',
    price_usd: 49,
    numeric_score: score,
    numeric_gate_passed: numericPass,
    commercial_value_required: true,
    commercial_ready: false,
    willingness_to_pay_validated: false,
    independent_commercial_judgment: judgment,
    reason: 'A numeric score does not establish $49 of personalized research, decision-making, and implementation preparation. Commercial acceptance needs a separate independent judgment. That judgment is not customer willingness to pay.',
  };
}

module.exports = { commercialAcceptance };
