'use strict';

/** What the homepage test hears: the page's own script, and the forms that a visitor may send later. */

const rateLimit = require('express-rate-limit');
const experiment = require('./experiment');
const { network } = require('../submitFlow/limits');
const { getClientIp } = require('../../utils/clientIp');

/** Looks at an answer after it was made, without changing the request or the answer. */
const watch = (look) => (req, res, next) => {
  if (!String(req.headers.cookie || '').includes(`${experiment.COOKIE}=`)) return next();
  const { json } = res;
  res.json = function seen(body) {
    if (res.statusCode < 400) Promise.resolve(look(req, body || {}, res)).catch((err) => console.error('home test not counted:', err.code || err.name));
    return json.call(this, body);
  };
  return next();
};

/** Register before the routes it listens to. */
function registerHomeTest(app, options = {}) {
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, max: 120, standardHeaders: false, legacyHeaders: false,
    // The signed cookie names the visitor, so people behind one office address do not share a limit.
    keyGenerator: (req) => experiment.readCookie(req)?.visitor || network(getClientIp(req)),
  });
  // Anyone without cookies is a new visitor each time, so one network can add only so many.
  const newVisitors = rateLimit({
    windowMs: 60 * 60 * 1000, max: 60, standardHeaders: false, legacyHeaders: false,
    skip: (req) => req.query.event !== 'home_view', keyGenerator: (req) => network(getClientIp(req)),
  });
  // The values are in the address: fixed words and numbers, never anything a person typed.
  app.post('/api/home-test/event', limiter, newVisitors, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const site = req.get('sec-fetch-site');
    if (site && site !== 'same-origin') return res.status(403).end();
    const { event, detail, ...values } = req.query;
    try {
      if (event === 'home_speed') await experiment.trackSpeed(req, values, options);
      // A signup is counted where it happens, so the page cannot claim one.
      else if (typeof event === 'string' && event !== 'newsletter_signup') await experiment.track(req, event, typeof detail === 'string' && detail ? detail : null, options);
    } catch (err) { console.error('home test event not counted:', err.code || err.name); }
    return res.status(204).end();
  });

  const submission = watch((req, body) => experiment.rememberOutcome(req, 'submission', body.scan?.id ? `scan-${body.scan.id}` : body.reference, options));
  app.post(['/api/mcp/submit', '/api/webmcp/v1/scans', '/api/submit/complete'], submission);
  app.post(['/api/newsletter/subscribe', '/api/subscribe'], watch((req, body, res) => (res.locals.newSubscriber ? experiment.track(req, 'newsletter_signup', null, options) : null)));

  // The policy promises that counts go after 400 days, also when nobody opens the report.
  const clean = () => experiment.clean().catch((err) => console.error('home test clean-up failed:', err.code || err.name));
  setTimeout(clean, 60 * 1000).unref();
  setInterval(clean, 24 * 60 * 60 * 1000).unref();
}

module.exports = { registerHomeTest };
