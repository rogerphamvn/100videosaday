import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  REA_VIDEO_PROTOCOL,
  REA_VIDEO_UPSTREAM,
  REA_VIDEO_VERSION,
  REA_VISUAL_TAXONOMY_11,
  buildOpusReaVideoSystemBrief,
  buildReaVideoCloneBlueprint,
  matchAhmcConceptsToAngleWarehouse
} from '../integrations/rea-video-clone.mjs';
import { handleVideoClone } from '../cloudflare/video-clone-api.mjs';
import { handleWinnerCloneVariants } from '../cloudflare/product-viral-and-variants-api.mjs';

function createMockD1ForCloneAndVariants() {
  const projects = new Map([
    ['proj_ceramic_1', { id: 'proj_ceramic_1', name: 'Ceramic Pour-Over Dripper V60' }]
  ]);
  const cloneRuns = new Map();
  const variants = new Map();
  const tasteRules = new Map();
  const bridgeJobs = [];

  return {
    _state: { cloneRuns, variants, tasteRules, bridgeJobs },
    prepare(sql) {
      let args = [];
      const stmt = {
        bind(...params) {
          args = params;
          return stmt;
        },
        async run() {
          if (sql.includes('CREATE TABLE') || sql.includes('CREATE INDEX')) return { success: true };
          if (sql.includes('INSERT INTO video_clone_runs')) {
            const [
              id, project_id, batch_label, source_url, source_platform, source_title, source_ad_id, source_duration_s,
              source_thumb_url, product_url, product_name, product_thumb_url, clone_count, hook_variants,
              video_model_id, voice_preset, explainer_style_id, progress_label, nodes_json, created_at, updated_at
            ] = args;
            cloneRuns.set(id, {
              id, project_id, batch_label, source_url, source_platform, source_title, source_ad_id, source_duration_s,
              source_thumb_url, product_url, product_name, product_thumb_url, clone_count, hook_variants,
              video_model_id, voice_preset, explainer_style_id, status: 'running', progress_label, nodes_json,
              final_video_id: null, final_video_url: null, created_at, updated_at
            });
            return { success: true };
          }
          if (sql.includes('INSERT INTO agent_bridge_jobs')) {
            bridgeJobs.push({ sql, args });
            return { success: true };
          }
          if (sql.includes('INSERT OR IGNORE INTO creative_taste_rules')) {
            const [id, version, scope, source_advisor, rule_title, rule_body_json, status, approved_by, eval_notes, created_at, updated_at] = args;
            if (!tasteRules.has(id)) {
              tasteRules.set(id, { id, version, scope, source_advisor, rule_title, rule_body_json, status, approved_by, eval_notes, created_at, updated_at });
            }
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
              created_at, updated_at
            });
            return { success: true };
          }
          return { success: true };
        },
        async first() {
          if (sql.includes('FROM production_projects WHERE id = ?')) return projects.get(args[0]) || null;
          if (sql.includes('SELECT COUNT(*) AS cnt FROM workflow_sources')) return { cnt: 6 };
          if (sql.includes('FROM video_clone_runs WHERE id = ? AND project_id = ?')) {
            const r = cloneRuns.get(args[0]);
            return r && r.project_id === args[1] ? r : null;
          }
          if (sql.includes('FROM video_clone_runs WHERE id = ?')) return cloneRuns.get(args[0]) || null;
          if (sql.includes('FROM video_clone_runs WHERE project_id = ? LIMIT 1')) {
            for (const r of cloneRuns.values()) if (r.project_id === args[0]) return r;
            return null;
          }
          return null;
        },
        async all() {
          if (sql.includes('FROM video_clone_runs')) {
            return { results: Array.from(cloneRuns.values()).filter((r) => r.project_id === args[0]) };
          }
          if (sql.includes('FROM creative_taste_rules')) {
            return { results: Array.from(tasteRules.values()).filter((r) => r.status === 'approved') };
          }
          if (sql.includes('FROM winner_clone_variants')) {
            return { results: Array.from(variants.values()).filter((r) => r.project_id === args[0]) };
          }
          return { results: [] };
        }
      };
      return stmt;
    }
  };
}

test('REA_VISUAL_TAXONOMY_11 & REA_VIDEO_PROTOCOL export 11 frozen classes, 4 phases, 3-layer isolation, and 5 guardrails', () => {
  assert.equal(REA_VIDEO_VERSION, '1.0.0-apache2');
  assert.equal(REA_VIDEO_UPSTREAM, 'https://github.com/JuneYaooo/rea-video');
  assert.equal(Object.isFrozen(REA_VISUAL_TAXONOMY_11), true);
  assert.equal(REA_VISUAL_TAXONOMY_11.length, 11);

  const expectedIds = [
    'live_action', 'film_footage', 'ai_video', 'digital_human',
    '3d_render', '2d_animation', 'stop_motion', 'code_render',
    'screen_record', 'static_pan', 'still_frame'
  ];
  assert.deepEqual(REA_VISUAL_TAXONOMY_11.map((x) => x.id), expectedIds);
  for (const item of REA_VISUAL_TAXONOMY_11) {
    assert.equal(Object.isFrozen(item), true);
    assert.ok(item.labelEn && item.labelVi && item.remakeRoute);
  }

  assert.equal(Object.isFrozen(REA_VIDEO_PROTOCOL), true);
  assert.equal(REA_VIDEO_PROTOCOL.fourPhases.length, 4);
  assert.deepEqual(REA_VIDEO_PROTOCOL.threeLayerIsolation.audioThreeTracks, ['vocals', 'music', 'sfx']);
  assert.equal(REA_VIDEO_PROTOCOL.coreGuardrails.length, 5);
});

test('Zero hardcoded brand or price leakage in integrations/rea-video-clone.mjs and test file', () => {
  const reaSource = readFileSync(new URL('../integrations/rea-video-clone.mjs', import.meta.url), 'utf8');
  const testSource = readFileSync(new URL('./rea-video-clone-and-matcher.test.mjs', import.meta.url), 'utf8');
  const forbidden = ['tinh ' + 'mơ', 'sương ' + 'mềm', '139.' + '000'];
  for (const token of forbidden) {
    assert.equal(reaSource.toLowerCase().includes(token), false, `Found forbidden token in rea-video-clone.mjs`);
    assert.equal(testSource.toLowerCase().includes(token), false, `Found forbidden token in test file`);
  }
});

test('buildOpusReaVideoSystemBrief encodes 11-class breakdown, 3-layer isolation, physical ergonomics, and zero-hallucination rules', () => {
  const brief = buildOpusReaVideoSystemBrief({
    name: 'Insulated Titanium Bottle 750ml',
    ergonomicGrip: 'Hold strictly by the textured silicone sleeve around the lower body; never pinch only the flip cap.',
    singleSided: true,
    physicalAnatomy: '750ml matte cylindrical flask, leak-proof hinged spout lid, detachable silicone base boot'
  });

  assert.match(brief, /1\.0\.0-apache2/);
  assert.match(brief, /live_action/);
  assert.match(brief, /code_render/);
  assert.match(brief, /still_frame/);
  assert.match(brief, /vocals, music, sfx/);
  assert.match(brief, /intent\.swaps/);
  assert.match(brief, /intent\.adapt/);
  assert.match(brief, /needs_visual_review/);
  assert.match(brief, /CHARACTER_IDENTITY_REF/);
  assert.match(brief, /Insulated Titanium Bottle 750ml/);
  assert.match(brief, /textured silicone sleeve/);
  assert.match(brief, /Single-sided working surface/i);
});

test('buildReaVideoCloneBlueprint produces deterministic decompose, model-aware intent, and auto-derived physical adapt rules', () => {
  // 1. Auto-derived adapt rules for neutral ceramic dripper with ergonomicGrip & singleSided
  const bp = buildReaVideoCloneBlueprint({
    sourceClip: {
      title: 'Morning Pour-Over Bloom 24s',
      extractedFrames: [
        { idx: 1, range: '0-6s', frameUrl: '/frames/f1.jpg', visualClass: 'live_action', onScreenText: '30s bloom trick', origAction: 'Barista pours spiral water' },
        { idx: 2, range: '6-14s', frameUrl: '/frames/f2.jpg', visualClass: 'film_footage', origAction: 'Close-up ribbed dripper extraction' }
      ]
    },
    product: {
      name: 'Ceramic Pour-Over Dripper V60',
      ergonomicGrip: 'Hold exclusively by the side ceramic ear handle; never touch the hot conical rim.',
      singleSided: 'Spiral inner ribs face upward/inward to hold filter paper; flat base sits flush on glass carafe.'
    },
    modelId: 'muse-video-2-ext'
  });

  assert.equal(bp.protocolVersion, REA_VIDEO_VERSION);
  assert.equal(bp.decompose.shotCount, 2);
  assert.equal(bp.decompose.needsVisualReview, false);
  assert.equal(bp.decompose.shots[0].visualClass, 'live_action');
  assert.equal(bp.decompose.shots[0].stripOnScreenOverlays, true);
  assert.equal(bp.decompose.shots[1].visualClass, 'film_footage');
  assert.equal(bp.intent.model, 'muse-video-2-ext');
  assert.equal(bp.intent.generate.maxClipSeconds, 30);
  assert.ok(bp.intent.swaps.length >= 3);

  const gripAdapt = bp.intent.adapt.find((a) => a.axis === 'ergonomic_grip');
  const sideAdapt = bp.intent.adapt.find((a) => a.axis === 'single_sided_orientation');
  assert.ok(gripAdapt, 'Auto-derived ergonomic_grip adapt rule must exist');
  assert.match(gripAdapt.adaptedAction, /ceramic ear handle/);
  assert.ok(sideAdapt, 'Auto-derived single_sided_orientation adapt rule must exist');
  assert.match(sideAdapt.adaptedAction, /Spiral inner ribs/);

  // 2. Manual adapt rules are preserved without duplicating auto rules when already covered
  const bpManual = buildReaVideoCloneBlueprint({
    sourceClip: {
      extractedFrames: [{ idx: 1, origAction: 'Holding bottle' }] // missing visualClass and frameUrl -> needsVisualReview!
    },
    product: {
      name: 'Insulated Bottle',
      ergonomicGrip: 'Hold lower silicone sleeve',
      singleSided: true
    },
    adaptRules: [
      { ruleId: 'manual_grip', axis: 'ergonomic_grip', adaptedAction: 'Custom silicone sleeve grip' },
      { ruleId: 'manual_orient', axis: 'single_sided_orientation', adaptedAction: 'Custom spout orientation' }
    ],
    modelId: 'gemini-omni-1.2-flash'
  });
  assert.equal(bpManual.decompose.needsVisualReview, true);
  assert.equal(bpManual.decompose.shots[0].reviewStatus, 'needs_visual_review');
  assert.equal(bpManual.intent.generate.maxClipSeconds, 15);
  assert.equal(bpManual.intent.adapt.length, 2);
});

test('matchAhmcConceptsToAngleWarehouse matches verified clips, routes unmatched to build_original, and rejects outdated/low-engagement clips', () => {
  const concepts = [
    {
      id: 'c_bloom',
      title: 'Chiết xuất cà phê cân bằng không bị đắng khét',
      angleId: 'A2',
      hook: 'Đổ nước vòng tròn 30s giúp cà phê nở đều',
      meat: 'Rãnh xoắn gốm giữ nhiệt ổn định',
      cta: 'Xem phễu gốm trong giỏ hàng',
      keywords: ['pour-over', 'ceramic', 'dripper', 'bloom']
    },
    {
      id: 'c_travel',
      title: 'Pha cà phê dã ngoại siêu gọn trên núi',
      angleId: 'A7',
      hook: 'Bỏ balo đi trekking chỉ 250g',
      meat: 'Khớp silicone chống va đập',
      cta: 'Chọn combo du lịch',
      keywords: ['camping', 'trekking', 'portable']
    },
    {
      id: 'c_outdated_only',
      title: 'So sánh nhiệt độ rót nước sôi',
      angleId: 'A5',
      hook: '92 độ C vs 100 độ C',
      keywords: ['temperature', 'kettle', 'water']
    }
  ];

  const radarAngles = [
    { angleId: 'A2', title: 'Pour-Over Bloom Technique & Extraction', keywords: ['pour-over', 'bloom', 'dripper'], winIndex: 86 },
    { angleId: 'A5', title: 'Water Temperature Comparison', keywords: ['temperature', 'kettle'], winIndex: 72 }
  ];

  const viralClips = [
    {
      id: 'clip_valid_a2',
      platform: 'instagram_reels',
      sourceUrl: 'https://www.instagram.com/reel/VALID_V60_1/',
      title: '30s Ceramic Pour-Over Dripper Bloom Tutorial',
      angleId: 'A2',
      keywords: ['pour-over', 'ceramic', 'dripper', 'bloom'],
      viralPass: true,
      viralTier: 'mega_viral',
      evidenceStatus: 'monid_verified_live',
      likes: 34_000,
      views: 680_000
    },
    {
      id: 'clip_rejected_old_a5',
      platform: 'tiktok_vn',
      sourceUrl: 'https://www.tiktok.com/@test/video/999',
      title: 'Water Temperature Kettle Test 92C vs 100C',
      angleId: 'A5',
      keywords: ['temperature', 'kettle', 'water'],
      viralPass: false,
      viralTier: 'rejected_outdated',
      evidenceStatus: 'rejected_outdated',
      likes: 95_000,
      views: 1_500_000
    },
    {
      id: 'clip_rejected_low_a5',
      platform: 'instagram_reels',
      sourceUrl: 'https://www.instagram.com/reel/LOW_A5/',
      title: 'Temperature Kettle Pour Test',
      angleId: 'A5',
      keywords: ['temperature', 'kettle'],
      viralPass: false,
      viralTier: 'rejected_low_engagement',
      evidenceStatus: 'rejected_low_engagement',
      likes: 12,
      views: 420
    }
  ];

  const matchReport = matchAhmcConceptsToAngleWarehouse({ concepts, radarAngles, viralClips });
  assert.equal(matchReport.totalConcepts, 3);
  assert.equal(matchReport.matchedCount, 1);
  assert.equal(matchReport.originalCount, 2);

  const r1 = matchReport.results.find((r) => r.conceptId === 'c_bloom');
  assert.equal(r1.decision, 'clone_available');
  assert.equal(r1.recommendedAction, 'attach_and_open_clone_studio');
  assert.ok(r1.matchScore >= 70);
  assert.equal(r1.matchedViralClip.id, 'clip_valid_a2');
  assert.equal(r1.matchedAngle.angleId, 'A2');

  const r2 = matchReport.results.find((r) => r.conceptId === 'c_travel');
  assert.equal(r2.decision, 'build_original');
  assert.equal(r2.recommendedAction, 'continue_normal_ahmc_pipeline');
  assert.equal(r2.matchedViralClip, null);

  const r3 = matchReport.results.find((r) => r.conceptId === 'c_outdated_only');
  assert.equal(r3.decision, 'build_original');
  assert.equal(r3.recommendedAction, 'continue_normal_ahmc_pipeline');
  assert.equal(r3.matchedViralClip, null);
  assert.equal(r3.matchedAngle.angleId, 'A5');
});

test('POST & GET /api/video-clone attach reaProtocol on run and Node 03 without breaking existing fields', async () => {
  const db = createMockD1ForCloneAndVariants();
  const env = { AUTH_DB: db };

  const postRes = await handleVideoClone(
    new Request('https://example.test/api/video-clone', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId: 'proj_ceramic_1',
        sourceUrl: 'https://www.instagram.com/reel/V60DEMO/',
        sourceTitle: '28K likes · 24s Pour-Over Dripper Tutorial',
        sourceDurationS: 24,
        videoModelId: 'muse-video-2-ext',
        ergonomicGrip: 'Hold only by side ceramic ear handle',
        singleSided: true,
        extractedFrames: [
          { idx: 1, range: '0-8s', frameUrl: '/angle-media/v60_f1.jpg', visualClass: 'live_action', origAction: 'Pouring spiral water' },
          { idx: 2, range: '8-24s', frameUrl: '/angle-media/v60_f2.jpg', visualClass: 'film_footage', origAction: 'Carafe extraction close-up' }
        ]
      })
    }),
    env,
    'session_ui',
    '/api/video-clone'
  );
  assert.equal(postRes.status, 201);
  const postJson = await postRes.json();
  assert.equal(postJson.ok, true);
  assert.ok(postJson.run.reaProtocol);
  assert.equal(postJson.run.reaProtocol.version, REA_VIDEO_VERSION);
  assert.equal(postJson.run.reaProtocol.taxonomy11Count, 11);
  assert.equal(postJson.run.reaProtocol.opusBriefReady, true);
  assert.equal(postJson.run.reaProtocol.fourPhases.length, 4);
  assert.deepEqual(postJson.run.reaProtocol.threeLayerIsolation.audioThreeTracks, ['vocals', 'music', 'sfx']);
  assert.ok(postJson.run.reaProtocol.intent.adapt.some((a) => a.axis === 'ergonomic_grip'));
  assert.ok(postJson.run.reaProtocol.intent.adapt.some((a) => a.axis === 'single_sided_orientation'));

  const node03 = postJson.run.nodes.find((n) => n.key === 'analyze');
  assert.ok(node03);
  assert.equal(node03.reaStageLabel, 'Phân tích ngược REA-Video 11 lớp · Opus 5.5');
  assert.equal(node03.reaProtocol.taxonomy11Count, 11);
  assert.equal(node03.extracted, true);

  const getRes = await handleVideoClone(
    new Request('https://example.test/api/video-clone?projectId=proj_ceramic_1', { method: 'GET' }),
    env,
    'session_ui',
    '/api/video-clone'
  );
  assert.equal(getRes.status, 200);
  const getJson = await getRes.json();
  assert.equal(getJson.runs.length, 1);
  assert.equal(getJson.runs[0].reaProtocol.version, REA_VIDEO_VERSION);
});

test('Cloud Opus 5.5 Variant Director injects REA-Video system brief into Claude Opus 5.5 messages', async () => {
  const db = createMockD1ForCloneAndVariants();
  await db.prepare(
    `INSERT INTO video_clone_runs
      (id, project_id, batch_label, source_url, source_platform, source_title, source_ad_id, source_duration_s,
       source_thumb_url, product_url, product_name, product_thumb_url, clone_count, hook_variants,
       video_model_id, voice_preset, explainer_style_id, progress_label, nodes_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    'clone_bottle_1', 'proj_ceramic_1', '🔥 IG · 30K like', 'https://www.instagram.com/reel/BOTTLE1/', 'instagram',
    '30K likes · Insulated Bottle Drop Test', 'ig_BOTTLE1', 20, '', '', 'Insulated Titanium Bottle', '', 1, 2,
    'muse-video-2-ext', 'Thục Đoan', null, 'done', JSON.stringify([{ key: 'analyze', scenes: [{ idx: 1 }] }]), 1, 1
  ).run();

  const capturedBodies = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    capturedBodies.push({ url: String(url), body: JSON.parse(init.body) });
    return new Response(JSON.stringify({
      choices: [{
        message: {
          content: JSON.stringify({
            variants: [
              { variantCode: 'V1', title: 'Hook Test Rơi Độ Cao', hookText: 'Thả rơi 1.5m vẫn giữ nhiệt 12h', ctaText: 'Xem chi tiết trong giỏ hàng' },
              { variantCode: 'V2', title: 'Góc Nhìn Nắp Mở 1 Tay', hookText: 'Bật nắp một tay khi đang lái xe', ctaText: 'Chọn màu bạn thích ở giỏ hàng' }
            ]
          })
        }
      }]
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };

  try {
    const res = await handleWinnerCloneVariants(
      new Request('https://example.test/api/video-clone/variants/duplicate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: 'proj_ceramic_1',
          parentRunId: 'clone_bottle_1',
          count: 2,
          videoModelId: 'muse-video-2-ext',
          orchestrationMode: 'cloud_opus'
        })
      }),
      { AUTH_DB: db, WORKFLOW_AI_EXECUTION_ENABLED: 'true', OPENROUTER_API_KEY: 'test-or-key' },
      'session_ui',
      '/api/video-clone/variants/duplicate'
    );
    assert.equal(res.status, 201);
    const json = await res.json();
    assert.equal(json.plannerOrigin, 'cloud_opus_5_5_live');
    assert.equal(capturedBodies.length, 1);
    const sysMsg = capturedBodies[0].body.messages.find((m) => m.role === 'system');
    assert.ok(sysMsg, 'OpenRouter Cloud Opus 5.5 request must include system message');
    assert.match(sysMsg.content, /REA-VIDEO CLONE PROTOCOL/);
    assert.match(sysMsg.content, /live_action/);
    assert.match(sysMsg.content, /intent\.swaps/);
    assert.match(sysMsg.content, /intent\.adapt/);
  } finally {
    globalThis.fetch = origFetch;
  }
});
