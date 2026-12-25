'use strict';

// The AI Business Blueprint offer: one fixed, server-controlled price, and the switch that shows it.
//
//   BUSINESS_BLUEPRINT   shows the paid Blueprint at /business-assessment instead of the free request form.
//                        Needs BUSINESS_BETA too. Off by default.
// How a checkout may run (simulated locally, or the hosted provider after verification) is in checkoutConfig.js.
// The legacy COMMERCIAL_ASSESSMENT_AMOUNT_CENTS / 49900 default belongs to the older commercial report and is never read here.
const OFFER = Object.freeze({
  id: 'blueprint_49_v1',
  name: 'AI Business Blueprint',
  amount_cents: 4900,
  currency: 'usd',
  price_label: '$49 USD',
  product_tag: 'ai_blueprint',
  intake_schema: 'blueprint-intake-1',
  intake_version: 1,
  reservation_minutes: 60,
  turnaround: 'within five business days of payment',
  turnaround_automatic: 'usually within 10 minutes of payment', // BUSINESS_BLUEPRINT_AUTO (aiDraft.js)
});
// Requests made before the Blueprint existed. They keep this offer: free, one written first step, never charged.
const LEGACY_OFFER = 'first_step_free_v1';

function enabled(name, env = process.env) {
  const raw = env[name];
  if (raw == null || raw === '') return false;
  return ['1', 'true', 'yes', 'on'].includes(String(raw).trim().toLowerCase());
}
const businessBlueprintEnabled = (env = process.env) => enabled('BUSINESS_BETA', env) && enabled('BUSINESS_BLUEPRINT', env);

module.exports = { OFFER, LEGACY_OFFER, enabled, businessBlueprintEnabled };
