/**
 * Cloudflare Worker API for:
 *  1. Product-Specific Multi-Platform Viral Deep Research (TikTok VN, Douyin, IG Reels, FB Reels)
 *  2. Winner Clone Multi-Variant Duplicator + Demo Preview + Multi-Select Batch Production
 *  3. Versioned Scoped Taste Learning Rules (Advisor Claude Opus 5.5 -> Independent Approval -> Rollback)
 *
 * Supports explicit Dual-Brain Orchestration:
 *  - mcp_neo_high : Creative Director = Abu (Neo High) + Taste Advisor = Claude Opus 5.5 -> Hydrogen/Flash Designers (MCP)
 *  - cloud_opus   : Creative Director = Claude Opus 5.5 (Cloud) -> Cloud Sub-Agents (Gemini Flash + Media Workers)
 */

import {
  CREATIVE_TASTE_V6_ARCHETYPES,
  DEFAULT_OPUS_TASTE_RULES,
  PLATFORM_LABELS,
  SOCIAL_PLAN_PORTFOLIO_POLICY,
  SUPPORTED_VIRAL_PLATFORMS,
  buildBatchProductionPlan,
  buildProductViralSearchQueries,
  buildWinnerVariantBlueprints,
  normalizeOrchestrationMode,
  normalizePlatformId,
  resolveOrchestrationPlan,
  scoreProductViralClip,
  validateTasteRuleApproval
} from '../integrations/viral-radar-and-variant-engine.mjs';
import {
  MONID_SUPPORTED_PLATFORMS,
  crawlMultiPlatformViaMonid,
  evaluateFreshViralGate,
  extractClipMediaUrls,
  monidWhoami
} from '../integrations/monid-social-radar.mjs';
import { buildOpusReaVideoSystemBrief } from '../integrations/rea-video-clone.mjs';
import { withProviderCredentials } from './provider-credentials.mjs';

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'private, no-store, max-age=0'
};

const MAX_BODY_BYTES = 262_144;
const MAX_SOCIAL_PROXY_BYTES = 67_108_864;
const MAX_CACHED_THUMB_BYTES = 260_000;
const VALID_CLIP_URL_RE = /^https:\/\/(?:[a-z0-9-]+\.)?(?:tiktok\.com|douyin\.com|iesdouyin\.com|instagram\.com|facebook\.com|fb\.watch|youtube\.com|youtu\.be|threads\.net|threads\.com)\/\S+/iu;
const SAFE_LOCAL_ANGLE_THUMB_RE = /^\/angle-media\/[A-Za-z0-9_-]{4,80}\.(?:jpg|jpeg|webp|png|avif)$/u;
const ALLOWED_SOCIAL_MEDIA_HOST_RE = /(?:^|\.)(?:douyinpic\.com|douyinvod\.com|byteimg\.com|bytedance\.com|snssdk\.com|zjcdn\.com|amemv\.com|cdninstagram\.com|fbcdn\.net|tiktokcdn\.com|tiktokcdn-us\.com|tiktokcdn-eu\.com|tiktokv\.com|ytimg\.com|ggpht\.com|googlevideo\.com)$/iu;
const CACHED_THUMB_DATA_URL_RE = /^data:(image\/(?:jpeg|jpg|png|webp|avif|gif));base64,([A-Za-z0-9+/=]+)$/u;
const encoder = new TextEncoder();

function bytesToBase64(bytes) {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function decodeCachedThumbDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) return null;
  const m = CACHED_THUMB_DATA_URL_RE.exec(dataUrl.trim());
  if (!m) return null;
  try {
    const bin = atob(m[2]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    return { contentType: m[1], bytes };
  } catch {
    return null;
  }
}

async function fetchSocialImageBytes(fetchImpl, targetUrl, platform, timeoutMs = 4500) {
  if (!isAllowedSocialMediaUrl(targetUrl)) return null;
  let currentUrl = targetUrl;
  let upstream = null;
  for (let hop = 0; hop < 3; hop += 1) {
    const parsedUrl = new URL(currentUrl);
    const referer = platformMediaReferer(platform, parsedUrl.hostname);
    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'image/webp,image/jpeg,image/png,image/avif,image/*;q=0.9,*/*;q=0.5'
    };
    if (referer) headers.Referer = referer;
    const init = { method: 'GET', headers, redirect: 'manual' };
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' && timeoutMs > 0) {
      init.signal = AbortSignal.timeout(timeoutMs);
    }
    upstream = await fetchImpl(currentUrl, init).catch(() => null);
    if (!upstream) return null;
    if (upstream.status >= 300 && upstream.status < 400) {
      const loc = upstream.headers.get('Location');
      if (!loc) return null;
      const nextUrl = new URL(loc, currentUrl).toString();
      if (!isAllowedSocialMediaUrl(nextUrl)) return null;
      currentUrl = nextUrl;
      continue;
    }
    break;
  }
  if (!upstream || !upstream.ok) return { ok: false, status: upstream?.status || 502 };
  const rawCt = (upstream.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (!/^image\/(?:jpeg|jpg|png|webp|avif|gif)$/u.test(rawCt)) return { ok: false, status: 502, error: 'clip_media_type_invalid' };
  const buf = await upstream.arrayBuffer();
  const bytes = new Uint8Array(buf);
  if (!bytes.byteLength || bytes.byteLength > MAX_SOCIAL_PROXY_BYTES) return { ok: false, status: 502 };
  const dataUrl = bytes.byteLength <= MAX_CACHED_THUMB_BYTES ? `data:${rawCt};base64,${bytesToBase64(bytes)}` : '';
  return { ok: true, status: 200, contentType: rawCt, bytes, dataUrl };
}

function collectFallbackThumbCandidates(rawParsed, primaryThumb) {
  const inner = rawParsed?.raw && typeof rawParsed.raw === 'object' ? rawParsed.raw : rawParsed;
  const rawList = [
    primaryThumb,
    inner?.cover_image_url,
    inner?.thumbnailUrl,
    inner?.origin_cover,
    inner?.cover,
    inner?.display_url,
    inner?.author_avatar_url,
    rawParsed?.thumb_url
  ];
  const seen = new Set();
  const out = [];
  for (const cand of rawList) {
    const s = typeof cand === 'string' ? cand.trim() : '';
    if (!s || seen.has(s)) continue;
    seen.add(s);
    if (isAllowedSocialMediaUrl(s)) out.push(s);
  }
  return out;
}

export function isAllowedSocialMediaUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    return ALLOWED_SOCIAL_MEDIA_HOST_RE.test(parsed.hostname);
  } catch {
    return false;
  }
}

function platformMediaReferer(platform, hostname) {
  const host = String(hostname || '').toLowerCase();
  if (platform === 'douyin' || /douyin|byteimg|zjcdn|amemv/u.test(host)) return 'https://www.douyin.com/';
  if (platform === 'tiktok_vn' || /tiktok/u.test(host)) return 'https://www.tiktok.com/';
  if (platform === 'instagram_reels' || /instagram/u.test(host)) return 'https://www.instagram.com/';
  if (platform === 'facebook_reels' || /fbcdn/u.test(host)) return 'https://www.facebook.com/';
  if (platform === 'youtube_shorts' || /ytimg|googlevideo|ggpht/u.test(host)) return 'https://www.youtube.com/';
  return '';
}

async function proxyClipMedia(request, env, clipId) {
  const safeId = requiredId(clipId, 'clipId');
  const url = new URL(request.url);
  const kind = url.searchParams.get('kind') === 'video' ? 'video' : 'thumb';
  const row = await env.AUTH_DB.prepare(
    'SELECT id, platform, source_url, thumb_url, raw_json, cached_thumb_data_url FROM product_viral_clips WHERE id = ?'
  ).bind(safeId).first().catch(async () => (
    env.AUTH_DB.prepare(
      'SELECT id, platform, source_url, thumb_url, raw_json FROM product_viral_clips WHERE id = ?'
    ).bind(safeId).first()
  ));
  if (!row) return json({ error: 'clip_not_found' }, 404);

  const method = request.method === 'HEAD' ? 'HEAD' : 'GET';

  // Fast instant zero-expiry path for persisted D1 cover thumbnails
  if (kind === 'thumb' && row.cached_thumb_data_url) {
    const cached = decodeCachedThumbDataUrl(row.cached_thumb_data_url);
    if (cached) {
      return new Response(method === 'HEAD' ? null : cached.bytes, {
        status: 200,
        headers: {
          'Content-Type': cached.contentType,
          'Content-Length': String(cached.bytes.byteLength),
          'Cache-Control': 'private, max-age=86400',
          'X-Content-Type-Options': 'nosniff',
          'X-CHL-Thumb-Cache': 'hit'
        }
      });
    }
  }

  const rawParsed = safeParse(row.raw_json, {});
  const { thumbUrl, videoUrl } = extractClipMediaUrls(rawParsed, row.thumb_url || '');
  const target = kind === 'video' ? videoUrl : thumbUrl;
  if (!target) return json({ error: 'clip_media_unavailable' }, 404);

  if (kind === 'thumb' && SAFE_LOCAL_ANGLE_THUMB_RE.test(target)) {
    return new Response(null, { status: 302, headers: { Location: target } });
  }
  if (!isAllowedSocialMediaUrl(target)) {
    return json({ error: 'clip_media_host_blocked' }, 403);
  }

  const fetchImpl = env.__socialMediaFetch || fetch;

  // Thumbnails: fetch, validate, persist into D1 cached_thumb_data_url so signed CDN URLs never expire!
  if (kind === 'thumb' && method === 'GET') {
    const candidates = collectFallbackThumbCandidates(rawParsed, target);
    let lastStatus = 502;
    let lastErr = 'clip_media_upstream_failed';
    for (const cand of candidates) {
      const resImg = await fetchSocialImageBytes(fetchImpl, cand, row.platform, 5500);
      if (resImg?.ok) {
        if (resImg.dataUrl) {
          await env.AUTH_DB.prepare(
            'UPDATE product_viral_clips SET cached_thumb_data_url = ? WHERE id = ?'
          ).bind(resImg.dataUrl, safeId).run().catch(() => {});
        }
        return new Response(resImg.bytes, {
          status: 200,
          headers: {
            'Content-Type': resImg.contentType,
            'Content-Length': String(resImg.bytes.byteLength),
            'Cache-Control': 'private, max-age=86400',
            'X-Content-Type-Options': 'nosniff',
            'X-CHL-Thumb-Cache': resImg.dataUrl ? 'filled' : 'pass'
          }
        });
      }
      if (resImg?.status) lastStatus = resImg.status;
      if (resImg?.error) lastErr = resImg.error;
    }

    // Free official public TikTok oEmbed recovery when signed TikTok CDN thumbnail expired (403/410)
    if (row.platform === 'tiktok_vn' && row.source_url && !env.__socialMediaFetch) {
      try {
        const oe = await fetchImpl(`https://www.tiktok.com/oembed?url=${encodeURIComponent(row.source_url)}`, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
          signal: typeof AbortSignal?.timeout === 'function' ? AbortSignal.timeout(4000) : undefined
        });
        if (oe.ok) {
          const oeJson = await oe.json().catch(() => null);
          const freshThumb = typeof oeJson?.thumbnail_url === 'string' ? oeJson.thumbnail_url.trim() : '';
          if (freshThumb && isAllowedSocialMediaUrl(freshThumb)) {
            const recovered = await fetchSocialImageBytes(fetchImpl, freshThumb, row.platform, 5000);
            if (recovered?.ok) {
              if (recovered.dataUrl) {
                await env.AUTH_DB.prepare(
                  'UPDATE product_viral_clips SET thumb_url = ?, cached_thumb_data_url = ? WHERE id = ?'
                ).bind(freshThumb.slice(0, 2048), recovered.dataUrl, safeId).run().catch(() => {});
              }
              return new Response(recovered.bytes, {
                status: 200,
                headers: {
                  'Content-Type': recovered.contentType,
                  'Content-Length': String(recovered.bytes.byteLength),
                  'Cache-Control': 'private, max-age=86400',
                  'X-Content-Type-Options': 'nosniff',
                  'X-CHL-Thumb-Cache': 'oembed_recovered'
                }
              });
            }
          }
        }
      } catch {}
    }

    if (lastErr === 'clip_media_type_invalid') {
      return json({ error: 'clip_media_type_invalid' }, 502);
    }
    return json({ error: 'clip_media_upstream_failed', upstreamStatus: lastStatus }, 502);
  }

  const rangeHdr = request.headers.get('Range');
  let currentUrl = target;
  let upstream = null;

  // Follow at most 2 CDN edge redirects strictly inside ALLOWED_SOCIAL_MEDIA_HOST_RE
  for (let hop = 0; hop < 3; hop += 1) {
    const parsedUrl = new URL(currentUrl);
    const referer = platformMediaReferer(row.platform, parsedUrl.hostname);
    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: kind === 'video' ? 'video/mp4,video/webm,video/*;q=0.9,*/*;q=0.5' : 'image/avif,image/webp,image/jpeg,image/png,image/*;q=0.9,*/*;q=0.5'
    };
    if (referer) headers.Referer = referer;
    if (kind === 'video' && rangeHdr && /^bytes=\d*-\d*$/u.test(rangeHdr.trim())) {
      headers.Range = rangeHdr.trim();
    }
    upstream = await fetchImpl(currentUrl, { method, headers, redirect: 'manual' });
    if (upstream.status >= 300 && upstream.status < 400) {
      const loc = upstream.headers.get('Location');
      if (!loc) return json({ error: 'clip_media_redirect_invalid' }, 502);
      const nextUrl = new URL(loc, currentUrl).toString();
      if (!isAllowedSocialMediaUrl(nextUrl)) {
        return json({ error: 'clip_media_redirect_blocked' }, 502);
      }
      currentUrl = nextUrl;
      continue;
    }
    break;
  }

  if (!upstream || (!upstream.ok && upstream.status !== 206)) {
    return json({ error: 'clip_media_upstream_failed', upstreamStatus: upstream?.status || 502 }, 502);
  }
  const rawCt = (upstream.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  const isImageCt = /^image\/(?:jpeg|jpg|png|webp|avif|gif)$/u.test(rawCt);
  const isVideoCt = /^video\/(?:mp4|webm|quicktime)$/u.test(rawCt) || (kind === 'video' && rawCt === 'application/octet-stream');
  if (kind === 'thumb' && !isImageCt) {
    return json({ error: 'clip_media_type_invalid' }, 502);
  }
  if (kind === 'video' && !isVideoCt) {
    return json({ error: 'clip_media_type_invalid' }, 502);
  }
  const len = Number(upstream.headers.get('Content-Length') || 0);
  if (Number.isFinite(len) && len > MAX_SOCIAL_PROXY_BYTES) {
    return json({ error: 'clip_media_too_large' }, 502);
  }

  const outHeaders = new Headers({
    'Content-Type': rawCt === 'application/octet-stream' ? 'video/mp4' : rawCt,
    'Cache-Control': 'private, max-age=1800',
    'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff'
  });
  const cl = upstream.headers.get('Content-Length');
  const cr = upstream.headers.get('Content-Range');
  if (cl) outHeaders.set('Content-Length', cl);
  if (upstream.status === 206 && cr) outHeaders.set('Content-Range', cr);

  return new Response(method === 'HEAD' ? null : upstream.body, {
    status: upstream.status === 206 ? 206 : 200,
    headers: outHeaders
  });
}

const json = (payload, status = 200) => new Response(JSON.stringify(payload), { status, headers: JSON_HEADERS });
const nowSeconds = () => Math.floor(Date.now() / 1000);
const safeParse = (raw, fallback = null) => { try { return JSON.parse(raw); } catch { return fallback; } };
const allRows = async (stmt) => { const r = await stmt.all(); return r?.results ?? r ?? []; };

function cleanStr(val, maxLen = 240) {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function requiredId(val, field = 'projectId') {
  if (typeof val !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/u.test(val)) {
    const err = new Error(`${field} is invalid.`);
    err.code = 'validation_failed';
    err.status = 400;
    throw err;
  }
  return val;
}

async function readJson(request) {
  const ct = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (ct !== 'application/json') {
    const err = new Error('Content-Type application/json is required.');
    err.code = 'content_type_required';
    err.status = 415;
    throw err;
  }
  const text = await request.text();
  if (encoder.encode(text).byteLength > MAX_BODY_BYTES) {
    const err = new Error('Payload too large.');
    err.code = 'request_too_large';
    err.status = 413;
    throw err;
  }
  const parsed = safeParse(text, null);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    const err = new Error('Body must be a JSON object.');
    err.code = 'invalid_json';
    err.status = 400;
    throw err;
  }
  return parsed;
}

export async function ensureProductViralAndVariantTables(env) {
  if (!env?.AUTH_DB) {
    const err = new Error('Database is not configured.');
    err.code = 'database_not_configured';
    err.status = 503;
    throw err;
  }
  await env.AUTH_DB.prepare(`CREATE TABLE IF NOT EXISTS product_viral_clips (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    platform TEXT NOT NULL,
    source_url TEXT NOT NULL,
    title TEXT NOT NULL,
    creator_handle TEXT,
    thumb_url TEXT,
    duration_s REAL NOT NULL DEFAULT 15,
    views INTEGER NOT NULL DEFAULT 0,
    likes INTEGER NOT NULL DEFAULT 0,
    comments INTEGER NOT NULL DEFAULT 0,
    shares INTEGER NOT NULL DEFAULT 0,
    viral_tier TEXT NOT NULL DEFAULT 'high_viral',
    angle_id TEXT NOT NULL DEFAULT 'A9',
    hook_pattern TEXT,
    fit_score INTEGER NOT NULL DEFAULT 70,
    fit_reason TEXT,
    evidence_status TEXT NOT NULL DEFAULT 'research_cited',
    orchestration_mode TEXT NOT NULL DEFAULT 'mcp_neo_high',
    director_model TEXT NOT NULL DEFAULT 'Abu · Neo High (MCP)',
    advisor_model TEXT NOT NULL DEFAULT 'Claude Opus 5.5 (Kongming Advisor)',
    search_query TEXT,
    raw_json TEXT NOT NULL DEFAULT '{}',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    published_at INTEGER,
    age_days INTEGER,
    engagement_rate REAL NOT NULL DEFAULT 0,
    monid_endpoint TEXT,
    crawl_cost_usd REAL NOT NULL DEFAULT 0,
    UNIQUE(project_id, platform, source_url)
  )`).run();

  for (const colDef of [
    'published_at INTEGER',
    'age_days INTEGER',
    'engagement_rate REAL NOT NULL DEFAULT 0',
    'monid_endpoint TEXT',
    'crawl_cost_usd REAL NOT NULL DEFAULT 0',
    'cached_thumb_data_url TEXT'
  ]) {
    try {
      await env.AUTH_DB.prepare(`ALTER TABLE product_viral_clips ADD COLUMN ${colDef}`).run();
    } catch {}
  }

  await env.AUTH_DB.prepare(`CREATE TABLE IF NOT EXISTS creative_taste_rules (
    id TEXT PRIMARY KEY,
    version INTEGER NOT NULL DEFAULT 1,
    scope TEXT NOT NULL DEFAULT 'global',
    source_advisor TEXT NOT NULL DEFAULT 'claude-opus-5.5',
    rule_title TEXT NOT NULL,
    rule_body_json TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'proposed',
    approved_by TEXT,
    eval_notes TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`).run();

  await env.AUTH_DB.prepare(`CREATE TABLE IF NOT EXISTS winner_clone_variants (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    parent_run_id TEXT NOT NULL,
    parent_video_id TEXT,
    variant_code TEXT NOT NULL,
    variation_axis TEXT NOT NULL,
    title TEXT NOT NULL,
    angle_id TEXT NOT NULL,
    angle_label TEXT NOT NULL,
    hook_text TEXT NOT NULL,
    cta_text TEXT NOT NULL,
    scene_diffs_json TEXT NOT NULL DEFAULT '[]',
    visual_style_id TEXT,
    voice_preset TEXT NOT NULL DEFAULT 'Thục Đoan',
    video_model_id TEXT NOT NULL DEFAULT 'muse-video-2-ext',
    target_duration_s REAL NOT NULL DEFAULT 25,
    est_usd REAL NOT NULL DEFAULT 0.36,
    demo_thumb_url TEXT,
    demo_video_url TEXT,
    demo_status TEXT NOT NULL DEFAULT 'blueprint_ready',
    taste_profile_version INTEGER NOT NULL DEFAULT 1,
    taste_score INTEGER NOT NULL DEFAULT 88,
    taste_notes_json TEXT NOT NULL DEFAULT '[]',
    orchestration_mode TEXT NOT NULL DEFAULT 'mcp_neo_high',
    director_model TEXT NOT NULL DEFAULT 'Abu · Neo High (MCP)',
    advisor_model TEXT NOT NULL DEFAULT 'Claude Opus 5.5 (Kongming Advisor)',
    selected INTEGER NOT NULL DEFAULT 0,
    batch_id TEXT,
    child_run_id TEXT,
    child_job_id TEXT,
    status TEXT NOT NULL DEFAULT 'blueprint_ready',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    UNIQUE(parent_run_id, variant_code)
  )`).run();
}

async function seedDefaultTasteRulesIfEmpty(env) {
  const ts = nowSeconds();
  for (const rule of DEFAULT_OPUS_TASTE_RULES) {
    await env.AUTH_DB.prepare(
      `INSERT OR IGNORE INTO creative_taste_rules
        (id, version, scope, source_advisor, rule_title, rule_body_json, status, approved_by, eval_notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      rule.id,
      rule.version,
      rule.scope,
      rule.source_advisor,
      rule.rule_title,
      JSON.stringify(rule.rule_body),
      rule.status,
      rule.approved_by,
      rule.eval_notes,
      ts,
      ts
    ).run();
  }
}

async function ensureAgentBridgeJobsTable(env) {
  await env.AUTH_DB.prepare(`CREATE TABLE IF NOT EXISTS agent_bridge_jobs (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    concept_id TEXT,
    target_agent TEXT NOT NULL,
    job_type TEXT NOT NULL DEFAULT 'concept_pack',
    status TEXT NOT NULL DEFAULT 'queued',
    priority INTEGER NOT NULL DEFAULT 50,
    payload_json TEXT NOT NULL DEFAULT '{}',
    result_json TEXT,
    asset_url TEXT,
    error_message TEXT,
    claimed_by TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    completed_at INTEGER
  )`).run();
}

async function loadProjectProductContext(env, projectId) {
  const proj = await env.AUTH_DB.prepare(
    'SELECT id, name FROM production_projects WHERE id = ?'
  ).bind(projectId).first().catch(() => null);

  let category = '';
  let keywords = [];
  let pains = [];
  let usageErgonomics = '';
  let englishName = '';
  let chineseKeyword = '';

  // Try workflow stages / handoff metadata if available (best-effort, never hardcodes any SKU)
  const handoffRow = await env.AUTH_DB.prepare(
    'SELECT payload_json FROM evg_handoffs WHERE project_id = ? ORDER BY created_at DESC LIMIT 1'
  ).bind(projectId).first().catch(() => null);

  if (handoffRow?.payload_json) {
    const h = safeParse(handoffRow.payload_json, {}) || {};
    category = cleanStr(h?.source?.category || h?.product?.category || '', 120);
    englishName = cleanStr(h?.product?.english_name || h?.source?.english_name || '', 120);
    chineseKeyword = cleanStr(h?.product?.chinese_keyword || '', 120);
    if (Array.isArray(h?.product?.keywords)) keywords.push(...h.product.keywords);
    if (Array.isArray(h?.audience?.pains)) pains.push(...h.audience.pains);
    if (h?.product?.usage_ergonomics) {
      usageErgonomics = typeof h.product.usage_ergonomics === 'string'
        ? h.product.usage_ergonomics
        : JSON.stringify(h.product.usage_ergonomics).slice(0, 260);
    }
  }

  const stageRow = await env.AUTH_DB.prepare(
    `SELECT output_json FROM workflow_stage_runs WHERE project_id = ? AND stage IN ('analyze','research') ORDER BY created_at DESC LIMIT 1`
  ).bind(projectId).first().catch(() => null);

  if (stageRow?.output_json) {
    const out = safeParse(stageRow.output_json, {}) || {};
    if (!category && typeof out.category === 'string') category = out.category.slice(0, 120);
    if (!usageErgonomics && out.usageErgonomics) {
      usageErgonomics = typeof out.usageErgonomics === 'string'
        ? out.usageErgonomics
        : JSON.stringify(out.usageErgonomics).slice(0, 260);
    }
    if (Array.isArray(out.painPoints)) pains.push(...out.painPoints.map((p) => (typeof p === 'string' ? p : p?.pain || '')).filter(Boolean));
  }

  return {
    exists: Boolean(proj),
    projectId,
    name: proj?.name || projectId,
    category,
    englishName,
    chineseKeyword,
    keywords,
    pains,
    usageErgonomics
  };
}

function serializeClip(row) {
  const rawParsed = safeParse(row.raw_json, {});
  const { thumbUrl, videoUrl } = extractClipMediaUrls(rawParsed, row.thumb_url || '');
  const hasCachedThumb = Boolean(typeof row.cached_thumb_data_url === 'string' && row.cached_thumb_data_url.startsWith('data:image/'));
  const localThumb = SAFE_LOCAL_ANGLE_THUMB_RE.test(thumbUrl) ? thumbUrl : '';
  const thumbProxyUrl = hasCachedThumb
    ? `/api/angle-radar/product-viral/media/${encodeURIComponent(row.id)}?kind=thumb`
    : (localThumb || (isAllowedSocialMediaUrl(thumbUrl) ? `/api/angle-radar/product-viral/media/${encodeURIComponent(row.id)}?kind=thumb` : ''));
  const videoProxyUrl = isAllowedSocialMediaUrl(videoUrl) ? `/api/angle-radar/product-viral/media/${encodeURIComponent(row.id)}?kind=video` : '';
  const crawledAt = Number(row.updated_at || row.created_at || 0);
  return {
    id: row.id,
    projectId: row.project_id,
    platform: row.platform,
    platformLabel: PLATFORM_LABELS[row.platform] || row.platform,
    sourceUrl: row.source_url,
    title: row.title,
    creatorHandle: row.creator_handle || '',
    thumbUrl: thumbUrl || row.thumb_url || '',
    thumbProxyUrl,
    hasCachedThumb,
    videoProxyUrl,
    hasInlineVideo: Boolean(videoProxyUrl),
    durationS: Number(row.duration_s || 15),
    views: Number(row.views || 0),
    likes: Number(row.likes || 0),
    comments: Number(row.comments || 0),
    shares: Number(row.shares || 0),
    viralTier: row.viral_tier,
    viralPass: row.viral_tier === 'mega_viral' || row.viral_tier === 'high_viral',
    angleId: row.angle_id,
    hookPattern: row.hook_pattern || '',
    fitScore: Number(row.fit_score || 0),
    fitReason: row.fit_reason || '',
    evidenceStatus: row.evidence_status,
    orchestrationMode: row.orchestration_mode,
    directorModel: row.director_model,
    advisorModel: row.advisor_model,
    searchQuery: row.search_query || '',
    publishedAt: row.published_at != null && Number.isFinite(Number(row.published_at)) ? Number(row.published_at) : null,
    ageDays: row.age_days != null && Number.isFinite(Number(row.age_days)) ? Number(row.age_days) : null,
    engagementRate: Number(row.engagement_rate || 0),
    monidEndpoint: row.monid_endpoint || '',
    crawlCostUsd: Number(row.crawl_cost_usd || 0),
    crawledAt,
    raw: rawParsed,
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0)
  };
}

function serializeTasteRule(row) {
  return {
    id: row.id,
    version: Number(row.version || 1),
    scope: row.scope,
    sourceAdvisor: row.source_advisor,
    ruleTitle: row.rule_title,
    ruleBody: safeParse(row.rule_body_json, {}),
    status: row.status,
    approvedBy: row.approved_by || null,
    evalNotes: row.eval_notes || '',
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0)
  };
}

function serializeVariant(row) {
  return {
    id: row.id,
    projectId: row.project_id,
    parentRunId: row.parent_run_id,
    parentVideoId: row.parent_video_id || null,
    variantCode: row.variant_code,
    variationAxis: row.variation_axis,
    title: row.title,
    angleId: row.angle_id,
    angleLabel: row.angle_label,
    hookText: row.hook_text,
    ctaText: row.cta_text,
    sceneDiffs: safeParse(row.scene_diffs_json, []),
    visualStyleId: row.visual_style_id || 'tpl-product-demo-3d',
    voicePreset: row.voice_preset || 'Thục Đoan',
    videoModelId: row.video_model_id || 'muse-video-2-ext',
    targetDurationS: Number(row.target_duration_s || 25),
    estUsd: Number(row.est_usd || 0.36),
    demoThumbUrl: row.demo_thumb_url || '',
    demoVideoUrl: row.demo_video_url || '',
    demoStatus: row.demo_status || 'blueprint_ready',
    tasteProfileVersion: Number(row.taste_profile_version || 1),
    tasteScore: Number(row.taste_score || 88),
    tasteNotes: safeParse(row.taste_notes_json, []),
    orchestrationMode: row.orchestration_mode || 'mcp_neo_high',
    directorModel: row.director_model || 'Abu · Neo High (MCP)',
    advisorModel: row.advisor_model || 'Claude Opus 5.5 (Kongming Advisor)',
    selected: Number(row.selected || 0) === 1,
    batchId: row.batch_id || null,
    childRunId: row.child_run_id || null,
    childJobId: row.child_job_id || null,
    status: row.status || 'blueprint_ready',
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0)
  };
}

async function runCloudOpenRouterViralSearch(env, productCtx, queryPack) {
  const apiKey = String(env?.OPENROUTER_API_KEY || '').trim();
  if (!apiKey || env?.WORKFLOW_AI_EXECUTION_ENABLED !== 'true') {
    return { executed: false, reason: 'cloud_ai_or_openrouter_not_enabled', clips: [] };
  }
  const model = 'google/gemini-3.8-flash:online';
  const prompt = [
    `You are the Cloud Research Sub-Agent delegated by Creative Director Claude Opus 5.5.`,
    `Find REAL, verifiable high-engagement short-form videos/reels for this exact product across TikTok VN, Douyin, Instagram Reels, and Facebook Reels:`,
    `Product: ${productCtx.name}`,
    productCtx.category ? `Category: ${productCtx.category}` : '',
    productCtx.englishName ? `English term: ${productCtx.englishName}` : '',
    productCtx.chineseKeyword ? `Chinese term: ${productCtx.chineseKeyword}` : '',
    `Queries to check: ${JSON.stringify(queryPack.platforms)}`,
    `STRICT RULES:`,
    `1. ONLY output URLs directly observed in your live web search results. NEVER invent or guess URLs or metrics.`,
    `2. If likes/views are not publicly visible in search results, set likes=0 and views=0 and evidence_status="unverified_metrics".`,
    `3. Return ONLY valid JSON: {"clips":[{"platform":"tiktok_vn|douyin|instagram_reels|facebook_reels","source_url":"https://...","title":"...","creator_handle":"...","duration_s":20,"views":0,"likes":0,"comments":0,"shares":0,"hook_pattern":"...","evidence_status":"research_cited|unverified_metrics"}]}`
  ].filter(Boolean).join('\n');

  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://100videosaday.happy-candlevn.workers.dev',
        'X-Title': 'Creative Hook Lab Cloud Research Sub-Agent'
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_tokens: 2048,
        messages: [
          { role: 'system', content: 'Return strict JSON only. Never fabricate URLs or engagement metrics.' },
          { role: 'user', content: prompt }
        ]
      })
    });
    if (!res.ok) {
      return { executed: false, reason: `openrouter_http_${res.status}`, clips: [] };
    }
    const data = await res.json();
    const text = String(data?.choices?.[0]?.message?.content || '').trim();
    const jsonMatch = text.match(/\{[\s\S]*\}/u);
    const parsed = jsonMatch ? safeParse(jsonMatch[0], null) : null;
    const rawClips = Array.isArray(parsed?.clips) ? parsed.clips : [];
    const valid = rawClips.filter((c) => VALID_CLIP_URL_RE.test(String(c?.source_url || '').trim()));
    return { executed: true, model, clips: valid };
  } catch (err) {
    return { executed: false, reason: err?.message || 'openrouter_fetch_failed', clips: [] };
  }
}

async function runCloudOpusVariantDirector(env, { parentRun, productCtx, blueprints, approvedRules }) {
  if (env?.WORKFLOW_AI_EXECUTION_ENABLED !== 'true') {
    return { usedCloudOpus: false, reason: 'cloud_ai_execution_disabled', blueprints };
  }
  const openRouterKey = String(env?.OPENROUTER_API_KEY || '').trim();
  const kieKey = String(env?.KIE_API_KEY || '').trim();
  if (!openRouterKey && !kieKey) {
    return { usedCloudOpus: false, reason: 'no_opus_provider_key', blueprints };
  }

  const reaSystemBrief = buildOpusReaVideoSystemBrief({
    name: productCtx?.name,
    ergonomicGrip: productCtx?.usageErgonomics || undefined,
    physicalAnatomy: productCtx?.category ? `Category: ${productCtx.category}` : undefined
  });

  const prompt = [
    'You are Cloud Creative Director (Claude Opus 5.5). Refine these multi-variant blueprints derived from a winning cloned ad so each variant has a crisp, genuinely distinct Vietnamese hook, CTA, and scene diff while preserving S0 product truth & usage ergonomics under the REA-Video 11-class & swaps+adapt protocol.',
    `Product: ${productCtx.name}`,
    productCtx.usageErgonomics ? `Locked Usage Ergonomics: ${productCtx.usageErgonomics}` : '',
    `Parent Winner Title: ${parentRun.source_title || parentRun.sourceTitle}`,
    `Approved Taste Rules (${approvedRules.length}): ${approvedRules.map((r) => r.ruleTitle).join(' | ')}`,
    `Draft Blueprints: ${JSON.stringify(blueprints.map((b) => ({ variantCode: b.variantCode, variationAxis: b.variationAxis, angleId: b.angleId, hookText: b.hookText, ctaText: b.ctaText })))}`,
    'Return ONLY valid JSON: {"variants":[{"variantCode":"V1","title":"...","hookText":"...","ctaText":"..."}]}'
  ].filter(Boolean).join('\n');

  try {
    let text = '';
    if (kieKey) {
      const res = await fetch('https://api.kie.ai/anthropic/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': kieKey,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'claude-opus-5.5',
          max_tokens: 1800,
          temperature: 0.4,
          system: reaSystemBrief,
          messages: [{ role: 'user', content: prompt }]
        })
      });
      if (res.ok) {
        const data = await res.json();
        text = Array.isArray(data?.content) ? data.content.map((c) => c?.text || '').join('\n') : '';
      }
    }
    if (!text && openRouterKey) {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openRouterKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'anthropic/claude-opus-5.5',
          max_tokens: 1800,
          temperature: 0.4,
          messages: [
            { role: 'system', content: reaSystemBrief },
            { role: 'user', content: prompt }
          ]
        })
      });
      if (res.ok) {
        const data = await res.json();
        text = String(data?.choices?.[0]?.message?.content || '');
      }
    }
    const jsonMatch = text.match(/\{[\s\S]*\}/u);
    const parsed = jsonMatch ? safeParse(jsonMatch[0], null) : null;
    if (!Array.isArray(parsed?.variants) || !parsed.variants.length) {
      return { usedCloudOpus: false, reason: 'opus_empty_parse', blueprints };
    }
    const byCode = new Map(parsed.variants.map((v) => [String(v.variantCode || '').toUpperCase(), v]));
    const enriched = blueprints.map((bp) => {
      const patch = byCode.get(bp.variantCode.toUpperCase());
      if (!patch) return bp;
      return {
        ...bp,
        title: cleanStr(patch.title, 180) || bp.title,
        hookText: cleanStr(patch.hookText, 280) || bp.hookText,
        ctaText: cleanStr(patch.ctaText, 220) || bp.ctaText,
        tasteNotes: [...bp.tasteNotes, 'Cloud Director Claude Opus 5.5 đã tinh chỉnh kịch bản & bàn giao sub-agent.']
      };
    });
    return { usedCloudOpus: true, reason: 'ok', blueprints: enriched };
  } catch (err) {
    return { usedCloudOpus: false, reason: err?.message || 'opus_call_failed', blueprints };
  }
}

export async function handleProductViralRadar(request, env, authMode, pathname) {
  try {
    await ensureProductViralAndVariantTables(env);
    const url = new URL(request.url);
    const subPath = pathname.replace(/^\/api(?:\/integrations\/mcp)?\/angle-radar\/product-viral/u, '') || '/';

    // GET|HEAD /api/angle-radar/product-viral/media/:clipId?kind=thumb|video (same-origin SSRF-hardened proxy)
    const mediaMatch = subPath.match(/^\/media\/([A-Za-z0-9._:-]+)$/u);
    if (mediaMatch && ['GET', 'HEAD'].includes(request.method)) {
      return await proxyClipMedia(request, env, decodeURIComponent(mediaMatch[1]));
    }

    // GET /api/angle-radar/product-viral?projectId=...
    if ((subPath === '/' || subPath === '') && request.method === 'GET') {
      const projectId = requiredId(url.searchParams.get('projectId') || url.searchParams.get('project_id'), 'projectId');
      const platformFilter = cleanStr(url.searchParams.get('platform') || '', 32);
      const productCtx = await loadProjectProductContext(env, projectId);
      const queryPack = buildProductViralSearchQueries(productCtx);

      const rows = await allRows(
        platformFilter && MONID_SUPPORTED_PLATFORMS.includes(platformFilter)
          ? env.AUTH_DB.prepare(
              `SELECT * FROM product_viral_clips WHERE project_id = ? AND platform = ?
               ORDER BY CASE WHEN viral_tier IN ('mega_viral','high_viral') THEN 0 ELSE 1 END, fit_score DESC, likes DESC, updated_at DESC LIMIT 80`
            ).bind(projectId, platformFilter)
          : env.AUTH_DB.prepare(
              `SELECT * FROM product_viral_clips WHERE project_id = ?
               ORDER BY CASE WHEN viral_tier IN ('mega_viral','high_viral') THEN 0 ELSE 1 END, fit_score DESC, likes DESC, updated_at DESC LIMIT 120`
            ).bind(projectId)
      );
      const clips = rows.map(serializeClip);

      const byPlatform = {};
      for (const p of MONID_SUPPORTED_PLATFORMS) {
        const list = clips.filter((c) => c.platform === p);
        byPlatform[p] = {
          platform: p,
          label: PLATFORM_LABELS[p] || p,
          total: list.length,
          viralVerified: list.filter((c) => c.viralPass).length,
          megaCount: list.filter((c) => c.viralTier === 'mega_viral').length
        };
      }

      let runtimeEnv = env;
      let monidFromVault = false;
      try {
        runtimeEnv = await withProviderCredentials(env, ['openrouter', 'kie', 'monid']);
        monidFromVault = Boolean(runtimeEnv.MONID_API_KEY && runtimeEnv.MONID_API_KEY !== env.MONID_API_KEY);
      } catch {}
      const hasMonidKey = Boolean(String(runtimeEnv.MONID_API_KEY || '').trim());
      const monidSource = monidFromVault ? 'vault' : (Boolean(String(env.MONID_API_KEY || '').trim()) ? 'environment' : 'none');

      return json({
        ok: true,
        projectId,
        product: productCtx,
        queries: queryPack,
        total: clips.length,
        verifiedViralCount: clips.filter((c) => c.viralPass).length,
        byPlatform,
        monid: {
          configured: hasMonidKey,
          source: monidSource,
          supportedPlatforms: MONID_SUPPORTED_PLATFORMS
        },
        orchestrationOptions: {
          mcp_neo_high: resolveOrchestrationPlan('mcp_neo_high', runtimeEnv),
          cloud_opus: resolveOrchestrationPlan('cloud_opus', runtimeEnv)
        },
        clips
      });
    }

    // POST /api/angle-radar/product-viral/research (action: 'ingest' | 'run_research' | 'monid_status' | 'monid_crawl' | 'delete')
    if ((subPath === '/research' || subPath === '/ingest' || subPath === '/' || subPath === '') && request.method === 'POST') {
      const body = await readJson(request);
      const action = cleanStr(body.action || (subPath === '/ingest' ? 'ingest' : 'run_research'), 32) || 'run_research';

      let runtimeEnv = env;
      let monidFromVault = false;
      try {
        runtimeEnv = await withProviderCredentials(env, ['openrouter', 'kie', 'monid']);
        monidFromVault = Boolean(runtimeEnv.MONID_API_KEY && runtimeEnv.MONID_API_KEY !== env.MONID_API_KEY);
      } catch {}

      if (action === 'monid_status') {
        const monidKey = String(runtimeEnv.MONID_API_KEY || '').trim();
        const source = monidFromVault ? 'vault' : (Boolean(String(env.MONID_API_KEY || '').trim()) ? 'environment' : 'none');
        if (!monidKey) {
          return json({
            ok: true,
            action: 'monid_status',
            configured: false,
            verified: false,
            source: 'none',
            supportedPlatforms: MONID_SUPPORTED_PLATFORMS,
            message: 'Chưa cấu hình Monid.ai API Key (monid_live_...).'
          });
        }
        const who = await monidWhoami(monidKey, { fetchImpl: env.__monidFetch || fetch });
        return json({
          ok: true,
          action: 'monid_status',
          configured: true,
          verified: who.ok,
          source,
          supportedPlatforms: MONID_SUPPORTED_PLATFORMS,
          identity: who.identity || null,
          error: who.ok ? null : (who.error || 'monid_auth_failed')
        });
      }

      const projectId = requiredId(body.projectId || body.project_id, 'projectId');
      const orchestrationMode = normalizeOrchestrationMode(body.orchestrationMode || body.orchestration_mode || 'mcp_neo_high');
      const productCtx = await loadProjectProductContext(env, projectId);
      if (!productCtx.exists) {
        return json({ error: 'project_not_found', message: 'Project was not found.' }, 404);
      }

      // Allow caller to enrich search keywords/English/Chinese terms cleanly
      const enrichedProduct = {
        ...productCtx,
        name: cleanStr(body.productName || body.product_name, 160) || productCtx.name,
        category: cleanStr(body.category, 120) || productCtx.category,
        englishName: cleanStr(body.englishName || body.english_name, 120) || productCtx.englishName,
        chineseKeyword: cleanStr(body.chineseKeyword || body.chinese_keyword, 120) || productCtx.chineseKeyword,
        keywords: Array.isArray(body.keywords) && body.keywords.length ? body.keywords : productCtx.keywords,
        pains: Array.isArray(body.pains) && body.pains.length ? body.pains : productCtx.pains
      };
      const queryPack = buildProductViralSearchQueries(enrichedProduct);
      const ts = nowSeconds();

      if (action === 'delete') {
        const clipId = requiredId(body.clipId || body.clip_id, 'clipId');
        await env.AUTH_DB.prepare('DELETE FROM product_viral_clips WHERE id = ? AND project_id = ?').bind(clipId, projectId).run();
        return json({ ok: true, deleted: clipId });
      }

      const plan = resolveOrchestrationPlan(orchestrationMode, runtimeEnv);

      if (action === 'monid_crawl') {
        const monidKey = String(runtimeEnv.MONID_API_KEY || '').trim();
        if (!monidKey) {
          return json({
            error: 'monid_key_missing',
            message: 'Chưa nối Monid.ai API Key. Hãy dán key monid_live_... vào ô Kết nối Monid.ai (mã hóa AES-GCM Vault) rồi bấm cào lại.'
          }, 400);
        }
        const reqPlatforms = Array.isArray(body.platforms) && body.platforms.length
          ? body.platforms.map((p) => normalizePlatformId(p))
          : [...MONID_SUPPORTED_PLATFORMS];
        const maxAgeDays = Math.max(7, Math.min(365, Number(body.maxAgeDays ?? body.max_age_days ?? 90) || 90));
        const minViews = body.minViews != null || body.min_views != null
          ? Math.max(0, Number(body.minViews ?? body.min_views))
          : 50_000;
        const minLikes = body.minLikes != null || body.min_likes != null
          ? Math.max(0, Number(body.minLikes ?? body.min_likes))
          : 2_000;
        const maxBudgetUsd = Math.max(0.01, Math.min(2.0, Number(body.maxBudgetUsd ?? body.max_budget_usd ?? 0.25) || 0.25));
        const keywordsByPlatform = (body.keywordsByPlatform || body.keywords_by_platform) && typeof (body.keywordsByPlatform || body.keywords_by_platform) === 'object'
          ? (body.keywordsByPlatform || body.keywords_by_platform)
          : {};

        const crawlRes = await crawlMultiPlatformViaMonid({
          apiKey: monidKey,
          product: enrichedProduct,
          platforms: reqPlatforms,
          keywordsByPlatform,
          maxAgeDays,
          minViews,
          minLikes,
          maxBudgetUsd,
          fetchImpl: env.__monidFetch || fetch,
          pollDelayMs: env.__monidPollDelayMs != null ? Number(env.__monidPollDelayMs) : 1500
        });

        if (!crawlRes.ok) {
          return json({ error: crawlRes.error || 'monid_crawl_failed', message: crawlRes.message || 'Monid crawl failed.' }, 502);
        }

        const saved = [];
        for (const raw of (crawlRes.clips || []).slice(0, 60)) {
          const srcUrl = cleanStr(raw?.source_url || raw?.sourceUrl, 500);
          if (!srcUrl || !VALID_CLIP_URL_RE.test(srcUrl)) continue;
          const scored = scoreProductViralClip(raw, enrichedProduct);
          const finalTier = raw.viral_tier || scored.viralTier;
          const finalFit = Math.max(scored.fitScore, Number(raw.velocity_score || 0));
          const agePart = raw.age_days != null ? ` · 📅 ${raw.age_days} ngày trước` : '';
          const erPart = Number(raw.engagement_rate || 0) > 0 ? ` · ⚡ ER ${raw.engagement_rate}%` : '';
          const fitReason = `${scored.fitReason}${agePart}${erPart}`.slice(0, 320);
          const clipId = `pvc_${crypto.randomUUID().slice(0, 12)}`;

          await env.AUTH_DB.prepare(
            `INSERT INTO product_viral_clips
              (id, project_id, platform, source_url, title, creator_handle, thumb_url, duration_s,
               views, likes, comments, shares, viral_tier, angle_id, hook_pattern, fit_score, fit_reason,
               evidence_status, orchestration_mode, director_model, advisor_model, search_query, raw_json, created_at, updated_at,
               published_at, age_days, engagement_rate, monid_endpoint, crawl_cost_usd)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(project_id, platform, source_url) DO UPDATE SET
               title = excluded.title,
               creator_handle = excluded.creator_handle,
               thumb_url = CASE WHEN excluded.thumb_url != '' THEN excluded.thumb_url ELSE product_viral_clips.thumb_url END,
               duration_s = excluded.duration_s,
               views = MAX(product_viral_clips.views, excluded.views),
               likes = MAX(product_viral_clips.likes, excluded.likes),
               comments = MAX(product_viral_clips.comments, excluded.comments),
               shares = MAX(product_viral_clips.shares, excluded.shares),
               viral_tier = excluded.viral_tier,
               angle_id = excluded.angle_id,
               hook_pattern = excluded.hook_pattern,
               fit_score = excluded.fit_score,
               fit_reason = excluded.fit_reason,
               evidence_status = excluded.evidence_status,
               orchestration_mode = excluded.orchestration_mode,
               director_model = excluded.director_model,
               advisor_model = excluded.advisor_model,
               search_query = excluded.search_query,
               raw_json = excluded.raw_json,
               updated_at = excluded.updated_at,
               published_at = COALESCE(excluded.published_at, product_viral_clips.published_at),
               age_days = COALESCE(excluded.age_days, product_viral_clips.age_days),
               engagement_rate = excluded.engagement_rate,
               monid_endpoint = excluded.monid_endpoint,
               crawl_cost_usd = excluded.crawl_cost_usd`
          ).bind(
            clipId,
            projectId,
            scored.platform,
            scored.sourceUrl,
            scored.title,
            scored.creatorHandle,
            scored.thumbUrl,
            scored.durationS,
            scored.views,
            scored.likes,
            scored.comments,
            scored.shares,
            finalTier,
            scored.angleId,
            scored.hookPattern,
            finalFit,
            fitReason,
            'verified_live_crawl',
            plan.mode,
            plan.creativeDirector.name,
            plan.tasteAdvisor.name,
            cleanStr(raw?.search_query || '', 240),
            JSON.stringify(raw || {}),
            ts,
            ts,
            raw.published_at ?? null,
            raw.age_days ?? null,
            Number(raw.engagement_rate || 0),
            cleanStr(raw?.monid_endpoint || '', 160),
            Number(raw.crawl_cost_usd || 0)
          ).run();

          // Eagerly snapshot the cover thumbnail into D1 before signed social CDN URLs expire
          if (scored.thumbUrl && isAllowedSocialMediaUrl(scored.thumbUrl) && !env.__skipThumbSnapshot) {
            const snap = await fetchSocialImageBytes(env.__socialMediaFetch || fetch, scored.thumbUrl, scored.platform, 3500).catch(() => null);
            if (snap?.ok && snap.dataUrl) {
              await env.AUTH_DB.prepare(
                'UPDATE product_viral_clips SET cached_thumb_data_url = ? WHERE project_id = ? AND platform = ? AND source_url = ?'
              ).bind(snap.dataUrl, projectId, scored.platform, scored.sourceUrl).run().catch(() => {});
            }
          }
          saved.push({
            id: clipId,
            ...scored,
            viralTier: finalTier,
            viralPass: finalTier === 'mega_viral' || finalTier === 'high_viral',
            publishedAt: raw.published_at ?? null,
            ageDays: raw.age_days ?? null,
            engagementRate: Number(raw.engagement_rate || 0),
            monidEndpoint: raw.monid_endpoint || ''
          });
        }

        const allProjectRows = await allRows(
          env.AUTH_DB.prepare(
            `SELECT * FROM product_viral_clips WHERE project_id = ?
             ORDER BY CASE WHEN viral_tier IN ('mega_viral','high_viral') THEN 0 ELSE 1 END, fit_score DESC, likes DESC, updated_at DESC LIMIT 120`
          ).bind(projectId)
        );

        return json({
          ok: true,
          action: 'monid_crawl',
          projectId,
          authMode,
          orchestration: plan,
          filters: crawlRes.filters,
          totalScanned: crawlRes.totalScanned,
          totalPassed: crawlRes.totalPassed,
          totalRejectedOutdated: crawlRes.totalRejectedOutdated,
          totalRejectedLowEngagement: crawlRes.totalRejectedLowEngagement,
          totalCostUsd: crawlRes.totalCostUsd,
          byPlatform: crawlRes.byPlatform,
          ingestedCount: saved.length,
          verifiedViralIngested: saved.filter((s) => s.viralPass).length,
          rejectedSample: crawlRes.rejectedSample,
          clips: allProjectRows.map(serializeClip)
        }, 201);
      }

      let incomingClips = Array.isArray(body.clips) ? body.clips : [];
      let cloudSearchResult = null;
      let queuedJobId = null;

      if (action === 'run_research' && incomingClips.length === 0) {
        if (orchestrationMode === 'cloud_opus') {
          cloudSearchResult = await runCloudOpenRouterViralSearch(runtimeEnv, enrichedProduct, queryPack);
          incomingClips = cloudSearchResult.clips || [];
        }

        // Queue bridge job for MCP Neo High team OR as fallback when Cloud search didn't yield verified viral clips
        if (orchestrationMode === 'mcp_neo_high' || incomingClips.length === 0) {
          await ensureAgentBridgeJobsTable(env);
          queuedJobId = `pviral_${crypto.randomUUID().slice(0, 10)}`;
          await env.AUTH_DB.prepare(
            `INSERT INTO agent_bridge_jobs
              (id, project_id, concept_id, target_agent, job_type, status, priority, payload_json, created_at, updated_at)
             VALUES (?, ?, ?, ?, 'product_viral_deep_research', 'queued', 90, ?, ?, ?)`
          ).bind(
            queuedJobId,
            projectId,
            'RADAR_PRODUCT_VIRAL',
            plan.targetAgent,
            JSON.stringify({
              orchestration: plan,
              product: enrichedProduct,
              queries: queryPack,
              instructions: orchestrationMode === 'mcp_neo_high'
                ? 'Creative Director Neo High điều phối Research Agent quét clip viral thật về sản phẩm này trên đủ 4 nền tảng (TikTok VN, Douyin, IG Reels, FB Reels) theo Viral Engagement Gate → gọi MCP chl_product_viral_radar(action="ingest_clips"). CẤM bịa URL hay số liệu.'
                : 'Cloud Director Opus 5.5 kích hoạt Research Sub-Agent quét 4 nền tảng cho sản phẩm này và đẩy kết quả thật có xác minh.'
            }),
            ts,
            ts
          ).run();
        }
      }

      const saved = [];
      const skipped = [];
      for (const raw of incomingClips.slice(0, 40)) {
        const srcUrl = cleanStr(raw?.source_url || raw?.sourceUrl || raw?.url, 500);
        if (!srcUrl || !VALID_CLIP_URL_RE.test(srcUrl)) {
          skipped.push({ url: srcUrl || '(empty)', reason: 'invalid_or_unsupported_platform_url' });
          continue;
        }
        const scored = scoreProductViralClip(raw, enrichedProduct);
        const freshGate = evaluateFreshViralGate({
          platform: scored.platform,
          views: scored.views,
          likes: scored.likes,
          comments: scored.comments,
          shares: scored.shares,
          publishedAt: raw?.published_at ?? raw?.publishedAt ?? raw?.create_time ?? raw?.createTime
        }, { maxAgeDays: Number(body.maxAgeDays ?? body.max_age_days ?? 180) || 180, minViews: 0, minLikes: 0 });
        const clipId = cleanStr(raw?.id, 96) || `pvc_${crypto.randomUUID().slice(0, 12)}`;
        await env.AUTH_DB.prepare(
          `INSERT INTO product_viral_clips
            (id, project_id, platform, source_url, title, creator_handle, thumb_url, duration_s,
             views, likes, comments, shares, viral_tier, angle_id, hook_pattern, fit_score, fit_reason,
             evidence_status, orchestration_mode, director_model, advisor_model, search_query, raw_json, created_at, updated_at,
             published_at, age_days, engagement_rate, monid_endpoint, crawl_cost_usd)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(project_id, platform, source_url) DO UPDATE SET
             title = excluded.title,
             creator_handle = excluded.creator_handle,
             thumb_url = CASE WHEN excluded.thumb_url != '' THEN excluded.thumb_url ELSE product_viral_clips.thumb_url END,
             duration_s = excluded.duration_s,
             views = MAX(product_viral_clips.views, excluded.views),
             likes = MAX(product_viral_clips.likes, excluded.likes),
             comments = MAX(product_viral_clips.comments, excluded.comments),
             shares = MAX(product_viral_clips.shares, excluded.shares),
             viral_tier = excluded.viral_tier,
             angle_id = excluded.angle_id,
             hook_pattern = excluded.hook_pattern,
             fit_score = excluded.fit_score,
             fit_reason = excluded.fit_reason,
             evidence_status = excluded.evidence_status,
             orchestration_mode = excluded.orchestration_mode,
             director_model = excluded.director_model,
             advisor_model = excluded.advisor_model,
             search_query = excluded.search_query,
             raw_json = excluded.raw_json,
             updated_at = excluded.updated_at,
             published_at = COALESCE(excluded.published_at, product_viral_clips.published_at),
             age_days = COALESCE(excluded.age_days, product_viral_clips.age_days),
             engagement_rate = excluded.engagement_rate,
             monid_endpoint = COALESCE(NULLIF(excluded.monid_endpoint, ''), product_viral_clips.monid_endpoint),
             crawl_cost_usd = excluded.crawl_cost_usd`
        ).bind(
          clipId,
          projectId,
          scored.platform,
          scored.sourceUrl,
          scored.title,
          scored.creatorHandle,
          scored.thumbUrl,
          scored.durationS,
          scored.views,
          scored.likes,
          scored.comments,
          scored.shares,
          scored.viralTier,
          scored.angleId,
          scored.hookPattern,
          scored.fitScore,
          scored.fitReason,
          scored.evidenceStatus,
          plan.mode,
          plan.creativeDirector.name,
          plan.tasteAdvisor.name,
          cleanStr(raw?.search_query || raw?.searchQuery || '', 240),
          JSON.stringify(raw || {}),
          ts,
          ts,
          freshGate.publishedAt ?? null,
          freshGate.ageDays ?? null,
          Number(freshGate.engagementRate || 0),
          cleanStr(raw?.monid_endpoint || raw?.monidEndpoint || '', 160),
          Number(raw?.crawl_cost_usd || raw?.crawlCostUsd || 0)
        ).run();
        saved.push({ id: clipId, ...scored });
      }

      const allProjectRows = await allRows(
        env.AUTH_DB.prepare(
          `SELECT * FROM product_viral_clips WHERE project_id = ?
           ORDER BY CASE WHEN viral_tier IN ('mega_viral','high_viral') THEN 0 ELSE 1 END, fit_score DESC, likes DESC LIMIT 120`
        ).bind(projectId)
      );

      return json({
        ok: true,
        action,
        projectId,
        authMode,
        orchestration: plan,
        queries: queryPack,
        cloudSearch: cloudSearchResult ? { executed: cloudSearchResult.executed, reason: cloudSearchResult.reason || 'ok', model: cloudSearchResult.model || null } : null,
        queuedJobId,
        ingestedCount: saved.length,
        verifiedViralIngested: saved.filter((s) => s.viralPass).length,
        skippedCount: skipped.length,
        skipped,
        clips: allProjectRows.map(serializeClip)
      }, 201);
    }

    return json({ error: 'not_found' }, 404);
  } catch (err) {
    return json({ error: err?.code || 'product_viral_radar_error', message: err?.message || 'Unexpected error.' }, err?.status || 500);
  }
}

export async function handleTasteRules(request, env, authMode) {
  try {
    await ensureProductViralAndVariantTables(env);
    await seedDefaultTasteRulesIfEmpty(env);
    const url = new URL(request.url);

    if (request.method === 'GET') {
      const scope = cleanStr(url.searchParams.get('scope') || '', 80);
      const rows = await allRows(
        scope
          ? env.AUTH_DB.prepare('SELECT * FROM creative_taste_rules WHERE scope = ? OR scope = \'global\' ORDER BY version DESC, updated_at DESC LIMIT 60').bind(scope)
          : env.AUTH_DB.prepare('SELECT * FROM creative_taste_rules ORDER BY version DESC, updated_at DESC LIMIT 60')
      );
      const rules = rows.map(serializeTasteRule);
      return json({
        ok: true,
        authMode,
        approvedCount: rules.filter((r) => r.status === 'approved').length,
        proposedCount: rules.filter((r) => r.status === 'proposed').length,
        rolledBackCount: rules.filter((r) => r.status === 'rolled_back').length,
        activeVersion: rules.filter((r) => r.status === 'approved').reduce((m, r) => Math.max(m, r.version), 1),
        portfolioPolicy: SOCIAL_PLAN_PORTFOLIO_POLICY,
        archetypes: CREATIVE_TASTE_V6_ARCHETYPES,
        rules
      });
    }

    if (request.method === 'POST') {
      const body = await readJson(request);
      const action = cleanStr(body.action || 'propose', 32);
      const ts = nowSeconds();

      if (action === 'propose') {
        const ruleTitle = cleanStr(body.ruleTitle || body.rule_title, 180);
        if (!ruleTitle) return json({ error: 'rule_title_required', message: 'rule_title is required.' }, 400);
        const scope = cleanStr(body.scope || 'global', 80) || 'global';
        const sourceAdvisor = cleanStr(body.sourceAdvisor || body.source_advisor || 'claude-opus-5.5', 80);
        const ruleBody = body.ruleBody || body.rule_body || {};
        const evalNotes = cleanStr(body.evalNotes || body.eval_notes || '', 400);
        const maxRow = await env.AUTH_DB.prepare('SELECT MAX(version) AS mv FROM creative_taste_rules WHERE scope = ?').bind(scope).first();
        const nextVersion = Number(maxRow?.mv || 0) + 1;
        const id = `taste_v${nextVersion}_${crypto.randomUUID().slice(0, 8)}`;

        await env.AUTH_DB.prepare(
          `INSERT INTO creative_taste_rules
            (id, version, scope, source_advisor, rule_title, rule_body_json, status, approved_by, eval_notes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 'proposed', NULL, ?, ?, ?)`
        ).bind(id, nextVersion, scope, sourceAdvisor, ruleTitle, JSON.stringify(ruleBody), evalNotes, ts, ts).run();

        const created = await env.AUTH_DB.prepare('SELECT * FROM creative_taste_rules WHERE id = ?').bind(id).first();
        return json({
          ok: true,
          action: 'propose',
          note: 'Rule mới đang ở trạng thái proposed. Theo luật Non-Self-Approval, source_advisor không được tự duyệt — cần Abu (Neo High) hoặc Owner duyệt độc lập.',
          rule: serializeTasteRule(created)
        }, 201);
      }

      if (action === 'approve') {
        const ruleId = requiredId(body.ruleId || body.rule_id, 'ruleId');
        const row = await env.AUTH_DB.prepare('SELECT * FROM creative_taste_rules WHERE id = ?').bind(ruleId).first();
        if (!row) return json({ error: 'taste_rule_not_found', message: 'Taste rule not found.' }, 404);
        const approvedBy = cleanStr(body.approvedBy || body.approved_by, 80);
        const check = validateTasteRuleApproval({ sourceAdvisor: row.source_advisor, approvedBy });
        if (!check.ok) {
          return json({ error: check.error, message: check.message }, 400);
        }
        const evalNotes = cleanStr(body.evalNotes || body.eval_notes, 400) || row.eval_notes || '';
        await env.AUTH_DB.prepare(
          `UPDATE creative_taste_rules SET status = 'approved', approved_by = ?, eval_notes = ?, updated_at = ? WHERE id = ?`
        ).bind(approvedBy, evalNotes, ts, ruleId).run();
        const updated = await env.AUTH_DB.prepare('SELECT * FROM creative_taste_rules WHERE id = ?').bind(ruleId).first();
        return json({ ok: true, action: 'approve', rule: serializeTasteRule(updated) });
      }

      if (action === 'rollback') {
        const ruleId = requiredId(body.ruleId || body.rule_id, 'ruleId');
        const row = await env.AUTH_DB.prepare('SELECT * FROM creative_taste_rules WHERE id = ?').bind(ruleId).first();
        if (!row) return json({ error: 'taste_rule_not_found', message: 'Taste rule not found.' }, 404);
        const reason = cleanStr(body.reason || body.evalNotes || body.eval_notes || 'Rolled back by owner/director', 320);
        await env.AUTH_DB.prepare(
          `UPDATE creative_taste_rules SET status = 'rolled_back', eval_notes = ?, updated_at = ? WHERE id = ?`
        ).bind(reason, ts, ruleId).run();
        const updated = await env.AUTH_DB.prepare('SELECT * FROM creative_taste_rules WHERE id = ?').bind(ruleId).first();
        return json({ ok: true, action: 'rollback', rule: serializeTasteRule(updated) });
      }

      return json({ error: 'invalid_action', message: `Unsupported taste rule action: ${action}` }, 400);
    }

    return json({ error: 'method_not_allowed' }, 405);
  } catch (err) {
    return json({ error: err?.code || 'taste_rules_error', message: err?.message || 'Unexpected error.' }, err?.status || 500);
  }
}

export async function handleWinnerCloneVariants(request, env, authMode, pathname) {
  try {
    await ensureProductViralAndVariantTables(env);
    await seedDefaultTasteRulesIfEmpty(env);
    const url = new URL(request.url);
    const subPath = pathname.replace(/^\/api(?:\/integrations\/mcp)?\/video-clone\/variants/u, '') || '/';

    // GET /api/video-clone/variants?projectId=...&parentRunId=...
    if ((subPath === '/' || subPath === '') && request.method === 'GET') {
      const projectId = requiredId(url.searchParams.get('projectId') || url.searchParams.get('project_id'), 'projectId');
      const parentRunId = cleanStr(url.searchParams.get('parentRunId') || url.searchParams.get('parent_run_id') || '', 96);

      const rows = await allRows(
        parentRunId
          ? env.AUTH_DB.prepare(
              'SELECT * FROM winner_clone_variants WHERE project_id = ? AND parent_run_id = ? ORDER BY variant_code ASC, created_at ASC LIMIT 40'
            ).bind(projectId, parentRunId)
          : env.AUTH_DB.prepare(
              'SELECT * FROM winner_clone_variants WHERE project_id = ? ORDER BY updated_at DESC, variant_code ASC LIMIT 60'
            ).bind(projectId)
      );

      const tasteRows = await allRows(
        env.AUTH_DB.prepare(
          `SELECT * FROM creative_taste_rules WHERE status = 'approved' AND (scope = 'global' OR scope = ?) ORDER BY version DESC`
        ).bind(`project:${projectId}`)
      );

      let runtimeEnv = env;
      try { runtimeEnv = await withProviderCredentials(env, ['openrouter', 'kie']); } catch {}

      const variants = rows.map(serializeVariant);
      const selectedVariants = variants.filter((v) => v.selected);

      return json({
        ok: true,
        projectId,
        parentRunId: parentRunId || null,
        count: variants.length,
        selectedCount: selectedVariants.length,
        selectedEstUsd: Number(selectedVariants.reduce((s, v) => s + v.estUsd, 0).toFixed(3)),
        approvedTasteRules: tasteRows.map(serializeTasteRule),
        orchestrationOptions: {
          mcp_neo_high: resolveOrchestrationPlan('mcp_neo_high', runtimeEnv),
          cloud_opus: resolveOrchestrationPlan('cloud_opus', runtimeEnv)
        },
        variants
      });
    }

    // POST /api/video-clone/variants/duplicate
    if (subPath === '/duplicate' && request.method === 'POST') {
      const body = await readJson(request);
      const projectId = requiredId(body.projectId || body.project_id, 'projectId');
      const parentRunId = requiredId(body.parentRunId || body.parent_run_id, 'parentRunId');
      const parentRow = await env.AUTH_DB.prepare(
        'SELECT * FROM video_clone_runs WHERE id = ? AND project_id = ?'
      ).bind(parentRunId, projectId).first();
      if (!parentRow) {
        return json({ error: 'parent_clone_run_not_found', message: 'Không tìm thấy clip clone gốc (parentRunId) trong dự án này.' }, 404);
      }

      const parentRun = {
        ...parentRow,
        productName: parentRow.product_name,
        sourceTitle: parentRow.source_title,
        sourceDurationS: Number(parentRow.source_duration_s || 24),
        sourceThumbUrl: parentRow.source_thumb_url || '',
        productThumbUrl: parentRow.product_thumb_url || '',
        nodes: safeParse(parentRow.nodes_json, [])
      };
      const productCtx = await loadProjectProductContext(env, projectId);
      const tasteRows = await allRows(
        env.AUTH_DB.prepare(
          `SELECT * FROM creative_taste_rules WHERE status = 'approved' AND (scope = 'global' OR scope = ?) ORDER BY version DESC`
        ).bind(`project:${projectId}`)
      );
      const approvedRules = tasteRows.map(serializeTasteRule);

      const orchestrationMode = normalizeOrchestrationMode(body.orchestrationMode || body.orchestration_mode || 'mcp_neo_high');
      let runtimeEnv = env;
      try { runtimeEnv = await withProviderCredentials(env, ['openrouter', 'kie']); } catch {}
      const plan = resolveOrchestrationPlan(orchestrationMode, runtimeEnv);

      const videoModelId = cleanStr(body.videoModelId || body.video_model_id, 80) || 'muse-video-2-ext';
      const voicePreset = cleanStr(body.voicePreset || body.voice_preset, 60) || parentRow.voice_preset || 'Thục Đoan';
      const count = Math.max(2, Math.min(6, Number(body.count ?? 4) || 4));
      const axes = Array.isArray(body.axes) ? body.axes : null;

      let blueprints = buildWinnerVariantBlueprints({
        parentRun,
        productInfo: productCtx,
        tasteRules: approvedRules.map((r) => ({ ...r, status: 'approved' })),
        count,
        axes,
        videoModelId,
        voicePreset,
        orchestrationMode
      });

      let plannerOrigin = 'deterministic_blueprint';
      // Optional custom variants passed directly by MCP Neo High CD (Abu + Opus 5.5 Taste)
      if (Array.isArray(body.customVariants || body.custom_variants) && (body.customVariants || body.custom_variants).length) {
        const customList = body.customVariants || body.custom_variants;
        blueprints = blueprints.map((bp, idx) => {
          const custom = customList[idx];
          if (!custom || typeof custom !== 'object') return bp;
          return {
            ...bp,
            title: cleanStr(custom.title, 180) || bp.title,
            angleId: cleanStr(custom.angleId || custom.angle_id, 16) || bp.angleId,
            angleLabel: cleanStr(custom.angleLabel || custom.angle_label, 120) || bp.angleLabel,
            hookText: cleanStr(custom.hookText || custom.hook_text, 280) || bp.hookText,
            ctaText: cleanStr(custom.ctaText || custom.cta_text, 220) || bp.ctaText,
            voicePreset: cleanStr(custom.voicePreset || custom.voice_preset, 60) || bp.voicePreset,
            visualStyleId: cleanStr(custom.visualStyleId || custom.visual_style_id, 80) || bp.visualStyleId,
            sceneDiffs: Array.isArray(custom.sceneDiffs || custom.scene_diffs) ? (custom.sceneDiffs || custom.scene_diffs) : bp.sceneDiffs,
            demoThumbUrl: cleanStr(custom.demoThumbUrl || custom.demo_thumb_url, 320) || bp.demoThumbUrl,
            demoVideoUrl: cleanStr(custom.demoVideoUrl || custom.demo_video_url, 320) || bp.demoVideoUrl,
            demoStatus: cleanStr(custom.demoStatus || custom.demo_status, 32) || (custom.demoThumbUrl || custom.demoVideoUrl ? 'demo_ready' : bp.demoStatus),
            tasteNotes: Array.isArray(custom.tasteNotes || custom.taste_notes) ? (custom.tasteNotes || custom.taste_notes) : bp.tasteNotes
          };
        });
        plannerOrigin = orchestrationMode === 'mcp_neo_high' ? 'mcp_neo_high_cd_authored' : 'cloud_opus_authored';
      } else if (orchestrationMode === 'cloud_opus' && body.useCloudOpusPlanner !== false) {
        const opusRes = await runCloudOpusVariantDirector(runtimeEnv, { parentRun, productCtx, blueprints, approvedRules });
        blueprints = opusRes.blueprints;
        plannerOrigin = opusRes.usedCloudOpus ? 'cloud_opus_5_5_live' : `deterministic_fallback:${opusRes.reason}`;
      }

      const ts = nowSeconds();
      for (const bp of blueprints) {
        const varId = `wvar_${parentRunId.slice(-8)}_${bp.variantCode.toLowerCase()}`;
        await env.AUTH_DB.prepare(
          `INSERT INTO winner_clone_variants
            (id, project_id, parent_run_id, parent_video_id, variant_code, variation_axis, title, angle_id, angle_label,
             hook_text, cta_text, scene_diffs_json, visual_style_id, voice_preset, video_model_id, target_duration_s, est_usd,
             demo_thumb_url, demo_video_url, demo_status, taste_profile_version, taste_score, taste_notes_json,
             orchestration_mode, director_model, advisor_model, selected, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'blueprint_ready', ?, ?)
           ON CONFLICT(parent_run_id, variant_code) DO UPDATE SET
             variation_axis = excluded.variation_axis,
             title = excluded.title,
             angle_id = excluded.angle_id,
             angle_label = excluded.angle_label,
             hook_text = excluded.hook_text,
             cta_text = excluded.cta_text,
             scene_diffs_json = excluded.scene_diffs_json,
             visual_style_id = excluded.visual_style_id,
             voice_preset = excluded.voice_preset,
             video_model_id = excluded.video_model_id,
             target_duration_s = excluded.target_duration_s,
             est_usd = excluded.est_usd,
             demo_thumb_url = CASE WHEN excluded.demo_thumb_url != '' THEN excluded.demo_thumb_url ELSE winner_clone_variants.demo_thumb_url END,
             demo_video_url = CASE WHEN excluded.demo_video_url != '' THEN excluded.demo_video_url ELSE winner_clone_variants.demo_video_url END,
             demo_status = excluded.demo_status,
             taste_profile_version = excluded.taste_profile_version,
             taste_score = excluded.taste_score,
             taste_notes_json = excluded.taste_notes_json,
             orchestration_mode = excluded.orchestration_mode,
             director_model = excluded.director_model,
             advisor_model = excluded.advisor_model,
             updated_at = excluded.updated_at`
        ).bind(
          varId,
          projectId,
          parentRunId,
          parentRow.final_video_id || null,
          bp.variantCode,
          bp.variationAxis,
          bp.title,
          bp.angleId,
          bp.angleLabel,
          bp.hookText,
          bp.ctaText,
          JSON.stringify(bp.sceneDiffs),
          bp.visualStyleId,
          bp.voicePreset,
          bp.videoModelId,
          bp.targetDurationS,
          bp.estUsd,
          bp.demoThumbUrl,
          bp.demoVideoUrl,
          bp.demoStatus,
          bp.tasteProfileVersion,
          bp.tasteScore,
          JSON.stringify(bp.tasteNotes),
          bp.orchestrationMode,
          bp.directorModel,
          bp.advisorModel,
          ts,
          ts
        ).run();
      }

      // Optionally queue a lightweight demo-preview job for MCP/Cloud designers
      let demoJobId = null;
      if (body.queueDemoJob === true || body.queue_demo_job === true) {
        await ensureAgentBridgeJobsTable(env);
        demoJobId = `vardemo_${crypto.randomUUID().slice(0, 10)}`;
        await env.AUTH_DB.prepare(
          `INSERT INTO agent_bridge_jobs
            (id, project_id, concept_id, target_agent, job_type, status, priority, payload_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'winner_variant_demo_pack', 'queued', 85, ?, ?, ?)`
        ).bind(
          demoJobId,
          projectId,
          parentRunId,
          plan.targetAgent,
          JSON.stringify({
            parentRunId,
            orchestration: plan,
            variantCodes: blueprints.map((b) => b.variantCode),
            note: 'Tạo bộ ảnh demo keyframe nhẹ ($0.02/bản) hoặc bản cắt thử 5-6s cho từng biến thể để user so sánh và tick chọn 1 hoặc nhiều bản trước khi sản xuất full.'
          }),
          ts,
          ts
        ).run();
      }

      const savedRows = await allRows(
        env.AUTH_DB.prepare(
          'SELECT * FROM winner_clone_variants WHERE project_id = ? AND parent_run_id = ? ORDER BY variant_code ASC'
        ).bind(projectId, parentRunId)
      );

      return json({
        ok: true,
        projectId,
        parentRunId,
        authMode,
        plannerOrigin,
        orchestration: plan,
        demoJobId,
        count: savedRows.length,
        variants: savedRows.map(serializeVariant)
      }, 201);
    }

    // POST /api/video-clone/variants/demo (update demo asset OR toggle checkbox selection)
    if (subPath === '/demo' && request.method === 'POST') {
      const body = await readJson(request);
      const projectId = requiredId(body.projectId || body.project_id, 'projectId');
      const action = cleanStr(body.action || 'update_demo', 32);
      const ts = nowSeconds();

      if (action === 'toggle_select') {
        const selectedVal = body.selected ? 1 : 0;
        if (Array.isArray(body.variantIds || body.variant_ids)) {
          const ids = (body.variantIds || body.variant_ids).map((id) => cleanStr(id, 96)).filter(Boolean);
          for (const id of ids) {
            await env.AUTH_DB.prepare(
              'UPDATE winner_clone_variants SET selected = ?, updated_at = ? WHERE id = ? AND project_id = ?'
            ).bind(selectedVal, ts, id, projectId).run();
          }
          return json({ ok: true, action: 'toggle_select', updatedIds: ids, selected: Boolean(selectedVal) });
        }
        const variantId = requiredId(body.variantId || body.variant_id, 'variantId');
        await env.AUTH_DB.prepare(
          'UPDATE winner_clone_variants SET selected = ?, updated_at = ? WHERE id = ? AND project_id = ?'
        ).bind(selectedVal, ts, variantId, projectId).run();
        const row = await env.AUTH_DB.prepare('SELECT * FROM winner_clone_variants WHERE id = ?').bind(variantId).first();
        if (!row) return json({ error: 'variant_not_found' }, 404);
        return json({ ok: true, action: 'toggle_select', variant: serializeVariant(row) });
      }

      const variantId = requiredId(body.variantId || body.variant_id, 'variantId');
      const existing = await env.AUTH_DB.prepare(
        'SELECT * FROM winner_clone_variants WHERE id = ? AND project_id = ?'
      ).bind(variantId, projectId).first();
      if (!existing) return json({ error: 'variant_not_found', message: 'Variant not found.' }, 404);

      const demoThumbUrl = body.demoThumbUrl !== undefined || body.demo_thumb_url !== undefined
        ? cleanStr(body.demoThumbUrl ?? body.demo_thumb_url, 360)
        : existing.demo_thumb_url;
      const demoVideoUrl = body.demoVideoUrl !== undefined || body.demo_video_url !== undefined
        ? cleanStr(body.demoVideoUrl ?? body.demo_video_url, 360)
        : existing.demo_video_url;
      const demoStatus = cleanStr(body.demoStatus || body.demo_status, 32)
        || (demoVideoUrl || demoThumbUrl ? 'demo_ready' : existing.demo_status);
      const hookText = cleanStr(body.hookText || body.hook_text, 280) || existing.hook_text;
      const ctaText = cleanStr(body.ctaText || body.cta_text, 220) || existing.cta_text;
      const voicePreset = cleanStr(body.voicePreset || body.voice_preset, 60) || existing.voice_preset;
      const videoModelId = cleanStr(body.videoModelId || body.video_model_id, 80) || existing.video_model_id;
      const tasteNotesJson = Array.isArray(body.tasteNotes || body.taste_notes)
        ? JSON.stringify(body.tasteNotes || body.taste_notes)
        : existing.taste_notes_json;
      const status = cleanStr(body.status, 32) || (demoStatus === 'demo_ready' ? 'demo_ready' : existing.status);

      await env.AUTH_DB.prepare(
        `UPDATE winner_clone_variants
           SET demo_thumb_url = ?, demo_video_url = ?, demo_status = ?, hook_text = ?, cta_text = ?,
               voice_preset = ?, video_model_id = ?, taste_notes_json = ?, status = ?, updated_at = ?
         WHERE id = ? AND project_id = ?`
      ).bind(
        demoThumbUrl, demoVideoUrl, demoStatus, hookText, ctaText,
        voicePreset, videoModelId, tasteNotesJson, status, ts, variantId, projectId
      ).run();

      const updated = await env.AUTH_DB.prepare('SELECT * FROM winner_clone_variants WHERE id = ?').bind(variantId).first();
      return json({ ok: true, action: 'update_demo', variant: serializeVariant(updated) });
    }

    // POST /api/video-clone/variants/batch-produce (produce 1, 2, or N checked variants in one shot!)
    if (subPath === '/batch-produce' && request.method === 'POST') {
      const body = await readJson(request);
      const projectId = requiredId(body.projectId || body.project_id, 'projectId');
      const parentRunId = requiredId(body.parentRunId || body.parent_run_id, 'parentRunId');
      const orchestrationMode = normalizeOrchestrationMode(body.orchestrationMode || body.orchestration_mode || 'mcp_neo_high');

      const parentRow = await env.AUTH_DB.prepare(
        'SELECT * FROM video_clone_runs WHERE id = ? AND project_id = ?'
      ).bind(parentRunId, projectId).first();
      if (!parentRow) {
        return json({ error: 'parent_clone_run_not_found', message: 'Parent clone run not found.' }, 404);
      }

      const rawIds = Array.isArray(body.variantIds || body.variant_ids)
        ? (body.variantIds || body.variant_ids).map((id) => cleanStr(id, 96)).filter(Boolean)
        : [];

      let targetRows = [];
      if (rawIds.length) {
        for (const id of rawIds) {
          const r = await env.AUTH_DB.prepare(
            'SELECT * FROM winner_clone_variants WHERE id = ? AND project_id = ? AND parent_run_id = ?'
          ).bind(id, projectId, parentRunId).first();
          if (r) targetRows.push(r);
        }
      } else {
        targetRows = await allRows(
          env.AUTH_DB.prepare(
            'SELECT * FROM winner_clone_variants WHERE project_id = ? AND parent_run_id = ? AND selected = 1 ORDER BY variant_code ASC'
          ).bind(projectId, parentRunId)
        );
      }

      if (!targetRows.length) {
        return json({ error: 'no_variants_selected', message: 'Hãy tick chọn ít nhất 1 biến thể (1, 2 hoặc nhiều bản) để sản xuất hàng loạt.' }, 400);
      }

      let runtimeEnv = env;
      try { runtimeEnv = await withProviderCredentials(env, ['openrouter', 'kie']); } catch {}

      const overrideModel = cleanStr(body.videoModelId || body.video_model_id, 80);
      const variantsForPlan = targetRows.map((r) => ({
        ...r,
        video_model_id: overrideModel || r.video_model_id
      }));
      const batchPlan = buildBatchProductionPlan({
        variants: variantsForPlan,
        parentRun: parentRow,
        orchestrationMode,
        env: runtimeEnv
      });

      await ensureAgentBridgeJobsTable(env);
      const batchId = `vbatch_${crypto.randomUUID().slice(0, 10)}`;
      const ts = nowSeconds();
      const parentNodes = safeParse(parentRow.nodes_json, []);
      const produced = [];

      for (let i = 0; i < batchPlan.items.length; i += 1) {
        const item = batchPlan.items[i];
        const vRow = targetRows[i];
        const childRunId = `clone_${item.variantCode.toLowerCase()}_${crypto.randomUUID().slice(0, 8)}`;
        const childJobId = `vprod_${crypto.randomUUID().slice(0, 10)}`;

        // Clone parent's 8-node blueprint cleanly for the child variant run
        const childNodes = (Array.isArray(parentNodes) ? parentNodes : []).map((n) => {
          const copy = { ...n };
          if (copy.key === 'analyze') {
            copy.summary = `Biến thể ${item.variantCode} (${item.angleId}) từ winner ${parentRunId}: ${item.hookText.slice(0, 120)}`;
          } else if (copy.key === 'keyframes') {
            copy.status = 'running';
            copy.thumbs = vRow.demo_thumb_url ? [vRow.demo_thumb_url] : [];
            copy.metric = 'Đang dựng khung biến thể';
            copy.summary = `Áp Taste Profile v${vRow.taste_profile_version} (${batchPlan.orchestration.shortLabel}) · Giữ khóa S0 & công thái học.`;
          } else if (copy.key === 'video_clips') {
            copy.status = 'queued';
            copy.metric = `${item.videoModelId} · ${item.targetDurationS}s`;
            copy.summary = `Sẵn sàng render ${item.videoModelId} (~$${item.estUsd.toFixed(2)}) · 0 jump-cut.`;
          } else if (copy.key === 'assemble_sub') {
            copy.status = 'queued';
            copy.summary = `VieNeu-TTS 48kHz (${item.voicePreset}) · ${item.visualStyleId} · -14.0 LUFS · CD Gate ≥40/50`;
          } else if (copy.key === 'final_clone') {
            copy.status = 'queued';
            copy.finalVideoUrl = null;
            copy.summary = `Đang chờ sản xuất biến thể ${item.variantCode} (${batchId})`;
          }
          return copy;
        });

        await env.AUTH_DB.prepare(
          `INSERT INTO video_clone_runs
            (id, project_id, batch_label, source_url, source_platform, source_title, source_ad_id, source_duration_s,
             source_thumb_url, product_url, product_name, product_thumb_url, clone_count, hook_variants,
             video_model_id, voice_preset, explainer_style_id, status, progress_label, nodes_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?, ?, 'running', ?, ?, ?, ?)`
        ).bind(
          childRunId,
          projectId,
          `🧬 ${item.variantCode} · ${item.angleId}`,
          parentRow.source_url,
          parentRow.source_platform,
          item.title,
          parentRow.source_ad_id || null,
          item.targetDurationS,
          parentRow.source_thumb_url || '',
          parentRow.product_url || '',
          parentRow.product_name,
          parentRow.product_thumb_url || '',
          item.videoModelId,
          item.voicePreset,
          item.visualStyleId,
          `4/8 node · Đã nhân bản biến thể ${item.variantCode} (${batchPlan.orchestration.shortLabel})`,
          JSON.stringify(childNodes),
          ts,
          ts
        ).run();

        await env.AUTH_DB.prepare(
          `INSERT INTO agent_bridge_jobs
            (id, project_id, concept_id, target_agent, job_type, status, priority, payload_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'winner_variant_batch_produce', 'queued', 92, ?, ?, ?)`
        ).bind(
          childJobId,
          projectId,
          childRunId,
          batchPlan.orchestration.targetAgent,
          JSON.stringify({
            batchId,
            parentRunId,
            childRunId,
            variantId: item.variantId,
            variantCode: item.variantCode,
            variationAxis: item.variationAxis,
            angleId: item.angleId,
            hookText: item.hookText,
            ctaText: vRow.cta_text,
            sceneDiffs: safeParse(vRow.scene_diffs_json, []),
            voicePreset: item.voicePreset,
            visualStyleId: item.visualStyleId,
            videoModelId: item.videoModelId,
            targetDurationS: item.targetDurationS,
            estUsd: item.estUsd,
            tasteProfileVersion: Number(vRow.taste_profile_version || 1),
            orchestration: batchPlan.orchestration,
            dispatchBrief: item.dispatchBrief
          }),
          ts,
          ts
        ).run();

        await env.AUTH_DB.prepare(
          `UPDATE winner_clone_variants
             SET selected = 1, batch_id = ?, child_run_id = ?, child_job_id = ?,
                 video_model_id = ?, orchestration_mode = ?, director_model = ?, advisor_model = ?,
                 demo_status = 'producing', status = 'producing', updated_at = ?
           WHERE id = ? AND project_id = ?`
        ).bind(
          batchId,
          childRunId,
          childJobId,
          item.videoModelId,
          batchPlan.orchestration.mode,
          batchPlan.orchestration.creativeDirector.name,
          batchPlan.orchestration.tasteAdvisor.name,
          ts,
          item.variantId,
          projectId
        ).run();

        produced.push({
          variantId: item.variantId,
          variantCode: item.variantCode,
          angleId: item.angleId,
          childRunId,
          childJobId,
          videoModelId: item.videoModelId,
          estUsd: item.estUsd,
          targetAgent: batchPlan.orchestration.targetAgent
        });
      }

      const updatedRows = await allRows(
        env.AUTH_DB.prepare(
          'SELECT * FROM winner_clone_variants WHERE project_id = ? AND parent_run_id = ? ORDER BY variant_code ASC'
        ).bind(projectId, parentRunId)
      );

      return json({
        ok: true,
        authMode,
        batchId,
        parentRunId,
        orchestration: batchPlan.orchestration,
        selectedCount: produced.length,
        totalEstUsd: batchPlan.totalEstUsd,
        formattedTotalEstUsd: batchPlan.formattedTotalEstUsd,
        produced,
        variants: updatedRows.map(serializeVariant)
      }, 201);
    }

    return json({ error: 'not_found' }, 404);
  } catch (err) {
    return json({ error: err?.code || 'winner_variants_error', message: err?.message || 'Unexpected error.' }, err?.status || 500);
  }
}
