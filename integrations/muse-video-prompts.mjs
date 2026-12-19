/**
 * Muse Video Prompts — Cinematography Grammar & Anti-Plastic Realism Engine
 * Upstream: https://github.com/museaigen/awesome-muse-prompts (MIT License, 126 curated prompts: 115 videos + 11 images, 9 topics, 72 vertical 9:16).
 *
 * CRITICAL PRODUCT TRUTH RULE:
 *   Pass E++ (Real S0 Anatomy + Packaging Reference-Lock) & TT 06/2011 ALWAYS outrank Muse demo subjects.
 *   This module extracts ONLY product-safe cinematography grammar (camera framing, % coordinates, micro-beat timing,
 *   natural handheld/35mm lighting, and anti-plastic negative locks) — NEVER copying demo clothing/characters/locations.
 */

export const MUSE_REPO_META = Object.freeze({
  repoUrl: 'https://github.com/museaigen/awesome-muse-prompts',
  galleryUrl: 'https://www.museaigen.com/gallery',
  license: 'MIT',
  totalPrompts: 126,
  totalVideos: 115,
  totalImages: 11,
  vertical916Count: 72,
  topicCount: 9
});

export const MUSE_CINEMATOGRAPHY_RULES = Object.freeze([
  {
    id: 'M1',
    title: 'Khóa Góc Nhìn & Tốc Độ Thực 1x',
    enDirective: "All left/right are from viewer's perspective. Real-time 1x speed, no slow motion unless explicitly timed. Use the provided first frame as frame 0.",
    viBenefit: 'Triệt tiêu lỗi đảo trái/phải và hiệu ứng trôi chậm kiểu AI giả.'
  },
  {
    id: 'M2',
    title: 'Neo Tọa Độ Khung Hình (%)',
    enDirective: 'Keep stable composition coordinate landmarks (product centered ~50% width, key focal zone 35–65% height, locked horizon; camera & room background stay consistent).',
    viBenefit: 'Giữ tỷ lệ sản phẩm & bố cục ổn định tuyệt đối qua mọi giây.'
  },
  {
    id: 'M3',
    title: 'Chuỗi Hành Động Micro-Beat Từng Giây',
    enDirective: 'Execute deliberate sub-second action progression (0–3s physical hook → 3–9s tactile proof → 9–15s clean hold) with crisp transitions or single concealed cuts.',
    viBenefit: 'Video có nhịp điệu quay thật, không bị AI trôi hoặc morph vô định.'
  },
  {
    id: 'M4',
    title: 'Ánh Sáng Thực & Chất Liệu Hạt Phim / Handheld',
    enDirective: 'Authentic live-action smartphone rear-camera / 35mm documentary texture, directional natural window light, slight high-ISO grain in shadows, visible real surface texture (wood grain, fibers, skin pores), NO HDR sharpening.',
    viBenefit: 'Xóa hoàn toàn cảm giác bóng nhựa / CGI giả thường gặp ở video AI.'
  },
  {
    id: 'M5',
    title: 'Khóa Negative Chống Nhựa AI',
    enDirective: 'Strict negative exclusions: no digital zoom, no whip pans, no speed ramps, no teleporting, no HDR sharpening, no plastic skin, no extra fingers, no flickering, no AI subtitles or watermarks.',
    viBenefit: 'Chặn đứng 8 lỗi phá khung hình phổ biến nhất trên Omni Flash / Seedance / MiniMax.'
  },
  {
    id: 'M6',
    title: 'Ưu Tiên Tuyệt Đối Pass E++ S0 & TT 06/2011',
    enDirective: 'Product Truth S0 geometry, single-sided anatomy, and packaging reference-lock ALWAYS override creative style cues; zero unverified medical claims or foreign props.',
    viBenefit: 'Đẹp chuẩn điện ảnh nhưng không bao giờ méo sản phẩm hay bịa hộp giả.'
  }
]);

export const MUSE_ANTI_PLASTIC_NEGATIVES = Object.freeze([
  'no digital zoom',
  'no whip pans',
  'no speed ramps',
  'no teleporting',
  'no HDR sharpening',
  'no plastic skin',
  'no glossy CGI look',
  'no extra fingers',
  'no flickering',
  'no subtitles',
  'no text watermark'
]);

export const MUSE_TOPICS = Object.freeze([
  {
    slug: 'selfie-vlog-video',
    titleVi: 'Selfie Vlog KOC Đời Thường',
    titleEn: 'Selfie Vlog Videos',
    repoCount: 41,
    bestForAngles: ['A12', 'A6', 'A1', 'A10', 'A15'],
    summaryVi: 'Cầm điện thoại quay tự nhiên như KOC thật, ánh sáng cửa sổ/phòng tắm thật, cử chỉ vi mô gần gũi.'
  },
  {
    slug: 'boyfriend-pov-video',
    titleVi: 'Góc Nhìn POV Thân Mật',
    titleEn: 'Boyfriend POV Videos',
    repoCount: 18,
    bestForAngles: ['A12', 'A17', 'A10', 'A1'],
    summaryVi: 'Góc máy thứ nhất giao tiếp mắt tự nhiên, chuyển động tay cầm điện thoại nhẹ, độ chân thực cực cao.'
  },
  {
    slug: '80s-90s-retro-video',
    titleVi: 'Hạt Phim Ấm & Hoài Niệm 80s/90s',
    titleEn: '80s & 90s Retro Video',
    repoCount: 14,
    bestForAngles: ['A14', 'A16', 'A12'],
    summaryVi: 'Ánh sáng đèn ấm, hạt phim 35mm và không gian gia đình chân thật — cực hợp kể chuyện cảm xúc / quà tặng.'
  },
  {
    slug: 'fashion-closeup-video',
    titleVi: 'Cận Cảnh Macro & Rack Focus',
    titleEn: 'Fashion Close-Up Videos',
    repoCount: 13,
    bestForAngles: ['A9', 'A11', 'A3', 'A8'],
    summaryVi: 'Cận cảnh editorial, đổi nét (rack focus) mượt vào bề mặt sợi/gỗ/chất liệu sản phẩm, giữ ánh sáng tự nhiên.'
  },
  {
    slug: 'cinematic-story-drama',
    titleVi: 'Kể Chuyện Điện Ảnh 35mm',
    titleEn: 'Cinematic Story & Drama',
    repoCount: 7,
    bestForAngles: ['A12', 'A16', 'A1', 'A2'],
    summaryVi: 'Hạt phim 35mm, nhịp dựng có kịch tính cảm xúc 0–3s đầu, ánh sáng giờ xanh / nắng chiều chân thực.'
  },
  {
    slug: 'transitions-outfit-change',
    titleVi: 'Chuyển Cảnh Biến Hình & Trước/Sau',
    titleEn: 'Transitions & Outfit Changes',
    repoCount: 5,
    bestForAngles: ['A2', 'A5', 'A7', 'A13', 'A18'],
    summaryVi: 'Khóa máy cố định + 1 vết cắt giấu hoặc hard cut đúng nhịp beat — chuẩn vàng cho Before/After & so sánh.'
  },
  {
    slug: 'documentary-landscapes',
    titleVi: 'Ống Kính Tài Liệu 85mm & Multi-Segment',
    titleEn: 'Documentary & Landscapes',
    repoCount: 5,
    bestForAngles: ['A9', 'A11', 'A16'],
    summaryVi: 'Ống kính prime 85mm xóa phông tài liệu & kỹ thuật ghép 4 đoạn 30s liền mạch không đứt màu/ánh sáng.'
  },
  {
    slug: 'dance-choreography',
    titleVi: 'Nhịp Beat Nhanh & Trend BPM',
    titleEn: 'Dance & Choreography',
    repoCount: 3,
    bestForAngles: ['A17', 'A18'],
    summaryVi: 'Khóa máy tĩnh 24fps theo BPM (138–140 BPM), khung hình giữ nguyên 1/5 khoảng thở đầu cho clip bắt trend.'
  },
  {
    slug: 'ancient-chinese-aesthetics',
    titleVi: 'Mỹ Học Phương Đông & Thảo Mộc',
    titleEn: 'Ancient Chinese & Oriental Aesthetics',
    repoCount: 2,
    bestForAngles: ['A10', 'A14', 'A16'],
    summaryVi: 'Chuyển động mềm mại như mực loang/hơi nước, ánh sáng thơ mộng rất hợp mỹ phẩm & spa thiên nhiên.'
  }
]);

export const MUSE_PRESETS = Object.freeze([
  // 1. Fashion Close-Up (Macro / Tactile Product Proof)
  {
    slug: 'snowfield-white-hat-rack-focus-turn',
    topicSlug: 'fashion-closeup-video',
    titleVi: 'Macro Đổi Nét Rack Focus & Xoay Chi Tiết',
    titleEn: 'Rack Focus & Continuous Optical Turn',
    ratio: '9:16',
    kind: 'video',
    urlEn: 'https://www.museaigen.com/gallery/snowfield-white-hat-rack-focus-turn',
    tags: ['Macro', 'Rack Focus', '9:16', 'First-Frame Lock'],
    cameraGrammar: 'Frame 0 exact first-frame reference lock; single continuous optical move shifting rack focus cleanly across surface texture (bristles/wood/packaging) at eye-level 3/4 side profile, zero digital zoom.',
    lightingRealism: 'Crisp natural directional daylight with authentic micro-shadows, real material fibers and wood grain clearly visible, zero HDR oversharpening.',
    microBeatCadence: '0–3s locked macro proof on contact point → 3–7s smooth rack-focus reveal along full 40cm length → 7–15s steady natural hold.',
    commercialUseCase: 'Hoàn hảo cho cảnh test vật lý (vỏ cà chua 0.08mm, bọt xà bông pH 5.5, soi cận đầu cọ liền khối).',
    bestForAngles: ['A9', 'A11', 'A3', 'A8'],
    bestForTemplates: ['tpl-product-demo-3d', 'tpl-spec-counter']
  },
  {
    slug: 'subway-car-realistic-storyboard-short',
    topicSlug: 'fashion-closeup-video',
    titleVi: 'Storyboard 5 Cảnh Handheld Cắt Đúng Beat',
    titleEn: '5-Shot Handheld Realistic Storyboard',
    ratio: '9:16',
    kind: 'video',
    urlEn: 'https://www.museaigen.com/gallery/subway-car-realistic-storyboard-short',
    tags: ['5-Shot', 'Handheld', 'Beat Cut', '9:16'],
    cameraGrammar: 'Vertical 9:16 smartphone handheld footage, eye-level and gentle 3/4 angles; 5 crisp hard-cut shots with subtle natural handheld micro-shake, strictly locking identical subject/product across all 5 cuts.',
    lightingRealism: 'Even realistic practical interior lighting with authentic everyday smartphone texture, natural color roll-off, no glossy commercial CGI sheen.',
    microBeatCadence: 'Shot 1 (0–2.0s) hook frame → Shot 2 (2.0–3.4s) side-profile close-up → Shot 3 (3.4–5.3s) slow push-in proof → Shot 4–5 (5.3–10s) real-use hold, cuts aligned to beat.',
    commercialUseCase: 'Dựng kịch bản 5 cú máy thật nhịp nhanh cho review công dụng đa góc hoặc bảng kiểm 5 chi tiết sản phẩm.',
    bestForAngles: ['A3', 'A11', 'A9'],
    bestForTemplates: ['tpl-rhythm-switch', 'tpl-top-list']
  },
  {
    slug: 'snowfield-white-beret-slow-glance-back',
    topicSlug: 'fashion-closeup-video',
    titleVi: 'Một Cú Máy Liền Mạch Nhịp Thở Tự Nhiên',
    titleEn: 'Breathing-Pace Continuous Push-In',
    ratio: '9:16',
    kind: 'video',
    urlEn: 'https://www.museaigen.com/gallery/snowfield-white-beret-slow-glance-back',
    tags: ['One-Take', 'Push-In', 'Natural Pace', '9:16'],
    cameraGrammar: '9:16 continuous single take at real breathing pace; camera operator steps in steadily by half a step while keeping focal subject around upper-third/center ~65% width; zero whip pans or cuts.',
    lightingRealism: 'Soft diffused natural side lighting with authentic organic skin/surface texture and subtle depth separation.',
    microBeatCadence: '0–1.7s calm establishing angle → 1.7–3.8s steady half-step push-in → 4s onward tranquil holding composition with natural micro-movement.',
    commercialUseCase: 'Cực hợp cảnh spa phòng tắm thư giãn, cảm giác êm dịu tự nhiên của thương hiệu Tinh Mơ.',
    bestForAngles: ['A10', 'A16', 'A12'],
    bestForTemplates: ['tpl-lookbook-beat', 'tpl-unboxing-asmr']
  },

  // 2. Transitions & Outfit Changes (Before/After & Comparison)
  {
    slug: 'pajamas-to-black-dress-hard-cut-outfit-change',
    topicSlug: 'transitions-outfit-change',
    titleVi: 'Khóa Máy Cố Định + Hard Cut Trước/Sau Đúng Beat',
    titleEn: 'Fixed-Camera Wipe Hard-Cut Comparison',
    ratio: '9:16',
    kind: 'video',
    urlEn: 'https://www.museaigen.com/gallery/pajamas-to-black-dress-hard-cut-outfit-change',
    tags: ['Fixed Camera', 'Hard Cut', 'Before/After', '9:16'],
    cameraGrammar: 'All left/right from viewer perspective. Real-time 1x speed. Fixed locked vertical 9:16 camera throughout — zero digital zoom, zero pan/tilt; identical background & coordinates before and after one crisp hard cut.',
    lightingRealism: 'Phone vertical direct-output look, warm indoor directional light from upper left, slight high-ISO grain in shadows, NO HDR sharpening.',
    microBeatCadence: '0–1.6s problem state → 1.6–2.0s natural foreground wipe across lens → 2.0s hard cut on beat into upgraded S0 product solution → 2.5–5s crisp clean hold.',
    commercialUseCase: 'Chuẩn vàng cho clip đổi cây cọ ngắn/mốc sang Sương Mềm 40cm hoặc so sánh lẻ vs Combo 2 bước.',
    bestForAngles: ['A2', 'A5', 'A7', 'A13'],
    bestForTemplates: ['tpl-split-compare', 'tpl-result-first', 'tpl-combo-upsell']
  },
  {
    slug: 'red-lit-kitchen-makeover-transition',
    topicSlug: 'transitions-outfit-change',
    titleVi: 'Chuyển Cảnh Giấu Vết Cắt 1-Take (Concealed Cut)',
    titleEn: 'Concealed Hand-Wipe 1-Take Transition',
    ratio: '9:16',
    kind: 'video',
    urlEn: 'https://www.museaigen.com/gallery/red-lit-kitchen-makeover-transition',
    tags: ['Concealed Cut', 'Phone Video', '10s', '9:16'],
    cameraGrammar: '10-second 9:16 vertical realistic phone-video transition connecting two scenes with ONE concealed cut when hand/product briefly fills the lens; smooth real-time handheld motion.',
    lightingRealism: 'Authentic everyday indoor practical lighting, natural smartphone exposure shift without artificial HDR bloom.',
    microBeatCadence: '0–3.9s candid routine setup → 3.9s concealed lens transition → 4.0–10.0s crisp product reveal & tactile demonstration.',
    commercialUseCase: 'Chuyển cảnh tự nhiên từ phòng tắm đời thường sang cận cảnh chà lưng / khui hộp S0 mượt không khựng.',
    bestForAngles: ['A2', 'A5', 'A18'],
    bestForTemplates: ['tpl-result-first', 'tpl-rhythm-switch']
  },
  {
    slug: 'hair-flip-outfit-change-seaside-red-dress',
    topicSlug: 'transitions-outfit-change',
    titleVi: 'Biến Hình Nhịp Nhanh 1-Take (10s Dọc)',
    titleEn: 'Dynamic Motion Whip-Reveal One-Take',
    ratio: '9:16',
    kind: 'video',
    urlEn: 'https://www.museaigen.com/gallery/hair-flip-outfit-change-seaside-red-dress',
    tags: ['One-Take', 'Reveal', '10s', '9:16'],
    cameraGrammar: 'Vertical 9:16, 10s, natural smartphone handheld tracking with a single organic motion beat revealing the clean result frame without teleporting.',
    lightingRealism: 'Warm natural daylight with realistic skin tone and soft shadow transitions, zero plastic smoothing.',
    microBeatCadence: '0–2.5s opening hook → 2.5–3.2s motion beat reveal → 3.2–10s confident tactile showcase.',
    commercialUseCase: 'Hook biến hình gọn gàng cho Combo Chà Lưng + Xà Bông pH 5.5 hoặc kết quả trước/sau routine tắm.',
    bestForAngles: ['A2', 'A4', 'A18'],
    bestForTemplates: ['tpl-combo-upsell', 'tpl-result-first']
  },

  // 3. Selfie Vlog Videos (KOC UGC Realism)
  {
    slug: 'dim-room-handheld-selfie-timeline',
    topicSlug: 'selfie-vlog-video',
    titleVi: 'KOC Quay Điện Thoại Thật (Timeline Từng Giây)',
    titleEn: 'Authentic Handheld Phone Vlog Timeline',
    ratio: '9:16',
    kind: 'video',
    urlEn: 'https://www.museaigen.com/gallery/dim-room-handheld-selfie-timeline',
    tags: ['KOC UGC', 'Handheld', 'Single Take', '9:16'],
    cameraGrammar: 'Handheld front/rear phone view, 9:16 vertical, 10-second single take at arm’s length with subtle natural hand tremor and authentic eye-line.',
    lightingRealism: 'Soft neutral indoor room light, honest smartphone sensor grain, unretouched real skin and product material texture.',
    microBeatCadence: '0–3s direct candid hook to lens → 3–7s holding & tilting real product close to camera → 7–10s relaxed genuine nod & hold.',
    commercialUseCase: 'KOC kể chuyện thật 7 ngày trải nghiệm hoặc giải thích nỗi đau lưng khó với mà không bị cảm giác "quảng cáo cứng".',
    bestForAngles: ['A12', 'A6', 'A1'],
    bestForTemplates: ['tpl-story-broll', 'tpl-step-by-step']
  },
  {
    slug: 'luxury-closet-mirror-selfie',
    topicSlug: 'selfie-vlog-video',
    titleVi: 'Phòng Tắm / Gương Ánh Vàng Sang Trọng',
    titleEn: 'Warm Golden Interior Mirror Vlog',
    ratio: '9:16',
    kind: 'video',
    urlEn: 'https://www.museaigen.com/gallery/luxury-closet-mirror-selfie',
    tags: ['Warm Gold', 'Bathroom/Spa', 'Editorial', '9:16'],
    cameraGrammar: 'Vertical 9:16 handheld editorial vlog framed cleanly in warm stone/marble interior with gentle natural framing shift.',
    lightingRealism: 'Warm golden practical lighting on natural travertine/ceramic surfaces, crisp highlights on bamboo wood & white matte box without overexposure.',
    microBeatCadence: '0–3s ambient luxury bathroom reveal → 3–8s graceful product presentation → 8–12s calm premium close-up.',
    commercialUseCase: 'Đúng chất thẩm mỹ Tinh Mơ Sương Mềm (đá travertine, nắng sáng ấm, phòng tắm spa chuẩn boutique).',
    bestForAngles: ['A10', 'A16', 'A9'],
    bestForTemplates: ['tpl-lookbook-beat', 'tpl-unboxing-asmr']
  },
  {
    slug: 'overhead-chin-rest-selfie-micro-expression',
    topicSlug: 'selfie-vlog-video',
    titleVi: 'Cận Mặt Biểu Cảm Vi Mô Tự Nhiên',
    titleEn: 'Micro-Expression Authentic Close-Up',
    ratio: '9:16',
    kind: 'video',
    urlEn: 'https://www.museaigen.com/gallery/overhead-chin-rest-selfie-micro-expression',
    tags: ['Micro-Expression', 'Close-Up', 'UGC', '9:16'],
    cameraGrammar: 'Intimate 9:16 smartphone close-up with locked camera distance, focus crisp on natural eyes and genuine subtle micro-expressions (natural blinking, light breathing, zero exaggerated cartoon acting).',
    lightingRealism: 'Soft diffused daylight from window, visible natural skin texture and pores, warm low-saturation filmic tone.',
    microBeatCadence: '0–2.5s relatable subtle reaction → 2.5–6s calm demonstration → 6–10s reassuring authentic smile.',
    commercialUseCase: 'Giữ diễn xuất nhân vật cực thật cho hook đồng cảm nỗi đau lưng nhạy cảm / da dễ khô rít.',
    bestForAngles: ['A12', 'A1', 'A6'],
    bestForTemplates: ['tpl-story-broll', 'tpl-pov-meme']
  },

  // 4. Boyfriend POV Videos (First-Person Interactive)
  {
    slug: 'warm-smile-by-breezy-white-curtains',
    topicSlug: 'boyfriend-pov-video',
    titleVi: 'Nắng Sáng & Rèm Trắng Gió Nhẹ (POV Thật)',
    titleEn: 'Soft Natural Daylight Handheld POV',
    ratio: '9:16',
    kind: 'video',
    urlEn: 'https://www.museaigen.com/gallery/warm-smile-by-breezy-white-curtains',
    tags: ['Daylight', 'POV', 'Natural Breeze', '9:16'],
    cameraGrammar: 'Photorealistic 9:16 handheld smartphone POV in soft morning daylight, gentle breathing sway, natural focus lock on subject and product in hand.',
    lightingRealism: 'Airy morning sunlight diffused through sheer white curtains, soft organic highlights on bamboo & cream bristles, zero artificial color cast.',
    microBeatCadence: '0–3s airy daylight hook → 3–8s tactile gesture showing softness → 8–12s effortless calm hold.',
    commercialUseCase: 'Ánh sáng buổi sáng mềm mại tự nhiên cực hợp chủ đề "Sương Mềm" & chăm sóc cơ thể hàng ngày.',
    bestForAngles: ['A10', 'A12', 'A9'],
    bestForTemplates: ['tpl-lookbook-beat', 'tpl-product-demo-3d']
  },
  {
    slug: 'christmas-car-toe-tap-fashion-video',
    topicSlug: 'boyfriend-pov-video',
    titleVi: '60fps Siêu Mượt + 1 Cú Cắt Giấu Ống Kính',
    titleEn: 'High-End Rear-Camera 60fps Hidden Cut',
    ratio: '9:16',
    kind: 'video',
    urlEn: 'https://www.museaigen.com/gallery/christmas-car-toe-tap-fashion-video',
    tags: ['Rear Camera', 'Hidden Cut', 'Smooth Motion', '9:16'],
    cameraGrammar: 'High-end phone rear-camera vertical 9:16 look; continuous fluid camera motion with ONLY one hidden cut when a foreground pass briefly fills the frame, zero jarring jump cuts.',
    lightingRealism: 'Rich practical lighting with crisp specular reflections and clean shadow depth, true smartphone optical look.',
    microBeatCadence: '0–4s smooth tracking approach → 4s foreground wipe hidden cut → 4–11s uninterrupted hero product showcase.',
    commercialUseCase: 'Chuyển mạch mượt từ cảnh đặt hộp lên kệ sang cảnh xoay cận đầu cọ và tay cầm dây đay.',
    bestForAngles: ['A9', 'A18', 'A11'],
    bestForTemplates: ['tpl-unboxing-asmr', 'tpl-rhythm-switch']
  },

  // 5. Cinematic Story & Drama
  {
    slug: 'cinematic-single-tear-snow-closeup',
    topicSlug: 'cinematic-story-drama',
    titleVi: 'Cận Cảnh Điện Ảnh Giữ Nhịp 3 Giây Đầu',
    titleEn: 'Locked Extreme Close-Up Emotional Hold',
    ratio: '16:9',
    kind: 'video',
    urlEn: 'https://www.museaigen.com/gallery/cinematic-single-tear-snow-closeup',
    tags: ['Extreme Close-Up', '3s Hook Hold', 'Cinematic'],
    cameraGrammar: 'Locked extreme close-up maintaining absolute frame-0 fidelity for the first 3 seconds before one deliberate micro-action shifts audience attention.',
    lightingRealism: 'Cinema-grade natural directional key light, rich tonal latitude, fine organic 35mm film grain.',
    microBeatCadence: '0–3s taut silent tension on macro surface (water droplet / ripe tomato skin) → 3–7s deliberate gentle contact → 7–10s clean aftermath proof.',
    commercialUseCase: 'Hook 0–3s giữ chân cực mạnh: cận cảnh giọt nước / vỏ cà chua chín trước khi đầu cọ chạm xuống.',
    bestForAngles: ['A1', 'A9', 'A12'],
    bestForTemplates: ['tpl-product-demo-3d', 'tpl-story-broll']
  },
  {
    slug: 'blue-hour-snow-mountain-cinematic-portrait',
    topicSlug: 'cinematic-story-drama',
    titleVi: 'Chất Phim 35mm Điện Ảnh & Không Khí Sâu',
    titleEn: '35mm Film Grain Atmospheric Short',
    ratio: '16:9',
    kind: 'video',
    urlEn: 'https://www.museaigen.com/gallery/blue-hour-snow-mountain-cinematic-portrait',
    tags: ['35mm Film', 'Atmospheric', 'Brand Film'],
    cameraGrammar: 'Live-action cinema prime framing with gentle handheld drift, deliberate negative space for clean editorial typography, natural depth of field.',
    lightingRealism: 'Authentic 35mm film grain, balanced ambient-to-key lighting ratio, soft highlight roll-off with zero synthetic digital sharpening.',
    microBeatCadence: '0–3s atmospheric mood opening → 3–8s hero product ritual → 8–12s brand signature hold.',
    commercialUseCase: 'Phim định vị thương hiệu Tinh Mơ hoặc video banner mở đầu trên Shopee Mall / trang đích.',
    bestForAngles: ['A16', 'A12', 'A10'],
    bestForTemplates: ['tpl-lookbook-beat', 'tpl-story-broll']
  },

  // 6. Documentary & Landscapes (85mm Prime + Multi-Segment 30s Stitch)
  {
    slug: 'swiss-snowy-night-drive-pov',
    topicSlug: 'documentary-landscapes',
    titleVi: 'Ghép 4 Đoạn 30s Liền Mạch Không Đứt Màu',
    titleEn: '4-Segment Stitched 30s Vertical Documentary',
    ratio: '9:16',
    kind: 'video',
    urlEn: 'https://www.museaigen.com/gallery/swiss-snowy-night-drive-pov',
    tags: ['30s Multi-Segment', '9:16', 'Documentary', 'Continuity'],
    cameraGrammar: 'Vertical 9:16 multi-segment continuity protocol (30s generated in seamless segments): lock identical focal length, exposure, color temperature, and camera height across every segment.',
    lightingRealism: 'Authentic photographic live-action texture, consistent practical ambient lighting across all stitched clips, zero text or watermarks.',
    microBeatCadence: 'Seg 1 (0–8s) hook → Seg 2 (8–16s) deep tactile demo → Seg 3 (16–24s) real-use proof → Seg 4 (24–30s) official S0 packaging & offer.',
    commercialUseCase: 'Khuôn mẫu chuẩn cho quy trình dựng clip dài 30s–45s–60s ghép từ các đoạn 15s (Omni Flash / MiniMax H3).',
    bestForAngles: ['A9', 'A11', 'A16'],
    bestForTemplates: ['tpl-step-by-step', 'tpl-story-broll', 'tpl-top-list']
  },
  {
    slug: 'african-elder-documentary-portrait',
    topicSlug: 'documentary-landscapes',
    titleVi: 'Ống Kính Prime 85mm Siêu Thực Chuẩn Tài Liệu',
    titleEn: '85mm Prime Shallow-DOF Documentary Realism',
    ratio: '16:9',
    kind: 'video',
    urlEn: 'https://www.museaigen.com/gallery/african-elder-documentary-portrait',
    tags: ['85mm Prime', 'Shallow DOF', 'Ultra-Real Texture'],
    cameraGrammar: '85mm documentary portrait prime lens, creamy shallow depth of field isolating tactile foreground details cleanly from soft background.',
    lightingRealism: 'BBC/National Geographic-grade natural available light, every micro-fiber, water bead, and natural bamboo grain rendered honestly without retouching.',
    microBeatCadence: '0–3s razor-sharp texture detail → 3–8s gentle natural movement within focal plane → 8–12s dignified calm frame.',
    commercialUseCase: 'Soi siêu thực từng sợi lông 0.08mm, vân tre sấy carbon & bọt mịn xà bông pH 5.5 để tạo niềm tin tuyệt đối.',
    bestForAngles: ['A9', 'A3', 'A11'],
    bestForTemplates: ['tpl-product-demo-3d', 'tpl-spec-counter']
  },

  // 7. 80s & 90s Retro Video (Warm Nostalgic Home Texture)
  {
    slug: '1995-courtyard-well-chilled-watermelon',
    topicSlug: '80s-90s-retro-video',
    titleVi: 'Nắng Chiều Đổ Bóng & Chất Cảm Gần Gũi Gia Đình',
    titleEn: 'Golden Dappled Sunlight Tactile Nostalgia',
    ratio: '16:9',
    kind: 'video',
    urlEn: 'https://www.museaigen.com/gallery/1995-courtyard-well-chilled-watermelon',
    tags: ['Golden Sunlight', 'Tactile', 'Warm Film'],
    cameraGrammar: 'Unrushed observational camera framing dappled golden afternoon sunlight across cool stone, water droplets, and natural organic textures.',
    lightingRealism: '4:30 PM golden late sunlight casting soft dappled leaf shadows, natural glistening water droplets, warm nostalgic film tone.',
    microBeatCadence: '0–3s sensory sunlit water/texture hook → 3–8s tactile everyday ritual → 8–12s warm nostalgic closing hold.',
    commercialUseCase: 'Cực hợp video kể chuyện quà tặng cho mẹ/gia đình hoặc trải nghiệm tắm thư giãn cuối ngày.',
    bestForAngles: ['A14', 'A16', 'A12'],
    bestForTemplates: ['tpl-unboxing-asmr', 'tpl-lookbook-beat']
  },

  // 8. Dance & Choreography (BPM Beat-Locked Viral Trend)
  {
    slug: 'vietnamese-drum-beat-upper-body-dance',
    topicSlug: 'dance-choreography',
    titleVi: 'Nhịp Trống Việt 140 BPM · Máy Tĩnh Chuẩn TikTok',
    titleEn: '140 BPM Static-Camera Beat-Locked Vertical',
    ratio: '9:16',
    kind: 'video',
    urlEn: 'https://www.museaigen.com/gallery/vietnamese-drum-beat-upper-body-dance',
    tags: ['140 BPM', 'Vietnamese Beat', 'Static Camera', '9:16'],
    cameraGrammar: '9:16 vertical, 24fps, 140 BPM. Static eye-level smartphone camera maintaining crisp framing with clean 1/5 top headroom for safe-zone captions, single continuous take.',
    lightingRealism: 'Clean bright natural everyday lighting, sharp motion without smearing or background warping.',
    microBeatCadence: 'Snappy rhythmic micro-gestures hitting exact beat transients every 0.43s (140 BPM) for high-energy scroll-stopping hooks.',
    commercialUseCase: 'Clip POV hài hước, bắt trend nhạc Việt 140 BPM hoặc giới thiệu 3 điểm ăn tiền nhanh dưới 15 giây.',
    bestForAngles: ['A17', 'A18'],
    bestForTemplates: ['tpl-pov-meme', 'tpl-rhythm-switch']
  },

  // 9. Ancient Oriental Aesthetics (Poetic Botanical Motion)
  {
    slug: 'china-in-a-drop-of-ink',
    topicSlug: 'ancient-chinese-aesthetics',
    titleVi: 'Chuyển Động Hơi Nước / Giọt Bọt Thơ Mộng',
    titleEn: 'Poetic Fluid Bloom & Oriental Elegance',
    ratio: '16:9',
    kind: 'video',
    urlEn: 'https://www.museaigen.com/gallery/china-in-a-drop-of-ink',
    tags: ['Fluid Bloom', 'Botanical', 'Poetic Motion'],
    cameraGrammar: 'Fluid slow-blooming macro perspective where a single drop/lather bloom flows organically into the hero product reveal with poetic poise.',
    lightingRealism: 'Luminous soft diffused lighting, silky water/foam translucency, refined minimalist Asian botanical aesthetic.',
    microBeatCadence: '0–3s single sensory drop/lather bloom → 3–8s graceful morph/pan onto real bamboo & soap → 8–12s serene signature hold.',
    commercialUseCase: 'Rất hợp Xà Bông pH 5.5 Tinh Mơ (cảnh giọt nước tạo bọt tơ mịn) và mở đầu brand film thuần tự nhiên.',
    bestForAngles: ['A10', 'A14', 'A16'],
    bestForTemplates: ['tpl-lookbook-beat', 'tpl-product-demo-3d']
  }
]);

export function listMuseTopics() {
  return MUSE_TOPICS;
}

export function listMusePresets({ topicSlug = '', ratio = '', query = '' } = {}) {
  const t = String(topicSlug || '').trim().toLowerCase();
  const r = String(ratio || '').trim();
  const q = String(query || '').trim().toLowerCase();
  return MUSE_PRESETS.filter((p) => {
    if (t && t !== 'all' && p.topicSlug !== t) return false;
    if (r && r !== 'all' && p.ratio !== r) return false;
    if (q) {
      const hay = `${p.slug} ${p.titleVi} ${p.titleEn} ${p.topicSlug} ${p.cameraGrammar} ${p.commercialUseCase} ${(p.tags || []).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function getMusePresetBySlug(slug) {
  const clean = String(slug || '').trim().split(':').pop();
  if (!clean) return null;
  return MUSE_PRESETS.find((p) => p.slug === clean) || null;
}

/**
 * Deterministically match a concept / prompt / Radar angle / TikReel template
 * to the strongest product-safe Muse Cinematography preset.
 */
export function autoSelectMusePreset(input = {}, context = {}) {
  const explicit = getMusePresetBySlug(input.museStyleSlug || input.musePreset || context.museStyleSlug);
  if (explicit) {
    return {
      preset: explicit,
      score: 100,
      reasons: [`Dùng đúng preset Muse được chỉ định (${explicit.slug})`]
    };
  }

  const hay = [
    input.title,
    input.subtitle,
    input.hook_text || input.hookText,
    input.visual_hook || input.visualHook,
    input.visual_family || input.visualFamily,
    input.meat_script || input.meatScript,
    input.scene,
    input.promptText,
    input.radar_inspiration?.angle_id,
    context.templateId,
    context.angleId
  ].filter(Boolean).join(' ').toLowerCase();

  const angleId = String(input.radar_inspiration?.angle_id || input.angleId || context.angleId || '').toUpperCase();
  const templateId = String(input.templateId || context.templateId || '').trim();
  const targetRatio = String(input.ratio || context.ratio || '9:16').trim();

  const scored = MUSE_PRESETS.map((preset) => {
    let score = 15;
    const reasons = [];
    if (templateId && (preset.bestForTemplates || []).includes(templateId)) {
      score += 36;
      reasons.push(`Khớp trực tiếp mẫu dựng ${templateId}`);
    }
    if (angleId && (preset.bestForAngles || []).includes(angleId)) {
      score += 28;
      reasons.push(`Khớp góc Radar ${angleId}`);
    }
    if (preset.ratio === targetRatio) {
      score += 12;
      reasons.push(`Chuẩn khung dọc ${targetRatio}`);
    }
    if (/(cà chua|macro|0\.08|lông|bọt|ph 5\.5|cận|soi|texture|bristle)/iu.test(hay) && preset.topicSlug === 'fashion-closeup-video') {
      score += 20;
      reasons.push('Cận cảnh vật liệu / demo vật lý');
    }
    if (/(so sánh|trước|sau|before|after|cán ngắn|đổi|combo|402k|329k)/iu.test(hay) && preset.topicSlug === 'transitions-outfit-change') {
      score += 22;
      reasons.push('Cấu trúc chuyển cảnh so sánh Trước/Sau');
    }
    if (/(koc|kể chuyện|7 ngày|review|trải nghiệm|đồng cảm)/iu.test(hay) && preset.topicSlug === 'selfie-vlog-video') {
      score += 20;
      reasons.push('Cầm máy KOC UGC tự nhiên');
    }
    if (/(pov|hài|yoga|trend|bpm|nhịp)/iu.test(hay) && (preset.topicSlug === 'dance-choreography' || preset.topicSlug === 'boyfriend-pov-video')) {
      score += 20;
      reasons.push('Nhịp POV / bắt trend thực tế');
    }
    if (/(30s|45s|60s|segment|ghép)/iu.test(hay) && preset.slug === 'swiss-snowy-night-drive-pov') {
      score += 18;
      reasons.push('Khuôn ghép nhiều đoạn 30s–60s liền màu');
    }
    return { preset, score, reasons: reasons.length ? reasons : ['Tối ưu quay thật chống nhựa AI'] };
  });

  scored.sort((a, b) => b.score - a.score);
  return {
    preset: scored[0].preset,
    score: Math.min(99, scored[0].score),
    reasons: scored[0].reasons
  };
}

/**
 * Build the product-safe Muse Cinematography block appended AFTER Pass E++ Physical Lock.
 * Guarantees zero leakage of unrelated demo clothing/characters/locations.
 */
export function buildMuseCinematographyBlock({
  mediaType = 'video',
  promptText = '',
  museStyleSlug = '',
  angleId = '',
  templateId = '',
  ratio = '9:16',
  durationS = 15
} = {}) {
  const pick = autoSelectMusePreset(
    { promptText, museStyleSlug, angleId, templateId, ratio },
    { museStyleSlug, angleId, templateId, ratio }
  );
  const preset = pick.preset;
  const lines = [
    `=== MUSE CINEMATOGRAPHY & REALISM GRAMMAR (${preset.titleEn}) ===`,
    `1. PERSPECTIVE & REAL-TIME LOCK: All left/right are from viewer's perspective. ${mediaType === 'video' ? `Real-time 1x speed across ${durationS}s (${ratio}), no artificial slow motion. Use first frame as frame 0.` : `Authentic unretouched ${ratio} live photography frame.`}`,
    `2. CAMERA & COORDINATE STABILITY: ${preset.cameraGrammar}`,
    `3. NATURAL LIGHTING & ANTI-PLASTIC TEXTURE: ${preset.lightingRealism}`
  ];
  if (mediaType === 'video') {
    lines.push(`4. MICRO-BEAT CADENCE: ${preset.microBeatCadence}`);
  }
  lines.push('5. PRODUCT-FIRST BOUNDARY: Apply ONLY the camera, lighting, and pacing craft above to the real S0 product — zero unrelated background props or settings.');
  return {
    preset,
    score: pick.score,
    reasons: pick.reasons,
    lines,
    antiPlasticNegatives: [...MUSE_ANTI_PLASTIC_NEGATIVES]
  };
}

export function buildMusePromptKitSummary(concepts = []) {
  const firstConcept = Array.isArray(concepts) && concepts.length ? concepts[0] : {};
  const autoMatch = autoSelectMusePreset(firstConcept, { ratio: '9:16' });
  return {
    meta: MUSE_REPO_META,
    rules: MUSE_CINEMATOGRAPHY_RULES,
    topics: MUSE_TOPICS,
    presets: MUSE_PRESETS,
    autoMatch: {
      conceptId: firstConcept.id || 'C01',
      skuCode: firstConcept.skuCode || null,
      presetSlug: autoMatch.preset.slug,
      topicSlug: autoMatch.preset.topicSlug,
      titleVi: autoMatch.preset.titleVi,
      score: autoMatch.score,
      reasons: autoMatch.reasons
    }
  };
}
