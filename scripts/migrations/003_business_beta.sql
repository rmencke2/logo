-- Public business-assessment beta: requests, private versions, approvals, a delivery log, and plain counts.
-- Separate from commercial_* tables. Nothing here grants an entitlement or touches checkout.
-- Rollback: stop the routes (BUSINESS_BETA off), export what must be kept, then DROP the business_beta_* tables.

CREATE TABLE IF NOT EXISTS business_beta_migrations (
  id TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS business_beta_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- One row per stored request. `reference` is random and shown only to the operator. Public pages never show it.
CREATE TABLE IF NOT EXISTS business_beta_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL UNIQUE,
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('received', 'accepted', 'held', 'declined', 'approved', 'delivered', 'closed')),
  intake_json TEXT NOT NULL,
  email TEXT NOT NULL,
  followup_ok INTEGER NOT NULL DEFAULT 0 CHECK (followup_ok IN (0, 1)),
  screening_note TEXT,
  screened_at TEXT,
  concerns_json TEXT NOT NULL DEFAULT '[]',
  approved_version INTEGER,
  approved_sha256 TEXT,
  approved_recipient TEXT,
  approved_at TEXT,
  approved_by TEXT
);
CREATE INDEX IF NOT EXISTS business_beta_requests_status ON business_beta_requests (status);

-- Every saved draft. Version 1 is the sheet Influzer builds from the intake. Later versions are written by the founder.
-- Nothing is ever overwritten, so the product's part and the founder's changes stay measurable.
CREATE TABLE IF NOT EXISTS business_beta_versions (
  request_id INTEGER NOT NULL REFERENCES business_beta_requests (id),
  version INTEGER NOT NULL,
  provenance TEXT NOT NULL CHECK (provenance IN ('influzer_intake_sheet', 'founder')),
  author TEXT NOT NULL,
  content_json TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (request_id, version)
);

-- The delivery log. At most one delivery per request may be prepared, uncertain or confirmed at a time,
-- so a repeated click or a second process cannot release twice. Only a reconciled `not_sent` frees the request again.
CREATE TABLE IF NOT EXISTS business_beta_deliveries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id INTEGER NOT NULL REFERENCES business_beta_requests (id),
  version INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  recipient TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('prepared', 'confirmed', 'uncertain', 'not_sent')),
  prepared_at TEXT NOT NULL,
  resolved_at TEXT,
  note TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS business_beta_one_live_delivery
  ON business_beta_deliveries (request_id) WHERE state IN ('prepared', 'confirmed', 'uncertain');

-- What happened, for the founder's own record: screening, edits, approvals, deliveries, feedback, effort.
CREATE TABLE IF NOT EXISTS business_beta_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id INTEGER REFERENCES business_beta_requests (id),
  type TEXT NOT NULL,
  at TEXT NOT NULL,
  detail_json TEXT NOT NULL DEFAULT '{}'
);

-- Plain daily counts. No visitor identifiers.
CREATE TABLE IF NOT EXISTS business_beta_counts (
  day TEXT NOT NULL,
  name TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, name)
);
