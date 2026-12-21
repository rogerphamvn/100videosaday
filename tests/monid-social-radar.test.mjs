import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

import {
  MONID_SUPPORTED_PLATFORMS,
  crawlMultiPlatformViaMonid,
  evaluateFreshViralGate,
  extractClipMediaUrls,
  monidWhoami,
  normalizeMonidItemsToClips,
  parsePublishedAtSeconds
} from '../integrations/monid-social-radar.mjs';
import {
  credentialMetadata,
  saveCredential,
  withProviderCredentials
} from '../cloudflare/provider-credentials.mjs';
import { handleProductViralRadar, isAllowedSocialMediaUrl } from '../cloudflare/product-viral-and-variants-api.mjs';
import { TOOLS, handleToolCall } from '../mcp/creative-hook-lab-mcp.mjs';

function makeSqliteD1(db) {
  class Statement {
    constructor(sql, values = []) {
      this.sql = sql;
      this.values = values;
    }
    bind(...values) {
      return new Statement(this.sql, values);
    }
    async first() {
      return db.prepare(this.sql).get(...this.values) || null;
    }
    async all() {
      return { results: db.prepare(this.sql).all(...this.values) };
    }
    async run() {
      const r = db.prepare(this.sql).run(...this.values);
      return { success: true, meta: { changes: Number(r.changes) } };
    }
  }
  return {
    prepare: (sql) => new Statement(sql),
    async batch(stmts) {
      const out = [];
      for (const s of stmts) out.push(await s.run());
      return out;
    }
  };
}

test('parsePublishedAtSeconds parses Unix s/ms, ISO dates, and EN/VN relative timestamps accurately', () => {
  const nowSec = 1_760_000_000;
  assert.equal(parsePublishedAtSeconds(1_759_000_000, nowSec), 1_759_000_000);
  assert.equal(parsePublishedAtSeconds(1_759_000_000_000, nowSec), 1_759_000_000);
  assert.equal(parsePublishedAtSeconds('2025-10-01T00:00:00Z', nowSec), Math.floor(Date.parse('2025-10-01T00:00:00Z') / 1000));
  assert.equal(parsePublishedAtSeconds('5 days ago', nowSec), nowSec - 5 * 86400);
  assert.equal(parsePublishedAtSeconds('8 months ago', nowSec), nowSec - 8 * 30 * 86400);
  assert.equal(parsePublishedAtSeconds('12 ngày trước', nowSec), nowSec - 12 * 86400);
  assert.equal(parsePublishedAtSeconds('2 năm trước', nowSec), nowSec - 2 * 365 * 86400);
  assert.equal(parsePublishedAtSeconds('', nowSec), null);
});

test('evaluateFreshViralGate enforces Freshness Gate, Viral Engagement Gate, and zero-fabrication guard', () => {
  const nowSec = 1_760_000_000;

  // 1. Rejects outdated clip even if views are massive
  const outdated = evaluateFreshViralGate({
    platform: 'tiktok_vn',
    views: 2_500_000,
    likes: 120_000,
    comments: 4_000,
    shares: 12_000,
    publishedAt: nowSec - 200 * 86400
  }, { nowSec, maxAgeDays: 90, minViews: 50_000, minLikes: 2_000 });
  assert.equal(outdated.viralPass, false);
  assert.equal(outdated.freshPass, false);
  assert.equal(outdated.viralTier, 'rejected_outdated');
  assert.equal(outdated.ageDays, 200);

  // 2. Rejects low-engagement fresh clip
  const lowEng = evaluateFreshViralGate({
    platform: 'instagram_reels',
    views: 3_200,
    likes: 85,
    comments: 4,
    shares: 1,
    publishedAt: nowSec - 6 * 86400
  }, { nowSec, maxAgeDays: 90, minViews: 50_000, minLikes: 2_000 });
  assert.equal(lowEng.viralPass, false);
  assert.equal(lowEng.freshPass, true);
  assert.equal(lowEng.viralTier, 'rejected_low_engagement');

  // 3. Rejects unverified 0-metric clip
  const unverified = evaluateFreshViralGate({
    platform: 'douyin',
    views: 0,
    likes: 0,
    comments: 0,
    shares: 0,
    publishedAt: nowSec - 5 * 86400
  }, { nowSec, maxAgeDays: 90 });
  assert.equal(unverified.viralPass, false);
  assert.equal(unverified.viralTier, 'unverified_metrics');

  // 4. Passes fresh mega-viral clip with real ER% and high velocity
  const mega = evaluateFreshViralGate({
    platform: 'douyin',
    views: 680_000,
    likes: 34_000,
    comments: 1_800,
    shares: 5_200,
    publishedAt: nowSec - 10 * 86400
  }, { nowSec, maxAgeDays: 90, minViews: 50_000, minLikes: 2_000 });
  assert.equal(mega.viralPass, true);
  assert.equal(mega.freshPass, true);
  assert.equal(mega.viralTier, 'mega_viral');
  assert.equal(mega.ageDays, 10);
  assert.ok(mega.engagementRate > 9);
  assert.ok(mega.velocityScore >= 75);

  // 5. Threads uses likes-first gate (views not publicly exposed)
  const threadsPass = evaluateFreshViralGate({
    platform: 'threads',
    views: 0,
    likes: 4_200,
    comments: 310,
    shares: 480,
    publishedAt: nowSec - 4 * 86400
  }, { nowSec, maxAgeDays: 90, minViews: 50_000, minLikes: 2_000 });
  assert.equal(threadsPass.viralPass, true);
  assert.equal(threadsPass.viralTier, 'high_viral');
});

test('crawlMultiPlatformViaMonid handles sync 200, async 202 polling, /v1/discover failover, 6 platforms & budget cap', async () => {
  const nowSec = Math.floor(Date.now() / 1000);
  const recentTs = nowSec - 12 * 86400;
  const oldTs = nowSec - 240 * 86400;
  let pollCounter = 0;

  const mockFetch = async (url, init = {}) => {
    const u = String(url);
    const body = init.body ? JSON.parse(init.body) : {};
    if (!u.startsWith('https://sfs.monid.ai/')) {
      assert.equal(init.headers?.Authorization, 'Bearer monid_live_test_key_1234567890');
    }

    if (u.endsWith('/v1/auth/whoami')) {
      return new Response(JSON.stringify({ email: 'owner@test.local', workspace: { name: 'Lab' } }), { status: 200 });
    }

    if (u.endsWith('/v1/runs/run_dy_async_1')) {
      pollCounter += 1;
      return new Response(JSON.stringify({
        runId: 'run_dy_async_1',
        status: pollCounter >= 2 ? 'COMPLETED' : 'RUNNING',
        price: { amount: { value: 0.000556 } },
        output: {
          aweme_list: [
            {
              aweme_id: '74999111222',
              desc: '实测陶瓷咖啡滤杯 V60 冲煮对比',
              author: { unique_id: 'coffee_lab_cn' },
              statistics: { play_count: 540_000, digg_count: 28_000, comment_count: 1200, share_count: 3400 },
              create_time: recentTs,
              duration: 24000
            },
            {
              aweme_id: '74999111999',
              desc: 'Old clip from last year',
              author: { unique_id: 'old_creator' },
              statistics: { play_count: 900_000, digg_count: 50_000 },
              create_time: oldTs,
              duration: 18000
            }
          ]
        }
      }), { status: 200 });
    }

    if (u.endsWith('/v1/discover')) {
      return new Response(JSON.stringify({
        results: [
          { provider: 'fallback_fb', endpoint: '/fb/reels_search', price: { amount: { value: 0.001 } } }
        ]
      }), { status: 200 });
    }

    if (u.endsWith('/v1/inspect')) {
      return new Response(JSON.stringify({
        inputSchema: { properties: { query: { type: 'string' }, limit: { type: 'integer' } } }
      }), { status: 200 });
    }

    if (u.endsWith('/v1/run')) {
      if (body.provider === 'sft' && body.endpoint === '/free/tiktok/search') {
        assert.ok(body.input?.body?.query, 'sft/free/tiktok/search must pass input.body.query');
        return new Response(JSON.stringify({
          price: { amount: { value: 0 } },
          output: {
            items: [
              {
                id: '75000123456',
                desc: 'Review phễu pha cà phê gốm V60 chiết xuất mịn',
                author: { uniqueId: 'barista_vn' },
                stats: { playCount: 320_000, diggCount: 18_500, commentCount: 640, shareCount: 1_900 },
                createTime: recentTs,
                duration: 28
              },
              {
                id: '75000123499',
                desc: 'Low engagement clip',
                author: { uniqueId: 'small_acc' },
                stats: { playCount: 1_100, diggCount: 22 },
                createTime: recentTs,
                duration: 15
              }
            ]
          }
        }), { status: 200 });
      }
      if (body.provider === 'everyinfra' && body.endpoint === '/douyin/search') {
        assert.ok(body.input?.body?.keyword, 'everyinfra/douyin/search must pass input.body.keyword');
        assert.equal(body.input?.body?.publish_time, 'half_year');
        return new Response(JSON.stringify({ runId: 'run_dy_async_1', status: 'RUNNING' }), { status: 202 });
      }
      if (body.provider === 'scrapecreators' && body.endpoint === '/instagram/search-reels') {
        assert.ok(body.input?.queryParams?.query, 'scrapecreators/instagram/search-reels must pass input.queryParams.query');
        return new Response(JSON.stringify({
          price: { amount: { value: 0.00188 } },
          output: {
            reels: [
              {
                shortcode: 'DRfreshReel01',
                caption: 'V60 ceramic dripper bloom ASMR pour-over',
                owner: { username: 'brew_aesthetic' },
                videoPlayCount: 260_000,
                likesCount: 14_200,
                commentsCount: 410,
                taken_at: recentTs,
                duration: 22
              }
            ]
          }
        }), { status: 200 });
      }
      if (body.provider === 'scrapecreators' && body.endpoint === '/facebook/search-videos') {
        return new Response(JSON.stringify({ error: 'temporarily_degraded' }), { status: 503 });
      }
      if (body.provider === 'everyinfra' && body.endpoint === '/facebook/search') {
        return new Response(JSON.stringify({ error: 'no_results' }), { status: 404 });
      }
      if (body.provider === 'fallback_fb' && body.endpoint === '/fb/reels_search') {
        return new Response(JSON.stringify({
          price: { amount: { value: 0.001 } },
          output: {
            posts: [
              {
                id: '998877665544',
                url: 'https://www.facebook.com/reel/998877665544/',
                message: 'Hướng dẫn pha cà phê V60 tại nhà thơm ngất',
                authorName: 'GocCaPheVN',
                views: 195_000,
                likes: 8_400,
                comments: 520,
                shares: 1_100,
                publishedAt: recentTs,
                duration: 34
              }
            ]
          }
        }), { status: 200 });
      }
      if (body.provider === 'litescrape' && body.endpoint === '/youtube/search') {
        assert.equal(body.input?.queryParams?.type, 'shorts');
        return new Response(JSON.stringify({
          price: { amount: { value: 0.00015 } },
          output: {
            shorts_results: [
              {
                videoId: 'ytShortV60AA',
                title: 'Ceramic V60 Pour-Over Technique #shorts',
                channelTitle: 'CoffeeScience',
                viewCount: '410K',
                likeCount: '21.5K',
                commentCount: 512,
                publishedTimeText: '14 days ago',
                lengthSeconds: 32
              }
            ]
          }
        }), { status: 200 });
      }
      if (body.provider === 'scrapecreators' && body.endpoint === '/threads/search') {
        assert.ok(body.input?.queryParams?.query, 'scrapecreators/threads/search must pass input.queryParams.query');
        return new Response(JSON.stringify({
          price: { amount: { value: 0.00188 } },
          output: {
            data: {
              download_link: 'https://sfs.monid.ai/mock_threads_payload.json'
            }
          }
        }), { status: 200 });
      }
    }

    if (u === 'https://sfs.monid.ai/mock_threads_payload.json') {
      return new Response(JSON.stringify({
        threads: [
          {
            code: 'C9ThreadsHot1',
            text: 'V60 ceramic dripper changed my morning ritual',
            username: 'espresso_daily',
            like_count: 4_800,
            reply_count: 290,
            repost_count: 610,
            taken_at: recentTs
          }
        ]
      }), { status: 200 });
    }

    return new Response(JSON.stringify({ error: 'unexpected_mock_route', url: u, body }), { status: 500 });
  };

  const who = await monidWhoami('monid_live_test_key_1234567890', { fetchImpl: mockFetch });
  assert.equal(who.ok, true);
  assert.equal(who.identity.email, 'owner@test.local');

  const res = await crawlMultiPlatformViaMonid({
    apiKey: 'monid_live_test_key_1234567890',
    product: { name: 'Phễu Pha Cà Phê Gốm V60', englishName: 'ceramic v60 dripper', chineseKeyword: '陶瓷咖啡滤杯' },
    platforms: [...MONID_SUPPORTED_PLATFORMS],
    maxAgeDays: 90,
    minViews: 50_000,
    minLikes: 2_000,
    maxBudgetUsd: 0.25,
    fetchImpl: mockFetch,
    pollDelayMs: 0
  });

  assert.equal(res.ok, true);
  assert.equal(res.totalScanned, 8);
  assert.equal(res.totalPassed, 6, 'All 6 platforms should yield 1 fresh high/mega viral clip each');
  assert.equal(res.totalRejectedOutdated, 1, '240-day-old Douyin clip must be rejected as outdated');
  assert.equal(res.totalRejectedLowEngagement, 1, '1100-view TikTok clip must be rejected as low engagement');
  assert.equal(pollCounter, 2, 'Async HTTP 202 Douyin run must poll /v1/runs/:id until COMPLETED');
  assert.equal(res.byPlatform.facebook_reels.endpoint, 'fallback_fb/fb/reels_search', 'FB Reels must failover cleanly via /v1/discover + /v1/inspect');
  assert.equal(res.byPlatform.tiktok_vn.costUsd, 0, 'sft/free/tiktok/search must cost $0');
  assert.ok(res.totalCostUsd > 0 && res.totalCostUsd < 0.01);

  const coveredPlatforms = new Set(res.clips.map((c) => c.platform));
  for (const p of MONID_SUPPORTED_PLATFORMS) {
    assert.ok(coveredPlatforms.has(p), `Missing platform ${p} in normalized passed clips`);
  }
});

test('normalizeMonidItemsToClips parses real SFT, EveryInfra Douyin, TikHub business_data & ScrapeCreators FB payloads', () => {
  const nowSec = Math.floor(Date.parse('2026-12-20T12:00:00Z') / 1000);

  // 1. SFT TikTok & YouTube (postedAt, durationSeconds, author.handle, channel.handle)
  const ytOld = normalizeMonidItemsToClips({
    videos: [{
      id: '1YnVb9Ie-r0',
      url: 'https://www.youtube.com/watch?v=1YnVb9Ie-r0',
      title: 'Old dry brushing video',
      channel: { name: 'PT Channel', handle: 'PTChannel' },
      views: 3_500_000,
      likes: 104_000,
      comments: 1400,
      durationSeconds: 609,
      postedAt: '2020-10-06T14:00:00.000Z'
    }]
  }, 'youtube_shorts');
  assert.equal(ytOld.length, 1);
  assert.equal(ytOld[0].creator_handle, '@PTChannel');
  const ytGate = evaluateFreshViralGate(ytOld[0], { nowSec, maxAgeDays: 90 });
  assert.equal(ytGate.viralPass, false, '2020 SFT YouTube video must be rejected as outdated via postedAt');
  assert.equal(ytGate.viralTier, 'rejected_outdated');

  // 2. EveryInfra Douyin (posted_at, duration_sec, like_count, share_count, cover_image_url)
  const dy = normalizeMonidItemsToClips({
    results: [{
      id: '7703893325968354971',
      url: 'https://www.douyin.com/video/7703893325968354971',
      text: '长柄搓背刷实测',
      author_name: '洗浴好物',
      like_count: 14248,
      comment_count: 510,
      share_count: 13593,
      duration_sec: 23,
      posted_at: '2026-11-03T10:40:43+00:00',
      cover_image_url: 'https://p5.douyinpic.com/thumb.jpg'
    }]
  }, 'douyin');
  assert.equal(dy.length, 1);
  assert.equal(dy[0].duration_s, 23);
  assert.equal(dy[0].likes, 14248);
  const dyGate = evaluateFreshViralGate(dy[0], { nowSec, maxAgeDays: 90, minViews: 50_000, minLikes: 2_000 });
  assert.equal(dyGate.viralPass, true);
  assert.equal(dyGate.ageDays, 47);

  // 3. TikHub Douyin business_data[0].data.aweme_info
  const th = normalizeMonidItemsToClips({
    business_data: [{
      type: 1,
      data: {
        aweme_info: {
          aweme_id: '7713027009764648689',
          desc: '浴室好物分享',
          create_time: nowSec - 15 * 86400,
          author: { nickname: '特特子' },
          statistics: { digg_count: 8500, comment_count: 200, share_count: 900 }
        }
      }
    }]
  }, 'douyin');
  assert.equal(th.length, 1);
  assert.equal(th[0].likes, 8500);

  // 4. ScrapeCreators Facebook relative_time_text ("Sep 24 · 125K views" and "Mar 7, 2025 · 12 views") + duration_text
  const fb = normalizeMonidItemsToClips({
    videos: [
      {
        id: '2304537273623467',
        url: 'https://www.facebook.com/reel/2304537273623467/',
        title: 'Bàn chải tắm cán dài',
        author: { name: 'Welcome Home' },
        relative_time_text: 'Nov 24 · 125K views',
        duration_text: '0:32'
      },
      {
        id: '2094262847756214',
        url: 'https://www.facebook.com/reel/2094262847756214/',
        title: 'Clip cũ 2025',
        relative_time_text: 'Mar 7, 2025 · 12 views',
        duration_text: '0:20'
      }
    ]
  }, 'facebook_reels');
  assert.equal(fb.length, 2);
  assert.equal(fb[0].views, 125_000);
  assert.equal(fb[0].duration_s, 32);
  const fbFreshGate = evaluateFreshViralGate(fb[0], { nowSec, maxAgeDays: 90, minViews: 50_000, minLikes: 2_000 });
  assert.equal(fbFreshGate.viralPass, true);
  assert.equal(fbFreshGate.ageDays, 26);
  const fbOldGate = evaluateFreshViralGate(fb[1], { nowSec, maxAgeDays: 90, minViews: 50_000, minLikes: 2_000 });
  assert.equal(fbOldGate.viralPass, false);
  assert.equal(fbOldGate.viralTier, 'rejected_outdated');
});

test('Migration 0030 preserves existing AES-GCM Vault rows, enables provider=monid, and Worker API + MCP #39 persist real fresh metrics', async () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(`CREATE TABLE production_projects (id TEXT PRIMARY KEY, name TEXT NOT NULL);`);
  db.prepare(`INSERT INTO production_projects (id, name) VALUES (?, ?)`).run('proj_v60_test', 'Phễu Pha Cà Phê Gốm V60');
  for (const mig of ['0006_provider_credentials.sql', '0029_product_viral_radar_and_clone_variants.sql', '0030_monid_social_radar.sql']) {
    db.exec(readFileSync(new URL(`../cloudflare/migrations/${mig}`, import.meta.url), 'utf8'));
  }

  const baseEnv = {
    AUTH_DB: makeSqliteD1(db),
    PROVIDER_VAULT_KEY: 'cd'.repeat(32),
    __monidPollDelayMs: 0
  };

  // Save openrouter first, then monid — verify zero plaintext leakage and full AES-GCM decryption
  await saveCredential(baseEnv, { provider: 'openrouter', apiKey: 'sk-or-test-existing-key-123456' });
  const monidSecret = 'monid_live_vault_secret_abcdef123456';
  const meta = await saveCredential(baseEnv, { provider: 'monid', apiKey: monidSecret });
  assert.equal(meta.providers[0].provider, 'openrouter');
  assert.ok(!JSON.stringify(meta).includes(monidSecret));
  const monidMeta = meta.providers.find((p) => p.provider === 'monid');
  assert.equal(monidMeta?.configured, true);
  assert.equal(monidMeta?.source, 'vault');

  const hydrated = await withProviderCredentials(baseEnv, ['openrouter', 'monid']);
  assert.equal(hydrated.MONID_API_KEY, monidSecret);
  assert.equal(hydrated.OPENROUTER_API_KEY, 'sk-or-test-existing-key-123456');

  const recentTs = Math.floor(Date.now() / 1000) - 7 * 86400;
  const mockMonidFetch = async (url, init = {}) => {
    const u = String(url);
    assert.equal(init.headers?.Authorization, `Bearer ${monidSecret}`);
    if (u.endsWith('/v1/auth/whoami')) {
      return new Response(JSON.stringify({ email: 'studio@test.local', balanceUsd: 4.53 }), { status: 200 });
    }
    if (u.endsWith('/v1/run')) {
      return new Response(JSON.stringify({
        price: { amount: { value: 0.00015 } },
        output: {
          items: [
            {
              id: '75111222333',
              desc: 'Cách pha phễu gốm V60 chuẩn quán trong 30 giây',
              author: { uniqueId: 'v60_vn' },
              stats: { playCount: 420_000, diggCount: 24_000, commentCount: 780, shareCount: 2_600 },
              createTime: recentTs,
              duration: 30
            }
          ]
        }
      }), { status: 200 });
    }
    return new Response('{}', { status: 404 });
  };

  const workerEnv = { ...baseEnv, __monidFetch: mockMonidFetch };

  // 1. GET returns monid.configured = true and 6 platforms
  const getRes = await handleProductViralRadar(
    new Request('https://studio.test/api/angle-radar/product-viral?projectId=proj_v60_test'),
    workerEnv,
    'session_ui',
    '/api/angle-radar/product-viral'
  );
  assert.equal(getRes.status, 200);
  const getJson = await getRes.json();
  assert.equal(getJson.monid.configured, true);
  assert.equal(getJson.monid.source, 'vault');
  assert.equal(Object.keys(getJson.byPlatform).length, 6);

  // 2. POST action=monid_status verifies live identity
  const statusRes = await handleProductViralRadar(
    new Request('https://studio.test/api/angle-radar/product-viral/research', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'monid_status' })
    }),
    workerEnv,
    'mcp_token',
    '/api/integrations/mcp/angle-radar/product-viral/research'
  );
  assert.equal(statusRes.status, 200);
  const statusJson = await statusRes.json();
  assert.equal(statusJson.verified, true);
  assert.equal(statusJson.identity.email, 'studio@test.local');

  // 3. POST action=monid_crawl persists verified clip with freshness + ER% + endpoint into D1
  const crawlRes = await handleProductViralRadar(
    new Request('https://studio.test/api/angle-radar/product-viral/research', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'monid_crawl',
        projectId: 'proj_v60_test',
        platforms: ['tiktok_vn'],
        maxAgeDays: 90,
        minViews: 50_000,
        minLikes: 2_000
      })
    }),
    workerEnv,
    'session_ui',
    '/api/angle-radar/product-viral/research'
  );
  assert.equal(crawlRes.status, 201);
  const crawlJson = await crawlRes.json();
  assert.equal(crawlJson.totalPassed, 1);
  assert.equal(crawlJson.ingestedCount, 1);
  assert.equal(crawlJson.clips.length, 1);
  assert.equal(crawlJson.clips[0].ageDays, 7);
  assert.ok(crawlJson.clips[0].engagementRate > 5);
  assert.equal(crawlJson.clips[0].monidEndpoint, 'sft/free/tiktok/search');
  assert.equal(crawlJson.clips[0].evidenceStatus, 'verified_live_crawl');

  // 4. Verify MCP tool #39 chl_product_viral_radar keeps TOOLS.length === 40 and routes monid_status & monid_crawl
  assert.equal(TOOLS.length, 41);
  const radarTool = TOOLS.find((t) => t.name === 'chl_product_viral_radar');
  assert.ok(radarTool.inputSchema.properties.action.enum.includes('monid_status'));
  assert.ok(radarTool.inputSchema.properties.action.enum.includes('monid_crawl'));
  assert.ok(radarTool.inputSchema.properties.platform.enum.includes('youtube_shorts'));
  assert.ok(radarTool.inputSchema.properties.platform.enum.includes('threads'));

  let forwardedBody = null;
  const mcpOut = await handleToolCall(
    'chl_product_viral_radar',
    {
      action: 'monid_crawl',
      project_id: 'proj_v60_test',
      platforms: ['tiktok_vn', 'douyin', 'youtube_shorts', 'threads'],
      max_age_days: 60,
      min_views: 100_000,
      min_likes: 5_000
    },
    {
      env: { EVG_TOKEN: 'mcp-test-token' },
      fetchImpl: async (_url, opts) => {
        forwardedBody = JSON.parse(opts.body);
        return new Response(JSON.stringify({ ok: true, totalPassed: 4 }), { status: 201 });
      }
    }
  );
  assert.equal(mcpOut.ok, true);
  assert.equal(forwardedBody.action, 'monid_crawl');
  assert.equal(forwardedBody.maxAgeDays, 60);
  assert.equal(forwardedBody.minViews, 100_000);
  assert.equal(forwardedBody.minLikes, 5_000);
  assert.deepEqual(forwardedBody.platforms, ['tiktok_vn', 'douyin', 'youtube_shorts', 'threads']);
});

test('Angle Radar UI wires Monid.ai 6-platform encrypted key box, freshness/viral selectors & crawl button', () => {
  const js = readFileSync(new URL('../prototype-v2/angle-radar.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../prototype-v2/angle-radar.css', import.meta.url), 'utf8');
  for (const marker of [
    'data-ar-monid-box',
    'data-ar-monid-key-input',
    'data-ar-monid-save-key',
    'data-ar-monid-platforms',
    'data-ar-monid-age',
    'data-ar-monid-threshold',
    'data-ar-monid-crawl',
    '/api/provider-credentials',
    'youtube_shorts',
    'threads'
  ]) {
    assert.ok(js.includes(marker), `angle-radar.js must include ${marker}`);
  }
  assert.ok(css.includes('.ar-monid-box'));
  assert.ok(css.includes('.ar-platform-pill.is-yt'));
  assert.ok(css.includes('.ar-platform-pill.is-threads'));
});

test('extractClipMediaUrls & SSRF-hardened same-origin media proxy serve full covers and Range-playable inline videos', async () => {
  const longIgThumb = `https://scontent-lga3-3.cdninstagram.com/v/t51.82787-15/sample.jpg?sig=${'a'.repeat(620)}`;
  const longIgVideo = `https://instagram.fsac1-1.fna.fbcdn.net/o1/v/t2/f2/m86/sample.mp4?sig=${'b'.repeat(240)}`;
  const extracted = extractClipMediaUrls(
    { thumb_url: longIgThumb.slice(0, 500), raw: { display_url: longIgThumb, video_url: longIgVideo } },
    longIgThumb.slice(0, 500)
  );
  assert.equal(extracted.thumbUrl, longIgThumb, 'Must recover full untruncated >500-char signed cover URL from nested raw');
  assert.equal(extracted.videoUrl, longIgVideo, 'Must extract direct playable video URL from nested raw');

  // Host allowlist SSRF guard checks
  assert.equal(isAllowedSocialMediaUrl('https://p5-ex-gddgtc-sign.douyinpic.com/cover.webp'), true);
  assert.equal(isAllowedSocialMediaUrl('https://v3-dymsearch.douyinvod.com/video.mp4'), true);
  assert.equal(isAllowedSocialMediaUrl(longIgThumb), true);
  assert.equal(isAllowedSocialMediaUrl(longIgVideo), true);
  assert.equal(isAllowedSocialMediaUrl('http://p5-ex-gddgtc-sign.douyinpic.com/cover.webp'), false);
  assert.equal(isAllowedSocialMediaUrl('https://169.254.169.254/latest/meta-data/'), false);
  assert.equal(isAllowedSocialMediaUrl('https://evil.example.com/douyinpic.com/fake.jpg'), false);

  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE production_projects (id TEXT PRIMARY KEY, name TEXT NOT NULL);`);
  db.exec(`INSERT INTO production_projects (id, name) VALUES ('proj_media_proxy', 'Neutral Travel Mug');`);
  const d1 = makeSqliteD1(db);

  // Bootstrap table & insert a clip with nested full IG thumb + playable video URL
  const bootstrap = await handleProductViralRadar(
    new Request('https://studio.test/api/angle-radar/product-viral?projectId=proj_media_proxy'),
    { AUTH_DB: d1 },
    'session_ui',
    '/api/angle-radar/product-viral'
  );
  assert.equal(bootstrap.status, 200);
  const nowSec = Math.floor(Date.now() / 1000);
  db.prepare(`INSERT INTO product_viral_clips
    (id, project_id, platform, source_url, title, thumb_url, duration_s, views, likes, viral_tier, angle_id, fit_score, evidence_status, raw_json, created_at, updated_at, published_at, age_days)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(
      'pvc_proxy_1', 'proj_media_proxy', 'instagram_reels', 'https://www.instagram.com/reel/ProxyTest1/',
      'Insulated mug ice retention test', longIgThumb.slice(0, 500), 22, 120000, 14500, 'mega_viral', 'A9', 96,
      'verified_live_crawl', JSON.stringify({ raw: { display_url: longIgThumb, video_url: longIgVideo } }),
      nowSec - 120, nowSec, nowSec - 5 * 86400, 5
    );

  // List exposes thumbProxyUrl, videoProxyUrl, hasInlineVideo & crawledAt
  const listRes = await handleProductViralRadar(
    new Request('https://studio.test/api/angle-radar/product-viral?projectId=proj_media_proxy'),
    { AUTH_DB: d1 },
    'session_ui',
    '/api/angle-radar/product-viral'
  );
  const listJson = await listRes.json();
  assert.equal(listJson.clips[0].thumbProxyUrl, '/api/angle-radar/product-viral/media/pvc_proxy_1?kind=thumb');
  assert.equal(listJson.clips[0].videoProxyUrl, '/api/angle-radar/product-viral/media/pvc_proxy_1?kind=video');
  assert.equal(listJson.clips[0].hasInlineVideo, true);
  assert.equal(listJson.clips[0].crawledAt, nowSec);

  // Proxy serves thumbnail & Range 206 video while checking headers & blocking invalid redirects
  const seenFetches = [];
  const mockMediaFetch = async (url, init) => {
    seenFetches.push({ url: String(url), headers: init.headers });
    if (String(url).includes('sample.jpg')) {
      return new Response(new Uint8Array([0xff, 0xd8, 0xff]), {
        status: 200,
        headers: { 'Content-Type': 'image/jpeg', 'Content-Length': '3' }
      });
    }
    if (String(url).includes('sample.mp4')) {
      return new Response(new Uint8Array([0, 0, 0, 24]), {
        status: 206,
        headers: { 'Content-Type': 'video/mp4', 'Content-Length': '4', 'Content-Range': 'bytes 0-3/1000' }
      });
    }
    return new Response('nope', { status: 404 });
  };

  const thumbRes = await handleProductViralRadar(
    new Request('https://studio.test/api/angle-radar/product-viral/media/pvc_proxy_1?kind=thumb'),
    { AUTH_DB: d1, __socialMediaFetch: mockMediaFetch },
    'session_ui',
    '/api/angle-radar/product-viral/media/pvc_proxy_1'
  );
  assert.equal(thumbRes.status, 200);
  assert.equal(thumbRes.headers.get('Content-Type'), 'image/jpeg');
  assert.equal(thumbRes.headers.get('X-CHL-Thumb-Cache'), 'filled');
  assert.equal(seenFetches[0].url, longIgThumb, 'Proxy must fetch full untruncated URL from raw_json');

  // Second thumbnail request MUST serve instantaneously from D1 cached_thumb_data_url even when upstream CDN expires with 403!
  const deadUpstreamFetch = async () => new Response('expired', { status: 403 });
  const cachedThumbRes = await handleProductViralRadar(
    new Request('https://studio.test/api/angle-radar/product-viral/media/pvc_proxy_1?kind=thumb'),
    { AUTH_DB: d1, __socialMediaFetch: deadUpstreamFetch },
    'session_ui',
    '/api/angle-radar/product-viral/media/pvc_proxy_1'
  );
  assert.equal(cachedThumbRes.status, 200);
  assert.equal(cachedThumbRes.headers.get('X-CHL-Thumb-Cache'), 'hit');
  assert.equal((await cachedThumbRes.arrayBuffer()).byteLength, 3);

  const vidRes = await handleProductViralRadar(
    new Request('https://studio.test/api/angle-radar/product-viral/media/pvc_proxy_1?kind=video', {
      headers: { Range: 'bytes=0-3' }
    }),
    { AUTH_DB: d1, __socialMediaFetch: mockMediaFetch },
    'session_ui',
    '/api/angle-radar/product-viral/media/pvc_proxy_1'
  );
  assert.equal(vidRes.status, 206);
  assert.equal(vidRes.headers.get('Content-Type'), 'video/mp4');
  assert.equal(vidRes.headers.get('Content-Range'), 'bytes 0-3/1000');
  assert.equal(seenFetches[1].headers.Range, 'bytes=0-3');
});

test('Angle Radar UI unifies Monid live clips & Top Ads into ONE visual 9:16 gallery with inline video & crawl/publish dates', () => {
  const js = readFileSync(new URL('../prototype-v2/angle-radar.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../prototype-v2/angle-radar.css', import.meta.url), 'utf8');
  for (const marker of [
    'data-ar-unified-library',
    'data-ar-gallery',
    'data-ar-gallery-sort',
    'data-ar-clip-dates',
    'data-ar-play-clip',
    'ar-ad-video-player',
    '✨ MỚI CÀO',
    '🕒 Cào:',
    '📅 Đăng:',
    'mergeMonidClipsIntoAngleView',
    'data-ar-18-angle-chart',
    'data-ar-legacy-links',
    '✨ Mới cào SP này'
  ]) {
    assert.ok(js.includes(marker), `angle-radar.js must include unified gallery marker: ${marker}`);
  }
  assert.equal(js.includes('Thư viện Top Ads thật —'), false, 'Duplicate bottom Top Ads section must be merged into the unified library');
  assert.ok(css.includes('.ar-ad-play-btn'));
  assert.ok(css.includes('.ar-ad-dates'));
  assert.ok(css.includes('.ar-ad-video-player'));
});
