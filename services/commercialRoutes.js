'use strict';

const express = require('express');
const { commercialAssessmentsEnabled } = require('./commercialFlags');
const { applyWebhookEvent, createCheckoutIntent } = require('./commercialBilling');
const { createAssessment, readAssessment } = require('./commercialAssessment');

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
}

module.exports = {
  registerCommercialWebhook,
  registerCommercialApi,
};
