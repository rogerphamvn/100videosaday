#!/usr/bin/env python3
"""Angle Radar engine — cào TikTok Creative Center Top Ads -> gắn nhãn 18 angle -> chấm win_index -> báo cáo.

Dùng chung một lõi cho cả CLI (`python3 engine.py ...`) và MCP server (`server.py`).
Chỉ cần Python 3.9+; cào cần Playwright + Chromium (cài 1 lần).
"""
from __future__ import annotations

import argparse
import asyncio
import bisect
import collections
import csv
import hashlib
import json
import os
import shutil
import statistics
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from classify import ANGLES, classify, win_score, lang, map_industry  # noqa: E402

DEFAULT_HOME = os.environ.get("ANGLE_RADAR_HOME") or os.path.join(os.path.expanduser("~"), ".angle-radar")

COVERAGE = {
    "A1": ("full", "S1 pain_cards + Problem Aware; verbal Question/Statement; visual demo cut"),
    "A2": ("full", 'Visual "before/after split"; Product Aware; S8 proof'),
    "A3": ("partial", 'S.C.O.R.E chữ C (curiosity) + verbal Question; thiếu hook device riêng cho "bí mật/sự thật/bất ngờ"'),
    "A4": ("full", 'Visual "testimonial-to-camera"; UGC; S4 format testimonial'),
    "A5": ("partial", 'Claim–Proof (Tầng 2) + RTB; thiếu angle/visual device "authority/explainer"'),
    "A6": ("full", 'S5 CTA + visual "price reveal"; Most Aware'),
    "A7": ("partial", 'Product Aware cho phép "so sánh/proof"; thiếu visual device & template us-vs-them'),
    "A8": ("partial", 'CTA 5 yếu tố tâm lý "sợ hãi"; thiếu angle/hook device cảnh báo ở S3'),
    "A9": ("full", "Visual demonstration cut / unboxing ASMR / hands-only POV"),
    "A10": ("gap", "Không có nhóm trend/audio-native/POV/meme trong 9 visual hook; dù đây là angle đông nhất dữ liệu VN"),
    "A11": ("partial", 'Claim–Proof + RTB; thiếu angle "an toàn/thành phần" ở S1/S3'),
    "A12": ("partial", "Verbal Narrative; thiếu visual template storytime / talking-head"),
    "A13": ("gap", "Không có góc dịp/quà tặng; S5 WHEN chỉ áp cho flash-sale"),
    "A14": ("partial", 'S4 educational/convenience; thiếu device "tức thì 1 bước"'),
    "A15": ("partial", "S3 List/Steps + S4 educational; thiếu routine template"),
    "A16": ("gap", "Không có góc trải nghiệm/địa điểm/sự kiện"),
    "A17": ("gap", "Không có góc hài hước/giật gân; S.C.O.R.E chỉ có E cảm xúc"),
    "A18": ("full", "S5 CTA (WHAT/WHY/WHEN/EASY/NEXT)"),
}

BEAUTY_IND = {
    "Skincare", "Cosmetics", "Beauty & Personal Care", "Fragrances & Perfumes",
    "Daily Essentials", "Personal Care Appliances",
}

PLATFORM_ORDER = ("tiktok_vn", "douyin", "instagram_reels", "facebook_reels")

VIRAL_ENGAGEMENT_THRESHOLDS = {
    "tiktok_vn": {"min_likes": 10000, "alt_min_views": 300000, "alt_min_likes": 5000, "mega_likes": 50000, "mega_views": 1000000},
    "douyin": {"min_likes": 10000, "alt_min_views": 300000, "alt_min_likes": 5000, "mega_likes": 50000, "mega_views": 1000000},
    "instagram_reels": {"min_likes": 5000, "alt_min_views": 150000, "alt_min_likes": 3000, "mega_likes": 25000, "mega_views": 500000},
    "facebook_reels": {"min_likes": 5000, "alt_min_views": 150000, "alt_min_likes": 2000, "alt_min_views_only": 300000, "mega_likes": 25000, "mega_views": 500000},
}


def evaluate_viral_engagement(like_val, views_val, comments_val=0, shares_val=0, platform="tiktok_vn"):
    cfg = VIRAL_ENGAGEMENT_THRESHOLDS.get(platform, VIRAL_ENGAGEMENT_THRESHOLDS["tiktok_vn"])
    passed = False
    if like_val >= cfg["min_likes"]:
        passed = True
    elif views_val >= cfg["alt_min_views"] and like_val >= cfg["alt_min_likes"]:
        passed = True
    elif platform == "facebook_reels" and views_val >= cfg.get("alt_min_views_only", 300000) and (comments_val >= 100 or shares_val >= 100 or like_val >= 1000):
        passed = True
    if not passed:
        return False, "rejected_low_engagement"
    is_mega = like_val >= cfg["mega_likes"] or views_val >= cfg["mega_views"]
    return True, ("mega_viral" if is_mega else "high_viral")

PLATFORMS = {
    "tiktok_vn": {
        "id": "tiktok_vn",
        "label": "TikTok Creative Center VN",
        "raw_file": "tiktok_topads.jsonl",
        "default_url": "https://ads.tiktok.com/business/creativecenter/inspiration/topads/pc/en?period=30&countryCode=VN",
    },
    "douyin": {
        "id": "douyin",
        "label": "Douyin 抖音",
        "raw_file": "douyin.jsonl",
        "default_url": "https://www.douyin.com/",
    },
    "instagram_reels": {
        "id": "instagram_reels",
        "label": "Instagram Reels",
        "raw_file": "instagram_reels.jsonl",
        "default_url": "https://www.facebook.com/ads/library/",
    },
    "facebook_reels": {
        "id": "facebook_reels",
        "label": "Facebook Reels",
        "raw_file": "facebook_reels.jsonl",
        "default_url": "https://www.facebook.com/ads/library/",
    },
}

FRAMEWORK_GAPS = [
    "S8 chỉ ghi \"học từ ad thắng\" — không có schema, không có điểm, không có nhịp lấy dữ liệu",
    "9 visual hook thiếu 4 family đang thắng thật ở VN: trend/audio-native, dịp-quà, trải nghiệm-địa điểm, hài hước-giật gân",
    "Chưa có \"angle library\" + cổng đa dạng góc (hiện chỉ gate theo tầng awareness & S.C.O.R.E)",
    "Chưa phân công agent/nguồn dữ liệu/nhịp cào cho vòng học angle thắng",
    "Chưa có tiêu chí \"đủ\" cho vòng học: bao nhiêu ad, bao nhiêu ngành, độ tươi bao lâu",
]

PROPOSED_V12 = [
    {"id": "W1", "title": "Thư viện 18 Angle thắng (Angle Library)",
     "detail": "Đưa bảng 18 nhóm angle + win_index + ví dụ vào framework, cập nhật theo tuần từ dữ liệu Top Ads VN."},
    {"id": "W2", "title": "Bổ sung 4 family angle còn thiếu vào S3",
     "detail": "Trend/audio-native/POV · Dịp-quà tặng · Trải nghiệm-địa điểm · Hài hước-giật gân — mỗi family 3–5 hook mẫu + 1 visual device."},
    {"id": "W3", "title": "Gate G9 — Đa dạng góc",
     "detail": "50 hook phải phủ ≥6/18 nhóm angle, có ≥1 hook từ top-3 angle thắng của ngành, ghi rõ angle_id cho từng hook."},
    {"id": "W4", "title": "Vòng radar 7 ngày (Winning Angle Radar)",
     "detail": "AG-01→AG-05 chạy hằng tuần: cào 500+ ad VN → gắn nhãn → chấm win_index → đối chiếu framework → cập nhật app. Ad thắng quay lại S3 làm nguồn hook."},
    {"id": "W5", "title": "Media pattern từ dữ liệu",
     "detail": "Dữ liệu VN 180 ngày: ≤15s win_index cao nhất (54) và giảm dần theo độ dài (>60s còn 39). Đưa khuyến nghị độ dài vào S4/S7."},
]

AGENTS = [
    {
        "id": "AG-01", "codename": "Scout", "name": "Agent cào dữ liệu", "color": "#5EE0A8", "status": "done",
        "mission": "Cào ad thắng thật từ TikTok Creative Center Top Ads (VN, 30/180 ngày, sort CTR/For You), nạp dữ liệu Douyin, Instagram Reels, Facebook Reels khi ingest.",
        "inputs": ["country=VN", "period=30/180d", "order=for_you/ctr", "Douyin / Meta Ad Library / Apify Reels"],
        "outputs": ["raw/*.jsonl", "meta: pages, total_count, captured_at"],
        "kpi": "≥500 ad/lượt · dedupe theo ad id · phân tách rõ từng platform",
        "cadence": "Daily 06:00 · Weekly deep 180d", "handoff": "AG-02",
        "proof": "Multi-platform raw ingestion (tiktok_vn, douyin, instagram_reels, facebook_reels)",
    },
    {
        "id": "AG-02", "codename": "Curator", "name": "Agent làm sạch & gắn nhãn", "color": "#7FD4FF", "status": "done",
        "mission": "Lọc ngôn ngữ theo platform (VI/ZH/EN), bỏ ad tự quảng cáo, map ngành, gắn 18 nhãn angle bằng từ khóa đa ngôn ngữ.",
        "inputs": ["raw ads jsonl"],
        "outputs": ["ads_labeled", "18 angle labels (VI + 简体中文 + EN)"],
        "kpi": "≥65% ad có ≥1 nhãn · không trùng id · giữ nguyên ad_title gốc",
        "cadence": "Mỗi lần AG-01 chạy xong", "handoff": "AG-03",
        "proof": "18 nhãn angle đa ngôn ngữ · dedupe theo id",
    },
    {
        "id": "AG-03", "codename": "Angle Analyst", "name": "Agent chấm điểm angle", "color": "#FFD166", "status": "done",
        "mission": "Tính win score (65% percentile CTR + 35% percentile like trong từng platform), xếp hạng 18 angle, lấy ví dụ tốt nhất, đo mẫu media.",
        "inputs": ["ads_labeled"],
        "outputs": ["winning-angles.json", "top 60 ad + platforms summary"],
        "kpi": "win_index 0–100 · top10_rate · platforms summary",
        "cadence": "Mỗi lần có dữ liệu mới", "handoff": "AG-04",
        "proof": "18 angle · top 60 ad đa nền tảng",
    },
    {
        "id": "AG-04", "codename": "Framework Auditor", "name": "Agent đối chiếu framework", "color": "#FF8FA3", "status": "done",
        "mission": "Đối chiếu từng angle thắng với S1–S8, 8 verbal hook, 9 visual hook, 5 tầng awareness; đánh dấu full/partial/gap và đề xuất sửa framework.",
        "inputs": ["winning-angles.json", "EVG-MASTER-FRAMEWORK v1.1"],
        "outputs": ["coverage matrix", "gap list", "framework addendum (v1.2)"],
        "kpi": "18/18 angle có trạng thái · mỗi gap có đề xuất vá",
        "cadence": "Weekly + khi có angle mới", "handoff": "AG-05 + Creative Director",
        "proof": "6 full · 8 partial · 4 gap · 5 đề xuất v1.2",
    },
    {
        "id": "AG-05", "codename": "Publisher", "name": "Agent đẩy vào web app", "color": "#C4B5FD", "status": "done",
        "mission": "Ghi public/winning-angles.json + ảnh hoặc đẩy trực tiếp qua API POST /api/integrations/angle-radar vào D1 live.",
        "inputs": ["winning-angles.json", "framework addendum"],
        "outputs": ["web app live /angle-win", "D1 live snapshot"],
        "kpi": "Trang load <2s · 0 lỗi console · CSP-safe local thumbs",
        "cadence": "Mỗi lần AG-04 xong", "handoff": "Team MKT",
        "proof": "Sync winning-angles.json + D1 /api/integrations/angle-radar",
    },
]


# --------------------------------------------------------------------------- paths

def home_dir(home=None):
    h = home or os.environ.get("ANGLE_RADAR_HOME") or DEFAULT_HOME
    os.makedirs(os.path.join(h, "raw"), exist_ok=True)
    os.makedirs(os.path.join(h, "data"), exist_ok=True)
    return h


def paths(home=None):
    h = home_dir(home)
    return {
        "home": h,
        "raw": os.path.join(h, "raw", "tiktok_topads.jsonl"),
        "meta": os.path.join(h, "raw", "tiktok_topads_meta.json"),
        "report": os.path.join(h, "data", "winning-angles.json"),
        "csv": os.path.join(h, "data", "angles-summary.csv"),
        "thumbs": os.path.join(h, "thumbs"),
        "platforms_raw": {
            pid: os.path.join(h, "raw", cfg["raw_file"])
            for pid, cfg in PLATFORMS.items()
        },
    }


def platform_raw_path(platform, home=None):
    if platform not in PLATFORMS:
        raise ValueError(f"Unsupported platform '{platform}'. Valid platforms: {', '.join(PLATFORM_ORDER)}")
    return paths(home)["platforms_raw"][platform]


# --------------------------------------------------------------------------- crawl

def _find_chromium():
    for c in (
        os.environ.get("CHROMIUM_PATH"),
        "/usr/local/bin/chromium",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
        "/usr/bin/google-chrome",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    ):
        if c and os.path.exists(c):
            return c
    return None


async def _close_modal(pg):
    await pg.keyboard.press("Escape")
    await pg.wait_for_timeout(600)
    try:
        el = pg.locator(".byted-modal-close, [class*='modalClose'], [class*='ModalClose']").first
        if await el.count():
            await el.click(timeout=1200)
            await pg.wait_for_timeout(500)
    except Exception:
        pass
    await pg.keyboard.press("Escape")
    await pg.wait_for_timeout(400)


async def _crawl_run(p, cfg, seen, stats, out_file, log):
    """Một lượt: period + order. Ghi ad mới vào out_file (jsonl)."""
    period, order, country = cfg["period"], cfg["order"], cfg["country"]
    launch_args = ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"]
    if cfg.get("no_proxy"):
        launch_args.append("--no-proxy-server")
    exe = _find_chromium()
    b = await p.chromium.launch(executable_path=exe, args=launch_args) if exe else await p.chromium.launch(args=launch_args)
    try:
        ctx = await b.new_context(
            user_agent=("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                        "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"),
            locale="en-US",
            viewport={"width": 1440, "height": 1000},
        )
        pg = await ctx.new_page()
        pages = set()

        async def on_resp(r):
            if "top_ads/v2/list" not in r.url:
                return
            try:
                j = await r.json()
            except Exception:
                return
            if j.get("code") != 0:
                return
            d = j.get("data", {}) or {}
            mats = d.get("materials") or []
            pgn = (d.get("pagination") or {}).get("page")
            pages.add(pgn)
            for m in mats:
                mid = str(m.get("id"))
                if not mid or mid in seen:
                    continue
                m.update({
                    "_source": "tiktok_creative_center_topads",
                    "_period": period, "_order": order, "_country": country,
                    "_captured_at": time.strftime("%Y-%m-%d %H:%M:%S"),
                })
                seen.add(mid)
                with open(out_file, "a", encoding="utf-8") as f:
                    f.write(json.dumps(m, ensure_ascii=False) + "\n")
            stats.append({"period": period, "order": order, "page": pgn,
                          "n": len(mats), "total": (d.get("pagination") or {}).get("total_count")})

        pg.on("response", on_resp)
        url = (f"https://ads.tiktok.com/business/creativecenter/inspiration/topads/pc/en"
               f"?period={period}&countryCode={country}&region={country}")
        await pg.goto(url, wait_until="domcontentloaded", timeout=90000)
        await pg.wait_for_timeout(6000)
        await _close_modal(pg)

        if order != "for_you":
            label = "CTR" if order == "ctr" else "Likes"
            for _ in range(4):
                try:
                    await pg.get_by_text(label, exact=True).first.click(timeout=4000)
                    await pg.wait_for_timeout(2500)
                    break
                except Exception:
                    await _close_modal(pg)
                    await pg.wait_for_timeout(700)

        clicks = 0
        for i in range(int(cfg.get("max_clicks", 40))):
            try:
                loc = pg.get_by_text("View More", exact=True).first
                if not await loc.count():
                    break
                await loc.scroll_into_view_if_needed(timeout=3000)
                await loc.click(timeout=4000)
                clicks += 1
                await pg.wait_for_timeout(2600)
                await pg.evaluate("window.scrollTo(0, document.body.scrollHeight)")
                await pg.wait_for_timeout(1200)
            except Exception:
                await _close_modal(pg)
                await pg.wait_for_timeout(800)
                if i > 3:
                    break
        log(f"[p={period} o={order} c={country}] pages={sorted([x for x in pages if x])} clicks={clicks} unique={len(seen)}")
        return {"period": period, "order": order, "clicks": clicks, "pages": sorted([x for x in pages if x]), "unique": len(seen)}
    finally:
        await b.close()


async def _crawl_async(country="VN", periods=(30, 180), orders=("for_you", "ctr"),
                       max_clicks=40, home=None, append=False, clean=False,
                       only_empty=False, log=None):
    log = log or (lambda s: print(s, file=sys.stderr, flush=True))
    try:
        from playwright.async_api import async_playwright
    except Exception as e:  # pragma: no cover
        raise RuntimeError(
            "Thiếu Playwright. Cài: pip install playwright && playwright install chromium "
            f"(chi tiết: {e})"
        )
    P = paths(home)
    h = P["home"]
    if clean:
        for k in ("raw", "data", "csv"):
            try:
                os.remove(P[k])
            except FileNotFoundError:
                pass
    if not append and os.path.exists(P["raw"]):
        # giữ file cũ nếu append; mặc định cào mới nhưng KHÔNG xoá cho tới khi có dữ liệu mới
        tmp = P["raw"] + ".new"
        try:
            os.remove(tmp)
        except FileNotFoundError:
            pass
        out_file = tmp
    else:
        out_file = P["raw"]
        tmp = None
    if append and os.path.exists(P["raw"]):
        seen = set()
        with open(P["raw"], encoding="utf-8") as f:
            for line in f:
                try:
                    seen.add(str(json.loads(line).get("id")))
                except Exception:
                    pass
    else:
        seen = set()
    stats = []
    started = time.time()
    runs = []
    async with async_playwright() as p:
        for period in periods:
            for order in orders:
                try:
                    runs.append(await _crawl_run(p, {
                        "period": period, "order": order, "country": country,
                        "max_clicks": max_clicks, "no_proxy": True,
                    }, seen, stats, out_file, log))
                except Exception as e:  # một lượt lỗi không làm chết cả mẻ
                    log(f"ERR p={period} o={order}: {str(e)[:200]}")
                    runs.append({"period": period, "order": order, "error": str(e)[:300]})

    if not seen:
        if tmp and os.path.exists(tmp):
            try:
                os.remove(tmp)
            except OSError:
                pass
        raise RuntimeError("Không lấy được ad nào (bị chặn/đổi giao diện/không có mạng?). Xem lại kết nối rồi thử lại.")

    if tmp:
        os.replace(tmp, P["raw"])

    meta = {
        "captured_at": time.strftime("%Y-%m-%d %H:%M:%S"),
        "country": country, "periods": list(periods), "orders": list(orders),
        "unique": len(seen), "runs": runs,
        "elapsed_s": round(time.time() - started, 1),
    }
    json.dump(meta, open(P["meta"], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    log(f"DONE unique={len(seen)} in {meta['elapsed_s']}s -> {P['raw']}")
    return {"ok": True, "unique": len(seen), "runs": runs, "meta": meta,
            "raw_path": P["raw"], "elapsed_s": meta["elapsed_s"]}


def crawl(country="VN", periods=(30, 180), orders=("for_you", "ctr"), max_clicks=40,
          home=None, append=False, clean=False, log=None):
    return asyncio.run(_crawl_async(country=country, periods=periods, orders=orders,
                                    max_clicks=max_clicks, home=home, append=append,
                                    clean=clean, log=log))


# --------------------------------------------------------------------------- analyze

def _is_selfpromo(r):
    t = (r.get("ad_title") or r.get("title") or r.get("caption") or r.get("text") or "").lower()
    b = (r.get("brand_name") or r.get("author") or r.get("page_name") or "").lower()
    return b in ("tiktok", "tiktok for business") or any(
        x in t for x in ("tiktok ads manager", "bán hàng trên tiktok", "tiktok shop seller")
    )


def _to_int(v, default=0):
    if v is None or v == "":
        return default
    if isinstance(v, bool):
        return default
    if isinstance(v, (int, float)):
        return int(v)
    try:
        s = str(v).strip().replace(",", "")
        return int(float(s))
    except Exception:
        return default


def _to_float(v, default=0.0):
    if v is None or v == "":
        return default
    if isinstance(v, bool):
        return default
    if isinstance(v, (int, float)):
        return float(v)
    try:
        s = str(v).strip().replace("%", "").replace(",", "")
        return float(s)
    except Exception:
        return default


def _first_nonempty(d, *keys):
    for k in keys:
        v = d.get(k)
        if isinstance(v, str) and v.strip():
            return v.strip()
        if v is not None and not isinstance(v, (str, dict, list)):
            return v
    return ""


def _normalize_item(item, platform):
    if not isinstance(item, dict):
        return None
    vid = item.get("video_info") if isinstance(item.get("video_info"), dict) else {}
    stats = item.get("statistics") if isinstance(item.get("statistics"), dict) else {}
    author_meta = item.get("authorMeta") if isinstance(item.get("authorMeta"), dict) else {}

    title = _first_nonempty(item, "ad_title", "title", "caption", "text", "ad_creative_body", "desc", "description")
    if not title and isinstance(item.get("ad_creative_bodies"), list) and item["ad_creative_bodies"]:
        title = str(item["ad_creative_bodies"][0] or "").strip()
    if not isinstance(title, str):
        title = str(title or "").strip()

    brand = _first_nonempty(item, "brand_name", "author", "page_name", "ownerUsername", "owner_username", "nickname", "advertiser_name")
    if not brand and author_meta:
        brand = str(author_meta.get("name") or author_meta.get("nickName") or author_meta.get("nickname") or "").strip()
    brand = str(brand or "").strip()

    like_raw = None
    for k in ("like", "likes", "digg_count", "likesCount", "like_count", "reactions"):
        if item.get(k) is not None and item.get(k) != "":
            like_raw = item.get(k)
            break
    if like_raw is None and stats.get("digg_count") is not None:
        like_raw = stats.get("digg_count")
    like_val = _to_int(like_raw, 0)

    ctr_raw = item.get("ctr") if item.get("ctr") is not None and item.get("ctr") != "" else item.get("click_through_rate")
    ctr_val = _to_float(ctr_raw, 0.0)

    dur_raw = None
    for k in ("duration", "videoDuration", "video_duration"):
        if item.get(k) is not None and item.get(k) != "":
            dur_raw = item.get(k)
            break
    if dur_raw is None:
        dur_raw = vid.get("duration")
    dur_val = _to_float(dur_raw, 0.0)

    raw_ind = _first_nonempty(item, "industry_key", "industry", "category", "niche")
    raw_ind = str(raw_ind or "").strip()
    industry_val = map_industry(raw_ind) if raw_ind else "Khác"

    cover_val = _first_nonempty(item, "cover", "thumbnail", "thumbnailUrl", "displayUrl")
    if not cover_val:
        cover_val = str(vid.get("cover") or "").strip()
    cover_val = str(cover_val or "").strip()

    ad_url_val = _first_nonempty(item, "ad_url", "url", "ad_snapshot_url", "webVideoUrl", "permalink")
    ad_url_val = str(ad_url_val or PLATFORMS[platform]["default_url"]).strip()

    raw_id = _first_nonempty(item, "id", "ad_archive_id", "aweme_id", "shortCode", "pk", "post_id")
    rid = str(raw_id or "").strip()
    if not rid:
        rid = hashlib.sha1(f"{platform}|{brand}|{title}".encode("utf-8")).hexdigest()[:16]

    return {
        "id": rid,
        "platform": platform,
        "ad_title": title,
        "brand_name": brand,
        "like": like_val,
        "ctr": ctr_val,
        "industry_key": raw_ind,
        "industry": industry_val,
        "cover": cover_val,
        "ad_url": ad_url_val,
        "video_info": {
            "duration": dur_val,
            "cover": cover_val,
            "video_url": vid.get("video_url") or {},
        },
        "_source": item.get("_source") or f"{platform}_ingest",
        "_captured_at": item.get("_captured_at") or time.strftime("%Y-%m-%d %H:%M:%S"),
    }


def _load_ingest_file(file_path):
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"Không tìm thấy file ingest: {file_path}")
    ext = os.path.splitext(file_path)[1].lower()
    if ext in (".jsonl", ".ndjson"):
        rows = []
        with open(file_path, encoding="utf-8") as f:
            for line in f:
                s = line.strip()
                if not s:
                    continue
                rows.append(json.loads(s))
        return rows
    if ext == ".json":
        with open(file_path, encoding="utf-8") as f:
            obj = json.load(f)
        if isinstance(obj, list):
            return obj
        if isinstance(obj, dict):
            for k in ("items", "data", "ads", "materials", "records", "results"):
                if isinstance(obj.get(k), list):
                    return obj[k]
        raise ValueError(f"JSON không phải danh sách hợp lệ: {file_path}")
    if ext == ".csv":
        with open(file_path, encoding="utf-8-sig", newline="") as f:
            return [dict(row) for row in csv.DictReader(f)]
    raise ValueError(f"Định dạng file không hỗ trợ ({ext}). Chỉ nhận .json, .jsonl, .ndjson, .csv")


def ingest_platform(platform, items=None, file_path=None, push_live=False, home=None, thumbs=False, log=None):
    log = log or (lambda s: print(s, file=sys.stderr, flush=True))
    if platform not in PLATFORMS:
        raise ValueError(f"Platform không hợp lệ '{platform}'. Hỗ trợ: {', '.join(PLATFORM_ORDER)}")
    if items is not None:
        if not isinstance(items, list):
            raise ValueError("items phải là danh sách object (list of dicts).")
        raw_items = items
    elif file_path:
        raw_items = _load_ingest_file(file_path)
    else:
        raise ValueError("Cần cung cấp items hoặc file_path để ingest.")

    normalized = []
    for it in raw_items:
        norm_row = _normalize_item(it, platform)
        if norm_row and norm_row["ad_title"]:
            normalized.append(norm_row)
    if not normalized:
        raise ValueError("Không có bản ghi hợp lệ nào (thiếu title/ad_title/caption/text).")

    raw_out = platform_raw_path(platform, home=home)
    merged = {}
    if os.path.exists(raw_out):
        with open(raw_out, encoding="utf-8") as f:
            for line in f:
                s = line.strip()
                if not s:
                    continue
                try:
                    existing = json.loads(s)
                    eid = str(existing.get("id") or "")
                    if eid:
                        if not existing.get("platform"):
                            existing["platform"] = platform
                        merged[eid] = existing
                except Exception:
                    pass
    for row in normalized:
        merged[str(row["id"])] = row

    with open(raw_out, "w", encoding="utf-8") as f:
        for row in merged.values():
            f.write(json.dumps(row, ensure_ascii=False) + "\n")

    log(f"ingest[{platform}]: +{len(normalized)} normalized -> total={len(merged)} in {raw_out}")
    rep = analyze(home=home, thumbs=thumbs, log=log)

    res = {
        "ok": True,
        "platform": platform,
        "ingested_count": len(normalized),
        "total_platform_raw": len(merged),
        "raw_path": raw_out,
        "report_path": paths(home)["report"],
        "kpis": rep["kpis"],
        "platforms": rep["platforms"],
    }
    if push_live:
        base_url = (os.environ.get("HOOKLAB_BASE_URL") or "").strip()
        token = (os.environ.get("EVG_TOKEN") or "").strip()
        if not base_url or not token:
            raise RuntimeError("push_live=True cần HOOKLAB_BASE_URL và EVG_TOKEN trong env.")
        res["remote"] = push_remote(base_url, token, home=home)
    return res


def _ex_payload(r, thumbs_dir):
    vid = r.get("video_info") or {}
    rid = str(r.get("id") or "")
    fn = os.path.join(thumbs_dir, f"{rid}.jpg")
    cover = f"/angle-media/{rid}.jpg" if os.path.exists(fn) else (vid.get("cover") or r.get("cover") or "")
    platform = r.get("_platform") or r.get("platform") or "tiktok_vn"
    like_val = _to_int(r.get("like") if r.get("like") is not None else (r.get("likes") or r.get("digg_count")), 0)
    views_val = _to_int(r.get("views") if r.get("views") is not None else (r.get("play_count") or r.get("playCount")), 0)
    comments_val = _to_int(r.get("comments") if r.get("comments") is not None else r.get("comment_count"), 0)
    shares_val = _to_int(r.get("shares") if r.get("shares") is not None else r.get("share_count"), 0)
    ctr_val = _to_float(r.get("ctr"), 0.0)
    dur_val = _to_float(vid.get("duration") if vid.get("duration") is not None else r.get("duration"), 0.0)
    ad_url = r.get("ad_url") or r.get("url") or PLATFORMS.get(platform, {}).get("default_url", "")
    passed_viral, tier = evaluate_viral_engagement(like_val, views_val, comments_val, shares_val, platform)
    return {
        "id": rid,
        "platform": platform,
        "title": (r.get("_title") or r.get("ad_title") or "").strip(),
        "brand": r.get("brand_name") or r.get("author") or r.get("page_name") or "",
        "industry": r.get("_industry"),
        "like": like_val,
        "views": views_val,
        "comments": comments_val,
        "shares": shares_val,
        "ctr": ctr_val,
        "duration": round(dur_val, 1),
        "win": r["_win"],
        "engagement_tier": tier,
        "engagement_verified": passed_viral,
        "cover": cover,
        "video_url": ((vid.get("video_url") or {}).get("720p") or (vid.get("video_url") or {}).get("540p") or ""),
        "ad_url": ad_url,
        "pos": [k for k in r["_labels"]],
    }


def _read_jsonl(path):
    rows = []
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                rows.append(json.loads(line))
            except Exception:
                pass
    return rows


def analyze(raw_path=None, home=None, thumbs=True, strict_viral=True, log=None):
    log = log or (lambda s: print(s, file=sys.stderr, flush=True))
    P = paths(home)
    ROWS = []
    raw_counts = {pid: 0 for pid in PLATFORM_ORDER}
    updated_ats = {pid: None for pid in PLATFORM_ORDER}

    if raw_path and os.path.abspath(raw_path) != os.path.abspath(P["raw"]):
        if not os.path.exists(raw_path):
            raise RuntimeError(f"Chưa có dữ liệu thô: {raw_path}. Chạy crawl trước.")
        loaded = _read_jsonl(raw_path)
        mtime = time.strftime("%Y-%m-%d %H:%M", time.localtime(os.path.getmtime(raw_path)))
        for r in loaded:
            pid = r.get("platform") if r.get("platform") in PLATFORMS else "tiktok_vn"
            r["_platform"] = pid
            raw_counts[pid] += 1
            updated_ats[pid] = updated_ats[pid] or mtime
            ROWS.append(r)
    else:
        any_file = False
        for pid in PLATFORM_ORDER:
            ppath = P["platforms_raw"][pid]
            if os.path.exists(ppath):
                any_file = True
                mtime = time.strftime("%Y-%m-%d %H:%M", time.localtime(os.path.getmtime(ppath)))
                loaded = _read_jsonl(ppath)
                raw_counts[pid] = len(loaded)
                if loaded:
                    updated_ats[pid] = mtime
                for r in loaded:
                    r["_platform"] = pid
                    ROWS.append(r)
        if not any_file:
            raise RuntimeError(f"Chưa có dữ liệu thô: {P['raw']}. Chạy crawl hoặc ingest_platform trước.")

    if not ROWS:
        raise RuntimeError("File dữ liệu thô rỗng.")

    for r in ROWS:
        title = r.get("ad_title") or r.get("title") or r.get("caption") or r.get("text") or ""
        r["_title"] = str(title).strip()
        r["_lang"] = lang(r["_title"])
        ind_src = r.get("industry_key") or r.get("industry") or r.get("category") or ""
        r["_industry"] = map_industry(ind_src)
        r["_labels"] = classify(r["_title"])
        r["_like_num"] = _to_int(r.get("like") if r.get("like") is not None else (r.get("likes") or r.get("digg_count")), 0)
        r["_views_num"] = _to_int(r.get("views") if r.get("views") is not None else (r.get("play_count") or r.get("playCount")), 0)
        r["_comments_num"] = _to_int(r.get("comments") if r.get("comments") is not None else r.get("comment_count"), 0)
        r["_shares_num"] = _to_int(r.get("shares") if r.get("shares") is not None else r.get("share_count"), 0)
        r["_ctr_num"] = _to_float(r.get("ctr"), 0.0)

    rows = []
    rejected_low_engagement = 0
    for r in ROWS:
        if _is_selfpromo(r):
            continue
        if strict_viral:
            v_ok, v_tier = evaluate_viral_engagement(
                r["_like_num"], r["_views_num"], r["_comments_num"], r["_shares_num"], r["_platform"]
            )
            if not v_ok:
                rejected_low_engagement += 1
                continue
            r["_engagement_tier"] = v_tier
        if r["_platform"] == "tiktok_vn":
            if r["_lang"] == "vi":
                rows.append(r)
        else:
            if r["_title"]:
                rows.append(r)

    if not rows:
        raise RuntimeError("Không có ad tương tác cao hợp lệ nào trong dữ liệu (đã bị Viral Gate lọc hết).")
    log(f"viral_gate(strict={strict_viral}): kept={len(rows)} rejected_low_engagement={rejected_low_engagement}")

    # Compute win_score per platform so TikTok VN scores stay backward-compatible
    for pid in PLATFORM_ORDER:
        prows = [r for r in rows if r["_platform"] == pid]
        if not prows:
            continue
        ctrs = sorted([r["_ctr_num"] for r in prows])
        likes = sorted([r["_like_num"] for r in prows])
        has_ctr = bool(ctrs and ctrs[-1] > 0)
        for r in prows:
            if has_ctr:
                r["_win"] = win_score(r["_ctr_num"], r["_like_num"], ctrs, likes)
            else:
                r["_win"] = win_score(r["_like_num"], r["_like_num"], likes, likes)

    covered = [r for r in rows if r["_labels"]]
    vi_rows = [r for r in rows if r["_lang"] == "vi"]
    log(f"ads={len(rows)} (vi={len(vi_rows)}) classified={len(covered)} ({len(covered)/len(rows)*100:.1f}%)")

    # thumbnails (tuỳ chọn, dùng Pillow nếu có; không có cũng không sao)
    os.makedirs(P["thumbs"], exist_ok=True)
    if thumbs:
        try:
            _download_thumbs(covered, P["thumbs"], log)
        except Exception as e:
            log(f"thumbs skip: {e}")

    beauty_ind = BEAUTY_IND
    beauty = [r for r in covered if r["_industry"] in beauty_ind]

    angles_out = []
    for a in ANGLES:
        ex = [r for r in covered if a["id"] in r["_labels"]]
        if not ex:
            continue
        n = len(ex)
        avg_win = round(statistics.mean([r["_win"] for r in ex]), 3)
        med_like = int(statistics.median([r["_like_num"] for r in ex]))
        avg_ctr = round(statistics.mean([r["_ctr_num"] for r in ex]), 3)
        top10 = round(sum(1 for r in ex if r["_win"] >= 0.9) / n, 2)
        exs = sorted(ex, key=lambda r: (-r["_win"], -r["_like_num"]))[:5]
        cov, note = COVERAGE.get(a["id"], ("partial", ""))
        bcount = sum(1 for r in ex if r["_industry"] in beauty_ind)
        imix = collections.Counter(r["_industry"] for r in ex).most_common(3)
        angles_out.append({
            "id": a["id"], "name": a["name"], "short": a["short"], "desc": a["desc"],
            "count": n, "share": round(n / len(rows), 3), "avg_win": avg_win,
            "win_index": int(round(avg_win * 100)), "avg_ctr": avg_ctr,
            "median_like": med_like, "top10_rate": top10,
            "beauty_count": bcount, "beauty_share": round(bcount / max(1, len(beauty)), 3),
            "industry_mix": [{"name": k, "count": v} for k, v in imix],
            "coverage": cov, "coverage_note": note,
            "examples": [_ex_payload(r, P["thumbs"]) for r in exs],
        })
    angles_out.sort(key=lambda x: (-x["win_index"], -x["count"]))

    b_cnt = collections.Counter()
    for r in beauty:
        for k in r["_labels"]:
            b_cnt[k] += 1
    name_by_id = {a["id"]: a["name"] for a in ANGLES}
    beauty_top = [{"id": k, "name": name_by_id.get(k, k), "count": v} for k, v in b_cnt.most_common(8)]

    buckets = [("≤15s", 0, 15), ("16–30s", 15, 30), ("31–45s", 30, 45), ("46–60s", 45, 60), (">60s", 60, 9999)]
    media = []
    for label, lo, hi in buckets:
        durs = lambda r: _to_float((r.get("video_info") or {}).get("duration") or r.get("duration"), 0.0)
        ex = [r for r in covered if (durs(r) <= hi if lo == 0 else lo < durs(r) <= hi)]
        if not ex:
            continue
        media.append({"bucket": label, "count": len(ex), "share": round(len(ex) / len(covered), 3),
                      "avg_win": round(statistics.mean([r["_win"] for r in ex]), 3)})

    # Build top_ads (up to 60): identical to global sort when single-platform,
    # and ensures every active platform gets representation when multi-platform is active.
    active_pids = [pid for pid in PLATFORM_ORDER if any(r["_platform"] == pid for r in covered)]
    if len(active_pids) <= 1:
        top_rows = sorted(covered, key=lambda r: (-r["_win"], -r["_like_num"]))[:60]
    else:
        quota = max(5, 60 // len(active_pids))
        picked_keys = set()
        picked = []
        for pid in active_pids:
            prows = sorted([r for r in covered if r["_platform"] == pid], key=lambda r: (-r["_win"], -r["_like_num"]))
            for r in prows[:quota]:
                key = (r["_platform"], str(r.get("id") or ""))
                if key not in picked_keys:
                    picked_keys.add(key)
                    picked.append(r)
        if len(picked) < 60:
            for r in sorted(covered, key=lambda r: (-r["_win"], -r["_like_num"])):
                key = (r["_platform"], str(r.get("id") or ""))
                if key not in picked_keys:
                    picked_keys.add(key)
                    picked.append(r)
                if len(picked) >= 60:
                    break
        top_rows = sorted(picked[:60], key=lambda r: (-r["_win"], -r["_like_num"]))
    top_ads = [_ex_payload(r, P["thumbs"]) for r in top_rows]

    platforms_summary = {}
    for pid in PLATFORM_ORDER:
        pinfo = PLATFORMS[pid]
        p_eligible = [r for r in rows if r["_platform"] == pid]
        p_covered = [r for r in covered if r["_platform"] == pid]
        p_raw_count = raw_counts.get(pid, 0)
        if p_covered:
            avg_win_idx = int(round(statistics.mean([r["_win"] for r in p_covered]) * 100))
            best_aid = None
            best_score = (-1, -1)
            for a in ANGLES:
                a_rows = [r for r in p_covered if a["id"] in r["_labels"]]
                if not a_rows:
                    continue
                a_idx = int(round(statistics.mean([r["_win"] for r in a_rows]) * 100))
                score = (a_idx, len(a_rows))
                if score > best_score:
                    best_score = score
                    best_aid = a["id"]
        else:
            avg_win_idx = 0
            best_aid = None
        platforms_summary[pid] = {
            "id": pid,
            "label": pinfo["label"],
            "status": "active" if len(p_eligible) > 0 else "pending_ingest",
            "raw_count": p_raw_count,
            "classified_count": len(p_covered),
            "avg_win_index": avg_win_idx,
            "top_angle_id": best_aid,
            "updated_at": updated_ats.get(pid),
        }

    fw = {
        "verbal_8": ["Labels", "Questions", "Conditionals", "Commands", "Statements", "Lists/Steps", "Narratives", "Exclamations"],
        "visual_9": ["pattern-interrupt frame-1", "demonstration cut ≤2s", "unboxing ASMR", "before/after split",
                     "hands-only POV", "price reveal cuối", "testimonial-to-camera", "screen-recording", "prop sai kỳ vọng"],
        "covered_full": [a["id"] for a in angles_out if a["coverage"] == "full"],
        "covered_partial": [a["id"] for a in angles_out if a["coverage"] == "partial"],
        "gaps": [a["id"] for a in angles_out if a["coverage"] == "gap"],
        "gap_angles": [a["name"] for a in angles_out if a["coverage"] == "gap"],
        "framework_gaps": FRAMEWORK_GAPS,
        "verdict": "Framework đủ cho sản xuất & đo lường (S0–S8, G1–G8), nhưng chưa đủ cho vòng học angle từ thị trường: cần Angle Library + Gate G9 + nhịp radar tuần.",
        "proposed_v12": PROPOSED_V12,
    }

    payload = {
        "meta": {
            "title": "Winning Angle Radar — VN",
            "captured_at": time.strftime("%Y-%m-%d %H:%M"),
            "source": "TikTok Creative Center · Top Ads",
            "source_url": "https://ads.tiktok.com/business/creativecenter/inspiration/topads/pc/en?period=30&countryCode=VN",
            "country": "VN", "raw_ads": len(ROWS), "vi_ads": len(vi_rows), "labeled_ads": len(covered),
            "note": "win_index = điểm chuẩn hoá 0–100 từ percentile CTR (65%) + percentile like (35%) trong từng nền tảng. Không phải doanh thu; là chỉ báo sức hút sáng tạo.",
        },
        "kpis": {
            "raw_ads": len(ROWS), "vi_ads": len(vi_rows), "labeled": len(covered),
            "angles": len(angles_out),
            "top_angle": angles_out[0]["name"] if angles_out else "",
            "top_angle_index": angles_out[0]["win_index"] if angles_out else 0,
            "top_angle_by_volume": max(angles_out, key=lambda a: a["count"])["name"] if angles_out else "",
            "gap_count": len(fw["gaps"]), "beauty_ads": len(beauty),
        },
        "platforms": platforms_summary,
        "angles": angles_out,
        "beauty_top": beauty_top,
        "framework": fw,
        "agents": AGENTS,
        "media_patterns": media,
        "top_ads": top_ads,
        "industries": [{"name": k, "count": v} for k, v in collections.Counter(r["_industry"] for r in rows).most_common(10)],
    }

    with open(P["report"], "w", encoding="utf-8") as rf:
        json.dump(payload, rf, ensure_ascii=False, indent=1)

    # CSV tóm tắt
    with open(P["csv"], "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["id", "name", "count", "win_index", "avg_ctr", "median_like", "top10_rate", "coverage"])
        for a in angles_out:
            w.writerow([a["id"], a["name"], a["count"], a["win_index"], a["avg_ctr"],
                        a["median_like"], a["top10_rate"], a["coverage"]])

    log(f"saved report {P['report']} ({os.path.getsize(P['report'])} bytes)")
    return payload


def _download_thumbs(covered, thumbs_dir, log, limit=80):
    """Tải cover (nếu có Pillow + mạng). Lỗi từng ảnh bỏ qua."""
    try:
        from PIL import Image
    except Exception:
        log("thumbs: không có Pillow, bỏ qua ảnh")
        return
    import io
    import urllib.request

    picks = {}
    for a in ANGLES:
        ex = sorted([r for r in covered if a["id"] in r["_labels"]], key=lambda r: (-r["_win"], -(r.get("like") or 0)))
        for r in ex[:3]:
            picks[r["id"]] = r
    for r in sorted(covered, key=lambda r: (-r["_win"], -(r.get("like") or 0)))[:40]:
        picks[r["id"]] = r
    items = list(picks.values())[:limit]
    done = 0
    for r in items:
        fn = os.path.join(thumbs_dir, f"{r['id']}.jpg")
        if os.path.exists(fn) and os.path.getsize(fn) > 5000:
            continue
        url = ((r.get("video_info") or {}).get("cover") or "")
        if not url:
            continue
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", "Referer": "https://ads.tiktok.com/"})
            data = urllib.request.urlopen(req, timeout=20).read()
            im = Image.open(io.BytesIO(data)).convert("RGB")
            w, h = im.size
            scale = max(360 / w, 640 / h)
            im = im.resize((int(w * scale) + 1, int(h * scale) + 1))
            w, h = im.size
            left, top = (w - 360) // 2, (h - 640) // 2
            im.crop((left, top, left + 360, top + 640)).save(fn, quality=80)
            done += 1
        except Exception:
            pass
    log(f"thumbs ok: {done}/{len(items)}")


# --------------------------------------------------------------------------- report helpers

def load_report(home=None):
    P = paths(home)
    if not os.path.exists(P["report"]):
        raise RuntimeError("Chưa có báo cáo (winning-angles.json). Chạy crawl + analyze trước.")
    return json.load(open(P["report"], encoding="utf-8"))


def summary_text(rep):
    k = rep.get("kpis", {})
    lines = [
        f"Angle Radar — {rep.get('meta', {}).get('country', 'VN')} · {rep.get('meta', {}).get('captured_at', '')}",
        f"raw={k.get('raw_ads')} · vi={k.get('vi_ads')} · labeled={k.get('labeled')} · angles={k.get('angles')}",
        f"Top angle: {k.get('top_angle')} (index {k.get('top_angle_index')}) · nhiều ad nhất: {k.get('top_angle_by_volume')} · gap={k.get('gap_count')}",
    ]
    plats = rep.get("platforms") or {}
    if plats:
        ps = [
            f"{pid}:{p.get('status')}({p.get('classified_count', 0)}/{p.get('raw_count', 0)})"
            for pid, p in plats.items()
        ]
        lines.append("Platforms: " + " · ".join(ps))
    lines.extend(["", "Top angles:"])
    for a in rep.get("angles", [])[:10]:
        lines.append(f"  {a['id']:>3} {a['name'][:38]:<38} n={a['count']:<4} idx={a['win_index']:<3} cov={a['coverage']}")
    return "\n".join(lines)


def _sanitize_ad_for_web(ad, available_thumbs):
    if not isinstance(ad, dict):
        return ad
    out = {k: v for k, v in ad.items() if k != "video_url"}
    aid = str(out.get("id") or "").strip()
    fname = f"{aid}.jpg"
    if aid.isdigit() and fname in available_thumbs:
        out["cover"] = f"/angle-media/{fname}"
    else:
        cov = str(out.get("cover") or "")
        out["cover"] = cov if cov.startswith("/angle-media/") and cov.endswith(".jpg") else ""
    return out


def sanitize_report_for_web(rep, thumbs_dir=None):
    available = set()
    if thumbs_dir and os.path.isdir(thumbs_dir):
        available = {f for f in os.listdir(thumbs_dir) if f.endswith(".jpg")}
    cleaned = dict(rep)
    if isinstance(cleaned.get("top_ads"), list):
        cleaned["top_ads"] = [_sanitize_ad_for_web(a, available) for a in cleaned["top_ads"]]
    if isinstance(cleaned.get("angles"), list):
        cleaned["angles"] = [
            {**a, "examples": [_sanitize_ad_for_web(ex, available) for ex in (a.get("examples") or [])]}
            for a in cleaned["angles"]
        ]
    return cleaned


def push_remote(base_url, token, home=None, timeout=30):
    """Push winning-angles.json directly to Creative Hook Lab Worker (/api/integrations/angle-radar)."""
    import urllib.request
    import urllib.error
    P = paths(home)
    if not os.path.exists(P["report"]):
        raise RuntimeError("Chưa có winning-angles.json để đẩy lên web app.")
    rep = json.load(open(P["report"], encoding="utf-8"))
    cleaned = sanitize_report_for_web(rep, P["thumbs"])
    url = base_url.rstrip("/") + "/api/integrations/angle-radar"
    body = json.dumps(cleaned, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "CreativeHookLab-AngleRadar-MCP/1.0",
            "Authorization": f"Bearer {token}",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")[:400]
        raise RuntimeError(f"Hook Lab trả HTTP {exc.code}: {detail}") from exc


def publish(target_dir, home=None, with_thumbs=True):
    """Copy report (đã làm sạch CSP) và ảnh vào thư mục public/prototype-v2 của web app."""
    P = paths(home)
    if not os.path.exists(P["report"]):
        raise RuntimeError("Chưa có winning-angles.json để publish.")
    os.makedirs(target_dir, exist_ok=True)
    n_img = 0
    media_dir = os.path.join(target_dir, "angle-media")
    if with_thumbs and os.path.isdir(P["thumbs"]):
        os.makedirs(media_dir, exist_ok=True)
        for f in os.listdir(P["thumbs"]):
            if f.endswith(".jpg"):
                shutil.copy2(os.path.join(P["thumbs"], f), os.path.join(media_dir, f))
                n_img += 1
    rep = json.load(open(P["report"], encoding="utf-8"))
    cleaned = sanitize_report_for_web(rep, media_dir if os.path.isdir(media_dir) else P["thumbs"])
    dst = os.path.join(target_dir, "winning-angles.json")
    with open(dst, "w", encoding="utf-8") as fh:
        json.dump(cleaned, fh, ensure_ascii=False, indent=2)
    return {"ok": True, "report": dst, "images": n_img}


def status(home=None):
    P = paths(home)
    plat_files = {}
    any_raw = False
    for pid, ppath in P["platforms_raw"].items():
        exists = os.path.exists(ppath)
        any_raw = any_raw or exists
        n_lines = 0
        if exists:
            try:
                n_lines = sum(1 for _ in open(ppath, encoding="utf-8"))
            except Exception:
                pass
        plat_files[pid] = {"exists": exists, "raw_lines": n_lines, "raw_path": ppath}
    out = {"home": P["home"], "has_raw": any_raw,
           "has_report": os.path.exists(P["report"]),
           "platform_files": plat_files}
    if os.path.exists(P["raw"]):
        out["raw_lines"] = plat_files["tiktok_vn"]["raw_lines"]
    if os.path.exists(P["meta"]):
        try:
            out["meta"] = json.load(open(P["meta"], encoding="utf-8"))
        except Exception:
            pass
    if out["has_report"]:
        try:
            rep = json.load(open(P["report"], encoding="utf-8"))
            out["kpis"] = rep.get("kpis", {})
            out["platforms"] = rep.get("platforms", {})
            out["captured_at"] = rep.get("meta", {}).get("captured_at")
            out["top_angles"] = [{"id": a["id"], "name": a["name"], "win_index": a["win_index"],
                                  "count": a["count"], "coverage": a["coverage"]}
                                 for a in rep.get("angles", [])[:5]]
        except Exception:
            pass
    out["thumbs"] = len([f for f in os.listdir(P["thumbs"]) if f.endswith(".jpg")]) if os.path.isdir(P["thumbs"]) else 0
    return out


# --------------------------------------------------------------------------- CLI

def _main():
    ap = argparse.ArgumentParser(description="Angle Radar — crawl / analyze / publish")
    ap.add_argument("--home", default=None, help="thư mục dữ liệu (mặc định ~/.angle-radar hoặc $ANGLE_RADAR_HOME)")
    sub = ap.add_subparsers(dest="cmd", required=True)

    c = sub.add_parser("crawl")
    c.add_argument("--country", default="VN")
    c.add_argument("--periods", default="30,180")
    c.add_argument("--orders", default="for_you,ctr")
    c.add_argument("--max-clicks", type=int, default=40)
    c.add_argument("--append", action="store_true")
    c.add_argument("--clean", action="store_true")

    a = sub.add_parser("analyze")
    a.add_argument("--raw", default=None)
    a.add_argument("--no-thumbs", action="store_true")

    r = sub.add_parser("run")
    r.add_argument("--country", default="VN")
    r.add_argument("--periods", default="30,180")
    r.add_argument("--orders", default="for_you,ctr")
    r.add_argument("--max-clicks", type=int, default=40)
    r.add_argument("--no-thumbs", action="store_true")

    s = sub.add_parser("status")
    sub.add_parser("summary")

    p = sub.add_parser("publish")
    p.add_argument("target_dir")
    p.add_argument("--no-thumbs", action="store_true")

    ing = sub.add_parser("ingest")
    ing.add_argument("--platform", required=True, choices=list(PLATFORM_ORDER))
    ing.add_argument("--file", required=True, dest="file_path")
    ing.add_argument("--push-live", action="store_true")
    ing.add_argument("--no-thumbs", action="store_true")

    args = ap.parse_args()
    if args.cmd == "crawl":
        res = crawl(country=args.country, periods=tuple(int(x) for x in args.periods.split(",")),
                    orders=tuple(args.orders.split(",")), max_clicks=args.max_clicks,
                    home=args.home, append=args.append, clean=args.clean)
        print(json.dumps(res, ensure_ascii=False, indent=1))
    elif args.cmd == "analyze":
        rep = analyze(raw_path=args.raw, home=args.home, thumbs=not args.no_thumbs)
        print(summary_text(rep))
    elif args.cmd == "run":
        res = crawl(country=args.country, periods=tuple(int(x) for x in args.periods.split(",")),
                    orders=tuple(args.orders.split(",")), max_clicks=args.max_clicks, home=args.home)
        rep = analyze(home=args.home, thumbs=not args.no_thumbs)
        print(json.dumps({"crawl": {k: res[k] for k in ("unique", "elapsed_s")}, "kpis": rep["kpis"]},
                         ensure_ascii=False, indent=1))
    elif args.cmd == "status":
        print(json.dumps(status(args.home), ensure_ascii=False, indent=1))
    elif args.cmd == "summary":
        print(summary_text(load_report(args.home)))
    elif args.cmd == "publish":
        print(json.dumps(publish(args.target_dir, args.home, with_thumbs=not args.no_thumbs),
                         ensure_ascii=False, indent=1))
    elif args.cmd == "ingest":
        res = ingest_platform(args.platform, file_path=args.file_path, push_live=args.push_live,
                              home=args.home, thumbs=not args.no_thumbs)
        print(json.dumps(res, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    _main()
