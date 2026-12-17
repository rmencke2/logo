'use strict';

const { run } = require('./commercialDb');

function nowIso() {
  return new Date().toISOString();
}

async function recordEvent(db, { type, orgId, actorId, dedupeKey, properties }) {
  const json = JSON.stringify(properties || {});
  if (json.length > 500) throw new Error('event properties are too large');
  await run(
    db,
    `INSERT INTO commercial_events (event_type, org_id, actor_id, dedupe_key, properties_json, occurred_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(dedupe_key) DO NOTHING`,
    [type, orgId == null ? null : orgId, actorId == null ? null : actorId, dedupeKey, json, nowIso()],
  );
}

module.exports = { recordEvent };
