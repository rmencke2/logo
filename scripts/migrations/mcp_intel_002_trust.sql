-- Trust checks (services/mcpTrust). A signal belongs to what was checked (an address, a package version,
-- a repository), not to a listing, so listings that share one are checked once.

CREATE TABLE IF NOT EXISTS signals (
  kind TEXT NOT NULL CHECK (kind IN ('endpoint', 'package', 'vulns', 'repo', 'advisory')),
  target TEXT NOT NULL,
  -- The result. NULL when no check has succeeded yet.
  value TEXT,
  source_url TEXT,
  -- When `value` was found. A failed attempt does not change it.
  observed_at TEXT,
  expires_at TEXT NOT NULL,
  -- Attempts since then that failed because of a fault on our side or at the service.
  faults INTEGER NOT NULL DEFAULT 0,
  last_fault TEXT,
  PRIMARY KEY (kind, target)
);

CREATE TABLE IF NOT EXISTS trust_verdicts (
  slug TEXT PRIMARY KEY,
  tier TEXT NOT NULL,
  provenance TEXT NOT NULL,
  -- The whole verdict as published: reasons, flags, unmet needs and facts.
  verdict TEXT NOT NULL,
  rules_version INTEGER NOT NULL,
  computed_at TEXT NOT NULL,
  tier_since TEXT NOT NULL
);

-- One row each time a listing's tier or risk flags change. The first verdict is not a change.
CREATE TABLE IF NOT EXISTS trust_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  at TEXT NOT NULL,
  from_tier TEXT NOT NULL,
  to_tier TEXT NOT NULL,
  flags_added TEXT NOT NULL,
  flags_removed TEXT NOT NULL,
  -- 1 when the rules changed since the previous verdict, so the server itself may be the same.
  rules_changed INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_trust_events_slug ON trust_events (slug, at);
