import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import worker from '../cloudflare/worker.mjs';
import {
  buildReverseEvgReview,
  convertEvgBundleToHandoff,
  evaluateHandoffGates
} from '../integrations/evg-handoff.mjs';

class D1Statement {
  constructor(sqlite, sql, values = []) {
    this.sqlite = sqlite;
    this.sql = sql;
    this.values = values;
  }
  bind(...values) {
    return new D1Statement(this.sqlite, this.sql, values);
  }
  async first() {
    return this.sqlite.prepare(this.sql).get(...this.values) || null;
  }
  async all() {
    return { results: this.sqlite.prepare(this.sql).all(...this.values) };
  }
  async run() {
    const res = this.sqlite.prepare(this.sql).run(...this.values);
    return { success: true, meta: { changes: Number(res.changes), last_row_id: Number(res.lastInsertRowid) } };
  }
}

class D1Database {
  constructor() {
    this.sqlite = new DatabaseSync(':memory:');
    for (const file of readdirSync(new URL('../cloudflare/migrations/', import.meta.url)).filter((x) => x.endsWith('.sql')).sort()) {
      this.sqlite.exec(readFileSync(new URL(`../cloudflare/migrations/${file}`, import.meta.url), 'utf8'));
    }
  }
  prepare(sql) {
    return new D1Statement(this.sqlite, sql);
  }
  async batch(statements) {
    this.sqlite.exec('BEGIN IMMEDIATE');
    try {
      const out = [];
      for (const stmt of statements) out.push(await stmt.run());
      this.sqlite.exec('COMMIT');
      return out;
    } catch (error) {
      this.sqlite.exec('ROLLBACK');
      throw error;
    }
  }
}

function makeSampleBundle(hookCount = 50) {
  const hooks = Array.from({ length: hookCount }, (_, idx) => {
    const id = `H${String(idx + 1).padStart(2, '0')}`;
    return {
      id,
      concept: `K${(idx % 3) + 1}`,
      loai: 'verbal',
      tu: idx === 0 ? 'Áo trắng hay bị ố vàng phần nách?' : `Góc thử nghiệm ${id} với công thức không cồn`,
      kieu_verbal: 'Question',
      kieu_visual: 'pattern-interrupt',
      tang: idx % 4 === 0 ? 'Unaware' : 'Problem Aware',
      tam_ly: ['to_mo'],
      pain_ids: ['P1'],
      score: { S: 8, C: 8, O: 8, R: 8, E: idx === 0 ? 9 : 7 },
      nguon: 'phiếu công bố'
    };
  });
  return {
    project: {
      app: 'EVG Growth OS v1.1',
      name: 'Xịt khử mùi T3/2026',
      sku: 'T3-SPRAY',
      brief: 'flash sale 99k'
    },
    artifacts: {
      intake: {
        ten: 'Xịt khử mùi T3',
        sku: 'T3-SPRAY',
        loai: 'xịt khử mùi',
        gia_ban: 99000,
        bao_bi: 'chai 50ml',
        anh_sp: ['https://example.com/assets/t3-spray.jpg'],
        cong_dung: [{ claim: 'Khử mùi 24h', source: 'phiếu công bố' }],
        diem_ban: [{ point: 'Không cồn', source: 'bao bì' }],
        usps: ['Không vết ố'],
        rtbs: [{ rtb: 'ZnPCA 2%', benefit: 'giảm mùi', source: 'phiếu công bố' }],
        proof: ['Kết quả test 24h'],
        phap_ly: 'TCVN',
        kenh: ['TikTok', 'Shopee'],
        flash_sale: true
      },
      claim_gap: {
        key_message: 'Khử mùi thật 24h không cồn',
        counter_message: 'Đừng để cồn làm khô da',
        reason_to_believe: ['phiếu công bố'],
        gap: [{ gap: 'xịt cồn gây ố áo', reality: 'dòng phổ thông có cồn', can_our_product_serve: true, our_evidence: 'không cồn' }]
      },
      analysis: {
        consumer_benefits: [{ benefit: 'tự tin cả ngày', how_it_works: 'ZnPCA 2%', proof: 'phiếu công bố', source: 'phiếu công bố' }]
      },
      concepts: [
        { id: 'K1', dong_co: 'sợ mùi cơ thể', rao_can: 'cồn gây khô', loi_ich: 'tự tin', co_che_moi: 'kháng khuẩn', anxiety_go: 'sợ để ý', tang_chu_dao: 'Problem Aware', pain_ids: ['P1'] },
        { id: 'K2', dong_co: 'giữ áo trắng', rao_can: 'vết ố vàng', loi_ich: 'không vết ố', co_che_moi: 'không cồn', anxiety_go: 'hỏng áo', tang_chu_dao: 'Solution Aware', pain_ids: ['P2'] },
        { id: 'K3', dong_co: 'mang theo tiện', rao_can: 'chai to', loi_ich: 'gọn nhẹ', co_che_moi: 'chai 50ml', anxiety_go: 'mùi giữa ngày', tang_chu_dao: 'Product Aware', pain_ids: ['P3'] }
      ],
      hooks,
      meats: [{ id: 'M1', thoi_luong: 22, bang_chung: ['Test trên vải trắng sau 24h'] }],
      ctas: [{ id: 'C1', what: 'Xem chi tiết T3-SPRAY', why: 'Không cồn', when: 'Hôm nay', next: 'Đặt mua' }],
      prompts: [
        {
          asset_id: 'A01',
          variant_id: 'GD_K1_H01_M1_C1',
          concept_id: 'K1',
          hook_id: 'H01',
          meat_id: 'M1',
          cta_id: 'C1',
          megaprompt: {
            format: { ratio: '9:16', duration_s: 22 },
            hook_script: 'Áo trắng hay bị ố vàng phần nách?',
            scene: { setting: 'phòng tắm sáng', subject_action: 'xịt thử lên vải' },
            meat_script: { beats: ['Xịt 2 lần lên vải', 'So sánh sau khi khô'] },
            product_truth: {
              ref_images: ['https://example.com/assets/t3-spray.jpg'],
              must_keep: ['nhãn T3-SPRAY', 'chai 50ml'],
              forbidden_changes: ['đổi chữ trên nhãn']
            }
          },
          negative: { global: ['blurry'], by_subject: { product: [], hands: [], text: [] }, forbidden_elements: [] }
        }
      ]
    }
  };
}

// 1. Converter + 45-60s normalization + Gate G-H1..G-H6
const bundle = makeSampleBundle(50);
const handoff = convertEvgBundleToHandoff(bundle, { generatedAt: '2026-12-15T06:22:30.000Z' });
assert.equal(handoff.handoff_version, 'evg-creative-hooklab/1.0');
assert.equal(handoff['01_nguon_that'].sku, 'T3-SPRAY');
assert.equal(handoff['03_creative_hooks'].total, 50);
assert.equal(handoff['03_creative_hooks'].selected_top.length, 15);
assert.equal(handoff['03_creative_hooks'].selected_top[0], 'H01');
assert.equal(handoff['04_video_plan'].plans.length, 1);
const planDuration = handoff['04_video_plan'].plans[0].scenes.reduce((s, sc) => s + sc.duration_s, 0);
assert.ok(planDuration >= 45 && planDuration <= 60, `Normalized video duration ${planDuration}s must be 45-60s`);
assert.equal(handoff['04_video_plan'].plans[0].duration_s, planDuration);

const passReport = evaluateHandoffGates(handoff);
assert.equal(passReport.passed, true, `Expected all 6 gates to pass: ${JSON.stringify(passReport)}`);
assert.deepEqual(passReport.gates, { 'G-H1': true, 'G-H2': true, 'G-H3': true, 'G-H4': true, 'G-H5': true, 'G-H6': true });

// Fail checks: secret leak, unaware price, missing source, missing images
const secretHandoff = structuredClone(handoff);
secretHandoff['01_nguon_that'].brief = 'sk-or-v1-secretleakedtoken123456';
const secretReport = evaluateHandoffGates(secretHandoff);
assert.equal(secretReport.gates['G-H6'], false);
assert.equal(secretReport.safeToIngest, false);

const unawarePriceHandoff = structuredClone(handoff);
unawarePriceHandoff['03_creative_hooks'].hooks[0].awareness = 'Unaware';
unawarePriceHandoff['03_creative_hooks'].hooks[0].text = 'Chỉ 99k mua ngay hôm nay';
assert.equal(evaluateHandoffGates(unawarePriceHandoff).gates['G-H2'], false);

const missingImgHandoff = structuredClone(handoff);
missingImgHandoff['01_nguon_that'].images = [];
assert.equal(evaluateHandoffGates(missingImgHandoff).gates['G-H4'], false);

// 2. Worker API tests (Bearer token + Session + Idempotency + Secret Block + Reverse Sync)
const ORIGIN = 'https://example.com';
const env = {
  INTERNAL_PASSWORD: 'Bootstrap-password-123',
  EVG_TOKEN: 'evg-server-secret-token-value',
  AUTH_DB: new D1Database(),
  ASSETS: { fetch: async () => new Response('ok') }
};

// Unconfigured EVG_TOKEN fails closed 503
const unconfiguredRes = await worker.fetch(new Request(`${ORIGIN}/api/integrations/evg/handoff`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer anything' },
  body: JSON.stringify(handoff)
}), { ...env, EVG_TOKEN: undefined });
assert.equal(unconfiguredRes.status, 503);

// Bad Bearer token returns 401
const badTokenRes = await worker.fetch(new Request(`${ORIGIN}/api/integrations/evg/handoff`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer wrong-token' },
  body: JSON.stringify(handoff)
}), env);
assert.equal(badTokenRes.status, 401);

// Valid Bearer token (no Origin header needed for server-to-server) creates project + handoff + drafts
const ingestRes = await worker.fetch(new Request(`${ORIGIN}/api/integrations/evg/handoff`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.EVG_TOKEN}` },
  body: JSON.stringify(handoff)
}), env);
assert.equal(ingestRes.status, 201);
const ingestJson = await ingestRes.json();
assert.equal(ingestJson.ok, true);
assert.equal(ingestJson.sku, 'T3-SPRAY');
assert.equal(ingestJson.duplicate, false);
assert.ok(ingestJson.projectId);
assert.ok(ingestJson.id);

// Verify imported provenance in workflow_drafts & workflow_stage_outputs
const stageRow = env.AUTH_DB.sqlite.prepare('SELECT status, origin, provenance_json FROM workflow_stage_outputs WHERE project_id = ?').bind ? null : env.AUTH_DB.sqlite.prepare('SELECT status, origin, provenance_json FROM workflow_stage_outputs WHERE project_id = ?').get(ingestJson.projectId);
assert.equal(stageRow.status, 'imported');
assert.equal(stageRow.origin, 'imported');
assert.equal(JSON.parse(stageRow.provenance_json).verificationStatus, 'unverified_external');

// Duplicate (sku, generated_at) returns 200 duplicate=true with same id & projectId
const dupRes = await worker.fetch(new Request(`${ORIGIN}/api/integrations/evg/handoff`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.EVG_TOKEN}` },
  body: JSON.stringify(handoff)
}), env);
assert.equal(dupRes.status, 200);
const dupJson = await dupRes.json();
assert.equal(dupJson.duplicate, true);
assert.equal(dupJson.id, ingestJson.id);
assert.equal(dupJson.projectId, ingestJson.projectId);

// Secret inside handoff returns 422
const secretRes = await worker.fetch(new Request(`${ORIGIN}/api/integrations/evg/handoff`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.EVG_TOKEN}` },
  body: JSON.stringify(secretHandoff)
}), env);
assert.equal(secretRes.status, 422);

// Session auth without Origin rejected 403; with Origin + session cookie succeeds
const loginRes = await worker.fetch(new Request(`${ORIGIN}/api/auth/login`, {
  method: 'POST',
  headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: 'team', password: env.INTERNAL_PASSWORD })
}), env);
const cookie = loginRes.headers.get('Set-Cookie').split(';', 1)[0];

const noOriginSessionRes = await worker.fetch(new Request(`${ORIGIN}/api/integrations/evg/handoff`, {
  method: 'POST',
  headers: { Cookie: cookie, 'Content-Type': 'application/json' },
  body: JSON.stringify(handoff)
}), env);
assert.equal(noOriginSessionRes.status, 403);

const listRes = await worker.fetch(new Request(`${ORIGIN}/api/integrations/evg/handoff?projectId=${encodeURIComponent(ingestJson.projectId)}`, {
  headers: { Cookie: cookie }
}), env);
assert.equal(listRes.status, 200);
const listJson = await listRes.json();
assert.equal(listJson.handoffs.length, 1);

// Review save + reverse export preserves exact hook_id, asset_id, variant_id
const reviewSaveRes = await worker.fetch(new Request(`${ORIGIN}/api/integrations/evg/handoff/${ingestJson.id}/review`, {
  method: 'POST',
  headers: { Origin: ORIGIN, Cookie: cookie, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    approved_hook_ids: ['H01', 'H02'],
    hook_notes: { H01: 'Hook mạnh cho áo trắng' },
    reviewer: 'team'
  })
}), env);
assert.equal(reviewSaveRes.status, 200);
const reviewSaveJson = await reviewSaveRes.json();
assert.deepEqual(reviewSaveJson.review.hooklab_review.approved_hook_ids, ['H01', 'H02']);
assert.equal(reviewSaveJson.review.hooks_hooklab[0].hook_id, 'H01');
assert.equal(reviewSaveJson.review.assets_patch[0].variant_id, 'GD_K1_H01_M1_C1');
assert.equal(reviewSaveJson.review.assets_patch[0].asset_id, 'A01');

// Reject unknown hook_id in review
const badReviewRes = await worker.fetch(new Request(`${ORIGIN}/api/integrations/evg/handoff/${ingestJson.id}/review`, {
  method: 'POST',
  headers: { Origin: ORIGIN, Cookie: cookie, 'Content-Type': 'application/json' },
  body: JSON.stringify({ approved_hook_ids: ['H999'] })
}), env);
assert.equal(badReviewRes.status, 400);

// 3. CLI tool test
const tmpDir = mkdtempSync(path.join(tmpdir(), 'evg-cli-'));
try {
  const bundleFile = path.join(tmpDir, 'bundle.json');
  const outDir = path.join(tmpDir, 'out');
  await import('node:fs/promises').then((fs) => fs.writeFile(bundleFile, JSON.stringify(bundle), 'utf8'));
  execFileSync(process.execPath, ['tools/evg-to-hooklab.mjs', bundleFile, '--out', outDir], { stdio: 'pipe' });
  const generatedHandoff = JSON.parse(readFileSync(path.join(outDir, 'T3-SPRAY-creative-handoff.json'), 'utf8'));
  const pasteText = readFileSync(path.join(outDir, 'T3-SPRAY-creative-handoff-paste.txt'), 'utf8');
  const reportText = readFileSync(path.join(outDir, 'T3-SPRAY-creative-handoff-report.txt'), 'utf8');
  assert.equal(generatedHandoff.source.sku, 'T3-SPRAY');
  assert.match(pasteText, /01\. NGUỒN THẬT/);
  assert.match(pasteText, /04\. VIDEO PLAN/);
  assert.match(reportText, /G-H1: PASS/);
  const reverse = buildReverseEvgReview(generatedHandoff, { approved_hook_ids: ['H01'] });
  assert.equal(reverse.hooks_hooklab[0].hook_id, 'H01');
} finally {
  rmSync(tmpDir, { recursive: true, force: true });
}

console.log('EVG HANDOFF PASS: conversion, 45-60s normalization, G-H1..G-H6 gates, Worker Bearer/session/idempotency/reverse-sync, and CLI.');
