'use strict';

// Server-side switches for the public business-assessment beta. Both are off unless set.
//   BUSINESS_BETA       opens /business-assessment for anonymous intake
//   BUSINESS_BETA_CTA   shows the call to action on the home page, and only while intake is also open
// They are separate from COMMERCIAL_ASSESSMENTS, LIVE_BILLING and every checkout setting, which they never read or change.
function enabled(name, env = process.env) {
  const raw = env[name];
  if (raw == null || raw === '') return false;
  return ['1', 'true', 'yes', 'on'].includes(String(raw).trim().toLowerCase());
}

const businessBetaEnabled = (env = process.env) => enabled('BUSINESS_BETA', env);
const businessBetaCtaShown = (env = process.env) => businessBetaEnabled(env) && enabled('BUSINESS_BETA_CTA', env);

// The starting limit on open requests. The operator changes it with `capacity`, which is stored and wins over this default.
function defaultMaxOpen(env = process.env) {
  const value = Number(env.BUSINESS_BETA_MAX_OPEN);
  return Number.isInteger(value) && value >= 0 && value <= 100 ? value : 5;
}

module.exports = { businessBetaEnabled, businessBetaCtaShown, defaultMaxOpen };
