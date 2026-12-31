#!/usr/bin/env python3
"""
Antigravity Auto-Picker UI Generator (Rule #22AL — v2.2.0 Motion + Strict Segment Filter)
Generates a self-contained, CSP-safe, generative_ui-compliant HTML Template Picker:
  - 17/17 embedded real photographic .webp posters (fail-closed)
  - 16/16 embedded smooth animated .webp motion previews from REAL template videos + "Bật/Tắt hình động" toggle
  - Strict primary-segment filtering (hides TPL-00 when filtering by segment, sorts primary matches to row #1, live counts on pills)
  - Real S0 product thumbnail in header & card top-left corner + Top-3 AI recommender + QA Gate Inspector
"""
from __future__ import annotations

import argparse
import base64
import io
import json
import os
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SSOT_PATH = ROOT / "integrations" / "video-templates-v2.json"
POSTER_DIR = ROOT / "prototype-v2" / "style-previews" / "templates"
DEFAULT_LOOPS_DIR = ROOT / "local-media-output" / "_THU_VIEN_VIDEO_THANH_PHAM" / "00_BO_CLIP_GOLD_CHUAN_MAU" / "_template_loops"
ANIM_CACHE_DIR = ROOT / "local-media-output" / "_template_pickers" / "_anim_webp_cache"


def encode_image_data_uri(img_path: Path, max_w: int = 240, quality: int = 76) -> str:
    if not img_path or not img_path.exists():
        return ""
    try:
        from PIL import Image, ImageOps  # type: ignore

        with Image.open(img_path) as im:
            im = ImageOps.exif_transpose(im).convert("RGB")
            w, h = im.size
            if w > max_w:
                nh = max(1, int(round(h * (max_w / float(w)))))
                im = im.resize((max_w, nh), Image.Resampling.LANCZOS)
            buf = io.BytesIO()
            im.save(buf, format="WEBP", quality=quality, method=6)
            b64 = base64.b64encode(buf.getvalue()).decode("ascii")
            return f"data:image/webp;base64,{b64}"
    except Exception:
        ext = img_path.suffix.lower().lstrip(".")
        mime = "image/webp" if ext == "webp" else ("image/png" if ext == "png" else "image/jpeg")
        b64 = base64.b64encode(img_path.read_bytes()).decode("ascii")
        return f"data:{mime};base64,{b64}"


def encode_animated_webp_data_uri(loop_mp4: Path, width: int = 160, fps: int = 6, duration_s: float = 3.0) -> str:
    if not loop_mp4 or not loop_mp4.exists():
        return ""
    ANIM_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    cached = ANIM_CACHE_DIR / f"{loop_mp4.stem}_{width}w_{fps}fps.webp"
    if not cached.exists() or cached.stat().st_mtime < loop_mp4.stat().st_mtime:
        subprocess.run([
            "ffmpeg", "-y", "-v", "error",
            "-ss", "0.2", "-t", str(duration_s), "-i", str(loop_mp4),
            "-vf", f"fps={fps},scale={width}:-2:flags=lanczos",
            "-c:v", "libwebp", "-lossless", "0", "-compression_level", "6",
            "-q:v", "55", "-loop", "0", "-an",
            str(cached),
        ], check=True)
    b64 = base64.b64encode(cached.read_bytes()).decode("ascii")
    return f"data:image/webp;base64,{b64}"


def load_registry(api_url: str | None = None, token: str | None = None) -> dict:
    if api_url and token:
        try:
            req = urllib.request.Request(
                f"{api_url.rstrip('/')}/api/integrations/mcp/templates?includeDrafts=1",
                headers={"Authorization": f"Bearer {token}", "Accept": "application/json"},
            )
            with urllib.request.urlopen(req, timeout=12) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                if data.get("ok") and isinstance(data.get("templates"), list):
                    return {
                        "registryVersion": data.get("registryVersion", "live-api"),
                        "categories": data.get("categories", []),
                        "templates": data["templates"],
                        "source": "live-d1-api",
                    }
        except Exception as exc:
            print(f"[warn] Live API fetch skipped ({exc}); using SSOT JSON.", file=sys.stderr)

    data = json.loads(SSOT_PATH.read_text(encoding="utf-8"))
    data["source"] = "local-ssot"
    return data


def evaluate_fit(tpl: dict, form_factor: str, size_cm: float | None, has_mirror: bool) -> dict:
    if tpl.get("status") == "AUTO_ROUTER":
        return {"fit": "AUTO", "score": 100, "reasons": ["Tự động chấm điểm & đề xuất Top-3 mẫu phù hợp nhất ($0)"]}

    fit_cfg = tpl.get("productFit") or {}
    wl = fit_cfg.get("formFactorWhitelist") or ["any"]
    reasons: list[str] = []
    score = 76

    if tpl.get("status") == "GOLD_VERIFIED":
        score += 18
        reasons.append("Đã kiểm định GOLD đạt đủ G1..G5")
    elif (tpl.get("telemetry") or {}).get("pilotPassCount", 0) > 0:
        score += 12
        reasons.append("Đã quay Pilot 15s & đạt 3/3 GATE Z2+Z3")
    elif tpl.get("status") == "DRAFT_CLONE":
        score += 4
        reasons.append("Mẫu mới nhân bản từ Clip Viral")

    if form_factor and "any" not in wl:
        if form_factor in wl:
            score += 10
            reasons.append("Khớp đúng form-factor sản phẩm")
        else:
            mismatch = fit_cfg.get("mismatchReasonVi") or f"Mẫu tối ưu cho {', '.join(wl)} — không khớp dạng '{form_factor}'."
            return {"fit": "INCOMPATIBLE", "score": 12, "reasons": [mismatch]}

    max_cm = fit_cfg.get("maxSizeCm")
    if size_cm is not None and max_cm is not None and size_cm > float(max_cm):
        score -= 22
        reasons.append(f"SP {size_cm:g}cm lớn hơn ngưỡng tối ưu <= {max_cm}cm")

    if has_mirror and fit_cfg.get("supportsMirrorSurface") is False:
        score -= 18
        reasons.append("Bề mặt gương cần cảnh rộng/khóa chống phản gương kỹ")

    if size_cm is not None and size_cm <= 12:
        reasons.append("Tự động khóa G1 chest-plane (box_w/face_w <= 0.78)")

    clamped = max(0, min(100, score))
    level = "FIT" if clamped >= 75 else ("CAUTION" if clamped >= 45 else "INCOMPATIBLE")
    return {"fit": level, "score": clamped, "reasons": reasons}


def build_html(
    *,
    product_name: str,
    product_thumb_uri: str,
    form_factor: str,
    size_cm: float | None,
    has_mirror: bool,
    web_app_url: str,
    loops_dir: Path,
    registry: dict,
) -> tuple[str, int]:
    raw_cats = registry.get("categories") or []
    categories = []
    for c in raw_cats:
        categories.append({"id": c.get("id", "all"), "label": c.get("label") or c.get("labelVi") or c.get("id")})
    if not any(c["id"] == "gold" for c in categories):
        categories.insert(1, {"id": "gold", "label": "⭐ GOLD & Pilot"})

    enriched = []
    missing_posters = []
    anim_count = 0
    for tpl in registry.get("templates") or []:
        ui = dict(tpl.get("ui") or {})
        poster_path_str = str(ui.get("posterPath") or ui.get("posterUrl") or "")
        poster_name = Path(poster_path_str).name if poster_path_str else ""
        poster_file = POSTER_DIR / poster_name if poster_name else None
        poster_uri = encode_image_data_uri(poster_file, max_w=240, quality=76) if poster_file and poster_file.exists() else ""
        if not poster_uri:
            missing_posters.append(f"{tpl.get('code')} ({poster_path_str})")

        anim_uri = ""
        if tpl.get("status") != "AUTO_ROUTER" and poster_name and loops_dir.exists():
            loop_mp4 = loops_dir / poster_name.replace(".webp", "_loop.mp4")
            if loop_mp4.exists():
                anim_uri = encode_animated_webp_data_uri(loop_mp4)
                if anim_uri:
                    anim_count += 1

        fit_info = evaluate_fit(tpl, form_factor, size_cm, has_mirror)
        dur = tpl.get("durationRangeS") or [15, 60]
        cost = tpl.get("costEstimateUsd") or [0.18, 1.50]
        cats = tpl.get("categories") or ["all"]
        non_all_cats = [x for x in cats if x != "all"]
        item = {
            "id": tpl.get("id"),
            "code": tpl.get("code") or tpl.get("id"),
            "version": tpl.get("version") or "1.0.0",
            "status": tpl.get("status") or "CANDIDATE",
            "pillar": tpl.get("pillar") or "—",
            "track": tpl.get("track") or "—",
            "hubSkill": tpl.get("hubSkill") or "",
            "playbookRef": tpl.get("playbookRef") or "",
            "categories": cats,
            "primaryCategory": non_all_cats[0] if non_all_cats else "all",
            "durationLabel": f"{dur[0]}–{dur[1]}s" if len(dur) == 2 and dur[0] != dur[1] else f"{dur[0]}s",
            "costLabel": "$0" if tpl.get("status") == "AUTO_ROUTER" else (f"~${cost[0]:.2f}–${cost[1]:.2f}" if len(cost) == 2 and cost[0] != cost[1] else f"~${float(cost[0]):.2f}"),
            "title": ui.get("title") or tpl.get("code") or "Template",
            "subtitle": ui.get("subtitle") or "",
            "badge": ui.get("badge") or "",
            "badgeTone": ui.get("badgeTone") or "slate",
            "previewVideoId": ui.get("previewVideoId"),
            "hasMotionLoop": bool(anim_uri or ui.get("hasMotionLoop")),
            "goldSourceClip": ui.get("goldSourceClip"),
            "fitKeywords": ui.get("fitKeywords") or [],
            "muse2Mode": tpl.get("muse2Mode") or {},
            "qaProfile": tpl.get("qaProfile") or {},
            "telemetry": tpl.get("telemetry") or {},
            "posterDataUri": poster_uri,
            "animDataUri": anim_uri,
            "fitInfo": fit_info,
        }
        enriched.append(item)

    if missing_posters:
        raise RuntimeError(f"FAIL-CLOSED: Missing poster images for {missing_posters}")

    payload = {
        "productName": product_name,
        "productThumbUri": product_thumb_uri,
        "formFactor": form_factor or "unspecified",
        "sizeCm": size_cm,
        "hasMirror": has_mirror,
        "webAppUrl": web_app_url,
        "registryVersion": registry.get("registryVersion") or registry.get("version") or "2.2.0",
        "registrySource": registry.get("source", "local-ssot"),
        "categories": categories,
        "templates": enriched,
    }
    payload_json = json.dumps(payload, ensure_ascii=False).replace("</", "<\\/")

    html = f"""<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Trạm Chọn Template Video AI — Creative Hook Lab</title>
  <script src="https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js"></script>
  <style>
    .no-scrollbar::-webkit-scrollbar {{ display: none; }}
    .no-scrollbar {{ -ms-overflow-style: none; scrollbar-width: none; }}
    .aspect-9-16 {{ aspect-ratio: 9 / 16; }}
  </style>
</head>
<body class="bg-[var(--background)] text-[var(--foreground)] antialiased m-0 p-0">
  <!-- ARTIFACT_READY -->
  <div id="app" class="max-w-6xl mx-auto px-3 sm:px-5 py-4 space-y-4 min-w-0"></div>

  <script>
  (() => {{
    const DATA = {payload_json};
    const app = document.getElementById("app");

    const STATUS_META = {{
      AUTO_ROUTER: {{ label: "AI GỢI Ý TOP-3", cls: "bg-[var(--primary)] text-[var(--primary-foreground)]" }},
      GOLD_VERIFIED: {{ label: "GOLD CHUẨN", cls: "bg-[var(--success)] text-[var(--primary-foreground)]" }},
      PILOT_PASS: {{ label: "PILOT 3/3 PASS", cls: "bg-[var(--primary)] text-[var(--primary-foreground)]" }},
      CANDIDATE: {{ label: "CÓ CLIP MẪU", cls: "bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--border)]" }},
      DRAFT_CLONE: {{ label: "MỚI TỪ CLONE", cls: "bg-[var(--warning)] text-[var(--primary-foreground)]" }},
      QUARANTINED: {{ label: "ĐANG CÁCH LY", cls: "bg-[var(--error)] text-[var(--primary-foreground)]" }}
    }};

    const FIT_META = {{
      AUTO: {{ label: "Chấm điểm $0", cls: "text-[var(--primary)]" }},
      FIT: {{ label: "Khớp SP", cls: "text-[var(--success)]" }},
      CAUTION: {{ label: "Cần chú ý S0", cls: "text-[var(--warning)]" }},
      INCOMPATIBLE: {{ label: "Không hợp SP này", cls: "text-[var(--error)]" }}
    }};

    const state = {{
      topTab: "templates",
      category: "all",
      motionEnabled: true,
      onlyCompatible: false,
      search: "",
      showFiltersMobile: false,
      showAiPanel: false,
      selectedCode: null,
      lockedCode: null,
      toast: ""
    }};

    function esc(s) {{
      return String(s ?? "").replace(/[&<>"']/g, (m) => ({{ "&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;","'":"&#39;" }}[m]));
    }}

    function showToast(msg) {{
      state.toast = msg;
      render();
      clearTimeout(showToast._t);
      showToast._t = setTimeout(() => {{ state.toast = ""; render(); }}, 3200);
    }}

    function effectiveStatus(t) {{
      if (t.status === "CANDIDATE" && (t.telemetry?.pilotPassCount > 0)) return "PILOT_PASS";
      return t.status;
    }}

    function matchesCategory(t, catId) {{
      if (catId === "all") return true;
      if (t.status === "AUTO_ROUTER") return false;
      if (catId === "gold") return t.status === "GOLD_VERIFIED" || effectiveStatus(t) === "PILOT_PASS";
      if (catId === "clone_new") return t.status === "DRAFT_CLONE";
      return Array.isArray(t.categories) && t.categories.includes(catId);
    }}

    function countForCategory(catId) {{
      return DATA.templates.filter((t) => matchesCategory(t, catId)).length;
    }}

    function getFilteredTemplates() {{
      const q = state.search.trim().toLowerCase();
      const list = DATA.templates.filter((t) => {{
        if (!matchesCategory(t, state.category)) return false;
        if (state.onlyCompatible && t.status !== "AUTO_ROUTER" && t.fitInfo?.fit === "INCOMPATIBLE") return false;
        if (q) {{
          const hay = `${{t.code}} ${{t.title}} ${{t.subtitle}} ${{t.pillar}} ${{t.track}} ${{(t.fitKeywords || []).join(" ")}}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }}
        return true;
      }});

      if (state.category !== "all" && state.category !== "gold" && state.category !== "clone_new") {{
        list.sort((a, b) => {{
          const aPri = a.primaryCategory === state.category ? 0 : 1;
          const bPri = b.primaryCategory === state.category ? 0 : 1;
          if (aPri !== bPri) return aPri - bPri;
          const aG = a.status === "GOLD_VERIFIED" ? 0 : (effectiveStatus(a) === "PILOT_PASS" ? 1 : 2);
          const bG = b.status === "GOLD_VERIFIED" ? 0 : (effectiveStatus(b) === "PILOT_PASS" ? 1 : 2);
          return aG - bG;
        }});
      }}
      return list;
    }}

    function getTop3() {{
      return DATA.templates
        .filter((t) => t.status !== "AUTO_ROUTER" && t.status !== "QUARANTINED" && t.fitInfo?.fit !== "INCOMPATIBLE")
        .sort((a, b) => (b.fitInfo?.score || 0) - (a.fitInfo?.score || 0))
        .slice(0, 3);
    }}

    function copyLockCommand(tpl) {{
      const cmd = `Chốt chọn ${{tpl.code}} (${{tpl.title}} · Trụ ${{tpl.pillar}} · Track ${{tpl.track}}) cho sản phẩm "${{DATA.productName}}". Áp dụng đúng quy trình G1..G5 + Rule #22AJ/AK (soi 2 vòng 300% S0 sau ảnh 2K và sau clip).`;
      state.lockedCode = tpl.code;
      if (navigator.clipboard && navigator.clipboard.writeText) {{
        navigator.clipboard.writeText(cmd).then(
          () => showToast(`Đã chốt & copy lệnh ${{tpl.code}}! Dán vào chat để Abu chạy đúng bộ rule.`),
          () => showToast(`Đã chọn ${{tpl.code}} — nhắn "Chốt chọn ${{tpl.code}}" cho Abu.`)
        );
      }} else {{
        showToast(`Đã chọn ${{tpl.code}} — nhắn "Chốt chọn ${{tpl.code}}" cho Abu.`);
      }}
    }}

    function renderHeader() {{
      const motionCount = DATA.templates.filter((t) => t.animDataUri).length;
      const totalReal = DATA.templates.filter((t) => t.status !== "AUTO_ROUTER").length;
      const thumbHtml = DATA.productThumbUri
        ? `<img src="${{DATA.productThumbUri}}" alt="${{esc(DATA.productName)}}" class="w-12 h-12 rounded-xl object-cover border border-[var(--border)] shrink-0" />`
        : `<div class="w-12 h-12 rounded-xl bg-[var(--secondary)] border border-[var(--border)] flex items-center justify-center text-xs font-semibold shrink-0">S0</div>`;

      return `
        <header class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-3.5 sm:p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              ${{thumbHtml}}
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <h1 class="text-base sm:text-lg font-bold tracking-tight truncate">Trạm Chọn Template Video AI</h1>
                  <span class="text-xs px-2 py-0.5 rounded-full bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--border)] font-medium">v${{esc(DATA.registryVersion)}}</span>
                </div>
                <p class="text-xs text-[var(--muted-foreground)] truncate mt-0.5">
                  SP khóa S0: <strong class="text-[var(--foreground)]">${{esc(DATA.productName)}}</strong>
                  ${{DATA.sizeCm ? ` · ${{DATA.sizeCm}} cm` : ""}}
                </p>
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span class="text-xs px-2.5 py-1 rounded-full bg-[var(--secondary)] text-[var(--foreground)] border border-[var(--border)]">
                <strong>${{motionCount}}/${{totalReal}}</strong> có video mẫu
              </span>
              <a href="${{esc(DATA.webAppUrl)}}" target="_blank" rel="noopener noreferrer"
                 class="text-xs px-3 py-1.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold hover:opacity-90 transition">
                Web App ↗
              </a>
            </div>
          </div>

          <div class="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
            <div class="flex items-center gap-1 overflow-x-auto no-scrollbar" role="tablist">
              ${{[
                ["templates", "Kho Template"],
                ["ai", "Để AI tự chọn"],
                ["qa", "Cổng soi S0"],
                ["locked", state.lockedCode ? `Đã chốt (${{state.lockedCode}})` : "Lệnh chốt"]
              ].map(([id, label]) => `
                <button type="button" data-top-tab="${{id}}"
                  class="px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${{state.topTab === id ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "bg-[var(--secondary)] text-[var(--secondary-foreground)] hover:opacity-85"}}">
                  ${{label}}
                </button>
              `).join("")}}
            </div>
            <button type="button" data-toggle-motion
              class="px-2.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition ${{state.motionEnabled ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]" : "bg-[var(--secondary)] text-[var(--secondary-foreground)] border-[var(--border)]"}}">
              ${{state.motionEnabled ? "⏸ Tắt hình động" : "▶ Bật hình động"}}
            </button>
          </div>
        </header>
      `;
    }}

    function renderFilters(filteredCount) {{
      const activeCatObj = DATA.categories.find((c) => c.id === state.category);
      const activeLabel = activeCatObj ? activeCatObj.label : "Tất cả";
      return `
        <section class="space-y-2.5">
          <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            ${{DATA.categories.map((cat) => {{
              const cnt = countForCategory(cat.id);
              return `
                <button type="button" data-cat="${{esc(cat.id)}}"
                  class="px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition ${{state.category === cat.id ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]" : "bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--secondary)]"}}">
                  ${{esc(cat.label)}} <span class="opacity-75">(${{cnt}})</span>
                </button>
              `;
            }}).join("")}}
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span class="text-[var(--muted-foreground)]">
              <strong class="text-[var(--foreground)]">${{esc(activeLabel)}}</strong> · ${{filteredCount}} mẫu · Chạm thẻ để xem chi tiết &amp; cổng QA
            </span>
            <div class="flex flex-wrap items-center gap-2">
              <label class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--card)] border border-[var(--border)] cursor-pointer select-none">
                <input type="checkbox" data-toggle-fit ${{state.onlyCompatible ? "checked" : ""}} class="accent-[var(--primary)]" />
                <span>Ẩn mẫu sai dạng SP</span>
              </label>
              <input type="search" data-search value="${{esc(state.search)}}" placeholder="Tìm mẫu..."
                class="px-3 py-1 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] placeholder:text-[var(--placeholder)] text-xs w-36 sm:w-48" />
            </div>
          </div>
        </section>
      `;
    }}

    function renderAiPanel() {{
      const top3 = getTop3();
      return `
        <section class="bg-[var(--card)] border border-[var(--primary)] rounded-2xl p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-bold">Top-3 Template AI Đề Xuất Cho "${{esc(DATA.productName)}}"</h2>
              <p class="text-xs text-[var(--muted-foreground)]">Guardrail #5: Chỉ đề xuất kèm dự toán USD — không tự gọi API khi chủ chưa chốt.</p>
            </div>
            <button type="button" data-close-ai class="text-xs px-2.5 py-1 rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)]">Đóng</button>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
            ${{top3.map((tpl, idx) => `
              <div class="rounded-xl bg-[var(--background)] border border-[var(--border)] p-3 flex flex-col justify-between gap-2">
                <div class="space-y-1.5">
                  <div class="flex items-center justify-between gap-2 text-xs">
                    <span class="font-bold text-[var(--primary)]">#${{idx + 1}} · ${{esc(tpl.code)}}</span>
                    <span class="font-mono font-semibold text-[var(--success)]">${{tpl.fitInfo?.score || 0}}/100</span>
                  </div>
                  <div class="text-sm font-bold leading-snug">${{esc(tpl.title)}}</div>
                  <div class="text-xs text-[var(--muted-foreground)]">Trụ ${{esc(tpl.pillar)}} · Track ${{esc(tpl.track)}} · ${{esc(tpl.durationLabel)}} · ${{esc(tpl.costLabel)}}</div>
                </div>
                <div class="flex items-center gap-2 pt-2 border-t border-[var(--border)]">
                  <button type="button" data-open-detail="${{esc(tpl.code)}}" class="flex-1 text-xs py-1.5 rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)] font-medium">Xem chi tiết</button>
                  <button type="button" data-lock-tpl="${{esc(tpl.code)}}" class="flex-1 text-xs py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold">Chốt mẫu</button>
                </div>
              </div>
            `).join("")}}
          </div>
        </section>
      `;
    }}

    function renderCard(tpl) {{
      const est = effectiveStatus(tpl);
      const st = STATUS_META[est] || STATUS_META.CANDIDATE;
      const fit = FIT_META[tpl.fitInfo?.fit || "FIT"] || FIT_META.FIT;
      const isLocked = state.lockedCode === tpl.code;
      const isAuto = tpl.status === "AUTO_ROUTER";
      const s0Inset = !isAuto && DATA.productThumbUri
        ? `<img src="${{DATA.productThumbUri}}" alt="S0" class="absolute top-2 left-2 w-10 h-10 rounded-lg object-cover border-2 border-[var(--background)] shadow-md" />`
        : "";
      const imgSrc = (state.motionEnabled && tpl.animDataUri) ? tpl.animDataUri : tpl.posterDataUri;
      const playPill = tpl.animDataUri
        ? `<span class="absolute bottom-2 left-2 text-xs font-semibold px-2 py-0.5 rounded-md bg-[var(--background)] text-[var(--foreground)] border border-[var(--border)] opacity-90">${{state.motionEnabled ? "● Đang chạy" : "▶ Clip thật"}}</span>`
        : "";

      return `
        <article data-open-detail="${{esc(tpl.code)}}"
          class="group cursor-pointer rounded-2xl overflow-hidden bg-[var(--card)] border transition flex flex-col ${{isLocked ? "border-[var(--primary)] ring-2 ring-[var(--primary)]" : isAuto ? "border-[var(--primary)]" : "border-[var(--border)] hover:border-[var(--primary)]"}}">
          <div class="relative aspect-9-16 w-full bg-[var(--secondary)] overflow-hidden">
            <img src="${{imgSrc}}" alt="${{esc(tpl.title)}}" class="w-full h-full object-cover" loading="lazy" />
            ${{s0Inset}}
            <span class="absolute top-2 right-2 text-xs font-bold px-2 py-0.5 rounded-full ${{st.cls}}">${{esc(tpl.badge || st.label)}}</span>
            ${{playPill}}
            ${{!isAuto ? `<span class="absolute bottom-2 right-2 text-xs font-mono font-semibold px-2 py-0.5 rounded-md bg-[var(--background)] text-[var(--foreground)] border border-[var(--border)] opacity-90">${{esc(tpl.durationLabel)}}</span>` : ""}}
          </div>
          <div class="p-2.5 sm:p-3 flex-1 flex flex-col justify-between gap-1.5">
            <div>
              <div class="flex items-center justify-between gap-1 text-xs text-[var(--muted-foreground)]">
                <span class="font-mono font-semibold text-[var(--foreground)]">${{esc(tpl.code)}}</span>
                <span class="font-medium ${{fit.cls}}">${{fit.label}}</span>
              </div>
              <h3 class="text-xs sm:text-sm font-bold leading-snug mt-0.5">${{esc(tpl.title)}}</h3>
              <p class="text-xs text-[var(--muted-foreground)] mt-0.5">${{esc(tpl.subtitle)}}</p>
            </div>
            <div class="pt-1.5 border-t border-[var(--border)] flex items-center justify-between gap-1 text-xs text-[var(--muted-foreground)]">
              <span class="truncate">Trụ ${{esc(tpl.pillar)}} · ${{esc(tpl.track)}}</span>
              <span class="font-mono font-semibold text-[var(--foreground)] shrink-0">${{esc(tpl.costLabel)}}</span>
            </div>
          </div>
        </article>
      `;
    }}

    function renderQaTab() {{
      const rules = [
        ["Rule #22AL (Bắt buộc chọn Template trước khi chi $0.01)", "Mọi sản phẩm mới đưa vào đều hiển thị bảng chọn Template gắn đúng Pillar/Track + danh sách cổng QA trước khi gọi API."],
        ["G1 · Box Pixel-Ratio Hard Lock (EXIT 1)", "Hộp <= 12cm cầm ngang ngực cùng mặt phẳng nét với khuôn mặt (box_w/face_w <= 0.78, side_h/box_w <= 0.28)."],
        ["G2 · Da Thật Lì & Lấy Nét Sâu (--min-lap-720p 180)", "Ánh sáng 5600K trung tính, thấy lỗ chân lông/mi thật, 50mm f/5.6 không xóa phông giả, Single-Pass 2K."],
        ["G3 · Chuyển Góc Máy Đa Cảnh Chuẩn 8803", "Clip T2/T3 nhiều nhân vật cấm khóa first_frame_job_id gây đơ khung; truyền reference_job_ids 3–4 cắt cảnh/15s."],
        ["G4 · Âm Thanh Môi Trường Sống 0:00–0:48", "Nền không gian mở -27.0..-26.5 LUFS + micro room-glue khớp 8803, giọng Sài Gòn 1.000x."],
        ["G5 + Rule #22AJ · Soi 2 Vòng 300% S0 & Bảng GOLD", "Soi 300% sản phẩm + bao bì SAU ảnh 2K (GATE Z2) và SAU clip (GATE Z3), ký 3 não CD + Khổng Minh + Abu."]
      ];
      return `
        <section class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-4 space-y-3">
          <h2 class="text-sm font-bold">Bộ Cổng Soi Chiếu Tự Động Gắn Cứng Vào Mọi Template</h2>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${{rules.map(([title, desc]) => `
              <div class="rounded-xl bg-[var(--background)] border border-[var(--border)] p-3 space-y-1">
                <div class="text-xs font-bold text-[var(--primary)]">${{esc(title)}}</div>
                <p class="text-xs text-[var(--muted-foreground)] leading-relaxed">${{esc(desc)}}</p>
              </div>
            `).join("")}}
          </div>
        </section>
      `;
    }}

    function renderLockedTab() {{
      const tpl = DATA.templates.find((t) => t.code === state.lockedCode);
      if (!tpl) {{
        return `<section class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 text-center space-y-2"><h2 class="text-sm font-bold">Chưa chốt Template nào</h2><p class="text-xs text-[var(--muted-foreground)]">Chạm vào 1 thẻ Template rồi bấm "Chốt chọn".</p></section>`;
      }}
      const cmd = `Chốt chọn ${{tpl.code}} (${{tpl.title}} · Trụ ${{tpl.pillar}} · Track ${{tpl.track}}) cho sản phẩm "${{DATA.productName}}". Áp dụng đúng quy trình G1..G5 + Rule #22AJ/AK.`;
      return `
        <section class="bg-[var(--card)] border border-[var(--primary)] rounded-2xl p-4 space-y-3">
          <h2 class="text-sm font-bold">Lệnh Chốt Template Đã Chọn: ${{esc(tpl.code)}}</h2>
          <pre class="text-xs p-3 rounded-xl bg-[var(--background)] border border-[var(--border)] whitespace-pre-wrap break-words font-mono">${{esc(cmd)}}</pre>
          <button type="button" data-lock-tpl="${{esc(tpl.code)}}" class="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--primary)] text-[var(--primary-foreground)]">Copy lại lệnh gửi Abu</button>
        </section>
      `;
    }}

    function renderModal() {{
      if (!state.selectedCode) return "";
      const tpl = DATA.templates.find((t) => t.code === state.selectedCode);
      if (!tpl) return "";
      const gates = tpl.qaProfile?.gates || {{}};
      const muse = tpl.muse2Mode || {{}};
      const est = effectiveStatus(tpl);
      const st = STATUS_META[est] || STATUS_META.CANDIDATE;
      const modalImg = tpl.animDataUri || tpl.posterDataUri;

      return `
        <div data-close-modal class="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-2 sm:p-4">
          <div class="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[var(--card)] border border-[var(--border)] p-4 sm:p-5 space-y-4">
            <div class="flex items-start justify-between gap-3">
              <div class="space-y-1 min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-xs font-mono font-bold px-2 py-0.5 rounded bg-[var(--secondary)] text-[var(--foreground)]">${{esc(tpl.code)}}</span>
                  <span class="text-xs font-bold px-2 py-0.5 rounded-full ${{st.cls}}">${{esc(tpl.badge || st.label)}}</span>
                  <span class="text-xs text-[var(--muted-foreground)]">Trụ ${{esc(tpl.pillar)}} · Track ${{esc(tpl.track)}}</span>
                </div>
                <h2 class="text-base font-bold leading-snug">${{esc(tpl.title)}}</h2>
                <p class="text-xs text-[var(--muted-foreground)]">${{esc(tpl.subtitle)}}</p>
              </div>
              <button type="button" data-close-modal-btn class="px-2.5 py-1 rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-semibold shrink-0">Đóng</button>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="rounded-xl overflow-hidden bg-[var(--secondary)] border border-[var(--border)] aspect-9-16 max-h-72 mx-auto sm:mx-0">
                <img src="${{modalImg}}" alt="${{esc(tpl.title)}}" class="w-full h-full object-cover" />
              </div>
              <div class="sm:col-span-2 space-y-2.5 text-xs">
                <div class="grid grid-cols-2 gap-2">
                  <div class="p-2.5 rounded-xl bg-[var(--background)] border border-[var(--border)]"><div class="text-[var(--muted-foreground)]">Thời lượng</div><div class="font-bold mt-0.5">${{esc(tpl.durationLabel)}}</div></div>
                  <div class="p-2.5 rounded-xl bg-[var(--background)] border border-[var(--border)]"><div class="text-[var(--muted-foreground)]">Dự toán APIMart</div><div class="font-bold font-mono mt-0.5">${{esc(tpl.costLabel)}}</div></div>
                  <div class="p-2.5 rounded-xl bg-[var(--background)] border border-[var(--border)]"><div class="text-[var(--muted-foreground)]">Skill chuẩn</div><div class="font-bold truncate mt-0.5">${{esc(tpl.hubSkill)}}</div></div>
                  <div class="p-2.5 rounded-xl bg-[var(--background)] border border-[var(--border)]"><div class="text-[var(--muted-foreground)]">Khóa First-Frame (G3)</div><div class="font-bold mt-0.5">${{muse.forbidStaticFirstFrameLock ? "CẤM khóa (8803)" : "Linh hoạt"}}</div></div>
                </div>
                <div class="p-3 rounded-xl bg-[var(--background)] border border-[var(--border)] space-y-1">
                  <div class="font-bold text-[var(--primary)]">Cổng Soi Chiếu Tự Động Gắn Cứng</div>
                  <ul class="list-disc pl-4 space-y-0.5 text-[var(--muted-foreground)]">
                    <li>G1: box_w/face_w &lt;= ${{gates.G1_box_face_max ?? 0.78}}, side_h/box_w &lt;= ${{gates.G1_side_box_max ?? 0.28}}</li>
                    <li>G2: lap_var &gt;= ${{gates.G2_min_lap_720p ?? 180}}, face_px &gt;= ${{gates.G2_min_face_px ?? 144}}px</li>
                    <li>G3: tối thiểu ${{gates.G3_min_cuts_48s ?? 0}} cú cắt 0–48s · G4: p25 &gt;= ${{gates.G4_min_p25_db_48s ?? -30}} dB</li>
                    <li>G5 + #22AJ: Soi 2 vòng 300% S0 (sau ảnh 2K + sau clip)</li>
                  </ul>
                </div>
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
              <a href="${{esc(DATA.webAppUrl)}}" target="_blank" rel="noopener noreferrer" class="px-3 py-2 rounded-xl text-xs font-medium bg-[var(--secondary)] text-[var(--secondary-foreground)]">Xem Full HD + Âm thanh trên Web App ↗</a>
              <button type="button" data-lock-tpl="${{esc(tpl.code)}}" class="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--primary)] text-[var(--primary-foreground)]">Chốt chọn ${{esc(tpl.code)}} &amp; Copy lệnh</button>
            </div>
          </div>
        </div>
      `;
    }}

    function render() {{
      const filtered = getFilteredTemplates();
      let body = "";
      if (state.topTab === "qa") body = renderQaTab();
      else if (state.topTab === "locked") body = renderLockedTab();
      else if (state.topTab === "ai") body = renderAiPanel();
      else body = `${{renderFilters(filtered.length)}}${{state.showAiPanel ? renderAiPanel() : ""}}<section class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">${{filtered.map(renderCard).join("")}}</section>`;

      const toastHtml = state.toast ? `<div class="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold shadow-lg">${{esc(state.toast)}}</div>` : "";
      app.innerHTML = `${{renderHeader()}}${{body}}${{renderModal()}}${{toastHtml}}`;

      app.querySelectorAll("[data-top-tab]").forEach((btn) => btn.addEventListener("click", () => {{ state.topTab = btn.dataset.topTab; render(); }}));
      app.querySelectorAll("[data-cat]").forEach((btn) => btn.addEventListener("click", () => {{ state.category = btn.dataset.cat; render(); }}));
      const mot = app.querySelector("[data-toggle-motion]");
      if (mot) mot.addEventListener("click", () => {{ state.motionEnabled = !state.motionEnabled; render(); }});
      const fitCb = app.querySelector("[data-toggle-fit]");
      if (fitCb) fitCb.addEventListener("change", () => {{ state.onlyCompatible = fitCb.checked; render(); }});
      const sr = app.querySelector("[data-search]");
      if (sr) sr.addEventListener("input", () => {{
        const pos = sr.selectionStart || sr.value.length; state.search = sr.value; render();
        const nextSr = app.querySelector("[data-search]"); if (nextSr) {{ nextSr.focus(); nextSr.setSelectionRange(pos, pos); }}
      }});
      const closeAi = app.querySelector("[data-close-ai]");
      if (closeAi) closeAi.addEventListener("click", () => {{ state.showAiPanel = false; if (state.topTab === "ai") state.topTab = "templates"; render(); }});
      app.querySelectorAll("[data-open-detail]").forEach((el) => el.addEventListener("click", () => {{
        const code = el.dataset.openDetail; const tpl = DATA.templates.find((x) => x.code === code);
        if (!tpl) return;
        if (tpl.status === "AUTO_ROUTER") {{ state.showAiPanel = true; render(); return; }}
        state.selectedCode = code; render();
      }}));
      app.querySelectorAll("[data-lock-tpl]").forEach((btn) => btn.addEventListener("click", (e) => {{
        e.stopPropagation(); const tpl = DATA.templates.find((x) => x.code === btn.dataset.lockTpl);
        if (tpl) {{ copyLockCommand(tpl); state.selectedCode = null; render(); }}
      }}));
      const cm = app.querySelector("[data-close-modal]");
      if (cm) cm.addEventListener("click", (e) => {{ if (e.target === cm) {{ state.selectedCode = null; render(); }} }});
      const cmb = app.querySelector("[data-close-modal-btn]");
      if (cmb) cmb.addEventListener("click", () => {{ state.selectedCode = null; render(); }});
    }}

    render();
  }})();
  </script>
</body>
</html>
"""
    return html, anim_count


def main() -> int:
    parser = argparse.ArgumentParser(description="Render Antigravity Video Template Picker UI (Rule #22AL)")
    parser.add_argument("--product-name", required=True)
    parser.add_argument("--s0-image", default="")
    parser.add_argument("--form-factor", default="")
    parser.add_argument("--size-cm", type=float, default=None)
    parser.add_argument("--has-mirror", action="store_true")
    parser.add_argument("--loops-dir", default=str(DEFAULT_LOOPS_DIR))
    parser.add_argument("--api-url", default=os.environ.get("CHL_API_URL", ""))
    parser.add_argument("--token", default=os.environ.get("EVG_TOKEN", ""))
    parser.add_argument("--web-app-url", default="https://100videosaday.happy-candlevn.workers.dev/workflow?view=templates")
    parser.add_argument("--out", required=True)
    args = parser.parse_args()

    reg = load_registry(args.api_url or None, args.token or None)
    thumb = encode_image_data_uri(Path(args.s0_image), max_w=200, quality=78) if args.s0_image else ""
    html, anim_count = build_html(
        product_name=args.product_name,
        product_thumb_uri=thumb,
        form_factor=args.form_factor,
        size_cm=args.size_cm,
        has_mirror=args.has_mirror,
        web_app_url=args.web_app_url,
        loops_dir=Path(args.loops_dir),
        registry=reg,
    )
    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(html, encoding="utf-8")
    total_t = len(reg.get('templates') or [])
    print(f"PICKER_RENDER_OK: path={out_path} bytes={out_path.stat().st_size} templates={total_t} embedded_posters={total_t}/{total_t} animated_loops={anim_count}/{max(0, total_t - 1)} s0_thumb={bool(thumb)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
