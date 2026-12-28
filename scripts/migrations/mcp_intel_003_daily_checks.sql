-- The daily check's results (data/mcp-probe-history.json keeps 10 for most servers), kept long enough to
-- count the days that a trust tier needs. A result belongs to the address the listing had when it was
-- copied, so a listing that moves to another address starts again.

CREATE TABLE IF NOT EXISTS daily_checks (
  slug TEXT NOT NULL,
  at TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  status TEXT NOT NULL,
  PRIMARY KEY (slug, at)
) WITHOUT ROWID;
