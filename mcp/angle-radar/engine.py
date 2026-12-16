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
    }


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
    t = (r.get("ad_title") or "").lower()
    return (r.get("brand_name") or "").lower() in ("tiktok", "tiktok for business") or any(
        x in t for x in ("tiktok ads manager", "bán hàng trên tiktok", "tiktok shop seller")
    )


def _ex_payload(r, thumbs_dir):
    vid = r.get("video_info") or {}
    fn = os.path.join(thumbs_dir, f"{r['id']}.jpg")
    cover = f"/angle-media/{r['id']}.jpg" if os.path.exists(fn) else (vid.get("cover") or "")
    return {
        "id": str(r["id"]), "title": (r.get("ad_title") or "").strip(),
        "brand": r.get("brand_name") or "", "industry": r.get("_industry"),
        "like": r.get("like") or 0, "ctr": r.get("ctr") or 0,
        "duration": round(vid.get("duration") or 0, 1), "win": r["_win"],
        "cover": cover,
        "video_url": ((vid.get("video_url") or {}).get("720p") or (vid.get("video_url") or {}).get("540p") or ""),
        "ad_url": "https://ads.tiktok.com/business/creativecenter/inspiration/topads/pc/en?period=30&countryCode=VN",
        "pos": [k for k in r["_labels"]],
    }


def analyze(raw_path=None, home=None, thumbs=True, log=None):
    log = log or (lambda s: print(s, file=sys.stderr, flush=True))
    P = paths(home)
    raw_path = raw_path or P["raw"]
    if not os.path.exists(raw_path):
        raise RuntimeError(f"Chưa có dữ liệu thô: {raw_path}. Chạy crawl trước.")
    ROWS = []
    with open(raw_path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                ROWS.append(json.loads(line))
            except Exception:
                pass
    if not ROWS:
        raise RuntimeError("File dữ liệu thô rỗng.")

    for r in ROWS:
        r["_lang"] = lang(r.get("ad_title", ""))
        r["_industry"] = map_industry(r.get("industry_key", ""))
        r["_labels"] = classify(r.get("ad_title", ""))

    rows = [r for r in ROWS if r["_lang"] == "vi" and not _is_selfpromo(r)]
    if not rows:
        raise RuntimeError("Không có ad tiếng Việt nào trong dữ liệu.")
    ctrs = sorted([r.get("ctr") or 0 for r in rows])
    likes = sorted([r.get("like") or 0 for r in rows])
    for r in rows:
        r["_win"] = win_score(r.get("ctr") or 0, r.get("like") or 0, ctrs, likes)
    covered = [r for r in rows if r["_labels"]]
    log(f"vi ads={len(rows)} classified={len(covered)} ({len(covered)/len(rows)*100:.1f}%)")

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
        med_like = int(statistics.median([r.get("like") or 0 for r in ex]))
        avg_ctr = round(statistics.mean([r.get("ctr") or 0 for r in ex]), 3)
        top10 = round(sum(1 for r in ex if r["_win"] >= 0.9) / n, 2)
        exs = sorted(ex, key=lambda r: (-r["_win"], -(r.get("like") or 0)))[:5]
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
        durs = lambda r: ((r.get("video_info") or {}).get("duration") or 0)
        ex = [r for r in covered if (durs(r) <= hi if lo == 0 else lo < durs(r) <= hi)]
        if not ex:
            continue
        media.append({"bucket": label, "count": len(ex), "share": round(len(ex) / len(covered), 3),
                      "avg_win": round(statistics.mean([r["_win"] for r in ex]), 3)})

    top_ads = [_ex_payload(r, P["thumbs"]) for r in
               sorted(covered, key=lambda r: (-r["_win"], -(r.get("like") or 0)))[:60]]

    fw = {
        "verbal_8": ["Labels", "Questions", "Conditionals", "Commands", "Statements", "Lists/Steps", "Narratives", "Exclamations"],
        "visual_9": ["pattern-interrupt frame-1", "demonstration cut ≤2s", "unboxing ASMR", "before/after split",
                     "hands-only POV", "price reveal cuối", "testimonial-to-camera", "screen-recording", "prop sai kỳ vọng"],
        "covered_full": [a["id"] for a in angles_out if a["coverage"] == "full"],
        "covered_partial": [a["id"] for a in angles_out if a["coverage"] == "partial"],
        "gaps": [a["id"] for a in angles_out if a["coverage"] == "gap"],
        "gap_angles": [a["name"] for a in angles_out if a["coverage"] == "gap"],
        "verdict": "Framework đủ cho sản xuất & đo lường (S0–S8, G1–G8), nhưng chưa đủ cho vòng học angle từ thị trường: cần Angle Library + Gate G9 + nhịp radar tuần.",
    }

    payload = {
        "meta": {
            "title": "Winning Angle Radar — VN",
            "captured_at": time.strftime("%Y-%m-%d %H:%M"),
            "source": "TikTok Creative Center · Top Ads",
            "source_url": "https://ads.tiktok.com/business/creativecenter/inspiration/topads/pc/en?period=30&countryCode=VN",
            "country": "VN", "raw_ads": len(ROWS), "vi_ads": len(rows), "labeled_ads": len(covered),
            "note": "win_index = điểm chuẩn hoá 0–100 từ percentile CTR (65%) + percentile like (35%) trong tập ad tiếng Việt. Không phải doanh thu; là chỉ báo sức hút sáng tạo.",
        },
        "kpis": {
            "raw_ads": len(ROWS), "vi_ads": len(rows), "labeled": len(covered),
            "angles": len(angles_out),
            "top_angle": angles_out[0]["name"] if angles_out else "",
            "top_angle_index": angles_out[0]["win_index"] if angles_out else 0,
            "top_angle_by_volume": max(angles_out, key=lambda a: a["count"])["name"] if angles_out else "",
            "gap_count": len(fw["gaps"]), "beauty_ads": len(beauty),
        },
        "angles": angles_out,
        "beauty_top": beauty_top,
        "framework": fw,
        "media_patterns": media,
        "top_ads": top_ads,
        "industries": [{"name": k, "count": v} for k, v in collections.Counter(r["_industry"] for r in rows).most_common(10)],
    }

    json.dump(payload, open(P["report"], "w", encoding="utf-8"), ensure_ascii=False, indent=1)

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
        "",
        "Top angles:",
    ]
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
    out = {"home": P["home"], "has_raw": os.path.exists(P["raw"]),
           "has_report": os.path.exists(P["report"])}
    if out["has_raw"]:
        try:
            out["raw_lines"] = sum(1 for _ in open(P["raw"], encoding="utf-8"))
        except Exception:
            pass
    if os.path.exists(P["meta"]):
        try:
            out["meta"] = json.load(open(P["meta"], encoding="utf-8"))
        except Exception:
            pass
    if out["has_report"]:
        try:
            rep = json.load(open(P["report"], encoding="utf-8"))
            out["kpis"] = rep.get("kpis", {})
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


if __name__ == "__main__":
    _main()
