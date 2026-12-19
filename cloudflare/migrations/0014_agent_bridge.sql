-- Unified 3-Coding-Agent MCP Quota Bridge (Antigravity, Codex, Claude Code).
CREATE TABLE IF NOT EXISTS coding_agent_nodes (
  agent_id TEXT PRIMARY KEY CHECK (agent_id IN ('antigravity', 'codex', 'claude')),
  display_name TEXT NOT NULL,
  quota_profile_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'offline' CHECK (status IN ('offline', 'online')),
  client_info_json TEXT,
  last_seen_at INTEGER,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS coding_agent_jobs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  agent_id TEXT NOT NULL CHECK (agent_id IN ('antigravity', 'codex', 'claude')),
  task_type TEXT NOT NULL CHECK (task_type IN ('opus_script', 'image_gpt25', 'image_banana3', 'video_flow', 'custom')),
  model_hint TEXT NOT NULL,
  prompt_text TEXT NOT NULL,
  payload_json TEXT,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'claimed', 'complete', 'failed', 'cancelled')),
  result_json TEXT,
  error_message TEXT,
  claimed_by TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_coding_agent_jobs_agent_status
  ON coding_agent_jobs(agent_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_coding_agent_jobs_project
  ON coding_agent_jobs(project_id, created_at DESC);
