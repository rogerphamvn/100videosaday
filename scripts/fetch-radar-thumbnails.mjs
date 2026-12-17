#!/usr/bin/env node
/**
 * Fetches REAL public preview cover thumbnails (og:image / Douyin cover) and real exposed likes/handles
 * for Douyin, Instagram Reels, and Facebook Reels ads in data/radar-real-batches/multiplatform-2026-12-17.json,
 * saving verified image binaries locally under prototype-v2/angle-media/ for same-origin CSP delivery.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const BATCH_PATH = path.join(ROOT, 'data', 'radar-real-batches', 'multiplatform-2026-12-17.json');
const MEDIA_DIR = path.join(ROOT, 'prototype-v2', 'angle-media');

const SAFE_ID = (raw) => String(raw || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);

function parseAbbrevCount(str) {
  if (!str) return 0;
  const clean = String(str).replace(/,/g, '').trim().toUpperCase();
  const m = clean.match(/^(\d+(?:\.\d+)?)\s*([KMB])?$/);
  if (!m) return 0;
  const n = Number(m[1]);
  const mult = m[2] === 'M' ? 1e6 : m[2] === 'K' ? 1e3 : m[2] === 'B' ? 1e9 : 1;
  return Math.round(n * mult);
}

function decodeHtml(s) {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#x2019;/g, '’')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function extFromContentType(ct, url) {
  const lower = String(ct || '').toLowerCase();
  if (lower.includes('image/webp')) return 'webp';
  if (lower.includes('image/png')) return 'png';
  if (lower.includes('image/avif')) return 'avif';
  if (lower.includes('image/jpeg') || lower.includes('image/jpg')) return 'jpg';
  if (/\.webp(?:\?|$)/i.test(url)) return 'webp';
  if (/\.avif(?:\?|$)/i.test(url)) return 'avif';
  if (/\.png(?:\?|$)/i.test(url)) return 'png';
  return 'jpg';
}

async function downloadThumb(imgUrl, baseName) {
  if (!imgUrl || !/^https?:\/\//i.test(imgUrl)) return null;
  const resp = await fetch(imgUrl, {
    headers: {
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'accept': 'image/jpeg,image/webp,image/png,image/*;q=0.8'
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(15000)
  });
  if (!resp.ok) return null;
  const ct = resp.headers.get('content-type') || '';
  if (!ct.toLowerCase().startsWith('image/')) return null;
  const buf = Buffer.from(await resp.arrayBuffer());
  if (buf.length < 1500) return null; // skip tiny 1px icons/placeholders
  const ext = extFromContentType(ct, imgUrl);
  const fileName = `${baseName}.${ext}`;
  await writeFile(path.join(MEDIA_DIR, fileName), buf);
  return { cover: `/angle-media/${fileName}`, bytes: buf.length, ext };
}

async function fetchDouyinMeta(ad) {
  const r = await fetch(ad.ad_url, {
    headers: {
      'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      'accept-language': 'zh-CN,zh;q=0.9'
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(15000)
  });
  if (!r.ok) return {};
  const html = await r.text();
  // Prefer cover URL from douyinpic / byteimg
  const candidates = [];
  const og = html.match(/property="og:image"\s+content="([^"]+)"/i) || html.match(/content="([^"]+)"\s+property="og:image"/i);
  if (og) candidates.push(decodeHtml(og[1]));
  const coverRe = /https?:\/\/p\d+[^"'\\\s]*(?:douyinpic|byteimg)[^"'\\\s]*(?:cover|tplv-dy)[^"'\\\s]*/gi;
  let m;
  while ((m = coverRe.exec(html)) !== null) {
    const u = decodeHtml(m[0]).replace(/\\u002F/gi, '/').replace(/\\u0026/gi, '&').replace(/\\\//g, '/');
    if (!u.includes('avatar') && !u.includes('icon')) candidates.push(u);
  }
  const anyRe = /https?:\/\/p\d+[^"'\\\s]*(?:douyinpic|byteimg)[^"'\\\s]+/gi;
  while ((m = anyRe.exec(html)) !== null) {
    const u = decodeHtml(m[0]).replace(/\\u002F/gi, '/').replace(/\\u0026/gi, '&').replace(/\\\//g, '/');
    if (!u.includes('avatar') && !u.includes('icon') && !u.includes('emblem')) candidates.push(u);
  }
  return { imgUrls: [...new Set(candidates)] };
}

async function fetchMetaCrawler(ad) {
  const r = await fetch(ad.ad_url, {
    headers: {
      'user-agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
      'accept-language': 'en-US,en;q=0.9,vi;q=0.8'
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(15000)
  });
  if (!r.ok) return {};
  const html = await r.text();
  const og = html.match(/property="og:image"\s+content="([^"]+)"/i) || html.match(/content="([^"]+)"\s+property="og:image"/i);
  const descM = html.match(/property="og:description"\s+content="([^"]+)"/i) || html.match(/name="description"\s+content="([^"]+)"/i);
  const titleM = html.match(/property="og:title"\s+content="([^"]+)"/i);
  const desc = descM ? decodeHtml(descM[1]) : '';
  const ogTitle = titleM ? decodeHtml(titleM[1]) : '';

  let like = 0;
  let brand = '';
  // Parse IG format: "12K likes, 768 comments - vibhutiarora_ on July 26, 2025: ..."
  const igLikes = desc.match(/^([\d.,]+[KMB]?)\s+likes?/i);
  if (igLikes) like = parseAbbrevCount(igLikes[1]);
  const igHandle = desc.match(/(?:-\s*|^)([a-zA-Z0-9._]{2,32})\s+on\s+[A-Z][a-z]+\s+\d+,\s+\d{4}:/);
  if (igHandle) brand = `@${igHandle[1]}`;
  // Parse FB format: "4.6K views · 110 reactions | ..."
  const fbReact = desc.match(/([\d.,]+[KMB]?)\s+reactions?/i);
  if (!like && fbReact) like = parseAbbrevCount(fbReact[1]);
  const fbViews = desc.match(/([\d.,]+[KMB]?)\s+views?/i);
  const views = fbViews ? parseAbbrevCount(fbViews[1]) : 0;

  const imgUrls = [];
  if (og) imgUrls.push(decodeHtml(og[1]));
  const scRe = /https:\/\/scontent[^"'\\\s]+\.(?:jpg|jpeg|webp|avif)[^"'\\\s]*/gi;
  let m;
  while ((m = scRe.exec(html)) !== null) {
    imgUrls.push(decodeHtml(m[0]).replace(/\\u0026/gi, '&').replace(/\\\//g, '/'));
  }
  return { imgUrls: [...new Set(imgUrls)], like, views, brand, ogTitle, desc };
}

await mkdir(MEDIA_DIR, { recursive: true });
const batch = JSON.parse(await readFile(BATCH_PATH, 'utf8'));
const stats = { douyin: { ok: 0, total: 0 }, instagram_reels: { ok: 0, total: 0 }, facebook_reels: { ok: 0, total: 0 } };

async function processList(platformKey, prefix, list, fetcher) {
  stats[platformKey].total = list.length;
  for (let i = 0; i < list.length; i += 3) {
    const chunk = list.slice(i, i + 3);
    await Promise.all(chunk.map(async (ad) => {
      try {
        const meta = await fetcher(ad);
        if (meta.like && meta.like > Number(ad.like || 0)) ad.like = meta.like;
        if (meta.views && meta.views > Number(ad.views || 0)) ad.views = meta.views;
        if (meta.brand && (!ad.brand || /creator|brand|channel|page/i.test(ad.brand))) ad.brand = meta.brand;
        if (meta.desc && meta.desc.length > 20 && (!ad.snippet || ad.snippet.length < meta.desc.length)) {
          ad.snippet = meta.desc.slice(0, 320);
        }
        const urls = meta.imgUrls || [];
        let saved = null;
        for (const u of urls.slice(0, 4)) {
          try {
            saved = await downloadThumb(u, `${prefix}_${SAFE_ID(ad.id)}`);
            if (saved) break;
          } catch {}
        }
        if (saved) {
          ad.cover = saved.cover;
          stats[platformKey].ok += 1;
          console.log(`  OK [${platformKey}] ${ad.id} -> ${saved.cover} (${Math.round(saved.bytes / 1024)} KB)${ad.like ? ` · ${ad.like} likes` : ''}${ad.brand ? ` · ${ad.brand}` : ''}`);
        } else {
          console.log(`  MISS [${platformKey}] ${ad.id} (${urls.length} candidate urls)`);
        }
      } catch (e) {
        console.log(`  ERR [${platformKey}] ${ad.id}: ${e.message}`);
      }
    }));
  }
}

console.log('Fetching real Douyin covers...');
await processList('douyin', 'dy', batch.platforms.douyin, fetchDouyinMeta);
console.log('Fetching real Instagram Reels covers & likes...');
await processList('instagram_reels', 'ig', batch.platforms.instagram_reels, fetchMetaCrawler);
console.log('Fetching real Facebook Reels covers & views...');
await processList('facebook_reels', 'fb', batch.platforms.facebook_reels, fetchMetaCrawler);

batch.captured_at = new Date().toISOString().slice(0, 16).replace('T', ' ');
await writeFile(BATCH_PATH, JSON.stringify(batch, null, 2), 'utf8');
console.log('FETCH_RADAR_THUMBS_DONE', stats);
