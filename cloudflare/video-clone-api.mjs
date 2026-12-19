/**
 * 8-Node Visual Winning Video Clone Studio API
 * Pipeline: 01 Video Gốc -> 02 Sản Phẩm -> 03 Phân Tích -> 04 Nhân Vật -> 05 Ảnh Khung -> 06 Clip Video -> 07 Ghép + Phụ Đề -> 08 Bản Làm Lại (So với bản gốc)
 */

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'private, no-store, max-age=0'
};

const MAX_BODY_BYTES = 131_072;
const VALID_STATUSES = new Set(['queued', 'running', 'done', 'failed', 'cancelled']);
const encoder = new TextEncoder();

const json = (payload, status = 200) => new Response(JSON.stringify(payload), { status, headers: JSON_HEADERS });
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

async function readJson(request) {
  const ct = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (ct !== 'application/json') {
    const err = new Error('Content-Type application/json is required.');
    err.code = 'content_type_required';
    err.status = 415;
    throw err;
  }
  const text = await request.text();
  if (encoder.encode(text).byteLength > MAX_BODY_BYTES) {
    const err = new Error('Payload too large.');
    err.code = 'request_too_large';
    err.status = 413;
    throw err;
  }
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    const err = new Error('Body must be a JSON object.');
    err.code = 'invalid_json';
    err.status = 400;
    throw err;
  }
  return parsed;
}

function detectPlatform(urlStr) {
  const s = String(urlStr || '').toLowerCase();
  if (s.includes('douyin.com') || s.includes('iesdouyin')) return 'douyin';
  if (s.includes('tiktok.com')) return 'tiktok';
  if (s.includes('instagram.com')) return 'instagram';
  if (s.includes('facebook.com') || s.includes('fb.watch')) return 'facebook';
  if (s.includes('youtube.com') || s.includes('youtu.be')) return 'youtube';
  return 'tiktok';
}

export async function ensureVideoCloneTables(env) {
  if (!env?.AUTH_DB) {
    const err = new Error('Database is not configured.');
    err.code = 'database_not_configured';
    err.status = 503;
    throw err;
  }
  await env.AUTH_DB.prepare(`CREATE TABLE IF NOT EXISTS video_clone_runs (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    batch_label TEXT NOT NULL DEFAULT 'Lô Clone',
    source_url TEXT NOT NULL,
    source_platform TEXT NOT NULL DEFAULT 'douyin',
    source_title TEXT NOT NULL,
    source_ad_id TEXT,
    source_duration_s REAL NOT NULL DEFAULT 15,
    source_thumb_url TEXT,
    product_url TEXT,
    product_name TEXT NOT NULL,
    product_thumb_url TEXT,
    clone_count INTEGER NOT NULL DEFAULT 1,
    hook_variants INTEGER NOT NULL DEFAULT 3,
    video_model_id TEXT NOT NULL DEFAULT 'gemini-omni-1.2-flash',
    voice_preset TEXT NOT NULL DEFAULT 'Thục Đoan',
    explainer_style_id TEXT,
    status TEXT NOT NULL DEFAULT 'queued',
    progress_label TEXT NOT NULL DEFAULT 'Đang khởi tạo 8 node',
    nodes_json TEXT NOT NULL DEFAULT '[]',
    final_video_id TEXT,
    final_video_url TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`).run();
}

export function buildDefault8Nodes({
  sourceTitle,
  sourceDurationS = 15,
  sourcePlatform = 'douyin',
  sourceThumbUrl = '',
  productName = 'Sương Mềm Pro — Cây Chà Lưng',
  productThumbUrl = '',
  videoModelId = 'gemini-omni-1.2-flash',
  voicePreset = 'Thục Đoan',
  sceneCount = 5,
  completed = false,
  finalDurationS = 16.8,
  finalVideoId = null,
  finalVideoUrl = null,
  frameThumbs = []
} = {}) {
  const st = completed ? 'done' : 'pending';
  const sceneBreakdown = [
    { idx: 1, range: '0.0–2.5s', origAction: 'Mở đầu gọi nỗi đau trực diện 0–3s (góc câu hỏi lặp lại)', cloneAction: 'Cảnh sau lưng ẩn danh (U5 · 0 mặt) cầm cọ nhựa cụt 18cm hụt giữa lưng' },
    { idx: 2, range: '2.5–5.2s', origAction: 'Cắt nhanh sang cận cảnh giải pháp chính & kết cấu thật', cloneAction: 'Wipe nắng ngang sang macro S0 thật: đầu tròn 8.5cm + vòng trắng 4mm + cán 40cm' },
    { idx: 3, range: '5.2–9.3s', origAction: 'Đối chiếu 2 cột Trước/Sau & điểm mạnh vật liệu', cloneAction: 'Sân khấu Three.js 3D + Thẻ Split-Compare 2 cột (Cọ cán ngắn vs Sương Mềm 40cm)' },
    { idx: 4, range: '9.3–13.8s', origAction: 'Gỡ rào cản giá bằng đối chiếu trực quan', cloneAction: 'Thẻ lật giá 3D: gạch 245.000đ → hiện thẳng 139.000đ · TIẾT KIỆM HƠN 40%' },
    { idx: 5, range: '13.8–16.8s', origAction: 'Cảnh sản phẩm + bao bì rõ ràng & CTA chốt đơn', cloneAction: 'Hero Skylight hộp trắng Tinh Mơ SƯƠNG MỀM (2 props S0) + CTA 139.000đ' }
  ];
  return [
    {
      nodeNo: '01',
      key: 'source_video',
      title: 'VIDEO GỐC',
      status: 'done',
      metric: `${sourceDurationS}s · ${sourcePlatform.toUpperCase()}`,
      summary: sourceTitle,
      thumbUrl: sourceThumbUrl || ''
    },
    {
      nodeNo: '02',
      key: 'product_s0',
      title: 'SẢN PHẨM S0',
      status: 'done',
      metric: 'Khóa S0 4 điểm',
      summary: productName,
      thumbUrl: productThumbUrl || ''
    },
    {
      nodeNo: '03',
      key: 'analyze',
      title: 'PHÂN TÍCH',
      status: completed ? 'done' : 'running',
      metric: `${sceneCount} cảnh`,
      summary: 'lời thoại · nhịp cắt · góc máy · TT 06/2011',
      waveform: [34, 72, 48, 86, 60, 92, 42, 78, 66, 88, 52, 74, 44, 82, 58],
      scenes: sceneBreakdown
    },
    {
      nodeNo: '04',
      key: 'character',
      title: 'NHÂN VẬT',
      status: st,
      metric: 'Giữ nhất quán',
      summary: 'Khóa quy tắc U5 Tinh Mơ (ẩn danh, 0 mặt) · giữ ánh sáng nắng ấm & trang phục đồng bộ',
      characters: [
        { role: 'Góc sau lưng (Nỗi đau)', note: 'Ẩn danh · tóc búi · tông gạch xám dịu' },
        { role: 'Bàn tay cầm S0 (Giải pháp)', note: 'Tay tự nhiên cầm đúng dây đay đuôi 40cm' }
      ]
    },
    {
      nodeNo: '05',
      key: 'keyframes',
      title: 'ẢNH KHUNG',
      status: st,
      metric: `${completed ? sceneCount : 0}/${sceneCount} khung`,
      summary: 'Vẽ từng khung chèn sản phẩm S0 thật (Pass E++ khóa 1 mặt lông + hộp trắng)',
      thumbs: frameThumbs.slice(0, 5)
    },
    {
      nodeNo: '06',
      key: 'video_clips',
      title: 'CLIP VIDEO',
      status: st,
      metric: `${completed ? sceneCount : 0}/${sceneCount} clip · ${videoModelId}`,
      summary: 'Chuyển khung S0 qua model video đã chọn + HyperFrames 3D WebGL',
      thumbs: frameThumbs.slice(0, 5)
    },
    {
      nodeNo: '07',
      key: 'assemble_sub',
      title: 'GHÉP + PHỤ ĐỀ',
      status: st,
      metric: `${finalDurationS}s · có phụ đề`,
      summary: `VieNeu-TTS 48kHz (${voicePreset}) · Karaoke từng chữ · -14.0 LUFS · CD Gate ≥40/50`
    },
    {
      nodeNo: '08',
      key: 'final_clone',
      title: 'BẢN LÀM LẠI',
      status: st,
      metric: completed ? 'CD 45/50 SHIP' : 'Chờ xuất MP4',
      summary: completed ? 'Đã hoàn thành · sẵn sàng tải & so sánh 1-1 với bản gốc' : 'Đang đợi hoàn tất node 03–07',
      finalVideoId,
      finalVideoUrl
    }
  ];
}

function serializeRun(row) {
  return {
    id: row.id,
    projectId: row.project_id,
    batchLabel: row.batch_label || 'Lô Clone',
    sourceUrl: row.source_url,
    sourcePlatform: row.source_platform,
    sourceTitle: row.source_title,
    sourceAdId: row.source_ad_id || null,
    sourceDurationS: Number(row.source_duration_s || 15),
    sourceThumbUrl: row.source_thumb_url || null,
    productUrl: row.product_url || null,
    productName: row.product_name,
    productThumbUrl: row.product_thumb_url || null,
    cloneCount: Number(row.clone_count || 1),
    hookVariants: Number(row.hook_variants || 3),
    videoModelId: row.video_model_id || 'gemini-omni-1.2-flash',
    voicePreset: row.voice_preset || 'Thục Đoan',
    explainerStyleId: row.explainer_style_id || null,
    status: row.status,
    progressLabel: row.progress_label || '',
    nodes: safeParse(row.nodes_json, []) || [],
    finalVideoId: row.final_video_id || null,
    finalVideoUrl: row.final_video_url || null,
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0)
  };
}

async function seedCompletedShowcaseRunIfEmpty(env, projectId) {
  const existing = await env.AUTH_DB.prepare(
    'SELECT id FROM video_clone_runs WHERE project_id = ? LIMIT 1'
  ).bind(projectId).first();
  if (existing) return;

  // Check if project has our CD-approved C02 deliverable to link real live video!
  const c02 = await env.AUTH_DB.prepare(
    `SELECT id, duration_s, updated_at, qa_summary_json FROM edited_video_deliverables
      WHERE project_id = ? AND status = 'ready' AND concept_id = 'C02'
      ORDER BY updated_at DESC LIMIT 1`
  ).bind(projectId).first().catch(() => null);
  const proj = await env.AUTH_DB.prepare(
    'SELECT name FROM production_projects WHERE id = ?'
  ).bind(projectId).first().catch(() => null);

  if (!c02 && !proj) return;
  const qa = safeParse(c02?.qa_summary_json, {}) || {};
  const finalVideoId = c02?.id || null;
  const finalVideoUrl = c02 ? `/api/edited-videos/${encodeURIComponent(c02.id)}/stream?v=${Number(c02.updated_at || 0)}` : null;
  const ts = nowSeconds();
  const nodes = buildDefault8Nodes({
    sourceTitle: 'Douyin Win 87 · Angle A7 (So sánh thay thế: Cọ ngắn mỏi vai vs Tre 40cm)',
    sourceDurationS: 28,
    sourcePlatform: 'douyin',
    sourceThumbUrl: '/angle-media/dy_7690541018457951538.webp',
    productName: proj?.name || 'Sương Mềm Pro — Cây Chà Lưng',
    productThumbUrl: '',
    videoModelId: 'Omni Flash 1.2 + HyperFrames 3D',
    voicePreset: qa.voicePreset || 'Thục Đoan',
    sceneCount: 5,
    completed: Boolean(c02),
    finalDurationS: c02 ? Number(c02.duration_s || 16.8) : 16.8,
    finalVideoId,
    finalVideoUrl,
    frameThumbs: []
  });

  await env.AUTH_DB.prepare(
    `INSERT OR IGNORE INTO video_clone_runs
      (id, project_id, batch_label, source_url, source_platform, source_title, source_ad_id, source_duration_s,
       source_thumb_url, product_url, product_name, product_thumb_url, clone_count, hook_variants,
       video_model_id, voice_preset, status, progress_label, nodes_json, final_video_id, final_video_url, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    `clone_${projectId.slice(0, 12)}_a7_c02`,
    projectId,
    'Lô Winning A7 · Douyin Win 87',
    'https://www.douyin.com/video/7690541018457951538',
    'douyin',
    'Douyin Win 87 · Angle A7 — Đổi Cọ Cán Ngắn Sang Tre 40 cm (C02)',
    '7690541018457951538',
    28,
    '/angle-media/dy_7690541018457951538.webp',
    'https://tinhmo.vn/suong-mem-pro',
    proj?.name || 'Sương Mềm Pro — Cây Chà Lưng',
    '',
    1,
    3,
    'Omni Flash 1.2 + HyperFrames 3D',
    qa.voicePreset || 'Thục Đoan',
    c02 ? 'done' : 'queued',
    c02 ? '8/8 node · Xong · CD 45/50 SHIP' : 'Đang chờ dựng 8 node',
    JSON.stringify(nodes),
    finalVideoId,
    finalVideoUrl,
    ts,
    ts
  ).run();
}

export async function handleVideoClone(request, env, authMode, pathname) {
  try {
    const url = new URL(request.url);
    const subPath = pathname.replace(/^\/api(?:\/integrations\/mcp)?\/video-clone/u, '') || '/';

    // 1. List runs (GET /api/video-clone?projectId=...)
    if ((subPath === '/' || subPath === '') && request.method === 'GET') {
      await ensureVideoCloneTables(env);
      const projectId = requiredId(url.searchParams.get('projectId') || url.searchParams.get('project_id'), 'projectId');
      await seedCompletedShowcaseRunIfEmpty(env, projectId);
      const rows = await allRows(
        env.AUTH_DB.prepare(
          'SELECT * FROM video_clone_runs WHERE project_id = ? ORDER BY created_at DESC LIMIT 30'
        ).bind(projectId)
      );
      const runs = rows.map(serializeRun);
      // Keep live C02 streamUrl fresh when finalVideoId points to ready edited deliverable
      const readyC02 = await env.AUTH_DB.prepare(
        `SELECT id, updated_at, duration_s, qa_summary_json FROM edited_video_deliverables
          WHERE project_id = ? AND status = 'ready'`
      ).bind(projectId).all().then((r) => r?.results || []).catch(() => []);
      const byId = new Map(readyC02.map((v) => [v.id, v]));
      for (const run of runs) {
        if (run.sourceThumbUrl === '/angle-media/dy_7690541018457951538.jpg') {
          run.sourceThumbUrl = '/angle-media/dy_7690541018457951538.webp';
        }
        const n1 = run.nodes.find((n) => n.key === 'source_video');
        if (n1 && n1.thumbUrl === '/angle-media/dy_7690541018457951538.jpg') {
          n1.thumbUrl = '/angle-media/dy_7690541018457951538.webp';
        }
        const liveVid = run.finalVideoId ? byId.get(run.finalVideoId) : null;
        if (liveVid) {
          run.finalVideoUrl = `/api/edited-videos/${encodeURIComponent(liveVid.id)}/stream?v=${Number(liveVid.updated_at || 0)}`;
          const qa = safeParse(liveVid.qa_summary_json, {}) || {};
          if (qa.voicePreset) run.voicePreset = qa.voicePreset;
          const n7 = run.nodes.find((n) => n.key === 'assemble_sub');
          if (n7 && qa.voicePreset) {
            n7.metric = `${Number(liveVid.duration_s || 16.8).toFixed(1)}s · có phụ đề`;
            n7.summary = `VieNeu-TTS 48kHz (${qa.voicePreset}) · Karaoke từng chữ · -14.0 LUFS · CD Gate ≥40/50`;
          }
          const n8 = run.nodes.find((n) => n.key === 'final_clone');
          if (n8) n8.finalVideoUrl = run.finalVideoUrl;
        }
      }
      return json({ ok: true, projectId, count: runs.length, runs });
    }

    // 2. Create a new 8-Node Winning Video Clone Run (POST /api/video-clone)
    if ((subPath === '/' || subPath === '') && request.method === 'POST') {
      await ensureVideoCloneTables(env);
      const body = await readJson(request);
      const projectId = requiredId(body.projectId || body.project_id, 'projectId');
      const proj = await env.AUTH_DB.prepare('SELECT id, name FROM production_projects WHERE id = ?').bind(projectId).first();
      if (!proj) return json({ error: 'project_not_found', message: 'Project was not found.' }, 404);

      const sourceUrl = cleanStr(body.sourceUrl || body.source_url, 500);
      if (!sourceUrl || !/^https?:\/\//iu.test(sourceUrl)) {
        return json({ error: 'invalid_source_url', message: 'Cần dán link video gốc hợp lệ (TikTok, Instagram, Facebook, Douyin, YouTube).' }, 400);
      }
      const sourcePlatform = cleanStr(body.sourcePlatform || body.source_platform, 32) || detectPlatform(sourceUrl);
      const sourceTitle = cleanStr(body.sourceTitle || body.source_title, 180)
        || `Clone ${sourcePlatform.toUpperCase()} · ${sourceUrl.replace(/^https?:\/\//u, '').slice(0, 48)}`;
      const sourceAdId = cleanStr(body.sourceAdId || body.source_ad_id, 64) || null;
      const sourceDurationS = Math.max(5, Math.min(180, Number(body.sourceDurationS ?? body.source_duration_s ?? 15) || 15));
      const sourceThumbUrl = cleanStr(body.sourceThumbUrl || body.source_thumb_url, 300) || '';
      const productUrl = cleanStr(body.productUrl || body.product_url, 300) || '';
      const productName = cleanStr(body.productName || body.product_name, 160) || proj.name;
      const productThumbUrl = cleanStr(body.productThumbUrl || body.product_thumb_url, 300) || '';
      const cloneCount = Math.max(1, Math.min(10, Number(body.cloneCount ?? body.clone_count ?? 1) || 1));
      const hookVariants = Math.max(0, Math.min(10, Number(body.hookVariants ?? body.hook_variants ?? 3) || 0));
      const videoModelId = cleanStr(body.videoModelId || body.video_model_id, 80) || 'gemini-omni-1.2-flash';
      const voicePreset = cleanStr(body.voicePreset || body.voice_preset, 60) || 'Thục Đoan';
      const explainerStyleId = cleanStr(body.explainerStyleId || body.explainer_style_id, 80) || null;

      const ts = nowSeconds();
      const dt = new Date(ts * 1000);
      const hh = String(dt.getUTCHours()).padStart(2, '0');
      const mm = String(dt.getUTCMinutes()).padStart(2, '0');
      const batchLabel = cleanStr(body.batchLabel || body.batch_label, 60) || `Lô ${hh}:${mm}`;
      const runId = `clone_${crypto.randomUUID().slice(0, 12)}`;
      const nodes = buildDefault8Nodes({
        sourceTitle,
        sourceDurationS,
        sourcePlatform,
        sourceThumbUrl,
        productName,
        productThumbUrl,
        videoModelId,
        voicePreset,
        sceneCount: 5,
        completed: false
      });

      await env.AUTH_DB.prepare(
        `INSERT INTO video_clone_runs
          (id, project_id, batch_label, source_url, source_platform, source_title, source_ad_id, source_duration_s,
           source_thumb_url, product_url, product_name, product_thumb_url, clone_count, hook_variants,
           video_model_id, voice_preset, explainer_style_id, status, progress_label, nodes_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'running', 'Đoạn 1/8 · Đang chờ Agent phân tích video gốc', ?, ?, ?)`
      ).bind(
        runId, projectId, batchLabel, sourceUrl, sourcePlatform, sourceTitle, sourceAdId, sourceDurationS,
        sourceThumbUrl, productUrl, productName, productThumbUrl, cloneCount, hookVariants,
        videoModelId, voicePreset, explainerStyleId, JSON.stringify(nodes), ts, ts
      ).run();

      // Enqueue real Antigravity MCP agent task so agents run video-reverse-engineer -> character -> Pass E++ frames -> video model -> VieNeu-TTS assemble!
      const jobId = `clonejob_${crypto.randomUUID().slice(0, 10)}`;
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
         VALUES (?, ?, 'CLONE', 'antigravity', 'video_clone_8node', ?, ?, ?, 'queued', ?, ?, ?)`
      ).bind(
        jobId,
        projectId,
        `${videoModelId} · VieNeu-TTS (${voicePreset})`,
        `Clone winning video ${sourceUrl} for ${productName} (${cloneCount} clones, ${hookVariants} new hooks) across 8 nodes and push progress via chl_video_clone_run`,
        JSON.stringify({ runId, sourceUrl, sourcePlatform, sourceTitle, productName, cloneCount, hookVariants, videoModelId, voicePreset, explainerStyleId }),
        authMode === 'api_token' ? 'api_token' : 'session_ui',
        ts,
        ts
      ).run();

      const created = await env.AUTH_DB.prepare('SELECT * FROM video_clone_runs WHERE id = ?').bind(runId).first();
      return json({
        ok: true,
        run: serializeRun(created),
        queuedJobId: jobId,
        message: `Đã tạo phiên Clone 8-Node (${runId}) và gửi sang Antigravity Agent Hub (Job: ${jobId}).`
      }, 201);
    }

    // 3. Update node progress / final video on an existing Clone Run (POST /api/video-clone/:id/nodes)
    const nodeMatch = /^\/([a-zA-Z0-9._:-]+)\/nodes$/u.exec(subPath);
    if (nodeMatch && request.method === 'POST') {
      await ensureVideoCloneTables(env);
      const runId = nodeMatch[1];
      const existing = await env.AUTH_DB.prepare('SELECT * FROM video_clone_runs WHERE id = ?').bind(runId).first();
      if (!existing) return json({ error: 'clone_run_not_found' }, 404);
      const body = await readJson(request);
      const nodes = Array.isArray(body.nodes) ? body.nodes : (safeParse(existing.nodes_json, []) || []);
      if (body.nodeKey && typeof body.nodePatch === 'object') {
        const idx = nodes.findIndex((n) => n.key === body.nodeKey);
        if (idx >= 0) nodes[idx] = { ...nodes[idx], ...body.nodePatch };
      }
      const status = VALID_STATUSES.has(body.status) ? body.status : existing.status;
      const progressLabel = cleanStr(body.progressLabel || body.progress_label, 120) || existing.progress_label;
      const finalVideoId = cleanStr(body.finalVideoId || body.final_video_id, 96) || existing.final_video_id;
      const finalVideoUrl = cleanStr(body.finalVideoUrl || body.final_video_url, 300) || existing.final_video_url;
      const ts = nowSeconds();
      await env.AUTH_DB.prepare(
        `UPDATE video_clone_runs
            SET status = ?, progress_label = ?, nodes_json = ?, final_video_id = ?, final_video_url = ?, updated_at = ?
          WHERE id = ?`
      ).bind(status, progressLabel, JSON.stringify(nodes), finalVideoId, finalVideoUrl, ts, runId).run();
      const updated = await env.AUTH_DB.prepare('SELECT * FROM video_clone_runs WHERE id = ?').bind(runId).first();
      return json({ ok: true, run: serializeRun(updated) });
    }

    return json({ error: 'not_found' }, 404);
  } catch (error) {
    const status = Number.isInteger(error?.status) && error.status >= 400 && error.status <= 599 ? error.status : 500;
    return json({ error: error?.code || 'video_clone_error', message: error?.message || 'Video clone operation failed.' }, status);
  }
}
