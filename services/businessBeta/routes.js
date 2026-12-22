'use strict';

// Public routes of the business-assessment beta. Anonymous, no login, no checkout, no generated preview.
//   GET  /business-assessment   the offer and the form, or a full/paused message before any detail is asked
//   POST /business-assessment   stores one request, then shows a confirmation that matches what was stored
// Both answer 404 unless BUSINESS_BETA is on. There is no public result URL: the founder reviews and sends every note by hand.
const crypto = require('crypto');
const express = require('express');
const rateLimit = require('express-rate-limit');
const { businessBetaEnabled } = require('./flags');
const { validateIntake, formValues, FREQUENCIES, TEAM_SIZES } = require('./intake');
const { intakeState, submitRequest, count } = require('./store');
const { applyBusinessBetaSchema } = require('./db');
const { ensureCsrfToken } = require('../../middleware/csrf');

const PATH = '/business-assessment';
const HONEYPOT = 'company_website';
// The form's own limit. middleware/bodyParsers.js leaves this path to this parser, so the site-wide 1 MB parser cannot override it.
const FORM_LIMIT = '32kb';

async function databaseFor(deps) {
  if (deps.getDb) return deps.getDb();
  const { getDatabase } = require('../../database');
  const database = await getDatabase();
  await applyBusinessBetaSchema(database.db);
  return database.db;
}

const newKey = () => crypto.randomBytes(18).toString('base64url');

function render(req, res, status, model) {
  if (!req.app.get('view engine')) {
    req.app.set('view engine', 'ejs');
    req.app.set('views', require('path').join(__dirname, '..', '..', 'views'));
  }
  // Private details may appear only in the visitor's own form after an error. Nothing is cached or indexed.
  res.set('Cache-Control', 'no-store');
  res.set('X-Robots-Tag', 'noindex');
  res.status(status).render('business-assessment', {
    title: 'Where could your business save time? — Influzer.ai',
    cspNonce: res.locals.cspNonce || '',
    csrfToken: ensureCsrfToken(req) || '',
    frequencies: FREQUENCIES,
    teamSizes: TEAM_SIZES,
    path: PATH,
    honeypot: HONEYPOT,
    values: {},
    errors: {},
    notice: '',
    idempotencyKey: newKey(),
    ...model,
  });
}

function registerBusinessBeta(app, deps = {}) {
  const env = deps.env || process.env;
  const gate = (req, res, next) => (businessBetaEnabled(env) ? next() : res.status(404).type('text/plain').send('Not found'));
  const limiter = deps.limiter || rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => render(req, res, 429, { state: 'form', values: formValues(req.body), notice: 'Too many attempts from this connection. Please wait a few minutes and try again. Nothing new was stored.' }),
  });

  app.get(PATH, gate, async (req, res) => {
    try {
      const db = await databaseFor(deps);
      const state = await intakeState(db, env);
      const shown = state.paused ? 'paused' : state.accepting ? 'form' : 'full';
      await count(db, `${shown === 'form' ? 'form' : shown}_shown`, deps.now);
      return render(req, res, 200, { state: shown });
    } catch (err) {
      console.error('business beta page failed');
      return render(req, res, 503, { state: 'unavailable' });
    }
  });

  // Plain form fields only: no nested objects, and a body over the limit is refused before anything is read from it.
  const parseForm = express.urlencoded({ extended: false, limit: FORM_LIMIT, parameterLimit: 40 });
  const formBody = (req, res, next) => parseForm(req, res, (err) => {
    if (!err) return next();
    const tooLong = err.type === 'entity.too.large' || err.type === 'parameters.too.many';
    return render(req, res, tooLong ? 413 : 400, { state: 'form', notice: tooLong ? 'Your answers are too long to send in one go. Nothing was stored. Please go back, shorten the longest answers and press Send again.' : 'This request could not be sent. Nothing was stored.' });
  });

  app.post(PATH, gate, limiter, formBody, async (req, res) => {
    const body = req.body || {};
    // A field sent twice arrives as a list. The form never does that, so the request is refused rather than guessed at.
    if (Object.values(body).some((value) => typeof value !== 'string')) return render(req, res, 400, { state: 'form', notice: 'This request could not be sent. Nothing was stored.' });
    const key = /^[A-Za-z0-9_-]{16,80}$/.test(body.idempotency_key || '') ? body.idempotency_key : newKey();
    const again = (status, extra) => render(req, res, status, { state: 'form', values: formValues(body), idempotencyKey: key, ...extra });
    let db;
    try { db = await databaseFor(deps); } catch { console.error('business beta storage unavailable'); return again(503, { notice: 'We could not save your request just now. Nothing was stored. Please try again in a few minutes.' }); }
    const expected = req.session?.csrfToken;
    if (!expected || body._csrf !== expected) return again(403, { notice: 'Your session expired. Please check your answers and press Send again.' });
    if (String(body[HONEYPOT] || '').trim()) { await count(db, 'spam', deps.now).catch(() => {}); return render(req, res, 400, { state: 'form', notice: 'This request could not be sent.' }); }
    const checked = validateIntake(body);
    if (!checked.ok) { await count(db, 'invalid', deps.now).catch(() => {}); return again(422, { errors: checked.errors, notice: 'Please check the highlighted answers.' }); }
    try {
      const result = await submitRequest(db, { idempotencyKey: key, intake: checked.intake, email: checked.email, followup: checked.followup }, { env, now: deps.now });
      if (!result.stored) return render(req, res, 503, { state: result.reason, notice: 'Your request was not stored.' });
      return render(req, res, 200, { state: 'received', followup: checked.followup });
    } catch (err) {
      console.error('business beta submission failed');
      return again(500, { notice: 'We could not confirm that your request was saved. Please press Send again. You will not create a second request.' });
    }
  });
}

module.exports = { registerBusinessBeta, PATH, HONEYPOT, FORM_LIMIT };
