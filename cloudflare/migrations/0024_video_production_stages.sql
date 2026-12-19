-- 0024: 3-Stage Staged Video Production Flow (Stage 1: 4 Template Previews + VieNeu-TTS Voice -> Stage 2: 15-17s Demo Lock -> Stage 3: 30s/45s/60s Chain Expansion)
CREATE TABLE IF NOT EXISTS video_production_flows (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  concept_id TEXT NOT NULL DEFAULT 'C02',
  current_stage TEXT NOT NULL DEFAULT 'stage1_template_pick'
    CHECK (current_stage IN ('stage1_template_pick', 'stage2_demo_17s', 'stage3_chain_expand')),
  selected_template_id TEXT,
  selected_voice_engine TEXT NOT NULL DEFAULT 'vieneu-tts-v3-turbo',
  selected_voice_preset TEXT NOT NULL DEFAULT 'Ngọc Huyền',
  locked_demo_video_id TEXT,
  locked_demo_at INTEGER,
  target_chain_duration_s INTEGER NOT NULL DEFAULT 30
    CHECK (target_chain_duration_s IN (30, 45, 60)),
  chain_plan_json TEXT,
  updated_by TEXT NOT NULL DEFAULT 'owner',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_video_prod_flow_proj_concept
  ON video_production_flows(project_id, concept_id);
