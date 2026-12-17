-- Prior assessment inputs and reports. The live row stays on commercial_assessments.

CREATE TABLE IF NOT EXISTS commercial_assessment_versions (
  assessment_id INTEGER NOT NULL,
  version INTEGER NOT NULL,
  idempotency_key TEXT NOT NULL,
  input_json TEXT NOT NULL,
  preview_json TEXT NOT NULL,
  full_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (assessment_id, version),
  UNIQUE (assessment_id, idempotency_key),
  FOREIGN KEY (assessment_id) REFERENCES commercial_assessments(id)
);
