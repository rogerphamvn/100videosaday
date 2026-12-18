/**
 * Golden Prompt Library & 2-Stage Production Policy (v0.33.0)
 *
 * Active Owner Production Policy:
 *  - Image Keyframe: GPT Image 2.5 Flare (APIMart · 1K · ~$0.034/ảnh)
 *  - Video Stage 1 (Draft Test): Omni Flash 1.2 (APIMart · 720p · ~$0.02/s ≈ $0.30/15s)
 *  - Video Stage 2 (Promote 2K / Premium): MiniMax H3 2K (KIE ~$0.065/s), MiniMax H3 2K (APIMart),
 *    Seedance 2.5, or HappyWan Prime — replaying the EXACT verified Mega Prompt JSON + Negative Prompt JSON.
 *
 * Verified prompt pairs are saved into `golden_prompt_library` to:
 *  1) Back-fill empirical knowledge (Pass E++ orientation locks, S0 ref combos, negative rules)
 *  2) Replay proven prompts across higher-tier 2K / cinematic models without rewriting from scratch.
 */

export const PRODUCTION_STAGE_POLICY = Object.freeze({
  version: '2stage-720p-to-2k/1.0',
  imageDefault: Object.freeze({
    provider: 'apimart',
    modelId: 'gpt-image-2.5-flare',
    resolution: '1k',
    aspectRatio: '9:16',
    label: 'GPT Image 2.5 Flare (APIMart · 1K)',
    estUsd: 0.0341
  }),
  videoDraft720p: Object.freeze({
    stage: 'draft_720p',
    provider: 'apimart',
    modelId: 'gemini-omni-1.2-flash',
    resolution: '720p',
    aspectRatio: '9:16',
    duration: 15,
    label: 'GĐ 1 · Test Draft 720p (Omni Flash 1.2 · ~$0.02/s)',
    estPerSecUsd: 0.02
  }),
  videoPromote2kPresets: Object.freeze([
    Object.freeze({
      id: 'kie-minimax-h3-2k',
      stage: 'promote_2k',
      provider: 'kie',
      modelId: 'minimax-h3/reference-to-video',
      resolution: '2K',
      aspectRatio: '9:16',
      label: 'MiniMax H3 2K + Stereo (KIE · rẻ nhất 2K · ~$0.065/s)',
      estPerSecUsd: 0.065
    }),
    Object.freeze({
      id: 'apimart-minimax-h3-2k',
      stage: 'promote_2k',
      provider: 'apimart',
      modelId: 'MiniMax-H3',
      resolution: '2K',
      aspectRatio: '9:16',
      label: 'MiniMax H3 2K + Stereo (APIMart · ~$0.0914/s)',
      estPerSecUsd: 0.0914
    }),
    Object.freeze({
      id: 'apimart-seedance-25',
      stage: 'promote_premium',
      provider: 'apimart',
      modelId: 'seedance-2.5',
      resolution: '1080p',
      aspectRatio: '9:16',
      label: 'Seedance 2.5 Quảng Cáo Cao Cấp (APIMart · ~$0.0576/s)',
      estPerSecUsd: 0.0576
    }),
    Object.freeze({
      id: 'apimart-happywan-prime',
      stage: 'promote_premium',
      provider: 'apimart',
      modelId: 'happywan-prime',
      resolution: '1080P',
      aspectRatio: '9:16',
      label: 'HappyWan Prime Điện Ảnh (APIMart · ~$0.1286/s)',
      estPerSecUsd: 0.1286
    })
  ])
});

export const VALID_STAGE_TIERS = new Set(['image_verified', '720p_verified', '2k_promoted', 'premium_promoted']);
export const VALID_QA_VERDICTS = new Set(['pass', 'pass_with_notes', 'needs_retest']);

export function inferStageTier(mediaType, resolution = '', modelId = '') {
  if (mediaType === 'image') return 'image_verified';
  const res = String(resolution || '').toUpperCase();
  const mid = String(modelId || '').toLowerCase();
  if (res === '2K' || res === '4K') return '2k_promoted';
  if (/happywan-prime|kling-v4\.5|^seedance-2\.5$/i.test(mid)) return 'premium_promoted';
  return '720p_verified';
}

export function extractReferenceSlots(megaPrompt, explicitSlots = null) {
  if (Array.isArray(explicitSlots) && explicitSlots.length) {
    return [...new Set(explicitSlots.map(Number).filter((n) => Number.isInteger(n) && n > 0))];
  }
  const slots = [];
  const srcEv = Array.isArray(megaPrompt?.sourceEvidence) ? megaPrompt.sourceEvidence : [];
  for (const item of srcEv) {
    if (Number.isInteger(Number(item?.slot)) && Number(item.slot) > 0) slots.push(Number(item.slot));
  }
  if (slots.length) return [...new Set(slots)];
  return srcEv.map((_, i) => i + 1);
}

export function extractLessonsTags({ megaPrompt, negativePrompt, mediaType, modelId, stageTier, extraTags = [] }) {
  const tags = new Set();
  const add = (t) => {
    const clean = String(t || '').trim().toLowerCase().replace(/[^a-z0-9:_./-]+/g, '_').slice(0, 64);
    if (clean) tags.add(clean);
  };
  add(`stage:${stageTier || inferStageTier(mediaType, '', modelId)}`);
  if (modelId) add(`model:${modelId}`);
  const lock = megaPrompt?.productLock || {};
  if (lock.useOrientation && typeof lock.useOrientation === 'object') add('pass_e_orientation_lock');
  if (Array.isArray(lock.geometry) && lock.geometry.length) add('geometry_proportions_locked');
  if (Array.isArray(lock.distinctiveFeatures) && lock.distinctiveFeatures.length) add('distinctive_features_locked');
  const srcCount = Array.isArray(megaPrompt?.sourceEvidence) ? megaPrompt.sourceEvidence.length : 0;
  if (srcCount > 0) add(`s0_refs:${srcCount}`);
  const negCount = Array.isArray(negativePrompt?.constraints) ? negativePrompt.constraints.length : 0;
  if (negCount >= 3) add(`neg_guardrails:${negCount}`);
  for (const t of Array.isArray(extraTags) ? extraTags : []) add(t);
  return [...tags].slice(0, 20);
}

export function buildCompiledPreview(megaPrompt) {
  if (!megaPrompt || typeof megaPrompt !== 'object') return '';
  const c = megaPrompt.creative || {};
  if (megaPrompt.mediaType === 'image' && typeof c.scene === 'string' && c.scene.trim()) {
    return c.scene.trim().slice(0, 320);
  }
  if (Array.isArray(c.shots) && c.shots.length) {
    return c.shots.map((s) => `${s.startS ?? 0}-${s.endS ?? 15}s: ${s.visual || s.action || ''}`).join(' | ').trim().slice(0, 320);
  }
  const id = megaPrompt.productLock?.identity || megaPrompt.strategy?.objective || '';
  return String(id).trim().slice(0, 320);
}

export function buildPromotePayload(goldenEntry, presetId = 'kie-minimax-h3-2k') {
  if (!goldenEntry || typeof goldenEntry !== 'object') {
    throw new Error('goldenEntry is required.');
  }
  const preset = PRODUCTION_STAGE_POLICY.videoPromote2kPresets.find((p) => p.id === presetId)
    || PRODUCTION_STAGE_POLICY.videoPromote2kPresets[0];
  const mega = goldenEntry.megaPrompt || {};
  const neg = goldenEntry.negativePrompt || {};
  const promptText = buildCompiledPreview(mega);
  const negativeConstraints = Array.isArray(neg.constraints)
    ? neg.constraints.map((c) => (typeof c === 'string' ? c : c?.instruction)).filter(Boolean)
    : [];
  const duration = Number(goldenEntry.durationS || mega?.creative?.durationS || 15);
  return {
    promotedFromId: goldenEntry.id,
    conceptId: goldenEntry.conceptId || 'C01',
    skuCode: goldenEntry.skuCode || '',
    provider: preset.provider,
    mediaType: 'video',
    modelId: preset.modelId,
    parameters: {
      aspectRatio: goldenEntry.aspectRatio || mega?.output?.aspectRatio || '9:16',
      duration: Math.max(4, Math.min(15, Number.isInteger(duration) ? duration : 15)),
      segmentSeconds: Math.max(4, Math.min(15, Number.isInteger(duration) ? duration : 15)),
      resolution: preset.resolution,
      generateAudio: preset.modelId.toLowerCase().includes('minimax-h3')
    },
    referenceSlots: Array.isArray(goldenEntry.referenceSlots) ? goldenEntry.referenceSlots : [],
    productLock: goldenEntry.productLock || mega.productLock || {},
    prompt: promptText,
    negativeConstraints,
    megaPrompt: mega,
    negativePrompt: neg,
    preset
  };
}

export function summarizeGoldenLibrary(entries = []) {
  const list = Array.isArray(entries) ? entries : [];
  const skus = new Set();
  const concepts = new Set();
  const tagCounts = new Map();
  let imageVerified = 0;
  let videoDraft720p = 0;
  let videoPromoted2k = 0;
  let premiumPromoted = 0;
  let totalPromotions = 0;
  let totalMeasuredUsd = 0;

  for (const e of list) {
    if (e.skuCode) skus.add(e.skuCode);
    if (e.conceptId) concepts.add(e.conceptId);
    if (e.stageTier === 'image_verified') imageVerified += 1;
    else if (e.stageTier === '720p_verified') videoDraft720p += 1;
    else if (e.stageTier === '2k_promoted') videoPromoted2k += 1;
    else if (e.stageTier === 'premium_promoted') premiumPromoted += 1;
    totalPromotions += Number(e.promotedCount || 0);
    if (typeof e.measuredUsd === 'number' && Number.isFinite(e.measuredUsd)) totalMeasuredUsd += e.measuredUsd;
    for (const t of Array.isArray(e.lessonsTags) ? e.lessonsTags : []) {
      tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
    }
  }

  const topLessonsTags = [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([tag, count]) => ({ tag, count }));

  return {
    total: list.length,
    imageVerified,
    videoDraft720p,
    videoPromoted2k,
    premiumPromoted,
    uniqueSkus: skus.size,
    uniqueConcepts: concepts.size,
    totalPromotions,
    totalMeasuredUsd: Number(totalMeasuredUsd.toFixed(4)),
    topLessonsTags
  };
}
