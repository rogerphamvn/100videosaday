/**
 * TikReel-Style Vertical 9:16 Video Editing Templates Catalog & Agent Auto-Select Engine
 * Bridges AI-generated video assets (MiniMax H3 / Omni Flash / S0 footage) directly to
 * local Motion Graphic 3D & Video Edit Hub skills (`video-motion-715`, `product-composite-video`,
 * `code-rendered-video`, `video-content-factory` L4/L5, `dung-video-tho`, `video-effects`).
 * Reference UX: https://www.tikreel.net/#concepts
 */

import {
  autoSelectCdDirection,
  auditDeepScriptCompliance
} from './cd-creative-direction.mjs';
import { isMuse2VideoModel } from './video-segment-planner.mjs';

export const VIDEO_TEMPLATES = Object.freeze([
  {
    id: 'tpl-product-demo-3d',
    title: 'Demo vật lý & Soi 3D',
    badge: 'Phổ biến',
    badgeTone: 'coral',
    category: 'Làm đẹp / Gia dụng',
    durationRangeS: [15, 30],
    previewCaption: 'Test thật 0–3s · Lông 0.08mm',
    previewAccent: 'linear-gradient(160deg, #2d3e2e 0%, #141c15 100%)',
    hubSkill: 'product-composite-video + video-motion-715',
    motionRecipeId: 'portable-485:G203',
    editPipeline: 'Cold-start demo 0–6.5s → Lens callout 3D 6.5–11s → Real S0 Box CTA 11–15s · Warm editorial grade · -14 LUFS',
    captionStyle: 'Be Vietnam Pro Bold · Kinetic highlight từng ý trong vùng an toàn 9:16',
    bestForAngles: ['A9', 'A1', 'A3', 'A8', 'A11'],
    keywords: ['demo', 'test', 'cà chua', 'tất', 'ph 5.5', 'ngâm nước', 'cận cảnh', 'asmr', 'vật lý', 'lông', 'soi']
  },
  {
    id: 'tpl-step-by-step',
    title: 'Hướng dẫn từng bước',
    badge: 'Mới',
    badgeTone: 'teal',
    category: 'Làm đẹp / Gia dụng',
    durationRangeS: [15, 30],
    previewCaption: 'Bước 1 → Bước 2 → Bước 3',
    previewAccent: 'linear-gradient(160deg, #3c3424 0%, #1a1610 100%)',
    hubSkill: 'video-content-factory (L4 5-Pass)',
    motionRecipeId: 'prompt-230:PM-089',
    editPipeline: '3 step cards đánh số 01/02/03 · cắt mượt ≥0.3s · punch-in nhấn thao tác · karaoke từng chữ',
    captionStyle: 'Số bước góc trên + phụ đề karaoke vàng kem giữa dưới',
    bestForAngles: ['A3', 'A10', 'A15'],
    keywords: ['từng bước', 'routine', 'chải khô', 'cách', 'kỹ thuật', '3 bước', 'makeup', 'nấu']
  },
  {
    id: 'tpl-result-first',
    title: 'Kết quả trước, cách làm sau',
    badge: 'Phổ biến',
    badgeTone: 'coral',
    category: 'Chốt đơn / Offer',
    durationRangeS: [15, 25],
    previewCaption: 'Nhìn kết quả trước đã!',
    previewAccent: 'linear-gradient(160deg, #422a22 0%, #19100e 100%)',
    hubSkill: 'code-rendered-video + dung-video-tho',
    motionRecipeId: 'prompt-230:PM-096',
    editPipeline: 'Mở khung kết quả/bằng chứng 0–3s → lật ngược cách dùng 3–11s → chốt giá/combo 11–15s',
    captionStyle: 'Headline nổi khối 0–2s + badge kết quả góc phải',
    bestForAngles: ['A2', 'A5', 'A9'],
    keywords: ['kết quả', 'trước sau', 'before', 'after', 'căng bóng', 'nguyên vẹn', 'mịn']
  },
  {
    id: 'tpl-lookbook-beat',
    title: 'Lookbook & Spa theo nhạc',
    badge: 'Phổ biến',
    badgeTone: 'coral',
    category: 'Làm đẹp / Gia dụng',
    durationRangeS: [15, 30],
    previewCaption: 'CHUẨN SPA TẠI NHÀ',
    previewAccent: 'linear-gradient(160deg, #36302a 0%, #141210 100%)',
    hubSkill: 'motion-video (Beat-Cut)',
    motionRecipeId: 'portable-485:G112',
    editPipeline: 'Cắt cảnh đúng nhịp beat (±2ms) · Ken Burns chậm sang trọng · chữ editorial Fraunces + Be Vietnam Pro',
    captionStyle: 'Typography editorial lớn giữa khung theo nhịp nhạc',
    bestForAngles: ['A10', 'A16', 'A14'],
    keywords: ['spa', 'thư giãn', 'nắng', 'phòng tắm', 'lookbook', 'nhạc', 'vibe', 'phong cách']
  },
  {
    id: 'tpl-rhythm-switch',
    title: 'Đổi góc / Đổi cảnh theo nhịp',
    badge: 'Mới',
    badgeTone: 'teal',
    category: 'Chốt đơn / Offer',
    durationRangeS: [15, 20],
    previewCaption: 'Xoay 3 góc thật S0',
    previewAccent: 'linear-gradient(160deg, #273445 0%, #10151d 100%)',
    hubSkill: 'code-rendered-video (Beat Grid)',
    motionRecipeId: 'prompt-230:PM-095',
    editPipeline: 'Match-cut theo nhịp xoay đầu cọ / lưng gỗ / dây đay / hộp giấy · 0 black frame · SFX whoosh nhẹ',
    captionStyle: 'Nhãn thông số nhảy theo từng beat chuyển cảnh',
    bestForAngles: ['A9', 'A11', 'A18'],
    keywords: ['đổi', 'nhịp', 'xoay', 'góc', '5 chi tiết', 'cấu tạo', 'so sánh']
  },
  {
    id: 'tpl-story-broll',
    title: 'Kể chuyện có cảnh chèn B-Roll',
    badge: 'Phổ biến',
    badgeTone: 'coral',
    category: 'Thương hiệu / KOC',
    durationRangeS: [30, 45],
    previewCaption: 'để mình kể thật 7 ngày...',
    previewAccent: 'linear-gradient(160deg, #3b2839 0%, #150e15 100%)',
    hubSkill: 'video-content-factory (L4 5-Pass)',
    motionRecipeId: 'portable-485:G045',
    editPipeline: 'Người nói / KOC cắt câu thừa + chèn B-roll sản phẩm S0 mỗi 2.5s + chữ sau đầu + karaoke từng chữ',
    captionStyle: 'Phụ đề karaoke từng chữ màu brand + thẻ quote KOC',
    bestForAngles: ['A12', 'A6', 'A1'],
    keywords: ['kể chuyện', 'koc', 'review', '7 ngày', 'thật', 'trải nghiệm', 'người nói', 'đồng cảm']
  },
  {
    id: 'tpl-split-compare',
    title: 'So sánh giá & Trước/Sau',
    badge: 'Phổ biến',
    badgeTone: 'coral',
    category: 'Chốt đơn / Offer',
    durationRangeS: [15, 30],
    previewCaption: 'Lẻ 245K vs Bản Chuẩn 139K',
    previewAccent: 'linear-gradient(160deg, #283c34 0%, #0f1714 100%)',
    hubSkill: 'hyperframes + product-composite-video + video-motion-715',
    motionRecipeId: 'prompt-230:PM-096',
    editPipeline: 'Chia đôi khung trên/dưới hoặc trái/phải · so lỗi 1★ (mốc/rát) vs S0 thật · lật bảng giá chốt đơn',
    captionStyle: 'Thẻ so sánh X đỏ vs Tick xanh + badge tiết kiệm nổi bật',
    bestForAngles: ['A4', 'A5', 'A7', 'A13'],
    keywords: ['so sánh', 'giá', '139k', '149k', '253k', '219k', '329k', 'combo', 'tiết kiệm', 'mốc', 'rát']
  },
  {
    id: 'tpl-unboxing-asmr',
    title: 'Unboxing ASMR & Quà tặng',
    badge: 'Mới',
    badgeTone: 'teal',
    category: 'Làm đẹp / Gia dụng',
    durationRangeS: [15, 25],
    previewCaption: 'Khui hộp trắng Tinh Mơ',
    previewAccent: 'linear-gradient(160deg, #43372b 0%, #18130e 100%)',
    hubSkill: 'dung-video-tho + mix_master.py',
    motionRecipeId: 'portable-485:G178',
    editPipeline: 'Tăng rõ tiếng Foley mở hộp/chạm gỗ · màu ấm sáng tự nhiên · giữ nguyên văn nhãn hộp thật S0',
    captionStyle: 'Chữ mảnh tinh tế ở góc dưới + âm thanh ASMR nổi bật',
    bestForAngles: ['A9', 'A14', 'A16'],
    keywords: ['mở hộp', 'unboxing', 'khui', 'quà', 'hộp', 'cgmp', 'công bố', 'asmr']
  },
  {
    id: 'tpl-top-list',
    title: 'Top 3 lý do / Bảng kiểm',
    badge: 'Phổ biến',
    badgeTone: 'coral',
    category: 'Thương hiệu / KOC',
    durationRangeS: [15, 30],
    previewCaption: '01/03 · Cán tre 40cm',
    previewAccent: 'linear-gradient(160deg, #243840 0%, #0d1417 100%)',
    hubSkill: 'code-rendered-video (List Reveal)',
    motionRecipeId: 'prompt-230:PM-095',
    editPipeline: 'Đánh số 01/03 → 02/03 → 03/03 rõ ràng trên góc trái · mỗi điểm 4s có đường chỉ callout chạm đúng SP',
    captionStyle: 'Counter 01/03 monospace + tiêu đề đậm Be Vietnam Pro',
    bestForAngles: ['A3', 'A11', 'A8'],
    keywords: ['top', 'danh sách', 'bảng kiểm', 'lý do', '3 điểm', '5 chi tiết', 'thông số']
  },
  {
    id: 'tpl-pov-meme',
    title: 'POV hài hước & Nỗi đau thật',
    badge: 'Mới',
    badgeTone: 'teal',
    category: 'Viral / Trend',
    durationRangeS: [15, 20],
    previewCaption: 'Khi tự gãi lưng như tập yoga',
    previewAccent: 'linear-gradient(160deg, #402636 0%, #170d13 100%)',
    hubSkill: 'video-effects',
    motionRecipeId: 'portable-485:G221',
    editPipeline: 'Hook POV chữ trắng viền đậm giữa trên 0–3s · zoom-in biểu cảm hài · chuyển cảnh giải pháp cán 40cm',
    captionStyle: 'TikTok native POV caption trên đầu + phụ đề nhanh bắt trend',
    bestForAngles: ['A17', 'A18', 'A1'],
    keywords: ['pov', 'hài', 'yoga', 'gãi lưng', 'bất lực', 'trend', 'meme', 'vặn tay']
  },
  {
    id: 'tpl-spec-counter',
    title: 'Đếm số thông số 3D Motion',
    badge: 'Mới',
    badgeTone: 'teal',
    category: 'Chốt đơn / Offer',
    durationRangeS: [15, 20],
    previewCaption: '40cm · 8.5cm · 0.08mm',
    previewAccent: 'linear-gradient(160deg, #1d352e 0%, #0b1411 100%)',
    hubSkill: 'product-composite-video (Three.js + Shader)',
    motionRecipeId: 'portable-485:G203',
    editPipeline: 'Camera parallax 3D giả lập trên ảnh S0 tách nền · số đếm động 40cm / 8.5cm / 0.08mm · ánh sáng quét',
    captionStyle: 'Số đo JetBrains Mono lớn + thanh callout bám vật thể',
    bestForAngles: ['A11', 'A9', 'A3'],
    keywords: ['thông số', '40 cm', '8.5 cm', '0.08 mm', '4 mm', 'vòng trắng', '3d', 'motion']
  },
  {
    id: 'tpl-combo-upsell',
    title: 'Chốt đơn Combo 2 bước (AOV)',
    badge: 'Phổ biến',
    badgeTone: 'coral',
    category: 'Chốt đơn / Offer',
    durationRangeS: [15, 30],
    previewCaption: 'Combo 2 bước · Tiết kiệm 73K',
    previewAccent: 'linear-gradient(160deg, #3f311c 0%, #17120a 100%)',
    hubSkill: 'product-composite-video + video-content-factory (L2/L5)',
    motionRecipeId: 'prompt-230:PM-096',
    editPipeline: 'Hiển thị song song 2 SKU thật (Xà bông pH 5.5 + Cây chà lưng) → ghép bọt lên đầu cọ → bật thẻ Combo chốt đơn',
    captionStyle: 'Badge giá Combo nổi màu lime/cam + hướng mũi tên giỏ góc trái',
    bestForAngles: ['A4', 'A7', 'A13'],
    keywords: ['combo', '2 bước', 'xà bông', 'gộp', 'aov', 'chốt đơn', 'tiết kiệm', '199k', '219k', '329k']
  }
]);

export function listVideoTemplates() {
  return VIDEO_TEMPLATES;
}

/**
 * Deterministically score and auto-select the best TikReel-style Video Editing Template
 * for any concept / Radar clone / SKU brief, returning top recommendation + top 3 alternatives.
 */
export function autoSelectVideoTemplate(concept = {}, skuContext = {}) {
  const hay = [
    concept.title,
    concept.subtitle,
    concept.hook_text || concept.hookText,
    concept.visual_hook || concept.visualHook,
    concept.visual_family || concept.visualFamily,
    concept.channel,
    concept.meat_script || concept.meatScript,
    concept.radar_inspiration?.angle_id,
    concept.radar_inspiration?.angle_name,
    skuContext.skuCode,
    skuContext.skuName
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  const angleId = String(concept.radar_inspiration?.angle_id || concept.angleId || '').toUpperCase();
  const dur = Number(concept.target_duration_s || concept.targetDurationS || 15);

  const scored = VIDEO_TEMPLATES.map((tpl) => {
    let score = 10;
    const reasons = [];
    if (angleId && tpl.bestForAngles.includes(angleId)) {
      score += 35;
      reasons.push(`Khớp trực tiếp góc Radar ${angleId}`);
    }
    const matchedKws = tpl.keywords.filter((kw) => hay.includes(kw));
    if (matchedKws.length) {
      score += Math.min(45, matchedKws.length * 14);
      reasons.push(`Khớp từ khóa kịch bản: ${matchedKws.slice(0, 3).join(', ')}`);
    }
    if (dur >= tpl.durationRangeS[0] && dur <= tpl.durationRangeS[1]) {
      score += 10;
      reasons.push(`Đúng khung thời lượng ${dur}s`);
    }
    return {
      template: tpl,
      score,
      reasons: reasons.length ? reasons : ['Khớp cấu trúc video dọc 9:16 chuẩn TikTok/Shopee']
    };
  });

  scored.sort((a, b) => b.score - a.score);
  return {
    selected: scored[0].template,
    confidenceScore: Math.min(99, scored[0].score),
    reasons: scored[0].reasons,
    alternatives: scored.slice(1, 4).map((x) => ({
      id: x.template.id,
      title: x.template.title,
      hubSkill: x.template.hubSkill,
      motionRecipeId: x.template.motionRecipeId,
      score: x.score
    }))
  };
}

/**
 * Curated VieNeu-TTS v3 Turbo (48 kHz local Apache-2.0, $0 API) TVC Voice Presets
 * backed by real synthesized MP3 audition samples under /voice-samples/.
 */
export const VIENEU_TVC_VOICES = Object.freeze([
  {
    id: 'ngoc_huyen',
    presetName: 'Ngọc Huyền',
    gender: 'female',
    label: '⭐ Ngọc Huyền — Nữ Bắc · TVC Tự Nhiên',
    region: 'Miền Bắc',
    tone: 'Ấm áp, tự nhiên, nhả chữ TVC cao cấp (Khuyên dùng cho Tinh Mơ)',
    sampleUrl: '/voice-samples/vieneu_ngoc_huyen.mp3',
    sampleRateHz: 48000,
    recommended: true
  },
  {
    id: 'truc_ly',
    presetName: 'Trúc Ly',
    gender: 'female',
    label: '⭐ Trúc Ly — Nữ Bắc · Sáng Năng Động',
    region: 'Miền Bắc',
    tone: 'Tươi sáng, bắt tai 0–3s hook TikTok/Reels, nhịp nhanh tự nhiên',
    sampleUrl: '/voice-samples/vieneu_truc_ly.mp3',
    sampleRateHz: 48000,
    recommended: false
  },
  {
    id: 'thuc_doan',
    presetName: 'Thục Đoan',
    gender: 'female',
    label: 'Thục Đoan — Nữ Nam · Dịu Ấm Spa',
    region: 'Miền Nam',
    tone: 'Dịu nhẹ, kể chuyện gần gũi, rất hợp skincare / bodycare thư giãn',
    sampleUrl: '/voice-samples/vieneu_thuc_doan.mp3',
    sampleRateHz: 48000,
    recommended: false
  },
  {
    id: 'thuy_dung',
    presetName: 'Thùy Dung',
    gender: 'female',
    label: '⭐ Thùy Dung — Nữ Nam · Chuẩn Nét TVC',
    region: 'Miền Nam',
    tone: 'Rõ chữ, nhấn thông số & giá 139k dứt khoát kiểu quảng cáo chốt đơn',
    sampleUrl: '/voice-samples/vieneu_thuy_dung.mp3',
    sampleRateHz: 48000,
    recommended: false
  },
  {
    id: 'hai_dang',
    presetName: 'Hải Đăng',
    gender: 'male',
    label: '⭐ Hải Đăng — Nam Bắc · TVC Trầm Ấm Tin Cậy',
    region: 'Miền Bắc',
    tone: 'Giọng nam quảng cáo trầm ấm, chuyên gia review & phân tích thông số',
    sampleUrl: '/voice-samples/vieneu_hai_dang.mp3',
    sampleRateHz: 48000,
    recommended: false
  },
  {
    id: 'adam',
    presetName: 'Adam',
    gender: 'male',
    label: '⭐ Adam — Nam Nam · TVC Năng Động Hiện Đại',
    region: 'Miền Nam',
    tone: 'Nam miền Nam trẻ trung, năng lượng cao, hợp hook so sánh & chốt đơn nhanh',
    sampleUrl: '/voice-samples/vieneu_adam.mp3',
    sampleRateHz: 48000,
    recommended: false
  },
  {
    id: 'quang_son',
    presetName: 'Quang Sơn',
    gender: 'male',
    label: '⭐ Quang Sơn — Nam Trung · Tự Nhiên Rõ Chữ',
    region: 'Miền Trung',
    tone: 'Giọng nam miền Trung chân thật, tạo độ tin cậy cao cho video kể chuyện & explainer',
    sampleUrl: '/voice-samples/vieneu_quang_son.mp3',
    sampleRateHz: 48000,
    recommended: false
  }
]);

/**
 * Stage 1 — 4 Curated Template Reference Versions so Owner picks 1 direction
 * BEFORE building the 15-17s Short Demo (Stage 2) and expanding to 30s/45s/60s chain (Stage 3).
 */
export const STAGE1_TEMPLATE_VERSIONS = Object.freeze([
  {
    versionCode: 'Ver A',
    templateId: 'tpl-product-demo-3d',
    title: 'Demo Vật Lý & Kính Lúp Soi 3D',
    motionRecipeId: 'portable-485:G203',
    hubSkill: 'hyperframes + product-composite-video + video-motion-715',
    demoTargetS: 15,
    visualHook: 'Cold-start cận cảnh vật lý 0–3s → Sân khấu 3D WebGL + kính lúp G203 soi lông 0.08mm → Skylight S0 Box',
    bestFor: 'Hook tò mò Unaware / Chứng minh độ êm trực quan (VD: C01 Test cà chua)',
    rhythm: '3 hồi nhanh · Karaoke từng chữ · 8 SFX khớp nhịp'
  },
  {
    versionCode: 'Ver B',
    templateId: 'tpl-split-compare',
    title: 'So Sánh Nỗi Đau & Thẻ Lật Giá 3D',
    motionRecipeId: 'prompt-230:PM-096',
    hubSkill: 'hyperframes + product-composite-video + video-motion-715',
    demoTargetS: 17,
    visualHook: 'Cảnh nỗi đau ẩn danh (0 mặt U5) → Wipe nắng sang S0 macro → Split-Compare 2 cột + Thẻ lật giá 3D 139k',
    bestFor: 'Problem Aware / So sánh thay thế & chốt đơn mạnh (VD: C02 Cán ngắn vs Tre 40cm)',
    rhythm: '5 nhịp sắc nét · Không giá ảo trung gian · 11 SFX'
  },
  {
    versionCode: 'Ver C',
    templateId: 'tpl-story-broll',
    title: 'Kể Chuyện KOC 5-Pass + Chèn B-Roll',
    motionRecipeId: 'portable-485:G045',
    hubSkill: 'video-content-factory (L4 5-Pass) + hyperframes',
    demoTargetS: 17,
    visualHook: 'Lời kể đồng cảm 0–3s → Đan xen B-Roll S0 mỗi 2.5s + punch-in nhấn lợi ích → Quote card KOC & CTA',
    bestFor: 'Góc Radar A12 Đồng cảm / Trải nghiệm 7 ngày thực tế (nhân chuỗi 30–60s cực mượt)',
    rhythm: 'Nhịp trò chuyện tự nhiên VieNeu-TTS · Karaoke mềm'
  },
  {
    versionCode: 'Ver D',
    templateId: 'tpl-lookbook-beat',
    title: 'Spa Lookbook Editorial theo Beat',
    motionRecipeId: 'portable-485:G112',
    hubSkill: 'hyperframes + motion-video (Beat-Cut)',
    demoTargetS: 15,
    visualHook: 'Ánh nắng phòng tắm tinh giản + cắt cảnh theo beat chậm sang trọng + typography Fraunces cỡ lớn',
    bestFor: 'Định vị thương hiệu cao cấp / Quà tặng / Retargeting khách Product Aware',
    rhythm: 'Beat chậm tinh tế · Tối giản chữ · Giọng VieNeu ấm'
  }
]);

function formatVndPrice(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return null;
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(num))}đ`;
}

function normalizeProductContext(raw) {
  const ctx = raw && typeof raw === 'object' ? raw : {};
  const clean = (v, fb = '') => (typeof v === 'string' && v.trim() ? v.trim() : fb);
  const toList = (arr, fallback) => {
    const out = Array.isArray(arr)
      ? arr.map((x) => clean(String(x || ''))).filter(Boolean)
      : [];
    return out.length ? out : fallback;
  };
  const retailPriceVnd = Number.isFinite(Number(ctx.retailPriceVnd)) && Number(ctx.retailPriceVnd) > 0
    ? Number(ctx.retailPriceVnd)
    : null;
  const comparePriceVnd = Number.isFinite(Number(ctx.comparePriceVnd)) && Number(ctx.comparePriceVnd) > 0
    ? Number(ctx.comparePriceVnd)
    : null;

  return {
    brandName: clean(ctx.brandName, 'Thương hiệu'),
    skuName: clean(ctx.skuName || ctx.productName || ctx.product, 'Sản phẩm chủ lực'),
    skuCode: clean(ctx.skuCode, ''),
    category: clean(ctx.category, ''),
    angleId: clean(ctx.angleId, ''),
    retailPriceVnd,
    comparePriceVnd,
    keySpecs: toList(ctx.keySpecs, [
      'Cấu tạo chuẩn nguyên bản S0 cầm chắc tay',
      'Bề mặt hoàn thiện tỉ mỉ dùng bền mỗi ngày'
    ]),
    corePain: clean(
      ctx.corePain,
      'Dùng hàng phổ thông dễ xuống cấp, thao tác bất tiện và tốn chi phí thay mới liên tục'
    ),
    proofPoints: toList(ctx.proofPoints, [
      'Cận cảnh kiểm chứng vật liệu và thao tác thực tế trong điều kiện dùng thật'
    ]),
    routineNote: clean(
      ctx.routineNote,
      'Thao tác nhẹ nhàng 1–2 phút mỗi ngày theo nhịp sinh hoạt thường nhật'
    ),
    careNote: clean(
      ctx.careNote,
      'Vệ sinh sạch sau khi dùng và để nơi khô thoáng để giữ độ bền lâu dài'
    ),
    packagingNote: clean(
      ctx.packagingNote,
      'Hộp chính hãng S0 nguyên vẹn, đủ tem nhãn xác thực thương hiệu'
    ),
    blockedTokens: Array.isArray(ctx.blockedTokens) ? ctx.blockedTokens : []
  };
}

export function buildChainExpansionPlan({
  conceptId = 'C02',
  templateId = 'tpl-split-compare',
  voicePreset = 'Ngọc Huyền',
  targetDurationS = 30,
  lockedDemoVideoId = null,
  bgmId = null,
  fxPackId = null,
  museStyleSlug = null,
  explainerStyleId = null,
  productContext = null,
  videoModelId = ''
} = {}) {
  const validDur = [30, 45, 60].includes(Number(targetDurationS)) ? Number(targetDurationS) : 30;
  const isMuse2 = isMuse2VideoModel(videoModelId);
  const maxClipS = isMuse2 ? 30 : 15;
  const clipCount = isMuse2 ? Math.ceil(validDur / 30) : Math.round(validDur / 15);
  const tpl = VIDEO_TEMPLATES.find((t) => t.id === templateId) || VIDEO_TEMPLATES[0];
  const ctx = normalizeProductContext(productContext);
  const cdDirection = autoSelectCdDirection({
    conceptId,
    templateId: tpl.id,
    durationS: validDur,
    angleId: ctx.angleId || tpl.bestForAngles?.[0] || '',
    productContext: ctx,
    selectedBgmId: bgmId,
    selectedFxPackId: fxPackId,
    selectedMuseStyleSlug: museStyleSlug,
    selectedExplainerStyleId: explainerStyleId,
    selectedVoicePreset: voicePreset
  });

  const bgmTrack = cdDirection.bgmTrack;
  const fxPack = cdDirection.fxPack;
  const activeMuseSlug = cdDirection.selectedMuseStyleSlug;
  const activeExplainerId = cdDirection.selectedExplainerStyleId;
  const arcs = bgmTrack.arcs?.[validDur] || bgmTrack.arcs?.[30] || {};

  const primarySpec = ctx.keySpecs[0];
  const secondarySpec = ctx.keySpecs[1] || ctx.keySpecs[0];
  const primaryProof = ctx.proofPoints[0];
  const secondaryProof = ctx.proofPoints[1] || ctx.proofPoints[0];
  const retailText = formatVndPrice(ctx.retailPriceVnd);
  const compareText = formatVndPrice(ctx.comparePriceVnd);
  const priceLine = retailText && compareText && ctx.comparePriceVnd > ctx.retailPriceVnd
    ? `Thay vì chi ${compareText} cho lựa chọn đắt đỏ mà nhanh hao, bản chuẩn ${ctx.skuName} chỉ ${retailText} đã tối ưu độ bền dài hạn.`
    : retailText
      ? `Mức đầu tư ${retailText} cho ${ctx.skuName} quy đổi theo số lần sử dụng hằng ngày tiết kiệm hơn hẳn việc thay đồ giá rẻ liên tục.`
      : `Bài toán chi phí dài hạn cho thấy đầu tư một lần vào ${ctx.skuName} giúp tránh tốn kém thay thế hàng kém bền.`;

  const depthTierLabel = isMuse2
    ? (validDur === 60
        ? '60s · Mini-Documentary (Riêng Muse 2: 2×30s liền mạch, ít vết nối)'
        : validDur === 45
          ? '45s · Đào Sâu Vật Lý & Phá Rào Cản (Riêng Muse 2: 2 clip = 30s + 15s)'
          : '30s · Core Conversion Liền Mạch (Riêng Muse 2: 1 clip × 30s, 0 vết ghép)')
    : (validDur === 60
        ? '60s · Mini-Documentary: Nghi Thức 7 Ngày & Unboxing S0 (4×15s)'
        : validDur === 45
          ? '45s · Đào Sâu Vật Lý & Phá Rào Cản Mua Hàng (3×15s)'
          : '30s · Chốt Nhanh Core Conversion (2×15s)');

  const depthSummaryVi = validDur === 60
    ? `Mở đủ 4 tầng nội dung (Hook lõi → Giải phẫu S0 → Lab vật lý & phá rào cản → Nghi thức 7 ngày + Unboxing S0) trên nền ${bgmTrack.titleVi} (${bgmTrack.bpm} BPM) và gói FX ${fxPack.titleVi}.`
    : validDur === 45
      ? `Mở thêm Tầng 3 Phòng Lab Vật Lý & Phá Rào Cản Mua Hàng (30–45s) trên nền ${bgmTrack.titleVi} (${bgmTrack.bpm} BPM) và gói FX ${fxPack.titleVi}.`
      : `Giữ 2 tầng chuyển đổi trực diện 0–30s với nhịp ${bgmTrack.titleVi} (${bgmTrack.bpm} BPM) và gói FX ${fxPack.titleVi}.`;

  let clips;
  if (isMuse2) {
    clips = [
      {
        clipIndex: 1,
        range: '0–30s',
        role: 'Clip 1 (Muse 2 · 30s Liền Mạch) · Hook Nỗi Đau + Giải Phẫu S0 & Thao Tác',
        storyDepthLayer: 'Tầng 1 + Tầng 2 · Hook Lõi + Giải Phẫu Cấu Tạo S0 (0–30s không cắt ghép)',
        unlockedAtDurationS: 30,
        deepVoScript: `Nếu bạn vẫn gặp tình trạng ${ctx.corePain.toLowerCase()}, hãy nhìn cận cảnh ${ctx.skuName} từ ${ctx.brandName}: ${primaryProof}. Điểm khác biệt nằm ở ${primarySpec} kết hợp ${secondarySpec}. ${ctx.routineNote} mang lại cảm giác chắc chắn, dễ chịu mỗi ngày.`,
        visualEffectsBeat: `${fxPack.titleVi} (${fxPack.motionRecipeRef}) · Sony BURANO 8.6K ARRI PL + Negative Fill · ${fxPack.visualLayers.callout3d}`,
        bgmDynamicArc: arcs.clip1 || `0–30s: ${bgmTrack.titleVi} (${bgmTrack.bpm} BPM) duck ${bgmTrack.voDuckDb} dB mượt từ Hook sang Giải phẫu S0.`,
        objectionHandled: 'Chứng minh vấn đề là có thật, giải phẫu cấu tạo S0 và thao tác thực tế trong 1 take liền 30s.',
        continuityAnchor: `Riêng Muse Video 2.0 Ext tạo liền 30s không vết cắt — giữ khóa S0, màu Sony BURANO/VENICE 2, da matte và giọng VieNeu-TTS (${voicePreset}) từ Demo ${lockedDemoVideoId || 'đã chốt'}.`,
        audioNotes: `VieNeu-TTS v3 Turbo 48kHz (${voicePreset}) · ${bgmTrack.titleVi} (${bgmTrack.voDuckDb} dB) · -14.0 LUFS`,
        sourceEvidenceBasis: `Core Pain + Proof #1 + Key Specs S0 (${ctx.skuCode || ctx.skuName})`
      }
    ];
    if (validDur === 45) {
      clips.push({
        clipIndex: 2,
        range: '30–45s',
        role: 'Clip 2 (Muse 2 · 15s) · Phòng Lab Vật Lý Sâu & CTA Giỏ Hàng',
        storyDepthLayer: 'Tầng 3 · Phòng Lab Vật Lý Sâu & Phá Rào Cản Mua Hàng (30–45s)',
        unlockedAtDurationS: 45,
        deepVoScript: `Kiểm chứng trực tiếp tại góc thử nghiệm: ${secondaryProof} giúp ${ctx.skuName} giữ nguyên hiệu năng mà không xuống cấp sớm. ${priceLine} Bấm xem giỏ hàng góc trái bên dưới để kiểm tra ưu đãi hiện hành.`,
        visualEffectsBeat: `Telemetry Lab Overlay + ${fxPack.visualLayers.callout3d} + Muse (${activeMuseSlug}) 1x real-time`,
        bgmDynamicArc: arcs.clip3 || `30–45s: ${bgmTrack.titleVi} đẩy năng lượng rõ nét và chime kết TVC.`,
        objectionHandled: 'Phá bỏ rào cản lớn nhất về độ bền thực tế và dẫn thẳng về giỏ hàng (không gắn giá cứng).',
        continuityAnchor: `Nối mượt từ Frame 30s cuối Clip 1 sang khung kiểm chứng vật lý S0 của ${ctx.skuName} — chỉ 1 vết ghép cho toàn bộ clip 45s.`,
        audioNotes: `Giọng ${voicePreset} + SFX lab click + duck ${bgmTrack.voDuckDb} dB · Master -14.0 LUFS`,
        sourceEvidenceBasis: `Physics Proof + Value Anchor (${retailText || 'Chi phí sử dụng dài hạn'})`
      });
    } else if (validDur === 60) {
      clips.push({
        clipIndex: 2,
        range: '30–60s',
        role: 'Clip 2 (Muse 2 · 30s Liền Mạch) · Lab Vật Lý + Nghi Thức 7 Ngày, Unboxing S0 & CTA Giỏ Hàng',
        storyDepthLayer: 'Tầng 3 + Tầng 4 · Lab Vật Lý + Nghi Thức 7 Ngày & Unboxing S0 (30–60s)',
        unlockedAtDurationS: 60,
        deepVoScript: `Kiểm chứng trực tiếp tại góc thử nghiệm: ${secondaryProof} giúp ${ctx.skuName} bền bỉ dài lâu. Sau 7 ngày duy trì thói quen, chỉ cần ${ctx.careNote.toLowerCase()}. Mỗi bộ sản phẩm từ ${ctx.brandName} đi kèm ${ctx.packagingNote.toLowerCase()} — bấm xem giỏ hàng góc trái bên dưới.`,
        visualEffectsBeat: `Sony VENICE 2 X-OCN 2383 Grade + Telemetry Lab Overlay + Hero Endcard S0 (${activeExplainerId})`,
        bgmDynamicArc: arcs.clip4 || `30–60s: ${bgmTrack.titleVi} mở cao trào ấm áp (emotional bloom) và chime kết TVC.`,
        objectionHandled: 'Phá rào cản độ bền, hướng dẫn bảo quản 7 ngày và xác thực bao bì chính hãng S0 chỉ trong Clip 2 (30s).',
        continuityAnchor: `Nối mượt từ Frame 30s cuối Clip 1 sang cảnh kiểm chứng + bảo quản + mở hộp ${ctx.packagingNote} — cả clip 60s chỉ cần đúng 2 clip × 30s!`,
        audioNotes: `Emotional bloom ${bgmTrack.titleVi} + chime kết · Master tổng 60s chuẩn -14.0 LUFS / TP <= -1.0 dBTP`,
        sourceEvidenceBasis: `Physics Proof + 7-Day Care Routine + Official S0 Packaging (${ctx.brandName})`
      });
    }
  } else {
    clips = [
      {
        clipIndex: 1,
        range: '0–15s',
        role: 'Clip 1 · Hook Nỗi Đau & Chứng Minh Lõi (Khóa 100% từ Demo đã chốt)',
        storyDepthLayer: 'Tầng 1 · Hook Nỗi Đau & Chứng Minh Lõi',
        unlockedAtDurationS: 30,
        deepVoScript: `Nếu bạn vẫn gặp tình trạng ${ctx.corePain.toLowerCase()}, hãy nhìn cận cảnh ${ctx.skuName} từ ${ctx.brandName}: ${primaryProof}.`,
        visualEffectsBeat: `${fxPack.titleVi} (${fxPack.motionRecipeRef}) · ${fxPack.visualLayers.light} · ${fxPack.visualLayers.callout3d}`,
        bgmDynamicArc: arcs.clip1 || `0–15s: ${bgmTrack.titleVi} (${bgmTrack.bpm} BPM) duck ${bgmTrack.voDuckDb} dB giữ rõ hook mở đầu.`,
        objectionHandled: 'Chứng minh vấn đề là có thật và sản phẩm giải quyết trực diện trong 3 giây đầu.',
        continuityAnchor: `Kế thừa nguyên khung hình, bảng màu, style ${tpl.motionRecipeId} và giọng VieNeu-TTS (${voicePreset}) từ Demo ${lockedDemoVideoId || 'đã chốt'}.`,
        audioNotes: `VieNeu-TTS v3 Turbo 48kHz (${voicePreset}) · ${bgmTrack.titleVi} (${bgmTrack.voDuckDb} dB) · -14.0 LUFS`,
        sourceEvidenceBasis: `Core Pain + Proof #1 (${ctx.skuCode || ctx.skuName})`
      },
      {
        clipIndex: 2,
        range: '15–30s',
        role: 'Clip 2 · Giải Phẫu Cấu Tạo S0 & Thao Tác Hằng Ngày',
        storyDepthLayer: 'Tầng 2 · Giải Phẫu Cấu Tạo S0 & Thao Tác Hằng Ngày',
        unlockedAtDurationS: 30,
        deepVoScript: `Điểm làm nên khác biệt của ${ctx.skuName} nằm ở ${primarySpec} kết hợp ${secondarySpec}. ${ctx.routineNote} mang lại cảm giác chắc chắn, dễ chịu mỗi ngày.`,
        visualEffectsBeat: `${fxPack.visualLayers.transition} · ${fxPack.visualLayers.type} · ${fxPack.visualLayers.foley}`,
        bgmDynamicArc: arcs.clip2 || `15–30s: ${bgmTrack.titleVi} nâng lớp nhạc cụ theo nhịp cận cảnh S0.`,
        objectionHandled: 'Giải đáp thắc mắc sản phẩm thực tế có dễ dùng và khác gì hàng phổ thông.',
        continuityAnchor: `Nối mượt từ khung cuối Clip 1 sang cận cảnh cấu tạo nguyên bản S0 của ${ctx.skuName} và thao tác thực tế.`,
        audioNotes: `Giữ đồng bộ giọng ${voicePreset} + Foley chạm bề mặt thật + ${bgmTrack.titleVi} duck ${bgmTrack.voDuckDb} dB`,
        sourceEvidenceBasis: `Key Specs S0 (${ctx.keySpecs.slice(0, 2).join(' · ')})`
      }
    ];

    if (clipCount >= 3) {
      clips.push({
        clipIndex: 3,
        range: '30–45s',
        role: 'Clip 3 · Phòng Lab Vật Lý Sâu & Phá Rào Cản Mua Hàng',
        storyDepthLayer: 'Tầng 3 · Phòng Lab Vật Lý Sâu & Phá Rào Cản Khách Hàng',
        unlockedAtDurationS: 45,
        deepVoScript: `Kiểm chứng trực tiếp tại góc thử nghiệm: ${secondaryProof} giúp ${ctx.skuName} giữ nguyên hiệu năng mà không xuống cấp sớm. ${priceLine}`,
        visualEffectsBeat: `Telemetry Lab Overlay + ${fxPack.visualLayers.callout3d} + Muse (${activeMuseSlug}) 1x real-time`,
        bgmDynamicArc: arcs.clip3 || `30–45s: ${bgmTrack.titleVi} đẩy năng lượng rõ nét khi bóc tách bằng chứng vật lý & giá trị.`,
        objectionHandled: 'Phá bỏ rào cản lớn nhất của người mua về độ bền thực tế và sự xứng đáng của mức giá.',
        continuityAnchor: `Nối từ cảnh thao tác cuối Clip 2 sang khung kiểm chứng vật lý S0 của ${ctx.skuName} và bảng đối chiếu giá trị sạch.`,
        audioNotes: `Nhịp nhấn thông số rõ ràng với giọng ${voicePreset} + SFX lab click + duck ${bgmTrack.voDuckDb} dB`,
        sourceEvidenceBasis: `Physics Proof + Value Anchor (${retailText || 'Chi phí sử dụng dài hạn'})`
      });
    }

    if (clipCount >= 4) {
      clips.push({
        clipIndex: 4,
        range: '45–60s',
        role: 'Clip 4 · Nghi Thức Chăm Sóc 7 Ngày, Bảo Quản & Unboxing S0',
        storyDepthLayer: 'Tầng 4 · Nghi Thức Chăm Sóc 7 Ngày, Bảo Quản Bền Bỉ & Unboxing S0',
        unlockedAtDurationS: 60,
        deepVoScript: `Sau 7 ngày duy trì thói quen cùng ${ctx.skuName}, chỉ cần ${ctx.careNote.toLowerCase()}. Mỗi bộ sản phẩm từ ${ctx.brandName} được giao kèm ${ctx.packagingNote.toLowerCase()}, sẵn sàng đồng hành bền bỉ cùng bạn.`,
        visualEffectsBeat: `Documentary 7-Day Warm Grade + ${fxPack.visualLayers.light} + Hero Endcard S0 (${activeExplainerId})`,
        bgmDynamicArc: arcs.clip4 || `45–60s: ${bgmTrack.titleVi} mở cao trào ấm áp (emotional bloom) và chime kết TVC.`,
        objectionHandled: 'Trả lời băn khoăn cách bảo quản lâu bền sau khi mua và xác thực bao bì chính hãng S0.',
        continuityAnchor: `Nối sang ánh sáng tự nhiên cuối ngày với cảnh bảo quản thực tế và mở hộp ${ctx.packagingNote} của ${ctx.brandName}.`,
        audioNotes: `Emotional bloom ${bgmTrack.titleVi} + chime kết · Master tổng 60s chuẩn -14.0 LUFS / TP <= -1.0 dBTP`,
        sourceEvidenceBasis: `7-Day Care Routine + Official S0 Packaging (${ctx.brandName})`
      });
    }
  }

  const complianceAudit = auditDeepScriptCompliance(clips, ctx);

  return {
    conceptId,
    templateId: tpl.id,
    templateTitle: tpl.title,
    motionRecipeId: tpl.motionRecipeId,
    voiceEngine: 'VieNeu-TTS v3 Turbo (48 kHz local · $0 API)',
    voicePreset,
    lockedDemoVideoId,
    videoModelId: videoModelId || null,
    maxClipDurationS: maxClipS,
    muse2ExtendedMode: isMuse2,
    targetDurationS: validDur,
    clipCount: clips.length,
    depthTierLabel,
    depthSummaryVi,
    bgmTrack,
    fxPack,
    museStyleSlug: activeMuseSlug,
    explainerStyleId: activeExplainerId,
    cdDirection,
    complianceAudit,
    continuityRule: isMuse2
      ? 'Riêng Muse Video 2.0 Ext tạo tối đa 30s/clip (30s = 1 clip, 45s = 30s+15s, 60s = 2×30s) · Khóa đồng bộ 100% S0 + Màu Sony Cinema + Giọng VieNeu-TTS + BGM'
      : 'Khóa đồng bộ 100% Product Fidelity S0 + Giọng VieNeu-TTS + BGM Dynamic Arc + Ánh sáng (Frame cuối Clip N = Frame đầu Clip N+1)',
    clips
  };
}
