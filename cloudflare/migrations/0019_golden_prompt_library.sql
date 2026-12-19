-- 0019_golden_prompt_library.sql
-- Golden Prompt Library & Back-Fill Knowledge Base
-- Stores QA-verified Mega Prompt JSON + Negative Prompt JSON from successful assets
-- to (1) distill lessons for future runs and (2) replay 720p-verified prompts on 2K / premium models.

CREATE TABLE IF NOT EXISTS golden_prompt_library (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  brand_name TEXT NOT NULL DEFAULT '',
  sku_code TEXT NOT NULL DEFAULT '',
  concept_id TEXT NOT NULL DEFAULT '',
  media_type TEXT NOT NULL CHECK (media_type IN ('image', 'video')),
  stage_tier TEXT NOT NULL DEFAULT '720p_verified'
    CHECK (stage_tier IN ('image_verified', '720p_verified', '2k_promoted', 'premium_promoted')),
  provider TEXT NOT NULL,
  model_id TEXT NOT NULL,
  resolution TEXT NOT NULL DEFAULT '720p',
  aspect_ratio TEXT NOT NULL DEFAULT '9:16',
  duration_s INTEGER,
  source_job_id TEXT UNIQUE,
  source_draft_id TEXT,
  asset_url TEXT,
  measured_usd REAL,
  reference_slots_json TEXT NOT NULL DEFAULT '[]',
  product_lock_json TEXT NOT NULL DEFAULT '{}',
  mega_prompt_json TEXT NOT NULL,
  negative_prompt_json TEXT NOT NULL,
  compiled_prompt_preview TEXT NOT NULL DEFAULT '',
  qa_verdict TEXT NOT NULL DEFAULT 'pass'
    CHECK (qa_verdict IN ('pass', 'pass_with_notes', 'needs_retest')),
  lessons_tags_json TEXT NOT NULL DEFAULT '[]',
  notes TEXT NOT NULL DEFAULT '',
  promoted_from_id TEXT,
  promoted_count INTEGER NOT NULL DEFAULT 0,
  origin TEXT NOT NULL DEFAULT 'session_ui',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_golden_project ON golden_prompt_library(project_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_golden_sku_stage ON golden_prompt_library(sku_code, media_type, stage_tier);
CREATE INDEX IF NOT EXISTS idx_golden_concept ON golden_prompt_library(project_id, concept_id);
