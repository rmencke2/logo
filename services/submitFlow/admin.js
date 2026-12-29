'use strict';

/** The report of the submit test, its switch, and the suggestions for listings. Admins only. */

const fs = require('node:fs');
const path = require('node:path');
const { ensureCsrfToken, requireCsrfToken } = require('../../middleware/csrf');
const experiment = require('./experiment');
const store = require('./store');
const { LABELS } = require('./labels');

const PAGE = '/admin/submit-test';

/** What has to be in place before anyone gets variant B. */
function missing(env = process.env) {
  const problems = [];
  const says = (view) => fs.readFileSync(path.join(__dirname, '..', '..', 'views', view), 'utf8').includes('submit_ab');
  if (!says('cookie.ejs') || !says('privacy.ejs')) problems.push('The Cookie Policy and the Privacy Policy do not describe this test yet. The draft is in docs/submit-flow/POLICY_DRAFT.md.');
  if (env.NODE_ENV === 'production' && !(env.TURNSTILE_SECRET_KEY && env.TURNSTILE_SITE_KEY)) problems.push('The Cloudflare Turnstile keys are not set, so nobody could use a check.');
  return problems;
}

function registerSubmitFlowAdmin(app, { requireAuth, requireAdmin }) {
  const guard = [requireAuth, requireAdmin, (req, res, next) => { res.set('Cache-Control', 'no-store'); res.set('X-Robots-Tag', 'noindex, nofollow'); next(); }];
  app.get(PAGE, ...guard, async (req, res) => {
    if (!req.app.get('view engine')) { req.app.set('view engine', 'ejs'); req.app.set('views', path.join(__dirname, '..', '..', 'views')); }
    try {
      const [report, suggestions] = await Promise.all([experiment.report(), store.listSuggestions()]);
      return res.render('admin-submit-test', { report, suggestions, labels: LABELS, missing: missing(), page: PAGE, csrfToken: ensureCsrfToken(req) || '', cspNonce: res.locals.cspNonce || '' });
    } catch (err) {
      console.error('submit test report failed:', err);
      return res.status(500).type('text/plain').send('The report could not load.');
    }
  });
  app.post(`${PAGE}/switch`, ...guard, requireCsrfToken, async (req, res) => {
    const on = req.body?.on === '1';
    if (on && missing().length) return res.status(409).type('text/plain').send(missing().join(' '));
    await experiment.setOn(on, String(req.user?.id || 'admin'));
    return res.redirect(303, PAGE);
  });
  app.post(`${PAGE}/suggestions`, ...guard, requireCsrfToken, async (req, res) => {
    await store.closeSuggestions({ kind: String(req.body?.kind || ''), slug: String(req.body?.slug || '') });
    return res.redirect(303, `${PAGE}#suggestions`);
  });
}

module.exports = { registerSubmitFlowAdmin, missing, PAGE };
