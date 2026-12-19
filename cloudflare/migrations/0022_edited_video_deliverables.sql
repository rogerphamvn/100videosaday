CREATE TABLE IF NOT EXISTS edited_video_deliverables (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  concept_id TEXT NOT NULL DEFAULT 'C01',
  sku_code TEXT,
  title TEXT NOT NULL,
  template_id TEXT NOT NULL,
  template_title TEXT NOT NULL,
  motion_recipe_id TEXT,
  hub_skill TEXT,
  agent_recommended INTEGER NOT NULL DEFAULT 0,
  duration_s REAL NOT NULL DEFAULT 30,
  width INTEGER NOT NULL DEFAULT 720,
  height INTEGER NOT NULL DEFAULT 1280,
  fps INTEGER NOT NULL DEFAULT 30,
  lufs_measured REAL,
  true_peak_db REAL,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  chunk_count INTEGER NOT NULL DEFAULT 0,
  mime_type TEXT NOT NULL DEFAULT 'video/mp4',
  source_job_ids_json TEXT NOT NULL DEFAULT '[]',
  scenes_json TEXT NOT NULL DEFAULT '[]',
  qa_summary_json TEXT,
  status TEXT NOT NULL DEFAULT 'uploading' CHECK (status IN ('uploading', 'ready', 'failed')),
  origin TEXT NOT NULL DEFAULT 'mcp_local_ffmpeg',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS edited_video_chunks (
  video_id TEXT NOT NULL,
  chunk_index INTEGER NOT NULL,
  base64_chunk TEXT NOT NULL,
  PRIMARY KEY (video_id, chunk_index)
);

CREATE INDEX IF NOT EXISTS idx_edited_videos_project
  ON edited_video_deliverables (project_id, status, created_at DESC);
