import {
  PRODUCTION_STAGE_POLICY,
  VALID_QA_VERDICTS,
  VALID_STAGE_TIERS,
  buildCompiledPreview,
  buildPromotePayload,
  extractLessonsTags,
  extractReferenceSlots,
  inferStageTier,
  summarizeGoldenLibrary
} from '../integrations/golden-prompt-library.mjs';

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'private, no-store, max-age=0'
};
const MAX_BODY_BYTES = 524_288;
const encoder = new TextEncoder();

const json = (payload, status = 200) => new Response(JSON.stringify(payload), { status, headers: JSON_HEADERS });
const now = () => Math.floor(Date.now() / 1000);
const safeParse = (raw, fallback = null) => { try { return JSON.parse(raw); } catch { return fallback; } };
const allRows = async (stmt) => { const r = await stmt.all(); return r?.results ?? r ?? []; };

function requiredId(val, field = 'projectId') {
  if (typeof val !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/u.test(val)) {
    const err = new Error(`${field} is invalid.`);
    err.code = 'validation_failed';
    err.status = 400;
    throw err;
  }
  return val;
}

async function readBoundedJson(request) {
  const ct = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (ct !== 'application/json') {
    const err = new Error('Content-Type application/json is required.');
    err.code = 'content_type_required';
    err.status = 415;
    throw err;
  }
  const text = await request.text();
  if (encoder.encode(text).byteLength > MAX_BODY_BYTES) {
    const err = new Error('Request payload exceeds 512 KiB.');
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

async function ensureGoldenTable(env) {
  if (!env?.AUTH_DB) {
    const err = new Error('Database is not configured.');
    err.code = 'database_not_configured';
    err.status = 503;
    throw err;
  }
  await env.AUTH_DB.prepare(`CREATE TABLE IF NOT EXISTS golden_prompt_library (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    brand_name TEXT NOT NULL DEFAULT '',
    sku_code TEXT NOT NULL DEFAULT '',
    concept_id TEXT NOT NULL DEFAULT '',
    media_type TEXT NOT NULL CHECK (media_type IN ('image', 'video')),
    stage_tier TEXT NOT NULL DEFAULT '720p_verified'
      CHECK (stage_tier IN ('image_verified', '720p_verified', '2k_promoted', 'premium_promoted')),
    provider TEXT NOT NULL,
    model_id TEXT NOT NULL,
    resolution TEXT NOT NULL DEFAULT '720p',
    aspect_ratio TEXT NOT NULL DEFAULT '9:16',
    duration_s INTEGER,
    source_job_id TEXT UNIQUE,
    source_draft_id TEXT,
    asset_url TEXT,
    measured_usd REAL,
    reference_slots_json TEXT NOT NULL DEFAULT '[]',
    product_lock_json TEXT NOT NULL DEFAULT '{}',
    mega_prompt_json TEXT NOT NULL,
    negative_prompt_json TEXT NOT NULL,
    compiled_prompt_preview TEXT NOT NULL DEFAULT '',
    qa_verdict TEXT NOT NULL DEFAULT 'pass'
      CHECK (qa_verdict IN ('pass', 'pass_with_notes', 'needs_retest')),
    lessons_tags_json TEXT NOT NULL DEFAULT '[]',
    notes TEXT NOT NULL DEFAULT '',
    promoted_from_id TEXT,
    promoted_count INTEGER NOT NULL DEFAULT 0,
    origin TEXT NOT NULL DEFAULT 'session_ui',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`).run();
}

function rowToDto(row) {
  if (!row) return null;
  return {
    id: row.id,
    projectId: row.project_id,
    brandName: row.brand_name || '',
    skuCode: row.sku_code || '',
    conceptId: row.concept_id || '',
    mediaType: row.media_type,
    stageTier: row.stage_tier,
    provider: row.provider,
    modelId: row.model_id,
    resolution: row.resolution || '720p',
    aspectRatio: row.aspect_ratio || '9:16',
    durationS: row.duration_s == null ? null : Number(row.duration_s),
    sourceJobId: row.source_job_id || null,
    sourceDraftId: row.source_draft_id || null,
    assetUrl: row.asset_url || null,
    measuredUsd: row.measured_usd == null ? null : Number(row.measured_usd),
    referenceSlots: safeParse(row.reference_slots_json, []),
    productLock: safeParse(row.product_lock_json, {}),
    megaPrompt: safeParse(row.mega_prompt_json, {}),
    negativePrompt: safeParse(row.negative_prompt_json, {}),
    compiledPromptPreview: row.compiled_prompt_preview || '',
    qaVerdict: row.qa_verdict || 'pass',
    lessonsTags: safeParse(row.lessons_tags_json, []),
    notes: row.notes || '',
    promotedFromId: row.promoted_from_id || null,
    promotedCount: Number(row.promoted_count || 0),
    origin: row.origin || 'session_ui',
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at)
  };
}

async function resolveProjectContext(env, projectId) {
  const [proj, evgRow, packRow] = await Promise.all([
    env.AUTH_DB.prepare('SELECT id, name, product FROM production_projects WHERE id=?').bind(projectId).first().catch(() => null),
    env.AUTH_DB.prepare('SELECT payload_json FROM evg_handoffs WHERE project_id=? ORDER BY created_at DESC LIMIT 1').bind(projectId).first().catch(() => null),
    env.AUTH_DB.prepare('SELECT sku FROM ahmc_concept_packs WHERE project_id=? ORDER BY created_at DESC, rowid DESC LIMIT 1').bind(projectId).first().catch(() => null)
  ]);
  const evg = safeParse(evgRow?.payload_json, null);
  const skuCode = String(packRow?.sku || evg?.['01_nguon_that']?.sku || evg?.source?.sku || '').trim();
  const brandName = String(evg?.source?.brand || proj?.name || proj?.product || '').trim();
  return { proj, skuCode, brandName };
}

function inferResolutionFromDraft(mediaType, modelId, megaPrompt, explicitRes) {
  if (typeof explicitRes === 'string' && explicitRes.trim()) return explicitRes.trim();
  if (mediaType === 'image') {
    if (/minimax-h3\/image-edit/i.test(modelId)) return '2K';
    const w = Number(megaPrompt?.output?.widthPx || 0);
    return w >= 1800 ? '2K' : '1k';
  }
  if (/minimax-h3\/reference-to-video/i.test(modelId)) return '768P';
  if (/omni-1\.2-flash|omni-flash-1-2/i.test(modelId)) return '720p';
  return '720p';
}

async function extractEntryFromJob(env, jobRow, overrides = {}, origin = 'session_ui') {
  const [draftRow, quoteRow, ctx] = await Promise.all([
    jobRow.draft_id
      ? env.AUTH_DB.prepare('SELECT id, title, payload_json FROM workflow_drafts WHERE id=?').bind(jobRow.draft_id).first().catch(() => null)
      : Promise.resolve(null),
    jobRow.quote_id
      ? env.AUTH_DB.prepare('SELECT request_json FROM media_quotes WHERE id=?').bind(jobRow.quote_id).first().catch(() => null)
      : Promise.resolve(null),
    resolveProjectContext(env, jobRow.project_id)
  ]);

  const pair = safeParse(draftRow?.payload_json, null);
  if (!pair || typeof pair !== 'object' || !pair.megaPrompt || !pair.negativePrompt) {
    return null;
  }
  const quoteReq = safeParse(quoteRow?.request_json, {}) || {};
  const mega = pair.megaPrompt;
  const neg = pair.negativePrompt;
  const conceptId = String(
    overrides.conceptId
    || quoteReq.conceptId
    || mega?.provenance?.conceptId
    || (draftRow?.title?.match(/\b(C\d{1,3})\b/i)?.[1])
    || 'C01'
  ).trim().slice(0, 40);

  const resolution = inferResolutionFromDraft(jobRow.media_type, jobRow.model_id, mega, overrides.resolution || quoteReq.resolution);
  const stageTier = VALID_STAGE_TIERS.has(overrides.stageTier)
    ? overrides.stageTier
    : inferStageTier(jobRow.media_type, resolution, jobRow.model_id);
  const measuredUsd = jobRow.actual_microusd != null
    ? Number((Number(jobRow.actual_microusd) / 1e6).toFixed(6))
    : (jobRow.reserved_microusd != null ? Number((Number(jobRow.reserved_microusd) / 1e6).toFixed(6)) : null);

  const refSlots = extractReferenceSlots(mega, overrides.referenceSlots);
  const lessonsTags = extractLessonsTags({
    megaPrompt: mega,
    negativePrompt: neg,
    mediaType: jobRow.media_type,
    modelId: jobRow.model_id,
    stageTier,
    extraTags: overrides.lessonsTags
  });

  const qaVerdict = VALID_QA_VERDICTS.has(overrides.qaVerdict) ? overrides.qaVerdict : 'pass';
  const durationS = jobRow.media_type === 'video'
    ? (Number(mega?.creative?.durationS || 0) || null)
    : null;

  return {
    id: `gpl_${crypto.randomUUID()}`,
    projectId: jobRow.project_id,
    brandName: String(overrides.brandName || ctx.brandName || 'Brand').slice(0, 120),
    skuCode: String(overrides.skuCode || ctx.skuCode || '').slice(0, 80),
    conceptId,
    mediaType: jobRow.media_type,
    stageTier,
    provider: jobRow.provider,
    modelId: jobRow.model_id,
    resolution,
    aspectRatio: String(mega?.output?.aspectRatio || '9:16').slice(0, 16),
    durationS,
    sourceJobId: jobRow.id,
    sourceDraftId: jobRow.draft_id || null,
    assetUrl: `/api/media/assets/${encodeURIComponent(jobRow.id)}/0`,
    measuredUsd,
    referenceSlots: refSlots,
    productLock: mega.productLock || {},
    megaPrompt: mega,
    negativePrompt: neg,
    compiledPromptPreview: buildCompiledPreview(mega),
    qaVerdict,
    lessonsTags,
    notes: String(overrides.notes || `Back-filled từ job đạt chuẩn ${jobRow.id} (${jobRow.provider} · ${jobRow.model_id} · ${resolution})`).slice(0, 1000),
    promotedFromId: overrides.promotedFromId || quoteReq.promotedFromId || null,
    origin
  };
}

async function upsertGoldenEntry(env, entry) {
  const t = now();
  if (entry.sourceJobId) {
    const existing = await env.AUTH_DB.prepare('SELECT id, promoted_count FROM golden_prompt_library WHERE source_job_id=?')
      .bind(entry.sourceJobId).first();
    if (existing) {
      await env.AUTH_DB.prepare(`UPDATE golden_prompt_library SET
          brand_name=?, sku_code=?, concept_id=?, stage_tier=?, resolution=?,
          qa_verdict=?, lessons_tags_json=?, notes=?, updated_at=?
        WHERE id=?`)
        .bind(
          entry.brandName, entry.skuCode, entry.conceptId, entry.stageTier, entry.resolution,
          entry.qaVerdict, JSON.stringify(entry.lessonsTags), entry.notes, t, existing.id
        ).run();
      const row = await env.AUTH_DB.prepare('SELECT * FROM golden_prompt_library WHERE id=?').bind(existing.id).first();
      return { inserted: false, entry: rowToDto(row) };
    }
  }

  await env.AUTH_DB.prepare(`INSERT INTO golden_prompt_library (
      id, project_id, brand_name, sku_code, concept_id, media_type, stage_tier,
      provider, model_id, resolution, aspect_ratio, duration_s,
      source_job_id, source_draft_id, asset_url, measured_usd,
      reference_slots_json, product_lock_json, mega_prompt_json, negative_prompt_json,
      compiled_prompt_preview, qa_verdict, lessons_tags_json, notes,
      promoted_from_id, promoted_count, origin, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`)
    .bind(
      entry.id, entry.projectId, entry.brandName, entry.skuCode, entry.conceptId,
      entry.mediaType, entry.stageTier, entry.provider, entry.modelId, entry.resolution,
      entry.aspectRatio, entry.durationS, entry.sourceJobId || null, entry.sourceDraftId || null,
      entry.assetUrl || null, entry.measuredUsd,
      JSON.stringify(entry.referenceSlots || []),
      JSON.stringify(entry.productLock || {}),
      JSON.stringify(entry.megaPrompt),
      JSON.stringify(entry.negativePrompt),
      entry.compiledPromptPreview || '',
      entry.qaVerdict || 'pass',
      JSON.stringify(entry.lessonsTags || []),
      entry.notes || '',
      entry.promotedFromId || null,
      entry.origin || 'session_ui',
      t, t
    ).run();

  if (entry.promotedFromId) {
    await env.AUTH_DB.prepare('UPDATE golden_prompt_library SET promoted_count = promoted_count + 1, updated_at=? WHERE id=?')
      .bind(t, entry.promotedFromId).run().catch(() => {});
  }

  const row = await env.AUTH_DB.prepare('SELECT * FROM golden_prompt_library WHERE id=?').bind(entry.id).first();
  return { inserted: true, entry: rowToDto(row) };
}

async function listGoldenEntries(env, filters = {}) {
  await ensureGoldenTable(env);
  const where = [];
  const binds = [];
  if (filters.projectId) { where.push('project_id = ?'); binds.push(filters.projectId); }
  if (filters.skuCode) { where.push('sku_code = ?'); binds.push(filters.skuCode); }
  if (filters.mediaType && ['image', 'video'].includes(filters.mediaType)) { where.push('media_type = ?'); binds.push(filters.mediaType); }
  if (filters.stageTier && VALID_STAGE_TIERS.has(filters.stageTier)) { where.push('stage_tier = ?'); binds.push(filters.stageTier); }
  const limit = Math.max(1, Math.min(100, Number(filters.limit || 50)));
  const sql = `SELECT * FROM golden_prompt_library${where.length ? ` WHERE ${where.join(' AND ')}` : ''} ORDER BY updated_at DESC, created_at DESC LIMIT ${limit}`;
  const stmt = env.AUTH_DB.prepare(sql);
  const rows = await allRows(binds.length ? stmt.bind(...binds) : stmt);
  const entries = rows.map(rowToDto);
  return {
    policy: PRODUCTION_STAGE_POLICY,
    summary: summarizeGoldenLibrary(entries),
    entries
  };
}

export async function autoSaveCompletedJob(env, jobId, overrides = {}, origin = 'cloud_cron') {
  try {
    await ensureGoldenTable(env);
    const jobRow = await env.AUTH_DB.prepare("SELECT * FROM media_runtime_jobs WHERE id=? AND status='complete'").bind(jobId).first();
    if (!jobRow) return null;
    const entry = await extractEntryFromJob(env, jobRow, overrides, origin);
    if (!entry) return null;
    const saved = await upsertGoldenEntry(env, entry);
    return saved.entry;
  } catch {
    return null;
  }
}

export async function handleGoldenPrompts(request, env, authMode = 'session_ui', pathname = '') {
  try {
    const url = new URL(request.url);
    const path = pathname || url.pathname;
    const isBase = path === '/api/golden-prompts' || path === '/api/integrations/mcp/golden-prompts';
    const isBackfill = path === '/api/golden-prompts/backfill' || path === '/api/integrations/mcp/golden-prompts/backfill';
    const promoteMatch = path.match(/^\/api\/(?:integrations\/mcp\/)?golden-prompts\/([a-zA-Z0-9._:-]+)\/promote-payload$/u);

    if (isBase && request.method === 'GET') {
      const projectId = url.searchParams.get('projectId') || url.searchParams.get('project_id') || '';
      const data = await listGoldenEntries(env, {
        projectId: projectId ? requiredId(projectId, 'projectId') : '',
        skuCode: (url.searchParams.get('skuCode') || url.searchParams.get('sku_code') || '').trim(),
        mediaType: (url.searchParams.get('mediaType') || url.searchParams.get('media_type') || '').trim(),
        stageTier: (url.searchParams.get('stageTier') || url.searchParams.get('stage_tier') || '').trim(),
        limit: url.searchParams.get('limit')
      });
      return json({ ok: true, ...data });
    }

    if (promoteMatch && request.method === 'GET') {
      await ensureGoldenTable(env);
      const id = requiredId(promoteMatch[1], 'goldenPromptId');
      const row = await env.AUTH_DB.prepare('SELECT * FROM golden_prompt_library WHERE id=?').bind(id).first();
      if (!row) return json({ error: 'golden_prompt_not_found', message: 'Không tìm thấy Golden Prompt này.' }, 404);
      const presetId = (url.searchParams.get('presetId') || 'kie-minimax-h3-2k').trim();
      const entry = rowToDto(row);
      return json({ ok: true, entry, promotePayload: buildPromotePayload(entry, presetId) });
    }

    if (isBackfill && request.method === 'POST') {
      await ensureGoldenTable(env);
      const body = await readBoundedJson(request);
      const projectId = body.projectId || body.project_id ? requiredId(body.projectId || body.project_id, 'projectId') : '';
      const forceRefresh = body.forceRefresh === true;
      const sql = projectId
        ? "SELECT * FROM media_runtime_jobs WHERE project_id=? AND status='complete' ORDER BY created_at ASC LIMIT 100"
        : "SELECT * FROM media_runtime_jobs WHERE status='complete' ORDER BY created_at ASC LIMIT 100";
      const jobRows = await allRows(projectId ? env.AUTH_DB.prepare(sql).bind(projectId) : env.AUTH_DB.prepare(sql));

      let insertedCount = 0;
      let skippedExistingCount = 0;
      let skippedNoDraftCount = 0;
      const savedIds = [];

      for (const job of jobRows) {
        const already = await env.AUTH_DB.prepare('SELECT id FROM golden_prompt_library WHERE source_job_id=?').bind(job.id).first();
        if (already && !forceRefresh) {
          skippedExistingCount += 1;
          continue;
        }
        const entry = await extractEntryFromJob(env, job, {
          notes: body.notes || undefined
        }, authMode);
        if (!entry) {
          skippedNoDraftCount += 1;
          continue;
        }
        const res = await upsertGoldenEntry(env, entry);
        if (res.inserted) insertedCount += 1;
        else skippedExistingCount += 1;
        savedIds.push(res.entry.id);
      }

      const listed = await listGoldenEntries(env, { projectId });
      return json({
        ok: true,
        projectId: projectId || null,
        scannedCompletedJobs: jobRows.length,
        insertedCount,
        skippedExistingCount,
        skippedNoDraftCount,
        savedIds,
        ...listed
      }, 200);
    }

    if (isBase && request.method === 'POST') {
      await ensureGoldenTable(env);
      const body = await readBoundedJson(request);
      const projectId = requiredId(body.projectId || body.project_id, 'projectId');
      const jobId = body.jobId || body.job_id ? requiredId(body.jobId || body.job_id, 'jobId') : '';

      if (jobId) {
        const jobRow = await env.AUTH_DB.prepare('SELECT * FROM media_runtime_jobs WHERE id=? AND project_id=?').bind(jobId, projectId).first();
        if (!jobRow) return json({ error: 'media_job_not_found', message: 'Không tìm thấy job trong dự án này.' }, 404);
        if (jobRow.status !== 'complete') {
          return json({ error: 'job_not_complete', message: `Job ${jobId} đang ở trạng thái ${jobRow.status}; chỉ lưu Golden Prompt cho asset đã hoàn tất.` }, 409);
        }
        const entry = await extractEntryFromJob(env, jobRow, {
          brandName: body.brandName || body.brand_name,
          skuCode: body.skuCode || body.sku_code,
          conceptId: body.conceptId || body.concept_id,
          stageTier: body.stageTier || body.stage_tier,
          resolution: body.resolution,
          qaVerdict: body.qaVerdict || body.qa_verdict,
          lessonsTags: body.lessonsTags || body.lessons_tags,
          notes: body.notes,
          promotedFromId: body.promotedFromId || body.promoted_from_id,
          referenceSlots: body.referenceSlots || body.reference_slots
        }, authMode);
        if (!entry) return json({ error: 'draft_pair_missing', message: 'Job này chưa có Mega Prompt / Negative Prompt JSON hợp lệ.' }, 422);
        const saved = await upsertGoldenEntry(env, entry);
        return json({ ok: true, inserted: saved.inserted, entry: saved.entry }, saved.inserted ? 201 : 200);
      }

      // Direct save mode (Mega JSON + Negative JSON supplied directly by agent or UI)
      const megaPrompt = body.megaPrompt || body.mega_prompt;
      const negativePrompt = body.negativePrompt || body.negative_prompt;
      if (!megaPrompt || typeof megaPrompt !== 'object' || !negativePrompt || typeof negativePrompt !== 'object') {
        return json({ error: 'prompt_pair_required', message: 'Cần cung cấp jobId hoặc cặp megaPrompt + negativePrompt JSON.' }, 400);
      }
      const mediaType = ['image', 'video'].includes(body.mediaType || body.media_type)
        ? (body.mediaType || body.media_type)
        : (megaPrompt.mediaType === 'image' ? 'image' : 'video');
      const provider = String(body.provider || 'apimart').trim().toLowerCase().slice(0, 40);
      const modelId = String(body.modelId || body.model_id || (mediaType === 'image' ? 'gpt-image-2.5-flare' : 'gemini-omni-1.2-flash')).trim().slice(0, 120);
      const resolution = inferResolutionFromDraft(mediaType, modelId, megaPrompt, body.resolution);
      const stageTier = VALID_STAGE_TIERS.has(body.stageTier || body.stage_tier)
        ? (body.stageTier || body.stage_tier)
        : inferStageTier(mediaType, resolution, modelId);
      const ctx = await resolveProjectContext(env, projectId);
      const entry = {
        id: `gpl_${crypto.randomUUID()}`,
        projectId,
        brandName: String(body.brandName || body.brand_name || ctx.brandName || 'Brand').slice(0, 120),
        skuCode: String(body.skuCode || body.sku_code || ctx.skuCode || '').slice(0, 80),
        conceptId: String(body.conceptId || body.concept_id || 'C01').trim().slice(0, 40),
        mediaType,
        stageTier,
        provider,
        modelId,
        resolution,
        aspectRatio: String(body.aspectRatio || body.aspect_ratio || megaPrompt?.output?.aspectRatio || '9:16').slice(0, 16),
        durationS: mediaType === 'video' ? (Number(body.durationS || body.duration_s || megaPrompt?.creative?.durationS || 15) || 15) : null,
        sourceJobId: null,
        sourceDraftId: body.sourceDraftId || null,
        assetUrl: typeof (body.assetUrl || body.asset_url) === 'string' ? (body.assetUrl || body.asset_url).slice(0, 500) : null,
        measuredUsd: typeof (body.measuredUsd ?? body.measured_usd) === 'number' ? Number(body.measuredUsd ?? body.measured_usd) : null,
        referenceSlots: extractReferenceSlots(megaPrompt, body.referenceSlots || body.reference_slots),
        productLock: body.productLock || body.product_lock || megaPrompt.productLock || {},
        megaPrompt,
        negativePrompt,
        compiledPromptPreview: buildCompiledPreview(megaPrompt),
        qaVerdict: VALID_QA_VERDICTS.has(body.qaVerdict || body.qa_verdict) ? (body.qaVerdict || body.qa_verdict) : 'pass',
        lessonsTags: extractLessonsTags({
          megaPrompt,
          negativePrompt,
          mediaType,
          modelId,
          stageTier,
          extraTags: body.lessonsTags || body.lessons_tags
        }),
        notes: String(body.notes || '').slice(0, 1000),
        promotedFromId: body.promotedFromId || body.promoted_from_id || null,
        origin: authMode
      };
      const saved = await upsertGoldenEntry(env, entry);
      return json({ ok: true, inserted: saved.inserted, entry: saved.entry }, 201);
    }

    return json({ error: 'golden_prompts_route_not_found' }, 404);
  } catch (err) {
    const status = Number.isInteger(err?.status) ? err.status : 500;
    return json({ error: err?.code || 'golden_prompts_failed', message: err?.message || 'Golden Prompt Library error.' }, status);
  }
}
