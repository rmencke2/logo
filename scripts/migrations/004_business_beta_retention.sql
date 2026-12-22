-- Public business-assessment beta: the deletion log, for the 90-day retention process.
-- One row per deleted request. It holds no email address, business detail, draft, note or feedback text:
-- only the random reference (so a deletion can be verified and re-applied after a restore), when and why it was deleted,
-- plain counts that keep the beta's learning numbers, the files the operator command removed, and the manual steps.
-- Additive only. Rollback: DROP TABLE business_beta_deletions.

CREATE TABLE IF NOT EXISTS business_beta_deletions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL,
  deleted_at TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('retention_expired', 'abandoned', 'customer_request', 'withdrawn')),
  final_status TEXT NOT NULL,
  deleted_by TEXT NOT NULL,
  metrics_json TEXT NOT NULL DEFAULT '{}',
  files_json TEXT NOT NULL DEFAULT '[]',
  mailbox_done_at TEXT,
  mailbox_done_by TEXT,
  copies_done_at TEXT,
  copies_done_by TEXT
);
CREATE INDEX IF NOT EXISTS business_beta_deletions_reference ON business_beta_deletions (reference);
