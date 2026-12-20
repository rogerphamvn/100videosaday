/**
 * 1. Pre-Generation Model Price Comparison Matrix (Image & Video 15s / 30s / 45s / 60s)
 *    using honest documented catalog rates & real measured system rates (zero fabricated pricing).
 * 2. Multi-Segment 15s Continuity Video Planner (15s = 1 clip; 30s = 2x15s; 45s = 3x15s; 60s = 4x15s)
 *    ensuring every 30s–60s concept carries a locked Continuity Bible + Start-Frame Anchor + End-Frame Handoff
 *    so individual 15s AI clips stitch together seamlessly.
 */
import { getCuratedMediaModels } from './media-providers.mjs';

const VALID_DURATIONS = new Set([15, 30, 45, 60]);
const PROVIDER_LABELS = Object.freeze({
  apimart: 'APIMart',
  kie: 'KIE.ai',
  fal: 'fal.ai',
  openrouter: 'OpenRouter',
  replicate: 'Replicate'
});

const asArray = (v) => (Array.isArray(v) ? v : []);
const safeObj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const clean = (v, fb = '') => (typeof v === 'string' && v.trim() ? v.trim() : fb);

function recommendBadge(model, mediaType, durationSeconds) {
  const id = String(model.modelId || '').toLowerCase();
  if (mediaType === 'image') {
    if (id.includes('gpt-image-2.6') && model.provider === 'apimart') return '⭐ Khuyên dùng #1 · GPT Image 2.6 · Khóa S0 & bao bì sắc nét';
    if (id.includes('gpt-image-2.5-flare') && model.provider === 'apimart') return '⭐ Ổn định · Khóa S0 & chữ Việt';
    if (id === 'minimax-h3/image-edit') return '⭐ Rẻ hơn APIMart ~52% · 16 ref S0 · 4K gốc';
    if (id === 'minimax-h3-image') return '🖼️ MiniMax H3 · 16 ref S0 (dự phòng APIMart)';
    if (id.includes('qwen3') || id.includes('qwen-image')) return '💸 Siêu rẻ · Test số lượng lớn';
    if (id.includes('nano-banana')) return '✨ Ánh sáng tự nhiên';
    return '🎨 Ảnh ref S0';
  }
  if (id.includes('omni-1.2-flash') || id.includes('omni-flash-1-2')) {
    return durationSeconds === 15
      ? '⭐ Tốt nhất 15s · Siêu rẻ test nhiều góc'
      : `⭐ Tốt nhất ghép ${Math.ceil(durationSeconds / 15)}×15s tiết kiệm`;
  }
  if (id === 'muse-video-2-ext') return '💎 Muse Video 2.0 Ext · Siêu rẻ $0.012/s · 10 ref @Image · 4–30s';
  if (id === 'minimax-h3/reference-to-video') return '⭐ MiniMax H3 rẻ nhất (KIE) · Stereo · 5 ref free';
  if (id === 'minimax-hailuo-2.3-fast') return '⚡ Hailuo 2.3 Fast · Rẻ & nhanh (tối đa 10s/clip)';
  if (id === 'minimax-h3-max') return '🎬 MiniMax H3 Max · 480P–1080P (APIMart)';
  if (id === 'minimax-h3') return '🎥 MiniMax H3 2K + Stereo (dự phòng APIMart)';
  if (id.includes('seedance-2-5-flash') || id.includes('kling-4.0/reference')) return '⚖️ Cân bằng giá & độ nét';
  if (id.includes('happywan-prime') || id.includes('kling-v4.5')) return '🎬 Điện ảnh cao cấp';
  if (id.includes('seedance-2.5') || id.includes('kling-v4')) return '🎥 Quảng cáo ổn định';
  return '🎬 Video ref S0';
}

export function buildModelPriceComparison({ mediaType = 'video', durationSeconds = 15 } = {}) {
  const type = mediaType === 'image' ? 'image' : 'video';
  const dur = VALID_DURATIONS.has(Number(durationSeconds)) ? Number(durationSeconds) : 15;
  const clipCount = type === 'video' ? Math.ceil(dur / 15) : 1;
  const clipDurationS = type === 'video' ? Math.min(15, dur) : 0;

  const curated = getCuratedMediaModels().filter((m) => m.mediaType === type && m.adapterImplemented === true);
  const rows = curated.map((m) => {
    const p = safeObj(m.pricing);
    const maxClipS = Number(m.durations?.max || (type === 'video' ? 15 : 0));
    if (type === 'image') {
      const catalogUsd = typeof p.perImageUsd === 'number' ? p.perImageUsd : null;
      const measuredUsd = typeof p.measuredUsd === 'number' ? p.measuredUsd : null;
      const sortCost = measuredUsd ?? catalogUsd ?? 999;
      return {
        provider: m.provider,
        providerLabel: PROVIDER_LABELS[m.provider] || m.provider,
        modelId: m.modelId,
        name: m.name || m.modelId,
        mediaType: 'image',
        unitLabel: '/ảnh',
        catalogUnitUsd: catalogUsd,
        measuredUnitUsd: measuredUsd,
        estimatedTotalUsd: measuredUsd ?? catalogUsd,
        clipCount: 1,
        clipDurationS: 0,
        maxClipS: 0,
        stitchRequired: false,
        priceSource: measuredUsd != null ? 'measured_and_catalog' : (catalogUsd != null ? 'documented_catalog' : 'provider_quote_required'),
        priceNote: clean(p.note, catalogUsd != null ? 'Giá tham chiếu catalog (chưa bao gồm biến động độ phân giải)' : 'Chưa có bảng giá cố định — xem quote trực tiếp'),
        bestFor: recommendBadge(m, 'image', dur),
        _sort: sortCost
      };
    }

    const perSec = typeof p.perSecondUsd === 'number' ? p.perSecondUsd : null;
    const per15s = perSec != null ? Number((perSec * 15).toFixed(4)) : null;
    const totalUsd = perSec != null ? Number((perSec * dur).toFixed(4)) : null;
    return {
      provider: m.provider,
      providerLabel: PROVIDER_LABELS[m.provider] || m.provider,
      modelId: m.modelId,
      name: m.name || m.modelId,
      mediaType: 'video',
      unitLabel: '/giây',
      perSecondUsd: perSec,
      estimated15sUsd: per15s,
      estimated30sUsd: perSec != null ? Number((perSec * 30).toFixed(4)) : null,
      estimated45sUsd: perSec != null ? Number((perSec * 45).toFixed(4)) : null,
      estimated60sUsd: perSec != null ? Number((perSec * 60).toFixed(4)) : null,
      estimatedPerClipUsd: perSec != null ? Number((perSec * clipDurationS).toFixed(4)) : null,
      estimatedTotalUsd: totalUsd,
      durationSeconds: dur,
      clipCount,
      clipDurationS,
      maxClipS,
      stitchRequired: dur > 15,
      stitchStrategy: dur > 15
        ? `Tạo ${clipCount} clip × ${clipDurationS}s đồng bộ Continuity Bible (Frame cuối Clip N = Anchor Frame đầu Clip N+1) rồi ghép liền mạch thành ${dur}s.`
        : 'Tạo trực tiếp 1 clip 15s (khuyên dùng Omni Flash 1.2 để test nhanh & tiết kiệm).',
      priceSource: p.measured10sUsd != null ? 'measured_on_system' : (perSec != null ? 'documented_catalog' : 'provider_quote_required'),
      priceNote: clean(p.note, perSec != null ? `Giá tham chiếu ~$${perSec}/s × ${dur}s (${clipCount}×${clipDurationS}s)` : 'Chưa có bảng giá cố định — cần xem quote provider'),
      bestFor: recommendBadge(m, 'video', dur),
      _sort: totalUsd ?? 999
    };
  });

  rows.sort((a, b) => a._sort - b._sort);
  const cleanRows = rows.map(({ _sort, ...rest }) => rest);

  return {
    mediaType: type,
    durationSeconds: type === 'video' ? dur : null,
    clipCount,
    clipDurationS,
    stitchRequired: type === 'video' && dur > 15,
    cheapestModel: cleanRows.find((r) => r.estimatedTotalUsd != null) || null,
    models: cleanRows,
    note: 'Chi phí là ước tính tham chiếu từ catalog/đo thực tế trên hệ thống (không phải cam kết trần của provider). Với video 30s/45s/60s, tổng giá = N clip × 15s ghép nối liên tục.'
  };
}

const SEGMENT_TEMPLATES = {
  15: [
    { role: 'hook_demo_cta', label: 'Clip 1 · Hook 0–3s + Demo/Proof + CTA (0–15s)', start: 0, end: 15, beatSummary: '0–3s Hook giữ chân · 3–11s Demo công dụng & bằng chứng thật S0 · 11–15s CTA chốt đơn' }
  ],
  30: [
    { role: 'hook_setup', label: 'Clip 1 · Hook 0–3s + Bối cảnh & Nỗi đau (0–15s)', start: 0, end: 15, beatSummary: '0–3s Hook trực diện · 3–9s Đặt bối cảnh thực tế · 9–15s Mở sản phẩm thật S0 & chuyển động neo cuối clip' },
    { role: 'proof_cta', label: 'Clip 2 · Chứng minh S0 + Kết quả & CTA (15–30s)', start: 15, end: 30, beatSummary: '15–17s Nối mượt từ frame cuối Clip 1 · 17–24s Demo cận cảnh & chứng minh · 24–30s Kết quả + CTA 5 yếu tố' }
  ],
  45: [
    { role: 'hook_setup', label: 'Clip 1 · Hook 0–3s + Đặt vấn đề & Bối cảnh (0–15s)', start: 0, end: 15, beatSummary: '0–3s Hook 3 giây đầu · 3–10s Nỗi đau / Rào cản thật · 10–15s Đưa sản phẩm S0 vào khung hình chuẩn bị demo' },
    { role: 'meat_demo', label: 'Clip 2 · Demo Cơ chế & Bằng chứng vật lý (15–30s)', start: 15, end: 30, beatSummary: '15–17s Nối frame cuối Clip 1 · 17–26s Thao tác demo cốt lõi (Meat) khóa Pass E · 26–30s Cận kết quả bề mặt' },
    { role: 'proof_cta', label: 'Clip 3 · Kiểm chứng cuối + Hộp S0 & CTA (30–45s)', start: 30, end: 45, beatSummary: '30–32s Nối frame cuối Clip 2 · 32–39s Bằng chứng tổng kết / Treo gọn & Hộp thật · 39–45s CTA 5 yếu tố chốt đơn' }
  ],
  60: [
    { role: 'hook_story', label: 'Clip 1 · Hook 0–3s + Câu chuyện / Nỗi đau (0–15s)', start: 0, end: 15, beatSummary: '0–3s Hook dừng lướt · 3–11s Kể nỗi đau & rào cản cũ · 11–15s Xuất hiện sản phẩm S0 ở khung trung' },
    { role: 'demo_part1', label: 'Clip 2 · Cơ chế & Demo cận cảnh phần 1 (15–30s)', start: 15, end: 30, beatSummary: '15–17s Nối frame cuối Clip 1 · 17–30s Thao tác kiểm chứng độ êm & thiết kế thật S0' },
    { role: 'demo_part2', label: 'Clip 3 · Demo sử dụng thực tế & Xóa rào cản (30–45s)', start: 30, end: 45, beatSummary: '30–32s Nối frame cuối Clip 2 · 32–45s Chứng minh cầm nắm/độ bền/thao tác thực tế trong bối cảnh khóa ánh sáng' },
    { role: 'recap_cta', label: 'Clip 4 · Tổng kết + Bao bì gốc & CTA chốt đơn (45–60s)', start: 45, end: 60, beatSummary: '45–47s Nối frame cuối Clip 3 · 47–53s Tổng kết lợi ích + Hộp bao bì S0 · 53–60s CTA 5 yếu tố rõ ràng' }
  ]
};

export function planContinuousVideoSegments({
  durationSeconds = 45,
  concept = {},
  productTruth = {},
  referenceSlots = [8, 9, 10, 11],
  preferredModel = 'apimart:gemini-omni-1.2-flash'
} = {}) {
  const dur = VALID_DURATIONS.has(Number(durationSeconds)) ? Number(durationSeconds) : 45;
  const templates = SEGMENT_TEMPLATES[dur] || SEGMENT_TEMPLATES[45];
  const slots = asArray(referenceSlots).map(Number).filter((n) => Number.isInteger(n) && n >= 1);
  const cleanSlots = slots.length ? slots : [8, 9, 10, 11];

  const identity = clean(productTruth.identity, clean(concept.name, 'Sản phẩm thật khóa S0'));
  const mustKeep = asArray(productTruth.must_keep).slice(0, 5);
  const forbidden = asArray(productTruth.forbidden_changes).slice(0, 5);
  const hookText = clean(concept.hook3s || concept.hook_text, 'Mở cảnh trực diện vào bằng chứng sản phẩm thật');
  const meatText = clean(concept.meatScript || concept.meat_script || concept.subtitle, 'Demo trực tiếp công dụng & chi tiết thật S0');
  const ctaText = clean(concept.cta5 || concept.cta, 'Bấm giỏ hàng góc trái để đặt hàng chính hãng');

  const continuityBible = {
    product_geometry_lock: `${identity}${mustKeep.length ? ` · MUST KEEP: ${mustKeep.join('; ')}` : ''}`,
    reference_slots: cleanSlots,
    environment_lighting_lock: 'Warm sunlit travertine stone bathroom · consistent soft side-window daylight (4800K–5000K) across ALL clips — zero sudden color temperature shifts.',
    subject_wardrobe_lock: 'Same natural hand / modest cream linen top across every clip — zero wardrobe or manicure swaps between segments.',
    camera_color_lock: '9:16 vertical · 35mm f/3.2 consistent natural editorial color grade (warm stone, honey bamboo, velvety cream) · zero baked AI text.',
    audio_vo_lock: 'Single consistent Vietnamese female VO voice, steady pace (~3.2 words/sec), continuous ambient bathroom room-tone bed + crisp tactile Foley bridging cuts.',
    forbidden_drift: forbidden.length ? forbidden : ['No deformed product geometry', 'No double-sided bristles', 'No unverified detachable seams']
  };

  const segments = templates.map((tpl, idx) => {
    const isFirst = idx === 0;
    const isLast = idx === templates.length - 1;
    const startAnchor = isFirst
      ? 'Frame 0 cold-start directly on hero product action in full uncropped view (no black fade, no empty intro).'
      : `LOCK FIRST FRAME = exact final frame of Clip #${idx} (same camera distance, lighting 4800K, hand grip on tail jute wrap, and exact product position) for invisible stitch.`;
    const endHandoff = isLast
      ? 'Hold clean final composition for 1.5s with product + clean bottom-left negative space ready for cart overlay.'
      : `End at t=${tpl.end}s on a steady 0.6s readable product/hand pose (3/4 Pass E angle) so Clip #${idx + 2} can anchor its first frame seamlessly.`;
    const transitionToNext = isLast
      ? 'Clean audio tail & static hold for platform CTA.'
      : `Match-cut on motion from Clip #${idx + 1} End-Frame → Clip #${idx + 2} Start-Frame + 0.2s J-cut VO overlap.`;

    const spokenVi = isFirst
      ? hookText
      : isLast
        ? ctaText
        : `${meatText} (Phần ${idx}/${Math.max(1, templates.length - 2)}).`;
    const onScreenVi = isFirst
      ? hookText.slice(0, 42)
      : isLast
        ? 'Xem giỏ hàng góc trái'
        : tpl.label.replace(/^Clip \d+ · /, '').slice(0, 42);

    const segmentPrompt = [
      `[CLIP ${idx + 1}/${templates.length} · ${tpl.start}–${tpl.end}s (15s segment for ${dur}s continuous ad) · 9:16]`,
      `CONTINUITY LOCK: ${continuityBible.environment_lighting_lock} | ${continuityBible.subject_wardrobe_lock}`,
      `PRODUCT S0 LOCK (slots [${cleanSlots.join(', ')}]): ${continuityBible.product_geometry_lock}`,
      `START ANCHOR: ${startAnchor}`,
      `BEAT ACTION (${tpl.role}): ${tpl.beatSummary}. Concept focus: ${isFirst ? hookText : isLast ? ctaText : meatText}`,
      `END HANDOFF: ${endHandoff}`,
      `NO BAKED TEXT · NO FOREIGN PROPS.`
    ].join(' ');

    return {
      clip_index: idx + 1,
      total_clips: templates.length,
      t_start: tpl.start,
      t_end: tpl.end,
      duration_s: tpl.end - tpl.start,
      role: tpl.role,
      label: tpl.label,
      beat_summary: tpl.beatSummary,
      start_frame_anchor: startAnchor,
      end_frame_handoff: endHandoff,
      transition_to_next: transitionToNext,
      recommended_model: preferredModel,
      reference_slots: cleanSlots,
      spoken_vi: spokenVi,
      on_screen_text_vi: onScreenVi,
      segment_prompt: segmentPrompt,
      negative_constraints: continuityBible.forbidden_drift
    };
  });

  const pricing = buildModelPriceComparison({ mediaType: 'video', durationSeconds: dur });
  return {
    schema_version: 'chl-video-segments/1.0',
    concept_id: clean(concept.id, 'C01'),
    target_duration_s: dur,
    clip_count: segments.length,
    clip_duration_s: 15,
    stitch_required: dur > 15,
    continuity_bible: continuityBible,
    segments,
    cost_comparison: pricing.models.slice(0, 6)
  };
}

export function validateVideoSegments(segments, targetDurationS) {
  const errors = [];
  const dur = Number(targetDurationS || 15);
  if (!VALID_DURATIONS.has(dur)) errors.push(`target_duration_s must be 15, 30, 45, or 60 (got ${dur}).`);
  const list = asArray(segments);
  const expected = Math.ceil(dur / 15);
  if (list.length !== expected) {
    errors.push(`For ${dur}s video, video_segments must contain exactly ${expected} clips of <=15s (got ${list.length}).`);
  }
  list.forEach((seg, idx) => {
    const s = safeObj(seg);
    const d = Number(s.duration_s || (Number(s.t_end) - Number(s.t_start)));
    if (!Number.isFinite(d) || d <= 0 || d > 15) {
      errors.push(`video_segments[${idx}] duration_s must be 1..15s (got ${d}).`);
    }
    if (idx > 0 && !clean(s.start_frame_anchor)) {
      errors.push(`video_segments[${idx}] missing start_frame_anchor linking to Clip #${idx} end frame.`);
    }
    if (idx < list.length - 1 && !clean(s.end_frame_handoff)) {
      errors.push(`video_segments[${idx}] missing end_frame_handoff for seamless stitch into Clip #${idx + 2}.`);
    }
    if (!clean(s.segment_prompt)) {
      errors.push(`video_segments[${idx}] missing segment_prompt.`);
    }
  });
  return { valid: errors.length === 0, errors };
}
