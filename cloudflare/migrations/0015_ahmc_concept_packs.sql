CREATE TABLE IF NOT EXISTS ahmc_concept_packs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  sku TEXT NOT NULL,
  pack_version TEXT NOT NULL,
  skill TEXT NOT NULL,
  author TEXT,
  pack_json TEXT NOT NULL,
  gate_json TEXT NOT NULL,
  gate_pass INTEGER NOT NULL CHECK (gate_pass IN (0, 1)),
  origin TEXT NOT NULL CHECK (origin IN ('api_token', 'session_ui')),
  created_at INTEGER NOT NULL,
  FOREIGN KEY (project_id) REFERENCES production_projects(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ahmc_concept_packs_project_idx
  ON ahmc_concept_packs (project_id, created_at DESC);
