/**
 * 8-Node Visual Winning Video Clone Studio API
 * Pipeline: 01 Video Gốc -> 02 Sản Phẩm -> 03 Phân Tích (REA-Video 11 lớp · Opus 5.5) -> 04 Nhân Vật -> 05 Ảnh Khung -> 06 Clip Video -> 07 Ghép + Phụ Đề -> 08 Bản Làm Lại (So với bản gốc)
 */

import {
  REA_VIDEO_PROTOCOL,
  buildOpusReaVideoSystemBrief,
  buildReaVideoCloneBlueprint
} from '../integrations/rea-video-clone.mjs';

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

const REAL_SEED_DNdkhSKRazA = {
  sourceAdId: 'ig_DNdkhSKRazA',
  sourceUrl: 'https://www.instagram.com/reel/DNdkhSKRazA/',
  sourcePlatform: 'instagram',
  sourceTitle: "IG Reels 22K like · 30s Dry Brushing Tutorial (Angle A2/A9)",
  sourceDurationS: 34.6,
  sourceThumbUrl: '/angle-media/ig_DNdkhSKRazA_f1.jpg',
  sourceVideoId: 'src_ig_DNdkhSKRazA',
  sourceLikes: 22000,
  sourceEngagementTier: 'mega_viral',
  extractedWaveform: [46, 52, 48, 60, 85, 81, 82, 87, 90, 86, 90, 93, 91, 88, 98],
  extractedFrames: [
    {
      idx: 1,
      range: '0.0–4.6s',
      sampleT: 1.92,
      frameUrl: '/angle-media/ig_DNdkhSKRazA_f1.jpg',
      onScreenText: '30 second dry brushing tutorial',
      origAction: 'Cận trung cảnh (MCU) trực diện: nữ tóc dài mặc áo ba lỗ kem cười nhìn thẳng máy, tay phải cầm cọ cạnh má phải, ngón tay trái chạm nhẹ đầu lông mềm',
      cloneAction: 'Clone 1-1 góc MCU trực diện: nhân vật nữ VN (Minh Anh) mặc áo tank kem tinh giản cười nhìn máy, tay phải cầm cây Sương Mềm 40cm chéo cạnh má/vai khoe rõ đầu tròn 8.5cm + vòng cổ trắng 4mm, ngón tay trái vuốt nhẹ lớp lông mịn 0.08mm'
    },
    {
      idx: 2,
      range: '4.6–10.9s',
      sampleT: 7.24,
      frameUrl: '/angle-media/ig_DNdkhSKRazA_f2.jpg',
      onScreenText: 'Move to the upper part of torso moving out towards that armpit',
      origAction: 'Trung cảnh (MS) trực diện: tay trái giơ ngang sang phải, tay phải đưa cọ chải nhẹ vùng vai/ngực trên hướng ra phía nách',
      cloneAction: 'Clone 1-1 góc MS trực diện: giữ nguyên nhân vật nữ VN & tay trái giơ ngang phải, tay phải cầm tự nhiên giữa thân cán tre 40cm lướt mặt lông 0.08mm mềm mượt qua vùng vai trên hướng về nách (tư thế công thái học 100%)'
    },
    {
      idx: 3,
      range: '10.9–20.0s',
      sampleT: 14.73,
      frameUrl: '/angle-media/ig_DNdkhSKRazA_f3.jpg',
      onScreenText: 'Then always work your way back up',
      origAction: 'Trung cảnh (MS) trực diện: duỗi cẳng tay trái ra trước, cúi nhẹ nhìn tay phải cầm cọ chải khô dọc cẳng tay hướng ngược lên khuỷu/vai',
      cloneAction: 'Clone 1-1 góc MS trực diện: giữ nguyên góc máy & ánh sáng, tay phải cầm tự nhiên cán tre Sương Mềm 40cm lướt mặt lông mịn 0.08mm dọc cẳng tay trái hướng lên vai (thấy rõ mặt lưng tre nhẵn & vòng cổ trắng 4mm)'
    },
    {
      idx: 4,
      range: '20.0–31.7s',
      sampleT: 24.88,
      frameUrl: '/angle-media/ig_DNdkhSKRazA_f4.jpg',
      onScreenText: 'Starting at the top and moving down toward the feet and back up',
      origAction: 'Trung-toàn cảnh (MLS) trực diện nghiêng 3/4: nhấc chân phải đặt thoải mái phía trước, cúi nhẹ nhìn cẳng chân, tay cầm cọ chải dọc mặt trước/ngoài ống chân hướng lên gối',
      cloneAction: 'Clone 1-1 góc MLS trực diện: gác chân phải thoải mái lên ghế gỗ thấp phía trước (0 quay lưng vặn cổ tay), cúi nhẹ tự nhiên dùng cán tre Sương Mềm 40cm chải mượt từ cổ chân ngược lên gối — thao tác công thái học chuẩn 100% clip gốc'
    },
    {
      idx: 5,
      range: '31.7–34.6s',
      sampleT: 32.92,
      frameUrl: '/angle-media/ig_DNdkhSKRazA_f5.jpg',
      onScreenText: 'Finish with the stomach and always be sure to wash off after',
      origAction: 'Toàn cảnh phòng tắm: quấn khăn tắm trắng kín đáo bước vui vẻ vào buồng tắm đá bên phải kết thúc routine',
      cloneAction: 'Clone 1-1 toàn cảnh phòng tắm đá travertine ấm: cùng nhân vật nữ VN quấn khăn tắm spa trắng tinh tươm bước vào cửa buồng tắm bên phải, tay cầm/treo cây Sương Mềm 40cm bằng dây cotton ráo nước (+ khung chốt hộp trắng chính hãng 2.5s cuối)'
    }
  ]
};

export function isGeneratedCloneAssetUrl(url) {
  const s = String(url || '').trim();
  if (!s) return false;
  return /(?:^|\/)api\/(?:integrations\/mcp\/)?media\/assets\/mjob_/iu.test(s);
}

function sanitizeExtractedFrames(rawList) {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .slice(0, 12)
    .map((f, idx) => {
      if (!f || typeof f !== 'object') return null;
      const frameUrl = cleanStr(f.frameUrl || f.frame_url || '', 300);
      // HARD RULE: Node 03 ONLY accepts real extracted original frames; never leak generated clone assets (mjob_*)
      if (isGeneratedCloneAssetUrl(frameUrl)) return null;
      return {
        idx: Number(f.idx || idx + 1),
        range: cleanStr(f.range || '', 40) || `Cảnh ${idx + 1}`,
        sampleT: f.sampleT != null ? Number(f.sampleT) : (f.sample_t != null ? Number(f.sample_t) : null),
        frameUrl,
        onScreenText: cleanStr(f.onScreenText || f.on_screen_text || '', 180),
        origAction: cleanStr(f.origAction || f.orig_action || '', 320),
        cloneAction: cleanStr(f.cloneAction || f.clone_action || '', 360),
        ...(f.cameraAngle || f.camera_angle ? { cameraAngle: cleanStr(f.cameraAngle || f.camera_angle, 120) } : {}),
        ...(f.poseLock || f.pose_lock ? { poseLock: cleanStr(f.poseLock || f.pose_lock, 180) } : {}),
        ...(f.ergonomicGrip || f.ergonomic_grip ? { ergonomicGrip: cleanStr(f.ergonomicGrip || f.ergonomic_grip, 180) } : {})
      };
    })
    .filter((f) => f && (f.frameUrl || f.origAction));
}

function buildCompactReaProtocol({
  sourceTitle = '',
  sourceDurationS = 15,
  sourcePlatform = 'instagram',
  realScenes = [],
  productName = '',
  videoModelId = 'gemini-omni-1.2-flash',
  productErgonomicGrip = '',
  productSingleSided = false,
  swaps = [],
  adaptRules = []
} = {}) {
  const productObj = {
    name: productName,
    ...(productErgonomicGrip ? { ergonomicGrip: productErgonomicGrip } : {}),
    ...(productSingleSided ? { singleSided: productSingleSided } : {})
  };
  const blueprint = buildReaVideoCloneBlueprint({
    sourceClip: {
      title: sourceTitle,
      durationS: sourceDurationS,
      platform: sourcePlatform,
      extractedFrames: realScenes
    },
    product: productObj,
    swaps,
    adaptRules,
    modelId: videoModelId
  });
  const opusBrief = buildOpusReaVideoSystemBrief(productObj);
  return {
    version: REA_VIDEO_PROTOCOL.version,
    upstream: REA_VIDEO_PROTOCOL.upstream,
    taxonomy11Count: 11,
    fourPhases: REA_VIDEO_PROTOCOL.fourPhases,
    threeLayerIsolation: REA_VIDEO_PROTOCOL.threeLayerIsolation,
    decomposeSummary: {
      shotCount: blueprint.decompose.shotCount,
      needsVisualReview: blueprint.decompose.needsVisualReview,
      reviewStatus: blueprint.decompose.reviewStatus
    },
    intent: {
      model: blueprint.intent.model,
      swaps: blueprint.intent.swaps,
      adapt: blueprint.intent.adapt,
      singleCharacterRefRule: blueprint.intent.singleCharacterRefRule
    },
    opusBriefReady: Boolean(opusBrief && opusBrief.length > 0)
  };
}

export function buildDefault8Nodes({
  sourceTitle,
  sourceDurationS = 15,
  sourcePlatform = 'instagram',
  sourceThumbUrl = '',
  sourceVideoId = null,
  sourceVideoUrl = null,
  sourceLikes = 0,
  sourceEngagementTier = null,
  productName = 'Sương Mềm Pro — Cây Chà Lưng',
  productThumbUrl = '',
  productSourceCount = 14,
  productErgonomicGrip = '',
  productSingleSided = false,
  swaps = [],
  adaptRules = [],
  videoModelId = 'gemini-omni-1.2-flash',
  voicePreset = 'Thục Đoan',
  sceneCount = 5,
  completed = false,
  finalDurationS = 16.8,
  finalVideoId = null,
  finalVideoUrl = null,
  extractedFrames = [],
  extractedWaveform = null,
  characters = null,
  cloneFrameThumbs = [],
  cloneClipThumbs = []
} = {}) {
  const realScenes = sanitizeExtractedFrames(extractedFrames);
  const hasRealFrames = realScenes.some((s) => Boolean(s.frameUrl));
  const realFrameUrls = realScenes.map((s) => s.frameUrl).filter(Boolean);
  const count = realScenes.length || sceneCount || 5;
  const safeSourceThumbUrl = isGeneratedCloneAssetUrl(sourceThumbUrl) ? '' : cleanStr(sourceThumbUrl, 300);
  const cleanCloneFrames = Array.isArray(cloneFrameThumbs) ? cloneFrameThumbs.filter(Boolean).slice(0, 12) : [];
  const cleanCloneClips = Array.isArray(cloneClipThumbs) ? cloneClipThumbs.filter(Boolean).slice(0, 12) : [];
  const hasCloneFrames = cleanCloneFrames.length > 0;
  const hasCloneClips = cleanCloneClips.length > 0;
  const hasFinalVideo = Boolean(completed && finalVideoUrl);
  const wave = Array.isArray(extractedWaveform) && extractedWaveform.length >= 6
    ? extractedWaveform.slice(0, 20).map((n) => Math.max(12, Math.min(100, Math.round(Number(n) || 20))))
    : null;
  const likesBadge = sourceLikes > 0
    ? `${sourceLikes >= 1000 ? `${(sourceLikes / 1000).toFixed(sourceLikes >= 10000 ? 0 : 1)}K` : sourceLikes} like`
    : null;
  const reaProtocol = buildCompactReaProtocol({
    sourceTitle,
    sourceDurationS,
    sourcePlatform,
    realScenes,
    productName,
    videoModelId,
    productErgonomicGrip,
    productSingleSided,
    swaps,
    adaptRules
  });

  return [
    {
      nodeNo: '01',
      key: 'source_video',
      title: 'VIDEO GỐC THẬT',
      status: 'done',
      metric: [
        `${Number(sourceDurationS).toFixed(1)}s`,
        String(sourcePlatform || 'radar').toUpperCase(),
        likesBadge
      ].filter(Boolean).join(' · '),
      summary: sourceTitle,
      thumbUrl: safeSourceThumbUrl || realFrameUrls[0] || '',
      videoId: sourceVideoId || null,
      videoUrl: sourceVideoUrl || null,
      sourceLikes: Number(sourceLikes || 0),
      engagementTier: sourceEngagementTier || null
    },
    {
      nodeNo: '02',
      key: 'product_s0',
      title: 'SẢN PHẨM S0 DỰ ÁN',
      status: 'done',
      metric: `Khóa ${productSourceCount} ảnh S0 dự án`,
      summary: productName,
      thumbUrl: productThumbUrl || ''
    },
    {
      nodeNo: '03',
      key: 'analyze',
      title: 'BÓC KHUNG THẬT',
      reaStageLabel: 'Phân tích ngược REA-Video 11 lớp · Opus 5.5',
      status: hasRealFrames ? 'done' : 'running',
      extracted: hasRealFrames,
      metric: hasRealFrames
        ? `${realFrameUrls.length} khung gốc thật · FFmpeg`
        : 'Chờ bóc khung FFmpeg (0 khung bịa)',
      summary: hasRealFrames
        ? 'Đã tải MP4 gốc thật · dò điểm cắt FFmpeg · trích ảnh keyframe & biên độ âm thanh thật'
        : 'Đang chờ Agent tải video gốc từ Radar & chạy FFmpeg trích khung thật trước khi lên bản clone',
      waveform: wave,
      sourceFrameThumbs: realFrameUrls.slice(0, 12),
      scenes: realScenes,
      reaProtocol
    },
    {
      nodeNo: '04',
      key: 'character',
      title: 'NHÂN VẬT & KHÓA S0',
      status: hasRealFrames ? 'done' : 'pending',
      metric: hasRealFrames ? 'Đã khóa nhân vật VN 1-1 + S0' : 'Chờ xong Node 03',
      summary: `Reverse-engineering 100% khung hình, góc máy, tư thế & nhịp cắt bản gốc · chỉ đổi đúng 3 biến kiểm soát: Nhân vật nữ VN đồng nhất ${count}/${count} cảnh + Sản phẩm thật S0 + Đổi nhẹ bề mặt phòng tắm`,
      characters: Array.isArray(characters) && characters.length ? characters : [
        { role: 'Nhân vật VN chuẩn 1-1 (Khóa từ Khung #1)', note: `Giữ nguyên góc trực diện, cử chỉ & tư thế công thái học bản gốc · đồng nhất khuôn mặt/tóc/áo kem ${count}/${count} cảnh` },
        { role: 'Sản phẩm S0 Sương Mềm 40cm', note: 'Khóa 4 điểm thật: đầu tròn 8.5cm · 1 mặt lông 0.08mm · vòng trắng 4mm · cán tre liền khối 40cm + dây đay' }
      ]
    },
    {
      nodeNo: '05',
      key: 'keyframes',
      title: 'ẢNH KHUNG CLONE',
      status: hasCloneFrames ? 'done' : 'pending',
      metric: hasCloneFrames
        ? `${cleanCloneFrames.length}/${count} khung S0 tương đồng`
        : `0/${count} khung · Chờ duyệt tạo từ khung gốc thật`,
      summary: hasCloneFrames
        ? 'Đã tạo khung S0 tương đồng 1-1 từ khung gốc thật (Pass E++ khóa 1 mặt lông + hộp trắng)'
        : `Khóa nguyên tắc: chỉ vẽ ${count} khung S0 tương đồng sau khi duyệt ${count} khung gốc thật ở Node 03 ($0 chưa chạy API ảnh)`,
      thumbs: cleanCloneFrames
    },
    {
      nodeNo: '06',
      key: 'video_clips',
      title: 'CLIP VIDEO CLONE',
      status: hasCloneClips ? 'done' : 'pending',
      metric: hasCloneClips
        ? `${cleanCloneClips.length}/${count} clip · ${videoModelId}`
        : `0/${count} clip · Chờ xong Node 05`,
      summary: `Chuyển từng khung S0 tương đồng qua ${videoModelId} (chỉ chạy sau khi duyệt ảnh Node 05)`,
      thumbs: cleanCloneClips
    },
    {
      nodeNo: '07',
      key: 'assemble_sub',
      title: 'GHÉP + PHỤ ĐỀ',
      status: hasFinalVideo ? 'done' : 'pending',
      metric: hasFinalVideo ? `${finalDurationS}s · có phụ đề` : `Chờ xong Node 06`,
      summary: `VieNeu-TTS 48kHz (${voicePreset}) · Karaoke từng chữ · -14.0 LUFS · CD Gate ≥40/50`
    },
    {
      nodeNo: '08',
      key: 'final_clone',
      title: 'BẢN LÀM LẠI 1-1',
      status: hasFinalVideo ? 'done' : 'pending',
      metric: hasFinalVideo ? 'Đã xuất MP4 Clone 1-1' : 'Chờ dựng xong Node 05–07',
      summary: hasFinalVideo
        ? 'Bản làm lại hoàn chỉnh đối chiếu 1-1 với video gốc thật'
        : 'Chưa dựng bản cuối (không ghép nhầm video concept khác vào)',
      finalVideoId: hasFinalVideo ? finalVideoId : null,
      finalVideoUrl: hasFinalVideo ? finalVideoUrl : null
    }
  ];
}

function serializeRun(row) {
  const nodes = safeParse(row.nodes_json, []) || [];
  const n3 = nodes.find((n) => n && n.key === 'analyze');
  const reaProtocol = (n3 && n3.reaProtocol) || buildCompactReaProtocol({
    sourceTitle: row.source_title,
    sourceDurationS: Number(row.source_duration_s || 15),
    sourcePlatform: row.source_platform || 'instagram',
    realScenes: Array.isArray(n3?.scenes) ? n3.scenes : [],
    productName: row.product_name || '',
    videoModelId: row.video_model_id || 'gemini-omni-1.2-flash'
  });
  if (n3) {
    if (!n3.reaStageLabel) n3.reaStageLabel = 'Phân tích ngược REA-Video 11 lớp · Opus 5.5';
    if (!n3.reaProtocol) n3.reaProtocol = reaProtocol;
  }
  const safeRowSourceThumb = isGeneratedCloneAssetUrl(row.source_thumb_url) ? null : (row.source_thumb_url || null);
  return {
    id: row.id,
    projectId: row.project_id,
    batchLabel: row.batch_label || 'Lô Clone',
    sourceUrl: row.source_url,
    sourcePlatform: row.source_platform,
    sourceTitle: row.source_title,
    sourceAdId: row.source_ad_id || null,
    sourceDurationS: Number(row.source_duration_s || 15),
    sourceThumbUrl: safeRowSourceThumb,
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
    nodes,
    reaProtocol,
    finalVideoId: row.final_video_id || null,
    finalVideoUrl: row.final_video_url || null,
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0)
  };
}

async function seedRealExtractedShowcaseIfEmpty(env, projectId) {
  const existing = await env.AUTH_DB.prepare(
    'SELECT id FROM video_clone_runs WHERE project_id = ? LIMIT 1'
  ).bind(projectId).first();
  if (existing) return;

  const proj = await env.AUTH_DB.prepare(
    'SELECT name FROM production_projects WHERE id = ?'
  ).bind(projectId).first().catch(() => null);
  if (!proj) return;

  const srcVid = await env.AUTH_DB.prepare(
    `SELECT id, updated_at FROM edited_video_deliverables
      WHERE project_id = ? AND id = ? AND status = 'ready' LIMIT 1`
  ).bind(projectId, REAL_SEED_DNdkhSKRazA.sourceVideoId).first().catch(() => null);
  const srcCountRow = await env.AUTH_DB.prepare(
    'SELECT COUNT(*) AS cnt FROM workflow_sources WHERE project_id = ?'
  ).bind(projectId).first().catch(() => null);

  const sourceVideoUrl = srcVid
    ? `/api/edited-videos/${encodeURIComponent(srcVid.id)}/stream?v=${Number(srcVid.updated_at || 0)}`
    : null;
  const ts = nowSeconds();
  const nodes = buildDefault8Nodes({
    sourceTitle: REAL_SEED_DNdkhSKRazA.sourceTitle,
    sourceDurationS: REAL_SEED_DNdkhSKRazA.sourceDurationS,
    sourcePlatform: REAL_SEED_DNdkhSKRazA.sourcePlatform,
    sourceThumbUrl: REAL_SEED_DNdkhSKRazA.sourceThumbUrl,
    sourceVideoId: REAL_SEED_DNdkhSKRazA.sourceVideoId,
    sourceVideoUrl,
    sourceLikes: REAL_SEED_DNdkhSKRazA.sourceLikes,
    sourceEngagementTier: REAL_SEED_DNdkhSKRazA.sourceEngagementTier,
    productName: proj.name || 'Sương Mềm Pro — Cây Chà Lưng',
    productSourceCount: Number(srcCountRow?.cnt || 14),
    videoModelId: 'gemini-omni-1.2-flash',
    voicePreset: 'Thục Đoan',
    sceneCount: 5,
    completed: false,
    extractedFrames: REAL_SEED_DNdkhSKRazA.extractedFrames,
    extractedWaveform: REAL_SEED_DNdkhSKRazA.extractedWaveform
  });

  await env.AUTH_DB.prepare(
    `INSERT OR IGNORE INTO video_clone_runs
      (id, project_id, batch_label, source_url, source_platform, source_title, source_ad_id, source_duration_s,
       source_thumb_url, product_url, product_name, product_thumb_url, clone_count, hook_variants,
       video_model_id, voice_preset, status, progress_label, nodes_json, final_video_id, final_video_url, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'running', ?, ?, NULL, NULL, ?, ?)`
  ).bind(
    `clone_${projectId.slice(0, 12)}_ig_DNdkhSKRazA`,
    projectId,
    '🔥 IG Reels · 22K like',
    REAL_SEED_DNdkhSKRazA.sourceUrl,
    REAL_SEED_DNdkhSKRazA.sourcePlatform,
    REAL_SEED_DNdkhSKRazA.sourceTitle,
    REAL_SEED_DNdkhSKRazA.sourceAdId,
    REAL_SEED_DNdkhSKRazA.sourceDurationS,
    REAL_SEED_DNdkhSKRazA.sourceThumbUrl,
    '',
    proj.name || 'Sương Mềm Pro — Cây Chà Lưng',
    '',
    1,
    3,
    'gemini-omni-1.2-flash',
    'Thục Đoan',
    '4/8 node · Đã bóc 5 khung gốc thật FFmpeg · Chờ duyệt tạo khung S0 (Node 05)',
    JSON.stringify(nodes),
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
      await seedRealExtractedShowcaseIfEmpty(env, projectId);
      const rows = await allRows(
        env.AUTH_DB.prepare(
          `SELECT * FROM video_clone_runs
            WHERE project_id = ?
            ORDER BY CASE
              WHEN status = 'done' AND final_video_id IS NOT NULL THEN 0
              WHEN status = 'running' THEN 1
              ELSE 2
            END, updated_at DESC, created_at DESC
            LIMIT 30`
        ).bind(projectId)
      );
      const runs = rows.map(serializeRun);
      const readyVids = await env.AUTH_DB.prepare(
        `SELECT id, updated_at, duration_s, qa_summary_json, origin FROM edited_video_deliverables
          WHERE project_id = ? AND status = 'ready'`
      ).bind(projectId).all().then((r) => r?.results || []).catch(() => []);
      const byId = new Map(readyVids.map((v) => [v.id, v]));
      for (const run of runs) {
        const n1 = run.nodes.find((n) => n.key === 'source_video');
        const candidateSrcIds = [
          n1?.videoId,
          run.sourceAdId ? `src_${run.sourceAdId}` : null
        ].filter(Boolean);
        for (const sid of candidateSrcIds) {
          const srcVid = byId.get(sid);
          if (srcVid) {
            const streamUrl = `/api/edited-videos/${encodeURIComponent(srcVid.id)}/stream?v=${Number(srcVid.updated_at || 0)}`;
            run.sourceVideoUrl = streamUrl;
            if (n1) {
              n1.videoId = srcVid.id;
              n1.videoUrl = streamUrl;
            }
            break;
          }
        }
        const liveVid = run.finalVideoId ? byId.get(run.finalVideoId) : null;
        if (liveVid && liveVid.origin !== 'real_source_clip') {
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
        return json({ error: 'invalid_source_url', message: 'Cần chọn 1 clip hot từ Radar Angle hợp lệ.' }, 400);
      }
      const sourcePlatform = cleanStr(body.sourcePlatform || body.source_platform, 32) || detectPlatform(sourceUrl);
      const sourceTitle = cleanStr(body.sourceTitle || body.source_title, 180)
        || `Clone ${sourcePlatform.toUpperCase()} · ${sourceUrl.replace(/^https?:\/\//u, '').slice(0, 48)}`;
      const sourceAdId = cleanStr(body.sourceAdId || body.source_ad_id, 64) || null;
      const sourceDurationS = Math.max(5, Math.min(180, Number(body.sourceDurationS ?? body.source_duration_s ?? 15) || 15));
      const sourceVideoId = cleanStr(body.sourceVideoId || body.source_video_id, 96) || (sourceAdId ? `src_${sourceAdId}` : null);
      const sourceVideoUrl = cleanStr(body.sourceVideoUrl || body.source_video_url, 300) || null;
      const sourceLikes = Math.max(0, Number(body.sourceLikes ?? body.source_likes ?? 0) || 0);
      const sourceEngagementTier = cleanStr(body.sourceEngagementTier || body.source_engagement_tier, 32) || null;
      const productUrl = cleanStr(body.productUrl || body.product_url, 300) || '';
      const productName = cleanStr(body.productName || body.product_name, 160) || proj.name;
      const productThumbUrl = cleanStr(body.productThumbUrl || body.product_thumb_url, 300) || '';
      const cloneCount = Math.max(1, Math.min(10, Number(body.cloneCount ?? body.clone_count ?? 1) || 1));
      const hookVariants = Math.max(0, Math.min(10, Number(body.hookVariants ?? body.hook_variants ?? 3) || 0));
      const videoModelId = cleanStr(body.videoModelId || body.video_model_id, 80) || 'gemini-omni-1.2-flash';
      const voicePreset = cleanStr(body.voicePreset || body.voice_preset, 60) || 'Thục Đoan';
      const explainerStyleId = cleanStr(body.explainerStyleId || body.explainer_style_id, 80) || null;

      const srcCountRow = await env.AUTH_DB.prepare(
        'SELECT COUNT(*) AS cnt FROM workflow_sources WHERE project_id = ?'
      ).bind(projectId).first().catch(() => null);

      const extractedFrames = sanitizeExtractedFrames(body.extractedFrames || body.extracted_frames || body.scenes || []);
      const extractedWaveform = Array.isArray(body.extractedWaveform || body.extracted_waveform)
        ? (body.extractedWaveform || body.extracted_waveform)
        : null;
      const hasRealFrames = extractedFrames.some((f) => Boolean(f.frameUrl));
      const rawSourceThumbUrl = cleanStr(body.sourceThumbUrl || body.source_thumb_url, 300) || '';
      const sourceThumbUrl = (rawSourceThumbUrl && !isGeneratedCloneAssetUrl(rawSourceThumbUrl))
        ? rawSourceThumbUrl
        : (extractedFrames.find((f) => Boolean(f.frameUrl))?.frameUrl || '');

      const ts = nowSeconds();
      const dt = new Date(ts * 1000);
      const hh = String(dt.getUTCHours()).padStart(2, '0');
      const mm = String(dt.getUTCMinutes()).padStart(2, '0');
      const batchLabel = cleanStr(body.batchLabel || body.batch_label, 60)
        || (sourceLikes > 0
          ? `🔥 ${sourcePlatform.toUpperCase()} · ${sourceLikes >= 1000 ? `${(sourceLikes / 1000).toFixed(sourceLikes >= 10000 ? 0 : 1)}K` : sourceLikes} like`
          : `Lô ${hh}:${mm}`);
      const requestedId = cleanStr(body.id, 96);
      const runId = requestedId && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{3,95}$/u.test(requestedId)
        ? requestedId
        : `clone_${crypto.randomUUID().slice(0, 12)}`;

      let resolvedSourceVideoUrl = sourceVideoUrl;
      if (!resolvedSourceVideoUrl && sourceVideoId) {
        const srcRow = await env.AUTH_DB.prepare(
          `SELECT id, updated_at FROM edited_video_deliverables WHERE project_id = ? AND id = ? AND status = 'ready' LIMIT 1`
        ).bind(projectId, sourceVideoId).first().catch(() => null);
        if (srcRow) {
          resolvedSourceVideoUrl = `/api/edited-videos/${encodeURIComponent(srcRow.id)}/stream?v=${Number(srcRow.updated_at || 0)}`;
        }
      }

      const nodes = buildDefault8Nodes({
        sourceTitle,
        sourceDurationS,
        sourcePlatform,
        sourceThumbUrl,
        sourceVideoId,
        sourceVideoUrl: resolvedSourceVideoUrl,
        sourceLikes,
        sourceEngagementTier,
        productName,
        productThumbUrl,
        productSourceCount: Number(srcCountRow?.cnt || 14),
        productErgonomicGrip: cleanStr(body.ergonomicGrip || body.productErgonomicGrip || '', 260),
        productSingleSided: Boolean(body.singleSided ?? body.productSingleSided ?? false),
        swaps: Array.isArray(body.swaps) ? body.swaps : [],
        adaptRules: Array.isArray(body.adaptRules || body.adapt) ? (body.adaptRules || body.adapt) : [],
        videoModelId,
        voicePreset,
        sceneCount: extractedFrames.length || 5,
        completed: false,
        extractedFrames,
        extractedWaveform,
        characters: Array.isArray(body.characters) ? body.characters : null
      });
      const progressLabel = cleanStr(body.progressLabel || body.progress_label, 120)
        || (hasRealFrames
          ? `4/8 node · Đã bóc ${extractedFrames.length} khung gốc thật FFmpeg · Chờ duyệt tạo khung S0`
          : '2/8 node · Đang chờ Agent tải MP4 gốc & bóc khung thật FFmpeg');

      await env.AUTH_DB.prepare(
        `INSERT INTO video_clone_runs
          (id, project_id, batch_label, source_url, source_platform, source_title, source_ad_id, source_duration_s,
           source_thumb_url, product_url, product_name, product_thumb_url, clone_count, hook_variants,
           video_model_id, voice_preset, explainer_style_id, status, progress_label, nodes_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'running', ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           batch_label = excluded.batch_label,
           source_url = excluded.source_url,
           source_platform = excluded.source_platform,
           source_title = excluded.source_title,
           source_ad_id = excluded.source_ad_id,
           source_duration_s = excluded.source_duration_s,
           source_thumb_url = excluded.source_thumb_url,
           product_name = excluded.product_name,
           video_model_id = excluded.video_model_id,
           voice_preset = excluded.voice_preset,
           status = excluded.status,
           progress_label = excluded.progress_label,
           nodes_json = excluded.nodes_json,
           updated_at = excluded.updated_at`
      ).bind(
        runId, projectId, batchLabel, sourceUrl, sourcePlatform, sourceTitle, sourceAdId, sourceDurationS,
        sourceThumbUrl, productUrl, productName, productThumbUrl, cloneCount, hookVariants,
        videoModelId, voicePreset, explainerStyleId, progressLabel, JSON.stringify(nodes), ts, ts
      ).run();

      // Queue real Antigravity MCP agent task ONLY when frames are not yet extracted (or explicitly requested)
      let jobId = null;
      if (!hasRealFrames || body.queueJob === true || body.queue_job === true) {
        jobId = `clonejob_${crypto.randomUUID().slice(0, 10)}`;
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
           VALUES (?, ?, 'CLONE', 'antigravity', ?, ?, ?, ?, 'queued', ?, ?, ?)`
        ).bind(
          jobId,
          projectId,
          hasRealFrames ? 'video_clone_keyframes' : 'video_clone_extract_real_frames',
          `${videoModelId} · VieNeu-TTS (${voicePreset})`,
          hasRealFrames
            ? `Generate 5 matching S0 clone keyframes (Node 05) from verified real extracted frames of ${sourceUrl} for ${productName}`
            : `Download real video ${sourceUrl} (${sourceAdId || sourcePlatform}), extract real FFmpeg keyframes + RMS waveform, upload real source clip, and push frames via chl_video_clone_run`,
          JSON.stringify({ runId, sourceAdId, sourceUrl, sourcePlatform, sourceTitle, productName, cloneCount, hookVariants, videoModelId, voicePreset, explainerStyleId, hasRealFrames }),
          authMode === 'api_token' ? 'api_token' : 'session_ui',
          ts,
          ts
        ).run();
      }

      const created = await env.AUTH_DB.prepare('SELECT * FROM video_clone_runs WHERE id = ?').bind(runId).first();
      const serialized = serializeRun(created);
      if (resolvedSourceVideoUrl) serialized.sourceVideoUrl = resolvedSourceVideoUrl;
      return json({
        ok: true,
        run: serialized,
        queuedJobId: jobId,
        message: hasRealFrames
          ? `Đã nạp ${extractedFrames.length} khung gốc thật từ FFmpeg (${runId}) — sẵn sàng đối chiếu 1-1 trước khi tạo khung S0.`
          : `Đã tạo phiên Bóc Khung Thật (${runId}) và xếp lệnh Antigravity Agent tải MP4 gốc + tách khung FFmpeg (Job: ${jobId}).`
      }, 201);
    }

    // 2.5 Queue Node 05 matching S0 keyframe generation explicitly after inspecting real source frames
    const approveMatch = /^\/([a-zA-Z0-9._:-]+)\/queue-keyframes$/u.exec(subPath);
    if (approveMatch && request.method === 'POST') {
      await ensureVideoCloneTables(env);
      const runId = approveMatch[1];
      const existing = await env.AUTH_DB.prepare('SELECT * FROM video_clone_runs WHERE id = ?').bind(runId).first();
      if (!existing) return json({ error: 'clone_run_not_found' }, 404);
      const nodes = safeParse(existing.nodes_json, []) || [];
      const n3 = nodes.find((n) => n.key === 'analyze');
      const hasRealFrames = Boolean(n3?.extracted && Array.isArray(n3?.scenes) && n3.scenes.some((s) => s.frameUrl));
      if (!hasRealFrames) {
        return json({ error: 'real_frames_required', message: 'Cần hoàn tất bóc khung gốc thật (Node 03 · FFmpeg) trước khi tạo khung S0 tương đồng.' }, 409);
      }
      const n5 = nodes.find((n) => n.key === 'keyframes');
      if (n5) {
        n5.status = 'running';
        n5.metric = `Đang xếp lệnh tạo ${n3.scenes.length} khung S0`;
      }
      const ts = nowSeconds();
      const jobId = `clonekf_${crypto.randomUUID().slice(0, 10)}`;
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
         VALUES (?, ?, 'CLONE', 'antigravity', 'video_clone_keyframes', ?, ?, ?, 'queued', ?, ?, ?)`
      ).bind(
        jobId,
        existing.project_id,
        `gpt-image-2.6-flare / nano-banana-3 · ${existing.video_model_id}`,
        `User approved real extracted frames of ${existing.source_title} (${runId}). Generate ${n3.scenes.length} matching S0 clone keyframes (Pass E++ locked) and push to Node 05`,
        JSON.stringify({ runId, sourceAdId: existing.source_ad_id, sourceUrl: existing.source_url, scenes: n3.scenes, productName: existing.product_name }),
        authMode === 'api_token' ? 'api_token' : 'session_ui',
        ts,
        ts
      ).run();
      const progressLabel = `4/8 node · Đã duyệt khung gốc → Đang chờ Agent tạo ${n3.scenes.length} khung S0 (Job ${jobId})`;
      await env.AUTH_DB.prepare(
        'UPDATE video_clone_runs SET status = ?, progress_label = ?, nodes_json = ?, updated_at = ? WHERE id = ?'
      ).bind('running', progressLabel, JSON.stringify(nodes), ts, runId).run();
      const updated = await env.AUTH_DB.prepare('SELECT * FROM video_clone_runs WHERE id = ?').bind(runId).first();
      return json({ ok: true, run: serializeRun(updated), queuedJobId: jobId, message: `Đã xếp lệnh tạo ${n3.scenes.length} khung S0 tương đồng theo ${n3.scenes.length} khung gốc thật (Job: ${jobId}).` });
    }

    // 2.6 Delete a clone run cleanly (DELETE /api/video-clone/:id)
    const delMatch = /^\/([a-zA-Z0-9._:-]+)$/u.exec(subPath);
    if (delMatch && request.method === 'DELETE') {
      await ensureVideoCloneTables(env);
      const runId = delMatch[1];
      await env.AUTH_DB.prepare('DELETE FROM video_clone_runs WHERE id = ?').bind(runId).run();
      return json({ ok: true, deletedId: runId });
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
        if (idx >= 0) {
          const patch = { ...body.nodePatch };
          if (body.nodeKey === 'source_video' && isGeneratedCloneAssetUrl(patch.thumbUrl)) {
            delete patch.thumbUrl;
          }
          if (body.nodeKey === 'analyze') {
            if (Array.isArray(patch.scenes)) patch.scenes = sanitizeExtractedFrames(patch.scenes);
            if (Array.isArray(patch.sourceFrameThumbs)) {
              patch.sourceFrameThumbs = patch.sourceFrameThumbs.filter((u) => u && !isGeneratedCloneAssetUrl(u)).slice(0, 12);
            }
          }
          if ((body.nodeKey === 'keyframes' || body.nodeKey === 'video_clips') && Array.isArray(patch.thumbs)) {
            patch.thumbs = patch.thumbs.filter(Boolean).slice(0, 12);
          }
          nodes[idx] = { ...nodes[idx], ...patch };
        }
      }
      const status = VALID_STATUSES.has(body.status) ? body.status : existing.status;
      const progressLabel = cleanStr(body.progressLabel || body.progress_label, 120) || existing.progress_label;
      const finalVideoId = cleanStr(body.finalVideoId || body.final_video_id, 96) || existing.final_video_id;
      const finalVideoUrl = cleanStr(body.finalVideoUrl || body.final_video_url, 300) || existing.final_video_url;
      const rawSourceThumbPatch = body.sourceThumbUrl ?? body.source_thumb_url;
      const nextSourceThumb = typeof rawSourceThumbPatch === 'string' && !isGeneratedCloneAssetUrl(rawSourceThumbPatch)
        ? (cleanStr(rawSourceThumbPatch, 300) || existing.source_thumb_url)
        : (isGeneratedCloneAssetUrl(existing.source_thumb_url) ? null : existing.source_thumb_url);
      const ts = nowSeconds();
      await env.AUTH_DB.prepare(
        `UPDATE video_clone_runs
            SET status = ?, progress_label = ?, nodes_json = ?, source_thumb_url = ?, final_video_id = ?, final_video_url = ?, updated_at = ?
          WHERE id = ?`
      ).bind(status, progressLabel, JSON.stringify(nodes), nextSourceThumb, finalVideoId, finalVideoUrl, ts, runId).run();
      const updated = await env.AUTH_DB.prepare('SELECT * FROM video_clone_runs WHERE id = ?').bind(runId).first();
      return json({ ok: true, run: serializeRun(updated) });
    }

    return json({ error: 'not_found' }, 404);
  } catch (error) {
    const status = Number.isInteger(error?.status) && error.status >= 400 && error.status <= 599 ? error.status : 500;
    return json({ error: error?.code || 'video_clone_error', message: error?.message || 'Video clone operation failed.' }, status);
  }
}
