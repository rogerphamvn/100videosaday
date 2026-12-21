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

test('Standalone Clone Video 1-1 workspace & AHMC-first Step 1B match keep Social Plan uncluttered and product-agnostic', () => {
  const html = readFileSync(resolve(root, 'prototype-v2', 'workflow.html'), 'utf8');
  const viewsJs = readFileSync(resolve(root, 'prototype-v2', 'studio-views.js'), 'utf8');
  const guidedJs = readFileSync(resolve(root, 'prototype-v2', 'studio-guided.js'), 'utf8');
  const nightlabJs = readFileSync(resolve(root, 'prototype-v2', 'studio-nightlab.js'), 'utf8');
  const bpJs = readFileSync(resolve(root, 'prototype-v2', 'brand-performance-ui.js'), 'utf8');
  const cloneJs = readFileSync(resolve(root, 'prototype-v2', 'video-clone-canvas.js'), 'utf8');
  const radarJs = readFileSync(resolve(root, 'prototype-v2', 'angle-radar.js'), 'utf8');
  const css = readFileSync(resolve(root, 'prototype-v2', 'studio-nightlab.css'), 'utf8');

  // 1. Standalone Clone Video 1-1 left-sidebar tool & screen
  assert.match(html, /data-studio-view-btn="clone"/, 'workflow.html must include standalone Clone Video 1-1 sidebar button');
  assert.match(html, /data-view-screen="clone"/, 'workflow.html must include standalone Clone Video 1-1 view screen');
  assert.match(html, /data-standalone-clone-root/, 'workflow.html must expose standalone clone mount root');

  // 2. View routing & command palette support for "clone"
  assert.match(viewsJs, /"clone"/, 'studio-views.js must accept "clone" in valid views');
  assert.match(viewsJs, /renderStandaloneCloneView/, 'studio-views.js must implement renderStandaloneCloneView');
  assert.match(viewsJs, /studio:open-clone-studio/, 'studio-views.js must handle studio:open-clone-studio');
  assert.match(guidedJs, /clone:\s*4/, 'studio-guided.js must map clone view in STEP_MAP');
  assert.match(nightlabJs, /id:\s*"view:clone"/, 'studio-nightlab.js command palette must include view:clone');

  // 3. Brand Performance de-cluttered & AHMC-first -> Angle Warehouse Match
  assert.doesNotMatch(bpJs, /VideoCloneCanvas\.mount/, 'brand-performance-ui.js must NOT mount heavy VideoCloneCanvas inline inside Social Plan');
  assert.match(bpJs, /bpOpenStandaloneClone/, 'brand-performance-ui.js must provide standalone Clone studio handoff CTA');
  const iAhmc = bpJs.indexOf('bpStep1AhmcSpec');
  const iMatch = bpJs.indexOf('bpStep1AngleMatchBox');
  assert.ok(iAhmc > 0 && iMatch > iAhmc, 'Step 01 must present AHMC (Bước 1A) BEFORE Warehouse Angle Match (Bước 1B)');
  assert.match(bpJs, /bpStep1AngleMatchBox/, 'Step 01 must render bpStep1AngleMatchBox');
  assert.match(bpJs, /bpAttachOpenClone/, 'Step 01 Case 1 must provide attach-to-plan & open Clone studio CTA');

  // 4. Radar Angle VN routes Clone CTAs to standalone Clone studio while preserving Concept Brief focus
  assert.match(radarJs, /studio:open-clone-studio/, 'angle-radar.js must dispatch studio:open-clone-studio for Clone CTAs');
  assert.match(radarJs, /data-studio-view-btn="clone"/, 'angle-radar.js must route Clone CTAs to standalone clone view');
  assert.match(radarJs, /studio:focus-clip-step/, 'angle-radar.js must preserve studio:focus-clip-step for Concept Briefs');

  // 5. VideoCloneCanvas surfaces REA-Video Opus 5.5 4-phase protocol & exports VideoCloneCanvas
  assert.match(cloneJs, /vcReaProtocol/, 'video-clone-canvas.js must surface REA-Video 4-phase protocol (vcReaProtocol)');
  assert.match(cloneJs, /REA-Video/i, 'video-clone-canvas.js must surface REA-Video protocol title');
  assert.match(cloneJs, /window\.VideoCloneCanvas\s*=/, 'video-clone-canvas.js must expose window.VideoCloneCanvas');
  assert.match(cloneJs, /pendingCloneIntent/, 'video-clone-canvas.js must consume pendingCloneIntent');

  // 6. Product-agnostic & null-safe append guard across all updated UI files
  for (const [fname, content] of [
    ['workflow.html', html],
    ['studio-views.js', viewsJs],
    ['brand-performance-ui.js', bpJs],
    ['video-clone-canvas.js', cloneJs]
  ]) {
    assert.doesNotMatch(content, /Sương Mềm|Tinh Mơ|139\.000/iu, `${fname} must stay 100% product-agnostic`);
    assert.doesNotMatch(content, /\.append\(\s*[^;]*:\s*null/m, `${fname} .append() calls must filter(Boolean) rather than passing raw null`);
  }

  // 7. Standalone Clone & Step 1B Match + Taste v6 75/25 Mix CSS + Daylight + Mobile coverage
  assert.match(css, /\.vc-standalone-root\s*\{/, 'CSS must define .vc-standalone-root');
  assert.match(css, /\.bp-step1-match-card\s*\{/, 'CSS must define .bp-step1-match-card');
  assert.match(css, /\.vc-rea-protocol-card\s*\{/, 'CSS must define .vc-rea-protocol-card');
  assert.match(css, /\.bp-taste-mix-card\s*\{/, 'CSS must define .bp-taste-mix-card');
  assert.match(bpJs, /bpTasteV6Mix/, 'brand-performance-ui.js must surface Taste v6 75/25 Performance/Branding panel');
  assert.match(bpJs, /bpPortfolioFilter/, 'brand-performance-ui.js must provide Performance/Branding filter pills');
});
