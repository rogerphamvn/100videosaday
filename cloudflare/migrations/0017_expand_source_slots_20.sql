-- Expand workflow_sources slot ceiling from 12 to 20 so users & agents can supply richer multi-angle S0 references.
CREATE TABLE workflow_sources_new (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('product', 'packaging')),
  filename TEXT,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  byte_size INTEGER NOT NULL CHECK (byte_size > 0 AND byte_size <= 262144),
  source_slot INTEGER NOT NULL CHECK (source_slot BETWEEN 1 AND 20),
  content_hash TEXT NOT NULL,
  data_url TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (project_id) REFERENCES workflow_projects(project_id) ON DELETE CASCADE,
  UNIQUE (project_id, kind, content_hash),
  UNIQUE (project_id, source_slot)
);

INSERT INTO workflow_sources_new (id, project_id, kind, filename, mime_type, byte_size, source_slot, content_hash, data_url, created_at)
  SELECT id, project_id, kind, filename, mime_type, byte_size, source_slot, content_hash, data_url, created_at
  FROM workflow_sources;

DROP TABLE workflow_sources;
ALTER TABLE workflow_sources_new RENAME TO workflow_sources;

CREATE INDEX IF NOT EXISTS workflow_sources_project_idx
  ON workflow_sources (project_id, created_at);
