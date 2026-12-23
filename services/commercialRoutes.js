'use strict';

const express = require('express');
const crypto = require('crypto');
const path = require('path');
const { commercialAssessmentsEnabled } = require('./commercialFlags');
const { applyWebhookEvent, createCheckoutIntent } = require('./commercialBilling');
const { get } = require('./commercialDb');
const { createAssessment, readAssessment, reviseAssessment, orgForNewAssessment, orgsForUser, listAssessments, SIZE_BANDS } = require('./commercialAssessment');
const { ensureCsrfToken } = require('../middleware/csrf');

function notFound(res) {
  return res.status(404).json({ error: 'not_found' });
}

function flagGate(req, res, next) {
  if (!commercialAssessmentsEnabled()) return notFound(res);
  return next();
}

function sendError(res, err) {
  const status = err.status || 500;
  if (status >= 500) return res.status(500).json({ error: 'internal_error' });
  return res.status(status).json({ error: err.code || 'error' });
}

async function databaseFor(deps) {
  if (deps.getDb) return deps.getDb();
  const { getDatabase } = require('../database');
  const { applyCommercialSchema } = require('./commercialDb');
  const database = await getDatabase();
  await applyCommercialSchema(database.db);
  return database.db;
}

function registerCommercialWebhook(app, deps = {}) {
  app.post(
    '/api/v1/billing/webhook',
    express.raw({ type: 'application/json', limit: '256kb' }),
    async (req, res) => {
      // AI Business Blueprint events (services/businessBeta/blueprint) share this endpoint and its signature check.
      // They are handled even while BUSINESS_BLUEPRINT is off, so no payment is lost; every other event keeps the behaviour below, unchanged.
      if (deps.blueprint !== false && await require('./businessBeta/blueprint/webhook').handle(req, res, deps)) return undefined;
      if (!commercialAssessmentsEnabled()) return notFound(res);
      try {
        const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
        let event;
        try {
          event = JSON.parse(raw.toString('utf8'));
        } catch {
          return res.status(400).json({ error: 'invalid_event' });
        }
        const db = await databaseFor(deps);
        const result = await applyWebhookEvent(db, event, {
          header: req.get('stripe-signature'),
          raw,
          now: deps.now ? deps.now() : Date.now(),
        });
        return res.status(result.status).json({ outcome: result.outcome, granted: result.granted });
      } catch (err) {
        console.error('commercial webhook failed');
        return res.status(500).json({ error: 'internal_error' });
      }
    },
  );
}

function registerCommercialApi(app, deps = {}) {
  const auth = deps.requireAuth || require('../auth').requireAuth;
  const csrf = deps.requireCsrf || require('../middleware/csrf').requireCsrfToken;

  app.post('/api/v1/assessments', flagGate, auth, csrf, async (req, res) => {
    try {
      const db = await databaseFor(deps);
      const body = await createAssessment(db, {
        userId: req.user.id,
        orgId: req.body?.org_id,
        idempotencyKey: req.get('idempotency-key'),
        input: req.body || {},
      });
      return res.status(200).json(body);
    } catch (err) {
      return sendError(res, err);
    }
  });

  app.post('/api/v1/billing/checkout', flagGate, auth, csrf, async (req, res) => {
    try {
      const db = await databaseFor(deps);
      const body = await createCheckoutIntent(db, {
        userId: req.user.id,
        orgId: Number(req.body?.org_id),
        assessmentId: req.body?.assessment_id == null ? null : Number(req.body.assessment_id),
      });
      return res.status(200).json(body);
    } catch (err) {
      if (err.status === 502) return res.status(502).json({ error: 'checkout_unavailable' });
      return sendError(res, err);
    }
  });

  app.get('/api/v1/assessments/:id', flagGate, auth, async (req, res) => {
    try {
      const db = await databaseFor(deps);
      const body = await readAssessment(db, {
        userId: req.user.id,
        assessmentId: Number(req.params.id),
      });
      return res.json(body);
    } catch (err) {
      return sendError(res, err);
    }
  });

  registerAssessmentPages(app, deps);
}

function pageValues(body) {
  return {
    goal: String(body?.goal || ''),
    company_size: String(body?.company_size || ''),
    region: String(body?.region || ''),
    industry: String(body?.industry || ''),
    existing_software: String(body?.existing_software || ''),
    budget: String(body?.budget || ''),
    org_id: String(body?.org_id || ''),
  };
}

function assessmentInput(body) {
  const software = String(body?.existing_software || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return {
    goal: body?.goal,
    company_size: body?.company_size,
    region: body?.region,
    industry: body?.industry,
    budget: body?.budget,
    existing_software: software,
  };
}

function idempotencyKey(req) {
  const provided = String(req.body?.idempotency_key || '').trim();
  if (/^[A-Za-z0-9_-]{8,80}$/.test(provided)) return provided;
  if (!req.session.assessmentKey) req.session.assessmentKey = crypto.randomBytes(16).toString('hex');
  return req.session.assessmentKey;
}

function renderAssessment(req, res, model) {
  if (!req.app.get('view engine')) {
    req.app.set('view engine', 'ejs');
    req.app.set('views', path.join(__dirname, '..', 'views'));
  }
  res.render('assessment', {
    title: 'Assessment — Influzer.ai',
    cspNonce: res.locals.cspNonce || '',
    csrfToken: ensureCsrfToken(req) || '',
    idempotencyKey: model.idempotencyKey,
    sizes: [...SIZE_BANDS],
    values: model.values || {},
    errors: model.errors || {},
    pageError: model.pageError || '',
    report: model.report || null,
    assessmentId: model.assessmentId || '',
    orgId: model.orgId || '',
    checkout: model.checkout || null,
    versions: model.versions || [],
    shownVersion: model.shownVersion || '',
    currentVersion: model.currentVersion || '',
    saved: model.saved || [],
    orgs: model.orgs || [],
  });
}

async function intakeContext(db, userId) {
  const saved = await listAssessments(db, userId);
  const orgs = await orgsForUser(db, userId);
  return { saved, orgs };
}

function valuesFromInput(input) {
  const software = Array.isArray(input?.existing_software) ? input.existing_software.join(', ') : '';
  return {
    goal: input?.goal || '',
    company_size: input?.company_size || '',
    region: input?.region || '',
    industry: input?.industry || '',
    existing_software: software,
    budget: input?.budget || '',
  };
}

async function storedFormValues(db, assessmentId) {
  const row = await get(db, 'SELECT input_json FROM commercial_assessments WHERE id = ?', [assessmentId]);
  let input = {};
  try {
    input = JSON.parse(row?.input_json || '{}');
  } catch {
    input = {};
  }
  const software = Array.isArray(input.existing_software) ? input.existing_software.join(', ') : '';
  return {
    goal: input.goal || '',
    company_size: input.company_size || '',
    region: input.region || '',
    industry: input.industry || '',
    existing_software: software,
    budget: input.budget || '',
  };
}

function pageModelFromAssessment(req, assessment, extra = {}) {
  return {
    idempotencyKey: extra.idempotencyKey || idempotencyKey(req),
    values: extra.values || valuesFromInput(assessment.input),
    report: assessment.report,
    assessmentId: assessment.id,
    orgId: assessment.org_id,
    versions: assessment.versions || [],
    shownVersion: assessment.shown_version,
    currentVersion: assessment.version,
    checkout: extra.checkout || null,
    errors: extra.errors || {},
    pageError: extra.pageError || '',
    saved: extra.saved || [],
    orgs: extra.orgs || [],
  };
}

function requirePageUser(req, res, next) {
  if (req.user && req.user.id) return next();
  if (req.session && req.session.userId) {
    const { getDatabase } = require('../database');
    return getDatabase()
      .then((database) => database.getUserById(req.session.userId))
      .then((user) => {
        if (!user) return res.redirect('/login');
        req.user = user;
        return next();
      })
      .catch(() => res.redirect('/login'));
  }
  return res.redirect('/login');
}

function registerAssessmentPages(app, deps) {
  const pageAuth = deps.requirePageAuth || requirePageUser;

  app.get('/assessments', (req, res, next) => {
    if (!commercialAssessmentsEnabled()) return res.status(404).type('text/plain').send('Not found');
    return next();
  }, pageAuth, async (req, res) => {
    try {
      const db = await databaseFor(deps);
      const intake = await intakeContext(db, req.user.id);
      return renderAssessment(req, res, { idempotencyKey: idempotencyKey(req), values: {}, ...intake });
    } catch (err) {
      return renderAssessment(req, res.status(err.status || 500), {
        idempotencyKey: idempotencyKey(req),
        pageError: 'Saved assessments could not be listed.',
      });
    }
  });

  app.post('/assessments', (req, res, next) => {
    if (!commercialAssessmentsEnabled()) return res.status(404).type('text/plain').send('Not found');
    return next();
  }, pageAuth, async (req, res) => {
    const csrf = deps.requireCsrf || require('../middleware/csrf').requireCsrfToken;
    csrf(req, res, async () => {
      try {
        const db = await databaseFor(deps);
        const orgId = await orgForNewAssessment(db, req.user.id, req.body?.org_id);
        const result = await createAssessment(db, {
          userId: req.user.id,
          orgId,
          idempotencyKey: idempotencyKey(req),
          input: assessmentInput(req.body),
        });
        if (req.session) req.session.assessmentKey = crypto.randomBytes(16).toString('hex');
        return res.redirect(`/assessments/${result.id}`);
      } catch (err) {
        const errors = {};
        if (err.code === 'invalid_goal') errors.goal = err.message;
        if (err.code === 'org_required' || err.code === 'wrong_org') errors.org = 'Choose an organization';
        const status = errors.goal || errors.org ? 200 : (err.status || 500);
        let intake = { saved: [], orgs: [] };
        try {
          intake = await intakeContext(await databaseFor(deps), req.user.id);
        } catch {
          intake = { saved: [], orgs: [] };
        }
        return renderAssessment(req, res.status(status), {
          idempotencyKey: idempotencyKey(req),
          values: pageValues(req.body),
          errors,
          pageError: errors.goal || errors.org ? '' : 'The assessment could not be created.',
          ...intake,
        });
      }
    });
  });

  app.get('/assessments/:id', (req, res, next) => {
    if (!commercialAssessmentsEnabled()) return res.status(404).type('text/plain').send('Not found');
    return next();
  }, pageAuth, async (req, res) => {
    try {
      const db = await databaseFor(deps);
      const assessment = await readAssessment(db, {
        userId: req.user.id,
        assessmentId: Number(req.params.id),
        version: req.query.version,
      });
      const intake = await intakeContext(db, req.user.id);
      return renderAssessment(req, res, pageModelFromAssessment(req, assessment, intake));
    } catch (err) {
      if (err.status === 404) return res.status(404).type('text/plain').send('Not found');
      return renderAssessment(req, res.status(err.status || 500), {
        idempotencyKey: idempotencyKey(req),
        pageError: 'The assessment could not be opened.',
      });
    }
  });

  app.post('/assessments/:id/revise', (req, res, next) => {
    if (!commercialAssessmentsEnabled()) return res.status(404).type('text/plain').send('Not found');
    return next();
  }, pageAuth, async (req, res) => {
    const csrf = deps.requireCsrf || require('../middleware/csrf').requireCsrfToken;
    csrf(req, res, async () => {
      try {
        const db = await databaseFor(deps);
        const assessment = await reviseAssessment(db, {
          userId: req.user.id,
          assessmentId: Number(req.params.id),
          idempotencyKey: idempotencyKey(req),
          input: assessmentInput(req.body),
        });
        if (req.session) req.session.assessmentKey = crypto.randomBytes(16).toString('hex');
        return res.redirect(`/assessments/${assessment.id}`);
      } catch (err) {
        if (err.status === 404) return res.status(404).type('text/plain').send('Not found');
        const errors = {};
        if (err.code === 'invalid_goal') errors.goal = err.message;
        const status = errors.goal ? 200 : (err.status || 500);
        return renderAssessment(req, res.status(status), {
          idempotencyKey: idempotencyKey(req),
          values: pageValues(req.body),
          errors,
          assessmentId: req.params.id,
          pageError: errors.goal ? '' : 'The assessment could not be updated.',
        });
      }
    });
  });

  app.post('/assessments/:id/checkout', (req, res, next) => {
    if (!commercialAssessmentsEnabled()) return res.status(404).type('text/plain').send('Not found');
    return next();
  }, pageAuth, async (req, res) => {
    const csrf = deps.requireCsrf || require('../middleware/csrf').requireCsrfToken;
    csrf(req, res, async () => {
      try {
        const db = await databaseFor(deps);
        const assessment = await readAssessment(db, {
          userId: req.user.id,
          assessmentId: Number(req.params.id),
        });
        const checkout = await createCheckoutIntent(db, {
          userId: req.user.id,
          orgId: assessment.org_id,
          assessmentId: assessment.id,
        });
        return renderAssessment(req, res, pageModelFromAssessment(req, assessment, { checkout }));
      } catch (err) {
        return renderAssessment(req, res.status(err.status || 500), {
          idempotencyKey: idempotencyKey(req),
          pageError: 'The full report was not unlocked.',
        });
      }
    });
  });
}

module.exports = {
  registerCommercialWebhook,
  registerCommercialApi,
};
