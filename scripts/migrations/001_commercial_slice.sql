-- Commercial slice. Applied only by tests or when COMMERCIAL_ASSESSMENTS is on.
-- Not run from server boot while the flag is off, so a deploy does not alter production data.

CREATE TABLE IF NOT EXISTS commercial_schema_migrations (
  id TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS commercial_providers (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  website TEXT,
  commercial_status TEXT NOT NULL,
  verification_status TEXT NOT NULL,
  protocol TEXT NOT NULL DEFAULT 'mcp',
  region TEXT,
  synthetic INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS commercial_capabilities (
  slug TEXT PRIMARY KEY,
  provider_slug TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  source_type TEXT NOT NULL,
  FOREIGN KEY (provider_slug) REFERENCES commercial_providers(slug)
);

CREATE TABLE IF NOT EXISTS commercial_evidence (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_type TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  source_url TEXT,
  observed_at TEXT,
  source_type TEXT NOT NULL,
  confidence TEXT NOT NULL,
  excerpt_hash TEXT,
  synthetic INTEGER NOT NULL DEFAULT 0,
  UNIQUE (subject_type, subject_id, source_type, source_url)
);

CREATE TABLE IF NOT EXISTS commercial_use_cases (
  slug TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  problem TEXT NOT NULL,
  source_type TEXT NOT NULL,
  synthetic INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS commercial_use_case_links (
  use_case_slug TEXT NOT NULL,
  provider_slug TEXT NOT NULL,
  importance TEXT NOT NULL,
  PRIMARY KEY (use_case_slug, provider_slug),
  FOREIGN KEY (use_case_slug) REFERENCES commercial_use_cases(slug),
  FOREIGN KEY (provider_slug) REFERENCES commercial_providers(slug)
);

CREATE TABLE IF NOT EXISTS commercial_compatibility (
  provider_slug TEXT NOT NULL,
  client TEXT NOT NULL,
  check_type TEXT NOT NULL,
  status TEXT NOT NULL,
  PRIMARY KEY (provider_slug, client, check_type),
  FOREIGN KEY (provider_slug) REFERENCES commercial_providers(slug)
);

CREATE TABLE IF NOT EXISTS commercial_pricing_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider_slug TEXT NOT NULL,
  currency TEXT,
  unit TEXT,
  amount_min INTEGER,
  amount_max INTEGER,
  source_url TEXT,
  observed_at TEXT,
  FOREIGN KEY (provider_slug) REFERENCES commercial_providers(slug)
);

CREATE TABLE IF NOT EXISTS commercial_orgs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS commercial_memberships (
  org_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  role TEXT NOT NULL,
  PRIMARY KEY (org_id, user_id),
  FOREIGN KEY (org_id) REFERENCES commercial_orgs(id)
);

CREATE TABLE IF NOT EXISTS commercial_assessments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  org_id INTEGER NOT NULL,
  created_by INTEGER NOT NULL,
  idempotency_key TEXT NOT NULL,
  input_json TEXT NOT NULL,
  status TEXT NOT NULL,
  version INTEGER NOT NULL,
  error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (org_id, idempotency_key),
  FOREIGN KEY (org_id) REFERENCES commercial_orgs(id)
);

CREATE TABLE IF NOT EXISTS commercial_reports (
  assessment_id INTEGER PRIMARY KEY,
  schema_version INTEGER NOT NULL,
  preview_json TEXT NOT NULL,
  full_json TEXT NOT NULL,
  generated_at TEXT NOT NULL,
  FOREIGN KEY (assessment_id) REFERENCES commercial_assessments(id)
);

CREATE TABLE IF NOT EXISTS commercial_checkout_intents (
  id TEXT PRIMARY KEY,
  org_id INTEGER NOT NULL,
  assessment_id INTEGER,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (org_id) REFERENCES commercial_orgs(id)
);

CREATE TABLE IF NOT EXISTS commercial_entitlements (
  org_id INTEGER NOT NULL,
  feature TEXT NOT NULL,
  expires_at TEXT,
  source_event_id TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (org_id, feature),
  FOREIGN KEY (org_id) REFERENCES commercial_orgs(id)
);

CREATE TABLE IF NOT EXISTS commercial_payment_events (
  external_event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  outcome TEXT NOT NULL,
  processed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS commercial_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL,
  org_id INTEGER,
  actor_id INTEGER,
  dedupe_key TEXT NOT NULL UNIQUE,
  properties_json TEXT NOT NULL,
  occurred_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_commercial_capabilities_provider
  ON commercial_capabilities(provider_slug);
CREATE INDEX IF NOT EXISTS idx_commercial_evidence_subject
  ON commercial_evidence(subject_type, subject_id);
CREATE INDEX IF NOT EXISTS idx_commercial_assessments_org
  ON commercial_assessments(org_id);
