#!/usr/bin/env python3
"""MCP server (stdio) cho Angle Radar — bọc engine cào TikTok Top Ads.

Chạy:  python3 server.py
Nói chuyện bằng JSON-RPC 2.0, mỗi message 1 dòng JSON trên stdin/stdout (chuẩn MCP stdio).
Không cần thư viện MCP ngoài — chỉ Python 3.9+. Cào cần Playwright (xem HUONG-DAN).
"""
from __future__ import annotations

import json
import os
import sys
import threading
import time
import traceback

for _stream in (sys.stdin, sys.stdout, sys.stderr):
    if hasattr(_stream, "reconfigure"):
        try:
            _stream.reconfigure(encoding="utf-8")
        except Exception:
            pass

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import engine  # noqa: E402

SERVER_NAME = "angle-radar"
SERVER_VERSION = "1.1.0"
PROTOCOL_FALLBACK = "2025-06-18"

JOBS = {}
JOBS_LOCK = threading.Lock()


# --------------------------------------------------------------------------- helpers

def send(msg):
    sys.stdout.write(json.dumps(msg, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def log(s):
    sys.stderr.write(str(s) + "\n")
    sys.stderr.flush()


def text_result(obj, is_error=False):
    if isinstance(obj, str):
        text = obj
    else:
        text = json.dumps(obj, ensure_ascii=False, indent=1)
    return {"content": [{"type": "text", "text": text}], "isError": bool(is_error)}


def _json_type(v):
    if isinstance(v, bool) or isinstance(v, int) or isinstance(v, float) or isinstance(v, str):
        return v
    return json.dumps(v, ensure_ascii=False)


# --------------------------------------------------------------------------- tools spec

TOOLS = [
    {
        "name": "angle_radar_run",
        "description": (
            "Chạy trọn vòng Winning Angle Radar: cào TikTok Creative Center Top Ads (mặc định VN, 30+180 ngày, "
            "sort For You + CTR), lọc tiếng Việt, gắn 18 nhãn angle, chấm win_index, tải thumbnail và ghi "
            "winning-angles.json. Chạy nền (background job) — trả về job_id; theo dõi bằng angle_radar_job. "
            "Thường mất 8–20 phút cho 4 lượt cào."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "country": {"type": "string", "default": "VN", "description": "Mã quốc gia TikTok (VN, US, ...)"},
                "periods": {"type": "array", "items": {"type": "integer"}, "default": [30, 180], "description": "Cửa sổ ngày: 30, 180 hoặc cả 30,180"},
                "orders": {"type": "array", "items": {"type": "string"}, "default": ["for_you", "ctr"], "description": "Kiểu sort: for_you | ctr | likes"},
                "max_clicks": {"type": "integer", "default": 40, "description": "Số lần bấm 'View More' mỗi lượt (giảm nếu muốn nhanh)"},
                "thumbs": {"type": "boolean", "default": True, "description": "Tải ảnh cover ad thắng (cần Pillow + mạng)"},
                "wait_s": {"type": "integer", "default": 0, "description": "Nếu >0 thì chờ tối đa bấy nhiêu giây rồi trả kết quả/ job_id"},
            },
        },
    },
    {
        "name": "angle_radar_job",
        "description": "Kiểm tra tiến độ/kết quả một job đã bắt đầu bằng angle_radar_run (job_id).",
        "inputSchema": {
            "type": "object",
            "properties": {"job_id": {"type": "string"}},
            "required": ["job_id"],
        },
    },
    {
        "name": "angle_radar_status",
        "description": "Xem trạng thái dữ liệu Angle Radar hiện có: đã cào chưa, bao nhiêu ad, có báo cáo chưa, top angle.",
        "inputSchema": {"type": "object", "properties": {}},
    },
    {
        "name": "angle_radar_analyze",
        "description": (
            "Chạy lại phân tích trên dữ liệu thô đã có (raw jsonl): gắn nhãn 18 angle, chấm win_index, "
            "ghi winning-angles.json + CSV. Nhanh (giây). Dùng khi đã có dữ liệu hoặc sửa bộ từ khoá."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "thumbs": {"type": "boolean", "default": False, "description": "Tải ảnh cover (chậm hơn)"},
                "raw_path": {"type": "string", "description": "Đường dẫn file jsonl thay thế (tuỳ chọn)"},
            },
        },
    },
    {
        "name": "angle_radar_summary",
        "description": "Đọc báo cáo angle mới nhất: KPIs, trạng thái 4 nền tảng (tiktok_vn, douyin, instagram_reels, facebook_reels), top angle thắng, gap, media patterns.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "top": {"type": "integer", "default": 10},
                "platform": {
                    "type": "string",
                    "enum": ["all", "tiktok_vn", "douyin", "instagram_reels", "facebook_reels"],
                    "default": "all",
                    "description": "Lọc theo nền tảng (all | tiktok_vn | douyin | instagram_reels | facebook_reels)",
                },
            },
        },
    },
    {
        "name": "angle_radar_top_ads",
        "description": "Lấy ad thắng thật từ báo cáo (có title, brand, ngành, platform, CTR, like, duration, win, cover). Lọc theo angle_id, ngành hoặc platform.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "angle_id": {"type": "string", "description": "Mã angle A1..A18 (tuỳ chọn)"},
                "industry": {"type": "string", "description": "Tên ngành (tuỳ chọn, vd Skincare)"},
                "platform": {
                    "type": "string",
                    "enum": ["all", "tiktok_vn", "douyin", "instagram_reels", "facebook_reels"],
                    "default": "all",
                    "description": "Lọc theo nền tảng (all | tiktok_vn | douyin | instagram_reels | facebook_reels)",
                },
                "min_win": {"type": "number", "default": 0},
                "limit": {"type": "integer", "default": 10},
            },
        },
    },
    {
        "name": "angle_radar_angles",
        "description": "Danh mục 18 nhóm angle (id, tên, mô tả, từ khoá nhận diện) — để agent viết hook đúng angle.",
        "inputSchema": {"type": "object", "properties": {}},
    },
    {
        "name": "angle_radar_publish",
        "description": (
            "Đẩy kết quả vào web app (Creative Hook Lab hoặc EVG Growth OS): copy winning-angles.json (+ ảnh angle-media/) "
            "vào ANGLE_RADAR_PUBLISH_DIR và/hoặc đẩy trực tiếp qua API POST /api/integrations/angle-radar khi set push_live=true "
            "(dùng HOOKLAB_BASE_URL + EVG_TOKEN) để web app cập nhật tức thì."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "target_dir": {"type": "string", "description": "Thư mục static của app (vd prototype-v2 hoặc public)"},
                "with_thumbs": {"type": "boolean", "default": True},
                "push_live": {"type": "boolean", "default": False, "description": "Đẩy thẳng lên Cloudflare Worker qua POST /api/integrations/angle-radar"},
                "base_url": {"type": "string", "description": "URL Creative Hook Lab Worker (mặc định HOOKLAB_BASE_URL)"},
            },
        },
    },
    {
        "name": "angle_radar_ingest_platform",
        "description": (
            "Nạp (ingest) dữ liệu creative thật từ Douyin, Instagram Reels, Facebook Reels hoặc TikTok VN "
            "(qua danh sách items hoặc file .json/.jsonl/.csv), chuẩn hoá trường, gộp chống trùng, phân tích lại "
            "winning-angles.json đa nền tảng và tuỳ chọn đẩy live lên Cloudflare D1 (push_live=true)."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "platform": {
                    "type": "string",
                    "enum": ["tiktok_vn", "douyin", "instagram_reels", "facebook_reels"],
                    "description": "Nền tảng nguồn dữ liệu",
                },
                "file_path": {"type": "string", "description": "Đường dẫn file .json, .jsonl hoặc .csv (tuỳ chọn nếu truyền items)"},
                "items": {
                    "type": "array",
                    "items": {"type": "object"},
                    "description": "Danh sách bản ghi thô cần ingest (tuỳ chọn nếu truyền file_path)",
                },
                "push_live": {
                    "type": "boolean",
                    "default": False,
                    "description": "Đẩy báo cáo cập nhật lên Cloudflare D1 sau khi ingest",
                },
            },
            "required": ["platform"],
        },
    },
]


# --------------------------------------------------------------------------- job runner

def _start_job(args):
    job_id = f"ar-{int(time.time())}-{len(JOBS) + 1}"
    job = {"id": job_id, "status": "running", "started_at": time.strftime("%Y-%m-%d %H:%M:%S"),
           "log": [], "result": None, "error": None, "progress": "starting"}
    with JOBS_LOCK:
        JOBS[job_id] = job

    def run():
        try:
            country = str(args.get("country") or "VN")
            periods = tuple(int(x) for x in (args.get("periods") or [30, 180]))
            orders = tuple(str(x) for x in (args.get("orders") or ["for_you", "ctr"]))
            max_clicks = int(args.get("max_clicks") or 40)
            thumbs = bool(args.get("thumbs", True))

            def jlog(s):
                line = str(s)
                job["log"].append(line)
                job["log"] = job["log"][-80:]
                job["progress"] = line[:200]
                log(f"[{job_id}] {line}")

            jlog("crawl start")
            cres = engine.crawl(country=country, periods=periods, orders=orders,
                                max_clicks=max_clicks, log=jlog)
            jlog("crawl done, analyze start")
            rep = engine.analyze(thumbs=thumbs, log=jlog)
            job["result"] = {
                "crawl": {"unique": cres["unique"], "elapsed_s": cres["elapsed_s"]},
                "kpis": rep["kpis"],
                "top_angles": [{"id": a["id"], "name": a["name"], "win_index": a["win_index"],
                                "count": a["count"], "coverage": a["coverage"]}
                               for a in rep["angles"][:10]],
                "report_path": engine.paths()["report"],
            }
            job["status"] = "done"
            job["finished_at"] = time.strftime("%Y-%m-%d %H:%M:%S")
            jlog("done")
        except Exception as e:  # noqa: BLE001
            job["status"] = "error"
            job["error"] = str(e)
            job["log"].append("ERROR " + str(e)[:500])
            log(traceback.format_exc())

    t = threading.Thread(target=run, name=job_id, daemon=True)
    t.start()
    return job


def _job_view(job):
    return {
        "job_id": job["id"], "status": job["status"], "progress": job.get("progress"),
        "started_at": job.get("started_at"), "finished_at": job.get("finished_at"),
        "error": job.get("error"), "result": job.get("result"),
        "log_tail": job.get("log", [])[-15:],
    }


# --------------------------------------------------------------------------- tool handlers

def handle_tool(name, args):
    args = args or {}
    if name == "angle_radar_run":
        job = _start_job(args)
        wait_s = int(args.get("wait_s") or 0)
        if wait_s > 0:
            deadline = time.time() + wait_s
            while time.time() < deadline and job["status"] == "running":
                time.sleep(1.0)
        return text_result(_job_view(job))

    if name == "angle_radar_job":
        jid = str(args.get("job_id") or "")
        job = JOBS.get(jid)
        if not job:
            return text_result({"error": f"Không tìm thấy job {jid}. Job hiện có: {list(JOBS)[-5:]}"}, True)
        return text_result(_job_view(job))

    if name == "angle_radar_status":
        return text_result(engine.status())

    if name == "angle_radar_analyze":
        rep = engine.analyze(raw_path=args.get("raw_path"), thumbs=bool(args.get("thumbs", False)))
        return text_result({
            "kpis": rep["kpis"],
            "top_angles": [{"id": a["id"], "name": a["name"], "win_index": a["win_index"],
                            "count": a["count"], "coverage": a["coverage"]}
                           for a in rep["angles"][:10]],
            "summary": engine.summary_text(rep),
        })

    if name == "angle_radar_summary":
        rep = engine.load_report()
        top = max(1, int(args.get("top") or 10))
        plat = str(args.get("platform") or "all").strip()
        if plat != "all" and plat not in engine.PLATFORMS:
            return text_result({"error": f"Platform không hợp lệ: {plat}"}, True)
        top_angles = rep.get("angles", [])[:top]
        if plat != "all":
            filtered_angles = []
            for a in top_angles:
                exs = [ex for ex in (a.get("examples") or []) if (ex.get("platform") or "tiktok_vn") == plat]
                filtered_angles.append({**a, "examples": exs})
            top_angles = filtered_angles
        out = {
            "meta": rep.get("meta"),
            "kpis": rep.get("kpis"),
            "platforms": rep.get("platforms", {}),
            "top_angles": top_angles,
            "framework": rep.get("framework"),
            "media_patterns": rep.get("media_patterns"),
            "summary": engine.summary_text(rep),
        }
        if plat != "all":
            out["platform_filter"] = plat
            out["platform_summary"] = (rep.get("platforms") or {}).get(plat)
        return text_result(out)

    if name == "angle_radar_top_ads":
        rep = engine.load_report()
        ads = rep.get("top_ads", [])
        aid = args.get("angle_id")
        ind = args.get("industry")
        plat = str(args.get("platform") or "all").strip()
        if plat != "all" and plat not in engine.PLATFORMS:
            return text_result({"error": f"Platform không hợp lệ: {plat}"}, True)
        min_win = float(args.get("min_win") or 0)
        limit = max(1, int(args.get("limit") or 10))
        out = []
        seen_keys = set()

        def _matches(ad):
            if ad.get("win", 0) < min_win:
                return False
            if ind and ad.get("industry") != ind:
                return False
            if plat != "all" and (ad.get("platform") or "tiktok_vn") != plat:
                return False
            return True

        if aid and rep.get("angles"):
            aid_u = str(aid).upper()
            for a in rep["angles"]:
                if a["id"].upper() == aid_u:
                    for ex in a.get("examples", []):
                        if _matches(ex):
                            k = (ex.get("platform") or "tiktok_vn", str(ex.get("id") or ""))
                            if k not in seen_keys:
                                seen_keys.add(k)
                                out.append(ex)
                    break
            for r in ads:
                if aid_u in [str(p).upper() for p in (r.get("pos") or [])] and _matches(r):
                    k = (r.get("platform") or "tiktok_vn", str(r.get("id") or ""))
                    if k not in seen_keys:
                        seen_keys.add(k)
                        out.append(r)
        else:
            for r in ads:
                if _matches(r):
                    out.append(r)
        out.sort(key=lambda r: -r.get("win", 0))
        return text_result({"count": len(out[:limit]), "platform": plat, "ads": out[:limit]})

    if name == "angle_radar_angles":
        from classify import ANGLES
        return text_result({"count": len(ANGLES),
                            "angles": [{"id": a["id"], "name": a["name"], "short": a["short"],
                                        "desc": a["desc"], "keywords": a["kw"]} for a in ANGLES]})

    if name == "angle_radar_publish":
        target = args.get("target_dir") or os.environ.get("ANGLE_RADAR_PUBLISH_DIR")
        push_live = bool(args.get("push_live", False))
        base_url = (args.get("base_url") or os.environ.get("HOOKLAB_BASE_URL") or "").strip()
        evg_token = (os.environ.get("EVG_TOKEN") or "").strip()
        if not target and not push_live:
            return text_result({"error": "Thiếu target_dir (và chưa set ANGLE_RADAR_PUBLISH_DIR hoặc push_live=true)."}, True)
        res = {"ok": True}
        if target:
            res["local"] = engine.publish(target, with_thumbs=bool(args.get("with_thumbs", True)))
        if push_live:
            if not base_url or not evg_token:
                return text_result({"error": "push_live=true cần HOOKLAB_BASE_URL và EVG_TOKEN trong env."}, True)
            res["remote"] = engine.push_remote(base_url, evg_token)
        return text_result(res)

    if name == "angle_radar_ingest_platform":
        plat = str(args.get("platform") or "").strip()
        res = engine.ingest_platform(
            platform=plat,
            items=args.get("items"),
            file_path=args.get("file_path"),
            push_live=bool(args.get("push_live", False)),
        )
        return text_result(res)

    return text_result({"error": f"Unknown tool: {name}"}, True)


# --------------------------------------------------------------------------- JSON-RPC loop

def handle_message(msg):
    if not isinstance(msg, dict):
        return None
    method = msg.get("method")
    mid = msg.get("id")
    params = msg.get("params") or {}

    if mid is None:
        # notification (notifications/initialized, notifications/cancelled...)
        return None

    if method == "initialize":
        ver = params.get("protocolVersion") or PROTOCOL_FALLBACK
        return {
            "jsonrpc": "2.0", "id": mid,
            "result": {
                "protocolVersion": ver,
                "capabilities": {"tools": {"listChanged": False}},
                "serverInfo": {"name": SERVER_NAME, "version": SERVER_VERSION},
                "instructions": (
                    "Angle Radar đa nền tảng (tiktok_vn, douyin, instagram_reels, facebook_reels): cào TikTok Creative Center Top Ads (VN) "
                    "hoặc ingest dữ liệu từ Douyin/IG/FB Reels bằng angle_radar_ingest_platform, gắn 18 nhãn angle đa ngôn ngữ, chấm win_index, "
                    "đối chiếu framework EVG. Dùng angle_radar_summary / angle_radar_top_ads để đọc kết quả, angle_radar_publish để đẩy vào web app."
                ),
            },
        }

    if method == "ping":
        return {"jsonrpc": "2.0", "id": mid, "result": {}}

    if method == "tools/list":
        return {"jsonrpc": "2.0", "id": mid, "result": {"tools": TOOLS}}

    if method == "resources/list":
        return {"jsonrpc": "2.0", "id": mid, "result": {"resources": []}}

    if method == "prompts/list":
        return {"jsonrpc": "2.0", "id": mid, "result": {"prompts": []}}

    if method == "tools/call":
        name = params.get("name")
        args = params.get("arguments") or {}
        try:
            result = handle_tool(name, args)
        except Exception as e:  # noqa: BLE001
            log(traceback.format_exc())
            result = text_result({"error": str(e)}, True)
        return {"jsonrpc": "2.0", "id": mid, "result": result}

    return {"jsonrpc": "2.0", "id": mid,
            "error": {"code": -32601, "message": f"Method not found: {method}"}}


def main():
    log(f"[{SERVER_NAME}] stdio server v{SERVER_VERSION} — home={engine.home_dir()}")
    for raw in sys.stdin:
        raw = raw.strip()
        if not raw:
            continue
        try:
            msg = json.loads(raw)
        except Exception:
            log("bad json: " + raw[:200])
            continue
        try:
            resp = handle_message(msg)
        except Exception as e:  # noqa: BLE001
            log(traceback.format_exc())
            if isinstance(msg, dict) and msg.get("id") is not None:
                resp = {"jsonrpc": "2.0", "id": msg.get("id"),
                        "error": {"code": -32603, "message": str(e)}}
            else:
                resp = None
        if resp is not None:
            send(resp)


if __name__ == "__main__":
    main()
