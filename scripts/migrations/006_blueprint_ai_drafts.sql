-- Additive: the AI-written first draft of a paid Blueprint order, for the founder to review. One row per order.
-- Customer content: deleted with the order's answers (services/businessBeta/retention.js). No existing table changes.
CREATE TABLE IF NOT EXISTS business_blueprint_ai_drafts (
  reference TEXT PRIMARY KEY,
  state TEXT NOT NULL CHECK (state IN ('running', 'complete', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 1,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  model TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  input_tokens INTEGER,
  output_tokens INTEGER,
  content_json TEXT,
  error TEXT
);
