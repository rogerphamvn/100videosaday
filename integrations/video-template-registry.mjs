/**
 * Video Template Blueprint Registry v2 (SSOT Engine · Rule #22AI..AL)
 * Loads canonical seed templates from integrations/video-templates-v2.json,
 * enforces Product-Fit Prefilter (Guardrail #1), Zero Auto-Promote (Guardrail #2),
 * Top-3 "Để AI tự chọn" scoring without auto-spending, and Clone-Run -> DRAFT_CLONE conversion.
 */
import registryData from './video-templates-v2.json' with { type: 'json' };

export const TEMPLATE_SCHEMA_VERSION = 'video_template_blueprint_v1';
export const TEMPLATE_REGISTRY_VERSION = registryData.registryVersion;
export const TEMPLATE_CATEGORIES = Object.freeze(registryData.categories);
export const CORE_VIDEO_TEMPLATES = Object.freeze(registryData.templates);

const VALID_STATUSES = new Set(['AUTO_ROUTER', 'DRAFT_CLONE', 'CANDIDATE', 'GOLD_VERIFIED', 'QUARANTINED']);
const VALID_PILLARS = new Set(['AUTO', '#1', '#2', '#3', '#4', '#5', '#6A', '#6B', '#7A', '#7B']);
const VALID_TRACKS = new Set(['AUTO', 'T1', 'T1-BEAUTY-RAW', 'T2', 'T3', 'T3-GENERAL', 'T3-BEAUTY', 'T3-BRAND-DOC', 'TVC']);
const FORBIDDEN_CLAIMS_RE = /\b(y\s*tế|chữa\s*bệnh|đặc\s*trị|trị\s*dứt\s*điểm|khỏi\s*hẳn|100%\s*hết)\b/iu;

export function listCoreTemplates() {
  return CORE_VIDEO_TEMPLATES;
}

export function getCoreTemplateById(id) {
  return CORE_VIDEO_TEMPLATES.find((t) => t.id === id || t.code === id || t.legacyId === id) || null;
}

export function validateTemplateBlueprint(tpl) {
  const errors = [];
  if (!tpl || typeof tpl !== 'object') return { ok: false, errors: ['blueprint_must_be_object'] };
  if (tpl.schemaVersion !== TEMPLATE_SCHEMA_VERSION) errors.push(`schemaVersion must be ${TEMPLATE_SCHEMA_VERSION}`);
  if (!/^tpl_[a-z0-9_]{3,60}$/u.test(String(tpl.id || ''))) errors.push('invalid_id');
  if (!VALID_STATUSES.has(tpl.status)) errors.push(`invalid_status:${tpl.status}`);
  if (!VALID_PILLARS.has(tpl.pillar)) errors.push(`invalid_pillar:${tpl.pillar}`);
  if (!VALID_TRACKS.has(tpl.track)) errors.push(`invalid_track:${tpl.track}`);
  if (!tpl.ui?.title || !tpl.ui?.subtitle) errors.push('missing_ui_title_or_subtitle');
  if (!tpl.productFit?.formFactorWhitelist?.length) errors.push('missing_product_fit_whitelist');
  if (!tpl.qaProfile?.gates || !tpl.qaProfile?.validators?.length) errors.push('missing_qa_profile');

  // Rule #22AK-G3 deterministic lint: T2/T3 multi-character narratives must NOT lock static first_frame_2k_unified
  if (['#1', '#4', '#6A', '#6B'].includes(tpl.pillar) && tpl.id !== 'tpl_t3_live_demo_home_45s') {
    if (tpl.muse2Mode?.anchorStrategy === 'first_frame_2k_unified') {
      errors.push('rule_22ak_g3_forbids_static_first_frame_on_multichar_t2_t3');
    }
  }
  const textBlob = JSON.stringify({ ui: tpl.ui, shotBlueprint: tpl.shotBlueprint });
  if (FORBIDDEN_CLAIMS_RE.test(textBlob)) {
    errors.push('tt_06_2011_forbidden_medical_claim_in_template');
  }
  return { ok: errors.length === 0, errors };
}

/**
 * Guardrail #1 (Kongming): Deterministic Product-Fit Prefilter.
 * Returns { compatible, reasonVi } so mismatched cards are visibly disabled in both Web App & Antigravity Picker.
 */
export function evaluateProductFit(tpl, productContext = {}) {
  if (!tpl || tpl.status === 'AUTO_ROUTER') return { compatible: true, reasonVi: '' };
  if (tpl.status === 'QUARANTINED') {
    return { compatible: false, reasonVi: 'Đang tạm cách ly (QUARANTINED) do vượt ngưỡng lỗi QA liên tiếp.' };
  }
  const fit = tpl.productFit || {};
  const whitelist = Array.isArray(fit.formFactorWhitelist) ? fit.formFactorWhitelist : ['any'];
  const formFactor = String(productContext.formFactor || '').trim().toLowerCase();
  const sizeCm = Number(productContext.sizeCm || 0);
  const hasMirror = Boolean(productContext.hasMirrorSurface);

  if (formFactor && !whitelist.includes('any') && !whitelist.includes(formFactor)) {
    return {
      compatible: false,
      reasonVi: fit.mismatchReasonVi || `Không hợp dạng sản phẩm "${formFactor}" (chỉ hợp: ${whitelist.join(', ')}).`
    };
  }
  if (sizeCm > 0) {
    if (Number.isFinite(fit.minSizeCm) && sizeCm < fit.minSizeCm) {
      return { compatible: false, reasonVi: `SP quá nhỏ (${sizeCm} cm < ${fit.minSizeCm} cm tối thiểu của mẫu).` };
    }
    if (Number.isFinite(fit.maxSizeCm) && fit.maxSizeCm > 0 && sizeCm > fit.maxSizeCm) {
      return { compatible: false, reasonVi: `SP quá lớn (${sizeCm} cm > ${fit.maxSizeCm} cm trần của mẫu).` };
    }
  }
  if (hasMirror && fit.supportsMirrorSurface === false) {
    return { compatible: false, reasonVi: 'Mẫu này không khóa chống chói/lệch gương cho bề mặt kim loại phản chiếu.' };
  }
  return { compatible: true, reasonVi: '' };
}

/**
 * Guardrail #1 + #5: "Để AI tự chọn" (TPL-00) deterministic Top-3 recommender.
 * NEVER triggers API spend — only scores & explains Top-3 compatible templates with transparent USD estimates.
 */
export function recommendTopTemplates(templates, productContext = {}) {
  const hay = [
    productContext.name,
    productContext.skuCode,
    productContext.category,
    productContext.angle,
    productContext.goal,
    productContext.description
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  const cat = String(productContext.category || '').toLowerCase();
  const desiredDur = Number(productContext.durationS || 0);

  const scored = (templates || CORE_VIDEO_TEMPLATES)
    .filter((t) => t.status !== 'AUTO_ROUTER' && t.status !== 'QUARANTINED' && t.status !== 'DRAFT_CLONE')
    .map((tpl) => {
      const fit = evaluateProductFit(tpl, productContext);
      if (!fit.compatible) return { template: tpl, score: -1, compatible: false, reasons: [fit.reasonVi] };
      let score = 20;
      const reasons = [];
      if (tpl.status === 'GOLD_VERIFIED') {
        score += 28;
        reasons.push(`Đã kiểm chứng GOLD (${tpl.ui?.goldSourceClip || tpl.code})`);
      }
      if (cat && (tpl.categories || []).includes(cat)) {
        score += 20;
        reasons.push(`Đúng nhóm ngành "${cat}"`);
      }
      const kws = (tpl.ui?.fitKeywords || []).filter((k) => hay.includes(String(k).toLowerCase()));
      if (kws.length) {
        score += Math.min(30, kws.length * 10);
        reasons.push(`Khớp trực tiếp: ${kws.slice(0, 3).join(', ')}`);
      }
      if (desiredDur > 0 && desiredDur >= tpl.durationRangeS[0] && desiredDur <= tpl.durationRangeS[1]) {
        score += 12;
        reasons.push(`Đúng khung thời lượng ${desiredDur}s`);
      }
      if (!reasons.length) reasons.push(`Khớp cấu trúc ${tpl.track} · Trụ ${tpl.pillar}`);
      return { template: tpl, score, compatible: true, reasons };
    })
    .filter((x) => x.compatible)
    .sort((a, b) => b.score - a.score);

  return {
    autoSpendBlocked: true,
    top3: scored.slice(0, 3).map((x, idx) => ({
      rank: idx + 1,
      id: x.template.id,
      code: x.template.code,
      title: x.template.ui.title,
      status: x.template.status,
      pillar: x.template.pillar,
      track: x.template.track,
      durationRangeS: x.template.durationRangeS,
      costEstimateUsd: x.template.costEstimateUsd,
      score: Math.min(99, x.score),
      reasons: x.reasons
    }))
  };
}

/**
 * Guardrail #2: Convert any completed Video Clone Run (REA-Video 11-layer analysis)
 * into a clean DRAFT_CLONE Video Template Blueprint (ZERO auto-promote to GOLD_VERIFIED!).
 */
export function buildDraftTemplateFromCloneRun(cloneRun = {}, overrides = {}) {
  const runId = String(cloneRun.id || overrides.originCloneRunId || `clone_${Date.now()}`).trim();
  const safeSlug = String(overrides.slug || cloneRun.sourceTitle || cloneRun.source_title || runId)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'viral-clone';
  const id = overrides.id || `tpl_clone_${safeSlug.replace(/-/g, '_').slice(0, 40)}`;
  const pillar = VALID_PILLARS.has(overrides.pillar) ? overrides.pillar : '#6A';
  const track = VALID_TRACKS.has(overrides.track) ? overrides.track : (pillar === '#5' ? 'T1' : pillar === '#1' || pillar === '#4' ? 'T2' : 'T3-GENERAL');
  const dur = Math.max(15, Math.min(180, Number(overrides.durationS || cloneRun.durationS || 45)));
  const isMultiChar = ['#1', '#4', '#6A', '#6B'].includes(pillar);

  const blueprint = {
    schemaVersion: TEMPLATE_SCHEMA_VERSION,
    id,
    code: overrides.code || 'TPL-99',
    slug: safeSlug,
    legacyId: null,
    version: '0.1.0',
    status: 'DRAFT_CLONE',
    pillar,
    track,
    hubSkill: pillar === '#1' || pillar === '#4' ? 'skillai-muse2-microdrama' : 'skillai-muse2-hyperreal-review',
    playbookRef: 'Clone-to-Template (rea-video 11-layer -> Hyper-Real OS v2.3.1 · DRAFT_CLONE)',
    categories: Array.isArray(overrides.categories) && overrides.categories.length
      ? Array.from(new Set(['all', 'clone_new', ...overrides.categories]))
      : ['all', 'clone_new'],
    durationRangeS: [Math.max(15, dur - 15), Math.min(180, dur + 15)],
    ui: {
      title: String(overrides.title || `Clone mẫu: ${cloneRun.sourceTitle || cloneRun.source_title || safeSlug}`).slice(0, 88),
      subtitle: String(overrides.subtitle || `Clone từ ${cloneRun.sourcePlatform || cloneRun.source_platform || 'viral'} · ${dur}s · Chờ Pilot #1 kiểm chứng G1..G5`).slice(0, 138),
      badge: 'Clone · Draft',
      badgeTone: 'warn',
      posterPath: overrides.posterPath || '/style-previews/templates/tpl_00_auto.webp',
      previewVideoId: overrides.previewVideoId || null,
      previewClipWindowS: [0, 8],
      hasMotionLoop: false,
      s0InsetLabel: 'Swap SP S0 vào khuôn',
      goldSourceClip: null,
      accentGradient: 'linear-gradient(155deg, #2d2a3f 0%, #111019 100%)',
      fitKeywords: ['clone', safeSlug, ...(Array.isArray(overrides.fitKeywords) ? overrides.fitKeywords : [])]
    },
    productFit: {
      formFactorWhitelist: Array.isArray(overrides.formFactorWhitelist) && overrides.formFactorWhitelist.length
        ? overrides.formFactorWhitelist
        : ['any'],
      minSizeCm: Number(overrides.minSizeCm ?? 3),
      maxSizeCm: Number(overrides.maxSizeCm ?? 120),
      supportsMirrorSurface: true,
      subtitleAvoidZones: ['product_chest_center'],
      mismatchReasonVi: ''
    },
    muse2Mode: {
      imageModel: 'apimart/muse-image-2-ext',
      videoModel: 'apimart/muse-video-2-ext',
      anchorStrategy: isMultiChar ? 'reference_job_ids_only' : 'first_frame_2k_unified',
      promptMode: isMultiChar ? 'raw_multishot_drama' : 'raw_handheld_affiliate',
      maxShotsPer15s: isMultiChar ? 4 : 2,
      forbidStaticFirstFrameLock: isMultiChar
    },
    s0Slots: [
      { slot: 's0_swap_hero', labelVi: 'Ảnh thật SP S0 thay thế ruột clip gốc', productType: 'generic', plane: 'chest_same_plane', required: true }
    ],
    shotBlueprint: Array.isArray(overrides.shotBlueprint) && overrides.shotBlueprint.length
      ? overrides.shotBlueprint
      : [
          { beat: 1, rangeS: '0–15s', role: 'Hook nhịp gốc đã tách thương hiệu cũ -> gắn S0 thật', cuts: isMultiChar ? 3 : 2, silentFoleyBeat: true },
          { beat: 2, rangeS: `15–${dur}s`, role: 'Thân bài & chuyển cảnh theo khung nhịp clone + kiểm định G1..G5', cuts: isMultiChar ? 6 : 2, silentFoleyBeat: true }
        ],
    audioColorPreset: {
      zoneABgmS: Math.min(45, dur),
      atmosLufs: [-27.5, -26.5],
      earlyReflectionGlue: true,
      satRange: [50, 74],
      p5Range: [9, 15],
      colorSpec: 'bt709/bt709/bt709',
      subtitleMode: track === 'T1' ? 'zero_subs_raw_t1' : 'rule_22o_v3_scrim_y1495',
      singlePass2kNoDoubleEncode: true
    },
    qaProfile: {
      hyperrealOs: '2.3.1',
      rules: ['22AI', '22AJ', '22AK', '22O-v3', 'TT 06/2011'],
      gates: {
        G1_box_face_max: 0.78,
        G1_side_box_max: 0.28,
        G2_min_lap_720p: 180,
        G2_min_face_px: 144,
        G3_min_cuts_48s: isMultiChar ? 8 : 2,
        G4_min_p25_db_48s: -30.0,
        G5_require_gold_board: true
      },
      goldBenchmarkIds: ['8803', '1203', '9510', '9621'],
      validators: ['qa_product_s0_forensic_gate.py', 'qa_master_signoff_gate.py']
    },
    costEstimateUsd: [Number((Math.ceil(dur / 15) * 0.19).toFixed(2)), Number((Math.ceil(dur / 15) * 0.22 + 0.08).toFixed(2))],
    telemetry: {
      pilotPassCount: 0,
      consecutiveRejects: 0,
      avgCostUsd: 0,
      lastOwnerVerdict: null,
      originCloneRunId: runId
    }
  };
  return blueprint;
}
