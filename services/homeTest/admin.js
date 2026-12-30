'use strict';

/** The report of the homepage test and its switch. Admins only. */

const fs = require('node:fs');
const path = require('node:path');
const { ensureCsrfToken, requireCsrfToken } = require('../../middleware/csrf');
const experiment = require('./experiment');

const PAGE = '/admin/home-test';

/** What has to be in place before anyone is counted or gets variant B. */
function missing(env = process.env) {
  const says = (view) => fs.readFileSync(path.join(__dirname, '..', '..', 'views', view), 'utf8').includes(experiment.COOKIE);
  const problems = [];
  if (!says('cookie.ejs') || !says('privacy.ejs')) problems.push('The Cookie Policy and the Privacy Policy do not describe this test yet.');
  if (require('../businessBeta/blueprint/homeText').testOn(env)) problems.push('The wording test of the $49 block is still running, so A is three pages at once. Take BUSINESS_BLUEPRINT_HOME_TEST out of the .env file on the server and restart the app.');
  return problems;
}

function registerHomeTestAdmin(app, { requireAuth, requireAdmin }) {
  const guard = [requireAuth, requireAdmin, (req, res, next) => { res.set('Cache-Control', 'no-store'); res.set('X-Robots-Tag', 'noindex, nofollow'); next(); }];
  app.get(PAGE, ...guard, async (req, res) => {
    try {
      return res.render('admin-home-test', { report: await experiment.report(), missing: missing(), page: PAGE, csrfToken: ensureCsrfToken(req) || '' });
    } catch (err) {
      console.error('home test report failed:', err);
      return res.status(500).type('text/plain').send('The report could not load.');
    }
  });
  app.post(`${PAGE}/switch`, ...guard, requireCsrfToken, async (req, res) => {
    const { mode, fresh } = req.body || {};
    if (!experiment.MODES.includes(mode)) return res.status(400).type('text/plain').send('Unknown choice.');
    if (mode !== 'off' && missing().length) return res.status(409).type('text/plain').send(missing().join(' '));
    try {
      await experiment.setMode(mode, { fresh: fresh === '1', by: String(req.user?.id || 'admin') });
    } catch (err) {
      console.error('home test switch not saved:', err);
      return res.status(500).type('text/plain').send(mode === 'off' ? 'Everyone gets A now, but this could not be saved. A restart of the app would start the test again. Go back and press the button again.' : 'This could not be saved. Go back and try again.');
    }
    return res.redirect(303, PAGE);
  });
}

module.exports = { registerHomeTestAdmin, missing, PAGE };
