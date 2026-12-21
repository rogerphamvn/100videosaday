/**
 * REA-Video Reverse-Engineer & Clone Protocol + AHMC-First Angle Warehouse Matcher
 *
 * Methodology attribution: Apache-2.0 methodology inspired by https://github.com/JuneYaooo/rea-video
 * 100% product-agnostic pure ESM module: ZERO hardcoded brand names, SKUs, or prices.
 *
 * Implements:
 *  1. 11-Class Visual Decompose Taxonomy (live_action -> still_frame) with AI-clone routing hints.
 *  2. 4-Phase REA-Video Protocol & 3-Layer Clean Isolation (Base Clean Footage / 3 Audio Tracks / Post-Edit Packaging).
 *  3. Opus 5.5 Creative Director System Brief builder (Cloud Opus 5.5 & MCP Neo High + Opus 5.5 Taste).
 *  4. Deterministic Model-Agnostic Decompose + Model-Aware Intent Swap/Adapt Clone Blueprint builder.
 *  5. AHMC-First -> Check Kho Angle Warehouse Matcher (strictly enforces verified viral engagement & rejects outdated/low-engagement clips).
 */

export const REA_VIDEO_VERSION = '1.0.0-apache2';
export const REA_VIDEO_UPSTREAM = 'https://github.com/JuneYaooo/rea-video';

export const REA_VISUAL_TAXONOMY_11 = Object.freeze([
  Object.freeze({
    id: 'live_action',
    labelEn: 'Live Action',
    labelVi: 'Quay người thật (Live Action)',
    remakeRoute: 'i2v_character_product_lock',
    cues: 'Real human subject, handheld or tripod camera, authentic skin & room lighting.'
  }),
  Object.freeze({
    id: 'film_footage',
    labelEn: 'Film / Cinema Footage',
    labelVi: 'Cảnh phim điện ảnh (Film Footage)',
    remakeRoute: 'cinema_color_grade_i2v',
    cues: 'Anamorphic/prime lens bokeh, 24fps cadence, deliberate cinema color grade.'
  }),
  Object.freeze({
    id: 'ai_video',
    labelEn: 'AI Generated Video',
    labelVi: 'Video AI tạo sinh (AI Video)',
    remakeRoute: 't2v_or_i2v_style_match',
    cues: 'Synthetic diffusion motion, morphing textures, stylized camera drift.'
  }),
  Object.freeze({
    id: 'digital_human',
    labelEn: 'Digital Human / Talking Avatar',
    labelVi: 'Nhân vật số / Avatar nói (Digital Human)',
    remakeRoute: 'talking_avatar_lip_sync',
    cues: 'Front-facing talking head or AI avatar with lip-sync cadence.'
  }),
  Object.freeze({
    id: '3d_render',
    labelEn: '3D CGI / Product Render',
    labelVi: 'Dựng hình 3D (3D Render)',
    remakeRoute: '3d_or_product_studio_i2v',
    cues: 'Exploded geometry, CGI studio turntable, macro material cutaway.'
  }),
  Object.freeze({
    id: '2d_animation',
    labelEn: '2D Animation / Motion Vector',
    labelVi: 'Hoạt hình 2D / Vector (2D Animation)',
    remakeRoute: '2d_motion_vector_render',
    cues: 'Flat/cel-shaded illustration, illustrated character or explainer vector motion.'
  }),
  Object.freeze({
    id: 'stop_motion',
    labelEn: 'Stop Motion',
    labelVi: 'Chụp từng khung hình (Stop Motion)',
    remakeRoute: 'stepped_frame_motion',
    cues: 'Discrete stepped frame cadence (8–12fps), tactile tabletop object movement.'
  }),
  Object.freeze({
    id: 'code_render',
    labelEn: 'Code-Rendered Motion / HUD',
    labelVi: 'Đồ họa dựng bằng Code (Code Render)',
    remakeRoute: 'hyperframes_code_render',
    cues: 'Programmatic HTML/CSS/Canvas/WebGL charts, kinetic typography, data HUD.'
  }),
  Object.freeze({
    id: 'screen_record',
    labelEn: 'Screen Recording / UI Capture',
    labelVi: 'Quay màn hình / UI App (Screen Record)',
    remakeRoute: 'screen_capture_or_ui_mockup',
    cues: 'Cursor interactions, mobile/web UI walkthrough, browser or OS capture.'
  }),
  Object.freeze({
    id: 'static_pan',
    labelEn: 'Static Pan / Ken Burns Photo',
    labelVi: 'Ảnh tĩnh lia máy (Static Pan)',
    remakeRoute: 'ken_burns_high_res_still',
    cues: '2D/2.5D pan, zoom, or parallax over a high-resolution photograph.'
  }),
  Object.freeze({
    id: 'still_frame',
    labelEn: 'Still Frame / Freeze Card',
    labelVi: 'Khung hình tĩnh / Bảng chốt (Still Frame)',
    remakeRoute: 'still_product_hero_card',
    cues: 'Zero camera or subject motion; packshot card, badge slide, or title freeze.'
  })
]);

const TAXONOMY_BY_ID = new Map(REA_VISUAL_TAXONOMY_11.map((c) => [c.id, c]));

export const REA_VIDEO_PROTOCOL = Object.freeze({
  version: REA_VIDEO_VERSION,
  upstream: REA_VIDEO_UPSTREAM,
  license: 'Apache-2.0',
  fourPhases: Object.freeze([
    '1. Survey & 11-Class Visual Decompose',
    '2. 3-Layer Clean Isolation',
    '3. Intent Swap + Physical Action Adapt',
    '4. Opus 5.5 Multimodal Review & Side-by-Side QA'
  ]),
  threeLayerIsolation: Object.freeze({
    baseCleanFootage: 'Clean video plates with all burned-in subtitles, stickers, watermarks, and price overlays stripped before AI generation.',
    audioThreeTracks: Object.freeze(['vocals', 'music', 'sfx']),
    postEditPackaging: 'Re-apply Vietnamese karaoke subtitles, SFX risers/impacts, and editorial typography in post-edit (-14.0 LUFS / TP <= -1.0 dBTP).'
  }),
  coreGuardrails: Object.freeze([
    'Never invent unverified AI/live claims or fabricated shot metadata — mark uncertain shots as needs_visual_review.',
    'Strip burned-in subtitles, stickers, and overlays from reference frames before AI generation (3-layer clean isolation).',
    'Never blindly copy source gestures after a product swap — write explicit adapt[] rules for grip, orientation, contact face, and body ergonomics.',
    'Lock 1 single CHARACTER_IDENTITY_REF across all shots for face, hair, outfit, and room lighting continuity.',
    'Pass E++ S0 real product truth always outranks the reference clip whenever source footage conflicts with physical product geometry.'
  ])
});

function cleanStr(val, maxLen = 280) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function normText(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(value) {
  const stopWords = new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'your', 'into', 'how',
    'cua', 'cho', 'voi', 'nhung', 'cac', 'mot', 'khi', 'trong', 'theo', 'nay', 'ban', 'lam', 'xem'
  ]);
  return normText(value)
    .split(/[^a-z0-9]+/u)
    .filter((t) => t.length >= 2 && !stopWords.has(t));
}

function resolveModelGenerationProfile(modelId) {
  const id = cleanStr(modelId || 'muse-video-2-ext', 80) || 'muse-video-2-ext';
  const isMuse2 = /muse-video-2/iu.test(id);
  return {
    modelId: id,
    maxClipSeconds: isMuse2 ? 30 : 15,
    aspectRatio: '9:16',
    resolution: isMuse2 ? '720p' : '720p',
    cleanPlateFirst: true,
    keepAudioSilentOnI2v: true
  };
}

/**
 * Builds a crisp system brief for Claude Opus 5.5 Creative Director
 * (both Cloud Opus 5.5 and MCP Neo High + Opus 5.5 Taste).
 */
export function buildOpusReaVideoSystemBrief(productContext = {}) {
  const ctx = productContext && typeof productContext === 'object' ? productContext : {};
  const productName = cleanStr(ctx.name || ctx.productName || '', 160);
  const ergonomicGrip = cleanStr(
    typeof ctx.ergonomicGrip === 'string'
      ? ctx.ergonomicGrip
      : (ctx.ergonomicGrip ? JSON.stringify(ctx.ergonomicGrip) : ''),
    260
  );
  const singleSided = ctx.singleSided === true
    ? 'Single-sided working surface: contact face MUST point toward target surface and smooth/opposite back face MUST face camera.'
    : cleanStr(typeof ctx.singleSided === 'string' ? ctx.singleSided : '', 240);
  const physicalAnatomy = cleanStr(
    typeof ctx.physicalAnatomy === 'string'
      ? ctx.physicalAnatomy
      : (ctx.physicalAnatomy ? JSON.stringify(ctx.physicalAnatomy) : ''),
    280
  );
  const usageErgonomics = cleanStr(
    typeof ctx.usageErgonomics === 'string'
      ? ctx.usageErgonomics
      : (ctx.usageErgonomics ? JSON.stringify(ctx.usageErgonomics) : ''),
    260
  );

  const taxonomyList = REA_VISUAL_TAXONOMY_11
    .map((c) => `${c.id} (${c.remakeRoute})`)
    .join(', ');

  const lines = [
    `[REA-VIDEO CLONE PROTOCOL v${REA_VIDEO_VERSION} · Upstream: ${REA_VIDEO_UPSTREAM} (Apache-2.0)]`,
    'Role: Creative Director (Claude Opus 5.5) executing 4-Phase Reverse-Engineer & Clone QA:',
    `Phases: ${REA_VIDEO_PROTOCOL.fourPhases.join(' -> ')}.`,
    `1. 11-Class Visual Decompose: Classify every shot strictly into one of 11 visual classes [${taxonomyList}] and route generation accordingly.`,
    `2. 3-Layer Clean Isolation: (a) Base Clean Footage = strip all burned-in subtitles, stickers, watermarks, and price badges before AI generation; (b) Audio 3-Track = separate [vocals, music, sfx]; (c) Post-Edit Packaging = re-render Vietnamese karaoke subtitles + SFX + editorial typography at -14.0 LUFS (TP <= -1.0 dBTP).`,
    '3. Intent Swaps + Physical Action Adapt: Define explicit intent.swaps[] (SKU/character/language/setting) and MANDATORY intent.adapt[] rules whenever the target product changes grip, reach, single-sided orientation, or hand ergonomics. NEVER blindly copy an incompatible source gesture.',
    '4. Zero-Hallucination & Continuity Discipline: Mark any unverified shot or ambiguous visual claim as needs_visual_review; lock 1 single CHARACTER_IDENTITY_REF across all shots; Pass E++ S0 real product truth ALWAYS outranks the reference clip.'
  ];

  if (productName) {
    lines.push(`Target Product Context: ${productName}.`);
  }
  if (ergonomicGrip) {
    lines.push(`Mandatory Ergonomic Grip (adapt[]): ${ergonomicGrip}.`);
  }
  if (singleSided) {
    lines.push(`Mandatory Single-Sided Orientation (Pass E++): ${singleSided}.`);
  }
  if (physicalAnatomy) {
    lines.push(`Locked Physical Anatomy: ${physicalAnatomy}.`);
  }
  if (usageErgonomics) {
    lines.push(`Usage Ergonomics Truth: ${usageErgonomics}.`);
  }

  return lines.join('\n');
}

function normalizeVisualClass(rawClass) {
  const key = normText(rawClass).replace(/[\s-]+/g, '_');
  if (TAXONOMY_BY_ID.has(key)) return key;
  if (key.includes('film') || key.includes('cinema')) return 'film_footage';
  if (key.includes('digital') || key.includes('avatar')) return 'digital_human';
  if (key.includes('3d')) return '3d_render';
  if (key.includes('2d') || key.includes('vector')) return '2d_animation';
  if (key.includes('stop')) return 'stop_motion';
  if (key.includes('code') || key.includes('hud') || key.includes('hyperframes')) return 'code_render';
  if (key.includes('screen') || key.includes('ui')) return 'screen_record';
  if (key.includes('pan') || key.includes('ken_burns')) return 'static_pan';
  if (key.includes('still') || key.includes('freeze')) return 'still_frame';
  if (key.includes('ai')) return 'ai_video';
  if (key.includes('live')) return 'live_action';
  return null;
}

function normalizeAdaptEntry(entry, idx) {
  if (typeof entry === 'string' && entry.trim()) {
    return {
      ruleId: `adapt_custom_${idx + 1}`,
      axis: 'custom_physical_adapt',
      sourceRisk: 'Potential gesture/geometry mismatch with reference clip',
      adaptedAction: entry.trim(),
      priority: 'high'
    };
  }
  if (!entry || typeof entry !== 'object') return null;
  const adaptedAction = cleanStr(entry.adaptedAction || entry.adapted_action || entry.action || entry.instruction || '', 320);
  if (!adaptedAction) return null;
  return {
    ruleId: cleanStr(entry.ruleId || entry.rule_id || `adapt_${idx + 1}`, 64),
    axis: cleanStr(entry.axis || 'physical_ergonomics', 64),
    sourceRisk: cleanStr(entry.sourceRisk || entry.source_risk || 'Reference pose mismatch after product swap', 240),
    adaptedAction,
    priority: cleanStr(entry.priority || 'high', 24) || 'high'
  };
}

function normalizeSwapEntry(entry, idx) {
  if (typeof entry === 'string' && entry.trim()) {
    return {
      swapId: `swap_${idx + 1}`,
      target: 'creative_element',
      replacement: entry.trim()
    };
  }
  if (!entry || typeof entry !== 'object') return null;
  const replacement = cleanStr(entry.replacement || entry.to || entry.value || '', 260);
  if (!replacement) return null;
  return {
    swapId: cleanStr(entry.swapId || entry.swap_id || `swap_${idx + 1}`, 64),
    target: cleanStr(entry.target || entry.from || 'creative_element', 80),
    replacement
  };
}

/**
 * Produces a deterministic, model-agnostic decompose layer + model-aware remake intent
 * with automatic physical ergonomics adapt[] protection.
 */
export function buildReaVideoCloneBlueprint({
  sourceClip = {},
  product = {},
  swaps = [],
  adaptRules = [],
  modelId = 'muse-video-2-ext'
} = {}) {
  const clip = sourceClip && typeof sourceClip === 'object' ? sourceClip : {};
  const prod = product && typeof product === 'object' ? product : {};
  const rawShots = Array.isArray(clip.shots)
    ? clip.shots
    : (Array.isArray(clip.scenes)
      ? clip.scenes
      : (Array.isArray(clip.extractedFrames) ? clip.extractedFrames : []));

  const shots = rawShots.map((s, idx) => {
    const item = s && typeof s === 'object' ? s : {};
    const explicitClass = normalizeVisualClass(item.visualClass || item.visual_class || item.classId || '');
    const frameUrl = cleanStr(item.frameUrl || item.frame_url || '', 300);
    const onScreenText = cleanStr(item.onScreenText || item.on_screen_text || '', 200);
    const origAction = cleanStr(item.origAction || item.orig_action || item.action || '', 320);
    const inferredClass = explicitClass || (origAction ? 'live_action' : 'still_frame');
    const taxonomy = TAXONOMY_BY_ID.get(inferredClass);

    const hasEvidence = Boolean(frameUrl || item.verified === true);
    const unverifiedClaimFlag = item.unverifiedClaim === true || item.needsVisualReview === true || item.needs_visual_review === true;
    const needsVisualReview = Boolean(unverifiedClaimFlag || !explicitClass || !hasEvidence);

    return {
      idx: Number(item.idx || idx + 1),
      range: cleanStr(item.range || '', 48) || `Shot ${idx + 1}`,
      sampleT: item.sampleT != null ? Number(item.sampleT) : (item.sample_t != null ? Number(item.sample_t) : null),
      frameUrl,
      visualClass: inferredClass,
      visualClassInferred: !explicitClass,
      remakeRoute: taxonomy ? taxonomy.remakeRoute : 'i2v_character_product_lock',
      cleanPlateRequired: true,
      stripOnScreenOverlays: Boolean(onScreenText),
      onScreenText,
      origAction,
      needsVisualReview,
      reviewStatus: needsVisualReview ? 'needs_visual_review' : 'verified_visual'
    };
  });

  const normalizedSwaps = (Array.isArray(swaps) ? swaps : [])
    .map(normalizeSwapEntry)
    .filter(Boolean);

  if (!normalizedSwaps.length) {
    const prodLabel = cleanStr(prod.name || prod.identity || 'S0 Verified Product', 160);
    normalizedSwaps.push(
      { swapId: 'swap_product_s0', target: 'reference_product', replacement: `${prodLabel} (Pass E++ S0 locked)` },
      { swapId: 'swap_character_vn', target: 'reference_actor', replacement: 'Consistent Vietnamese presenter (1 single CHARACTER_IDENTITY_REF across all shots)' },
      { swapId: 'swap_audio_lang', target: 'voice_and_subtitles', replacement: 'Clean Vietnamese VO + post-edit karaoke subtitles (-14.0 LUFS)' }
    );
  }

  const normalizedAdapt = (Array.isArray(adaptRules) ? adaptRules : [])
    .map(normalizeAdaptEntry)
    .filter(Boolean);

  const adaptCorpus = normText(normalizedAdapt.map((a) => `${a.axis} ${a.ruleId} ${a.adaptedAction}`).join(' '));

  if (prod.ergonomicGrip) {
    const coversGrip = /(ergonomic|grip|cam nam|tay cam|handle|tail)/iu.test(adaptCorpus);
    if (!coversGrip) {
      const gripText = typeof prod.ergonomicGrip === 'string'
        ? cleanStr(prod.ergonomicGrip, 280)
        : 'Hold strictly at the designated ergonomic grip zone with natural wrist angle; never copy an incompatible source grip.';
      normalizedAdapt.push({
        ruleId: 'adapt_auto_ergonomic_grip',
        axis: 'ergonomic_grip',
        sourceRisk: 'Source clip may hold a differently balanced object at mid-body or neck; blind pose copy causes awkward/impossible hand grip.',
        adaptedAction: gripText,
        priority: 'critical',
        autoDerived: true
      });
    }
  }

  if (prod.singleSided) {
    const coversSingleSided = /(single[\s_-]*sided|1 mat|contact[\s_-]*face|opposite[\s_-]*face|orientation|mat lung)/iu.test(adaptCorpus);
    if (!coversSingleSided) {
      const sideText = typeof prod.singleSided === 'string'
        ? cleanStr(prod.singleSided, 280)
        : 'Orient working/contact face inward against target surface and solid opposite back face outward toward camera (Pass E++ S0 priority).';
      normalizedAdapt.push({
        ruleId: 'adapt_auto_single_sided',
        axis: 'single_sided_orientation',
        sourceRisk: 'Source clip may show a double-sided or symmetric item; blind pose copy creates flipped or double-sided artifacts.',
        adaptedAction: sideText,
        priority: 'critical',
        autoDerived: true
      });
    }
  }

  const genProfile = resolveModelGenerationProfile(modelId);
  const needsVisualReview = shots.length === 0 || shots.some((s) => s.needsVisualReview);

  return {
    protocolVersion: REA_VIDEO_VERSION,
    upstream: REA_VIDEO_UPSTREAM,
    decompose: {
      shotCount: shots.length,
      shots,
      needsVisualReview,
      reviewStatus: needsVisualReview ? 'needs_visual_review' : 'verified_visual',
      threeLayerIsolation: REA_VIDEO_PROTOCOL.threeLayerIsolation
    },
    intent: {
      model: genProfile.modelId,
      generate: genProfile,
      swaps: normalizedSwaps,
      adapt: normalizedAdapt,
      singleCharacterRefRule: 'Lock exactly 1 primary CHARACTER_IDENTITY_REF across all shots; forbid face, hair, or wardrobe drift between cuts.'
    },
    opusSystemBrief: buildOpusReaVideoSystemBrief(prod)
  };
}

const REJECTED_CLIP_STATUSES = new Set([
  'rejected_outdated',
  'rejected_low_engagement',
  'rejected',
  'unverified',
  'hidden_metrics'
]);

function isClipEligibleForClone(clip) {
  if (!clip || typeof clip !== 'object') return false;
  const evidence = normText(clip.evidenceStatus || clip.evidence_status || '').replace(/\s+/g, '_');
  const tier = normText(clip.viralTier || clip.viral_tier || '').replace(/\s+/g, '_');
  if (REJECTED_CLIP_STATUSES.has(evidence) || REJECTED_CLIP_STATUSES.has(tier)) return false;
  if (clip.viralPass === false || clip.viral_pass === false) return false;

  const hasPositivePass = clip.viralPass === true || clip.viral_pass === true;
  const hasViralTier = tier === 'mega_viral' || tier === 'high_viral';
  const hasVerifiedEvidence = evidence === 'monid_verified_live' || evidence === 'verified_live_crawl';
  return hasPositivePass || hasViralTier || hasVerifiedEvidence;
}

function computeTokenOverlap(tokensA, tokensB) {
  if (!tokensA.size || !tokensB.size) return { count: 0, ratio: 0 };
  let count = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) count += 1;
  }
  const denom = Math.max(1, Math.min(tokensA.size, tokensB.size));
  return { count, ratio: count / denom };
}

/**
 * Implements the AHMC-First -> Check Kho Angle Warehouse Match workflow.
 * Matches each AHMC concept against radarAngles and verified viralClips
 * (strictly excluding rejected_outdated / rejected_low_engagement clips).
 */
export function matchAhmcConceptsToAngleWarehouse({
  concepts = [],
  radarAngles = [],
  viralClips = []
} = {}) {
  const safeConcepts = Array.isArray(concepts) ? concepts : [];
  const safeAngles = Array.isArray(radarAngles) ? radarAngles : [];
  const eligibleClips = (Array.isArray(viralClips) ? viralClips : []).filter(isClipEligibleForClone);

  const results = safeConcepts.map((rawConcept, idx) => {
    const c = rawConcept && typeof rawConcept === 'object' ? rawConcept : {};
    const conceptId = cleanStr(c.id || c.conceptId || `concept_${idx + 1}`, 80) || `concept_${idx + 1}`;
    const title = cleanStr(c.title || c.name || c.dong_co || conceptId, 200);
    const angleId = cleanStr(c.angleId || c.angle_id || c.goc_mo || '', 48);
    const normAngleId = normText(angleId);

    const conceptText = [
      title,
      c.hook,
      c.hookText,
      c.hook_text,
      c.meat,
      c.cta,
      c.dong_co,
      c.loi_ich,
      c.rao_can,
      ...(Array.isArray(c.keywords) ? c.keywords : [])
    ].filter(Boolean).join(' ');
    const conceptTokens = new Set(tokenize(conceptText));

    // Score Radar Angles
    let bestAngle = null;
    for (const rawAngle of safeAngles) {
      if (!rawAngle || typeof rawAngle !== 'object') continue;
      const aCode = cleanStr(rawAngle.angleId || rawAngle.angle_id || rawAngle.code || rawAngle.id || '', 48);
      const aTitle = cleanStr(rawAngle.title || rawAngle.name || '', 200);
      const aText = [
        aTitle,
        rawAngle.hook,
        rawAngle.hookPattern,
        rawAngle.hook_pattern,
        rawAngle.description,
        ...(Array.isArray(rawAngle.keywords) ? rawAngle.keywords : [])
      ].filter(Boolean).join(' ');
      const aTokens = new Set(tokenize(aText));
      const overlap = computeTokenOverlap(conceptTokens, aTokens);
      const angleMatched = Boolean(normAngleId && normText(aCode) === normAngleId);

      let score = 0;
      if (angleMatched) score += 45;
      score += Math.min(35, overlap.count * 10 + Math.round(overlap.ratio * 15));
      const winIdx = Number(rawAngle.winIndex ?? rawAngle.win_index ?? 0);
      if (Number.isFinite(winIdx) && winIdx > 0) score += Math.min(10, Math.round(winIdx / 10));

      if ((angleMatched || overlap.count >= 2) && (!bestAngle || score > bestAngle.score)) {
        bestAngle = {
          score: Math.min(100, score),
          angleMatched,
          overlapCount: overlap.count,
          angle: {
            angleId: aCode,
            title: aTitle,
            winIndex: winIdx || null
          }
        };
      }
    }

    // Score Eligible Verified Viral Clips
    let bestClip = null;
    for (const clip of eligibleClips) {
      const cAngle = cleanStr(clip.angleId || clip.angle_id || '', 48);
      const cTitle = cleanStr(clip.title || '', 220);
      const cText = [
        cTitle,
        clip.hookPattern,
        clip.hook_pattern,
        clip.fitReason,
        clip.fit_reason,
        ...(Array.isArray(clip.keywords) ? clip.keywords : [])
      ].filter(Boolean).join(' ');
      const cTokens = new Set(tokenize(cText));
      const overlap = computeTokenOverlap(conceptTokens, cTokens);
      const angleMatched = Boolean(normAngleId && normText(cAngle) === normAngleId);

      if (!angleMatched && overlap.count === 0) continue;

      let score = 0;
      if (angleMatched) score += 38;
      score += Math.min(32, overlap.count * 10 + Math.round(overlap.ratio * 14));

      if (clip.viralPass === true || clip.viral_pass === true) score += 12;
      const evStatus = normText(clip.evidenceStatus || clip.evidence_status || '').replace(/\s+/g, '_');
      if (evStatus === 'monid_verified_live') score += 10;
      else if (evStatus === 'verified_live_crawl') score += 6;

      const likes = Number(clip.likes || 0);
      const views = Number(clip.views || 0);
      if (likes >= 25_000 || views >= 500_000) score += 10;
      else if (likes >= 5_000 || views >= 100_000) score += 6;
      else if (likes > 0 || views > 0) score += 3;

      if (score >= 42 && (!bestClip || score > bestClip.score)) {
        bestClip = {
          score: Math.min(100, score),
          angleMatched,
          overlapCount: overlap.count,
          clip: {
            id: clip.id || null,
            platform: clip.platform || null,
            sourceUrl: clip.sourceUrl || clip.source_url || null,
            title: cTitle,
            angleId: cAngle || null,
            viralPass: Boolean(clip.viralPass ?? clip.viral_pass ?? (clip.viralTier === 'mega_viral' || clip.viralTier === 'high_viral')),
            viralTier: clip.viralTier || clip.viral_tier || null,
            evidenceStatus: clip.evidenceStatus || clip.evidence_status || null,
            likes,
            views
          }
        };
      }
    }

    let matchScore = 0;
    if (bestClip && bestAngle) {
      matchScore = Math.min(
        100,
        Math.round(bestClip.score * 0.75 + bestAngle.score * 0.25 + (bestClip.angleMatched && bestAngle.angleMatched ? 8 : 0))
      );
    } else if (bestClip) {
      matchScore = Math.min(100, bestClip.score);
    } else if (bestAngle) {
      matchScore = Math.min(45, Math.round(bestAngle.score * 0.5));
    }

    const canClone = Boolean(bestClip && matchScore >= 50);
    const decision = canClone ? 'clone_available' : 'build_original';
    const recommendedAction = canClone ? 'attach_and_open_clone_studio' : 'continue_normal_ahmc_pipeline';

    let reasonVi = '';
    if (canClone) {
      const parts = [`Khớp clip viral đã xác thực "${bestClip.clip.title}"`];
      if (bestClip.angleMatched) parts.push(`trùng Angle ${bestClip.clip.angleId || angleId}`);
      if (bestClip.clip.likes > 0) parts.push(`${bestClip.clip.likes.toLocaleString('en-US')} likes`);
      if (bestAngle) parts.push(`khớp kho Radar (${bestAngle.angle.angleId || bestAngle.angle.title})`);
      reasonVi = `${parts.join(' · ')} → Sẵn sàng đẩy vào Clone Studio 8 node.`;
    } else if (bestAngle) {
      reasonVi = `Khớp Angle Radar (${bestAngle.angle.angleId || bestAngle.angle.title}) nhưng chưa có clip viral đạt chuẩn Freshness/Viral Gate để clone 1-1 → Tiếp tục luồng AHMC gốc.`;
    } else {
      reasonVi = 'Chưa tìm thấy Angle/clip viral đạt chuẩn phù hợp trong kho → Tiếp tục dựng concept nguyên bản theo luồng AHMC.';
    }

    return {
      conceptId,
      title,
      angleId: angleId || null,
      decision,
      matchScore,
      matchedAngle: bestAngle ? bestAngle.angle : null,
      matchedViralClip: canClone && bestClip ? bestClip.clip : null,
      reasonVi,
      recommendedAction
    };
  });

  const matchedCount = results.filter((r) => r.decision === 'clone_available').length;
  return {
    totalConcepts: results.length,
    matchedCount,
    originalCount: results.length - matchedCount,
    results
  };
}
