'use strict';

// Customer routes of the AI Business Blueprint. Active only when BUSINESS_BLUEPRINT (with BUSINESS_BETA) is on; otherwise
// every handler passes to the free request routes, which are unchanged.
//
//   GET  /business-assessment                              the offer, the price and the questionnaire
//   GET  /business-assessment/examples                     four made-up examples of a filled-in form
//   POST /business-assessment/home-text                    adds to the home page wording test's totals (homeText.js)
//   POST /business-assessment          action=review       checks the answers and shows them back with the free preview
//                                      action=edit         returns to the questionnaire with the answers kept
//                                      action=buy          checks scope, sufficiency and a free place, stores the order,
//                                                          and sends the customer to checkout
//   GET  /business-assessment/order/:ref                   the customer's private order page (secret link or cookie)
//   POST /business-assessment/order/:ref/pay               opens a checkout again for an unpaid order
//   GET|POST /business-assessment/checkout/simulated/:id   local simulated checkout only (never in production)
//   GET  /business-assessment/order/:ref/status            one word on where the order stands, for the page to refresh itself
//   GET  /business-assessment/order/:ref/blueprint.pdf     the delivered Blueprint, only after its delivery is recorded
//   GET  /business-assessment/order/:ref/toolkit.zip       the delivered toolkit, the same rule
//
// No private answers are cached, and no page that holds them is indexed. A browser return from checkout proves nothing:
// only a verified payment event marks an order paid.
const crypto = require('crypto');
const express = require('express');
const { ensureCsrfToken } = require('../../../middleware/csrf');
const { businessBlueprintEnabled, OFFER } = require('./offer');
const { checkoutMode, simulatedPayments } = require('./checkoutConfig');
const q = require('./questionnaire');
const orders = require('./orders');
const homeText = require('./homeText');
const { get } = require('../db');

const PATH = '/business-assessment';
const HONEYPOT = 'company_website';
const COOKIE = (ref) => `ba_order_${ref}`;
const REF = /^BA-[0-9A-F]{8}$/;

function cookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) { const i = part.indexOf('='); if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); }
  return out;
}
const newKey = () => crypto.randomBytes(18).toString('base64url');

// After a verified payment event: the engine draft, then the founder's alert. Shared with the webhook. Never throws.
async function afterPaymentEvent(db, result, deps = {}) {
  try {
    if (!result || !result.alert || !result.reference) return;
    const { sendAlert } = require('./alerts');
    const opts = { env: deps.env || process.env, mailer: deps.mailer, now: deps.now };
    const ai = require('./aiDraft');
    if (result.alert === 'blueprint_paid' && ai.isAutomatic(await orders.orderByReference(db, result.reference), opts.env)) {
      // Not waited for: the payment provider needs its answer now. autoDeliver.sweep() picks up whatever is left.
      require('./autoDeliver').deliver(db, result.reference, { ...opts, engineRunner: deps.engineRunner, aiFetch: deps.aiFetch }).catch(() => console.error('blueprint automatic delivery failed'));
      await sendAlert(db, { reference: result.reference, kind: 'blueprint_sold' }, opts);
    } else if (result.alert === 'blueprint_paid') {
      const draft = await require('./generate').generateDraft(db, result.reference, { now: deps.now, runner: deps.engineRunner });
      const extra = draft.status === 'complete' ? `The engine draft is ready.${result.outcome === 'paid_late' ? ' It was paid after its reservation ran out, so it may be over your capacity.' : ''}` : 'The engine draft failed. Open the order to run it again or write the Blueprint yourself.';
      await sendAlert(db, { reference: result.reference, kind: 'blueprint_paid', extra }, opts);
      // Up to two minutes, so nothing waits for it. The founder's page shows how it went and can start it again.
      if (ai.enabled(opts.env)) ai.writeDraft(db, result.reference, { env: opts.env, now: deps.now, fetchImpl: deps.aiFetch }).catch(() => console.error('blueprint AI draft failed'));
    } else {
      await sendAlert(db, { reference: result.reference, kind: result.alert, extra: result.detail || '' }, opts);
    }
  } catch { console.error('blueprint follow-up after payment failed'); }
}

function registerBlueprintRoutes(app, deps = {}) {
  const env = deps.env || process.env;
  const on = () => businessBlueprintEnabled(env);
  const databaseFor = deps.databaseFor;
  const limiter = deps.limiter || require('express-rate-limit')({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false });
  const parse = express.urlencoded({ extended: false, limit: '64kb', parameterLimit: 160 });
  const formBody = (req, res, next) => parse(req, res, (err) => (err ? render(req, res, err.type === 'entity.too.large' ? 413 : 400, { state: 'form', notice: 'Your answers could not be read. Nothing was stored. Please shorten the longest answers and try again.' }) : next()));
  const ownerUrl = (req) => (env.BASE_URL ? String(env.BASE_URL).replace(/\/+$/, '') : `${req.protocol}://${req.get('host')}`);

  function render(req, res, status, model, view = 'business-blueprint') {
    if (!req.app.get('view engine')) { req.app.set('view engine', 'ejs'); req.app.set('views', require('path').join(__dirname, '..', '..', '..', 'views')); }
    const indexable = Boolean(model.indexable);
    res.set('Cache-Control', 'no-store');
    const auto = require('./aiDraft').automatic(env);
    if (!indexable) res.set('X-Robots-Tag', 'noindex');
    res.status(status).render(view, {
      title: 'AI Business Blueprint: where could AI and automation create the most value in your business? — Influzer.ai',
      cspNonce: res.locals.cspNonce || '', csrfToken: ensureCsrfToken(req) || '', path: PATH, honeypot: HONEYPOT, offer: OFFER, q,
      homeText: homeText.testOn(env) ? homeText.known((model.values || {}).home_text) : '',
      values: {}, errors: {}, notice: '', progress: { state: '', emailed: false }, idempotencyKey: newKey(), simulated: simulatedPayments(env), aiNotice: require('./aiDraft').noticeFor(env), auto, ...model, indexable,
    });
  }
  const notFound = (res) => res.status(404).type('text/plain').send('Not found');

  async function orderFor(req, res, ref) {
    if (!REF.test(ref)) return null;
    const db = await databaseFor();
    const order = await orders.orderByReference(db, ref);
    const token = cookies(req)[COOKIE(ref)];
    if (!order || !orders.hasAccess(order, token)) return null;
    return { db, order };
  }
  function setAccess(req, res, ref, token) {
    res.cookie(COOKIE(ref), token, { httpOnly: true, sameSite: 'lax', secure: req.secure || String(env.NODE_ENV) === 'production', path: PATH, maxAge: 180 * 24 * 3600 * 1000 });
  }

  // ---------- The offer and the questionnaire ----------
  app.get(PATH, async (req, res, next) => {
    if (!on()) return next();
    try {
      const db = await databaseFor();
      const state = await require('../store').intakeState(db, env, deps.now);
      const shown = state.paused ? 'paused' : state.accepting ? 'form' : 'full';
      const from = homeText.testOn(env) ? homeText.known(String(req.query.from || '').replace(/^home-/, '')) : '';
      return render(req, res, 200, { state: shown, indexable: shown === 'form', homeText: from });
    } catch { console.error('blueprint page failed'); return render(req, res, 503, { state: 'unavailable' }); }
  });

  // The home page wording test. Adds one to a daily total; reads and stores nothing about the visitor.
  const homeTextLimiter = deps.limiter || require('express-rate-limit')({ windowMs: 15 * 60 * 1000, max: 60, standardHeaders: true, legacyHeaders: false });
  app.post(`${PATH}/home-text`, (req, res, next) => (homeText.testOn(env) ? homeTextLimiter(req, res, next) : notFound(res)), async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const site = req.get('sec-fetch-site');
    const { version, event } = req.query;
    if ((site && site !== 'same-origin') || !homeText.known(version) || !['seen', 'click'].includes(event)) return res.status(400).end();
    try { await homeText.record(await databaseFor(), version, event, { env, now: deps.now }); } catch { console.error('home text count failed'); }
    return res.status(204).end();
  });

  app.get(`${PATH}/examples`, (req, res, next) => {
    if (!on()) return next();
    return res.render('business-blueprint-examples', { path: PATH, cspNonce: res.locals.cspNonce || '', offer: OFFER, examples: require('./formExamples') });
  });

  const limited = (req, res, next) => (on() ? limiter(req, res, next) : next()); // the free routes keep their own limit
  app.post(PATH, limited, (req, res, next) => (on() ? formBody(req, res, next) : next()), async (req, res, next) => {
    if (!on()) return next();
    const body = req.body || {};
    const values = { ...body }; delete values._csrf;
    const key = /^[A-Za-z0-9_-]{16,80}$/.test(body.idempotency_key || '') ? body.idempotency_key : newKey();
    const back = (status, extra) => render(req, res, status, { state: 'form', values, idempotencyKey: key, ...extra });
    if (!req.session?.csrfToken || body._csrf !== req.session.csrfToken) return back(403, { notice: 'Your session expired. Please check your answers and continue again.' });
    if (String(body[HONEYPOT] || '').trim()) return render(req, res, 400, { state: 'form', notice: 'This request could not be sent.' });
    for (const [name, value] of Object.entries(body)) if (typeof value !== 'string' && !['forbidden', 'tools'].includes(name)) return back(400, { notice: 'This request could not be read. Nothing was stored.' });
    const read = q.readQuestionnaire(body);
    // Only answers given on a page that named the AI provider may be sent to it (aiDraft.js).
    // The order keeps how the page said it would be delivered, so what is bought is always what the last page described.
    const { NOTICE, AUTO_NOTICE, enabled: aiOn, automatic } = require('./aiDraft');
    const told = [NOTICE, AUTO_NOTICE].includes(body.ai_notice);
    const current = automatic(env) ? AUTO_NOTICE : NOTICE;
    if (aiOn(env) && told) read.intake.ai_notice = body.ai_notice;
    if (body.action === 'edit') return back(200, {});
    if (!read.ok) return back(422, { errors: read.errors, notice: 'Please check the highlighted answers.' });
    if (automatic(env) && !told) return back(200, { notice: 'How we prepare Blueprints has changed since you opened this page. Please read "How we use what you send" below, then continue again.' });
    if (told) values.ai_notice = current; // the review page below shows today's wording
    const check = q.readiness(read.intake);
    const review = (status, extra) => render(req, res, status, { state: 'review', values, idempotencyKey: key, intake: read.intake, email: read.email, preview: q.preview(read.intake), check, ...extra });
    if (body.action !== 'buy') return review(200, {});
    if (told && body.ai_notice !== current) return review(200, { notice: 'How we deliver Blueprints has changed since you opened this page. Please read the delivery details below before you pay. Nothing has been charged.' });

    // Before any payment: in scope, enough to work with, a working checkout, and a free review place.
    if (!check.in_scope) return review(200, { notice: `We can't prepare a Blueprint for this request, because it asks for ${check.scope_issues.join(' and ')}. Nothing was stored and you have not been charged.` });
    if (!check.sufficient) return back(422, { notice: 'Please describe at least one task, including the last time it happened in a sentence or two, so the Blueprint has something real to work from.' });
    if (checkoutMode(env).mode === 'unavailable') return review(503, { notice: 'Payments are not available right now, so nothing was stored and you have not been charged. Please try again later.', unavailable: true });
    try {
      const db = await databaseFor();
      const made = await orders.createOrder(db, { idempotencyKey: key, intake: read.intake, email: read.email, followup: read.followup }, { env, now: deps.now });
      if (made.reason === 'unpaid_limit') return review(429, { notice: 'You already have unpaid orders waiting. Please pay for or finish one of those first. Nothing new was stored and you have not been charged.' });
      if (!made.stored) return render(req, res, 200, { state: made.reason, notice: 'Nothing was stored and you have not been charged.' });
      if (made.duplicate) return res.redirect(303, `${PATH}/order/${made.reference}`);
      // Only a total goes up. Which version led to this order is not stored with it. A failed count never stops an order.
      await homeText.record(db, body.home_text, 'order', { env, now: deps.now }).catch(() => console.error('home text count failed'));
      await require('../../homeTest/experiment').rememberOutcome(req, 'order', made.reference); // which homepage came first. Never throws.
      setAccess(req, res, made.reference, made.token);
      if (req.session) { req.session.blueprintLinks = { ...(req.session.blueprintLinks || {}), [made.reference]: made.token }; }
      require('./alerts').sendAlert(db, { reference: made.reference, kind: 'blueprint_submitted' }, { env, mailer: deps.mailer, now: deps.now }).catch(() => {});
      try {
        const checkout = await orders.openCheckout(db, made.reference, { env, now: deps.now, provider: deps.provider, origin: ownerUrl(req) });
        return res.redirect(303, checkout.url);
      } catch { return res.redirect(303, `${PATH}/order/${made.reference}?checkout=unavailable`); }
    } catch { console.error('blueprint order failed'); return review(500, { notice: 'We could not start your order. Nothing was charged. Please try again in a few minutes.' }); }
  });

  // ---------- The customer's private order page ----------
  app.get(`${PATH}/order/:ref`, async (req, res, next) => {
    if (!on()) return next();
    const ref = String(req.params.ref || '').toUpperCase();
    try {
      if (req.query.access && REF.test(ref)) {
        const db = await databaseFor();
        const order = await orders.orderByReference(db, ref);
        if (order && orders.hasAccess(order, req.query.access)) { setAccess(req, res, ref, String(req.query.access)); return res.redirect(303, `${PATH}/order/${ref}`); }
        return notFound(res);
      }
      const found = await orderFor(req, res, ref);
      if (!found) return notFound(res);
      const { db, order } = found;
      const request = order.request_id ? await get(db, 'SELECT status FROM business_beta_requests WHERE id = ?', [order.request_id]) : null;
      const delivery = order.request_id ? await get(db, "SELECT version, state, resolved_at FROM business_beta_deliveries WHERE request_id = ? AND state = 'confirmed' ORDER BY id DESC LIMIT 1", [order.request_id]) : null;
      const progress = await require('./autoDeliver').progress(db, order, { env });
      const link = req.session?.blueprintLinks?.[ref];
      // Keep showing the link until the payment is confirmed, or an automatic Blueprint is ready: the page refreshes meanwhile.
      if (link && order.state === 'paid' && progress.state !== 'working') delete req.session.blueprintLinks[ref];
      const at = new Date(deps.now ? deps.now() : Date.now()).toISOString();
      return render(req, res, 200, {
        state: 'order', order, request, progress, delivered: Boolean(delivery), privateLink: link ? `${ownerUrl(req)}${PATH}/order/${ref}?access=${encodeURIComponent(link)}` : '',
        holding: order.state === 'awaiting_payment' && order.reserved_until > at, returned: req.query.returned === '1', canceled: req.query.canceled === '1', checkoutProblem: req.query.checkout === 'unavailable',
      }, 'business-blueprint-order');
    } catch { console.error('blueprint order page failed'); return res.status(503).type('text/plain').send('This page is not available just now.'); }
  });

  app.get(`${PATH}/order/:ref/status`, async (req, res, next) => {
    if (!on()) return next();
    res.set('Cache-Control', 'no-store'); res.set('X-Robots-Tag', 'noindex');
    try {
      const found = await orderFor(req, res, String(req.params.ref || '').toUpperCase());
      if (!found) return notFound(res);
      const { db, order } = found;
      const { state } = await require('./autoDeliver').progress(db, order, { env });
      return res.json({ state: order.state === 'paid' ? state || 'paid' : 'unpaid' });
    } catch { return res.status(503).json({ state: 'unknown' }); }
  });

  app.post(`${PATH}/order/:ref/pay`, limited, express.urlencoded({ extended: false, limit: '4kb' }), async (req, res, next) => {
    if (!on()) return next();
    const ref = String(req.params.ref || '').toUpperCase();
    const found = await orderFor(req, res, ref).catch(() => null);
    if (!found) return notFound(res);
    if (!req.session?.csrfToken || req.body?._csrf !== req.session.csrfToken) return res.redirect(303, `${PATH}/order/${ref}`);
    try {
      const checkout = await orders.openCheckout(found.db, ref, { env, now: deps.now, provider: deps.provider, origin: ownerUrl(req) });
      return res.redirect(303, checkout.url);
    } catch (err) {
      if (err && err.code === 'payment_confirming') console.warn(`blueprint order ${ref}: the provider says it is paid, but no payment event has arrived. Check the webhook.`);
      return res.redirect(303, `${PATH}/order/${ref}?${err && err.code === 'payment_confirming' ? 'returned=1' : 'checkout=unavailable'}`);
    }
  });

  // ---------- The local simulated checkout (clearly labelled; refused unless the simulated mode is on) ----------
  async function simulatedCheckout(req) {
    if (!on() || !simulatedPayments(env)) return null;
    const db = await databaseFor();
    const checkout = await get(db, 'SELECT * FROM business_blueprint_checkouts WHERE checkout_id = ?', [String(req.params.id || '')]);
    if (!checkout) return null;
    const order = await orders.orderByReference(db, checkout.reference);
    if (!order || !orders.hasAccess(order, cookies(req)[COOKIE(order.reference)])) return null;
    return { db, checkout, order };
  }
  app.get(`${PATH}/checkout/simulated/:id`, async (req, res, next) => {
    const found = await simulatedCheckout(req).catch(() => null);
    if (!found) return next();
    return render(req, res, 200, { state: 'simulated', order: found.order, checkout: found.checkout }, 'business-blueprint-order');
  });
  app.post(`${PATH}/checkout/simulated/:id`, express.urlencoded({ extended: false, limit: '4kb' }), async (req, res, next) => {
    const found = await simulatedCheckout(req).catch(() => null);
    if (!found) return next();
    if (!req.session?.csrfToken || req.body?._csrf !== req.session.csrfToken) return res.redirect(303, `${PATH}/order/${found.order.reference}`);
    if (found.checkout.state !== 'open') return res.redirect(303, `${PATH}/order/${found.order.reference}`);
    const signed = orders.simulatedEvent(found.order, found.checkout.checkout_id, { outcome: req.body.action === 'pay' ? 'paid' : 'cancel', env, now: deps.now });
    const result = await orders.applyEvent(found.db, signed.event, { env, header: signed.header, raw: signed.raw, now: deps.now });
    await afterPaymentEvent(found.db, result, { ...deps, env });
    return res.redirect(303, `${PATH}/order/${found.order.reference}?${req.body.action === 'pay' ? 'returned=1' : 'canceled=1'}`);
  });

  // ---------- Downloads: only the version the founder approved and recorded as delivered ----------
  async function deliveredPackage(req) {
    const ref = String(req.params.ref || '').toUpperCase();
    const found = await orderFor(req, null, ref);
    if (!found || !found.order.request_id || found.order.payment_state !== 'paid') return null;
    return require('./package').deliveredVersion(found.db, found.order.request_id);
  }
  for (const [file, kind] of [['blueprint.pdf', 'pdf'], ['toolkit.zip', 'zip']]) {
    app.get(`${PATH}/order/:ref/${file}`, async (req, res, next) => {
      if (!on()) return next();
      try {
        const pack = await deliveredPackage(req);
        if (!pack) return notFound(res);
        const { build } = require('./package');
        const out = build(pack, kind);
        res.set('Cache-Control', 'no-store'); res.set('X-Robots-Tag', 'noindex');
        res.set('Content-Disposition', `attachment; filename="${out.filename}"`);
        return res.type(out.type).send(out.body);
      } catch { return res.status(503).type('text/plain').send('The download is not available just now.'); }
    });
  }
}

module.exports = { registerBlueprintRoutes, afterPaymentEvent, PATH, COOKIE };
