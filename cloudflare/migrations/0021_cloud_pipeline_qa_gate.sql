-- 0021_cloud_pipeline_qa_gate.sql
-- Adds mandatory Vision QA Gate tracking to cloud_pipeline_runs so defective images
-- are REJECTED BEFORE saving to Golden Prompt Library or spending on Stage 2 Video.

ALTER TABLE cloud_pipeline_runs ADD COLUMN image_qa_json TEXT;
ALTER TABLE cloud_pipeline_runs ADD COLUMN qa_status TEXT NOT NULL DEFAULT 'pending';
