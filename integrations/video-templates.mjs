/**
 * TikReel-Style Vertical 9:16 Video Editing Templates Catalog & Agent Auto-Select Engine
 * Bridges AI-generated video assets (MiniMax H3 / Omni Flash / S0 footage) directly to
 * local Motion Graphic 3D & Video Edit Hub skills (`video-motion-715`, `product-composite-video`,
 * `code-rendered-video`, `video-content-factory` L4/L5, `dung-video-tho`, `video-effects`).
 * Reference UX: https://www.tikreel.net/#concepts
 */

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
    previewCaption: 'Lẻ 402K vs Combo 329K',
    previewAccent: 'linear-gradient(160deg, #283c34 0%, #0f1714 100%)',
    hubSkill: 'video-motion-715 + product-composite-video',
    motionRecipeId: 'prompt-230:PM-089',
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
