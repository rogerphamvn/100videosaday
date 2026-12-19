const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'private, no-store, max-age=0'
};

const MAX_BODY_BYTES = 262_144;
const ONLINE_TTL_SECONDS = 600;
const VALID_AGENTS = new Set(['antigravity', 'codex', 'claude']);
const VALID_TASK_TYPES = new Set(['opus_script', 'image_gpt25', 'image_banana3', 'video_flow', 'video_auto_edit', 'custom']);
const VALID_JOB_STATUSES = new Set(['queued', 'claimed', 'complete', 'failed', 'cancelled']);

export const CANONICAL_AGENT_PROFILES = Object.freeze([
  {
    agentId: 'antigravity',
    displayName: 'Antigravity',
    quotaProfile: {
      summary: 'Flow Video · Google Nano Banana 3 · Gemini',
      quotas: ['Flow Video', 'Google Nano Banana 3', 'Gemini'],
      defaultTaskType: 'image_banana3',
      defaultModelHint: 'google/nano-banana-3',
      presets: [
        { taskType: 'image_banana3', modelHint: 'google/nano-banana-3', label: 'Google Nano Banana 3' },
        { taskType: 'video_flow', modelHint: 'google/flow-video', label: 'Google Flow Video' }
      ]
    }
  },
  {
    agentId: 'codex',
    displayName: 'Codex',
    quotaProfile: {
      summary: 'GPT Image 2.5 Flare · GPT-6.1',
      quotas: ['GPT Image 2.5 Flare', 'GPT-6.1'],
      defaultTaskType: 'image_gpt25',
      defaultModelHint: 'openai/gpt-image-2.5-flare',
      presets: [
        { taskType: 'image_gpt25', modelHint: 'openai/gpt-image-2.5-flare', label: 'GPT Image 2.5 Flare' },
        { taskType: 'custom', modelHint: 'openai/gpt-6.1', label: 'GPT-6.1' }
      ]
    }
  },
  {
    agentId: 'claude',
    displayName: 'Claude Code',
    quotaProfile: {
      summary: 'Claude Opus 5.5 Strategy · Scripts & MEGA JSON',
      quotas: ['Claude Opus 5.5 Strategy', 'Scripts & MEGA JSON'],
      defaultTaskType: 'opus_script',
      defaultModelHint: 'anthropic/claude-opus-5.5',
      presets: [
        { taskType: 'opus_script', modelHint: 'anthropic/claude-opus-5.5', label: 'Claude Opus 5.5' }
      ]
    }
  }
]);

const PROFILE_BY_ID = new Map(CANONICAL_AGENT_PROFILES.map((item) => [item.agentId, item]));

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: JSON_HEADERS });
}

function nowSeconds() {
  return Math.floor(Date.now() / 1000);
}

function parseJson(value, fallback = null) {
  if (typeof value !== 'string' || !value.trim()) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function cleanString(value, maxLen = 200) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeAssetUrl(raw) {
  const value = cleanString(raw, 2048);
  if (!value) return null;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
  } catch {
    return null;
  }
  return null;
}

async function readBoundedJson(request, { maxBytes = MAX_BODY_BYTES, allowEmpty = false } = {}) {
  const contentLength = request.headers.get('Content-Length');
  if (allowEmpty && (!request.body || contentLength === '0')) {
    return { value: {} };
  }
  const contentType = request.headers.get('Content-Type') || '';
  if (contentType.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    if (allowEmpty && !contentType) return { value: {} };
    return { error: json({ error: 'content_type_required' }, 415) };
  }
  const declared = Number(contentLength || 0);
  if (Number.isFinite(declared) && declared > maxBytes) {
    return { error: json({ error: 'request_too_large' }, 413) };
  }
  if (!request.body) return allowEmpty ? { value: {} } : { error: json({ error: 'invalid_json' }, 400) };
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
  if (total === 0 && allowEmpty) return { value: {} };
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

function agentDto(canonical, row, now) {
  const lastSeenAt = row?.last_seen_at !== null && row?.last_seen_at !== undefined
    ? Number(row.last_seen_at)
    : null;
  const online = Boolean(
    lastSeenAt !== null &&
    Number.isFinite(lastSeenAt) &&
    (now - lastSeenAt) <= ONLINE_TTL_SECONDS &&
    row?.status === 'online'
  );
  return {
    agentId: canonical.agentId,
    displayName: canonical.displayName,
    quotaProfile: canonical.quotaProfile,
    status: online ? 'online' : 'offline',
    online,
    statusLabel: online ? 'Online' : 'Chưa kết nối',
    clientInfo: row?.client_info_json ? parseJson(row.client_info_json, null) : null,
    lastSeenAt,
    updatedAt: row?.updated_at !== null && row?.updated_at !== undefined ? Number(row.updated_at) : null
  };
}

function jobDto(row) {
  if (!row) return null;
  return {
    id: row.id,
    projectId: row.project_id,
    agentId: row.agent_id,
    taskType: row.task_type,
    modelHint: row.model_hint,
    promptText: row.prompt_text,
    payload: row.payload_json ? parseJson(row.payload_json, null) : null,
    status: row.status,
    result: row.result_json ? parseJson(row.result_json, null) : null,
    errorMessage: row.error_message || null,
    claimedBy: row.claimed_by || null,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at)
  };
}

async function listJobs(db, url) {
  const conditions = [];
  const bindings = [];
  const projectId = cleanString(url.searchParams.get('projectId') || url.searchParams.get('project_id'), 100);
  const agentId = cleanString(url.searchParams.get('agentId') || url.searchParams.get('agent_id'), 32).toLowerCase();
  const status = cleanString(url.searchParams.get('status'), 32).toLowerCase();
  const limitRaw = Number(url.searchParams.get('limit') || 30);
  const limit = Number.isFinite(limitRaw) ? Math.min(100, Math.max(1, Math.trunc(limitRaw))) : 30;

  if (projectId) {
    conditions.push('project_id = ?');
    bindings.push(projectId);
  }
  if (agentId && VALID_AGENTS.has(agentId)) {
    conditions.push('agent_id = ?');
    bindings.push(agentId);
  }
  if (status && VALID_JOB_STATUSES.has(status)) {
    conditions.push('status = ?');
    bindings.push(status);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT id, project_id, agent_id, task_type, model_hint, prompt_text, payload_json,
           status, result_json, error_message, claimed_by, created_at, updated_at
    FROM coding_agent_jobs
    ${where}
    ORDER BY created_at DESC, rowid DESC
    LIMIT ?
  `;
  const result = await db.prepare(sql).bind(...bindings, limit).all();
  return (result?.results || []).map(jobDto);
}

async function listAgents(db, now) {
  const result = await db.prepare(
    'SELECT agent_id, display_name, quota_profile_json, status, client_info_json, last_seen_at, updated_at FROM coding_agent_nodes'
  ).all();
  const byId = new Map((result?.results || []).map((row) => [row.agent_id, row]));
  return CANONICAL_AGENT_PROFILES.map((canonical) => agentDto(canonical, byId.get(canonical.agentId), now));
}

export async function handleAgentBridge(request, env, authMode = 'session_ui', pathname = '') {
  if (!env.AUTH_DB) return json({ error: 'storage_unavailable' }, 503);
  const url = new URL(request.url);
  const path = pathname || url.pathname;
  const now = nowSeconds();

  if (path === '/api/integrations/agent-bridge/status') {
    if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);
    try {
      const [agents, jobs] = await Promise.all([listAgents(env.AUTH_DB, now), listJobs(env.AUTH_DB, url)]);
      return json({
        ok: true,
        onlineWindowSeconds: ONLINE_TTL_SECONDS,
        serverTime: now,
        agents,
        jobs
      });
    } catch {
      return json({ error: 'agent_bridge_unavailable', message: 'Chưa khởi tạo bảng D1 agent_bridge (0014_agent_bridge.sql).' }, 503);
    }
  }

  if (path === '/api/integrations/agent-bridge/heartbeat') {
    if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
    const parsed = await readBoundedJson(request);
    if (parsed.error) return parsed.error;
    const body = parsed.value;
    const agentId = cleanString(body.agentId || body.agent_id, 32).toLowerCase();
    if (!VALID_AGENTS.has(agentId)) {
      return json({ error: 'invalid_agent_id', message: 'agentId phải là antigravity, codex hoặc claude.' }, 400);
    }
    const canonical = PROFILE_BY_ID.get(agentId);
    const capabilities = Array.isArray(body.capabilities)
      ? body.capabilities.map((item) => cleanString(String(item), 80)).filter(Boolean).slice(0, 24)
      : (body.capabilities && typeof body.capabilities === 'object' ? body.capabilities : null);
    const clientInfo = {
      authMode,
      clientVersion: cleanString(body.clientVersion || body.client_version, 64) || null,
      hostname: cleanString(body.hostname, 80) || null,
      capabilities
    };
    const quotaJson = JSON.stringify(canonical.quotaProfile);
    const clientInfoJson = JSON.stringify(clientInfo);

    await env.AUTH_DB.prepare(
      `INSERT INTO coding_agent_nodes
        (agent_id, display_name, quota_profile_json, status, client_info_json, last_seen_at, updated_at)
       VALUES (?, ?, ?, 'online', ?, ?, ?)
       ON CONFLICT(agent_id) DO UPDATE SET
         display_name = excluded.display_name,
         quota_profile_json = excluded.quota_profile_json,
         status = 'online',
         client_info_json = excluded.client_info_json,
         last_seen_at = excluded.last_seen_at,
         updated_at = excluded.updated_at`
    ).bind(agentId, canonical.displayName, quotaJson, clientInfoJson, now, now).run();

    const row = await env.AUTH_DB.prepare(
      'SELECT agent_id, display_name, quota_profile_json, status, client_info_json, last_seen_at, updated_at FROM coding_agent_nodes WHERE agent_id = ?'
    ).bind(agentId).first();

    return json({ ok: true, authMode, agent: agentDto(canonical, row, now) });
  }

  if (path === '/api/integrations/agent-bridge/jobs') {
    if (request.method === 'GET') {
      const jobs = await listJobs(env.AUTH_DB, url);
      return json({ ok: true, jobs });
    }
    if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);

    const parsed = await readBoundedJson(request);
    if (parsed.error) return parsed.error;
    const body = parsed.value;

    const projectId = cleanString(body.projectId || body.project_id, 100);
    if (!projectId) {
      return json({ error: 'project_required', message: 'Cần chọn projectId trước khi đẩy job.' }, 400);
    }
    const agentId = cleanString(body.agentId || body.agent_id, 32).toLowerCase();
    if (!VALID_AGENTS.has(agentId)) {
      return json({ error: 'invalid_agent_id', message: 'agentId phải là antigravity, codex hoặc claude.' }, 400);
    }
    const canonical = PROFILE_BY_ID.get(agentId);
    const rawTaskType = cleanString(body.taskType || body.task_type, 32).toLowerCase();
    const taskType = rawTaskType || canonical.quotaProfile.defaultTaskType;
    if (!VALID_TASK_TYPES.has(taskType)) {
      return json({ error: 'invalid_task_type', message: 'taskType không hợp lệ.' }, 400);
    }
    const modelHint = cleanString(body.modelHint || body.model_hint, 120) || canonical.quotaProfile.defaultModelHint;
    const promptText = cleanString(body.promptText || body.prompt_text, 20000);
    if (!promptText) {
      return json({ error: 'prompt_required', message: 'Cần nhập nội dung brief/prompt cho coding agent.' }, 400);
    }

    let payloadJson = null;
    if (body.payload !== undefined && body.payload !== null) {
      const serialized = JSON.stringify(body.payload);
      if (serialized.length > 65_536) {
        return json({ error: 'payload_too_large', message: 'payload vượt quá 64 KiB.' }, 413);
      }
      payloadJson = serialized;
    }

    const id = `agjob_${crypto.randomUUID()}`;
    await env.AUTH_DB.prepare(
      `INSERT INTO coding_agent_jobs
        (id, project_id, agent_id, task_type, model_hint, prompt_text, payload_json, status, result_json, error_message, claimed_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'queued', NULL, NULL, NULL, ?, ?)`
    ).bind(id, projectId, agentId, taskType, modelHint, promptText, payloadJson, now, now).run();

    const row = await env.AUTH_DB.prepare(
      `SELECT id, project_id, agent_id, task_type, model_hint, prompt_text, payload_json,
              status, result_json, error_message, claimed_by, created_at, updated_at
       FROM coding_agent_jobs WHERE id = ?`
    ).bind(id).first();

    return json({ ok: true, job: jobDto(row) }, 201);
  }

  const jobActionMatch = path.match(/^\/api\/integrations\/agent-bridge\/jobs\/([A-Za-z0-9_-]{4,80})\/(claim|complete|cancel)$/u);
  if (jobActionMatch) {
    if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
    const [, jobId, action] = jobActionMatch;

    if (action === 'claim') {
      const parsed = await readBoundedJson(request, { allowEmpty: true });
      if (parsed.error) return parsed.error;
      const body = parsed.value;
      const agentId = cleanString(body.agentId || body.agent_id, 32).toLowerCase();
      if (agentId && !VALID_AGENTS.has(agentId)) {
        return json({ error: 'invalid_agent_id', message: 'agentId phải là antigravity, codex hoặc claude.' }, 400);
      }
      const claimedBy = cleanString(body.claimedBy || body.claimed_by, 80) || agentId || authMode;
      const sql = agentId
        ? `UPDATE coding_agent_jobs SET status = 'claimed', claimed_by = ?, updated_at = ? WHERE id = ? AND status = 'queued' AND agent_id = ?`
        : `UPDATE coding_agent_jobs SET status = 'claimed', claimed_by = ?, updated_at = ? WHERE id = ? AND status = 'queued'`;
      const stmt = agentId
        ? env.AUTH_DB.prepare(sql).bind(claimedBy, now, jobId, agentId)
        : env.AUTH_DB.prepare(sql).bind(claimedBy, now, jobId);
      const res = await stmt.run();
      if (Number(res?.meta?.changes || 0) !== 1) {
        const existing = await env.AUTH_DB.prepare(
          'SELECT id, agent_id, status FROM coding_agent_jobs WHERE id = ?'
        ).bind(jobId).first();
        if (!existing) return json({ error: 'job_not_found' }, 404);
        if (agentId && existing.agent_id !== agentId) {
          return json({ error: 'agent_mismatch', message: `Job thuộc về ${existing.agent_id}, không phải ${agentId}.` }, 409);
        }
        return json({ error: 'job_not_claimable', status: existing.status }, 409);
      }
      const updated = await env.AUTH_DB.prepare(
        `SELECT id, project_id, agent_id, task_type, model_hint, prompt_text, payload_json,
                status, result_json, error_message, claimed_by, created_at, updated_at
         FROM coding_agent_jobs WHERE id = ?`
      ).bind(jobId).first();
      return json({ ok: true, job: jobDto(updated) });
    }

    if (action === 'complete') {
      const parsed = await readBoundedJson(request);
      if (parsed.error) return parsed.error;
      const body = parsed.value;
      const targetStatus = cleanString(body.status, 16).toLowerCase() || 'complete';
      if (targetStatus !== 'complete' && targetStatus !== 'failed') {
        return json({ error: 'invalid_status', message: 'status chỉ nhận complete hoặc failed.' }, 400);
      }
      const agentId = cleanString(body.agentId || body.agent_id, 32).toLowerCase();
      if (agentId && !VALID_AGENTS.has(agentId)) {
        return json({ error: 'invalid_agent_id', message: 'agentId phải là antigravity, codex hoặc claude.' }, 400);
      }
      const existing = await env.AUTH_DB.prepare(
        'SELECT id, agent_id, status FROM coding_agent_jobs WHERE id = ?'
      ).bind(jobId).first();
      if (!existing) return json({ error: 'job_not_found' }, 404);
      if (agentId && existing.agent_id !== agentId) {
        return json({ error: 'agent_mismatch', message: `Job thuộc về ${existing.agent_id}, không phải ${agentId}.` }, 409);
      }
      if (!['queued', 'claimed'].includes(existing.status)) {
        return json({ error: 'job_already_finalized', status: existing.status }, 409);
      }

      const rawOutput = body.resultJson !== undefined ? body.resultJson : body.result;
      let normalizedOutput = null;
      if (typeof rawOutput === 'string') {
        normalizedOutput = parseJson(rawOutput, { text: rawOutput });
      } else if (rawOutput !== undefined) {
        normalizedOutput = rawOutput;
      }
      const assetUrl = sanitizeAssetUrl(body.assetUrl || body.asset_url);
      const errorMessage = targetStatus === 'failed'
        ? (cleanString(body.errorMessage || body.error_message, 1000) || 'agent_reported_failure')
        : null;

      const wrappedResult = {
        origin: 'local_agent_mcp',
        authMode,
        agentId: existing.agent_id,
        submittedAt: now,
        assetUrl,
        output: normalizedOutput
      };
      const serializedResult = JSON.stringify(wrappedResult);
      if (serializedResult.length > 200_000) {
        return json({ error: 'result_too_large', message: 'Kết quả vượt quá giới hạn 200 KB.' }, 413);
      }

      const sql = agentId
        ? `UPDATE coding_agent_jobs
           SET status = ?, result_json = ?, error_message = ?, updated_at = ?
           WHERE id = ? AND status IN ('queued', 'claimed') AND agent_id = ?`
        : `UPDATE coding_agent_jobs
           SET status = ?, result_json = ?, error_message = ?, updated_at = ?
           WHERE id = ? AND status IN ('queued', 'claimed')`;
      const stmt = agentId
        ? env.AUTH_DB.prepare(sql).bind(targetStatus, serializedResult, errorMessage, now, jobId, agentId)
        : env.AUTH_DB.prepare(sql).bind(targetStatus, serializedResult, errorMessage, now, jobId);
      const res = await stmt.run();
      if (Number(res?.meta?.changes || 0) !== 1) {
        return json({ error: 'job_already_finalized' }, 409);
      }

      const updated = await env.AUTH_DB.prepare(
        `SELECT id, project_id, agent_id, task_type, model_hint, prompt_text, payload_json,
                status, result_json, error_message, claimed_by, created_at, updated_at
         FROM coding_agent_jobs WHERE id = ?`
      ).bind(jobId).first();
      return json({ ok: true, job: jobDto(updated) });
    }

    if (action === 'cancel') {
      const res = await env.AUTH_DB.prepare(
        `UPDATE coding_agent_jobs SET status = 'cancelled', updated_at = ? WHERE id = ? AND status = 'queued'`
      ).bind(now, jobId).run();
      if (Number(res?.meta?.changes || 0) !== 1) {
        const existing = await env.AUTH_DB.prepare(
          'SELECT id, status FROM coding_agent_jobs WHERE id = ?'
        ).bind(jobId).first();
        if (!existing) return json({ error: 'job_not_found' }, 404);
        return json({ error: 'job_not_cancellable', status: existing.status }, 409);
      }
      const updated = await env.AUTH_DB.prepare(
        `SELECT id, project_id, agent_id, task_type, model_hint, prompt_text, payload_json,
                status, result_json, error_message, claimed_by, created_at, updated_at
         FROM coding_agent_jobs WHERE id = ?`
      ).bind(jobId).first();
      return json({ ok: true, job: jobDto(updated) });
    }
  }

  return json({ error: 'not_found' }, 404);
}
