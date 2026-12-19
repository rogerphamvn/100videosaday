-- 0025: 8-Node Visual Winning Video Clone Studio (Analyze -> Character -> Keyframes -> Video Clips -> Assemble+Subtitle -> Side-by-Side Compare)
CREATE TABLE IF NOT EXISTS video_clone_runs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  batch_label TEXT NOT NULL DEFAULT 'Lô Clone',
  source_url TEXT NOT NULL,
  source_platform TEXT NOT NULL DEFAULT 'douyin',
  source_title TEXT NOT NULL,
  source_ad_id TEXT,
  source_duration_s REAL NOT NULL DEFAULT 15,
  source_thumb_url TEXT,
  product_url TEXT,
  product_name TEXT NOT NULL,
  product_thumb_url TEXT,
  clone_count INTEGER NOT NULL DEFAULT 1,
  hook_variants INTEGER NOT NULL DEFAULT 3,
  video_model_id TEXT NOT NULL DEFAULT 'gemini-omni-1.2-flash',
  voice_preset TEXT NOT NULL DEFAULT 'Thục Đoan',
  explainer_style_id TEXT,
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'running', 'done', 'failed', 'cancelled')),
  progress_label TEXT NOT NULL DEFAULT 'Đang khởi tạo 8 node',
  nodes_json TEXT NOT NULL DEFAULT '[]',
  final_video_id TEXT,
  final_video_url TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_video_clone_runs_proj
  ON video_clone_runs(project_id, created_at DESC);
