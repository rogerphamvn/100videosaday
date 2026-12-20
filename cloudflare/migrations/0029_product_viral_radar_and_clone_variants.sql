-- 0029: Product-Specific Multi-Platform Viral Clip Radar + Winner Clone Multi-Variant Duplicator + Versioned Taste Rules

CREATE TABLE IF NOT EXISTS product_viral_clips (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  platform TEXT NOT NULL,
  source_url TEXT NOT NULL,
  title TEXT NOT NULL,
  creator_handle TEXT,
  thumb_url TEXT,
  duration_s REAL NOT NULL DEFAULT 15,
  views INTEGER NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0,
  comments INTEGER NOT NULL DEFAULT 0,
  shares INTEGER NOT NULL DEFAULT 0,
  viral_tier TEXT NOT NULL DEFAULT 'high_viral',
  angle_id TEXT NOT NULL DEFAULT 'A9',
  hook_pattern TEXT,
  fit_score INTEGER NOT NULL DEFAULT 70,
  fit_reason TEXT,
  evidence_status TEXT NOT NULL DEFAULT 'research_cited',
  orchestration_mode TEXT NOT NULL DEFAULT 'mcp_neo_high',
  director_model TEXT NOT NULL DEFAULT 'Abu · Neo High (MCP)',
  advisor_model TEXT NOT NULL DEFAULT 'Claude Opus 5.5 (Kongming Advisor)',
  search_query TEXT,
  raw_json TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(project_id, platform, source_url)
);

CREATE INDEX IF NOT EXISTS idx_product_viral_clips_proj
  ON product_viral_clips(project_id, platform, fit_score DESC, updated_at DESC);

CREATE TABLE IF NOT EXISTS creative_taste_rules (
  id TEXT PRIMARY KEY,
  version INTEGER NOT NULL DEFAULT 1,
  scope TEXT NOT NULL DEFAULT 'global',
  source_advisor TEXT NOT NULL DEFAULT 'claude-opus-5.5',
  rule_title TEXT NOT NULL,
  rule_body_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'proposed',
  approved_by TEXT,
  eval_notes TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_creative_taste_rules_scope_status
  ON creative_taste_rules(scope, status, version DESC);

CREATE TABLE IF NOT EXISTS winner_clone_variants (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  parent_run_id TEXT NOT NULL,
  parent_video_id TEXT,
  variant_code TEXT NOT NULL,
  variation_axis TEXT NOT NULL,
  title TEXT NOT NULL,
  angle_id TEXT NOT NULL,
  angle_label TEXT NOT NULL,
  hook_text TEXT NOT NULL,
  cta_text TEXT NOT NULL,
  scene_diffs_json TEXT NOT NULL DEFAULT '[]',
  visual_style_id TEXT,
  voice_preset TEXT NOT NULL DEFAULT 'Thục Đoan',
  video_model_id TEXT NOT NULL DEFAULT 'muse-video-2-ext',
  target_duration_s REAL NOT NULL DEFAULT 25,
  est_usd REAL NOT NULL DEFAULT 0.36,
  demo_thumb_url TEXT,
  demo_video_url TEXT,
  demo_status TEXT NOT NULL DEFAULT 'blueprint_ready',
  taste_profile_version INTEGER NOT NULL DEFAULT 1,
  taste_score INTEGER NOT NULL DEFAULT 88,
  taste_notes_json TEXT NOT NULL DEFAULT '[]',
  orchestration_mode TEXT NOT NULL DEFAULT 'mcp_neo_high',
  director_model TEXT NOT NULL DEFAULT 'Abu · Neo High (MCP)',
  advisor_model TEXT NOT NULL DEFAULT 'Claude Opus 5.5 (Kongming Advisor)',
  selected INTEGER NOT NULL DEFAULT 0,
  batch_id TEXT,
  child_run_id TEXT,
  child_job_id TEXT,
  status TEXT NOT NULL DEFAULT 'blueprint_ready',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(parent_run_id, variant_code)
);

CREATE INDEX IF NOT EXISTS idx_winner_clone_variants_parent
  ON winner_clone_variants(project_id, parent_run_id, updated_at DESC);
