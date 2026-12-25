'use strict';

// Whether AI writes Blueprints here, and whether they are delivered without a person. Settings are explained in aiDraft.js.
// Kept apart from it so that pages and the request store can ask without loading any code that calls a model.
const { enabled: flag } = require('./offer');

const MODEL = 'gpt-5.4-mini-2026-03-17';
const MODELS = Object.freeze([MODEL, 'gpt-6.2-sol']); // the second has no dated version, so the provider may change it
const NOTICE = 'openai-1';
const AUTO_NOTICE = 'openai-auto-1';

const apiKey = (env) => String(env.OPENAI_API_KEY || env.ASSESSMENT_MODEL_API_KEY || '').trim();
const modelOf = (env) => MODELS.find((id) => id === String(env.BUSINESS_BLUEPRINT_AI || '').trim()) || null;
const enabled = (env = process.env) => modelOf(env) !== null && env.ASSESSMENT_ALLOW_MODEL_SPEND === '1' && Boolean(apiKey(env));
const automatic = (env = process.env) => enabled(env) && flag('BUSINESS_BLUEPRINT_AUTO', env);
// The notice the page shows now, and which orders each one covers.
const noticeFor = (env = process.env) => (automatic(env) ? AUTO_NOTICE : enabled(env) ? NOTICE : '');
const soldAsAutomatic = (intake) => Boolean(intake) && intake.ai_notice === AUTO_NOTICE;

module.exports = { MODEL, MODELS, NOTICE, AUTO_NOTICE, apiKey, modelOf, enabled, automatic, noticeFor, soldAsAutomatic };
