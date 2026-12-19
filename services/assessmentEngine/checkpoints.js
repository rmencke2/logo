'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function hash(value) {
  return crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

function fileFor(dir, stage) {
  return path.join(dir, `${stage}.json`);
}

function writeCheckpoint(dir, record) {
  fs.mkdirSync(dir, { recursive: true });
  const body = {
    assessment_id: record.assessment_id,
    stage: record.stage,
    input_hash: record.input_hash,
    prompt_version: record.prompt_version || null,
    model: record.model || null,
    evidence_version: record.evidence_version || null,
    output: record.output,
    validation_status: record.validation_status,
    cost_usd: record.cost_usd == null ? null : record.cost_usd,
    latency_ms: record.latency_ms == null ? null : record.latency_ms,
    dependency_ids: record.dependency_ids || [],
  };
  fs.writeFileSync(fileFor(dir, record.stage), `${JSON.stringify(body, null, 2)}\n`);
  return body;
}

function readCheckpoint(dir, stage) {
  try {
    return JSON.parse(fs.readFileSync(fileFor(dir, stage), 'utf8'));
  } catch {
    return null;
  }
}

function reusable(record, expected) {
  if (!record || record.validation_status !== 'passed') return { ok: false, reason: 'missing_or_failed' };
  if (expected.assessment_id && record.assessment_id !== expected.assessment_id) return { ok: false, reason: 'assessment_mismatch' };
  if (expected.input_hash && record.input_hash !== expected.input_hash) return { ok: false, reason: 'stale_input' };
  if (expected.evidence_version && record.evidence_version !== expected.evidence_version) return { ok: false, reason: 'stale_evidence' };
  if (expected.dependency_ids && record.dependency_ids.join('|') !== expected.dependency_ids.join('|')) return { ok: false, reason: 'stale_dependencies' };
  return { ok: true, record };
}

module.exports = { hash, writeCheckpoint, readCheckpoint, reusable };
