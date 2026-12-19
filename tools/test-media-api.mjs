#!/usr/bin/env node
/**
 * Free key & model catalog check for APIMart and KIE.ai (zero generation spend).
 * Usage:
 *   APIMART_API_KEY="sk-..." KIE_API_KEY="..." node tools/test-media-api.mjs check
 *   node tools/test-media-api.mjs catalog
 */
import { checkMediaProviderKey, mediaProviderInternals } from '../integrations/media-providers.mjs';

const cmd = process.argv[2] || 'check';

if (cmd === 'catalog') {
  const rows = mediaProviderInternals.CURATED
    .filter((item) => item.provider === 'apimart' || item.provider === 'kie')
    .map((item) => ({
      provider: item.provider,
      mediaType: item.mediaType,
      modelId: item.modelId,
      name: item.name,
      adapterImplemented: item.adapterImplemented,
      pricing: item.pricing?.perImageUsd
        ? `$${item.pricing.perImageUsd}/img`
        : item.pricing?.perSecondUsd
          ? `$${item.pricing.perSecondUsd}/s`
          : '—'
    }));
  console.table(rows);
  process.exit(0);
}

if (cmd !== 'check') {
  console.error('Usage: node tools/test-media-api.mjs [check|catalog]');
  process.exit(2);
}

const env = {
  APIMART_API_KEY: process.env.APIMART_API_KEY || '',
  KIE_API_KEY: process.env.KIE_API_KEY || ''
};

let checkedAny = false;
let failed = false;

for (const [provider, envName] of [['apimart', 'APIMART_API_KEY'], ['kie', 'KIE_API_KEY']]) {
  const key = env[envName].trim();
  if (!key) {
    console.log(`[SKIP] ${provider}: ${envName} chưa được đặt trong biến môi trường.`);
    continue;
  }
  checkedAny = true;
  try {
    const result = await checkMediaProviderKey(provider, env);
    if (result.ok) {
      const detail = provider === 'apimart'
        ? `models=${result.modelsCount}`
        : `credits=${result.credits ?? 'n/a'}`;
      console.log(`[PASS] ${provider}: key hợp lệ (0 đồng) · ${detail}`);
    } else {
      failed = true;
      console.error(`[FAIL] ${provider}: status=${result.status} (HTTP/code=${result.httpStatus ?? result.providerCode ?? 'n/a'})`);
    }
  } catch (error) {
    failed = true;
    console.error(`[FAIL] ${provider}: ${error.code || 'error'} — ${error.message}`);
  }
}

if (!checkedAny) {
  console.log('Chưa có key nào được truyền. Ví dụ PowerShell:');
  console.log('  $env:APIMART_API_KEY="sk-..."; $env:KIE_API_KEY="..."; node tools/test-media-api.mjs check');
  process.exit(0);
}

process.exit(failed ? 1 : 0);
