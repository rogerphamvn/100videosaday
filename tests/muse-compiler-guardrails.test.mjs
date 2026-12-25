import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MUSE_CINEMATOGRAPHY_RULES,
  MUSE_ANTI_PLASTIC_NEGATIVES,
  buildMuseCinematographyBlock
} from '../integrations/muse-video-prompts.mjs';
import { compileMediaInput } from '../integrations/media-providers.mjs';

test('MUSE_CINEMATOGRAPHY_RULES & buildMuseCinematographyBlock enforce M7 natural human eyes & rigid unbending product shaft', () => {
  const m7 = MUSE_CINEMATOGRAPHY_RULES.find((r) => r.id === 'M7');
  assert.ok(m7, 'Rule M7 (Natural Eye Aperture & Rigid Straight-Shaft Lock) must be registered');
  assert.match(m7.enDirective, /normal relaxed human eyelid aperture/i);
  assert.match(m7.enDirective, /100% ruler-straight and unbending/i);

  for (const neg of ['no wide bulging eyes', 'no uncanny wide-eyed stare', 'no curved or bent rigid handle', 'no rubbery warping shaft']) {
    assert.ok(MUSE_ANTI_PLASTIC_NEGATIVES.includes(neg), `MUSE_ANTI_PLASTIC_NEGATIVES must include "${neg}"`);
  }

  const block = buildMuseCinematographyBlock({
    mediaType: 'video',
    promptText: 'candid mirror selfie testing neutral wooden brush on shoulder',
    angleId: 'A1',
    durationS: 6
  });
  const joined = block.lines.join('\n');
  assert.match(joined, /NATURAL EYE APERTURE & RIGID STRAIGHT-SHAFT LOCK/u);
  assert.match(joined, /zero curving, bowing, or rubbery motion warp/i);
  assert.ok(block.antiPlasticNegatives.includes('no wide bulging eyes'));
  assert.ok(block.antiPlasticNegatives.includes('no curved or bent rigid handle'));
});

test('compileMediaInput with promptMode="raw_multishot_drama" on muse-video-2-ext preserves exact 9-block prompt & @Image1..@Image10 slot order', () => {
  const long9Block = 'FORMAT: One 9:16 live-action drama scene, 15 seconds, 4 shots, only hard cuts.\n\n' +
    'REFERENCES\n- @Image1 = CHU HUNG\n- @Image2 = MINH\n- @Image3 = CAFE_MAIN\n\n' +
    'SHOTS\n' +
    '1. 0-3.7s: Over-shoulder from behind CHU HUNG. ' + 'A'.repeat(5000) + '\n' +
    '4. 10.7-15s: Close-up of CHU HUNG. Says once in southern Vietnamese: "Tao ráng giữ quán kiếm tiền mổ mắt trước khi mù đó con!"';

  const sources = [
    { kind: 'product', filename: 'front_bristle_slot1.jpg', data_url: 'data:image/jpeg;base64,AA==' },
    { kind: 'product', filename: 'backface_slot2.jpg', data_url: 'data:image/jpeg;base64,BB==' },
    { kind: 'product', filename: 'place_slot3.jpg', data_url: 'data:image/jpeg;base64,CC==' }
  ];
  const promptPair = {
    megaPrompt: {
      mediaType: 'video',
      productLock: {
        identity: 'Single-sided brush with smooth bare wood back',
        geometry: ['1 mặt lông'],
        useOrientation: { contactFace: 'bristles' }
      },
      creative: {
        durationS: 15,
        shots: [{ shotId: 's1', startS: 0, endS: 15, visual: long9Block }]
      },
      output: { aspectRatio: '9:16', widthPx: 1080, heightPx: 1920, colorSpace: 'sRGB' }
    },
    negativePrompt: { constraints: [] }
  };

  const rawOut = compileMediaInput(
    promptPair,
    { provider: 'apimart', mediaType: 'video', modelId: 'muse-video-2-ext', parameters: { aspectRatio: '9:16', duration: 15, resolution: '720p', promptMode: 'raw_multishot_drama' } },
    sources
  );
  assert.equal(rawOut.prompt, long9Block, 'raw_multishot_drama must send full 9-block prompt verbatim beyond 4400 chars');
  assert.deepEqual(rawOut.image_urls, sources.map((s) => s.data_url), 'raw_multishot_drama must preserve exact @Image1..@ImageN order');
  assert.doesNotMatch(rawOut.prompt, /SINGLE UNBROKEN CONTINUOUS TAKE|zero mid-clip jump cuts|show bare S0 product/i);
  assert.equal(rawOut.nsfw_check, false);

  const stdOut = compileMediaInput(
    promptPair,
    { provider: 'apimart', mediaType: 'video', modelId: 'muse-video-2-ext', parameters: { aspectRatio: '9:16', duration: 15, resolution: '720p' } },
    sources
  );
  assert.match(stdOut.prompt, /SINGLE UNBROKEN CONTINUOUS TAKE, 0 CUTS/, 'default standard mode must remain 100% unchanged');
  assert.ok(stdOut.prompt.length <= 4400, 'default standard mode retains 4400-char ceiling');
});

test('compileMediaInput supports APIMart muse-image-2-ext, gpt-image-2.6-ext, gpt-image-2.6-sunburst & promptMode="raw_drama_image"', () => {
  const dramaPortrait = 'An ordinary Vietnamese man of 47, photographed in a working day. Plain face, not handsome, sweat-clumped hair needing a cut, 2-day stubble.';
  const imgPair = {
    megaPrompt: {
      mediaType: 'image',
      productLock: {
        identity: 'Single-sided brush with smooth bare wood back',
        geometry: ['1 mặt lông']
      },
      creative: { scene: dramaPortrait },
      output: { aspectRatio: '3:4', widthPx: 1080, heightPx: 1440, colorSpace: 'sRGB' }
    },
    negativePrompt: { constraints: [] }
  };
  const refs = [
    { kind: 'product', filename: 'portrait_slot1.jpg', data_url: 'data:image/jpeg;base64,AA==' },
    { kind: 'product', filename: 'place_slot2.jpg', data_url: 'data:image/jpeg;base64,BB==' }
  ];

  // 1. muse-image-2-ext with 0 refs (fresh portrait, raw_drama_image)
  const muse0 = compileMediaInput(
    imgPair,
    { provider: 'apimart', mediaType: 'image', modelId: 'muse-image-2-ext', parameters: { aspectRatio: '3:4', resolution: '2k', promptMode: 'raw_drama_image' } },
    []
  );
  assert.equal(muse0.prompt, dramaPortrait);
  assert.equal(muse0.aspect_ratio, '3:4');
  assert.equal(muse0.resolution, '2K');
  assert.equal(muse0.n, 1);
  assert.equal(muse0.nsfw_check, false);
  assert.equal('size' in muse0, false, 'muse-image-2-ext must use aspect_ratio, not size');
  assert.equal('quality' in muse0, false, 'muse-image-2-ext must omit quality');
  assert.equal('image_urls' in muse0, false, 'muse-image-2-ext must omit image_urls when 0 refs');

  // 2. muse-image-2-ext with 2 refs preserves exact order
  const muse2 = compileMediaInput(
    imgPair,
    { provider: 'apimart', mediaType: 'image', modelId: 'muse-image-2-ext', parameters: { aspectRatio: '16:9', resolution: '2K', promptMode: 'raw_drama_image' } },
    refs
  );
  assert.deepEqual(muse2.image_urls, refs.map((r) => r.data_url));

  // 3. gpt-image-2.6-ext flat per-image with version="sunburst" & quality="high"
  const extOut = compileMediaInput(
    imgPair,
    { provider: 'apimart', mediaType: 'image', modelId: 'gpt-image-2.6-ext', parameters: { aspectRatio: '9:16', resolution: '1k', version: 'sunburst', quality: 'high', promptMode: 'raw_drama_image' } },
    refs
  );
  assert.equal(extOut.prompt, dramaPortrait);
  assert.equal(extOut.version, 'sunburst');
  assert.equal(extOut.size, '9:16');
  assert.equal(extOut.resolution, '1k');
  assert.equal(extOut.quality, 'high');
  assert.equal(extOut.nsfw_check, false);
  assert.deepEqual(extOut.image_urls, refs.map((r) => r.data_url));

  // 4. gpt-image-2.6-sunburst token-billed forwards explicit quality (avoids APIMart max reserve!)
  const sunOut = compileMediaInput(
    imgPair,
    { provider: 'apimart', mediaType: 'image', modelId: 'gpt-image-2.6-sunburst', parameters: { aspectRatio: '3:4', resolution: '1k', quality: 'medium', promptMode: 'raw_drama_image' } },
    []
  );
  assert.equal(sunOut.prompt, dramaPortrait);
  assert.equal(sunOut.quality, 'medium');
  assert.equal(sunOut.nsfw_check, false);
  assert.equal('image_urls' in sunOut, false);

  // 5. Standard product-ad image mode still requires S0 product reference
  assert.throws(
    () => compileMediaInput(
      imgPair,
      { provider: 'apimart', mediaType: 'image', modelId: 'gpt-image-2.6-sunburst', parameters: { aspectRatio: '9:16', resolution: '1k' } },
      []
    ),
    /trusted product source is required/i
  );

  // 6. Approved HTTPS job references (from reference_job_ids) preserve exact caller order in raw_multishot_drama
  const jobRefs = [
    { kind: 'product', source_slot: 1, fromApprovedJob: true, filename: 'approved_ref_1.png', data_url: 'https://upload.apimart.ai/ref1.webp' },
    { kind: 'product', source_slot: 2, fromApprovedJob: true, filename: 'approved_ref_2.png', data_url: 'https://upload.apimart.ai/ref2.webp' },
    { kind: 'product', source_slot: 3, fromApprovedJob: true, filename: 'approved_ref_3.png', data_url: 'https://upload.apimart.ai/ref3.webp' }
  ];
  const vidPair = {
    megaPrompt: {
      mediaType: 'video',
      productLock: { identity: 'drama', geometry: [], materials: [], packaging: [], logo: [], exactText: [] },
      strategy: { objective: 'drama', audience: { statement: 'VN' }, motivator: { statement: 'm' }, painPoint: { statement: 'p' }, useCase: { statement: 'u' }, hook: { mechanism: 'h', promise: 'p' } },
      taste: { direction: 'raw', mood: ['raw'], palette: ['neutral'], lighting: ['shade'], photography: ['50mm'], antiGenericRules: [] },
      creative: { durationS: 15, fps: 24, continuityRules: [], audioPolicy: { music: false }, shots: [{ shotId: 's1', startS: 0, endS: 15, visual: 'FORMAT: One 9:16 live-action drama scene, 15 seconds, 4 shots, only hard cuts.', camera: '50mm', action: 'talk', continuity: [], audio: [], textOverlays: [] }] },
      output: { aspectRatio: '9:16', widthPx: 720, heightPx: 1280, colorSpace: 'sRGB' }
    },
    negativePrompt: { constraints: [] }
  };
  const dramaOut = compileMediaInput(
    vidPair,
    { provider: 'apimart', mediaType: 'video', modelId: 'muse-video-2-ext', parameters: { aspectRatio: '9:16', resolution: '720p', duration: 15, promptMode: 'raw_multishot_drama' } },
    jobRefs
  );
  assert.deepEqual(dramaOut.image_urls, jobRefs.map((r) => r.data_url));
  assert.equal(dramaOut.prompt, 'FORMAT: One 9:16 live-action drama scene, 15 seconds, 4 shots, only hard cuts.');
});
