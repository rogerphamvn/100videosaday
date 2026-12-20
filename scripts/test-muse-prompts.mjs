import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import {
  autoSelectMusePreset,
  buildMuseCinematographyBlock,
  buildMusePromptKitSummary,
  listMusePresets,
  listMuseTopics,
  MUSE_CINEMATOGRAPHY_RULES,
  MUSE_REPO_META
} from '../integrations/muse-video-prompts.mjs';
import { EXPLAINER_STYLES, recommendExplainerStyles, searchExplainerStyles } from '../integrations/explainer-styles-catalog.mjs';
import { compileCanonicalPrompt } from '../integrations/media-providers.mjs';
import { handleJsonRpc, TOOLS } from '../mcp/creative-hook-lab-mcp.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 1. Catalog metadata, 9 topics, 6 rules, 18 product-agnostic visual presets
assert.equal(MUSE_REPO_META.license, 'MIT');
assert.equal(MUSE_REPO_META.totalPrompts, 126);
assert.equal(listMuseTopics().length, 9);
assert.equal(MUSE_CINEMATOGRAPHY_RULES.length, 6);
const allPresets = listMusePresets();
assert.equal(allPresets.length, 18, `Expected 18 curated Muse presets, got ${allPresets.length}`);

// Zero product-bias check + 18/18 real local visual previews present on disk
for (const p of allPresets) {
  const combined = `${p.titleVi} ${p.visualCueVi} ${p.commercialUseCase} ${p.cameraGrammar} ${p.lightingRealism} ${p.microBeatCadence}`;
  assert.doesNotMatch(
    combined,
    /Tinh Mơ|Sương Mềm|cây chà lưng|chà lưng|40cm|0\.08mm|vỏ cà chua|xà bông pH 5\.5|dây đay/iu,
    `Muse preset ${p.slug} must stay 100% product-agnostic (zero single-product bias)`
  );
  assert.ok(p.previewUrl && p.previewUrl.startsWith('/style-previews/muse/'), `Preset ${p.slug} must expose previewUrl`);
  const localFile = path.join(REPO_ROOT, 'prototype-v2', p.previewUrl.replace(/^\//, ''));
  assert.ok(existsSync(localFile), `Missing local animated preview file for Muse preset ${p.slug}: ${localFile}`);
}

// All 132 Explainer styles must expose previewUrl + exist on disk + adapt recommendations to any product
assert.equal(EXPLAINER_STYLES.length, 132);
const expSearch = searchExplainerStyles({ limit: 132 });
for (const st of expSearch.styles) {
  assert.ok(st.previewUrl && st.previewUrl.startsWith('/style-previews/explainer/'));
  const localFile = path.join(REPO_ROOT, 'prototype-v2', st.previewUrl.replace(/^\//, ''));
  assert.ok(existsSync(localFile), `Missing local animated preview file for Explainer style ${st.id}: ${localFile}`);
}
const recSaas = recommendExplainerStyles({ productName: 'AI Cloud CRM SaaS Dashboard', limit: 3 });
const recCookware = recommendExplainerStyles({ productName: 'Chảo gang chống dính cao cấp gia dụng bếp', limit: 3 });
assert.equal(recSaas.length, 3);
assert.equal(recCookware.length, 3);
assert.notEqual(recSaas[0].id, recCookware[0].id, 'Explainer recommender must adapt dynamically to different product domains');

// Ensure every single one of the 9 topics has >= 1 curated commercial preset
for (const t of listMuseTopics()) {
  const matched = listMusePresets({ topicSlug: t.slug });
  assert.ok(matched.length >= 1, `Topic ${t.slug} must have at least 1 commercial preset`);
}

// 2. Deterministic Radar Angle & Template auto-matching
const pickDemo = autoSelectMusePreset({
  title: 'Test Vỏ Cà Chua Chín — Chứng Minh Độ Êm Sợi 0.08 mm',
  radar_inspiration: { angle_id: 'A9' }
}, { templateId: 'tpl-product-demo-3d', ratio: '9:16' });
assert.equal(pickDemo.preset.topicSlug, 'fashion-closeup-video');

const pickCompare = autoSelectMusePreset({
  title: 'So sánh cây cán ngắn mỏi vai vs Tre thẳng 40cm — Combo 329K',
  radar_inspiration: { angle_id: 'A5' }
}, { templateId: 'tpl-split-compare', ratio: '9:16' });
assert.equal(pickCompare.preset.topicSlug, 'transitions-outfit-change');

// 3. Zero demo-wardrobe/snow leakage & Pass E++ ALWAYS stays index 0 in compileCanonicalPrompt()
const compiledBlock = buildMuseCinematographyBlock({
  mediaType: 'video',
  promptText: 'Test cà chua chín macro sợi mềm 0.08mm',
  angleId: 'A9',
  templateId: 'tpl-product-demo-3d',
  ratio: '9:16',
  durationS: 15
});
const blockText = compiledBlock.lines.join('\n');
assert.match(blockText, /MUSE CINEMATOGRAPHY & REALISM GRAMMAR/);
assert.match(blockText, /Real-time 1x speed/i);
assert.match(blockText, /PRODUCT-FIRST BOUNDARY/i);
assert.doesNotMatch(blockText, /down[- ]jacket|maid|stiletto|snowfield|white[- ]hat|subway|pajamas/i, 'Muse cinematography block must NEVER leak unrelated demo clothing or locations even via slugs');

const promptPair = {
  megaPrompt: {
    mediaType: 'video',
    productLock: {
      identity: 'Cây chà lưng tre tự nhiên 1 mặt lông Sương Mềm Tinh Mơ',
      geometry: 'Đầu tròn 8.5cm, 1 mặt lông kem 0.08mm, mặt lưng gỗ tre nhẵn tuyệt đối, cán thẳng 40cm liền khối',
      materials: 'Tre sấy carbon + lông sợi PBT 0.08mm + dây đay + dây cotton',
      distinctiveFeatures: ['1 mặt lông duy nhất', 'vòng nhựa trắng 4mm'],
      packaging: 'Hộp giấy trắng Tinh Mơ Sương Mềm',
      logo: 'Tinh Mơ',
      exactText: 'SƯƠNG MỀM'
    },
    creative: {
      durationS: 15,
      fps: 30,
      continuityRules: ['Keep bamboo brush geometry identical'],
      audioPolicy: { voiceover: 'none', ambient: 'subtle' },
      shots: [{
        shotId: 'S1',
        startS: 0,
        endS: 15,
        visual: 'Brushing gently over ripe red tomato skin in sunlit bathroom',
        camera: 'Low eye-level 3/4 side profile',
        action: 'Gentle circular glide',
        continuity: ['Smooth wood cap faces up'],
        audio: [],
        textOverlays: []
      }]
    },
    taste: {
      direction: 'Editorial tactile skincare demo',
      mood: 'Warm calm morning',
      palette: 'Warm bamboo & cream',
      lighting: 'Morning window light',
      photography: 'Natural live action',
      antiGenericRules: ['No CGI plastic look']
    },
    output: { aspectRatio: '9:16', widthPx: 720, heightPx: 1280, colorSpace: 'sRGB' }
  },
  negativePrompt: { constraints: [] }
};

const compiledVideo = compileCanonicalPrompt(promptPair, [
  { sourceSlot: 11, kind: 'product', filename: 'S0_11_BackFace_SmoothWood.jpg' },
  { sourceSlot: 8, kind: 'product', filename: 'S0_08_Cutout_Front.jpg' }
]);
const passEIdx = compiledVideo.indexOf('=== HARD PHYSICAL ANATOMY LOCK (PASS E++');
const museIdx = compiledVideo.indexOf('=== MUSE CINEMATOGRAPHY & REALISM GRAMMAR');
assert.ok(passEIdx === 0, 'Pass E++ Physical Lock MUST remain at index 0 ahead of Muse');
assert.ok(museIdx > passEIdx, 'Muse Cinematography Grammar must be automatically injected after Pass E++');
assert.match(compiledVideo, /NO PACKAGING BOX IN SCENE/);
assert.match(compiledVideo, /CRITICAL \[muse_anti_plastic\] no digital zoom, no whip pans/);

// 4. Verify MCP Tool #33 chl_search_muse_prompts & brand-plan summary helper
assert.equal(TOOLS.length, 40);
assert.ok(TOOLS.some((t) => t.name === 'chl_search_muse_prompts'));
const rpc = await handleJsonRpc({
  id: 33,
  method: 'tools/call',
  params: {
    name: 'chl_search_muse_prompts',
    arguments: { angle_id: 'A9', template_id: 'tpl-product-demo-3d', ratio: '9:16', duration_s: 15 }
  }
});
assert.equal(rpc.result.isError, undefined);
const parsed = JSON.parse(rpc.result.content[0].text);
assert.equal(parsed.ok, true);
assert.equal(parsed.meta.totalPrompts, 126);
assert.equal(parsed.recommended.preset.topicSlug, 'fashion-closeup-video');

const kit = buildMusePromptKitSummary([{ id: 'C01', skuCode: 'TM-SUONGMEM-PRO', title: 'Test Vỏ Cà Chua Macro 0.08mm', radar_inspiration: { angle_id: 'A9' } }]);
assert.equal(kit.autoMatch.conceptId, 'C01');
assert.equal(kit.presets.length, allPresets.length);

console.log('MUSE VIDEO PROMPTS ENGINE + PASS E++ PRIORITY + MCP #33 TESTS PASSED');
