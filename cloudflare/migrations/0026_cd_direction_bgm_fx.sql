-- 0026: Creative Director BGM, Visual FX Pack, Muse & Explainer direction columns on video_production_flows
ALTER TABLE video_production_flows ADD COLUMN selected_bgm_id TEXT;
ALTER TABLE video_production_flows ADD COLUMN selected_fx_pack_id TEXT;
ALTER TABLE video_production_flows ADD COLUMN selected_muse_style_slug TEXT;
ALTER TABLE video_production_flows ADD COLUMN selected_explainer_style_id TEXT;
ALTER TABLE video_production_flows ADD COLUMN cd_direction_approved INTEGER NOT NULL DEFAULT 0;
ALTER TABLE video_production_flows ADD COLUMN cd_direction_json TEXT;
