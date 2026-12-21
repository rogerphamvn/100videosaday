import {
  buildBrandMasterPlan,
  computeSkuPerformancePlan,
  scanLegalCompliance
} from '../integrations/rnd-performance-planner.mjs';
import {
  autoSelectVideoTemplate,
  listVideoTemplates
} from '../integrations/video-templates.mjs';
import {
  autoSelectMusePreset,
  buildMuseCinematographyBlock,
  buildMusePromptKitSummary,
  listMusePresets,
  listMuseTopics,
  MUSE_CINEMATOGRAPHY_RULES,
  MUSE_REPO_META
} from '../integrations/muse-video-prompts.mjs';
import {
  CREATIVE_TASTE_V6_ARCHETYPES,
  SOCIAL_PLAN_PORTFOLIO_POLICY
} from '../integrations/viral-radar-and-variant-engine.mjs';
import { listReadyEditedVideos } from './edited-video-api.mjs';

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
    const err = new Error('R&D handoff request payload exceeds 512 KiB.');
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

async function ensureBrandTable(env) {
  if (!env?.AUTH_DB) {
    const err = new Error('Database is not configured.');
    err.code = 'database_not_configured';
    err.status = 503;
    throw err;
  }
  await env.AUTH_DB.prepare(`CREATE TABLE IF NOT EXISTS brand_rnd_handoffs (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    brand_name TEXT NOT NULL,
    sku_code TEXT NOT NULL,
    sku_name TEXT NOT NULL,
    schema_version TEXT NOT NULL DEFAULT 'HF-SKU-DETAIL-V9.0',
    verdict TEXT,
    payload_json TEXT NOT NULL,
    computed_plan_json TEXT NOT NULL,
    concepts_json TEXT,
    approval_status TEXT NOT NULL DEFAULT 'pending_review',
    approved_by TEXT,
    approved_at INTEGER,
    approval_note TEXT,
    origin TEXT NOT NULL DEFAULT 'session_ui',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`).run();
}

async function loadMasterPlan(env, projectId) {
  await ensureBrandTable(env);
  const project = await env.AUTH_DB
    .prepare('SELECT id, name, product, market, updated_at FROM production_projects WHERE id = ?')
    .bind(projectId)
    .first();
  if (!project) {
    const err = new Error('Project was not found.');
    err.code = 'project_not_found';
    err.status = 404;
    throw err;
  }

  const [evgRow, ahmcRow, rndRows] = await Promise.all([
    env.AUTH_DB.prepare('SELECT payload_json FROM evg_handoffs WHERE project_id=? ORDER BY created_at DESC LIMIT 1').bind(projectId).first().catch(() => null),
    env.AUTH_DB.prepare('SELECT id, pack_json, gate_pass, gate_json FROM ahmc_concept_packs WHERE project_id=? ORDER BY created_at DESC, rowid DESC LIMIT 1').bind(projectId).first().catch(() => null),
    allRows(env.AUTH_DB.prepare('SELECT * FROM brand_rnd_handoffs WHERE project_id=? ORDER BY created_at ASC').bind(projectId)).catch(() => [])
  ]);

  const evgPayload = safeParse(evgRow?.payload_json, null);
  const ahmcPack = safeParse(ahmcRow?.pack_json, null);
  const rndHandoffs = rndRows.map((r) => ({
    id: r.id,
    skuCode: r.sku_code,
    approvalStatus: r.approval_status,
    approvedBy: r.approved_by,
    approvedAt: r.approved_at ? Number(r.approved_at) : null,
    approvalNote: r.approval_note,
    payload: safeParse(r.payload_json, {}),
    computedPlan: safeParse(r.computed_plan_json, null),
    concepts: safeParse(r.concepts_json, [])
  }));

  const masterPlan = buildBrandMasterPlan({
    project,
    evgIntake: evgPayload?.['01_nguon_that'] || null,
    ahmcPack,
    rndHandoffs
  });

  return { projectId, project, masterPlan };
}

export async function handleBrandPerformancePlan(request, env, authMode = 'session_ui', pathnameOverride = null) {
  try {
    const url = new URL(request.url);
    const pathname = pathnameOverride || url.pathname;
    const isMcp = pathname.startsWith('/api/integrations/mcp/brand-plan');
    const subPath = pathname.replace(/^\/api(?:\/integrations\/mcp)?\/brand-plan/, '') || '/';

    if (subPath === '/templates' && request.method === 'GET') {
      const title = url.searchParams.get('title') || '';
      const hook = url.searchParams.get('hook') || '';
      const angleId = url.searchParams.get('angleId') || '';
      const durationS = Number(url.searchParams.get('durationS') || 15);
      const templates = listVideoTemplates();
      const autoPick = (title || hook || angleId)
        ? autoSelectVideoTemplate({ title, hook_text: hook, angleId, target_duration_s: durationS })
        : autoSelectVideoTemplate({ title: 'Test Vỏ Cà Chua Chín Demo Vật Lý', angleId: 'A9', target_duration_s: 15 });
      return json({ ok: true, count: templates.length, autoSelected: autoPick, templates });
    }

    if (subPath === '/muse-prompts' && request.method === 'GET') {
      const topicSlug = url.searchParams.get('topic') || '';
      const ratio = url.searchParams.get('ratio') || '';
      const query = url.searchParams.get('query') || '';
      const angleId = url.searchParams.get('angleId') || '';
      const templateId = url.searchParams.get('templateId') || '';
      const slug = url.searchParams.get('slug') || '';
      const presets = listMusePresets({ topicSlug, ratio, query });
      const recommended = autoSelectMusePreset(
        { promptText: query, angleId, templateId, museStyleSlug: slug, ratio: ratio || '9:16' },
        { angleId, templateId, museStyleSlug: slug, ratio: ratio || '9:16' }
      );
      const compiledBlock = buildMuseCinematographyBlock({
        mediaType: 'video',
        promptText: query,
        museStyleSlug: slug || recommended.preset.slug,
        angleId,
        templateId,
        ratio: ratio || '9:16'
      });
      return json({
        ok: true,
        meta: MUSE_REPO_META,
        rules: MUSE_CINEMATOGRAPHY_RULES,
        topics: listMuseTopics(),
        count: presets.length,
        presets,
        recommended,
        compiledBlock
      });
    }

    if (subPath === '/' && request.method === 'GET') {
      const projectId = requiredId(url.searchParams.get('projectId'), 'projectId');
      const data = await loadMasterPlan(env, projectId);
      const templates = listVideoTemplates();
      const conceptList = Array.isArray(data.masterPlan?.concepts) ? data.masterPlan.concepts : [];
      const templateRecommendations = conceptList.slice(0, 18).map((c) => {
        const pick = autoSelectVideoTemplate(c, { skuCode: c.skuCode });
        return {
          conceptId: c.id,
          skuCode: c.skuCode,
          templateId: pick.selected.id,
          templateTitle: pick.selected.title,
          hubSkill: pick.selected.hubSkill,
          motionRecipeId: pick.selected.motionRecipeId,
          confidenceScore: pick.confidenceScore,
          reasons: pick.reasons
        };
      });

      const [jobRows, goldenRows, srcRows, editedVideos] = await Promise.all([
        allRows(env.AUTH_DB.prepare(
          `SELECT j.id, j.media_type, j.provider, j.model_id, j.actual_microusd, j.reserved_microusd, j.hold_reason, j.created_at,
                  q.request_json AS quote_req_json
             FROM media_runtime_jobs j
             LEFT JOIN media_quotes q ON q.id = j.quote_id
            WHERE j.project_id=? AND j.status='complete' AND COALESCE(j.hold_reason, '') NOT LIKE 'superseded%'
            ORDER BY j.created_at DESC LIMIT 40`
        ).bind(projectId)).catch(() => []),
        allRows(env.AUTH_DB.prepare(
          'SELECT id, source_job_id, concept_id, qa_verdict, stage_tier, resolution FROM golden_prompt_library WHERE project_id=? AND source_job_id IS NOT NULL'
        ).bind(projectId)).catch(() => []),
        allRows(env.AUTH_DB.prepare('SELECT id, source_slot, kind, filename, data_url FROM workflow_sources WHERE project_id=? ORDER BY source_slot ASC LIMIT 20').bind(projectId)).catch(() => []),
        listReadyEditedVideos(env, projectId, 24).catch(() => [])
      ]);
      const goldenByJob = new Map(goldenRows.map((g) => [g.source_job_id, g]));
      const archivedIds = new Set(goldenRows.filter((g) => g.qa_verdict === 'needs_retest').map((g) => g.source_job_id));
      const cleanJobs = jobRows.filter((j) => !archivedIds.has(j.id));
      const mapMediaJob = (j) => {
        const qMeta = safeParse(j.quote_req_json, {}) || {};
        const g = goldenByJob.get(j.id) || null;
        return {
          jobId: j.id,
          conceptId: String(g?.concept_id || qMeta.conceptId || 'C01'),
          mediaType: j.media_type,
          provider: j.provider,
          modelId: j.model_id,
          resolution: g?.resolution || qMeta.resolution || (j.media_type === 'video' ? (/minimax-h3/i.test(j.model_id) ? '768P' : '720p') : '1k'),
          authoredVia: qMeta.authoredVia || 'mcp_antigravity',
          goldenId: g?.id || null,
          stageTier: g?.stage_tier || null,
          qaVerdict: g?.qa_verdict || null,
          usd: j.actual_microusd != null ? Number((Number(j.actual_microusd) / 1e6).toFixed(4)) : null,
          url: `/api/media/assets/${encodeURIComponent(j.id)}/0`,
          createdAt: Number(j.created_at)
        };
      };
      const projectMedia = {
        videos: cleanJobs.filter((j) => j.media_type === 'video').map(mapMediaJob),
        images: cleanJobs.filter((j) => j.media_type === 'image').map(mapMediaJob),
        archivedCount: archivedIds.size,
        sources: srcRows.slice(0, 8).map((s) => ({
          slot: Number(s.source_slot),
          kind: s.kind,
          filename: s.filename,
          dataUrl: s.data_url
        }))
      };

      const musePromptKit = buildMusePromptKitSummary(conceptList);
      const creativeTasteV6 = {
        policy: SOCIAL_PLAN_PORTFOLIO_POLICY,
        archetypes: CREATIVE_TASTE_V6_ARCHETYPES
      };
      return json({ ok: true, ...data, videoTemplates: templates, templateRecommendations, projectMedia, editedVideos, musePromptKit, creativeTasteV6 });
    }

    if (subPath === '/handoff' && request.method === 'POST') {
      const body = await readBoundedJson(request);
      const projectId = requiredId(body.projectId || body.project_id, 'projectId');
      const handoff = body.handoff && typeof body.handoff === 'object' ? body.handoff : body;
      const concepts = Array.isArray(body.concepts) ? body.concepts : (Array.isArray(handoff.concepts) ? handoff.concepts : []);

      await ensureBrandTable(env);
      const proj = await env.AUTH_DB.prepare('SELECT id FROM production_projects WHERE id=?').bind(projectId).first();
      if (!proj) return json({ error: 'project_not_found', message: 'Project was not found.' }, 404);

      const computed = computeSkuPerformancePlan(handoff);
      if (!computed.valid) {
        return json({ error: 'rnd_handoff_invalid', message: computed.errors.join(' '), details: { errors: computed.errors } }, 422);
      }

      // Enforce hard TT 06/2011 compliance scan on any submitted concepts
      const conceptViolations = [];
      for (const c of concepts) {
        const res = scanLegalCompliance(
          [c?.title, c?.hook_text, c?.meat_script, c?.voiceover_vi, c?.cta_5_custom],
          computed.legalCompliance.forbiddenKeywords
        );
        if (!res.pass) conceptViolations.push({ id: c?.id || 'unknown', violations: res.violations });
      }
      if (conceptViolations.length) {
        return json({
          error: 'compliance_tt06_violation',
          message: `Phát hiện từ khóa cấm theo ${computed.legalCompliance.regulation} trong concept.`,
          details: { violations: conceptViolations }
        }, 422);
      }

      const skuCode = typeof body.skuCode === 'string' && body.skuCode.trim()
        ? body.skuCode.trim().slice(0, 60)
        : computed.skuCode;
      const existing = await env.AUTH_DB
        .prepare('SELECT id FROM brand_rnd_handoffs WHERE project_id=? AND sku_code=?')
        .bind(projectId, skuCode)
        .first();
      const id = existing?.id || `rnd_${crypto.randomUUID()}`;
      const t = now();

      if (existing) {
        await env.AUTH_DB.prepare(`UPDATE brand_rnd_handoffs
          SET brand_name=?, sku_name=?, schema_version=?, verdict=?, payload_json=?, computed_plan_json=?,
              concepts_json=COALESCE(?, concepts_json), approval_status='pending_review', updated_at=?
          WHERE id=?`)
          .bind(
            computed.brandName,
            computed.skuName,
            computed.schemaVersion,
            computed.verdict,
            JSON.stringify(handoff),
            JSON.stringify(computed),
            concepts.length ? JSON.stringify(concepts) : null,
            t,
            id
          ).run();
      } else {
        await env.AUTH_DB.prepare(`INSERT INTO brand_rnd_handoffs
          (id, project_id, brand_name, sku_code, sku_name, schema_version, verdict, payload_json, computed_plan_json, concepts_json, approval_status, origin, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_review', ?, ?, ?)`)
          .bind(
            id,
            projectId,
            computed.brandName,
            skuCode,
            computed.skuName,
            computed.schemaVersion,
            computed.verdict,
            JSON.stringify(handoff),
            JSON.stringify(computed),
            JSON.stringify(concepts),
            isMcp ? authMode : 'session_ui',
            t,
            t
          ).run();
      }

      const updated = await loadMasterPlan(env, projectId);
      return json({ ok: true, handoffId: id, skuCode, computedPlan: computed, masterPlan: updated.masterPlan }, existing ? 200 : 201);
    }

    if (subPath === '/approve' && request.method === 'POST') {
      const body = await readBoundedJson(request);
      const projectId = requiredId(body.projectId || body.project_id, 'projectId');
      const status = ['approved', 'changes_requested', 'pending_review'].includes(body.status) ? body.status : 'approved';
      const skuCode = typeof body.skuCode === 'string' && body.skuCode.trim() ? body.skuCode.trim().slice(0, 60) : null;
      const actor = typeof body.approvedBy === 'string' && body.approvedBy.trim() ? body.approvedBy.trim().slice(0, 80) : 'marketing_staff';
      const note = typeof body.note === 'string' ? body.note.trim().slice(0, 500) : null;
      const t = now();

      await ensureBrandTable(env);
      if (skuCode) {
        await env.AUTH_DB.prepare(`UPDATE brand_rnd_handoffs
          SET approval_status=?, approved_by=?, approved_at=?, approval_note=?, updated_at=?
          WHERE project_id=? AND sku_code=?`)
          .bind(status, actor, status === 'approved' ? t : null, note, t, projectId, skuCode).run();
      } else {
        await env.AUTH_DB.prepare(`UPDATE brand_rnd_handoffs
          SET approval_status=?, approved_by=?, approved_at=?, approval_note=?, updated_at=?
          WHERE project_id=?`)
          .bind(status, actor, status === 'approved' ? t : null, note, t, projectId).run();
      }

      const updated = await loadMasterPlan(env, projectId);
      return json({ ok: true, status, masterPlan: updated.masterPlan });
    }

    return json({ error: 'brand_plan_route_not_found' }, 404);
  } catch (error) {
    return json({
      error: error.code || 'brand_plan_error',
      message: error.message || 'Brand performance plan request failed.'
    }, error.status || 500);
  }
}
