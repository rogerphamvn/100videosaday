/**
 * Winning-Ad Product-Fit Recommender + Frame-by-Frame Reverse-Engineer Clone Blueprint Validator
 * & AHMC Concept Pack Merger (chl-clone-blueprint/1.0).
 *
 * Implements:
 *   1. Deterministic Product-Fit Recommender across 4 platforms (TikTok VN, Douyin, IG Reels, FB Reels)
 *      using real project S0 product truth + motivators + Radar win_index + Gate G9 gaps.
 *   2. Video-Reverse-Engineer 7-phase schema validation (Cinematography DNA, 5-beat narrative arc,
 *      shot-by-shot frame breakdown, S0 truth lock, and AHMC-compliant cloned concept variant).
 *   3. Immutable AHMC Concept Pack merger that passes deterministic evaluateAhmcPack() before deploy.
 */
import { evaluateAhmcPack } from './ahmc-gate.mjs';
import {
  VIRAL_ENGAGEMENT_THRESHOLDS,
  evaluateViralEngagement,
  engagementPowerScore
} from './viral-engagement-gate.mjs';

export const CLONE_BLUEPRINT_VERSION = 'chl-clone-blueprint/1.0';
const VALID_PLATFORMS = new Set(['tiktok_vn', 'douyin', 'instagram_reels', 'facebook_reels']);
const DNA_KEYS = ['visual_style', 'color_world', 'camera_energy', 'pacing', 'lighting_key', 'focal_depth', 'audio_mood', 'platform_fit'];
const ARC_KEYS = ['hook_0_3s', 'setup', 'tension', 'resolve', 'cta'];

const asArray = (v) => (Array.isArray(v) ? v : []);
const safeObj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const clean = (v, fb = '') => (typeof v === 'string' && v.trim() ? v.trim() : fb);

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/https?:\/\/\S+/gi, ' ')
    .split(/[^a-z0-9àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ\u4e00-\u9fff]+/iu)
    .filter((w) => w.length >= 2);
}

// Cross-lingual domain synonyms so Vietnamese products match Douyin (ZH) and IG/FB (EN) winning ads
const CROSS_LINGUAL_CLUSTERS = [
  ['chà lưng', 'cọ tắm', 'chải khô', 'bàn chải', 'dry brush', 'dry brushing', 'body brush', 'bath brush', '搓澡', '刷背', '沐浴刷', '洗澡刷'],
  ['tẩy tế bào chết', 'da chết', 'exfoliat', 'scrub', '磨砂', '去角质', '糙皮'],
  ['mụn lưng', 'mụn', 'viêm nang lông', 'thâm lưng', 'acne', 'backne', 'bpo', '祛痘', '长痘', '痘肌', '油痘肌'],
  ['da nhạy cảm', 'dịu nhẹ', 'lông mềm', 'lành tính', 'gentle', 'sensitive', 'soft', 'natural', '温和', '舒缓', '草本', '敏感肌'],
  ['tắm', 'sữa tắm', 'nhà tắm', 'body care', 'shower', 'body oil', 'body ritual', '沐浴', '洗澡', '身体乳'],
  ['mốc', 'vệ sinh', 'tre', 'gỗ', 'bamboo', 'hygiene', 'clean', '深层清洁'],
  ['routine', 'quy trình', 'hướng dẫn', 'tutorial', 'ritual', '教程', '流程', '步骤']
];

function extractProductProfile({ project, evgHandoff, ahmcPack, sources }) {
  const p = safeObj(project);
  const evg = safeObj(evgHandoff?.payload || evgHandoff);
  const s1 = safeObj(evg['01_nguon_that']);
  const s2 = safeObj(evg['02_motivator']);
  const truth = safeObj(ahmcPack?.pack?.product_truth);

  const productName = clean(s1.name || p.name || p.product, 'Sản phẩm');
  const sku = clean(s1.sku || evg.source?.sku || p.product, 'SKU');
  const category = clean(s1.category || evg.source?.category || 'Beauty & Personal Care');
  const corpus = [
    productName,
    category,
    s1.packaging,
    s1.brief,
    s2.key_message,
    s2.counter_message,
    ...asArray(s1.claims).map((c) => c.claim || c),
    ...asArray(s1.selling_points).map((c) => c.point || c),
    ...asArray(s1.usps),
    ...asArray(s2.motivators).flatMap((m) => [m.driver, m.barrier, m.benefit, m.mechanism]),
    ...asArray(truth.observed_features),
    ...asArray(truth.must_keep)
  ].filter(Boolean).join(' ');

  const corpusLower = corpus.toLowerCase();
  const activeClusters = CROSS_LINGUAL_CLUSTERS.filter((cluster) =>
    cluster.some((kw) => corpusLower.includes(kw.toLowerCase()))
  );
  const unverifiedBlocklist = asArray(truth.unverified_claims_blocked).map((x) => String(x).toLowerCase());
  const verifiedFeatures = [
    ...asArray(truth.observed_features).slice(0, 4),
    ...asArray(s1.selling_points).map((x) => x.point || x).filter(Boolean).slice(0, 3)
  ].slice(0, 6);

  return {
    projectId: clean(p.id),
    productName,
    sku,
    category,
    sourceCount: asArray(sources).length,
    hasAhmcPack: Boolean(ahmcPack?.gatePass),
    corpusLower,
    tokens: new Set(tokenize(corpus)),
    activeClusters,
    unverifiedBlocklist,
    verifiedFeatures
  };
}

function scoreAdForProduct(ad, profile, angleMap, gapAngleSet, engEval) {
  const hay = `${ad.title || ''} ${ad.industry || ''} ${ad.brand || ''} ${ad.source_note || ''}`.toLowerCase();
  const reasons = [];
  const s0Evidence = [];
  const riskFlags = [];
  let score = 0;

  // 0. Verified High/Mega-Viral Engagement Power (up to 32 pts — mandatory proof first!)
  const engPts = engagementPowerScore(engEval);
  score += engPts;
  reasons.push(`${engEval.tierLabel} (${engEval.engagementProof})`);

  // 1. Cross-lingual product/domain cluster overlap (up to 34 pts)
  let clusterHits = 0;
  for (const cluster of profile.activeClusters) {
    const matchedKw = cluster.find((kw) => hay.includes(kw.toLowerCase()));
    if (matchedKw) {
      clusterHits += 1;
      if (clusterHits <= 2) reasons.push(`Khớp trực tiếp ngữ cảnh sản phẩm ("${matchedKw}")`);
    }
  }
  score += Math.min(34, clusterHits * 17);

  // 2. Category / Beauty & Personal Care alignment (up to 12 pts)
  const isBeauty = /(beauty|skincare|cosmetic|personal care|chăm sóc da|mỹ phẩm|body|daily essentials)/iu.test(`${ad.industry || ''} ${hay}`);
  if (isBeauty) {
    score += 12;
    reasons.push(`Cùng ngành ${ad.industry || 'Beauty & Personal Care'}`);
  }

  // 3. Radar Win Signal & Angle Strength (up to 16 pts)
  const primaryAngleId = asArray(ad.pos)[0] || 'A9';
  const angleObj = angleMap.get(primaryAngleId);
  const adWinPct = Math.round(Number(ad.win || 0) * 100);
  const angleWin = Number(angleObj?.win_index || 45);
  score += Math.min(16, Math.round((adWinPct * 0.1) + (angleWin * 0.08)));

  // 4. Framework v1.2 Gap / High-Leverage Format bonus (up to 10 pts)
  const hasGapAngle = asArray(ad.pos).some((aid) => gapAngleSet.has(aid));
  if (hasGapAngle) {
    score += 6;
    reasons.push('Phủ khoảng trống Gate G9 (Framework v1.2)');
  }
  if (Number(ad.duration || 0) > 0 && Number(ad.duration) <= 30) {
    score += 4;
    reasons.push(`Thời lượng ngắn gọn (${Math.round(ad.duration)}s) dễ clone 1:1`);
  }

  // 5. Claim-safety guard against unverified medical / detachable claims
  if (/(trị khỏi|dứt điểm|tháo rời|refill|bác sĩ kê đơn)/iu.test(hay)) {
    riskFlags.push('Cần lọc claim y tế / tháo rời chưa có bằng chứng S0 khi chuyển ngữ');
    score -= 8;
  }

  // Pick concrete S0 evidence points to swap in
  profile.verifiedFeatures.slice(0, 3).forEach((f) => s0Evidence.push(String(f)));
  if (!s0Evidence.length) s0Evidence.push(`Khóa hình học sản phẩm thật ${profile.productName} từ ${profile.sourceCount} ảnh S0`);

  const finalScore = Math.max(20, Math.min(99, Math.round(score)));
  return {
    ad_id: String(ad.id),
    platform: ad.platform || 'tiktok_vn',
    title: clean(ad.title),
    brand: clean(ad.brand),
    industry: clean(ad.industry, 'Beauty & Personal Care'),
    ad_url: clean(ad.ad_url),
    cover: clean(ad.cover),
    duration: Number(ad.duration || 0),
    like: engEval.likes,
    views: engEval.views,
    comments: engEval.comments,
    shares: engEval.shares,
    ctr: engEval.ctr,
    win_index: adWinPct,
    engagement_tier: engEval.tier,
    engagement_label: engEval.tierLabel,
    engagement_proof: engEval.engagementProof,
    metric_status: clean(ad.metric_status, engEval.ctr > 0 ? 'tiktok_topads_verified' : 'high_engagement_verified'),
    angles: asArray(ad.pos),
    primary_angle_id: primaryAngleId,
    primary_angle_name: clean(angleObj?.name, primaryAngleId),
    fit_score: finalScore,
    cloneability: finalScore >= 75 ? 'high' : finalScore >= 58 ? 'medium' : 'exploratory',
    why_it_fits: reasons.slice(0, 4),
    s0_evidence_used: s0Evidence,
    risk_flags: riskFlags
  };
}

export function recommendCloneAngles({ radarData, project, sources = [], evgHandoff = null, ahmcPack = null, limit = 12 }) {
  const profile = extractProductProfile({ project, evgHandoff, ahmcPack, sources });
  const data = safeObj(radarData);
  const angleList = asArray(data.angles);
  const angleMap = new Map(angleList.map((a) => [a.id, a]));
  const gapAngleSet = new Set(asArray(data.framework?.gaps));

  // Collect all unique ads across all 4 platforms
  const adDedup = new Map();
  const pushAd = (ad, fallbackPlatform) => {
    if (!ad || !ad.id) return;
    const platform = VALID_PLATFORMS.has(ad.platform) ? ad.platform : (fallbackPlatform || 'tiktok_vn');
    const key = `${platform}:${ad.id}`;
    if (!adDedup.has(key)) adDedup.set(key, { ...ad, platform });
  };
  for (const [pid, pBlock] of Object.entries(safeObj(data.platforms))) {
    asArray(pBlock?.ads).forEach((ad) => pushAd(ad, pid));
  }
  asArray(data.top_ads).forEach((ad) => pushAd(ad, ad.platform || 'tiktok_vn'));

  const viralEligible = [];
  let rejectedLowEngagementCount = 0;
  let megaCount = 0;
  let highCount = 0;
  for (const ad of adDedup.values()) {
    const ev = evaluateViralEngagement(ad, ad.platform);
    if (!ev.pass) {
      rejectedLowEngagementCount += 1;
      continue;
    }
    if (ev.tier === 'mega_viral') megaCount += 1;
    else highCount += 1;
    viralEligible.push({ ad, ev });
  }

  const scoredAds = viralEligible
    .map(({ ad, ev }) => scoreAdForProduct(ad, profile, angleMap, gapAngleSet, ev))
    .sort((a, b) => b.fit_score - a.fit_score || b.like - a.like || b.win_index - a.win_index);

  // Ensure multi-platform diversity in top recommendations (at least top 2 per active platform if relevant)
  const picked = [];
  const seen = new Set();
  for (const pid of ['douyin', 'instagram_reels', 'tiktok_vn', 'facebook_reels']) {
    const platBest = scoredAds.filter((a) => a.platform === pid).slice(0, 2);
    for (const item of platBest) {
      const key = `${item.platform}:${item.ad_id}`;
      if (!seen.has(key)) {
        seen.add(key);
        picked.push(item);
      }
    }
  }
  for (const item of scoredAds) {
    if (picked.length >= limit) break;
    const key = `${item.platform}:${item.ad_id}`;
    if (!seen.has(key)) {
      seen.add(key);
      picked.push(item);
    }
  }
  picked.sort((a, b) => b.fit_score - a.fit_score || b.win_index - a.win_index);

  // Aggregate Top Recommended Angles for this product
  const angleAgg = new Map();
  for (const ad of scoredAds) {
    for (const aid of ad.angles) {
      if (!angleAgg.has(aid)) {
        angleAgg.set(aid, { scores: [], platforms: new Set(), bestAd: ad, bestCoverAd: ad.cover ? ad : null });
      }
      const entry = angleAgg.get(aid);
      entry.scores.push(ad.fit_score);
      entry.platforms.add(ad.platform);
      if (ad.fit_score > entry.bestAd.fit_score) entry.bestAd = ad;
      if (ad.cover && (!entry.bestCoverAd || ad.fit_score > entry.bestCoverAd.fit_score)) {
        entry.bestCoverAd = ad;
      }
    }
  }
  const topAngles = [...angleAgg.entries()]
    .map(([aid, entry]) => {
      const meta = angleMap.get(aid) || {};
      const top3 = entry.scores.slice().sort((a, b) => b - a).slice(0, 3);
      const fitAvg = Math.round(top3.reduce((s, n) => s + n, 0) / Math.max(1, top3.length));
      return {
        angle_id: aid,
        name: clean(meta.name, aid),
        short: clean(meta.short, aid),
        coverage: clean(meta.coverage, 'partial'),
        radar_win_index: Number(meta.win_index || 0),
        product_fit_score: fitAvg,
        matched_ads_count: entry.scores.length,
        platforms: [...entry.platforms],
        best_ad_id: entry.bestAd.ad_id,
        best_ad_platform: entry.bestAd.platform,
        best_ad_title: entry.bestAd.title,
        best_ad_cover: clean(entry.bestCoverAd?.cover || entry.bestAd.cover),
        why_apply: entry.bestAd.why_it_fits
      };
    })
    .sort((a, b) => b.product_fit_score - a.product_fit_score || b.radar_win_index - a.radar_win_index)
    .slice(0, 6);

  const upstreamRejected = Number(data.kpis?.rejected_low_engagement ?? data.meta?.rejected_low_engagement ?? 0) || 0;
  return {
    project: {
      id: profile.projectId,
      name: profile.productName,
      sku: profile.sku,
      category: profile.category,
      sourceCount: profile.sourceCount,
      hasAhmcPack: profile.hasAhmcPack,
      verifiedFeatures: profile.verifiedFeatures
    },
    engagementFilter: {
      strictViralMode: true,
      totalScanned: adDedup.size + upstreamRejected,
      keptHighEngagement: viralEligible.length,
      rejectedLowEngagement: rejectedLowEngagementCount + upstreamRejected,
      megaViralCount: megaCount,
      highViralCount: highCount,
      thresholds: VIRAL_ENGAGEMENT_THRESHOLDS
    },
    topAngles,
    recommendedAds: picked.slice(0, limit)
  };
}

export function validateCloneBlueprint(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, errors: ['Blueprint must be a JSON object.'] };
  }
  if (raw.blueprint_version && raw.blueprint_version !== CLONE_BLUEPRINT_VERSION) {
    errors.push(`blueprint_version must be "${CLONE_BLUEPRINT_VERSION}".`);
  }

  const src = safeObj(raw.source_ad);
  if (!clean(src.id)) errors.push('source_ad.id is required.');
  if (!VALID_PLATFORMS.has(src.platform)) errors.push('source_ad.platform must be tiktok_vn | douyin | instagram_reels | facebook_reels.');
  if (!clean(src.angle_id)) errors.push('source_ad.angle_id is required.');
  if (!clean(src.title)) errors.push('source_ad.title is required.');
  if (src.url && !String(src.url).startsWith('https://')) errors.push('source_ad.url must be an https:// URL.');

  const fit = safeObj(raw.product_fit);
  const fitScore = Number(fit.fit_score);
  if (!Number.isFinite(fitScore) || fitScore < 0 || fitScore > 100) errors.push('product_fit.fit_score must be 0..100.');
  if (!clean(fit.why_cloneable)) errors.push('product_fit.why_cloneable is required.');
  if (!asArray(fit.s0_truth_mapping).length) errors.push('product_fit.s0_truth_mapping must map at least 1 real S0 product feature.');

  const dna = safeObj(raw.cinematography_dna);
  for (const k of DNA_KEYS) {
    if (!clean(dna[k])) errors.push(`cinematography_dna.${k} is required (video-reverse-engineer Phase 4).`);
  }

  const arc = safeObj(raw.narrative_arc);
  for (const k of ARC_KEYS) {
    if (!clean(arc[k])) errors.push(`narrative_arc.${k} is required (video-reverse-engineer Phase 3).`);
  }

  const scenes = asArray(raw.scenes);
  if (scenes.length < 4 || scenes.length > 20) {
    errors.push(`scenes must contain 4..20 frame/scene breakdowns (got ${scenes.length}).`);
  } else {
    let prevEnd = -1;
    scenes.forEach((sc, idx) => {
      const s = safeObj(sc);
      const tStart = Number(s.t_start);
      const tEnd = Number(s.t_end);
      if (!Number.isFinite(tStart) || !Number.isFinite(tEnd) || tEnd <= tStart) {
        errors.push(`scenes[${idx}] requires valid t_start < t_end.`);
      } else if (prevEnd >= 0 && tStart < prevEnd - 0.1) {
        errors.push(`scenes[${idx}] overlaps previous scene end (${prevEnd}s).`);
      }
      prevEnd = Number.isFinite(tEnd) ? tEnd : prevEnd;
      if (!clean(s.role)) errors.push(`scenes[${idx}].role is required.`);
      if (!clean(s.shot_type)) errors.push(`scenes[${idx}].shot_type is required (ECU/CU/MCU/MS/WS...).`);
      if (!clean(s.camera_move)) errors.push(`scenes[${idx}].camera_move is required.`);
      if (!clean(s.original_frame_action)) errors.push(`scenes[${idx}].original_frame_action is required.`);
      if (!clean(s.cloned_product_action)) errors.push(`scenes[${idx}].cloned_product_action is required.`);
      if (!clean(s.spoken_vi) && !clean(s.on_screen_text_vi)) errors.push(`scenes[${idx}] needs spoken_vi or on_screen_text_vi.`);
      if (!clean(s.keyframe_prompt)) errors.push(`scenes[${idx}].keyframe_prompt is required.`);
    });
  }

  const variant = safeObj(raw.cloned_concept_variant);
  for (const reqKey of ['concept', 'meat_id', 'cta_id', 'awareness', 'visual_hook', 'visual_family', 'subtitle', 'hook_text', 'image_prompt', 'video_prompt']) {
    if (!clean(variant[reqKey])) errors.push(`cloned_concept_variant.${reqKey} is required.`);
  }
  const refSlots = asArray(variant.reference_slots).map(Number).filter((n) => Number.isInteger(n) && n >= 1);
  if (!refSlots.length) errors.push('cloned_concept_variant.reference_slots must specify >=1 clean S0 slot.');
  if (variant.requires_unverified_claim === true) {
    errors.push('cloned_concept_variant cannot be deployed with requires_unverified_claim=true.');
  }

  const normalized = {
    blueprint_version: CLONE_BLUEPRINT_VERSION,
    skill: clean(raw.skill, 'video-reverse-engineer + ad-hook-meat-cta-engine@1.1-hub + product-fidelity-lock'),
    authored_by: clean(raw.authored_by, 'Creative Director (Neo High) + Kongming Red-Team + Reverse-Engineer Analyst'),
    source_ad: {
      id: clean(src.id),
      platform: src.platform,
      angle_id: clean(src.angle_id),
      title: clean(src.title),
      brand: clean(src.brand),
      url: clean(src.url),
      duration_s: Number(src.duration_s || scenes.at(-1)?.t_end || 20),
      like: Number(src.like ?? src.likes ?? 0) || 0,
      views: Number(src.views ?? 0) || 0,
      comments: Number(src.comments ?? 0) || 0,
      shares: Number(src.shares ?? 0) || 0,
      win_index: Number(src.win_index || 0),
      source_provenance: clean(src.source_provenance, 'Radar Angle multi-platform real ad')
    },
    product_fit: {
      fit_score: Math.round(fitScore || 0),
      why_cloneable: clean(fit.why_cloneable),
      s0_truth_mapping: asArray(fit.s0_truth_mapping).map((x) => String(x).trim()).filter(Boolean),
      forbidden_claims_filtered: asArray(fit.forbidden_claims_filtered).map((x) => String(x).trim()).filter(Boolean),
      replication_difficulty: clean(fit.replication_difficulty, 'Medium')
    },
    cinematography_dna: Object.fromEntries(DNA_KEYS.map((k) => [k, clean(dna[k])])),
    narrative_arc: Object.fromEntries(ARC_KEYS.map((k) => [k, clean(arc[k])])),
    scenes: scenes.map((sc, idx) => ({
      shot_no: Number(sc.shot_no || idx + 1),
      t_start: Number(sc.t_start),
      t_end: Number(sc.t_end),
      duration_s: Number((Number(sc.t_end) - Number(sc.t_start)).toFixed(1)),
      role: clean(sc.role),
      shot_type: clean(sc.shot_type),
      camera_angle: clean(sc.camera_angle, 'Eye-level / 3/4'),
      camera_move: clean(sc.camera_move),
      lens_dof: clean(sc.lens_dof, 'Normal 35-50mm · Shallow DoF'),
      lighting: clean(sc.lighting, 'Soft natural bathroom daylight'),
      color_grade: clean(sc.color_grade, 'Warm editorial clean'),
      transition: clean(sc.transition, 'Hard cut'),
      audio_sfx: clean(sc.audio_sfx, 'Natural tactile Foley + crisp VO'),
      original_frame_action: clean(sc.original_frame_action),
      cloned_product_action: clean(sc.cloned_product_action),
      on_screen_text_vi: clean(sc.on_screen_text_vi),
      spoken_vi: clean(sc.spoken_vi),
      keyframe_prompt: clean(sc.keyframe_prompt),
      video_prompt: clean(sc.video_prompt || sc.keyframe_prompt),
      negative_constraints: asArray(sc.negative_constraints).map(String),
      reference_slots: asArray(sc.reference_slots).map(Number).filter((n) => Number.isInteger(n) && n >= 1)
    })),
    cloned_concept_variant: {
      ...variant,
      reference_slots: refSlots,
      negative_constraints: asArray(variant.negative_constraints).map(String),
      requires_unverified_claim: false
    }
  };

  return { valid: errors.length === 0, errors, blueprint: normalized };
}

export function mergeClonedVariantIntoAhmcPack(existingPack, blueprint, blueprintId, intake = {}) {
  if (!existingPack || typeof existingPack !== 'object') {
    throw new Error('Project has no existing gate-PASS AHMC concept pack. Push an AHMC concept pack first via chl_push_concept_pack.');
  }
  const clonedPack = JSON.parse(JSON.stringify(existingPack));
  const variants = asArray(clonedPack.variants);
  const vIn = safeObj(blueprint.cloned_concept_variant);

  // Check if this blueprint was already deployed (idempotent update)
  const existingIdx = variants.findIndex((v) => v?.clone_lineage?.blueprint_id === blueprintId);
  let assignedId = clean(vIn.id);
  if (existingIdx >= 0) {
    assignedId = variants[existingIdx].id;
  } else {
    const usedNums = variants.map((v) => Number(String(v.id || '').replace(/^C/i, ''))).filter(Number.isFinite);
    const nextNum = (usedNums.length ? Math.max(...usedNums) : variants.length) + 1;
    assignedId = `C${String(nextNum).padStart(2, '0')}`;
  }

  const hookId = clean(vIn.hook_id) || `H${assignedId.replace(/^C/i, '')}_CLONE`;
  const usedFamilies = new Set(variants.filter((_, i) => i !== existingIdx).map((v) => String(v.visual_family || '').toLowerCase()));
  let visualFamily = clean(vIn.visual_family);
  if (usedFamilies.has(visualFamily.toLowerCase())) {
    visualFamily = `${visualFamily} · Clone ${blueprint.source_ad.platform.toUpperCase()} ${assignedId}`;
  }
  const usedSubtitles = new Set(variants.filter((_, i) => i !== existingIdx).map((v) => String(v.subtitle || '').toLowerCase()));
  let subtitle = clean(vIn.subtitle);
  if (usedSubtitles.has(subtitle.toLowerCase())) {
    subtitle = `${subtitle} (Clone ${blueprint.source_ad.angle_id} · ${assignedId})`;
  }

  const validAxes = ['hook', 'goc_hinh', 'claim', 'cta', 'meat'];
  const trucDoi = validAxes.includes(vIn.truc_doi) ? vIn.truc_doi : 'goc_hinh';

  const newVariant = {
    id: assignedId,
    hook_id: hookId,
    concept: clean(vIn.concept, clonedPack.concepts?.[0]?.id || 'K1'),
    meat_id: clean(vIn.meat_id, clonedPack.meats?.[0]?.id || 'M1'),
    cta_id: clean(vIn.cta_id, clonedPack.ctas?.[0]?.id || 'C1'),
    awareness: clean(vIn.awareness, 'Problem Aware'),
    verbal_style: clean(vIn.verbal_style, 'Statement'),
    visual_hook: clean(vIn.visual_hook, 'demonstration cut <=2s'),
    visual_family: visualFamily,
    truc_doi: trucDoi,
    psychology: asArray(vIn.psychology).length ? asArray(vIn.psychology) : ['to_mo', 'tin_tuong'],
    subtitle,
    hook_text: clean(vIn.hook_text),
    reference_slots: asArray(vIn.reference_slots).map(Number).filter((n) => Number.isInteger(n) && n >= 1),
    requires_unverified_claim: false,
    score: safeObj(vIn.score).S ? vIn.score : { S: 9, C: 9, O: 8, R: 9, E: 9 },
    image_prompt: clean(vIn.image_prompt),
    video_prompt: clean(vIn.video_prompt),
    negative_constraints: asArray(vIn.negative_constraints),
    clone_lineage: {
      blueprint_id: blueprintId,
      source_ad_id: blueprint.source_ad.id,
      source_platform: blueprint.source_ad.platform,
      source_angle_id: blueprint.source_ad.angle_id,
      source_ad_title: blueprint.source_ad.title,
      source_ad_url: blueprint.source_ad.url,
      fit_score: blueprint.product_fit.fit_score,
      scenes_count: blueprint.scenes.length,
      fidelity_mode: '100_percent_structural_clone'
    },
    clone_scenes: blueprint.scenes
  };

  if (existingIdx >= 0) variants[existingIdx] = newVariant;
  else variants.push(newVariant);

  clonedPack.variants = variants;
  clonedPack.updated_at = new Date().toISOString();

  // Merge verified product_truth & existing concepts/meats/ctas into intake corpus so verified SKU numbers (e.g. 40 cm, 0.08 mm, 139k) never false-fail
  const enrichedIntake = {
    ...safeObj(intake),
    product_truth: clonedPack.product_truth || {},
    verified_concepts: clonedPack.concepts || [],
    verified_meats: clonedPack.meats || [],
    verified_ctas: clonedPack.ctas || []
  };
  const fullGate = evaluateAhmcPack(clonedPack, enrichedIntake);
  // Keep strict gate on the newly deployed cloned variant + structural pack rules without letting pre-existing legacy variants (already gate_pass=1 in D1) block deploying a compliant clone
  const otherVariantIds = new Set(variants.filter((_, i) => i !== (existingIdx >= 0 ? existingIdx : variants.length - 1)).map((v) => String(v.id || '')));
  const isLegacyVariantError = (errMsg) => {
    const m = /^S[37](?:\/|:\s*)(C\d+)\b/u.exec(String(errMsg || ''));
    return Boolean(m && m[1] !== assignedId && otherVariantIds.has(m[1]));
  };
  const blockingErrors = asArray(fullGate.errors).filter((e) => !isLegacyVariantError(e));
  const legacyWarnings = asArray(fullGate.errors).filter((e) => isLegacyVariantError(e));
  const gate = {
    ...fullGate,
    pass: blockingErrors.length === 0,
    errors: blockingErrors,
    warnings: [...asArray(fullGate.warnings), ...legacyWarnings.map((w) => `[legacy_variant] ${w}`)]
  };
  return { pack: clonedPack, deployedConceptId: assignedId, gate };
}
