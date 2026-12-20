import assert from 'node:assert/strict';
import {
  buildModelPriceComparison,
  planContinuousVideoSegments,
  validateVideoSegments
} from '../integrations/video-segment-planner.mjs';
import { evaluateAhmcPack } from '../integrations/ahmc-gate.mjs';
import { handleJsonRpc, TOOLS } from '../mcp/creative-hook-lab-mcp.mjs';

// 1. Model Price Comparison (Image)
const imgPricing = buildModelPriceComparison({ mediaType: 'image' });
assert.equal(imgPricing.mediaType, 'image');
assert.ok(imgPricing.models.length >= 4, `Expected >=4 image models, got ${imgPricing.models.length}`);
assert.ok(imgPricing.cheapestModel && imgPricing.cheapestModel.estimatedTotalUsd > 0);
const gpt25 = imgPricing.models.find((m) => m.modelId === 'gpt-image-2.5-flare');
assert.ok(gpt25, 'Expected gpt-image-2.5-flare in image price matrix');
assert.equal(gpt25.measuredUnitUsd, 0.0341);
assert.equal(gpt25.catalogUnitUsd, 0.0085);
const kieH3Img = imgPricing.models.find((m) => m.provider === 'kie' && m.modelId === 'minimax-h3/image-edit');
const apiH3Img = imgPricing.models.find((m) => m.provider === 'apimart' && m.modelId === 'minimax-h3-image');
assert.ok(kieH3Img && apiH3Img, 'Expected both KIE and APIMart MiniMax H3 Image in image price matrix');
assert.equal(kieH3Img.catalogUnitUsd, 0.009);
assert.equal(apiH3Img.catalogUnitUsd, 0.0189);
assert.ok(kieH3Img.estimatedTotalUsd < apiH3Img.estimatedTotalUsd, 'KIE MiniMax H3 Image must rank cheaper than APIMart');

// 2. Model Price Comparison (Video 15s, 30s, 45s, 60s)
for (const dur of [15, 30, 45, 60]) {
  const vidPricing = buildModelPriceComparison({ mediaType: 'video', durationSeconds: dur });
  assert.equal(vidPricing.mediaType, 'video');
  assert.equal(vidPricing.durationSeconds, dur);
  assert.equal(vidPricing.clipCount, dur / 15);
  assert.equal(vidPricing.stitchRequired, dur > 15);
  assert.ok(vidPricing.cheapestModel, `Expected cheapest video model for ${dur}s`);
  assert.match(vidPricing.cheapestModel.modelId, /omni/i, `Expected Omni Flash 1.2 to be cheapest for ${dur}s, got ${vidPricing.cheapestModel.modelId}`);
  assert.equal(vidPricing.cheapestModel.estimatedTotalUsd, Number((0.02 * dur).toFixed(4)));
  const kieH3 = vidPricing.models.find((m) => m.provider === 'kie' && m.modelId === 'minimax-h3/reference-to-video');
  const apiH3 = vidPricing.models.find((m) => m.provider === 'apimart' && m.modelId === 'MiniMax-H3');
  const apiH3Max = vidPricing.models.find((m) => m.provider === 'apimart' && m.modelId === 'MiniMax-H3-Max');
  const hailuoFast = vidPricing.models.find((m) => m.provider === 'apimart' && m.modelId === 'MiniMax-Hailuo-2.3-Fast');
  assert.ok(kieH3 && apiH3 && apiH3Max && hailuoFast, `Expected all 4 MiniMax video models for ${dur}s`);
  assert.equal(kieH3.estimatedTotalUsd, Number((0.04 * dur).toFixed(4)));
  assert.equal(apiH3Max.estimatedTotalUsd, Number((0.0571 * dur).toFixed(4)));
  assert.equal(apiH3.estimatedTotalUsd, Number((0.0914 * dur).toFixed(4)));
  assert.equal(hailuoFast.maxClipS, 10);
}

// 3. Seamless Multi-Clip Continuity Planner (15s = 1, 30s = 2x15s, 45s = 3x15s, 60s = 4x15s)
for (const dur of [15, 30, 45, 60]) {
  const plan = planContinuousVideoSegments({
    durationSeconds: dur,
    concept: {
      id: 'C01',
      name: 'Test Cà Chua Chín Sương Mềm',
      hook3s: 'Cọ chà lưng bạn đang dùng có làm rát da mỗi tối?',
      meatScript: 'Lướt nhẹ đầu cọ tròn Sương Mềm trên vỏ cà chua chín.',
      cta5: 'Bấm giỏ hàng góc trái chọn bản Chuẩn 139k hôm nay.'
    },
    productTruth: {
      identity: 'Cây chà lưng tre nguyên khối đầu tròn rộng Sương Mềm',
      must_keep: ['Đầu tròn rộng ~8.5cm', '1 mặt lông mật độ dày', 'Cán tre liền khối 40cm'],
      forbidden_changes: ['No detachable head seam', 'No double-sided bristles']
    },
    referenceSlots: [8, 9, 10, 11]
  });
  assert.equal(plan.target_duration_s, dur);
  assert.equal(plan.clip_count, dur / 15);
  assert.equal(plan.segments.length, dur / 15);
  assert.equal(plan.stitch_required, dur > 15);
  assert.ok(plan.continuity_bible.product_geometry_lock.includes('Đầu tròn rộng'));
  const check = validateVideoSegments(plan.segments, dur);
  assert.equal(check.valid, true, `Expected valid segments for ${dur}s, got: ${check.errors.join('; ')}`);
  if (dur > 15) {
    assert.ok(plan.segments[1].start_frame_anchor.includes('Clip #1'), 'Clip #2 must anchor to Clip #1 end frame');
    assert.ok(plan.segments[0].end_frame_handoff.includes('Clip #2'), 'Clip #1 must handoff to Clip #2');
  }
}

// 4. Negative check: missing continuity anchor fails validateVideoSegments
const badCheck = validateVideoSegments([
  { clip_index: 1, t_start: 0, t_end: 15, duration_s: 15, segment_prompt: 'clip 1', end_frame_handoff: '' },
  { clip_index: 2, t_start: 15, t_end: 30, duration_s: 15, segment_prompt: 'clip 2', start_frame_anchor: '' }
], 30);
assert.equal(badCheck.valid, false);
assert.ok(badCheck.errors.some((e) => e.includes('end_frame_handoff')));
assert.ok(badCheck.errors.some((e) => e.includes('start_frame_anchor')));

// 5. AHMC Gate rejects 45s variant whose video_segments count != 3
const visualHooks = ['demonstration cut', 'before/after split', 'pattern-interrupt frame-1', 'hands-only POV', 'unboxing + ASMR', 'price reveal'];
const tiers = ['Unaware', 'Problem Aware', 'Solution Aware', 'Product Aware', 'Most Aware', 'Problem Aware'];
const sample45sBadPack = {
  pack_version: 'chl-ahmc-concept-pack/1.0',
  skill: 'ad-hook-meat-cta-engine@1.1-hub',
  sku: 'TM-SUONGMEM-PRO',
  product_truth: {
    identity: 'Cây chà lưng tre nguyên khối đầu tròn rộng Sương Mềm',
    dimensions: { total_length_cm: 40, head_length_cm: 8.5, handle_to_head_ratio: 3.1 },
    use_orientation: { contactFace: 'bristles', oppositeFace: 'smooth bamboo', cameraSees: '3/4', failCondition: 'double-sided' },
    must_keep: ['Đầu tròn rộng ~8.5cm', '1 mặt lông mật độ dày', 'Cán tre liền khối 40cm'],
    forbidden_changes: ['No detachable head seam', 'No double-sided bristles']
  },
  concepts: [
    { id: 'K1', dong_co: 'bảo vệ da', rao_can: 'rát', loi_ich: 'êm', anxiety_go: 'demo', goc_mo: 'demo' },
    { id: 'K2', dong_co: 'giá trị', rao_can: 'đắt', loi_ich: 'tiết kiệm', anxiety_go: 'bảng giá', goc_mo: 'uu dai' },
    { id: 'K3', dong_co: 'nghi thức spa', rao_can: 'trơn tay', loi_ich: 'thư giãn', anxiety_go: 'demo tay ướt', goc_mo: 'cam xuc' }
  ],
  meats: [
    { id: 'M1', format: 'demonstration', chat_lieu: ['problem', 'solution'], bang_chung: ['QC cà chua'] },
    { id: 'M2', format: 'educational', chat_lieu: ['offer'], bang_chung: ['giá 139.000'] },
    { id: 'M3', format: 'story', chat_lieu: ['product'], bang_chung: ['S0 ảnh thật'] }
  ],
  ctas: [
    { id: 'C1', what: 'Bấm giỏ', why: 'êm', when: '30 ngày', easy: '1 chạm', next: 'giao hộp' },
    { id: 'C2', what: 'Comment', why: 'link', when: '30 ngày', easy: '1 từ', next: 'DM' }
  ],
  variants: visualHooks.map((vh, i) => ({
    id: `C0${i + 1}`,
    concept: ['K1', 'K2', 'K3'][i % 3],
    hook_id: `H0${i + 1}`,
    hook_text: i === 0 ? 'Bạn có để ý góc nhà tắm?' : `Hook khác biệt số ${i + 1}`,
    visual_hook: vh,
    visual_family: `family ${i + 1}`,
    awareness: tiers[i],
    meat_id: ['M1', 'M2', 'M3'][i % 3],
    cta_id: i % 2 ? 'C2' : 'C1',
    truc_doi: 'hook',
    subtitle: `Góc riêng ${i + 1}`,
    score: { S: 9, C: 9, O: 9, R: 9, E: 9 },
    image_prompt: 'full 40 cm bamboo brush with wide circular round head',
    requires_unverified_claim: false,
    ...(i === 0 ? { target_duration_s: 45, video_segments: [{ clip_index: 1, t_start: 0, t_end: 15, duration_s: 15, segment_prompt: 'only 1 clip' }] } : {})
  }))
};
const gateFail = evaluateAhmcPack(sample45sBadPack);
assert.equal(gateFail.pass, false, 'AHMC gate must fail 45s variant with only 1 segment');
assert.ok(gateFail.errors.some((e) => e.includes('3 clips')), `Expected 3 clips error, got: ${gateFail.errors.join(' | ')}`);

// Fix C01 with valid 3x15s segments → PASS
sample45sBadPack.variants[0].video_segments = planContinuousVideoSegments({
  durationSeconds: 45,
  concept: { id: 'C01', hook3s: sample45sBadPack.variants[0].hook_text, meatScript: 'Demo cà chua chín', cta5: 'Bấm giỏ hàng' },
  productTruth: sample45sBadPack.product_truth,
  referenceSlots: [8, 9, 10, 11]
}).segments;
const gatePass = evaluateAhmcPack(sample45sBadPack);
assert.equal(gatePass.pass, true, `Expected PASS after attaching 3x15s segments, got: ${gatePass.errors.join(' | ')}`);

// 6. Verify 38 MCP tools + live JSON-RPC calls for chl_compare_model_prices & chl_plan_video_segments
assert.equal(TOOLS.length, 38, `Expected 38 MCP tools, got ${TOOLS.length}`);
const priceRpc = await handleJsonRpc({
  id: 101,
  method: 'tools/call',
  params: { name: 'chl_compare_model_prices', arguments: { media_type: 'video', duration_seconds: 45 } }
});
assert.equal(priceRpc.result.isError, undefined);
const priceParsed = JSON.parse(priceRpc.result.content[0].text);
assert.equal(priceParsed.clipCount, 3);
assert.match(priceParsed.cheapestModel.modelId, /omni/i);

const segRpc = await handleJsonRpc({
  id: 102,
  method: 'tools/call',
  params: {
    name: 'chl_plan_video_segments',
    arguments: {
      duration_seconds: 60,
      concept_id: 'C01',
      hook_3s: 'Hook test 60s',
      meat_script: 'Meat test 60s',
      cta_5: 'CTA test 60s'
    }
  }
});
assert.equal(segRpc.result.isError, undefined);
const segParsed = JSON.parse(segRpc.result.content[0].text);
assert.equal(segParsed.clip_count, 4);
assert.equal(segParsed.segments.length, 4);

console.log('VIDEO_SEGMENTS_PRICING_TEST_OK', {
  tools: TOOLS.length,
  imageModels: imgPricing.models.length,
  cheapest45s: `${priceParsed.cheapestModel.provider}:${priceParsed.cheapestModel.modelId} ($${priceParsed.cheapestModel.estimatedTotalUsd})`,
  segments60s: segParsed.segments.length
});
