/**
 * Product-Specific Multi-Platform Viral Deep Research + Winner Clone Multi-Variant Duplicator Engine.
 *
 * Product-agnostic pure module:
 *  - Zero hardcoded brand/SKU strings.
 *  - Strict viral engagement grading via integrations/viral-engagement-gate.mjs.
 *  - Explicit Dual-Brain orchestration plans:
 *      * mcp_neo_high : Creative Director = Abu (Neo High) + Taste Advisor = Claude Opus 5.5 + Hydrogen/Flash Designers
 *      * cloud_opus   : Creative Director = Claude Opus 5.5 (Cloud) -> delegated Cloud Sub-Agents (Gemini Flash + Media Workers)
 *  - Versioned, scoped, rollback-capable Taste Learning rules where self-approval is strictly forbidden.
 */

import {
  VIRAL_ENGAGEMENT_THRESHOLDS,
  engagementPowerScore,
  evaluateViralEngagement,
  formatCompactMetric
} from './viral-engagement-gate.mjs';

export const SUPPORTED_VIRAL_PLATFORMS = Object.freeze([
  'tiktok_vn',
  'douyin',
  'instagram_reels',
  'facebook_reels'
]);

export const PLATFORM_LABELS = Object.freeze({
  tiktok_vn: 'TikTok VN',
  douyin: 'Douyin (抖音)',
  instagram_reels: 'Instagram Reels',
  facebook_reels: 'Facebook Reels',
  youtube_shorts: 'YouTube Shorts',
  threads: 'Threads'
});

export const VIDEO_MODEL_RATES_USD_PER_SEC = Object.freeze({
  'muse-video-2-ext': 0.012,
  'gemini-omni-1.2-flash': 0.02,
  'happywan-prime': 0.035,
  'seedance-2.5': 0.05,
  'minimax-h3/reference-to-video': 0.065
});

export const IMAGE_MODEL_RATES_USD = Object.freeze({
  'gpt-image-2.6-flare': 0.035,
  'gpt-image-2.5-flare': 0.034,
  'nano-banana-3': 0.02,
  'minimax-h3/image-edit': 0.009
});

export const DEFAULT_IMAGE_MODEL_ID = 'gpt-image-2.6-flare';
export const KEYFRAME_UNIT_USD = 0.035;

export const ORCHESTRATION_MODES = Object.freeze({
  mcp_neo_high: Object.freeze({
    mode: 'mcp_neo_high',
    shortLabel: 'MCP · CD Neo High + Taste Opus 5.5',
    badge: '🧠 MCP · Neo High → Designers (Taste Opus 5.5)',
    creativeDirector: Object.freeze({
      role: 'Creative Director & Final Architect',
      name: 'Abu · Neo High (MCP)',
      model: 'neo-high',
      channel: 'mcp_antigravity'
    }),
    tasteAdvisor: Object.freeze({
      role: 'Strategic & Taste Advisor',
      name: 'Claude Opus 5.5 (Kongming Advisor)',
      model: 'anthropic/claude-opus-5.5',
      authority: 'advisory_and_versioned_taste_rules'
    }),
    executors: Object.freeze([
      { role: 'Research & Reverse-Engineer Agent', model: 'Hydrogen / Flash (MCP)' },
      { role: 'Visual & Keyframe Designer', model: 'Hydrogen / Flash + GPT Image 2.6 Flare (APIMart)' },
      { role: 'Motion & Post-Edit Agent', model: 'HyperFrames + Muse Video 2.0 Ext + VieNeu-TTS' }
    ]),
    targetAgent: 'antigravity-neo-high-cd'
  }),
  cloud_opus: Object.freeze({
    mode: 'cloud_opus',
    shortLabel: 'Cloud · CD Opus 5.5 → Sub-Agents',
    badge: '☁️ Cloud · Opus 5.5 Director → Sub-Agents',
    creativeDirector: Object.freeze({
      role: 'Cloud Creative Director & Planner',
      name: 'Claude Opus 5.5 (Cloud)',
      model: 'anthropic/claude-opus-5.5',
      channel: 'cloud_autonomous'
    }),
    tasteAdvisor: Object.freeze({
      role: 'Approved Versioned Taste Rules',
      name: 'D1 Taste Profile (Owner/Director Approved)',
      model: 'policy_rules',
      authority: 'enforced_guardrails'
    }),
    executors: Object.freeze([
      { role: 'Cloud Research Sub-Agent', model: 'Gemini 3.8 Flash + OpenRouter Web Search' },
      { role: 'Cloud Prompt & Copy Sub-Agent', model: 'Gemini 3.8 Flash' },
      { role: 'Cloud Media Worker', model: 'APIMart GPT Image 2.6 Flare + Muse Video 2.0 Ext' }
    ]),
    targetAgent: 'cloud-opus-5.5-cd'
  })
});

export function normalizeOrchestrationMode(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'cloud_opus' || s === 'cloud' || s === 'opus_cloud') return 'cloud_opus';
  return 'mcp_neo_high';
}

export function resolveOrchestrationPlan(rawMode, env = {}) {
  const mode = normalizeOrchestrationMode(rawMode);
  const base = ORCHESTRATION_MODES[mode];
  const hasOpenRouter = Boolean(String(env?.OPENROUTER_API_KEY || '').trim());
  const hasKie = Boolean(String(env?.KIE_API_KEY || '').trim());
  const aiExecutionEnabled = env?.WORKFLOW_AI_EXECUTION_ENABLED === 'true' || env?.WORKFLOW_PILOT_EXECUTION_ENABLED === 'true';
  return {
    ...base,
    runtime: {
      aiExecutionEnabled,
      hasOpenRouter,
      hasKie,
      cloudPlannerReady: aiExecutionEnabled && (hasOpenRouter || hasKie),
      cloudWebSearchReady: aiExecutionEnabled && hasOpenRouter
    }
  };
}

/**
 * Default versioned Taste Learning rules curated from Strategic Advisor (Claude Opus 5.5)
 * and independently approved by Abu (Neo High) + Owner review (NOT self-approved).
 */
export const DEFAULT_OPUS_TASTE_RULES = Object.freeze([
  Object.freeze({
    id: 'taste_v1_editorial_typography',
    version: 1,
    scope: 'global',
    source_advisor: 'claude-opus-5.5',
    rule_title: 'Editorial Typography & Deep-Coral Karaoke Hierarchy',
    rule_body: Object.freeze({
      min_headline_px: 48,
      karaoke_px_range: [48, 54],
      active_pill_hex: '#C84E28',
      max_pill_bg_opacity: 0.74,
      safe_zones: 'Zone A top-editorial / Zone C lower-third; never block human eyes or product hero',
      motion_entry: 'masked-rise + sliding-pill karaoke'
    }),
    status: 'approved',
    approved_by: 'abu_neo_high_owner_verified',
    eval_notes: 'Verified across Blind CD Gate R5 (45/50) and C10 R2 (44/50).'
  }),
  Object.freeze({
    id: 'taste_v1_product_truth_ergonomics',
    version: 1,
    scope: 'global',
    source_advisor: 'claude-opus-5.5',
    rule_title: 'S0 Physical Anchor & Usage Ergonomics Lock',
    rule_body: Object.freeze({
      s0_lock: 'Anchor every generated frame to verified S0 reference photos; forbid fabricated accessories or flipped geometry.',
      ergonomics_lock: 'Read project usageErgonomics / how-to-use research before drafting hand-contact prompts; verify grip, angle, and contact surface.'
    }),
    status: 'approved',
    approved_by: 'abu_neo_high_owner_verified',
    eval_notes: 'Eliminates upside-down usage and mid-handle grip errors across any SKU.'
  }),
  Object.freeze({
    id: 'taste_v1_real_time_cinema_pacing',
    version: 1,
    scope: 'global',
    source_advisor: 'claude-opus-5.5',
    rule_title: '1x Real-Time Micro-Beat & Zero Mid-Clip Jump Cuts',
    rule_body: Object.freeze({
      pacing: '1x real-time natural human motion; avoid plastic AI slow-mo or mid-clip cuts.',
      continuity: 'Lock character face, hair, outfit, and room lighting across all scenes; bind @Image1..@Image10 references.',
      audio_target: '-14.0 LUFS / TP <= -1.0 dBTP'
    }),
    status: 'approved',
    approved_by: 'abu_neo_high_owner_verified',
    eval_notes: 'Verified 0-cut output on muse-video-2-ext ($0.012/s) and Omni Flash 1.2.'
  }),
  Object.freeze({
    id: 'taste_v1_honest_evidence_compliance',
    version: 1,
    scope: 'global',
    source_advisor: 'claude-opus-5.5',
    rule_title: 'Honest Product Claims & Platform Compliance (TT 06)',
    rule_body: Object.freeze({
      claims_policy: 'Never invent medical/cure claims or unverified metrics; separate verified facts from creative hypotheses.',
      price_display: 'Only show owner-confirmed retail prices with clear Rule-4b-safe framing.'
    }),
    status: 'approved',
    approved_by: 'abu_neo_high_owner_verified',
    eval_notes: 'Aligned with repository product & evidence boundaries.'
  }),
  Object.freeze({
    id: 'taste_v2_zero_packaging_occlusion',
    version: 2,
    scope: 'global',
    source_advisor: 'claude-opus-5.5',
    rule_title: 'Strict Zero Packaging & Hero Product Text Occlusion',
    rule_body: Object.freeze({
      zero_occlusion: 'NEVER place floating spec cards, pills, CTA badges, or karaoke lines over ANY pixel of the hero product head/handle, brand logo, or retail packaging box.',
      negative_space_framing: 'When generating packshot/outro keyframes (prefer apimart:gpt-image-2.6-flare), frame product + packaging inside lower/middle 60% (y=33%..92%) leaving clean top 28-30% unobstructed background wall for slim editorial header.',
      endcard_qa: 'Verify end-card contact_sheet at -4.5s, -2.5s, and -0.5s before shipping to guarantee zero text occlusion.'
    }),
    status: 'approved',
    approved_by: 'abu_neo_high_owner_verified',
    eval_notes: 'Owner feedback on C10 end-card (2026-12-20): floating spec card covered brush head & retail box crown.'
  }),
  Object.freeze({
    id: 'taste_v3_hyperreal_skin_and_no_price_cta',
    version: 3,
    scope: 'global',
    source_advisor: 'claude-opus-5.5',
    rule_title: 'Hyper-Real Raw Skin Texture & Dual Sharpness (GPT Image 2.6) + No-Price Basket CTA',
    rule_body: Object.freeze({
      gpt26_hyperreal_skin: 'For every apimart:gpt-image-2.6-flare keyframe and muse-video-2-ext clip with human subjects, mandate 50mm f/5.6 deep-focus 60MP documentary clarity across BOTH subject and physical S0 product simultaneously. Skin MUST look authentic, matte-satin natural Vietnamese tone with visible fine pores, subtle skin grain, tiny natural tonal variations, natural hair flyaways, and DRY MATTE collarbones/shoulders — ZERO oily/waxy specular sheen, ZERO plastic skin, ZERO beauty-filter airbrushing, and NEVER use trigger words like "skin radiance", "glossy skin", or "smooth glowing skin".',
      product_hyper_sharpness: 'Physical S0 product materials (organic wood grain fibers, woven cord fuzz, individual bristle tips, matte paperboard ink grain) must stay tack-sharp with zero soft-focus haze.',
      no_price_final_cta: 'Final video CTA end-cards and closing voiceovers MUST NOT display or state hardcoded prices (e.g. 139.000đ). Show ONLY a clean basket-check CTA ("Check giỏ hàng" / "Xem giỏ hàng bên dưới") so live platform vouchers, flash sales, and TikTok/Shopee policies stay compliant.'
    }),
    status: 'approved',
    approved_by: 'abu_neo_high_owner_verified',
    eval_notes: 'Owner feedback on C03 45s (2026-12-20): skin looked slightly plastic/oily at collarbone; require ultra-real texture + sharp subject/product on GPT Image 2.6 and basket-only CTA with zero hardcoded price.'
  }),
  Object.freeze({
    id: 'taste_v4_sony_cinema_anti_ai_and_muse2_30s',
    version: 4,
    scope: 'global',
    source_advisor: 'claude-opus-5.5',
    rule_title: 'Sony BURANO/VENICE 2/FX5 Cinema Color Science, Negative-Fill Dry Matte Skin, Anti-AI Angles & Muse 2 30s/Clip Rule',
    rule_body: Object.freeze({
      cinema_cameras_and_color: 'Grade and photograph every hero keyframe & video clip to true motion-picture camera standards: Sony BURANO 8.6K Full-Frame (ARRI PL, 16-stop dynamic range, X-OCN), Sony VENICE 2 Full-Frame (8K/6K, 16-bit X-OCN, S-Gamut3.Cine → Kodak 2383 Print Emulation), or Sony FX5 Full-Frame 5K (Open Gate 3:2). Replace generic warm-beige AI washes with neutral architectural daylight + heavy black Duvetyne negative fill on the shadow side.',
      dry_matte_skin_and_dual_sharpness: 'Use film-set translucent powder matte skin prep under negative fill so forehead, nose bridge, cheekbones, neck, collarbones, and shoulders stay 100% DRY MATTE with ZERO oily/waxy specular glare, while ARRI PL cinema prime optics (T4.5–T5.6) hold tack-sharp micro-contrast across BOTH human subject and physical S0 product.',
      anti_ai_camera_angles: 'Ban dead-center symmetrical smiling AI portraits facing the lens against flat cream walls and fake leaf shadows. Mandate candid off-axis 3/4, rule-of-thirds, mirror-axis, or over-the-shoulder documentary angles with real layered spatial depth.',
      muse2_exclusive_30s_clip_rule: 'EXCLUSIVELY for muse-video-2-ext (max 30s per clip): plan 30s as 1 continuous clip (0 stitches), 45s as 2 clips (30s + 15s), and 60s as 2 clips (30s + 30s). Keep ALL other video models unchanged at 15s per clip.'
    }),
    status: 'approved',
    approved_by: 'abu_neo_high_owner_verified',
    eval_notes: 'Owner feedback (2026-12-20): forehead & collarbone still had glossy AI shine; mandate Sony BURANO/VENICE 2/FX5 cinema color + anti-AI camera blocking + Muse 2 30s/clip segment planning.'
  }),
  Object.freeze({
    id: 'taste_v5_wardrobe_s0_measured_proportions',
    version: 5,
    scope: 'global',
    source_advisor: 'claude-opus-5.5',
    rule_title: 'Cohesive Luxury Wardrobe & Measured Exact S0 Physical Aspect Ratios',
    rule_body: Object.freeze({
      wardrobe_cohesion: 'Lock one cohesive, natural, safety-filter-clean wardrobe across all scenes of a story/campaign; forbid mismatched outerwear or illogical bath/home layering.',
      s0_measured_geometry: 'Measure physical S0 aspect ratios directly from official S0 reference cutouts (total-length-to-head ratio, handle thickness ratio, packaging silhouette) before writing image prompts so AI never stretches or shrinks the real SKU into an oar or toy.',
      endcard_qa: 'Inspect generated keyframes against official S0 cutouts before spending video render credits.'
    }),
    status: 'approved',
    approved_by: 'abu_neo_high_owner_verified',
    eval_notes: 'Distilled from C03 Taste v5 QA (2026-12-21): wardrobe cohesion + measured S0 physical proportions lock.'
  }),
  Object.freeze({
    id: 'taste_v6_pinterest_high_craft_and_branding_mix',
    version: 6,
    scope: 'global',
    source_advisor: 'claude-opus-5.5',
    rule_title: 'Pinterest High-Craft Taste v6 (64 Refs) & Mandatory 70-80% Performance / 20-30% Ultra-Creative Branding Mix',
    rule_body: Object.freeze({
      portfolio_mix_policy: 'Every brand Social Plan MUST allocate 70-80% High-Craft Performance assets and 20-30% Ultra-Creative Branding assets (default 75% / 25%, bounded [20%, 30%] Branding).',
      performance_craft_standard: 'Even direct-response Performance assets MUST elevate above cheap UGC/discount slop using 6 curated archetypes: Surreal Scale-Shift Prop, Frame-Breaking UI Portal, Tactile Visual Benefit Metaphor, Wide-Angle/Fisheye Insider POV, Motion-Blur Contrast Freeze, and Hard-Light Editorial Still-Life & Bold Type.',
      ultra_creative_branding_standard: 'The 20-30% Branding allocation MUST prioritize cultural imagination, brand world-building, and organic save/share virality via 6 curated archetypes: FOOH Architectural CGI Spectacle, Tactile Miniature-World Storytelling, Anthropomorphic Product Persona, Intimate POV & Reflection Iconography, Calm-Luxury/Sporty-Chic Lookbook, and Playful Retro-Pop Surreal Mashup.',
      anti_cliche_kill_switch: 'Auto-discard the first 2 safe/obvious ideas for Branding slots; pass the 1-Second Pinterest Save / DM Share Test; keep typography minimal (0-5 words, ZERO price/coupon badges on Branding) while preserving 100% S0 physical geometry and Sony Cinema Taste v4 optics.'
    }),
    status: 'approved',
    approved_by: 'abu_neo_high_owner_verified',
    eval_notes: 'Distilled from Owner curated Pinterest boards (2026-12-21): perfomance_marketing (16 pins) + branding_marketing (48 pins); independently approved by Abu (Neo High) + Owner.'
  })
]);

export const SOCIAL_PLAN_PORTFOLIO_POLICY = Object.freeze({
  tasteVersion: 'taste_v6',
  minBrandingPct: 20,
  maxBrandingPct: 30,
  defaultBrandingPct: 25,
  defaultPerformancePct: 75,
  curatedPinCount: 64,
  sourceBoards: Object.freeze({
    branding: 'https://www.pinterest.com/happycandlevn/branding_marketing/',
    performance: 'https://www.pinterest.com/happycandlevn/perfomance_marketing/'
  }),
  antiClicheRule: 'Loại bỏ 2 ý tưởng an toàn đầu tiên ở mọi slot Branding; bắt buộc có phép ghép thị giác bất ngờ (Scale Shift × Nghi thức × Bối cảnh trái ngược × Ẩn dụ xúc giác), vượt bài test "1 giây muốn bấm Save/Share" và giữ nguyên 100% hình học S0 + Taste v4.'
});

export const CREATIVE_TASTE_V6_ARCHETYPES = Object.freeze([
  // --- 6 High-Craft Performance Archetypes (perfomance_marketing, 16 pins) ---
  Object.freeze({
    id: 'perf_scale_shift_prop',
    code: 'P-V6-1',
    portfolioRole: 'performance',
    sourceBoard: 'perfomance_marketing',
    nameVi: 'Phóng Đại Siêu Thực & Đạo Cụ Bất Khả Thi',
    shortTag: 'Scale-Shift Prop',
    visualHookMechanism: 'Phóng đại sản phẩm hoặc báo chí/bao bì thành cỡ người thật trong bối cảnh đời thường (phố, thang máy kim loại, sàn caro) tạo cú khựng mắt 0.5 giây đầu.',
    lightingAndPalette: 'Ánh sáng đô thị / thang máy thật 100%, màu sắc sắc nét tương phản cao, giữ đúng hình học & nhãn S0.',
    typographyRule: 'Headline editorial cô đọng 4–7 từ, căn gọn vào mảng trống tự nhiên, không che thân sản phẩm.',
    shareTrigger: 'Bất ngờ tỷ lệ vật lý ngoài đời thật → dừng ngón tay ngay lập tức.',
    recommendedFormats: Object.freeze(['image', 'video']),
    promptBlueprint: 'Candid street-level / architectural photograph with real natural daylight; real-world human carries or stands beside an impossible human-scale version of the exact S0 hero product (zero geometry drift); crisp 35mm documentary optics, matte natural skin, clean negative space for minimal headline.'
  }),
  Object.freeze({
    id: 'perf_frame_break_ui',
    code: 'P-V6-2',
    portfolioRole: 'performance',
    sourceBoard: 'perfomance_marketing',
    nameVi: 'Phá Khung UI & Chia Đôi Truyền Sản Phẩm',
    shortTag: 'Frame-Break UI',
    visualHookMechanism: 'Chủ thể vươn tay xuyên ra khỏi khung bài đăng Social/IG giả lập hoặc 2 khung split-screen truyền sản phẩm thật xuyên qua đường cắt giữa.',
    lightingAndPalette: 'Ánh sáng sạch đồng bộ cả 2 nửa khung hình, khung giao diện tối giản sắc nét tạo chiều sâu 3D thật.',
    typographyRule: 'Chữ native tối giản tích hợp trong khung UI, không sticker khuyến mãi rẻ tiền.',
    shareTrigger: 'Ảo giác quang học phá vỡ định dạng feed quen thuộc.',
    recommendedFormats: Object.freeze(['video', 'image']),
    promptBlueprint: 'High-craft frame-breaking editorial composition: either real hands/subject physically reaching outside a clean overlaid social post frame or vertical 2-panel seamless split-screen passing the exact S0 product across the seam with matched studio daylight.'
  }),
  Object.freeze({
    id: 'perf_tactile_benefit_metaphor',
    code: 'P-V6-3',
    portfolioRole: 'performance',
    sourceBoard: 'perfomance_marketing',
    nameVi: 'Ẩn Dụ Xúc Giác Biểu Trưng Công Dụng',
    shortTag: 'Tactile Metaphor',
    visualHookMechanism: 'Thay tường chữ liệt kê tính năng bằng 1 hình ảnh xúc giác biểu tượng nhìn là cảm nhận ngay (độ căng mướt, mềm êm, thoáng nhẹ) cạnh sản phẩm S0.',
    lightingAndPalette: 'Close-up macro giàu bề mặt chạm được, ánh sáng định hướng rõ nguồn, da khô matte thật 100%.',
    typographyRule: 'Tối đa 5 từ nêu đúng 1 cảm giác lợi ích; để hình ảnh tự chứng minh.',
    shareTrigger: 'Não cảm nhận công dụng bằng xúc giác thị giác trước khi kịp đọc chữ.',
    recommendedFormats: Object.freeze(['image', 'video']),
    promptBlueprint: 'Intimate macro editorial close-up pairing the exact S0 product with a single iconic tactile physical metaphor symbolizing the core consumer benefit; rich touchable textures, Sony BURANO 8.6K crisp micro-contrast, dry matte authentic skin.'
  }),
  Object.freeze({
    id: 'perf_fisheye_insider_pov',
    code: 'P-V6-4',
    portfolioRole: 'performance',
    sourceBoard: 'perfomance_marketing',
    nameVi: 'Góc Nhìn Siêu Rộng Từ Bên Trong (Insider POV)',
    shortTag: 'Fisheye Insider POV',
    visualHookMechanism: 'Đặt máy góc rộng/fisheye từ bên trong túi xách, giỏ đồ hoặc hộp quà nhìn ngược lên chủ thể đang lấy sản phẩm S0 ra dùng.',
    lightingAndPalette: 'Ánh sáng trời tự nhiên chiếu xuyên miệng túi/hộp, chất liệu giấy kraft/vải/da chân thực.',
    typographyRule: '1 dòng ngắn đậm cá tính in như stencil trên chất liệu thật hoặc góc trên gọn gàng.',
    shareTrigger: 'Cảm giác "người trong cuộc" độc lạ phá vỡ góc quay chính diện nhàm chán.',
    recommendedFormats: Object.freeze(['image', 'video']),
    promptBlueprint: 'Playful wide-angle 16mm insider POV looking upward from inside a textured tote bag or open box toward a candid person reaching in for the exact S0 product; real sunlit sky overhead, crisp editorial contrast.'
  }),
  Object.freeze({
    id: 'perf_kinetic_contrast_freeze',
    code: 'P-V6-5',
    portfolioRole: 'performance',
    sourceBoard: 'perfomance_marketing',
    nameVi: 'Nhòe Chuyển Động Đối Lập Sản Phẩm Nét Căng',
    shortTag: 'Motion-Blur Freeze',
    visualHookMechanism: 'Hậu cảnh / nhịp sống hối hả nhòe tốc độ (shutter drag) đối lập hoàn toàn với sản phẩm S0 đứng sắc nét tuyệt đối ở tiền cảnh + micro-tag thông số.',
    lightingAndPalette: 'Tông đô thị điện ảnh, độ tương phản chuyển động cực mạnh, sản phẩm giữ 100% chi tiết sắc cạnh.',
    typographyRule: 'Micro UI tags mảnh kiểu đồng hồ/telemetry; không khối hộp tối che khuất cảnh.',
    shareTrigger: 'Thẩm mỹ tạp chí hiện đại kết hợp thông số chốt nhanh gọn.',
    recommendedFormats: Object.freeze(['image', 'video']),
    promptBlueprint: 'Editorial shutter-drag photograph: dynamic motion-blurred urban commuter background contrasting with a razor-sharp frozen foreground hero S0 product held naturally in hand; Sony VENICE 2 cinema color science, crisp micro-contrast.'
  }),
  Object.freeze({
    id: 'perf_hard_light_editorial_grid',
    code: 'P-V6-6',
    portfolioRole: 'performance',
    sourceBoard: 'perfomance_marketing',
    nameVi: 'Nắng Gắt Editorial & Typo Cấu Trúc Táo Bạo',
    shortTag: 'Hard-Light Editorial',
    visualHookMechanism: 'Ánh nắng trưa sắc cạnh trên bề mặt bất ngờ (nhựa đường, sân thể thao, lưới ảnh 3×3) kết hợp chữ nghiêng khổ lớn hoặc chữ uốn quanh vật thể + dấu mộc tròn.',
    lightingAndPalette: 'Nắng trực tiếp đổ bóng đen dài sắc nét, color-blocking rực rỡ có chủ đích.',
    typographyRule: 'Condensed italic cỡ lớn hoặc chữ uốn ôm contour + 1 con dấu tròn editorial.',
    shareTrigger: 'Đậm chất chiến dịch quốc tế, nổi bật tuyệt đối giữa biển quảng cáo nhợt nhạt.',
    recommendedFormats: Object.freeze(['image', 'video']),
    promptBlueprint: 'High-contrast harsh midday sunlight overhead editorial still-life on architectural asphalt or vibrant court surface with bold color-blocking and crisp long cast shadows; exact S0 product hero with clean open space for structural condensed italic typography.'
  }),

  // --- 6 Ultra-Creative Branding Archetypes (branding_marketing, 48 pins) ---
  Object.freeze({
    id: 'brand_fooh_architectural_cgi',
    code: 'B-V6-1',
    portfolioRole: 'branding',
    sourceBoard: 'branding_marketing',
    nameVi: 'FOOH Kiến Trúc Đường Phố Siêu Thực (CGI)',
    shortTag: 'FOOH Street CGI',
    visualHookMechanism: 'Đưa sản phẩm hoặc chất liệu thương hiệu cỡ tòa nhà tích hợp vật lý thật vào mặt tiền phố cổ, quảng trường hoặc ngã tư đông người qua lại.',
    lightingAndPalette: 'Ánh sáng trời thật khớp 100% bóng đổ kiến trúc và người đi bộ ngoài phố; ZERO chữ bán hàng.',
    typographyRule: '0–3 từ tối đa hoặc để chính logo trên sản phẩm khổng lồ tự kể chuyện.',
    shareTrigger: 'Hiệu ứng "Ủa thật hay CGI vậy?" khiến người xem buộc phải lưu & gửi ngay cho bạn bè.',
    recommendedFormats: Object.freeze(['video', 'image']),
    promptBlueprint: 'Photorealistic Fake Out-Of-Home (FOOH) street-level spectacle: colossal architectural-scale activation of the exact S0 product or signature material emerging naturally from a historic city building facade with real pedestrians, authentic overcast/sunlit shadows, handheld phone realism, zero ad copy overlays.'
  }),
  Object.freeze({
    id: 'brand_miniature_world_macro',
    code: 'B-V6-2',
    portfolioRole: 'branding',
    sourceBoard: 'branding_marketing',
    nameVi: 'Thế Giới Tí Hon Trên Bề Mặt Sản Phẩm Macro',
    shortTag: 'Miniature World',
    visualHookMechanism: 'Biến sản phẩm S0 hoặc chất liệu/kết cấu macro thành một thế giới đồ chơi sống động có những nhân vật tí hon đang chăm chút, trượt tuyết hay khám phá.',
    lightingAndPalette: 'Ánh sáng điện ảnh mềm ấm, kết cấu macro siêu thực sờ-thấy-được, bảng màu pastel cao cấp.',
    typographyRule: 'Tối đa 3–4 từ tinh tế ở góc sạch; không gạch đầu dòng tính năng.',
    shareTrigger: 'Trí tưởng tượng giàu chất thơ & dễ thương khiến người xem muốn lưu vào moodboard ngay.',
    recommendedFormats: Object.freeze(['image', 'video']),
    promptBlueprint: 'Whimsical miniature-world storytelling macro scene: tiny realistic 1:40 scale figures carefully interacting with an oversized hyper-detailed exact S0 product or rich tactile texture; warm studio daylight, shallow depth of field, authentic macro grain, zero cheap promo badges.'
  }),
  Object.freeze({
    id: 'brand_anthropomorphic_persona',
    code: 'B-V6-3',
    portfolioRole: 'branding',
    sourceBoard: 'branding_marketing',
    nameVi: 'Nhân Hóa Sản Phẩm Thành Nhân Vật Có Gu',
    shortTag: 'Product Persona',
    visualHookMechanism: 'Đặt sản phẩm S0 vào một tình huống rất "người" đầy duyên dáng (mặc áo choàng spa + kính râm, thắt dây an toàn ghế phụ xe hơi, ngồi ghế nghỉ mát).',
    lightingAndPalette: 'Ánh nắng vàng tự nhiên, chất liệu da ghế / vải bông terry / gỗ thật ấm áp.',
    typographyRule: '1 câu wit duyên dáng 3–5 từ bằng italic serif mỏng (vd: "your new daily ritual").',
    shareTrigger: 'Duyên dáng, dí dỏm, khắc sâu cá tính thương hiệu mà không cần gào bán hàng.',
    recommendedFormats: Object.freeze(['image', 'video']),
    promptBlueprint: 'Witty editorial anthropomorphic still-life treating the exact S0 product like a charming VIP character in a sun-drenched real lifestyle ritual (e.g., buckled into tan leather passenger seat or lounging in plush spa terry cloth); crisp natural daylight, minimal editorial italic serif space.'
  }),
  Object.freeze({
    id: 'brand_reflection_intimate_pov',
    code: 'B-V6-4',
    portfolioRole: 'branding',
    sourceBoard: 'branding_marketing',
    nameVi: 'Khung Gương Chiếu Hậu & Nghi Thức Đời Sống POV',
    shortTag: 'Reflection & POV',
    visualHookMechanism: 'Khung hình đầy điện ảnh qua gương chiếu hậu xe cổ nền trời xanh, nhìn xuyên quai túi da, giỏ xe đạp gingham hoặc bàn caro nhìn từ trên xuống.',
    lightingAndPalette: 'Nắng giờ vàng / trời xanh trong tương phản màu pop (cam đất, xanh rêu, kem ấm, đỏ cherry).',
    typographyRule: 'Logo trên bao bì S0 là điểm neo chính; chữ phụ 0–3 từ nhẹ như bìa tạp chí.',
    shareTrigger: 'Đậm chất "nơi chốn muốn bước vào" — cực hợp feed Instagram & Pinterest Brand World.',
    recommendedFormats: Object.freeze(['image', 'video']),
    promptBlueprint: 'Cinematic sunlit reflection or intimate top-down ritual framing (vintage car side mirror against crisp blue sky, or gingham basket / checkerboard overhead lifestyle table) featuring the exact S0 product naturally in use; Kodak 2383 film grain, zero clutter.'
  }),
  Object.freeze({
    id: 'brand_wellness_locker_editorial',
    code: 'B-V6-5',
    portfolioRole: 'branding',
    sourceBoard: 'branding_marketing',
    nameVi: 'Lookbook Calm-Luxury & Sporty-Chic Đương Đại',
    shortTag: 'Editorial Lookbook',
    visualHookMechanism: 'Dựng không gian sống có gu (tủ locker đất nung + khăn trắng, phòng khách nhung xanh rêu + máy đĩa than, sofa vàng mù tạt, giường gối đồng tông màu).',
    lightingAndPalette: 'Bảng màu đồng điệu 2 cực: pastel nắng ấm (kem/vàng bơ/tím oải hương/xanh rêu) hoặc đất nung sạch sẽ.',
    typographyRule: 'Grotesque đậm tự tin hoặc serif nghiêng mảnh theo tỷ lệ bìa tạp chí; cấm gắn giá tiền.',
    shareTrigger: 'Nâng tầm định vị thương hiệu lên chuẩn D2C quốc tế đáng tự hào khi sở hữu.',
    recommendedFormats: Object.freeze(['image', 'video']),
    promptBlueprint: 'Contemporary D2C brand lookbook editorial set: curated architectural living room, terracotta wellness locker, or plush tonal textile suite with harmonious color-blocking and the exact S0 product anchored naturally in the lifestyle moment; Sony BURANO 8.6K natural window light.'
  }),
  Object.freeze({
    id: 'brand_retro_pop_surreal_mashup',
    code: 'B-V6-6',
    portfolioRole: 'branding',
    sourceBoard: 'branding_marketing',
    nameVi: 'Retro-Pop Dí Dỏm & Ghép Cảnh Siêu Thực Social',
    shortTag: 'Retro-Pop Surreal',
    visualHookMechanism: 'Chân dung sáng tạo táo bạo đầy màu sắc (nhiều bàn tay vây quanh đưa sản phẩm, bối cảnh nhung lục bảo tương phản, ghép mặt bằng vật thể đặc trưng, dòng chất liệu đổ xuyên khung IG).',
    lightingAndPalette: 'Màu pop bão hòa có kiểm soát (xanh ngọc lục bảo + vàng mật ong, hồng phấn + vàng bơ), đèn editorial sắc nét.',
    typographyRule: '0–4 từ siêu ngắn hoặc zero text; để độ độc đáo của hình ảnh tạo thảo luận.',
    shareTrigger: 'Bứt phá hoàn toàn khỏi lối mòn an toàn — định nghĩa lại "gu" của cả ngành hàng.',
    recommendedFormats: Object.freeze(['image', 'video']),
    promptBlueprint: 'Playful retro-pop editorial campaign portrait with bold controlled color-blocking, surreal witty composition (e.g., multiple hands presenting the exact S0 product or unexpected playful juxtaposition against emerald velvet / pastel set); crisp studio flash realism, authentic skin texture, zero generic discount graphics.'
  })
]);

const BRANDING_AFFINITY_RE = /\b(branding|brand|story|storytime|ritual|vibe|aesthetic|lookbook|lifestyle|pov|trend|qua tang|quà tặng|cam xuc|cảm xúc|nghi thuc|nghi thức|thu gian|thư giãn|spa|unaware|brand aware|fooh|miniature|editorial|manifesto)\b/iu;
const DIRECT_PERF_RE = /\b(gia|giá|sale|combo|voucher|deal|chot don|chốt đơn|so sanh|so sánh|test|canh bao|cảnh báo|noi dau|nỗi đau|cpc|roas|problem aware|most aware|before|after)\b/iu;

/**
 * Enforces the 70-80% Performance Craft / 20-30% Ultra-Creative Branding Social Plan portfolio policy
 * (default 75% Performance / 25% Branding) across ANY brand's concepts without hardcoding any SKU.
 */
export function allocateSocialPlanPortfolioMix(concepts = [], options = {}) {
  const list = Array.isArray(concepts) ? concepts : [];
  const rawTarget = Number(options.brandingTargetPct);
  const targetBrandingPct = Number.isFinite(rawTarget)
    ? Math.max(SOCIAL_PLAN_PORTFOLIO_POLICY.minBrandingPct, Math.min(SOCIAL_PLAN_PORTFOLIO_POLICY.maxBrandingPct, Math.round(rawTarget)))
    : SOCIAL_PLAN_PORTFOLIO_POLICY.defaultBrandingPct;

  const perfArchetypes = CREATIVE_TASTE_V6_ARCHETYPES.filter((a) => a.portfolioRole === 'performance');
  const brandArchetypes = CREATIVE_TASTE_V6_ARCHETYPES.filter((a) => a.portfolioRole === 'branding');

  const total = list.length;
  const minBrandingCount = total >= 4 ? Math.ceil((total * SOCIAL_PLAN_PORTFOLIO_POLICY.minBrandingPct) / 100) : (total >= 2 ? 1 : 0);
  const maxBrandingCount = total >= 4 ? Math.floor((total * SOCIAL_PLAN_PORTFOLIO_POLICY.maxBrandingPct) / 100) : Math.min(1, total);
  const idealBrandingCount = total >= 4
    ? Math.max(minBrandingCount, Math.min(maxBrandingCount, Math.round((total * targetBrandingPct) / 100)))
    : minBrandingCount;

  // Score each concept for natural Branding fit while respecting explicit portfolioRole overrides
  const scored = list.map((item, idx) => {
    const explicit = String(item?.portfolioRole || item?.portfolio_role || '').trim().toLowerCase();
    const textBlob = [
      item?.title,
      item?.name,
      item?.hookText,
      item?.hook_text,
      item?.awareness,
      item?.awarenessStage,
      item?.visualFamily,
      item?.visual_family,
      item?.subtitle
    ].filter(Boolean).join(' ');
    let brandScore = 0;
    if (explicit === 'branding') brandScore += 100;
    else if (explicit === 'performance') brandScore -= 100;
    if (BRANDING_AFFINITY_RE.test(textBlob)) brandScore += 14;
    if (DIRECT_PERF_RE.test(textBlob)) brandScore -= 8;
    // Spread Branding posts evenly across weeks (prefer week 1..4 diversity)
    brandScore += ((idx % 4) === 2 || (idx % 4) === 3) ? 2 : 0;
    return { idx, explicit, brandScore };
  });

  const chosenBrandingIndices = new Set();
  // First honor explicit branding tags up to maxBrandingCount
  scored
    .filter((s) => s.explicit === 'branding')
    .slice(0, Math.max(idealBrandingCount, maxBrandingCount))
    .forEach((s) => chosenBrandingIndices.add(s.idx));

  // Top up remaining Branding quota using highest branding-affinity non-explicit-performance items
  if (chosenBrandingIndices.size < idealBrandingCount) {
    const candidates = scored
      .filter((s) => !chosenBrandingIndices.has(s.idx) && s.explicit !== 'performance')
      .sort((a, b) => b.brandScore - a.brandScore || a.idx - b.idx);
    for (const c of candidates) {
      if (chosenBrandingIndices.size >= idealBrandingCount) break;
      chosenBrandingIndices.add(c.idx);
    }
  }
  // Final fallback if caller marked everything performance yet wants policy compliance
  if (chosenBrandingIndices.size < idealBrandingCount) {
    const fallback = scored
      .filter((s) => !chosenBrandingIndices.has(s.idx))
      .sort((a, b) => b.brandScore - a.brandScore || b.idx - a.idx);
    for (const c of fallback) {
      if (chosenBrandingIndices.size >= idealBrandingCount) break;
      chosenBrandingIndices.add(c.idx);
    }
  }

  let perfCursor = 0;
  let brandCursor = 0;
  const annotated = list.map((item, idx) => {
    const isBranding = chosenBrandingIndices.has(idx);
    const portfolioRole = isBranding ? 'branding' : 'performance';
    const explicitArchId = String(item?.creativeArchetypeId || item?.creative_archetype_id || '').trim();
    const pool = isBranding ? brandArchetypes : perfArchetypes;
    const arch = pool.find((a) => a.id === explicitArchId)
      || pool[(isBranding ? brandCursor++ : perfCursor++) % pool.length];
    return {
      ...item,
      portfolioRole,
      tasteVersion: 'taste_v6',
      creativeArchetype: {
        id: arch.id,
        code: arch.code,
        nameVi: arch.nameVi,
        shortTag: arch.shortTag,
        sourceBoard: arch.sourceBoard,
        visualHookMechanism: arch.visualHookMechanism,
        typographyRule: arch.typographyRule,
        shareTrigger: arch.shareTrigger
      }
    };
  });

  const brandingCount = annotated.filter((c) => c.portfolioRole === 'branding').length;
  const performanceCount = annotated.length - brandingCount;
  const brandingPct = total > 0 ? Number(((brandingCount / total) * 100).toFixed(1)) : 0;
  const performancePct = total > 0 ? Number(((performanceCount / total) * 100).toFixed(1)) : 0;
  const withinPolicy = total < 4
    ? brandingCount >= minBrandingCount
    : (brandingPct >= SOCIAL_PLAN_PORTFOLIO_POLICY.minBrandingPct && brandingPct <= SOCIAL_PLAN_PORTFOLIO_POLICY.maxBrandingPct);

  const safeBrand = String(options.brandName || 'Brand').trim() || 'Brand';
  const skuList = Array.isArray(options.skuNames) && options.skuNames.length
    ? options.skuNames.map((s) => String(s || '').trim()).filter(Boolean)
    : ['Hero SKU'];

  const brandingSeedDeck = brandArchetypes.map((arch, idx) => {
    const targetSku = skuList[idx % skuList.length];
    return {
      archetypeId: arch.id,
      code: arch.code,
      shortTag: arch.shortTag,
      nameVi: arch.nameVi,
      targetSku,
      recommendedFormats: arch.recommendedFormats,
      creativeBriefVi: `[${safeBrand} · ${targetSku}] Áp dụng ${arch.code} (${arch.nameVi}): ${arch.visualHookMechanism} Quy tắc chữ: ${arch.typographyRule}`,
      shareTrigger: arch.shareTrigger,
      promptBlueprint: arch.promptBlueprint
    };
  });

  return {
    concepts: annotated,
    summary: {
      policy: SOCIAL_PLAN_PORTFOLIO_POLICY,
      targetBrandingPct,
      targetPerformancePct: 100 - targetBrandingPct,
      totalCount: total,
      performanceCount,
      brandingCount,
      performancePct,
      brandingPct,
      withinPolicy,
      archetypeCounts: annotated.reduce((acc, c) => {
        const key = c.creativeArchetype?.code || 'OTHER';
        acc[key] = (acc[key] || 0) + 1;
        return acc;
      }, {}),
      archetypes: CREATIVE_TASTE_V6_ARCHETYPES,
      brandingSeedDeck
    }
  };
}

/**
 * Enforces repository & AGENTS.md non-self-approval rule:
 * A taste rule proposed by an advisor/agent CANNOT be approved by the same advisor/model.
 */
export function validateTasteRuleApproval({ sourceAdvisor, approvedBy }) {
  const src = String(sourceAdvisor || '').trim().toLowerCase();
  const app = String(approvedBy || '').trim().toLowerCase();
  if (!app || app.length < 3) {
    return {
      ok: false,
      error: 'approver_required',
      message: 'Cần chỉ định người/cổng duyệt độc lập (approved_by) khác với source_advisor.'
    };
  }
  const norm = (s) => s.replace(/[^a-z0-9]+/gu, '');
  const srcNorm = norm(src);
  const appNorm = norm(app);
  if (!srcNorm) {
    return { ok: true };
  }
  if (
    srcNorm === appNorm
    || (srcNorm.includes('opus') && appNorm.includes('opus'))
    || (srcNorm.includes('kongming') && appNorm.includes('kongming'))
    || appNorm === 'self'
    || appNorm === 'auto'
  ) {
    return {
      ok: false,
      error: 'self_approval_forbidden',
      message: 'Chặn tự duyệt (Non-Self-Approval): source_advisor không thể tự chấm điểm và duyệt rule taste mới của chính mình. Cần Abu (Neo High) hoặc Owner duyệt độc lập.'
    };
  }
  return { ok: true };
}

const ANGLE_KEYWORD_MAP = Object.freeze([
  { id: 'A1', label: 'Nỗi đau – vấn đề', kw: ['đau', 'ngứa', 'khó chịu', 'mụn', 'khô', 'tắc', 'mỏi', 'với không tới', 'problem', 'pain', 'acne', 'dry', 'struggle', '痛点', '烦', '粗糙', '起皮'] },
  { id: 'A2', label: 'Mở đầu sốc – ngược đời', kw: ['đừng', 'sự thật', 'bí mật', 'ngược đời', 'shock', 'stop', 'secret', 'wrong', 'truth', '千万别', '真相', '居然'] },
  { id: 'A3', label: 'Trước / Sau – Kết quả', kw: ['trước sau', 'before', 'after', '7 ngày', '14 ngày', 'thay đổi', 'khác biệt', 'kết quả', 'transform', 'results', '前后', '对比', '变化'] },
  { id: 'A4', label: 'UGC Review người thật', kw: ['review', 'trải nghiệm', 'dùng thử', 'chân ái', 'đáng tiền', 'mua lại', 'honest', 'tested', '测评', '实测', '亲测', '种草'] },
  { id: 'A5', label: 'Chuyên gia – Khoa học', kw: ['bác sĩ', 'chuyên gia', 'khoa học', 'da liễu', 'nghiên cứu', 'doctor', 'dermatologist', 'science', 'clinical', '医生', '专家', '原理'] },
  { id: 'A6', label: 'Giá – Ưu đãi – Offer', kw: ['giảm', 'sale', 'combo', 'freeship', 'voucher', 'giá', 'deal', 'discount', 'bundle', '优惠', '划算', '性价比'] },
  { id: 'A7', label: 'So sánh – Us vs Them', kw: ['so với', 'vs', 'thay vì', 'khác gì', 'so sánh', 'versus', 'compare', 'upgrade', 'pk', '替代', '升级'] },
  { id: 'A8', label: 'Cảnh báo – Tránh sai lầm', kw: ['cảnh báo', 'sai lầm', 'nguy cơ', 'hối hận', 'warning', 'mistake', 'avoid', '避坑', '误区'] },
  { id: 'A9', label: 'Demo – Cận cảnh – ASMR', kw: ['cận cảnh', 'test', 'demo', 'asmr', 'thử nghiệm', 'cảm giác', 'chà', 'macro', 'texture', 'closeup', 'satisfying', '实拍', '特写', '沉浸式', '解压'] },
  { id: 'A10', label: 'Trend – POV – Vibe', kw: ['pov', 'trend', 'xuhuong', 'viral', 'vibe', 'aesthetic', 'biến hình', 'reels', '热门', '氛围感', '爆款'] },
  { id: 'A11', label: 'Chất liệu – Tự nhiên – An toàn', kw: ['tự nhiên', 'thiên nhiên', 'lành tính', 'an toàn', 'tre', 'gỗ', 'organic', 'natural', 'gentle', 'eco', '天然', '温和', '竹', '材质'] },
  { id: 'A12', label: 'Câu chuyện – Đồng cảm', kw: ['câu chuyện', 'tâm sự', 'mình từng', 'hành trình', 'story', 'storytime', 'journey', 'relatable', '故事', '经历'] },
  { id: 'A13', label: 'Quà tặng – Dịp lễ', kw: ['quà', 'tặng', 'sinh nhật', '8/3', '20/10', 'gift', 'present', '送礼', '礼盒'] },
  { id: 'A14', label: 'Tiện lợi – Nhanh – 30 giây', kw: ['nhanh', '30 giây', '1 phút', 'tiện lợi', 'gọn', 'quick', '30 second', '1 minute', 'easy', '快速', '懒人', '30秒'] },
  { id: 'A15', label: 'Routine – Hướng dẫn đúng cách', kw: ['routine', 'hướng dẫn', 'cách dùng', 'đúng cách', 'các bước', 'tutorial', 'how to', 'guide', 'steps', '教程', '步骤', '怎么用', '用法'] },
  { id: 'A16', label: 'Bằng chứng xã hội – Bán chạy', kw: ['bán chạy', 'best seller', 'triệu lượt', 'viral', 'sold out', 'hot nhất', '爆单', '销量'] },
  { id: 'A17', label: 'Hài hước – Giật gân', kw: ['hài', 'cười', 'bất ngờ', 'plot twist', 'funny', 'comedy', '搞笑', '反转'] },
  { id: 'A18', label: 'Chốt đơn CTA trực tiếp', kw: ['mua ngay', 'giỏ hàng', 'link', 'đặt ngay', 'shop now', 'order', '下单', '链接'] }
]);

export function classifyClipAngle(text) {
  const hay = String(text || '').toLowerCase();
  if (!hay) return { id: 'A9', label: 'Demo – Cận cảnh – ASMR' };
  let best = { id: 'A9', label: 'Demo – Cận cảnh – ASMR', hits: 0 };
  for (const entry of ANGLE_KEYWORD_MAP) {
    let hits = 0;
    for (const kw of entry.kw) {
      if (hay.includes(kw)) hits += 1;
    }
    if (hits > best.hits) {
      best = { id: entry.id, label: entry.label, hits };
    }
  }
  return { id: best.id, label: best.label };
}

function cleanTokens(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]+/gu, ' ')
    .split(/\s+/u)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

function uniqueNonEmpty(arr, max = 8) {
  const out = [];
  const seen = new Set();
  for (const item of arr || []) {
    const s = String(item || '').trim();
    const key = s.toLowerCase();
    if (!s || seen.has(key)) continue;
    seen.add(key);
    out.push(s);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Generates localized multi-platform deep-research queries across ALL 4 platforms
 * for ANY input product (100% product-agnostic).
 */
export function buildProductViralSearchQueries(productInfo = {}) {
  const name = String(productInfo.name || productInfo.productName || '').trim();
  const category = String(productInfo.category || '').trim();
  const coreTerm = name || category || 'sản phẩm';
  const englishHint = String(productInfo.englishName || productInfo.englishKeyword || '').trim();
  const zhHint = String(productInfo.chineseKeyword || '').trim();
  const pains = uniqueNonEmpty(productInfo.pains || [], 3);
  const keywords = uniqueNonEmpty(productInfo.keywords || [], 5);

  const primaryPhrase = keywords[0] || coreTerm;
  const secondaryPhrase = keywords[1] || category || coreTerm;
  const painPhrase = pains[0] || '';
  const enCore = englishHint || category || coreTerm;
  const zhCore = zhHint || englishHint || category || coreTerm;

  return {
    productName: coreTerm,
    category: category || 'general',
    platforms: {
      tiktok_vn: {
        platform: 'tiktok_vn',
        label: PLATFORM_LABELS.tiktok_vn,
        viralRule: VIRAL_ENGAGEMENT_THRESHOLDS.tiktok_vn.ruleText,
        queries: uniqueNonEmpty([
          `site:tiktok.com "${primaryPhrase}" review OR hướng dẫn`,
          `site:tiktok.com "${coreTerm}" ${painPhrase || 'cách dùng'} viral`,
          `tiktok "${secondaryPhrase}" review thật đáng mua triệu view`
        ], 3)
      },
      douyin: {
        platform: 'douyin',
        label: PLATFORM_LABELS.douyin,
        viralRule: VIRAL_ENGAGEMENT_THRESHOLDS.douyin.ruleText,
        queries: uniqueNonEmpty([
          `site:douyin.com "${zhCore}" 实测 OR 教程`,
          `douyin "${zhCore}" 爆款 种草 测评`,
          `抖音 "${zhCore}" 正确用法 推荐`
        ], 3)
      },
      instagram_reels: {
        platform: 'instagram_reels',
        label: PLATFORM_LABELS.instagram_reels,
        viralRule: VIRAL_ENGAGEMENT_THRESHOLDS.instagram_reels.ruleText,
        queries: uniqueNonEmpty([
          `site:instagram.com/reel "${enCore}" tutorial OR demo`,
          `site:instagram.com/reel "${enCore}" routine OR "before and after"`,
          `instagram reels viral "${enCore}" how to use`
        ], 3)
      },
      facebook_reels: {
        platform: 'facebook_reels',
        label: PLATFORM_LABELS.facebook_reels,
        viralRule: VIRAL_ENGAGEMENT_THRESHOLDS.facebook_reels.ruleText,
        queries: uniqueNonEmpty([
          `site:facebook.com/reel "${primaryPhrase}" review OR hướng dẫn`,
          `site:facebook.com/reel "${coreTerm}" ${painPhrase || 'trải nghiệm'}`,
          `facebook reels viral "${secondaryPhrase}" review thật`
        ], 3)
      }
    }
  };
}

export function normalizePlatformId(raw, url = '') {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'tiktok' || s === 'tiktok_vn') return 'tiktok_vn';
  if (s === 'douyin' || s === 'dy') return 'douyin';
  if (s === 'instagram' || s === 'ig' || s === 'ig_reels' || s === 'instagram_reels') return 'instagram_reels';
  if (s === 'facebook' || s === 'fb' || s === 'fb_reels' || s === 'facebook_reels') return 'facebook_reels';
  if (s === 'youtube' || s === 'yt' || s === 'yt_shorts' || s === 'youtube_shorts' || s === 'shorts') return 'youtube_shorts';
  if (s === 'threads' || s === 'thread') return 'threads';
  const u = String(url || '').toLowerCase();
  if (u.includes('douyin.com') || u.includes('iesdouyin')) return 'douyin';
  if (u.includes('instagram.com')) return 'instagram_reels';
  if (u.includes('facebook.com') || u.includes('fb.watch')) return 'facebook_reels';
  if (u.includes('youtube.com') || u.includes('youtu.be')) return 'youtube_shorts';
  if (u.includes('threads.net') || u.includes('threads.com')) return 'threads';
  return 'tiktok_vn';
}

/**
 * Scores a discovered product-specific viral clip using strict Viral Engagement Gate
 * + lexical/semantic relevance to the target product. Never inflates unverified metrics.
 */
export function scoreProductViralClip(rawClip = {}, productInfo = {}) {
  const sourceUrl = String(rawClip.source_url || rawClip.sourceUrl || rawClip.url || '').trim();
  const platform = normalizePlatformId(rawClip.platform, sourceUrl);
  const title = String(rawClip.title || '').trim().slice(0, 220);
  const hookPattern = String(rawClip.hook_pattern || rawClip.hookPattern || '').trim().slice(0, 220);
  const combinedText = `${title} ${hookPattern} ${rawClip.caption || ''} ${rawClip.fit_reason || ''}`;

  const ev = evaluateViralEngagement(
    {
      platform,
      likes: rawClip.likes ?? rawClip.like,
      views: rawClip.views ?? rawClip.play_count,
      comments: rawClip.comments ?? rawClip.comment_count,
      shares: rawClip.shares ?? rawClip.share_count,
      ctr: rawClip.ctr
    },
    platform
  );

  const hasAnyMetric = ev.likes > 0 || ev.views > 0 || ev.comments > 0 || ev.shares > 0;
  let viralTier = ev.tier;
  let evidenceStatus = String(rawClip.evidence_status || rawClip.evidenceStatus || '').trim();
  if (!['verified_live_crawl', 'research_cited', 'unverified_metrics'].includes(evidenceStatus)) {
    evidenceStatus = ev.pass ? 'research_cited' : (hasAnyMetric ? 'research_cited' : 'unverified_metrics');
  }
  if (!ev.pass && !hasAnyMetric) {
    viralTier = 'unverified_metrics';
    evidenceStatus = 'unverified_metrics';
  }

  const productTokens = new Set([
    ...cleanTokens(productInfo.name || productInfo.productName),
    ...cleanTokens(productInfo.category),
    ...cleanTokens(productInfo.englishName || productInfo.englishKeyword),
    ...cleanTokens(productInfo.chineseKeyword),
    ...(Array.isArray(productInfo.keywords) ? productInfo.keywords.flatMap(cleanTokens) : []),
    ...(Array.isArray(productInfo.pains) ? productInfo.pains.flatMap(cleanTokens) : [])
  ]);

  const clipTokens = cleanTokens(combinedText);
  let matchHits = 0;
  for (const tok of new Set(clipTokens)) {
    if (productTokens.has(tok)) matchHits += 1;
  }

  const relevanceScore = productTokens.size > 0
    ? Math.min(58, 22 + Math.round((matchHits / Math.min(6, Math.max(2, productTokens.size))) * 36))
    : 35;
  const powerScore = ev.pass ? engagementPowerScore(ev) : 0;
  const durationS = Math.max(5, Math.min(180, Number(rawClip.duration_s ?? rawClip.durationS ?? rawClip.duration ?? 20) || 20));
  const durationBonus = durationS <= 35 ? 10 : durationS <= 60 ? 6 : 2;
  const fitScore = Math.max(10, Math.min(99, relevanceScore + powerScore + durationBonus));

  const autoAngle = classifyClipAngle(combinedText);
  const angleId = /^A(?:[1-9]|1[0-8])$/u.test(String(rawClip.angle_id || rawClip.angleId || '').trim())
    ? String(rawClip.angle_id || rawClip.angleId).trim()
    : autoAngle.id;

  const fitReason = String(rawClip.fit_reason || rawClip.fitReason || '').trim()
    || (ev.pass
      ? `Đạt ${ev.tierLabel} (${ev.engagementProof}) · Khớp góc ${angleId} (${autoAngle.label}) · Thời lượng ${Math.round(durationS)}s phù hợp nhân bản 1-1 cho ${productInfo.name || 'sản phẩm'}.`
      : hasAnyMetric
        ? `Chưa đạt ngưỡng Viral Gate (${ev.engagementProof} < ${ev.threshold.ruleText}) — chỉ giữ làm tham khảo, KHÔNG khuyên clone trực tiếp.`
        : `Tìm thấy qua deep research nhưng nền tảng chưa trả số liệu like/view công khai — cần agent xác minh tương tác trước khi clone.`);

  return {
    platform,
    platformLabel: PLATFORM_LABELS[platform] || platform,
    sourceUrl,
    title: title || `Clip ${PLATFORM_LABELS[platform] || platform}`,
    creatorHandle: String(rawClip.creator_handle || rawClip.creatorHandle || '').trim().slice(0, 100),
    thumbUrl: String(rawClip.thumb_url || rawClip.thumbUrl || '').trim().slice(0, 2048),
    durationS,
    views: ev.views,
    likes: ev.likes,
    comments: ev.comments,
    shares: ev.shares,
    viralPass: ev.pass,
    viralTier,
    viralTierLabel: ev.pass
      ? ev.tierLabel
      : viralTier === 'unverified_metrics'
        ? '⚠️ Chưa xác minh số liệu'
        : '⛔ Dưới ngưỡng Viral',
    engagementProof: ev.engagementProof,
    angleId,
    angleLabel: autoAngle.label,
    hookPattern: hookPattern || title.slice(0, 120),
    fitScore,
    fitReason,
    evidenceStatus
  };
}

export const VARIATION_AXES = Object.freeze([
  Object.freeze({
    axis: 'hook_interrupt',
    codePrefix: 'V1',
    label: 'Đổi Hook 3s Sốc Thị Giác',
    angleId: 'A2',
    angleLabel: 'Mở đầu sốc – ngược đời',
    visualStyleId: 'tpl-result-first',
    voiceDefault: 'Thục Đoan',
    durationFactor: 0.9,
    sceneDiffSummary: 'Giữ nguyên cấu trúc chứng minh thắng của clip gốc; thay 3 giây đầu bằng hook ngược đời / cận cảnh dừng ngón tay và nhịp cắt chặt hơn.',
    hookTemplate: (product) => `Đừng dùng ${product} theo cách cũ nữa — đổi đúng 1 thao tác này thấy khác ngay trong 3 giây đầu!`,
    ctaTemplate: (product) => `Thử đúng cách với ${product} hôm nay — bấm giỏ hàng bên dưới xem chi tiết.`
  }),
  Object.freeze({
    axis: 'angle_swap',
    codePrefix: 'V2',
    label: 'Xoay Góc Nỗi Đau → Giải Pháp S0',
    angleId: 'A1',
    angleLabel: 'Nỗi đau – vấn đề',
    visualStyleId: 'tpl-before-after-compare',
    voiceDefault: 'Hải Đăng',
    durationFactor: 1.0,
    sceneDiffSummary: 'Mở thẳng vào nỗi đau phổ biến của khách hàng ở Shot 1 (so sánh cách cũ bất tiện), rồi trượt mượt sang demo thật S0 với góc cầm công thái học đã khóa.',
    hookTemplate: (product) => `Ai hay gặp cảnh bất tiện mỗi ngày thì nhìn kỹ cách ${product} xử lý gọn trong 1 lượt:`,
    ctaTemplate: (product) => `Đổi sang ${product} chuẩn S0 — chốt ngay ở link giỏ hàng để nhận ưu đãi hôm nay.`
  }),
  Object.freeze({
    axis: 'setting_mood',
    codePrefix: 'V3',
    label: 'Bối Cảnh Editorial / ASMR Cận Cảnh',
    angleId: 'A9',
    angleLabel: 'Demo – cận cảnh – ASMR',
    visualStyleId: 'tpl-product-demo-3d',
    voiceDefault: 'Ngọc Huyền',
    durationFactor: 0.85,
    sceneDiffSummary: 'Nâng cấp ánh sáng editorial nắng sớm / studio tối giản, phóng đại cận cảnh kết cấu & âm thanh ASMR thật của sản phẩm, giảm lời đọc để thị giác dẫn dắt.',
    hookTemplate: (product) => `Nghe âm thanh & nhìn cận cảnh kết cấu thật của ${product} — không chỉnh màu, không cắt ghép.`,
    ctaTemplate: (product) => `Trải nghiệm cảm giác thật từ ${product} — bấm xem mẫu chính hãng ngay bên dưới.`
  }),
  Object.freeze({
    axis: 'voice_pacing',
    codePrefix: 'V4',
    label: 'Kể Chuyện Đồng Cảm · Giọng TVC Đối Lập',
    angleId: 'A12',
    angleLabel: 'Câu chuyện – nhân vật – đồng cảm',
    visualStyleId: 'tpl-ugc-story-broll',
    voiceDefault: 'Minh Khang',
    durationFactor: 1.0,
    sceneDiffSummary: 'Giữ mạch cảnh thắng nhưng đổi giọng kể chuyện góc nhìn thứ nhất (UGC thật + giọng Nam TVC trầm ấm) tạo độ tin cậy cao cho nhóm khách khó tính.',
    hookTemplate: (product) => `Thú thật lúc đầu mình cũng nghĩ ${product} nào chẳng giống nhau — cho tới khi cầm thử bản thật này...`,
    ctaTemplate: (product) => `Mình để đúng bản ${product} đang dùng ở giỏ hàng góc trái cho bạn tham khảo.`
  }),
  Object.freeze({
    axis: 'offer_cta',
    codePrefix: 'V5',
    label: 'Tối Ưu 5s Cuối · Giá Trị & Chốt Đơn',
    angleId: 'A6',
    angleLabel: 'Giá – ưu đãi – offer',
    visualStyleId: 'tpl-price-value-stack',
    voiceDefault: 'Hải Đăng',
    durationFactor: 0.8,
    sceneDiffSummary: 'Nén phần demo xuống 12s tinh gọn, dành 6s cuối cho thẻ thông số thật + hộp thật S0 + CTA bấm check giỏ hàng (KHÔNG để giá cứng trên CTA).',
    hookTemplate: (product) => `Đổi đúng một món nhỏ mỗi ngày để nâng cấp hẳn trải nghiệm với ${product} chính hãng:`,
    ctaTemplate: (product) => `Bản chính hãng ${product} đã sẵn ở giỏ hàng bên dưới — bấm check giỏ hàng ngay nhé!`
  }),
  Object.freeze({
    axis: 'style_preset',
    codePrefix: 'V6',
    label: 'Bản Nhịp Nhanh ≤15s · Explainer Motion',
    angleId: 'A14',
    angleLabel: 'Tiện lợi – nhanh – tức thì',
    visualStyleId: 'tpl-beat-cut-15s',
    voiceDefault: 'Khánh Vy',
    durationFactor: 0.55,
    sceneDiffSummary: 'Rút gọn toàn bộ winner thành bản cắt nhanh ≤15s (nhóm win index cao nhất trên Radar VN) kết hợp callout 3 bước sắc nét kiểu editorial motion.',
    hookTemplate: (product) => `15 giây hiểu trọn lý do ${product} đang được nhắc liên tục: Bước 1 → Bước 2 → Xong!`,
    ctaTemplate: (product) => `Gọn, dễ dùng mỗi ngày — bấm giỏ hàng thử ngay ${product}.`
  })
]);

export function estimateVariantCostUsd(videoModelId = 'muse-video-2-ext', durationS = 20, keyframeCount = 4, imageModelId = DEFAULT_IMAGE_MODEL_ID) {
  const rate = VIDEO_MODEL_RATES_USD_PER_SEC[videoModelId] ?? VIDEO_MODEL_RATES_USD_PER_SEC['muse-video-2-ext'];
  const imgRate = IMAGE_MODEL_RATES_USD[imageModelId] ?? KEYFRAME_UNIT_USD;
  const dur = Math.max(5, Math.min(60, Number(durationS) || 20));
  const kf = Math.max(1, Math.min(8, Number(keyframeCount) || 4));
  const videoUsd = dur * rate;
  const keyframeUsd = kf * imgRate;
  return {
    imageModelId,
    imageUnitUsd: imgRate,
    videoModelId,
    ratePerSec: rate,
    durationS: dur,
    keyframeCount: kf,
    keyframeUsd: Number(keyframeUsd.toFixed(3)),
    videoUsd: Number(videoUsd.toFixed(3)),
    totalUsd: Number((videoUsd + keyframeUsd).toFixed(3))
  };
}

/**
 * Generates 3-6 genuinely diverse variant blueprints from a completed winner clone run,
 * enforcing product truth (S0 + usageErgonomics) and active approved Taste Rules.
 */
export function buildWinnerVariantBlueprints({
  parentRun,
  productInfo = {},
  tasteRules = DEFAULT_OPUS_TASTE_RULES,
  count = 4,
  axes = null,
  videoModelId = 'muse-video-2-ext',
  voicePreset = null,
  orchestrationMode = 'mcp_neo_high'
}) {
  const plan = resolveOrchestrationPlan(orchestrationMode);
  const safeCount = Math.max(2, Math.min(6, Number(count) || 4));
  const productName = String(productInfo.name || parentRun?.productName || parentRun?.product_name || 'Sản phẩm dự án').trim();
  const baseDur = Math.max(10, Math.min(60, Number(parentRun?.sourceDurationS ?? parentRun?.source_duration_s ?? 24) || 24));
  const ergonomics = String(productInfo.usageErgonomics || productInfo.ergonomics || '').trim()
    || 'Giữ đúng tư thế cầm & hướng tiếp xúc chuẩn theo ảnh nguồn S0 và nghiên cứu cách dùng sản phẩm.';

  const approvedRules = (Array.isArray(tasteRules) ? tasteRules : DEFAULT_OPUS_TASTE_RULES)
    .filter((r) => r && r.status === 'approved');
  const tasteVersion = approvedRules.reduce((maxV, r) => Math.max(maxV, Number(r.version || 1)), 1);

  const parentNodes = Array.isArray(parentRun?.nodes) ? parentRun.nodes : [];
  const analyzeNode = parentNodes.find((n) => n.key === 'analyze') || null;
  const keyframesNode = parentNodes.find((n) => n.key === 'keyframes') || null;
  const parentScenes = Array.isArray(analyzeNode?.scenes) ? analyzeNode.scenes : [];
  const parentThumbs = Array.isArray(keyframesNode?.thumbs) ? keyframesNode.thumbs : [];

  const chosenAxes = Array.isArray(axes) && axes.length
    ? VARIATION_AXES.filter((a) => axes.includes(a.axis)).slice(0, safeCount)
    : VARIATION_AXES.slice(0, safeCount);
  const activeAxes = chosenAxes.length ? chosenAxes : VARIATION_AXES.slice(0, safeCount);

  return activeAxes.map((ax, idx) => {
    const code = `V${idx + 1}`;
    const targetDurationS = ax.axis === 'style_preset'
      ? 15
      : Math.max(12, Math.min(45, Math.round(baseDur * ax.durationFactor)));
    const kfCount = Math.max(3, Math.min(5, parentScenes.length || 4));
    const cost = estimateVariantCostUsd(videoModelId, targetDurationS, kfCount);
    const chosenVoice = (idx === 0 && voicePreset) ? voicePreset : ax.voiceDefault;

    const sceneDiffs = [
      {
        scene: 1,
        timeRange: '0.0–3.0s',
        change: `[${ax.label}] ${ax.hookTemplate(productName)}`,
        lock: `S0 Lock + ${ergonomics}`
      },
      {
        scene: 2,
        timeRange: `3.0–${Math.round(targetDurationS * 0.65)}s`,
        change: ax.sceneDiffSummary,
        lock: 'Đồng bộ nhân vật (khuôn mặt/tóc/outfit) + 1x real-time + 0 jump-cut'
      },
      {
        scene: 3,
        timeRange: `${Math.round(targetDurationS * 0.65)}–${targetDurationS}s`,
        change: ax.ctaTemplate(productName),
        lock: 'Typography ≥48px · Deep-coral karaoke · Rule-4b-safe · TT 06 safe'
      }
    ];

    const tasteNotes = [
      `Áp Taste Profile v${tasteVersion} (${approvedRules.length} rule đã duyệt độc lập — không tự duyệt)`,
      `Đạo diễn: ${plan.creativeDirector.name} · Cố vấn Taste: ${plan.tasteAdvisor.name}`,
      `Khóa S0 & công thái học: ${ergonomics.slice(0, 120)}`,
      `Ước tính chi phí: $${cost.totalUsd.toFixed(2)} (${videoModelId} · ${targetDurationS}s + ${kfCount} keyframe)`
    ];

    // Pre-flight heuristic readiness score (explicitly NOT a self-approved CD gate score)
    const preflightTasteScore = Math.min(96, 84 + Math.min(8, approvedRules.length * 2) + (parentThumbs.length > 0 ? 3 : 0));

    return {
      variantCode: code,
      variationAxis: ax.axis,
      variationAxisLabel: ax.label,
      title: `${code} · ${ax.label} — ${productName}`,
      angleId: ax.angleId,
      angleLabel: ax.angleLabel,
      hookText: ax.hookTemplate(productName),
      ctaText: ax.ctaTemplate(productName),
      sceneDiffs,
      visualStyleId: ax.visualStyleId,
      voicePreset: chosenVoice,
      videoModelId,
      targetDurationS,
      estUsd: cost.totalUsd,
      costBreakdown: cost,
      demoThumbUrl: parentThumbs[idx % Math.max(1, parentThumbs.length)] || parentRun?.sourceThumbUrl || parentRun?.productThumbUrl || '',
      demoVideoUrl: '',
      demoStatus: 'blueprint_ready',
      tasteProfileVersion: tasteVersion,
      tasteScore: preflightTasteScore,
      tasteScoreLabel: 'pre_flight_rubric_estimate',
      tasteNotes,
      orchestrationMode: plan.mode,
      directorModel: plan.creativeDirector.name,
      advisorModel: plan.tasteAdvisor.name
    };
  });
}

/**
 * Prepares a deterministic multi-select batch production plan for 1, 2, or N checked variants.
 */
export function buildBatchProductionPlan({
  variants = [],
  parentRun,
  orchestrationMode = 'mcp_neo_high',
  env = {}
}) {
  const list = Array.isArray(variants) ? variants.filter(Boolean) : [];
  if (!list.length) {
    throw new Error('Cần chọn ít nhất 1 biến thể để sản xuất hàng loạt.');
  }
  const plan = resolveOrchestrationPlan(orchestrationMode, env);
  const totalEstUsd = Number(list.reduce((sum, v) => sum + (Number(v.est_usd ?? v.estUsd ?? 0) || 0), 0).toFixed(3));
  const items = list.map((v, i) => {
    const code = v.variant_code || v.variantCode || `V${i + 1}`;
    const angleId = v.angle_id || v.angleId || 'A9';
    const videoModelId = v.video_model_id || v.videoModelId || 'muse-video-2-ext';
    const dur = Number(v.target_duration_s ?? v.targetDurationS ?? 20) || 20;
    return {
      variantId: v.id,
      variantCode: code,
      variationAxis: v.variation_axis || v.variationAxis,
      title: v.title,
      angleId,
      hookText: v.hook_text || v.hookText,
      voicePreset: v.voice_preset || v.voicePreset || 'Thục Đoan',
      visualStyleId: v.visual_style_id || v.visualStyleId || 'tpl-product-demo-3d',
      videoModelId,
      targetDurationS: dur,
      estUsd: Number(v.est_usd ?? v.estUsd ?? 0) || 0,
      dispatchBrief: plan.mode === 'mcp_neo_high'
        ? `[MCP · CD Neo High + Taste Opus 5.5 v${v.taste_profile_version || v.tasteProfileVersion || 1}] Triển khai biến thể ${code} (${angleId}) từ winner ${parentRun?.id || ''}: giữ khóa S0 & công thái học, dựng keyframe + video ${videoModelId} (${dur}s) + HyperFrames + VieNeu-TTS (${v.voice_preset || v.voicePreset || 'Thục Đoan'}) → qua Blind CD Gate ≥40/50.`
        : `[Cloud · CD Opus 5.5 → Sub-Agents] Opus 5.5 chốt kịch bản biến thể ${code} (${angleId}) từ winner ${parentRun?.id || ''}, giao Cloud Prompt/Copy Sub-Agent viết Mega/Negative JSON + Cloud Media Worker render ${videoModelId} (${dur}s) theo Taste Profile v${v.taste_profile_version || v.tasteProfileVersion || 1}.`
    };
  });

  return {
    orchestration: plan,
    selectedCount: items.length,
    totalEstUsd,
    formattedTotalEstUsd: `$${totalEstUsd.toFixed(2)}`,
    items,
    summaryLabel: `${items.length} biến thể · Ước tính $${totalEstUsd.toFixed(2)} · ${plan.shortLabel}`
  };
}

export { formatCompactMetric };
