/**
 * Plug-and-Play Radar UGC Concept Templates & Deterministic Blueprint Compiler ($0.00).
 *
 * 100% product-agnostic pure module:
 *  - Zero hardcoded brand/SKU strings inside template definitions.
 *  - Grounded in mined 5-platform Radar Angle benchmarks (TikTok VN, Douyin, IG Reels, FB Reels, YT Shorts)
 *    covering Top Win Index angles (A8, A5, A15, A12, A7, A9, A4) and closing VN Radar GAPs (A10, A13, A16, A17).
 *  - Default plug-and-play host profile: Minh An (CHAR_MINH_AN_C1 v1.1 Hyper-Real, swap-only {outfit, product_s0, bg_accent_10pct}).
 *  - Enforces 4 hard compilation gates (clean tokens & cross-industry leak guard, S0 geometry/contact & clean Cam A,
 *    compliance/TT 06 & no-hardcoded-price guard, VO syllable pacing & Cam B uniqueness / BOM cap).
 *  - Strictly produces Blueprint / Dry-Run ($0.00) artifacts — never calls paid media APIs or claims rendered MP4 output.
 */

export const UGC_TEMPLATE_SCHEMA_VERSION = 'ugc-radar-templates/1.0.0';

export const VALID_UGC_CATEGORIES = Object.freeze([
  { key: 'body_care', label: 'Chăm sóc cơ thể (Body Care)' },
  { key: 'kitchenware', label: 'Đồ bếp & Gia dụng (Kitchenware)' },
  { key: 'home_gadget', label: 'Thiết bị cá nhân & Gia đình (Gadget)' },
  { key: 'beauty_skincare', label: 'Chăm sóc da & Làm đẹp (Beauty)' },
  { key: 'fashion_lifestyle', label: 'Thời trang & Đời sống (Lifestyle)' },
  { key: 'general_consumer', label: 'Hàng tiêu dùng phổ thông (General)' }
]);

export const VALID_CONTACT_FACE_MODES = Object.freeze([
  {
    key: 'single_sided_down',
    label: '1 mặt tác dụng úp xuống (lưng phẳng quay lên)',
    physicsRule: 'Active working surface faces DOWN onto test prop/skin at 35-45 deg camera angle; 100% smooth solid opposite back faces UP toward camera; strictly single-sided geometry, ZERO back-face mutation.'
  },
  {
    key: 'interior_up',
    label: 'Lòng trong hướng lên (nồi, chảo, khay, hộp)',
    physicsRule: 'Working interior basin/cooking surface faces UP at 35-45 deg three-quarter angle; exterior base rests stably on counter/stove with true gravity contact shadow.'
  },
  {
    key: 'curved_wrap_neck',
    label: 'Ôm cong cơ thể / cổ / vai (thiết bị đeo)',
    physicsRule: 'Ergonomic U-shaped or contoured pad wraps naturally around user neck/body curve with accurate real-world weight/size proportions; zero floating gaps or distorted straps.'
  },
  {
    key: 'front_nozzle_out',
    label: 'Đầu vòi / xịt / đầu nhấn hướng ra trước',
    physicsRule: 'Dispensing nozzle/emitter points cleanly toward target area at natural wrist angle; packaging label faces 3/4 toward lens with crisp legible original print.'
  },
  {
    key: 'upright_360',
    label: 'Đặt đứng nguyên khối 360 độ',
    physicsRule: 'Product stands upright on solid natural surface with grounded contact shadow and accurate measured height-to-width silhouette matching S0.'
  },
  {
    key: 'flat_surface_contact',
    label: 'Tiếp xúc phẳng trên mặt bàn / sàn',
    physicsRule: 'Flat working contact face glides smoothly flush along horizontal surface; rigid straight frame/handle never bends or warps.'
  }
]);

export const UGC_PRODUCT_SLOT_SCHEMA = Object.freeze([
  { key: 'product_name', label: '1. Tên sản phẩm (chuẩn bao bì S0)', required: true, placeholder: 'VD: Tên thương hiệu · Tên dòng sản phẩm' },
  { key: 'category_key', label: '2. Ngành hàng', required: true, type: 'select', options: VALID_UGC_CATEGORIES.map((c) => c.key) },
  { key: 'core_benefit', label: '3. Lợi ích cốt lõi (phi y khoa)', required: true, placeholder: 'VD: làm sạch êm dịu / chiên ít dầu dễ rửa / thư giãn cổ gáy nhẹ nhàng' },
  { key: 'key_spec_fact', label: '4. Thông số đo thật từ S0', required: true, placeholder: 'VD: kích thước cm, trọng lượng g, chất liệu, cấu tạo thực tế' },
  { key: 's0_ref_anchor', label: '5. Neo ảnh gốc S0 & tỷ lệ kích thước', required: true, placeholder: 'VD: S0_01..04 + tỷ lệ chiều dài/đường kính chuẩn S0' },
  { key: 'contact_face_mode', label: '6. Mặt tiếp xúc vật lý khi quay', required: true, type: 'select', options: VALID_CONTACT_FACE_MODES.map((m) => m.key) },
  { key: 'proof_test_prop', label: '7. Đạo cụ test vật lý trực quan 0–3s', required: true, placeholder: 'VD: bề mặt nhạy cảm, trứng ốp la, cân tiểu ly, nước sạch...' },
  { key: 'competitor_contrast', label: '8. Đồ cũ / lựa chọn thay thế để so sánh', required: true, placeholder: 'VD: đồ nhựa rẻ nhanh hỏng / chảo phủ cũ bong tróc / mẫu cũ cồng kềnh' },
  { key: 'honest_limitation', label: '9. 1 điểm hạn chế nói thẳng (chống tâng bốc)', required: true, placeholder: 'VD: kích thước nguyên khối không gấp gọn / cần vệ sinh đúng cách sau khi dùng' },
  { key: 'forbidden_claims', label: '10. Từ cấm pháp lý & đặc thù sản phẩm', required: true, placeholder: 'VD: trị bệnh, diệt khuẩn 99%, vĩnh viễn, tính năng không có trên S0' }
]);

export const DEFAULT_UGC_HOST_PACK = Object.freeze({
  character_id: 'char_minh_an_c1',
  version: '1.1.0',
  name: 'Minh An',
  self_pronoun: 'An',
  voice_engine: 'multix gemini generate-speech (gemini-3.8-flash-tts · Aoede)',
  lip_sync_engine: 'monid/heygen/heygen-avatar-6-i2v (heygen-avatar-6-turbo · 1080p)',
  swap_only_vars: Object.freeze(['outfit_swap', 'product_s0_props', 'bg_accent_10pct']),
  cam_a_hard_rule: 'ZERO motion graphics on Cam A human host; 2 empty hands resting naturally on desk; centered subtitles ONLY (cx=540, box_w<=720); natural Duchenne eye-smile, irregular 2.8-4.2s blink, brief 0.6s desk product glance.'
});

export const GLOBAL_BANNED_PHRASES = Object.freeze([
  'siêu phẩm đột phá',
  'công nghệ đột phá',
  'mang lại trải nghiệm tuyệt vời',
  'ưu điểm vượt trội',
  'nhanh tay sở hữu ngay hôm nay',
  'chữa khỏi',
  'điều trị dứt điểm',
  'đặc trị',
  'trị mụn',
  'viêm nang lông',
  'diệt khuẩn 99%',
  'diệt 99,9% vi khuẩn',
  'bác sĩ khuyên dùng',
  'thải độc cơ thể',
  'chữa thoát vị',
  'thoái hóa đốt sống',
  'vĩnh viễn không dính',
  'miễn nhiễm trầy'
]);

export const CROSS_INDUSTRY_LEAK_GUARDS = Object.freeze({
  body_care: Object.freeze(['chảo chống dính', 'ốp la', 'bếp từ', 'cổng type-c', 'đốt sống cổ']),
  kitchenware: Object.freeze(['chà lưng', 'mụn lưng', 'quả đào chín', 'lông cọ', 'dây đay', 'đốt sống cổ', 'da nhạy cảm']),
  home_gadget: Object.freeze(['chà lưng', 'bọt xà phòng', 'quả đào chín', 'chảo chống dính', 'ốp la', 'vòng cổ trắng 4 mm']),
  beauty_skincare: Object.freeze(['chảo chống dính', 'ốp la', 'bếp từ', 'cổng type-c', 'đốt sống cổ']),
  fashion_lifestyle: Object.freeze(['chảo chống dính', 'bọt xà phòng', 'đốt sống cổ', 'lông cọ']),
  general_consumer: Object.freeze([])
});

const CATEGORY_SET = new Set(VALID_UGC_CATEGORIES.map((c) => c.key));
const CONTACT_MAP = new Map(VALID_CONTACT_FACE_MODES.map((m) => [m.key, m]));
const UNRESOLVED_TOKEN_RE = /\{\{[^{}]+\}\}/gu;
const PRICE_RE = /(?:\b\d{2,3}[.,]\d{3}\s?(?:đ|d|vnd)\b|\b\d{1,4}\s?(?:k|đ|vnd)\b|\bgiảm\s*\d+%)/giu;

export const UGC_RADAR_TEMPLATES = Object.freeze([
  {
    id: 'UGC-T01',
    slug: 'honest-anti-hype-review-7ch',
    name: 'Review Chân Thật Chống Tâng Bốc (7 Chương · Minh An)',
    short_name: 'Review Thật 7 Chương',
    funnel_bucket: 'conversion',
    funnel_label: 'Chuyển đổi & Tin cậy cao',
    radar_angles: ['A4', 'A8', 'A5'],
    primary_angle: 'A4',
    radar_proof: [
      { platform: 'tiktok_vn', ref: '@erickmademebuyit', metric: '2.17M views · 20.5K likes · A8', note: 'Cảnh báo chân thật đánh trúng tâm lý chọn đồ dùng hằng ngày' },
      { platform: 'douyin', ref: '@夫妻测评', metric: '4.39K likes · 136s · Fit 87', note: 'Review dài nói thẳng ưu nhược điểm giúp khách quyết định mua' },
      { platform: 'internal_proven', ref: '7-Chapter High-Trust Review Format', metric: 'CD Gate ≥ 48/50 · Rule #22B Verified', note: 'Chuẩn review chân thật tách bạch Cam A sạch & Cam B Motion Graphic' }
    ],
    duration_range_s: [90, 135],
    default_duration_s: 120,
    aspect_ratio: '9:16',
    cam_split: 'Cam A (Host Minh An 2 clip sạch 100%) + 4-5 clip Cam B (Test vật lý + So sánh + Mẹo 10s có Motion Graphic) + 2 Thẻ S0 1.00x ($0)',
    cam_b_motion_graphic: 'Thẻ editorial S0 1.00x nét căng + thước đo kích thước thật + đường dẫn mũi tên chi tiết + thanh tiến độ Mẹo 10 giây (Cam A giữ sạch 100%).',
    estimated_bom_usd: { full_ai_low: 4.5, full_ai_high: 5.6, hybrid_real_cam_a: 0.55 },
    hook_template_vi: 'Nói thiệt luôn á, {{product_name}} này hổng hợp ai thích {{opposite_habit}} đâu nha — coi hết clip rồi hãy quyết.',
    default_optional_slots: {
      opposite_habit: 'mua đồ rẻ xài tạm vài bữa rồi bỏ',
      care_tip_10s: 'làm sạch nhẹ và để nơi khô thoáng ngay sau khi dùng',
      context_setting: 'góc bàn đá sáng tự nhiên trong nhà'
    },
    beats: [
      {
        beat_id: 'S1', time_range_s: [0, 10], duration_s: 10, camera_role: 'cam_a_host', emotion_preset: 'hook_candid',
        visual_tag: 'host_candid_anti_hype_hook', proof_topic: 'anti_hype_positioning', motion_graphic: null,
        vo_template_vi: 'Nói thiệt luôn á, {{product_name}} này hổng hợp ai thích {{opposite_habit}} đâu nha — coi hết clip rồi hãy quyết.',
        shot_direction: 'Cam A eye-level chest-up, host ngồi bàn đá 2 tay trống tự nhiên, sản phẩm {{product_name}} đứng cố định bên cạnh đúng tỷ lệ S0, cười Duchenne nhẹ + rướn 2cm.'
      },
      {
        beat_id: 'S2', time_range_s: [10, 26], duration_s: 16, camera_role: 'cam_b_ai_video', emotion_preset: 'demo_excited',
        visual_tag: 'macro_proof_test_single_pass', proof_topic: 'primary_tactile_test',
        motion_graphic: { type: 'leader_line_callout', label: 'TEST THẬT · {{proof_test_prop}}' },
        vo_template_vi: 'Để khỏi nói suông, An đem {{product_name}} thử thẳng với {{proof_test_prop}} ngay trước mắt nè — nhìn là thấy rõ cảm giác {{core_benefit}} luôn hen.',
        shot_direction: 'Cam B macro 35-45 deg trên {{context_setting}}, chạy phép thử trực tiếp với {{proof_test_prop}} đúng chuẩn vật lý {{contact_face_mode}}.'
      },
      {
        beat_id: 'S3', time_range_s: [26, 46], duration_s: 20, camera_role: 'cam_b_s0_card', emotion_preset: 'demo_excited',
        visual_tag: 's0_editorial_card_specs_1x', proof_topic: 'measured_s0_specs',
        motion_graphic: { type: 'caliper_and_spec_cards', label: 'THÔNG SỐ THẬT S0 · {{key_spec_fact}}' },
        vo_template_vi: 'Cầm lên coi kỹ thông số thật luôn nha: {{key_spec_fact}}. Hoàn thiện bên ngoài gọn gàng, cầm chắc tay lắm luôn á.',
        shot_direction: 'Đặt ảnh thật S0 ({{s0_ref_anchor}}) vào thẻ editorial sáng sạch tỷ lệ 1.00x (CẤM zoom > 1.20x), chạy diễn hoạt mũi tên & thẻ thông số đếm số.'
      },
      {
        beat_id: 'S4', time_range_s: [46, 68], duration_s: 22, camera_role: 'cam_b_ai_video', emotion_preset: 'warm_story',
        visual_tag: 'side_by_side_compare_real', proof_topic: 'us_vs_them_compare',
        motion_graphic: { type: 'split_compare_badges', label: '× {{competitor_contrast}} vs ✓ {{product_name}}' },
        vo_template_vi: 'Đặt kế bên {{competitor_contrast}} là thấy khác liền: cái cũ dễ bất tiện, còn {{product_name}} ăn tiền ở chỗ {{core_benefit}}.',
        shot_direction: 'Cam B góc trên 40 deg đặt song song {{competitor_contrast}} (trái) và {{product_name}} (phải), tay chạm test so sánh thực tế.'
      },
      {
        beat_id: 'S5', time_range_s: [68, 92], duration_s: 24, camera_role: 'cam_a_host', emotion_preset: 'anti_hype_trust',
        visual_tag: 'host_honest_downsides', proof_topic: 'honest_limitations', motion_graphic: null,
        vo_template_vi: 'Nhưng mà khoan, An nói thẳng điểm trừ trước nha: {{honest_limitation}}. Ai thấy không thành vấn đề thì mới nên chốt.',
        shot_direction: 'Cam A sạch 100% (0 Motion Graphic), host nghiêng đầu nhẹ chân thành, chậm nhịp 5% ở đoạn nêu điểm trừ, ánh mắt liếc xuống sản phẩm 0.6s rồi nhìn thẳng ống kính.'
      },
      {
        beat_id: 'S6', time_range_s: [92, 108], duration_s: 16, camera_role: 'cam_b_ai_video', emotion_preset: 'warm_story',
        visual_tag: 'care_maintenance_10s_tip', proof_topic: 'care_and_longevity',
        motion_graphic: { type: 'step_progress_bar', label: 'MẸO 10 GIÂY · BẢO QUẢN BỀN' },
        vo_template_vi: 'Xài món này có mẹo nhỏ mất tầm chục giây à: {{care_tip_10s}} là giữ đồ bền sạch lâu ơi là lâu luôn.',
        shot_direction: 'Cam B quay thao tác vệ sinh/bảo quản thực tế khớp 100% lời đọc (KHÔNG tái dùng clip trước), chạy thanh tiến độ bước 1/2 -> 2/2.'
      },
      {
        beat_id: 'S7', time_range_s: [108, 120], duration_s: 12, camera_role: 'cam_a_host', emotion_preset: 'anti_hype_trust',
        visual_tag: 'host_warm_basket_cta', proof_topic: 'soft_cta_no_price', motion_graphic: null,
        vo_template_vi: 'Ai kiếm món giúp {{core_benefit}} xài hằng ngày thì ghé giỏ hàng coi thử, hoặc chấm nhẹ bình luận An tư vấn kỹ cho nha.',
        shot_direction: 'Cam A sạch 100%, host cười ấm kết bài tự nhiên, giỏ hàng CTA không gắn giá cứng.'
      }
    ]
  },
  {
    id: 'UGC-T02',
    slug: 'warning-3s-stop-old-way',
    name: 'Cảnh Báo 3 Giây — Bỏ Ngay Cách Cũ Đi!',
    short_name: 'Cảnh Báo 3s (A8)',
    funnel_bucket: 'hook_ctr',
    funnel_label: 'Cold Traffic & CTR Đỉnh',
    radar_angles: ['A8', 'A1'],
    primary_angle: 'A8',
    radar_proof: [
      { platform: 'tiktok_vn', ref: 'Radar VN Top #1 Angle A8', metric: 'Win Index 75/100 · Median 51K likes', note: 'Nhóm angle có Win Index cao nhất toàn thị trường TikTok VN' },
      { platform: 'tiktok_vn', ref: '@erickmademebuyit', metric: '2.17M views · 20.5K likes · 10s', note: 'Cảnh báo bỏ ngay đồ cũ chuyển sang giải pháp sạch gọn' },
      { platform: 'instagram_reels', ref: '@vibhutiarora_', metric: '743.9K views · 12.3K likes · 18s', note: 'Cảnh báo lỗi nhiều người mắc — giữ chân mạnh ở 3 giây đầu' }
    ],
    duration_range_s: [22, 32],
    default_duration_s: 32,
    aspect_ratio: '9:16',
    cam_split: 'Cam A (Hook 7s + CTA 7s sạch) + 2 clip Cam B (Cận lỗi cũ + Test chuẩn S0 có Motion Graphic ×/✓)',
    cam_b_motion_graphic: 'Vòng khoanh lỗi vật liệu (×) trên đồ cũ chuyển mượt sang dấu tích vector (✓) cấu tạo thật S0 (cấm glitch/chớp).',
    estimated_bom_usd: { full_ai_low: 0.95, full_ai_high: 1.55, hybrid_real_cam_a: 0.5 },
    hook_template_vi: 'Khoan đã! Nhà bạn còn xài {{competitor_contrast}} là bỏ sớm đi, coi kỹ chỗ này nè.',
    default_optional_slots: {
      old_way_flaw: 'rất nhanh xuống cấp, bám bẩn mà dùng lại bất tiện',
      context_setting: 'ánh sáng ban ngày tự nhiên trong nhà'
    },
    beats: [
      {
        beat_id: 'S1', time_range_s: [0, 7], duration_s: 7, camera_role: 'cam_a_host', emotion_preset: 'hook_candid',
        visual_tag: 'host_warning_stop_scroll', proof_topic: 'warning_hook', motion_graphic: null,
        vo_template_vi: 'Khoan đã! Nhà bạn còn xài {{competitor_contrast}} là bỏ sớm đi, coi kỹ chỗ này nè.',
        shot_direction: 'Cam A sạch 100%, host nghiêng nhẹ người về trước biểu cảm nhắc thật lòng như nói với bạn thân, 2 tay trống tự nhiên.'
      },
      {
        beat_id: 'S2', time_range_s: [7, 15], duration_s: 8, camera_role: 'cam_b_ai_video', emotion_preset: 'warm_story',
        visual_tag: 'old_item_flaw_closeup', proof_topic: 'old_way_problem',
        motion_graphic: { type: 'vector_cross_callout', label: '× {{competitor_contrast}}' },
        vo_template_vi: 'Thứ nhất, {{competitor_contrast}} xài vài bữa là {{old_way_flaw}} liền luôn á.',
        shot_direction: 'Cam B cận cảnh {{competitor_contrast}} trong {{context_setting}}, vòng khoanh vector đỏ mảnh chỉ đúng điểm bất tiện.'
      },
      {
        beat_id: 'S3', time_range_s: [15, 25], duration_s: 10, camera_role: 'cam_b_ai_video', emotion_preset: 'demo_excited',
        visual_tag: 'hero_s0_clean_solution', proof_topic: 's0_solution_demo',
        motion_graphic: { type: 'vector_check_spec', label: '✓ {{product_name}} · {{key_spec_fact}}' },
        vo_template_vi: 'Đổi qua {{product_name}} với {{key_spec_fact}} là khác hẳn — thử nhẹ thấy rõ {{core_benefit}}.',
        shot_direction: 'Cam B góc 35-45 deg demo {{product_name}} đúng vật lý {{contact_face_mode}} cùng {{proof_test_prop}}, dấu tích vector xanh + thông số thật S0.'
      },
      {
        beat_id: 'S4', time_range_s: [25, 32], duration_s: 7, camera_role: 'cam_a_host', emotion_preset: 'anti_hype_trust',
        visual_tag: 'host_short_cta', proof_topic: 'basket_cta', motion_graphic: null,
        vo_template_vi: 'Lưu ý mỗi chỗ {{honest_limitation}} thôi, còn lại quá ổn — bấm giỏ hàng coi thử nha.',
        shot_direction: 'Cam A sạch 100%, host gật nhẹ chốt gọn không gào bán hàng, 0 giá cứng.'
      }
    ]
  },
  {
    id: 'UGC-T03',
    slug: 'us-vs-them-side-by-side',
    name: 'Đối Đầu Trực Diện — Đồ Cũ/Rẻ vs Sản Phẩm Thật',
    short_name: 'So Sánh 1-Đấu-1 (A7)',
    funnel_bucket: 'compare_proof',
    funnel_label: 'So sánh & Phá hoài nghi',
    radar_angles: ['A7', 'A9', 'A11'],
    primary_angle: 'A7',
    radar_proof: [
      { platform: 'tiktok_vn', ref: '@tavifitboss', metric: '2.56M views · 36.8K likes · 27s · A7', note: 'So sánh trực diện đồ cũ vs dụng cụ mới tạo khác biệt rõ rệt' },
      { platform: 'douyin', ref: 'Douyin #7690541018457951538', metric: '78K likes · 28s · Win 84 · A1+A7+A14', note: 'Đối chiếu lợi thế tức thì so với giải pháp phổ thông' },
      { platform: 'facebook_reels', ref: 'Wildpier Beauty', metric: 'FB Reels Fit 86 · A7', note: 'Đánh thức người dùng đang quen đồ cũ bằng tương phản thị giác' }
    ],
    duration_range_s: [28, 38],
    default_duration_s: 38,
    aspect_ratio: '9:16',
    cam_split: 'Cam B (Song song 2 món + Test 1-đấu-1 + Thẻ S0 1.00x có Split Motion Graphic) + Cam A (Host kết luận 8s sạch)',
    cam_b_motion_graphic: 'Đường kẻ đứt đoạn chia đôi dọc màn hình (× Đồ cũ vs ✓ Sản phẩm) + bảng 3 dấu tick so sánh vật lý.',
    estimated_bom_usd: { full_ai_low: 1.6, full_ai_high: 2.2, hybrid_real_cam_a: 0.95 },
    hook_template_vi: 'Nhìn ngoài y chang ha, mà đặt kế bên test thiệt mới thấy {{competitor_contrast}} thua {{product_name}} khúc nào nè.',
    default_optional_slots: { context_setting: 'mặt bàn đá travertine sáng sạch' },
    beats: [
      {
        beat_id: 'S1', time_range_s: [0, 8], duration_s: 8, camera_role: 'cam_b_ai_video', emotion_preset: 'hook_candid',
        visual_tag: 'topdown_split_intro', proof_topic: 'visual_side_by_side',
        motion_graphic: { type: 'vertical_split_divider', label: '× {{competitor_contrast}} | ✓ {{product_name}}' },
        vo_template_vi: 'Nhìn ngoài y chang ha, mà đặt kế bên test thiệt mới thấy {{competitor_contrast}} thua {{product_name}} khúc nào nè.',
        shot_direction: 'Cam B góc trên thẳng đứng trên {{context_setting}}, đặt 2 món song song trái/phải cân đối, đường kẻ đứt đoạn giữa khung.'
      },
      {
        beat_id: 'S2', time_range_s: [8, 20], duration_s: 12, camera_role: 'cam_b_ai_video', emotion_preset: 'demo_excited',
        visual_tag: 'head_to_head_prop_test', proof_topic: 'direct_tactile_showdown',
        motion_graphic: { type: 'scorecard_tick_overlay', label: 'BÀI TEST · {{proof_test_prop}}' },
        vo_template_vi: 'Thử thẳng với {{proof_test_prop}} coi nha: bên cũ lộ điểm yếu liền, còn {{product_name}} cho cảm giác {{core_benefit}} cực rõ.',
        shot_direction: 'Cam B 35-45 deg test lần lượt trên {{proof_test_prop}}, giữ đúng hướng {{contact_face_mode}} và hình học nguyên bản S0.'
      },
      {
        beat_id: 'S3', time_range_s: [20, 30], duration_s: 10, camera_role: 'cam_b_s0_card', emotion_preset: 'demo_excited',
        visual_tag: 's0_spec_checklist_1x', proof_topic: 'spec_comparison_matrix',
        motion_graphic: { type: '3_row_compare_table', label: 'SO SÁNH THÔNG SỐ S0 · {{key_spec_fact}}' },
        vo_template_vi: 'So cấu tạo thật luôn nè: {{key_spec_fact}} — nhìn vô là phân biệt được liền á.',
        shot_direction: 'Thẻ ảnh thật S0 tỷ lệ 1.00x (chống mờ) kèm bảng 3 dòng tick xanh vector vs dấu X đỏ.'
      },
      {
        beat_id: 'S4', time_range_s: [30, 38], duration_s: 8, camera_role: 'cam_a_host', emotion_preset: 'anti_hype_trust',
        visual_tag: 'host_verdict_cta', proof_topic: 'honest_verdict', motion_graphic: null,
        vo_template_vi: 'Điểm trừ nhỏ là {{honest_limitation}}, đổi lại dùng êm hơn hẳn — link giỏ hàng ở bên dưới nha.',
        shot_direction: 'Cam A sạch 100%, host nhìn thẳng ống kính kết luận công tâm, không giá cứng.'
      }
    ]
  },
  {
    id: 'UGC-T04',
    slug: 'macro-physical-proof-1-shot',
    name: 'Test Vật Lý 1 Cú Ăn Ngay (Macro Proof 0–3s)',
    short_name: 'Test Vật Lý Macro (A9)',
    funnel_bucket: 'compare_proof',
    funnel_label: 'Performance Scale & A/B Hook',
    radar_angles: ['A9', 'A1', 'A5'],
    primary_angle: 'A9',
    radar_proof: [
      { platform: 'tiktok_vn', ref: '@xksxxhn', metric: '2.65M views · 59K likes · A1/A9', note: 'Mở thẳng cận cảnh thao tác thực tế cực hút mắt ngay giây đầu' },
      { platform: 'instagram_reels', ref: '@melak.abdulmalek & @milliebeauty.official', metric: '14.5K likes & 416.8K views · 20s', note: 'Cận chất liệu thật chứng minh bằng mắt thường không cần nói nhiều' }
    ],
    duration_range_s: [24, 34],
    default_duration_s: 33,
    aspect_ratio: '9:16',
    cam_split: 'Product-First Cam B (2 clip macro + 1 thẻ S0 1.00x) + 6s Cam A kết bài sạch',
    cam_b_motion_graphic: 'Mũi tên kỹ thuật (Leader-Line) chĩa thẳng điểm tiếp xúc thật + nhãn thông số đo S0 chạy mượt.',
    estimated_bom_usd: { full_ai_low: 1.1, full_ai_high: 1.8, hybrid_real_cam_a: 0.95 },
    hook_template_vi: 'Không nói nhiều, An đem {{product_name}} test thẳng lên {{proof_test_prop}} cho mọi người tự coi tận mắt luôn!',
    default_optional_slots: { context_setting: 'bàn đá nắng tự nhiên sạch sáng' },
    beats: [
      {
        beat_id: 'S1', time_range_s: [0, 9], duration_s: 9, camera_role: 'cam_b_ai_video', emotion_preset: 'hook_candid',
        visual_tag: 'cold_start_macro_test', proof_topic: 'instant_macro_proof',
        motion_graphic: { type: 'leader_line_callout', label: 'TEST TRỰC TIẾP · {{proof_test_prop}}' },
        vo_template_vi: 'Không nói nhiều, An đem {{product_name}} test thẳng lên {{proof_test_prop}} cho mọi người tự coi tận mắt luôn!',
        shot_direction: 'Cold-start 0.0s macro 85mm sắc nét trên {{context_setting}}, chuyển động thật 1x real-time chạm {{proof_test_prop}} đúng chuẩn {{contact_face_mode}}.'
      },
      {
        beat_id: 'S2', time_range_s: [9, 19], duration_s: 10, camera_role: 'cam_b_s0_card', emotion_preset: 'demo_excited',
        visual_tag: 's0_macro_anatomy_1x', proof_topic: 's0_material_spec',
        motion_graphic: { type: 'animated_spec_counter', label: 'THÔNG SỐ THẬT · {{key_spec_fact}}' },
        vo_template_vi: 'Nhờ {{key_spec_fact}} nên dùng thiệt thấy {{core_benefit}} hơn hẳn đồ phổ thông.',
        shot_direction: 'Thẻ ảnh gốc S0 tỷ lệ 1.00x kèm leader-line chỉ chính xác cấu tạo thật S0, ZERO zoom bể hạt.'
      },
      {
        beat_id: 'S3', time_range_s: [19, 27], duration_s: 8, camera_role: 'cam_b_ai_video', emotion_preset: 'warm_story',
        visual_tag: 'real_use_action_angle', proof_topic: 'daily_ergonomics',
        motion_graphic: { type: 'subtle_benefit_pill', label: '✓ {{core_benefit}}' },
        vo_template_vi: 'Thao tác hằng ngày cực gọn, chỉ lưu ý nhẹ là {{honest_limitation}} nha.',
        shot_direction: 'Cam B góc 3/4 thấy rõ tay người dùng thật thao tác tự nhiên, ánh sáng sạch không đổ bóng đen.'
      },
      {
        beat_id: 'S4', time_range_s: [27, 33], duration_s: 6, camera_role: 'cam_a_host', emotion_preset: 'anti_hype_trust',
        visual_tag: 'host_quick_cta', proof_topic: 'basket_cta', motion_graphic: null,
        vo_template_vi: 'Ai cần món giúp {{core_benefit}} thì bấm giỏ hàng bên dưới coi thử hen.',
        shot_direction: 'Cam A sạch 100%, host cười nhẹ gật đầu chốt đơn tinh gọn.'
      }
    ]
  },
  {
    id: 'UGC-T05',
    slug: 'everything-routine-3-steps',
    name: 'Everything Routine 3 Bước Chữa Lành (Aesthetic Vlog)',
    short_name: 'Routine 3 Bước (A15)',
    funnel_bucket: 'routine_gap',
    funnel_label: 'Save/Share & Brand Affinity',
    radar_angles: ['A15', 'A16', 'A2'],
    primary_angle: 'A15',
    radar_proof: [
      { platform: 'tiktok_vn', ref: '@audreyvictoria_', metric: '8.33M views · 453.5K likes · A16', note: 'The Art of Everything Routine — thẩm mỹ gọn gàng khiến người xem bấm Save' },
      { platform: 'douyin', ref: '@特特子', metric: '111.5K likes · ER 27% · Fit 99 · A9', note: 'Vlog chữa lành lồng ghép sản phẩm cực tự nhiên' },
      { platform: 'instagram_reels', ref: '@lailaeastt & @bbyambi', metric: '61.2K likes (22s) & 824K views (60s)', note: 'Routine 3 bước đẹp mắt, tỷ lệ lưu và xem hết cực cao trên IG/TikTok' }
    ],
    duration_range_s: [34, 48],
    default_duration_s: 44,
    aspect_ratio: '9:16',
    cam_split: 'Cam A (Mở & Kết nhẹ nhàng 14s sạch) + 3 clip Cam B (Bước 01 / 02 / 03 với hairline Motion Graphic tối giản không hộp nền)',
    cam_b_motion_graphic: 'Nhãn bước tối giản không hộp nền (BƯỚC 01 / 02 / 03 + đường hairline mảnh dưới 14%) giữ trọn vibe chữa lành.',
    estimated_bom_usd: { full_ai_low: 1.9, full_ai_high: 2.85, hybrid_real_cam_a: 1.35 },
    hook_template_vi: 'Tối đi làm về mệt rũ, An chỉ cần đúng 3 bước gọn hơ này là thấy nhẹ tênh lại liền.',
    default_optional_slots: {
      routine_step_1: 'chuẩn bị nhanh không gian gọn gàng, bật đèn ấm',
      routine_step_3: 'cất gọn và để khô thoáng cho lần dùng sau',
      context_setting: 'không gian nhà ấm áp có nắng chiều dịu'
    },
    beats: [
      {
        beat_id: 'S1', time_range_s: [0, 7], duration_s: 7, camera_role: 'cam_a_host', emotion_preset: 'warm_story',
        visual_tag: 'host_calm_evening_intro', proof_topic: 'routine_hook', motion_graphic: null,
        vo_template_vi: 'Tối đi làm về mệt rũ, An chỉ cần đúng 3 bước gọn hơ này là thấy nhẹ tênh lại liền.',
        shot_direction: 'Cam A sạch 100%, ánh sáng giờ vàng ấm dịu, host thả lỏng vai mỉm cười nhẹ nhàng.'
      },
      {
        beat_id: 'S2', time_range_s: [7, 15], duration_s: 8, camera_role: 'cam_b_ai_video', emotion_preset: 'warm_story',
        visual_tag: 'routine_step_01_prep', proof_topic: 'step_1_prep',
        motion_graphic: { type: 'minimal_hairline_step', label: 'BƯỚC 01 · CHUẨN BỊ' },
        vo_template_vi: 'Bước một là {{routine_step_1}}, bày sẵn {{product_name}} ngay tầm tay.',
        shot_direction: 'Cam B cảnh rộng nhẹ chuyển cận {{context_setting}}, sản phẩm {{product_name}} nằm gọn đúng tỷ lệ S0.'
      },
      {
        beat_id: 'S3', time_range_s: [15, 28], duration_s: 13, camera_role: 'cam_b_ai_video', emotion_preset: 'demo_excited',
        visual_tag: 'routine_step_02_hero_use', proof_topic: 'step_2_hero_demo',
        motion_graphic: { type: 'minimal_hairline_step', label: 'BƯỚC 02 · {{product_name}}' },
        vo_template_vi: 'Bước hai mới là khúc đã nhất nè: dùng {{product_name}} với {{key_spec_fact}} giúp {{core_benefit}} êm ru luôn á.',
        shot_direction: 'Cam B cận cảnh mượt mà 1x real-time dùng {{product_name}} chuẩn {{contact_face_mode}}, âm thanh Foley thật dịu tai.'
      },
      {
        beat_id: 'S4', time_range_s: [28, 37], duration_s: 9, camera_role: 'cam_b_ai_video', emotion_preset: 'warm_story',
        visual_tag: 'routine_step_03_finish', proof_topic: 'step_3_aftercare',
        motion_graphic: { type: 'minimal_hairline_step', label: 'BƯỚC 03 · GIỮ BỀN' },
        vo_template_vi: 'Xong xuôi bước ba cứ {{routine_step_3}} — nhớ nhẹ {{honest_limitation}} hen.',
        shot_direction: 'Cam B cất/treo sản phẩm gọn gàng nơi sáng thoáng, không tái dùng clip bước 2.'
      },
      {
        beat_id: 'S5', time_range_s: [37, 44], duration_s: 7, camera_role: 'cam_a_host', emotion_preset: 'anti_hype_trust',
        visual_tag: 'host_save_routine_cta', proof_topic: 'save_and_basket_cta', motion_graphic: null,
        vo_template_vi: 'Lưu lại clip tối nay làm thử liền nha, link {{product_name}} ở giỏ hàng bên dưới.',
        shot_direction: 'Cam A sạch 100%, host cười ấm thả lỏng.'
      }
    ]
  },
  {
    id: 'UGC-T06',
    slug: 'comment-reply-skeptic-storytime',
    name: 'Trả Lời Bình Luận Hoài Nghi & Storytime Người Thật',
    short_name: 'Trả Lời Comment (A12)',
    funnel_bucket: 'conversion',
    funnel_label: 'Phá rào cản & Kéo bình luận',
    radar_angles: ['A12', 'A11', 'A3'],
    primary_angle: 'A12',
    radar_proof: [
      { platform: 'tiktok_vn', ref: 'Radar VN Top #1 180d Angle A12', metric: 'Win Index 56 · Median 129.8K likes', note: 'Câu chuyện đồng cảm có tỷ lệ xem & tin cậy cao nhất dài hạn' },
      { platform: 'tiktok_vn', ref: 'TikTok #7285881527451910146 & #7351366079493718018', metric: '235.6K likes & 85.9K likes', note: 'Định dạng Trả lời @... kéo tương tác và chuyển đổi tự nhiên' }
    ],
    duration_range_s: [28, 40],
    default_duration_s: 39,
    aspect_ratio: '9:16',
    cam_split: 'Cam A (Trả lời thẳng như nhắn bạn 16s sạch) + 2 clip Cam B (Thẻ comment gọn dưới 14% + Cận chứng minh thật)',
    cam_b_motion_graphic: 'Thẻ trích dẫn bình luận gọn dưới safe-zone 14% (0-4s trên Cam B) + 2 dòng xác chứng trực tiếp bằng cận cảnh thật.',
    estimated_bom_usd: { full_ai_low: 1.55, full_ai_high: 2.4, hybrid_real_cam_a: 0.9 },
    hook_template_vi: 'Hôm bữa có bạn hỏi {{skeptic_question}} — hồi đầu An cũng nghĩ y chang vậy á, tới khi cầm thử.',
    default_optional_slots: {
      skeptic_question: 'món này xài ngoài đời có thật sự khác hàng rẻ không',
      context_setting: 'góc bàn đá sáng tự nhiên gần cửa sổ'
    },
    beats: [
      {
        beat_id: 'S1', time_range_s: [0, 9], duration_s: 9, camera_role: 'cam_a_host', emotion_preset: 'hook_candid',
        visual_tag: 'host_reply_story_open', proof_topic: 'skeptic_question_hook', motion_graphic: null,
        vo_template_vi: 'Hôm bữa có bạn hỏi {{skeptic_question}} — hồi đầu An cũng nghĩ y chang vậy á, tới khi cầm thử.',
        shot_direction: 'Cam A sạch 100%, host nghiêng đầu cười đồng cảm, 2 tay trống tự nhiên.'
      },
      {
        beat_id: 'S2', time_range_s: [9, 21], duration_s: 12, camera_role: 'cam_b_ai_video', emotion_preset: 'demo_excited',
        visual_tag: 'comment_bubble_proof_demo', proof_topic: 'live_skeptic_bust',
        motion_graphic: { type: 'comment_quote_card', label: 'HỎI THẬT · {{skeptic_question}}' },
        vo_template_vi: 'Trước An xài {{competitor_contrast}} chán lắm. Qua {{product_name}} test với {{proof_test_prop}} mới thấy rõ {{core_benefit}}.',
        shot_direction: 'Cam B quay cận cảnh test {{product_name}} với {{proof_test_prop}} đúng chuẩn {{contact_face_mode}}; đặt thẻ quote comment gọn ở y=14%-22%.'
      },
      {
        beat_id: 'S3', time_range_s: [21, 32], duration_s: 11, camera_role: 'cam_b_s0_card', emotion_preset: 'warm_story',
        visual_tag: 's0_truth_verify_1x', proof_topic: 'spec_verification',
        motion_graphic: { type: '2_line_fact_check', label: 'KIỂM CHỨNG S0 · {{key_spec_fact}}' },
        vo_template_vi: 'Soi tận tay thấy {{key_spec_fact}} rất chỉn chu. Chỉ nói thiệt là {{honest_limitation}} thôi.',
        shot_direction: 'Thẻ ảnh gốc S0 tỷ lệ 1.00x (chống mờ), 2 dòng fact-check gọn bên mép trống.'
      },
      {
        beat_id: 'S4', time_range_s: [32, 39], duration_s: 7, camera_role: 'cam_a_host', emotion_preset: 'anti_hype_trust',
        visual_tag: 'host_comment_cta', proof_topic: 'comment_and_basket_cta', motion_graphic: null,
        vo_template_vi: 'Còn thắc mắc gì cứ bình luận ở dưới, An test thẳng cho coi tiếp — link ở giỏ hàng nha.',
        shot_direction: 'Cam A sạch 100%, host cười gần gũi kết bài.'
      }
    ]
  },
  {
    id: 'UGC-T07',
    slug: 'relatable-humor-pov-gap',
    name: 'POV Hài Đời Thường — Nỗi Khổ Oái Oăm & Cú Cứu Nguy',
    short_name: 'POV Hài Đời Thường (A17)',
    funnel_bucket: 'routine_gap',
    funnel_label: 'Viral Share & Lấp GAP A17/A10',
    radar_angles: ['A17', 'A10', 'A1'],
    primary_angle: 'A17',
    radar_proof: [
      { platform: 'tiktok_vn', ref: 'Radar VN Top #2 180d Angle A17 (GAP)', metric: 'Win Index 54 · #7366886964459208705 (118.1K likes)', note: 'Lấp khoảng trống hài hước đời thường mà thị trường VN tương tác cực cao' },
      { platform: 'tiktok_vn', ref: '@domntkvlog', metric: '52.5K views · 6.6K likes · A1/A17', note: 'Tình huống oái oăm đời thật dễ chạm đồng cảm & share cho người thân' },
      { platform: 'douyin', ref: '@鱼儿麻麻', metric: '14.3K likes · 3.4K shares · Fit 93', note: 'Cảnh tự xử lý tình huống bất tiện không cần nhờ ai' }
    ],
    duration_range_s: [22, 32],
    default_duration_s: 31,
    aspect_ratio: '9:16',
    cam_split: 'Cam A (Biểu cảm hài đời thực 15s sạch) + 2 clip Cam B (Nhịp cắt gắt Kỳ vọng -> Thực tế -> Đổi sang S0 có thẻ POV)',
    cam_b_motion_graphic: 'Thẻ POV gọn trên Cam B + đối chiếu cắt nhanh (Kỳ vọng -> Thực tế -> Đổi sang Sản phẩm).',
    estimated_bom_usd: { full_ai_low: 1.1, full_ai_high: 1.75, hybrid_real_cam_a: 0.9 },
    hook_template_vi: 'POV: Miệng nói mua {{competitor_contrast}} cho tiết kiệm, xong bữa nào xài cũng {{funny_pain_situation}} muốn xỉu.',
    default_optional_slots: {
      funny_pain_situation: 'loay hoay phát bực mà làm mãi vẫn không xong',
      context_setting: 'góc sinh hoạt gia đình sáng tự nhiên'
    },
    beats: [
      {
        beat_id: 'S1', time_range_s: [0, 9], duration_s: 9, camera_role: 'cam_a_host', emotion_preset: 'warm_story',
        visual_tag: 'host_relatable_eye_roll_pov', proof_topic: 'humor_pov_setup', motion_graphic: null,
        vo_template_vi: 'POV: Miệng nói mua {{competitor_contrast}} cho tiết kiệm, xong bữa nào xài cũng {{funny_pain_situation}} muốn xỉu.',
        shot_direction: 'Cam A sạch 100%, host nhăn mặt nhẹ cười bất lực kiểu bạn thân kể chuyện vui, 2 tay trống tự nhiên.'
      },
      {
        beat_id: 'S2', time_range_s: [9, 15], duration_s: 6, camera_role: 'cam_b_ai_video', emotion_preset: 'warm_story',
        visual_tag: 'pov_expectation_vs_reality', proof_topic: 'old_item_fail_moment',
        motion_graphic: { type: 'pov_status_flip', label: 'THỰC TẾ · {{competitor_contrast}}' },
        vo_template_vi: 'Tới hồi chịu hết nổi, An dẹp gọn đổi thẳng qua {{product_name}} luôn.',
        shot_direction: 'Cam B cắt nhịp gọn tình huống lúng túng với {{competitor_contrast}} rồi dứt khoát gạt sang một bên.'
      },
      {
        beat_id: 'S3', time_range_s: [15, 25], duration_s: 10, camera_role: 'cam_b_ai_video', emotion_preset: 'demo_excited',
        visual_tag: 'hero_s0_instant_relief', proof_topic: 's0_rescue_demo',
        motion_graphic: { type: 'pov_status_flip', label: 'ĐỔI SANG · {{product_name}} ({{key_spec_fact}})' },
        vo_template_vi: 'Trời ơi nó nhẹ tênh à! {{key_spec_fact}} giúp {{core_benefit}} gọn trong một nốt nhạc.',
        shot_direction: 'Cam B sáng bừng mượt mà 1x real-time, {{product_name}} xử lý gọn đẹp với {{proof_test_prop}} đúng chuẩn {{contact_face_mode}}.'
      },
      {
        beat_id: 'S4', time_range_s: [25, 31], duration_s: 6, camera_role: 'cam_a_host', emotion_preset: 'anti_hype_trust',
        visual_tag: 'host_witty_cta', proof_topic: 'witty_cta', motion_graphic: null,
        vo_template_vi: 'Ai cũng từng bị cảnh này thì gửi nửa kia coi rồi bấm giỏ hàng bên dưới nha.',
        shot_direction: 'Cam A sạch 100%, host nháy mắt cười duyên, 0 giá cứng.'
      }
    ]
  },
  {
    id: 'UGC-T08',
    slug: 'gifting-unboxing-asmr-top3',
    name: 'Khui Hộp Quà Tặng ASMR & 3 Điểm Ăn Tiền',
    short_name: 'Khui Hộp ASMR & Top 3 (A13)',
    funnel_bucket: 'routine_gap',
    funnel_label: 'Quà tặng & Lấp GAP A13',
    radar_angles: ['A13', 'A2', 'A9'],
    primary_angle: 'A13',
    radar_proof: [
      { platform: 'tiktok_vn', ref: 'Radar VN Top #4 Angle A13 (GAP)', metric: 'Win Index 59 · #7434082599734657041 (39K likes, CTR 0.71)', note: 'Góc quà tặng/cảm xúc đạt CTR cao nhưng đang là GAP của framework cũ' },
      { platform: 'instagram_reels', ref: '@thecozyvibe', metric: 'IG Reels Fit 99 · Tools I actually use & love', note: 'Cấu trúc điểm danh 3 điểm đáng tiền tăng tỷ lệ lưu & chốt mua làm quà' }
    ],
    duration_range_s: [26, 36],
    default_duration_s: 38,
    aspect_ratio: '9:16',
    cam_split: 'Cam B (Khui hộp ASMR thật + Thẻ S0 1.00x điểm danh 01/02/03 + Cận chất liệu) + Cam A (Host chốt quà 9s sạch)',
    cam_b_motion_graphic: '3 thẻ số trượt nhịp theo từng cú mở hộp (01 · Bao bì / 02 · Thông số / 03 · Trải nghiệm) + badge nhỏ ASMR THẬT.',
    estimated_bom_usd: { full_ai_low: 1.25, full_ai_high: 1.95, hybrid_real_cam_a: 0.9 },
    hook_template_vi: 'Bí quà tặng {{gift_recipient}} mà sợ người ta cất tủ? Coi hộp {{product_name}} mở ra xịn cỡ nào nè.',
    default_optional_slots: {
      gift_recipient: 'người thương hoặc bạn thân',
      context_setting: 'bàn gỗ/đá ấm dưới nắng sớm nhẹ'
    },
    beats: [
      {
        beat_id: 'S1', time_range_s: [0, 8], duration_s: 8, camera_role: 'cam_b_ai_video', emotion_preset: 'hook_candid',
        visual_tag: 'asmr_box_unboxing_open', proof_topic: 'packaging_unboxing_01',
        motion_graphic: { type: 'numbered_slide_card', label: '01 · BAO BÌ CHỈN CHU · ASMR THẬT' },
        vo_template_vi: 'Bí quà tặng {{gift_recipient}} mà sợ người ta cất tủ? Coi hộp {{product_name}} mở ra xịn cỡ nào nè.',
        shot_direction: 'Cam B macro ASMR đôi tay mở hộp bán lẻ nguyên bản S0 trên {{context_setting}}, giữ nguyên nhãn gốc 100%, tăng tiếng Foley giấy mở.'
      },
      {
        beat_id: 'S2', time_range_s: [8, 19], duration_s: 11, camera_role: 'cam_b_s0_card', emotion_preset: 'demo_excited',
        visual_tag: 's0_top3_spec_reveal_1x', proof_topic: 'spec_highlight_02',
        motion_graphic: { type: 'numbered_slide_card', label: '02 · HOÀN THIỆN · {{key_spec_fact}}' },
        vo_template_vi: 'Điểm ăn tiền thứ hai là hoàn thiện thật: {{key_spec_fact}} — cầm lên khác hẳn {{competitor_contrast}}.',
        shot_direction: 'Thẻ ảnh thật S0 tỷ lệ 1.00x đặt cạnh bao bì thật (ZERO zoom > 1.20x), thẻ số 02 trượt mượt góc trên trái.'
      },
      {
        beat_id: 'S3', time_range_s: [19, 29], duration_s: 10, camera_role: 'cam_b_ai_video', emotion_preset: 'warm_story',
        visual_tag: 'tactile_gift_experience_03', proof_topic: 'daily_use_highlight_03',
        motion_graphic: { type: 'numbered_slide_card', label: '03 · XÀI MỖI NGÀY · {{core_benefit}}' },
        vo_template_vi: 'Điểm thứ ba là tặng món dùng mỗi ngày: {{core_benefit}} — test thử với {{proof_test_prop}} mê liền.',
        shot_direction: 'Cam B ánh sáng ấm sang trọng, chạm thử sản phẩm với {{proof_test_prop}} đúng chuẩn {{contact_face_mode}}.'
      },
      {
        beat_id: 'S4', time_range_s: [29, 38], duration_s: 9, camera_role: 'cam_a_host', emotion_preset: 'anti_hype_trust',
        visual_tag: 'host_gift_cta', proof_topic: 'gifting_cta', motion_graphic: null,
        vo_template_vi: 'Nhắc nhẹ {{honest_limitation}}, còn làm quà tặng {{gift_recipient}} đều xinh — coi giỏ hàng bên dưới nha.',
        shot_direction: 'Cam A sạch 100%, host cười ấm duyên dáng, 0 giá cứng.'
      }
    ]
  }
]);

export function listUgcRadarTemplates() {
  return UGC_RADAR_TEMPLATES;
}

function cleanText(val, maxLen = 280) {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
}

function substituteTokens(templateStr, values) {
  return String(templateStr || '').replace(/\{\{([a-zA-Z0-9_]+)\}\}/gu, (full, key) => {
    const val = values[key];
    return typeof val === 'string' && val.trim() ? val.trim() : full;
  });
}

function countVnSyllables(text) {
  const matches = String(text || '').match(/[0-9A-Za-zÀ-ỹ]+/gu);
  return matches ? matches.length : 0;
}

function normalizeForbiddenList(raw) {
  if (Array.isArray(raw)) return raw.map((x) => cleanText(String(x || ''), 80)).filter(Boolean);
  if (typeof raw === 'string') return raw.split(/[,;\n]+/u).map((x) => cleanText(x, 80)).filter(Boolean);
  return [];
}

function inferCategoryKey(textBlob) {
  const hay = String(textBlob || '').toLowerCase();
  if (/(?:chảo|nồi|bếp|dao|thớt|bình giữ nhiệt|ly|ấm|kitchen|pan|cookware)/u.test(hay)) return 'kitchenware';
  if (/(?:massage|máy|cổng type-c|pin|đèn|quạt|gadget|thiết bị|điện tử)/u.test(hay)) return 'home_gadget';
  if (/(?:bàn chải|chà lưng|tắm|xà bông|dầu gội|sữa tắm|body|cơ thể|khăn tắm)/u.test(hay)) return 'body_care';
  if (/(?:serum|kem dưỡng|mặt nạ|son|chống nắng|skincare|da mặt)/u.test(hay)) return 'beauty_skincare';
  if (/(?:áo|quần|túi|giày|ví|phụ kiện|fashion|outfit)/u.test(hay)) return 'fashion_lifestyle';
  return 'general_consumer';
}

function inferContactFaceMode(categoryKey, textBlob) {
  const hay = String(textBlob || '').toLowerCase();
  if (/(?:1 mặt|mặt lông|bàn chải|chà lưng)/u.test(hay)) return 'single_sided_down';
  if (categoryKey === 'kitchenware') return 'interior_up';
  if (/(?:cổ|gáy|vai|đeo cổ)/u.test(hay)) return 'curved_wrap_neck';
  if (/(?:xịt|vòi|chai|pump|serum)/u.test(hay)) return 'front_nozzle_out';
  return 'upright_360';
}

/**
 * Auto-extracts the 10-field product slot draft from an active Creative Hook Lab project context
 * (100% product-agnostic — never injects hardcoded SKU/brand strings).
 */
export function extractProductSlotsFromProject(projectCtx = {}) {
  const name = cleanText(projectCtx.skuName || projectCtx.productName || projectCtx.name || '', 120);
  const brand = cleanText(projectCtx.brandName || '', 80);
  const fullName = name && brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${brand} · ${name}` : (name || brand);
  const combined = `${fullName} ${projectCtx.category || ''} ${(projectCtx.keySpecs || []).join(' ')} ${projectCtx.corePain || ''}`;
  const categoryKey = CATEGORY_SET.has(projectCtx.categoryKey) ? projectCtx.categoryKey : inferCategoryKey(combined);
  const contactMode = CONTACT_MAP.has(projectCtx.contactFaceMode) ? projectCtx.contactFaceMode : inferContactFaceMode(categoryKey, combined);
  const keySpecs = Array.isArray(projectCtx.keySpecs) ? projectCtx.keySpecs.filter(Boolean).slice(0, 3).join(', ') : cleanText(projectCtx.keySpecFact || '', 220);
  const proofPoints = Array.isArray(projectCtx.proofPoints) ? projectCtx.proofPoints.filter(Boolean) : [];
  const s0Count = Number(projectCtx.s0PhotoCount || projectCtx.sourceImageCount || 0);

  return {
    product_name: fullName,
    category_key: categoryKey,
    core_benefit: cleanText(projectCtx.coreBenefit || proofPoints[0] || '', 180),
    key_spec_fact: cleanText(keySpecs, 220),
    s0_ref_anchor: cleanText(projectCtx.s0RefAnchor || (s0Count > 0 ? `${s0Count} ảnh gốc S0 đã khóa tỷ lệ trong dự án` : ''), 180),
    contact_face_mode: contactMode,
    proof_test_prop: cleanText(projectCtx.proofTestProp || '', 160),
    competitor_contrast: cleanText(projectCtx.competitorContrast || projectCtx.corePain || '', 160),
    honest_limitation: cleanText(projectCtx.honestLimitation || '', 180),
    forbidden_claims: cleanText(
      Array.isArray(projectCtx.forbiddenClaims) ? projectCtx.forbiddenClaims.join(', ') : (projectCtx.forbiddenClaims || 'trị bệnh, chữa khỏi, diệt khuẩn 99%'),
      220
    )
  };
}

function buildShotPrompts(beat, slots, host, contactRule) {
  const isCamA = beat.camera_role === 'cam_a_host';
  const isS0Card = beat.camera_role === 'cam_b_s0_card';
  const outfit = slots.outfit_swap || 'Finely ribbed matte knit top in clean neutral tone matching SKU palette (zero logos)';
  const bgAccent = slots.bg_accent_10pct || 'muted architectural rear panel tinted to complement product brand palette';

  if (isCamA) {
    return {
      mega: {
        shot_id: beat.beat_id,
        camera_role: 'cam_a_host',
        engine_keyframe: 'monid/gpt-image-2.6-sunburst-edit',
        engine_video: host.lip_sync_engine,
        character_lock: {
          character_id: host.character_id,
          outfit,
          hands_rule: 'BOTH HANDS EMPTY resting naturally on desk; NEVER hold/warp product while lip-syncing',
          expression_v1_1: 'irregular 2.8-4.2s eye blinks, natural Duchenne eye-smile, brief 0.6s desk product glance, relaxed eyelids'
        },
        product_desk_placement: {
          product_name: slots.product_name,
          s0_ref_anchor: slots.s0_ref_anchor,
          scale_rule: 'exact measured real-world S0 dimensions sitting stably on desk foreground; zero miniaturization or oar-stretch'
        },
        camera_optics: 'Sony BURANO 8.6K Full-Frame, 50mm T2.2, vertical 9:16, eye-level 1.15m, chest-up, 12% headroom, neutral daylight + black Duvetyne negative fill, 100% DRY MATTE authentic skin with visible micro-pores',
        environment: `Warm matte cream limewash wall (60%), honed travertine desk (30%), ${bgAccent} (10%)`,
        direction: substituteTokens(beat.shot_direction, slots)
      },
      negative: {
        shot_id: beat.beat_id,
        forbidden_visuals: [
          'plastic porcelain airbrushed skin',
          'oily shiny forehead or collarbone',
          'wide bulging staring eyes',
          'frozen tripod stare',
          'hands gripping or distorting product',
          'motion graphic badges over host face or body',
          'extra fingers or deformed joints',
          'hardcoded price tags or discount stickers'
        ]
      }
    };
  }

  if (isS0Card) {
    return {
      mega: {
        shot_id: beat.beat_id,
        camera_role: 'cam_b_s0_card',
        engine_keyframe: 'local/pil_1x_editorial_card ($0.00)',
        engine_video: 'local/ffmpeg_motion_graphic ($0.00)',
        s0_integrity_lock: {
          s0_ref_anchor: slots.s0_ref_anchor,
          effective_zoom_max: 1.0,
          rule: 'Render genuine S0 product image inside bright rounded editorial studio card at exact 1.00x scale (anti-blur Rule #22B; NEVER upscale > 1.20x)'
        },
        motion_graphic_spec: {
          type: beat.motion_graphic?.type || 'spec_card',
          label: beat.motion_graphic ? substituteTokens(beat.motion_graphic.label, slots) : '',
          safe_zone: 'y in [272, 1552], x in [32, 902], 0 px overlap with hero product',
          icons: 'drawn geometric PIL vector check/cross icons (never missing raw Unicode glyphs)'
        },
        direction: substituteTokens(beat.shot_direction, slots)
      },
      negative: {
        shot_id: beat.beat_id,
        forbidden_visuals: [
          'digital crop upscale > 1.20x causing blur',
          'text overlapping hero product or packaging label',
          'missing checkmarks or broken Vietnamese diacritics',
          'mirror-flipped directional sunlight shadows'
        ]
      }
    };
  }

  return {
    mega: {
      shot_id: beat.beat_id,
      camera_role: 'cam_b_ai_video',
      engine_keyframe: 'monid/gpt-image-2.6-sunburst-edit',
      engine_video: 'monid/kling-3.0-i2v (5s 1080p) or muse-2.0-ext (15s max/clip)',
      product_s0_lock: {
        product_name: slots.product_name,
        category_key: slots.category_key,
        key_spec_fact: slots.key_spec_fact,
        s0_ref_anchor: slots.s0_ref_anchor,
        contact_face_mode: slots.contact_face_mode,
        contact_physics_rule: contactRule
      },
      prop_and_action: {
        proof_test_prop: slots.proof_test_prop,
        competitor_contrast: slots.competitor_contrast,
        pacing: '1x real-time natural human hand motion, ZERO plastic slow-mo, ZERO mid-clip cuts'
      },
      camera_optics: 'Sony BURANO 8.6K Full-Frame, 50mm-85mm macro prime T4.5, vertical 9:16, crisp micro-contrast across real product materials and natural human skin, grounded gravity contact shadows, product mean luma >= 140',
      direction: substituteTokens(beat.shot_direction, slots),
      motion_graphic_spec: {
        type: beat.motion_graphic?.type || 'none',
        label: beat.motion_graphic ? substituteTokens(beat.motion_graphic.label, slots) : '',
        safe_zone: 'top-left below y=272px (14.2%) or clean negative space; NEVER overlap product/hand/test zone'
      }
    },
    negative: {
      shot_id: beat.beat_id,
      forbidden_visuals: [
        'wrong contact face orientation or double-sided mutation',
        'curved rubbery warping rigid shaft or body',
        'miniaturized toy scale or oversized paddle scale',
        'dark muddy underexposed product or flat PNG sticker look',
        'fabricated detachable joints, engraved underside circles, or fake logos',
        'extra fingers, AI gibberish text, hardcoded price tags'
      ]
    }
  };
}

/**
 * Deterministic Plug-and-Play UGC Blueprint Compiler ($0.00).
 * Runs all 4 hard gates and returns a complete production blueprint without spending any API credits.
 */
export function compileUgcTemplateForProduct(templateId, productSlots = {}, options = {}) {
  const idNorm = cleanText(String(templateId || ''), 32).toUpperCase();
  const tpl = UGC_RADAR_TEMPLATES.find((t) => t.id === idNorm);
  if (!tpl) {
    return {
      ok: false,
      status: 'TEMPLATE_NOT_FOUND',
      error: 'template_not_found',
      message: `Không tìm thấy template '${templateId}'. Hỗ trợ: ${UGC_RADAR_TEMPLATES.map((t) => t.id).join(', ')}.`
    };
  }

  const priceAllowed = Boolean(options.priceAllowed ?? options.price_allowed ?? productSlots.price_allowed ?? false);
  const rawCap = Number(options.budgetCapUsd ?? options.budget_cap_usd ?? productSlots.budget_cap_usd ?? 6.5);
  const budgetCapUsd = Number.isFinite(rawCap) && rawCap > 0 ? rawCap : 6.5;

  const slots = { ...(tpl.default_optional_slots || {}) };
  for (const [k, v] of Object.entries(productSlots || {})) {
    if (typeof v === 'string' && v.trim()) slots[k] = v.trim().slice(0, 320);
    else if (typeof v === 'number' && Number.isFinite(v)) slots[k] = String(v);
  }

  const errors = [];
  const forbiddenUser = normalizeForbiddenList(productSlots?.forbidden_claims);
  const missing = UGC_PRODUCT_SLOT_SCHEMA
    .filter((f) => f.required)
    .map((f) => f.key)
    .filter((k) => (k === 'forbidden_claims' ? forbiddenUser.length === 0 : !slots[k]));

  if (missing.length) {
    errors.push({
      gate: 'REQUIRED_10_SLOTS',
      code: 'MISSING_REQUIRED_SLOTS',
      detail: `Thiếu trường sản phẩm bắt buộc: ${missing.join(', ')}`
    });
  }

  const categoryKey = slots.category_key || '';
  if (categoryKey && !CATEGORY_SET.has(categoryKey)) {
    errors.push({
      gate: 'REQUIRED_10_SLOTS',
      code: 'INVALID_CATEGORY_KEY',
      detail: `category_key '${categoryKey}' không hợp lệ.`
    });
  }

  const contactMode = slots.contact_face_mode || '';
  if (contactMode && !CONTACT_MAP.has(contactMode)) {
    errors.push({
      gate: 'GATE_2_S0_GEOMETRY_AND_CONTACT',
      code: 'INVALID_CONTACT_FACE_MODE',
      detail: `contact_face_mode '${contactMode}' không hợp lệ.`
    });
  }

  const contactRule = CONTACT_MAP.get(contactMode)?.physicsRule || '';
  const host = {
    ...DEFAULT_UGC_HOST_PACK,
    ...(slots.host_name ? { name: slots.host_name } : {}),
    outfit_swap: slots.outfit_swap || 'Áo dệt kim tối giản đồng tông màu sản phẩm (0 logo)',
    bg_accent_10pct: slots.bg_accent_10pct || 'Mảng tường phụ 10% đồng tông thương hiệu'
  };

  const compiledHook = substituteTokens(tpl.hook_template_vi, slots);
  const compiledBeats = [];
  const megaPrompts = [];
  const negativePrompts = [];
  const seenCamBClips = new Set();
  const seenProofTopics = new Set();
  let camAMgCount = 0;

  tpl.beats.forEach((beat, idx) => {
    const voVi = substituteTokens(beat.vo_template_vi, slots);
    const direction = substituteTokens(beat.shot_direction, slots);
    const mgObj = beat.motion_graphic
      ? { type: beat.motion_graphic.type, label: substituteTokens(beat.motion_graphic.label, slots) }
      : null;
    if (mgObj && beat.camera_role === 'cam_a_host') camAMgCount += 1;

    const clipId = `${tpl.id}_${beat.beat_id}_${beat.visual_tag}`;
    if (beat.camera_role !== 'cam_a_host') {
      if (seenCamBClips.has(clipId)) {
        errors.push({
          gate: 'GATE_4_VO_BUDGET_AND_UNIQUENESS',
          code: 'DUPLICATE_CAMB_CLIP',
          detail: `Trùng clip Cam B '${clipId}' (vi phạm Rule #22B).`
        });
      }
      seenCamBClips.add(clipId);
    }

    if (seenProofTopics.has(beat.proof_topic)) {
      errors.push({
        gate: 'GATE_4_VO_BUDGET_AND_UNIQUENESS',
        code: 'DUPLICATE_DEMO_TOPIC',
        detail: `Trùng chủ đề chứng minh '${beat.proof_topic}' (vi phạm Rule #22B).`
      });
    }
    seenProofTopics.add(beat.proof_topic);

    const syllables = countVnSyllables(voVi);
    const estSpeechS = Number((syllables / 3.8).toFixed(2));
    if (estSpeechS > beat.duration_s * 1.15) {
      errors.push({
        gate: 'GATE_4_VO_BUDGET_AND_UNIQUENESS',
        code: 'VO_EXCEEDS_SLOT_BUDGET',
        detail: `Beat ${beat.beat_id} (${syllables} âm tiết ~ ${estSpeechS}s) vượt khung ${beat.duration_s}s (+15%).`
      });
    }

    const { mega, negative } = buildShotPrompts(beat, slots, host, contactRule);
    megaPrompts.push(mega);
    negativePrompts.push(negative);

    compiledBeats.push({
      order: idx + 1,
      beat_id: beat.beat_id,
      time_range_s: beat.time_range_s,
      duration_s: beat.duration_s,
      camera_role: beat.camera_role,
      clip_id: clipId,
      emotion_preset: beat.emotion_preset,
      proof_topic: beat.proof_topic,
      vo_vi: voVi,
      syllables,
      est_speech_s: estSpeechS,
      shot_direction: direction,
      motion_graphic: mgObj
    });
  });

  // GATE 1: Clean placeholders & cross-industry leak guard
  const fullTextBlob = [
    compiledHook,
    ...compiledBeats.map((b) => `${b.vo_vi}\n${b.shot_direction}\n${b.motion_graphic?.label || ''}`)
  ].join('\n');

  const unresolved = [...new Set(fullTextBlob.match(UNRESOLVED_TOKEN_RE) || [])];
  if (unresolved.length) {
    errors.push({
      gate: 'GATE_1_CLEAN_TEMPLATE_TOKENS',
      code: 'UNRESOLVED_PLACEHOLDERS',
      detail: `Còn sót placeholder chưa thay thế: ${unresolved.join(', ')}`
    });
  }

  const leakList = CROSS_INDUSTRY_LEAK_GUARDS[categoryKey] || [];
  const leaked = leakList.filter((kw) => fullTextBlob.toLowerCase().includes(kw.toLowerCase()));
  if (leaked.length) {
    errors.push({
      gate: 'GATE_1_CLEAN_TEMPLATE_TOKENS',
      code: 'CROSS_INDUSTRY_LEAK',
      detail: `Phát hiện từ khóa ngành khác lọt vào '${categoryKey}': ${leaked.join(', ')}`
    });
  }

  // GATE 2: S0 anchor & clean Cam A
  if (!slots.s0_ref_anchor) {
    errors.push({
      gate: 'GATE_2_S0_GEOMETRY_AND_CONTACT',
      code: 'MISSING_S0_REF_ANCHOR',
      detail: 'Thiếu s0_ref_anchor để khóa kích thước & hình học S0.'
    });
  }
  if (camAMgCount > 0) {
    errors.push({
      gate: 'GATE_2_S0_GEOMETRY_AND_CONTACT',
      code: 'CAM_A_MOTION_GRAPHIC_FORBIDDEN',
      detail: `Phát hiện ${camAMgCount} lớp Motion Graphic trên Cam A người nói.`
    });
  }

  // GATE 3: Legal compliance (TT 06/2011) + banned AI clichés + no hardcoded price
  const copyBlob = [
    compiledHook,
    ...compiledBeats.map((b) => b.vo_vi),
    ...compiledBeats.map((b) => b.motion_graphic?.label || '')
  ].join('\n');

  const allBanned = [...new Set([...GLOBAL_BANNED_PHRASES, ...forbiddenUser])];
  const bannedHits = [];
  for (const phrase of allBanned) {
    const p = phrase.trim();
    if (!p) continue;
    if (p.length <= 4 && /^[\x00-\x7F]+$/u.test(p)) {
      const escaped = p.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
      if (new RegExp(`\\b${escaped}\\b`, 'iu').test(copyBlob)) bannedHits.push(p);
    } else if (copyBlob.toLowerCase().includes(p.toLowerCase())) {
      bannedHits.push(p);
    }
  }
  if (bannedHits.length) {
    errors.push({
      gate: 'GATE_3_COMPLIANCE_AND_PRICE_GATE',
      code: 'FORBIDDEN_CLAIM_OR_AI_SLOP_DETECTED',
      detail: `Chặn từ cấm / claim y khoa / văn mẫu AI slop: ${bannedHits.join(', ')}`
    });
  }

  if (!priceAllowed) {
    const priceHits = copyBlob.match(PRICE_RE) || [];
    if (priceHits.length) {
      errors.push({
        gate: 'GATE_3_COMPLIANCE_AND_PRICE_GATE',
        code: 'HARDCODED_PRICE_FORBIDDEN',
        detail: `Cấm chèn giá cứng khi price_allowed=false: ${priceHits.join(', ')}`
      });
    }
  }

  // GATE 4: BOM Budget check
  if (tpl.estimated_bom_usd.full_ai_high > budgetCapUsd) {
    errors.push({
      gate: 'GATE_4_VO_BUDGET_AND_UNIQUENESS',
      code: 'BOM_EXCEEDS_BUDGET_CAP',
      detail: `Dự toán Full-AI ($${tpl.estimated_bom_usd.full_ai_high.toFixed(2)}) vượt trần budget_cap_usd ($${budgetCapUsd.toFixed(2)}).`
    });
  }

  const pass = errors.length === 0;
  return {
    ok: true,
    pass,
    status: pass ? 'BLUEPRINT_READY_DRY_RUN_0USD' : 'GATE_BLOCKED',
    execution_boundary: 'Blueprint / Dry-Run ($0.00) — Chưa gọi API tạo ảnh/video hay render MP4.',
    template_id: tpl.id,
    template_name: tpl.name,
    radar_angles: tpl.radar_angles,
    radar_proof: tpl.radar_proof,
    duration_s: tpl.default_duration_s,
    aspect_ratio: tpl.aspect_ratio,
    host_pack: {
      character_id: host.character_id,
      name: host.name,
      voice_engine: host.voice_engine,
      lip_sync_engine: host.lip_sync_engine,
      outfit_swap: host.outfit_swap,
      bg_accent_10pct: host.bg_accent_10pct,
      cam_a_hard_rule: host.cam_a_hard_rule
    },
    facts_vs_hypotheses: {
      owner_s0_facts: {
        product_name: slots.product_name || '',
        category_key: categoryKey,
        key_spec_fact: slots.key_spec_fact || '',
        s0_ref_anchor: slots.s0_ref_anchor || '',
        contact_face_mode: contactMode,
        honest_limitation: slots.honest_limitation || '',
        forbidden_claims: forbiddenUser
      },
      creative_template_hypotheses: {
        hook_0_3s: compiledHook,
        proof_test_prop: slots.proof_test_prop || '',
        competitor_contrast: slots.competitor_contrast || '',
        cam_b_motion_graphic: tpl.cam_b_motion_graphic
      }
    },
    gate0_creative_charter: {
      product_truth: `${slots.product_name || ''} (${slots.key_spec_fact || ''}) — ${slots.core_benefit || ''}`,
      single_minded_key_message: `${slots.product_name || ''}: ${slots.core_benefit || ''}`,
      visual_axis: tpl.cam_split,
      rule22b_locks: {
        subtitle_cx: 540,
        subtitle_max_box_w: 720,
        safe_zone_y_px: [272, 1552],
        safe_zone_x_max_px: 902,
        s0_card_max_upscale: 1.2,
        cam_a_mg_count: camAMgCount,
        audio_master: '-14.0 LUFS / TP <= -1.0 dBTP'
      }
    },
    storyboard_and_vo: compiledBeats,
    mega_prompts_json: megaPrompts,
    negative_prompts_json: negativePrompts,
    estimated_bom_usd: tpl.estimated_bom_usd,
    hard_gates_report: {
      gates_checked: [
        'GATE_1_CLEAN_TEMPLATE_TOKENS',
        'GATE_2_S0_GEOMETRY_AND_CONTACT',
        'GATE_3_COMPLIANCE_AND_PRICE_GATE',
        'GATE_4_VO_BUDGET_AND_UNIQUENESS'
      ],
      error_count: errors.length,
      errors
    }
  };
}

export function renderUgcBlueprintMarkdown(bp) {
  if (!bp || !bp.template_id) return '';
  const facts = bp.facts_vs_hypotheses?.owner_s0_facts || {};
  const hyp = bp.facts_vs_hypotheses?.creative_template_hypotheses || {};
  const lines = [
    `# UGC Blueprint — ${bp.template_id} · ${bp.template_name}`,
    '',
    `> Trạng thái: ${bp.status} · ${bp.execution_boundary}`,
    `> Radar Angles: ${(bp.radar_angles || []).join(', ')} · Thời lượng: ${bp.duration_s}s (${bp.aspect_ratio}) · Host: ${bp.host_pack?.name} (${bp.host_pack?.character_id})`,
    `> Dự toán One-Shot BOM: Full-AI $${bp.estimated_bom_usd?.full_ai_low?.toFixed(2)}–$${bp.estimated_bom_usd?.full_ai_high?.toFixed(2)} · Hybrid quay Cam A thật $${bp.estimated_bom_usd?.hybrid_real_cam_a?.toFixed(2)}`,
    '',
    '## 1. Hook 0–3s & Sự Thật S0 (Facts vs Creative)',
    `- Hook mở lời (Hypothesis): "${hyp.hook_0_3s || ''}"`,
    `- Sản phẩm & Thông số S0 (Fact): ${facts.product_name || ''} — ${facts.key_spec_fact || ''}`,
    `- Neo S0 & Mặt tiếp xúc (Fact): ${facts.s0_ref_anchor || ''} · ${facts.contact_face_mode || ''}`,
    `- Điểm trừ nói thẳng (Fact): ${facts.honest_limitation || ''}`,
    '',
    '## 2. Storyboard Từng Giây & Kịch Bản Văn Nói Sài Gòn',
    '| Beat | Giây | Vai trò | Cảm xúc | Motion Graphic (Chỉ Cam B) | Lời đọc VO |',
    '|---|---|---|---|---|---|',
    ...(bp.storyboard_and_vo || []).map((b) => {
      const mg = b.motion_graphic ? `${b.motion_graphic.type}: ${b.motion_graphic.label}` : '(Cam A sạch 100%)';
      return `| ${b.beat_id} | ${b.time_range_s[0]}–${b.time_range_s[1]}s | ${b.camera_role} | ${b.emotion_preset} | ${mg} | ${b.vo_vi} |`;
    }),
    '',
    '## 3. Kiểm Định 4 Cổng Cứng (Rule #22B)',
    `- Kết quả: ${bp.pass ? 'PASS (0 lỗi)' : `BLOCKED (${bp.hard_gates_report?.error_count || 0} lỗi)`}`,
    ...(bp.hard_gates_report?.errors || []).map((e) => `- [${e.gate}] ${e.code}: ${e.detail}`)
  ];
  return `${lines.join('\n')}\n`;
}
