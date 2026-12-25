'use strict';

// The home page wording test for the Blueprint: the current text against two others that lead with time saved.
//
//   BUSINESS_BLUEPRINT_HOME_TEST   picks one version at random for each home page view. Off by default: everyone then
//                                  sees the current text, which lives in views/partials/business-assessment-cta.ejs.
//
// It sets no cookie and stores nothing about a visitor. It keeps three daily totals per version in business_beta_counts:
//   seen    the block came into view    click   the main button was pressed    order   an order was submitted (not yet paid)
// The browser reports the first two, so most crawlers are left out. The version letter is never stored with an order.
const crypto = require('crypto');
const { enabled, businessBlueprintEnabled } = require('./offer');
const { all } = require('../db');
const { count } = require('../store');

const VERSIONS = Object.freeze([
  { id: 'current', name: 'Current text' },
  {
    id: 'a', name: 'A: skip the prompting', button: 'Skip the prompting',
    title: 'Get your AI plan without writing 50 prompts',
    lead: 'Answer questions for about 15 minutes. We compare the options and send you a plan: what to improve first, which tools to consider and the steps to follow. Reviewed by a person before delivery.',
  },
  {
    id: 'b', name: 'B: save the days of prep', button: 'Save me the prep work',
    title: 'Skip days of AI research and planning',
    lead: 'Describe the work that takes up your time. You get ranked ideas, realistic options for each task and a 30/60/90-day roadmap, so you can start building sooner. Reviewed by a person before delivery.',
  },
].map(Object.freeze));
const EVENTS = Object.freeze(['seen', 'click', 'order']);
// About what it takes to tell a 3% click rate from a 5% one.
const ENOUGH_VIEWS = 1500;

const testOn = (env = process.env) => businessBlueprintEnabled(env) && enabled('BUSINESS_BLUEPRINT_HOME_TEST', env);
const known = (id) => (typeof id === 'string' && VERSIONS.some((v) => v.id === id) ? id : '');
const pick = (env = process.env, random = crypto.randomInt) => (testOn(env) ? VERSIONS[random(VERSIONS.length)] : null);

async function record(db, id, event, { env = process.env, now } = {}) {
  if (!testOn(env) || !known(id) || !EVENTS.includes(event)) return false;
  await count(db, `home_${id}_${event}`, now);
  return true;
}

async function results(db, env = process.env) {
  const rows = await all(db, "SELECT name, SUM(count) AS n, MIN(day) AS since FROM business_beta_counts WHERE name LIKE 'home\\_%' ESCAPE '\\' GROUP BY name");
  const n = Object.fromEntries(rows.map((row) => [row.name, row.n]));
  const versions = VERSIONS.map(({ id, name }) => {
    const [seen, click, order] = EVENTS.map((event) => n[`home_${id}_${event}`] || 0);
    return { id, name, seen, click, order, rate: seen ? `${((click / seen) * 100).toFixed(1)}%` : '–' };
  });
  return { on: testOn(env), since: rows.map((row) => row.since).sort()[0] || '', enough: versions.every((v) => v.seen >= ENOUGH_VIEWS), enoughViews: ENOUGH_VIEWS, versions };
}

module.exports = { VERSIONS, ENOUGH_VIEWS, testOn, known, pick, record, results };
