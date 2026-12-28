import {
  listVideoTemplates,
  VIENEU_TVC_VOICES,
  STAGE1_TEMPLATE_VERSIONS,
  buildChainExpansionPlan
} from '../integrations/video-templates.mjs';
import {
  EXPLAINER_REPO_META,
  searchExplainerStyles
} from '../integrations/explainer-styles-catalog.mjs';
import {
  CD_BGM_CATALOG,
  CD_VISUAL_FX_PACKS,
  autoSelectCdDirection
} from '../integrations/cd-creative-direction.mjs';
import {
  buildNaturalAssetFilename,
  stripMp4Metadata
} from '../integrations/media-hygiene.mjs';

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'private, no-store, max-age=0'
};

const MAX_META_BODY_BYTES = 131_072;
const MAX_CHUNK_BODY_BYTES = 1_310_720; // ~1.25 MiB JSON wrapper for <= 650 KiB binary (<= 870 KiB base64)
const MAX_CHUNKS_PER_VIDEO = 64; // up to ~38 MB MP4 (64 × 600 KiB chunks via O(1)-memory ReadableStream)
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
  if (typeof Uint8Array.fromBase64 === 'function') {
    return Uint8Array.fromBase64(clean);
  }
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
    cd_status TEXT NOT NULL DEFAULT 'pending_cd_review',
    cd_score INTEGER,
    cd_verdict TEXT,
    cd_reviewer TEXT,
    cd_review_json TEXT,
    cd_reviewed_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`).run();
  // Ensure CD Gate columns exist on pre-0023 databases without breaking idempotency
  const cols = await allRows(env.AUTH_DB.prepare('PRAGMA table_info(edited_video_deliverables)')).catch(() => []);
  const colNames = new Set(cols.map((c) => String(c.name || '')));
  const migrations = [
    ['cd_status', "ALTER TABLE edited_video_deliverables ADD COLUMN cd_status TEXT NOT NULL DEFAULT 'pending_cd_review'"],
    ['cd_score', 'ALTER TABLE edited_video_deliverables ADD COLUMN cd_score INTEGER'],
    ['cd_verdict', 'ALTER TABLE edited_video_deliverables ADD COLUMN cd_verdict TEXT'],
    ['cd_reviewer', 'ALTER TABLE edited_video_deliverables ADD COLUMN cd_reviewer TEXT'],
    ['cd_review_json', 'ALTER TABLE edited_video_deliverables ADD COLUMN cd_review_json TEXT'],
    ['cd_reviewed_at', 'ALTER TABLE edited_video_deliverables ADD COLUMN cd_reviewed_at INTEGER']
  ];
  for (const [col, sql] of migrations) {
    if (colNames.size && !colNames.has(col)) {
      await env.AUTH_DB.prepare(sql).run().catch(() => {});
    }
  }
  await env.AUTH_DB.prepare(`CREATE TABLE IF NOT EXISTS edited_video_chunks (
    video_id TEXT NOT NULL,
    chunk_index INTEGER NOT NULL,
    base64_chunk TEXT NOT NULL,
    PRIMARY KEY (video_id, chunk_index)
  )`).run();
  await env.AUTH_DB.prepare(`CREATE TABLE IF NOT EXISTS video_production_flows (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    concept_id TEXT NOT NULL DEFAULT 'C02',
    current_stage TEXT NOT NULL DEFAULT 'stage1_template_pick',
    selected_template_id TEXT,
    selected_voice_engine TEXT NOT NULL DEFAULT 'vieneu-tts-v3-turbo',
    selected_voice_preset TEXT NOT NULL DEFAULT 'Ngọc Huyền',
    locked_demo_video_id TEXT,
    locked_demo_at INTEGER,
    target_chain_duration_s INTEGER NOT NULL DEFAULT 30,
    chain_plan_json TEXT,
    selected_bgm_id TEXT,
    selected_fx_pack_id TEXT,
    selected_muse_style_slug TEXT,
    selected_explainer_style_id TEXT,
    cd_direction_approved INTEGER NOT NULL DEFAULT 0,
    cd_direction_json TEXT,
    updated_by TEXT NOT NULL DEFAULT 'owner',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`).run();
  // Ensure 0026 CD Direction columns exist on pre-0026 databases without breaking idempotency
  const flowCols = await allRows(env.AUTH_DB.prepare('PRAGMA table_info(video_production_flows)')).catch(() => []);
  const flowColNames = new Set(flowCols.map((c) => String(c.name || '')));
  const flowMigrations = [
    ['selected_bgm_id', 'ALTER TABLE video_production_flows ADD COLUMN selected_bgm_id TEXT'],
    ['selected_fx_pack_id', 'ALTER TABLE video_production_flows ADD COLUMN selected_fx_pack_id TEXT'],
    ['selected_muse_style_slug', 'ALTER TABLE video_production_flows ADD COLUMN selected_muse_style_slug TEXT'],
    ['selected_explainer_style_id', 'ALTER TABLE video_production_flows ADD COLUMN selected_explainer_style_id TEXT'],
    ['cd_direction_approved', 'ALTER TABLE video_production_flows ADD COLUMN cd_direction_approved INTEGER NOT NULL DEFAULT 0'],
    ['cd_direction_json', 'ALTER TABLE video_production_flows ADD COLUMN cd_direction_json TEXT']
  ];
  for (const [col, sql] of flowMigrations) {
    if (flowColNames.size && !flowColNames.has(col)) {
      await env.AUTH_DB.prepare(sql).run().catch(() => {});
    }
  }
  await env.AUTH_DB.prepare(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_video_prod_flow_proj_concept ON video_production_flows(project_id, concept_id)'
  ).run();
}

export async function loadProjectProductContext(env, projectId) {
  const proj = await env.AUTH_DB.prepare(
    'SELECT id, name, product, market FROM production_projects WHERE id = ?'
  ).bind(projectId).first().catch(() => null);

  const rndRow = await env.AUTH_DB.prepare(
    'SELECT brand_name, sku_code, sku_name, payload_json, computed_plan_json FROM brand_rnd_handoffs WHERE project_id = ? ORDER BY updated_at DESC LIMIT 1'
  ).bind(projectId).first().catch(() => null);

  const perfRow = await env.AUTH_DB.prepare(
    'SELECT * FROM brand_performance_plans WHERE project_id = ? ORDER BY updated_at DESC LIMIT 1'
  ).bind(projectId).first().catch(() => null);

  const evgRow = await env.AUTH_DB.prepare(
    'SELECT sku, payload_json FROM evg_handoffs WHERE project_id = ? ORDER BY created_at DESC LIMIT 1'
  ).bind(projectId).first().catch(() => null);

  const rndPayload = safeParse(rndRow?.payload_json, null) || {};
  const rndPlan = safeParse(rndRow?.computed_plan_json, null) || {};
  const perfPayload = safeParse(perfRow?.payload_json || perfRow?.plan_json, null) || {};
  const evgPayload = safeParse(evgRow?.payload_json, null) || {};
  const evgSource = evgPayload['01_nguon_that'] || evgPayload.source || {};

  const pickStr = (...vals) => {
    for (const v of vals) {
      if (typeof v === 'string' && v.trim()) return v.trim();
    }
    return '';
  };
  const pickNum = (...vals) => {
    for (const v of vals) {
      const n = Number(v);
      if (Number.isFinite(n) && n > 0) return n;
    }
    return null;
  };
  const pickList = (...vals) => {
    for (const v of vals) {
      if (Array.isArray(v)) {
        const clean = v.map((x) => (typeof x === 'string' ? x.trim() : '')).filter(Boolean);
        if (clean.length) return clean;
      }
    }
    return null;
  };

  const evgMotivator = evgPayload['02_motivator'] || {};
  const extractStrings = (arr) => {
    if (!Array.isArray(arr)) return null;
    const out = arr
      .map((x) => (typeof x === 'string' ? x.trim() : (typeof x?.text === 'string' ? x.text.trim() : (typeof x?.fact === 'string' ? x.fact.trim() : (typeof x?.title === 'string' ? x.title.trim() : '')))))
      .filter(Boolean);
    return out.length ? out : null;
  };

  const STALE_S0_RE = /(?:hộp\s*kraft|thay\s*đầu|tháo\s*rời|refill|2\s*mặt\s*lông|cong\s*15)/iu;
  const safeS0Text = (val) => {
    const s = typeof val === 'string' ? val.trim() : '';
    if (!s || STALE_S0_RE.test(s)) return '';
    return s;
  };

  return {
    projectId,
    brandName: pickStr(rndRow?.brand_name, perfRow?.brand_name, perfPayload.brandName, evgSource.brand_name, evgSource.brand, proj?.name) || undefined,
    skuName: pickStr(safeS0Text(evgSource.ten_san_pham), safeS0Text(evgSource.product_name), rndRow?.sku_name, perfRow?.sku_name, perfPayload.skuName, proj?.product, proj?.name) || undefined,
    skuCode: pickStr(rndRow?.sku_code, perfRow?.sku_code, perfPayload.skuCode, evgRow?.sku) || undefined,
    category: pickStr(rndPayload.category, perfPayload.category, evgSource.category, evgSource.nganh_hang) || undefined,
    retailPriceVnd: pickNum(
      rndPayload.retail_price_vnd,
      rndPayload.gia_ban,
      rndPlan.unitEconomics?.retailPriceVnd,
      rndPlan.retailPriceVnd,
      perfPayload.retailPriceVnd,
      evgSource.gia_ban,
      evgSource.retail_price_vnd
    ),
    comparePriceVnd: pickNum(
      rndPayload.compare_price_vnd,
      rndPayload.gia_so_sanh,
      rndPlan.unitEconomics?.comparePriceVnd,
      rndPlan.comparePriceVnd,
      perfPayload.comparePriceVnd,
      evgSource.compare_price_vnd
    ),
    keySpecs: pickList(rndPayload.key_specs, rndPayload.usp_vat_ly, perfPayload.keySpecs, evgSource.diem_noi_bat, evgSource.key_specs)
      || extractStrings(evgSource.facts || evgSource.key_facts || evgSource.specifications),
    corePain: pickStr(
      rndPayload.core_pain,
      rndPayload.noi_dau_chinh,
      perfPayload.corePain,
      safeS0Text(evgSource.noi_dau),
      safeS0Text(evgSource.core_pain),
      Array.isArray(evgMotivator.pains) ? safeS0Text(typeof evgMotivator.pains[0] === 'string' ? evgMotivator.pains[0] : evgMotivator.pains[0]?.pain || evgMotivator.pains[0]?.title) : ''
    ) || undefined,
    proofPoints: pickList(rndPayload.proof_points, perfPayload.proofPoints, evgSource.bang_chung, evgSource.proof_points)
      || extractStrings(evgSource.proofs),
    routineNote: pickStr(rndPayload.routine_note, perfPayload.routineNote, safeS0Text(evgSource.routine_note)) || undefined,
    careNote: pickStr(rndPayload.care_note, perfPayload.careNote, safeS0Text(evgSource.care_note)) || undefined,
    packagingNote: pickStr(safeS0Text(rndPayload.packaging_note), safeS0Text(perfPayload.packagingNote), safeS0Text(evgSource.bao_bi), safeS0Text(evgSource.packaging)) || undefined,
    blockedTokens: pickList(rndPayload.blocked_tokens, perfPayload.blockedTokens, evgSource.tu_cam_s0) || []
  };
}

const CD_STATUS_BY_VERDICT = {
  SHIP: 'cd_approved',
  FIX: 'cd_fix_required',
  KILL: 'cd_killed'
};

export function validateAndNormalizeCdReview(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    const err = new Error('CD review payload must be a JSON object.');
    err.code = 'invalid_cd_review';
    err.status = 400;
    throw err;
  }
  const verdict = String(input.verdict || '').trim().toUpperCase();
  if (!Object.prototype.hasOwnProperty.call(CD_STATUS_BY_VERDICT, verdict)) {
    const err = new Error('verdict must be one of SHIP, FIX, or KILL.');
    err.code = 'invalid_cd_verdict';
    err.status = 400;
    throw err;
  }
  const rawScores = input.scores && typeof input.scores === 'object' ? input.scores : {};
  const readCriterion = (keys, label) => {
    for (const k of keys) {
      if (rawScores[k] != null && rawScores[k] !== '') {
        const n = Number(rawScores[k]);
        if (!Number.isFinite(n) || n < 0 || n > 10) {
          const err = new Error(`Criterion ${label} must be a number between 0 and 10.`);
          err.code = 'invalid_cd_score';
          err.status = 400;
          throw err;
        }
        return Math.round(n * 10) / 10;
      }
    }
    const err = new Error(`Missing required Creative Director rubric criterion: ${label}.`);
    err.code = 'missing_cd_criterion';
    err.status = 400;
    throw err;
  };
  const scores = {
    arc: readCriterion(['arc', 'ARC'], 'ARC'),
    seam: readCriterion(['seam', 'SEAM'], 'SEAM'),
    textLayer: readCriterion(['textLayer', 'text_layer', 'TEXT-LAYER', 'TEXT_LAYER'], 'TEXT-LAYER'),
    brandFit: readCriterion(['brandFit', 'brand_fit', 'BRAND-FIT', 'BRAND_FIT'], 'BRAND-FIT'),
    craft: readCriterion(['craft', 'CRAFT'], 'CRAFT')
  };
  const totalScore = Math.round(scores.arc + scores.seam + scores.textLayer + scores.brandFit + scores.craft);
  const minCriterion = Math.min(scores.arc, scores.seam, scores.textLayer, scores.brandFit, scores.craft);
  const fatalDefects = Array.isArray(input.fatalDefects || input.fatal_defects)
    ? (input.fatalDefects || input.fatal_defects).map((x) => cleanStr(String(x), 240)).filter(Boolean).slice(0, 12)
    : [];
  const kongmingVerdict = cleanStr(String(input.kongmingVerdict || input.kongming_verdict || 'PASS'), 32).toUpperCase() || 'PASS';

  if (verdict === 'SHIP') {
    const reasons = [];
    if (totalScore < 40) reasons.push(`totalScore ${totalScore}/50 < 40`);
    if (minCriterion < 7) reasons.push(`min criterion ${minCriterion}/10 < 7`);
    if (fatalDefects.length > 0) reasons.push(`${fatalDefects.length} fatal defect(s) present`);
    if (kongmingVerdict === 'FIX_REQUIRED' || kongmingVerdict === 'FAIL') reasons.push(`Kongming verdict is ${kongmingVerdict}`);
    if (reasons.length) {
      const err = new Error(`CD Gate rejected SHIP verdict (${reasons.join('; ')}). Must meet >= 40/50, every criterion >= 7/10, 0 fatal defects, and Kongming PASS.`);
      err.code = 'cd_gate_ship_rejected';
      err.status = 422;
      throw err;
    }
  }

  const reviewer = cleanStr(input.reviewer || 'creative-director-gate (Blind CD)', 120) || 'creative-director-gate';
  const round = Math.max(1, Math.min(20, Math.round(Number(input.round || 1) || 1)));
  const priorRoundSummary = cleanStr(input.priorRoundSummary || input.prior_round_summary || '', 300) || null;
  const rubric = cleanStr(input.rubric || 'creative-taste-engine/loai-4-video-assembled', 120);
  const notes = Array.isArray(input.notes)
    ? input.notes.map((x) => cleanStr(String(x), 280)).filter(Boolean).slice(0, 10)
    : [];
  const evidenceSheets = Array.isArray(input.evidenceSheets || input.evidence_sheets)
    ? (input.evidenceSheets || input.evidence_sheets).map((x) => cleanStr(String(x), 180)).filter(Boolean).slice(0, 10)
    : [];
  const lessonCandidates = Array.isArray(input.lessonCandidates || input.lesson_candidates)
    ? (input.lessonCandidates || input.lesson_candidates).map((x) => cleanStr(String(x), 260)).filter(Boolean).slice(0, 10)
    : [];

  return {
    cdStatus: CD_STATUS_BY_VERDICT[verdict],
    cdScore: totalScore,
    cdVerdict: verdict,
    cdReviewer: reviewer,
    reviewPayload: {
      rubric,
      round,
      verdict,
      totalScore,
      minCriterion,
      scores,
      fatalDefects,
      fatalDefectCount: fatalDefects.length,
      kongmingVerdict,
      reviewer,
      priorRoundSummary,
      notes,
      evidenceSheets,
      lessonCandidates
    }
  };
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
    cdStatus: row.cd_status || 'pending_cd_review',
    cdScore: row.cd_score != null ? Number(row.cd_score) : null,
    cdVerdict: row.cd_verdict || null,
    cdReviewer: row.cd_reviewer || null,
    cdReview: safeParse(row.cd_review_json, null),
    cdReviewedAt: row.cd_reviewed_at != null ? Number(row.cd_reviewed_at) : null,
    streamUrl: `/api/edited-videos/${encodeURIComponent(id)}/stream?v=${Number(row.updated_at || 0)}`,
    downloadUrl: `/api/edited-videos/${encodeURIComponent(id)}/stream?download=1&v=${Number(row.updated_at || 0)}`,
    naturalFilename: buildNaturalAssetFilename({
      mediaType: 'video',
      mimeType: row.mime_type || 'video/mp4',
      createdAt: Number(row.updated_at || row.created_at || 0),
      seed: id
    }),
    mediaHygiene: 'stripped_natural',
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0)
  };
}

export async function listReadyEditedVideos(env, projectId, limit = 24) {
  await ensureEditedVideoTables(env);
  const rows = await allRows(
    env.AUTH_DB.prepare(
      `SELECT * FROM edited_video_deliverables
        WHERE project_id = ? AND status = 'ready' AND origin != 'real_source_clip'
        ORDER BY CASE cd_status WHEN 'cd_approved' THEN 0 WHEN 'pending_cd_review' THEN 1 ELSE 2 END ASC,
                 agent_recommended DESC,
                 created_at DESC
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
    'SELECT id, title, template_id, mime_type, size_bytes, chunk_count, status, updated_at FROM edited_video_deliverables WHERE id = ?'
  ).bind(videoId).first();
  if (!row || row.status !== 'ready') {
    return json({ error: 'edited_video_not_found', message: 'Edited video deliverable was not found.' }, 404);
  }

  const url = new URL(request.url);
  const naturalFilename = buildNaturalAssetFilename({
    mediaType: 'video',
    mimeType: row.mime_type || 'video/mp4',
    createdAt: Number(row.updated_at || 0),
    seed: row.id
  });
  const headers = {
    'Content-Type': row.mime_type || 'video/mp4',
    'Content-Disposition': `${url.searchParams.get('download') === '1' ? 'attachment' : 'inline'}; filename="${naturalFilename}"`,
    'X-CHL-Media-Hygiene': 'stripped-natural',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, no-store, max-age=0',
    ETag: `"ev-${row.id}-${Number(row.updated_at || 0)}-${Number(row.size_bytes || 0)}"`
  };

  const declaredTotal = Number(row.size_bytes || 0);
  const chunkCount = Number(row.chunk_count || 0);
  const rangeHdr = request.headers.get('Range');

  // Determine exact byte range against declaredTotal
  let start = 0;
  let end = declaredTotal - 1;
  let isPartial = false;
  if (rangeHdr && declaredTotal > 0) {
    const parsedRange = parseByteRange(rangeHdr, declaredTotal);
    if (parsedRange?.invalid) {
      return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${declaredTotal}` } });
    }
    if (parsedRange) {
      start = parsedRange.start;
      end = parsedRange.end;
      isPartial = true;
    }
  }

  // Fast-path HEAD without reading any chunks from D1
  if (request.method === 'HEAD' && declaredTotal > 0) {
    const outHeaders = { ...headers, 'Content-Length': String(end - start + 1) };
    if (isPartial) outHeaders['Content-Range'] = `bytes ${start}-${end}/${declaredTotal}`;
    return new Response(null, { status: isPartial ? 206 : 200, headers: outHeaders });
  }

  // True streaming chunk-by-chunk ReadableStream (reads 1 single 600 KiB row per pull -> <400ms TTFB, 0 CPU/D1 spikes, 0 range truncation!)
  if (declaredTotal > 0 && chunkCount > 0) {
    const expectedLastLen = declaredTotal - (chunkCount - 1) * STANDARD_CHUNK_RAW_BYTES;
    const isStandardChunkLayout = expectedLastLen > 0 && expectedLastLen <= STANDARD_CHUNK_RAW_BYTES;
    if (isStandardChunkLayout) {
      const firstIdx = Math.floor(start / STANDARD_CHUNK_RAW_BYTES);
      const lastIdx = Math.min(chunkCount - 1, Math.floor(end / STANDARD_CHUNK_RAW_BYTES));
      // Prefetch ONLY the first single chunk so we can verify integrity & flush byte #1 immediately (~350ms TTFB)
      const firstRow = await env.AUTH_DB.prepare(
        'SELECT base64_chunk FROM edited_video_chunks WHERE video_id = ? AND chunk_index = ?'
      ).bind(videoId, firstIdx).first();
      if (firstRow?.base64_chunk) {
        const firstBytes = base64ToBytes(firstRow.base64_chunk);
        const expectedFirstLen = firstIdx === chunkCount - 1 ? expectedLastLen : STANDARD_CHUNK_RAW_BYTES;
        if (firstBytes.byteLength === expectedFirstLen) {
          const sliceChunk = (idx, bytes) => {
            const chunkStart = idx * STANDARD_CHUNK_RAW_BYTES;
            const relStart = idx === firstIdx ? start - chunkStart : 0;
            const relEnd = idx === lastIdx ? end - chunkStart : bytes.byteLength - 1;
            return bytes.subarray(relStart, relEnd + 1);
          };

          const outHeaders = { ...headers, 'Content-Length': String(end - start + 1) };
          if (isPartial) outHeaders['Content-Range'] = `bytes ${start}-${end}/${declaredTotal}`;

          // Single-chunk response -> return Uint8Array directly with zero stream overhead
          if (firstIdx === lastIdx) {
            return new Response(sliceChunk(firstIdx, firstBytes), { status: isPartial ? 206 : 200, headers: outHeaders });
          }

          // Multi-chunk streaming response -> emit chunk 0 immediately, pull remaining chunks 1-by-1 from D1
          let nextIdx = firstIdx + 1;
          let sentFirst = false;
          const bodyStream = new ReadableStream({
            async pull(controller) {
              try {
                if (!sentFirst) {
                  sentFirst = true;
                  controller.enqueue(sliceChunk(firstIdx, firstBytes));
                  return;
                }
                if (nextIdx > lastIdx) {
                  controller.close();
                  return;
                }
                const idx = nextIdx++;
                const r = await env.AUTH_DB.prepare(
                  'SELECT base64_chunk FROM edited_video_chunks WHERE video_id = ? AND chunk_index = ?'
                ).bind(videoId, idx).first();
                if (!r?.base64_chunk) {
                  controller.error(new Error(`Missing chunk ${idx}`));
                  return;
                }
                controller.enqueue(sliceChunk(idx, base64ToBytes(r.base64_chunk)));
                if (nextIdx > lastIdx) controller.close();
              } catch (err) {
                controller.error(err);
              }
            }
          });
          return new Response(bodyStream, { status: isPartial ? 206 : 200, headers: outHeaders });
        }
      }
    }
  }

  // Fallback path (non-standard chunk sizes)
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

    // 2a. Search 132 MIT YouTube Explainer Video Styles (doorlessai/explainer-video)
    if (subPath === '/explainer-styles' && request.method === 'GET') {
      const projectId = cleanStr(url.searchParams.get('projectId') || url.searchParams.get('project_id') || '', 128);
      let productContext = null;
      if (projectId && env?.AUTH_DB) {
        const proj = await env.AUTH_DB.prepare(
          'SELECT name, product FROM production_projects WHERE id = ?'
        ).bind(projectId).first().catch(() => null);
        if (proj) productContext = { productName: proj.name || '', product: proj.product || '' };
      }
      const result = searchExplainerStyles({
        station: url.searchParams.get('station') || 'all',
        query: url.searchParams.get('q') || url.searchParams.get('query') || '',
        aspect: url.searchParams.get('aspect') || '',
        limit: Number(url.searchParams.get('limit') || 36),
        productContext
      });
      return json({ ok: true, ...result });
    }

    // 2b. 3-Stage Staged Video Production Flow (Stage 1: 4 Template Previews + VieNeu-TTS -> Stage 2: 15-17s Demo Lock -> Stage 3: 30s/45s/60s Chain)
    if (subPath === '/production-flow' && request.method === 'GET') {
      await ensureEditedVideoTables(env);
      const projectId = requiredId(url.searchParams.get('projectId') || url.searchParams.get('project_id'), 'projectId');
      const conceptId = cleanStr(url.searchParams.get('conceptId') || url.searchParams.get('concept_id') || 'C02', 40) || 'C02';
      const [row, videos, productContext] = await Promise.all([
        env.AUTH_DB.prepare('SELECT * FROM video_production_flows WHERE project_id = ? AND concept_id = ?').bind(projectId, conceptId).first(),
        listReadyEditedVideos(env, projectId, 24),
        loadProjectProductContext(env, projectId)
      ]);
      const matchingDemo = videos.find((v) => v.id === row?.locked_demo_video_id)
        || videos.find((v) => v.conceptId === conceptId && v.cdStatus === 'cd_approved')
        || videos.find((v) => v.cdStatus === 'cd_approved')
        || null;
      const selectedTemplateId = row?.selected_template_id || matchingDemo?.templateId || 'tpl-split-compare';
      const selectedVoicePreset = row?.selected_voice_preset || 'Ngọc Huyền';
      const targetChainDurationS = [30, 45, 60].includes(Number(row?.target_chain_duration_s)) ? Number(row.target_chain_duration_s) : 30;
      const cdDirectionApproved = Number(row?.cd_direction_approved || 0) === 1;
      const storedCd = safeParse(row?.cd_direction_json, null);
      const cdDirection = autoSelectCdDirection({
        conceptId,
        templateId: selectedTemplateId,
        durationS: targetChainDurationS,
        productContext,
        selectedBgmId: row?.selected_bgm_id || null,
        selectedFxPackId: row?.selected_fx_pack_id || null,
        selectedMuseStyleSlug: row?.selected_muse_style_slug || null,
        selectedExplainerStyleId: row?.selected_explainer_style_id || null,
        selectedVoicePreset
      });
      if (cdDirectionApproved && storedCd?.approvedBy) {
        cdDirection.approvedBy = storedCd.approvedBy;
        cdDirection.approvedAt = storedCd.approvedAt || null;
      }
      const videoModelId = cleanStr(url.searchParams.get('videoModelId') || url.searchParams.get('video_model_id') || '', 80);
      const chainPlan = buildChainExpansionPlan({
        conceptId,
        templateId: selectedTemplateId,
        voicePreset: selectedVoicePreset,
        targetDurationS: targetChainDurationS,
        lockedDemoVideoId: row?.locked_demo_video_id || matchingDemo?.id || null,
        bgmId: cdDirection.selectedBgmId,
        fxPackId: cdDirection.selectedFxPackId,
        museStyleSlug: cdDirection.selectedMuseStyleSlug,
        explainerStyleId: cdDirection.selectedExplainerStyleId,
        productContext,
        videoModelId
      });
      return json({
        ok: true,
        projectId,
        conceptId,
        flow: {
          id: row?.id || `flow_${projectId}_${conceptId}`,
          currentStage: row?.current_stage || (matchingDemo ? 'stage2_demo_17s' : 'stage1_template_pick'),
          selectedTemplateId,
          selectedVoiceEngine: row?.selected_voice_engine || 'vieneu-tts-v3-turbo',
          selectedVoicePreset,
          lockedDemoVideoId: row?.locked_demo_video_id || null,
          lockedDemoAt: row?.locked_demo_at != null ? Number(row.locked_demo_at) : null,
          targetChainDurationS,
          selectedBgmId: cdDirection.selectedBgmId,
          selectedFxPackId: cdDirection.selectedFxPackId,
          selectedMuseStyleSlug: cdDirection.selectedMuseStyleSlug,
          selectedExplainerStyleId: cdDirection.selectedExplainerStyleId,
          cdDirectionApproved,
          cdDirection,
          chainPlan,
          updatedBy: row?.updated_by || 'system',
          updatedAt: row?.updated_at != null ? Number(row.updated_at) : null
        },
        stage1Versions: STAGE1_TEMPLATE_VERSIONS,
        voiceCatalog: VIENEU_TVC_VOICES,
        bgmCatalog: CD_BGM_CATALOG,
        fxPackCatalog: CD_VISUAL_FX_PACKS,
        explainerMeta: EXPLAINER_REPO_META,
        matchingDemo
      });
    }

    if (subPath === '/production-flow' && request.method === 'POST') {
      await ensureEditedVideoTables(env);
      const body = await readBoundedJson(request, MAX_META_BODY_BYTES);
      const projectId = requiredId(body.projectId || body.project_id, 'projectId');
      const proj = await env.AUTH_DB.prepare('SELECT id, name FROM production_projects WHERE id = ?').bind(projectId).first();
      if (!proj) return json({ error: 'project_not_found', message: 'Project was not found.' }, 404);
      const conceptId = cleanStr(body.conceptId || body.concept_id || 'C02', 40) || 'C02';
      const action = cleanStr(body.action || 'select_template', 40).toLowerCase();
      const ts = nowSeconds();
      const flowId = `flow_${projectId}_${conceptId}`;
      const [existing, productContext] = await Promise.all([
        env.AUTH_DB.prepare('SELECT * FROM video_production_flows WHERE project_id = ? AND concept_id = ?').bind(projectId, conceptId).first(),
        loadProjectProductContext(env, projectId)
      ]);

      let currentStage = existing?.current_stage || 'stage1_template_pick';
      let selectedTemplateId = existing?.selected_template_id || 'tpl-split-compare';
      let selectedVoiceEngine = existing?.selected_voice_engine || 'vieneu-tts-v3-turbo';
      let selectedVoicePreset = existing?.selected_voice_preset || 'Ngọc Huyền';
      let lockedDemoVideoId = existing?.locked_demo_video_id || null;
      let lockedDemoAt = existing?.locked_demo_at != null ? Number(existing.locked_demo_at) : null;
      let targetChainDurationS = [30, 45, 60].includes(Number(existing?.target_chain_duration_s)) ? Number(existing.target_chain_duration_s) : 30;
      let selectedBgmId = existing?.selected_bgm_id || null;
      let selectedFxPackId = existing?.selected_fx_pack_id || null;
      let selectedMuseStyleSlug = existing?.selected_muse_style_slug || null;
      let selectedExplainerStyleId = existing?.selected_explainer_style_id || null;
      let cdDirectionApproved = Number(existing?.cd_direction_approved || 0) === 1;
      const storedCd = safeParse(existing?.cd_direction_json, null);
      let approvedBy = cdDirectionApproved ? (storedCd?.approvedBy || 'creative-director-neo') : null;
      let approvedAt = cdDirectionApproved ? (storedCd?.approvedAt || null) : null;
      let queuedJobId = null;
      let actionMessage = null;

      const reqBgmId = cleanStr(body.bgmId || body.bgm_id || '', 80);
      const reqFxPackId = cleanStr(body.fxPackId || body.fx_pack_id || '', 80);
      const reqMuseSlug = cleanStr(body.museStyleSlug || body.muse_style_slug || '', 120);
      const reqExplainerId = cleanStr(body.explainerStyleId || body.explainer_style_id || '', 80);
      const autoPickByCd = body.autoPickByCd === true || body.auto_pick_by_cd === true;
      const cdApproveNow = body.cdApproveNow === true || body.cd_approve_now === true;

      if (reqBgmId) selectedBgmId = reqBgmId;
      if (reqFxPackId) selectedFxPackId = reqFxPackId;
      if (reqMuseSlug) selectedMuseStyleSlug = reqMuseSlug;
      if (reqExplainerId) selectedExplainerStyleId = reqExplainerId;
      const explainerStyleId = selectedExplainerStyleId || reqExplainerId || null;

      if (action === 'reset_stage1') {
        currentStage = 'stage1_template_pick';
      } else if (action === 'select_template') {
        const reqTpl = cleanStr(body.templateId || body.template_id || selectedTemplateId, 80);
        if (!tplById.has(reqTpl)) {
          return json({ error: 'invalid_template_id', message: `Mẫu dựng không hợp lệ: ${reqTpl}` }, 400);
        }
        selectedTemplateId = reqTpl;
        const reqVoice = cleanStr(body.voicePreset || body.voice_preset || selectedVoicePreset, 60);
        if (reqVoice) selectedVoicePreset = reqVoice;
        selectedVoiceEngine = cleanStr(body.voiceEngine || body.voice_engine || 'vieneu-tts-v3-turbo', 60) || 'vieneu-tts-v3-turbo';
        currentStage = 'stage2_demo_17s';
      } else if (action === 'revoice_demo' || action === 'build_demo') {
        const reqTpl = cleanStr(body.templateId || body.template_id || selectedTemplateId, 80);
        if (reqTpl && tplById.has(reqTpl)) selectedTemplateId = reqTpl;
        const reqVoice = cleanStr(body.voicePreset || body.voice_preset || selectedVoicePreset, 60);
        if (reqVoice) selectedVoicePreset = reqVoice;
        selectedVoiceEngine = cleanStr(body.voiceEngine || body.voice_engine || 'vieneu-tts-v3-turbo', 60) || 'vieneu-tts-v3-turbo';
        currentStage = 'stage2_demo_17s';
        const demoId = cleanStr(body.demoVideoId || body.demo_video_id || body.videoId || lockedDemoVideoId || '', 96) || null;
        const tpl = tplById.get(selectedTemplateId);
        const taskType = action === 'revoice_demo' ? 'video_revoice' : 'video_auto_edit';
        queuedJobId = `${action === 'revoice_demo' ? 'revoice' : 'demo'}_${crypto.randomUUID().slice(0, 10)}`;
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
           VALUES (?, ?, ?, 'antigravity', ?, ?, ?, ?, 'queued', ?, ?, ?)`
        ).bind(
          queuedJobId,
          projectId,
          conceptId,
          taskType,
          `${tpl?.motionRecipeId || selectedTemplateId} · VieNeu-TTS (${selectedVoicePreset})${explainerStyleId ? ` · Explainer ${explainerStyleId}` : ''}`,
          action === 'revoice_demo'
            ? `Re-voice demo ${demoId || conceptId} for ${proj.name} with VieNeu-TTS 48kHz (${selectedVoicePreset}), keep 3D video track intact, normalize -14 LUFS & upload`
            : `Build 15-17s demo for ${conceptId} (${proj.name}) using template ${tpl?.title || selectedTemplateId} + VieNeu-TTS (${selectedVoicePreset})${explainerStyleId ? ` + Explainer style ${explainerStyleId}` : ''}, pass CD Gate >=40/50 & upload`,
          JSON.stringify({
            action,
            demoVideoId: demoId,
            templateId: selectedTemplateId,
            templateTitle: tpl?.title || selectedTemplateId,
            motionRecipeId: tpl?.motionRecipeId || null,
            voiceEngine: selectedVoiceEngine,
            voicePreset: selectedVoicePreset,
            bgmId: selectedBgmId,
            fxPackId: selectedFxPackId,
            museStyleSlug: selectedMuseStyleSlug,
            explainerStyleId,
            targetDurationS: 17,
            zeroPaidApiSpend: true,
            audioTargetLufs: -14
          }),
          authMode === 'api_token' ? 'api_token' : 'session_ui',
          ts,
          ts
        ).run();
        actionMessage = action === 'revoice_demo'
          ? `Đã xếp lệnh đổi giọng sang "${selectedVoicePreset}" (VieNeu-TTS 48kHz · $0 API · ~30s) cho Antigravity Agent Hub (Job: ${queuedJobId}).`
          : `Đã xếp lệnh dựng Demo 15–17s theo mẫu "${tpl?.title || selectedTemplateId}" + giọng "${selectedVoicePreset}"${explainerStyleId ? ` + Style ${explainerStyleId}` : ''} (Job: ${queuedJobId} · $0 API).`;
      } else if (action === 'lock_demo_17s') {
        const demoId = cleanStr(body.demoVideoId || body.demo_video_id || body.videoId || '', 96);
        if (!demoId) {
          return json({ error: 'demo_video_id_required', message: 'Cần chọn 1 bản Demo 15–17s đã duyệt CD trước khi chốt.' }, 400);
        }
        const vid = await env.AUTH_DB.prepare(
          'SELECT id, project_id, template_id, cd_status, cd_score, status FROM edited_video_deliverables WHERE id = ?'
        ).bind(demoId).first();
        if (!vid || vid.project_id !== projectId || vid.status !== 'ready') {
          return json({ error: 'demo_video_not_found', message: 'Không tìm thấy bản Demo 17s hợp lệ trong dự án.' }, 404);
        }
        if (vid.cd_status !== 'cd_approved') {
          return json({
            error: 'cd_gate_required_before_lock',
            message: 'Demo 15–17s bắt buộc phải đạt cổng Creative Director (cd_approved ≥ 40/50 SHIP) trước khi chốt mở chuỗi 30s/45s/60s.'
          }, 422);
        }
        lockedDemoVideoId = vid.id;
        lockedDemoAt = ts;
        selectedTemplateId = vid.template_id || selectedTemplateId;
        const reqVoice = cleanStr(body.voicePreset || body.voice_preset, 60);
        if (reqVoice) selectedVoicePreset = reqVoice;
        const rawDur = Number(body.targetChainDurationS ?? body.target_chain_duration_s ?? targetChainDurationS);
        if ([30, 45, 60].includes(rawDur)) targetChainDurationS = rawDur;
        currentStage = 'stage3_chain_expand';
      } else if (action === 'plan_chain') {
        if (!lockedDemoVideoId) {
          return json({
            error: 'demo_lock_required',
            message: 'Cần chốt Demo 15–17s ở Bước 2 trước khi lập kế hoạch mở chuỗi 30s/45s/60s.'
          }, 422);
        }
        const rawDur = Number(body.targetChainDurationS ?? body.target_chain_duration_s ?? 30);
        if (![30, 45, 60].includes(rawDur)) {
          return json({ error: 'invalid_chain_duration', message: 'Chuỗi clip dài phải chọn 30, 45 hoặc 60 giây.' }, 400);
        }
        targetChainDurationS = rawDur;
        const reqVoice = cleanStr(body.voicePreset || body.voice_preset, 60);
        if (reqVoice) selectedVoicePreset = reqVoice;
        currentStage = 'stage3_chain_expand';
      } else if (action === 'update_cd_direction' || action === 'cd_approve_direction' || action === 'remix_cd_direction') {
        const reqTpl = cleanStr(body.templateId || body.template_id || '', 80);
        if (reqTpl) {
          if (!tplById.has(reqTpl)) {
            return json({ error: 'invalid_template_id', message: `Mẫu dựng không hợp lệ: ${reqTpl}` }, 400);
          }
          selectedTemplateId = reqTpl;
        }
        const reqVoice = cleanStr(body.voicePreset || body.voice_preset || '', 60);
        if (reqVoice) selectedVoicePreset = reqVoice;
        const rawDur = Number(body.targetChainDurationS ?? body.target_chain_duration_s ?? body.targetDurationS ?? targetChainDurationS);
        if ([30, 45, 60].includes(rawDur)) targetChainDurationS = rawDur;
        if (autoPickByCd) {
          selectedBgmId = null;
          selectedFxPackId = null;
          selectedMuseStyleSlug = null;
          selectedExplainerStyleId = null;
        }
      } else {
        return json({ error: 'invalid_action', message: `Action không hợp lệ: ${action}` }, 400);
      }

      const cdDirection = autoSelectCdDirection({
        conceptId,
        templateId: selectedTemplateId,
        durationS: targetChainDurationS,
        productContext,
        selectedBgmId,
        selectedFxPackId,
        selectedMuseStyleSlug,
        selectedExplainerStyleId,
        selectedVoicePreset
      });

      selectedBgmId = cdDirection.selectedBgmId;
      selectedFxPackId = cdDirection.selectedFxPackId;
      selectedMuseStyleSlug = cdDirection.selectedMuseStyleSlug;
      selectedExplainerStyleId = cdDirection.selectedExplainerStyleId;

      if (action === 'update_cd_direction') {
        if (cdApproveNow && cdDirection.allGatesPass) {
          cdDirectionApproved = true;
          approvedBy = cleanStr(body.approvedBy || body.approved_by || 'creative-director-neo', 80) || 'creative-director-neo';
          approvedAt = ts;
        } else {
          cdDirectionApproved = false;
          approvedBy = null;
          approvedAt = null;
        }
        actionMessage = autoPickByCd
          ? `Creative Director đã tự động chọn BGM "${cdDirection.bgmTrack.titleVi}" + FX "${cdDirection.fxPack.titleVi}".`
          : `Đã cập nhật hướng BGM "${cdDirection.bgmTrack.titleVi}" + FX "${cdDirection.fxPack.titleVi}" (${cdDirectionApproved ? 'đã duyệt CD' : 'chờ duyệt CD'}).`;
      } else if (action === 'cd_approve_direction') {
        if (!cdDirection.allGatesPass) {
          return json({
            error: 'cd_direction_gates_failed',
            message: 'Chưa thể duyệt CD Direction vì có cổng kiểm tra chưa đạt.',
            gates: cdDirection.gates
          }, 422);
        }
        cdDirectionApproved = true;
        approvedBy = cleanStr(body.approvedBy || body.approved_by || 'creative-director-neo', 80) || 'creative-director-neo';
        approvedAt = ts;
        actionMessage = `Creative Director (${approvedBy}) đã duyệt 4/4 cổng cho combo "${cdDirection.bgmTrack.titleVi}" + "${cdDirection.fxPack.titleVi}".`;
      } else if (action === 'remix_cd_direction') {
        if (!cdDirectionApproved) {
          if (cdApproveNow && cdDirection.allGatesPass) {
            cdDirectionApproved = true;
            approvedBy = cleanStr(body.approvedBy || body.approved_by || 'creative-director-neo', 80) || 'creative-director-neo';
            approvedAt = ts;
          } else {
            return json({
              error: 'cd_direction_approval_required',
              message: 'Cần Creative Director duyệt hướng BGM + Visual FX + Style (cd_approve_direction) trước khi xếp lệnh remix.'
            }, 422);
          }
        }
        const demoId = cleanStr(body.demoVideoId || body.demo_video_id || body.videoId || lockedDemoVideoId || '', 96) || null;
        queuedJobId = `cdremix_${crypto.randomUUID().slice(0, 10)}`;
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
           VALUES (?, ?, ?, 'antigravity', 'video_cd_remix', ?, ?, ?, 'queued', ?, ?, ?)`
        ).bind(
          queuedJobId,
          projectId,
          conceptId,
          `${cdDirection.bgmTrack.id} · ${cdDirection.fxPack.id} · VieNeu-TTS (${selectedVoicePreset})`,
          `Remix video ${demoId || conceptId} for ${proj.name} via MCP FFmpeg/HyperFrames using BGM "${cdDirection.bgmTrack.titleVi}" (${cdDirection.bgmTrack.voDuckDb} dB duck) + FX "${cdDirection.fxPack.titleVi}" + Muse ${selectedMuseStyleSlug} + Explainer ${selectedExplainerStyleId}, master -14 LUFS`,
          JSON.stringify({
            action: 'remix_cd_direction',
            bgmTrack: cdDirection.bgmTrack,
            fxPack: cdDirection.fxPack,
            museStyleSlug: selectedMuseStyleSlug,
            explainerStyleId: selectedExplainerStyleId,
            voiceEngine: selectedVoiceEngine,
            voicePreset: selectedVoicePreset,
            demoVideoId: demoId,
            targetDurationS: targetChainDurationS,
            audioTargetLufs: -14,
            voDuckDb: cdDirection.bgmTrack.voDuckDb,
            requiresFreshCdGate: true,
            zeroPaidApiSpend: true
          }),
          authMode === 'api_token' ? 'api_token' : 'session_ui',
          ts,
          ts
        ).run();
        actionMessage = `Đã xếp cấu hình remix cho MCP FFmpeg/HyperFrames (Job: ${queuedJobId} · $0 API · -14 LUFS / duck ${cdDirection.bgmTrack.voDuckDb} dB). MP4 mới xuất sẽ bắt đầu ở trạng thái pending_cd_review để CD kiểm định lại.`;
      }

      if (cdDirectionApproved && approvedBy) {
        cdDirection.approvedBy = approvedBy;
        cdDirection.approvedAt = approvedAt;
      }

      const reqVideoModelId = cleanStr(body.videoModelId || body.video_model_id || '', 80);
      const chainPlan = buildChainExpansionPlan({
        conceptId,
        templateId: selectedTemplateId,
        voicePreset: selectedVoicePreset,
        targetDurationS: targetChainDurationS,
        lockedDemoVideoId,
        bgmId: selectedBgmId,
        fxPackId: selectedFxPackId,
        museStyleSlug: selectedMuseStyleSlug,
        explainerStyleId: selectedExplainerStyleId,
        productContext,
        videoModelId: reqVideoModelId
      });

      if (action === 'plan_chain' && (body.queueJob === true || body.queue_job === true)) {
        queuedJobId = `chain_${crypto.randomUUID().slice(0, 12)}`;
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
          queuedJobId,
          projectId,
          conceptId,
          `${chainPlan.motionRecipeId} · VieNeu-TTS (${selectedVoicePreset}) · ${cdDirection.bgmTrack.id}`,
          `Expand locked 17s demo (${lockedDemoVideoId}) into ${targetChainDurationS}s (${chainPlan.clipCount}x15s) TVC chain for ${proj.name} using VieNeu-TTS ${selectedVoicePreset} + ${cdDirection.bgmTrack.titleVi} + ${cdDirection.fxPack.titleVi}`,
          JSON.stringify({ ...chainPlan, zeroPaidApiSpend: true, audioTargetLufs: -14 }),
          authMode === 'api_token' ? 'api_token' : 'session_ui',
          ts,
          ts
        ).run();
      }

      const updatedBy = cleanStr(body.updatedBy || body.updated_by, 60) || (authMode === 'api_token' ? 'mcp_agent' : 'owner');
      await env.AUTH_DB.prepare(
        `INSERT INTO video_production_flows
          (id, project_id, concept_id, current_stage, selected_template_id, selected_voice_engine, selected_voice_preset,
           locked_demo_video_id, locked_demo_at, target_chain_duration_s, chain_plan_json,
           selected_bgm_id, selected_fx_pack_id, selected_muse_style_slug, selected_explainer_style_id,
           cd_direction_approved, cd_direction_json, updated_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(project_id, concept_id) DO UPDATE SET
           current_stage = excluded.current_stage,
           selected_template_id = excluded.selected_template_id,
           selected_voice_engine = excluded.selected_voice_engine,
           selected_voice_preset = excluded.selected_voice_preset,
           locked_demo_video_id = excluded.locked_demo_video_id,
           locked_demo_at = excluded.locked_demo_at,
           target_chain_duration_s = excluded.target_chain_duration_s,
           chain_plan_json = excluded.chain_plan_json,
           selected_bgm_id = excluded.selected_bgm_id,
           selected_fx_pack_id = excluded.selected_fx_pack_id,
           selected_muse_style_slug = excluded.selected_muse_style_slug,
           selected_explainer_style_id = excluded.selected_explainer_style_id,
           cd_direction_approved = excluded.cd_direction_approved,
           cd_direction_json = excluded.cd_direction_json,
           updated_by = excluded.updated_by,
           updated_at = excluded.updated_at`
      ).bind(
        flowId,
        projectId,
        conceptId,
        currentStage,
        selectedTemplateId,
        selectedVoiceEngine,
        selectedVoicePreset,
        lockedDemoVideoId,
        lockedDemoAt,
        targetChainDurationS,
        JSON.stringify(chainPlan),
        selectedBgmId,
        selectedFxPackId,
        selectedMuseStyleSlug,
        selectedExplainerStyleId,
        cdDirectionApproved ? 1 : 0,
        JSON.stringify(cdDirection),
        updatedBy,
        ts,
        ts
      ).run();

      return json({
        ok: true,
        projectId,
        conceptId,
        queuedJobId,
        message: actionMessage,
        flow: {
          id: flowId,
          currentStage,
          selectedTemplateId,
          selectedVoiceEngine,
          selectedVoicePreset,
          lockedDemoVideoId,
          lockedDemoAt,
          targetChainDurationS,
          selectedBgmId,
          selectedFxPackId,
          selectedMuseStyleSlug,
          selectedExplainerStyleId,
          cdDirectionApproved,
          cdDirection,
          chainPlan,
          updatedBy,
          updatedAt: ts
        },
        stage1Versions: STAGE1_TEMPLATE_VERSIONS,
        voiceCatalog: VIENEU_TVC_VOICES,
        bgmCatalog: CD_BGM_CATALOG,
        fxPackCatalog: CD_VISUAL_FX_PACKS,
        explainerMeta: EXPLAINER_REPO_META
      });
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

      let storedChunkB64 = base64Chunk;
      // On chunk 0 (where +faststart MP4 moov/udta/meta/hdlr header lives), neutralize metadata in-place (exact equal byte length!)
      if (chunkIndex === 0) {
        try {
          const rawBytes = base64ToBytes(base64Chunk);
          const cleaned = stripMp4Metadata(rawBytes);
          if (cleaned.stripped && cleaned.bytes.byteLength === rawBytes.byteLength) {
            let bin = '';
            const step = 0x8000;
            for (let i = 0; i < cleaned.bytes.length; i += step) {
              bin += String.fromCharCode(...cleaned.bytes.subarray(i, i + step));
            }
            storedChunkB64 = btoa(bin);
          }
        } catch {}
      }

      await env.AUTH_DB.prepare(
        `INSERT INTO edited_video_chunks (video_id, chunk_index, base64_chunk)
         VALUES (?, ?, ?)
         ON CONFLICT(video_id, chunk_index) DO UPDATE SET base64_chunk = excluded.base64_chunk`
      ).bind(videoId, chunkIndex, storedChunkB64).run();

      return json({ ok: true, videoId, chunkIndex, chunkBase64Chars: storedChunkB64.length });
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
        env.AUTH_DB.prepare(
          `SELECT chunk_index, LENGTH(base64_chunk) AS b64_len, SUBSTR(base64_chunk, -2) AS b64_tail
             FROM edited_video_chunks
            WHERE video_id = ?
            ORDER BY chunk_index ASC`
        ).bind(videoId)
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
        const b64Len = Number(rows[i].b64_len || 0);
        const tail = String(rows[i].b64_tail || '');
        const pad = tail.endsWith('==') ? 2 : (tail.endsWith('=') ? 1 : 0);
        totalBytes += Math.floor((b64Len * 3) / 4) - pad;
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

    // 5.5. Submit Blind Creative Director Gate Review (enforces >= 40/50, min criterion >= 7, 0 fatal defects for SHIP)
    const cdMatch = /^\/([a-zA-Z0-9._:-]{4,128})\/cd-review$/u.exec(subPath);
    if (cdMatch && request.method === 'POST') {
      await ensureEditedVideoTables(env);
      const videoId = cdMatch[1];
      const existing = await env.AUTH_DB.prepare('SELECT id FROM edited_video_deliverables WHERE id = ?').bind(videoId).first();
      if (!existing) return json({ error: 'edited_video_not_found', message: 'Edited video deliverable was not found.' }, 404);

      const body = await readBoundedJson(request, MAX_META_BODY_BYTES);
      const normalized = validateAndNormalizeCdReview(body);
      const ts = nowSeconds();
      await env.AUTH_DB.prepare(
        `UPDATE edited_video_deliverables
            SET cd_status = ?,
                cd_score = ?,
                cd_verdict = ?,
                cd_reviewer = ?,
                cd_review_json = ?,
                cd_reviewed_at = ?,
                updated_at = ?
          WHERE id = ?`
      ).bind(
        normalized.cdStatus,
        normalized.cdScore,
        normalized.cdVerdict,
        normalized.cdReviewer,
        JSON.stringify(normalized.reviewPayload),
        ts,
        ts,
        videoId
      ).run();

      const updated = await env.AUTH_DB.prepare('SELECT * FROM edited_video_deliverables WHERE id = ?').bind(videoId).first();
      return json({ ok: true, video: serializeEditedVideo(updated) });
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

export { handleEditedVideos as handleEditedVideoDeliverables, handleStreamVideo, MAX_CHUNKS_PER_VIDEO };
