/**
 * Monid.ai Unified 6-Platform Real-Metrics Viral Social Crawler (v0.51.0)
 *
 * Connects to https://api.monid.ai (/v1/auth/whoami, /v1/discover, /v1/inspect, /v1/run, /v1/runs/:id)
 * with ONE server-side Bearer key (MONID_API_KEY in AES-GCM D1 Vault or Worker Secret).
 *
 * Strictly enforces:
 *  1. Verified real engagement counts (views, likes, comments, shares) — ZERO fabricated numbers.
 *  2. Freshness Gate (maxAgeDays, default 90 days) — rejects outdated clips automatically.
 *  3. High-View / Mega-Engagement Viral Gate (minViews / minLikes) — rejects low-engagement clips.
 *  4. Bounded per-crawl USD cost cap (default $0.25) using Monid live endpoint pricing.
 */

const MONID_API_BASE = 'https://api.monid.ai';

export const MONID_SUPPORTED_PLATFORMS = Object.freeze([
  'tiktok_vn',
  'douyin',
  'instagram_reels',
  'facebook_reels',
  'youtube_shorts',
  'threads'
]);

export const MONID_PLATFORM_SPECS = Object.freeze({
  tiktok_vn: Object.freeze({
    id: 'tiktok_vn',
    label: 'TikTok',
    discoverQuery: 'tiktok search videos by keyword engagement views likes',
    preferredEndpoints: [
      {
        provider: 'sft',
        endpoint: '/free/tiktok/search',
        inputBuilder: (kw, { maxAgeDays = 90 } = {}) => ({
          body: {
            query: kw,
            limit: 20,
            sortBy: 'most-liked',
            postedWithin: maxAgeDays <= 7 ? 'this-week' : maxAgeDays <= 35 ? 'this-month' : maxAgeDays <= 95 ? 'last-3-months' : 'last-6-months'
          }
        })
      },
      {
        provider: 'tikhub',
        endpoint: '/api/v1/tiktok/app/v3/fetch_general_search_result',
        inputBuilder: (kw) => ({
          queryParams: { keyword: kw, count: 20, sort_type: 1, publish_time: 90 }
        })
      },
      {
        provider: 'scrapecreators',
        endpoint: '/tiktok/search-keyword',
        inputBuilder: (kw, { maxAgeDays = 90 } = {}) => ({
          queryParams: {
            query: kw,
            sort_by: 'most-liked',
            date_posted: maxAgeDays <= 35 ? 'this-month' : maxAgeDays <= 95 ? 'last-3-months' : 'last-6-months'
          }
        })
      }
    ]
  }),
  douyin: Object.freeze({
    id: 'douyin',
    label: 'Douyin',
    discoverQuery: 'douyin search videos keyword likes views',
    preferredEndpoints: [
      {
        provider: 'everyinfra',
        endpoint: '/douyin/search',
        inputBuilder: (kw, { maxAgeDays = 90 } = {}) => ({
          body: {
            keyword: kw,
            sort: 'most_liked',
            publish_time: maxAgeDays <= 7 ? 'one_week' : 'half_year',
            limit: 20
          }
        })
      },
      {
        provider: 'tikhub',
        endpoint: '/api/v1/douyin/search/fetch_general_search_v2',
        inputBuilder: (kw, { maxAgeDays = 90 } = {}) => ({
          body: {
            keyword: kw,
            sort_type: '1',
            content_type: '1',
            publish_time: maxAgeDays <= 7 ? '7' : '180'
          }
        })
      }
    ]
  }),
  instagram_reels: Object.freeze({
    id: 'instagram_reels',
    label: 'Instagram Reels',
    discoverQuery: 'instagram search reels keyword posts',
    preferredEndpoints: [
      {
        provider: 'scrapecreators',
        endpoint: '/instagram/search-reels',
        inputBuilder: (kw, { maxAgeDays = 90 } = {}) => ({
          queryParams: {
            query: kw,
            date_posted: maxAgeDays <= 35 ? 'last-month' : 'last-year'
          }
        })
      },
      {
        provider: 'litescrape',
        endpoint: '/instagram/search-popular',
        inputBuilder: (kw) => ({ queryParams: { query: kw } })
      }
    ]
  }),
  facebook_reels: Object.freeze({
    id: 'facebook_reels',
    label: 'Facebook Reels',
    discoverQuery: 'facebook search videos keyword posts',
    preferredEndpoints: [
      {
        provider: 'scrapecreators',
        endpoint: '/facebook/search-videos',
        inputBuilder: (kw) => ({ queryParams: { query: kw } })
      },
      {
        provider: 'everyinfra',
        endpoint: '/facebook/search',
        inputBuilder: (kw) => ({ body: { keyword: kw } })
      }
    ]
  }),
  youtube_shorts: Object.freeze({
    id: 'youtube_shorts',
    label: 'YouTube Shorts',
    discoverQuery: 'youtube search shorts videos views likes',
    preferredEndpoints: [
      {
        provider: 'litescrape',
        endpoint: '/youtube/search',
        inputBuilder: (kw, { maxAgeDays = 90 } = {}) => ({
          queryParams: {
            q: kw,
            type: 'shorts',
            upload_date: maxAgeDays <= 35 ? 'this_month' : 'this_year',
            sort_by: 'popularity'
          }
        })
      },
      {
        provider: 'sft',
        endpoint: '/free/youtube/search',
        inputBuilder: (kw) => ({ body: { query: `${kw} shorts`, limit: 10 } })
      }
    ]
  }),
  threads: Object.freeze({
    id: 'threads',
    label: 'Threads',
    discoverQuery: 'threads search posts keyword topic',
    preferredEndpoints: [
      {
        provider: 'scrapecreators',
        endpoint: '/threads/search',
        inputBuilder: (kw) => ({ queryParams: { query: kw } })
      },
      {
        provider: 'everyinfra',
        endpoint: '/threads/topic_posts',
        inputBuilder: (kw) => ({ body: { topic: kw.replace(/\s+/gu, ''), sort: 'top' } })
      }
    ]
  })
});

function cleanStr(val, max = 320) {
  if (val === null || val === undefined) return '';
  return String(val).replace(/\s+/gu, ' ').trim().slice(0, max);
}

function toInt(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return Math.max(0, Math.round(val));
  const raw = String(val || '').trim().toUpperCase().replace(/,/gu, '');
  if (!raw) return 0;
  const m = /^(\d+(?:\.\d+)?)\s*([KMBW万亿])?$/u.exec(raw);
  if (m) {
    const n = Number(m[1]);
    const unit = m[2] || '';
    const mult = unit === 'K' ? 1e3 : unit === 'M' ? 1e6 : unit === 'B' ? 1e9 : unit === 'W' || unit === '万' ? 1e4 : unit === '亿' ? 1e8 : 1;
    return Math.max(0, Math.round(n * mult));
  }
  const digits = Number(raw.replace(/[^\d]/gu, ''));
  return Number.isFinite(digits) ? Math.max(0, Math.round(digits)) : 0;
}

/**
 * Parses Unix seconds, Unix ms, ISO date strings, or relative date phrases ("3 days ago", "2 weeks ago", "1 năm trước")
 * into Unix epoch seconds (or null if genuinely absent).
 */
export function parsePublishedAtSeconds(raw, nowSec = Math.floor(Date.now() / 1000)) {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 1_000_000_000) {
    return raw > 1_000_000_000_000 ? Math.floor(raw / 1000) : Math.floor(raw);
  }
  const rawStr = String(raw).trim();
  const str = rawStr.includes('·') ? rawStr.split('·')[0].trim() : rawStr;
  if (/^\d{10,13}$/u.test(str)) {
    const num = Number(str);
    return num > 1_000_000_000_000 ? Math.floor(num / 1000) : Math.floor(num);
  }
  const monDay = /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{1,2})(?:,\s*(\d{4}))?$/iu.exec(str);
  if (monDay) {
    const curYear = new Date(nowSec * 1000).getUTCFullYear();
    const yr = monDay[3] ? Number(monDay[3]) : curYear;
    let parsedMs = Date.parse(`${monDay[1]} ${monDay[2]}, ${yr} 00:00:00 UTC`);
    if (Number.isFinite(parsedMs)) {
      if (!monDay[3] && Math.floor(parsedMs / 1000) > nowSec + 86400) {
        parsedMs = Date.parse(`${monDay[1]} ${monDay[2]}, ${yr - 1} 00:00:00 UTC`);
      }
      if (Number.isFinite(parsedMs) && parsedMs > 1_000_000_000_000) {
        return Math.floor(parsedMs / 1000);
      }
    }
  }
  const isoMs = Date.parse(str);
  if (Number.isFinite(isoMs) && isoMs > 1_000_000_000_000) {
    return Math.floor(isoMs / 1000);
  }
  const rel = /(\d+)\s*(second|sec|minute|min|hour|hr|day|week|wk|month|mo|year|yr|giây|phút|giờ|ngày|tuần|tháng|năm)/iu.exec(str);
  if (rel) {
    const n = Number(rel[1]);
    const u = rel[2].toLowerCase();
    const secPerUnit = /^(?:second|sec|giây)/u.test(u) ? 1
      : /^(?:minute|min|phút)/u.test(u) ? 60
        : /^(?:hour|hr|giờ)/u.test(u) ? 3600
          : /^(?:day|ngày)/u.test(u) ? 86400
            : /^(?:week|wk|tuần)/u.test(u) ? 7 * 86400
              : /^(?:month|mo|tháng)/u.test(u) ? 30 * 86400
                : 365 * 86400;
    return Math.max(0, nowSec - Math.round(n * secPerUnit));
  }
  return null;
}

/**
 * Evaluates BOTH the Freshness Gate (rejects outdated clips) and High-View / Mega-Engagement Viral Gate.
 */
export function evaluateFreshViralGate(clip = {}, options = {}) {
  const nowSec = Number(options.nowSec) || Math.floor(Date.now() / 1000);
  const maxAgeDays = Math.max(7, Math.min(365, Number(options.maxAgeDays) || 90));
  const platform = String(clip.platform || 'tiktok_vn');
  const isThreads = platform === 'threads';
  const defaultMinViews = isThreads ? 0 : 50_000;
  const defaultMinLikes = isThreads ? 500 : 2_000;
  const minViews = options.minViews != null ? Math.max(0, Number(options.minViews)) : defaultMinViews;
  const minLikes = options.minLikes != null ? Math.max(0, Number(options.minLikes)) : defaultMinLikes;
  const megaViews = Math.max(minViews * 4, 200_000);
  const megaLikes = Math.max(minLikes * 5, isThreads ? 3_000 : 10_000);

  const views = toInt(clip.views);
  const likes = toInt(clip.likes);
  const comments = toInt(clip.comments);
  const shares = toInt(clip.shares);

  const publishedAt = parsePublishedAtSeconds(clip.publishedAt ?? clip.published_at ?? clip.createTime ?? clip.create_time, nowSec);
  const ageDays = publishedAt != null ? Math.max(0, Math.floor((nowSec - publishedAt) / 86400)) : null;

  const denom = views > 0 ? views : Math.max(likes * 10, 1);
  const weightedEng = likes + comments * 3 + shares * 5;
  const engagementRate = views > 0 || likes > 0 ? Number(((weightedEng / denom) * 100).toFixed(2)) : 0;

  // 1. Freshness Gate (reject clips older than maxAgeDays)
  if (ageDays != null && ageDays > maxAgeDays) {
    return {
      viralTier: 'rejected_outdated',
      viralPass: false,
      freshPass: false,
      publishedAt,
      ageDays,
      engagementRate,
      velocityScore: 0,
      rejectReason: `Clip quá cũ (${ageDays} ngày > giới hạn ${maxAgeDays} ngày)`
    };
  }

  // 2. Unverified metrics guard (never fabricate)
  if (views === 0 && likes === 0 && comments === 0 && shares === 0) {
    return {
      viralTier: 'unverified_metrics',
      viralPass: false,
      freshPass: ageDays == null || ageDays <= maxAgeDays,
      publishedAt,
      ageDays,
      engagementRate: 0,
      velocityScore: 0,
      rejectReason: 'Chưa có số view/like xác thực từ API'
    };
  }

  // 3. Mega / High Engagement Viral Gate
  const meetsMega = (views >= megaViews && views > 0) || likes >= megaLikes;
  const meetsHigh = (views >= minViews && views > 0) || likes >= minLikes || (engagementRate >= 8 && likes >= Math.round(minLikes * 0.5));

  if (!meetsMega && !meetsHigh) {
    return {
      viralTier: 'rejected_low_engagement',
      viralPass: false,
      freshPass: true,
      publishedAt,
      ageDays,
      engagementRate,
      velocityScore: 0,
      rejectReason: `Tương tác thấp (${views.toLocaleString('en-US')} views · ${likes.toLocaleString('en-US')} likes < ngưỡng ${minViews.toLocaleString('en-US')} views / ${minLikes.toLocaleString('en-US')} likes)`
    };
  }

  const effectiveAge = Math.max(1, ageDays ?? 30);
  const viewsPerDay = views / effectiveAge;
  const likesPerDay = likes / effectiveAge;
  const recencyBonus = ageDays == null ? 4 : ageDays <= 14 ? 18 : ageDays <= 30 ? 14 : ageDays <= 60 ? 9 : 4;
  const rawVel = Math.log10(Math.max(10, viewsPerDay + likesPerDay * 20)) * 16 + Math.min(18, engagementRate * 1.4) + recencyBonus;
  const velocityScore = Math.max(55, Math.min(99, Math.round(rawVel)));

  return {
    viralTier: meetsMega ? 'mega_viral' : 'high_viral',
    viralPass: true,
    freshPass: true,
    publishedAt,
    ageDays,
    engagementRate,
    velocityScore,
    rejectReason: null
  };
}

/**
 * Recursively extracts candidate item arrays from diverse Monid provider payloads
 * (LiteScrape, EveryInfra, TikHub, ScrapeCreators, Simple Free Tools, Apify).
 */
export function extractRawItemsFromMonidOutput(output) {
  if (!output) return [];
  if (Array.isArray(output)) return output.filter((x) => x && typeof x === 'object');
  if (typeof output !== 'object') return [];

  const queue = [output];
  const seen = new Set();
  const candidates = [];

  while (queue.length) {
    const cur = queue.shift();
    if (!cur || typeof cur !== 'object' || seen.has(cur)) continue;
    seen.add(cur);

    for (const key of ['items', 'videos', 'video_results', 'shorts', 'shorts_results', 'aweme_list', 'business_data', 'posts', 'reels', 'medias', 'clips', 'results', 'threads', 'list', 'data', 'edges', 'nodes', 'search_list', 'entries']) {
      const val = cur[key];
      if (Array.isArray(val) && val.length && typeof val[0] === 'object') {
        for (const item of val) {
          const unwrapped = item?.data?.aweme_info || item?.aweme_info || item?.node || item?.item || item?.video || item?.post || item?.media || item;
          if (unwrapped && typeof unwrapped === 'object') candidates.push(unwrapped);
        }
      } else if (val && typeof val === 'object' && !Array.isArray(val)) {
        queue.push(val);
      }
    }
  }
  return candidates;
}

function buildCanonicalClipUrl(platform, item) {
  const direct = cleanStr(
    item.url || item.source_url || item.webVideoUrl || item.share_url || item.permalink || item.link || item.video_url_page || item.canonical_url,
    500
  );
  if (/^https:\/\//iu.test(direct) && !/tiktokcdn|fbcdn|cdninstagram/iu.test(direct)) {
    return direct;
  }
  const id = cleanStr(item.aweme_id || item.video_id || item.videoId || item.shortcode || item.code || item.post_id || item.id, 120);
  const handle = cleanStr(item.author?.unique_id || item.author?.uniqueId || item.author?.username || item.owner?.username || item.channelHandle || item.username, 80).replace(/^@+/u, '');
  if (!id) return '';
  if (platform === 'tiktok_vn') return handle ? `https://www.tiktok.com/@${handle}/video/${id}` : `https://www.tiktok.com/video/${id}`;
  if (platform === 'douyin') return `https://www.douyin.com/video/${id}`;
  if (platform === 'instagram_reels') return `https://www.instagram.com/reel/${id}/`;
  if (platform === 'facebook_reels') return `https://www.facebook.com/reel/${id}/`;
  if (platform === 'youtube_shorts') return `https://www.youtube.com/shorts/${id}`;
  if (platform === 'threads') return handle ? `https://www.threads.net/@${handle}/post/${id}` : `https://www.threads.net/t/${id}`;
  return '';
}

export function normalizeMonidItemsToClips(output, platform, { searchQuery = '', endpointTag = '' } = {}) {
  const rawItems = extractRawItemsFromMonidOutput(output);
  const clips = [];
  const seenUrls = new Set();

  for (const item of rawItems) {
    const sourceUrl = buildCanonicalClipUrl(platform, item);
    if (!sourceUrl || seenUrls.has(sourceUrl)) continue;
    seenUrls.add(sourceUrl);

    const stats = item.statistics || item.stats || item.metrics || item.engagement || {};
    let views = toInt(
      stats.play_count ?? stats.playCount ?? stats.views ?? stats.view_count ?? stats.viewCount
      ?? item.playCount ?? item.play_count ?? item.videoPlayCount ?? item.views ?? item.viewCount ?? item.view_count
    );
    if (views === 0 && typeof item.relative_time_text === 'string') {
      const relViewMatch = /(\d+(?:\.\d+)?\s*[KMB]?)\s*views?/iu.exec(item.relative_time_text);
      if (relViewMatch) views = toInt(relViewMatch[1]);
    }
    const likes = toInt(
      stats.digg_count ?? stats.diggCount ?? stats.like_count ?? stats.likeCount ?? stats.likes ?? stats.reaction_count
      ?? item.diggCount ?? item.digg_count ?? item.likesCount ?? item.like_count ?? item.likeCount ?? item.likes ?? item.reaction_count
    );
    const comments = toInt(
      stats.comment_count ?? stats.commentCount ?? stats.comments ?? stats.reply_count
      ?? item.commentCount ?? item.comment_count ?? item.commentsCount ?? item.comments ?? item.reply_count
    );
    const shares = toInt(
      stats.share_count ?? stats.shareCount ?? stats.shares ?? stats.repost_count
      ?? item.shareCount ?? item.share_count ?? item.shares ?? item.repost_count
    );

    const rawTitle = item.desc || item.title || item.caption?.text || item.caption || item.text || item.description || item.message || item.snippet?.title || '';
    const title = cleanStr(typeof rawTitle === 'object' ? (rawTitle.text || '') : rawTitle, 220) || `${MONID_PLATFORM_SPECS[platform]?.label || platform} Viral Clip`;
    const handleRaw = item.author?.handle || item.author?.unique_id || item.author?.uniqueId || item.author?.username || item.author?.nickname || item.author?.name
      || item.author_username || item.author_name || item.authorUniqueId || item.authorNickname
      || item.channel?.handle || item.channel?.name || item.owner?.username || item.channelTitle || item.authorName || item.username || '';
    const creatorHandle = cleanStr(handleRaw, 80);

    let rawDur = Number(item.durationSeconds ?? item.duration_seconds ?? item.duration_sec ?? item.duration ?? item.video?.duration ?? item.videoDuration ?? item.lengthSeconds ?? item.durationMs ?? item.duration_ms ?? 0);
    if ((!Number.isFinite(rawDur) || rawDur <= 0) && typeof item.duration_text === 'string') {
      const dm = /^(\d+):(\d{2})(?::(\d{2}))?$/u.exec(item.duration_text.trim());
      if (dm) rawDur = dm[3] ? Number(dm[1]) * 3600 + Number(dm[2]) * 60 + Number(dm[3]) : Number(dm[1]) * 60 + Number(dm[2]);
    }
    if (!Number.isFinite(rawDur) || rawDur <= 0) rawDur = 20;
    const durationS = rawDur > 6000 ? Math.round(rawDur / 1000) : Math.round(rawDur);

    const thumbUrl = cleanStr(
      item.cover_image_url || item.cover || item.thumbnail_url || item.thumbnail || item.thumbnailUrl || item.display_url || item.displayUrl || item.thumbnail_src || item.image
      || item.video?.cover?.url_list?.[0] || item.video?.origin_cover?.url_list?.[0]
      || item.image_versions2?.candidates?.[0]?.url || item.thumbnails?.[0]?.url || '',
      2048
    );

    const videoUrl = cleanStr(
      item.video_url || item.videoUrl || item.play_url || item.playUrl || item.download_url
      || item.video?.play_addr?.url_list?.[0] || item.video?.download_addr?.url_list?.[0]
      || item.video_versions?.[0]?.url || item.media?.video_url || '',
      2048
    );

    const publishedRaw = item.postedAt ?? item.posted_at ?? item.createdUtc ?? item.created_utc
      ?? item.create_time ?? item.createTime ?? item.taken_at ?? item.taken_at_timestamp
      ?? item.publishedAt ?? item.published_at ?? item.publishedTimeText ?? item.uploadDate
      ?? item.timestamp ?? item.created_at ?? item.creation_time ?? item.publish_time ?? item.relative_time_text ?? null;

    clips.push({
      platform,
      source_url: sourceUrl,
      title,
      creator_handle: creatorHandle ? (creatorHandle.startsWith('@') ? creatorHandle : `@${creatorHandle}`) : '',
      thumb_url: thumbUrl,
      video_url: videoUrl,
      duration_s: Math.max(5, Math.min(180, durationS)),
      views,
      likes,
      comments,
      shares,
      published_at: publishedRaw,
      search_query: searchQuery,
      monid_endpoint: endpointTag,
      evidence_status: (views > 0 || likes > 0) ? 'monid_verified_live' : 'unverified_metrics',
      raw: item
    });
  }

  return clips;
}

/**
 * Recovers full untruncated cover thumbnail and direct playable video URLs from a stored clip's
 * raw payload (including older rows where thumb_url was truncated at 500 chars before v0.55.0).
 */
export function extractClipMediaUrls(rawObj, fallbackThumbUrl = '') {
  const outer = rawObj && typeof rawObj === 'object' ? rawObj : {};
  const inner = outer.raw && typeof outer.raw === 'object' ? outer.raw : outer;
  const pickUrl = (list) => {
    for (const candidate of list) {
      if (typeof candidate === 'string') {
        const trimmed = candidate.trim();
        if (trimmed && (/^https:\/\//iu.test(trimmed) || /^\/angle-media\//u.test(trimmed))) {
          return trimmed.slice(0, 2048);
        }
      }
    }
    return '';
  };
  const innerThumb = pickUrl([
    inner.cover_image_url,
    inner.display_url,
    inner.displayUrl,
    inner.thumbnail_src,
    inner.thumbnail_url,
    inner.thumbnailUrl,
    inner.cover,
    inner.thumbnail,
    inner.image,
    inner.video?.cover?.url_list?.[0],
    inner.video?.origin_cover?.url_list?.[0],
    inner.image_versions2?.candidates?.[0]?.url,
    inner.thumbnails?.[0]?.url
  ]);
  const fallbackClean = typeof fallbackThumbUrl === 'string' ? fallbackThumbUrl.trim().slice(0, 2048) : '';
  const outerThumb = pickUrl([outer.thumb_url, outer.thumbUrl]);
  // Prefer full untruncated inner cover over 500-char truncated legacy thumb_url
  const thumbUrl = (/^\/angle-media\//u.test(fallbackClean) ? fallbackClean : '')
    || innerThumb
    || (outerThumb.length > fallbackClean.length ? outerThumb : fallbackClean)
    || outerThumb;

  const videoUrl = pickUrl([
    inner.video_url,
    inner.videoUrl,
    inner.play_url,
    inner.playUrl,
    inner.download_url,
    inner.video?.play_addr?.url_list?.[0],
    inner.video?.download_addr?.url_list?.[0],
    inner.video_versions?.[0]?.url,
    inner.media?.video_url,
    outer.video_url,
    outer.videoUrl
  ]);

  return { thumbUrl, videoUrl };
}

async function monidFetchJson(path, apiKey, { method = 'GET', body = null, fetchImpl = fetch } = {}) {
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    Accept: 'application/json'
  };
  const init = { method, headers };
  if (body !== null) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const res = await fetchImpl(`${MONID_API_BASE}${path}`, init);
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

export async function monidWhoami(apiKey, { fetchImpl = fetch } = {}) {
  const key = String(apiKey || '').trim();
  if (!key) return { ok: false, configured: false, error: 'monid_key_missing' };
  const res = await monidFetchJson('/v1/auth/whoami', key, { method: 'GET', fetchImpl });
  if (!res.ok) {
    return { ok: false, configured: true, status: res.status, error: res.data?.error || `monid_http_${res.status}` };
  }
  return {
    ok: true,
    configured: true,
    identity: res.data
  };
}

export async function monidDiscover(apiKey, query, { limit = 6, minScore = 0.25, fetchImpl = fetch } = {}) {
  const res = await monidFetchJson('/v1/discover', apiKey, {
    method: 'POST',
    body: { query: cleanStr(query, 240), limit, minScore },
    fetchImpl
  });
  if (!res.ok) return { ok: false, status: res.status, endpoints: [], error: res.data?.error || `discover_http_${res.status}` };
  const list = Array.isArray(res.data?.results) ? res.data.results
    : Array.isArray(res.data?.endpoints) ? res.data.endpoints
      : Array.isArray(res.data?.data) ? res.data.data
        : [];
  return { ok: true, endpoints: list };
}

export async function monidRunAndPoll(apiKey, { provider, endpoint, input = {} }, { fetchImpl = fetch, maxPollAttempts = 18, pollDelayMs = 1500 } = {}) {
  const runRes = await monidFetchJson('/v1/run', apiKey, {
    method: 'POST',
    body: { provider, endpoint, input },
    fetchImpl
  });
  if (!runRes.ok && runRes.status !== 202) {
    return {
      ok: false,
      status: runRes.status,
      costUsd: 0,
      output: null,
      error: runRes.data?.message || runRes.data?.error || `monid_run_http_${runRes.status}`
    };
  }

  let payload = runRes.data || {};
  const runId = payload.runId || payload.id;

  // Poll async providers (e.g. HTTP 202 / RUNNING / PENDING — EveryInfra Douyin often takes 14–18s)
  if ((runRes.status === 202 || ['PENDING', 'RUNNING', 'QUEUED'].includes(String(payload.status || '').toUpperCase())) && runId) {
    for (let i = 0; i < maxPollAttempts; i++) {
      if (pollDelayMs > 0) await new Promise((r) => setTimeout(r, pollDelayMs));
      const poll = await monidFetchJson(`/v1/runs/${encodeURIComponent(runId)}`, apiKey, { method: 'GET', fetchImpl });
      if (!poll.ok) break;
      payload = poll.data || payload;
      const st = String(payload.status || '').toUpperCase();
      if (['COMPLETED', 'SUCCEEDED', 'SUCCESS', 'DONE'].includes(st)) break;
      if (['FAILED', 'ERROR', 'BLOCKED', 'CANCELED', 'CANCELLED'].includes(st)) {
        return {
          ok: false,
          status: poll.status,
          runId,
          costUsd: Number(payload.price?.amount?.value ?? payload.costUsd ?? 0) || 0,
          output: null,
          error: payload.reason || payload.error || `monid_run_${st.toLowerCase()}`
        };
      }
    }
    const finalStatus = String(payload.status || '').toUpperCase();
    if (['PENDING', 'RUNNING', 'QUEUED'].includes(finalStatus)) {
      return {
        ok: false,
        status: 504,
        runId,
        costUsd: Number(payload.price?.amount?.value ?? payload.cost?.value ?? payload.costUsd ?? 0) || 0,
        output: null,
        error: `monid_run_timeout_${finalStatus.toLowerCase()}`
      };
    }
  }

  const costUsd = Number(payload.price?.amount?.value ?? payload.cost?.value ?? payload.costUsd ?? 0) || 0;
  let output = payload.output ?? payload.result ?? payload.data ?? payload;

  // Monid SFS large-payload offloading: automatically fetch signed sfs.monid.ai JSON files
  const sfsUrl = typeof output?.data?.download_link === 'string' ? output.data.download_link
    : typeof output?.download_link === 'string' ? output.download_link : '';
  if (/^https:\/\/sfs\.monid\.ai\//iu.test(sfsUrl)) {
    try {
      const sfsRes = await fetchImpl(sfsUrl, { method: 'GET', headers: { Accept: 'application/json' } });
      if (sfsRes.ok) {
        const sfsData = await sfsRes.json().catch(() => null);
        if (sfsData && typeof sfsData === 'object') output = sfsData;
      }
    } catch {
      // Fall back to inline output if signed file download fails
    }
  }

  return { ok: true, status: 200, runId, costUsd, output };
}

function buildFieldBag(schemaProps = {}, keyword = '') {
  const bag = {};
  const keys = Object.keys(schemaProps || {});
  const kwKeys = ['keyword', 'query', 'q', 'search', 'topic', 'hashtag', 'searchTerms', 'keywords'];
  const matchedKey = kwKeys.find((k) => keys.includes(k));
  if (!matchedKey) return null;
  const propType = schemaProps[matchedKey]?.type;
  if (propType === 'array') bag[matchedKey] = [keyword];
  else bag[matchedKey] = matchedKey === 'hashtag' || matchedKey === 'topic' ? keyword.replace(/^#+/u, '').replace(/\s+/gu, '') : keyword;
  for (const lk of ['limit', 'count', 'maxItems', 'maxResults']) {
    if (keys.includes(lk)) bag[lk] = 10;
  }
  return bag;
}

function buildGenericDiscoverInput(inspectData = {}, keyword = '') {
  const inp = inspectData?.input || {};
  const qpProps = inp?.queryParams?.properties;
  const bodyProps = inp?.body?.properties;
  const out = {};
  if (qpProps && typeof qpProps === 'object') {
    const qp = buildFieldBag(qpProps, keyword);
    if (qp) out.queryParams = qp;
  }
  if (bodyProps && typeof bodyProps === 'object') {
    const bd = buildFieldBag(bodyProps, keyword);
    if (bd) out.body = bd;
  }
  if (out.queryParams || out.body) return out;
  const flatProps = inspectData?.inputSchema?.properties || inp?.properties || {};
  const flat = buildFieldBag(flatProps, keyword);
  return flat || null;
}

/**
 * Crawls real verified viral clips across selected platforms via Monid.ai,
 * applies Freshness Gate (maxAgeDays) + Mega/High-Engagement Viral Gate (minViews / minLikes),
 * respects a hard USD spend cap, and returns ranked fresh winners plus transparent rejection counts.
 */
export async function crawlMultiPlatformViaMonid({
  apiKey,
  product = {},
  platforms = ['tiktok_vn', 'douyin', 'instagram_reels', 'facebook_reels', 'youtube_shorts', 'threads'],
  keywordsByPlatform = {},
  maxAgeDays = 90,
  minViews = 50_000,
  minLikes = 2_000,
  maxBudgetUsd = 0.25,
  fetchImpl = fetch,
  pollDelayMs = 1500
} = {}) {
  const key = String(apiKey || '').trim();
  if (!key) {
    return { ok: false, error: 'monid_key_missing', message: 'Chưa cấu hình Monid API Key (MONID_API_KEY).' };
  }

  const selectedPlatforms = (Array.isArray(platforms) ? platforms : MONID_SUPPORTED_PLATFORMS)
    .filter((p) => MONID_SUPPORTED_PLATFORMS.includes(p));
  const targetPlatforms = selectedPlatforms.length ? selectedPlatforms : ['tiktok_vn', 'douyin', 'instagram_reels', 'facebook_reels'];

  const vnTerm = cleanStr(product.name || product.skuName || 'sản phẩm', 80);
  const enTerm = cleanStr(product.englishName || product.name || 'viral product', 80);
  const zhTerm = cleanStr(product.chineseKeyword || enTerm, 80);

  let spentUsd = 0;
  const budgetCap = Math.max(0.01, Math.min(2.0, Number(maxBudgetUsd) || 0.25));
  const passedClips = [];
  const rejectedClips = [];
  const platformLogs = {};

  for (const plat of targetPlatforms) {
    if (spentUsd >= budgetCap) {
      platformLogs[plat] = { status: 'skipped_budget_cap', scanned: 0, passed: 0, rejectedOutdated: 0, rejectedLowEng: 0, costUsd: 0 };
      continue;
    }

    const spec = MONID_PLATFORM_SPECS[plat];
    const defaultKw = plat === 'douyin' ? zhTerm : (plat === 'tiktok_vn' || plat === 'facebook_reels' ? vnTerm : enTerm);
    const kw = cleanStr(keywordsByPlatform[plat] || defaultKw, 100);
    let rawClips = [];
    let usedEndpoint = '';
    let platCost = 0;
    const errors = [];

    // 1. Try curated low-cost / free Monid endpoints first (verified live queryParams/body schemas)
    for (const candidate of spec.preferredEndpoints) {
      if (spentUsd >= budgetCap) break;
      const run = await monidRunAndPoll(key, {
        provider: candidate.provider,
        endpoint: candidate.endpoint,
        input: candidate.inputBuilder(kw, { maxAgeDays })
      }, { fetchImpl, pollDelayMs });
      platCost += run.costUsd || 0;
      spentUsd += run.costUsd || 0;
      if (run.ok) {
        const parsed = normalizeMonidItemsToClips(run.output, plat, {
          searchQuery: kw,
          endpointTag: `${candidate.provider}${candidate.endpoint}`
        });
        if (parsed.length) {
          rawClips = parsed;
          usedEndpoint = `${candidate.provider}${candidate.endpoint}`;
          break;
        }
      } else {
        errors.push(`${candidate.provider}${candidate.endpoint}: ${run.error}`);
      }
    }

    // 2. Dynamic /v1/discover failover if curated endpoints returned empty/degraded (keyword-targeted endpoints ONLY)
    if (!rawClips.length && spentUsd < budgetCap) {
      const disc = await monidDiscover(key, spec.discoverQuery, { limit: 4, fetchImpl });
      if (disc.ok && disc.endpoints.length) {
        const affordable = disc.endpoints
          .filter((ep) => {
            const epPath = String(ep?.endpoint || ep?.path || '');
            if (/trending/i.test(epPath)) return false; // Never pull off-topic global trending feeds
            const pVal = Number(ep?.price?.amount?.value ?? ep?.priceValue ?? 0);
            return !Number.isFinite(pVal) || pVal <= 0.02;
          })
          .slice(0, 2);
        for (const ep of affordable) {
          if (spentUsd >= budgetCap) break;
          const prov = ep.provider || ep.providerSlug;
          const epPath = ep.endpoint || ep.path;
          if (!prov || !epPath) continue;
          const ins = await monidFetchJson('/v1/inspect', key, { method: 'POST', body: { provider: prov, endpoint: epPath }, fetchImpl });
          const dynInput = buildGenericDiscoverInput(ins.data || {}, kw);
          if (!dynInput) continue;
          const run = await monidRunAndPoll(key, { provider: prov, endpoint: epPath, input: dynInput }, { fetchImpl, pollDelayMs });
          platCost += run.costUsd || 0;
          spentUsd += run.costUsd || 0;
          if (run.ok) {
            const parsed = normalizeMonidItemsToClips(run.output, plat, {
              searchQuery: kw,
              endpointTag: `${prov}${epPath}`
            });
            if (parsed.length) {
              rawClips = parsed;
              usedEndpoint = `${prov}${epPath}`;
              break;
            }
          }
        }
      }
    }

    // 3. Apply Freshness Gate + High-View / Mega-Engagement Viral Gate strictly
    let pPassed = 0;
    let pOutdated = 0;
    let pLowEng = 0;
    let pUnverified = 0;

    for (const c of rawClips) {
      const gate = evaluateFreshViralGate(c, { maxAgeDays, minViews, minLikes });
      const enriched = {
        ...c,
        viral_tier: gate.viralTier,
        viral_pass: gate.viralPass,
        published_at: gate.publishedAt,
        age_days: gate.ageDays,
        engagement_rate: gate.engagementRate,
        velocity_score: gate.velocityScore,
        reject_reason: gate.rejectReason,
        crawl_cost_usd: Number(platCost.toFixed(6))
      };
      if (gate.viralPass) {
        passedClips.push(enriched);
        pPassed += 1;
      } else {
        rejectedClips.push(enriched);
        if (gate.viralTier === 'rejected_outdated') pOutdated += 1;
        else if (gate.viralTier === 'rejected_low_engagement') pLowEng += 1;
        else pUnverified += 1;
      }
    }

    platformLogs[plat] = {
      status: usedEndpoint ? 'ok' : (errors.length ? 'no_results_fallback_exhausted' : 'empty'),
      keyword: kw,
      endpoint: usedEndpoint || null,
      scanned: rawClips.length,
      passed: pPassed,
      rejectedOutdated: pOutdated,
      rejectedLowEng: pLowEng,
      unverified: pUnverified,
      costUsd: Number(platCost.toFixed(6)),
      errors: errors.slice(0, 3)
    };
  }

  passedClips.sort((a, b) => (b.velocity_score - a.velocity_score) || (b.views - a.views) || (b.likes - a.likes));

  return {
    ok: true,
    filters: { maxAgeDays, minViews, minLikes, maxBudgetUsd: budgetCap },
    totalScanned: passedClips.length + rejectedClips.length,
    totalPassed: passedClips.length,
    totalRejectedOutdated: rejectedClips.filter((c) => c.viral_tier === 'rejected_outdated').length,
    totalRejectedLowEngagement: rejectedClips.filter((c) => c.viral_tier === 'rejected_low_engagement').length,
    totalCostUsd: Number(spentUsd.toFixed(6)),
    byPlatform: platformLogs,
    clips: passedClips,
    rejectedSample: rejectedClips.slice(0, 10)
  };
}
