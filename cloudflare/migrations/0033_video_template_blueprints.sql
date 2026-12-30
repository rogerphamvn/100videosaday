-- Migration 0033: Video Production Template Blueprints Registry (SSOT + Clone-to-Template + Rule #22AL Selection Locks)
CREATE TABLE IF NOT EXISTS video_template_blueprints (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  legacy_id TEXT,
  status TEXT NOT NULL DEFAULT 'DRAFT_CLONE',
  pillar TEXT NOT NULL,
  track TEXT NOT NULL,
  active_version TEXT NOT NULL DEFAULT '1.0.0',
  categories_json TEXT NOT NULL DEFAULT '["all"]',
  blueprint_json TEXT NOT NULL,
  preview_video_id TEXT,
  poster_path TEXT,
  origin_clone_run_id TEXT,
  pilot_pass_count INTEGER NOT NULL DEFAULT 0,
  consecutive_rejects INTEGER NOT NULL DEFAULT 0,
  last_owner_verdict TEXT,
  created_by TEXT NOT NULL DEFAULT 'system',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_vtb_status_pillar ON video_template_blueprints(status, pillar, updated_at DESC);

CREATE TABLE IF NOT EXISTS video_template_revisions (
  id TEXT PRIMARY KEY,
  template_id TEXT NOT NULL,
  version TEXT NOT NULL,
  status TEXT NOT NULL,
  blueprint_json TEXT NOT NULL,
  qa_proof_json TEXT,
  promoted_by TEXT NOT NULL DEFAULT 'system',
  notes TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_vtr_template_created ON video_template_revisions(template_id, created_at DESC);

CREATE TABLE IF NOT EXISTS template_selection_locks (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  template_id TEXT NOT NULL,
  template_version TEXT NOT NULL,
  product_context_json TEXT NOT NULL DEFAULT '{}',
  bound_qa_json TEXT NOT NULL DEFAULT '{}',
  selected_by TEXT NOT NULL DEFAULT 'owner',
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tsl_project_created ON template_selection_locks(project_id, created_at DESC);
