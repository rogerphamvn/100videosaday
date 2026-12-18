import { mediaRuntimeInternals } from './media-runtime.mjs';
import { autoSaveCompletedJob } from './golden-prompt-api.mjs';
import { runVisionQaGate } from './vision-qa-gate.mjs';
import { withProviderCredentials } from './provider-credentials.mjs';
import { autoSelectVideoTemplate } from '../integrations/video-templates.mjs';

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'private, no-store, max-age=0'
};
const encoder = new TextEncoder();
const MAX_BODY = 65_536;

const json = (payload, status = 200) => new Response(JSON.stringify(payload), { status, headers: JSON_HEADERS });
const now = () => Math.floor(Date.now() / 1000);
const safeParse = (raw, fb = null) => { try { return JSON.parse(raw); } catch { return fb; } };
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

async function readJsonBody(request) {
  const ct = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (ct !== 'application/json') {
    const err = new Error('Content-Type application/json is required.');
    err.code = 'content_type_required';
    err.status = 415;
    throw err;
  }
  const text = await request.text();
  if (encoder.encode(text).byteLength > MAX_BODY) {
    const err = new Error('Request payload too large.');
    err.code = 'request_too_large';
    err.status = 413;
    throw err;
  }
  const parsed = safeParse(text, null);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    const err = new Error('Request body must be a JSON object.');
    err.code = 'invalid_json';
    err.status = 400;
    throw err;
  }
  return parsed;
}

async function ensureCloudPipelineTable(env) {
  if (!env?.AUTH_DB) {
    const err = new Error('Database is not configured.');
    err.code = 'database_not_configured';
    err.status = 503;
    throw err;
  }
  await env.AUTH_DB.prepare(`CREATE TABLE IF NOT EXISTS cloud_pipeline_runs (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    concept_id TEXT NOT NULL DEFAULT 'C01',
    status TEXT NOT NULL DEFAULT 'queued',
    image_provider TEXT NOT NULL DEFAULT 'apimart',
    image_model_id TEXT NOT NULL DEFAULT 'gpt-image-2.5-flare',
    image_resolution TEXT NOT NULL DEFAULT '1k',
    image_job_id TEXT,
    image_asset_url TEXT,
    image_usd REAL,
    video_provider TEXT NOT NULL DEFAULT 'apimart',
    video_model_id TEXT NOT NULL DEFAULT 'gemini-omni-1.2-flash',
    video_resolution TEXT NOT NULL DEFAULT '720p',
    video_duration_s INTEGER NOT NULL DEFAULT 15,
    video_job_id TEXT,
    video_asset_url TEXT,
    video_usd REAL,
    golden_image_id TEXT,
    golden_video_id TEXT,
    template_id TEXT,
    template_title TEXT,
    reference_slots_json TEXT NOT NULL DEFAULT '[]',
    log_json TEXT NOT NULL DEFAULT '[]',
    error_message TEXT,
    origin TEXT NOT NULL DEFAULT 'session_ui',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`).run();
}

function withRuntimeResolver(env) {
  return {
    ...env,
    resolveMediaCredentials: (provider) => withProviderCredentials(env, [provider])
  };
}

function rowToDto(row) {
  if (!row) return null;
  const totalUsd = Number(((Number(row.image_usd || 0)) + (Number(row.video_usd || 0))).toFixed(5));
  return {
    id: row.id,
    projectId: row.project_id,
    conceptId: row.concept_id,
    status: row.status,
    image: {
      provider: row.image_provider,
      modelId: row.image_model_id,
      resolution: row.image_resolution,
      jobId: row.image_job_id || null,
      assetUrl: row.image_asset_url || null,
      usd: row.image_usd == null ? null : Number(row.image_usd),
      goldenPromptId: row.golden_image_id || null
    },
    video: {
      provider: row.video_provider,
      modelId: row.video_model_id,
      resolution: row.video_resolution,
      durationS: Number(row.video_duration_s || 15),
      jobId: row.video_job_id || null,
      assetUrl: row.video_asset_url || null,
      usd: row.video_usd == null ? null : Number(row.video_usd),
      goldenPromptId: row.golden_video_id || null
    },
    template: row.template_id ? { id: row.template_id, title: row.template_title || '' } : null,
    imageQa: safeParse(row.image_qa_json, null),
    qaStatus: row.qa_status || 'pending',
    referenceSlots: safeParse(row.reference_slots_json, []),
    logs: safeParse(row.log_json, []),
    errorMessage: row.error_message || null,
    totalUsd,
    origin: row.origin,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at)
  };
}

function appendLog(row, msg) {
  const logs = safeParse(row.log_json, []) || [];
  logs.push({ ts: now(), msg: String(msg).slice(0, 260) });
  return JSON.stringify(logs.slice(-24));
}

async function advanceOneRun(baseEnv, runRow) {
  const env = withRuntimeResolver(baseEnv);
  const t = now();
  const refSlots = safeParse(runRow.reference_slots_json, []);

  try {
    if (runRow.status === 'queued' || runRow.status === 'submitting_image') {
      await env.AUTH_DB.prepare("UPDATE cloud_pipeline_runs SET status='submitting_image', updated_at=? WHERE id=?").bind(t, runRow.id).run();
      const subRes = await mediaRuntimeInternals.mcpSubmitMedia({
        projectId: runRow.project_id,
        provider: runRow.image_provider,
        mediaType: 'image',
        modelId: runRow.image_model_id,
        conceptId: runRow.concept_id,
        referenceSlots: refSlots.length ? refSlots : undefined,
        parameters: { aspectRatio: '9:16', resolution: runRow.image_resolution || '1k' },
        idempotencyKey: `cpipe-${runRow.id}-img`,
        authoredVia: 'cloud_provider_direct'
      }, env);
      const payload = await subRes.json();
      const job = payload?.job;
      if (!job?.id) throw new Error(payload?.message || payload?.error || 'Image submit did not return job ID.');
      const nextStatus = job.status === 'complete' ? 'submitting_video_720p' : 'polling_image';
      const imgUrl = job.status === 'complete' ? `/api/media/assets/${encodeURIComponent(job.id)}/0` : null;
      const imgUsd = job.actualUsd ?? null;
      let goldImgId = null;
      if (job.status === 'complete') {
        const saved = await autoSaveCompletedJob(env, job.id, { conceptId: runRow.concept_id, resolution: runRow.image_resolution }, 'cloud_cron');
        goldImgId = saved?.id || null;
      }
      const logs = appendLog(runRow, `GĐ Ảnh (${runRow.image_provider}:${runRow.image_model_id} ${runRow.image_resolution}): gửi job ${job.id} (${job.status})`);
      await env.AUTH_DB.prepare(`UPDATE cloud_pipeline_runs
        SET status=?, image_job_id=?, image_asset_url=COALESCE(?, image_asset_url), image_usd=COALESCE(?, image_usd),
            golden_image_id=COALESCE(?, golden_image_id), log_json=?, updated_at=?
        WHERE id=?`)
        .bind(nextStatus, job.id, imgUrl, imgUsd, goldImgId, logs, now(), runRow.id).run();
      return await env.AUTH_DB.prepare('SELECT * FROM cloud_pipeline_runs WHERE id=?').bind(runRow.id).first();
    }

    if (runRow.status === 'polling_image') {
      if (!runRow.image_job_id) throw new Error('Missing image_job_id while polling_image.');
      const pollRes = await mediaRuntimeInternals.pollJob(env, runRow.image_job_id);
      const job = (await pollRes.json())?.job;
      if (!job) return runRow;
      if (job.status === 'complete') {
        const imgUrl = `/api/media/assets/${encodeURIComponent(job.id)}/0`;
        // MANDATORY VISION QA GATE BEFORE SAVING TO GOLDEN PROMPT OR SPENDING ON STAGE 2 VIDEO!
        const qa = await runVisionQaGate(env, job.id, runRow.project_id, runRow.concept_id);
        if (!qa.pass) {
          const savedBad = await autoSaveCompletedJob(env, job.id, {
            conceptId: runRow.concept_id,
            resolution: runRow.image_resolution,
            qaVerdict: 'needs_retest',
            lessonsTags: ['vision_qa_rejected', 'anti_pattern_archived', ...(qa.hardFails || [])],
            notes: `Vision QA CHẶN (${qa.score}/100 · ${qa.inspectorModel}): ${(qa.defects || []).join(' | ')}`
          }, 'cloud_cron');
          const reason = `Vision QA CHẶN (${qa.score}/100): ${(qa.hardFails || []).join(', ')} — ${(qa.defects || []).join(' | ')}`.slice(0, 380);
          const logs = appendLog(runRow, `🛑 ${reason} → Đã chặn Video 720p ($0 lãng phí) & lưu anti-pattern ${savedBad?.id || ''}`);
          await env.AUTH_DB.prepare(`UPDATE cloud_pipeline_runs
            SET status='failed', qa_status='rejected', image_qa_json=?, image_asset_url=?, image_usd=?,
                golden_image_id=?, error_message=?, log_json=?, updated_at=?
            WHERE id=?`)
            .bind(JSON.stringify(qa), imgUrl, job.actualUsd ?? null, savedBad?.id || null, reason, logs, now(), runRow.id).run();
          return await env.AUTH_DB.prepare('SELECT * FROM cloud_pipeline_runs WHERE id=?').bind(runRow.id).first();
        }
        const saved = await autoSaveCompletedJob(env, job.id, {
          conceptId: runRow.concept_id,
          resolution: runRow.image_resolution,
          qaVerdict: 'pass',
          lessonsTags: ['vision_qa_passed', 'cloud_cron_autonomous'],
          notes: `Vision QA PASS (${qa.score}/100 · ${qa.inspectorModel}) · Cloud Full-Process (${runRow.id})`
        }, 'cloud_cron');
        const logs = appendLog(runRow, `✅ Ảnh ĐẠT Vision QA (${qa.score}/100 · $${job.actualUsd ?? '?'}) → Lưu Golden Prompt ${saved?.id || 'skip'} → Chuyển sang Video 720p`);
        await env.AUTH_DB.prepare(`UPDATE cloud_pipeline_runs
          SET status='submitting_video_720p', qa_status='passed', image_qa_json=?, image_asset_url=?, image_usd=?, golden_image_id=?, log_json=?, updated_at=?
          WHERE id=?`)
          .bind(JSON.stringify(qa), imgUrl, job.actualUsd ?? null, saved?.id || null, logs, now(), runRow.id).run();
        const fresh = await env.AUTH_DB.prepare('SELECT * FROM cloud_pipeline_runs WHERE id=?').bind(runRow.id).first();
        return await advanceOneRun(baseEnv, fresh);
      }
      if (job.status === 'failed' || job.status === 'held') {
        const reason = job.providerError || job.holdReason || `Image job ${job.status}`;
        const logs = appendLog(runRow, `❌ Ảnh dừng (${job.status}): ${reason}`);
        await env.AUTH_DB.prepare("UPDATE cloud_pipeline_runs SET status='failed', error_message=?, log_json=?, updated_at=? WHERE id=?")
          .bind(String(reason).slice(0, 400), logs, now(), runRow.id).run();
        return await env.AUTH_DB.prepare('SELECT * FROM cloud_pipeline_runs WHERE id=?').bind(runRow.id).first();
      }
      await env.AUTH_DB.prepare('UPDATE cloud_pipeline_runs SET updated_at=? WHERE id=?').bind(now(), runRow.id).run();
      return runRow;
    }

    if (runRow.status === 'submitting_video_720p') {
      const dur = Number(runRow.video_duration_s || 15);
      const subRes = await mediaRuntimeInternals.mcpSubmitMedia({
        projectId: runRow.project_id,
        provider: runRow.video_provider,
        mediaType: 'video',
        modelId: runRow.video_model_id,
        conceptId: runRow.concept_id,
        referenceSlots: refSlots.length ? refSlots : undefined,
        parameters: {
          aspectRatio: '9:16',
          duration: dur,
          segmentSeconds: dur,
          totalDuration: 15,
          resolution: runRow.video_resolution || '720p',
          generateAudio: /minimax-h3/i.test(runRow.video_model_id)
        },
        idempotencyKey: `cpipe-${runRow.id}-vid720`,
        authoredVia: 'cloud_provider_direct'
      }, env);
      const payload = await subRes.json();
      const job = payload?.job;
      if (!job?.id) throw new Error(payload?.message || payload?.error || 'Video submit did not return job ID.');
      const logs = appendLog(runRow, `GĐ Video ${runRow.video_resolution} (${runRow.video_provider}:${runRow.video_model_id} ${dur}s): gửi job ${job.id} (${job.status})`);
      await env.AUTH_DB.prepare(`UPDATE cloud_pipeline_runs
        SET status='polling_video_720p', video_job_id=?, log_json=?, updated_at=?
        WHERE id=?`)
        .bind(job.id, logs, now(), runRow.id).run();
      return await env.AUTH_DB.prepare('SELECT * FROM cloud_pipeline_runs WHERE id=?').bind(runRow.id).first();
    }

    if (runRow.status === 'polling_video_720p') {
      if (!runRow.video_job_id) throw new Error('Missing video_job_id while polling_video_720p.');
      const pollRes = await mediaRuntimeInternals.pollJob(env, runRow.video_job_id);
      const job = (await pollRes.json())?.job;
      if (!job) return runRow;
      if (job.status === 'complete') {
        const vidUrl = `/api/media/assets/${encodeURIComponent(job.id)}/0`;
        const stageTier = /^2k|4k$/i.test(String(runRow.video_resolution || '')) ? '2k_promoted' : '720p_verified';
        const saved = await autoSaveCompletedJob(env, job.id, {
          conceptId: runRow.concept_id,
          resolution: runRow.video_resolution,
          stageTier,
          notes: `Auto-saved bởi Cloud Full-Process (${runRow.id}) · ${runRow.video_provider}:${runRow.video_model_id} ${runRow.video_resolution}`
        }, 'cloud_cron');
        const packRow = await env.AUTH_DB.prepare('SELECT pack_json FROM ahmc_concept_packs WHERE project_id=? ORDER BY created_at DESC, rowid DESC LIMIT 1')
          .bind(runRow.project_id).first().catch(() => null);
        const pack = safeParse(packRow?.pack_json, {}) || {};
        const variant = (pack.variants || []).find((v) => v?.id === runRow.concept_id) || {};
        const pick = autoSelectVideoTemplate({
          title: variant.title || variant.subtitle || runRow.concept_id,
          hook_text: variant.hook_text || '',
          angleId: variant.radar_angle_id || '',
          target_duration_s: Number(runRow.video_duration_s || 15)
        });
        const logs = appendLog(runRow, `🎉 Video ${runRow.video_resolution} hoàn tất ($${job.actualUsd ?? '?'}) → Golden Prompt ${saved?.id || 'skip'} → Auto-chọn mẫu ${pick.selected.title}`);
        await env.AUTH_DB.prepare(`UPDATE cloud_pipeline_runs
          SET status='complete', video_asset_url=?, video_usd=?, golden_video_id=?,
              template_id=?, template_title=?, log_json=?, updated_at=?
          WHERE id=?`)
          .bind(vidUrl, job.actualUsd ?? null, saved?.id || null, pick.selected.id, pick.selected.title, logs, now(), runRow.id).run();
        return await env.AUTH_DB.prepare('SELECT * FROM cloud_pipeline_runs WHERE id=?').bind(runRow.id).first();
      }
      if (job.status === 'failed' || job.status === 'held') {
        const reason = job.providerError || job.holdReason || `Video job ${job.status}`;
        const logs = appendLog(runRow, `❌ Video dừng (${job.status}): ${reason}`);
        await env.AUTH_DB.prepare("UPDATE cloud_pipeline_runs SET status='failed', error_message=?, log_json=?, updated_at=? WHERE id=?")
          .bind(String(reason).slice(0, 400), logs, now(), runRow.id).run();
        return await env.AUTH_DB.prepare('SELECT * FROM cloud_pipeline_runs WHERE id=?').bind(runRow.id).first();
      }
      await env.AUTH_DB.prepare('UPDATE cloud_pipeline_runs SET updated_at=? WHERE id=?').bind(now(), runRow.id).run();
      return runRow;
    }

    return runRow;
  } catch (err) {
    const msg = String(err?.message || err || 'cloud_pipeline_step_failed').slice(0, 400);
    const logs = appendLog(runRow, `❌ Lỗi bước ${runRow.status}: ${msg}`);
    await env.AUTH_DB.prepare("UPDATE cloud_pipeline_runs SET status='failed', error_message=?, log_json=?, updated_at=? WHERE id=?")
      .bind(msg, logs, now(), runRow.id).run();
    return await env.AUTH_DB.prepare('SELECT * FROM cloud_pipeline_runs WHERE id=?').bind(runRow.id).first();
  }
}

export async function advanceCloudPipelines(baseEnv) {
  if (!baseEnv?.AUTH_DB) return { advanced: 0, polledStandalone: 0 };
  try {
    await ensureCloudPipelineTable(baseEnv);
    const activeRuns = await allRows(baseEnv.AUTH_DB.prepare(
      "SELECT * FROM cloud_pipeline_runs WHERE status IN ('queued','submitting_image','polling_image','submitting_video_720p','polling_video_720p') ORDER BY updated_at ASC LIMIT 2"
    ));
    let advanced = 0;
    const trackedJobIds = new Set();
    for (const r of activeRuns) {
      if (r.image_job_id) trackedJobIds.add(r.image_job_id);
      if (r.video_job_id) trackedJobIds.add(r.video_job_id);
      await advanceOneRun(baseEnv, r);
      advanced += 1;
    }

    // Also poll up to 2 standalone in-flight media_runtime_jobs (submitted from iPad/Web Cloud Direct) so closing browser still finishes & saves them!
    const pendingJobs = await allRows(baseEnv.AUTH_DB.prepare(
      "SELECT id FROM media_runtime_jobs WHERE status IN ('submitted','processing') AND provider_job_id IS NOT NULL ORDER BY updated_at ASC LIMIT 4"
    ));
    const env = withRuntimeResolver(baseEnv);
    let polledStandalone = 0;
    for (const pj of pendingJobs) {
      if (trackedJobIds.has(pj.id) || polledStandalone >= 2) continue;
      try {
        const res = await mediaRuntimeInternals.pollJob(env, pj.id);
        const job = (await res.json())?.job;
        if (job?.status === 'complete' && job.mediaType === 'image') {
          const qa = await runVisionQaGate(env, pj.id, job.projectId);
          await autoSaveCompletedJob(env, pj.id, {
            qaVerdict: qa.pass ? 'pass' : 'needs_retest',
            lessonsTags: qa.pass ? ['vision_qa_passed'] : ['vision_qa_rejected', 'anti_pattern_archived', ...(qa.hardFails || [])],
            notes: qa.pass ? `Vision QA PASS (${qa.score}/100)` : `Vision QA REJECTED (${qa.score}/100): ${(qa.defects || []).join(' | ')}`
          }, 'cloud_cron');
        }
        polledStandalone += 1;
      } catch {
        // Retryable poll failure; next 1-minute cron tick will check again without replaying submit.
      }
    }
    return { advanced, polledStandalone };
  } catch {
    return { advanced: 0, polledStandalone: 0 };
  }
}

export async function handleCloudPipeline(request, env, authMode = 'session_ui', pathname = '') {
  try {
    await ensureCloudPipelineTable(env);
    const url = new URL(request.url);
    const path = pathname || url.pathname;
    const isStart = path === '/api/cloud-pipeline/start' || path === '/api/integrations/mcp/cloud-pipeline/start';
    const isStatus = path === '/api/cloud-pipeline/status' || path === '/api/integrations/mcp/cloud-pipeline/status';
    const isTick = path === '/api/cloud-pipeline/tick' || path === '/api/integrations/mcp/cloud-pipeline/tick';

    if (isStatus && request.method === 'GET') {
      const projectId = requiredId(url.searchParams.get('projectId') || url.searchParams.get('project_id'), 'projectId');
      const [runs, scheduler, budget] = await Promise.all([
        allRows(env.AUTH_DB.prepare('SELECT * FROM cloud_pipeline_runs WHERE project_id=? ORDER BY created_at DESC LIMIT 10').bind(projectId)),
        env.AUTH_DB.prepare('SELECT last_tick_at, last_result FROM autopilot_scheduler_state WHERE id=1').first().catch(() => null),
        mediaRuntimeInternals.budgetSnapshot(env, projectId).catch(() => null)
      ]);
      return json({
        ok: true,
        projectId,
        cronAlive: Boolean(scheduler && (now() - Number(scheduler.last_tick_at || 0)) <= 180),
        lastCronTickAt: scheduler?.last_tick_at ? Number(scheduler.last_tick_at) : null,
        budget,
        runs: runs.map(rowToDto)
      });
    }

    if (isStart && request.method === 'POST') {
      const body = await readJsonBody(request);
      if (body.explicitConfirmation !== true) {
        return json({ error: 'confirmation_required', message: 'Cần xác nhận rõ ràng trước khi chạy Full Process trên Cloud.' }, 400);
      }
      const projectId = requiredId(body.projectId || body.project_id, 'projectId');
      const conceptId = String(body.conceptId || body.concept_id || 'C01').trim().slice(0, 40);
      const skipImage = body.skipImage === true;
      const imageProvider = String(body.imageProvider || 'apimart').trim().toLowerCase();
      const imageModelId = String(body.imageModelId || 'gpt-image-2.5-flare').trim();
      const imageResolution = String(body.imageResolution || '1k').trim();
      const videoProvider = String(body.videoProvider || 'apimart').trim().toLowerCase();
      const videoModelId = String(body.videoModelId || 'gemini-omni-1.2-flash').trim();
      const videoResolution = String(body.videoResolution || '720p').trim();
      const videoDurationS = Math.max(4, Math.min(15, Number(body.videoDurationS || 15)));
      const refSlots = Array.isArray(body.referenceSlots) ? body.referenceSlots.map(Number).filter(Number.isInteger) : [];

      const active = await env.AUTH_DB.prepare(
        "SELECT id, status FROM cloud_pipeline_runs WHERE project_id=? AND status IN ('queued','submitting_image','polling_image','submitting_video_720p','polling_video_720p') LIMIT 1"
      ).bind(projectId).first();
      if (active) {
        return json({ error: 'cloud_pipeline_busy', message: `Đang có 1 phiên Cloud (${active.id}) ở trạng thái ${active.status}. Chờ hoàn tất rồi chạy phiên mới.`, activeRunId: active.id }, 409);
      }

      const id = `cpipe_${crypto.randomUUID().slice(0, 12)}`;
      const t = now();
      const initialStatus = skipImage ? 'submitting_video_720p' : 'queued';
      const initialLogs = [{
        ts: t,
        msg: `Khởi chạy Cloud Full-Process cho ${conceptId} (${skipImage ? 'Bỏ qua ảnh → ' : `${imageModelId} ${imageResolution} → `}${videoModelId} ${videoResolution} ${videoDurationS}s → Golden Prompt + Template)`
      }];

      await env.AUTH_DB.prepare(`INSERT INTO cloud_pipeline_runs (
          id, project_id, concept_id, status,
          image_provider, image_model_id, image_resolution,
          video_provider, video_model_id, video_resolution, video_duration_s,
          reference_slots_json, log_json, origin, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(
          id, projectId, conceptId, initialStatus,
          imageProvider, imageModelId, imageResolution,
          videoProvider, videoModelId, videoResolution, videoDurationS,
          JSON.stringify(refSlots), JSON.stringify(initialLogs), authMode, t, t
        ).run();

      const created = await env.AUTH_DB.prepare('SELECT * FROM cloud_pipeline_runs WHERE id=?').bind(id).first();
      const stepped = await advanceOneRun(env, created);
      return json({ ok: true, run: rowToDto(stepped) }, 201);
    }

    if (isTick && request.method === 'POST') {
      const result = await advanceCloudPipelines(env);
      return json({ ok: true, ...result });
    }

    return json({ error: 'cloud_pipeline_route_not_found' }, 404);
  } catch (err) {
    const status = Number.isInteger(err?.status) ? err.status : 500;
    return json({ error: err?.code || 'cloud_pipeline_failed', message: err?.message || 'Cloud Pipeline error.' }, status);
  }
}
