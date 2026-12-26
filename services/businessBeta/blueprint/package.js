'use strict';

// Which Blueprint version may be downloaded, and the files built from it.
// The founder may download only the version bound to a prepared, uncertain or confirmed delivery: that is, the exact approved
// version for the exact recipient. The customer may download only a delivery the founder recorded as sent.
// Every download checks the stored content against the hash recorded at approval, so a changed version is never served.
const { get } = require('../db');
const { toText, sha, isBlueprint } = require('./document');
const { renderPdf } = require('./pdf');
const { renderToolkit } = require('./toolkit');

async function versionFor(db, requestId, states) {
  const delivery = await get(db, `SELECT * FROM business_beta_deliveries WHERE request_id = ? AND state IN (${states.map(() => '?').join(',')}) ORDER BY id DESC LIMIT 1`, [requestId, ...states]);
  if (!delivery) return null;
  const version = await get(db, 'SELECT * FROM business_beta_versions WHERE request_id = ? AND version = ?', [requestId, delivery.version]);
  if (!version || version.sha256 !== delivery.sha256 || sha(version.content_json) !== version.sha256) return null;
  const draft = JSON.parse(version.content_json);
  if (!isBlueprint(draft)) return null;
  const request = await get(db, 'SELECT reference, intake_json FROM business_beta_requests WHERE id = ?', [requestId]);
  const intake = JSON.parse(request.intake_json || '{}');
  return { draft, reference: request.reference, version: version.version, company: intake.company_name || '', created: new Date(version.created_at), delivery };
}

const approvedVersion = (db, requestId) => versionFor(db, requestId, ['prepared', 'uncertain', 'confirmed']);
const deliveredVersion = (db, requestId) => versionFor(db, requestId, ['confirmed']);

// The files carry the date the version was saved, so every download is the same file as the emailed one.
function build(pack, kind) {
  const meta = { reference: pack.reference, version: pack.version, company: pack.company, created: pack.created };
  if (kind === 'pdf') return { filename: `Influzer-AI-Business-Blueprint-${pack.reference}-v${pack.version}.pdf`, type: 'application/pdf', body: renderPdf(toText(pack.draft, meta), { reference: pack.reference, created: pack.created }) };
  return { filename: `Influzer-Blueprint-toolkit-${pack.reference}-v${pack.version}.zip`, type: 'application/zip', body: renderToolkit(pack.draft, meta) };
}

module.exports = { approvedVersion, deliveredVersion, build };
