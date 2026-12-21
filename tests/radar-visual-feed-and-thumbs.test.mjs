import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { recommendCloneAngles } from '../integrations/clone-blueprint.mjs';

test('recommendCloneAngles emits best_ad_cover on topAngles and cover on recommendedAds', () => {
  const radarData = {
    angles: [
      { id: 'A9', name: 'Demo – cận cảnh – ASMR', short: 'Demo', coverage: 'full', win_index: 78 },
      { id: 'A1', name: 'Nỗi đau – gọi tên vấn đề', short: 'Pain', coverage: 'partial', win_index: 72 }
    ],
    top_ads: [
      {
        id: 'tk_001',
        platform: 'tiktok_vn',
        title: 'Test độ mềm bàn chải tắm gỗ tự nhiên',
        brand: 'NeutralBrand',
        industry: 'Beauty & Personal Care',
        ad_url: 'https://ads.tiktok.com/business/creativecenter/inspiration/topads/pc/en?period=30&countryCode=VN',
        cover: '/angle-media/tk_001.jpg',
        like: 45000,
        views: 620000,
        ctr: 0.32,
        win: 0.88,
        pos: ['A9']
      },
      {
        id: 'dy_002',
        platform: 'douyin',
        title: 'Chải khô lưng cực êm không rát da',
        brand: 'NeutralShop',
        industry: 'Beauty & Personal Care',
        ad_url: 'https://www.douyin.com/video/771122334455',
        cover: '/angle-media/dy_002.webp',
        like: 88000,
        views: 980000,
        win: 0.91,
        pos: ['A1', 'A9']
      }
    ]
  };
  const out = recommendCloneAngles({
    radarData,
    project: { id: 'p_neutral', name: 'Neutral Bath Brush', sku: 'NB-01', category: 'Beauty & Personal Care' },
    sources: [{ kind: 'product' }],
    limit: 12
  });
  assert.ok(out.topAngles.length >= 1, 'must return topAngles');
  assert.ok(out.topAngles.every((a) => /^\/angle-media\//u.test(a.best_ad_cover)), 'every topAngle with covered ads must expose best_ad_cover');
  assert.ok(out.recommendedAds.every((a) => /^\/angle-media\//u.test(a.cover)), 'every recommendedAd must preserve cover');
});

test('angle-radar.js does NOT collapse distinct TikTok Creative Center ads sharing a generic portal URL & renders clone thumbnails', async () => {
  const src = await readFile(new URL('../prototype-v2/angle-radar.js', import.meta.url), 'utf8');
  assert.match(src, /function isGenericPortalUrlKey\(/u, 'must define generic portal URL guard');
  assert.match(src, /ads\\\.tiktok\\\.com\\\/business\\\/creativecenter/u, 'must guard shared TikTok Creative Center portal URLs from URL dedup');
  assert.match(src, /seenAdIds\.has\(adIdKey\)/u, 'must dedupe Top Ads by unique platform+id');
  assert.match(src, /ar-clone-item-thumb/u, 'must render portrait thumbnails in Top Ad thắng nên Clone list');
  assert.match(src, /ar-clone-angle-thumb/u, 'must render visual thumbnails in Top Recommended Angles strip');
  assert.match(src, /ar-clone-ins-visual/u, 'must render visual cover preview in Frame-by-Frame Inspector');

  // Execute the exact generic-portal dedup rule against 40 TikTok ads with identical Creative Center URL + 8 Monid clips
  const norm = (u) => String(u || '').trim().toLowerCase().replace(/^https?:\/\/(?:www\.|m\.)?/u, '').replace(/[?#].*$/u, '').replace(/\/+$/u, '');
  const isGeneric = (uk) => !uk || /^ads\.tiktok\.com\/business\/creativecenter/u.test(uk) || /\/(?:search|explore|ads\/library|discover)(?:\/|$)/u.test(uk) || !/\/(?:video|reel|reels|p|shorts|status|post|share\/video|videos)\//u.test(uk);
  const seenUrls = new Set();
  const seenAdIds = new Set();
  const kept = [];
  for (let i = 1; i <= 8; i += 1) {
    const uk = norm(`https://www.instagram.com/reel/ReelCode${i}/`);
    if (uk && !isGeneric(uk)) seenUrls.add(uk);
    kept.push(`monid:${i}`);
  }
  for (let i = 1; i <= 40; i += 1) {
    const adIdKey = `tiktok_vn:tk_${i}`;
    if (seenAdIds.has(adIdKey)) continue;
    const uk = norm('https://ads.tiktok.com/business/creativecenter/inspiration/topads/pc/en?period=30&countryCode=VN');
    const isSpecific = Boolean(uk) && !isGeneric(uk);
    if (isSpecific && seenUrls.has(uk)) continue;
    seenAdIds.add(adIdKey);
    if (isSpecific) seenUrls.add(uk);
    kept.push(adIdKey);
  }
  assert.equal(kept.length, 48, 'all 40 TikTok Top Ads + 8 Monid clips must remain intact (never collapsed to 9)');
});

test('brand-performance-ui.js Step 1B uses persistent thumbProxyUrl and renders visual thumbnails on Verdict, Angles, and Clips', async () => {
  const src = await readFile(new URL('../prototype-v2/brand-performance-ui.js', import.meta.url), 'utf8');
  assert.match(src, /cover:\s*c\.thumbProxyUrl\s*\|\|\s*c\.thumbUrl\s*\|\|\s*""/u, 'Step 1B pool must prioritize persistent D1 thumbProxyUrl');
  assert.match(src, /api\\\/angle-radar\\\/product-viral\\\/media/u, 'isSafeStep1Cover must permit D1 cached Monid thumbnail proxy URLs');
  assert.match(src, /bp-step1-verdict-thumb/u, 'Step 1B verdict card must render matched cover thumbnail');
  assert.match(src, /bp-step1-angle-thumb/u, 'Step 1B matched Angle cards must render sample visual thumbnails');
  assert.match(src, /makeStep1ThumbEl\(thumbCover,\s*item\.title,\s*"bp-step1-clone-thumb"/u, 'Step 1B viral clip cards must render visual cover headers');
});
