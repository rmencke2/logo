'use strict';

const { loadCohort } = require('../../services/intelligence/aiCohort');

const clone = (value) => JSON.parse(JSON.stringify(value));
const saved = loadCohort();
const now = Date.parse(saved.retrieval.as_of);
const DAY = 86400000;

// An invented vendor with complete evidence. Nothing here is a real product or a benchmark customer.
const SOURCE = 'https://vendor.example/terms';
function synthetic(text = {}) {
  const rows = [
    ['draft', 'acme', 'capability', 'drafting', 'capability', 'The app can draft replies.'],
    ['seats', 'acme/basic', 'plan', 'seats', 'segment', 'Up to 50 users.'],
    ['train', 'acme', 'data', 'training', 'security', 'We do not train models on customer data.'],
    ['apps', 'acme', 'permissions', 'isolation', 'permission', 'Admins can turn off every connected app.'],
    ['price', 'acme/basic', 'price', 'amount', 'pricing', '$10 per user per month, billed monthly.', { amount: 10, currency: 'USD', billing: 'monthly', price_region: '*' }],
    ['geo', 'acme/basic', 'residency', 'geography', 'security', 'The region is limited to EU member countries.'],
    ['store', 'acme/basic', 'residency', 'storage', 'security', 'Content is stored in the region.'],
    ['process', 'acme/basic', 'residency', 'processing', 'security', 'Requests are processed in the region.'],
    ['logs', 'acme/basic', 'residency', 'logs', 'security', 'Logs and cached content stay in the region.'],
    ['backup', 'acme/basic', 'residency', 'backups', 'security', 'Backups stay in the region.'],
    ['subs', 'acme/basic', 'residency', 'subprocessors', 'security', 'Every subprocessor works in the region.'],
    ['web', 'acme/basic', 'residency', 'external', 'security', 'Web search is processed in the region.'],
  ];
  for (const row of rows) if (text[row[0]]) row[5] = text[row[0]];
  const at = new Date(now - DAY).toISOString();
  const entry = (id) => ({ status: 'documented', claims: [id] });
  return {
    schema_version: 2, retrieval: { as_of: saved.retrieval.as_of, date: saved.retrieval.date },
    sources: [{ id: 's', url: SOURCE, title: 'Terms', verification_method: 'official_policy_page', retrieved_at: at, passages: [rows.map((row) => row[5]).join(' ')] }],
    claims: rows.map(([id, subject, dimension, topic, kind, excerpt, extra]) => ({
      id, subject_type: 'assistant', subject_id: subject, dimension, topic, kind, text: excerpt, excerpt, source_id: 's', source_url: SOURCE, retrieved_at: at,
      verification_status: 'documentation_supported', verification_method: 'official_policy_page', ...extra,
    })),
    plans: [{
      id: 'acme/basic', product: 'Acme', vendor: 'Acme', plan: 'Basic', stack_slugs: ['acme'], seats: { min: 1, max: 50, claims: ['seats'] },
      prices: ['price'], capability: ['draft'], plan_claims: ['seats'], data: ['train'], permissions: ['apps'],
      residency: { EU: { region_name: 'the EU', requirements: { geography: entry('geo'), storage: entry('store'), processing: entry('process'), logs: entry('logs'), backups: entry('backup'), subprocessors: entry('subs'), external: entry('web') } } },
      setup: [{ text: 'Turn off connected apps.', claims: ['apps'] }],
    }],
  };
}
const profile = (extra = {}) => ({
  id: 'test-co', region: 'EU', residency_required: 'EU', budget_monthly_usd: 500, stack: [{ name: 'Acme', slug: 'acme' }],
  workflows: [{ id: 'replies', people: 5, hours_per_week: 10, hours_are_total: true, hourly_rate_usd: 30, volume: 'about 200 messages a month' }], ...extra,
});

module.exports = { synthetic, profile, clone };
