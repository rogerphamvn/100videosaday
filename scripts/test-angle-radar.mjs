import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../cloudflare/worker.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const protoDir = resolve(root, 'prototype-v2');
const distDir = resolve(root, 'dist');

// 1. Validate sanitized winning-angles.json integrity & local thumbnails
const data = JSON.parse(readFileSync(resolve(protoDir, 'winning-angles.json'), 'utf8'));
assert.equal(data.angles.length, 18, 'Expected 18 VN winning angles');
assert.equal(data.agents.length, 5, 'Expected 5 radar agents');
assert.equal(data.media_patterns.length, 5, 'Expected 5 duration buckets');
assert.equal(data.top_ads.length, 60, 'Expected 60 top ads');
assert.equal(data.framework.covered_full.length, 6);
assert.equal(data.framework.covered_partial.length, 8);
assert.equal(data.framework.gaps.length, 4);
assert.equal(data.framework.proposed_v12.length, 5);

const serialized = JSON.stringify(data);
assert.ok(!serialized.includes('video_url'), 'Must strip expiring signed video_url tokens');
assert.ok(!serialized.includes('tiktokcdn'), 'Must not hotlink external tiktokcdn URLs');

const thumbDir = resolve(protoDir, 'angle-media');
const localThumbs = readdirSync(thumbDir).filter((f) => /^\d{10,25}\.jpg$/u.test(f));
assert.ok(localThumbs.length >= 60, `Expected >=60 local thumbnails, got ${localThumbs.length}`);

for (const ad of data.top_ads) {
  assert.match(ad.cover, /^\/angle-media\/\d{10,25}\.jpg$/u, `Top ad ${ad.id} must use local cover`);
  assert.ok(existsSync(resolve(protoDir, ad.cover.slice(1))), `Missing local thumbnail ${ad.cover}`);
}
for (const angle of data.angles) {
  for (const ex of angle.examples || []) {
    if (ex.cover) {
      assert.match(ex.cover, /^\/angle-media\/\d{10,25}\.jpg$/u, `Example ${ex.id} must use local cover`);
      assert.ok(existsSync(resolve(protoDir, ex.cover.slice(1))), `Missing example thumbnail ${ex.cover}`);
    }
  }
}

// 2. Verify workflow.html surfaces Step 1 model selector outside collapsed <details> & wires Radar Angle VN
const html = readFileSync(resolve(protoDir, 'workflow.html'), 'utf8');
const drawerIdx = html.indexOf('<details class="gd-advanced-drawer"');
const selectorIdx = html.indexOf('<section class="wc-auto-media-selector"');
assert.ok(drawerIdx > 0 && selectorIdx > 0, 'Missing drawer or media selector in workflow.html');
assert.ok(selectorIdx < drawerIdx, 'Step 1 media model selector must be placed ABOVE collapsed <details> drawer');
assert.ok(html.includes('data-auto-confirm-change-model'), 'Confirm modal must include quick Đổi model button');
assert.ok(html.includes('data-studio-view-btn="angles"'), 'Sidebar must include Radar Angle VN nav button');
assert.ok(html.includes('data-view-screen="angles"'), 'Workspace must include angles screen');
assert.ok(html.includes('href="angle-radar.css"'), 'workflow.html must load angle-radar.css');
assert.ok(html.includes('src="angle-radar.js"'), 'workflow.html must load angle-radar.js');

// 3. Verify Worker gates /winning-angles.json and /angle-media/*.jpg behind authentication & rejects traversal
const sampleThumb = localThumbs[0];
const mockEnv = {
  ASSETS: {
    async fetch(req) {
      const p = new URL(req.url).pathname;
      return new Response(`asset:${p}`, { status: 200, headers: { 'Content-Type': p.endsWith('.jpg') ? 'image/jpeg' : 'application/json' } });
    }
  },
  AUTH_DB: {
    prepare() {
      return {
        bind() {
          return {
            async first() { return null; },
            async all() { return { results: [] }; },
            async run() { return { success: true }; }
          };
        }
      };
    }
  }
};

const unauthJson = await worker.fetch(new Request('https://studio.example/winning-angles.json'), mockEnv);
assert.equal(unauthJson.status, 401, '/winning-angles.json must require auth');

const unauthThumb = await worker.fetch(new Request(`https://studio.example/angle-media/${sampleThumb}`), mockEnv);
assert.equal(unauthThumb.status, 401, '/angle-media/<id>.jpg must require auth');

const badThumb = await worker.fetch(new Request('https://studio.example/angle-media/not-valid.jpg'), mockEnv);
assert.equal(badThumb.status, 404, 'Non-numeric /angle-media paths must return 404');

const traversalThumb = await worker.fetch(new Request('https://studio.example/angle-media/..%2Fsecrets.jpg'), mockEnv);
assert.equal(traversalThumb.status, 404, 'Encoded traversal /angle-media paths must return 404');

// 4. Verify dist build output if already built
if (existsSync(resolve(distDir, 'winning-angles.json'))) {
  assert.ok(existsSync(resolve(distDir, 'angle-radar.js')));
  assert.ok(existsSync(resolve(distDir, 'angle-radar.css')));
  assert.ok(existsSync(resolve(distDir, 'angle-media', sampleThumb)));
}

console.log(`ANGLE RADAR PASS: 18 angles, 60 top ads, ${localThumbs.length} local thumbnails, Step 1 model selector visible, Worker auth gate verified.`);
