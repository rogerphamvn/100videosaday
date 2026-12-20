import test from 'node:test';
import assert from 'node:assert/strict';
import { compileMediaInput } from '../integrations/media-providers.mjs';

function makeVideoPair(durationS = 6) {
  return {
    megaPrompt: {
      schemaVersion: '1.0.0',
      promptId: 'mp_ff_test',
      revision: 1,
      mediaType: 'video',
      productLock: {
        identity: 'Tinh Mơ Sương Mềm 40cm 1 mặt lông',
        geometry: ['single-sided bristles, smooth wood back'],
        materials: ['bamboo'],
        distinctiveFeatures: ['4mm white collar'],
        packaging: [],
        logo: [],
        exactText: []
      },
      taste: { direction: 'editorial', mood: ['calm'], palette: ['cream'], lighting: ['daylight'], photography: ['9:16'], antiGenericRules: [] },
      creative: {
        durationS,
        fps: 30,
        continuityRules: ['lock frame 0'],
        audioPolicy: { music: false, voiceover: false },
        shots: [{ shotId: 's1', startS: 0, endS: durationS, visual: 'Dry brushing forearm gently', camera: 'static 9:16', action: 'brush glides smoothly', continuity: [], audio: [], textOverlays: [] }]
      },
      output: { aspectRatio: '9:16', widthPx: 1080, heightPx: 1920, colorSpace: 'sRGB' }
    },
    negativePrompt: { schemaVersion: '1.0.0', negativePromptId: 'np_ff_test', megaPromptId: 'mp_ff_test', megaPromptRevision: 1, mediaType: 'video', constraints: [] }
  };
}

test('compileMediaInput pins approved Frame-0 HTTPS job URL at index 0 for I2V', () => {
  const pair = makeVideoPair(6);
  const sources = [
    { id: 's1', kind: 'product', source_slot: 11, filename: 'S0_11_BackFace.jpg', data_url: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==' },
    { id: 'ff_1', kind: 'product', source_slot: 0, filename: 'approved_keyframe_mjob_1.png', data_url: 'https://cdn.apimart.ai/assets/kf1.png', fromApprovedJob: true }
  ];
  const out = compileMediaInput(pair, {
    provider: 'apimart',
    mediaType: 'video',
    modelId: 'MiniMax-Hailuo-2.3-Fast',
    parameters: { aspectRatio: '9:16', duration: 6, totalDuration: 30, resolution: '768P' }
  }, sources);
  assert.equal(out.first_frame_image, 'https://cdn.apimart.ai/assets/kf1.png');
  assert.equal(out.resolution, '768P');
  assert.equal(out.duration, 6);
});

test('compileMediaInput rejects untrusted non-approved HTTPS reference URLs', () => {
  const pair = makeVideoPair(6);
  const sources = [
    { id: 'bad', kind: 'product', source_slot: 1, filename: 'evil.png', data_url: 'https://evil.example/a.png' }
  ];
  assert.throws(
    () => compileMediaInput(pair, {
      provider: 'apimart',
      mediaType: 'video',
      modelId: 'MiniMax-Hailuo-2.3-Fast',
      parameters: { aspectRatio: '9:16', duration: 6, totalDuration: 30, resolution: '768P' }
    }, sources),
    { code: 'media_product_reference_invalid' }
  );
});
