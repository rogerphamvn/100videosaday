import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

import {
  CD_BGM_CATALOG,
  CD_VISUAL_FX_PACKS,
  autoSelectCdDirection,
  auditDeepScriptCompliance
} from '../integrations/cd-creative-direction.mjs';
import { buildChainExpansionPlan } from '../integrations/video-templates.mjs';
import { handleEditedVideoDeliverables } from '../cloudflare/edited-video-api.mjs';
import { handleJsonRpc, TOOLS } from '../mcp/creative-hook-lab-mcp.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

class Statement {
  constructor(db, sql, values = []) {
    this.db = db;
    this.sql = sql;
    this.values = values;
  }
  bind(...values) {
    return new Statement(this.db, this.sql, values);
  }
  async first() {
    return this.db.prepare(this.sql).get(...this.values) || null;
  }
  async all() {
    return { results: this.db.prepare(this.sql).all(...this.values) };
  }
  async run() {
    const res = this.db.prepare(this.sql).run(...this.values);
    return { success: true, meta: { changes: Number(res.changes), last_row_id: Number(res.lastInsertRowid) } };
  }
}

test('CD_BGM_CATALOG & CD_VISUAL_FX_PACKS have 6 complete, product-agnostic entries each', () => {
  assert.equal(CD_BGM_CATALOG.length, 6);
  const expectedBgmIds = [
    'bgm-botanical-dew',
    'bgm-crisp-lab',
    'bgm-ugc-groove',
    'bgm-luxury-tvc',
    'bgm-punch-hook',
    'bgm-ritual-sunset'
  ];
  assert.deepEqual(CD_BGM_CATALOG.map((b) => b.id), expectedBgmIds);
  for (const bgm of CD_BGM_CATALOG) {
    assert.ok(bgm.titleVi && bgm.moodTag && Number.isFinite(bgm.bpm) && bgm.instruments && Number.isFinite(bgm.voDuckDb));
    assert.ok(Array.isArray(bgm.synthProfile?.chords) && bgm.synthProfile.chords.length >= 3);
    assert.ok(bgm.synthProfile.wave && Number.isFinite(bgm.synthProfile.filterHz) && bgm.synthProfile.groove);
    assert.ok(Array.isArray(bgm.bestForAngles) && bgm.bestForAngles.length >= 2);
    assert.ok(Array.isArray(bgm.bestForCategories) && bgm.bestForCategories.length >= 2);
    assert.ok(bgm.arcs?.[30] && bgm.arcs?.[45] && bgm.arcs?.[60]);
    const raw = JSON.stringify(bgm);
    assert.doesNotMatch(raw, /Tinh Mơ|Sương Mềm|139\.000|245\.000|Xà Bông/iu, `BGM ${bgm.id} must be product-agnostic`);
  }

  assert.equal(CD_VISUAL_FX_PACKS.length, 6);
  const expectedFxIds = [
    'fx-caustic-atelier',
    'fx-lab-telemetry',
    'fx-kinetic-editorial',
    'fx-macro-parallax-3d',
    'fx-ugc-tactile-cut',
    'fx-luxury-anamorphic'
  ];
  assert.deepEqual(CD_VISUAL_FX_PACKS.map((f) => f.id), expectedFxIds);
  for (const fx of CD_VISUAL_FX_PACKS) {
    assert.ok(fx.titleVi && fx.motionRecipeRef && fx.craftUpgradeVsBasic);
    for (const key of ['light', 'type', 'transition', 'callout3d', 'foley']) {
      assert.ok(typeof fx.visualLayers?.[key] === 'string' && fx.visualLayers[key].length > 5);
    }
    assert.ok(Array.isArray(fx.bestForTemplates) && fx.bestForTemplates.length >= 2);
    assert.ok(Array.isArray(fx.bestForAngles) && fx.bestForAngles.length >= 2);
    const raw = JSON.stringify(fx);
    assert.doesNotMatch(raw, /Tinh Mơ|Sương Mềm|139\.000|245\.000|Xà Bông/iu, `FX ${fx.id} must be product-agnostic`);
  }
});

test('autoSelectCdDirection scores deterministically, evaluates 4 CD gates, and warns on misaligned override', () => {
  const rec = autoSelectCdDirection({
    conceptId: 'C02',
    templateId: 'tpl-split-compare',
    durationS: 45,
    angleId: 'A5',
    productContext: { brandName: 'HydroKeep', skuName: 'Bình Giữ Nhiệt Inox 316', retailPriceVnd: 299000 },
    selectedVoicePreset: 'Ngọc Huyền'
  });
  assert.equal(rec.recommendedBgmId, 'bgm-punch-hook');
  assert.equal(rec.recommendedFxPackId, 'fx-kinetic-editorial');
  assert.ok(rec.bgmScore >= 70 && rec.fxScore >= 70);
  assert.match(rec.rationaleVi, /^Creative Director chọn/);
  assert.equal(rec.gates.length, 4);
  assert.deepEqual(rec.gates.map((g) => g.id), ['s0_anchor', 'audio_lufs', 'vn_safezone', 'tt06_compliance']);
  assert.equal(rec.allGatesPass, true);
  assert.equal(rec.overrideWarning, null);

  const override = autoSelectCdDirection({
    conceptId: 'C02',
    templateId: 'tpl-split-compare',
    durationS: 45,
    angleId: 'A5',
    selectedBgmId: 'bgm-luxury-tvc',
    selectedFxPackId: 'fx-caustic-atelier',
    selectedVoicePreset: 'Hải Đăng'
  });
  assert.equal(override.selectedBgmId, 'bgm-luxury-tvc');
  assert.equal(override.selectedFxPackId, 'fx-caustic-atelier');
  assert.ok(override.overrideWarning && override.overrideWarning.length > 10);
});

test('buildChainExpansionPlan creates genuine depth layers (30s/45s/60s) with zero Sương Mềm leakage for neutral products', () => {
  const neutralProduct = {
    brandName: 'HydroKeep',
    skuName: 'Bình Giữ Nhiệt Inox 316',
    skuCode: 'HK-INOX-316',
    category: 'gia dụng bếp',
    retailPriceVnd: 299000,
    comparePriceVnd: 450000,
    keySpecs: ['Ruột Inox 316 chống ăn mòn', 'Giữ nhiệt 24 giờ 2 lớp chân không'],
    corePain: 'bình thường nhanh mất nhiệt và ám mùi kim loại sau vài tuần',
    proofPoints: ['Đo nhiệt kế số giữ nóng 82°C sau 12 giờ thực tế', 'Nắp gioăng silicone kín tuyệt đối khi dốc ngược'],
    routineNote: 'Pha trà sáng mang đi làm suốt 12 giờ vẫn ấm tay',
    careNote: 'Tráng nước ấm cùng muối loãng và úp ráo nắp mở cuối ngày',
    packagingNote: 'Hộp giấy cứng HydroKeep HK-INOX-316 nguyên seal tem chính hãng'
  };

  const plan30 = buildChainExpansionPlan({ targetDurationS: 30, productContext: neutralProduct, templateId: 'tpl-product-demo-3d' });
  const plan45 = buildChainExpansionPlan({ targetDurationS: 45, productContext: neutralProduct, templateId: 'tpl-product-demo-3d' });
  const plan60 = buildChainExpansionPlan({ targetDurationS: 60, productContext: neutralProduct, templateId: 'tpl-product-demo-3d' });

  assert.equal(plan30.clips.length, 2);
  assert.equal(plan30.depthTierLabel, '30s · Chốt Nhanh Core Conversion (2×15s)');

  assert.equal(plan45.clips.length, 3);
  assert.equal(plan45.depthTierLabel, '45s · Đào Sâu Vật Lý & Phá Rào Cản Mua Hàng (3×15s)');
  assert.equal(plan45.clips[2].unlockedAtDurationS, 45);
  assert.equal(plan45.clips[2].storyDepthLayer, 'Tầng 3 · Phòng Lab Vật Lý Sâu & Phá Rào Cản Khách Hàng');

  assert.equal(plan60.clips.length, 4);
  assert.equal(plan60.depthTierLabel, '60s · Mini-Documentary: Nghi Thức 7 Ngày & Unboxing S0 (4×15s)');
  assert.equal(plan60.clips[3].unlockedAtDurationS, 60);
  assert.equal(plan60.clips[3].storyDepthLayer, 'Tầng 4 · Nghi Thức Chăm Sóc 7 Ngày, Bảo Quản Bền Bỉ & Unboxing S0');

  for (const clip of plan60.clips) {
    for (const field of [
      'clipIndex', 'range', 'role', 'storyDepthLayer', 'unlockedAtDurationS',
      'deepVoScript', 'visualEffectsBeat', 'bgmDynamicArc', 'objectionHandled',
      'continuityAnchor', 'audioNotes', 'sourceEvidenceBasis'
    ]) {
      assert.ok(clip[field] !== undefined && clip[field] !== null && String(clip[field]).length > 0, `Missing ${field}`);
    }
  }

  assert.equal(plan60.complianceAudit.pass, true);
  assert.equal(plan60.complianceAudit.uniqueScripts, true);
  assert.deepEqual(plan60.complianceAudit.tt06Violations, []);
  assert.deepEqual(plan60.complianceAudit.s0BlockedHits, []);

  const serialized = JSON.stringify(plan60);
  assert.match(serialized, /299\.000đ/);
  assert.match(serialized, /Bình Giữ Nhiệt Inox 316/);
  assert.doesNotMatch(serialized, /139\.000|245\.000|Sương Mềm|Tinh Mơ|Xà Bông/iu, 'Must have ZERO Sương Mềm/Tinh Mơ leakage');

  // Neutral product without explicit prices must not fabricate prices
  const noPricePlan = buildChainExpansionPlan({
    targetDurationS: 45,
    productContext: { brandName: 'PureCraft', skuName: 'Đèn Bàn Chống Cận' }
  });
  assert.doesNotMatch(JSON.stringify(noPricePlan), /139\.000|245\.000|299\.000/u);
});

test('auditDeepScriptCompliance catches TT 06/2011 violations, S0 blocked tokens, and padded duplicates', () => {
  const dirtyClips = [
    {
      clipIndex: 1,
      role: 'Hook',
      storyDepthLayer: 'Tầng 1',
      deepVoScript: 'Sản phẩm hỗ trợ trị mụn lưng cực nhanh mỗi tối.',
      continuityAnchor: 'Neo S0'
    },
    {
      clipIndex: 2,
      role: 'Lab',
      storyDepthLayer: 'Tầng 1',
      deepVoScript: 'Thiết kế đầu cọ tháo rời tiện lợi thay mới.',
      continuityAnchor: 'Neo S0'
    },
    {
      clipIndex: 3,
      role: 'Copy',
      storyDepthLayer: 'Tầng 3',
      deepVoScript: 'Sản phẩm hỗ trợ trị mụn lưng cực nhanh mỗi tối.',
      continuityAnchor: 'Neo S0'
    }
  ];
  const audit = auditDeepScriptCompliance(dirtyClips, { blockedTokens: ['đầu cọ tháo rời'] });
  assert.equal(audit.pass, false);
  assert.ok(audit.tt06Violations.includes('trị mụn'));
  assert.ok(audit.s0BlockedHits.includes('đầu cọ tháo rời') || audit.s0BlockedHits.includes('tháo rời'));
  assert.equal(audit.uniqueScripts, false);
  assert.ok(audit.duplicateScriptPairs.length >= 2);
});

test('Worker handleEditedVideoDeliverables + MCP chl_video_production_flow enforce CD Approval Gate before remix_cd_direction', async () => {
  assert.equal(TOOLS.length, 37, 'Must keep TOOLS.length === 37');

  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0002_production.sql'), 'utf8'));
  db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0014_agent_bridge.sql'), 'utf8'));
  db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0018_brand_performance_plans.sql'), 'utf8'));
  db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0022_edited_video_deliverables.sql'), 'utf8'));
  db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0023_edited_video_cd_gate.sql'), 'utf8'));
  db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0024_video_production_stages.sql'), 'utf8'));
  db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0026_cd_direction_bgm_fx.sql'), 'utf8'));

  db.prepare(
    'INSERT INTO production_projects (id, name, product, market, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run('proj_cd_test', 'HydroKeep', 'Bình Giữ Nhiệt Inox 316', 'VN', 1700000000, 1700000000);
  db.prepare(
    `INSERT INTO brand_rnd_handoffs
      (id, project_id, brand_name, sku_code, sku_name, payload_json, computed_plan_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    'rnd_hk_1',
    'proj_cd_test',
    'HydroKeep',
    'HK-316',
    'Bình Giữ Nhiệt Inox 316',
    JSON.stringify({ retail_price_vnd: 299000, compare_price_vnd: 450000, core_pain: 'bình thường nhanh nguội nước' }),
    JSON.stringify({ retailPriceVnd: 299000 }),
    1700000000,
    1700000000
  );

  const TEST_TOKEN = 'evg-cd-dir-test-token-0123456789abcdef';
  const env = {
    AUTH_DB: { prepare: (sql) => new Statement(db, sql) },
    EVG_TOKEN: TEST_TOKEN
  };
  const callApi = (path, init = {}) => handleEditedVideoDeliverables(
    new Request(`https://studio.example${path}`, init),
    env,
    'api_token',
    path.split('?')[0]
  );

  const mcpDeps = {
    env: { EVG_TOKEN: TEST_TOKEN, HOOKLAB_BASE_URL: 'https://studio.example' },
    fetchImpl: async (url, init) => {
      const parsed = new URL(url);
      return callApi(parsed.pathname + parsed.search, init);
    }
  };

  // 1. GET returns BGM + FX catalogs + product-aware chainPlan
  const getRes = await callApi('/api/integrations/mcp/edited-videos/production-flow?projectId=proj_cd_test&conceptId=C02', { method: 'GET' });
  assert.equal(getRes.status, 200);
  const getJson = await getRes.json();
  assert.equal(getJson.bgmCatalog.length, 6);
  assert.equal(getJson.fxPackCatalog.length, 6);
  assert.equal(getJson.flow.cdDirectionApproved, false);
  assert.match(JSON.stringify(getJson.flow.chainPlan), /Bình Giữ Nhiệt Inox 316/);
  assert.doesNotMatch(JSON.stringify(getJson.flow.chainPlan), /139\.000|Sương Mềm/);

  // 2. MCP update_cd_direction resets approval
  const updateRpc = await handleJsonRpc({
    id: 1,
    method: 'tools/call',
    params: {
      name: 'chl_video_production_flow',
      arguments: {
        project_id: 'proj_cd_test',
        concept_id: 'C02',
        action: 'update_cd_direction',
        bgm_id: 'bgm-crisp-lab',
        fx_pack_id: 'fx-lab-telemetry',
        target_chain_duration_s: 60
      }
    }
  }, mcpDeps);
  assert.equal(updateRpc.result.isError, undefined, updateRpc.result.content?.[0]?.text);
  const updated = JSON.parse(updateRpc.result.content[0].text);
  assert.equal(updated.flow.selectedBgmId, 'bgm-crisp-lab');
  assert.equal(updated.flow.selectedFxPackId, 'fx-lab-telemetry');
  assert.equal(updated.flow.cdDirectionApproved, false);
  assert.equal(updated.flow.chainPlan.clips.length, 4);

  // 3. remix_cd_direction MUST be blocked (422) before CD approval
  const blockedRemixRes = await callApi('/api/integrations/mcp/edited-videos/production-flow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      projectId: 'proj_cd_test',
      conceptId: 'C02',
      action: 'remix_cd_direction'
    })
  });
  assert.equal(blockedRemixRes.status, 422);
  const blockedRemixJson = await blockedRemixRes.json();
  assert.equal(blockedRemixJson.error, 'cd_direction_approval_required');

  // 4. Approve via MCP cd_approve_direction
  const approveRpc = await handleJsonRpc({
    id: 2,
    method: 'tools/call',
    params: {
      name: 'chl_video_production_flow',
      arguments: {
        project_id: 'proj_cd_test',
        concept_id: 'C02',
        action: 'cd_approve_direction',
        approved_by: 'cd-abu-test'
      }
    }
  }, mcpDeps);
  assert.equal(approveRpc.result.isError, undefined, approveRpc.result.content?.[0]?.text);
  const approved = JSON.parse(approveRpc.result.content[0].text);
  assert.equal(approved.flow.cdDirectionApproved, true);
  assert.equal(approved.flow.cdDirection.approvedBy, 'cd-abu-test');

  // 5. remix_cd_direction now succeeds and queues video_cd_remix with requiresFreshCdGate: true
  const remixRpc = await handleJsonRpc({
    id: 3,
    method: 'tools/call',
    params: {
      name: 'chl_video_production_flow',
      arguments: {
        project_id: 'proj_cd_test',
        concept_id: 'C02',
        action: 'remix_cd_direction'
      }
    }
  }, mcpDeps);
  assert.equal(remixRpc.result.isError, undefined, remixRpc.result.content?.[0]?.text);
  const remixed = JSON.parse(remixRpc.result.content[0].text);
  assert.ok(remixed.queuedJobId && remixed.queuedJobId.startsWith('cdremix_'));
  assert.match(remixed.message, /pending_cd_review/);

  const jobRow = db.prepare('SELECT * FROM agent_bridge_jobs WHERE id = ?').get(remixed.queuedJobId);
  assert.equal(jobRow.task_type, 'video_cd_remix');
  const jobPayload = JSON.parse(jobRow.payload_json);
  assert.equal(jobPayload.bgmTrack.id, 'bgm-crisp-lab');
  assert.equal(jobPayload.fxPack.id, 'fx-lab-telemetry');
  assert.equal(jobPayload.audioTargetLufs, -14);
  assert.equal(jobPayload.voDuckDb, -20);
  assert.equal(jobPayload.requiresFreshCdGate, true);
  assert.equal(jobPayload.zeroPaidApiSpend, true);
});

test('Studio Export IA enforces 01 Brand Performance -> 02 Social Plan -> 03 Concept Demo order & BGM note-to-Hz parity', () => {
  const html = readFileSync(resolve(root, 'prototype-v2', 'workflow.html'), 'utf8');
  const viewsJs = readFileSync(resolve(root, 'prototype-v2', 'studio-views.js'), 'utf8');
  const bpJs = readFileSync(resolve(root, 'prototype-v2', 'brand-performance-ui.js'), 'utf8');

  const idxBrand = html.indexOf('data-sv-live-studio-tab="brand"');
  const idxSocial = html.indexOf('data-sv-live-studio-tab="social"');
  const idxConcept = html.indexOf('data-sv-live-studio-tab="concept"');
  assert.ok(idxBrand > 0 && idxSocial > idxBrand && idxConcept > idxSocial, 'Live Studio tabs must be strictly ordered brand -> social -> concept');
  assert.match(html, /aria-selected="true"\s+class="is-active"\s+data-sv-live-studio-tab="brand"/, 'Tab 01 Brand Performance must be active by default');
  assert.match(html, /data-sv-sku-drill-bar/, 'Sticky Brand -> SKU drill-down bar must exist in workflow.html');

  assert.match(viewsJs, /liveStudioTab:\s*"brand"/, 'studio-views.js must default liveStudioTab to "brand"');
  assert.match(viewsJs, /studio:drill-sku/, 'studio-views.js must listen for studio:drill-sku');

  assert.match(bpJs, /noteToHz/, 'brand-performance-ui.js must convert Backend musical note chords to Hz for Web Audio');
  assert.match(bpJs, /bpCdDirectionConsole/, 'Creative Director BGM/FX/Style console must be wired');
  assert.match(bpJs, /bp-deep-clip-card/, 'Stage 3 deep narrative clip cards must be rendered');
  assert.doesNotMatch(bpJs, /"bgm_morning_linen"|"fx_tactile_editorial"/, 'No mismatched underscore fallback IDs may remain');

  // Vietnamese diacritic regression: "cho thấy đầu tư" MUST NOT falsely match S0 blocked token "thay đầu"
  const cleanDiacritic = auditDeepScriptCompliance([
    { clipIndex: 1, range: '0-15s', role: 'Lab', storyDepthLayer: 'Tầng 3', deepVoScript: 'Bài toán chi phí dài hạn cho thấy đầu tư một lần vào sản phẩm bền bỉ tiết kiệm hơn nhiều.', continuityAnchor: 'S0 verified' }
  ]);
  assert.equal(cleanDiacritic.pass, true, `Vietnamese "thấy đầu tư" must not false-positive against "thay đầu": ${JSON.stringify(cleanDiacritic.s0BlockedHits)}`);

  const realBlocked = auditDeepScriptCompliance([
    { clipIndex: 1, range: '0-15s', role: 'Lab', storyDepthLayer: 'Tầng 3', deepVoScript: 'Sản phẩm hỗ trợ thay đầu cọ sau 3 tháng.', continuityAnchor: 'S0 verified' }
  ]);
  assert.equal(realBlocked.pass, false);
  assert.ok(realBlocked.s0BlockedHits.includes('thay đầu'));

  const cdCheck = autoSelectCdDirection({ templateId: 'tpl-split-compare', durationS: 45, productContext: { skuName: 'Cây chà lưng & chải khô tre 40cm', category: 'Cây chà lưng & bàn chải khô (Bath Tool / Dry Brush)', keySpecs: ['Đầu cọ liền khối, không tháo rời, không thay đầu'] } });
  assert.equal(typeof cdCheck.score, 'number');
  assert.ok(cdCheck.score >= 50 && cdCheck.score <= 99, `cdDirection.score must be finite 50..99, got ${cdCheck.score}`);
  assert.equal(cdCheck.allGatesPass, true, `Negated S0 truth statements ("không tháo rời, không thay đầu") must pass S0 gate: ${JSON.stringify(cdCheck.gates)}`);
  assert.equal(cdCheck.recommendedExplainerStyleId, 'exploded-3d', 'Bath Tool / Dry Brush must recommend physical exploded-3d instead of saas-spatial-tour');
});
