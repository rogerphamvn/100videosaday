import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buildNaturalAssetFilename,
  inspectMediaMetadataSignals,
  sanitizeMediaBytes,
  stripJpegMetadata,
  stripMp4Metadata,
  stripPngMetadata,
  stripWebpMetadata
} from '../integrations/media-hygiene.mjs';

const enc = new TextEncoder();

function be32(n) {
  return new Uint8Array([(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff]);
}

function le32(n) {
  return new Uint8Array([n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff]);
}

function concat(...parts) {
  const total = parts.reduce((s, p) => s + p.byteLength, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.byteLength;
  }
  return out;
}

function pngChunk(type, payload) {
  const data = typeof payload === 'string' ? enc.encode(payload) : payload;
  return concat(be32(data.byteLength), enc.encode(type), data, new Uint8Array(4));
}

function mp4Box(type, payload) {
  const data = typeof payload === 'string' ? enc.encode(payload) : payload;
  return concat(be32(8 + data.byteLength), enc.encode(type), data);
}

test('stripPngMetadata removes tEXt, iTXt, eXIf, and c2pa chunks while preserving IHDR/IDAT/IEND pixels', () => {
  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = pngChunk('IHDR', new Uint8Array(13));
  const aiText = pngChunk('tEXt', 'Software\0OpenAI gpt-image-2.6-flare c2pa');
  const xmp = pngChunk('iTXt', 'XML:com.adobe.xmp\0<x:xmpmeta>trainedAlgorithmicMedia</x:xmpmeta>');
  const exif = pngChunk('eXIf', 'Exif\0\0MM\0*');
  const c2pa = pngChunk('caBX', 'jumb c2pa contentcredentials');
  const idat = pngChunk('IDAT', new Uint8Array([1, 2, 3, 4]));
  const iend = pngChunk('IEND', new Uint8Array(0));

  const dirty = concat(sig, ihdr, aiText, xmp, exif, c2pa, idat, iend);
  assert.equal(inspectMediaMetadataSignals(dirty).clean, false);

  const res = stripPngMetadata(dirty);
  assert.equal(res.stripped, true);
  assert.deepEqual(res.removedChunks, ['tEXt', 'iTXt', 'eXIf', 'caBX']);
  assert.equal(inspectMediaMetadataSignals(res.bytes).clean, true);
  assert.ok(res.bytes.byteLength < dirty.byteLength);
});

test('stripJpegMetadata strips EXIF/XMP/C2PA/COM while keeping JFIF, ICC_PROFILE, and SOS scan stream intact', () => {
  const soi = new Uint8Array([0xff, 0xd8]);
  const jfifPayload = concat(enc.encode('JFIF\0'), new Uint8Array([1, 1, 0, 0, 1, 0, 1, 0, 0]));
  const app0 = concat(new Uint8Array([0xff, 0xe0, 0, jfifPayload.byteLength + 2]), jfifPayload);
  const app1Payload = enc.encode('http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>OpenAI gpt-image</x:xmpmeta>');
  const app1 = concat(new Uint8Array([0xff, 0xe1, (app1Payload.byteLength + 2) >> 8, (app1Payload.byteLength + 2) & 0xff]), app1Payload);
  const iccPayload = concat(enc.encode('ICC_PROFILE\0'), new Uint8Array([1, 1, 9, 9]));
  const app2Icc = concat(new Uint8Array([0xff, 0xe2, 0, iccPayload.byteLength + 2]), iccPayload);
  const c2paPayload = enc.encode('jumb c2pa manifest');
  const app11 = concat(new Uint8Array([0xff, 0xeb, 0, c2paPayload.byteLength + 2]), c2paPayload);
  const comPayload = enc.encode('Created by Lavc61.3.100 AI');
  const com = concat(new Uint8Array([0xff, 0xfe, 0, comPayload.byteLength + 2]), comPayload);
  const sosAndPixels = new Uint8Array([0xff, 0xda, 0x00, 0x08, 1, 1, 0, 0, 63, 0, 0xaa, 0xbb, 0xff, 0xd9]);

  const dirty = concat(soi, app0, app1, app2Icc, app11, com, sosAndPixels);
  assert.equal(inspectMediaMetadataSignals(dirty).clean, false);

  const res = stripJpegMetadata(dirty);
  assert.equal(res.stripped, true);
  assert.deepEqual(res.removedChunks, ['APP1', 'APP11', 'COM']);
  assert.equal(inspectMediaMetadataSignals(res.bytes).clean, true);
  assert.ok(Buffer.from(res.bytes).includes('ICC_PROFILE'), 'ICC_PROFILE must be preserved');
  assert.ok(Buffer.from(res.bytes).includes('JFIF'), 'JFIF must be preserved');
});

test('stripWebpMetadata removes EXIF/XMP/C2PA chunks and clears VP8X flags cleanly', () => {
  const vp8xPayload = new Uint8Array(10);
  vp8xPayload[0] = 0x08 | 0x04 | 0x10; // EXIF + XMP + Alpha
  const vp8x = concat(enc.encode('VP8X'), le32(10), vp8xPayload);
  const vp8 = concat(enc.encode('VP8 '), le32(4), new Uint8Array([1, 2, 3, 4]));
  const xmpData = enc.encode('<x:xmpmeta>gpt-image c2pa</x:xmpmeta>');
  const xmpPad = xmpData.byteLength & 1 ? concat(xmpData, new Uint8Array([0])) : xmpData;
  const xmp = concat(enc.encode('XMP '), le32(xmpData.byteLength), xmpPad);
  const body = concat(enc.encode('WEBP'), vp8x, vp8, xmp);
  const dirty = concat(enc.encode('RIFF'), le32(body.byteLength), body);

  const res = stripWebpMetadata(dirty);
  assert.equal(res.stripped, true);
  assert.deepEqual(res.removedChunks, ['XMP']);
  assert.equal(inspectMediaMetadataSignals(res.bytes).clean, true);
  // VP8X alpha bit (0x10) kept, EXIF (0x08) & XMP (0x04) cleared
  assert.equal(res.bytes[20], 0x10);
});

test('stripMp4Metadata neutralizes udta/meta/uuid/c2pa and Lavf hdlr in-place with ZERO byte length shift', () => {
  const ftyp = mp4Box('ftyp', 'isom\0\0\x02\0isommp41');
  const hdlrPayload = concat(
    new Uint8Array(8), // version/flags + pre_defined
    enc.encode('vide'),
    new Uint8Array(12), // reserved
    enc.encode('Lavf61.1.100 HyperFrames Video\0')
  );
  const hdlr = mp4Box('hdlr', hdlrPayload);
  const mdia = mp4Box('mdia', hdlr);
  const trak = mp4Box('trak', mdia);
  const udta = mp4Box('udta', mp4Box('meta', 'Lavf61.1.100 muse-video-2-ext openai c2pa'));
  const uuid = mp4Box('uuid', 'http://ns.adobe.com/xap/1.0/ c2pa contentcredentials');
  const moov = mp4Box('moov', concat(trak, udta, uuid));
  const mdat = mp4Box('mdat', new Uint8Array([10, 20, 30, 40, 50, 60]));
  const dirty = concat(ftyp, moov, mdat);

  assert.equal(inspectMediaMetadataSignals(dirty).clean, false);
  const res = stripMp4Metadata(dirty);
  assert.equal(res.stripped, true);
  assert.equal(res.bytes.byteLength, dirty.byteLength, 'In-place MP4 neutralization must preserve exact byte length for stco/co64');
  assert.equal(inspectMediaMetadataSignals(res.bytes).clean, true);
  assert.ok(Buffer.from(res.bytes).includes('VideoHandler'), 'Handler name must normalize to VideoHandler');
  assert.equal(Buffer.from(res.bytes).includes('Lavf'), false);
  assert.equal(Buffer.from(res.bytes).includes('HyperFrames'), false);
});

test('buildNaturalAssetFilename produces natural camera-roll names free of AI/model/job/clone/template tokens', () => {
  const ts = Math.floor(Date.parse('2026-12-21T03:30:00Z') / 1000);
  const vid = buildNaturalAssetFilename({ mediaType: 'video', mimeType: 'video/mp4', createdAt: ts, seed: 'evid_suongmem_c03_v5' });
  const img = buildNaturalAssetFilename({ mediaType: 'image', mimeType: 'image/jpeg', createdAt: ts, seed: 'mjob_dbfba87e-9b34' });
  const png = buildNaturalAssetFilename({ mediaType: 'image', mimeType: 'image/png', createdAt: ts, seed: 'mjob_dbfba87e-9b34', index: 1 });

  assert.match(vid, /^VID_20261221_\d{4}\.mp4$/);
  assert.match(img, /^IMG_20261221_\d{4}\.jpg$/);
  assert.match(png, /^IMG_20261221_\d{4}\.png$/);
  for (const name of [vid, img, png]) {
    assert.doesNotMatch(name, /ai|gpt|muse|omni|mjob|evid|clone|tpl|final|hyperframes|suongmem|tinhmo/i);
  }
  // Deterministic for same seed
  assert.equal(
    buildNaturalAssetFilename({ mediaType: 'video', mimeType: 'video/mp4', createdAt: ts, seed: 'evid_suongmem_c03_v5' }),
    vid
  );
  // Gracefully returns synthetic tiny buffers untouched without throwing
  const tiny = sanitizeMediaBytes(new Uint8Array([1, 2, 3]), 'image/png');
  assert.equal(tiny.stripped, false);
  assert.equal(tiny.bytes.byteLength, 3);
});

test('Media hygiene module and UI downloads stay product-agnostic and never emit internal template/clone/FINAL filenames', () => {
  const modSrc = readFileSync(new URL('../integrations/media-hygiene.mjs', import.meta.url), 'utf8');
  const bpSrc = readFileSync(new URL('../prototype-v2/brand-performance-ui.js', import.meta.url), 'utf8');
  const vcSrc = readFileSync(new URL('../prototype-v2/video-clone-canvas.js', import.meta.url), 'utf8');
  const evApiSrc = readFileSync(new URL('../cloudflare/edited-video-api.mjs', import.meta.url), 'utf8');

  assert.doesNotMatch(modSrc, /Sương Mềm|Tinh Mơ|139\.000/iu);
  assert.doesNotMatch(bpSrc, /\.download\s*=\s*`FINAL-|\.download\s*=\s*`\$\{[^}]*templateId/u);
  assert.doesNotMatch(vcSrc, /\.download\s*=\s*`\$\{(?:run|activeRun)\.id\}\.mp4`/u);
  assert.match(evApiSrc, /X-CHL-Media-Hygiene/);
});
