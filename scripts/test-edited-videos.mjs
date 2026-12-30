import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import worker from '../cloudflare/worker.mjs';
import { handleJsonRpc, TOOLS } from '../mcp/creative-hook-lab-mcp.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

class Statement {
  constructor(db, sql, values = []) {
    this.db = db;
    this.sql = sql;
    this.values = values;
  }
  bind(...values) {
    return new Statement(this.db, this.sql, values);
  }
  async first() {
    return this.db.prepare(this.sql).get(...this.values) || null;
  }
  async all() {
    return { results: this.db.prepare(this.sql).all(...this.values) };
  }
  async run() {
    const res = this.db.prepare(this.sql).run(...this.values);
    return { success: true, meta: { changes: Number(res.changes), last_row_id: Number(res.lastInsertRowid) } };
  }
}

const db = new DatabaseSync(':memory:');
db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0002_production.sql'), 'utf8'));
db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0014_agent_bridge.sql'), 'utf8'));
db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0022_edited_video_deliverables.sql'), 'utf8'));
db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0023_edited_video_cd_gate.sql'), 'utf8'));
db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0024_video_production_stages.sql'), 'utf8'));
db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0025_video_clone_studio.sql'), 'utf8'));
db.prepare(
  'INSERT INTO production_projects (id, name, product, market, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
).run('proj_test_vid', 'Tinh Mơ Sương Mềm', 'Cây chà lưng', 'VN', 1700000000, 1700000000);

const TEST_TOKEN = 'evg-edited-video-test-token-0123456789abcdef';
const env = {
  AUTH_DB: { prepare: (sql) => new Statement(db, sql) },
  EVG_TOKEN: TEST_TOKEN,
  ASSETS: { async fetch(req) { return new Response(`asset:${new URL(req.url).pathname}`, { status: 200 }); } }
};

const mcpDeps = {
  env: { EVG_TOKEN: TEST_TOKEN, HOOKLAB_BASE_URL: 'https://studio.example' },
  fetchImpl: (url, init) => worker.fetch(new Request(url, init), env)
};

// 1. Auth guard on unauthenticated endpoints
assert.equal((await worker.fetch(new Request('https://studio.example/api/edited-videos?projectId=proj_test_vid'), env)).status, 401);
assert.equal((await worker.fetch(new Request('https://studio.example/api/integrations/mcp/edited-videos?projectId=proj_test_vid'), env)).status, 401);

// 2. Verify MCP tools #31-#37 exist and upload a real multi-chunk binary file (> 600 KiB -> 2 chunks)
assert.equal(TOOLS.length, 46);
assert.ok(TOOLS.some((t) => t.name === 'chl_get_social_publish_bundle'));
assert.ok(TOOLS.some((t) => t.name === 'chl_sign_public_media_url'));
assert.ok(TOOLS.some((t) => t.name === 'chl_upload_edited_video'));
assert.ok(TOOLS.some((t) => t.name === 'chl_list_edited_videos'));
assert.ok(TOOLS.some((t) => t.name === 'chl_submit_cd_review'));
assert.ok(TOOLS.some((t) => t.name === 'chl_video_production_flow'));
assert.ok(TOOLS.some((t) => t.name === 'chl_video_clone_run'));
assert.ok(TOOLS.some((t) => t.name === 'chl_search_explainer_styles'));

const tmpMp4 = join(tmpdir(), `chl_test_master_${Date.now()}.mp4`);
const payloadBytes = Buffer.alloc(650 * 1024);
payloadBytes.write('ftypisom', 4, 'ascii');
for (let i = 16; i < payloadBytes.length; i += 4096) payloadBytes[i] = i % 251;
writeFileSync(tmpMp4, payloadBytes);

try {
  const uploadRpc = await handleJsonRpc({
    id: 1,
    method: 'tools/call',
    params: {
      name: 'chl_upload_edited_video',
      arguments: {
        id: 'evid_test_master_01',
        project_id: 'proj_test_vid',
        file_path: tmpMp4,
        template_id: 'tpl-product-demo-3d',
        title: 'Master 35s Demo Vật Lý Sương Mềm',
        duration_s: 34.5,
        width: 720,
        height: 1280,
        fps: 30,
        lufs_measured: -14.1,
        true_peak_db: -1.1,
        agent_recommended: true,
        source_job_ids: ['mjob_c01', 'mjob_c02'],
        scenes: [{ range: '0-3.5s', role: 'Hook', detail: 'Test cà chua' }],
        qa_summary: { zeroHallucinatedBox: true, zeroDoubleSidedBristles: true, tt06Compliant: true }
      }
    }
  }, mcpDeps);
  assert.equal(uploadRpc.result.isError, undefined, uploadRpc.result.content?.[0]?.text);
  const upData = JSON.parse(uploadRpc.result.content[0].text);
  assert.equal(upData.ok, true);
  assert.equal(upData.uploadedChunks, 2);
  assert.equal(upData.uploadedBytes, payloadBytes.length);
  assert.equal(upData.video.id, 'evid_test_master_01');
  assert.equal(upData.video.agentRecommended, true);
  assert.match(upData.video.streamUrl, /^\/api\/edited-videos\/evid_test_master_01\/stream\?v=\d+$/);

  // 3. Stream full 200 OK, HEAD, 206 Partial Content Range, 416 Invalid Range & ?download=1
  const authHeaders = { Authorization: `Bearer ${TEST_TOKEN}` };
  const fullRes = await worker.fetch(new Request('https://studio.example/api/integrations/mcp/edited-videos/evid_test_master_01/stream', { headers: authHeaders }), env);
  assert.equal(fullRes.status, 200);
  assert.equal(fullRes.headers.get('Content-Type'), 'video/mp4');
  assert.equal(fullRes.headers.get('Accept-Ranges'), 'bytes');
  const gotBuf = Buffer.from(await fullRes.arrayBuffer());
  assert.equal(gotBuf.length, payloadBytes.length);
  assert.equal(Buffer.compare(gotBuf, payloadBytes), 0, 'Reassembled binary MP4 must match original byte-for-byte');

  const headRes = await worker.fetch(new Request('https://studio.example/api/integrations/mcp/edited-videos/evid_test_master_01/stream', { method: 'HEAD', headers: authHeaders }), env);
  assert.equal(headRes.status, 200);
  assert.equal(Number(headRes.headers.get('Content-Length')), payloadBytes.length);

  const rangeRes = await worker.fetch(new Request('https://studio.example/api/integrations/mcp/edited-videos/evid_test_master_01/stream', {
    headers: { ...authHeaders, Range: 'bytes=0-15' }
  }), env);
  assert.equal(rangeRes.status, 206);
  assert.equal(rangeRes.headers.get('Content-Range'), `bytes 0-15/${payloadBytes.length}`);
  const rangeBuf = Buffer.from(await rangeRes.arrayBuffer());
  assert.equal(rangeBuf.length, 16);
  assert.equal(rangeBuf.subarray(4, 12).toString('ascii'), 'ftypisom');

  const badRange = await worker.fetch(new Request('https://studio.example/api/integrations/mcp/edited-videos/evid_test_master_01/stream', {
    headers: { ...authHeaders, Range: `bytes=${payloadBytes.length + 10}-${payloadBytes.length + 20}` }
  }), env);
  assert.equal(badRange.status, 416);

  const dlRes = await worker.fetch(new Request('https://studio.example/api/integrations/mcp/edited-videos/evid_test_master_01/stream?download=1', { headers: authHeaders }), env);
  assert.equal(dlRes.status, 200);
  assert.match(dlRes.headers.get('Content-Disposition') || '', /attachment; filename="tpl-product-demo-3d-evid_test_master_01\.mp4"/);

  // 4. Request Auto-Edit for an alternate TikReel template
  const reqEditRes = await worker.fetch(new Request('https://studio.example/api/integrations/mcp/edited-videos/request-edit', {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      projectId: 'proj_test_vid',
      templateId: 'tpl-split-compare',
      targetDurationS: 30,
      conceptId: 'C02'
    })
  }), env);
  assert.equal(reqEditRes.status, 201);
  const reqEditData = await reqEditRes.json();
  assert.equal(reqEditData.ok, true);
  assert.equal(reqEditData.template.id, 'tpl-split-compare');
  assert.equal(reqEditData.targetDurationS, 30);

  // 5. Reject invalid template ID cleanly
  const badTplRes = await worker.fetch(new Request('https://studio.example/api/integrations/mcp/edited-videos/request-edit', {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({ projectId: 'proj_test_vid', templateId: 'non-existent-tpl' })
  }), env);
  assert.equal(badTplRes.status, 400);

  // 6. List edited videos + pending edit requests via MCP tool #32
  const listRpc = await handleJsonRpc({
    id: 2,
    method: 'tools/call',
    params: { name: 'chl_list_edited_videos', arguments: { project_id: 'proj_test_vid' } }
  }, mcpDeps);
  assert.equal(listRpc.result.isError, undefined);
  const listData = JSON.parse(listRpc.result.content[0].text);
  assert.equal(listData.count, 1);
  assert.equal(listData.videos[0].id, 'evid_test_master_01');
  assert.equal(listData.videos[0].cdStatus, 'pending_cd_review');
  assert.equal(listData.editRequests.length, 1);
  assert.equal(listData.editRequests[0].templateId, 'tpl-split-compare');

  // 7. Creative Director Approval Gate: server MUST reject fake SHIP with HTTP 422
  const fakeShipLowScore = await worker.fetch(new Request('https://studio.example/api/integrations/mcp/edited-videos/evid_test_master_01/cd-review', {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      verdict: 'SHIP',
      scores: { arc: 7, seam: 7, textLayer: 7, brandFit: 7, craft: 7 }, // 35/50 < 40
      fatalDefects: [],
      kongmingVerdict: 'PASS'
    })
  }), env);
  assert.equal(fakeShipLowScore.status, 422, 'Fake SHIP under 40/50 must be rejected with 422');

  const fakeShipMinFail = await worker.fetch(new Request('https://studio.example/api/integrations/mcp/edited-videos/evid_test_master_01/cd-review', {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      verdict: 'SHIP',
      scores: { arc: 10, seam: 10, textLayer: 6, brandFit: 9, craft: 9 }, // 44/50 but min criterion 6 < 7
      fatalDefects: [],
      kongmingVerdict: 'PASS'
    })
  }), env);
  assert.equal(fakeShipMinFail.status, 422, 'Fake SHIP with any criterion < 7 must be rejected with 422');

  const fakeShipFatal = await worker.fetch(new Request('https://studio.example/api/integrations/mcp/edited-videos/evid_test_master_01/cd-review', {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      verdict: 'SHIP',
      scores: { arc: 9, seam: 9, textLayer: 9, brandFit: 9, craft: 9 },
      fatalDefects: ['LỖI-TỬ #2: sai bao bì'],
      kongmingVerdict: 'PASS'
    })
  }), env);
  assert.equal(fakeShipFatal.status, 422, 'Fake SHIP with fatal defects must be rejected with 422');

  const fakeShipKongmingFail = await worker.fetch(new Request('https://studio.example/api/integrations/mcp/edited-videos/evid_test_master_01/cd-review', {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      verdict: 'SHIP',
      scores: { arc: 9, seam: 9, textLayer: 9, brandFit: 9, craft: 9 },
      fatalDefects: [],
      kongmingVerdict: 'FIX_REQUIRED'
    })
  }), env);
  assert.equal(fakeShipKongmingFail.status, 422, 'Fake SHIP with Kongming FIX_REQUIRED must be rejected with 422');

  // 8. Submit authentic Blind CD SHIP verdict via MCP Tool #34 chl_submit_cd_review
  const cdShipRpc = await handleJsonRpc({
    id: 3,
    method: 'tools/call',
    params: {
      name: 'chl_submit_cd_review',
      arguments: {
        video_id: 'evid_test_master_01',
        verdict: 'SHIP',
        scores: { arc: 9, seam: 9, textLayer: 9, brandFit: 9, craft: 9 },
        fatal_defects: [],
        kongming_verdict: 'PASS',
        reviewer: 'creative-director-gate (Blind CD)',
        round: 2,
        prior_round_summary: 'Vòng 1 KILL 23/50 -> đã bỏ clip tối & drawbox',
        notes: ['S0 lock 4 điểm đạt chuẩn', '0 lỗi dấu tiếng Việt & safe-zone 9:16 sạch']
      }
    }
  }, mcpDeps);
  assert.equal(cdShipRpc.result.isError, undefined, cdShipRpc.result.content?.[0]?.text);
  const cdData = JSON.parse(cdShipRpc.result.content[0].text);
  assert.equal(cdData.ok, true);
  assert.equal(cdData.video.cdStatus, 'cd_approved');
  assert.equal(cdData.video.cdScore, 45);
  assert.equal(cdData.video.cdVerdict, 'SHIP');
  assert.equal(cdData.video.cdReview.round, 2);
  assert.equal(cdData.video.cdReview.kongmingVerdict, 'PASS');

  // 9. Verify 3-Stage Staged Video Production Flow (Stage 1: 4 versions + 4 VieNeu voices -> Stage 2: 17s Lock -> Stage 3: 30s/45s/60s Chain)
  const preLockPlanFail = await worker.fetch(new Request('https://studio.example/api/integrations/mcp/edited-videos/production-flow', {
    method: 'POST',
    headers: { Authorization: `Bearer ${TEST_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ projectId: 'proj_test_vid', conceptId: 'C02', action: 'plan_chain', targetChainDurationS: 45 })
  }), env);
  assert.equal(preLockPlanFail.status, 422, 'Stage 3 plan_chain must fail with 422 before locking Stage 2 17s Demo');

  const flowGetRpc = await handleJsonRpc({
    id: 4,
    method: 'tools/call',
    params: { name: 'chl_video_production_flow', arguments: { project_id: 'proj_test_vid', concept_id: 'C02', action: 'get' } }
  }, mcpDeps);
  assert.equal(flowGetRpc.result.isError, undefined, flowGetRpc.result.content?.[0]?.text);
  const flowGet = JSON.parse(flowGetRpc.result.content[0].text);
  assert.equal(flowGet.stage1Versions.length, 4, 'Stage 1 must offer 4 curated template reference versions');
  assert.equal(flowGet.voiceCatalog.length, 7, 'Stage 1 must offer 7 VieNeu-TTS 48kHz TVC voices (4 female + 3 male)');
  assert.equal(flowGet.voiceCatalog.filter((v) => v.gender === 'female').length, 4, 'Must include 4 female TVC voices');
  assert.equal(flowGet.voiceCatalog.filter((v) => v.gender === 'male').length, 3, 'Must include 3 male TVC voices (Hải Đăng, Adam, Quang Sơn)');
  assert.equal(flowGet.explainerMeta.totalStyles, 132, 'Must expose 132 MIT YouTube Explainer styles metadata');

  // Verify revoice_demo queues a real video_revoice Antigravity job
  const revoiceRpc = await handleJsonRpc({
    id: 45,
    method: 'tools/call',
    params: {
      name: 'chl_video_production_flow',
      arguments: {
        project_id: 'proj_test_vid',
        concept_id: 'C02',
        action: 'revoice_demo',
        voice_preset: 'Hải Đăng',
        demo_video_id: 'evid_test_master_01'
      }
    }
  }, mcpDeps);
  assert.equal(revoiceRpc.result.isError, undefined, revoiceRpc.result.content?.[0]?.text);
  const revoiceData = JSON.parse(revoiceRpc.result.content[0].text);
  assert.ok(revoiceData.queuedJobId && revoiceData.queuedJobId.startsWith('revoice_'), 'revoice_demo must enqueue a revoice job');
  assert.equal(revoiceData.flow.selectedVoicePreset, 'Hải Đăng');

  const stage1Rpc = await handleJsonRpc({
    id: 5,
    method: 'tools/call',
    params: {
      name: 'chl_video_production_flow',
      arguments: {
        project_id: 'proj_test_vid',
        concept_id: 'C02',
        action: 'select_template',
        template_id: 'tpl-split-compare',
        voice_preset: 'Ngọc Huyền'
      }
    }
  }, mcpDeps);
  assert.equal(stage1Rpc.result.isError, undefined, stage1Rpc.result.content?.[0]?.text);
  const stage1Data = JSON.parse(stage1Rpc.result.content[0].text);
  assert.equal(stage1Data.flow.currentStage, 'stage2_demo_17s');
  assert.equal(stage1Data.flow.selectedVoicePreset, 'Ngọc Huyền');

  const stage2LockRpc = await handleJsonRpc({
    id: 6,
    method: 'tools/call',
    params: {
      name: 'chl_video_production_flow',
      arguments: {
        project_id: 'proj_test_vid',
        concept_id: 'C02',
        action: 'lock_demo_17s',
        demo_video_id: 'evid_test_master_01',
        target_chain_duration_s: 45
      }
    }
  }, mcpDeps);
  assert.equal(stage2LockRpc.result.isError, undefined, stage2LockRpc.result.content?.[0]?.text);
  const stage2Data = JSON.parse(stage2LockRpc.result.content[0].text);
  assert.equal(stage2Data.flow.currentStage, 'stage3_chain_expand');
  assert.equal(stage2Data.flow.lockedDemoVideoId, 'evid_test_master_01');
  assert.equal(stage2Data.flow.chainPlan.clipCount, 3, '45s chain must produce 3 synchronized 15s clips');

  const stage3PlanRpc = await handleJsonRpc({
    id: 7,
    method: 'tools/call',
    params: {
      name: 'chl_video_production_flow',
      arguments: {
        project_id: 'proj_test_vid',
        concept_id: 'C02',
        action: 'plan_chain',
        target_chain_duration_s: 60,
        queue_job: true
      }
    }
  }, mcpDeps);
  assert.equal(stage3PlanRpc.result.isError, undefined, stage3PlanRpc.result.content?.[0]?.text);
  const stage3Data = JSON.parse(stage3PlanRpc.result.content[0].text);
  assert.equal(stage3Data.flow.chainPlan.clipCount, 4, '60s chain must produce 4 synchronized 15s clips');
  assert.ok(stage3Data.queuedJobId && stage3Data.queuedJobId.startsWith('chain_'), 'plan_chain with queue_job=true must enqueue antigravity job');

  // 10. Verify 8-Node Winning Video Clone Studio API & MCP Tool #36 (chl_video_clone_run)
  assert.equal((await worker.fetch(new Request('https://studio.example/api/video-clone?projectId=proj_test_vid'), env)).status, 401);
  const cloneListRpc = await handleJsonRpc({
    id: 8,
    method: 'tools/call',
    params: { name: 'chl_video_clone_run', arguments: { action: 'list', project_id: 'proj_test_vid' } }
  }, mcpDeps);
  assert.equal(cloneListRpc.result.isError, undefined, cloneListRpc.result.content?.[0]?.text);
  const cloneList = JSON.parse(cloneListRpc.result.content[0].text);
  assert.ok(cloneList.runs.length >= 1, 'Clone Studio must auto-seed real-frame 8-node showcase run for project');
  assert.equal(cloneList.runs[0].nodes.length, 8, 'Each clone run must contain all 8 pipeline nodes');
  const seededN3 = cloneList.runs[0].nodes.find((n) => n.key === 'analyze');
  const seededN5 = cloneList.runs[0].nodes.find((n) => n.key === 'keyframes');
  assert.equal(seededN3.extracted, true, 'Seeded showcase must use real FFmpeg extracted frames');
  assert.equal(seededN3.scenes.length, 5, 'Seeded showcase must include 5 real extracted frames');
  assert.ok(seededN3.scenes.every((s) => s.frameUrl.startsWith('/angle-media/ig_DNdkhSKRazA_f')), 'Every seeded scene must link a real extracted JPEG frame');
  assert.equal(seededN5.thumbs.length, 0, 'Node 05 must NOT fabricate clone thumbnails before generation');
  assert.equal(cloneList.runs[0].finalVideoUrl, null, 'Seeded showcase must NOT fake-attach unrelated C02 video');

  // Upload a real_source_clip MP4 via MCP Tool #31 and prove it streams HTTP 206 while staying hidden from CD deliverable switcher
  const srcUploadRpc = await handleJsonRpc({
    id: 81,
    method: 'tools/call',
    params: {
      name: 'chl_upload_edited_video',
      arguments: {
        id: 'src_ig_DNdkhSKRazA',
        project_id: 'proj_test_vid',
        file_path: tmpMp4,
        template_id: 'tpl-split-compare',
        title: 'Source IG Reel DNdkhSKRazA',
        concept_id: 'SRC',
        duration_s: 34.6,
        origin: 'real_source_clip'
      }
    }
  }, mcpDeps);
  assert.equal(srcUploadRpc.result.isError, undefined, srcUploadRpc.result.content?.[0]?.text);
  const listAfterSrc = await worker.fetch(new Request('https://studio.example/api/integrations/mcp/edited-videos?projectId=proj_test_vid', {
    headers: authHeaders
  }), env);
  const listAfterSrcJson = await listAfterSrc.json();
  assert.equal(
    listAfterSrcJson.videos.some((v) => v.id === 'src_ig_DNdkhSKRazA'),
    false,
    'real_source_clip must stay excluded from CD deliverable switcher'
  );
  const srcStreamRes = await worker.fetch(new Request('https://studio.example/api/integrations/mcp/edited-videos/src_ig_DNdkhSKRazA/stream', {
    headers: { ...authHeaders, Range: 'bytes=0-1023' }
  }), env);
  assert.equal(srcStreamRes.status, 206, 'real_source_clip must still stream HTTP 206');

  // Verify GET /video-clone hydrates real sourceVideoUrl automatically
  const hydratedListRpc = await handleJsonRpc({
    id: 82,
    method: 'tools/call',
    params: { name: 'chl_video_clone_run', arguments: { action: 'list', project_id: 'proj_test_vid' } }
  }, mcpDeps);
  const hydratedList = JSON.parse(hydratedListRpc.result.content[0].text);
  assert.ok(
    hydratedList.runs[0].sourceVideoUrl && hydratedList.runs[0].sourceVideoUrl.includes('/api/edited-videos/src_ig_DNdkhSKRazA/stream'),
    'Clone run must hydrate real playable sourceVideoUrl from real_source_clip'
  );

  // Approve Node 05 keyframe queue on real-frame run -> 200 with queuedJobId
  const approveRealRes = await worker.fetch(new Request(`https://studio.example/api/integrations/mcp/video-clone/${encodeURIComponent(hydratedList.runs[0].id)}/queue-keyframes`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: '{}'
  }), env);
  assert.equal(approveRealRes.status, 200, 'queue-keyframes must succeed when real FFmpeg frames exist');
  const approveRealJson = await approveRealRes.json();
  assert.ok(approveRealJson.queuedJobId && approveRealJson.queuedJobId.startsWith('clonekf_'));

  const cloneCreateRpc = await handleJsonRpc({
    id: 9,
    method: 'tools/call',
    params: {
      name: 'chl_video_clone_run',
      arguments: {
        action: 'create',
        project_id: 'proj_test_vid',
        source_url: 'https://www.facebook.com/reel/1523611069683029',
        source_title: 'FB Reel Winning Test',
        product_name: 'Sương Mềm Pro',
        clone_count: 2,
        hook_variants: 4,
        video_model_id: 'gemini-omni-1.2-flash',
        voice_preset: 'Hải Đăng'
      }
    }
  }, mcpDeps);
  assert.equal(cloneCreateRpc.result.isError, undefined, cloneCreateRpc.result.content?.[0]?.text);
  const cloneCreated = JSON.parse(cloneCreateRpc.result.content[0].text);
  assert.equal(cloneCreated.run.sourcePlatform, 'facebook');
  assert.equal(cloneCreated.run.cloneCount, 2);
  assert.equal(cloneCreated.run.hookVariants, 4);
  assert.equal(cloneCreated.run.voicePreset, 'Hải Đăng');
  assert.ok(cloneCreated.queuedJobId && cloneCreated.queuedJobId.startsWith('clonejob_'));
  assert.equal(cloneCreated.run.nodes.find((n) => n.key === 'analyze').extracted, false, 'Unextracted run must NOT fake extracted=true');

  // Unextracted run must reject queue-keyframes with HTTP 409
  const rejectUnextracted = await worker.fetch(new Request(`https://studio.example/api/integrations/mcp/video-clone/${encodeURIComponent(cloneCreated.run.id)}/queue-keyframes`, {
    method: 'POST',
    headers: { ...authHeaders, 'Content-Type': 'application/json' },
    body: '{}'
  }), env);
  assert.equal(rejectUnextracted.status, 409, 'queue-keyframes must reject unextracted run with 409');

  const clonePatchRpc = await handleJsonRpc({
    id: 10,
    method: 'tools/call',
    params: {
      name: 'chl_video_clone_run',
      arguments: {
        action: 'update_node',
        run_id: cloneCreated.run.id,
        node_key: 'final_clone',
        node_patch: { status: 'done', metric: 'CD 45/50 SHIP' },
        status: 'done',
        progress_label: '8/8 node · Hoàn tất',
        final_video_id: 'evid_test_master_01',
        final_video_url: '/api/edited-videos/evid_test_master_01/stream'
      }
    }
  }, mcpDeps);
  assert.equal(clonePatchRpc.result.isError, undefined, clonePatchRpc.result.content?.[0]?.text);
  const clonePatched = JSON.parse(clonePatchRpc.result.content[0].text);
  assert.equal(clonePatched.run.status, 'done');
  assert.equal(clonePatched.run.finalVideoId, 'evid_test_master_01');

  // 11. Verify 132 MIT YouTube Explainer Styles API & MCP Tool #37 (chl_search_explainer_styles)
  const expRpc = await handleJsonRpc({
    id: 11,
    method: 'tools/call',
    params: { name: 'chl_search_explainer_styles', arguments: { query: 'Vox', limit: 10 } }
  }, mcpDeps);
  assert.equal(expRpc.result.isError, undefined, expRpc.result.content?.[0]?.text);
  const expData = JSON.parse(expRpc.result.content[0].text);
  assert.equal(expData.meta.totalStyles, 132);
  assert.equal(expData.stations.length, 8);
  assert.ok(expData.totalMatched >= 1, 'Search for Vox must match >= 1 style');

  const expHttpRes = await worker.fetch(new Request('https://studio.example/api/integrations/mcp/edited-videos/explainer-styles?q=Kurzgesagt', {
    headers: { Authorization: `Bearer ${TEST_TOKEN}` }
  }), env);
  assert.equal(expHttpRes.status, 200);
  const expHttpData = await expHttpRes.json();
  assert.ok(expHttpData.totalMatched >= 1, 'HTTP search for Kurzgesagt must match >= 1 style');
} finally {
  try { unlinkSync(tmpMp4); } catch {}
}

console.log('EDITED VIDEO + 7 VIENEU VOICES + 3-STAGE FLOW + 8-NODE CLONE STUDIO + 132 EXPLAINER STYLES TESTS PASSED');
