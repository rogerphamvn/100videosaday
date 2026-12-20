import test from 'node:test';
import assert from 'node:assert/strict';
import { compileMediaInput } from '../integrations/media-providers.mjs';
import {
  CINEMA_CAMERA_PROFILES,
  auditPromptErgonomicGrip,
  buildHyperRealPhotographyLock,
  classifySourceRole,
  orderSourcesForPhysics,
  selectCinemaCameraProfile
} from '../integrations/pass-e-physics.mjs';
import {
  buildModelPriceComparison,
  isMuse2VideoModel,
  planContinuousVideoSegments,
  resolveMaxClipSecondsForModel,
  validateVideoSegments
} from '../integrations/video-segment-planner.mjs';
import { buildChainExpansionPlan } from '../integrations/video-templates.mjs';
import { handleVideoClone } from '../cloudflare/video-clone-api.mjs';
import { TOOLS } from '../mcp/creative-hook-lab-mcp.mjs';

const TINY_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function makeImagePair() {
  return {
    megaPrompt: {
      schemaVersion: '1.0.0',
      promptId: 'mp_clone_1to1',
      revision: 1,
      mediaType: 'image',
      productLock: {
        identity: 'Tinh Mơ Sương Mềm 40cm 1 mặt lông kem 0.08mm',
        geometry: ['1 mặt đệm lông dày mịn; mặt lưng gỗ tre nhẵn trơn không có lông'],
        materials: ['Tre tự nhiên'],
        distinctiveFeatures: ['Vòng cổ trắng 4mm', 'Cán tre 40cm liền khối', 'Dây đay đuôi cán 6.5 cm'],
        packaging: [],
        logo: [],
        exactText: []
      },
      taste: { direction: '1:1 candid bathroom tutorial', mood: ['natural'], palette: ['warm travertine'], lighting: ['soft daylight'], photography: ['9:16'], antiGenericRules: [] },
      creative: {
        scene: 'Replicate Picture 1 pose 1:1 front-facing raised-leg calf dry brushing with Vietnamese woman from Picture 2 holding the S0 40cm bamboo brush ergonomically.',
        composition: '9:16 vertical',
        camera: 'eye-level tripod 1:1 match',
        subjectAction: 'brushing front lower leg upward',
        supportingProps: ['low wooden bath stool'],
        textOverlays: []
      },
      output: { aspectRatio: '9:16', widthPx: 1080, heightPx: 1920, colorSpace: 'sRGB' }
    },
    negativePrompt: {
      schemaVersion: '1.0.0',
      negativePromptId: 'np_clone_1to1',
      megaPromptId: 'mp_clone_1to1',
      megaPromptRevision: 1,
      mediaType: 'image',
      constraints: [{ severity: 'hard', category: 'product_geometry', instruction: 'backward twisted wrist behind leg, double-sided bristles' }]
    }
  };
}

test('1:1 Clone pins POSE_COMPOSITION_REF (#1), CHARACTER_IDENTITY_REF (#2), then S0 BackFace + Front refs', () => {
  const pair = makeImagePair();
  const sources = [
    { id: 'pose_1', kind: 'product', source_slot: -2, refRole: 'pose_reference', filename: 'orig_f4.jpg', data_url: TINY_PNG, fromApprovedJob: true },
    { id: 'char_1', kind: 'product', source_slot: -1, refRole: 'character_reference', filename: 'hero_kf1.png', data_url: 'https://cdn.kie.ai/hero_kf1.png', fromApprovedJob: true },
    { id: 's8', kind: 'product', source_slot: 8, filename: 'S0_08_Front_RoundHead.jpg', data_url: TINY_PNG },
    { id: 's11', kind: 'product', source_slot: 11, filename: 'S0_11_BackFace_HandScale.jpg', data_url: TINY_PNG }
  ];

  const ordered = orderSourcesForPhysics(sources, {
    promptText: pair.megaPrompt.creative.scene,
    productLock: pair.megaPrompt.productLock
  });
  assert.equal(classifySourceRole(ordered.ordered[0]).code, 'POSE_COMPOSITION_REF');
  assert.equal(classifySourceRole(ordered.ordered[1]).code, 'CHARACTER_IDENTITY_REF');
  assert.equal(ordered.ordered[2].source_slot, 11, 'S0 BackFace must come right after pose & character locks');

  // MiniMax H3 compact prompt preserves Picture 1 = POSE, Picture 2 = CHARACTER
  const mmCompiled = compileMediaInput(pair, {
    provider: 'kie',
    mediaType: 'image',
    modelId: 'minimax-h3/image-edit',
    parameters: { aspectRatio: '9:16', resolution: '2K' }
  }, sources);
  assert.equal(mmCompiled.image_urls[0], TINY_PNG);
  assert.equal(mmCompiled.image_urls[1], 'https://cdn.kie.ai/hero_kf1.png');
  assert.match(mmCompiled.prompt, /<Picture 1>\(ORIGINAL_POSE_COMPOSITION_REF_COPY_1TO1\)/);
  assert.match(mmCompiled.prompt, /<Picture 2>\(HERO_CHARACTER_OUTFIT_ROOM_LOCK\)/);

  // Canonical prompt (Nano Banana 3) opens with Pass E++ and includes 1:1 Clone Pose & Composition Lock
  const nbCompiled = compileMediaInput(pair, {
    provider: 'kie',
    mediaType: 'image',
    modelId: 'nano-banana-3',
    parameters: { aspectRatio: '9:16', resolution: '1K' }
  }, sources);
  assert.ok(nbCompiled.prompt.startsWith('=== HARD PHYSICAL ANATOMY LOCK (PASS E++'));
  assert.match(nbCompiled.prompt, /1:1 REVERSE-ENGINEERED CLONE POSE & KINEMATIC LEVER LOCK \(<Picture 1>/);
  assert.match(nbCompiled.prompt, /<Picture 1>.*\[POSE_COMPOSITION_REF\]/);
  assert.match(nbCompiled.prompt, /<Picture 2>.*\[CHARACTER_IDENTITY_REF\]/);
  assert.match(nbCompiled.prompt, /MANDATORY HAND PLACEMENT:.*6\.5cm sand-brown woven jute-cord tail sleeve/i);
});

test('auditPromptErgonomicGrip deterministically blocks mid-shaft/neck grips while avoiding negation & non-brush false positives', () => {
  const brushTruth = {
    identity: 'Tinh Mơ Sương Mềm 40cm 1 mặt lông',
    use_orientation: {
      cameraSees: 'tay cầm ở dải dây đay đuôi cán',
      grip: 'Hand wraps 100% around the 6.5 cm woven jute tail sleeve, pinky bordering the ivory cotton loop'
    }
  };
  // 1. Rejects mid-shaft & Vietnamese mid-shaft grip instructions
  const bad1 = auditPromptErgonomicGrip('Her right hand grips the 40cm bamboo handle at mid-shaft while brushing her forearm.', brushTruth);
  assert.equal(bad1.ok, false);
  const bad2 = auditPromptErgonomicGrip('Tay phải nắm giữa thân cán tre chải dọc cẳng tay.', brushTruth);
  assert.equal(bad2.ok, false);
  // 2. Rejects brushing contact prompt that omits jute tail grip completely
  const bad3 = auditPromptErgonomicGrip('Her left hand holds the bamboo brush brushing upward along her bare shin.', brushTruth);
  assert.equal(bad3.ok, false);
  // 3. PASSES proper jute-tail grip prompt EVEN when it includes negated mid-shaft warnings
  const good1 = auditPromptErgonomicGrip('Her right hand wraps 100% around the 6.5 cm woven jute tail sleeve beside the cotton loop (NEVER grip mid-shaft or near the neck) gliding bristles upward along her forearm.', brushTruth);
  assert.equal(good1.ok, true);
  // 4. PASSES hand-free still-life packshots
  const goodPack = auditPromptErgonomicGrip('Still-life product photo of the white retail box beside the 40cm bamboo brush on travertine stone.', brushTruth);
  assert.equal(goodPack.ok, true);
  // 5. PASSES unrelated bottle SKU mentioning bottle neck
  const bottleTruth = { identity: 'Serum Vitamin C 30ml glass dropper bottle', use_orientation: { cameraSees: 'amber glass bottle' } };
  const goodBottle = auditPromptErgonomicGrip('Hand holds the glass serum bottle near the neck while dropping serum onto palm.', bottleTruth);
  assert.equal(goodBottle.ok, true);
});

test('MCP chl_generate_media exposes pose_reference_data_url & character_ref_job_id while keeping 40 tools', () => {
  assert.equal(TOOLS.length, 40);
  const genTool = TOOLS.find((t) => t.name === 'chl_generate_media');
  assert.ok(genTool?.inputSchema?.properties?.pose_reference_data_url);
  assert.ok(genTool?.inputSchema?.properties?.character_ref_job_id);
});

test('GET /api/video-clone sorts completed 1:1 runs before unstarted 0/5 runs', async () => {
  let capturedSql = '';
  const mockDb = {
    prepare(sql) {
      if (sql.includes('FROM video_clone_runs') && sql.includes('ORDER BY')) capturedSql = sql;
      return {
        bind() { return this; },
        async run() { return { success: true }; },
        async first() { return { id: 'clone_done' }; },
        async all() {
          if (sql.includes('FROM edited_video_deliverables')) return { results: [] };
          return {
            results: [
              { id: 'clone_done', project_id: 'proj_1', status: 'done', final_video_id: 'ev_1', source_url: 'https://instagram.com/reel/A/', source_platform: 'instagram', source_title: 'Done Run', product_name: 'S0', nodes_json: '[]', created_at: 100, updated_at: 200 }
            ]
          };
        }
      };
    }
  };
  const res = await handleVideoClone(
    new Request('https://example.test/api/video-clone?projectId=proj_1', { method: 'GET' }),
    { AUTH_DB: mockDb },
    'session',
    '/api/video-clone'
  );
  assert.equal(res.status, 200);
  assert.match(capturedSql, /WHEN status = 'done' AND final_video_id IS NOT NULL THEN 0/);
});

test('APIMart muse-video-2-ext compiles aspect_ratio, 720p, image_urls and @Image1 reference header', () => {
  const pair = {
    megaPrompt: {
      mediaType: 'video',
      productLock: {
        identity: 'Tinh Mơ Sương Mềm 40cm 1 mặt lông',
        geometry: ['40cm straight bamboo handle', '6.5cm woven jute tail grip'],
        useOrientation: {
          contactFace: '0.08mm cream bristles inward',
          oppositeFace: 'smooth honey bamboo back outward',
          cameraSees: '3/4 back + 4mm white collar + visible bristle fringe',
          failCondition: 'never bristles facing camera or mid-shaft grip'
        }
      },
      creative: {
        durationS: 6,
        shots: [{ startS: 0, endS: 6, visual: 'Soapy hand wraps 100% around the 6.5 cm woven jute tail grip testing slip resistance.' }]
      },
      taste: { direction: 'documentary spa', mood: 'warm' },
      output: { aspectRatio: '9:16', widthPx: 720, heightPx: 1280, colorSpace: 'sRGB' }
    },
    negativePrompt: { constraints: [{ severity: 'critical', category: 'physics', instruction: 'no mid-shaft grip' }] }
  };
  const compiled = compileMediaInput(pair, {
    provider: 'apimart',
    mediaType: 'video',
    modelId: 'muse-video-2-ext',
    parameters: { aspectRatio: '9:16', duration: 6, resolution: '720p' }
  }, [
    { id: 'kf1', kind: 'product', refRole: 'approved_first_frame', source_slot: 0, data_url: TINY_PNG, media_type: 'image/png', name: 'kf1.png' },
    { id: 's0', kind: 'product', source_slot: 6, data_url: TINY_PNG, media_type: 'image/png', name: 'slot6.jpg' }
  ]);
  assert.equal(compiled.aspect_ratio, '9:16');
  assert.equal(compiled.resolution, '720p');
  assert.equal(compiled.duration, 6);
  assert.equal(compiled.nsfw_check, false);
  assert.equal(Array.isArray(compiled.image_urls), true);
  assert.equal(compiled.image_urls.length, 2);
  assert.match(compiled.prompt, /@Image1=APPROVED_FIRST_FRAME_LOCK/);
  assert.match(compiled.prompt, /@Image2=S0_PRODUCT/);
  assert.match(compiled.prompt, /MEGA_PROMPT PRODUCT LOCK/);
  assert.match(compiled.prompt, /ORIENTATION & GRIP LOCK/);
  assert.match(compiled.prompt, /NEGATIVE_PROMPT CONSTRAINTS/);
  assert.match(compiled.prompt, /40cm straight bamboo handle/);
  assert.match(compiled.prompt, /no mid-shaft grip/);
  assert.match(compiled.prompt, /50mm f\/5\.6 deep-focus/);
  assert.match(compiled.prompt, /zero plastic\/oily specular skin shine/);
});

test('GPT Image 2.6 Flare compiler auto-injects Taste v3 Hyper-Real Natural Skin Texture & Dual Sharpness lock', () => {
  const pair = {
    megaPrompt: {
      mediaType: 'image',
      productLock: {
        identity: 'Ceramic pour-over kettle with walnut handle',
        geometry: ['Tall gooseneck spout', 'Matte ceramic body'],
        materials: ['Matte stoneware', 'Natural walnut wood']
      },
      creative: {
        scene: 'Vietnamese woman pouring warm water beside matte stoneware kettle in morning daylight.'
      },
      taste: { direction: 'editorial documentary', mood: 'calm' },
      output: { aspectRatio: '9:16', widthPx: 1024, heightPx: 1792, colorSpace: 'sRGB', modelId: 'gpt-image-2.6-flare' }
    },
    negativePrompt: { constraints: [] }
  };
  const compiled = compileMediaInput(pair, {
    provider: 'apimart',
    mediaType: 'image',
    modelId: 'gpt-image-2.6-flare',
    parameters: { aspectRatio: '9:16', resolution: '1k' }
  }, [
    { id: 's0', kind: 'product', source_slot: 1, data_url: TINY_PNG, media_type: 'image/png', name: 'kettle.png' }
  ]);
  assert.match(compiled.prompt, /HYPER-REAL RAW PHOTOGRAPHY, NATURAL SKIN TEXTURE & DUAL SHARPNESS LOCK/);
  assert.match(compiled.prompt, /50mm f\/5\.6 deep-focus/);
  assert.match(compiled.prompt, /Sony BURANO 8\.6K Full-Frame Digital Motion Picture Camera/);
  assert.match(compiled.prompt, /HEAVY BLACK DUVETYNE NEGATIVE FILL/);
  assert.match(compiled.prompt, /ANTI-"AI LOOK" MOTION-PICTURE FRAMING/);
  assert.match(compiled.prompt, /TRUE-TO-LIFE NATURAL SKIN TEXTURE \(ANTI-PLASTIC LOCK/);
  assert.match(compiled.prompt, /DRY MATTE collarbones\/shoulders/);
  assert.match(compiled.prompt, /\[hyperreal_skin_anti_plastic\]/);
  assert.match(compiled.prompt, /\[cinema_anti_ai_framing\]/);
});

test('Taste v4 Sony Cinema profiles support BURANO 8.6K ARRI PL, VENICE 2 X-OCN (2383), and FX5 5K Open Gate 3:2', () => {
  assert.equal(Object.keys(CINEMA_CAMERA_PROFILES).length, 4);
  assert.equal(selectCinemaCameraProfile('sony_burano_arri_pl').id, 'sony_burano_arri_pl');
  assert.equal(selectCinemaCameraProfile('Sony VENICE 2 8K X-OCN Kodak 2383').id, 'sony_venice2_xocn_2383');
  assert.equal(selectCinemaCameraProfile('Sony FX5 Full-Frame 5K open gate 3:2 handheld').id, 'sony_fx5_opengate_docu');

  const veniceLock = buildHyperRealPhotographyLock({
    promptText: 'Vietnamese woman testing matte ceramic carafe in side window daylight',
    mediaType: 'image',
    modelId: 'gpt-image-2.6-flare',
    cinemaProfile: 'sony_venice2_xocn_2383'
  });
  assert.equal(veniceLock.profile.id, 'sony_venice2_xocn_2383');
  assert.match(veniceLock.lines.join('\n'), /Sony VENICE 2 Full-Frame 8K\/6K/);
  assert.match(veniceLock.lines.join('\n'), /Kodak 2383 Print Film Emulation/);
  assert.match(veniceLock.lines.join('\n'), /DRY MATTE forehead, nose bridge, cheekbones, neck/);
});

test('Muse 2 exclusive 30s/clip rule: 30s=1 clip, 45s=2 clips (30s+15s), 60s=2 clips (30s+30s) while other models stay 15s/clip', () => {
  assert.equal(isMuse2VideoModel('muse-video-2-ext'), true);
  assert.equal(isMuse2VideoModel('apimart:muse-video-2-ext'), true);
  assert.equal(isMuse2VideoModel('apimart:gemini-omni-1.2-flash'), false);
  assert.equal(isMuse2VideoModel('kie:minimax-h3/reference-to-video'), false);
  assert.equal(resolveMaxClipSecondsForModel('muse-video-2-ext'), 30);
  assert.equal(resolveMaxClipSecondsForModel('gemini-omni-1.2-flash'), 15);

  // Price matrix gives Muse 2 1 clip for 30s & 2 clips for 60s, while Omni Flash stays 2 & 4 clips
  const p30 = buildModelPriceComparison({ mediaType: 'video', durationSeconds: 30 });
  const muse30 = p30.models.find((m) => m.modelId === 'muse-video-2-ext');
  const omni30 = p30.models.find((m) => m.modelId === 'gemini-omni-1.2-flash');
  assert.equal(muse30.clipCount, 1);
  assert.equal(muse30.clipDurationS, 30);
  assert.equal(muse30.stitchRequired, false);
  assert.equal(omni30.clipCount, 2);
  assert.equal(omni30.clipDurationS, 15);
  assert.equal(omni30.stitchRequired, true);

  const p60 = buildModelPriceComparison({ mediaType: 'video', durationSeconds: 60 });
  const muse60 = p60.models.find((m) => m.modelId === 'muse-video-2-ext');
  const omni60 = p60.models.find((m) => m.modelId === 'gemini-omni-1.2-flash');
  assert.equal(muse60.clipCount, 2);
  assert.equal(muse60.clipDurationS, 30);
  assert.equal(omni60.clipCount, 4);
  assert.equal(omni60.clipDurationS, 15);

  // Segment planner & validator for Muse 2 (30s=1, 45s=30+15, 60s=30+30) vs Omni (30s=2x15, 45s=3x15, 60s=4x15)
  const segM30 = planContinuousVideoSegments({ durationSeconds: 30, preferredModel: 'apimart:muse-video-2-ext' });
  assert.equal(segM30.clip_count, 1);
  assert.equal(segM30.stitch_required, false);
  assert.equal(segM30.segments[0].duration_s, 30);
  assert.equal(validateVideoSegments(segM30.segments, 30, { modelId: 'muse-video-2-ext' }).valid, true);

  const segM45 = planContinuousVideoSegments({ durationSeconds: 45, preferredModel: 'apimart:muse-video-2-ext' });
  assert.equal(segM45.clip_count, 2);
  assert.deepEqual(segM45.segments.map((s) => s.duration_s), [30, 15]);
  assert.equal(validateVideoSegments(segM45.segments, 45).valid, true);

  const segM60 = planContinuousVideoSegments({ durationSeconds: 60, preferredModel: 'apimart:muse-video-2-ext' });
  assert.equal(segM60.clip_count, 2);
  assert.deepEqual(segM60.segments.map((s) => s.duration_s), [30, 30]);
  assert.equal(validateVideoSegments(segM60.segments, 60).valid, true);

  const segOmni60 = planContinuousVideoSegments({ durationSeconds: 60, preferredModel: 'apimart:gemini-omni-1.2-flash' });
  assert.equal(segOmni60.clip_count, 4);
  assert.deepEqual(segOmni60.segments.map((s) => s.duration_s), [15, 15, 15, 15]);
  assert.equal(validateVideoSegments(segOmni60.segments, 60).valid, true);

  // Chain expansion plan honors Muse 2 30s/clip exclusively while keeping default models at 15s/clip
  const chainMuse30 = buildChainExpansionPlan({ targetDurationS: 30, videoModelId: 'muse-video-2-ext' });
  assert.equal(chainMuse30.clipCount, 1);
  assert.equal(chainMuse30.clips[0].range, '0–30s');
  const chainMuse60 = buildChainExpansionPlan({ targetDurationS: 60, videoModelId: 'muse-video-2-ext' });
  assert.equal(chainMuse60.clipCount, 2);
  assert.deepEqual(chainMuse60.clips.map((c) => c.range), ['0–30s', '30–60s']);
  const chainStd60 = buildChainExpansionPlan({ targetDurationS: 60, videoModelId: 'gemini-omni-1.2-flash' });
  assert.equal(chainStd60.clipCount, 4);
});
