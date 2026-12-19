-- Winning-Ad Reverse-Engineer & 100% Structural Clone Blueprints per project.
CREATE TABLE IF NOT EXISTS clone_blueprints (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  source_ad_id TEXT NOT NULL,
  source_platform TEXT NOT NULL,
  source_angle_id TEXT NOT NULL,
  source_ad_title TEXT NOT NULL,
  source_ad_url TEXT,
  fit_score INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'analyzed',
  deployed_concept_id TEXT,
  blueprint_json TEXT NOT NULL,
  authored_via TEXT NOT NULL DEFAULT 'agent_team',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_clone_blueprints_project
  ON clone_blueprints(project_id, updated_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_clone_blueprints_project_ad
  ON clone_blueprints(project_id, source_platform, source_ad_id);
