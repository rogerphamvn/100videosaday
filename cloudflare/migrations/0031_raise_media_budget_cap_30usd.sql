-- Raise media_budget_envelopes CHECK ceiling from 15 USD to 30 USD (matching OWNER_PROJECT_USD_CAP=30 in v0.60.1)
-- while preserving all existing rows, foreign keys, and atomic budget triggers.

DROP TRIGGER IF EXISTS autopilot_run_media_budget_guard;
DROP TRIGGER IF EXISTS media_budget_reserve_guard;
DROP TRIGGER IF EXISTS media_budget_hold_guard;
DROP TRIGGER IF EXISTS media_budget_actual_guard;

CREATE TABLE media_budget_envelopes_new (
  project_id TEXT PRIMARY KEY,
  limit_microusd INTEGER NOT NULL DEFAULT 0 CHECK (limit_microusd BETWEEN 0 AND 30000000),
  max_job_microusd INTEGER NOT NULL DEFAULT 0 CHECK (max_job_microusd BETWEEN 0 AND 30000000),
  state TEXT NOT NULL DEFAULT 'paused' CHECK (state IN ('active', 'paused', 'exhausted', 'held')),
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  FOREIGN KEY (project_id) REFERENCES production_projects(id) ON DELETE CASCADE
);

INSERT INTO media_budget_envelopes_new
  (project_id, limit_microusd, max_job_microusd, state, revision, created_at, updated_at)
SELECT project_id, limit_microusd, max_job_microusd, state, revision, created_at, updated_at
  FROM media_budget_envelopes;

DROP TABLE media_budget_envelopes;
ALTER TABLE media_budget_envelopes_new RENAME TO media_budget_envelopes;

CREATE TRIGGER IF NOT EXISTS autopilot_run_media_budget_guard
BEFORE INSERT ON autopilot_runs
FOR EACH ROW
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM media_budget_envelopes b JOIN autopilot_plans p ON p.id=NEW.plan_id
    WHERE b.project_id=NEW.project_id AND b.state='active'
      AND b.limit_microusd>=p.budget_microusd
      AND b.max_job_microusd>=p.max_media_microusd
      AND b.revision=CAST(json_extract(p.frozen_json,'$.mediaBudgetAuthorization.before.revision') AS INTEGER)+1
  ) THEN RAISE(ABORT,'autopilot_media_budget_stale') END;
END;

CREATE TRIGGER IF NOT EXISTS media_budget_reserve_guard
BEFORE INSERT ON media_runtime_jobs
FOR EACH ROW
BEGIN
  SELECT CASE
    WHEN NOT EXISTS (
      SELECT 1 FROM media_budget_envelopes
      WHERE project_id = NEW.project_id AND state = 'active'
        AND limit_microusd > 0 AND max_job_microusd > 0
    ) THEN RAISE(ABORT, 'media_budget_not_active')
    WHEN NEW.reserved_microusd > (
      SELECT max_job_microusd FROM media_budget_envelopes WHERE project_id = NEW.project_id
    ) THEN RAISE(ABORT, 'media_job_budget_exceeded')
    WHEN (
      COALESCE((
        SELECT SUM(CASE
          WHEN status = 'complete' THEN COALESCE(actual_microusd, reserved_microusd)
          ELSE MAX(reserved_microusd, COALESCE(actual_microusd, 0))
        END)
        FROM media_runtime_jobs
        WHERE project_id = NEW.project_id AND status IN ('reserved', 'submitted', 'processing', 'complete', 'held')
      ), 0) + NEW.reserved_microusd
    ) > (
      SELECT limit_microusd FROM media_budget_envelopes WHERE project_id = NEW.project_id
    ) THEN RAISE(ABORT, 'media_project_budget_exceeded')
  END;
END;

CREATE TRIGGER IF NOT EXISTS media_budget_hold_guard
AFTER UPDATE OF status ON media_runtime_jobs
FOR EACH ROW WHEN NEW.status = 'held'
BEGIN
  UPDATE media_budget_envelopes SET state = 'held', updated_at = unixepoch()
  WHERE project_id = NEW.project_id;
END;

CREATE TRIGGER IF NOT EXISTS media_budget_actual_guard
AFTER UPDATE OF actual_microusd ON media_runtime_jobs
FOR EACH ROW WHEN NEW.actual_microusd > NEW.reserved_microusd
BEGIN
  UPDATE media_budget_envelopes SET state = 'held', updated_at = unixepoch()
  WHERE project_id = NEW.project_id;
END;
