-- AI Business Blueprint ($49): orders before and after payment, verified payment events, and founder alerts.
-- Additive only: no existing table or row changes. A request created before this migration has no order row and keeps
-- the free first-step offer it was made under.
-- Rollback: switch BUSINESS_BLUEPRINT off. Keep business_blueprint_orders while any payment record is needed, then DROP the
-- three tables below. business_beta_* tables are untouched.

-- One row per Blueprint order. Before payment it holds a reservation of one review place. A verified payment creates the
-- founder's request (business_beta_requests) with the same reference. Payment fields are kept apart from the answers so the
-- answers can be deleted under the retention rules while the payment record stays.
CREATE TABLE IF NOT EXISTS business_blueprint_orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL UNIQUE,
  idempotency_key TEXT NOT NULL UNIQUE,
  offer TEXT NOT NULL,
  intake_version INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('awaiting_payment', 'paid', 'canceled')),
  reserved_until TEXT,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL,
  payment_state TEXT NOT NULL DEFAULT 'pending' CHECK (payment_state IN ('pending', 'paid', 'failed', 'refunded', 'disputed')),
  paid_at TEXT,
  paid_late INTEGER NOT NULL DEFAULT 0,
  provider_session_id TEXT,
  payment_intent TEXT,
  request_id INTEGER,
  -- Customer content. Cleared when the request is deleted; the payment fields above stay.
  intake_json TEXT,
  email TEXT,
  followup_ok INTEGER NOT NULL DEFAULT 0,
  access_hash TEXT,
  engine_status TEXT NOT NULL DEFAULT 'none' CHECK (engine_status IN ('none', 'complete', 'failed')),
  engine_json TEXT,
  engine_sha256 TEXT,
  engine_at TEXT,
  engine_error TEXT,
  content_deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS business_blueprint_orders_state ON business_blueprint_orders (state, reserved_until);

-- Every hosted checkout opened for an order. Only the newest open one may be paid; an older one is superseded.
CREATE TABLE IF NOT EXISTS business_blueprint_checkouts (
  checkout_id TEXT PRIMARY KEY,
  reference TEXT NOT NULL,
  created_at TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('open', 'paid', 'expired', 'superseded', 'failed')),
  provider TEXT NOT NULL,
  provider_session_id TEXT
);

-- Every payment event received, by the provider's event id, so a replay changes nothing.
CREATE TABLE IF NOT EXISTS business_blueprint_payment_events (
  external_event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  reference TEXT,
  outcome TEXT NOT NULL,
  detail TEXT,
  processed_at TEXT NOT NULL
);

-- Founder alerts, one per request and kind, so a retry never sends a second copy of a sent alert.
CREATE TABLE IF NOT EXISTS business_beta_notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL,
  kind TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('pending', 'sent', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_attempt_at TEXT,
  detail TEXT,
  UNIQUE (reference, kind)
);
