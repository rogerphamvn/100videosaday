/**
 * Winning-Ad Fit Recommendation + Frame-by-Frame Clone Blueprint API:
 *   GET  /api/integrations/mcp/clone-blueprints?projectId=...
 *   POST /api/integrations/mcp/clone-blueprints
 *   POST /api/integrations/mcp/clone-blueprints/:id/deploy
 */
import {
  CLONE_BLUEPRINT_VERSION,
  mergeClonedVariantIntoAhmcPack,
  recommendCloneAngles,
  validateCloneBlueprint
} from '../integrations/clone-blueprint.mjs';
import {
  VIRAL_ENGAGEMENT_THRESHOLDS,
  evaluateViralEngagement
} from '../integrations/viral-engagement-gate.mjs';

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'private, no-store, max-age=0'
};
const MAX_BODY_BYTES = 524_288;
const encoder = new TextEncoder();

const json = (payload, status = 200) => new Response(JSON.stringify(payload), { status, headers: JSON_HEADERS });
const nowSeconds = () => Math.floor(Date.now() / 1000);
const parseJson = (value, fallback = null) => { try { return JSON.parse(value); } catch { return fallback; } };

async function readBoundedJson(request, limit = MAX_BODY_BYTES) {
  const ct = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (ct !== 'application/json') return { error: json({ error: 'content_type_required' }, 415) };
  const declared = Number(request.headers.get('Content-Length') || 0);
  if (declared > limit) return { error: json({ error: 'payload_too_large' }, 413) };
  const text = await request.text();
  if (encoder.encode(text).byteLength > limit) return { error: json({ error: 'payload_too_large' }, 413) };
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('object_required');
    return { value };
  } catch {
    return { error: json({ error: 'invalid_json' }, 400) };
  }
}

function validId(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/u.test(value);
}

async function loadRadarData(env, request) {
  try {
    const row = await env.AUTH_DB.prepare(
      'SELECT payload_json FROM angle_radar_snapshots ORDER BY created_at DESC, rowid DESC LIMIT 1'
    ).first();
    if (row?.payload_json) {
      const parsed = parseJson(row.payload_json);
      if (parsed) return parsed;
    }
  } catch { /* fallback to static asset */ }
  if (env.ASSETS) {
    try {
      const res = await env.ASSETS.fetch(new Request(new URL('/winning-angles.json', request.url)));
      if (res.ok) return await res.json();
    } catch { /* ignore */ }
  }
  return null;
}

async function loadProjectContext(env, projectId) {
  const project = await env.AUTH_DB.prepare('SELECT id, name, product, market FROM production_projects WHERE id = ?').bind(projectId).first();
  if (!project) return null;
  const sources = (await env.AUTH_DB.prepare('SELECT id, kind, filename, source_slot FROM workflow_sources WHERE project_id = ? ORDER BY source_slot, id').bind(projectId).all()).results || [];
  let evgHandoff = null;
  try {
    const hRow = await env.AUTH_DB.prepare('SELECT payload_json FROM evg_handoffs WHERE project_id = ? ORDER BY created_at DESC LIMIT 1').bind(projectId).first();
    if (hRow?.payload_json) evgHandoff = parseJson(hRow.payload_json);
  } catch { /* optional table */ }
  let ahmcPack = null;
  try {
    const pRow = await env.AUTH_DB.prepare('SELECT id, gate_pass, gate_json, pack_json, created_at FROM ahmc_concept_packs WHERE project_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1').bind(projectId).first();
    if (pRow?.pack_json) {
      ahmcPack = {
        id: pRow.id,
        gatePass: Number(pRow.gate_pass) === 1,
        gate: parseJson(pRow.gate_json, {}),
        pack: parseJson(pRow.pack_json, {}),
        createdAt: Number(pRow.created_at)
      };
    }
  } catch { /* optional table */ }
  return { project, sources, evgHandoff, ahmcPack };
}

function blueprintDto(row) {
  const bp = parseJson(row.blueprint_json, {});
  const srcAd = bp?.source_ad || {};
  const eng = evaluateViralEngagement({
    platform: row.source_platform,
    like: srcAd.like ?? srcAd.likes ?? 0,
    views: srcAd.views ?? 0,
    comments: srcAd.comments ?? 0,
    shares: srcAd.shares ?? 0,
    ctr: srcAd.ctr ?? 0
  }, row.source_platform);
  return {
    id: row.id,
    projectId: row.project_id,
    sourceAdId: row.source_ad_id,
    sourcePlatform: row.source_platform,
    sourceAngleId: row.source_angle_id,
    sourceAdTitle: row.source_ad_title,
    sourceAdUrl: row.source_ad_url || '',
    fitScore: Number(row.fit_score || 0),
    status: row.status,
    deployedConceptId: row.deployed_concept_id || null,
    authoredVia: row.authored_via,
    engagement: eng,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    blueprint: bp
  };
}

export async function handleCloneBlueprints(request, env, authMode = 'session_ui', pathname = '') {
  if (!env.AUTH_DB) return json({ error: 'database_not_configured' }, 503);
  const url = new URL(request.url);
  const path = pathname || url.pathname;

  // GET /api/integrations/mcp/clone-blueprints?projectId=...
  if (path === '/api/integrations/mcp/clone-blueprints' && request.method === 'GET') {
    const projectId = url.searchParams.get('projectId') || '';
    if (!validId(projectId)) return json({ error: 'validation_failed', message: 'projectId is required.' }, 400);
    const ctx = await loadProjectContext(env, projectId);
    if (!ctx) return json({ error: 'project_not_found' }, 404);
    const radarData = await loadRadarData(env, request);
    const limit = Math.min(24, Math.max(4, Number(url.searchParams.get('limit') || 12)));
    const recommendations = radarData ? recommendCloneAngles({ radarData, ...ctx, limit }) : { project: ctx.project, topAngles: [], recommendedAds: [] };

    let blueprints = [];
    try {
      const rows = (await env.AUTH_DB.prepare(
        'SELECT * FROM clone_blueprints WHERE project_id = ? ORDER BY updated_at DESC LIMIT 50'
      ).bind(projectId).all()).results || [];
      blueprints = rows.map(blueprintDto);
    } catch { /* graceful if table not migrated yet */ }

    return json({
      ok: true,
      blueprintVersion: CLONE_BLUEPRINT_VERSION,
      projectId,
      engagementPolicy: VIRAL_ENGAGEMENT_THRESHOLDS,
      refreshedAt: new Date().toISOString(),
      recommendations,
      blueprints
    });
  }

  // POST /api/integrations/mcp/clone-blueprints
  if (path === '/api/integrations/mcp/clone-blueprints' && request.method === 'POST') {
    const parsed = await readBoundedJson(request);
    if (parsed.error) return parsed.error;
    const body = parsed.value;
    const projectId = body.projectId || body.project_id;
    if (!validId(projectId)) return json({ error: 'validation_failed', message: 'projectId is required.' }, 400);
    const proj = await env.AUTH_DB.prepare('SELECT id FROM production_projects WHERE id = ?').bind(projectId).first();
    if (!proj) return json({ error: 'project_not_found' }, 404);

    const rawBp = body.blueprint && typeof body.blueprint === 'object' ? body.blueprint : body;
    const checked = validateCloneBlueprint(rawBp);
    if (!checked.valid) {
      return json({ error: 'clone_blueprint_invalid', errors: checked.errors }, 422);
    }

    const bp = checked.blueprint;
    const t = nowSeconds();
    const existing = await env.AUTH_DB.prepare(
      'SELECT id, status, deployed_concept_id, created_at FROM clone_blueprints WHERE project_id = ? AND source_platform = ? AND source_ad_id = ?'
    ).bind(projectId, bp.source_ad.platform, bp.source_ad.id).first();

    const id = existing?.id || `clbp_${crypto.randomUUID()}`;
    const authoredVia = String(body.authoredVia || authMode || 'agent_team').slice(0, 64);

    if (existing) {
      await env.AUTH_DB.prepare(
        `UPDATE clone_blueprints
            SET source_angle_id = ?, source_ad_title = ?, source_ad_url = ?, fit_score = ?,
                blueprint_json = ?, authored_via = ?, updated_at = ?
          WHERE id = ?`
      ).bind(
        bp.source_ad.angle_id, bp.source_ad.title, bp.source_ad.url || '',
        bp.product_fit.fit_score, JSON.stringify(bp), authoredVia, t, id
      ).run();
    } else {
      await env.AUTH_DB.prepare(
        `INSERT INTO clone_blueprints
          (id, project_id, source_ad_id, source_platform, source_angle_id, source_ad_title, source_ad_url,
           fit_score, status, deployed_concept_id, blueprint_json, authored_via, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'analyzed', NULL, ?, ?, ?, ?)`
      ).bind(
        id, projectId, bp.source_ad.id, bp.source_ad.platform, bp.source_ad.angle_id,
        bp.source_ad.title, bp.source_ad.url || '', bp.product_fit.fit_score,
        JSON.stringify(bp), authoredVia, t, t
      ).run();
    }

    const saved = await env.AUTH_DB.prepare('SELECT * FROM clone_blueprints WHERE id = ?').bind(id).first();
    return json({ ok: true, id, updated: Boolean(existing), blueprint: blueprintDto(saved) }, existing ? 200 : 201);
  }

  // POST /api/integrations/mcp/clone-blueprints/:id/deploy
  const deployMatch = path.match(/^\/api\/integrations\/mcp\/clone-blueprints\/([^/]+)\/deploy$/u);
  if (deployMatch && request.method === 'POST') {
    const bpId = decodeURIComponent(deployMatch[1]);
    if (!validId(bpId)) return json({ error: 'validation_failed', message: 'Invalid blueprint ID.' }, 400);
    const bpRow = await env.AUTH_DB.prepare('SELECT * FROM clone_blueprints WHERE id = ?').bind(bpId).first();
    if (!bpRow) return json({ error: 'clone_blueprint_not_found' }, 404);
    const blueprint = parseJson(bpRow.blueprint_json);
    const checked = validateCloneBlueprint(blueprint);
    if (!checked.valid) {
      return json({ error: 'clone_blueprint_invalid', errors: checked.errors }, 422);
    }

    const packRow = await env.AUTH_DB.prepare(
      'SELECT id, sku, pack_json, gate_pass FROM ahmc_concept_packs WHERE project_id = ? AND gate_pass = 1 ORDER BY created_at DESC, rowid DESC LIMIT 1'
    ).bind(bpRow.project_id).first();
    if (!packRow?.pack_json) {
      return json({
        error: 'ahmc_concept_pack_required',
        message: 'Project requires an existing gate-PASS AHMC concept pack before deploying a cloned concept.'
      }, 409);
    }

    const existingPack = parseJson(packRow.pack_json);
    let intake = {};
    try {
      const hRow = await env.AUTH_DB.prepare('SELECT payload_json FROM evg_handoffs WHERE project_id = ? ORDER BY created_at DESC LIMIT 1').bind(bpRow.project_id).first();
      const hObj = hRow?.payload_json ? parseJson(hRow.payload_json) : null;
      const rootPayload = hObj?.payload || hObj || {};
      intake = {
        ...(rootPayload['01_nguon_that'] || {}),
        motivators: rootPayload['02_motivator'] || null,
        concept_pack: rootPayload['03_concept_pack'] || null
      };
    } catch { /* optional */ }
    const merged = mergeClonedVariantIntoAhmcPack(existingPack, checked.blueprint, bpId, intake);
    if (!merged.gate.pass) {
      return json({
        error: 'ahmc_gate_failed',
        message: 'Cloned concept failed deterministic ad-hook-meat-cta-engine gate.',
        gate: merged.gate
      }, 422);
    }

    const newPackId = `ahmc_${crypto.randomUUID()}`;
    const t = nowSeconds();
    const safeOrigin = authMode === 'api_token' ? 'api_token' : 'session_ui';
    const sku = String(packRow.sku || merged.pack.sku || 'SKU').slice(0, 128);
    await env.AUTH_DB.prepare(
      `INSERT INTO ahmc_concept_packs
        (id, project_id, sku, pack_version, skill, author, pack_json, gate_json, gate_pass, origin, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
    ).bind(
      newPackId,
      bpRow.project_id,
      sku,
      String(merged.pack.pack_version || 'chl-ahmc-concept-pack/1.0'),
      String(merged.pack.skill || 'ad-hook-meat-cta-engine@1.1-hub'),
      `clone_deploy:${bpId}`,
      JSON.stringify(merged.pack),
      JSON.stringify(merged.gate),
      safeOrigin,
      t
    ).run();

    await env.AUTH_DB.prepare(
      `UPDATE clone_blueprints SET status = 'deployed', deployed_concept_id = ?, updated_at = ? WHERE id = ?`
    ).bind(merged.deployedConceptId, t, bpId).run();

    return json({
      ok: true,
      blueprintId: bpId,
      projectId: bpRow.project_id,
      deployedConceptId: merged.deployedConceptId,
      packId: newPackId,
      gate: merged.gate
    }, 201);
  }

  return json({ error: 'not_found' }, 404);
}
