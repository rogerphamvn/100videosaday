import {
  CAPTION_RESEARCH_PLAYBOOK,
  formatFullCaption,
  lintCaptionForPlatform,
  generateMultiPlatformCaptions,
  distillTasteRuleProposal,
  buildFinetuneJsonl
} from '../integrations/caption-studio.mjs';
import { loadProjectProductContext } from './edited-video-api.mjs';

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'private, no-store, max-age=0'
};

const MAX_BODY_BYTES = 262_144;
const MAX_BATCH_CAPTIONS = 30;
const VALID_QA_STATUSES = new Set(['draft', 'lint_passed', 'cd_approved', 'golden_verified', 'rejected']);
const VALID_PUBLISH_STATUSES = new Set(['draft', 'ready_to_post', 'scheduled', 'published', 'archived']);
const encoder = new TextEncoder();

const json = (payload, status = 200, extra = {}) =>
  new Response(JSON.stringify(payload), { status, headers: { ...JSON_HEADERS, ...extra } });
const nowSeconds = () => Math.floor(Date.now() / 1000);
const safeParse = (raw, fb = null) => { try { return JSON.parse(raw); } catch { return fb; } };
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

async function readBoundedJson(request, maxBytes = MAX_BODY_BYTES) {
  const ct = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (ct !== 'application/json') {
    const err = new Error('Content-Type application/json is required.');
    err.code = 'content_type_required';
    err.status = 415;
    throw err;
  }
  const text = await request.text();
  if (encoder.encode(text).byteLength > maxBytes) {
    const err = new Error(`Request payload exceeds ${Math.round(maxBytes / 1024)} KiB.`);
    err.code = 'request_too_large';
    err.status = 413;
    throw err;
  }
  let parsed;
  try { parsed = JSON.parse(text); } catch {
    const err = new Error('Request body must be valid JSON.');
    err.code = 'invalid_json';
    err.status = 400;
    throw err;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    const err = new Error('Request body must be a JSON object.');
    err.code = 'invalid_json';
    err.status = 400;
    throw err;
  }
  return parsed;
}

export async function ensureCaptionTables(env) {
  if (!env?.AUTH_DB) {
    const err = new Error('Database is not configured.');
    err.code = 'database_not_configured';
    err.status = 503;
    throw err;
  }
  await env.AUTH_DB.prepare(`CREATE TABLE IF NOT EXISTS social_caption_library (
    id TEXT PRIMARY KEY,
    idempotency_key TEXT UNIQUE,
    project_id TEXT NOT NULL,
    brand_name TEXT,
    sku_code TEXT,
    concept_id TEXT,
    video_id TEXT,
    platform TEXT NOT NULL,
    framework_id TEXT NOT NULL,
    tone_mood TEXT NOT NULL,
    title TEXT,
    hook_line TEXT NOT NULL,
    body_text TEXT NOT NULL,
    cta_line TEXT,
    hashtags_json TEXT NOT NULL DEFAULT '[]',
    seo_keywords_json TEXT NOT NULL DEFAULT '[]',
    full_caption TEXT NOT NULL,
    char_count INTEGER NOT NULL DEFAULT 0,
    publishing_tip_vi TEXT,
    platform_lint_json TEXT,
    lint_pass INTEGER NOT NULL DEFAULT 0,
    qa_status TEXT NOT NULL DEFAULT 'draft',
    publish_status TEXT NOT NULL DEFAULT 'draft',
    scheduled_at INTEGER,
    published_at INTEGER,
    external_post_id TEXT,
    media_download_url TEXT,
    media_stream_url TEXT,
    authored_by TEXT NOT NULL DEFAULT 'caption-studio-engine',
    approved_by TEXT,
    approved_at INTEGER,
    finetune_notes TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    parent_caption_id TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`).run();

  await env.AUTH_DB.prepare(
    'CREATE INDEX IF NOT EXISTS idx_social_caption_proj_plat ON social_caption_library(project_id, platform, created_at DESC)'
  ).run();
  await env.AUTH_DB.prepare(
    'CREATE INDEX IF NOT EXISTS idx_social_caption_qa ON social_caption_library(project_id, qa_status, publish_status)'
  ).run();

  await env.AUTH_DB.prepare(`CREATE TABLE IF NOT EXISTS caption_observed_metrics (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    caption_id TEXT NOT NULL,
    platform TEXT NOT NULL,
    views INTEGER NOT NULL DEFAULT 0,
    ctr_pct REAL NOT NULL DEFAULT 0,
    saves INTEGER NOT NULL DEFAULT 0,
    comments INTEGER NOT NULL DEFAULT 0,
    shares INTEGER NOT NULL DEFAULT 0,
    orders INTEGER NOT NULL DEFAULT 0,
    source_origin TEXT NOT NULL DEFAULT 'manual_entry',
    note TEXT,
    recorded_by TEXT,
    recorded_at INTEGER NOT NULL
  )`).run();

  await env.AUTH_DB.prepare(
    'CREATE INDEX IF NOT EXISTS idx_caption_metrics_caption ON caption_observed_metrics(caption_id, recorded_at DESC)'
  ).run();

  await env.AUTH_DB.prepare(`CREATE TABLE IF NOT EXISTS caption_taste_rules (
    version_id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    sku_code TEXT,
    platform TEXT,
    parent_version_id TEXT,
    rule_delta_json TEXT NOT NULL,
    eval_summary_json TEXT NOT NULL,
    proposed_by TEXT NOT NULL,
    approved_by TEXT,
    status TEXT NOT NULL DEFAULT 'proposed',
    created_at INTEGER NOT NULL,
    activated_at INTEGER,
    rolled_back_at INTEGER
  )`).run();

  await env.AUTH_DB.prepare(
    'CREATE INDEX IF NOT EXISTS idx_caption_taste_rules_proj ON caption_taste_rules(project_id, status, created_at DESC)'
  ).run();
}

function serializeMetric(row) {
  if (!row) return null;
  return {
    id: row.id,
    projectId: row.project_id,
    captionId: row.caption_id,
    platform: row.platform,
    views: Number(row.views || 0),
    ctrPct: Number(row.ctr_pct || 0),
    saves: Number(row.saves || 0),
    comments: Number(row.comments || 0),
    shares: Number(row.shares || 0),
    orders: Number(row.orders || 0),
    sourceOrigin: row.source_origin || 'manual_entry',
    note: row.note || null,
    recordedBy: row.recorded_by || null,
    recordedAt: Number(row.recorded_at || 0)
  };
}

function serializeRule(row) {
  if (!row) return null;
  return {
    versionId: row.version_id,
    projectId: row.project_id,
    skuCode: row.sku_code || null,
    platform: row.platform || null,
    parentVersionId: row.parent_version_id || null,
    ruleDelta: safeParse(row.rule_delta_json, {}),
    evalSummary: safeParse(row.eval_summary_json, {}),
    proposedBy: row.proposed_by,
    approvedBy: row.approved_by || null,
    status: row.status,
    createdAt: Number(row.created_at || 0),
    activatedAt: row.activated_at != null ? Number(row.activated_at) : null,
    rolledBackAt: row.rolled_back_at != null ? Number(row.rolled_back_at) : null
  };
}

function serializeCaption(row, metric = null, videoMeta = null) {
  if (!row) return null;
  const hashtags = safeParse(row.hashtags_json, []) || [];
  const seoKeywords = safeParse(row.seo_keywords_json, []) || [];
  const platformLint = safeParse(row.platform_lint_json, null);
  const liveStreamUrl = videoMeta
    ? `/api/edited-videos/${encodeURIComponent(videoMeta.id)}/stream?v=${Number(videoMeta.updated_at || 0)}`
    : (row.media_stream_url || null);
  const liveDownloadUrl = videoMeta
    ? `/api/edited-videos/${encodeURIComponent(videoMeta.id)}/stream?download=1&v=${Number(videoMeta.updated_at || 0)}`
    : (row.media_download_url || null);
  return {
    id: row.id,
    idempotencyKey: row.idempotency_key || null,
    projectId: row.project_id,
    brandName: row.brand_name || null,
    skuCode: row.sku_code || null,
    conceptId: row.concept_id || null,
    videoId: row.video_id || null,
    platform: row.platform,
    frameworkId: row.framework_id,
    toneMood: row.tone_mood,
    title: row.title || '',
    hookLine: row.hook_line,
    bodyText: row.body_text,
    ctaLine: row.cta_line || '',
    hashtags,
    seoKeywords,
    fullCaption: row.full_caption,
    charCount: Number(row.char_count || 0),
    publishingTipVi: row.publishing_tip_vi || '',
    platformLint,
    lintPass: Number(row.lint_pass) === 1,
    qaStatus: row.qa_status || 'draft',
    publishStatus: row.publish_status || 'draft',
    scheduledAt: row.scheduled_at != null ? Number(row.scheduled_at) : null,
    publishedAt: row.published_at != null ? Number(row.published_at) : null,
    externalPostId: row.external_post_id || null,
    mediaDownloadUrl: liveDownloadUrl,
    mediaStreamUrl: liveStreamUrl,
    authoredBy: row.authored_by || 'caption-studio-engine',
    approvedBy: row.approved_by || null,
    approvedAt: row.approved_at != null ? Number(row.approved_at) : null,
    finetuneNotes: row.finetune_notes || null,
    version: Number(row.version || 1),
    parentCaptionId: row.parent_caption_id || null,
    observedMetrics: metric,
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0)
  };
}

async function loadLatestMetricsByCaption(env, projectId) {
  const rows = await allRows(
    env.AUTH_DB.prepare(
      'SELECT * FROM caption_observed_metrics WHERE project_id = ? ORDER BY recorded_at DESC, rowid DESC'
    ).bind(projectId)
  ).catch(() => []);
  const map = {};
  for (const r of rows) {
    if (!map[r.caption_id]) map[r.caption_id] = serializeMetric(r);
  }
  return map;
}

async function loadVideoMap(env, projectId) {
  const rows = await allRows(
    env.AUTH_DB.prepare(
      'SELECT id, updated_at, title, concept_id FROM edited_video_deliverables WHERE project_id = ? AND status = \'ready\''
    ).bind(projectId)
  ).catch(() => []);
  return new Map(rows.map((r) => [r.id, r]));
}

async function upsertCaptionRecord(env, item, productContext, ts, videoMap) {
  const platform = cleanStr(item.platform || 'tiktok', 40).toLowerCase() || 'tiktok';
  const frameworkId = cleanStr(item.frameworkId || item.framework_id || 'PASS', 40).toUpperCase() || 'PASS';
  const toneMood = cleanStr(item.toneMood || item.tone_mood || 'koc_authentic', 40).toLowerCase() || 'koc_authentic';
  const title = cleanStr(item.title || '', 240);
  const hookLine = cleanStr(item.hookLine || item.hook_line || '', 1500);
  const bodyText = cleanStr(item.bodyText || item.body_text || '', 40000);
  const ctaLine = cleanStr(item.ctaLine || item.cta_line || '', 1000);
  const hashtags = Array.isArray(item.hashtags) ? item.hashtags.map((x) => cleanStr(String(x), 64)).filter(Boolean) : [];
  const seoKeywords = Array.isArray(item.seoKeywords || item.seo_keywords)
    ? (item.seoKeywords || item.seo_keywords).map((x) => cleanStr(String(x), 80)).filter(Boolean)
    : [];
  const normalizedEntry = {
    platform,
    frameworkId,
    toneMood,
    title,
    hookLine,
    bodyText,
    ctaLine,
    hashtags,
    fullCaption: cleanStr(item.fullCaption || item.full_caption || '', 65000) || formatFullCaption({ hookLine, bodyText, ctaLine, hashtags })
  };
  const lint = lintCaptionForPlatform(normalizedEntry, productContext);
  const videoId = cleanStr(item.videoId || item.video_id || '', 96) || null;
  const videoMeta = videoId ? videoMap.get(videoId) : null;
  const mediaStreamUrl = cleanStr(item.mediaStreamUrl || item.media_stream_url || '', 300)
    || (videoMeta ? `/api/edited-videos/${encodeURIComponent(videoMeta.id)}/stream?v=${Number(videoMeta.updated_at || 0)}` : null);
  const mediaDownloadUrl = cleanStr(item.mediaDownloadUrl || item.media_download_url || '', 300)
    || (videoMeta ? `/api/edited-videos/${encodeURIComponent(videoMeta.id)}/stream?download=1&v=${Number(videoMeta.updated_at || 0)}` : null);

  const idempotencyKey = cleanStr(item.idempotencyKey || item.idempotency_key || '', 180) || null;
  const requestedId = cleanStr(item.id || '', 96);

  let existing = null;
  if (idempotencyKey) {
    existing = await env.AUTH_DB.prepare(
      'SELECT * FROM social_caption_library WHERE idempotency_key = ?'
    ).bind(idempotencyKey).first();
  }
  if (!existing && requestedId) {
    existing = await env.AUTH_DB.prepare(
      'SELECT * FROM social_caption_library WHERE id = ? AND project_id = ?'
    ).bind(requestedId, item.projectId).first();
  }

  const id = existing?.id || requestedId || `cap_${crypto.randomUUID().slice(0, 12)}`;
  const version = existing ? Number(existing.version || 1) + 1 : 1;
  const authoredBy = cleanStr(item.authoredBy || item.authored_by || existing?.authored_by || 'caption-studio-engine', 80) || 'caption-studio-engine';
  const reqPublish = cleanStr(item.publishStatus || item.publish_status || existing?.publish_status || 'draft', 32) || 'draft';
  const publishStatus = VALID_PUBLISH_STATUSES.has(reqPublish) ? reqPublish : 'draft';
  if (['ready_to_post', 'scheduled', 'published'].includes(publishStatus) && !lint.pass) {
    const err = new Error(`Caption cho ${platform} chưa đạt Platform Lint / TT 06 nên không thể đặt trạng thái ${publishStatus}.`);
    err.code = 'caption_lint_failed';
    err.status = 422;
    err.lint = lint;
    throw err;
  }

  // Never allow /save or /generate to self-promote directly to golden_verified/cd_approved without /approve
  const reqQa = cleanStr(item.qaStatus || item.qa_status || '', 32);
  let qaStatus = 'draft';
  if (reqQa === 'lint_passed' && lint.pass) qaStatus = 'lint_passed';
  else if (!reqQa && lint.pass && existing?.qa_status && ['draft', 'lint_passed'].includes(existing.qa_status)) qaStatus = existing.qa_status;

  await env.AUTH_DB.prepare(
    `INSERT INTO social_caption_library (
      id, idempotency_key, project_id, brand_name, sku_code, concept_id, video_id,
      platform, framework_id, tone_mood, title, hook_line, body_text, cta_line,
      hashtags_json, seo_keywords_json, full_caption, char_count, publishing_tip_vi,
      platform_lint_json, lint_pass, qa_status, publish_status,
      media_download_url, media_stream_url, authored_by, finetune_notes, version, parent_caption_id,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      brand_name = excluded.brand_name,
      sku_code = excluded.sku_code,
      concept_id = excluded.concept_id,
      video_id = excluded.video_id,
      platform = excluded.platform,
      framework_id = excluded.framework_id,
      tone_mood = excluded.tone_mood,
      title = excluded.title,
      hook_line = excluded.hook_line,
      body_text = excluded.body_text,
      cta_line = excluded.cta_line,
      hashtags_json = excluded.hashtags_json,
      seo_keywords_json = excluded.seo_keywords_json,
      full_caption = excluded.full_caption,
      char_count = excluded.char_count,
      publishing_tip_vi = excluded.publishing_tip_vi,
      platform_lint_json = excluded.platform_lint_json,
      lint_pass = excluded.lint_pass,
      qa_status = excluded.qa_status,
      publish_status = excluded.publish_status,
      media_download_url = excluded.media_download_url,
      media_stream_url = excluded.media_stream_url,
      authored_by = excluded.authored_by,
      finetune_notes = excluded.finetune_notes,
      version = excluded.version,
      updated_at = excluded.updated_at`
  ).bind(
    id,
    idempotencyKey,
    item.projectId,
    cleanStr(item.brandName || item.brand_name || productContext.brandName || '', 120) || null,
    cleanStr(item.skuCode || item.sku_code || productContext.skuCode || '', 64) || null,
    cleanStr(item.conceptId || item.concept_id || '', 40) || null,
    videoId,
    platform,
    frameworkId,
    toneMood,
    title || null,
    hookLine,
    bodyText,
    ctaLine || null,
    JSON.stringify(hashtags),
    JSON.stringify(seoKeywords),
    normalizedEntry.fullCaption,
    normalizedEntry.fullCaption.length,
    cleanStr(item.publishingTipVi || item.publishing_tip_vi || '', 400) || null,
    JSON.stringify(lint),
    lint.pass ? 1 : 0,
    qaStatus,
    publishStatus,
    mediaDownloadUrl,
    mediaStreamUrl,
    authoredBy,
    cleanStr(item.finetuneNotes || item.finetune_notes || '', 600) || null,
    version,
    cleanStr(item.parentCaptionId || item.parent_caption_id || '', 96) || null,
    existing?.created_at || ts,
    ts
  ).run();

  const row = await env.AUTH_DB.prepare('SELECT * FROM social_caption_library WHERE id = ?').bind(id).first();
  return serializeCaption(row, null, videoMeta);
}

export async function handleCaptionStudio(request, env, authMode = 'session_ui', pathnameOverride = null) {
  try {
    const url = new URL(request.url);
    const pathname = pathnameOverride || url.pathname;
    const subPath = pathname.replace(/^\/api(?:\/integrations\/mcp)?\/captions/, '') || '/';

    if (subPath === '/research' && request.method === 'GET') {
      return json({ ok: true, research: CAPTION_RESEARCH_PLAYBOOK });
    }

    await ensureCaptionTables(env);

    // GET / -> list library + observed metrics + scoped taste rules
    if (subPath === '/' && request.method === 'GET') {
      const projectId = requiredId(url.searchParams.get('projectId') || url.searchParams.get('project_id'), 'projectId');
      const skuCode = cleanStr(url.searchParams.get('skuCode') || url.searchParams.get('sku_code') || '', 64);
      const platform = cleanStr(url.searchParams.get('platform') || '', 40).toLowerCase();
      const videoId = cleanStr(url.searchParams.get('videoId') || url.searchParams.get('video_id') || '', 96);

      const conditions = ['project_id = ?'];
      const bindings = [projectId];
      if (skuCode) { conditions.push('sku_code = ?'); bindings.push(skuCode); }
      if (platform) { conditions.push('platform = ?'); bindings.push(platform); }
      if (videoId) { conditions.push('video_id = ?'); bindings.push(videoId); }

      const [capRows, metricMap, ruleRows, videoMap] = await Promise.all([
        allRows(env.AUTH_DB.prepare(
          `SELECT * FROM social_caption_library WHERE ${conditions.join(' AND ')} ORDER BY updated_at DESC, rowid DESC LIMIT 120`
        ).bind(...bindings)),
        loadLatestMetricsByCaption(env, projectId),
        allRows(env.AUTH_DB.prepare(
          'SELECT * FROM caption_taste_rules WHERE project_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 40'
        ).bind(projectId)),
        loadVideoMap(env, projectId)
      ]);

      const captions = capRows.map((r) => serializeCaption(r, metricMap[r.id] || null, videoMap.get(r.video_id)));
      const tasteRules = ruleRows.map(serializeRule);
      const activeRule = tasteRules.find((r) => r.status === 'active') || null;
      const summary = {
        total: captions.length,
        draft: captions.filter((c) => c.qaStatus === 'draft').length,
        lintPassed: captions.filter((c) => c.lintPass).length,
        lintFailed: captions.filter((c) => !c.lintPass).length,
        cdApproved: captions.filter((c) => c.qaStatus === 'cd_approved').length,
        goldenVerified: captions.filter((c) => c.qaStatus === 'golden_verified').length,
        readyToPost: captions.filter((c) => c.publishStatus === 'ready_to_post').length,
        scheduled: captions.filter((c) => c.publishStatus === 'scheduled').length,
        published: captions.filter((c) => c.publishStatus === 'published').length,
        observedCount: Object.keys(metricMap).length,
        activeTasteRuleVersion: activeRule?.versionId || null
      };

      return json({
        ok: true,
        projectId,
        research: CAPTION_RESEARCH_PLAYBOOK,
        captions,
        tasteRules,
        summary
      });
    }

    // POST /generate -> generate parameterized drafts across selected platforms
    if (subPath === '/generate' && request.method === 'POST') {
      const body = await readBoundedJson(request, MAX_BODY_BYTES);
      const projectId = requiredId(body.projectId || body.project_id, 'projectId');
      const proj = await env.AUTH_DB.prepare('SELECT id, name FROM production_projects WHERE id = ?').bind(projectId).first();
      if (!proj) return json({ error: 'project_not_found', message: 'Project was not found.' }, 404);

      const videoId = cleanStr(body.videoId || body.video_id || '', 96) || null;
      const conceptId = cleanStr(body.conceptId || body.concept_id || 'C02', 40) || 'C02';
      const frameworkId = cleanStr(body.frameworkId || body.framework_id || 'PASS', 40).toUpperCase() || 'PASS';
      const toneMood = cleanStr(body.toneMood || body.tone_mood || 'koc_authentic', 40).toLowerCase() || 'koc_authentic';
      const authoredBy = cleanStr(body.authoredBy || body.authored_by || '', 80)
        || (authMode === 'api_token' ? 'mcp-caption-agent' : 'caption-studio-engine');
      const platforms = Array.isArray(body.platforms) ? body.platforms : undefined;

      const [productContext, videoRow, goldenRows, activeRuleRow, videoMap] = await Promise.all([
        loadProjectProductContext(env, projectId),
        videoId
          ? env.AUTH_DB.prepare('SELECT id, title, concept_id, template_id FROM edited_video_deliverables WHERE id = ? AND project_id = ?').bind(videoId, projectId).first().catch(() => null)
          : Promise.resolve(null),
        allRows(env.AUTH_DB.prepare(
          "SELECT * FROM social_caption_library WHERE project_id = ? AND qa_status IN ('golden_verified', 'cd_approved') ORDER BY updated_at DESC LIMIT 6"
        ).bind(projectId)).catch(() => []),
        env.AUTH_DB.prepare(
          "SELECT * FROM caption_taste_rules WHERE project_id = ? AND status = 'active' ORDER BY activated_at DESC LIMIT 1"
        ).bind(projectId).first().catch(() => null),
        loadVideoMap(env, projectId)
      ]);

      const activeTasteRule = serializeRule(activeRuleRow);
      const goldenPatterns = goldenRows.map((r) => serializeCaption(r));
      const generated = generateMultiPlatformCaptions({
        projectId,
        videoInfo: videoRow ? { id: videoRow.id, title: videoRow.title, conceptId: videoRow.concept_id } : null,
        conceptInfo: { conceptId, hookText: cleanStr(body.hookText || body.hook_text || '', 200) },
        productContext,
        platforms,
        frameworkId,
        toneMood,
        goldenPatterns,
        activeTasteRule,
        authoredBy
      });

      const ts = nowSeconds();
      const saved = [];
      for (const g of generated) {
        const key = `capgen:${projectId}:${videoId || conceptId}:${g.platform}:${g.frameworkId}:${g.toneMood}`;
        const row = await upsertCaptionRecord(env, { ...g, idempotencyKey: key }, productContext, ts, videoMap);
        saved.push(row);
      }

      return json({
        ok: true,
        projectId,
        generatedCount: saved.length,
        appliedTasteRuleVersion: activeTasteRule?.versionId || null,
        captions: saved
      }, 201);
    }

    // POST /save -> single or batch save with strict Platform Lint & TT 06 guard
    if (subPath === '/save' && request.method === 'POST') {
      const body = await readBoundedJson(request, MAX_BODY_BYTES);
      const projectId = requiredId(body.projectId || body.project_id, 'projectId');
      const proj = await env.AUTH_DB.prepare('SELECT id FROM production_projects WHERE id = ?').bind(projectId).first();
      if (!proj) return json({ error: 'project_not_found', message: 'Project was not found.' }, 404);

      const items = Array.isArray(body.captions) ? body.captions : [body.caption && typeof body.caption === 'object' ? body.caption : body];
      if (!items.length || items.length > MAX_BATCH_CAPTIONS) {
        return json({ error: 'invalid_batch_size', message: `Chỉ lưu tối đa ${MAX_BATCH_CAPTIONS} caption mỗi lần.` }, 400);
      }

      const [productContext, videoMap] = await Promise.all([
        loadProjectProductContext(env, projectId),
        loadVideoMap(env, projectId)
      ]);
      const ts = nowSeconds();
      const saved = [];
      for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        saved.push(await upsertCaptionRecord(env, { ...item, projectId }, productContext, ts, videoMap));
      }
      return json({ ok: true, projectId, savedCount: saved.length, captions: saved });
    }

    // POST /approve -> cross-author QA & publish status promotion (blocks self-approval)
    if (subPath === '/approve' && request.method === 'POST') {
      const body = await readBoundedJson(request, MAX_BODY_BYTES);
      const projectId = requiredId(body.projectId || body.project_id, 'projectId');
      const captionId = requiredId(body.captionId || body.caption_id, 'captionId');

      const existing = await env.AUTH_DB.prepare(
        'SELECT * FROM social_caption_library WHERE id = ? AND project_id = ?'
      ).bind(captionId, projectId).first();
      if (!existing) return json({ error: 'caption_not_found', message: 'Không tìm thấy caption trong dự án.' }, 404);

      const qaStatus = cleanStr(body.qaStatus || body.qa_status || existing.qa_status || 'draft', 32);
      const publishStatus = cleanStr(body.publishStatus || body.publish_status || existing.publish_status || 'draft', 32);
      if (!VALID_QA_STATUSES.has(qaStatus)) {
        return json({ error: 'invalid_qa_status', message: `qaStatus không hợp lệ: ${qaStatus}` }, 400);
      }
      if (!VALID_PUBLISH_STATUSES.has(publishStatus)) {
        return json({ error: 'invalid_publish_status', message: `publishStatus không hợp lệ: ${publishStatus}` }, 400);
      }

      const approvedBy = cleanStr(body.approvedBy || body.approved_by || '', 80);
      if (qaStatus === 'golden_verified' || qaStatus === 'cd_approved') {
        if (!approvedBy) {
          return json({ error: 'approved_by_required', message: 'Cần ghi rõ người duyệt (approvedBy) khi duyệt CD/Golden.' }, 400);
        }
        if (approvedBy.toLowerCase() === String(existing.authored_by || '').trim().toLowerCase()) {
          return json({
            error: 'self_approval_forbidden',
            message: 'Không thể tự duyệt caption do chính mình tạo (approvedBy phải khác authoredBy).'
          }, 422);
        }
      }

      const needsLint = ['golden_verified', 'cd_approved'].includes(qaStatus) || ['ready_to_post', 'scheduled', 'published'].includes(publishStatus);
      if (needsLint && Number(existing.lint_pass) !== 1) {
        return json({
          error: 'caption_lint_failed',
          message: 'Caption phải vượt qua Platform Lint & TT 06/2011 trước khi duyệt Golden hoặc chuyển sẵn sàng đăng.'
        }, 422);
      }

      const ts = nowSeconds();
      const scheduledAt = body.scheduledAt != null || body.scheduled_at != null
        ? Number(body.scheduledAt ?? body.scheduled_at)
        : existing.scheduled_at;
      const publishedAt = publishStatus === 'published'
        ? (body.publishedAt != null ? Number(body.publishedAt) : (existing.published_at || ts))
        : existing.published_at;
      const externalPostId = cleanStr(body.externalPostId || body.external_post_id || existing.external_post_id || '', 160) || null;
      const finetuneNotes = cleanStr(body.finetuneNotes || body.finetune_notes || existing.finetune_notes || '', 600) || null;

      await env.AUTH_DB.prepare(
        `UPDATE social_caption_library
            SET qa_status = ?,
                publish_status = ?,
                approved_by = COALESCE(?, approved_by),
                approved_at = CASE WHEN ? IS NOT NULL THEN ? ELSE approved_at END,
                finetune_notes = ?,
                scheduled_at = ?,
                published_at = ?,
                external_post_id = ?,
                updated_at = ?
          WHERE id = ?`
      ).bind(
        qaStatus,
        publishStatus,
        approvedBy || null,
        approvedBy || null,
        ts,
        finetuneNotes,
        Number.isFinite(Number(scheduledAt)) ? Number(scheduledAt) : null,
        Number.isFinite(Number(publishedAt)) ? Number(publishedAt) : null,
        externalPostId,
        ts,
        captionId
      ).run();

      const [updated, metricMap, videoMap] = await Promise.all([
        env.AUTH_DB.prepare('SELECT * FROM social_caption_library WHERE id = ?').bind(captionId).first(),
        loadLatestMetricsByCaption(env, projectId),
        loadVideoMap(env, projectId)
      ]);
      return json({
        ok: true,
        caption: serializeCaption(updated, metricMap[captionId] || null, videoMap.get(updated.video_id))
      });
    }

    // POST /metrics -> log observed post performance into isolated caption_observed_metrics table
    if (subPath === '/metrics' && request.method === 'POST') {
      const body = await readBoundedJson(request, MAX_BODY_BYTES);
      const projectId = requiredId(body.projectId || body.project_id, 'projectId');
      const captionId = requiredId(body.captionId || body.caption_id, 'captionId');

      const cap = await env.AUTH_DB.prepare(
        'SELECT id, platform FROM social_caption_library WHERE id = ? AND project_id = ?'
      ).bind(captionId, projectId).first();
      if (!cap) return json({ error: 'caption_not_found', message: 'Không tìm thấy caption để ghi nhận chỉ số.' }, 404);

      const id = `cmet_${crypto.randomUUID().slice(0, 12)}`;
      const ts = nowSeconds();
      const nonNegInt = (v) => Math.max(0, Math.round(Number(v || 0) || 0));
      const ctrPct = Math.max(0, Math.min(100, Number(body.ctrPct ?? body.ctr_pct ?? 0) || 0));
      const sourceOrigin = cleanStr(body.sourceOrigin || body.source_origin || 'manual_entry', 64) || 'manual_entry';
      const note = cleanStr(body.note || '', 500) || null;
      const recordedBy = cleanStr(body.recordedBy || body.recorded_by || '', 80) || (authMode === 'api_token' ? 'mcp_agent' : 'owner');

      await env.AUTH_DB.prepare(
        `INSERT INTO caption_observed_metrics
          (id, project_id, caption_id, platform, views, ctr_pct, saves, comments, shares, orders, source_origin, note, recorded_by, recorded_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        id,
        projectId,
        captionId,
        cap.platform,
        nonNegInt(body.views),
        Number(ctrPct.toFixed(2)),
        nonNegInt(body.saves),
        nonNegInt(body.comments),
        nonNegInt(body.shares),
        nonNegInt(body.orders),
        sourceOrigin,
        note,
        recordedBy,
        ts
      ).run();

      const row = await env.AUTH_DB.prepare('SELECT * FROM caption_observed_metrics WHERE id = ?').bind(id).first();
      return json({ ok: true, metric: serializeMetric(row) }, 201);
    }

    // POST /backfill -> Scoped Taste Rulebook (Few-Shot Taste Memory): propose_rule / activate_rule / rollback_rule
    if (subPath === '/backfill' && request.method === 'POST') {
      const body = await readBoundedJson(request, MAX_BODY_BYTES);
      const projectId = requiredId(body.projectId || body.project_id, 'projectId');
      const action = cleanStr(body.action || 'propose_rule', 40).toLowerCase();
      const ts = nowSeconds();

      if (action === 'propose_rule') {
        const skuCode = cleanStr(body.skuCode || body.sku_code || '', 64) || null;
        const platform = cleanStr(body.platform || '', 40).toLowerCase() || null;
        const proposedBy = cleanStr(body.proposedBy || body.proposed_by || '', 80)
          || (authMode === 'api_token' ? 'mcp-backfill-agent' : 'caption-backfill-agent');

        const conditions = ['project_id = ?'];
        const bindings = [projectId];
        if (skuCode) { conditions.push('sku_code = ?'); bindings.push(skuCode); }
        if (platform) { conditions.push('platform = ?'); bindings.push(platform); }

        const [capRows, metricMap, currentActive] = await Promise.all([
          allRows(env.AUTH_DB.prepare(
            `SELECT * FROM social_caption_library WHERE ${conditions.join(' AND ')} ORDER BY updated_at DESC LIMIT 80`
          ).bind(...bindings)),
          loadLatestMetricsByCaption(env, projectId),
          env.AUTH_DB.prepare(
            `SELECT version_id FROM caption_taste_rules
              WHERE project_id = ? AND status = 'active'
                AND COALESCE(sku_code, '') = COALESCE(?, '')
                AND COALESCE(platform, '') = COALESCE(?, '')
              ORDER BY activated_at DESC LIMIT 1`
          ).bind(projectId, skuCode, platform).first().catch(() => null)
        ]);

        const proposal = distillTasteRuleProposal({
          captions: capRows,
          observedMetricsByCaption: metricMap,
          proposedBy
        });
        const versionId = `trule_${crypto.randomUUID().slice(0, 12)}`;

        await env.AUTH_DB.prepare(
          `INSERT INTO caption_taste_rules
            (version_id, project_id, sku_code, platform, parent_version_id, rule_delta_json, eval_summary_json, proposed_by, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'proposed', ?)`
        ).bind(
          versionId,
          projectId,
          skuCode,
          platform,
          currentActive?.version_id || null,
          JSON.stringify(proposal.ruleDelta),
          JSON.stringify(proposal.evalSummary),
          proposal.proposedBy,
          ts
        ).run();

        const row = await env.AUTH_DB.prepare('SELECT * FROM caption_taste_rules WHERE version_id = ?').bind(versionId).first();
        return json({ ok: true, rule: serializeRule(row) }, 201);
      }

      if (action === 'activate_rule') {
        const versionId = requiredId(body.versionId || body.version_id, 'versionId');
        const approvedBy = cleanStr(body.approvedBy || body.approved_by || '', 80);
        if (!approvedBy) {
          return json({ error: 'approved_by_required', message: 'Cần approvedBy để kích hoạt Taste Rule.' }, 400);
        }
        const rule = await env.AUTH_DB.prepare(
          'SELECT * FROM caption_taste_rules WHERE version_id = ? AND project_id = ?'
        ).bind(versionId, projectId).first();
        if (!rule) return json({ error: 'taste_rule_not_found', message: 'Không tìm thấy phiên bản Taste Rule.' }, 404);

        if (approvedBy.toLowerCase() === String(rule.proposed_by || '').trim().toLowerCase()) {
          return json({
            error: 'self_approval_forbidden',
            message: 'Không thể tự kích hoạt Taste Rule do chính mình đề xuất (approvedBy phải khác proposedBy).'
          }, 422);
        }

        await env.AUTH_DB.prepare(
          `UPDATE caption_taste_rules
              SET status = 'superseded'
            WHERE project_id = ? AND status = 'active'
              AND COALESCE(sku_code, '') = COALESCE(?, '')
              AND COALESCE(platform, '') = COALESCE(?, '')`
        ).bind(projectId, rule.sku_code, rule.platform).run();

        await env.AUTH_DB.prepare(
          `UPDATE caption_taste_rules
              SET status = 'active', approved_by = ?, activated_at = ?, rolled_back_at = NULL
            WHERE version_id = ?`
        ).bind(approvedBy, ts, versionId).run();

        const updated = await env.AUTH_DB.prepare('SELECT * FROM caption_taste_rules WHERE version_id = ?').bind(versionId).first();
        return json({ ok: true, rule: serializeRule(updated) });
      }

      if (action === 'rollback_rule') {
        const versionId = requiredId(body.versionId || body.version_id, 'versionId');
        const rule = await env.AUTH_DB.prepare(
          'SELECT * FROM caption_taste_rules WHERE version_id = ? AND project_id = ?'
        ).bind(versionId, projectId).first();
        if (!rule) return json({ error: 'taste_rule_not_found', message: 'Không tìm thấy phiên bản Taste Rule.' }, 404);

        await env.AUTH_DB.prepare(
          `UPDATE caption_taste_rules SET status = 'rolled_back', rolled_back_at = ? WHERE version_id = ?`
        ).bind(ts, versionId).run();

        let restored = null;
        if (rule.parent_version_id) {
          await env.AUTH_DB.prepare(
            `UPDATE caption_taste_rules SET status = 'active', activated_at = ?, rolled_back_at = NULL WHERE version_id = ? AND project_id = ?`
          ).bind(ts, rule.parent_version_id, projectId).run();
          restored = serializeRule(
            await env.AUTH_DB.prepare('SELECT * FROM caption_taste_rules WHERE version_id = ?').bind(rule.parent_version_id).first()
          );
        }
        const rolledBackRule = serializeRule(
          await env.AUTH_DB.prepare('SELECT * FROM caption_taste_rules WHERE version_id = ?').bind(versionId).first()
        );
        return json({ ok: true, rolledBackRule, restoredRule: restored });
      }

      return json({ error: 'invalid_action', message: `Action backfill không hợp lệ: ${action}` }, 400);
    }

    // GET /export-finetune -> export Golden/CD-approved captions paired with observed metrics & taste rules
    if (subPath === '/export-finetune' && request.method === 'GET') {
      const projectId = requiredId(url.searchParams.get('projectId') || url.searchParams.get('project_id'), 'projectId');
      const format = cleanStr(url.searchParams.get('format') || 'jsonl', 16).toLowerCase() || 'jsonl';

      const [capRows, metricMap, ruleRows] = await Promise.all([
        allRows(env.AUTH_DB.prepare(
          "SELECT * FROM social_caption_library WHERE project_id = ? AND qa_status IN ('golden_verified', 'cd_approved') ORDER BY updated_at DESC"
        ).bind(projectId)),
        loadLatestMetricsByCaption(env, projectId),
        allRows(env.AUTH_DB.prepare(
          'SELECT * FROM caption_taste_rules WHERE project_id = ? ORDER BY created_at DESC LIMIT 20'
        ).bind(projectId))
      ]);

      const captions = capRows.map((r) => serializeCaption(r, metricMap[r.id] || null));
      const tasteRules = ruleRows.map(serializeRule);
      const jsonl = buildFinetuneJsonl(captions, tasteRules, metricMap);

      if (format === 'json') {
        const records = jsonl ? jsonl.split('\n').map((line) => JSON.parse(line)) : [];
        return json({ ok: true, projectId, count: records.length, records });
      }
      return new Response(jsonl, {
        status: 200,
        headers: {
          'Content-Type': 'application/x-ndjson; charset=utf-8',
          'Cache-Control': 'private, no-store, max-age=0',
          'Content-Disposition': 'attachment; filename="caption-golden-finetune.jsonl"'
        }
      });
    }

    return json({ error: 'not_found' }, 404);
  } catch (error) {
    const status = Number.isInteger(error?.status) && error.status >= 400 && error.status <= 599 ? error.status : 500;
    return json({
      error: error?.code || 'caption_studio_error',
      message: error?.message || 'Caption studio operation failed.',
      ...(error?.lint ? { lint: error.lint } : {})
    }, status);
  }
}
