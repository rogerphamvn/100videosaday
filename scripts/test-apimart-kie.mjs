import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import {
  checkMediaProviderKey,
  compileMediaInput,
  discoverMediaModels,
  extractMediaResult,
  mediaProviderInternals,
  pollMedia,
  submitMedia,
  validateProviderAssetUrl
} from '../integrations/media-providers.mjs';
import { preflightWorkflowProviders } from '../integrations/provider-preflight.mjs';
import { analyzeProduct, workflowProviderReadiness } from '../integrations/workflow-providers.mjs';
import { credentialMetadata, saveCredential, withProviderCredentials } from '../cloudflare/provider-credentials.mjs';
import { handleMedia } from '../cloudflare/media-runtime.mjs';

const APIMART_SECRET = 'sk-apimart-test-secret-0123456789abcdef';
const KIE_SECRET = 'kie-test-secret-0123456789abcdef';
const SAMPLE_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

function makePromptPair(mediaType, durationS = 15) {
  return {
    megaPrompt: {
      promptId: 'prompt_test_1',
      mediaType,
      productLock: {
        identity: 'Xịt khử mùi T3 50ml',
        geometry: 'Chai hình trụ vòi xịt kim loại',
        materials: ['Thủy tinh mờ', 'Vòi nhôm bạc'],
        packaging: 'Hộp giấy trắng có mã T3-SPRAY',
        logo: 'T3 SPRAY in đậm mặt trước',
        exactText: ['T3', 'SPRAY · 50ML', 'KHÔNG CỒN']
      },
      strategy: {
        objective: 'Chứng minh khử mùi 24h không ố áo',
        audience: { statement: 'Nhân viên văn phòng mặc áo sáng màu' },
        motivator: { statement: 'Tự tin cả ngày không sợ ố vàng' },
        painPoint: { statement: 'Xịt có cồn gây ố áo và khô da' },
        useCase: { statement: 'Xịt trước khi đi làm buổi sáng' },
        hook: { mechanism: 'So sánh trực quan trên vải trắng', promise: 'Khô thoáng 24h không vết ố' }
      },
      taste: {
        direction: 'Editorial botanical studio',
        mood: 'Sạch sẽ, đáng tin cậy',
        palette: ['Trắng ngà', 'Xanh rừng'],
        lighting: 'Ánh sáng ban ngày mềm',
        photography: 'Cận sản phẩm 50mm',
        antiGenericRules: ['Không nền neon giả tạo']
      },
      creative: mediaType === 'image'
        ? {
            scene: 'Bàn đá travertine cạnh lá xanh',
            composition: 'Chai T3 trung tâm tỷ lệ 9:16',
            camera: '50mm f/2.8',
            subjectAction: 'Chai đứng vững trên bệ đá',
            supportingProps: ['Bệ đá travertine'],
            textOverlays: [{ placement: 'top', exactText: 'KHÔNG CỒN · KHÔNG Ố ÁO' }]
          }
        : {
            durationS,
            fps: 24,
            continuityRules: ['Giữ nguyên nhãn T3 SPRAY xuyên suốt'],
            audioPolicy: { voiceover: false, sfx: ['soft spray'] },
            shots: [
              { shotId: 'S1', startS: 0, endS: 3, visual: 'Cận chai T3 trên bệ đá', camera: 'push-in', action: 'Xịt sương mịn', continuity: ['Nhãn T3 rõ'], audio: [], textOverlays: [{ exactText: 'Khử mùi 24h không cồn' }] },
              { shotId: 'S2', startS: 3, endS: durationS, visual: 'Kiểm chứng trên vải trắng sạch', camera: 'static macro', action: 'Vải khô thoáng không ố', continuity: ['Màu chai chuẩn'], audio: [], textOverlays: [] }
            ]
          },
      output: { aspectRatio: '9:16', widthPx: 1080, heightPx: 1920, colorSpace: 'sRGB' }
    },
    negativePrompt: {
      mediaType,
      constraints: [
        { severity: 'critical', category: 'product_truth', instruction: 'Không đổi chữ nhãn T3 SPRAY' },
        { severity: 'high', category: 'quality', instruction: 'Không mờ, không sai bàn tay' }
      ]
    }
  };
}

// 1. Verify all 10 documented models on APIMart + 7 models on KIE
const apimartExpected = [
  ['video', 'kling-v4.5-preview'],
  ['video', 'seedance-2.5'],
  ['video', 'seedance-2-5-flash'],
  ['video', 'kling-v4'],
  ['video', 'gemini-omni-1.2-flash'],
  ['video', 'happywan'],
  ['video', 'happywan-prime'],
  ['image', 'gpt-image-2.6-flare'],
  ['image', 'gpt-image-2.6-sunburst'],
  ['image', 'gpt-image-2.6-ext'],
  ['image', 'muse-image-2-ext'],
  ['image', 'gpt-image-2.5-flare'],
  ['image', 'gpt-image-2.5-flare-ext'],
  ['image', 'gemini-nano-banana-3'],
  ['image', 'qwen-image-3.0']
];
for (const [mediaType, modelId] of apimartExpected) {
  const entry = mediaProviderInternals.adapterFor('apimart', mediaType, modelId);
  assert.ok(entry, `APIMart missing ${mediaType}:${modelId}`);
  assert.equal(entry.adapterImplemented, true, `APIMart ${modelId} must be runnable`);
}
const kieExpected = [
  ['video', 'bytedance/seedance-2-5'],
  ['video', 'bytedance/seedance-2-5-flash'],
  ['video', 'kling-4.0/reference-to-video'],
  ['video', 'google/gemini-omni-flash-1-2'],
  ['image', 'gpt-image-2-5-flare-text-to-image'],
  ['image', 'nano-banana-3'],
  ['image', 'qwen3/text-to-image']
];
for (const [mediaType, modelId] of kieExpected) {
  const entry = mediaProviderInternals.adapterFor('kie', mediaType, modelId);
  assert.ok(entry, `KIE missing ${mediaType}:${modelId}`);
  assert.equal(entry.adapterImplemented, true, `KIE ${modelId} must be runnable`);
}

// 2. AES-GCM Provider Vault + D1 migration 0011 persistence & AAD isolation for apimart + kie
{
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (const name of [
    '0001_auth.sql',
    '0002_production.sql',
    '0003_workflow.sql',
    '0006_provider_credentials.sql',
    '0008_media_runtime.sql',
    '0011_apimart_kie_providers.sql'
  ]) {
    db.exec(readFileSync(new URL('../cloudflare/migrations/' + name, import.meta.url), 'utf8'));
  }
  class Statement {
    constructor(sql, values = []) { Object.assign(this, { sql, values }); }
    bind(...values) { return new Statement(this.sql, values); }
    async first() { return db.prepare(this.sql).get(...this.values) || null; }
    async all() { return { results: db.prepare(this.sql).all(...this.values) }; }
    async run() { const r = db.prepare(this.sql).run(...this.values); return { success: true, meta: { changes: Number(r.changes) } }; }
  }
  const env = {
    AUTH_DB: { prepare: (sql) => new Statement(sql) },
    PROVIDER_VAULT_KEY: 'cd'.repeat(32)
  };
  const meta1 = await saveCredential(env, { provider: 'apimart', apiKey: APIMART_SECRET });
  const meta2 = await saveCredential(env, { provider: 'kie', apiKey: KIE_SECRET });
  assert.equal(meta1.providers.find((p) => p.provider === 'apimart')?.source, 'vault');
  assert.equal(meta2.providers.find((p) => p.provider === 'kie')?.source, 'vault');
  assert.ok(!JSON.stringify(meta2).includes(APIMART_SECRET));
  assert.ok(!JSON.stringify(meta2).includes(KIE_SECRET));

  const hydrated = await withProviderCredentials(env, ['apimart', 'kie']);
  assert.equal(hydrated.APIMART_API_KEY, APIMART_SECRET);
  assert.equal(hydrated.KIE_API_KEY, KIE_SECRET);

  // Verify media_node_settings accepts apimart and kie after migration 0011
  const now = Math.floor(Date.now() / 1000);
  db.prepare('INSERT INTO production_projects(id, name, product, market, created_at, updated_at) VALUES(?,?,?,?,?,?)')
    .run('proj_test_1', 'Test T3', 'T3-SPRAY', 'VN', now, now);
  const saveRes = await handleMedia(new Request('https://studio.example/api/media/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ projectId: 'proj_test_1', nodeId: 'video', provider: 'apimart', mediaType: 'video', modelId: 'seedance-2.5', parameters: { duration: 15, totalDuration: 15, aspectRatio: '9:16' } })
  }), {
    ...hydrated,
    MEDIA_FETCH: async () => Response.json({ data: [{ id: 'seedance-2.5' }] })
  });
  assert.equal(saveRes.status, 200);
  const savedBody = await saveRes.json();
  assert.equal(savedBody.setting.provider, 'apimart');
  assert.equal(savedBody.setting.modelId, 'seedance-2.5');

  const saveKieRes = await handleMedia(new Request('https://studio.example/api/media/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ projectId: 'proj_test_1', nodeId: 'image', provider: 'kie', mediaType: 'image', modelId: 'nano-banana-3', parameters: { aspectRatio: '9:16', resolution: '2K' } })
  }), {
    ...hydrated,
    MEDIA_FETCH: async () => Response.json({ code: 200, data: 80 })
  });
  assert.equal(saveKieRes.status, 200);
  const savedKieBody = await saveKieRes.json();
  assert.equal(savedKieBody.setting.provider, 'kie');
  assert.equal(savedKieBody.setting.modelId, 'nano-banana-3');

  // Preflight presence reports apimart & kie without making paid calls
  const preflight = await preflightWorkflowProviders(hydrated, { fetchImpl: async () => { throw new Error('must not call fetch without openrouter'); } });
  assert.equal(preflight.apimart.status, 'configured_unverified');
  assert.equal(preflight.kie.status, 'configured_unverified');
  assert.ok(!JSON.stringify(preflight).includes(APIMART_SECRET));
  assert.ok(!JSON.stringify(preflight).includes(KIE_SECRET));
}

// 3. Free key verification & catalog discovery (APIMart /models & KIE /chat/credit)
{
  const env = { APIMART_API_KEY: APIMART_SECRET, KIE_API_KEY: KIE_SECRET };
  const apimartCheck = await checkMediaProviderKey('apimart', env, {
    fetchImpl: async (url, init) => {
      assert.equal(url, 'https://api.apimart.ai/v1/models');
      assert.equal(init.headers.Authorization, `Bearer ${APIMART_SECRET}`);
      return Response.json({ data: [{ id: 'seedance-2.5' }, { id: 'gemini-nano-banana-3' }] });
    }
  });
  assert.deepEqual(apimartCheck, { ok: true, provider: 'apimart', status: 'verified', modelsCount: 2 });

  const kieCheck = await checkMediaProviderKey('kie', env, {
    fetchImpl: async (url, init) => {
      assert.equal(url, 'https://api.kie.ai/api/v1/chat/credit');
      assert.equal(init.headers.Authorization, `Bearer ${KIE_SECRET}`);
      return Response.json({ code: 200, data: 80 });
    }
  });
  assert.deepEqual(kieCheck, { ok: true, provider: 'kie', status: 'verified', credits: 80 });

  const kieBad = await checkMediaProviderKey('kie', env, {
    fetchImpl: async () => Response.json({ code: 401, msg: 'invalid key' })
  });
  assert.equal(kieBad.ok, false);
  assert.equal(kieBad.status, 'key_rejected');

  const apimartFallback = await discoverMediaModels('apimart', 'video', {}, { allowFallback: true });
  assert.equal(apimartFallback.source, 'curated_fallback');
  assert.equal(apimartFallback.warning, 'media_provider_not_configured');
  assert.equal(apimartFallback.models.length, 11);
  assert.ok(apimartFallback.models.some((m) => m.modelId === 'happywan-prime' && m.adapterImplemented));
  assert.ok(apimartFallback.models.some((m) => m.modelId === 'muse-video-2-ext' && m.adapterImplemented));
  const apimartImgFallback = await discoverMediaModels('apimart', 'image', {}, { allowFallback: true });
  assert.ok(apimartImgFallback.models.some((m) => m.modelId === 'gpt-image-2.6-flare' && m.adapterImplemented));

  const kieLive = await discoverMediaModels('kie', 'image', env, {
    fetchImpl: async () => Response.json({ code: 200, data: 80 })
  });
  assert.equal(kieLive.source, 'live_provider_catalog');
  assert.equal(kieLive.models.length, 4);
}

// 4. APIMart image + video compile, submit, poll, extract & URL validation
{
  const sources = [{ kind: 'product', source_slot: 1, data_url: SAMPLE_PNG }];
  const env = { APIMART_API_KEY: APIMART_SECRET };

  const imgInput = compileMediaInput(makePromptPair('image'), { provider: 'apimart', mediaType: 'image', modelId: 'gemini-nano-banana-3', parameters: { aspectRatio: '9:16', resolution: '2K' } }, sources);
  assert.equal(imgInput.size, '9:16');
  assert.equal(imgInput.resolution, '2k');
  assert.equal(imgInput.n, 1);
  assert.deepEqual(imgInput.image_urls, [SAMPLE_PNG]);
  assert.match(imgInput.prompt, /NEGATIVE CONSTRAINTS:/);

  const vidInput = compileMediaInput(makePromptPair('video', 15), { provider: 'apimart', mediaType: 'video', modelId: 'seedance-2.5', parameters: { aspectRatio: '9:16', duration: 15, resolution: '720p' } }, sources);
  assert.equal(vidInput.size, '9:16');
  assert.equal(vidInput.duration, 15);
  assert.equal(vidInput.resolution, '720p');
  assert.deepEqual(vidInput.image_urls, [SAMPLE_PNG]);

  const submitted = await submitMedia('apimart', 'video', 'seedance-2.5', vidInput, env, {
    fetchImpl: async (url, init) => {
      if (url === 'https://api.apimart.ai/v1/uploads/images?retention_days=3') {
        assert.equal(init.headers.Authorization, `Bearer ${APIMART_SECRET}`);
        return Response.json({ url: 'https://cdn.apimart.ai/uploads/ref_s0_1.png', retention_days: 3 });
      }
      assert.equal(url, 'https://api.apimart.ai/v1/videos/generations');
      assert.equal(init.headers.Authorization, `Bearer ${APIMART_SECRET}`);
      const parsed = JSON.parse(init.body);
      assert.equal(parsed.model, 'seedance-2.5');
      assert.deepEqual(parsed.image_urls, ['https://cdn.apimart.ai/uploads/ref_s0_1.png']);
      return Response.json({ code: 200, data: [{ task_id: 'task_apimart_123', status: 'submitted' }] });
    }
  });
  assert.equal(submitted.providerJobId, 'task_apimart_123');
  assert.equal(submitted.synchronous, false);

  const polled = await pollMedia('apimart', 'video', 'seedance-2.5', 'task_apimart_123', env, {
    fetchImpl: async (url) => {
      assert.equal(url, 'https://api.apimart.ai/v1/tasks/task_apimart_123');
      return Response.json({
        code: 200,
        data: {
          status: 'completed',
          usage: { cost: 0.42 },
          result: { videos: [{ url: ['https://cdn.apimart.ai/out/video_1.mp4'] }] }
        }
      });
    }
  });
  assert.equal(polled.status, 'complete');
  const extracted = extractMediaResult('apimart', 'video', polled.payload);
  assert.equal(extracted.actualUsd, 0.42);
  assert.deepEqual(extracted.urls, ['https://cdn.apimart.ai/out/video_1.mp4']);
  assert.equal(validateProviderAssetUrl('apimart', extracted.urls[0]).hostname, 'cdn.apimart.ai');
}

// 5. KIE image + video compile, submit, HTTP-200 error code, poll, extract & URL validation
{
  const sources = [{ kind: 'product', source_slot: 1, data_url: SAMPLE_PNG }];
  const env = { KIE_API_KEY: KIE_SECRET };

  const imgInput = compileMediaInput(makePromptPair('image'), { provider: 'kie', mediaType: 'image', modelId: 'nano-banana-3', parameters: { aspectRatio: '9:16', resolution: '2k' } }, sources);
  assert.equal(imgInput.aspect_ratio, '9:16');
  assert.equal(imgInput.resolution, '2K');
  assert.deepEqual(imgInput.image_input, [SAMPLE_PNG]);

  const vidInput = compileMediaInput(makePromptPair('video', 15), { provider: 'kie', mediaType: 'video', modelId: 'kling-4.0/reference-to-video', parameters: { aspectRatio: '9:16', duration: 15, resolution: '720p' } }, sources);
  assert.equal(vidInput.aspect_ratio, '9:16');
  assert.equal(vidInput.duration, 15);
  assert.equal(vidInput.first_frame_url, SAMPLE_PNG);
  assert.deepEqual(vidInput.reference_image_urls, [SAMPLE_PNG]);

  await assert.rejects(
    submitMedia('kie', 'image', 'nano-banana-3', imgInput, env, {
      fetchImpl: async (url) => {
        if (String(url).includes('file-base64-upload')) {
          return Response.json({ code: 200, data: { downloadUrl: 'https://tempfile.redpandaai.co/test-s0.png' } });
        }
        return Response.json({ code: 402, msg: 'insufficient credits' });
      }
    }),
    (err) => err?.code === 'media_submit_rejected' && err?.details?.providerStatus === 402
  );

  const submitted = await submitMedia('kie', 'image', 'nano-banana-3', imgInput, env, {
    fetchImpl: async (url, init) => {
      if (String(url).includes('file-base64-upload')) {
        assert.equal(init.headers.Authorization, `Bearer ${KIE_SECRET}`);
        return Response.json({ code: 200, data: { downloadUrl: 'https://tempfile.redpandaai.co/test-s0.png' } });
      }
      assert.equal(url, 'https://api.kie.ai/api/v1/jobs/createTask');
      assert.equal(init.headers.Authorization, `Bearer ${KIE_SECRET}`);
      const parsed = JSON.parse(init.body);
      assert.equal(parsed.model, 'nano-banana-3');
      assert.equal(parsed.input.aspect_ratio, '9:16');
      assert.deepEqual(parsed.input.image_input, ['https://tempfile.redpandaai.co/test-s0.png']);
      return Response.json({ code: 200, data: { taskId: 'kie_task_456' } });
    }
  });
  assert.equal(submitted.providerJobId, 'kie_task_456');

  const polled = await pollMedia('kie', 'image', 'nano-banana-3', 'kie_task_456', env, {
    fetchImpl: async (url) => {
      assert.equal(url, 'https://api.kie.ai/api/v1/jobs/recordInfo?taskId=kie_task_456');
      return Response.json({
        code: 200,
        data: {
          state: 'success',
          resultJson: JSON.stringify({ resultUrls: ['https://tempfile.aiquickdraw.com/f/out_1.png'] })
        }
      });
    }
  });
  assert.equal(polled.status, 'complete');
  const extracted = extractMediaResult('kie', 'image', polled.payload);
  assert.deepEqual(extracted.urls, ['https://tempfile.aiquickdraw.com/f/out_1.png']);
  assert.equal(validateProviderAssetUrl('kie', extracted.urls[0]).hostname, 'tempfile.aiquickdraw.com');
}

// 6. SSRF host validation & runtime catalog/execution-OFF guard
{
  for (const bad of [
    'http://cdn.apimart.ai/file.png',
    'https://127.0.0.1/file.png',
    'https://169.254.169.254/latest/meta-data',
    'https://evil.example/file.png',
    'https://cdn.apimart.ai:8443/file.png',
    'https://user:pass@cdn.apimart.ai/file.png'
  ]) {
    assert.throws(() => validateProviderAssetUrl('apimart', bad), (err) => err?.code === 'media_asset_url_invalid');
    assert.throws(() => validateProviderAssetUrl('kie', bad), (err) => err?.code === 'media_asset_url_invalid');
  }

  const catalogRes = await handleMedia(new Request('https://studio.example/api/media/catalog?provider=apimart&mediaType=image'), {});
  assert.equal(catalogRes.status, 200);
  const catalogBody = await catalogRes.json();
  assert.equal(catalogBody.provider, 'apimart');
  assert.equal(catalogBody.models.length, 9);

  let called = 0;
  const blockedSubmit = await handleMedia(new Request('https://studio.example/api/media/jobs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ projectId: 'proj_1', nodeId: 'image', quoteId: 'mq_1', confirmationId: 'mq_1', idempotencyKey: 'idem_1' })
  }), {
    WORKFLOW_MEDIA_EXECUTION_ENABLED: 'false',
    APIMART_API_KEY: APIMART_SECRET,
    MEDIA_FETCH: async () => { called += 1; throw new Error('must not run'); }
  });
  assert.equal(blockedSubmit.status, 409);
  assert.equal(called, 0);
}

// 6. KIE.ai Anthropic Messages API routing for Claude Opus 5.5 (WORKFLOW_OPUS_PROVIDER='kie')
{
  let capturedUrl = '';
  let capturedHeaders = null;
  let capturedBody = null;
  const kieOpusEnv = {
    WORKFLOW_AI_EXECUTION_ENABLED: 'true',
    WORKFLOW_OPUS_PROVIDER: 'kie',
    WORKFLOW_ANALYZE_MODEL_ID: 'anthropic/claude-opus-5.5',
    KIE_API_KEY: KIE_SECRET
  };
  const analysisRes = await analyzeProduct(
    {
      project: { id: 'proj_kie_opus', name: 'Xịt T3', product: 'T3-SPRAY', market: 'VN' },
      sources: [{ id: 'src_1', kind: 'product', sourceSlot: 1, mimeType: 'image/png', dataUrl: SAMPLE_PNG, filename: 'front.png' }]
    },
    kieOpusEnv,
    {
      fetchImpl: async (url, init) => {
        capturedUrl = url;
        capturedHeaders = init.headers;
        capturedBody = JSON.parse(init.body);
        return Response.json({
          id: 'msg_kie_opus_01',
          type: 'message',
          role: 'assistant',
          model: 'claude-opus-5-5',
          content: [{
            type: 'text',
            text: `Đây là kết quả phân tích sản phẩm:\n\`\`\`json\n${JSON.stringify({
              productName: 'Xịt khử mùi T3 50ml',
              category: 'Chăm sóc cá nhân',
              observedFeatures: ['Chai thủy tinh mờ 50ml', 'Vòi xịt nhôm bạc'],
              targetHypotheses: ['Nhân viên văn phòng mặc áo sáng màu'],
              painPoints: ['Xịt có cồn gây ố áo'],
              useCases: ['Xịt trước khi đi làm buổi sáng'],
              unknowns: ['Chưa có ảnh bảng thành phần mặt sau']
            })}\n\`\`\``
          }],
          usage: { input_tokens: 1200, output_tokens: 240 }
        });
      }
    }
  );
  assert.equal(capturedUrl, 'https://api.kie.ai/anthropic/v1/messages');
  assert.equal(capturedHeaders.Authorization, `Bearer ${KIE_SECRET}`);
  assert.equal(capturedHeaders['anthropic-version'], '2023-06-01');
  assert.equal(capturedBody.model, 'claude-opus-5-5');
  assert.ok(capturedBody.messages[0].content.some((b) => b.type === 'image' && b.source?.type === 'base64'), 'Must convert product photo to Anthropic base64 image block');
  assert.equal(analysisRes.provenance.provider, 'kie');
  assert.equal(analysisRes.provenance.actualModelId, 'anthropic/claude-opus-5.5');
  assert.equal(analysisRes.provenance.providerRunId, 'msg_kie_opus_01');
  assert.equal(analysisRes.output.productName, 'Xịt khử mùi T3 50ml');
  const readiness = workflowProviderReadiness(kieOpusEnv);
  assert.equal(readiness.opusProvider, 'kie');
  assert.equal(readiness.kie.configured, true);

  // Verify execution-OFF guard blocks KIE.ai Opus 5.5 calls with zero fetch
  let blockedCalls = 0;
  await assert.rejects(
    () => analyzeProduct(
      {
        project: { id: 'proj_kie_opus', name: 'Xịt T3', product: 'T3-SPRAY', market: 'VN' },
        sources: [{ id: 'src_1', kind: 'product', sourceSlot: 1, mimeType: 'image/png', dataUrl: SAMPLE_PNG, filename: 'front.png' }]
      },
      { ...kieOpusEnv, WORKFLOW_AI_EXECUTION_ENABLED: 'false' },
      { fetchImpl: async () => { blockedCalls += 1; throw new Error('must not run'); } }
    ),
    (err) => err?.code === 'ai_execution_disabled'
  );
  assert.equal(blockedCalls, 0);
}

console.log('APIMART + KIE MEDIA & OPUS 5.5 ROUTER PASS: 12 APIMart + 7 KIE models, KIE Anthropic Messages Opus 5.5 routing, AES-GCM vault, free key check, submit/poll/extract, SSRF allowlist & execution-OFF guard.');
