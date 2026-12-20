-- 0030: Monid.ai Multi-Platform Real-Metrics Social Crawler (provider Vault + Freshness & Engagement columns)

-- 1. Expand provider_credentials CHECK constraint to include 'monid' while preserving all encrypted rows
CREATE TABLE provider_credentials_new (
  provider TEXT PRIMARY KEY CHECK (provider IN ('openrouter', 'apimart', 'kie', 'fal', 'replicate', 'monid')),
  encrypted_value TEXT NOT NULL,
  iv TEXT NOT NULL,
  key_version INTEGER NOT NULL DEFAULT 1 CHECK (key_version = 1),
  updated_at INTEGER NOT NULL
);
INSERT INTO provider_credentials_new (provider, encrypted_value, iv, key_version, updated_at)
  SELECT provider, encrypted_value, iv, key_version, updated_at FROM provider_credentials;
DROP TABLE provider_credentials;
ALTER TABLE provider_credentials_new RENAME TO provider_credentials;

-- 2. Add real freshness & verified engagement metadata columns to product_viral_clips
ALTER TABLE product_viral_clips ADD COLUMN published_at INTEGER;
ALTER TABLE product_viral_clips ADD COLUMN age_days INTEGER;
ALTER TABLE product_viral_clips ADD COLUMN engagement_rate REAL NOT NULL DEFAULT 0;
ALTER TABLE product_viral_clips ADD COLUMN monid_endpoint TEXT;
ALTER TABLE product_viral_clips ADD COLUMN crawl_cost_usd REAL NOT NULL DEFAULT 0;
