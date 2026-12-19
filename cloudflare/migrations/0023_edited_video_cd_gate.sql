-- Creative Director Gate (creative-taste-engine Loai 4 rubric + Kongming Red-Team)
-- Enforces server-side SHIP >= 40/50, min criterion >= 7/10, 0 fatal defects before marking a video deliverable as CD-Approved.
ALTER TABLE edited_video_deliverables ADD COLUMN cd_status TEXT NOT NULL DEFAULT 'pending_cd_review';
ALTER TABLE edited_video_deliverables ADD COLUMN cd_score INTEGER;
ALTER TABLE edited_video_deliverables ADD COLUMN cd_verdict TEXT;
ALTER TABLE edited_video_deliverables ADD COLUMN cd_reviewer TEXT;
ALTER TABLE edited_video_deliverables ADD COLUMN cd_review_json TEXT;
ALTER TABLE edited_video_deliverables ADD COLUMN cd_reviewed_at INTEGER;

CREATE INDEX IF NOT EXISTS idx_edited_video_cd_status
  ON edited_video_deliverables (project_id, cd_status, agent_recommended DESC, created_at DESC);
