-- Listing safety overlay. Catalog bodies stay in JSON.
-- Applied by services/mcpListingSafetyDb.js. Do not edit after it has shipped.

CREATE TABLE IF NOT EXISTS mcp_listing_schema_migrations (
  id TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS mcp_listing_safety (
  slug TEXT PRIMARY KEY,
  approved_summary TEXT,
  accept_sanitized_description INTEGER NOT NULL DEFAULT 0
    CHECK (accept_sanitized_description IN (0, 1)),
  risk_flags TEXT NOT NULL DEFAULT '[]',
  risk_cleared INTEGER NOT NULL DEFAULT 0
    CHECK (risk_cleared IN (0, 1)),
  held_for_review INTEGER NOT NULL DEFAULT 0
    CHECK (held_for_review IN (0, 1)),
  claimed_by TEXT,
  updated_at TEXT NOT NULL,
  CHECK (approved_summary IS NULL OR length(approved_summary) <= 300)
);

CREATE TABLE IF NOT EXISTS mcp_listing_approvals (
  slug TEXT PRIMARY KEY,
  approved_summary TEXT NOT NULL DEFAULT '',
  accept_sanitized_description INTEGER NOT NULL DEFAULT 0
    CHECK (accept_sanitized_description IN (0, 1)),
  approved_at TEXT NOT NULL,
  approved_by TEXT,
  CHECK (length(approved_summary) <= 300),
  CHECK (
    length(trim(approved_summary)) > 0
    OR accept_sanitized_description = 1
  )
);

CREATE TRIGGER IF NOT EXISTS mcp_listing_safety_hold_on_flags_insert
AFTER INSERT ON mcp_listing_safety
WHEN NEW.risk_cleared = 0
  AND NEW.risk_flags IS NOT NULL
  AND NEW.risk_flags != ''
  AND NEW.risk_flags != '[]'
BEGIN
  UPDATE mcp_listing_safety
  SET held_for_review = 1
  WHERE slug = NEW.slug;
END;

CREATE TRIGGER IF NOT EXISTS mcp_listing_safety_hold_on_flags_update
AFTER UPDATE OF risk_flags, risk_cleared ON mcp_listing_safety
WHEN NEW.risk_cleared = 0
  AND NEW.risk_flags IS NOT NULL
  AND NEW.risk_flags != ''
  AND NEW.risk_flags != '[]'
BEGIN
  UPDATE mcp_listing_safety
  SET held_for_review = 1
  WHERE slug = NEW.slug;
END;

CREATE TRIGGER IF NOT EXISTS mcp_listing_safety_clear_releases_hold
AFTER UPDATE OF risk_cleared ON mcp_listing_safety
WHEN NEW.risk_cleared = 1
BEGIN
  UPDATE mcp_listing_safety
  SET held_for_review = 0
  WHERE slug = NEW.slug;
END;
