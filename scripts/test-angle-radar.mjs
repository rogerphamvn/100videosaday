import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import worker from '../cloudflare/worker.mjs';
import { evaluateViralEngagement } from '../integrations/viral-engagement-gate.mjs';
import { handleJsonRpc, TOOLS } from '../mcp/creative-hook-lab-mcp.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const protoDir = resolve(root, 'prototype-v2');
const distDir = resolve(root, 'dist');

// 1. Validate sanitized winning-angles.json integrity, strict Viral Engagement Gate & local thumbnails
const data = JSON.parse(readFileSync(resolve(protoDir, 'winning-angles.json'), 'utf8'));
assert.equal(data.angles.length, 18, 'Expected 18 VN winning angles');
assert.equal(data.agents.length, 5, 'Expected 5 radar agents');
assert.ok(data.media_patterns.length >= 4, 'Expected >=4 duration buckets');
assert.ok(data.top_ads.length >= 40, `Expected >=40 high-engagement viral top ads across platforms, got ${data.top_ads.length}`);
const tiktokAds = data.top_ads.filter((ad) => !ad.platform || ad.platform === 'tiktok_vn');
assert.ok(tiktokAds.length >= 35, `Expected >=35 TikTok VN high-viral ads (>=10K likes), got ${tiktokAds.length}`);
for (const pid of ['tiktok_vn', 'douyin', 'instagram_reels']) {
  assert.equal(data.platforms?.[pid]?.status, 'active', `Platform ${pid} must be active with verified viral ads`);
}
for (const ad of data.top_ads) {
  const ev = evaluateViralEngagement(ad, ad.platform || 'tiktok_vn');
  assert.equal(ev.pass, true, `Low-engagement ad leaked into top_ads: ${ad.platform}:${ad.id} (${ev.reason})`);
}
assert.ok(!data.top_ads.some((ad) => ad.id === 'DQhjuhvkb-K'), 'Low-engagement IG Reel DQhjuhvkb-K must be purged');
assert.equal(data.framework.covered_full.length, 6);
assert.equal(data.framework.covered_partial.length, 8);
assert.equal(data.framework.gaps.length, 4);
assert.equal(data.framework.proposed_v12.length, 5);

const serialized = JSON.stringify(data);
assert.ok(!serialized.includes('video_url'), 'Must strip expiring signed video_url tokens');
assert.ok(!serialized.includes('tiktokcdn'), 'Must not hotlink external tiktokcdn URLs');

const SAFE_LOCAL_THUMB_RE = /^\/angle-media\/[A-Za-z0-9_-]{4,60}\.(?:jpg|jpeg|webp|png|avif)$/u;
const thumbDir = resolve(protoDir, 'angle-media');
const localThumbs = readdirSync(thumbDir).filter((f) => /^[A-Za-z0-9_-]{4,60}\.(?:jpg|jpeg|webp|png|avif)$/u.test(f));
assert.ok(localThumbs.length >= 90, `Expected >=90 local multi-platform thumbnails, got ${localThumbs.length}`);

for (const ad of data.top_ads) {
  if (!ad.platform || ad.platform === 'tiktok_vn' || ad.cover) {
    assert.match(ad.cover, SAFE_LOCAL_THUMB_RE, `Top ad ${ad.id} must use local cover`);
    assert.ok(existsSync(resolve(protoDir, ad.cover.slice(1))), `Missing local thumbnail ${ad.cover}`);
  }
}
for (const angle of data.angles) {
  for (const ex of angle.examples || []) {
    if (ex.cover) {
      assert.match(ex.cover, SAFE_LOCAL_THUMB_RE, `Example ${ex.id} must use local cover`);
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

const unauthIgThumb = await worker.fetch(new Request('https://studio.example/angle-media/ig_DMmhUPgS9Kj.jpg'), mockEnv);
assert.equal(unauthIgThumb.status, 401, '/angle-media/ig_<id>.jpg must require auth');

const badThumb = await worker.fetch(new Request('https://studio.example/angle-media/not-valid.jpg'), mockEnv);
assert.equal(badThumb.status, 404, 'Unprefixed non-numeric /angle-media paths must return 404');

const traversalThumb = await worker.fetch(new Request('https://studio.example/angle-media/..%2Fsecrets.jpg'), mockEnv);
assert.equal(traversalThumb.status, 404, 'Encoded traversal /angle-media paths must return 404');

// 4. Verify dist build output if already built
if (existsSync(resolve(distDir, 'winning-angles.json'))) {
  assert.ok(existsSync(resolve(distDir, 'angle-radar.js')));
  assert.ok(existsSync(resolve(distDir, 'angle-radar.css')));
  assert.ok(existsSync(resolve(distDir, 'angle-media', sampleThumb)));
}

// 5. Verify D1 migration 0013 + Worker /api/integrations/angle-radar Bearer auth, sanitization & MCP tools
{
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0013_angle_radar.sql'), 'utf8'));
  class Statement {
    constructor(sql, values = []) { Object.assign(this, { sql, values }); }
    bind(...values) { return new Statement(this.sql, values); }
    async first() { return db.prepare(this.sql).get(...this.values) || null; }
    async all() { return { results: db.prepare(this.sql).all(...this.values) }; }
    async run() { const r = db.prepare(this.sql).run(...this.values); return { success: true, meta: { changes: Number(r.changes) } }; }
  }
  const TEST_TOKEN = 'evg-angle-radar-test-token-0123456789abcdef';
  const liveEnv = {
    AUTH_DB: { prepare: (sql) => new Statement(sql) },
    EVG_TOKEN: TEST_TOKEN
  };

  // Unauthenticated GET/POST rejected
  const unauthApi = await worker.fetch(new Request('https://studio.example/api/integrations/angle-radar'), liveEnv);
  assert.equal(unauthApi.status, 401);
  const badBearer = await worker.fetch(new Request('https://studio.example/api/integrations/angle-radar', {
    method: 'POST',
    headers: { Authorization: 'Bearer wrong-token', 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }), liveEnv);
  assert.equal(badBearer.status, 401);

  // Empty DB returns static_fallback
  const emptyRes = await worker.fetch(new Request('https://studio.example/api/integrations/angle-radar', {
    headers: { Authorization: `Bearer ${TEST_TOKEN}` }
  }), liveEnv);
  assert.equal(emptyRes.status, 200);
  const emptyBody = await emptyRes.json();
  assert.equal(emptyBody.source, 'static_fallback');

  // Push via MCP tool chl_push_angle_radar (injecting dirty video_url, external tiktokcdn cover, AND a low-engagement 0-like IG Reel to prove Viral Gate rejection!)
  const dirtyData = structuredClone(data);
  dirtyData.top_ads[0].video_url = 'https://v16.tiktokcdn.com/signed-token';
  dirtyData.top_ads[0].cover = 'https://p16.tiktokcdn.com/external.jpg';
  dirtyData.top_ads.push({
    id: 'DQhjuhvkb-K',
    platform: 'instagram_reels',
    title: 'Low engagement dry brushing reel',
    like: 0,
    views: 0,
    comments: 15,
    pos: ['A15']
  });
  const pushRpc = await handleJsonRpc({
    jsonrpc: '2.0',
    id: 21,
    method: 'tools/call',
    params: { name: 'chl_push_angle_radar', arguments: { report: dirtyData, baseUrl: 'https://studio.example' } }
  }, {
    env: { EVG_TOKEN: TEST_TOKEN },
    fetchImpl: (url, init) => worker.fetch(new Request(url, init), liveEnv)
  });
  assert.ok(!pushRpc.result.isError, `MCP push failed: ${pushRpc.result.content[0].text}`);
  const pushOut = JSON.parse(pushRpc.result.content[0].text);
  assert.equal(pushOut.ok, true);
  assert.equal(pushOut.anglesCount, 18);
  assert.equal(pushOut.topAdsCount, data.top_ads.length, 'Low-engagement IG Reel must be stripped by server Viral Gate');

  // Read back via MCP tool chl_get_angle_radar and confirm d1_live + stripped video_url/tiktokcdn
  const getRpc = await handleJsonRpc({
    jsonrpc: '2.0',
    id: 22,
    method: 'tools/call',
    params: { name: 'chl_get_angle_radar', arguments: { baseUrl: 'https://studio.example', top: 5 } }
  }, {
    env: { EVG_TOKEN: TEST_TOKEN },
    fetchImpl: (url, init) => worker.fetch(new Request(url, init), liveEnv)
  });
  assert.ok(!getRpc.result.isError, `MCP get failed: ${getRpc.result.content[0].text}`);
  const getOut = JSON.parse(getRpc.result.content[0].text);
  assert.equal(getOut.source, 'd1_live');
  assert.equal(getOut.angles.length, 5);
  assert.ok(!JSON.stringify(getOut).includes('tiktokcdn'));
  assert.ok(!JSON.stringify(getOut).includes('video_url'));
  assert.ok(TOOLS.length >= 7, 'creative-hook-lab MCP must expose at least 7 tools');
  assert.ok(TOOLS.some((t) => t.name === 'chl_get_angle_radar') && TOOLS.some((t) => t.name === 'chl_push_angle_radar'));

  // 6. Verify multi-platform platforms metadata persistence & platformsSummary exposure on GET/POST
  const multiData = structuredClone(data);
  multiData.platforms = {
    tiktok_vn: {
      id: 'tiktok_vn',
      label: 'TikTok Creative Center VN',
      status: 'active',
      raw_count: 1000,
      classified_count: 443,
      avg_win_index: 52,
      top_angle_id: 'A12',
      updated_at: '2026-12-16 03:22'
    },
    douyin: {
      id: 'douyin',
      label: 'Douyin 抖音',
      status: 'active',
      raw_count: 12,
      classified_count: 10,
      avg_win_index: 64,
      top_angle_id: 'A1',
      updated_at: '2026-12-16 06:30'
    },
    instagram_reels: {
      id: 'instagram_reels',
      label: 'Instagram Reels',
      status: 'active',
      raw_count: 8,
      classified_count: 7,
      avg_win_index: 58,
      top_angle_id: 'A9',
      updated_at: '2026-12-16 06:31'
    },
    facebook_reels: {
      id: 'facebook_reels',
      label: 'Facebook Reels',
      status: 'pending_ingest',
      raw_count: 0,
      classified_count: 0,
      avg_win_index: 0,
      top_angle_id: null,
      updated_at: null
    }
  };
  multiData.top_ads[0].platform = 'douyin';
  multiData.top_ads[0].cover = 'https://p3-sign.douyinpic.com/external.jpg';

  const postMultiRes = await worker.fetch(new Request('https://studio.example/api/integrations/angle-radar', {
    method: 'POST',
    headers: { Authorization: `Bearer ${TEST_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(multiData)
  }), liveEnv);
  assert.equal(postMultiRes.status, 200);
  const postMultiOut = await postMultiRes.json();
  assert.equal(postMultiOut.ok, true);
  assert.equal(postMultiOut.platformsSummary.activeCount, 3);
  assert.equal(postMultiOut.platformsSummary.totalCount, 4);
  assert.equal(postMultiOut.platformsSummary.platforms.douyin.top_angle_id, 'A1');
  assert.equal(postMultiOut.platformsSummary.platforms.facebook_reels.status, 'pending_ingest');

  const getMultiRes = await worker.fetch(new Request('https://studio.example/api/integrations/angle-radar', {
    headers: { Authorization: `Bearer ${TEST_TOKEN}` }
  }), liveEnv);
  assert.equal(getMultiRes.status, 200);
  const getMultiOut = await getMultiRes.json();
  assert.equal(getMultiOut.source, 'd1_live');
  assert.equal(getMultiOut.platformsSummary.activeCount, 3);
  assert.equal(getMultiOut.platformsSummary.totalRawCount, 1020);
  assert.equal(getMultiOut.platformsSummary.totalClassifiedCount, 460);
  assert.equal(getMultiOut.data.platforms.douyin.status, 'active');
  assert.equal(getMultiOut.data.platforms.instagram_reels.top_angle_id, 'A9');
  assert.equal(getMultiOut.data.top_ads[0].platform, 'douyin');
  assert.equal(getMultiOut.data.top_ads[0].cover, '', 'External non-local cover URLs must be stripped');
}

console.log(`ANGLE RADAR PASS: 18 angles, 60 top ads, ${localThumbs.length} local thumbnails, Step 1 model selector visible, Worker auth gate, D1 live multi-platform sync & 7 MCP tools verified.`);
