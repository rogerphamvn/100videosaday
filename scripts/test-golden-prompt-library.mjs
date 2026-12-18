import assert from 'node:assert/strict';
import {
  PRODUCTION_STAGE_POLICY,
  buildCompiledPreview,
  buildPromotePayload,
  extractLessonsTags,
  inferStageTier,
  summarizeGoldenLibrary
} from '../integrations/golden-prompt-library.mjs';
import { handleJsonRpc, TOOLS } from '../mcp/creative-hook-lab-mcp.mjs';

// 1. Verify active 2-Stage Production Policy
assert.equal(PRODUCTION_STAGE_POLICY.imageDefault.provider, 'apimart');
assert.equal(PRODUCTION_STAGE_POLICY.imageDefault.modelId, 'gpt-image-2.5-flare');
assert.equal(PRODUCTION_STAGE_POLICY.videoDraft720p.provider, 'apimart');
assert.equal(PRODUCTION_STAGE_POLICY.videoDraft720p.modelId, 'gemini-omni-1.2-flash');
assert.equal(PRODUCTION_STAGE_POLICY.videoDraft720p.resolution, '720p');
assert.ok(PRODUCTION_STAGE_POLICY.videoPromote2kPresets.some((p) => p.provider === 'kie' && p.modelId === 'minimax-h3/reference-to-video' && p.resolution === '2K'));
assert.ok(PRODUCTION_STAGE_POLICY.videoPromote2kPresets.some((p) => p.provider === 'apimart' && p.modelId === 'MiniMax-H3' && p.resolution === '2K'));

// 2. Verify stage tier inference
assert.equal(inferStageTier('image', '1k', 'gpt-image-2.5-flare'), 'image_verified');
assert.equal(inferStageTier('video', '720p', 'gemini-omni-1.2-flash'), '720p_verified');
assert.equal(inferStageTier('video', '2K', 'minimax-h3/reference-to-video'), '2k_promoted');
assert.equal(inferStageTier('video', '1080P', 'happywan-prime'), 'premium_promoted');

// 3. Verify lesson extraction & compiled preview from Mega/Negative JSON
const sampleMega = {
  mediaType: 'video',
  sourceEvidence: [
    { evidenceId: 'ev_1', slot: 8, kind: 'product_photo' },
    { evidenceId: 'ev_2', slot: 9, kind: 'product_photo' },
    { evidenceId: 'ev_3', slot: 10, kind: 'product_photo' }
  ],
  productLock: {
    identity: 'Cây Chà Lưng Sương Mềm tre 40cm liền khối',
    geometry: ['Cán tre 40cm thẳng liền khối', 'Đầu tròn rộng 8.5cm 1 mặt lông'],
    distinctiveFeatures: ['Vòng dây đay quấn cổ'],
    useOrientation: {
      contactFace: 'Mặt lông mềm 0.08mm áp vào da lưng',
      oppositeFace: 'Mặt lưng gỗ tre trơn',
      cameraSees: 'Góc 3/4 nhìn thấy mặt lưng tre và đầu lông tiếp xúc nhẹ',
      failCondition: 'Không được xoay mặt lông ra ngoài hoặc gắn 2 mặt lông'
    }
  },
  creative: {
    durationS: 15,
    shots: [{ startS: 0, endS: 15, visual: 'Test cà chua chín bằng sợi 0.08mm mềm mịn không trầy vỏ.' }]
  },
  output: { aspectRatio: '9:16', widthPx: 1080, heightPx: 1920 }
};
const sampleNeg = {
  constraints: [
    { severity: 'hard', category: 'product_identity', instruction: 'No double-sided bristles' },
    { severity: 'hard', category: 'product_geometry', instruction: 'No detachable head seam' },
    { severity: 'hard', category: 'compliance', instruction: 'No medical symbols' }
  ]
};

const tags = extractLessonsTags({
  megaPrompt: sampleMega,
  negativePrompt: sampleNeg,
  mediaType: 'video',
  modelId: 'gemini-omni-1.2-flash',
  stageTier: '720p_verified',
  extraTags: ['tt06_clean']
});
assert.ok(tags.includes('stage:720p_verified'));
assert.ok(tags.includes('pass_e_orientation_lock'));
assert.ok(tags.includes('s0_refs:3'));
assert.ok(tags.includes('neg_guardrails:3'));
assert.ok(tags.includes('tt06_clean'));

const preview = buildCompiledPreview(sampleMega);
assert.match(preview, /0-15s: Test cà chua chín/);

// 4. Verify 1-click Promote 720p -> 2K payload preserves exact Mega/Negative JSON & Product Lock
const promote = buildPromotePayload({
  id: 'gpl_test_1',
  conceptId: 'C01',
  skuCode: 'TM-SUONGMEM-PRO',
  aspectRatio: '9:16',
  durationS: 15,
  referenceSlots: [8, 9, 10],
  productLock: sampleMega.productLock,
  megaPrompt: sampleMega,
  negativePrompt: sampleNeg
}, 'kie-minimax-h3-2k');

assert.equal(promote.promotedFromId, 'gpl_test_1');
assert.equal(promote.provider, 'kie');
assert.equal(promote.modelId, 'minimax-h3/reference-to-video');
assert.equal(promote.parameters.resolution, '2K');
assert.equal(promote.parameters.generateAudio, true);
assert.deepEqual(promote.referenceSlots, [8, 9, 10]);
assert.equal(promote.negativeConstraints.length, 3);

// 5. Verify summary stats
const summary = summarizeGoldenLibrary([
  { skuCode: 'TM-SUONGMEM-PRO', conceptId: 'C01', stageTier: 'image_verified', measuredUsd: 0.0341, promotedCount: 1, lessonsTags: ['pass_e_orientation_lock'] },
  { skuCode: 'TM-SUONGMEM-PRO', conceptId: 'C01', stageTier: '720p_verified', measuredUsd: 0.3, promotedCount: 2, lessonsTags: ['pass_e_orientation_lock', 'stage:720p_verified'] },
  { skuCode: 'TM-SUONGMEM-PRO', conceptId: 'C01', stageTier: '2k_promoted', measuredUsd: 0.975, promotedCount: 0, lessonsTags: ['stage:2k_promoted'] }
]);
assert.equal(summary.total, 3);
assert.equal(summary.imageVerified, 1);
assert.equal(summary.videoDraft720p, 1);
assert.equal(summary.videoPromoted2k, 1);
assert.equal(summary.totalPromotions, 3);
assert.equal(summary.totalMeasuredUsd, 1.3091);

// 6. Verify MCP tools #28 & #29 registered and callable via mocked fetch
assert.equal(TOOLS.length, 29);
assert.ok(TOOLS.some((t) => t.name === 'chl_save_golden_prompt'));
assert.ok(TOOLS.some((t) => t.name === 'chl_list_golden_prompts'));

const captured = [];
const mockFetch = async (url, init) => {
  captured.push({ url, method: init.method, body: init.body ? JSON.parse(init.body) : null });
  return {
    ok: true,
    status: 200,
    json: async () => ({ ok: true, entries: [], summary: { total: 0 }, insertedCount: 4 })
  };
};

const listRpc = await handleJsonRpc(
  { id: 201, method: 'tools/call', params: { name: 'chl_list_golden_prompts', arguments: { project_id: 'proj_test', stage_tier: '720p_verified' } } },
  { fetchImpl: mockFetch, env: { EVG_TOKEN: 'test-token-1234567890' } }
);
assert.equal(listRpc.result.isError, undefined);
assert.match(captured[0].url, /\/api\/integrations\/mcp\/golden-prompts\?projectId=proj_test&stageTier=720p_verified$/);

const bfRpc = await handleJsonRpc(
  { id: 202, method: 'tools/call', params: { name: 'chl_save_golden_prompt', arguments: { project_id: 'proj_test', backfill: true } } },
  { fetchImpl: mockFetch, env: { EVG_TOKEN: 'test-token-1234567890' } }
);
assert.equal(bfRpc.result.isError, undefined);
assert.match(captured[1].url, /\/api\/integrations\/mcp\/golden-prompts\/backfill$/);
assert.equal(captured[1].body.projectId, 'proj_test');

console.log('GOLDEN PROMPT LIBRARY & 2-STAGE 720p->2K TESTS PASSED');
