/**
 * Pure zero-dependency Media Hygiene module (Cloudflare Workers + Node.js).
 *
 * Responsibilities:
 *  1. Strip non-pixel container metadata from exported PNG, JPEG, WebP, and MP4/MOV
 *     assets (PNG tEXt/iTXt/zTXt/eXIf/tIME/c2pa/caBX; JPEG APP1-APP15/EXIF/XMP/C2PA/COM
 *     while preserving ICC_PROFILE; WebP EXIF/XMP/C2PA/JUMB; MP4/MOV udta/meta/uuid/c2pa
 *     neutralized in-place to equal-size `free` boxes + standard VideoHandler/SoundHandler
 *     so chunk offsets stco/co64 stay 100% intact with zero re-encoding).
 *  2. Generate natural, human-friendly camera-roll filenames (`IMG_YYYYMMDD_XXXX.jpg`,
 *     `VID_YYYYMMDD_XXXX.mp4`) free of AI model slugs, job IDs, prompt IDs, clone tags,
 *     or internal pipeline tokens.
 *  3. Inspect binary buffers for residual software/AI metadata markers for automated QA.
 */

const PNG_SIG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PNG_KEEP_CHUNKS = new Set([
  'IHDR', 'PLTE', 'IDAT', 'IEND',
  'tRNS', 'gAMA', 'cHRM', 'sRGB', 'iCCP', 'sBIT', 'bKGD', 'pHYs',
  'acTL', 'fcTL', 'fdAT'
]);

const MP4_CONTAINER_BOXES = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'edts', 'dinf', 'mvex']);
const MP4_STRIP_BOXES = new Set(['udta', 'meta', 'uuid', 'c2pa', 'jumb', 'XMP_', 'ilst']);

const METADATA_SIGNAL_PATTERNS = Object.freeze([
  { id: 'c2pa_jumbf', re: /\b(?:c2pa|jumb|cai\.manifest|contentcredentials)\b/iu },
  { id: 'xmp_adobe', re: /(?:http:\/\/ns\.adobe\.com\/xap|<x:xmpmeta|photoshop:|tiff:software)/iu },
  { id: 'ffmpeg_lavf', re: /\b(?:lavf\d|lavc\d|ffmpeg|hyperframes|gpac|l-smash)\b/iu },
  { id: 'ai_vendor_tag', re: /\b(?:openai|gpt-image|dall-e|midjourney|stable diffusion|comfyui|apimart|muse-video|seedance|minimax|kling|runwayml|sora|gemini-omni|nano-banana|ai_generated|trainedalgorithmicmedia)\b/iu }
]);

const EXT_BY_MIME = Object.freeze({
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm'
});

function readUint32BE(bytes, off) {
  return ((bytes[off] << 24) | (bytes[off + 1] << 16) | (bytes[off + 2] << 8) | bytes[off + 3]) >>> 0;
}

function readUint32LE(bytes, off) {
  return (bytes[off] | (bytes[off + 1] << 8) | (bytes[off + 2] << 16) | (bytes[off + 3] << 24)) >>> 0;
}

function writeUint32LE(bytes, off, val) {
  bytes[off] = val & 0xff;
  bytes[off + 1] = (val >>> 8) & 0xff;
  bytes[off + 2] = (val >>> 16) & 0xff;
  bytes[off + 3] = (val >>> 24) & 0xff;
}

function readAscii(bytes, off, len) {
  let out = '';
  for (let i = 0; i < len && off + i < bytes.length; i += 1) {
    out += String.fromCharCode(bytes[off + i]);
  }
  return out;
}

function concatUint8(parts) {
  let total = 0;
  for (const p of parts) total += p.byteLength;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.byteLength;
  }
  return out;
}

function toUint8(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  return new Uint8Array(0);
}

/**
 * Strip all PNG metadata chunks (tEXt, iTXt, zTXt, eXIf, tIME, c2pa, caBX, etc.)
 * while preserving pixel data and color profile chunks losslessly.
 */
export function stripPngMetadata(rawInput) {
  const bytes = toUint8(rawInput);
  if (bytes.byteLength < 24) return { bytes, stripped: false, removedChunks: [] };
  for (let i = 0; i < 8; i += 1) {
    if (bytes[i] !== PNG_SIG[i]) return { bytes, stripped: false, removedChunks: [] };
  }

  const kept = [PNG_SIG];
  const removedChunks = [];
  let hasIhdr = false;
  let hasIdat = false;
  let hasIend = false;
  let off = 8;

  while (off + 12 <= bytes.byteLength) {
    const len = readUint32BE(bytes, off);
    const chunkTotal = 12 + len;
    if (len > bytes.byteLength || off + chunkTotal > bytes.byteLength) {
      return { bytes, stripped: false, removedChunks: [] };
    }
    const type = readAscii(bytes, off + 4, 4);
    if (type === 'IHDR') hasIhdr = true;
    if (type === 'IDAT') hasIdat = true;
    if (type === 'IEND') hasIend = true;

    if (PNG_KEEP_CHUNKS.has(type)) {
      kept.push(bytes.subarray(off, off + chunkTotal));
    } else {
      removedChunks.push(type);
    }
    off += chunkTotal;
    if (type === 'IEND') break;
  }

  if (!hasIhdr || !hasIdat || !hasIend) {
    return { bytes, stripped: false, removedChunks: [] };
  }
  if (!removedChunks.length) {
    return { bytes, stripped: false, removedChunks: [] };
  }
  return { bytes: concatUint8(kept), stripped: true, removedChunks };
}

/**
 * Strip JPEG EXIF, XMP, C2PA/JUMBF, IPTC, Photoshop, and COM comments losslessly,
 * while preserving JFIF APP0 and ICC_PROFILE APP2 color profiles.
 */
export function stripJpegMetadata(rawInput) {
  const bytes = toUint8(rawInput);
  if (bytes.byteLength < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return { bytes, stripped: false, removedChunks: [] };
  }

  const kept = [bytes.subarray(0, 2)];
  const removedChunks = [];
  let off = 2;
  let sawSos = false;

  while (off + 2 <= bytes.byteLength) {
    // Skip any 0xFF fill bytes before marker
    while (off < bytes.byteLength && bytes[off] === 0xff && off + 1 < bytes.byteLength && bytes[off + 1] === 0xff) {
      off += 1;
    }
    if (off + 2 > bytes.byteLength || bytes[off] !== 0xff) {
      return { bytes, stripped: false, removedChunks: [] };
    }
    const marker = bytes[off + 1];

    // EOI or standalone markers (RST0-RST7, TEM)
    if (marker === 0xd9) {
      kept.push(bytes.subarray(off, off + 2));
      off += 2;
      break;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      kept.push(bytes.subarray(off, off + 2));
      off += 2;
      continue;
    }

    if (off + 4 > bytes.byteLength) return { bytes, stripped: false, removedChunks: [] };
    const segLen = (bytes[off + 2] << 8) | bytes[off + 3];
    if (segLen < 2 || off + 2 + segLen > bytes.byteLength) {
      return { bytes, stripped: false, removedChunks: [] };
    }

    // Start of Scan: copy header + entire compressed entropy stream through EOI
    if (marker === 0xda) {
      sawSos = true;
      kept.push(bytes.subarray(off));
      break;
    }

    const segEnd = off + 2 + segLen;
    const isComment = marker === 0xfe;
    const isApp = marker >= 0xe0 && marker <= 0xef;

    let keepSeg = true;
    if (isComment) {
      keepSeg = false;
      removedChunks.push('COM');
    } else if (isApp) {
      const appIdx = marker - 0xe0;
      const sig = readAscii(bytes, off + 4, Math.min(14, segLen - 2));
      if (marker === 0xe0 && sig.startsWith('JFIF\0')) {
        keepSeg = true;
      } else if (marker === 0xe2 && sig.startsWith('ICC_PROFILE\0')) {
        keepSeg = true;
      } else {
        keepSeg = false;
        removedChunks.push(`APP${appIdx}`);
      }
    }

    if (keepSeg) kept.push(bytes.subarray(off, segEnd));
    off = segEnd;
  }

  if (!sawSos || !removedChunks.length) {
    return { bytes, stripped: false, removedChunks: [] };
  }
  return { bytes: concatUint8(kept), stripped: true, removedChunks };
}

/**
 * Strip WebP EXIF, XMP, and C2PA/JUMB RIFF chunks and clear VP8X metadata flags.
 */
export function stripWebpMetadata(rawInput) {
  const bytes = toUint8(rawInput);
  if (bytes.byteLength < 20 || readAscii(bytes, 0, 4) !== 'RIFF' || readAscii(bytes, 8, 4) !== 'WEBP') {
    return { bytes, stripped: false, removedChunks: [] };
  }

  const keptChunks = [];
  const removedChunks = [];
  let off = 12;

  while (off + 8 <= bytes.byteLength) {
    const fourCC = readAscii(bytes, off, 4);
    const size = readUint32LE(bytes, off + 4);
    const paddedSize = size + (size & 1);
    if (off + 8 + paddedSize > bytes.byteLength) {
      return { bytes, stripped: false, removedChunks: [] };
    }
    const upper = fourCC.trim().toUpperCase();
    if (upper === 'EXIF' || upper === 'XMP' || upper === 'C2PA' || upper === 'JUMB') {
      removedChunks.push(fourCC.trim());
    } else {
      const chunkCopy = bytes.slice(off, off + 8 + paddedSize);
      if (fourCC === 'VP8X' && size >= 10) {
        // Clear bit 3 (EXIF = 0x08) and bit 2 (XMP = 0x04)
        chunkCopy[8] = chunkCopy[8] & ~(0x08 | 0x04);
      }
      keptChunks.push(chunkCopy);
    }
    off += 8 + paddedSize;
  }

  if (!removedChunks.length || !keptChunks.length) {
    return { bytes, stripped: false, removedChunks: [] };
  }

  let bodyBytes = 4; // 'WEBP'
  for (const c of keptChunks) bodyBytes += c.byteLength;
  const header = new Uint8Array(12);
  header.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  writeUint32LE(header, 4, bodyBytes);
  header.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP
  return { bytes: concatUint8([header, ...keptChunks]), stripped: true, removedChunks };
}

/**
 * Safe in-place ISO BMFF (MP4/MOV) metadata neutralizer:
 *  - Overwrites `udta`, `meta`, `uuid` (XMP/C2PA), `c2pa`, `jumb` boxes with equal-length
 *    zero-filled `free` boxes so EVERY `stco`/`co64` media offset stays 100% untouched.
 *  - Replaces software encoder strings inside `hdlr` handler_name (e.g. Lavf/FFmpeg/HyperFrames)
 *    with standard camera-style `VideoHandler` / `SoundHandler` padded to exact byte length.
 */
export function stripMp4Metadata(rawInput) {
  const src = toUint8(rawInput);
  if (src.byteLength < 16) return { bytes: src, stripped: false, removedChunks: [] };

  // Check ISO BMFF signature (ftyp, moov, free, wide, mdat)
  const firstType = readAscii(src, 4, 4);
  if (!['ftyp', 'moov', 'free', 'wide', 'mdat', 'skip'].includes(firstType)) {
    return { bytes: src, stripped: false, removedChunks: [] };
  }

  const out = src.slice();
  const removedChunks = [];

  function walkBoxes(start, end, depth = 0) {
    if (depth > 8) return;
    let pos = start;
    while (pos + 8 <= end) {
      let boxSize = readUint32BE(out, pos);
      const boxType = readAscii(out, pos + 4, 4);
      let headerLen = 8;

      if (boxSize === 1) {
        if (pos + 16 > end) break;
        const hi = readUint32BE(out, pos + 8);
        const lo = readUint32BE(out, pos + 12);
        boxSize = hi * 4294967296 + lo;
        headerLen = 16;
      } else if (boxSize === 0) {
        boxSize = end - pos;
      }

      if (boxSize < headerLen || pos + boxSize > end) break;

      if (MP4_STRIP_BOXES.has(boxType)) {
        // Convert box in-place to `free` and zero-fill payload (zero offset shift!)
        out[pos + 4] = 0x66; // 'f'
        out[pos + 5] = 0x72; // 'r'
        out[pos + 6] = 0x65; // 'e'
        out[pos + 7] = 0x65; // 'e'
        out.fill(0, pos + headerLen, pos + boxSize);
        removedChunks.push(boxType);
      } else if (boxType === 'hdlr' && boxSize > headerLen + 24) {
        // FullBox: version(1)+flags(3)+pre_defined(4)+handler_type(4)+reserved(12)+name(...)
        const hType = readAscii(out, pos + headerLen + 8, 4);
        const nameOff = pos + headerLen + 24;
        const nameLen = (pos + boxSize) - nameOff;
        const currentName = readAscii(out, nameOff, nameLen).replace(/\0+$/u, '');
        const cleanTarget = hType === 'vide' ? 'VideoHandler' : hType === 'soun' ? 'SoundHandler' : '';
        if (cleanTarget && currentName && currentName !== cleanTarget && /lavf|ffmpeg|gpac|hyperframes|l-smash|ai|muse|seedance|openai|iso media/iu.test(currentName)) {
          out.fill(0, nameOff, pos + boxSize);
          const maxWrite = Math.min(cleanTarget.length, Math.max(0, nameLen - 1));
          for (let i = 0; i < maxWrite; i += 1) {
            out[nameOff + i] = cleanTarget.charCodeAt(i);
          }
          removedChunks.push(`hdlr:${hType}`);
        }
      } else if (MP4_CONTAINER_BOXES.has(boxType)) {
        walkBoxes(pos + headerLen, pos + boxSize, depth + 1);
      }

      pos += boxSize;
    }
  }

  walkBoxes(0, out.byteLength, 0);
  if (!removedChunks.length) {
    return { bytes: src, stripped: false, removedChunks: [] };
  }
  return { bytes: out, stripped: true, removedChunks };
}

/**
 * Dispatch lossless metadata stripping by MIME type (or magic bytes fallback).
 */
export function sanitizeMediaBytes(rawInput, mimeType = '') {
  const bytes = toUint8(rawInput);
  const ct = String(mimeType || '').split(';')[0].trim().toLowerCase();
  if (ct === 'image/png' || (bytes.byteLength >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50)) {
    return stripPngMetadata(bytes);
  }
  if (ct === 'image/jpeg' || ct === 'image/jpg' || (bytes.byteLength >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8)) {
    return stripJpegMetadata(bytes);
  }
  if (ct === 'image/webp' || (bytes.byteLength >= 12 && readAscii(bytes, 0, 4) === 'RIFF' && readAscii(bytes, 8, 4) === 'WEBP')) {
    return stripWebpMetadata(bytes);
  }
  if (ct === 'video/mp4' || ct === 'video/quicktime' || (bytes.byteLength >= 12 && ['ftyp', 'moov'].includes(readAscii(bytes, 4, 4)))) {
    return stripMp4Metadata(bytes);
  }
  return { bytes, stripped: false, removedChunks: [] };
}

/**
 * Scan binary header/metadata zones for residual AI/encoder/C2PA/XMP signatures.
 * Scans the first 256 KiB and last 256 KiB (where PNG/JPEG/WebP/MP4 moov metadata lives).
 */
export function inspectMediaMetadataSignals(rawInput) {
  const bytes = toUint8(rawInput);
  if (!bytes.byteLength) return { clean: true, signals: [] };

  const windowSize = 262_144;
  const segments = bytes.byteLength <= windowSize * 2
    ? [bytes]
    : [bytes.subarray(0, windowSize), bytes.subarray(bytes.byteLength - windowSize)];

  let asciiText = '';
  for (const seg of segments) {
    let chunk = '';
    for (let i = 0; i < seg.length; i += 1) {
      const b = seg[i];
      chunk += (b >= 32 && b <= 126) ? String.fromCharCode(b) : ' ';
    }
    asciiText += `${chunk} `;
  }

  const signals = [];
  for (const pat of METADATA_SIGNAL_PATTERNS) {
    const m = pat.re.exec(asciiText);
    if (m) {
      signals.push({ id: pat.id, match: m[0].slice(0, 64) });
    }
  }
  return { clean: signals.length === 0, signals };
}

function stableHashInt(seed) {
  const str = String(seed || 'media');
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Generate a natural, camera-roll-style filename with ZERO AI/model/job/clone/template markers.
 * Example: `VID_20261221_4827.mp4`, `IMG_20261221_7319.png`
 */
export function buildNaturalAssetFilename({
  mediaType = 'image',
  mimeType = '',
  createdAt = null,
  seed = '',
  index = 0
} = {}) {
  const ct = String(mimeType || '').split(';')[0].trim().toLowerCase();
  const isVideo = String(mediaType || '').toLowerCase() === 'video' || ct.startsWith('video/');
  const ext = EXT_BY_MIME[ct] || (isVideo ? 'mp4' : 'png');
  const prefix = isVideo ? 'VID' : 'IMG';

  // Use Asia/Bangkok (+07:00) calendar date so filenames match VN team upload dates naturally
  const epochMs = Number(createdAt) > 1_000_000_000_000
    ? Number(createdAt)
    : Number(createdAt) > 1_000_000_000
      ? Number(createdAt) * 1000
      : Date.now();
  const vnDate = new Date(epochMs + 7 * 3600 * 1000);
  const yyyy = vnDate.getUTCFullYear();
  const mm = String(vnDate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(vnDate.getUTCDate()).padStart(2, '0');

  const seq = 1000 + (stableHashInt(`${seed}|${index}|${ext}`) % 9000);
  return `${prefix}_${yyyy}${mm}${dd}_${seq}.${ext}`;
}
