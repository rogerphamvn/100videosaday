/**
 * 1. Pre-Generation Model Price Comparison Matrix (Image & Video 15s / 30s / 45s / 60s)
 *    using honest documented catalog rates & real measured system rates (zero fabricated pricing).
 * 2. Multi-Segment 15s Continuity Video Planner (15s = 1 clip; 30s = 2x15s; 45s = 3x15s; 60s = 4x15s)
 *    ensuring every 30s–60s concept carries a locked Continuity Bible + Start-Frame Anchor + End-Frame Handoff
 *    so individual 15s AI clips stitch together seamlessly.
 */
import { getCuratedMediaModels } from './media-providers.mjs';

const VALID_DURATIONS = new Set([15, 30, 45, 60]);
const MUSE2_MODEL_RE = /(?:^|:|\/)muse-video-2(?:-ext)?$/i;

/**
 * Exclusive 30s single-clip capability rule:
 * ONLY Muse Video 2.0 (muse-video-2-ext) supports up to 30s per clip (30s = 1 clip, 45s = 2 clips [30s+15s], 60s = 2 clips [30s+30s]).
 * All other video models keep the standard 15s segment cadence unchanged.
 */
export function isMuse2VideoModel(modelId = '') {
  return MUSE2_MODEL_RE.test(String(modelId || '').trim());
}

export function resolveMaxClipSecondsForModel(modelId = '') {
  return isMuse2VideoModel(modelId) ? 30 : 15;
}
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
    if (id === 'muse-image-2-ext') return '💎 Siêu rẻ $0.0048 (1K) · $0.0072 (2K) · 10 ref @Image · Đồng bộ Muse Video 2.0';
    if (id === 'gpt-image-2.6-ext') return '⭐ GPT Image 2.6 Flat $0.0085 (1K) · 16 ref & quality high không phụ phí';
    if (id.includes('gpt-image-2.6') && model.provider === 'apimart') return '⭐ GPT Image 2.6 APIMart (-20% vs Monid) · Chữ Việt & chi tiết sắc nét';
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
  if (id === 'muse-video-2-ext') {
    const mClips = Math.ceil(durationSeconds / 30);
    return durationSeconds === 30
      ? '💎 Muse Video 2.0 Ext · Tạo liền 1 clip 30s (0 ghép) · ~$0.012/s · 10 ref @Image'
      : durationSeconds >= 45
        ? `💎 Muse Video 2.0 Ext · Chỉ cần ${mClips} clip (tối đa 30s/clip) · ~$0.012/s · ít vết nối`
        : '💎 Muse Video 2.0 Ext · Siêu rẻ $0.012/s · Tối đa 30s/clip (30s=1 clip · 60s=2 clip)';
  }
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
    const isMuse2 = isMuse2VideoModel(m.modelId);
    const modelMaxSegS = isMuse2 ? 30 : 15;
    const modelClipCount = Math.ceil(dur / modelMaxSegS);
    const modelClipDurS = Math.min(modelMaxSegS, dur);
    const modelStitchReq = modelClipCount > 1;
    const stitchStrategy = isMuse2
      ? (dur <= 30
          ? `Riêng Muse Video 2.0 Ext tạo liền 1 clip ${dur}s (tối đa 30s/clip, 0 vết cắt ghép).`
          : dur === 45
            ? 'Riêng Muse Video 2.0 Ext chỉ cần 2 clip (Clip 1: 30s + Clip 2: 15s) đồng bộ Continuity Bible thay vì 3×15s.'
            : 'Riêng Muse Video 2.0 Ext chỉ cần 2 clip × 30s đồng bộ Continuity Bible thay vì 4×15s — tối giản vết nối.')
      : (dur > 15
          ? `Tạo ${modelClipCount} clip × ${modelClipDurS}s đồng bộ Continuity Bible (Frame cuối Clip N = Anchor Frame đầu Clip N+1) rồi ghép liền mạch thành ${dur}s.`
          : 'Tạo trực tiếp 1 clip 15s (khuyên dùng Omni Flash 1.2 để test nhanh & tiết kiệm).');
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
      estimatedPerClipUsd: perSec != null ? Number((perSec * modelClipDurS).toFixed(4)) : null,
      estimatedTotalUsd: totalUsd,
      durationSeconds: dur,
      clipCount: modelClipCount,
      clipDurationS: modelClipDurS,
      maxClipS,
      stitchRequired: modelStitchReq,
      stitchStrategy,
      priceSource: p.measured10sUsd != null ? 'measured_on_system' : (perSec != null ? 'documented_catalog' : 'provider_quote_required'),
      priceNote: clean(p.note, perSec != null ? `Giá tham chiếu ~$${perSec}/s × ${dur}s (${modelClipCount}×${modelClipDurS}s)` : 'Chưa có bảng giá cố định — cần xem quote provider'),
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
    note: 'Chi phí là ước tính tham chiếu từ catalog/đo thực tế trên hệ thống (không phải cam kết trần của provider). Mặc định các model ghép N clip × 15s; RIÊNG Muse Video 2.0 Ext tạo tối đa 30s/clip (30s = 1 clip, 45s = 30s+15s, 60s = 2×30s).'
  };
}

const MUSE2_SEGMENT_TEMPLATES = {
  15: [
    { role: 'hook_demo_cta', label: 'Clip 1 · Muse 2 Continuous 15s · Hook + Demo S0 + CTA (0–15s)', start: 0, end: 15, beatSummary: '0–3s Hook giữ chân · 3–11s Demo công dụng & bằng chứng thật S0 · 11–15s CTA giỏ hàng' }
  ],
  30: [
    { role: 'full_30s_single_clip', label: 'Clip 1 (Liền 30s · Không ghép) · Hook 0–3s + Demo S0 + Kết quả & CTA (0–30s)', start: 0, end: 30, beatSummary: 'Riêng Muse 2 tạo 1 clip liền 30s: 0–3s Hook · 3–10s Đặt bối cảnh & nỗi đau · 10–22s Demo cận cảnh & chứng minh S0 · 22–30s Kết quả + CTA giỏ hàng' }
  ],
  45: [
    { role: 'hook_meat_30s', label: 'Clip 1 (Muse 2 · 30s) · Hook + Bối cảnh + Demo Vật Lý Lõi S0 (0–30s)', start: 0, end: 30, beatSummary: '0–3s Hook trực diện · 3–12s Nỗi đau & bối cảnh thật · 12–28s Demo cơ chế & bằng chứng vật lý khóa Pass E · 28–30s Dừng neo 3/4 S0' },
    { role: 'proof_cta_15s', label: 'Clip 2 (Muse 2 · 15s) · Kiểm chứng cuối + Bao bì S0 & CTA Giỏ Hàng (30–45s)', start: 30, end: 45, beatSummary: '30–32s Nối mượt Frame 30s của Clip 1 · 32–39s Kết quả / Treo gọn & Bao bì S0 · 39–45s CTA kiểm tra giỏ hàng (không gắn giá cứng)' }
  ],
  60: [
    { role: 'hook_demo_part1_30s', label: 'Clip 1 (Muse 2 · 30s) · Hook + Câu chuyện + Cơ chế & Demo S0 Phần 1 (0–30s)', start: 0, end: 30, beatSummary: '0–3s Hook dừng lướt · 3–12s Kể câu chuyện & rào cản cũ · 12–28s Giải phẫu S0 + Demo cận cảnh phần 1 · 28–30s Neo khung ổn định chuyển giao' },
    { role: 'demo_part2_cta_30s', label: 'Clip 2 (Muse 2 · 30s) · Demo Thực Tế + Bảo Quản 7 Ngày + Hộp S0 & CTA (30–60s)', start: 30, end: 60, beatSummary: '30–32s Nối mượt Frame 30s của Clip 1 · 32–46s Demo thao tác thực tế & xóa rào cản · 46–54s Bảo quản & Hộp chính hãng S0 · 54–60s CTA kiểm tra giỏ hàng' }
  ]
};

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
  const isMuse2 = isMuse2VideoModel(preferredModel);
  const maxSegS = isMuse2 ? 30 : 15;
  const templates = (isMuse2 ? MUSE2_SEGMENT_TEMPLATES[dur] : SEGMENT_TEMPLATES[dur]) || SEGMENT_TEMPLATES[45];
  const slots = asArray(referenceSlots).map(Number).filter((n) => Number.isInteger(n) && n >= 1);
  const cleanSlots = slots.length ? slots : [8, 9, 10, 11];

  const identity = clean(productTruth.identity, clean(concept.name, 'Sản phẩm thật khóa S0'));
  const mustKeep = asArray(productTruth.must_keep).slice(0, 5);
  const forbidden = asArray(productTruth.forbidden_changes).slice(0, 5);
  const hookText = clean(concept.hook3s || concept.hook_text, 'Mở cảnh trực diện vào bằng chứng sản phẩm thật');
  const meatText = clean(concept.meatScript || concept.meat_script || concept.subtitle, 'Demo trực tiếp công dụng & chi tiết thật S0');
  const ctaText = clean(concept.cta5 || concept.cta, 'Bấm xem giỏ hàng góc trái bên dưới');

  const continuityBible = {
    product_geometry_lock: `${identity}${mustKeep.length ? ` · MUST KEEP: ${mustKeep.join('; ')}` : ''}`,
    reference_slots: cleanSlots,
    environment_lighting_lock: 'Motivated neutral architectural daylight (5200K–5500K) through diffused side window + heavy black Duvetyne negative fill on shadow side across ALL clips — zero flat golden-beige AI wall wash, zero oily specular skin reflection.',
    subject_wardrobe_lock: 'Same natural Vietnamese talent, dry matte powder-finished skin (zero oily forehead/collarbone sheen), and modest neutral linen top across every clip — zero wardrobe, skin-tone, or manicure swaps between segments.',
    camera_color_lock: '9:16 vertical · Sony BURANO 8.6K (ARRI PL, 16-stop DR) / Sony VENICE 2 (8K X-OCN) S-Gamut3.Cine → Kodak 2383 neutral commercial grade · 40mm–50mm ARRI PL prime T4.5–T5.6 dual sharpness (both subject & S0 product razor sharp) · candid off-axis 3/4 framing (NO centered AI portrait) · subtle 35mm organic film grain · zero baked AI text.',
    audio_vo_lock: 'Single consistent Vietnamese VO voice, steady pace (~3.2 words/sec), continuous ambient room-tone bed + crisp tactile Foley bridging cuts.',
    forbidden_drift: forbidden.length ? forbidden : ['No deformed product geometry', 'No double-sided bristles', 'No oily/plastic skin sheen', 'No centered symmetrical AI portrait', 'No hardcoded price on final CTA']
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

    const segDurS = tpl.end - tpl.start;
    const segmentPrompt = [
      `[CLIP ${idx + 1}/${templates.length} · ${tpl.start}–${tpl.end}s (${segDurS}s segment for ${dur}s continuous ad${isMuse2 ? ' · Muse 2 max 30s/clip' : ''}) · 9:16]`,
      `CONTINUITY LOCK: ${continuityBible.environment_lighting_lock} | ${continuityBible.subject_wardrobe_lock}`,
      `CAMERA & COLOR LOCK: ${continuityBible.camera_color_lock}`,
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
    clip_duration_s: Math.min(maxSegS, dur),
    max_clip_duration_s: maxSegS,
    muse2_extended_mode: isMuse2,
    stitch_required: segments.length > 1,
    continuity_bible: continuityBible,
    segments,
    cost_comparison: pricing.models.slice(0, 6)
  };
}

export function validateVideoSegments(segments, targetDurationS, options = {}) {
  const errors = [];
  const dur = Number(targetDurationS || 15);
  if (!VALID_DURATIONS.has(dur)) errors.push(`target_duration_s must be 15, 30, 45, or 60 (got ${dur}).`);
  const list = asArray(segments);
  const inferredModel = options?.modelId || options?.preferredModel || list[0]?.recommended_model || '';
  const maxSegS = resolveMaxClipSecondsForModel(inferredModel);
  const expected = Math.ceil(dur / maxSegS);
  if (list.length !== expected) {
    errors.push(`For ${dur}s video${maxSegS === 30 ? ' (Muse 2 max 30s/clip)' : ''}, video_segments must contain exactly ${expected} clips of <=${maxSegS}s (got ${list.length}).`);
  }
  list.forEach((seg, idx) => {
    const s = safeObj(seg);
    const d = Number(s.duration_s || (Number(s.t_end) - Number(s.t_start)));
    if (!Number.isFinite(d) || d <= 0 || d > maxSegS) {
      errors.push(`video_segments[${idx}] duration_s must be 1..${maxSegS}s (got ${d}).`);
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
