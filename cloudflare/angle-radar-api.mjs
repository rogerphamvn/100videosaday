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
