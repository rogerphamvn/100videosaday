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
