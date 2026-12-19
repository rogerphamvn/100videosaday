import assert from 'node:assert/strict';
import {
  auditPromptPhysicsContradiction,
  classifySourceRole,
  orderSourcesForPhysics
} from '../integrations/pass-e-physics.mjs';
import { compileMediaInput } from '../integrations/media-providers.mjs';
import { handleJsonRpc, TOOLS } from '../mcp/creative-hook-lab-mcp.mjs';

const TINY_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const sampleSources = [
  { source_slot: 8, kind: 'product', filename: 'S0_08_Cutout_Front_RoundHead.jpg', data_url: TINY_PNG },
  { source_slot: 9, kind: 'product', filename: 'S0_09_Cutout_Angle_RoundHead.jpg', data_url: TINY_PNG },
  { source_slot: 10, kind: 'product', filename: 'S0_10_Crisp34_Collar_Jute_Loop.jpg', data_url: TINY_PNG },
  { source_slot: 11, kind: 'product', filename: 'S0_11_BackFace_HandScale.jpg', data_url: TINY_PNG }
];

const slotMeta = [
  { slot: 8, use: 'product_front_round_head', notes: 'Mặt lông trước' },
  { slot: 9, use: 'product_34_bristle_thickness', notes: 'Góc 3/4 mặt lông' },
  { slot: 10, use: 'product_detail_collar_jute_loop', notes: 'Vòng cổ trắng + dây đay' },
  { slot: 11, use: 'product_backface_hand_scale', notes: 'Mặt lưng gỗ tre nhẵn không lông' }
];

const productLock = {
  identity: 'Sương Mềm — Cây Chà Lưng 40cm 1 mặt lông kem 0.08mm',
  geometry: ['1 mặt đệm lông dày mịn; mặt lưng đối diện bằng gỗ tre tự nhiên nhẵn trơn không có lông'],
  materials: ['Tre tự nhiên màu vàng mật ong'],
  distinctiveFeatures: ['Vòng cổ trắng mờ 4mm'],
  packaging: [],
  logo: [],
  exactText: [],
  referenceSlotMeta: slotMeta,
  useOrientation: {
    contactFace: '1 mặt lông kem 0.08mm chạm vỏ cà chua',
    oppositeFace: 'Mặt lưng gỗ tre vàng mật ong phẳng nhẵn tuyệt đối không có lông',
    failCondition: 'REJECT nếu xuất hiện lông 2 mặt'
  }
};

// 1. Contact scene MUST reorder S0 #11 BackFace FIRST and cap front cutouts to <= 2 (killing 3-vs-1 bias)
const ordered = orderSourcesForPhysics(sampleSources, {
  promptText: 'Low eye-level side-profile macro: brush head gently glides across a glossy ripe red tomato resting in a dish.',
  productLock,
  referenceSlotMeta: slotMeta
});
assert.equal(ordered.contactScene, true);
assert.equal(ordered.singleSided, true);
assert.equal(ordered.reorderedForBackFace, true);
assert.equal(ordered.ordered[0].source_slot, 11, 'BackFace S0 #11 MUST be placed FIRST (<Picture 1>) on contact scenes');
assert.equal(ordered.ordered.length, 3, 'Front cutouts must be capped to <=2 so BackFace is never outnumbered 3-to-1');
assert.equal(classifySourceRole(ordered.ordered[0], ordered.slotMetaMap).code, 'SMOOTH_WOOD_BACK');

// 2. Compiled GPT Image 2.5 prompt MUST open with English HARD PHYSICAL ANATOMY LOCK + explicit side labels
const pair = {
  megaPrompt: {
    mediaType: 'image',
    productLock,
    strategy: { objective: 'C01', audience: { statement: 'VN' }, motivator: { statement: 'soft' }, painPoint: { statement: 'harsh' }, useCase: { statement: 'tomato' }, hook: { mechanism: 'demo', promise: 'soft' } },
    taste: { direction: 'editorial', mood: ['warm'], palette: ['cream'], lighting: ['daylight'], photography: ['macro'], antiGenericRules: [] },
    creative: {
      scene: 'Low eye-level side-profile macro: hand on tail jute wrap gently presses underside bristles across a ripe red tomato; solid smooth bare bamboo wood cap on top with zero bristles on top.',
      composition: '9:16',
      camera: 'low eye-level side-profile',
      subjectAction: 'brushing tomato',
      supportingProps: ['travertine'],
      textOverlays: []
    },
    output: { aspectRatio: '9:16', widthPx: 1080, heightPx: 1920, colorSpace: 'sRGB' }
  },
  negativePrompt: {
    constraints: [{ severity: 'hard', category: 'product_geometry', instruction: 'double-sided bristles on both faces of head' }]
  }
};

const compiled = compileMediaInput(pair, { provider: 'apimart', mediaType: 'image', modelId: 'gpt-image-2.5-flare', parameters: { aspectRatio: '9:16', resolution: '1k' } }, sampleSources);
assert.equal(compiled.image_urls.length, 3, 'Compiled image_urls must match reordered physics refs (1 back + 2 front)');
assert.ok(compiled.prompt.startsWith('=== HARD PHYSICAL ANATOMY LOCK (PASS E++'), 'English Pass E++ physics lock must be at the very top of compiled prompt');
assert.match(compiled.prompt, /<Picture 1>.*\[SMOOTH_WOOD_BACK\]/);
assert.match(compiled.prompt, /<Picture 2>.*\[SINGLE_SIDED_FRONT\]/);
assert.match(compiled.prompt, /NO PACKAGING BOX IN SCENE/, 'Non-packaging scene without box S0 photo MUST explicitly forbid hallucinating any retail box');

// 2b. Non-packaging scene MUST strip box descriptions from identity/materials/distinctiveFeatures so video models never hallucinate a fake box!
const pairWithBoxText = structuredClone(pair);
pairWithBoxText.megaPrompt.productLock.identity = 'Sương Mềm — Cây Chà Lưng 40cm, hộp bán lẻ giấy trắng Tinh Mơ SƯƠNG MỀM 1 chiếc';
pairWithBoxText.megaPrompt.productLock.materials = ['Tre tự nhiên', 'Bao bì chính thức (S0 #13/#14): hộp giấy trắng Tinh Mơ SƯƠNG MỀM'];
pairWithBoxText.megaPrompt.productLock.distinctiveFeatures = ['Vòng cổ trắng 4mm', 'Hộp giấy trắng bán lẻ Tinh Mơ SƯƠNG MỀM'];
const compiledNoBox = compileMediaInput(pairWithBoxText, { provider: 'apimart', mediaType: 'image', modelId: 'gpt-image-2.5-flare', parameters: { aspectRatio: '9:16', resolution: '1k' } }, sampleSources);
assert.doesNotMatch(compiledNoBox.prompt, /Bao bì chính thức/i, 'Box text MUST be stripped when no packaging S0 ref is supplied');
assert.doesNotMatch(compiledNoBox.prompt, /hộp bán lẻ/i, 'Box text in identity MUST be stripped when no packaging S0 ref is supplied');

// 2c. Packaging scene WITH S0 #13 MUST keep PACKAGING BOX FIDELITY LOCK & label <Picture K> [PACKAGING_BOX]
const sourcesWithBox = [
  ...sampleSources,
  { source_slot: 13, kind: 'packaging', filename: 'S0_13_Box_Standing_SuongMem.jpg', data_url: TINY_PNG }
];
const compiledWithBox = compileMediaInput(pairWithBoxText, { provider: 'apimart', mediaType: 'image', modelId: 'gpt-image-2.5-flare', parameters: { aspectRatio: '9:16', resolution: '1k' } }, sourcesWithBox);
assert.match(compiledWithBox.prompt, /\[PACKAGING_BOX\]/, 'Packaging S0 #13 MUST be labeled [PACKAGING_BOX]');
assert.match(compiledWithBox.prompt, /PACKAGING BOX FIDELITY LOCK.*height ≈ 3\.5x width/i, 'Packaging scene MUST enforce exact 3.5:1 vertical white box geometry');

// 3. Contradiction audit catches ambiguous tomato-contact prompt that omits smooth-wood-top + no-top-bristles
const badAudit = auditPromptPhysicsContradiction(
  'Close-up: wide circular round brush head gently glides across a glossy ripe red tomato.',
  { identity: productLock.identity, geometry: productLock.geometry, use_orientation: productLock.useOrientation }
);
assert.equal(badAudit.ok, false, 'Ambiguous contact prompt without explicit smooth-wood-top & no-top-bristles lock must fail physics audit');

const goodAudit = auditPromptPhysicsContradiction(
  'Low eye-level side-profile shot: solid smooth bare bamboo wood cap facing up with zero bristles on top, bristles only on the underside touching the ripe red tomato.',
  { identity: productLock.identity, geometry: productLock.geometry, use_orientation: productLock.useOrientation }
);
assert.equal(goodAudit.ok, true);

// 4. Verify MCP tool #30 chl_vision_qa_asset routes properly
assert.equal(TOOLS.length, 33);
assert.ok(TOOLS.some((t) => t.name === 'chl_vision_qa_asset'));
let hitUrl = '';
const rpc = await handleJsonRpc(
  { id: 301, method: 'tools/call', params: { name: 'chl_vision_qa_asset', arguments: { job_id: 'mjob_bad_123' } } },
  {
    env: { EVG_TOKEN: 'test-token-1234567890' },
    fetchImpl: async (url) => {
      hitUrl = url;
      return { ok: true, status: 200, json: async () => ({ ok: true, qa: { pass: false, hardFails: ['double_sided_bristles'] } }) };
    }
  }
);
assert.equal(rpc.result.isError, undefined);
assert.match(hitUrl, /\/api\/integrations\/mcp\/media\/mjob_bad_123\/vision-qa$/);

console.log('PASS E++ PHYSICS COMPILER & VISION QA GATE TESTS PASSED');
