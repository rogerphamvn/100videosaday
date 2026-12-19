import { listVideoTemplates } from '../integrations/video-templates.mjs';

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'private, no-store, max-age=0'
};

const MAX_META_BODY_BYTES = 131_072;
const MAX_CHUNK_BODY_BYTES = 1_310_720; // ~1.25 MiB JSON wrapper for <= 650 KiB binary (<= 870 KiB base64)
const MAX_CHUNKS_PER_VIDEO = 32; // up to ~18 MB MP4
const VALID_DURATIONS = new Set([15, 20, 25, 30, 35, 45, 60]);
const encoder = new TextEncoder();

const json = (payload, status = 200, extra = {}) =>
  new Response(JSON.stringify(payload), { status, headers: { ...JSON_HEADERS, ...extra } });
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

async function readBoundedJson(request, maxBytes = MAX_META_BODY_BYTES) {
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

function base64ToBytes(b64) {
  const clean = String(b64 || '').replace(/\s+/gu, '');
  const binary = atob(clean);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

export async function ensureEditedVideoTables(env) {
  if (!env?.AUTH_DB) {
    const err = new Error('Database is not configured.');
    err.code = 'database_not_configured';
    err.status = 503;
    throw err;
  }
  await env.AUTH_DB.prepare(`CREATE TABLE IF NOT EXISTS edited_video_deliverables (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    concept_id TEXT NOT NULL DEFAULT 'C01',
    sku_code TEXT,
    title TEXT NOT NULL,
    template_id TEXT NOT NULL,
    template_title TEXT NOT NULL,
    motion_recipe_id TEXT,
    hub_skill TEXT,
    agent_recommended INTEGER NOT NULL DEFAULT 0,
    duration_s REAL NOT NULL DEFAULT 30,
    width INTEGER NOT NULL DEFAULT 720,
    height INTEGER NOT NULL DEFAULT 1280,
    fps INTEGER NOT NULL DEFAULT 30,
    lufs_measured REAL,
    true_peak_db REAL,
    size_bytes INTEGER NOT NULL DEFAULT 0,
    chunk_count INTEGER NOT NULL DEFAULT 0,
    mime_type TEXT NOT NULL DEFAULT 'video/mp4',
    source_job_ids_json TEXT NOT NULL DEFAULT '[]',
    scenes_json TEXT NOT NULL DEFAULT '[]',
    qa_summary_json TEXT,
    status TEXT NOT NULL DEFAULT 'uploading',
    origin TEXT NOT NULL DEFAULT 'mcp_local_ffmpeg',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`).run();
  await env.AUTH_DB.prepare(`CREATE TABLE IF NOT EXISTS edited_video_chunks (
    video_id TEXT NOT NULL,
    chunk_index INTEGER NOT NULL,
    base64_chunk TEXT NOT NULL,
    PRIMARY KEY (video_id, chunk_index)
  )`).run();
}

export function serializeEditedVideo(row) {
  if (!row) return null;
  const id = String(row.id);
  const sizeBytes = Number(row.size_bytes || 0);
  return {
    id,
    projectId: row.project_id,
    conceptId: row.concept_id || 'C01',
    skuCode: row.sku_code || null,
    title: row.title,
    templateId: row.template_id,
    templateTitle: row.template_title,
    motionRecipeId: row.motion_recipe_id || null,
    hubSkill: row.hub_skill || null,
    agentRecommended: Number(row.agent_recommended) === 1,
    durationS: Number(row.duration_s || 0),
    width: Number(row.width || 720),
    height: Number(row.height || 1280),
    fps: Number(row.fps || 30),
    lufsMeasured: row.lufs_measured != null ? Number(row.lufs_measured) : null,
    truePeakDb: row.true_peak_db != null ? Number(row.true_peak_db) : null,
    sizeBytes,
    sizeMb: Number((sizeBytes / 1_048_576).toFixed(2)),
    chunkCount: Number(row.chunk_count || 0),
    mimeType: row.mime_type || 'video/mp4',
    sourceJobIds: safeParse(row.source_job_ids_json, []) || [],
    scenes: safeParse(row.scenes_json, []) || [],
    qaSummary: safeParse(row.qa_summary_json, null),
    status: row.status,
    origin: row.origin || 'mcp_local_ffmpeg',
    streamUrl: `/api/edited-videos/${encodeURIComponent(id)}/stream`,
    downloadUrl: `/api/edited-videos/${encodeURIComponent(id)}/stream?download=1`,
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0)
  };
}

export async function listReadyEditedVideos(env, projectId, limit = 24) {
  await ensureEditedVideoTables(env);
  const rows = await allRows(
    env.AUTH_DB.prepare(
      `SELECT * FROM edited_video_deliverables
        WHERE project_id = ? AND status = 'ready'
        ORDER BY agent_recommended DESC, created_at DESC
        LIMIT ?`
    ).bind(projectId, Math.max(1, Math.min(50, Number(limit) || 24)))
  );
  return rows.map(serializeEditedVideo);
}

async function listPendingEditRequests(env, projectId) {
  try {
    const rows = await allRows(
      env.AUTH_DB.prepare(
        `SELECT id, target_agent, task_type, status, payload_json, result_json, error_message, created_at, updated_at
           FROM agent_bridge_jobs
          WHERE project_id = ? AND task_type = 'video_auto_edit'
          ORDER BY created_at DESC LIMIT 12`
      ).bind(projectId)
    );
    return rows.map((r) => {
      const payload = safeParse(r.payload_json, {}) || {};
      const result = safeParse(r.result_json, null);
      return {
        jobId: r.id,
        targetAgent: r.target_agent,
        status: r.status,
        templateId: payload.templateId || null,
        templateTitle: payload.templateTitle || null,
        motionRecipeId: payload.motionRecipeId || null,
        hubSkill: payload.hubSkill || null,
        targetDurationS: Number(payload.targetDurationS || 30),
        conceptId: payload.conceptId || 'C01',
        sourceJobIds: Array.isArray(payload.sourceJobIds) ? payload.sourceJobIds : [],
        result,
        errorMessage: r.error_message || null,
        createdAt: Number(r.created_at || 0),
        updatedAt: Number(r.updated_at || 0)
      };
    });
  } catch {
    return [];
  }
}

function parseByteRange(rangeHeader, totalLength) {
  if (!rangeHeader || !rangeHeader.startsWith('bytes=')) return null;
  const spec = rangeHeader.slice(6).split(',')[0].trim();
  const match = /^(\d*)-(\d*)$/u.exec(spec);
  if (!match) return { invalid: true };
  let start = match[1] ? Number(match[1]) : null;
  let end = match[2] ? Number(match[2]) : null;
  if (start === null && end === null) return { invalid: true };
  if (start === null) {
    const suffix = Math.min(totalLength, end);
    start = Math.max(0, totalLength - suffix);
    end = totalLength - 1;
  } else {
    if (end === null || end >= totalLength) end = totalLength - 1;
  }
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start > end || start >= totalLength) {
    return { invalid: true };
  }
  return { start, end };
}

const STANDARD_CHUNK_RAW_BYTES = 600 * 1024;

async function handleStreamVideo(request, env, videoId) {
  await ensureEditedVideoTables(env);
  const row = await env.AUTH_DB.prepare(
    'SELECT id, title, template_id, mime_type, size_bytes, chunk_count, status FROM edited_video_deliverables WHERE id = ?'
  ).bind(videoId).first();
  if (!row || row.status !== 'ready') {
    return json({ error: 'edited_video_not_found', message: 'Edited video deliverable was not found.' }, 404);
  }

  const url = new URL(request.url);
  const safeSlug = `${row.template_id || 'edited'}-${row.id}`.replace(/[^a-zA-Z0-9._-]+/gu, '-');
  const headers = {
    'Content-Type': row.mime_type || 'video/mp4',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=300'
  };
  if (url.searchParams.get('download') === '1') {
    headers['Content-Disposition'] = `attachment; filename="${safeSlug}.mp4"`;
  }

  const declaredTotal = Number(row.size_bytes || 0);
  const chunkCount = Number(row.chunk_count || 0);
  const rangeHdr = request.headers.get('Range');

  // Fast-path HEAD without loading chunks when total size is known
  if (request.method === 'HEAD' && declaredTotal > 0 && !rangeHdr) {
    return new Response(null, {
      status: 200,
      headers: { ...headers, 'Content-Length': String(declaredTotal) }
    });
  }

  // Fast-path byte-range slicing: read ONLY the overlapping 600 KiB chunks from D1 (5-8x faster scrubbing!)
  if (rangeHdr && declaredTotal > 0 && chunkCount > 0) {
    const fastRange = parseByteRange(rangeHdr, declaredTotal);
    if (fastRange?.invalid) {
      return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${declaredTotal}` } });
    }
    if (fastRange) {
      // Cap open-ended browser probes (`bytes=0-`) to 1.2 MiB per 206 response so initial playback starts instantly!
      const isOpenEnded = /^bytes=\d+-\s*$/u.test(rangeHdr.split(',')[0].trim());
      const effectiveEnd = isOpenEnded
        ? Math.min(fastRange.end, fastRange.start + (2 * STANDARD_CHUNK_RAW_BYTES) - 1)
        : fastRange.end;
      const firstIdx = Math.floor(fastRange.start / STANDARD_CHUNK_RAW_BYTES);
      const lastIdx = Math.min(chunkCount - 1, Math.floor(effectiveEnd / STANDARD_CHUNK_RAW_BYTES));
      const sliceRows = await allRows(
        env.AUTH_DB.prepare(
          'SELECT chunk_index, base64_chunk FROM edited_video_chunks WHERE video_id = ? AND chunk_index >= ? AND chunk_index <= ? ORDER BY chunk_index ASC'
        ).bind(videoId, firstIdx, lastIdx)
      );
      if (sliceRows.length === (lastIdx - firstIdx + 1)) {
        const decoded = sliceRows.map((c) => base64ToBytes(c.base64_chunk));
        const expectedLastLen = declaredTotal - (chunkCount - 1) * STANDARD_CHUNK_RAW_BYTES;
        const sizesValid = sliceRows.every((c, i) => {
          const idx = Number(c.chunk_index);
          const expected = idx === chunkCount - 1 ? expectedLastLen : STANDARD_CHUNK_RAW_BYTES;
          return decoded[i].byteLength === expected;
        });
        if (sizesValid) {
          const spanBytes = decoded.reduce((s, a) => s + a.byteLength, 0);
          const spanBuf = new Uint8Array(spanBytes);
          let off = 0;
          for (const part of decoded) { spanBuf.set(part, off); off += part.byteLength; }
          const relStart = fastRange.start - firstIdx * STANDARD_CHUNK_RAW_BYTES;
          const relEnd = effectiveEnd - firstIdx * STANDARD_CHUNK_RAW_BYTES;
          const outSlice = spanBuf.subarray(relStart, relEnd + 1);
          return new Response(request.method === 'HEAD' ? null : outSlice, {
            status: 206,
            headers: {
              ...headers,
              'Content-Range': `bytes ${fastRange.start}-${effectiveEnd}/${declaredTotal}`,
              'Content-Length': String(outSlice.byteLength)
            }
          });
        }
      }
    }
  }

  // Full download / fallback path
  const chunkRows = await allRows(
    env.AUTH_DB.prepare(
      'SELECT chunk_index, base64_chunk FROM edited_video_chunks WHERE video_id = ? ORDER BY chunk_index ASC'
    ).bind(videoId)
  );
  if (!chunkRows.length) {
    return json({ error: 'edited_video_chunks_missing' }, 404);
  }
  const parts = chunkRows.map((c) => base64ToBytes(c.base64_chunk));
  const totalBytes = parts.reduce((sum, arr) => sum + arr.byteLength, 0);
  const full = new Uint8Array(totalBytes);
  let offset = 0;
  for (const part of parts) {
    full.set(part, offset);
    offset += part.byteLength;
  }

  const range = parseByteRange(rangeHdr, totalBytes);
  if (range?.invalid) {
    return new Response(null, {
      status: 416,
      headers: { ...headers, 'Content-Range': `bytes */${totalBytes}` }
    });
  }
  if (range) {
    const slice = full.subarray(range.start, range.end + 1);
    return new Response(request.method === 'HEAD' ? null : slice, {
      status: 206,
      headers: {
        ...headers,
        'Content-Range': `bytes ${range.start}-${range.end}/${totalBytes}`,
        'Content-Length': String(slice.byteLength)
      }
    });
  }
  return new Response(request.method === 'HEAD' ? null : full, {
    status: 200,
    headers: { ...headers, 'Content-Length': String(totalBytes) }
  });
}

export async function handleEditedVideos(request, env, authMode = 'session_ui', pathnameOverride = null) {
  try {
    const url = new URL(request.url);
    const pathname = pathnameOverride || url.pathname;
    const subPath = pathname.replace(/^\/api(?:\/integrations\/mcp)?\/edited-videos/, '') || '/';
    const templates = listVideoTemplates();
    const tplById = new Map(templates.map((t) => [t.id, t]));

    // 1. Stream binary MP4 (with HTTP 206 Range support for smooth iPad/Safari/Chrome scrubbing)
    const streamMatch = /^\/([a-zA-Z0-9._:-]{4,128})\/stream$/u.exec(subPath);
    if (streamMatch && ['GET', 'HEAD'].includes(request.method)) {
      return await handleStreamVideo(request, env, streamMatch[1]);
    }

    // 2. List ready edited deliverables + pending auto-edit requests
    if (subPath === '/' && request.method === 'GET') {
      const projectId = requiredId(url.searchParams.get('projectId') || url.searchParams.get('project_id'), 'projectId');
      const [videos, editRequests] = await Promise.all([
        listReadyEditedVideos(env, projectId),
        listPendingEditRequests(env, projectId)
      ]);
      return json({ ok: true, projectId, count: videos.length, videos, editRequests });
    }

    // 3. Init chunked upload of an auto-edited long-form video deliverable
    if (subPath === '/init' && request.method === 'POST') {
      await ensureEditedVideoTables(env);
      const body = await readBoundedJson(request, MAX_META_BODY_BYTES);
      const projectId = requiredId(body.projectId || body.project_id, 'projectId');
      const proj = await env.AUTH_DB.prepare('SELECT id FROM production_projects WHERE id = ?').bind(projectId).first();
      if (!proj) return json({ error: 'project_not_found', message: 'Project was not found.' }, 404);

      const templateId = cleanStr(body.templateId || body.template_id, 80);
      const tpl = tplById.get(templateId);
      if (!tpl) {
        return json({ error: 'invalid_template_id', message: `Unknown video template: ${templateId}` }, 400);
      }

      const id = cleanStr(body.id, 96) || `evid_${crypto.randomUUID().slice(0, 12)}`;
      if (!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{3,95}$/u.test(id)) {
        return json({ error: 'invalid_video_id' }, 400);
      }
      const title = cleanStr(body.title, 180) || `${tpl.title} · Clip Dài`;
      const conceptId = cleanStr(body.conceptId || body.concept_id || 'C01', 40) || 'C01';
      const skuCode = cleanStr(body.skuCode || body.sku_code, 64) || null;
      const durationS = Math.max(5, Math.min(180, Number(body.durationS ?? body.duration_s ?? 30) || 30));
      const width = Math.max(240, Math.min(2160, Number(body.width) || 720));
      const height = Math.max(240, Math.min(3840, Number(body.height) || 1280));
      const fps = Math.max(15, Math.min(60, Number(body.fps) || 30));
      const lufsMeasured = body.lufsMeasured != null ? Number(body.lufsMeasured) : (body.lufs_measured != null ? Number(body.lufs_measured) : null);
      const truePeakDb = body.truePeakDb != null ? Number(body.truePeakDb) : (body.true_peak_db != null ? Number(body.true_peak_db) : null);
      const agentRecommended = body.agentRecommended === true || body.agent_recommended === true ? 1 : 0;
      const sourceJobIds = Array.isArray(body.sourceJobIds || body.source_job_ids)
        ? (body.sourceJobIds || body.source_job_ids).map((s) => cleanStr(String(s), 96)).filter(Boolean).slice(0, 20)
        : [];
      const scenes = Array.isArray(body.scenes) ? body.scenes.slice(0, 24) : [];
      const qaSummary = body.qaSummary && typeof body.qaSummary === 'object'
        ? body.qaSummary
        : (body.qa_summary && typeof body.qa_summary === 'object' ? body.qa_summary : null);
      const origin = cleanStr(body.origin, 48) || (authMode === 'api_token' ? 'mcp_local_ffmpeg' : 'session_ui');
      const ts = nowSeconds();

      await env.AUTH_DB.prepare('DELETE FROM edited_video_chunks WHERE video_id = ?').bind(id).run();
      await env.AUTH_DB.prepare(
        `INSERT INTO edited_video_deliverables
          (id, project_id, concept_id, sku_code, title, template_id, template_title, motion_recipe_id, hub_skill,
           agent_recommended, duration_s, width, height, fps, lufs_measured, true_peak_db, size_bytes, chunk_count,
           mime_type, source_job_ids_json, scenes_json, qa_summary_json, status, origin, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 'video/mp4', ?, ?, ?, 'uploading', ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           title = excluded.title,
           template_id = excluded.template_id,
           template_title = excluded.template_title,
           motion_recipe_id = excluded.motion_recipe_id,
           hub_skill = excluded.hub_skill,
           agent_recommended = excluded.agent_recommended,
           duration_s = excluded.duration_s,
           width = excluded.width,
           height = excluded.height,
           fps = excluded.fps,
           lufs_measured = excluded.lufs_measured,
           true_peak_db = excluded.true_peak_db,
           size_bytes = 0,
           chunk_count = 0,
           source_job_ids_json = excluded.source_job_ids_json,
           scenes_json = excluded.scenes_json,
           qa_summary_json = excluded.qa_summary_json,
           status = 'uploading',
           origin = excluded.origin,
           updated_at = excluded.updated_at`
      ).bind(
        id,
        projectId,
        conceptId,
        skuCode,
        title,
        tpl.id,
        tpl.title,
        cleanStr(body.motionRecipeId || body.motion_recipe_id, 64) || tpl.motionRecipeId,
        cleanStr(body.hubSkill || body.hub_skill, 120) || tpl.hubSkill,
        agentRecommended,
        durationS,
        width,
        height,
        fps,
        Number.isFinite(lufsMeasured) ? lufsMeasured : null,
        Number.isFinite(truePeakDb) ? truePeakDb : null,
        JSON.stringify(sourceJobIds),
        JSON.stringify(scenes),
        qaSummary ? JSON.stringify(qaSummary) : null,
        origin,
        ts,
        ts
      ).run();

      const row = await env.AUTH_DB.prepare('SELECT * FROM edited_video_deliverables WHERE id = ?').bind(id).first();
      return json({ ok: true, video: serializeEditedVideo(row) }, 201);
    }

    // 4. Upload single base64 chunk
    const chunkMatch = /^\/([a-zA-Z0-9._:-]{4,128})\/chunk$/u.exec(subPath);
    if (chunkMatch && request.method === 'POST') {
      await ensureEditedVideoTables(env);
      const videoId = chunkMatch[1];
      const existing = await env.AUTH_DB.prepare('SELECT id, status FROM edited_video_deliverables WHERE id = ?').bind(videoId).first();
      if (!existing) return json({ error: 'edited_video_not_found' }, 404);

      const body = await readBoundedJson(request, MAX_CHUNK_BODY_BYTES);
      const chunkIndex = Number(body.chunkIndex ?? body.chunk_index);
      const base64Chunk = typeof (body.base64Chunk ?? body.base64_chunk) === 'string'
        ? String(body.base64Chunk ?? body.base64_chunk).trim()
        : '';
      if (!Number.isInteger(chunkIndex) || chunkIndex < 0 || chunkIndex >= MAX_CHUNKS_PER_VIDEO) {
        return json({ error: 'invalid_chunk_index', message: `chunkIndex must be 0..${MAX_CHUNKS_PER_VIDEO - 1}.` }, 400);
      }
      if (!base64Chunk || base64Chunk.length > 960_000 || !/^[A-Za-z0-9+/=]+$/u.test(base64Chunk)) {
        return json({ error: 'invalid_base64_chunk', message: 'Chunk must be valid base64 <= 960 KiB.' }, 400);
      }

      await env.AUTH_DB.prepare(
        `INSERT INTO edited_video_chunks (video_id, chunk_index, base64_chunk)
         VALUES (?, ?, ?)
         ON CONFLICT(video_id, chunk_index) DO UPDATE SET base64_chunk = excluded.base64_chunk`
      ).bind(videoId, chunkIndex, base64Chunk).run();

      return json({ ok: true, videoId, chunkIndex, chunkBase64Chars: base64Chunk.length });
    }

    // 5. Finalize chunked upload
    const finMatch = /^\/([a-zA-Z0-9._:-]{4,128})\/finalize$/u.exec(subPath);
    if (finMatch && request.method === 'POST') {
      await ensureEditedVideoTables(env);
      const videoId = finMatch[1];
      const existing = await env.AUTH_DB.prepare('SELECT * FROM edited_video_deliverables WHERE id = ?').bind(videoId).first();
      if (!existing) return json({ error: 'edited_video_not_found' }, 404);

      const body = await readBoundedJson(request, MAX_META_BODY_BYTES);
      const expectedChunks = Number(body.chunkCount ?? body.chunk_count ?? 0);
      const rows = await allRows(
        env.AUTH_DB.prepare('SELECT chunk_index, base64_chunk FROM edited_video_chunks WHERE video_id = ? ORDER BY chunk_index ASC').bind(videoId)
      );
      if (!rows.length || (expectedChunks > 0 && rows.length !== expectedChunks)) {
        return json({
          error: 'chunk_count_mismatch',
          message: `Expected ${expectedChunks} chunks, found ${rows.length}.`
        }, 400);
      }
      let totalBytes = 0;
      for (let i = 0; i < rows.length; i += 1) {
        if (Number(rows[i].chunk_index) !== i) {
          return json({ error: 'chunk_sequence_gap', message: `Missing chunk index ${i}.` }, 400);
        }
        const b64 = String(rows[i].base64_chunk || '');
        const pad = b64.endsWith('==') ? 2 : (b64.endsWith('=') ? 1 : 0);
        totalBytes += Math.floor((b64.length * 3) / 4) - pad;
      }

      const ts = nowSeconds();
      await env.AUTH_DB.prepare(
        `UPDATE edited_video_deliverables
            SET status = 'ready', size_bytes = ?, chunk_count = ?, updated_at = ?
          WHERE id = ?`
      ).bind(totalBytes, rows.length, ts, videoId).run();

      const readyRow = await env.AUTH_DB.prepare('SELECT * FROM edited_video_deliverables WHERE id = ?').bind(videoId).first();
      return json({ ok: true, video: serializeEditedVideo(readyRow) });
    }

    // 6. Request Auto-Edit from Web App (User selects any of the 12 TikReel templates + duration)
    if (subPath === '/request-edit' && request.method === 'POST') {
      await ensureEditedVideoTables(env);
      const body = await readBoundedJson(request, MAX_META_BODY_BYTES);
      const projectId = requiredId(body.projectId || body.project_id, 'projectId');
      const proj = await env.AUTH_DB.prepare('SELECT id, name FROM production_projects WHERE id = ?').bind(projectId).first();
      if (!proj) return json({ error: 'project_not_found', message: 'Project was not found.' }, 404);

      const templateId = cleanStr(body.templateId || body.template_id, 80);
      const tpl = tplById.get(templateId);
      if (!tpl) {
        return json({ error: 'invalid_template_id', message: 'Mẫu dựng video không hợp lệ.' }, 400);
      }

      const rawDur = Number(body.targetDurationS ?? body.target_duration_s ?? 30);
      const targetDurationS = VALID_DURATIONS.has(rawDur) ? rawDur : 30;
      const conceptId = cleanStr(body.conceptId || body.concept_id || 'C01', 40) || 'C01';
      const note = cleanStr(body.note, 500);

      let sourceJobIds = Array.isArray(body.sourceJobIds || body.source_job_ids)
        ? (body.sourceJobIds || body.source_job_ids).map((s) => cleanStr(String(s), 96)).filter(Boolean).slice(0, 12)
        : [];
      if (!sourceJobIds.length) {
        const vidJobs = await allRows(
          env.AUTH_DB.prepare(
            `SELECT id FROM media_runtime_jobs
              WHERE project_id = ? AND media_type = 'video' AND status = 'complete'
              ORDER BY created_at DESC LIMIT 6`
          ).bind(projectId)
        ).catch(() => []);
        sourceJobIds = vidJobs.map((r) => r.id);
      }

      const existingReady = await env.AUTH_DB.prepare(
        `SELECT * FROM edited_video_deliverables
          WHERE project_id = ? AND template_id = ? AND status = 'ready'
          ORDER BY created_at DESC LIMIT 1`
      ).bind(projectId, tpl.id).first();

      const jobId = `edit_${crypto.randomUUID().slice(0, 12)}`;
      const ts = nowSeconds();
      const jobPayload = {
        templateId: tpl.id,
        templateTitle: tpl.title,
        motionRecipeId: tpl.motionRecipeId,
        hubSkill: tpl.hubSkill,
        editPipeline: tpl.editPipeline,
        captionStyle: tpl.captionStyle,
        targetDurationS,
        conceptId,
        sourceJobIds,
        note: note || `Auto-edit clip dài ${targetDurationS}s chuẩn -14 LUFS + Pass E++ sạch hộp/lông theo mẫu ${tpl.title}`,
        audioTargetLufs: -14,
        truePeakMaxDb: -1.0,
        zeroPaidApiSpend: true
      };

      await env.AUTH_DB.prepare(
        `CREATE TABLE IF NOT EXISTS agent_bridge_jobs (
          id TEXT PRIMARY KEY,
          project_id TEXT NOT NULL,
          concept_id TEXT,
          target_agent TEXT NOT NULL,
          task_type TEXT NOT NULL,
          model_hint TEXT,
          prompt_text TEXT,
          payload_json TEXT,
          status TEXT NOT NULL DEFAULT 'queued',
          origin TEXT NOT NULL DEFAULT 'session_ui',
          claimed_by TEXT,
          result_json TEXT,
          error_message TEXT,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL,
          completed_at INTEGER
        )`
      ).run();

      await env.AUTH_DB.prepare(
        `INSERT INTO agent_bridge_jobs
          (id, project_id, concept_id, target_agent, task_type, model_hint, prompt_text, payload_json, status, origin, created_at, updated_at)
         VALUES (?, ?, ?, 'antigravity', 'video_auto_edit', ?, ?, ?, 'queued', ?, ?, ?)`
      ).bind(
        jobId,
        projectId,
        conceptId,
        `${tpl.motionRecipeId} · ${tpl.hubSkill}`,
        `Auto-edit ${targetDurationS}s video for ${proj.name} using template ${tpl.title} (${tpl.motionRecipeId})`,
        JSON.stringify(jobPayload),
        authMode === 'api_token' ? 'api_token' : 'session_ui',
        ts,
        ts
      ).run();

      return json({
        ok: true,
        requestId: jobId,
        status: 'queued',
        template: {
          id: tpl.id,
          title: tpl.title,
          motionRecipeId: tpl.motionRecipeId,
          hubSkill: tpl.hubSkill
        },
        targetDurationS,
        sourceJobIds,
        existingDeliverable: existingReady ? serializeEditedVideo(existingReady) : null,
        message: `Đã xếp lệnh Auto-Edit clip dài ${targetDurationS}s theo mẫu "${tpl.title}" (${tpl.motionRecipeId}) vào hàng đợi Antigravity Video Hub ($0 API).`
      }, 201);
    }

    return json({ error: 'not_found' }, 404);
  } catch (error) {
    const status = Number.isInteger(error?.status) && error.status >= 400 && error.status <= 599 ? error.status : 500;
    return json({ error: error?.code || 'edited_video_error', message: error?.message || 'Edited video operation failed.' }, status);
  }
}
