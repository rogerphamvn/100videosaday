/**
 * Video Template Blueprints Registry API (D1 0033 + Core SSOT Merge + Zero-Auto-Promote + Clone-to-Template)
 * Routes (Session UI `/api/templates*` & MCP `/api/integrations/mcp/templates*`):
 *   GET  .../templates?category=&pillar=&track=&status=&q=&includeDrafts=1&formFactor=&sizeCm=&hasMirror=
 *   POST .../templates                       (upsert custom or updated blueprint; enforces schema & G3 lint)
 *   POST .../templates/recommend             ("Để AI tự chọn" Top-3 + USD estimates; autoSpendBlocked=true)
 *   POST .../templates/select-lock           (Rule #22AL selection lock with bound G1..G5 QA profile)
 *   GET  .../templates/select-lock?projectId=...
 *   POST .../templates/:id/promote           (DRAFT_CLONE -> CANDIDATE -> GOLD_VERIFIED; blocks missing qaProof / self-approval)
 *   POST .../templates/:id/verdict           (Owner OK / REJECT telemetry; auto-QUARANTINE after 2 consecutive rejects)
 *   POST .../templates/from-clone            (1-click Clone Run -> DRAFT_CLONE template, 0 redeploy!)
 */
import {
  CORE_VIDEO_TEMPLATES,
  TEMPLATE_CATEGORIES,
  TEMPLATE_REGISTRY_VERSION,
  buildDraftTemplateFromCloneRun,
  evaluateProductFit,
  recommendTopTemplates,
  validateTemplateBlueprint
} from '../integrations/video-template-registry.mjs';

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'private, no-store, max-age=0'
};
const MAX_BODY_BYTES = 262_144;
const encoder = new TextEncoder();

const json = (payload, status = 200) => new Response(JSON.stringify(payload), { status, headers: JSON_HEADERS });
const nowSeconds = () => Math.floor(Date.now() / 1000);
const safeParse = (raw, fallback = null) => { try { return JSON.parse(raw); } catch { return fallback; } };

async function readJsonBody(request) {
  const ct = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (ct !== 'application/json') return { error: json({ error: 'content_type_required' }, 415) };
  const text = await request.text();
  if (encoder.encode(text).byteLength > MAX_BODY_BYTES) return { error: json({ error: 'payload_too_large' }, 413) };
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { error: json({ error: 'invalid_json' }, 400) };
    return { value };
  } catch {
    return { error: json({ error: 'invalid_json' }, 400) };
  }
}

export async function ensureTemplateRegistryTables(env) {
  if (!env?.AUTH_DB) return false;
  await env.AUTH_DB.prepare(`CREATE TABLE IF NOT EXISTS video_template_blueprints (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    legacy_id TEXT,
    status TEXT NOT NULL DEFAULT 'DRAFT_CLONE',
    pillar TEXT NOT NULL,
    track TEXT NOT NULL,
    active_version TEXT NOT NULL DEFAULT '1.0.0',
    categories_json TEXT NOT NULL DEFAULT '["all"]',
    blueprint_json TEXT NOT NULL,
    preview_video_id TEXT,
    poster_path TEXT,
    origin_clone_run_id TEXT,
    pilot_pass_count INTEGER NOT NULL DEFAULT 0,
    consecutive_rejects INTEGER NOT NULL DEFAULT 0,
    last_owner_verdict TEXT,
    created_by TEXT NOT NULL DEFAULT 'system',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`).run();
  await env.AUTH_DB.prepare(`CREATE TABLE IF NOT EXISTS video_template_revisions (
    id TEXT PRIMARY KEY,
    template_id TEXT NOT NULL,
    version TEXT NOT NULL,
    status TEXT NOT NULL,
    blueprint_json TEXT NOT NULL,
    qa_proof_json TEXT,
    promoted_by TEXT NOT NULL DEFAULT 'system',
    notes TEXT,
    created_at INTEGER NOT NULL
  )`).run();
  await env.AUTH_DB.prepare(`CREATE TABLE IF NOT EXISTS template_selection_locks (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    template_id TEXT NOT NULL,
    template_version TEXT NOT NULL,
    product_context_json TEXT NOT NULL DEFAULT '{}',
    bound_qa_json TEXT NOT NULL DEFAULT '{}',
    selected_by TEXT NOT NULL DEFAULT 'owner',
    created_at INTEGER NOT NULL
  )`).run();
  return true;
}

async function loadMergedTemplates(env) {
  const byId = new Map();
  for (const core of CORE_VIDEO_TEMPLATES) {
    byId.set(core.id, { ...structuredClone(core), source: 'core_ssot' });
  }
  if (env?.AUTH_DB) {
    try {
      await ensureTemplateRegistryTables(env);
      const rows = (await env.AUTH_DB.prepare(
        'SELECT id, status, active_version, blueprint_json, preview_video_id, poster_path, origin_clone_run_id, pilot_pass_count, consecutive_rejects, last_owner_verdict, updated_at FROM video_template_blueprints ORDER BY updated_at DESC'
      ).all())?.results || [];
      for (const row of rows) {
        const bp = safeParse(row.blueprint_json, null);
        if (!bp || !bp.id) continue;
        bp.status = row.status || bp.status;
        bp.version = row.active_version || bp.version;
        if (row.preview_video_id) bp.ui = { ...(bp.ui || {}), previewVideoId: row.preview_video_id, hasMotionLoop: true };
        if (row.poster_path) bp.ui = { ...(bp.ui || {}), posterPath: row.poster_path };
        bp.telemetry = {
          ...(bp.telemetry || {}),
          pilotPassCount: Number(row.pilot_pass_count || 0),
          consecutiveRejects: Number(row.consecutive_rejects || 0),
          lastOwnerVerdict: row.last_owner_verdict || null,
          originCloneRunId: row.origin_clone_run_id || bp.telemetry?.originCloneRunId || null
        };
        byId.set(bp.id, { ...bp, source: byId.has(bp.id) ? 'd1_override' : 'd1_dynamic', updatedAtEpoch: Number(row.updated_at || 0) });
      }
    } catch { /* fall back gracefully to core SSOT */ }
  }
  const list = Array.from(byId.values());
  const orderRank = (t) => {
    if (t.status === 'AUTO_ROUTER') return 0;
    if (t.status === 'GOLD_VERIFIED') return 1;
    if (t.status === 'CANDIDATE') return 2;
    if (t.status === 'DRAFT_CLONE') return 3;
    return 4;
  };
  list.sort((a, b) => orderRank(a) - orderRank(b) || String(a.code || a.id).localeCompare(String(b.code || b.id)));
  return list;
}

async function persistBlueprint(env, bp, { actor = 'agent', qaProof = null, notes = '' } = {}) {
  await ensureTemplateRegistryTables(env);
  const now = nowSeconds();
  const revId = `trev_${bp.id}_${bp.version}_${now}_${crypto.randomUUID().slice(0, 8)}`;
  await env.AUTH_DB.prepare(`INSERT INTO video_template_blueprints (
    id, code, slug, legacy_id, status, pillar, track, active_version,
    categories_json, blueprint_json, preview_video_id, poster_path,
    origin_clone_run_id, pilot_pass_count, consecutive_rejects, last_owner_verdict,
    created_by, created_at, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(id) DO UPDATE SET
    code = excluded.code,
    slug = excluded.slug,
    status = excluded.status,
    pillar = excluded.pillar,
    track = excluded.track,
    active_version = excluded.active_version,
    categories_json = excluded.categories_json,
    blueprint_json = excluded.blueprint_json,
    preview_video_id = COALESCE(excluded.preview_video_id, video_template_blueprints.preview_video_id),
    poster_path = COALESCE(excluded.poster_path, video_template_blueprints.poster_path),
    pilot_pass_count = excluded.pilot_pass_count,
    consecutive_rejects = excluded.consecutive_rejects,
    last_owner_verdict = excluded.last_owner_verdict,
    updated_at = excluded.updated_at`).bind(
    bp.id,
    bp.code || 'TPL-99',
    bp.slug,
    bp.legacyId || null,
    bp.status,
    bp.pillar,
    bp.track,
    bp.version,
    JSON.stringify(bp.categories || ['all']),
    JSON.stringify(bp),
    bp.ui?.previewVideoId || null,
    bp.ui?.posterPath || null,
    bp.telemetry?.originCloneRunId || null,
    Number(bp.telemetry?.pilotPassCount || 0),
    Number(bp.telemetry?.consecutiveRejects || 0),
    bp.telemetry?.lastOwnerVerdict || null,
    actor,
    now,
    now
  ).run();
  await env.AUTH_DB.prepare(`INSERT INTO video_template_revisions (
    id, template_id, version, status, blueprint_json, qa_proof_json, promoted_by, notes, created_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(
    revId,
    bp.id,
    bp.version,
    bp.status,
    JSON.stringify(bp),
    qaProof ? JSON.stringify(qaProof) : null,
    actor,
    String(notes || '').slice(0, 500),
    now
  ).run();
  return revId;
}

export async function handleTemplateRegistry(request, env, authMode, pathname) {
  const prefix = pathname.startsWith('/api/integrations/mcp/templates')
    ? '/api/integrations/mcp/templates'
    : '/api/templates';
  const suffix = pathname.slice(prefix.length) || '';
  const url = new URL(request.url);

  // 1. GET .../templates — list merged SSOT + D1 templates with Product-Fit prefilter
  if ((suffix === '' || suffix === '/') && request.method === 'GET') {
    const all = await loadMergedTemplates(env);
    const category = (url.searchParams.get('category') || 'all').toLowerCase();
    const pillar = url.searchParams.get('pillar') || '';
    const track = url.searchParams.get('track') || '';
    const status = url.searchParams.get('status') || '';
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const includeDrafts = url.searchParams.get('includeDrafts') === '1' || category === 'clone_new' || status === 'DRAFT_CLONE';
    const productContext = {
      formFactor: url.searchParams.get('formFactor') || '',
      sizeCm: Number(url.searchParams.get('sizeCm') || 0),
      hasMirrorSurface: url.searchParams.get('hasMirror') === '1' || url.searchParams.get('hasMirror') === 'true'
    };

    const filtered = all
      .filter((t) => {
        if (!includeDrafts && t.status === 'DRAFT_CLONE') return false;
        if (category && category !== 'all') {
          if (t.status === 'AUTO_ROUTER') return false;
          if (!(t.categories || []).includes(category)) return false;
        }
        if (pillar && t.pillar !== pillar) return false;
        if (track && t.track !== track) return false;
        if (status && t.status !== status) return false;
        if (q) {
          const hay = `${t.code} ${t.id} ${t.ui?.title} ${t.ui?.subtitle} ${(t.ui?.fitKeywords || []).join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status === 'AUTO_ROUTER') return -1;
        if (b.status === 'AUTO_ROUTER') return 1;
        if (category && category !== 'all') {
          const aPri = (a.categories || []).filter((c) => c !== 'all')[0] === category ? 0 : 1;
          const bPri = (b.categories || []).filter((c) => c !== 'all')[0] === category ? 0 : 1;
          if (aPri !== bPri) return aPri - bPri;
        }
        return 0;
      })
      .map((t) => ({
        ...t,
        fitCheck: evaluateProductFit(t, productContext)
      }));

    return json({
      ok: true,
      registryVersion: TEMPLATE_REGISTRY_VERSION,
      categories: TEMPLATE_CATEGORIES,
      total: filtered.length,
      countsByStatus: {
        GOLD_VERIFIED: all.filter((x) => x.status === 'GOLD_VERIFIED').length,
        CANDIDATE: all.filter((x) => x.status === 'CANDIDATE').length,
        DRAFT_CLONE: all.filter((x) => x.status === 'DRAFT_CLONE').length,
        QUARANTINED: all.filter((x) => x.status === 'QUARANTINED').length
      },
      templates: filtered
    });
  }

  // 2. POST .../templates/recommend — "Để AI tự chọn" Top-3 (ZERO auto-spend!)
  if (suffix === '/recommend' && request.method === 'POST') {
    const parsed = await readJsonBody(request);
    if (parsed.error) return parsed.error;
    const all = await loadMergedTemplates(env);
    const rec = recommendTopTemplates(all, parsed.value || {});
    return json({ ok: true, ...rec });
  }

  // 3. GET / POST .../templates/select-lock — Rule #22AL audit lock
  if (suffix === '/select-lock') {
    if (!env?.AUTH_DB) return json({ error: 'database_not_configured' }, 503);
    await ensureTemplateRegistryTables(env);
    if (request.method === 'GET') {
      const projectId = url.searchParams.get('projectId') || '';
      if (!projectId) return json({ error: 'project_id_required' }, 400);
      const row = await env.AUTH_DB.prepare(
        'SELECT * FROM template_selection_locks WHERE project_id = ? ORDER BY created_at DESC LIMIT 1'
      ).bind(projectId).first();
      if (!row) return json({ ok: true, lock: null });
      return json({
        ok: true,
        lock: {
          id: row.id,
          projectId: row.project_id,
          templateId: row.template_id,
          templateVersion: row.template_version,
          productContext: safeParse(row.product_context_json, {}),
          boundQaProfile: safeParse(row.bound_qa_json, {}),
          selectedBy: row.selected_by,
          createdAt: Number(row.created_at)
        }
      });
    }
    if (request.method === 'POST') {
      const parsed = await readJsonBody(request);
      if (parsed.error) return parsed.error;
      const body = parsed.value;
      const projectId = String(body.projectId || body.project_id || '').trim();
      const templateId = String(body.templateId || body.template_id || '').trim();
      if (!projectId || !templateId) return json({ error: 'project_id_and_template_id_required' }, 400);
      const all = await loadMergedTemplates(env);
      const tpl = all.find((t) => t.id === templateId || t.code === templateId);
      if (!tpl) return json({ error: 'template_not_found' }, 404);
      if (tpl.status === 'QUARANTINED') return json({ error: 'template_quarantined', message: 'Template đang tạm cách ly do lỗi QA lặp.' }, 409);
      const fit = evaluateProductFit(tpl, body.productContext || body.product_context || {});
      if (!fit.compatible && !body.overrideFitWarning) {
        return json({ error: 'product_fit_mismatch', reasonVi: fit.reasonVi }, 422);
      }
      const now = nowSeconds();
      const lockId = `tlock_${projectId.slice(0, 24)}_${now}`;
      await env.AUTH_DB.prepare(`INSERT INTO template_selection_locks (
        id, project_id, template_id, template_version, product_context_json, bound_qa_json, selected_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).bind(
        lockId,
        projectId,
        tpl.id,
        tpl.version,
        JSON.stringify(body.productContext || body.product_context || {}),
        JSON.stringify({
          pillar: tpl.pillar,
          track: tpl.track,
          muse2Mode: tpl.muse2Mode,
          audioColorPreset: tpl.audioColorPreset,
          qaProfile: tpl.qaProfile
        }),
        String(body.selectedBy || body.selected_by || authMode || 'owner').slice(0, 64),
        now
      ).run();
      return json({
        ok: true,
        lock: {
          id: lockId,
          projectId,
          templateId: tpl.id,
          code: tpl.code,
          title: tpl.ui?.title,
          templateVersion: tpl.version,
          boundQaProfile: tpl.qaProfile,
          muse2Mode: tpl.muse2Mode,
          createdAt: now
        }
      }, 201);
    }
    return json({ error: 'method_not_allowed' }, 405);
  }

  // 4. POST .../templates/from-clone — 1-click Clone Run -> DRAFT_CLONE template (0 deploy!)
  if (suffix === '/from-clone' && request.method === 'POST') {
    if (!env?.AUTH_DB) return json({ error: 'database_not_configured' }, 503);
    const parsed = await readJsonBody(request);
    if (parsed.error) return parsed.error;
    const body = parsed.value;
    let cloneRun = body.cloneRun || body.clone_run || {};
    const runId = String(body.cloneRunId || body.clone_run_id || cloneRun.id || '').trim();
    if (runId && (!cloneRun.sourceTitle && !cloneRun.source_title)) {
      try {
        const row = await env.AUTH_DB.prepare('SELECT * FROM video_clone_runs WHERE id = ?').bind(runId).first();
        if (row) cloneRun = row;
      } catch { /* optional table lookup */ }
    }
    const draft = buildDraftTemplateFromCloneRun(cloneRun, body.overrides || body);
    // Guardrail #2: ALWAYS start as DRAFT_CLONE — ZERO auto-promote!
    draft.status = 'DRAFT_CLONE';
    const check = validateTemplateBlueprint(draft);
    if (!check.ok) return json({ error: 'invalid_clone_template', errors: check.errors }, 400);
    const revisionId = await persistBlueprint(env, draft, {
      actor: String(body.actor || authMode || 'clone_studio'),
      notes: `Converted from clone run ${runId || 'manual'} -> DRAFT_CLONE`
    });
    return json({ ok: true, template: draft, revisionId }, 201);
  }

  // 5. POST .../templates — Upsert template blueprint (enforces schema + G3 + Zero Auto-Promote to GOLD without proof)
  if ((suffix === '' || suffix === '/') && request.method === 'POST') {
    if (!env?.AUTH_DB) return json({ error: 'database_not_configured' }, 503);
    const parsed = await readJsonBody(request);
    if (parsed.error) return parsed.error;
    const bp = parsed.value.template || parsed.value;
    const check = validateTemplateBlueprint(bp);
    if (!check.ok) return json({ error: 'invalid_template_blueprint', errors: check.errors }, 400);
    if (bp.status === 'GOLD_VERIFIED' && !parsed.value.qaProof && !parsed.value.qa_proof) {
      return json({ error: 'gold_promotion_requires_qa_proof', message: 'Không được gán GOLD_VERIFIED khi thiếu bằng chứng qaProof G1..G5 + Owner OK.' }, 422);
    }
    const revisionId = await persistBlueprint(env, bp, {
      actor: String(parsed.value.actor || authMode || 'agent'),
      qaProof: parsed.value.qaProof || parsed.value.qa_proof || null,
      notes: parsed.value.notes || 'upsert'
    });
    return json({ ok: true, template: bp, revisionId }, 201);
  }

  // 6. POST .../templates/:id/promote — Controlled lifecycle promotion (DRAFT_CLONE -> CANDIDATE -> GOLD_VERIFIED)
  const promoMatch = /^\/(tpl_[a-z0-9_]{3,60})\/promote$/u.exec(suffix);
  if (promoMatch && request.method === 'POST') {
    if (!env?.AUTH_DB) return json({ error: 'database_not_configured' }, 503);
    const parsed = await readJsonBody(request);
    if (parsed.error) return parsed.error;
    const all = await loadMergedTemplates(env);
    const tpl = all.find((t) => t.id === promoMatch[1]);
    if (!tpl) return json({ error: 'template_not_found' }, 404);
    const targetStatus = String(parsed.value.targetStatus || parsed.value.target_status || 'GOLD_VERIFIED');
    const qaProof = parsed.value.qaProof || parsed.value.qa_proof || null;
    if (targetStatus === 'GOLD_VERIFIED') {
      if (!qaProof || qaProof.s0GateExit !== 0 || qaProof.masterGateExit !== 0 || !qaProof.ownerConfirmed) {
        return json({
          error: 'gold_gate_requirements_not_met',
          message: 'Cần s0GateExit=0, masterGateExit=0 và ownerConfirmed=true (Guardrail #2 Zero Auto-Promote).'
        }, 422);
      }
    }
    const updated = structuredClone(tpl);
    delete updated.source;
    delete updated.updatedAtEpoch;
    updated.status = targetStatus;
    if (parsed.value.version) updated.version = String(parsed.value.version);
    if (parsed.value.previewVideoId || parsed.value.preview_video_id) {
      updated.ui.previewVideoId = String(parsed.value.previewVideoId || parsed.value.preview_video_id);
      updated.ui.hasMotionLoop = true;
    }
    if (parsed.value.posterPath || parsed.value.poster_path) {
      updated.ui.posterPath = String(parsed.value.posterPath || parsed.value.poster_path);
    }
    if (targetStatus === 'GOLD_VERIFIED') {
      updated.ui.badge = parsed.value.badge || `GOLD ${updated.code}`;
      updated.ui.badgeTone = 'gold';
      updated.telemetry = {
        ...(updated.telemetry || {}),
        pilotPassCount: Number(updated.telemetry?.pilotPassCount || 0) + 1,
        consecutiveRejects: 0,
        lastOwnerVerdict: 'GOLD_OK'
      };
    }
    const revisionId = await persistBlueprint(env, updated, {
      actor: String(parsed.value.promotedBy || authMode || 'owner'),
      qaProof,
      notes: parsed.value.notes || `Promoted to ${targetStatus}`
    });
    return json({ ok: true, template: updated, revisionId });
  }

  // 7. POST .../templates/:id/verdict — Guardrail #6 Kill-Switch (2 consecutive REJECTs -> auto-QUARANTINED!)
  const verdictMatch = /^\/(tpl_[a-z0-9_]{3,60})\/verdict$/u.exec(suffix);
  if (verdictMatch && request.method === 'POST') {
    if (!env?.AUTH_DB) return json({ error: 'database_not_configured' }, 503);
    const parsed = await readJsonBody(request);
    if (parsed.error) return parsed.error;
    const all = await loadMergedTemplates(env);
    const tpl = all.find((t) => t.id === verdictMatch[1]);
    if (!tpl) return json({ error: 'template_not_found' }, 404);
    const verdict = String(parsed.value.verdict || '').toUpperCase();
    if (!['OK', 'REJECT'].includes(verdict)) return json({ error: 'invalid_verdict' }, 400);
    const updated = structuredClone(tpl);
    delete updated.source;
    delete updated.updatedAtEpoch;
    const prevRejects = Number(updated.telemetry?.consecutiveRejects || 0);
    if (verdict === 'REJECT') {
      const nextRejects = prevRejects + 1;
      updated.telemetry = { ...(updated.telemetry || {}), consecutiveRejects: nextRejects, lastOwnerVerdict: 'REJECT' };
      if (nextRejects >= 2) {
        updated.status = 'QUARANTINED';
        updated.ui.badge = 'Tạm cách ly';
        updated.ui.badgeTone = 'warn';
      }
    } else {
      updated.telemetry = {
        ...(updated.telemetry || {}),
        pilotPassCount: Number(updated.telemetry?.pilotPassCount || 0) + 1,
        consecutiveRejects: 0,
        lastOwnerVerdict: 'OK'
      };
    }
    const revisionId = await persistBlueprint(env, updated, {
      actor: String(parsed.value.actor || 'owner'),
      qaProof: parsed.value.qaProof || null,
      notes: `Owner verdict=${verdict}: ${parsed.value.reason || ''}`
    });
    return json({ ok: true, template: updated, quarantined: updated.status === 'QUARANTINED', revisionId });
  }

  return json({ error: 'not_found' }, 404);
}
