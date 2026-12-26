import { VIRAL_ENGAGEMENT_THRESHOLDS, filterViralAds } from '../integrations/viral-engagement-gate.mjs';
import {
  DEFAULT_UGC_HOST_PACK,
  UGC_PRODUCT_SLOT_SCHEMA,
  UGC_RADAR_TEMPLATES,
  UGC_TEMPLATE_SCHEMA_VERSION,
  VALID_CONTACT_FACE_MODES,
  VALID_UGC_CATEGORIES,
  compileUgcTemplateForProduct,
  extractProductSlotsFromProject,
  renderUgcBlueprintMarkdown
} from '../integrations/ugc-radar-templates.mjs';
import { loadProjectProductContext } from './edited-video-api.mjs';
import {
  VIRAL_FOLLOW_CHANNELS_META,
  VIRAL_FOLLOW_CHANNELS_SEED
} from './viral-follow-channels-data.mjs';

const MAX_RADAR_BYTES = 2_097_152;
const SAFE_THUMB_RE = /^\/angle-media\/[A-Za-z0-9_-]{4,60}\.(?:jpg|jpeg|webp|png|avif)$/u;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}

function nowSeconds() {
  return Math.floor(Date.now() / 1000);
}

function sanitizeAd(ad) {
  if (!ad || typeof ad !== 'object' || Array.isArray(ad)) return null;
  const copy = { ...ad };
  delete copy.video_url;
  const rawCover = typeof copy.cover === 'string' ? copy.cover.trim() : '';
  const id = String(copy.id || '').trim();
  if (SAFE_THUMB_RE.test(rawCover)) {
    copy.cover = rawCover;
  } else if (/^\d{10,25}$/u.test(id) && rawCover.includes(`${id}.jpg`)) {
    copy.cover = `/angle-media/${id}.jpg`;
  } else if (/tiktokcdn|http:|https:/iu.test(rawCover)) {
    copy.cover = '';
  } else {
    copy.cover = '';
  }
  return copy;
}

function sanitizePlatforms(rawPlatforms) {
  if (!rawPlatforms || typeof rawPlatforms !== 'object' || Array.isArray(rawPlatforms)) {
    return null;
  }
  const out = {};
  for (const [key, val] of Object.entries(rawPlatforms)) {
    if (!val || typeof val !== 'object' || Array.isArray(val)) continue;
    const id = String(val.id || key).trim().slice(0, 64);
    if (!id) continue;
    const rawCount = Math.max(0, Number(val.raw_count ?? val.raw_ads ?? 0) || 0);
    const classifiedCount = Math.max(0, Number(val.classified_count ?? val.labeled ?? 0) || 0);
    const sanitizedAds = Array.isArray(val.ads) ? val.ads.map(sanitizeAd).filter(Boolean) : undefined;
    const viralAds = sanitizedAds ? filterViralAds(sanitizedAds, id) : null;
    const sanitizedAngles = Array.isArray(val.angles)
      ? val.angles
          .filter((a) => a && typeof a === 'object' && typeof a.id === 'string' && typeof a.name === 'string')
          .map((a) => ({
            ...a,
            examples: Array.isArray(a.examples) ? filterViralAds(a.examples.map(sanitizeAd).filter(Boolean), id).kept : []
          }))
      : undefined;
    const keptAds = viralAds ? viralAds.kept : undefined;
    const effectiveActive = val.status === 'active' && (keptAds ? keptAds.length > 0 : rawCount > 0);
    out[id] = {
      id,
      label: String(val.label || id).trim().slice(0, 120),
      status: effectiveActive ? 'active' : 'pending_ingest',
      raw_count: rawCount,
      raw_ads: rawCount,
      vi_ads: Math.max(0, Number(val.vi_ads ?? rawCount) || 0),
      classified_count: keptAds ? keptAds.length : classifiedCount,
      labeled: keptAds ? keptAds.length : classifiedCount,
      rejected_low_engagement: viralAds ? viralAds.rejectedCount : 0,
      mega_viral_count: viralAds ? viralAds.megaCount : 0,
      beauty_ads: Math.max(0, Number(val.beauty_ads ?? 0) || 0),
      avg_win_index: Math.max(0, Math.min(100, Number(val.avg_win_index ?? 0) || 0)),
      top_angle_id: val.top_angle_id ? String(val.top_angle_id).trim().slice(0, 16) : null,
      top_angle: val.top_angle ? String(val.top_angle).trim().slice(0, 160) : null,
      top_angle_index: Math.max(0, Math.min(100, Number(val.top_angle_index ?? 0) || 0)),
      updated_at: val.updated_at ? String(val.updated_at).trim().slice(0, 64) : null,
      ...(sanitizedAngles ? { angles: sanitizedAngles } : {}),
      ...(Array.isArray(val.beauty_top) ? { beauty_top: val.beauty_top.slice(0, 10) } : {}),
      ...(Array.isArray(val.media_patterns) ? { media_patterns: val.media_patterns.slice(0, 10) } : {}),
      ...(keptAds ? { ads: keptAds } : {})
    };
  }
  return Object.keys(out).length ? out : null;
}

function buildPlatformsSummary(payload) {
  const sanitized = sanitizePlatforms(payload?.platforms);
  if (!sanitized) return null;
  let activeCount = 0;
  let totalRawCount = 0;
  let totalClassifiedCount = 0;
  for (const entry of Object.values(sanitized)) {
    if (entry.status === 'active') activeCount += 1;
    totalRawCount += entry.raw_count;
    totalClassifiedCount += entry.classified_count;
  }
  return {
    activeCount,
    totalCount: Object.keys(sanitized).length,
    totalRawCount,
    totalClassifiedCount,
    platforms: sanitized
  };
}

export function sanitizeAngleRadarPayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { error: 'angle_radar_payload_invalid', message: 'Payload must be a JSON object.' };
  }
  const source = raw.report && typeof raw.report === 'object' && !Array.isArray(raw.report) ? raw.report : raw;
  if (!Array.isArray(source.angles) || source.angles.length < 1 || source.angles.length > 64) {
    return { error: 'angle_radar_angles_invalid', message: 'Payload must include between 1 and 64 angle groups.' };
  }
  const sanitizedPlatforms = sanitizePlatforms(source.platforms);
  const rawTopAds = Array.isArray(source.top_ads) ? source.top_ads.map(sanitizeAd).filter(Boolean) : [];
  const filteredTop = filterViralAds(rawTopAds, 'tiktok_vn');
  const sanitized = {
    ...source,
    ...(sanitizedPlatforms ? { platforms: sanitizedPlatforms } : {}),
    engagement_policy: {
      strict_viral_gate: true,
      kept_top_ads: filteredTop.keptCount,
      rejected_low_engagement: filteredTop.rejectedCount,
      mega_viral_count: filteredTop.megaCount,
      high_viral_count: filteredTop.highCount,
      thresholds: VIRAL_ENGAGEMENT_THRESHOLDS
    },
    angles: source.angles
      .filter((a) => a && typeof a === 'object' && typeof a.id === 'string' && typeof a.name === 'string')
      .map((a) => ({
        ...a,
        examples: Array.isArray(a.examples) ? filterViralAds(a.examples.map(sanitizeAd).filter(Boolean), 'tiktok_vn').kept : []
      })),
    top_ads: filteredTop.kept
  };
  if (sanitized.angles.length < 1) {
    return { error: 'angle_radar_angles_invalid', message: 'At least one valid angle entry with id and name is required.' };
  }
  const serialized = JSON.stringify(sanitized);
  if (serialized.length > MAX_RADAR_BYTES) {
    return { error: 'payload_too_large', message: 'Sanitized angle radar payload exceeds 2 MiB limit.' };
  }
  return { payload: sanitized, serialized };
}

async function readBoundedJson(request, limit = MAX_RADAR_BYTES) {
  const declared = Number(request.headers.get('Content-Length') || 0);
  if (declared > limit) return { error: json({ error: 'payload_too_large' }, 413) };
  const reader = request.body?.getReader();
  if (!reader) return { error: json({ error: 'invalid_json' }, 400) };
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      try { await reader.cancel(); } catch {}
      return { error: json({ error: 'payload_too_large' }, 413) };
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return { value: JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) };
  } catch {
    return { error: json({ error: 'invalid_json' }, 400) };
  }
}

export async function handleAngleRadarApi(request, env, authMode = 'session_ui') {
  if (!['GET', 'POST'].includes(request.method)) {
    return json({ error: 'method_not_allowed' }, 405);
  }

  if (request.method === 'GET') {
    if (!env.AUTH_DB) return json({ ok: true, source: 'static_fallback', data: null });
    try {
      const row = await env.AUTH_DB.prepare(
        'SELECT id, captured_at, source, raw_ads, vi_ads, labeled_ads, angles_count, top_ads_count, origin, payload_json, created_at FROM angle_radar_snapshots ORDER BY created_at DESC, rowid DESC LIMIT 1'
      ).first();
      if (!row) return json({ ok: true, source: 'static_fallback', data: null });
      const rawPayload = JSON.parse(row.payload_json);
      const checked = sanitizeAngleRadarPayload(rawPayload);
      const payload = checked.payload || rawPayload;
      return json({
        ok: true,
        source: 'd1_live',
        id: row.id,
        capturedAt: row.captured_at,
        origin: row.origin,
        createdAt: row.created_at,
        engagementPolicy: VIRAL_ENGAGEMENT_THRESHOLDS,
        summary: {
          rawAds: row.raw_ads,
          viAds: row.vi_ads,
          labeledAds: row.labeled_ads,
          anglesCount: row.angles_count,
          topAdsCount: Array.isArray(payload.top_ads) ? payload.top_ads.length : row.top_ads_count
        },
        platformsSummary: buildPlatformsSummary(payload),
        data: payload
      });
    } catch {
      // Gracefully fall back to static asset if table is not yet migrated in a minimal environment.
      return json({ ok: true, source: 'static_fallback', data: null });
    }
  }

  if (!env.AUTH_DB) return json({ error: 'storage_unavailable' }, 503);
  const parsed = await readBoundedJson(request, MAX_RADAR_BYTES);
  if (parsed.error) return parsed.error;
  const checked = sanitizeAngleRadarPayload(parsed.value);
  if (checked.error) {
    return json({ error: checked.error, message: checked.message }, checked.error === 'payload_too_large' ? 413 : 400);
  }

  const { payload, serialized } = checked;
  const id = `ar_${crypto.randomUUID()}`;
  const capturedAt = String(payload?.meta?.captured_at || new Date().toISOString());
  const sourceLabel = String(payload?.meta?.source || 'TikTok Creative Center · Top Ads').slice(0, 180);
  const rawAds = Number(payload?.kpis?.raw_ads ?? payload?.meta?.raw_ads ?? 0) || 0;
  const viAds = Number(payload?.kpis?.vi_ads ?? payload?.meta?.vi_ads ?? 0) || 0;
  const labeledAds = Number(payload?.kpis?.labeled ?? payload?.meta?.labeled_ads ?? 0) || 0;
  const anglesCount = payload.angles.length;
  const topAdsCount = payload.top_ads.length;
  const createdAt = nowSeconds();

  await env.AUTH_DB.prepare(
    `INSERT INTO angle_radar_snapshots
      (id, captured_at, source, raw_ads, vi_ads, labeled_ads, angles_count, top_ads_count, origin, payload_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    id, capturedAt, sourceLabel, rawAds, viAds, labeledAds, anglesCount, topAdsCount, authMode, serialized, createdAt
  ).run();

  return json({
    ok: true,
    id,
    capturedAt,
    origin: authMode,
    anglesCount,
    topAdsCount,
    kpis: payload.kpis || null,
    platformsSummary: buildPlatformsSummary(payload)
  });
}

export async function handleUgcTemplatesApi(request, env, authMode = 'session_ui', pathname = '/api/ugc-templates') {
  if (request.method === 'GET' && pathname === '/api/ugc-templates') {
    const url = new URL(request.url);
    const projectId = (url.searchParams.get('projectId') || '').trim();
    let projectPrefill = null;
    if (projectId && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/u.test(projectId) && env?.AUTH_DB) {
      try {
        const ctx = await loadProjectProductContext(env, projectId);
        if (ctx) {
          const srcRow = await env.AUTH_DB.prepare(
            'SELECT COUNT(*) AS cnt FROM workflow_sources WHERE project_id = ?'
          ).bind(projectId).first().catch(() => null);
          projectPrefill = extractProductSlotsFromProject({
            ...ctx,
            s0PhotoCount: Number(srcRow?.cnt || 0)
          });
        }
      } catch {
        projectPrefill = null;
      }
    }
    return json({
      ok: true,
      schemaVersion: UGC_TEMPLATE_SCHEMA_VERSION,
      executionBoundary: 'Blueprint / Dry-Run ($0.00) — Chưa gọi API tạo ảnh/video hay render MP4.',
      templates: UGC_RADAR_TEMPLATES,
      productSlotSchema: UGC_PRODUCT_SLOT_SCHEMA,
      defaultHostPack: DEFAULT_UGC_HOST_PACK,
      categories: VALID_UGC_CATEGORIES,
      contactFaceModes: VALID_CONTACT_FACE_MODES,
      projectPrefill
    });
  }

  if (request.method === 'POST' && pathname === '/api/ugc-templates/compile') {
    const parsed = await readBoundedJson(request, 65_536);
    if (parsed.error) return parsed.error;
    const body = parsed.value || {};
    const templateId = typeof body.templateId === 'string' ? body.templateId.trim() : '';
    if (!templateId) {
      return json({ ok: false, error: 'template_id_required', message: 'Cần chọn templateId (UGC-T01..UGC-T08).' }, 400);
    }
    const productSlots = body.productSlots && typeof body.productSlots === 'object' && !Array.isArray(body.productSlots)
      ? body.productSlots
      : {};
    const options = body.options && typeof body.options === 'object' && !Array.isArray(body.options)
      ? body.options
      : {};
    const blueprint = compileUgcTemplateForProduct(templateId, productSlots, options);
    if (!blueprint.ok) {
      return json(blueprint, 404);
    }
    return json({
      ok: true,
      origin: authMode,
      blueprint,
      markdown: renderUgcBlueprintMarkdown(blueprint)
    });
  }

  return json({ error: 'method_not_allowed' }, 405);
}

const VALID_FOLLOW_MARKETS = new Set(['VN', 'US', 'GLOBAL']);
const VALID_FOLLOW_PLATFORMS = new Set(['tiktok', 'facebook', 'youtube', 'instagram', 'douyin', 'threads', 'other']);
const VALID_FOLLOW_CATEGORIES = new Set([
  'drama_storytelling',
  'tvc_creative_ads',
  'pro_product_intro',
  'comedy_viral_skits'
]);
const VALID_FOLLOW_TIERS = new Set(['S', 'A', 'B']);
const SAFE_FOLLOW_ID_RE = /^[a-z0-9][a-z0-9_-]{1,79}$/u;
const SEED_FOLLOW_IDS = new Set(VIRAL_FOLLOW_CHANNELS_SEED.map((c) => c.id));

async function ensureFollowChannelsTable(db) {
  if (!db) return false;
  await db.prepare(`CREATE TABLE IF NOT EXISTS viral_follow_channels (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    handle TEXT NOT NULL DEFAULT '',
    market TEXT NOT NULL DEFAULT 'VN',
    platform TEXT NOT NULL DEFAULT 'tiktok',
    url TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'comedy_viral_skits',
    tier TEXT NOT NULL DEFAULT 'A',
    core_strength TEXT NOT NULL DEFAULT '',
    hook_signature TEXT NOT NULL DEFAULT '',
    retention_secret TEXT NOT NULL DEFAULT '',
    what_to_study TEXT NOT NULL DEFAULT '',
    applicable_json TEXT NOT NULL DEFAULT '[]',
    sample_urls_json TEXT NOT NULL DEFAULT '[]',
    owner_seed INTEGER NOT NULL DEFAULT 0,
    is_following INTEGER NOT NULL DEFAULT 1,
    notes TEXT NOT NULL DEFAULT '',
    source_kind TEXT NOT NULL DEFAULT 'user_added',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`).run();
  await db.prepare(
    'CREATE INDEX IF NOT EXISTS idx_viral_follow_channels_updated ON viral_follow_channels(updated_at DESC)'
  ).run();
  return true;
}

function normalizeSafeHttpsUrl(raw, maxLen = 500) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > maxLen) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password) return '';
    if (!parsed.hostname || !parsed.hostname.includes('.')) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function sanitizeShortText(raw, maxLen = 600) {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/gu, '').trim().slice(0, maxLen);
}

function sanitizeStringList(raw, maxItems = 10, maxLen = 180) {
  const arr = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(/[\r\n,;]+/u)
      : [];
  const out = [];
  const seen = new Set();
  for (const item of arr) {
    const clean = sanitizeShortText(String(item ?? ''), maxLen);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out;
}

function sanitizeSampleUrlList(raw, maxItems = 10) {
  const arr = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(/[\r\n,\s]+/u)
      : [];
  const out = [];
  const seen = new Set();
  for (const item of arr) {
    const safeUrl = normalizeSafeHttpsUrl(String(item ?? ''));
    if (!safeUrl || seen.has(safeUrl)) continue;
    seen.add(safeUrl);
    out.push(safeUrl);
    if (out.length >= maxItems) break;
  }
  return out;
}

function slugifyChannelId(name) {
  const base = String(name || 'channel')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, '_')
    .replace(/^_+|_+$/gu, '')
    .slice(0, 36) || 'channel';
  const suffix = crypto.randomUUID().replace(/-/gu, '').slice(0, 8);
  return `user_${base}_${suffix}`;
}

function parseJsonArraySafe(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mapDbRowToFollowChannel(row) {
  return {
    id: String(row.id),
    name: sanitizeShortText(String(row.name || ''), 120),
    handle: sanitizeShortText(String(row.handle || ''), 100),
    market: VALID_FOLLOW_MARKETS.has(String(row.market).toUpperCase()) ? String(row.market).toUpperCase() : 'VN',
    platform: VALID_FOLLOW_PLATFORMS.has(String(row.platform).toLowerCase()) ? String(row.platform).toLowerCase() : 'other',
    url: normalizeSafeHttpsUrl(String(row.url || '')) || '',
    category: VALID_FOLLOW_CATEGORIES.has(String(row.category)) ? String(row.category) : 'comedy_viral_skits',
    tier: VALID_FOLLOW_TIERS.has(String(row.tier).toUpperCase()) ? String(row.tier).toUpperCase() : 'A',
    core_strength: sanitizeShortText(String(row.core_strength || ''), 800),
    hook_signature: sanitizeShortText(String(row.hook_signature || ''), 800),
    retention_secret: sanitizeShortText(String(row.retention_secret || ''), 800),
    what_to_study: sanitizeShortText(String(row.what_to_study || ''), 800),
    applicable_for_pq: sanitizeStringList(parseJsonArraySafe(row.applicable_json), 10, 180),
    sample_urls: sanitizeSampleUrlList(parseJsonArraySafe(row.sample_urls_json), 10),
    owner_seed: Boolean(row.owner_seed),
    is_following: row.is_following !== 0,
    notes: sanitizeShortText(String(row.notes || ''), 1200),
    source_kind: 'user_added',
    created_at: Number(row.created_at || 0),
    updated_at: Number(row.updated_at || 0)
  };
}

function countByField(items, field) {
  return items.reduce((acc, item) => {
    const key = String(item[field] || 'unknown');
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
}

async function loadMergedFollowChannels(env) {
  const seeded = VIRAL_FOLLOW_CHANNELS_SEED.map((ch) => ({
    ...ch,
    applicable_for_pq: Array.isArray(ch.applicable_for_pq) ? [...ch.applicable_for_pq] : [],
    sample_urls: Array.isArray(ch.sample_urls) ? [...ch.sample_urls] : [],
    is_following: true,
    notes: '',
    source_kind: 'verified_seed'
  }));
  if (!env?.AUTH_DB) {
    return { storage: 'static_fallback', channels: seeded, userAddedCount: 0 };
  }
  try {
    await ensureFollowChannelsTable(env.AUTH_DB);
    const res = await env.AUTH_DB.prepare(
      `SELECT id, name, handle, market, platform, url, category, tier,
              core_strength, hook_signature, retention_secret, what_to_study,
              applicable_json, sample_urls_json, owner_seed, is_following,
              notes, source_kind, created_at, updated_at
         FROM viral_follow_channels
        ORDER BY updated_at DESC`
    ).all();
    const rows = Array.isArray(res?.results) ? res.results : [];
    const overrides = new Map();
    const userAdded = [];
    for (const row of rows) {
      const id = String(row.id || '');
      if (SEED_FOLLOW_IDS.has(id) || row.source_kind === 'seed_override') {
        overrides.set(id, {
          is_following: row.is_following !== 0,
          notes: sanitizeShortText(String(row.notes || ''), 1200),
          updated_at: Number(row.updated_at || 0)
        });
      } else {
        const mapped = mapDbRowToFollowChannel(row);
        if (mapped.name && mapped.url) userAdded.push(mapped);
      }
    }
    const mergedSeed = seeded.map((ch) => {
      const ov = overrides.get(ch.id);
      if (!ov) return ch;
      return {
        ...ch,
        is_following: ov.is_following,
        notes: ov.notes,
        updated_at: ov.updated_at
      };
    });
    return {
      storage: 'd1_live',
      channels: [...userAdded, ...mergedSeed],
      userAddedCount: userAdded.length
    };
  } catch {
    return { storage: 'static_fallback', channels: seeded, userAddedCount: 0 };
  }
}

export async function handleFollowChannelsApi(request, env, authMode = 'session_ui') {
  if (!['GET', 'POST'].includes(request.method)) {
    return json({ error: 'method_not_allowed' }, 405);
  }

  if (request.method === 'GET') {
    const merged = await loadMergedFollowChannels(env);
    const url = new URL(request.url);
    const market = (url.searchParams.get('market') || '').trim().toUpperCase();
    const category = (url.searchParams.get('category') || '').trim();
    const tier = (url.searchParams.get('tier') || '').trim().toUpperCase();
    const ownerSeedOnly = url.searchParams.get('ownerSeed') === '1' || url.searchParams.get('ownerSeed') === 'true';
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();

    const filtered = merged.channels.filter((ch) => {
      if (market && market !== 'ALL' && ch.market !== market) return false;
      if (category && category !== 'all' && ch.category !== category) return false;
      if (tier && tier !== 'ALL' && ch.tier !== tier) return false;
      if (ownerSeedOnly && !ch.owner_seed) return false;
      if (q) {
        const hay = [
          ch.name,
          ch.handle,
          ch.platform,
          ch.core_strength,
          ch.hook_signature,
          ch.retention_secret,
          ch.what_to_study,
          ch.notes,
          ...(ch.applicable_for_pq || [])
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return json({
      ok: true,
      schemaVersion: VIRAL_FOLLOW_CHANNELS_META.schema_version,
      updatedAt: VIRAL_FOLLOW_CHANNELS_META.updated_at,
      storage: merged.storage,
      totalCount: merged.channels.length,
      filteredCount: filtered.length,
      seedCount: VIRAL_FOLLOW_CHANNELS_SEED.length,
      userAddedCount: merged.userAddedCount,
      ownerSeedCount: merged.channels.filter((c) => c.owner_seed).length,
      marketCounts: countByField(merged.channels, 'market'),
      categoryCounts: countByField(merged.channels, 'category'),
      tierCounts: countByField(merged.channels, 'tier'),
      categories: VIRAL_FOLLOW_CHANNELS_META.categories,
      benchmarksNote: VIRAL_FOLLOW_CHANNELS_META.benchmarks_note,
      crossLinkBenchmarks: VIRAL_FOLLOW_CHANNELS_META.cross_link_benchmarks,
      channels: filtered
    });
  }

  if (!env?.AUTH_DB) {
    return json({ ok: false, error: 'storage_unavailable', message: 'D1 storage chưa sẵn sàng.' }, 503);
  }
  const parsed = await readBoundedJson(request, 32_768);
  if (parsed.error) return parsed.error;
  const body = parsed.value;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return json({ ok: false, error: 'invalid_payload', message: 'Dữ liệu phải là JSON object.' }, 400);
  }

  await ensureFollowChannelsTable(env.AUTH_DB);
  const now = nowSeconds();
  const action = String(body.action || 'create').trim();

  if (action === 'update_meta') {
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    if (!SAFE_FOLLOW_ID_RE.test(id)) {
      return json({ ok: false, error: 'invalid_id', message: 'ID kênh không hợp lệ.' }, 400);
    }
    const seedMatch = VIRAL_FOLLOW_CHANNELS_SEED.find((c) => c.id === id);
    const existing = await env.AUTH_DB.prepare(
      'SELECT * FROM viral_follow_channels WHERE id = ?'
    ).bind(id).first();
    if (!seedMatch && !existing) {
      return json({ ok: false, error: 'channel_not_found', message: 'Không tìm thấy kênh để cập nhật.' }, 404);
    }
    const nextFollowing = body.is_following === undefined
      ? (existing ? existing.is_following !== 0 : true)
      : Boolean(body.is_following);
    const nextNotes = body.notes === undefined
      ? (existing ? sanitizeShortText(String(existing.notes || ''), 1200) : '')
      : sanitizeShortText(String(body.notes || ''), 1200);

    if (seedMatch) {
      await env.AUTH_DB.prepare(
        `INSERT INTO viral_follow_channels
          (id, name, handle, market, platform, url, category, tier,
           core_strength, hook_signature, retention_secret, what_to_study,
           applicable_json, sample_urls_json, owner_seed, is_following,
           notes, source_kind, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', '', '', '', '[]', '[]', ?, ?, ?, 'seed_override', ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           is_following = excluded.is_following,
           notes = excluded.notes,
           updated_at = excluded.updated_at`
      ).bind(
        seedMatch.id,
        seedMatch.name,
        seedMatch.handle || '',
        seedMatch.market,
        seedMatch.platform,
        seedMatch.url,
        seedMatch.category,
        seedMatch.tier,
        seedMatch.owner_seed ? 1 : 0,
        nextFollowing ? 1 : 0,
        nextNotes,
        Number(existing?.created_at || now),
        now
      ).run();
      const merged = await loadMergedFollowChannels(env);
      const updated = merged.channels.find((c) => c.id === seedMatch.id);
      return json({ ok: true, origin: authMode, storage: 'd1_live', channel: updated, totalCount: merged.channels.length });
    }

    await env.AUTH_DB.prepare(
      'UPDATE viral_follow_channels SET is_following = ?, notes = ?, updated_at = ? WHERE id = ?'
    ).bind(nextFollowing ? 1 : 0, nextNotes, now, id).run();
    const merged = await loadMergedFollowChannels(env);
    const updated = merged.channels.find((c) => c.id === id);
    return json({ ok: true, origin: authMode, storage: 'd1_live', channel: updated, totalCount: merged.channels.length });
  }

  // Create or upsert a user-added channel
  const name = sanitizeShortText(body.name, 120);
  if (name.length < 2) {
    return json({ ok: false, error: 'name_required', message: 'Tên kênh tối thiểu 2 ký tự.' }, 400);
  }
  const url = normalizeSafeHttpsUrl(body.url);
  if (!url) {
    return json({ ok: false, error: 'invalid_url', message: 'Link kênh bắt buộc là URL https:// hợp lệ.' }, 400);
  }
  const rawMarket = String(body.market || 'VN').trim().toUpperCase();
  if (!VALID_FOLLOW_MARKETS.has(rawMarket)) {
    return json({ ok: false, error: 'invalid_market', message: 'Thị trường phải là VN, US hoặc GLOBAL.' }, 400);
  }
  const rawPlatform = String(body.platform || 'tiktok').trim().toLowerCase();
  const platform = VALID_FOLLOW_PLATFORMS.has(rawPlatform) ? rawPlatform : 'other';
  const rawCategory = String(body.category || 'comedy_viral_skits').trim();
  if (!VALID_FOLLOW_CATEGORIES.has(rawCategory)) {
    return json({ ok: false, error: 'invalid_category', message: 'Nhóm Template không hợp lệ.' }, 400);
  }
  const rawTier = String(body.tier || 'A').trim().toUpperCase();
  const tier = VALID_FOLLOW_TIERS.has(rawTier) ? rawTier : 'A';

  let id = typeof body.id === 'string' && body.id.trim() ? body.id.trim().toLowerCase() : '';
  if (id && !SAFE_FOLLOW_ID_RE.test(id)) {
    return json({ ok: false, error: 'invalid_id', message: 'ID kênh không hợp lệ.' }, 400);
  }
  if (!id || SEED_FOLLOW_IDS.has(id)) {
    if (SEED_FOLLOW_IDS.has(id)) {
      return json({
        ok: false,
        error: 'seed_channel_readonly',
        message: 'Không thể ghi đè trực tiếp dữ liệu gốc đã xác minh; dùng action "update_meta" để lưu ghi chú/trạng thái follow.'
      }, 409);
    }
    id = slugifyChannelId(name);
  }

  const handle = sanitizeShortText(body.handle || '', 100);
  const coreStrength = sanitizeShortText(body.core_strength || '', 800);
  const hookSignature = sanitizeShortText(body.hook_signature || '', 800);
  const retentionSecret = sanitizeShortText(body.retention_secret || '', 800);
  const whatToStudy = sanitizeShortText(body.what_to_study || '', 800);
  const applicableList = sanitizeStringList(body.applicable_for_pq, 10, 180);
  const sampleUrls = sanitizeSampleUrlList(body.sample_urls, 10);
  if (!sampleUrls.includes(url)) sampleUrls.unshift(url);
  const notes = sanitizeShortText(body.notes || '', 1200);
  const isFollowing = body.is_following === undefined ? true : Boolean(body.is_following);

  await env.AUTH_DB.prepare(
    `INSERT INTO viral_follow_channels
      (id, name, handle, market, platform, url, category, tier,
       core_strength, hook_signature, retention_secret, what_to_study,
       applicable_json, sample_urls_json, owner_seed, is_following,
       notes, source_kind, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 'user_added', ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       handle = excluded.handle,
       market = excluded.market,
       platform = excluded.platform,
       url = excluded.url,
       category = excluded.category,
       tier = excluded.tier,
       core_strength = excluded.core_strength,
       hook_signature = excluded.hook_signature,
       retention_secret = excluded.retention_secret,
       what_to_study = excluded.what_to_study,
       applicable_json = excluded.applicable_json,
       sample_urls_json = excluded.sample_urls_json,
       is_following = excluded.is_following,
       notes = excluded.notes,
       updated_at = excluded.updated_at`
  ).bind(
    id,
    name,
    handle,
    rawMarket,
    platform,
    url,
    rawCategory,
    tier,
    coreStrength,
    hookSignature,
    retentionSecret,
    whatToStudy,
    JSON.stringify(applicableList),
    JSON.stringify(sampleUrls.slice(0, 10)),
    isFollowing ? 1 : 0,
    notes,
    now,
    now
  ).run();

  const merged = await loadMergedFollowChannels(env);
  const saved = merged.channels.find((c) => c.id === id);
  return json({
    ok: true,
    origin: authMode,
    storage: 'd1_live',
    channel: saved,
    totalCount: merged.channels.length
  }, 201);
}
