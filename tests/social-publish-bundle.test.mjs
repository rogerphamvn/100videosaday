import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSignedPublicAssetUrl,
  buildSignedPublicStreamUrl,
  signPublicMediaToken,
  verifyPublicMediaToken
} from '../integrations/public-media-signing.mjs';
import { handleToolCall } from '../mcp/creative-hook-lab-mcp.mjs';
import worker from '../cloudflare/worker.mjs';

const SECRET = 'test_evg_secret_9a8b7c6d5e4f3a2b1c0d';

test('HMAC public media signing verifies valid tokens and blocks tampered/expired/cross-id tokens', async () => {
  const nowSec = 1_800_000_000;
  const signed = await buildSignedPublicStreamUrl({
    baseUrl: 'https://100videosaday.happy-candlevn.workers.dev',
    videoId: 'evid_guasha_v4_test',
    secret: SECRET,
    ttlHours: 48,
    nowSec
  });
  assert.ok(signed.url.startsWith('https://100videosaday.happy-candlevn.workers.dev/api/public/edited-videos/evid_guasha_v4_test/stream?'));
  assert.ok(!signed.url.includes(SECRET), 'EVG_TOKEN must never appear in signed URL');

  const u = new URL(signed.url);
  const exp = Number(u.searchParams.get('exp'));
  const sig = u.searchParams.get('sig');

  const valid = await verifyPublicMediaToken({ kind: 'edited-video-stream', id: 'evid_guasha_v4_test', exp, sig, secret: SECRET, nowSec: nowSec + 60 });
  assert.equal(valid.ok, true);

  const wrongId = await verifyPublicMediaToken({ kind: 'edited-video-stream', id: 'evid_other_video', exp, sig, secret: SECRET, nowSec: nowSec + 60 });
  assert.equal(wrongId.ok, false);
  assert.equal(wrongId.reason, 'signature_mismatch');

  const expired = await verifyPublicMediaToken({ kind: 'edited-video-stream', id: 'evid_guasha_v4_test', exp, sig, secret: SECRET, nowSec: exp + 1 });
  assert.equal(expired.ok, false);
  assert.equal(expired.reason, 'signature_expired');

  const overTtlExp = nowSec + 30 * 24 * 3600;
  const overSig = await signPublicMediaToken({ kind: 'edited-video-stream', id: 'evid_guasha_v4_test', exp: overTtlExp, secret: SECRET });
  const capped = await verifyPublicMediaToken({ kind: 'edited-video-stream', id: 'evid_guasha_v4_test', exp: overTtlExp, sig: overSig, secret: SECRET, nowSec });
  assert.equal(capped.ok, false);
  assert.equal(capped.reason, 'expiry_exceeds_max_ttl');

  const imgSigned = await buildSignedPublicAssetUrl({
    baseUrl: 'https://100videosaday.happy-candlevn.workers.dev',
    jobId: 'mjob_img_01',
    assetIndex: 0,
    secret: SECRET,
    ttlHours: 24,
    nowSec
  });
  const iu = new URL(imgSigned.url);
  const imgCheck = await verifyPublicMediaToken({
    kind: 'media-job-asset',
    id: 'mjob_img_01',
    index: 0,
    exp: Number(iu.searchParams.get('exp')),
    sig: iu.searchParams.get('sig'),
    secret: SECRET,
    nowSec: nowSec + 10
  });
  assert.equal(imgCheck.ok, true);
});

test('Worker /api/public/edited-videos/:id/stream rejects invalid/missing signatures with 403 and streams MP4 with valid signature', async () => {
  const mp4Bytes = new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
  const b64 = Buffer.from(mp4Bytes).toString('base64');
  const fakeDb = {
    prepare(sql) {
      return {
        bind() { return this; },
        async run() { return { success: true }; },
        async first() {
          if (sql.includes('FROM edited_video_deliverables')) {
            return { id: 'evid_demo_ok', title: 'Demo', template_id: 'tpl-story-broll', mime_type: 'video/mp4', size_bytes: mp4Bytes.length, chunk_count: 1, status: 'ready', updated_at: 1800000000 };
          }
          if (sql.includes('FROM edited_video_chunks')) {
            return { base64_chunk: b64 };
          }
          return null;
        },
        async all() {
          if (sql.includes('PRAGMA table_info')) return { results: [] };
          if (sql.includes('FROM edited_video_chunks')) return { results: [{ chunk_index: 0, base64_chunk: b64 }] };
          return { results: [] };
        }
      };
    }
  };
  const env = { AUTH_DB: fakeDb, EVG_TOKEN: SECRET };

  // Missing signature -> 403
  const badRes = await worker.fetch(new Request('https://100videosaday.happy-candlevn.workers.dev/api/public/edited-videos/evid_demo_ok/stream'), env);
  assert.equal(badRes.status, 403);

  // Valid signature -> 200 video/mp4
  const signed = await buildSignedPublicStreamUrl({
    baseUrl: 'https://100videosaday.happy-candlevn.workers.dev',
    videoId: 'evid_demo_ok',
    secret: SECRET,
    ttlHours: 12
  });
  const okRes = await worker.fetch(new Request(signed.url), env);
  assert.equal(okRes.status, 200);
  assert.equal(okRes.headers.get('content-type'), 'video/mp4');
  const buf = new Uint8Array(await okRes.arrayBuffer());
  assert.deepEqual(buf, mp4Bytes);

  // Valid Range request -> 206 Partial Content
  const rangeRes = await worker.fetch(new Request(signed.url, { headers: { Range: 'bytes=0-7' } }), env);
  assert.equal(rangeRes.status, 206);
  assert.equal(rangeRes.headers.get('content-range'), `bytes 0-7/${mp4Bytes.length}`);
});

test('MCP chl_get_social_publish_bundle joins Social Plan, Performance Plan, Ready Videos with Signed URLs, and Approved Captions', async () => {
  const mockFetch = async (url) => {
    const u = String(url);
    const okJson = (obj) => new Response(JSON.stringify(obj), { status: 200, headers: { 'Content-Type': 'application/json' } });
    if (u.includes('/api/integrations/mcp/brand-plan')) {
      return okJson({
        ok: true,
        project: { id: 'project_e55f0de3-3a20-4463-879f-01c9de99b5ee', name: 'Sóng Vuốt 304', product: 'Guasha Thép 304' },
        masterPlan: {
          brandName: 'Tinh Mơ',
          overallApprovalStatus: 'approved',
          creativePortfolioMix: { targetBrandingPct: 60, targetPerformancePct: 40 },
          weeks: [{ week: 1, theme: 'Routine 3 Bước Lướt Lụa', goal: 'Lưu bài & Inbox' }],
          concepts: [{ id: 'V04', title: '3 Bước Lướt Lụa 5 Phút', track: 'branding_review' }],
          brandRollup: { phase1: { budgetVnd: 15000000, targetRoas: 3.2 } },
          skus: [{ skuCode: 'GUASHA-304-269', retailPriceVnd: 269000 }],
          complianceSummary: { regulation: 'TT 06/2011', pass: true }
        }
      });
    }
    if (u.includes('/api/integrations/mcp/edited-videos')) {
      return okJson({
        ok: true,
        videos: [{
          id: 'evid_guasha304_beauty_v4_2k_subbed',
          title: 'Sóng Vuốt V4 2K',
          skuCode: 'GUASHA-304-269',
          conceptId: 'V04',
          status: 'ready',
          durationS: 123.88,
          width: 1080,
          height: 1920,
          fps: 24,
          sizeBytes: 27_116_000,
          agentRecommended: true,
          cdStatus: 'cd_approved'
        }]
      });
    }
    if (u.includes('/api/integrations/mcp/captions')) {
      return okJson({
        ok: true,
        captions: [{
          id: 'cap_gs304_v4_9201_sub_facebook_reels',
          videoId: 'evid_guasha304_beauty_v4_2k_subbed',
          skuCode: 'GUASHA-304-269',
          conceptId: 'V04',
          platform: 'facebook_reels',
          qaStatus: 'cd_approved',
          publishStatus: 'ready_to_post',
          lintPass: true,
          title: 'Bỏ xó guasha sau 3 ngày?',
          hookLine: 'Trước giờ hay gồng tay ấn mạnh...',
          fullCaption: 'Full approved caption for Facebook Reels #TinhMo',
          hashtags: ['#TinhMo', '#ChamMinhVaChamNha']
        }]
      });
    }
    if (u.includes('/api/integrations/mcp/media')) {
      return okJson({ jobs: [{ id: 'mjob_hero_1', mediaType: 'image', status: 'complete', modelId: 'apimart/muse-image-2-ext' }] });
    }
    throw new Error(`Unexpected mock URL: ${u}`);
  };

  const bundle = await handleToolCall(
    'chl_get_social_publish_bundle',
    { sku_code: 'GUASHA-304-269', platform: 'facebook_reels', ttl_hours: 48 },
    { fetchImpl: mockFetch, env: { EVG_TOKEN: SECRET, HOOKLAB_BASE_URL: 'https://100videosaday.happy-candlevn.workers.dev' } }
  );

  assert.equal(bundle.ok, true);
  assert.equal(bundle.project.projectId, 'project_e55f0de3-3a20-4463-879f-01c9de99b5ee');
  assert.equal(bundle.socialPlan.weeks.length, 1);
  assert.equal(bundle.performancePlan.brandRollup.phase1.targetRoas, 3.2);
  assert.equal(bundle.publishQueue.length, 1);
  const item = bundle.publishQueue[0];
  assert.equal(item.postType, 'video');
  assert.ok(item.publicSignedMediaUrl.includes('/api/public/edited-videos/evid_guasha304_beauty_v4_2k_subbed/stream?exp='));
  assert.ok(!item.publicSignedMediaUrl.includes(SECRET));
  assert.equal(item.abiSalesStudioPostPayload.skuCode, 'GUASHA-304-269');
  assert.equal(item.abiSalesStudioPostPayload.mediaUrls[0], item.publicSignedMediaUrl);
  assert.equal(bundle.readyImages.length, 1);
  assert.ok(bundle.readyImages[0].publicSignedImageUrl.includes('/api/public/media/assets/mjob_hero_1/0?exp='));

  const directSign = await handleToolCall(
    'chl_sign_public_media_url',
    { video_id: 'evid_guasha304_beauty_v4_2k_subbed', ttl_hours: 24 },
    { env: { EVG_TOKEN: SECRET, HOOKLAB_BASE_URL: 'https://100videosaday.happy-candlevn.workers.dev' } }
  );
  assert.equal(directSign.ok, true);
  assert.equal(directSign.ttlHours, 24);
  assert.ok(directSign.url.includes('/api/public/edited-videos/evid_guasha304_beauty_v4_2k_subbed/stream?exp='));
});
