'use strict';

const { run, get, all } = require('./commercialDb');
const { loadRankRows } = require('./commercialCatalog');
const { rankMatches } = require('./commercialRank');
const { recordEvent } = require('./commercialEvents');

const SIZE_BANDS = new Set(['1-9', '10-49', '50-199', '200-500', '500+']);
const SCHEMA_VERSION = 1;
const PREVIEW_LIMIT = 3;
const FULL_LIMIT = 10;

function nowIso() {
  return new Date().toISOString();
}

function fail(status, code, message) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
}

function validateInput(input) {
  const goal = String(input?.goal || '').trim();
  if (!goal || goal.length > 500) throw fail(400, 'invalid_goal', 'Goal is required and must be at most 500 characters');
  const industry = optionalText(input?.industry, 120);
  const region = optionalText(input?.region, 40);
  const budget = optionalText(input?.budget, 120);
  let companySize = null;
  if (input?.company_size != null && input.company_size !== '') {
    companySize = String(input.company_size);
    if (!SIZE_BANDS.has(companySize)) throw fail(400, 'invalid_company_size', 'Unknown company size band');
  }
  const software = Array.isArray(input?.existing_software) ? input.existing_software : [];
  if (software.length > 20) throw fail(400, 'invalid_software', 'Too many existing software entries');
  const existingSoftware = software.map((item) => optionalText(item, 80)).filter(Boolean);
  const protocols = Array.isArray(input?.constraints?.protocols)
    ? input.constraints.protocols.map((item) => String(item).toLowerCase()).slice(0, 8)
    : [];
  return {
    goal,
    industry,
    region,
    budget,
    company_size: companySize,
    existing_software: existingSoftware,
    constraints: {
      region: region || null,
      protocols,
      commercial_only: input?.constraints?.commercial_only !== false,
    },
  };
}

function optionalText(value, max) {
  const text = String(value || '').trim();
  if (!text) return '';
  if (text.length > max) throw fail(400, 'invalid_field', 'A field is too long');
  return text;
}

async function createOrg(db, { name, type = 'business', userId, role = 'owner' }) {
  const created = await run(
    db,
    `INSERT INTO commercial_orgs (name, type, created_at) VALUES (?, ?, ?)`,
    [String(name || 'Workspace').slice(0, 120), type, nowIso()],
  );
  await run(
    db,
    `INSERT INTO commercial_memberships (org_id, user_id, role) VALUES (?, ?, ?)`,
    [created.lastID, userId, role],
  );
  return created.lastID;
}

async function membership(db, orgId, userId) {
  return get(
    db,
    `SELECT org_id, user_id, role FROM commercial_memberships WHERE org_id = ? AND user_id = ?`,
    [orgId, userId],
  );
}

async function orgsForUser(db, userId) {
  return all(
    db,
    `SELECT m.org_id, m.role, o.name
     FROM commercial_memberships m
     JOIN commercial_orgs o ON o.id = m.org_id
     WHERE m.user_id = ?
     ORDER BY o.name COLLATE NOCASE, m.org_id`,
    [userId],
  );
}

async function listAssessments(db, userId) {
  const rows = await all(
    db,
    `SELECT a.id, a.org_id, o.name AS org_name, a.input_json, a.version, a.updated_at
     FROM commercial_assessments a
     JOIN commercial_memberships m ON m.org_id = a.org_id
     JOIN commercial_orgs o ON o.id = a.org_id
     WHERE m.user_id = ? AND a.status = 'ready'
     ORDER BY a.updated_at DESC, a.id DESC
     LIMIT 20`,
    [userId],
  );
  return rows.map((row) => {
    let goal = '';
    try {
      goal = JSON.parse(row.input_json).goal || '';
    } catch {
      goal = '';
    }
    return {
      id: row.id,
      org_id: row.org_id,
      org_name: row.org_name,
      goal,
      version: row.version,
      updated_at: row.updated_at,
    };
  });
}

async function orgForNewAssessment(db, userId, requestedRaw) {
  const orgs = await orgsForUser(db, userId);
  const requested = String(requestedRaw ?? '').trim();
  if (orgs.length > 1) {
    if (!requested) throw fail(400, 'org_required', 'Choose an organization');
    return resolveOrg(db, userId, requested);
  }
  if (orgs.length === 1) {
    if (requested && Number(requested) !== Number(orgs[0].org_id)) {
      throw fail(403, 'wrong_org', 'Choose an organization');
    }
    return orgs[0].org_id;
  }
  if (requested) throw fail(403, 'wrong_org', 'Choose an organization');
  return createOrg(db, { name: 'Workspace', userId, role: 'owner' });
}

async function ensurePersonalOrg(db, userId) {
  const memberships = await orgsForUser(db, userId);
  if (memberships.length === 1) return memberships[0].org_id;
  if (memberships.length > 1) return null;
  return createOrg(db, { name: 'Workspace', userId, role: 'owner' });
}

async function resolveOrg(db, userId, requestedOrgId) {
  const memberships = await orgsForUser(db, userId);
  if (!memberships.length) throw fail(403, 'no_org', 'No organization for this account');
  if (requestedOrgId == null) {
    if (memberships.length !== 1) throw fail(400, 'org_required', 'Choose an organization');
    return memberships[0].org_id;
  }
  const orgId = Number(requestedOrgId);
  if (!memberships.some((row) => row.org_id === orgId)) throw fail(403, 'wrong_org', 'Not a member of that organization');
  return orgId;
}

function summaryFor(total, shown) {
  if (!total) return 'No catalog match for the stated goal.';
  const tail = 'Unmatched prices and compatibility stay unknown or vendor-claimed.';
  if (shown < total) {
    return `Showing ${shown} of ${total} catalog matches. The full report includes the rest. ${tail}`;
  }
  const noun = total === 1 ? 'match' : 'matches';
  return `Ranked ${total} catalog ${noun} for the stated goal. ${tail}`;
}

function nextStepsFor(matches, total) {
  const shown = Array.isArray(matches) ? matches : [];
  if (!total) {
    return ['Change the goal and run the preview again. No provider was added to fill the empty list.'];
  }
  const steps = [];
  const hasEvidence = shown.some((match) => Array.isArray(match.evidence) && match.evidence.some((item) => item && item.url));
  if (hasEvidence) steps.push('Read each evidence link before treating that match as a fit.');
  if (shown.some((match) => match.pricing_status !== 'known')) {
    steps.push('An unknown price means the ranking score is not a cost comparison.');
  }
  if (shown.some((match) => match.compatibility_status === 'vendor_claimed')) {
    steps.push('Vendor-claimed compatibility is not a verified pass.');
  }
  if (shown.length < total) {
    const rest = total - shown.length;
    const noun = rest === 1 ? 'match' : 'matches';
    steps.push(`The full report includes the other ${rest} catalog ${noun} from this same ranking.`);
  }
  return steps;
}

function buildReport(input, ranked) {
  const limitations = [
    ...ranked.limitations,
    'Scores are ranking signals, not probabilities or ROI.',
    'Report text is deterministic catalog matching. No model was called.',
  ];
  const summary = summaryFor(ranked.matches.length, ranked.matches.length);
  const software = Array.isArray(input.existing_software) ? input.existing_software.filter(Boolean) : [];
  const assumptions = [
    input.company_size ? `Company size was given as ${input.company_size} and was not verified.` : 'Company size was not provided.',
    input.region ? `Region constraint ${input.region} excludes only providers with a conflicting stored region.` : 'No region was provided.',
    input.industry ? `Industry was given as ${input.industry} and was not verified.` : 'Industry was not provided.',
    software.length
      ? `Existing software was given as ${software.join('; ')} and was not checked for compatibility.`
      : 'Existing software was not provided.',
    input.budget
      ? `Budget was given as ${input.budget} and was not used to rank or price matches.`
      : 'Budget was not provided.',
  ];
  const sources = [];
  for (const match of ranked.matches) {
    for (const evidence of match.evidence) sources.push(evidence.url);
  }
  return {
    summary,
    assumptions,
    limitations: [...new Set(limitations)],
    sources: [...new Set(sources)],
    recommendations: ranked.matches,
  };
}

async function writeReport(db, assessmentId, input) {
  const rows = await loadRankRows(db);
  const ranked = rankMatches(rows, input.goal, input.constraints, FULL_LIMIT);
  const report = buildReport(input, ranked);
  const total = report.recommendations.length;
  const preview = {
    kind: 'preview',
    summary: summaryFor(total, Math.min(PREVIEW_LIMIT, total)),
    limitations: report.limitations,
    assumptions: report.assumptions,
    recommendations: report.recommendations.slice(0, PREVIEW_LIMIT),
    weights: ranked.weights,
  };
  preview.next_steps = nextStepsFor(preview.recommendations, total);
  const full = {
    kind: 'full',
    summary: report.summary,
    limitations: report.limitations,
    assumptions: report.assumptions,
    sources: report.sources,
    recommendations: report.recommendations,
    weights: ranked.weights,
  };
  full.next_steps = nextStepsFor(full.recommendations, total);
  const at = nowIso();
  await run(
    db,
    `INSERT INTO commercial_reports (assessment_id, schema_version, preview_json, full_json, generated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(assessment_id) DO UPDATE SET
       schema_version = excluded.schema_version,
       preview_json = excluded.preview_json,
       full_json = excluded.full_json,
       generated_at = excluded.generated_at`,
    [assessmentId, SCHEMA_VERSION, JSON.stringify(preview), JSON.stringify(full), at],
  );
  return { preview, full };
}

async function createAssessment(db, { userId, orgId, idempotencyKey, input }) {
  const key = String(idempotencyKey || '').trim();
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(key)) {
    throw fail(400, 'invalid_idempotency_key', 'Idempotency-Key must be 8 to 80 letters, numbers, _ or -');
  }
  const clean = validateInput(input);
  const org = await resolveOrg(db, userId, orgId);
  const existing = await get(
    db,
    `SELECT * FROM commercial_assessments WHERE org_id = ? AND idempotency_key = ?`,
    [org, key],
  );
  if (existing && existing.status === 'ready') {
    return readAssessment(db, { userId, assessmentId: existing.id });
  }

  await recordEvent(db, {
    type: 'assessment_started',
    orgId: org,
    actorId: userId,
    dedupeKey: `assessment_started:${org}:${key}`,
    properties: { match_count: null },
  });

  let assessmentId = existing ? existing.id : null;
  const stamp = nowIso();
  if (!existing) {
    const inserted = await run(
      db,
      `INSERT INTO commercial_assessments
        (org_id, created_by, idempotency_key, input_json, status, version, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'running', 1, ?, ?)`,
      [org, userId, key, JSON.stringify(clean), stamp, stamp],
    );
    assessmentId = inserted.lastID;
  } else {
    await run(
      db,
      `UPDATE commercial_assessments
       SET status = 'running', version = version + 1, error = NULL, input_json = ?, updated_at = ?
       WHERE id = ?`,
      [JSON.stringify(clean), stamp, assessmentId],
    );
  }

  try {
    const written = await writeReport(db, assessmentId, clean);
    await run(
      db,
      `UPDATE commercial_assessments SET status = 'ready', error = NULL, updated_at = ? WHERE id = ?`,
      [nowIso(), assessmentId],
    );
    await recordEvent(db, {
      type: 'assessment_completed',
      orgId: org,
      actorId: userId,
      dedupeKey: `assessment_completed:${assessmentId}`,
      properties: { match_count: written.full.recommendations.length },
    });
  } catch (err) {
    await run(
      db,
      `UPDATE commercial_assessments SET status = 'failed', error = ?, updated_at = ? WHERE id = ?`,
      ['generation_failed', nowIso(), assessmentId],
    );
    throw err;
  }

  return readAssessment(db, { userId, assessmentId });
}

async function hasReportEntitlement(db, orgId) {
  const row = await get(
    db,
    `SELECT feature, expires_at FROM commercial_entitlements WHERE org_id = ? AND feature = 'assessment_report'`,
    [orgId],
  );
  if (!row) return false;
  if (row.expires_at && row.expires_at < nowIso()) return false;
  return true;
}

function reportForEntitlement(reportRow, entitled) {
  if (!reportRow) return null;
  const preview = JSON.parse(reportRow.preview_json);
  const full = JSON.parse(reportRow.full_json);
  return entitled ? full : preview;
}

function versionSummary(version, inputJson) {
  let goal = '';
  try {
    goal = JSON.parse(inputJson).goal || '';
  } catch {
    goal = '';
  }
  return { version, goal };
}

async function listVersionSummaries(db, assessmentId, current) {
  const rows = await all(
    db,
    `SELECT version, input_json FROM commercial_assessment_versions
     WHERE assessment_id = ? ORDER BY version`,
    [assessmentId],
  );
  return [
    ...rows.map((row) => versionSummary(row.version, row.input_json)),
    versionSummary(current.version, current.input_json),
  ];
}

async function readAssessment(db, { userId, assessmentId, version }) {
  const row = await get(db, `SELECT * FROM commercial_assessments WHERE id = ?`, [assessmentId]);
  if (!row) throw fail(404, 'not_found', 'Assessment not found');
  const member = await membership(db, row.org_id, userId);
  if (!member) throw fail(404, 'not_found', 'Assessment not found');
  const requested = version == null || version === '' ? null : Number(version);
  if (requested != null && (!Number.isInteger(requested) || requested < 1)) {
    throw fail(404, 'not_found', 'Assessment not found');
  }

  let source = null;
  let inputJson = row.input_json;
  let shownVersion = row.version;
  if (requested == null || requested === row.version) {
    source = await get(db, `SELECT * FROM commercial_reports WHERE assessment_id = ?`, [row.id]);
  } else {
    source = await get(
      db,
      `SELECT preview_json, full_json, input_json FROM commercial_assessment_versions
       WHERE assessment_id = ? AND version = ?`,
      [row.id, requested],
    );
    if (!source) throw fail(404, 'not_found', 'Assessment not found');
    inputJson = source.input_json;
    shownVersion = requested;
  }

  const entitled = await hasReportEntitlement(db, row.org_id);
  const report = reportForEntitlement(source, entitled);
  let input = {};
  try {
    input = JSON.parse(inputJson || '{}');
  } catch {
    input = {};
  }
  await recordEvent(db, {
    type: entitled ? 'report_unlocked' : 'preview_viewed',
    orgId: row.org_id,
    actorId: userId,
    dedupeKey: `${entitled ? 'report_unlocked' : 'preview_viewed'}:${row.id}:${shownVersion}:${userId}`,
    properties: { assessment_id: row.id },
  });
  return {
    id: row.id,
    org_id: row.org_id,
    status: row.status,
    version: row.version,
    shown_version: shownVersion,
    input,
    versions: await listVersionSummaries(db, row.id, row),
    entitled,
    report,
  };
}

async function reviseAssessment(db, { userId, assessmentId, idempotencyKey, input }) {
  const key = String(idempotencyKey || '').trim();
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(key)) {
    throw fail(400, 'invalid_idempotency_key', 'Idempotency-Key must be 8 to 80 letters, numbers, _ or -');
  }
  const clean = validateInput(input);
  const row = await get(db, `SELECT * FROM commercial_assessments WHERE id = ?`, [assessmentId]);
  if (!row || row.status !== 'ready') throw fail(404, 'not_found', 'Assessment not found');
  const member = await membership(db, row.org_id, userId);
  if (!member) throw fail(404, 'not_found', 'Assessment not found');
  if (row.idempotency_key === key) return readAssessment(db, { userId, assessmentId });
  const archived = await get(
    db,
    `SELECT version FROM commercial_assessment_versions WHERE assessment_id = ? AND idempotency_key = ?`,
    [row.id, key],
  );
  if (archived) return readAssessment(db, { userId, assessmentId, version: archived.version });
  if (row.input_json === JSON.stringify(clean)) return readAssessment(db, { userId, assessmentId });

  const reportRow = await get(db, `SELECT * FROM commercial_reports WHERE assessment_id = ?`, [row.id]);
  if (!reportRow) throw fail(404, 'not_found', 'Assessment not found');
  await run(db, 'BEGIN');
  try {
    await run(
      db,
      `INSERT INTO commercial_assessment_versions
        (assessment_id, version, idempotency_key, input_json, preview_json, full_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [row.id, row.version, row.idempotency_key, row.input_json, reportRow.preview_json, reportRow.full_json, row.updated_at],
    );
    const nextVersion = row.version + 1;
    await run(
      db,
      `UPDATE commercial_assessments
       SET idempotency_key = ?, input_json = ?, status = 'running', version = ?, error = NULL, updated_at = ?
       WHERE id = ?`,
      [key, JSON.stringify(clean), nextVersion, nowIso(), row.id],
    );
    const written = await writeReport(db, row.id, clean);
    await run(
      db,
      `UPDATE commercial_assessments SET status = 'ready', error = NULL, updated_at = ? WHERE id = ?`,
      [nowIso(), row.id],
    );
    await run(db, 'COMMIT');
    await recordEvent(db, {
      type: 'assessment_revised',
      orgId: row.org_id,
      actorId: userId,
      dedupeKey: `assessment_revised:${row.id}:${nextVersion}`,
      properties: { match_count: written.full.recommendations.length },
    });
  } catch (err) {
    await run(db, 'ROLLBACK');
    throw err;
  }
  return readAssessment(db, { userId, assessmentId: row.id });
}

module.exports = {
  SIZE_BANDS,
  PREVIEW_LIMIT,
  summaryFor,
  nextStepsFor,
  createOrg,
  ensurePersonalOrg,
  orgForNewAssessment,
  orgsForUser,
  listAssessments,
  membership,
  createAssessment,
  reviseAssessment,
  readAssessment,
  hasReportEntitlement,
  validateInput,
};
