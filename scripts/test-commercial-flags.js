'use strict';

const assert = require('node:assert/strict');
const flags = require('../services/commercialFlags');

const previous = {
  COMMERCIAL_ASSESSMENTS: process.env.COMMERCIAL_ASSESSMENTS,
  LIVE_BILLING: process.env.LIVE_BILLING,
  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
};

function restore() {
  for (const [key, value] of Object.entries(previous)) {
    if (value == null) delete process.env[key];
    else process.env[key] = value;
  }
}

try {
  delete process.env.COMMERCIAL_ASSESSMENTS;
  delete process.env.LIVE_BILLING;
  process.env.STRIPE_SECRET_KEY = 'sk_test_present_but_not_a_billing_gate';

  assert.equal(flags.commercialAssessmentsEnabled(), false);
  assert.equal(flags.liveBillingEnabled(), false);

  process.env.COMMERCIAL_ASSESSMENTS = 'true';
  process.env.LIVE_BILLING = '1';
  assert.equal(flags.commercialAssessmentsEnabled(), true);
  assert.equal(flags.liveBillingEnabled(), true);

  process.env.LIVE_BILLING = 'false';
  process.env.COMMERCIAL_ASSESSMENTS = 'off';
  assert.equal(flags.commercialAssessmentsEnabled(), false);
  assert.equal(flags.liveBillingEnabled(), false);

  console.log('commercial flags ok');
} finally {
  restore();
}
