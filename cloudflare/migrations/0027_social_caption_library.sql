-- 0027: Social Caption Library, Isolated Observed Post Metrics & Scoped Taste Rulebook
CREATE TABLE IF NOT EXISTS social_caption_library (
  id TEXT PRIMARY KEY,
  idempotency_key TEXT UNIQUE,
  project_id TEXT NOT NULL,
  brand_name TEXT,
  sku_code TEXT,
  concept_id TEXT,
  video_id TEXT,
  platform TEXT NOT NULL,
  framework_id TEXT NOT NULL,
  tone_mood TEXT NOT NULL,
  title TEXT,
  hook_line TEXT NOT NULL,
  body_text TEXT NOT NULL,
  cta_line TEXT,
  hashtags_json TEXT NOT NULL DEFAULT '[]',
  seo_keywords_json TEXT NOT NULL DEFAULT '[]',
  full_caption TEXT NOT NULL,
  char_count INTEGER NOT NULL DEFAULT 0,
  publishing_tip_vi TEXT,
  platform_lint_json TEXT,
  lint_pass INTEGER NOT NULL DEFAULT 0,
  qa_status TEXT NOT NULL DEFAULT 'draft',
  publish_status TEXT NOT NULL DEFAULT 'draft',
  scheduled_at INTEGER,
  published_at INTEGER,
  external_post_id TEXT,
  media_download_url TEXT,
  media_stream_url TEXT,
  authored_by TEXT NOT NULL DEFAULT 'caption-studio-engine',
  approved_by TEXT,
  approved_at INTEGER,
  finetune_notes TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  parent_caption_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_social_caption_proj_plat
  ON social_caption_library(project_id, platform, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_social_caption_qa
  ON social_caption_library(project_id, qa_status, publish_status);

CREATE TABLE IF NOT EXISTS caption_observed_metrics (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  caption_id TEXT NOT NULL,
  platform TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  ctr_pct REAL NOT NULL DEFAULT 0,
  saves INTEGER NOT NULL DEFAULT 0,
  comments INTEGER NOT NULL DEFAULT 0,
  shares INTEGER NOT NULL DEFAULT 0,
  orders INTEGER NOT NULL DEFAULT 0,
  source_origin TEXT NOT NULL DEFAULT 'manual_entry',
  note TEXT,
  recorded_by TEXT,
  recorded_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_caption_metrics_caption
  ON caption_observed_metrics(caption_id, recorded_at DESC);

CREATE TABLE IF NOT EXISTS caption_taste_rules (
  version_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  sku_code TEXT,
  platform TEXT,
  parent_version_id TEXT,
  rule_delta_json TEXT NOT NULL,
  eval_summary_json TEXT NOT NULL,
  proposed_by TEXT NOT NULL,
  approved_by TEXT,
  status TEXT NOT NULL DEFAULT 'proposed',
  created_at INTEGER NOT NULL,
  activated_at INTEGER,
  rolled_back_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_caption_taste_rules_proj
  ON caption_taste_rules(project_id, status, created_at DESC);
