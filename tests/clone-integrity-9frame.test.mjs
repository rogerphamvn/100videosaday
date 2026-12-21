import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buildDefault8Nodes,
  handleVideoClone,
  isGeneratedCloneAssetUrl
} from '../cloudflare/video-clone-api.mjs';
import { handleEditedVideos, MAX_CHUNKS_PER_VIDEO } from '../cloudflare/edited-video-api.mjs';
import { handleMcpMedia, mediaRuntimeInternals } from '../cloudflare/media-runtime.mjs';
import worker from '../cloudflare/worker.mjs';

function makeMockCloneDb() {
  const runs = new Map();
  const projects = new Map([
    ['proj_test', { id: 'proj_test', name: 'Sương Mềm Pro' }]
  ]);
  const makeStmt = (sql, values = []) => ({
    bind(...next) { return makeStmt(sql, next); },
    async run() {
      if (/INSERT INTO video_clone_runs/iu.test(sql)) {
        const [
          id, project_id, batch_label, source_url, source_platform, source_title, source_ad_id, source_duration_s,
          source_thumb_url, product_url, product_name, product_thumb_url, clone_count, hook_variants,
          video_model_id, voice_preset, explainer_style_id, progress_label, nodes_json, created_at, updated_at
        ] = values;
        runs.set(id, {
          id, project_id, batch_label, source_url, source_platform, source_title, source_ad_id, source_duration_s,
          source_thumb_url, product_url, product_name, product_thumb_url, clone_count, hook_variants,
          video_model_id, voice_preset, explainer_style_id, status: 'running', progress_label, nodes_json,
          final_video_id: null, final_video_url: null, created_at, updated_at
        });
      } else if (/UPDATE video_clone_runs/iu.test(sql)) {
        const [status, progress_label, nodes_json, source_thumb_url, final_video_id, final_video_url, updated_at, id] = values;
        const row = runs.get(id);
        if (row) {
          Object.assign(row, { status, progress_label, nodes_json, source_thumb_url, final_video_id, final_video_url, updated_at });
        }
      }
      return { success: true };
    },
    async first() {
      if (/FROM production_projects/iu.test(sql)) return projects.get(values[0]) || null;
      if (/FROM workflow_sources/iu.test(sql)) return { cnt: 14 };
      if (/FROM edited_video_deliverables/iu.test(sql)) return null;
      if (/FROM video_clone_runs WHERE id = \?/iu.test(sql)) return runs.get(values[0]) || null;
      return null;
    },
    async all() {
      return { results: [] };
    }
  });
  return { runs, prepare: (sql) => makeStmt(sql) };
}

test('isGeneratedCloneAssetUrl detects generated mjob_* clone assets and allows real source URLs', () => {
  assert.equal(isGeneratedCloneAssetUrl('/api/media/assets/mjob_c9bbf6b9-af97-4150-9918-190b484cfc45/0'), true);
  assert.equal(isGeneratedCloneAssetUrl('https://100videosaday.example/api/media/assets/mjob_12345/0'), true);
  assert.equal(isGeneratedCloneAssetUrl('/api/integrations/mcp/media/assets/mjob_987/0'), true);
  assert.equal(isGeneratedCloneAssetUrl('/angle-media/ig_DZf8R_NB7mE_f1.jpg'), false);
  assert.equal(isGeneratedCloneAssetUrl('/angle-media/tt_7711525762288864525_f9.jpg'), false);
  assert.equal(isGeneratedCloneAssetUrl('/api/product-viral/media/clip_1?kind=thumb'), false);
  assert.equal(isGeneratedCloneAssetUrl('/api/angle-radar/product-viral/media/clip_1?kind=thumb'), false);
  assert.equal(isGeneratedCloneAssetUrl('/api/edited-videos/src_tt_7711525762288864525/stream'), false);
  assert.equal(isGeneratedCloneAssetUrl(''), false);
});

test('buildDefault8Nodes strips mjob_* URLs from Node 01/03 while preserving them in Node 05/06', () => {
  const cloneUrl = '/api/media/assets/mjob_c9bbf6b9-af97-4150-9918-190b484cfc45/0';
  const nodes = buildDefault8Nodes({
    sourceTitle: 'Branding #3 Test',
    sourceDurationS: 59.5,
    sourcePlatform: 'instagram',
    sourceThumbUrl: cloneUrl,
    extractedFrames: [
      { idx: 1, sampleT: 3.0, frameUrl: cloneUrl, origAction: 'Leaked clone frame' },
      { idx: 2, sampleT: 20.0, frameUrl: '/angle-media/ig_DZf8R_NB7mE_f2.jpg', origAction: 'Real frame 2' }
    ],
    cloneFrameThumbs: [cloneUrl],
    cloneClipThumbs: [cloneUrl]
  });

  const n1 = nodes.find((n) => n.key === 'source_video');
  const n3 = nodes.find((n) => n.key === 'analyze');
  const n5 = nodes.find((n) => n.key === 'keyframes');
  const n6 = nodes.find((n) => n.key === 'video_clips');

  assert.equal(n1.thumbUrl, '/angle-media/ig_DZf8R_NB7mE_f2.jpg', 'Node 01 must never fall back to mjob_* URL');
  assert.equal(n3.scenes.length, 1, 'Node 03 must drop generated clone frames');
  assert.equal(n3.scenes[0].frameUrl, '/angle-media/ig_DZf8R_NB7mE_f2.jpg');
  assert.deepEqual(n3.sourceFrameThumbs, ['/angle-media/ig_DZf8R_NB7mE_f2.jpg']);
  assert.deepEqual(n5.thumbs, [cloneUrl], 'Node 05 keeps generated clone keyframes');
  assert.deepEqual(n6.thumbs, [cloneUrl], 'Node 06 keeps generated clone video thumbs');
});

test('POST /api/integrations/mcp/video-clone keeps all 9 real frames and blocks mjob_* leakage', async () => {
  const db = makeMockCloneDb();
  const realFrames9 = Array.from({ length: 9 }, (_, i) => ({
    idx: i + 1,
    range: `${i * 15}–${(i + 1) * 15}s`,
    sampleT: [2.5, 9.0, 14.5, 42.0, 58.0, 74.5, 81.0, 117.5, 128.5][i],
    frameUrl: `/angle-media/tt_7711525762288864525_f${i + 1}.jpg`,
    origAction: `Real FFmpeg frame #${i + 1}`,
    cloneAction: `Clone plan #${i + 1}`
  }));

  const cloneUrl = '/api/media/assets/mjob_bad_leak_123/0';
  const createRes = await handleVideoClone(
    new Request('https://example.test/api/integrations/mcp/video-clone', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: 'clone_9frame_test',
        projectId: 'proj_test',
        sourceUrl: 'https://www.tiktok.com/@audreyvictoria_/video/7711525762288864525',
        sourcePlatform: 'tiktok',
        sourceTitle: 'TikTok 2m11s Test',
        sourceThumbUrl: cloneUrl,
        sourceDurationS: 131.53,
        extractedFrames: [
          { idx: 99, sampleT: 1.0, frameUrl: cloneUrl, origAction: 'Must drop' },
          ...realFrames9
        ]
      })
    }),
    { AUTH_DB: db },
    'api_token',
    '/api/integrations/mcp/video-clone'
  );
  assert.equal(createRes.status, 201);
  const created = await createRes.json();
  assert.equal(created.run.sourceThumbUrl, '/angle-media/tt_7711525762288864525_f1.jpg');

  const n3 = created.run.nodes.find((n) => n.key === 'analyze');
  assert.equal(n3.scenes.length, 9, 'All 9 real frames must survive sanitizeExtractedFrames');
  assert.equal(n3.sourceFrameThumbs.length, 9, 'Node 03 sourceFrameThumbs must keep all 9 real frames');
  assert.ok(n3.scenes.every((s) => !isGeneratedCloneAssetUrl(s.frameUrl)));

  // Patch Node 05 with all 9 clone thumbs -> must keep all 9
  const nineCloneThumbs = Array.from({ length: 9 }, (_, i) => `/api/media/assets/mjob_clone_${i + 1}/0`);
  const patchRes = await handleVideoClone(
    new Request('https://example.test/api/integrations/mcp/video-clone/clone_9frame_test/nodes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nodeKey: 'keyframes',
        nodePatch: { status: 'done', thumbs: nineCloneThumbs, metric: '9/9 khung S0 tương đồng' }
      })
    }),
    { AUTH_DB: db },
    'api_token',
    '/api/integrations/mcp/video-clone/clone_9frame_test/nodes'
  );
  assert.equal(patchRes.status, 200);
  const patched = await patchRes.json();
  assert.equal(patched.run.nodes.find((n) => n.key === 'keyframes').thumbs.length, 9);

  // Direct patch trying to leak mjob_* into Node 03 must be dropped
  const leakRes = await handleVideoClone(
    new Request('https://example.test/api/integrations/mcp/video-clone/clone_9frame_test/nodes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceThumbUrl: cloneUrl,
        nodeKey: 'analyze',
        nodePatch: {
          sourceFrameThumbs: [cloneUrl, '/angle-media/tt_7711525762288864525_f1.jpg'],
          scenes: [{ idx: 1, frameUrl: cloneUrl, origAction: 'bad' }, realFrames9[0]]
        }
      })
    }),
    { AUTH_DB: db },
    'api_token',
    '/api/integrations/mcp/video-clone/clone_9frame_test/nodes'
  );
  assert.equal(leakRes.status, 200);
  const leakJson = await leakRes.json();
  assert.equal(leakJson.run.sourceThumbUrl, '/angle-media/tt_7711525762288864525_f1.jpg');
  assert.deepEqual(leakJson.run.nodes.find((n) => n.key === 'analyze').sourceFrameThumbs, ['/angle-media/tt_7711525762288864525_f1.jpg']);
  assert.equal(leakJson.run.nodes.find((n) => n.key === 'analyze').scenes.length, 1);
});

test('v0.60.1 limits: MAX_CHUNKS_PER_VIDEO === 64 and project USD cap 25 <= 30 with MCP budget PUT route', async () => {
  assert.equal(MAX_CHUNKS_PER_VIDEO, 64);
  assert.equal(mediaRuntimeInternals.DEFAULT_PROJECT_USD_CAP, 2);
  assert.equal(mediaRuntimeInternals.OWNER_PROJECT_USD_CAP, 30);

  const wranglerRaw = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  const wrangler = JSON.parse(wranglerRaw);
  const configuredCap = Number(wrangler.vars.WORKFLOW_MEDIA_PROJECT_USD_CAP);
  assert.equal(configuredCap, 25);
  assert.ok(configuredCap <= mediaRuntimeInternals.OWNER_PROJECT_USD_CAP);
  assert.equal(mediaRuntimeInternals.projectUsdCap({ WORKFLOW_MEDIA_PROJECT_USD_CAP: '25' }), 25);
  assert.equal(mediaRuntimeInternals.projectUsdCap({}), 2);

  // Verify PUT /api/integrations/mcp/media/budget allows 25 and rejects 26
  const state = { limit_microusd: 15_000_000, max_job_microusd: 2_000_000, state: 'active', revision: 1 };
  const mockDb = {
    prepare(sql) {
      return {
        bind(...args) {
          this._args = args;
          return this;
        },
        async run() {
          if (/UPDATE media_budget_envelopes/iu.test(sql)) {
            state.limit_microusd = this._args[0];
            state.max_job_microusd = this._args[1];
            state.state = this._args[2];
            state.revision += 1;
          }
          return { success: true };
        },
        async first() {
          if (/FROM production_projects/iu.test(sql)) return { id: 'proj_test' };
          if (/FROM media_budget_envelopes/iu.test(sql)) return { project_id: 'proj_test', ...state };
          if (/COUNT\(\*\)/iu.test(sql)) return { count: 0 };
          if (/SUM\(CASE WHEN/iu.test(sql)) return { used: 13_130_000, reserved: 0 };
          return null;
        },
        async all() { return { results: [] }; }
      };
    }
  };
  const env = { AUTH_DB: mockDb, WORKFLOW_MEDIA_PROJECT_USD_CAP: '25' };

  const okRes = await handleMcpMedia(
    new Request('https://example.test/api/integrations/mcp/media/budget', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: 'proj_test', totalUsd: 25, maxPerJobUsd: 2 })
    }),
    env
  );
  assert.equal(okRes.status, 200);
  const okBody = await okRes.json();
  assert.equal(okBody.budget.totalUsd, 25);
  assert.equal(okBody.budget.remainingUsd, 11.87);

  const overRes = await handleMcpMedia(
    new Request('https://example.test/api/integrations/mcp/media/budget', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: 'proj_test', totalUsd: 26, maxPerJobUsd: 2 })
    }),
    env
  );
  assert.equal(overRes.status, 400);
});

test('edited-videos /finalize computes exact byte size via SQL LENGTH/SUBSTR without pulling 50MB base64 rows', async () => {
  const b0 = Buffer.alloc(600 * 1024, 1).toString('base64');
  const b1 = Buffer.alloc(408_806, 2).toString('base64'); // exact tail size for 37.88MB MP4
  const expectedBytes = 600 * 1024 + 408_806;
  let capturedSelect = '';
  let updatedSize = null;
  let updatedChunks = null;

  const mockDb = {
    prepare(sql) {
      return {
        bind(...args) {
          this._args = args;
          return this;
        },
        async run() {
          if (/UPDATE edited_video_deliverables/iu.test(sql)) {
            updatedSize = this._args[0];
            updatedChunks = this._args[1];
          }
          return { success: true };
        },
        async first() {
          if (/FROM edited_video_deliverables/iu.test(sql)) {
            return {
              id: 'src_tt_big', project_id: 'proj_test', concept_id: 'SOURCE_CLONE', title: 'Big',
              template_id: 'tpl-split-compare', template_title: 'Split', duration_s: 131.53,
              size_bytes: updatedSize || 0, chunk_count: updatedChunks || 0, status: updatedSize ? 'ready' : 'uploading',
              created_at: 1, updated_at: 2
            };
          }
          return null;
        },
        async all() {
          if (/FROM edited_video_chunks/iu.test(sql)) {
            capturedSelect = sql;
            return {
              results: [
                { chunk_index: 0, b64_len: b0.length, b64_tail: b0.slice(-2) },
                { chunk_index: 1, b64_len: b1.length, b64_tail: b1.slice(-2) }
              ]
            };
          }
          return { results: [] };
        }
      };
    }
  };

  const res = await handleEditedVideos(
    new Request('https://example.test/api/integrations/mcp/edited-videos/src_tt_big/finalize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chunkCount: 2 })
    }),
    { AUTH_DB: mockDb },
    'api_token'
  );
  assert.equal(res.status, 200);
  assert.match(capturedSelect, /LENGTH\(base64_chunk\)/iu);
  assert.match(capturedSelect, /SUBSTR\(base64_chunk,\s*-2\)/iu);
  assert.doesNotMatch(capturedSelect, /SELECT\s+chunk_index,\s*base64_chunk\s+FROM/iu);
  assert.equal(updatedSize, expectedBytes);
  assert.equal(updatedChunks, 2);
});

test('worker.mjs /angle-media/ route matches tt_* and yt_* prefixes (returns 401 unauth, not 404)', async () => {
  const env = {
    AUTH_DB: {
      prepare() {
        return {
          bind() { return this; },
          async first() { return null; },
          async all() { return { results: [] }; },
          async run() { return { success: true }; }
        };
      }
    },
    ASSETS: { fetch: async () => new Response('ok', { status: 200 }) }
  };
  for (const path of [
    '/angle-media/ig_DZf8R_NB7mE_f1.jpg',
    '/angle-media/tt_7711525762288864525_f1.jpg',
    '/angle-media/tt_7711525762288864525_f9.jpg',
    '/angle-media/yt_dQw4w9WgXcQ_f1.jpg'
  ]) {
    const res = await worker.fetch(new Request(`https://example.test${path}`, { method: 'HEAD' }), env);
    assert.equal(res.status, 401, `Expected 401 (matched private asset gate) for ${path}, got ${res.status}`);
  }
});
