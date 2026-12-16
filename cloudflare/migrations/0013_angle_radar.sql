-- Non-destructive Winning Angle Radar VN live snapshot store for MCP & agent sync.
CREATE TABLE IF NOT EXISTS angle_radar_snapshots (
  id TEXT PRIMARY KEY,
  captured_at TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'TikTok Creative Center · Top Ads',
  raw_ads INTEGER NOT NULL DEFAULT 0,
  vi_ads INTEGER NOT NULL DEFAULT 0,
  labeled_ads INTEGER NOT NULL DEFAULT 0,
  angles_count INTEGER NOT NULL DEFAULT 0,
  top_ads_count INTEGER NOT NULL DEFAULT 0,
  origin TEXT NOT NULL DEFAULT 'api_token',
  payload_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_angle_radar_created
  ON angle_radar_snapshots(created_at DESC);
