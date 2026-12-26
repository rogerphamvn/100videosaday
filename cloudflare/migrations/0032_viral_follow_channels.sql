-- Curated US & VN Follow Channels Library (user-added channels & follow/note overrides layered on top of 41 verified seed channels).
CREATE TABLE IF NOT EXISTS viral_follow_channels (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  handle TEXT NOT NULL DEFAULT '',
  market TEXT NOT NULL DEFAULT 'VN',
  platform TEXT NOT NULL DEFAULT 'tiktok',
  url TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'comedy_viral_skits',
  tier TEXT NOT NULL DEFAULT 'A',
  core_strength TEXT NOT NULL DEFAULT '',
  hook_signature TEXT NOT NULL DEFAULT '',
  retention_secret TEXT NOT NULL DEFAULT '',
  what_to_study TEXT NOT NULL DEFAULT '',
  applicable_json TEXT NOT NULL DEFAULT '[]',
  sample_urls_json TEXT NOT NULL DEFAULT '[]',
  owner_seed INTEGER NOT NULL DEFAULT 0,
  is_following INTEGER NOT NULL DEFAULT 1,
  notes TEXT NOT NULL DEFAULT '',
  source_kind TEXT NOT NULL DEFAULT 'user_added',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_viral_follow_channels_updated
  ON viral_follow_channels(updated_at DESC);
