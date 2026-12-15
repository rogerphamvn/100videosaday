CREATE TABLE IF NOT EXISTS evg_handoffs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  sku TEXT NOT NULL,
  generated_at TEXT NOT NULL,
  handoff_version TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  gate_report_json TEXT NOT NULL,
  review_json TEXT,
  origin TEXT NOT NULL CHECK (origin IN ('api_token', 'session_ui')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (project_id) REFERENCES production_projects(id) ON DELETE CASCADE,
  UNIQUE (sku, generated_at)
);

CREATE INDEX IF NOT EXISTS evg_handoffs_project_idx
  ON evg_handoffs (project_id, created_at DESC);

CREATE INDEX IF NOT EXISTS evg_handoffs_sku_idx
  ON evg_handoffs (sku, created_at DESC);
