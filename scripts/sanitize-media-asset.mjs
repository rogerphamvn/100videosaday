#!/usr/bin/env node
/**
 * Local Media Asset Hygiene CLI:
 *  - Strips ALL container/software/AI metadata (FFmpeg bitexact remux for MP4/MOV
 *    + binary lossless chunk/box strip via integrations/media-hygiene.mjs).
 *  - Verifies zero residual AI/FFmpeg/C2PA/XMP signals via inspectMediaMetadataSignals.
 *  - Exports with a clean, natural camera-roll filename (VID_YYYYMMDD_XXXX.mp4 / IMG_YYYYMMDD_XXXX.jpg).
 *
 * Usage:
 *   node scripts/sanitize-media-asset.mjs <inputFile> [--out <outputFile>] [--natural-dir <dir>] [--in-place]
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  buildNaturalAssetFilename,
  inspectMediaMetadataSignals,
  sanitizeMediaBytes
} from '../integrations/media-hygiene.mjs';

const MIME_BY_EXT = {
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp'
};

function parseArgs(argv) {
  const args = { input: '', out: '', naturalDir: '', inPlace: false, seed: '' };
  for (let i = 2; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--out' && argv[i + 1]) { args.out = argv[++i]; continue; }
    if (a === '--natural-dir' && argv[i + 1]) { args.naturalDir = argv[++i]; continue; }
    if (a === '--seed' && argv[i + 1]) { args.seed = argv[++i]; continue; }
    if (a === '--in-place') { args.inPlace = true; continue; }
    if (!args.input && !a.startsWith('--')) args.input = a;
  }
  return args;
}

const opts = parseArgs(process.argv);
if (!opts.input) {
  console.error('Usage: node scripts/sanitize-media-asset.mjs <inputFile> [--out <outputFile>] [--natural-dir <dir>] [--in-place]');
  process.exit(1);
}

const inputPath = path.resolve(opts.input);
if (!fs.existsSync(inputPath)) {
  console.error(`Input file not found: ${inputPath}`);
  process.exit(1);
}

const ext = path.extname(inputPath).toLowerCase();
const mimeType = MIME_BY_EXT[ext] || '';
const isVideo = mimeType.startsWith('video/');
const stat = fs.statSync(inputPath);
const naturalName = buildNaturalAssetFilename({
  mediaType: isVideo ? 'video' : 'image',
  mimeType,
  createdAt: Math.floor(stat.mtimeMs / 1000),
  seed: opts.seed || path.basename(inputPath)
});

let workingPath = inputPath;
let tmpFfmpegPath = '';

// Step 1: For MP4/MOV, run lossless FFmpeg bitexact remux to drop all global/stream/chapter metadata first
if (isVideo && (ext === '.mp4' || ext === '.mov')) {
  tmpFfmpegPath = `${inputPath}.hygiene_tmp${ext}`;
  try {
    execFileSync('ffmpeg', [
      '-y', '-v', 'error',
      '-i', inputPath,
      '-map', '0:v',
      '-map', '0:a?',
      '-map_metadata', '-1',
      '-map_chapters', '-1',
      '-fflags', '+bitexact',
      '-flags:v', '+bitexact',
      '-flags:a', '+bitexact',
      '-metadata:s:v:0', 'handler_name=VideoHandler',
      '-metadata:s:a:0', 'handler_name=SoundHandler',
      '-c', 'copy',
      '-movflags', '+faststart',
      tmpFfmpegPath
    ], { stdio: 'pipe' });
    workingPath = tmpFfmpegPath;
  } catch (err) {
    if (fs.existsSync(tmpFfmpegPath)) fs.rmSync(tmpFfmpegPath, { force: true });
    tmpFfmpegPath = '';
    // Fall back gracefully to pure binary MP4 box sanitizer
  }
}

// Step 2: Run binary container sanitizer pass (strips any leftover udta/meta/uuid/c2pa/tEXt/iTXt/eXIf/EXIF/XMP/COM)
const rawBytes = new Uint8Array(fs.readFileSync(workingPath));
const beforeSignals = inspectMediaMetadataSignals(new Uint8Array(fs.readFileSync(inputPath)));
const sanitized = sanitizeMediaBytes(rawBytes, mimeType);
const afterSignals = inspectMediaMetadataSignals(sanitized.bytes);

if (tmpFfmpegPath && fs.existsSync(tmpFfmpegPath)) {
  fs.rmSync(tmpFfmpegPath, { force: true });
}

const outPath = opts.out
  ? path.resolve(opts.out)
  : opts.inPlace
    ? inputPath
    : path.join(path.dirname(inputPath), naturalName);

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, sanitized.bytes);

let naturalCopyPath = null;
if (opts.naturalDir) {
  const nDir = path.resolve(opts.naturalDir);
  fs.mkdirSync(nDir, { recursive: true });
  naturalCopyPath = path.join(nDir, naturalName);
  if (path.resolve(naturalCopyPath) !== path.resolve(outPath)) {
    fs.writeFileSync(naturalCopyPath, sanitized.bytes);
  }
}

console.log(JSON.stringify({
  ok: afterSignals.clean,
  inputPath,
  outputPath: outPath,
  naturalFilename: naturalName,
  naturalCopyPath,
  mimeType,
  bytesBefore: stat.size,
  bytesAfter: sanitized.bytes.byteLength,
  ffmpegBitexactUsed: Boolean(tmpFfmpegPath),
  removedChunks: sanitized.removedChunks,
  signalsBefore: beforeSignals.signals,
  signalsAfter: afterSignals.signals
}, null, 2));

if (!afterSignals.clean) process.exit(2);
