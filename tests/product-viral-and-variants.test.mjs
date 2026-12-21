import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CREATIVE_TASTE_V6_ARCHETYPES,
  DEFAULT_OPUS_TASTE_RULES,
  SOCIAL_PLAN_PORTFOLIO_POLICY,
  SUPPORTED_VIRAL_PLATFORMS,
  allocateSocialPlanPortfolioMix,
  buildBatchProductionPlan,
  buildProductViralSearchQueries,
  buildWinnerVariantBlueprints,
  estimateVariantCostUsd,
  resolveOrchestrationPlan,
  scoreProductViralClip,
  validateTasteRuleApproval
} from '../integrations/viral-radar-and-variant-engine.mjs';
import {
  buildBrandMasterPlan
} from '../integrations/rnd-performance-planner.mjs';
import {
  handleProductViralRadar,
  handleTasteRules,
  handleWinnerCloneVariants
} from '../cloudflare/product-viral-and-variants-api.mjs';
import { TOOLS, handleToolCall } from '../mcp/creative-hook-lab-mcp.mjs';

function createInMemoryD1() {
  const projects = new Map([
    ['proj_neutral_1', { id: 'proj_neutral_1', name: 'Phễu Pha Cà Phê Gốm V60 Dripper' }]
  ]);
  const viralClips = new Map(); // key: project|platform|url
  const tasteRules = new Map(); // id -> row
  const variants = new Map(); // id -> row
  const cloneRuns = new Map([
    ['clone_win_1', {
      id: 'clone_win_1',
      project_id: 'proj_neutral_1',
      batch_label: '🔥 IG · 42K like',
      source_url: 'https://www.instagram.com/reel/TESTWIN999/',
      source_platform: 'instagram',
      source_title: '42K likes · 30s Pour-Over Bloom Demo',
      source_ad_id: 'ig_TESTWIN999',
      source_duration_s: 28,
      source_thumb_url: '/angle-media/test_f1.jpg',
      product_url: '',
      product_name: 'Phễu Pha Cà Phê Gốm V60 Dripper',
      product_thumb_url: '',
      voice_preset: 'Thục Đoan',
      final_video_id: 'ev_win_1',
      status: 'done',
      nodes_json: JSON.stringify([
        { key: 'analyze', scenes: [{ idx: 1 }, { idx: 2 }, { idx: 3 }, { idx: 4 }] },
        { key: 'keyframes', thumbs: ['/angle-media/test_k1.jpg', '/angle-media/test_k2.jpg'] },
        { key: 'video_clips', status: 'done' },
        { key: 'assemble_sub', status: 'done' },
        { key: 'final_clone', status: 'done' }
      ])
    }]
  ]);
  const bridgeJobs = [];

  return {
    _state: { viralClips, tasteRules, variants, cloneRuns, bridgeJobs },
    prepare(sql) {
      let args = [];
      const stmt = {
        bind(...params) {
          args = params;
          return stmt;
        },
        async run() {
          if (sql.includes('CREATE TABLE') || sql.includes('CREATE INDEX')) return { success: true };

          if (sql.includes('INSERT OR IGNORE INTO creative_taste_rules')) {
            const [id, version, scope, source_advisor, rule_title, rule_body_json, status, approved_by, eval_notes, created_at, updated_at] = args;
            if (!tasteRules.has(id)) {
              tasteRules.set(id, { id, version, scope, source_advisor, rule_title, rule_body_json, status, approved_by, eval_notes, created_at, updated_at });
            }
            return { success: true };
          }
          if (sql.includes('INSERT INTO creative_taste_rules')) {
            const [id, version, scope, source_advisor, rule_title, rule_body_json, eval_notes, created_at, updated_at] = args;
            tasteRules.set(id, { id, version, scope, source_advisor, rule_title, rule_body_json, status: 'proposed', approved_by: null, eval_notes, created_at, updated_at });
            return { success: true };
          }
          if (sql.includes("UPDATE creative_taste_rules SET status = 'approved'")) {
            const [approved_by, eval_notes, updated_at, id] = args;
            const row = tasteRules.get(id);
            if (row) Object.assign(row, { status: 'approved', approved_by, eval_notes, updated_at });
            return { success: true };
          }
          if (sql.includes("UPDATE creative_taste_rules SET status = 'rolled_back'")) {
            const [eval_notes, updated_at, id] = args;
            const row = tasteRules.get(id);
            if (row) Object.assign(row, { status: 'rolled_back', eval_notes, updated_at });
            return { success: true };
          }

          if (sql.includes('INSERT INTO product_viral_clips')) {
            const [
              id, project_id, platform, source_url, title, creator_handle, thumb_url, duration_s,
              views, likes, comments, shares, viral_tier, angle_id, hook_pattern, fit_score, fit_reason,
              evidence_status, orchestration_mode, director_model, advisor_model, search_query, raw_json, created_at, updated_at
            ] = args;
            const k = `${project_id}|${platform}|${source_url}`;
            viralClips.set(k, {
              id, project_id, platform, source_url, title, creator_handle, thumb_url, duration_s,
              views, likes, comments, shares, viral_tier, angle_id, hook_pattern, fit_score, fit_reason,
              evidence_status, orchestration_mode, director_model, advisor_model, search_query, raw_json, created_at, updated_at
            });
            return { success: true };
          }

          if (sql.includes('INSERT INTO winner_clone_variants')) {
            const [
              id, project_id, parent_run_id, parent_video_id, variant_code, variation_axis, title, angle_id, angle_label,
              hook_text, cta_text, scene_diffs_json, visual_style_id, voice_preset, video_model_id, target_duration_s, est_usd,
              demo_thumb_url, demo_video_url, demo_status, taste_profile_version, taste_score, taste_notes_json,
              orchestration_mode, director_model, advisor_model, created_at, updated_at
            ] = args;
            variants.set(id, {
              id, project_id, parent_run_id, parent_video_id, variant_code, variation_axis, title, angle_id, angle_label,
              hook_text, cta_text, scene_diffs_json, visual_style_id, voice_preset, video_model_id, target_duration_s, est_usd,
              demo_thumb_url, demo_video_url, demo_status, taste_profile_version, taste_score, taste_notes_json,
              orchestration_mode, director_model, advisor_model, selected: 0, batch_id: null, child_run_id: null, child_job_id: null,
              status: 'blueprint_ready', created_at, updated_at
            });
            return { success: true };
          }
          if (sql.includes('UPDATE winner_clone_variants SET selected = ?')) {
            const [selected, updated_at, id] = args;
            const row = variants.get(id);
            if (row) Object.assign(row, { selected, updated_at });
            return { success: true };
          }
          if (sql.includes('SET selected = 1, batch_id = ?')) {
            const [batch_id, child_run_id, child_job_id, video_model_id, orchestration_mode, director_model, advisor_model, updated_at, id] = args;
            const row = variants.get(id);
            if (row) {
              Object.assign(row, {
                selected: 1, batch_id, child_run_id, child_job_id, video_model_id,
                orchestration_mode, director_model, advisor_model, demo_status: 'producing', status: 'producing', updated_at
              });
            }
            return { success: true };
          }

          if (sql.includes('INSERT INTO video_clone_runs')) {
            const [id, project_id, batch_label, source_url, source_platform, source_title] = args;
            cloneRuns.set(id, { id, project_id, batch_label, source_url, source_platform, source_title, status: 'running' });
            return { success: true };
          }
          if (sql.includes('INSERT INTO agent_bridge_jobs')) {
            const [id, project_id, concept_id, target_agent, payload_json] = args;
            bridgeJobs.push({ id, project_id, concept_id, target_agent, payload: JSON.parse(payload_json) });
            return { success: true };
          }
          return { success: true };
        },
        async first() {
          if (sql.includes('FROM production_projects')) return projects.get(args[0]) || null;
          if (sql.includes('COUNT(*) AS cnt FROM creative_taste_rules')) return { cnt: tasteRules.size };
          if (sql.includes('MAX(version) AS mv FROM creative_taste_rules')) {
            const mv = [...tasteRules.values()].reduce((m, r) => Math.max(m, r.version), 0);
            return { mv };
          }
          if (sql.includes('FROM creative_taste_rules WHERE id = ?')) return tasteRules.get(args[0]) || null;
          if (sql.includes('FROM video_clone_runs WHERE id = ?')) return cloneRuns.get(args[0]) || null;
          if (sql.includes('FROM winner_clone_variants WHERE id = ?')) return variants.get(args[0]) || null;
          return null;
        },
        async all() {
          if (sql.includes('FROM product_viral_clips')) {
            return { results: [...viralClips.values()].filter((c) => c.project_id === args[0]) };
          }
          if (sql.includes('FROM creative_taste_rules')) {
            if (sql.includes("status = 'approved'")) {
              return { results: [...tasteRules.values()].filter((r) => r.status === 'approved') };
            }
            return { results: [...tasteRules.values()] };
          }
          if (sql.includes('FROM winner_clone_variants')) {
            const rows = [...variants.values()].filter((v) => v.project_id === args[0] && (!args[1] || v.parent_run_id === args[1]));
            if (sql.includes('selected = 1')) return { results: rows.filter((v) => v.selected === 1) };
            return { results: rows };
          }
          return { results: [] };
        }
      };
      return stmt;
    }
  };
}

test('buildProductViralSearchQueries generates 4-platform queries for any neutral SKU with zero brand leakage', () => {
  const q = buildProductViralSearchQueries({
    name: 'Phễu Pha Cà Phê Gốm V60',
    category: 'Kitchen & Coffee',
    englishName: 'ceramic pour over V60 dripper',
    chineseKeyword: '手冲咖啡滤杯',
    pains: ['cà phê bị chát do chảy quá nhanh']
  });
  for (const plat of SUPPORTED_VIRAL_PLATFORMS) {
    assert.ok(q.platforms[plat]?.queries?.length >= 2, `Missing queries for ${plat}`);
  }
  const serialized = JSON.stringify(q).toLowerCase();
  assert.doesNotMatch(serialized, /tinh mơ|sương mềm|chà lưng/u);
  assert.match(serialized, /site:tiktok\.com/);
  assert.match(serialized, /site:douyin\.com/);
  assert.match(serialized, /site:instagram\.com\/reel/);
  assert.match(serialized, /site:facebook\.com\/reel/);
});

test('scoreProductViralClip enforces strict Viral Gate and never inflates unverified or low-like clips', () => {
  const prod = { name: 'Phễu Pha Cà Phê Gốm V60', category: 'Coffee', englishName: 'pour over V60' };
  const mega = scoreProductViralClip({
    platform: 'instagram_reels',
    source_url: 'https://www.instagram.com/reel/COFFEE1/',
    title: 'Pour over V60 bloom tutorial ASMR',
    likes: 42000,
    views: 850000,
    duration_s: 22
  }, prod);
  assert.equal(mega.viralPass, true);
  assert.equal(mega.viralTier, 'mega_viral');
  assert.ok(mega.fitScore >= 65);

  const low = scoreProductViralClip({
    platform: 'instagram_reels',
    source_url: 'https://www.instagram.com/reel/LOW1/',
    title: 'Pour over V60 quick clip',
    likes: 35,
    comments: 4
  }, prod);
  assert.equal(low.viralPass, false);
  assert.equal(low.viralTier, 'rejected_low_engagement');

  const unverified = scoreProductViralClip({
    platform: 'douyin',
    source_url: 'https://www.douyin.com/video/7400000001',
    title: '手冲咖啡滤杯实测',
    likes: 0,
    views: 0
  }, prod);
  assert.equal(unverified.viralPass, false);
  assert.equal(unverified.viralTier, 'unverified_metrics');
  assert.equal(unverified.evidenceStatus, 'unverified_metrics');
});

test('Dual-Brain orchestration distinguishes MCP Neo High + Opus 5.5 Taste vs Cloud Opus 5.5 -> Sub-Agents', () => {
  const mcpPlan = resolveOrchestrationPlan('mcp_neo_high');
  assert.equal(mcpPlan.mode, 'mcp_neo_high');
  assert.match(mcpPlan.creativeDirector.name, /Neo High/i);
  assert.match(mcpPlan.tasteAdvisor.name, /Opus 5\.5/i);
  assert.equal(mcpPlan.targetAgent, 'antigravity-neo-high-cd');

  const cloudPlan = resolveOrchestrationPlan('cloud_opus', {
    WORKFLOW_AI_EXECUTION_ENABLED: 'true',
    OPENROUTER_API_KEY: 'sk-test-or'
  });
  assert.equal(cloudPlan.mode, 'cloud_opus');
  assert.match(cloudPlan.creativeDirector.name, /Opus 5\.5/i);
  assert.equal(cloudPlan.targetAgent, 'cloud-opus-5.5-cd');
  assert.equal(cloudPlan.runtime.cloudPlannerReady, true);
});

test('validateTasteRuleApproval blocks self-approval and requires independent approver', () => {
  assert.equal(validateTasteRuleApproval({ sourceAdvisor: 'claude-opus-5.5', approvedBy: 'claude-opus-5.5' }).ok, false);
  assert.equal(validateTasteRuleApproval({ sourceAdvisor: 'claude-opus-5.5', approvedBy: 'Opus 5.5' }).ok, false);
  assert.equal(validateTasteRuleApproval({ sourceAdvisor: 'claude-opus-5.5', approvedBy: 'self' }).ok, false);
  assert.equal(validateTasteRuleApproval({ sourceAdvisor: 'claude-opus-5.5', approvedBy: '' }).ok, false);
  assert.equal(validateTasteRuleApproval({ sourceAdvisor: 'claude-opus-5.5', approvedBy: 'abu_neo_high' }).ok, true);
  assert.equal(validateTasteRuleApproval({ sourceAdvisor: 'claude-opus-5.5', approvedBy: 'owner_roger' }).ok, true);
});

test('buildWinnerVariantBlueprints produces 4 distinct variants locking ergonomics, GPT 2.6 + Muse 2.0 Ext pricing & Taste v2 zero-packaging-occlusion', () => {
  const cost = estimateVariantCostUsd('muse-video-2-ext', 20, 4);
  assert.equal(cost.imageModelId, 'gpt-image-2.6-flare');
  assert.equal(cost.imageUnitUsd, 0.035);
  assert.equal(cost.ratePerSec, 0.012);
  assert.equal(cost.videoUsd, 0.24);
  assert.equal(cost.keyframeUsd, 0.14);
  assert.equal(cost.totalUsd, 0.38);

  const v2Rule = DEFAULT_OPUS_TASTE_RULES.find((r) => r.id === 'taste_v2_zero_packaging_occlusion');
  assert.ok(v2Rule, 'Expected taste_v2_zero_packaging_occlusion rule in DEFAULT_OPUS_TASTE_RULES');
  assert.equal(v2Rule.version, 2);
  assert.notEqual(v2Rule.approved_by, v2Rule.source_advisor);

  const variants = buildWinnerVariantBlueprints({
    parentRun: { id: 'clone_win_1', productName: 'Phễu Gốm V60', sourceDurationS: 25 },
    productInfo: { name: 'Phễu Gốm V60', usageErgonomics: 'Rót nước theo vòng xoắn ốc từ tâm ra ngoài, giữ ấm cao 3cm' },
    tasteRules: DEFAULT_OPUS_TASTE_RULES,
    count: 4,
    videoModelId: 'muse-video-2-ext',
    orchestrationMode: 'mcp_neo_high'
  });
  assert.equal(variants.length, 4);
  const axes = new Set(variants.map((v) => v.variationAxis));
  const hooks = new Set(variants.map((v) => v.hookText));
  const angles = new Set(variants.map((v) => v.angleId));
  assert.equal(axes.size, 4);
  assert.equal(hooks.size, 4);
  assert.equal(angles.size, 4);
  for (const v of variants) {
    assert.match(v.sceneDiffs[0].lock, /vòng xoắn ốc/u);
    assert.equal(v.videoModelId, 'muse-video-2-ext');
    assert.equal(v.tasteScoreLabel, 'pre_flight_rubric_estimate');
  }

  const batch = buildBatchProductionPlan({
    variants: variants.slice(0, 2).map((v, i) => ({ ...v, id: `var_${i + 1}` })),
    parentRun: { id: 'clone_win_1' },
    orchestrationMode: 'cloud_opus'
  });
  assert.equal(batch.selectedCount, 2);
  assert.equal(batch.orchestration.mode, 'cloud_opus');
  assert.ok(batch.totalEstUsd > 0.5 && batch.totalEstUsd < 1.2);
});

test('API end-to-end: product viral ingest, taste rule non-self-approval + rollback, duplicate & multi-select batch produce', async () => {
  const db = createInMemoryD1();
  const env = { AUTH_DB: db };

  // 1. Ingest product viral clips across platforms
  const ingestRes = await handleProductViralRadar(
    new Request('https://example.test/api/angle-radar/product-viral/research', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'ingest',
        projectId: 'proj_neutral_1',
        orchestrationMode: 'mcp_neo_high',
        clips: [
          {
            platform: 'tiktok_vn',
            source_url: 'https://www.tiktok.com/@baristavn/video/7411223344',
            title: 'Cách pha phễu gốm V60 không bị chát trong 30 giây',
            likes: 28500,
            views: 610000,
            duration_s: 24,
            evidence_status: 'verified_live_crawl'
          },
          {
            platform: 'douyin',
            source_url: 'https://www.douyin.com/video/7411223399',
            title: '陶瓷V60手冲滤杯实测对比',
            likes: 18000,
            views: 420000,
            duration_s: 19,
            evidence_status: 'verified_live_crawl'
          }
        ]
      })
    }),
    env,
    'mcp_token',
    '/api/integrations/mcp/angle-radar/product-viral/research'
  );
  assert.equal(ingestRes.status, 201);
  const ingestJson = await ingestRes.json();
  assert.equal(ingestJson.ingestedCount, 2);
  assert.equal(ingestJson.verifiedViralIngested, 2);

  // 2. Taste Rule propose -> reject self-approval -> approve independently -> rollback
  const propRes = await handleTasteRules(
    new Request('https://example.test/api/taste-rules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'propose',
        scope: 'global',
        sourceAdvisor: 'claude-opus-5.5',
        ruleTitle: 'Zero text overlap over pouring stream',
        ruleBody: { safe_zone: 'upper_left' }
      })
    }),
    env,
    'mcp_token'
  );
  assert.equal(propRes.status, 201);
  const proposedRuleId = (await propRes.json()).rule.id;

  const selfApproveRes = await handleTasteRules(
    new Request('https://example.test/api/taste-rules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'approve', ruleId: proposedRuleId, approvedBy: 'claude-opus-5.5' })
    }),
    env,
    'mcp_token'
  );
  assert.equal(selfApproveRes.status, 400);
  assert.equal((await selfApproveRes.json()).error, 'self_approval_forbidden');

  const okApproveRes = await handleTasteRules(
    new Request('https://example.test/api/taste-rules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'approve', ruleId: proposedRuleId, approvedBy: 'abu_neo_high' })
    }),
    env,
    'mcp_token'
  );
  assert.equal(okApproveRes.status, 200);
  assert.equal((await okApproveRes.json()).rule.status, 'approved');

  const rbRes = await handleTasteRules(
    new Request('https://example.test/api/taste-rules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'rollback', ruleId: proposedRuleId, reason: 'Superseded by v3' })
    }),
    env,
    'mcp_token'
  );
  assert.equal(rbRes.status, 200);
  assert.equal((await rbRes.json()).rule.status, 'rolled_back');

  // 3. Duplicate winner into 4 variants -> select 2 -> batch-produce 2 in one shot
  const dupRes = await handleWinnerCloneVariants(
    new Request('https://example.test/api/video-clone/variants/duplicate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId: 'proj_neutral_1',
        parentRunId: 'clone_win_1',
        count: 4,
        videoModelId: 'muse-video-2-ext',
        orchestrationMode: 'mcp_neo_high'
      })
    }),
    env,
    'session_ui',
    '/api/video-clone/variants/duplicate'
  );
  assert.equal(dupRes.status, 201);
  const dupJson = await dupRes.json();
  assert.equal(dupJson.variants.length, 4);

  const selectedIds = [dupJson.variants[0].id, dupJson.variants[2].id];
  const batchRes = await handleWinnerCloneVariants(
    new Request('https://example.test/api/video-clone/variants/batch-produce', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId: 'proj_neutral_1',
        parentRunId: 'clone_win_1',
        variantIds: selectedIds,
        orchestrationMode: 'cloud_opus'
      })
    }),
    env,
    'session_ui',
    '/api/video-clone/variants/batch-produce'
  );
  assert.equal(batchRes.status, 201);
  const batchJson = await batchRes.json();
  assert.equal(batchJson.selectedCount, 2);
  assert.equal(batchJson.orchestration.mode, 'cloud_opus');
  assert.equal(batchJson.produced.length, 2);
  assert.equal(db._state.bridgeJobs.length, 2);
  assert.equal(db._state.bridgeJobs[0].target_agent, 'cloud-opus-5.5-cd');
});

test('MCP registers 40 tools including chl_product_viral_radar (#39) and chl_winner_variant_studio (#40)', async () => {
  assert.equal(TOOLS.length, 41, `Expected 41 MCP tools, got ${TOOLS.length}`);
  assert.ok(TOOLS.find((t) => t.name === 'chl_product_viral_radar'));
  assert.ok(TOOLS.find((t) => t.name === 'chl_winner_variant_studio'));

  const qRes = await handleToolCall('chl_product_viral_radar', {
    action: 'build_queries',
    product_name: 'Máy Xay Sinh Tố Mini',
    category: 'Kitchen',
    orchestration_mode: 'mcp_neo_high'
  });
  assert.equal(qRes.ok, true);
  assert.equal(qRes.orchestration.mode, 'mcp_neo_high');
  assert.equal(Object.keys(qRes.queries.platforms).length, 4);
});

test('DEFAULT_OPUS_TASTE_RULES ships Taste v3 Hyper-Real Skin/Sharpness + No-Price Basket CTA and variants avoid hardcoded prices', () => {
  const v3 = DEFAULT_OPUS_TASTE_RULES.find((r) => r.id === 'taste_v3_hyperreal_skin_and_no_price_cta');
  assert.ok(v3, 'taste_v3_hyperreal_skin_and_no_price_cta must exist in DEFAULT_OPUS_TASTE_RULES');
  assert.equal(v3.version, 3);
  assert.equal(v3.status, 'approved');
  assert.equal(v3.approved_by, 'abu_neo_high_owner_verified');
  assert.match(v3.rule_body.gpt26_hyperreal_skin, /50mm f\/5\.6/);
  assert.match(v3.rule_body.no_price_final_cta, /Check giỏ hàng/);

  const variants = buildWinnerVariantBlueprints({
    parentRun: { id: 'clone_win_2', sourceTitle: 'Test demo', sourceDurationS: 20 },
    product: { name: 'Bình Giữ Nhiệt Inox 316' },
    count: 6
  });
  for (const v of variants) {
    assert.doesNotMatch(v.ctaText, /\b\d{2,3}[.,]\d{3}\s*đ|\bGiá minh bạch/iu, `CTA must not hardcode price: ${v.ctaText}`);
  }

  const v4 = DEFAULT_OPUS_TASTE_RULES.find((r) => r.id === 'taste_v4_sony_cinema_anti_ai_and_muse2_30s');
  assert.ok(v4, 'taste_v4_sony_cinema_anti_ai_and_muse2_30s must exist in DEFAULT_OPUS_TASTE_RULES');
  assert.equal(v4.version, 4);
  assert.equal(v4.status, 'approved');
  assert.equal(v4.approved_by, 'abu_neo_high_owner_verified');
  assert.match(v4.rule_body.cinema_cameras_and_color, /Sony BURANO 8\.6K/);
  assert.match(v4.rule_body.cinema_cameras_and_color, /Sony VENICE 2/);
  assert.match(v4.rule_body.cinema_cameras_and_color, /Sony FX5/);
  assert.match(v4.rule_body.muse2_exclusive_30s_clip_rule, /muse-video-2-ext/);

  const v5 = DEFAULT_OPUS_TASTE_RULES.find((r) => r.id === 'taste_v5_wardrobe_s0_measured_proportions');
  assert.ok(v5, 'taste_v5_wardrobe_s0_measured_proportions must exist in DEFAULT_OPUS_TASTE_RULES');
  assert.equal(v5.version, 5);
  assert.equal(v5.status, 'approved');

  const v6 = DEFAULT_OPUS_TASTE_RULES.find((r) => r.id === 'taste_v6_pinterest_high_craft_and_branding_mix');
  assert.ok(v6, 'taste_v6_pinterest_high_craft_and_branding_mix must exist in DEFAULT_OPUS_TASTE_RULES');
  assert.equal(v6.version, 6);
  assert.equal(v6.status, 'approved');
  assert.equal(v6.approved_by, 'abu_neo_high_owner_verified');
  assert.match(v6.rule_body.portfolio_mix_policy, /70-80%.*20-30%/);
  assert.match(v6.rule_body.ultra_creative_branding_standard, /FOOH/i);
});

test('Taste v6 portfolio allocator enforces 20-30% Ultra-Creative Branding mix across neutral SKUs with zero brand leakage', async () => {
  assert.equal(CREATIVE_TASTE_V6_ARCHETYPES.length, 12);
  assert.equal(CREATIVE_TASTE_V6_ARCHETYPES.filter((a) => a.portfolioRole === 'performance').length, 6);
  assert.equal(CREATIVE_TASTE_V6_ARCHETYPES.filter((a) => a.portfolioRole === 'branding').length, 6);
  assert.equal(SOCIAL_PLAN_PORTFOLIO_POLICY.minBrandingPct, 20);
  assert.equal(SOCIAL_PLAN_PORTFOLIO_POLICY.maxBrandingPct, 30);

  const neutralConcepts = Array.from({ length: 12 }, (_, idx) => ({
    id: `N${String(idx + 1).padStart(2, '0')}`,
    title: idx % 4 === 2 ? `Morning Pour-Over Ritual Aesthetic #${idx + 1}` : `Filter Pour Speed Test #${idx + 1}`,
    hookText: idx % 4 === 2 ? 'Brewing ritual vibe' : 'Stop bitter coffee extraction',
    awareness: idx % 4 === 2 ? 'Unaware' : 'Problem Aware'
  }));
  const mix = allocateSocialPlanPortfolioMix(neutralConcepts, {
    brandingTargetPct: 25,
    brandName: 'Kuro Studio',
    skuNames: ['Ceramic V60 Dripper', 'Gooseneck Kettle']
  });
  assert.equal(mix.concepts.length, 12);
  assert.equal(mix.summary.withinPolicy, true);
  assert.equal(mix.summary.brandingCount, 3);
  assert.equal(mix.summary.performanceCount, 9);
  assert.equal(mix.summary.brandingPct, 25);
  assert.equal(mix.summary.performancePct, 75);
  assert.equal(mix.summary.brandingSeedDeck.length, 6);
  const serialized = JSON.stringify(mix).toLowerCase();
  assert.doesNotMatch(serialized, /tinh mơ|sương mềm|chà lưng/u);

  // Verify incremental seeding on an existing DB that already has v1..v4 adds v5 & v6 without clobbering existing rules
  const db = createInMemoryD1();
  const env = { AUTH_DB: db };
  db._state.tasteRules.set('taste_v1_editorial_typography', {
    id: 'taste_v1_editorial_typography',
    version: 1,
    scope: 'global',
    source_advisor: 'claude-opus-5.5',
    rule_title: 'Existing Custom Modified Rule',
    rule_body_json: '{}',
    status: 'rolled_back',
    approved_by: 'owner',
    eval_notes: 'preserved',
    created_at: 1000,
    updated_at: 1000
  });
  const res = await handleTasteRules(new Request('https://example.test/api/taste-rules'), env, 'session_ui');
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.activeVersion, 6);
  assert.equal(data.archetypes.length, 12);
  assert.equal(data.portfolioPolicy.defaultBrandingPct, 25);
  assert.equal(data.rules.find((r) => r.id === 'taste_v1_editorial_typography')?.status, 'rolled_back', 'Existing DB rule state must never be overwritten');
  assert.ok(data.rules.find((r) => r.id === 'taste_v6_pinterest_high_craft_and_branding_mix')?.status === 'approved');

  // Verify buildBrandMasterPlan integrates Taste v6 70-80% Performance / 20-30% Branding cleanly on a neutral brand
  const neutralMaster = buildBrandMasterPlan({
    project: { id: 'proj_kuro', name: 'Kuro Coffee Studio', product: 'Ceramic V60 Dripper' },
    evgIntake: { sku: 'KURO-V60', name: 'Ceramic V60 Dripper', price_vnd: 280000 },
    ahmcPack: {
      sku: 'KURO-V60',
      variants: neutralConcepts.map((c) => ({
        id: c.id,
        title: c.title,
        hook_text: c.hookText,
        awareness: c.awareness,
        target_duration_s: 15
      }))
    },
    rndHandoffs: []
  });
  assert.equal(neutralMaster.totalConcepts, 12);
  assert.equal(neutralMaster.creativePortfolioMix.withinPolicy, true);
  assert.equal(neutralMaster.creativePortfolioMix.brandingPct, 25);
  assert.equal(neutralMaster.creativePortfolioMix.performancePct, 75);
  assert.ok(neutralMaster.concepts.every((c) => (c.portfolioRole === 'performance' || c.portfolioRole === 'branding') && c.creativeArchetype?.code));
});
