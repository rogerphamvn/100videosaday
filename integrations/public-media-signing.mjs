/**
 * HMAC-SHA256 short-lived signed public URLs for Hook Lab media assets.
 * Uses WebCrypto (globalThis.crypto.subtle) so identical code runs in both
 * Cloudflare Workers and Node 22+ MCP servers with zero external dependencies.
 *
 * Security invariants:
 * - Never embeds EVG_TOKEN in URLs.
 * - Strict expiry cap (max 7 days / 168h).
 * - Constant-time signature verification.
 * - Strictly scoped by (kind, id, index, exp) — a signature for video A cannot read video B.
 */

const encoder = new TextEncoder();
export const MAX_PUBLIC_MEDIA_TTL_SECONDS = 7 * 24 * 3600;
export const DEFAULT_PUBLIC_MEDIA_TTL_HOURS = 48;

function bytesToBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/u, '');
}

async function importHmacKey(secret) {
  const clean = String(secret || '').trim();
  if (!clean) throw new Error('Signing secret (EVG_TOKEN) is required.');
  return await globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(clean),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
}

function buildCanonicalPayload({ kind, id, index = 0, exp }) {
  const cleanKind = String(kind || '').trim();
  const cleanId = String(id || '').trim();
  const expInt = Number(exp);
  if (!cleanId || !Number.isInteger(expInt) || expInt <= 0) {
    throw new Error('Invalid signing parameters.');
  }
  if (cleanKind === 'edited-video-stream') {
    return `edited-video-stream:${cleanId}:${expInt}`;
  }
  if (cleanKind === 'media-job-asset') {
    const idxInt = Number(index);
    if (!Number.isInteger(idxInt) || idxInt < 0 || idxInt > 99) {
      throw new Error('Invalid asset index.');
    }
    return `media-job-asset:${cleanId}:${idxInt}:${expInt}`;
  }
  throw new Error(`Unsupported signed media kind: ${cleanKind}`);
}

export async function signPublicMediaToken({ kind, id, index = 0, exp, secret }) {
  const payload = buildCanonicalPayload({ kind, id, index, exp });
  const key = await importHmacKey(secret);
  const mac = await globalThis.crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return bytesToBase64Url(new Uint8Array(mac));
}

export async function verifyPublicMediaToken({ kind, id, index = 0, exp, sig, secret, nowSec = Math.floor(Date.now() / 1000) }) {
  const cleanSig = String(sig || '').trim();
  const expInt = Number(exp);
  if (!cleanSig || !/^[A-Za-z0-9_-]{32,128}$/u.test(cleanSig)) {
    return { ok: false, reason: 'signature_malformed' };
  }
  if (!Number.isInteger(expInt) || expInt <= nowSec) {
    return { ok: false, reason: 'signature_expired' };
  }
  if (expInt > nowSec + MAX_PUBLIC_MEDIA_TTL_SECONDS + 300) {
    return { ok: false, reason: 'expiry_exceeds_max_ttl' };
  }
  const expected = await signPublicMediaToken({ kind, id, index, exp: expInt, secret });
  const a = encoder.encode(cleanSig);
  const b = encoder.encode(expected);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0 ? { ok: true, exp: expInt } : { ok: false, reason: 'signature_mismatch' };
}

export function clampTtlHours(ttlHours) {
  const n = Number(ttlHours);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_PUBLIC_MEDIA_TTL_HOURS;
  return Math.max(1, Math.min(168, Math.round(n)));
}

export async function buildSignedPublicStreamUrl({ baseUrl, videoId, secret, ttlHours = DEFAULT_PUBLIC_MEDIA_TTL_HOURS, nowSec = Math.floor(Date.now() / 1000) }) {
  const base = String(baseUrl || '').replace(/\/+$/u, '');
  const cleanId = String(videoId || '').trim();
  const clampedHours = clampTtlHours(ttlHours);
  const exp = nowSec + clampedHours * 3600;
  const sig = await signPublicMediaToken({ kind: 'edited-video-stream', id: cleanId, exp, secret });
  const qs = `exp=${exp}&sig=${encodeURIComponent(sig)}`;
  return {
    url: `${base}/api/public/edited-videos/${encodeURIComponent(cleanId)}/stream?${qs}`,
    downloadUrl: `${base}/api/public/edited-videos/${encodeURIComponent(cleanId)}/stream?download=1&${qs}`,
    expiresAt: exp,
    expiresAtIso: new Date(exp * 1000).toISOString(),
    ttlHours: clampedHours
  };
}

export async function buildSignedPublicAssetUrl({ baseUrl, jobId, assetIndex = 0, secret, ttlHours = DEFAULT_PUBLIC_MEDIA_TTL_HOURS, nowSec = Math.floor(Date.now() / 1000) }) {
  const base = String(baseUrl || '').replace(/\/+$/u, '');
  const cleanId = String(jobId || '').trim();
  const idx = Math.max(0, Math.min(99, Number(assetIndex) || 0));
  const clampedHours = clampTtlHours(ttlHours);
  const exp = nowSec + clampedHours * 3600;
  const sig = await signPublicMediaToken({ kind: 'media-job-asset', id: cleanId, index: idx, exp, secret });
  const qs = `exp=${exp}&sig=${encodeURIComponent(sig)}`;
  return {
    url: `${base}/api/public/media/assets/${encodeURIComponent(cleanId)}/${idx}?${qs}`,
    expiresAt: exp,
    expiresAtIso: new Date(exp * 1000).toISOString(),
    ttlHours: clampedHours
  };
}
