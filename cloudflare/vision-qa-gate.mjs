/**
 * Mandatory Automated Vision QA Gate (v0.35.0)
 *
 * Inspects newly generated product images BEFORE:
 *  (1) saving them as `qa_verdict='pass'` into `golden_prompt_library`, AND
 *  (2) spending Stage 2 budget on video generation (`Omni Flash 1.2` / `MiniMax H3 2K`).
 *
 * Uses KIE.ai Claude Opus 5.5 Vision (`POST https://api.kie.ai/anthropic/v1/messages`)
 * with OpenRouter Gemini Vision fallback (`POST https://openrouter.ai/api/v1/chat/completions`).
 * Cost: ~$0.01–$0.02 per check — prevents $0.84–$1.28 wasted video renders & poisoned golden prompts.
 */

import { validateProviderAssetUrl } from '../integrations/media-providers.mjs';
import { withProviderCredentials } from './provider-credentials.mjs';

const KIE_ANTHROPIC_URL = 'https://api.kie.ai/anthropic/v1/messages';
const OPENROUTER_CHAT_URL = 'https://openrouter.ai/api/v1/chat/completions';
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

function bytesToBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function parseDataUrl(dataUrl) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/u.exec(String(dataUrl || ''));
  if (!m) return null;
  return { mediaType: m[1], base64: m[2] };
}

async function fetchCandidateImageBase64(env, jobRow) {
  let result = {};
  try { result = JSON.parse(jobRow.result_json || '{}') || {}; } catch {}

  if (result.inline?.[0]) {
    const item = result.inline[0];
    let base64 = item.base64;
    if (item.chunked) {
      const chunks = (await env.AUTH_DB.prepare(
        'SELECT base64_chunk FROM media_result_chunks WHERE job_id=? AND asset_index=0 ORDER BY chunk_index'
      ).bind(jobRow.id).all()).results ?? [];
      base64 = chunks.map((c) => c.base64_chunk).join('');
    }
    if (base64) return { mediaType: item.mediaType || 'image/png', base64 };
  }

  const candidateUrl = result.urls?.[0];
  if (!candidateUrl) throw new Error('Generated image URL is missing from job result.');
  const checked = validateProviderAssetUrl(jobRow.provider, candidateUrl);
  const res = await fetch(checked.toString(), { redirect: 'manual' });
  if (!res.ok) throw new Error(`Could not download generated asset for Vision QA (HTTP ${res.status}).`);
  const ct = (res.headers.get('Content-Type') || 'image/png').split(';')[0].trim().toLowerCase();
  const mediaType = ['image/png', 'image/jpeg', 'image/webp'].includes(ct) ? ct : 'image/png';
  const buf = new Uint8Array(await res.arrayBuffer());
  if (!buf.byteLength || buf.byteLength > MAX_IMAGE_BYTES) {
    throw new Error('Generated asset exceeded Vision QA size limit (8 MB).');
  }
  return { mediaType, base64: bytesToBase64(buf) };
}

function buildInspectorPrompt(productTruth = {}, conceptId = 'C01') {
  const identity = productTruth.identity || 'Single-sided bamboo bath brush';
  const orientation = productTruth.use_orientation || {};
  const failCond = orientation.failCondition || orientation.fail_condition || 'double-sided bristles, inverted brush head, detachable seam, stubby handle';
  const mustKeep = Array.isArray(productTruth.must_keep) ? productTruth.must_keep.slice(0, 6).join('; ') : '';

  return [
    `You are a RUTHLESS RED-TEAM PRODUCT ACCURACY QA INSPECTOR auditing generated e-commerce photo for Concept ${conceptId}.`,
    `REAL PRODUCT GROUND TRUTH: ${identity}`,
    mustKeep ? `MUST KEEP: ${mustKeep}` : '',
    orientation.contactFace ? `WORKING/CONTACT FACE: ${orientation.contactFace}` : '',
    orientation.oppositeFace ? `OPPOSITE/BACK FACE: ${orientation.oppositeFace}` : '',
    `HARD FAIL CONDITIONS: ${failCond}`,
    '',
    'The FIRST image(s) are REAL S0 GROUND-TRUTH PRODUCT PHOTOS. The LAST image labeled CANDIDATE is the AI-generated output you must audit.',
    '',
    'Inspect the CANDIDATE image pixel-by-pixel with ZERO leniency. Check EVERY ONE of these 5 gates:',
    '1. double_sided_bristles (HARD FAIL): Look closely at BOTH sides of the brush head / product head. Are there bristles on BOTH the top/back face AND the bottom/contact face? Even a small patch or full circular bristle pad pasted onto the top wood cap while bristles also touch the tomato/skin below = INSTANT HARD FAIL!',
    '2. inverted_orientation (HARD FAIL): Is the working bristle face facing AWAY from the skin/tomato while the smooth wood back touches the target? = INSTANT HARD FAIL!',
    '3. broken_geometry_or_seam (HARD FAIL): Is the handle stubby/short (<2.3x head width), curved instead of straight, showing a fake detachable seam/joint, or warped head shape (narrow oval instead of round)? = HARD FAIL!',
    '4. packaging_mismatch (HARD FAIL): If ANY retail box/packaging appears in the CANDIDATE image, compare it STRICTLY against the REAL PACKAGING S0 REFERENCE: (a) shape/aspect ratio MUST match the tall slim vertical white rectangular box (~3.5:1 height-to-width, NEVER a short square cube!), (b) graphics & text MUST match the real box (terracotta oval leaf emblem + "Tinh Mơ", "SƯƠNG MỀM", slate-blue & terracotta bottom waves — ZERO invented human faces, ZERO brown cardboard lids, ZERO garbled Vietnamese text). If a box appears distorted or hallucinated = INSTANT HARD FAIL!',
    '5. missing_signature_details: Missing white collar ring, wrong wood color, missing tail jute wrap, or hand gripping wrong place (neck instead of tail jute wrap).',
    '6. artifacts_or_bad_text: Foreign unrequested bottles/props, mangled hands/fingers, or garbled AI text.',
    '',
    'Return ONLY valid compact JSON (no markdown fences):',
    '{"pass":false,"score":0,"hardFails":["double_sided_bristles"],"defects":["exact description of what is wrong in Vietnamese"],"retryDirective":"exact English camera & anatomy fix for regeneration"}'
  ].filter(Boolean).join('\n');
}

function extractJsonObject(text) {
  const raw = String(text || '').trim();
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1].trim() : raw;
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('Vision QA returned non-JSON output.');
  return JSON.parse(body.slice(start, end + 1));
}

async function callKieOpusVision(apiKey, promptText, refImages, candidateImg) {
  const content = [];
  refImages.forEach((img, idx) => {
    content.push({ type: 'text', text: `REAL S0 REFERENCE #${idx + 1} (${img.label}):` });
    content.push({ type: 'image', source: { type: 'base64', media_type: img.mediaType, data: img.base64 } });
  });
  content.push({ type: 'text', text: 'CANDIDATE GENERATED IMAGE TO AUDIT:' });
  content.push({ type: 'image', source: { type: 'base64', media_type: candidateImg.mediaType, data: candidateImg.base64 } });
  content.push({ type: 'text', text: promptText });

  const res = await fetch(KIE_ANTHROPIC_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'anthropic-version': '2023-06-01',
      Accept: 'application/json'
    },
    body: JSON.stringify({
      model: 'claude-opus-5-5',
      max_tokens: 700,
      temperature: 0,
      messages: [{ role: 'user', content }]
    })
  });
  if (!res.ok) {
    const errText = (await res.text().catch(() => '')).slice(0, 220);
    throw new Error(`KIE Opus Vision HTTP ${res.status}: ${errText}`);
  }
  const payload = await res.json();
  const txt = (payload?.content || []).filter((b) => b?.type === 'text').map((b) => b.text).join('\n');
  return { parsed: extractJsonObject(txt), inspectorModel: 'kie:claude-opus-5-5' };
}

async function callOpenRouterVision(apiKey, promptText, refImages, candidateImg) {
  const content = [];
  refImages.forEach((img, idx) => {
    content.push({ type: 'text', text: `REAL S0 REFERENCE #${idx + 1} (${img.label}):` });
    content.push({ type: 'image_url', image_url: { url: `data:${img.mediaType};base64,${img.base64}` } });
  });
  content.push({ type: 'text', text: 'CANDIDATE GENERATED IMAGE TO AUDIT:' });
  content.push({ type: 'image_url', image_url: { url: `data:${candidateImg.mediaType};base64,${candidateImg.base64}` } });
  content.push({ type: 'text', text: promptText });

  const res = await fetch(OPENROUTER_CHAT_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify({
      model: 'google/gemini-2.5-flash',
      max_tokens: 700,
      temperature: 0,
      messages: [{ role: 'user', content }]
    })
  });
  if (!res.ok) {
    const errText = (await res.text().catch(() => '')).slice(0, 220);
    throw new Error(`OpenRouter Vision HTTP ${res.status}: ${errText}`);
  }
  const payload = await res.json();
  const txt = payload?.choices?.[0]?.message?.content || '';
  return { parsed: extractJsonObject(txt), inspectorModel: 'openrouter:google/gemini-2.5-flash' };
}

export async function runVisionQaGate(env, jobId, projectId, conceptId = 'C01') {
  const jobRow = await env.AUTH_DB.prepare('SELECT * FROM media_runtime_jobs WHERE id=? AND project_id=?').bind(jobId, projectId).first();
  if (!jobRow) throw new Error(`Media job ${jobId} not found.`);
  if (jobRow.media_type !== 'image') {
    return { pass: true, skipped: true, reason: 'video_frame_qa_not_applicable', score: 100, hardFails: [], defects: [], retryDirective: '' };
  }
  if (jobRow.status !== 'complete') throw new Error(`Media job ${jobId} is not complete (${jobRow.status}).`);

  const [packRow, sourceRows] = await Promise.all([
    env.AUTH_DB.prepare('SELECT pack_json FROM ahmc_concept_packs WHERE project_id=? ORDER BY created_at DESC, rowid DESC LIMIT 1').bind(projectId).first().catch(() => null),
    env.AUTH_DB.prepare('SELECT source_slot, kind, filename, data_url FROM workflow_sources WHERE project_id=? ORDER BY source_slot ASC').bind(projectId).all().then((r) => r?.results ?? []).catch(() => [])
  ]);

  let productTruth = {};
  try { productTruth = JSON.parse(packRow?.pack_json || '{}')?.product_truth || {}; } catch {}

  // Pick 1 smooth back-face S0 + 1 front-face S0 + 1 official standing packaging S0 so Vision QA audits BOTH brush & box!
  const backSrc = sourceRows.find((s) => /backface|back_face|handscale/i.test(s.filename || ''));
  const frontSrc = sourceRows.find((s) => /front|roundhead/i.test(s.filename || '')) || sourceRows.find((s) => s.kind === 'product');
  const boxSrc = [...sourceRows].reverse().find((s) => s.kind === 'packaging' && /box_standing|suongmem/i.test(s.filename || ''))
    || [...sourceRows].reverse().find((s) => s.kind === 'packaging');
  const refImages = [];
  if (backSrc) {
    const parsed = parseDataUrl(backSrc.data_url);
    if (parsed) refImages.push({ ...parsed, label: `BACK FACE (${backSrc.filename}) — 100% smooth bare wood, NO bristles` });
  }
  if (frontSrc && frontSrc !== backSrc) {
    const parsed = parseDataUrl(frontSrc.data_url);
    if (parsed) refImages.push({ ...parsed, label: `FRONT FACE (${frontSrc.filename}) — single-sided bristles + 4mm white collar` });
  }
  if (boxSrc) {
    const parsed = parseDataUrl(boxSrc.data_url);
    if (parsed) refImages.push({ ...parsed, label: `OFFICIAL PACKAGING BOX (${boxSrc.filename}) — tall slim vertical matte-white rectangular box (height ~3.5x width), NO human face, NO short square cube` });
  }

  const candidateImg = await fetchCandidateImageBase64(env, jobRow);
  const promptText = buildInspectorPrompt(productTruth, conceptId);

  const credEnv = await withProviderCredentials(env, ['kie', 'openrouter']);
  const kieKey = String(credEnv.KIE_API_KEY || '').trim();
  const orKey = String(credEnv.OPENROUTER_API_KEY || '').trim();

  let verdict = null;
  let lastErr = null;
  if (kieKey.length >= 16) {
    try { verdict = await callKieOpusVision(kieKey, promptText, refImages, candidateImg); } catch (e) { lastErr = e; }
  }
  if (!verdict && orKey.length >= 16) {
    try { verdict = await callOpenRouterVision(orKey, promptText, refImages, candidateImg); } catch (e) { lastErr = e; }
  }
  if (!verdict) {
    // Fail-closed: never silently pass when Vision QA cannot inspect!
    return {
      pass: false,
      score: 0,
      hardFails: ['vision_qa_unavailable'],
      defects: [`Không thể chạy Vision QA Inspector (${lastErr?.message || 'missing KIE/OpenRouter key'}). Chặn mặc định để tránh tốn tiền video khi chưa kiểm ảnh.`],
      retryDirective: '',
      inspectorModel: 'fail_closed',
      checkedAt: Math.floor(Date.now() / 1000)
    };
  }

  const p = verdict.parsed || {};
  const hardFails = Array.isArray(p.hardFails) ? p.hardFails.map(String).filter(Boolean) : [];
  const defects = Array.isArray(p.defects) ? p.defects.map(String).filter(Boolean) : [];
  const score = Number.isFinite(Number(p.score)) ? Math.max(0, Math.min(100, Math.round(Number(p.score)))) : 0;
  const pass = p.pass === true && hardFails.length === 0 && score >= 80;

  return {
    pass,
    score,
    hardFails,
    defects,
    retryDirective: typeof p.retryDirective === 'string' ? p.retryDirective.slice(0, 600) : '',
    inspectorModel: verdict.inspectorModel,
    checkedAt: Math.floor(Date.now() / 1000)
  };
}
