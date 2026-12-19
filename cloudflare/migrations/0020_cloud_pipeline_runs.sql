-- 0020_cloud_pipeline_runs.sql
-- Autonomous Cloud Full-Process Pipeline (runs 100% on Cloudflare Cron * * * * * even when laptop is off)
-- Flow: GPT Image 2.5 (1K) -> Auto-Save Golden Prompt -> Omni Flash 1.2 (720p Draft) -> Auto-Save Golden Prompt -> Auto-Select Video Template

CREATE TABLE IF NOT EXISTS cloud_pipeline_runs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  concept_id TEXT NOT NULL DEFAULT 'C01',
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN (
      'queued',
      'submitting_image',
      'polling_image',
      'submitting_video_720p',
      'polling_video_720p',
      'complete',
      'failed'
    )),
  image_provider TEXT NOT NULL DEFAULT 'apimart',
  image_model_id TEXT NOT NULL DEFAULT 'gpt-image-2.5-flare',
  image_resolution TEXT NOT NULL DEFAULT '1k',
  image_job_id TEXT,
  image_asset_url TEXT,
  image_usd REAL,
  video_provider TEXT NOT NULL DEFAULT 'apimart',
  video_model_id TEXT NOT NULL DEFAULT 'gemini-omni-1.2-flash',
  video_resolution TEXT NOT NULL DEFAULT '720p',
  video_duration_s INTEGER NOT NULL DEFAULT 15,
  video_job_id TEXT,
  video_asset_url TEXT,
  video_usd REAL,
  golden_image_id TEXT,
  golden_video_id TEXT,
  template_id TEXT,
  template_title TEXT,
  reference_slots_json TEXT NOT NULL DEFAULT '[]',
  log_json TEXT NOT NULL DEFAULT '[]',
  error_message TEXT,
  origin TEXT NOT NULL DEFAULT 'session_ui',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cloud_pipeline_project ON cloud_pipeline_runs(project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cloud_pipeline_active ON cloud_pipeline_runs(status, updated_at ASC);
