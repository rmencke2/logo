-- Mirror of the Official MCP Registry. Lives in its own SQLite file (data/mcp_intel.db),
-- never in the accounts database. Everything here can be rebuilt by a backfill.

CREATE TABLE IF NOT EXISTS schema_migrations (
  id TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS registry_servers (
  registry_name TEXT PRIMARY KEY,
  registry_version TEXT,
  registry_status TEXT NOT NULL CHECK (registry_status IN ('active', 'deprecated', 'deleted')),
  registry_updated_at TEXT,
  registry_published_at TEXT,
  title TEXT,
  description TEXT,
  website_url TEXT,
  repository_url TEXT,
  namespace_type TEXT NOT NULL,
  publisher_proof TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  payload_gz BLOB NOT NULL,
  first_seen_at TEXT NOT NULL,
  last_synced_at TEXT NOT NULL,
  last_changed_at TEXT NOT NULL,
  -- Set when a complete backfill no longer lists the server. The registry did not say "deleted".
  missing_since TEXT,
  -- 1 until the enrichment worker has seen this version of the payload.
  needs_enrichment INTEGER NOT NULL DEFAULT 1,
  matched_slug TEXT,
  match_method TEXT
);
CREATE INDEX IF NOT EXISTS idx_registry_servers_synced ON registry_servers (last_synced_at);
CREATE INDEX IF NOT EXISTS idx_registry_servers_enrich ON registry_servers (needs_enrichment) WHERE needs_enrichment = 1;
CREATE UNIQUE INDEX IF NOT EXISTS idx_registry_servers_slug ON registry_servers (matched_slug) WHERE matched_slug IS NOT NULL;

CREATE TABLE IF NOT EXISTS registry_remotes (
  registry_name TEXT NOT NULL REFERENCES registry_servers (registry_name) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  url TEXT NOT NULL,
  transport TEXT NOT NULL,
  declared_auth TEXT NOT NULL,
  PRIMARY KEY (registry_name, position)
);

CREATE TABLE IF NOT EXISTS registry_packages (
  registry_name TEXT NOT NULL REFERENCES registry_servers (registry_name) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  registry_type TEXT NOT NULL,
  identifier TEXT NOT NULL,
  version TEXT,
  transport TEXT NOT NULL,
  declared_auth TEXT NOT NULL,
  PRIMARY KEY (registry_name, position)
);

CREATE TABLE IF NOT EXISTS sync_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mode TEXT NOT NULL CHECK (mode IN ('backfill', 'incremental')),
  -- The exact query filters. Every page of a run, also after a resume, uses these.
  filters TEXT NOT NULL,
  -- running: also what an interrupted process leaves behind. paused: stopped on purpose, resumable.
  status TEXT NOT NULL CHECK (status IN ('running', 'paused', 'failed', 'completed')),
  cursor TEXT,
  started_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  finished_at TEXT,
  pages INTEGER NOT NULL DEFAULT 0,
  inserted INTEGER NOT NULL DEFAULT 0,
  updated INTEGER NOT NULL DEFAULT 0,
  deprecated INTEGER NOT NULL DEFAULT 0,
  deleted INTEGER NOT NULL DEFAULT 0,
  skipped INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  missing INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  row_errors TEXT
);

CREATE TABLE IF NOT EXISTS sync_lock (
  name TEXT PRIMARY KEY,
  holder TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS match_reviews (
  slug TEXT PRIMARY KEY,
  reason TEXT NOT NULL,
  candidates TEXT NOT NULL,
  -- open, accepted (accepted_name is the registry record) or rejected (no record belongs to the listing)
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'accepted', 'rejected')),
  accepted_name TEXT,
  created_at TEXT NOT NULL,
  decided_at TEXT
);
