-- 0018_brand_performance_plans.sql
-- Multi-SKU Brand R&D Handoff (HF-SKU-DETAIL-V9.0) + Computed Performance/Social Plan + Staff Approval Gate

CREATE TABLE IF NOT EXISTS brand_rnd_handoffs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  brand_name TEXT NOT NULL,
  sku_code TEXT NOT NULL,
  sku_name TEXT NOT NULL,
  schema_version TEXT NOT NULL DEFAULT 'HF-SKU-DETAIL-V9.0',
  verdict TEXT,
  payload_json TEXT NOT NULL,
  computed_plan_json TEXT NOT NULL,
  concepts_json TEXT,
  approval_status TEXT NOT NULL DEFAULT 'pending_review',
  approved_by TEXT,
  approved_at INTEGER,
  approval_note TEXT,
  origin TEXT NOT NULL DEFAULT 'session_ui',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_brand_rnd_project ON brand_rnd_handoffs(project_id, updated_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_brand_rnd_project_sku ON brand_rnd_handoffs(project_id, sku_code);
