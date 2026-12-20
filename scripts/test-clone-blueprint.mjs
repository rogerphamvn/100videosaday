import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import worker from '../cloudflare/worker.mjs';
import { evaluateAhmcPack } from '../integrations/ahmc-gate.mjs';
import { evaluateViralEngagement } from '../integrations/viral-engagement-gate.mjs';
import { recommendCloneAngles, validateCloneBlueprint, mergeClonedVariantIntoAhmcPack } from '../integrations/clone-blueprint.mjs';
import { handleJsonRpc, TOOLS } from '../mcp/creative-hook-lab-mcp.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const radarData = JSON.parse(readFileSync(resolve(root, 'prototype-v2', 'winning-angles.json'), 'utf8'));

// 1. Verify active viral platforms hold ONLY high-engagement ads with real https:// URLs
for (const pid of ['tiktok_vn', 'douyin', 'instagram_reels']) {
  const block = radarData.platforms?.[pid];
  assert.ok(block, `Missing platform block ${pid}`);
  assert.equal(block.status, 'active', `Platform ${pid} should be active`);
  assert.ok(Array.isArray(block.ads) && block.ads.length >= 3, `Platform ${pid} should have >=3 verified high-engagement ads`);
  for (const ad of block.ads) {
    assert.ok(String(ad.ad_url || '').startsWith('https://'), `${pid} ad ${ad.id} must have https:// ad_url`);
    assert.equal(evaluateViralEngagement(ad, pid).pass, true, `${pid} ad ${ad.id} must satisfy strict Viral Engagement Gate`);
  }
}

// 2. Verify product-fit recommender picks ONLY HIGH/MEGA-VIRAL Douyin & IG dry-brushing winners and rejects low-engagement posts
const testRadarWithJunk = structuredClone(radarData);
testRadarWithJunk.platforms.instagram_reels.ads.push({
  id: 'DQhjuhvkb-K',
  platform: 'instagram_reels',
  title: 'The only dry brushing routine you will ever need — body brush',
  like: 0,
  views: 0,
  comments: 15,
  pos: ['A15']
});
const rec = recommendCloneAngles({
  radarData: testRadarWithJunk,
  project: { id: 'proj_test', name: 'Sương Mềm Pro — Cây Chà Lưng & Chải Khô Tinh Mơ', product: 'TM-SUONGMEM-PRO' },
  sources: [{ id: 's1', kind: 'product', source_slot: 4 }],
  evgHandoff: {
    payload: {
      '01_nguon_that': {
        name: 'Cây chà lưng & chải khô Sương Mềm',
        sku: 'TM-SUONGMEM-PRO',
        category: 'Beauty & Personal Care',
        selling_points: [{ point: 'Lông mềm mịn dịu nhẹ cho da nhạy cảm, không xước da mụn lưng' }]
      },
      '02_motivator': {
        motivators: [{ id: 'K1', driver: 'Sợ mụn lưng và xước rát da khi tắm', barrier: 'Lông cọ cứng' }]
      }
    }
  }
});
assert.ok(rec.topAngles.length >= 3, 'Should return >=3 top cloneable angles');
assert.ok(rec.recommendedAds.length >= 6, 'Should return >=6 cloneable ads');
assert.equal(rec.engagementFilter.strictViralMode, true);
assert.ok(rec.engagementFilter.rejectedLowEngagement >= 1, 'Low-engagement IG Reel DQhjuhvkb-K must be counted as rejected');
assert.ok(!rec.recommendedAds.some((a) => a.ad_id === 'DQhjuhvkb-K'), 'Low-engagement IG Reel DQhjuhvkb-K MUST NEVER be recommended');
const platformsInRec = new Set(rec.recommendedAds.map((a) => a.platform));
assert.ok(platformsInRec.has('douyin'), 'Recommendations must include high-viral Douyin ads');
assert.ok(platformsInRec.has('instagram_reels'), 'Recommendations must include high-viral Instagram Reels ads');
assert.ok(rec.recommendedAds.some((a) => a.ad_id === '7690541018457951538'), 'Douyin 78K-like back-care ad should rank in top recommendations');
assert.ok(rec.recommendedAds.some((a) => a.ad_id === 'DNdkhSKRazA' || a.ad_id === 'DehXyJgRcV8'), 'Mega/High-viral IG dry-brushing Reel should rank in top recommendations');

// 3. Validate full frame-by-frame Clone Blueprint & test D1 API + AHMC-gated deploy
const samplePack = {
  pack_version: 'chl-ahmc-concept-pack/1.0',
  skill: 'ad-hook-meat-cta-engine@1.1-hub',
  product_truth: {
    identity: 'Cây chà lưng liền cán tre mật ong 41 cm Sương Mềm',
    dimensions: { total_length_cm: 41, head_length_cm: 11, handle_to_head_ratio: 2.9 },
    use_orientation: {
      contactFace: 'Single-sided dense cream bristle pad touching skin or tomato',
      oppositeFace: 'Flat smooth bare honey-amber bamboo wood back with zero bristles',
      cameraSees: '3/4 angle showing full straight 41cm bamboo handle, 4mm matte white collar ring, and single bristle pad',
      failCondition: 'REJECT if double-sided bristles, short handle, or detachable seam appears'
    },
    must_keep: ['Cán tre thẳng liền thân dài 41cm', 'Vòng cổ trắng mờ 4mm', '1 mặt lông kem mịn duy nhất'],
    forbidden_changes: ['Không làm 2 mặt lông', 'Không làm cán ngắn', 'Không vẽ đầu cọ tháo rời'],
    observed_features: ['Một mảnh liền thân không tháo rời', 'Dây đay quấn đuôi 6-7cm + dây treo cotton']
  },
  concepts: [
    { id: 'K1', dong_co: 'Làm sạch lưng dịu nhẹ không xước da', rao_can: 'Sợ lông cứng rát da', loi_ich: 'Lưng sạch mịn', co_che_moi: 'Lông mềm chải đều', anxiety_go: 'Hết lo rát lưng', goc_mo: 'Tactile demo', tang_chu_dao: 'Problem Aware' },
    { id: 'K2', dong_co: 'Chải khô chuẩn spa tại nhà trước khi tắm', rao_can: 'Ngại quy trình rườm rà', loi_ich: 'Da body mịn sáng', co_che_moi: 'Cán dài 41cm tự chà trọn lưng', anxiety_go: 'Không cần nhờ ai', goc_mo: 'Ritual tutorial', tang_chu_dao: 'Solution Aware' },
    { id: 'K3', dong_co: 'Phòng tắm gọn đẹp bền vệ sinh', rao_can: 'Sợ cọ cũ bám ẩm mốc', loi_ich: 'Treo khô nhanh với dây cotton', co_che_moi: 'Tre sấy và dây treo thoáng', anxiety_go: 'Yên tâm treo phòng tắm', goc_mo: 'Bathroom aesthetic', tang_chu_dao: 'Product Aware' }
  ],
  meats: [
    { id: 'M1', chat_lieu: ['product'], format: 'demonstration', bang_chung: ['Test độ êm trên vỏ cà chua chín'], beats: ['Test độ êm trên vỏ cà chua', 'Cận cảnh vòng cổ trắng & 1 mặt lông', 'Cán dài 41cm với trọn lưng'] },
    { id: 'M2', chat_lieu: ['solution'], format: 'educational', bang_chung: ['Quy trình 3 bước chải khô trước tắm'], beats: ['Chải khô 2 phút trước khi tắm', 'Tắm nước ấm làm sạch lưng', 'Treo dây cotton khô thoáng'] },
    { id: 'M3', chat_lieu: ['problem'], format: 'story', bang_chung: ['So sánh bông tắm bí ẩm và cọ tre 1 mảnh'], beats: ['Bông tắm cũ bí ẩm', 'Đổi sang cọ tre 1 mảnh liền cán', 'Cảm giác nhẹ dịu trên da lưng'] },
    { id: 'M4', chat_lieu: ['offer'], format: 'faceless', bang_chung: ['Hộp trắng xanh cam chính hãng Sương Mềm'], beats: ['Mở hộp trắng xanh cam Sương Mềm', 'Kiểm tra mật độ lông kem mịn', 'Đặt ngay tại giỏ hàng'] }
  ],
  ctas: [
    { id: 'C1', what: 'Chọn Cây chà lưng Sương Mềm chính hãng', why: '1 mảnh liền cán, lông mềm test trên cà chua', when: 'Ưu đãi mở bán tuần này', easy: 'Bấm giỏ hàng góc trái', next: 'Đặt ngay để tối nay tắm nhẹ lưng' },
    { id: 'C2', what: 'Đặt ngay bộ Sương Mềm kèm dây treo cotton', why: 'Lông kem mịn dịu nhẹ, treo khô nhanh gọn gàng', when: 'Đợt hàng mới về hôm nay', easy: 'Chạm nút mua ngay bên dưới', next: 'Trải nghiệm cảm giác nhẹ lưng tối nay' }
  ],
  variants: [
    { id: 'C01', hook_id: 'H01', concept: 'K1', meat_id: 'M1', cta_id: 'C1', awareness: 'Unaware', verbal_style: 'Statement', visual_hook: 'demonstration cut <=2s', visual_family: 'Macro Tomato Gentle Test', truc_doi: 'hook', psychology: ['to_mo'], subtitle: 'Test lông cọ trên vỏ cà chua chín', hook_text: 'Chà trực tiếp lên quả cà chua chín mà vỏ vẫn nguyên vẹn', reference_slots: [4, 6, 7], requires_unverified_claim: false, score: { S: 9, C: 9, O: 8, R: 9, E: 9 }, image_prompt: 'Side-profile 3/4 view of full 41cm straight bamboo brush pressing single-sided cream bristles downward onto ripe tomato while camera-facing smooth bare bamboo wood back remains completely smooth with zero bristles on top face', video_prompt: '0-3s side-profile tomato test showing smooth wood back facing camera and bristles downward', negative_constraints: ['no double-sided bristles', 'no bristles on top/opposite wood face'] },
    { id: 'C02', hook_id: 'H02', concept: 'K1', meat_id: 'M3', cta_id: 'C2', awareness: 'Problem Aware', verbal_style: 'Question', visual_hook: 'pattern-interrupt frame-1', visual_family: 'Back Reach Ergonomics', truc_doi: 'goc_hinh', psychology: ['dong_cam'], subtitle: 'Vùng giữa lưng tay không với tới', hook_text: 'Điểm giữa lưng nơi tay bạn không bao giờ chạm tới khi tắm', reference_slots: [4, 6, 7], requires_unverified_claim: false, score: { S: 8, C: 8, O: 8, R: 9, E: 8 }, image_prompt: 'Full 41cm bamboo brush reach demo', video_prompt: 'Full reach demo', negative_constraints: ['no short handle'] },
    { id: 'C03', hook_id: 'H03', concept: 'K2', meat_id: 'M2', cta_id: 'C1', awareness: 'Solution Aware', verbal_style: 'Lists/Steps', visual_hook: 'hands-only POV', visual_family: 'Pre-Shower Dry Brush POV', truc_doi: 'meat', psychology: ['to_mo'], subtitle: 'Hai phút chải khô trước khi tắm', hook_text: 'Ba bước chải khô nhẹ nhàng trước khi bước vào vòi sen', reference_slots: [4, 6, 7], requires_unverified_claim: false, score: { S: 8, C: 9, O: 8, R: 8, E: 8 }, image_prompt: 'Side-profile hands-only POV pressing single-sided cream bristles inward against shoulder skin with visible contact-edge fringe while smooth bare bamboo back faces camera with zero bristles on top wood face', video_prompt: '3-step routine with bristles inward and smooth bamboo back facing camera', negative_constraints: ['no detachable head', 'no bristles on top/opposite wood face'] },
    { id: 'C04', hook_id: 'H04', concept: 'K3', meat_id: 'M4', cta_id: 'C2', awareness: 'Product Aware', verbal_style: 'Command', visual_hook: 'unboxing ASMR', visual_family: 'Retail Box Reveal ASMR', truc_doi: 'claim', psychology: ['tin_tuong'], subtitle: 'Mở hộp trắng xanh cam Sương Mềm', hook_text: 'Nghe tiếng mở hộp Sương Mềm và chạm thử đầu lông kem mịn', reference_slots: [3, 4, 6, 7], requires_unverified_claim: false, score: { S: 8, C: 8, O: 9, R: 8, E: 8 }, image_prompt: 'Unboxing white blue orange Suong Mem box', video_prompt: 'ASMR unboxing', negative_constraints: ['no kraft box'] },
    { id: 'C05', hook_id: 'H05', concept: 'K3', meat_id: 'M1', cta_id: 'C1', awareness: 'Most Aware', verbal_style: 'Exclamation', visual_hook: 'price reveal cuối', visual_family: 'Hanging Loop Bathroom Aesthetic', truc_doi: 'cta', psychology: ['hanh_dong'], subtitle: 'Treo gọn khô nhanh sau khi tắm', hook_text: 'Dây treo cotton + cán tre liền mảnh gọn gàng cho phòng tắm tối giản', reference_slots: [4, 6, 7], requires_unverified_claim: false, score: { S: 8, C: 8, O: 9, R: 8, E: 8 }, image_prompt: 'Brush hanging by cotton loop on warm stone wall', video_prompt: 'Hanging reveal + CTA', negative_constraints: ['no double bristles'] },
    { id: 'C06', hook_id: 'H06', concept: 'K2', meat_id: 'M2', cta_id: 'C2', awareness: 'Solution Aware', verbal_style: 'Narrative', visual_hook: 'before/after split', visual_family: 'Wet Jute Grip Control', truc_doi: 'goc_hinh', psychology: ['tin_tuong'], subtitle: 'Dây đay quấn đuôi chống trượt khi tắm', hook_text: 'Tay dính bọt xà phòng vẫn giữ chắc đuôi cán nhờ đoạn dây đay nhám', reference_slots: [4, 6, 7], requires_unverified_claim: false, score: { S: 8, C: 9, O: 8, R: 8, E: 8 }, image_prompt: 'Wet hand holding tail jute wrap', video_prompt: 'Jute grip demo', negative_constraints: ['no short handle'] }
  ]
};
const seedGate = evaluateAhmcPack(samplePack);
assert.equal(seedGate.pass, true, `Sample pack should pass AHMC gate: ${seedGate.errors.join('; ')}`);

const sampleBlueprint = {
  blueprint_version: 'chl-clone-blueprint/1.0',
  source_ad: {
    id: '7718500038913150271',
    platform: 'douyin',
    angle_id: 'A9',
    title: '就这样直接看效果吧主打就是一个真实#洗澡刷背神器-#搓澡',
    brand: '沐言好物店',
    url: 'https://m.douyin.com/share/video/7718500038913150271',
    duration_s: 22,
    win_index: 75,
    source_provenance: 'Douyin public index (2026-12-13) · 3,211 likes'
  },
  product_fit: {
    fit_score: 94,
    why_cloneable: 'Cùng sản phẩm bàn chải chà lưng tắm, thắng bằng proof trực diện không vòng vo (A9 + A4 + A2).',
    s0_truth_mapping: ['Cán tre liền mảnh 41cm (tỷ lệ cán ~3× đầu)', 'Vòng cổ trắng mờ 4mm', '1 mặt lông kem mịn duy nhất'],
    forbidden_claims_filtered: ['Bỏ mọi mô tả đầu tháo rời / refill 49k vì S0 là 1 mảnh liền cán']
  },
  cinematography_dna: {
    visual_style: 'Raw Handheld Proof Demo (Douyin Real-Test)',
    color_world: 'Warm Travertine + Honey Bamboo Natural Daylight',
    camera_energy: 'Close handheld POV -> Pull-back full-length reveal',
    pacing: 'Fast hook 0-2.5s -> tactile 3-5s proof beats',
    lighting_key: 'Soft diffused bathroom side daylight 4800K',
    focal_depth: 'Shallow macro f/2.2 on bristles, f/4 on full 41cm handle',
    audio_mood: 'Crisp ASMR water & soft bristle brush foley + direct Vietnamese VO',
    platform_fit: '9:16 TikTok VN / Reels / Douyin native'
  },
  narrative_arc: {
    hook_0_3s: 'Đập thẳng bằng khung hình thử thật 0-2.5s: lông kem mềm lướt trên vỏ cà chua chín + bọt mịn, không lời thừa.',
    setup: 'Kéo máy lộ trọn cây cọ liền cán 41cm (tỷ lệ cán ~3× đầu) và vòng cổ trắng mờ 4mm.',
    tension: 'So sánh cảm giác chải dịu nhẹ vs cọ rẻ cứng rát da lưng.',
    resolve: 'Cận cảnh 1 mặt lông kem mịn mật độ dày + tay cầm dây đay chống trơn khi có bọt xà phòng.',
    cta: 'Treo gọn dây cotton lên móc + chốt đơn trực tiếp tại giỏ hàng.'
  },
  scenes: [
    { shot_no: 1, t_start: 0, t_end: 3, role: 'hook', shot_type: 'MCU', camera_angle: '3/4 front-side', camera_move: 'Slow push-in', original_frame_action: 'Direct real-effect opening shot of bath brush foaming/brushing immediately without intro', cloned_product_action: 'Hand gripping tail jute wrap glides single-sided cream bristles of full 41cm Suong Mem bamboo brush across ripe tomato skin untouched', on_screen_text_vi: 'Cứ xem thẳng độ êm thật luôn!', spoken_vi: 'Không nói nhiều, xem thẳng độ êm thật trên vỏ cà chua chín này.', keyframe_prompt: 'Full uncropped 41cm straight honey-amber bamboo bath brush with matte white 4mm collar ring, single-sided cream bristles gently brushing intact red tomato', video_prompt: '0-3s tactile smooth glide of single-sided cream bristles across ripe red tomato', negative_constraints: ['no double-sided bristles', 'no short handle'], reference_slots: [4, 6, 7] },
    { shot_no: 2, t_start: 3, t_end: 8, role: 'context', shot_type: 'MS', camera_angle: 'Eye-level 3/4', camera_move: 'Controlled pull-back', original_frame_action: 'Pull back showing full long-handle reach across the back', cloned_product_action: 'Pull back revealing entire straight 41cm one-piece bamboo handle (handle ~3x head length), white collar ring, and bare flat bamboo back', on_screen_text_vi: 'Cán tre liền mảnh 41cm · 1 mặt lông', spoken_vi: 'Cán tre thẳng liền mảnh dài 41cm, mặt lưng tre phẳng trơn, chỉ 1 mặt lông mềm duy nhất.', keyframe_prompt: 'Full-length 41cm straight bamboo brush held diagonally by tail jute wrap showing smooth bare bamboo back and white collar ring', video_prompt: 'Slow tilt showcasing full 41cm proportion and bare wooden back', negative_constraints: ['no detachable seam', 'no curved handle'], reference_slots: [4, 6, 7] },
    { shot_no: 3, t_start: 8, t_end: 14, role: 'meat', shot_type: 'CU', camera_angle: '45-degree overhead', camera_move: 'Macro pan along handle to jute grip', original_frame_action: 'Hands lathering and gripping handle steadily in wet bathroom', cloned_product_action: 'Wet soapy hand grips 6-7cm coarse tail jute wrap firmly with zero slip while cotton loop hangs cleanly', on_screen_text_vi: 'Quấn dây đay đuôi cán — có bọt vẫn chắc tay', spoken_vi: 'Đuôi cán quấn dây đay nhám, dính bọt xà phòng vẫn cầm chắc tay không trượt.', keyframe_prompt: 'Close-up of wet hand holding tail jute wrap with knotted off-white cotton loop and full honey bamboo shaft visible', video_prompt: 'Macro grip stability demo with water droplets on warm travertine', negative_constraints: ['no extra logo'], reference_slots: [4, 6, 7] },
    { shot_no: 4, t_start: 14, t_end: 19, role: 'proof', shot_type: 'ECU', camera_angle: 'Macro 3/4', camera_move: 'Slow orbit', original_frame_action: 'Close-up texture inspection proving fine dense bristles and smooth finish', cloned_product_action: 'Macro inspection of velvety dense cream bristles seated neatly inside the 4mm matte white collar ring', on_screen_text_vi: 'Lông kem dày mịn · vòng cổ trắng gọn khít', spoken_vi: 'Nhìn cận mật độ lông kem mềm mịn, chạm vào da lưng rất dịu, không rát đỏ.', keyframe_prompt: 'Macro 3/4 close-up of dense cream bristles with 4mm matte white collar ring and smooth honey bamboo edge', video_prompt: 'Macro texture sweep across cream bristle tips', negative_constraints: ['no foreign oil bottle', 'no infographic text'], reference_slots: [4, 6, 7] },
    { shot_no: 5, t_start: 19, t_end: 22, role: 'cta', shot_type: 'MS', camera_angle: 'Eye-level', camera_move: 'Gentle lock-off', original_frame_action: 'Hanging brush neatly after use + direct cart CTA', cloned_product_action: 'Brush hung vertically by knotted off-white cotton loop beside clean white/blue/orange Suong Mem retail box', on_screen_text_vi: 'Treo gọn khô nhanh · Bấm giỏ hàng', spoken_vi: 'Tắm xong treo gọn lên tường cho khô thoáng, bấm giỏ hàng đặt Sương Mềm ngay.', keyframe_prompt: 'Full 41cm bamboo brush hanging vertically beside clean white blue orange Suong Mem 1 chiec box', video_prompt: 'Clean bathroom hang-up and box reveal', negative_constraints: ['no kraft box'], reference_slots: [3, 4, 6, 7] }
  ],
  cloned_concept_variant: {
    concept: 'K1',
    meat_id: 'M1',
    cta_id: 'C1',
    awareness: 'Problem Aware',
    verbal_style: 'Command',
    visual_hook: 'demonstration cut <=2s',
    visual_family: 'Douyin Real-Effect Bath Brush Clone',
    truc_doi: 'Xem thật không vòng vo vs Quảng cáo nói quá',
    psychology: ['to_mo', 'tin_tuong'],
    subtitle: 'Clone 1:1 Douyin #洗澡刷背神器 — Mở đầu bằng proof êm thật 0-3s',
    hook_text: 'Không nói nhiều — nhìn thẳng đầu lông kem Sương Mềm lướt trên vỏ cà chua chín!',
    reference_slots: [4, 6, 7],
    requires_unverified_claim: false,
    score: { S: 9, C: 9, O: 9, R: 9, E: 9 },
    image_prompt: 'Side-profile 3/4 vertical 9:16 editorial real-test shot cloning Douyin bath brush proof framing: full uncropped 41cm straight honey-amber bamboo bath brush (handle ~3x head), 4mm matte white collar ring, hand gripping tail jute wrap with knotted cotton loop, single-sided velvety cream bristles pressed downward onto intact ripe red tomato with visible contact-edge fringe while camera-facing smooth bare bamboo wood back remains completely smooth with zero bristles on top face.',
    video_prompt: '0-3s side-profile direct tactile tomato glide proof with smooth bare wood back facing camera and bristles downward; 3-8s pull-back full 41cm one-piece bamboo handle & bare back; 8-14s wet tail jute grip stability; 14-19s macro cream bristle density; 19-22s hang by cotton loop.',
    negative_constraints: ['no double-sided bristles', 'no bristles on top/opposite wood face', 'no short handle', 'no detachable head', 'no foreign bottle', 'no infographic text']
  }
};

const val = validateCloneBlueprint(sampleBlueprint);
assert.equal(val.valid, true, `Blueprint should be valid, got errors: ${val.errors.join('; ')}`);

const merged = mergeClonedVariantIntoAhmcPack(samplePack, val.blueprint, 'clbp_unit');
assert.equal(merged.deployedConceptId, 'C07', 'Should assign next clean concept ID C07');
assert.equal(merged.gate.pass, true, `Merged pack must pass AHMC gate: ${JSON.stringify(merged.gate.errors)}`);

// 4. Full Worker + D1 + MCP round-trip test
const db = new DatabaseSync(':memory:');
db.exec(`
  CREATE TABLE production_projects (id TEXT PRIMARY KEY, name TEXT, product TEXT, market TEXT, status TEXT);
  CREATE TABLE workflow_sources (id TEXT PRIMARY KEY, project_id TEXT, kind TEXT, filename TEXT, source_slot INTEGER);
  CREATE TABLE evg_handoffs (id TEXT PRIMARY KEY, project_id TEXT, payload_json TEXT, created_at INTEGER);
`);
db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0013_angle_radar.sql'), 'utf8'));
db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0015_ahmc_concept_packs.sql'), 'utf8'));
db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0016_clone_blueprints.sql'), 'utf8'));

db.prepare('INSERT INTO production_projects VALUES (?, ?, ?, ?, ?)').run('proj_1', 'Sương Mềm Pro', 'TM-SUONGMEM-PRO', 'VN', 'active');
db.prepare('INSERT INTO workflow_sources VALUES (?, ?, ?, ?, ?)').run('src_4', 'proj_1', 'product', 'slot4.jpg', 4);
db.prepare(
  'INSERT INTO ahmc_concept_packs (id, project_id, sku, pack_version, skill, author, pack_json, gate_json, gate_pass, origin, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)'
).run(
  'ahmc_seed', 'proj_1', 'TM-SUONGMEM-PRO', 'chl-ahmc-concept-pack/1.0', 'ad-hook-meat-cta-engine@1.1-hub',
  'seed', JSON.stringify(samplePack), JSON.stringify(evaluateAhmcPack(samplePack)), 'api_token', 1700000000
);

class Statement {
  constructor(sql, values = []) { Object.assign(this, { sql, values }); }
  bind(...values) { return new Statement(this.sql, values); }
  async first() { return db.prepare(this.sql).get(...this.values) || null; }
  async all() { return { results: db.prepare(this.sql).all(...this.values) }; }
  async run() { const r = db.prepare(this.sql).run(...this.values); return { success: true, meta: { changes: Number(r.changes) } }; }
}

const TEST_TOKEN = 'evg-clone-test-token-1234567890abcdef';
const env = {
  AUTH_DB: { prepare: (sql) => new Statement(sql) },
  EVG_TOKEN: TEST_TOKEN,
  ASSETS: {
    async fetch(req) {
      if (new URL(req.url).pathname === '/winning-angles.json') {
        return new Response(JSON.stringify(radarData), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('not found', { status: 404 });
    }
  }
};

// Verify 38 MCP tools registered
assert.equal(TOOLS.length, 38, `Expected 38 MCP tools, got ${TOOLS.length}`);

const mockFetch = async (url, init) => worker.fetch(new Request(url, init), env);
const deps = { fetchImpl: mockFetch, env: { EVG_TOKEN: TEST_TOKEN, HOOKLAB_BASE_URL: 'https://studio.example' } };

// MCP recommend
const recRpc = await handleJsonRpc({ id: 1, method: 'tools/call', params: { name: 'chl_recommend_clone_angles', arguments: { project_id: 'proj_1' } } }, deps);
const recRes = JSON.parse(recRpc.result.content[0].text);
assert.equal(recRes.ok, true);
assert.ok(recRes.recommendations.recommendedAds.length >= 6);

// MCP push blueprint
const pushRpc = await handleJsonRpc({ id: 2, method: 'tools/call', params: { name: 'chl_push_clone_blueprint', arguments: { project_id: 'proj_1', blueprint: sampleBlueprint } } }, deps);
const pushRes = JSON.parse(pushRpc.result.content[0].text);
assert.equal(pushRes.ok, true);
assert.ok(pushRes.id.startsWith('clbp_'));

// MCP deploy blueprint -> AHMC concept pack C07
const depRpc = await handleJsonRpc({ id: 3, method: 'tools/call', params: { name: 'chl_deploy_clone_concept', arguments: { blueprint_id: pushRes.id } } }, deps);
const depRes = JSON.parse(depRpc.result.content[0].text);
assert.equal(depRes.ok, true);
assert.equal(depRes.deployedConceptId, 'C07');
assert.equal(depRes.gate.pass, true);

// Verify list reflects status='deployed'
const listRpc = await handleJsonRpc({ id: 4, method: 'tools/call', params: { name: 'chl_list_clone_blueprints', arguments: { project_id: 'proj_1' } } }, deps);
const listRes = JSON.parse(listRpc.result.content[0].text);
assert.equal(listRes.blueprints.length, 1);
assert.equal(listRes.blueprints[0].status, 'deployed');
assert.equal(listRes.blueprints[0].deployedConceptId, 'C07');

console.log('CLONE_BLUEPRINT_TEST_OK', { tools: TOOLS.length, deployedConceptId: depRes.deployedConceptId, recommendedCount: recRes.recommendations.recommendedAds.length });
