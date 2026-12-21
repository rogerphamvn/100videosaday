import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MUSE_CINEMATOGRAPHY_RULES,
  MUSE_ANTI_PLASTIC_NEGATIVES,
  buildMuseCinematographyBlock
} from '../integrations/muse-video-prompts.mjs';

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
