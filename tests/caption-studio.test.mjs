import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

import {
  CAPTION_RESEARCH_PLAYBOOK,
  formatFullCaption,
  lintCaptionForPlatform,
  generateMultiPlatformCaptions,
  distillTasteRuleProposal,
  buildFinetuneJsonl
} from '../integrations/caption-studio.mjs';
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

test('CAPTION_RESEARCH_PLAYBOOK has 8 frameworks, 5 platforms, 6 tones, and zero single-product bias', () => {
  assert.equal(CAPTION_RESEARCH_PLAYBOOK.dataPeriod, '2025–2026');
  assert.equal(CAPTION_RESEARCH_PLAYBOOK.retrievedDate, '2026-12-20');
  assert.equal(CAPTION_RESEARCH_PLAYBOOK.frameworks.length, 8);
  assert.deepEqual(
    CAPTION_RESEARCH_PLAYBOOK.frameworks.map((f) => f.id),
    ['AIDA', 'PAS', 'PASS', 'STORYTELLING', 'BAB', 'FAB', 'HVC', 'OBJECTION_QA']
  );
  assert.deepEqual(
    Object.keys(CAPTION_RESEARCH_PLAYBOOK.platforms),
    ['tiktok', 'facebook_reels', 'instagram_reels', 'shopee_video', 'youtube_shorts']
  );
  assert.equal(CAPTION_RESEARCH_PLAYBOOK.tones.length, 6);
  assert.deepEqual(
    CAPTION_RESEARCH_PLAYBOOK.tones.map((t) => t.id),
    ['spa_calm', 'lab_proof', 'koc_authentic', 'direct_response', 'editorial_luxury', 'pov_relatable']
  );

  const raw = JSON.stringify(CAPTION_RESEARCH_PLAYBOOK);
  assert.doesNotMatch(raw, /Tinh Mơ|Sương Mềm|139\.000|245\.000|Xà Bông/iu);
});

test('lintCaptionForPlatform catches TT 06, S0 blocked tokens, Shopee Zalo/links, TikTok #fyp, FB bait, IG >5 hashtags, YT >100 title', () => {
  const tt06Lint = lintCaptionForPlatform({
    platform: 'tiktok',
    hookLine: 'Giải pháp trị mụn lưng cực nhanh',
    bodyText: 'Dùng hằng ngày sạch thoáng',
    ctaLine: 'Xem giỏ hàng',
    hashtags: ['#Review']
  });
  assert.equal(tt06Lint.pass, false);
  assert.ok(tt06Lint.tt06Violations.includes('trị mụn'));

  const s0Lint = lintCaptionForPlatform({
    platform: 'tiktok',
    hookLine: 'Mẫu đầu tháo rời tiện dụng',
    bodyText: 'Thay thế nhanh chóng',
    ctaLine: 'Xem ngay',
    hashtags: ['#GiaDung']
  });
  assert.equal(s0Lint.pass, false);
  assert.ok(s0Lint.s0BlockedHits.includes('tháo rời'));

  const shopeeZalo = lintCaptionForPlatform({
    platform: 'shopee_video',
    hookLine: 'Nồi inox chính hãng',
    bodyText: 'Cần tư vấn nhắn Zalo 0901234567 nhé',
    ctaLine: 'Bấm giỏ hàng',
    hashtags: ['#ShopeeVideo']
  });
  assert.equal(shopeeZalo.pass, false);
  assert.ok(shopeeZalo.platformErrors.some((e) => /zalo/i.test(e)));

  const tiktokFyp = lintCaptionForPlatform({
    platform: 'tiktok',
    hookLine: 'Test độ bền đáy nồi 3 lớp',
    bodyText: 'Giữ nhiệt đều khi nấu',
    ctaLine: 'Xem giỏ góc trái',
    hashtags: ['#fyp', '#NoiInox']
  });
  assert.equal(tiktokFyp.pass, true);
  assert.ok(tiktokFyp.platformWarnings.some((w) => /#fyp/i.test(w)));

  const fbBait = lintCaptionForPlatform({
    platform: 'facebook_reels',
    hookLine: 'Chia sẻ kinh nghiệm chọn nồi',
    bodyText: 'Ai thích mẫu này tag 3 bạn nhận quà ngay',
    ctaLine: 'Lưu bài viết',
    hashtags: ['#BepNha']
  });
  assert.equal(fbBait.pass, false);
  assert.ok(fbBait.platformErrors.some((e) => /engagement-bait/i.test(e)));

  const igTooManyTags = lintCaptionForPlatform({
    platform: 'instagram_reels',
    hookLine: 'Không gian bếp gọn gàng mỗi sáng',
    bodyText: 'Chất liệu inox 304 sáng bóng',
    ctaLine: 'Lưu lại để tham khảo',
    hashtags: ['#a', '#b', '#c', '#d', '#e', '#f']
  });
  assert.equal(igTooManyTags.pass, false);
  assert.ok(igTooManyTags.platformErrors.some((e) => /5 hashtag/i.test(e)));

  const ytLongTitle = lintCaptionForPlatform({
    platform: 'youtube_shorts',
    title: 'A'.repeat(105),
    hookLine: 'Test nồi inox 304',
    bodyText: 'Đo nhiệt thực tế trên bếp từ',
    ctaLine: 'Đăng ký kênh',
    hashtags: ['#Shorts', '#Kitchen']
  });
  assert.equal(ytLongTitle.pass, false);
  assert.ok(ytLongTitle.platformErrors.some((e) => /100 ký tự/i.test(e)));
});

test('generateMultiPlatformCaptions on neutral product produces 5 distinct lint-passing captions with zero Tinh Mơ leakage', () => {
  const neutralProduct = {
    brandName: 'KitchPure',
    skuName: 'Nồi Inox 304 Chống Dính',
    skuCode: 'KP-304',
    category: 'gia dụng bếp',
    retailPriceVnd: 499000,
    comparePriceVnd: 690000,
    keySpecs: ['Đáy từ 5 lớp Inox 304 truyền nhiệt đều', 'Tay cầm đinh tán chống nóng chắc tay'],
    corePain: 'nồi mỏng dễ cháy đáy và bong lớp phủ sau vài tháng',
    proofPoints: ['Kiểm tra đun sôi đồng đều không bám khét thực phẩm'],
    routineNote: 'Làm nóng lửa vừa 30 giây trước khi nấu hằng ngày',
    careNote: 'Để nguội rồi rửa bằng miếng bọt biển mềm và lau khô',
    packagingNote: 'Hộp KitchPure KP-304 chính hãng kèm phiếu bảo hành'
  };

  const generated = generateMultiPlatformCaptions({
    projectId: 'proj_inox_304',
    productContext: neutralProduct,
    frameworkId: 'PASS',
    toneMood: 'lab_proof'
  });

  assert.equal(generated.length, 5);
  const fullTexts = new Set();
  for (const item of generated) {
    assert.equal(item.platformLint.pass, true, `Generated caption for ${item.platform} failed lint: ${JSON.stringify(item.platformLint)}`);
    assert.equal(item.fullCaption, formatFullCaption(item));
    assert.match(item.fullCaption, /Nồi Inox 304 Chống Dính/);
    assert.doesNotMatch(item.fullCaption, /Tinh Mơ|Sương Mềm|139\.000|245\.000|Xà Bông/iu);
    fullTexts.add(item.fullCaption);
  }
  assert.equal(fullTexts.size, 5, 'Each platform caption must be distinct');
  const yt = generated.find((x) => x.platform === 'youtube_shorts');
  assert.ok(yt.title && yt.title.length <= 65);
  assert.ok(yt.hashtags.includes('#Shorts'));
});

test('Worker + MCP #38 chl_caption_studio enforce lint gates, non-self-approval, metrics isolation, taste backfill, rollback & JSONL export', async () => {
  assert.equal(TOOLS.length, 41, 'Expected TOOLS.length === 41');

  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0002_production.sql'), 'utf8'));
  db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0018_brand_performance_plans.sql'), 'utf8'));
  db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0022_edited_video_deliverables.sql'), 'utf8'));
  db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0027_social_caption_library.sql'), 'utf8'));

  db.prepare(
    'INSERT INTO production_projects (id, name, product, market, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run('proj_cap_test', 'KitchPure', 'Nồi Inox 304 Chống Dính', 'VN', 1700000000, 1700000000);
  db.prepare(
    `INSERT INTO brand_rnd_handoffs
      (id, project_id, brand_name, sku_code, sku_name, payload_json, computed_plan_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    'rnd_kp_1',
    'proj_cap_test',
    'KitchPure',
    'KP-304',
    'Nồi Inox 304 Chống Dính',
    JSON.stringify({ retail_price_vnd: 499000, core_pain: 'nồi mỏng nhanh cháy đáy' }),
    JSON.stringify({ retailPriceVnd: 499000 }),
    1700000000,
    1700000000
  );

  const TEST_TOKEN = 'evg-caption-studio-test-token-0123456789abcdef';
  const env = {
    AUTH_DB: { prepare: (sql) => new Statement(db, sql) },
    EVG_TOKEN: TEST_TOKEN,
    ASSETS: { async fetch(req) { return new Response(`asset:${new URL(req.url).pathname}`, { status: 200 }); } }
  };

  // Auth guards
  assert.equal((await worker.fetch(new Request('https://studio.example/api/captions?projectId=proj_cap_test'), env)).status, 401);
  assert.equal((await worker.fetch(new Request('https://studio.example/api/integrations/mcp/captions?projectId=proj_cap_test'), env)).status, 401);
  assert.equal((await worker.fetch(new Request('https://studio.example/caption-studio-ui.js'), env)).status, 401);

  const mcpDeps = {
    env: { EVG_TOKEN: TEST_TOKEN, HOOKLAB_BASE_URL: 'https://studio.example' },
    fetchImpl: (url, init) => worker.fetch(new Request(url, init), env)
  };

  // 1. Save batch via MCP #38 (including one bad Shopee caption rejected when publishStatus='ready_to_post')
  const badBatchRpc = await handleJsonRpc({
    id: 1,
    method: 'tools/call',
    params: {
      name: 'chl_caption_studio',
      arguments: {
        action: 'save',
        project_id: 'proj_cap_test',
        captions: [{
          platform: 'shopee_video',
          frameworkId: 'PAS',
          toneMood: 'direct_response',
          hookLine: 'Nồi Inox 304 chính hãng',
          bodyText: 'Nhắn Zalo 0909 để nhận giá tốt',
          ctaLine: 'Bấm giỏ hàng',
          hashtags: ['#KitchPure'],
          publishStatus: 'ready_to_post',
          authoredBy: 'copywriter-a'
        }]
      }
    }
  }, mcpDeps);
  assert.equal(badBatchRpc.result.isError, true, 'Dirty Shopee caption must fail 422 when saving as ready_to_post');
  assert.match(badBatchRpc.result.content[0].text, /422/);

  // Save clean batch of 2 captions authored by 'copywriter-a'
  const saveBatchRpc = await handleJsonRpc({
    id: 2,
    method: 'tools/call',
    params: {
      name: 'chl_caption_studio',
      arguments: {
        action: 'save',
        project_id: 'proj_cap_test',
        captions: [
          {
            idempotencyKey: 'cap_tt_1',
            platform: 'tiktok',
            frameworkId: 'HVC',
            toneMood: 'lab_proof',
            hookLine: 'Đáy 5 lớp Inox 304 giữ nhiệt đều không khét',
            bodyText: 'Thử nghiệm chiên áp chảo thực tế cho thấy mặt chảo phân bổ nhiệt đồng đều.',
            ctaLine: 'Xem thông số chi tiết ở giỏ hàng góc trái.',
            hashtags: ['#KitchPure', '#NoiInox304', '#ReviewThat'],
            authoredBy: 'copywriter-a'
          },
          {
            idempotencyKey: 'cap_yt_1',
            platform: 'youtube_shorts',
            frameworkId: 'FAB',
            toneMood: 'lab_proof',
            title: 'Test Nồi Inox 304 KitchPure Đáy 5 Lớp Trên Bếp Từ',
            hookLine: 'Kiểm chứng truyền nhiệt đáy từ 5 lớp Inox 304.',
            bodyText: 'Đo nhiệt bề mặt trực tiếp giúp dễ quan sát khả năng giữ nhiệt ổn định.',
            ctaLine: 'Đăng ký kênh để xem thêm bài test vật liệu.',
            hashtags: ['#Shorts', '#KitchPure', '#NoiInox304'],
            authoredBy: 'copywriter-a'
          }
        ]
      }
    }
  }, mcpDeps);
  assert.equal(saveBatchRpc.result.isError, undefined, saveBatchRpc.result.content?.[0]?.text);
  const savedBatch = JSON.parse(saveBatchRpc.result.content[0].text);
  assert.equal(savedBatch.savedCount, 2);
  const capId1 = savedBatch.captions[0].id;
  const capId2 = savedBatch.captions[1].id;

  // 2. Self-approval MUST be blocked (422 self_approval_forbidden)
  const selfApproveRpc = await handleJsonRpc({
    id: 3,
    method: 'tools/call',
    params: {
      name: 'chl_caption_studio',
      arguments: {
        action: 'approve',
        project_id: 'proj_cap_test',
        caption_id: capId1,
        qa_status: 'golden_verified',
        publish_status: 'ready_to_post',
        approved_by: 'copywriter-a'
      }
    }
  }, mcpDeps);
  assert.equal(selfApproveRpc.result.isError, true);
  assert.match(selfApproveRpc.result.content[0].text, /422/);

  // Cross-approval succeeds
  const crossApproveRpc = await handleJsonRpc({
    id: 4,
    method: 'tools/call',
    params: {
      name: 'chl_caption_studio',
      arguments: {
        action: 'approve',
        project_id: 'proj_cap_test',
        caption_id: capId1,
        qa_status: 'golden_verified',
        publish_status: 'ready_to_post',
        approved_by: 'cd-reviewer',
        finetune_notes: 'Hook ngắn 46 ký tự rõ thông số S0'
      }
    }
  }, mcpDeps);
  assert.equal(crossApproveRpc.result.isError, undefined, crossApproveRpc.result.content?.[0]?.text);
  const approvedCap = JSON.parse(crossApproveRpc.result.content[0].text).caption;
  assert.equal(approvedCap.qaStatus, 'golden_verified');
  assert.equal(approvedCap.publishStatus, 'ready_to_post');
  assert.equal(approvedCap.approvedBy, 'cd-reviewer');

  // 3. Log observed metrics into isolated caption_observed_metrics table
  const metricRpc = await handleJsonRpc({
    id: 5,
    method: 'tools/call',
    params: {
      name: 'chl_caption_studio',
      arguments: {
        action: 'log_metrics',
        project_id: 'proj_cap_test',
        caption_id: capId1,
        views: 42500,
        ctr_pct: 4.8,
        saves: 620,
        comments: 45,
        shares: 88,
        orders: 31,
        source_origin: 'tiktok_analytics',
        note: '7-day observed organic + Spark',
        recorded_by: 'perf-analyst'
      }
    }
  }, mcpDeps);
  assert.equal(metricRpc.result.isError, undefined, metricRpc.result.content?.[0]?.text);
  const metricOut = JSON.parse(metricRpc.result.content[0].text).metric;
  assert.equal(metricOut.views, 42500);
  assert.equal(metricOut.orders, 31);

  // Verify metrics live in separate table & list joins them
  const rawMetricRow = db.prepare('SELECT * FROM caption_observed_metrics WHERE caption_id = ?').get(capId1);
  assert.equal(rawMetricRow.orders, 31);

  // 4. Propose taste rule v1 -> self-activation blocked (422) -> cross-activation succeeds
  const propose1Rpc = await handleJsonRpc({
    id: 6,
    method: 'tools/call',
    params: {
      name: 'chl_caption_studio',
      arguments: {
        action: 'propose_rule',
        project_id: 'proj_cap_test',
        sku_code: 'KP-304',
        proposed_by: 'backfill-agent-1'
      }
    }
  }, mcpDeps);
  assert.equal(propose1Rpc.result.isError, undefined, propose1Rpc.result.content?.[0]?.text);
  const rule1 = JSON.parse(propose1Rpc.result.content[0].text).rule;
  assert.equal(rule1.status, 'proposed');
  assert.equal(rule1.ruleDelta.rulebookType, 'scoped_few_shot_taste_memory');
  assert.equal(rule1.evalSummary.totalOrders, 31);

  const selfActivateRpc = await handleJsonRpc({
    id: 7,
    method: 'tools/call',
    params: {
      name: 'chl_caption_studio',
      arguments: {
        action: 'activate_rule',
        project_id: 'proj_cap_test',
        version_id: rule1.versionId,
        approved_by: 'backfill-agent-1'
      }
    }
  }, mcpDeps);
  assert.equal(selfActivateRpc.result.isError, true);
  assert.match(selfActivateRpc.result.content[0].text, /422/);

  const activate1Rpc = await handleJsonRpc({
    id: 8,
    method: 'tools/call',
    params: {
      name: 'chl_caption_studio',
      arguments: {
        action: 'activate_rule',
        project_id: 'proj_cap_test',
        version_id: rule1.versionId,
        approved_by: 'cd-reviewer'
      }
    }
  }, mcpDeps);
  assert.equal(activate1Rpc.result.isError, undefined, activate1Rpc.result.content?.[0]?.text);
  assert.equal(JSON.parse(activate1Rpc.result.content[0].text).rule.status, 'active');

  // Propose + activate v2, then rollback to v1
  const propose2Rpc = await handleJsonRpc({
    id: 9,
    method: 'tools/call',
    params: {
      name: 'chl_caption_studio',
      arguments: {
        action: 'propose_rule',
        project_id: 'proj_cap_test',
        sku_code: 'KP-304',
        proposed_by: 'backfill-agent-2'
      }
    }
  }, mcpDeps);
  const rule2 = JSON.parse(propose2Rpc.result.content[0].text).rule;
  assert.equal(rule2.parentVersionId, rule1.versionId);

  const activate2Rpc = await handleJsonRpc({
    id: 10,
    method: 'tools/call',
    params: {
      name: 'chl_caption_studio',
      arguments: {
        action: 'activate_rule',
        project_id: 'proj_cap_test',
        version_id: rule2.versionId,
        approved_by: 'cd-reviewer'
      }
    }
  }, mcpDeps);
  assert.equal(JSON.parse(activate2Rpc.result.content[0].text).rule.status, 'active');

  const rollbackRpc = await handleJsonRpc({
    id: 11,
    method: 'tools/call',
    params: {
      name: 'chl_caption_studio',
      arguments: {
        action: 'rollback_rule',
        project_id: 'proj_cap_test',
        version_id: rule2.versionId
      }
    }
  }, mcpDeps);
  assert.equal(rollbackRpc.result.isError, undefined, rollbackRpc.result.content?.[0]?.text);
  const rollbackOut = JSON.parse(rollbackRpc.result.content[0].text);
  assert.equal(rollbackOut.rolledBackRule.status, 'rolled_back');
  assert.equal(rollbackOut.restoredRule.versionId, rule1.versionId);
  assert.equal(rollbackOut.restoredRule.status, 'active');

  // 5. Generate with active taste rule applied
  const genRpc = await handleJsonRpc({
    id: 12,
    method: 'tools/call',
    params: {
      name: 'chl_caption_studio',
      arguments: {
        action: 'generate',
        project_id: 'proj_cap_test',
        framework_id: 'AIDA',
        tone_mood: 'direct_response',
        platforms: ['tiktok', 'shopee_video']
      }
    }
  }, mcpDeps);
  assert.equal(genRpc.result.isError, undefined, genRpc.result.content?.[0]?.text);
  const genOut = JSON.parse(genRpc.result.content[0].text);
  assert.equal(genOut.generatedCount, 2);
  assert.equal(genOut.appliedTasteRuleVersion, rule1.versionId);

  // 6. Export NDJSON / JSONL
  const exportRpc = await handleJsonRpc({
    id: 13,
    method: 'tools/call',
    params: {
      name: 'chl_caption_studio',
      arguments: {
        action: 'export_finetune',
        project_id: 'proj_cap_test',
        format: 'jsonl'
      }
    }
  }, mcpDeps);
  assert.equal(exportRpc.result.isError, undefined, exportRpc.result.content?.[0]?.text);
  const exportOut = JSON.parse(exportRpc.result.content[0].text);
  assert.equal(exportOut.count, 1);
  const parsedLine = JSON.parse(exportOut.jsonl.split('\n')[0]);
  assert.equal(parsedLine.metadata.captionId, capId1);
  assert.equal(parsedLine.observedMetrics.orders, 31);
  assert.equal(parsedLine.activeTasteRuleVersion, rule1.versionId);
  assert.ok(!parsedLine.goldenOutput.fullCaption.includes('Sương Mềm'));
  assert.ok(capId2);

  // Direct helper sanity check
  const directProposal = distillTasteRuleProposal({ captions: [approvedCap], observedMetricsByCaption: { [capId1]: metricOut } });
  assert.equal(directProposal.evalSummary.totalOrders, 31);
  const directJsonl = buildFinetuneJsonl([approvedCap], [rule1], { [capId1]: metricOut });
  assert.equal(directJsonl.split('\n').length, 1);
});
