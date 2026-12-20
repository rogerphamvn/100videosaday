import test from 'node:test';
import assert from 'node:assert/strict';
import { compileMediaInput } from '../integrations/media-providers.mjs';
import { auditPromptErgonomicGrip, classifySourceRole, orderSourcesForPhysics } from '../integrations/pass-e-physics.mjs';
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
  assert.match(compiled.prompt, /TRUE-TO-LIFE NATURAL SKIN TEXTURE \(ANTI-PLASTIC LOCK\)/);
  assert.match(compiled.prompt, /DRY MATTE collarbones\/shoulders/);
  assert.match(compiled.prompt, /\[hyperreal_skin_anti_plastic\]/);
});
