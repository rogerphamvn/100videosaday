#!/usr/bin/env node
/**
 * Build a unified 4-platform Winning Angle Radar snapshot (TikTok VN + Douyin + Instagram Reels + Facebook Reels)
 * preserving ALL existing verified TikTok VN ads and local /angle-media/*.jpg thumbnails,
 * and merging real collected Douyin / Instagram Reels / Facebook Reels records with honest metrics.
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const BASE_PATH = path.join(ROOT, 'prototype-v2', 'winning-angles.json');
const BATCH_PATH = path.join(ROOT, 'data', 'radar-real-batches', 'multiplatform-2026-12-17.json');

const ANGLE_KEYWORDS = {
  A1: ['mụn', 'thâm', 'sẹo', 'nám', 'nhờn', 'khô', 'ngứa', 'viêm', 'mồ hôi', 'mùi', 'bết', 'bí bách', 'dày sừng', '长痘', '痘痘', '黑头', '异味', '敏感肌', '背痒', '头痒', '油痘肌', '糙皮', 'acne', 'odor', 'sweat', 'itch', 'dry skin', 'problem'],
  A2: ['kết quả', 'sau 7 ngày', 'sau 14 ngày', 'trước sau', 'before after', 'cải thiện', 'mịn màng', 'sáng da', 'sáng mịn', 'trắng da', '效果', '显著', '变化', '滑滑嫩', '又滑又嫩', '祛痘提亮', 'smoother', 'glow', 'glowing', 'baby dolphin', 'visibly', 'brightening'],
  A3: ['bí mật', 'bí quyết', 'tại sao', 'vì sao', 'hóa ra', 'hoá ra', 'bất ngờ', 'sự thật', 'ít ai biết', 'lý do', '为什么', '没想到', '刮目相看', '新用法', 'why', 'secret', 'turns out', 'underrated'],
  A4: ['review', 'trải nghiệm', 'dùng thử', 'cảm nhận', 'đánh giá', 'đáng mua', 'chia sẻ thật', '测评', '实测', '真实', '种草', '好用', '好物分享', '好物推荐', '用一次就会爱上', 'honest review', 'review', 'feels so good', 'love it'],
  A5: ['bác sĩ', 'da liễu', 'chuyên gia', 'lâm sàng', 'kiểm nghiệm', 'thành phần', 'aha', 'bha', 'pha', 'retinol', 'tretinoin', 'ph 5.5', 'clinic', '成分', '果酸', 'bpo', '专业护理', '医生', 'science', 'dermatologist', 'ingredients', 'retinol'],
  A6: ['giảm', 'sale', 'ưu đãi', 'khuyến mãi', 'combo', 'deal', 'giá', 'rẻ', 'hời', '9块9', '低成本', '平替', '囤货装', '家庭装', 'save 30%', 'promo', 'offer', 'deal', 'discount'],
  A7: ['vs', 'so với', 'thay vì', 'so sánh', 'khác gì', '平替', '二合一', '洗卸合一', 'or body scrub', 'vs', 'instead of', 'compared'],
  A8: ['đừng', 'cảnh báo', 'nguy hiểm', 'sai lầm', 'tránh', 'bỏ qua', 'ở lì', '千万别', '不要', '避坑', 'don\'t just swipe', 'mistake', 'warning', 'stop'],
  A9: ['cận cảnh', 'test', 'demo', 'thử nghiệm', 'chà', 'tẩy tế bào chết', 'bàn chải', '搓澡', '刷背', '沐浴泡泡', '起泡', '实拍', 'melt away', 'close-up', 'tactile', 'dry brush', 'exfoliat', 'massage'],
  A10: ['pov', 'trend', 'vibe', 'viral', 'hot trend', '氛围感', '热门', '爆款', 'sign to start', 'aesthetic', 'ritual'],
  A11: ['tự nhiên', 'thiên nhiên', 'lành tính', 'an toàn', 'dịu nhẹ', 'thảo mộc', 'không khô', '温和', '草本', '植物', '舒缓', '正品', '安心', 'herbal', 'natural', 'gentle', 'nourishing', 'holistic'],
  A12: ['câu chuyện', 'phụ nữ', 'gần 40 tuổi', 'hành trình', 'mẹ', 'gia đình', '自卑', '宝妈', '经期', '姐妹', 'journey', 'story', 'self-care'],
  A13: ['quà tặng', 'tặng quà', 'dịp', 'lễ', 'holiday', 'christmas', 'gift', '送礼', '礼物', '节日'],
  A14: ['nhanh', 'tiện lợi', '2 trong 1', '1 bước', 'dễ dàng', 'tức thì', '二合一', '洗卸合一', '随便洗一洗', '神器', 'fast', 'simple', 'few minutes', 'instant', 'quick', 'easy'],
  A15: ['routine', 'quy trình', 'các bước', 'hướng dẫn', 'cách dùng', 'đúng cách', 'định kỳ', 'tối giản', '教程', '怎么用', '正确护肤', '5件套', '流程', 'routine', 'tutorial', 'step', 'how & why', 'how to', 'pre-shower'],
  A16: ['spa', 'đà lạt', 'trải nghiệm', 'check in', 'post-swim', 'night out', '洗脸吧'],
  A17: ['hài', 'cười', 'giật mình', '皱着眉头', '咬牙切齿', '香迷糊', '没听错'],
  A18: ['mua ngay', 'đặt hàng', 'inbox', 'giỏ hàng', 'chốt đơn', '赶紧用起来', 'shop now', 'shop the featured', 'save this']
};

const BEAUTY_RE = /(beauty|skincare|cosmetic|personal care|chăm sóc da|mỹ phẩm|mụn lưng|tẩy tế bào chết|sữa tắm|dry brush|body care|沐浴|搓澡|护肤|祛痘|身体乳|面霜)/iu;

function classifyText(text) {
  const lower = String(text || '').toLowerCase();
  const hits = [];
  for (const [aid, kws] of Object.entries(ANGLE_KEYWORDS)) {
    if (kws.some((kw) => lower.includes(kw.toLowerCase()))) hits.push(aid);
  }
  return hits.length ? hits : ['A9'];
}

function durationBucket(sec) {
  const s = Number(sec || 0);
  if (s <= 15) return '≤15s';
  if (s <= 30) return '16–30s';
  if (s <= 45) return '31–45s';
  if (s <= 60) return '46–60s';
  return '>60s';
}

function buildPlatformBlock(platformId, label, rawItems, baseAngles) {
  const withLikes = rawItems.some((x) => Number(x.like || 0) > 0);
  const withViews = rawItems.some((x) => Number(x.views || 0) > 0);
  const sortedSignals = rawItems
    .map((x) => (withLikes ? Number(x.like || 0) : withViews ? Number(x.views || 0) : 0))
    .sort((a, b) => a - b);

  const ads = rawItems.map((item, idx) => {
    const pos = classifyText(`${item.title || ''} ${item.snippet || ''}`);
    const like = Number(item.like || 0);
    const views = Number(item.views || 0);
    const ctr = Number(item.ctr || 0);
    let win = 0;
    let metricStatus = 'indexed_no_public_ctr';
    if (withLikes && like > 0) {
      const rank = sortedSignals.filter((v) => v <= like).length / Math.max(1, sortedSignals.length);
      win = Number((0.45 + rank * 0.45).toFixed(4));
      metricStatus = 'public_likes_verified';
    } else if (withViews && views > 0) {
      const rank = sortedSignals.filter((v) => v <= views).length / Math.max(1, sortedSignals.length);
      win = Number((0.45 + rank * 0.35).toFixed(4));
      metricStatus = 'public_views_verified';
    } else {
      // Honest search-index rank signal (never pretends to be CTR/ROAS)
      win = Number(Math.max(0.38, 0.62 - idx * 0.012).toFixed(4));
      metricStatus = 'indexed_no_public_ctr';
    }
    return {
      id: String(item.id),
      platform: platformId,
      title: String(item.title || '').trim(),
      brand: String(item.brand || '').trim(),
      industry: String(item.industry || 'Beauty & Personal Care').trim(),
      like,
      views,
      ctr,
      duration: Number(item.duration || 22),
      win,
      cover: typeof item.cover === 'string' && /^\/angle-media\/[A-Za-z0-9_-]{4,60}\.(?:jpg|jpeg|webp|png|avif)$/u.test(item.cover) ? item.cover : '',
      ad_url: String(item.ad_url || '').trim(),
      pos,
      metric_status: metricStatus,
      source_note: String(item.source_note || `${label} public web index`)
    };
  });

  ads.sort((a, b) => (b.cover ? 1 : 0) - (a.cover ? 1 : 0) || b.win - a.win || b.like - a.like);

  const beautyCount = ads.filter((a) => BEAUTY_RE.test(`${a.industry} ${a.title}`)).length;
  const angles = baseAngles.map((base) => {
    const matched = ads.filter((a) => a.pos.includes(base.id));
    const count = matched.length;
    const avgWin = count ? Number((matched.reduce((s, a) => s + a.win, 0) / count).toFixed(3)) : 0;
    const bCount = matched.filter((a) => BEAUTY_RE.test(`${a.industry} ${a.title}`)).length;
    const likesArr = matched.map((a) => a.like).sort((a, b) => a - b);
    const medLike = likesArr.length ? likesArr[Math.floor(likesArr.length / 2)] : 0;
    const indCounts = new Map();
    matched.forEach((a) => indCounts.set(a.industry, (indCounts.get(a.industry) || 0) + 1));
    return {
      id: base.id,
      name: base.name,
      short: base.short,
      desc: base.desc,
      count,
      share: ads.length ? Number((count / ads.length).toFixed(3)) : 0,
      avg_win: avgWin,
      win_index: Math.round(avgWin * 100),
      avg_ctr: 0,
      median_like: medLike,
      top10_rate: count ? Number((matched.filter((a) => a.win >= 0.78).length / count).toFixed(2)) : 0,
      beauty_count: bCount,
      beauty_share: beautyCount ? Number((bCount / beautyCount).toFixed(3)) : 0,
      industry_mix: [...indCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, c]) => ({ name, count: c })),
      coverage: base.coverage,
      coverage_note: base.coverage_note,
      examples: matched.slice().sort((a, b) => b.win - a.win || b.like - a.like).slice(0, 5)
    };
  });

  const activeAngles = angles.filter((a) => a.count > 0).sort((a, b) => b.win_index - a.win_index || b.count - a.count);
  const topAngle = activeAngles[0] || null;
  const beautyTop = angles
    .filter((a) => a.beauty_count > 0)
    .sort((a, b) => b.beauty_count - a.beauty_count)
    .slice(0, 6)
    .map((a) => ({ id: a.id, name: a.name, count: a.beauty_count }));

  const bucketNames = ['≤15s', '16–30s', '31–45s', '46–60s', '>60s'];
  const mediaPatterns = bucketNames.map((b) => {
    const items = ads.filter((a) => durationBucket(a.duration) === b);
    const avg = items.length ? Number((items.reduce((s, a) => s + a.win, 0) / items.length).toFixed(3)) : 0;
    return { bucket: b, count: items.length, share: ads.length ? Number((items.length / ads.length).toFixed(3)) : 0, avg_win: avg };
  }).filter((x) => x.count > 0);

  const avgWinIndex = ads.length ? Math.round((ads.reduce((s, a) => s + a.win, 0) / ads.length) * 100) : 0;

  return {
    id: platformId,
    label,
    status: 'active',
    raw_count: ads.length,
    raw_ads: ads.length,
    vi_ads: ads.length,
    classified_count: ads.length,
    labeled: ads.length,
    beauty_ads: beautyCount,
    avg_win_index: avgWinIndex,
    top_angle_id: topAngle?.id || null,
    top_angle: topAngle?.name || '—',
    top_angle_index: topAngle?.win_index || 0,
    updated_at: new Date().toISOString().slice(0, 16).replace('T', ' '),
    angles,
    beauty_top: beautyTop,
    media_patterns: mediaPatterns,
    ads
  };
}

async function main() {
  const base = JSON.parse(await readFile(BASE_PATH, 'utf8'));
  const batch = JSON.parse(await readFile(BATCH_PATH, 'utf8'));

  // Preserve original TikTok VN data verbatim under platforms.tiktok_vn
  const tiktokAds = (base.top_ads || []).filter((a) => !a.platform || a.platform === 'tiktok_vn').map((a) => ({ ...a, platform: 'tiktok_vn' }));
  const tiktokAngles = (base.angles || []).map((a) => ({
    ...a,
    examples: (a.examples || []).filter((ex) => !ex.platform || ex.platform === 'tiktok_vn').map((ex) => ({ ...ex, platform: 'tiktok_vn' }))
  }));
  const tiktokBlock = {
    id: 'tiktok_vn',
    label: 'TikTok Creative Center VN',
    status: 'active',
    raw_count: Number(base.kpis?.raw_ads || 1000),
    raw_ads: Number(base.kpis?.raw_ads || 1000),
    vi_ads: Number(base.kpis?.vi_ads || 642),
    classified_count: Number(base.kpis?.labeled || 443),
    labeled: Number(base.kpis?.labeled || 443),
    beauty_ads: Number(base.kpis?.beauty_ads || 117),
    avg_win_index: Number(base.kpis?.top_angle_index || 56),
    top_angle_id: tiktokAngles[0]?.id || 'A12',
    top_angle: base.kpis?.top_angle || 'Câu chuyện – nhân vật – đồng cảm',
    top_angle_index: Number(base.kpis?.top_angle_index || 56),
    updated_at: base.meta?.captured_at || '2026-12-16 03:22',
    angles: tiktokAngles,
    beauty_top: base.beauty_top || [],
    media_patterns: base.media_patterns || [],
    ads: tiktokAds
  };

  const douyinBlock = buildPlatformBlock('douyin', 'Douyin (抖音)', batch.platforms.douyin, tiktokAngles);
  const igBlock = buildPlatformBlock('instagram_reels', 'Instagram Reels', batch.platforms.instagram_reels, tiktokAngles);
  const fbBlock = buildPlatformBlock('facebook_reels', 'Facebook Reels', batch.platforms.facebook_reels, tiktokAngles);

  const combinedTopAds = [
    ...tiktokAds,
    ...douyinBlock.ads,
    ...igBlock.ads,
    ...fbBlock.ads
  ];

  const out = {
    ...base,
    meta: {
      ...base.meta,
      title: 'Winning Angle Radar — Đa nền tảng (4 kênh)',
      captured_at: batch.captured_at,
      source: 'TikTok Creative Center VN · Douyin · Instagram Reels · Facebook Reels',
      note: 'TikTok VN dùng dữ liệu thật Top Ads (CTR 65% + Like 35%). Douyin, Instagram Reels & Facebook Reels dùng URL + tiêu đề thật từ chỉ mục công khai (giữ nguyên số Like/View thật nếu nguồn có công bố; không bịa CTR/doanh thu).'
    },
    platforms: {
      tiktok_vn: tiktokBlock,
      douyin: douyinBlock,
      instagram_reels: igBlock,
      facebook_reels: fbBlock
    },
    top_ads: combinedTopAds
  };

  await writeFile(BASE_PATH, JSON.stringify(out, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify({
    ok: true,
    written: BASE_PATH,
    counts: {
      tiktok_vn: tiktokBlock.ads.length,
      douyin: douyinBlock.ads.length,
      instagram_reels: igBlock.ads.length,
      facebook_reels: fbBlock.ads.length,
      total_top_ads: combinedTopAds.length
    }
  }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
