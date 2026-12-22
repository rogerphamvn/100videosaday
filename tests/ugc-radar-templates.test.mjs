import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  DEFAULT_UGC_HOST_PACK,
  UGC_PRODUCT_SLOT_SCHEMA,
  UGC_RADAR_TEMPLATES,
  compileUgcTemplateForProduct,
  extractProductSlotsFromProject,
  renderUgcBlueprintMarkdown
} from '../integrations/ugc-radar-templates.mjs';
import { handleUgcTemplatesApi } from '../cloudflare/angle-radar-api.mjs';

const THREE_INDUSTRY_SKUS = [
  {
    product_name: 'Cọ Tắm Tre Tự Nhiên Sương Mềm',
    category_key: 'body_care',
    core_benefit: 'chà sạch dịu nhẹ, không gây rát da',
    key_spec_fact: 'cán tre liền khối 40 cm, đầu tròn 8,5 cm, sợi 0,08 mm',
    s0_ref_anchor: 'S0_03/04/05/06 (L/D <= 3.55x, chiều dài <= 0.95x hộp)',
    contact_face_mode: 'single_sided_down',
    proof_test_prop: 'quả đào chín mềm',
    competitor_contrast: 'cọ nhựa cứng rẻ tiền',
    honest_limitation: 'cán liền khối 40 cm không gấp bỏ túi du lịch được',
    forbidden_claims: 'Pro, trị mụn, viêm nang lông, tháo rời, thay đầu'
  },
  {
    product_name: 'Chảo Gốm Sứ Sáng 24 cm',
    category_key: 'kitchenware',
    core_benefit: 'chiên ít dầu, lật gọn và dễ rửa sạch',
    key_spec_fact: 'đường kính 24 cm, đáy từ phẳng dày 4 mm, phủ gốm không PTFE',
    s0_ref_anchor: 'S0_pan_top/side/bottom (đường kính 24 cm, tay cầm 18 cm)',
    contact_face_mode: 'interior_up',
    proof_test_prop: 'quả trứng chiên ít dầu và khăn giấy lau',
    competitor_contrast: 'chảo phủ cũ dễ bong tróc',
    honest_limitation: 'không dùng miếng cước sắt chà mạnh lên lòng chảo',
    forbidden_claims: 'vĩnh viễn không dính, miễn nhiễm trầy, chữa bệnh'
  },
  {
    product_name: 'Máy Massage Cổ Không Dây ZenAir',
    category_key: 'home_gadget',
    core_benefit: 'thư giãn cơ cổ gáy nhẹ nhàng sau giờ làm việc',
    key_spec_fact: 'trọng lượng 180 g, 3 mức lực êm, sạc cổng Type-C',
    s0_ref_anchor: 'S0_neck_front/side (khung chữ U 180 g ôm sát gáy)',
    contact_face_mode: 'curved_wrap_neck',
    proof_test_prop: 'cân tiểu ly 180 g và góc đeo thực tế tại bàn làm việc',
    competitor_contrast: 'đai cầm tay nặng vướng dây điện',
    honest_limitation: 'không dùng trực tiếp khi vùng cổ đang có vết thương hở',
    forbidden_claims: 'chữa thoát vị, thoái hóa đốt sống, trị bệnh cột sống'
  }
];

test('UGC Radar catalog provides 8 single-purpose product-agnostic templates covering Top Win angles & 4 VN GAPs', () => {
  assert.equal(UGC_RADAR_TEMPLATES.length, 8);
  assert.equal(UGC_PRODUCT_SLOT_SCHEMA.length, 10);
  assert.equal(DEFAULT_UGC_HOST_PACK.character_id, 'char_minh_an_c1');

  const ids = UGC_RADAR_TEMPLATES.map((t) => t.id);
  assert.deepEqual(ids, ['UGC-T01', 'UGC-T02', 'UGC-T03', 'UGC-T04', 'UGC-T05', 'UGC-T06', 'UGC-T07', 'UGC-T08']);

  // Ensure VN Radar GAP angles A10, A13, A16, A17 are all explicitly covered across the 8 templates
  const allAngles = new Set(UGC_RADAR_TEMPLATES.flatMap((t) => t.radar_angles));
  for (const gap of ['A8', 'A10', 'A13', 'A16', 'A17', 'A12', 'A7', 'A9', 'A15', 'A4']) {
    assert.ok(allAngles.has(gap), `8-template library must cover Radar angle ${gap}`);
  }

  // Zero hardcoded brand strings in template definitions
  const serialized = JSON.stringify(UGC_RADAR_TEMPLATES);
  assert.doesNotMatch(serialized, /Tinh Mơ|Sương Mềm|TM-SUONGMEM/iu);
});

test('All 8 UGC templates compile cleanly (24/24) across 3 distinct industries with zero leaks and clean Cam A', () => {
  let count = 0;
  for (const sku of THREE_INDUSTRY_SKUS) {
    for (const tpl of UGC_RADAR_TEMPLATES) {
      const bp = compileUgcTemplateForProduct(tpl.id, sku, { priceAllowed: false, budgetCapUsd: 6.5 });
      assert.equal(bp.ok, true);
      assert.equal(bp.pass, true, `${tpl.id} x ${sku.category_key} failed: ${JSON.stringify(bp.hard_gates_report.errors)}`);
      assert.equal(bp.status, 'BLUEPRINT_READY_DRY_RUN_0USD');
      assert.equal(bp.gate0_creative_charter.rule22b_locks.cam_a_mg_count, 0);
      assert.equal(bp.gate0_creative_charter.rule22b_locks.subtitle_cx, 540);
      assert.equal(bp.gate0_creative_charter.rule22b_locks.subtitle_max_box_w, 720);
      assert.equal(bp.mega_prompts_json.length, bp.storyboard_and_vo.length);
      assert.equal(bp.negative_prompts_json.length, bp.storyboard_and_vo.length);

      const md = renderUgcBlueprintMarkdown(bp);
      assert.match(md, /Blueprint \/ Dry-Run \(\$0\.00\)/u);
      assert.doesNotMatch(md, /\{\{[^{}]+\}\}/u);
      count += 1;
    }
  }
  assert.equal(count, 24);
});

test('4 Hard Gates deterministically block cross-industry leaks, TT 06 medical claims, hardcoded prices, and budget cap overflow', () => {
  const badSku = {
    ...THREE_INDUSTRY_SKUS[1],
    core_benefit: 'chữa khỏi đau dạ dày giá chỉ 199k, chà lưng siêu đỉnh'
  };
  const blocked = compileUgcTemplateForProduct('UGC-T02', badSku, { priceAllowed: false, budgetCapUsd: 6.5 });
  assert.equal(blocked.ok, true);
  assert.equal(blocked.pass, false);
  assert.equal(blocked.status, 'GATE_BLOCKED');
  const codes = blocked.hard_gates_report.errors.map((e) => e.code);
  assert.ok(codes.includes('CROSS_INDUSTRY_LEAK'));
  assert.ok(codes.includes('FORBIDDEN_CLAIM_OR_AI_SLOP_DETECTED'));
  assert.ok(codes.includes('HARDCODED_PRICE_FORBIDDEN'));

  const capBlocked = compileUgcTemplateForProduct('UGC-T01', THREE_INDUSTRY_SKUS[0], { budgetCapUsd: 2.0 });
  assert.equal(capBlocked.pass, false);
  assert.ok(capBlocked.hard_gates_report.errors.some((e) => e.code === 'BOM_EXCEEDS_BUDGET_CAP'));

  const missingBlocked = compileUgcTemplateForProduct('UGC-T04', { product_name: 'Mẫu thử' });
  assert.equal(missingBlocked.pass, false);
  assert.ok(missingBlocked.hard_gates_report.errors.some((e) => e.code === 'MISSING_REQUIRED_SLOTS'));
});

test('extractProductSlotsFromProject maps generic project context without hardcoded brands', () => {
  const prefill = extractProductSlotsFromProject({
    brandName: 'NordCook',
    skuName: 'Chảo Gốm 24cm',
    keySpecs: ['Đường kính 24cm', 'Đáy từ 4mm'],
    proofPoints: ['Chiên ít dầu dễ rửa'],
    corePain: 'Chảo thường nhanh bong tróc',
    s0PhotoCount: 5
  });
  assert.equal(prefill.product_name, 'NordCook · Chảo Gốm 24cm');
  assert.equal(prefill.category_key, 'kitchenware');
  assert.equal(prefill.contact_face_mode, 'interior_up');
  assert.match(prefill.s0_ref_anchor, /5 ảnh gốc S0/u);
});

test('handleUgcTemplatesApi serves GET catalog and POST compile Dry-Run blueprints cleanly', async () => {
  const getRes = await handleUgcTemplatesApi(new Request('https://example.test/api/ugc-templates'), {}, 'session_ui', '/api/ugc-templates');
  assert.equal(getRes.status, 200);
  const getJson = await getRes.json();
  assert.equal(getJson.ok, true);
  assert.equal(getJson.templates.length, 8);
  assert.equal(getJson.productSlotSchema.length, 10);

  const postRes = await handleUgcTemplatesApi(
    new Request('https://example.test/api/ugc-templates/compile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        templateId: 'UGC-T04',
        productSlots: THREE_INDUSTRY_SKUS[2],
        options: { priceAllowed: false, budgetCapUsd: 6.5 }
      })
    }),
    {},
    'session_ui',
    '/api/ugc-templates/compile'
  );
  assert.equal(postRes.status, 200);
  const postJson = await postRes.json();
  assert.equal(postJson.ok, true);
  assert.equal(postJson.blueprint.pass, true);
  assert.equal(postJson.blueprint.template_id, 'UGC-T04');
  assert.match(postJson.markdown, /Máy Massage Cổ Không Dây ZenAir/u);
});

test('angle-radar.js mounts #ugcTemplateStudioPanel with honest Dry-Run boundary, keyboard navigation, and zero fake render CTA', async () => {
  const src = await readFile(new URL('../prototype-v2/angle-radar.js', import.meta.url), 'utf8');
  assert.match(src, /panel\.id\s*=\s*"ugcTemplateStudioPanel"/u);
  assert.match(src, /Thư Viện Template UGC Cắm Sản Phẩm Chạy Ngay/u);
  assert.match(src, /Blueprint \/ Dry-Run \(\$0\) — Chưa tạo media\/render MP4/u);
  assert.match(src, /\/api\/ugc-templates\/compile/u);
  assert.match(src, /ArrowDown/u);
  assert.doesNotMatch(src, /Render MP4 ngay/iu);
});
