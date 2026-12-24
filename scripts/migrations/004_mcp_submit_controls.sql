-- Submission controls for the MCP submit_mcp_server tool.
-- Does not change 003_mcp_listing_safety.sql.

CREATE TABLE IF NOT EXISTS mcp_tool_submissions (
  id TEXT PRIMARY KEY,
  normalized_url TEXT NOT NULL UNIQUE,
  repo_url TEXT,
  contact_email TEXT,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending_review',
  detected_json TEXT NOT NULL,
  submitter_ip TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS mcp_tool_submissions_repo_url
  ON mcp_tool_submissions (repo_url)
  WHERE repo_url IS NOT NULL AND repo_url != '';

CREATE TABLE IF NOT EXISTS mcp_submit_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  rate_key TEXT NOT NULL,
  ip TEXT NOT NULL,
  normalized_url TEXT,
  accepted INTEGER NOT NULL DEFAULT 0 CHECK (accepted IN (0, 1)),
  reason TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS mcp_submit_events_key_time
  ON mcp_submit_events (rate_key, created_at);

CREATE INDEX IF NOT EXISTS mcp_submit_events_global_time
  ON mcp_submit_events (accepted, created_at);
