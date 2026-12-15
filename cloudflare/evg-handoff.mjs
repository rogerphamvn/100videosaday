import { buildReverseEvgReview, evaluateHandoffGates } from '../integrations/evg-handoff.mjs';

const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store, max-age=0' };
const MAX_HANDOFF_BYTES = 1_048_576;

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: JSON_HEADERS });
}

function nowSeconds() {
  return Math.floor(Date.now() / 1000);
}

function parseJson(value, fallback = null) {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

async function readBoundedJson(request, maxBytes = MAX_HANDOFF_BYTES) {
  const contentType = request.headers.get('Content-Type') || '';
  if (contentType.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    return { error: json({ error: 'content_type_required' }, 415) };
  }
  const declared = Number(request.headers.get('Content-Length') || 0);
  if (Number.isFinite(declared) && declared > maxBytes) {
    return { error: json({ error: 'request_too_large' }, 413) };
  }
  if (!request.body) return { error: json({ error: 'invalid_json' }, 400) };
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      try { await reader.cancel('request_too_large'); } catch {}
      return { error: json({ error: 'request_too_large' }, 413) };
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
    const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const parsed = JSON.parse(decoded);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { error: json({ error: 'invalid_json' }, 400) };
    }
    return { value: parsed };
  } catch {
    return { error: json({ error: 'invalid_json' }, 400) };
  }
}

function handoffDto(row) {
  if (!row) return null;
  return {
    id: row.id,
    projectId: row.project_id,
    sku: row.sku,
    generatedAt: row.generated_at,
    handoffVersion: row.handoff_version,
    origin: row.origin,
    payload: parseJson(row.payload_json, {}),
    gates: parseJson(row.gate_report_json, {}),
    review: row.review_json ? parseJson(row.review_json, null) : null,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at)
  };
}

function buildStrategyStageOutput(handoff, handoffId) {
  const motivatorStep = handoff['02_motivator'] || {};
  const hookStep = handoff['03_creative_hooks'] || {};
  const motivators = (motivatorStep.motivators || []).map((item) => ({
    id: item.id,
    statement: item.driver || item.benefit || item.id,
    strengthRationale: [item.barrier && `Rào cản: ${item.barrier}`, item.mechanism && `Cơ chế: ${item.mechanism}`, item.awareness && `Tầng: ${item.awareness}`]
      .filter(Boolean)
      .join(' · ') || 'Imported từ EVG Growth OS'
  }));
  const hooks = (hookStep.hooks || []).slice(0, 50).map((item) => ({
    id: item.id,
    concept: item.concept,
    awareness: item.awareness,
    score_avg: item.score_avg,
    hook: item.text || item.id,
    mechanism: [item.concept, item.awareness, item.verbal_style, item.score_avg != null ? `SCORE ${item.score_avg}` : null]
      .filter(Boolean)
      .join(' · ')
  }));
  return {
    source: 'evg_handoff_v1',
    evgHandoffId: handoffId,
    keyMessage: motivatorStep.key_message || null,
    counterMessage: motivatorStep.counter_message || null,
    motivators,
    hooks
  };
}

async function ingestHandoff(request, env, authMode) {
  if (!env.AUTH_DB) return json({ error: 'database_not_configured' }, 503);
  const parsed = await readBoundedJson(request);
  if (parsed.error) return parsed.error;

  const rawBody = parsed.value;
  const requestedProjectId = typeof rawBody.projectId === 'string' && rawBody.projectId.trim() ? rawBody.projectId.trim() : null;
  const handoff = rawBody.handoff && typeof rawBody.handoff === 'object' ? rawBody.handoff : rawBody;

  if (typeof handoff.handoff_version !== 'string' || !handoff.handoff_version.startsWith('evg-creative-hooklab/')) {
    return json({ error: 'bad_version', message: 'handoff_version phải là evg-creative-hooklab/1.0.' }, 400);
  }
  const sku = typeof handoff.source?.sku === 'string' ? handoff.source.sku.trim() : '';
  if (!sku || sku.length > 120) {
    return json({ error: 'missing_sku', message: 'source.sku là bắt buộc.' }, 400);
  }
  const generatedAt = typeof handoff.generated_at === 'string' ? handoff.generated_at.trim() : '';
  if (!generatedAt || !Number.isFinite(Date.parse(generatedAt))) {
    return json({ error: 'missing_generated_at', message: 'generated_at phải là ISO date-time hợp lệ.' }, 400);
  }

  const gateReport = evaluateHandoffGates(handoff);
  if (!gateReport.safeToIngest) {
    return json({
      error: 'secret_detected_in_handoff',
      message: 'Gói handoff chứa chuỗi giống secret/API key hoặc vi phạm cổng an toàn.',
      gates: gateReport
    }, 422);
  }

  const existing = await env.AUTH_DB.prepare(
    'SELECT id, project_id, gate_report_json FROM evg_handoffs WHERE sku = ? AND generated_at = ?'
  ).bind(sku, generatedAt).first();
  if (existing) {
    return json({
      ok: true,
      id: existing.id,
      projectId: existing.project_id,
      sku,
      duplicate: true,
      workflowUrl: `/workflow?projectId=${encodeURIComponent(existing.project_id)}`,
      gates: parseJson(existing.gate_report_json, gateReport)
    }, 200);
  }

  const timestamp = nowSeconds();
  let projectId = requestedProjectId;
  const statements = [];

  if (projectId) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/u.test(projectId)) {
      return json({ error: 'project_id_invalid' }, 400);
    }
    const project = await env.AUTH_DB.prepare('SELECT id FROM production_projects WHERE id = ?').bind(projectId).first();
    if (!project) return json({ error: 'project_not_found' }, 404);
  } else {
    projectId = `proj_${crypto.randomUUID()}`;
    const projectName = String(handoff.source?.project_name || handoff['01_nguon_that']?.name || sku).trim().slice(0, 120);
    const productName = `${sku} · ${String(handoff['01_nguon_that']?.name || sku).trim()}`.slice(0, 200);
    statements.push(
      env.AUTH_DB.prepare(
        'INSERT INTO production_projects (id, name, product, market, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).bind(projectId, projectName, productName, 'Việt Nam', timestamp, timestamp)
    );
  }

  const handoffId = `evgh_${crypto.randomUUID()}`;
  const runId = `run_${crypto.randomUUID()}`;
  const stageId = `stg_${crypto.randomUUID()}`;
  const draftTruthId = `draft_${crypto.randomUUID()}`;
  const draftStrategyId = `draft_${crypto.randomUUID()}`;
  const draftVideoId = `draft_${crypto.randomUUID()}`;

  const provenanceJson = JSON.stringify({
    origin: 'imported',
    actualModelId: 'evg-growth-os/handoff-v1',
    providerRunId: handoffId,
    verificationStatus: 'unverified_external',
    evgHandoffId: handoffId,
    sku
  });
  const strategyStageOutput = buildStrategyStageOutput(handoff, handoffId);

  statements.push(
    env.AUTH_DB.prepare(
      `INSERT OR IGNORE INTO workflow_projects (project_id, active_run_id, status, source_revision, created_at, updated_at)
       VALUES (?, NULL, 'draft', 0, ?, ?)`
    ).bind(projectId, timestamp, timestamp),
    env.AUTH_DB.prepare(
      `INSERT INTO evg_handoffs
        (id, project_id, sku, generated_at, handoff_version, payload_json, gate_report_json, review_json, origin, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)`
    ).bind(
      handoffId,
      projectId,
      sku,
      generatedAt,
      handoff.handoff_version,
      JSON.stringify(handoff),
      JSON.stringify(gateReport),
      authMode,
      timestamp,
      timestamp
    ),
    env.AUTH_DB.prepare(
      `INSERT INTO workflow_runs
        (id, project_id, request_id, request_fingerprint, source_revision, status, current_stage, blocked_reason, error_json, lease_token, lease_expires_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, 'pending', 'strategy', NULL, NULL, NULL, NULL, ?, ?)`
    ).bind(runId, projectId, `evg-${handoffId}`, `evg-handoff:${sku}:${generatedAt}`, timestamp, timestamp),
    env.AUTH_DB.prepare(
      'UPDATE workflow_projects SET active_run_id = ?, updated_at = ? WHERE project_id = ?'
    ).bind(runId, timestamp, projectId),
    env.AUTH_DB.prepare(
      `INSERT INTO workflow_stage_outputs
        (id, run_id, project_id, stage, status, origin, output_json, provenance_json, blocked_reason, error_json, created_at, updated_at)
       VALUES (?, ?, ?, 'strategy', 'imported', 'imported', ?, ?, NULL, NULL, ?, ?)`
    ).bind(stageId, runId, projectId, JSON.stringify(strategyStageOutput), provenanceJson, timestamp, timestamp),
    env.AUTH_DB.prepare(
      `INSERT INTO workflow_drafts
        (id, project_id, draft_type, title, payload_json, revision, status, parent_draft_id, winner_id, validation_status, authoring_trust, source_snapshot_id, stale, created_at, updated_at)
       VALUES (?, ?, 'brief', ?, ?, 1, 'draft', NULL, NULL, 'not_applicable', 'unverified_external', NULL, 0, ?, ?)`
    ).bind(
      draftTruthId,
      projectId,
      `EVG 01 · Nguồn thật · ${sku}`.slice(0, 120),
      JSON.stringify({ source: handoff.source, '01_nguon_that': handoff['01_nguon_that'], evgHandoffId: handoffId }),
      timestamp,
      timestamp
    ),
    env.AUTH_DB.prepare(
      `INSERT INTO workflow_drafts
        (id, project_id, draft_type, title, payload_json, revision, status, parent_draft_id, winner_id, validation_status, authoring_trust, source_snapshot_id, stale, created_at, updated_at)
       VALUES (?, ?, 'strategy', ?, ?, 1, 'draft', NULL, NULL, 'not_applicable', 'unverified_external', NULL, 0, ?, ?)`
    ).bind(
      draftStrategyId,
      projectId,
      `EVG 02-03 · Motivator & Hooks · ${sku}`.slice(0, 120),
      JSON.stringify({ '02_motivator': handoff['02_motivator'], '03_creative_hooks': handoff['03_creative_hooks'], evgHandoffId: handoffId }),
      timestamp,
      timestamp
    ),
    env.AUTH_DB.prepare(
      `INSERT INTO workflow_drafts
        (id, project_id, draft_type, title, payload_json, revision, status, parent_draft_id, winner_id, validation_status, authoring_trust, source_snapshot_id, stale, created_at, updated_at)
       VALUES (?, ?, 'brief', ?, ?, 1, 'draft', NULL, NULL, 'not_applicable', 'unverified_external', NULL, 0, ?, ?)`
    ).bind(
      draftVideoId,
      projectId,
      `EVG 04 · Video plan 45-60s · ${sku}`.slice(0, 120),
      JSON.stringify({ '04_video_plan': handoff['04_video_plan'], evgHandoffId: handoffId }),
      timestamp,
      timestamp
    )
  );

  if (typeof env.AUTH_DB.batch === 'function') {
    await env.AUTH_DB.batch(statements);
  } else {
    for (const statement of statements) await statement.run();
  }

  return json({
    ok: true,
    id: handoffId,
    projectId,
    sku,
    duplicate: false,
    workflowUrl: `/workflow?projectId=${encodeURIComponent(projectId)}`,
    gates: gateReport
  }, 201);
}

async function listHandoffs(url, env) {
  if (!env.AUTH_DB) return json({ error: 'database_not_configured' }, 503);
  const projectId = url.searchParams.get('projectId')?.trim() || '';
  const sku = url.searchParams.get('sku')?.trim() || '';
  if (!projectId && !sku) return json({ error: 'project_or_sku_required' }, 400);

  const stmt = projectId
    ? env.AUTH_DB.prepare('SELECT * FROM evg_handoffs WHERE project_id = ? ORDER BY created_at DESC LIMIT 20').bind(projectId)
    : env.AUTH_DB.prepare('SELECT * FROM evg_handoffs WHERE sku = ? ORDER BY created_at DESC LIMIT 20').bind(sku);
  const result = await stmt.all();
  const rows = result.results ?? result;
  return json({ handoffs: rows.map(handoffDto) });
}

async function getHandoffById(handoffId, env) {
  if (!env.AUTH_DB) return json({ error: 'database_not_configured' }, 503);
  const row = await env.AUTH_DB.prepare('SELECT * FROM evg_handoffs WHERE id = ?').bind(handoffId).first();
  if (!row) return json({ error: 'handoff_not_found' }, 404);
  return json({ handoff: handoffDto(row) });
}

async function getOrUpdateReview(request, handoffId, env) {
  if (!env.AUTH_DB) return json({ error: 'database_not_configured' }, 503);
  const row = await env.AUTH_DB.prepare('SELECT * FROM evg_handoffs WHERE id = ?').bind(handoffId).first();
  if (!row) return json({ error: 'handoff_not_found' }, 404);
  const handoff = parseJson(row.payload_json, {});

  if (request.method === 'GET') {
    const saved = row.review_json ? parseJson(row.review_json, null) : null;
    const review = saved || buildReverseEvgReview(handoff, { handoff_id: row.id });
    return json({ handoffId: row.id, projectId: row.project_id, sku: row.sku, saved: Boolean(saved), review });
  }

  const parsed = await readBoundedJson(request);
  if (parsed.error) return parsed.error;
  const input = parsed.value;
  const hooks = new Set((handoff['03_creative_hooks']?.hooks || []).map((item) => item.id));
  if (Array.isArray(input.approved_hook_ids)) {
    const unknown = input.approved_hook_ids.filter((id) => !hooks.has(String(id).trim()));
    if (unknown.length > 0) {
      return json({ error: 'unknown_hook_id', message: `Hook ID không có trong handoff: ${unknown[0]}` }, 400);
    }
  }

  const review = buildReverseEvgReview(handoff, { ...input, handoff_id: row.id });
  const timestamp = nowSeconds();
  await env.AUTH_DB.prepare('UPDATE evg_handoffs SET review_json = ?, updated_at = ? WHERE id = ?')
    .bind(JSON.stringify(review), timestamp, row.id)
    .run();
  return json({ ok: true, handoffId: row.id, projectId: row.project_id, sku: row.sku, review });
}

export async function handleEvgHandoff(request, env, authMode) {
  const url = new URL(request.url);
  const pathname = url.pathname;

  if (pathname === '/api/integrations/evg/handoff') {
    if (request.method === 'POST') return ingestHandoff(request, env, authMode);
    if (request.method === 'GET') return listHandoffs(url, env);
    return json({ error: 'method_not_allowed' }, 405);
  }

  const reviewMatch = pathname.match(/^\/api\/integrations\/evg\/handoff\/([a-zA-Z0-9._:-]+)\/review$/u);
  if (reviewMatch) {
    if (!['GET', 'POST'].includes(request.method)) return json({ error: 'method_not_allowed' }, 405);
    return getOrUpdateReview(request, reviewMatch[1], env);
  }

  const itemMatch = pathname.match(/^\/api\/integrations\/evg\/handoff\/([a-zA-Z0-9._:-]+)$/u);
  if (itemMatch) {
    if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);
    return getHandoffById(itemMatch[1], env);
  }

  return json({ error: 'not_found' }, 404);
}
