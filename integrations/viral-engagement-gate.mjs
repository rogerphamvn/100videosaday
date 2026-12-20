/**
 * Strict High-Engagement / Viral Quality Gate for Winning Angle Radar & Clone Recommender.
 * Enforces owner rule: ONLY crawl, surface, and recommend ads/reels/videos/photos with
 * verified HIGH or MEGA-VIRAL engagement. Hard-rejects hidden-like (0), unverified, or
 * low-interaction posts (e.g. IG Reels with 15 comments / hidden likes).
 */

export const VIRAL_ENGAGEMENT_THRESHOLDS = Object.freeze({
  tiktok_vn: Object.freeze({
    label: 'TikTok VN',
    minLikes: 10_000,
    altMinViews: 300_000,
    altMinLikes: 5_000,
    megaLikes: 50_000,
    megaViews: 1_000_000,
    ruleText: '≥ 10.000 likes (hoặc ≥ 300K views & ≥ 5.000 likes)'
  }),
  douyin: Object.freeze({
    label: 'Douyin (抖音)',
    minLikes: 10_000,
    altMinViews: 300_000,
    altMinLikes: 5_000,
    megaLikes: 50_000,
    megaViews: 1_000_000,
    ruleText: '≥ 10.000 likes (hoặc ≥ 300K views & ≥ 5.000 likes)'
  }),
  instagram_reels: Object.freeze({
    label: 'Instagram Reels',
    minLikes: 5_000,
    altMinViews: 150_000,
    altMinLikes: 3_000,
    megaLikes: 25_000,
    megaViews: 500_000,
    ruleText: '≥ 5.000 likes thật công khai (cấm bài ẩn like / ít bình luận)'
  }),
  facebook_reels: Object.freeze({
    label: 'Facebook Reels',
    minLikes: 5_000,
    altMinViews: 150_000,
    altMinLikes: 2_000,
    altMinViewsOnly: 300_000,
    megaLikes: 25_000,
    megaViews: 500_000,
    ruleText: '≥ 5.000 reactions/likes hoặc ≥ 150K views kèm tương tác thật'
  }),
  youtube_shorts: Object.freeze({
    label: 'YouTube Shorts',
    minLikes: 2_000,
    altMinViews: 50_000,
    altMinLikes: 1_000,
    megaLikes: 15_000,
    megaViews: 300_000,
    ruleText: '≥ 50K views & ≥ 1.000 likes (hoặc ≥ 2.000 likes thật)'
  }),
  threads: Object.freeze({
    label: 'Threads',
    minLikes: 500,
    altMinViews: 50_000,
    altMinLikes: 300,
    megaLikes: 3_000,
    megaViews: 200_000,
    ruleText: '≥ 500 likes thật công khai (Mega ≥ 3.000 likes)'
  })
});

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

export function formatCompactMetric(n) {
  const v = num(n);
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(v >= 10_000_000 ? 1 : 2).replace(/\.0+$/u, '')}M`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(v >= 100_000 ? 0 : 1).replace(/\.0$/u, '')}K`;
  return String(v);
}

export function evaluateViralEngagement(ad, fallbackPlatform = 'tiktok_vn') {
  const platform = String(ad?.platform || fallbackPlatform || 'tiktok_vn').toLowerCase();
  const cfg = VIRAL_ENGAGEMENT_THRESHOLDS[platform] || VIRAL_ENGAGEMENT_THRESHOLDS.tiktok_vn;
  const likes = num(ad?.like ?? ad?.likes ?? ad?.digg_count ?? ad?.likesCount);
  const views = num(ad?.views ?? ad?.play_count ?? ad?.playCount ?? ad?.view_count);
  const comments = num(ad?.comments ?? ad?.comment_count ?? ad?.commentsCount);
  const shares = num(ad?.shares ?? ad?.share_count ?? ad?.sharesCount);
  const ctr = Number.isFinite(Number(ad?.ctr)) && Number(ad?.ctr) > 0 ? Number(ad.ctr) : 0;

  let pass = false;
  if (likes >= cfg.minLikes) {
    pass = true;
  } else if (views >= cfg.altMinViews && likes >= cfg.altMinLikes) {
    pass = true;
  } else if (platform === 'facebook_reels' && views >= (cfg.altMinViewsOnly || 300_000) && (comments >= 100 || shares >= 100 || likes >= 1_000)) {
    pass = true;
  }

  let tier = 'rejected_low_engagement';
  let tierLabel = '⛔ Loại (Tương tác thấp)';
  if (pass) {
    const isMega = likes >= cfg.megaLikes || views >= cfg.megaViews;
    tier = isMega ? 'mega_viral' : 'high_viral';
    tierLabel = isMega ? '🔥 MEGA VIRAL' : '⚡ HIGH VIRAL';
  }

  const proofParts = [];
  if (likes > 0) proofParts.push(`❤️ ${formatCompactMetric(likes)} likes`);
  if (views > 0) proofParts.push(`👁️ ${formatCompactMetric(views)} views`);
  if (comments > 0) proofParts.push(`💬 ${formatCompactMetric(comments)} cmt`);
  if (shares > 0) proofParts.push(`🔁 ${formatCompactMetric(shares)} shares`);
  if (ctr > 0) proofParts.push(`CTR ${Math.round(ctr * 100)}%`);

  const reason = pass
    ? `${tierLabel} · ${proofParts.join(' · ')}`
    : `Bị chặn bởi Viral Gate (${cfg.label}): ${proofParts.length ? proofParts.join(' · ') : '0 likes / ẩn tương tác'} < ngưỡng ${cfg.ruleText}`;

  return {
    pass,
    platform,
    tier,
    tierLabel,
    likes,
    views,
    comments,
    shares,
    ctr,
    engagementProof: proofParts.join(' · ') || 'Không có số liệu tương tác công khai',
    reason,
    threshold: cfg
  };
}

export function filterViralAds(ads, fallbackPlatform = 'tiktok_vn') {
  const list = Array.isArray(ads) ? ads : [];
  const kept = [];
  const rejected = [];
  let megaCount = 0;
  let highCount = 0;

  for (const ad of list) {
    const ev = evaluateViralEngagement(ad, fallbackPlatform);
    if (ev.pass) {
      if (ev.tier === 'mega_viral') megaCount += 1;
      else highCount += 1;
      kept.push({
        ...ad,
        like: ev.likes,
        views: ev.views,
        comments: ev.comments,
        shares: ev.shares,
        engagement_tier: ev.tier,
        engagement_label: ev.tierLabel,
        engagement_proof: ev.engagementProof,
        engagement_verified: true
      });
    } else {
      rejected.push({
        id: String(ad?.id || ''),
        platform: ev.platform,
        title: String(ad?.title || '').slice(0, 80),
        likes: ev.likes,
        views: ev.views,
        reason: ev.reason
      });
    }
  }

  return {
    kept,
    rejected,
    keptCount: kept.length,
    rejectedCount: rejected.length,
    megaCount,
    highCount,
    thresholds: VIRAL_ENGAGEMENT_THRESHOLDS
  };
}

export function engagementPowerScore(ev) {
  if (!ev?.pass) return 0;
  if (ev.likes >= 100_000 || ev.views >= 2_000_000) return 32;
  if (ev.likes >= 50_000 || ev.views >= 1_000_000) return 26;
  if (ev.likes >= 20_000 || ev.views >= 500_000) return 20;
  if (ev.likes >= 10_000 || ev.views >= 250_000) return 14;
  return 8;
}
