import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('Vertical 6-Step Per-Clip Guided Workflow preserves 01->02->03 horizontal tabs and enforces 01..06 vertical order', () => {
  const html = readFileSync(resolve(root, 'prototype-v2', 'workflow.html'), 'utf8');
  const bpJs = readFileSync(resolve(root, 'prototype-v2', 'brand-performance-ui.js'), 'utf8');
  const radarJs = readFileSync(resolve(root, 'prototype-v2', 'angle-radar.js'), 'utf8');
  const css = readFileSync(resolve(root, 'prototype-v2', 'studio-nightlab.css'), 'utf8');

  // 1. Horizontal tabs 01 -> 02 -> 03 stay intact
  const iBrand = html.indexOf('data-sv-live-studio-tab="brand"');
  const iSocial = html.indexOf('data-sv-live-studio-tab="social"');
  const iConcept = html.indexOf('data-sv-live-studio-tab="concept"');
  assert.ok(iBrand > 0 && iSocial > iBrand && iConcept > iSocial, 'Horizontal tabs must remain 01 Brand -> 02 Social -> 03 Concept');

  // 2. Vertical 6 steps are declared in strict chronological order 01..06
  const expectedOrder = [
    'step1_brief',
    'step2_direction',
    'step3_produce',
    'step4_expand',
    'step5_cd_gate',
    'step6_publish'
  ];
  let prevIdx = -1;
  for (const key of expectedOrder) {
    const idx = bpJs.indexOf(`key: "${key}"`);
    assert.ok(idx > prevIdx, `Step ${key} must appear in strict chronological order after previous step`);
    prevIdx = idx;
  }

  // 3. Default workspace mode is per-clip vertical flow + dynamic per-clip selector + expand toggle + next-step CTA
  assert.match(bpJs, /bpWorkspaceMode:\s*"clip_flow"/, 'Tab 01 must default to per-clip 6-step vertical flow');
  assert.match(bpJs, /bpActiveClipSelect/, 'Sticky active clip selector must exist');
  assert.match(bpJs, /bpVerticalFlow/, 'Ordered vertical flow container must exist');
  assert.match(bpJs, /bpToggleExpandAll/, 'Focus vs Expand-all-6-steps toggle must exist');
  assert.match(bpJs, /bpNextStep/, 'Step-to-step vertical progression CTA must exist');
  assert.match(bpJs, /fetchFlowForClip/, 'Switching clips must fetch per-clip production-flow dynamically');
  assert.match(bpJs, /computeClipStepStates/, 'Live per-clip 6-step completion state engine must exist');

  // 4. Radar Angle bridges directly into Step 03 Clone Canvas or Step 01 Concept Brief
  assert.match(bpJs, /studio:focus-clip-step/, 'brand-performance-ui.js must listen for studio:focus-clip-step');
  assert.match(radarJs, /studio:focus-clip-step/, 'angle-radar.js must dispatch studio:focus-clip-step');

  // 5. Product-agnostic guard — zero hardcoded Tinh Mơ / Sương Mềm UI strings & zero raw null inside .append()
  assert.doesNotMatch(bpJs, /Sương Mềm|Tinh Mơ|139\.000/iu, 'brand-performance-ui.js must stay 100% product-agnostic');
  assert.doesNotMatch(bpJs, /\.append\(\s*[^;]*:\s*null/m, 'DOM .append() calls must filter(Boolean) rather than passing raw null');

  // 6. Step 01 Visual Auto-Recommend Radar Angles + Non-Clone AHMC Mega/Negative JSON + Final-Asset vs Raw Clarity across Steps 01..06
  assert.match(bpJs, /bpStep1RadarAngles/, 'Step 01 must surface visual auto-recommended Radar Angles');
  assert.match(bpJs, /bpRadarAngleCard/, 'Step 01 must render clickable Radar Angle cards');
  assert.match(bpJs, /bpStep1AhmcSpec/, 'Step 01 Lộ Trình A must display AHMC (Hook-Meat-CTA) + Radar Inspiration spec');
  assert.match(bpJs, /bpStep1JsonViewer/, 'Step 01 must include detailed MegaPrompt JSON & NegativePrompt JSON inspector');
  assert.match(bpJs, /bpStep1CloneRecs/, 'Step 01 Lộ Trình B must display visual auto-recommended winning clips for 1-click clone');
  assert.match(bpJs, /bpFinalAssetBanner/, 'Sticky clip context bar must display Final-Asset vs Intermediate Draft status banner');
  assert.match(bpJs, /bpStepAssetStrip/, 'Every step must display explicit step output role vs Final Asset provenance strip');
  assert.match(bpJs, /bpStep5FinalRibbon/, 'Step 05 must unmistakably highlight FINAL VIDEO ASSET vs Draft');
  assert.match(bpJs, /bpFinalPackBox/, 'Step 06 must pair Final MP4 + 5-platform Captions in Final Publishing Pack');

  // 7. Dark + Daylight + Responsive CSS coverage
  assert.match(css, /\.bp-vflow-list\s*\{/, 'Vertical flow timeline CSS must be defined');
  assert.match(css, /\.bp-clip-bar\s*\{/, 'Sticky clip context bar CSS must be defined');
  assert.match(css, /\.bp-final-asset-banner\s*\{/, 'Final Asset status banner CSS must be defined');
  assert.match(css, /\.bp-step1-radar-box\s*\{/, 'Step 01 visual Radar Angle box CSS must be defined');
  assert.match(css, /\.bp-step1-json-pre\s*\{/, 'Step 01 Mega/Negative JSON viewer CSS must be defined');
  assert.match(css, /html\[data-theme="daylight"\]\s+\.bp-vstep-card/, 'Daylight theme contrast rules must exist for vertical step cards');
  assert.match(css, /@media\s*\(max-width:\s*680px\)/, 'Mobile responsive rules must exist for vertical stepper');
});
