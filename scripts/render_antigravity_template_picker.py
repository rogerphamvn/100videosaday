#!/usr/bin/env python3
"""
Antigravity Auto-Picker UI Generator (Rule #22AL)
Generates a self-contained, CSP-safe, generative_ui-compliant HTML Template Picker
for any product S0 before $0.01 of image/video API spend.

Usage:
  python scripts/render_antigravity_template_picker.py \
    --product-name "Sóng Vuốt Thép 304 Tinh Mơ" \
    --s0-image "D:/Brand 2 Tinh Mơ/hình sản phẩm/3_thép_massage/_massage_edited_/IMG_4033.jpg" \
    --form-factor small_flat_tool \
    --size-cm 9.0 \
    --has-mirror \
    --out "path/to/template_picker.html"
"""
from __future__ import annotations

import argparse
import base64
import io
import json
import os
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SSOT_PATH = ROOT / "integrations" / "video-templates-v2.json"
POSTER_DIR = ROOT / "prototype-v2" / "style-previews" / "templates"


def encode_image_data_uri(img_path: Path, max_w: int = 240, quality: int = 72) -> str:
    if not img_path or not img_path.exists():
        return ""
    try:
        from PIL import Image  # type: ignore

        with Image.open(img_path) as im:
            im = im.convert("RGB")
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
                        "version": data.get("version", "live-api"),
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
    reasons: list[str] = []
    score = 78

    if tpl.get("status") == "GOLD_VERIFIED":
        score += 18
        reasons.append("Đã kiểm định GOLD đạt G1..G5")
    elif tpl.get("status") == "DRAFT_CLONE":
        score += 4
        reasons.append("Mẫu mới nhân bản từ Clip Viral")

    incompatible = fit_cfg.get("incompatibleFormFactors") or []
    recommended = fit_cfg.get("recommendedFormFactors") or []

    if form_factor:
        if form_factor in incompatible:
            return {
                "fit": "INCOMPATIBLE",
                "score": 10,
                "reasons": [f"Không hợp dạng SP '{form_factor}' (nguy cơ sai tỷ lệ / sai ngữ cảnh)."],
            }
        if form_factor in recommended:
            score += 12
            reasons.append("Khớp đúng form-factor sản phẩm")

    max_cm = fit_cfg.get("maxSizeCm")
    if size_cm is not None and max_cm is not None and size_cm > float(max_cm):
        score -= 22
        reasons.append(f"SP {size_cm:g}cm lớn hơn ngưỡng tối ưu <= {max_cm}cm")

    if has_mirror and not fit_cfg.get("requiresMirrorSafe", False) and (tpl.get("camera") or {}).get("framing") == "macro_hands":
        score -= 10
        reasons.append("Cần khóa chống phản gương & khóa kích thước S0 khi quay cận")

    if size_cm is not None and size_cm <= 12 and fit_cfg.get("chestPlaneRequired"):
        reasons.append("Áp dụng bắt buộc G1 chest-plane (box_w/face_w <= 0.78)")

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
    registry: dict,
) -> str:
    categories = registry.get("categories") or [
        {"id": "all", "labelVi": "Tất cả"},
        {"id": "gold", "labelVi": "GOLD Đã kiểm định"},
        {"id": "drama", "labelVi": "Phim ngắn"},
        {"id": "demo_use", "labelVi": "Dùng thử"},
        {"id": "presenter", "labelVi": "Người dẫn nói"},
        {"id": "qna_comment", "labelVi": "Hỏi đáp"},
        {"id": "split_visual", "labelVi": "Có hình minh họa"},
        {"id": "macro_pov", "labelVi": "Cận tay"},
        {"id": "tvc_agency", "labelVi": "TVC / Agency"},
        {"id": "clone_new", "labelVi": "Mới từ Clone"},
    ]

    enriched = []
    for tpl in registry.get("templates") or []:
        ui = dict(tpl.get("ui") or {})
        poster_url = str(ui.get("posterUrl") or "")
        poster_file = POSTER_DIR / Path(poster_url).name if poster_url else None
        poster_uri = encode_image_data_uri(poster_file, max_w=220, quality=68) if poster_file and poster_file.exists() else ""
        fit_info = evaluate_fit(tpl, form_factor, size_cm, has_mirror)
        item = dict(tpl)
        item["posterDataUri"] = poster_uri
        item["fitInfo"] = fit_info
        enriched.append(item)

    payload = {
        "productName": product_name,
        "productThumbUri": product_thumb_uri,
        "formFactor": form_factor or "unspecified",
        "sizeCm": size_cm,
        "hasMirror": has_mirror,
        "webAppUrl": web_app_url,
        "registryVersion": registry.get("version", "2.0.0"),
        "registrySource": registry.get("source", "local-ssot"),
        "categories": categories,
        "templates": enriched,
    }
    payload_json = json.dumps(payload, ensure_ascii=False).replace("</", "<\\/")

    return f"""<!DOCTYPE html>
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
      AUTO_ROUTER: {{ label: "AI ĐỀ XUẤT TOP-3", cls: "bg-[var(--primary)] text-[var(--primary-foreground)]" }},
      GOLD_VERIFIED: {{ label: "GOLD ĐÃ KIỂM ĐỊNH", cls: "bg-[var(--success)] text-[var(--primary-foreground)]" }},
      CANDIDATE: {{ label: "ỨNG VIÊN CHUẨN HÓA", cls: "bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--border)]" }},
      DRAFT_CLONE: {{ label: "MỚI TỪ CLONE", cls: "bg-[var(--warning)] text-[var(--primary-foreground)]" }},
      QUARANTINED: {{ label: "ĐANG CÁCH LY", cls: "bg-[var(--error)] text-[var(--primary-foreground)]" }}
    }};

    const FIT_META = {{
      AUTO: {{ label: "Tự chấm điểm ($0)", cls: "text-[var(--primary)]" }},
      FIT: {{ label: "Khớp SP", cls: "text-[var(--success)]" }},
      CAUTION: {{ label: "Cần chú ý S0", cls: "text-[var(--warning)]" }},
      INCOMPATIBLE: {{ label: "Không hợp SP này", cls: "text-[var(--error)]" }}
    }};

    const state = {{
      topTab: "templates",
      category: "all",
      onlyCompatible: true,
      search: "",
      showFiltersMobile: false,
      showAiPanel: false,
      selectedTplId: null,
      lockedTplId: null,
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

    function getFilteredTemplates() {{
      const q = state.search.trim().toLowerCase();
      return DATA.templates.filter((t) => {{
        if (t.status === "AUTO_ROUTER") return true;
        if (state.category === "gold" && t.status !== "GOLD_VERIFIED") return false;
        if (state.category === "clone_new" && t.status !== "DRAFT_CLONE") return false;
        if (!["all", "gold", "clone_new"].includes(state.category)) {{
          const cats = Array.isArray(t.categories) ? t.categories : [];
          if (!cats.includes(state.category)) return false;
        }}
        if (state.onlyCompatible && t.fitInfo?.fit === "INCOMPATIBLE") return false;
        if (q) {{
          const hay = `${{t.id}} ${{t.titleVi}} ${{t.subtitleVi}} ${{t.pillar}} ${{t.track}} ${{(t.tags || []).join(" ")}}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }}
        return true;
      }});
    }}

    function getTop3() {{
      return DATA.templates
        .filter((t) => t.status !== "AUTO_ROUTER" && t.status !== "QUARANTINED" && t.fitInfo?.fit !== "INCOMPATIBLE")
        .sort((a, b) => (b.fitInfo?.score || 0) - (a.fitInfo?.score || 0))
        .slice(0, 3);
    }}

    function copyLockCommand(tpl) {{
      const cmd = `Chốt chọn ${{tpl.id}} (${{tpl.titleVi}} · ${{tpl.pillar}} · Track ${{tpl.track}}) cho sản phẩm "${{DATA.productName}}". Áp dụng đúng quy trình G1..G5 + Rule #22AJ/AK (soi 300% S0 sau ảnh 2K và sau clip).`;
      state.lockedTplId = tpl.id;
      if (navigator.clipboard && navigator.clipboard.writeText) {{
        navigator.clipboard.writeText(cmd).then(
          () => showToast(`Đã khóa & copy lệnh chốt ${{tpl.id}}! Dán vào chat để Abu triển khai.`),
          () => showToast(`Đã chọn ${{tpl.id}} — gõ: "Chốt chọn ${{tpl.id}}" vào chat cho Abu.`)
        );
      }} else {{
        showToast(`Đã chọn ${{tpl.id}} — gõ: "Chốt chọn ${{tpl.id}}" vào chat cho Abu.`);
      }}
    }}

    function renderHeader() {{
      const goldCount = DATA.templates.filter((t) => t.status === "GOLD_VERIFIED").length;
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
                  <span class="text-xs px-2 py-0.5 rounded-full bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--border)] font-medium">Rule #22AL · v${{esc(DATA.registryVersion)}}</span>
                </div>
                <p class="text-xs text-[var(--muted-foreground)] truncate mt-0.5">
                  SP khóa S0: <strong class="text-[var(--foreground)]">${{esc(DATA.productName)}}</strong>
                  ${{DATA.sizeCm ? ` · ${{DATA.sizeCm}} cm` : ""}}
                  · Dạng: ${{esc(DATA.formFactor)}}
                  ${{DATA.hasMirror ? " · Bề mặt phản gương" : ""}}
                </p>
              </div>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span class="text-xs px-2.5 py-1 rounded-full bg-[var(--secondary)] text-[var(--foreground)] border border-[var(--border)]">
                <strong>${{goldCount}}</strong> GOLD / ${{totalReal}} mẫu
              </span>
              <a href="${{esc(DATA.webAppUrl)}}" target="_blank" rel="noopener noreferrer"
                 class="text-xs px-3 py-1.5 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold hover:opacity-90 transition">
                Mở trên Web App ↗
              </a>
            </div>
          </div>

          <div class="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
            <div class="flex items-center gap-1 overflow-x-auto no-scrollbar" role="tablist">
              ${{[
                ["templates", "Template"],
                ["ai", "Để AI tự chọn"],
                ["qa", "Cổng soi S0 & G1–G5"],
                ["locked", state.lockedTplId ? `Đã chọn (${{state.lockedTplId}})` : "Lệnh chốt"]
              ].map(([id, label]) => `
                <button type="button" data-top-tab="${{id}}"
                  class="px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${{state.topTab === id ? "bg-[var(--primary)] text-[var(--primary-foreground)]" : "bg-[var(--secondary)] text-[var(--secondary-foreground)] hover:opacity-85"}}">
                  ${{label}}
                </button>
              `).join("")}}
            </div>
            <button type="button" data-toggle-mobile-filters
              class="sm:hidden px-2.5 py-1.5 rounded-xl text-xs bg-[var(--secondary)] text-[var(--secondary-foreground)] border border-[var(--border)] whitespace-nowrap">
              Lọc
            </button>
          </div>
        </header>
      `;
    }}

    function renderFilters(filteredCount) {{
      const showControls = state.showFiltersMobile ? "flex" : "hidden sm:flex";
      return `
        <section class="space-y-2.5">
          <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            ${{DATA.categories.map((cat) => `
              <button type="button" data-cat="${{esc(cat.id)}}"
                class="px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition ${{state.category === cat.id ? "bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]" : "bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--secondary)]"}}">
                ${{esc(cat.labelVi)}}
              </button>
            `).join("")}}
          </div>
          <div class="${{showControls}} flex-wrap items-center justify-between gap-2 text-xs">
            <span class="text-[var(--muted-foreground)]">
              Hiển thị <strong class="text-[var(--foreground)]">${{filteredCount}}</strong> mẫu · Bấm từng thẻ để xem khung kịch bản &amp; cổng soi S0
            </span>
            <div class="flex flex-wrap items-center gap-2">
              <label class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[var(--card)] border border-[var(--border)] cursor-pointer select-none">
                <input type="checkbox" data-toggle-fit ${{state.onlyCompatible ? "checked" : ""}} class="accent-[var(--primary)]" />
                <span>Ẩn mẫu sai dạng SP</span>
              </label>
              <input type="search" data-search value="${{esc(state.search)}}" placeholder="Tìm mẫu, track, mã GOLD..."
                class="px-3 py-1 rounded-xl bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] placeholder:text-[var(--placeholder)] text-xs min-w-[180px]" />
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
              <p class="text-xs text-[var(--muted-foreground)]">Guardrail #5: Chỉ đề xuất kèm dự toán USD — tuyệt đối không tự gọi API khi chủ chưa chốt.</p>
            </div>
            <button type="button" data-close-ai class="text-xs px-2.5 py-1 rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)]">Đóng</button>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
            ${{top3.map((tpl, idx) => `
              <div class="rounded-xl bg-[var(--background)] border border-[var(--border)] p-3 flex flex-col justify-between gap-2">
                <div class="space-y-1.5">
                  <div class="flex items-center justify-between gap-2 text-xs">
                    <span class="font-bold text-[var(--primary)]">#${{idx + 1}} · ${{esc(tpl.id)}}</span>
                    <span class="font-mono font-semibold text-[var(--success)]">${{tpl.fitInfo?.score || 0}}/100</span>
                  </div>
                  <div class="text-sm font-bold leading-snug">${{esc(tpl.titleVi)}}</div>
                  <div class="text-xs text-[var(--muted-foreground)]">${{esc(tpl.pillar)}} · Track ${{esc(tpl.track)}} · ${{esc(tpl.durationSec)}}s · ~$$${{Number(tpl.estimatedCostUsd || 0).toFixed(2)}}</div>
                  <ul class="text-xs text-[var(--muted-foreground)] list-disc pl-4 space-y-0.5">
                    ${{(tpl.fitInfo?.reasons || []).slice(0, 2).map((r) => `<li>${{esc(r)}}</li>`).join("")}}
                  </ul>
                </div>
                <div class="flex items-center gap-2 pt-2 border-t border-[var(--border)]">
                  <button type="button" data-open-detail="${{esc(tpl.id)}}" class="flex-1 text-xs py-1.5 rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)] font-medium">Xem cổng QA</button>
                  <button type="button" data-lock-tpl="${{esc(tpl.id)}}" class="flex-1 text-xs py-1.5 rounded-lg bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold">Chốt mẫu này</button>
                </div>
              </div>
            `).join("")}}
          </div>
        </section>
      `;
    }}

    function renderCard(tpl) {{
      const st = STATUS_META[tpl.status] || STATUS_META.CANDIDATE;
      const fit = FIT_META[tpl.fitInfo?.fit || "FIT"] || FIT_META.FIT;
      const isLocked = state.lockedTplId === tpl.id;
      const isAuto = tpl.status === "AUTO_ROUTER";
      const s0Inset = !isAuto && DATA.productThumbUri
        ? `<img src="${{DATA.productThumbUri}}" alt="S0" class="absolute top-2 left-2 w-10 h-10 rounded-lg object-cover border-2 border-[var(--background)] shadow-md" />`
        : "";
      const visual = tpl.posterDataUri
        ? `<img src="${{tpl.posterDataUri}}" alt="${{esc(tpl.titleVi)}}" class="w-full h-full object-cover" loading="lazy" />`
        : `<div class="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-[var(--secondary)]"><span class="text-xs font-bold">${{esc(tpl.id)}}</span><span class="text-xs text-[var(--muted-foreground)] mt-1">${{esc(tpl.pillar)}}</span></div>`;

      return `
        <article data-open-detail="${{esc(tpl.id)}}"
          class="group cursor-pointer rounded-2xl overflow-hidden bg-[var(--card)] border transition flex flex-col ${{isLocked ? "border-[var(--primary)] ring-2 ring-[var(--primary)]" : isAuto ? "border-[var(--primary)]" : "border-[var(--border)] hover:border-[var(--primary)]"}}">
          <div class="relative aspect-9-16 w-full bg-[var(--secondary)] overflow-hidden">
            ${{visual}}
            ${{s0Inset}}
            <span class="absolute top-2 right-2 text-xs font-bold px-2 py-0.5 rounded-full ${{st.cls}}">${{st.label}}</span>
            ${{!isAuto ? `<span class="absolute bottom-2 right-2 text-xs font-mono font-semibold px-2 py-0.5 rounded-md bg-[var(--background)] text-[var(--foreground)] border border-[var(--border)] opacity-90">${{tpl.durationSec}}s</span>` : ""}}
            ${{tpl.ui?.pilotOptionB ? `<span class="absolute bottom-2 left-2 text-xs font-semibold px-2 py-0.5 rounded-md bg-[var(--accent)] text-[var(--foreground)] border border-[var(--border)]">Pilot B</span>` : ""}}
          </div>
          <div class="p-2.5 sm:p-3 flex-1 flex flex-col justify-between gap-1.5">
            <div>
              <div class="flex items-center justify-between gap-1 text-xs text-[var(--muted-foreground)]">
                <span class="font-mono font-semibold text-[var(--foreground)]">${{esc(tpl.id)}}</span>
                <span class="font-medium ${{fit.cls}}">${{fit.label}}</span>
              </div>
              <h3 class="text-xs sm:text-sm font-bold leading-snug mt-0.5 line-clamp-2">${{esc(tpl.titleVi)}}</h3>
              <p class="text-xs text-[var(--muted-foreground)] mt-0.5 line-clamp-2">${{esc(tpl.subtitleVi || "")}}</p>
            </div>
            <div class="pt-1.5 border-t border-[var(--border)] flex items-center justify-between gap-1 text-xs text-[var(--muted-foreground)]">
              <span class="truncate">${{esc(tpl.track || "AUTO")}} · ${{esc(tpl.goldRefId ? `GOLD ${{tpl.goldRefId}}` : tpl.pillar)}}</span>
              <span class="font-mono font-semibold text-[var(--foreground)] shrink-0">${{isAuto ? "$0" : `~$${{Number(tpl.estimatedCostUsd || 0).toFixed(2)}}`}}</span>
            </div>
          </div>
        </article>
      `;
    }}

    function renderQaTab() {{
      const rules = [
        ["Rule #22AL (Bắt buộc chọn Template trước khi chi $0.01)", "Mọi sản phẩm mới đưa vào đều hiển thị bảng chọn Template gắn đúng Pillar/Track + danh sách cổng QA trước khi gọi API."],
        ["G1 · Box Pixel-Ratio Hard Lock (EXIT 1)", "Hộp <= 12cm cầm ngang ngực cùng mặt phẳng nét với khuôn mặt (box_w/face_w <= 0.78, side_h/box_w <= 0.28). Cấm đặt mép bàn gần ống kính."],
        ["G2 · Da Thật Lì & Lấy Nét Sâu (--min-lap-720p 180)", "Ánh sáng 5600K trung tính, thấy lỗ chân lông/mi thật, 50mm f/5.6 không xóa phông giả, Single-Pass 2K (cấm mã hóa 2 lần)."],
        ["G3 · Chuyển Góc Máy Đa Cảnh Chuẩn 8803 (--min-cuts-48s 8)", "Clip T2/T3 nhiều nhân vật cấm khóa first_frame_job_id + 'continuous 15-second take' gây đơ khung; truyền reference_job_ids 3–4 cắt cảnh/15s."],
        ["G4 · Âm Thanh Môi Trường Sống 0:00–0:48 (--min-p25-db -30)", "Cấm giọng khô tách phòng -31 LUFS; nền không gian mở -27.0..-26.5 LUFS + micro room-glue khớp 8803."],
        ["G5 + Rule #22AJ · Soi 2 Vòng 300% S0 & Bảng Đối Chiếu GOLD", "Soi 300% sản phẩm + bao bì SAU KHI tạo ảnh 2K (GATE Z2) và SAU KHI tạo clip 15s (GATE Z3), đặt cạnh GOLD 8803/1203/9510/S0 thật, ký 3 não CD + Khổng Minh + Abu."]
      ];
      return `
        <section class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-4 space-y-3">
          <div>
            <h2 class="text-sm font-bold">Bộ Cổng Soi Chiếu Tự Động Gắn Cứng Vào Mọi Template</h2>
            <p class="text-xs text-[var(--muted-foreground)]">Khi chủ chọn bất kỳ Template nào, hệ thống tự động nạp đúng danh sách cổng cứng tương ứng (không thể bỏ sót).</p>
          </div>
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
      const tpl = DATA.templates.find((t) => t.id === state.lockedTplId);
      if (!tpl) {{
        return `
          <section class="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-5 text-center space-y-2">
            <h2 class="text-sm font-bold">Chưa chốt Template nào</h2>
            <p class="text-xs text-[var(--muted-foreground)]">Bấm vào một thẻ Template bất kỳ ở tab <strong>Template</strong> hoặc <strong>Để AI tự chọn</strong> rồi nhấn "Chốt mẫu này".</p>
          </section>
        `;
      }}
      const cmd = `Chốt chọn ${{tpl.id}} (${{tpl.titleVi}} · ${{tpl.pillar}} · Track ${{tpl.track}}) cho sản phẩm "${{DATA.productName}}". Áp dụng đúng quy trình G1..G5 + Rule #22AJ/AK.`;
      return `
        <section class="bg-[var(--card)] border border-[var(--primary)] rounded-2xl p-4 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-sm font-bold">Lệnh Chốt Template Đã Chọn: ${{esc(tpl.id)}}</h2>
            <span class="text-xs font-mono text-[var(--success)] font-bold">READY</span>
          </div>
          <pre class="text-xs p-3 rounded-xl bg-[var(--background)] border border-[var(--border)] whitespace-pre-wrap break-words font-mono">${{esc(cmd)}}</pre>
          <button type="button" data-lock-tpl="${{esc(tpl.id)}}" class="px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--primary)] text-[var(--primary-foreground)]">Copy lại lệnh gửi Abu</button>
        </section>
      `;
    }}

    function renderModal() {{
      if (!state.selectedTplId) return "";
      const tpl = DATA.templates.find((t) => t.id === state.selectedTplId);
      if (!tpl) return "";
      const qa = tpl.qaGates || {{}};
      const cam = tpl.camera || {{}};
      const muse = tpl.muse2Config || {{}};
      const st = STATUS_META[tpl.status] || STATUS_META.CANDIDATE;

      return `
        <div data-close-modal class="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-2 sm:p-4">
          <div class="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[var(--card)] border border-[var(--border)] p-4 sm:p-5 space-y-4">
            <div class="flex items-start justify-between gap-3">
              <div class="space-y-1 min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-xs font-mono font-bold px-2 py-0.5 rounded bg-[var(--secondary)] text-[var(--foreground)]">${{esc(tpl.id)}}</span>
                  <span class="text-xs font-bold px-2 py-0.5 rounded-full ${{st.cls}}">${{st.label}}</span>
                  <span class="text-xs text-[var(--muted-foreground)]">${{esc(tpl.pillar)}} · Track ${{esc(tpl.track)}}</span>
                </div>
                <h2 class="text-base font-bold leading-snug">${{esc(tpl.titleVi)}}</h2>
                <p class="text-xs text-[var(--muted-foreground)]">${{esc(tpl.subtitleVi || "")}}</p>
              </div>
              <button type="button" data-close-modal-btn class="px-2.5 py-1 rounded-lg bg-[var(--secondary)] text-[var(--secondary-foreground)] text-xs font-semibold shrink-0">Đóng</button>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div class="rounded-xl overflow-hidden bg-[var(--secondary)] border border-[var(--border)] aspect-9-16 max-h-64 mx-auto sm:mx-0">
                ${{tpl.posterDataUri ? `<img src="${{tpl.posterDataUri}}" alt="${{esc(tpl.titleVi)}}" class="w-full h-full object-cover" />` : `<div class="w-full h-full flex items-center justify-center text-xs">${{esc(tpl.id)}}</div>`}}
              </div>
              <div class="sm:col-span-2 space-y-2.5 text-xs">
                <div class="grid grid-cols-2 gap-2">
                  <div class="p-2.5 rounded-xl bg-[var(--background)] border border-[var(--border)]">
                    <div class="text-[var(--muted-foreground)]">Thời lượng &amp; Clip</div>
                    <div class="font-bold mt-0.5">${{tpl.durationSec}}s (${{tpl.clipCount || 1}} × 15s)</div>
                  </div>
                  <div class="p-2.5 rounded-xl bg-[var(--background)] border border-[var(--border)]">
                    <div class="text-[var(--muted-foreground)]">Dự toán APIMart</div>
                    <div class="font-bold font-mono mt-0.5">~$${{Number(tpl.estimatedCostUsd || 0).toFixed(2)}} USD</div>
                  </div>
                  <div class="p-2.5 rounded-xl bg-[var(--background)] border border-[var(--border)]">
                    <div class="text-[var(--muted-foreground)]">Muse 2 Mode</div>
                    <div class="font-bold font-mono mt-0.5">${{esc(muse.promptMode || "standard")}}</div>
                  </div>
                  <div class="p-2.5 rounded-xl bg-[var(--background)] border border-[var(--border)]">
                    <div class="text-[var(--muted-foreground)]">Khóa First-Frame (G3)</div>
                    <div class="font-bold mt-0.5">${{muse.forbidFirstFrameLock ? "CẤM khóa (chuyển góc 8803)" : "Cho phép theo khung"}}</div>
                  </div>
                </div>

                <div class="p-3 rounded-xl bg-[var(--background)] border border-[var(--border)] space-y-1.5">
                  <div class="font-bold text-[var(--primary)]">Cổng Soi Chiếu Tự Động Khi Chạy Mẫu Này</div>
                  <ul class="list-disc pl-4 space-y-1 text-[var(--muted-foreground)]">
                    <li><strong>G1 Tỷ lệ hộp/SP:</strong> box_w/face_w &lt;= ${{qa.maxBoxFaceRatio ?? 0.78}}, side_h/box_w &lt;= ${{qa.maxSideHeightRatio ?? 0.28}}</li>
                    <li><strong>G2 Độ nét 2K thật:</strong> lap_var 720p &gt;= ${{qa.minLap720p ?? 180}}, Single-Pass 2K (${{esc(cam.lens || "50mm f/5.6")}})</li>
                    <li><strong>G3 Cắt cảnh 0–48s:</strong> tối thiểu ${{qa.minCuts48s ?? 0}} góc quay · Phụ đề: ${{esc(qa.subtitlePolicy || "Theo Track")}}</li>
                    <li><strong>G4 Nền âm thanh sống:</strong> p25 &gt;= ${{qa.minP25Db48s ?? -30}} dB · LRA ${{esc(qa.targetLra || "4–10 LU")}}</li>
                    <li><strong>G5 &amp; #22AJ:</strong> Soi 2 vòng 300% S0 (sau ảnh 2K + sau clip) đối chiếu bảng GOLD ${{esc(tpl.goldRefId || "8803/1203/9510")}}</li>
                  </ul>
                </div>

                <div class="p-2.5 rounded-xl bg-[var(--background)] border border-[var(--border)]">
                  <span class="text-[var(--muted-foreground)]">Độ phù hợp với ${{esc(DATA.productName)}}: </span>
                  <strong class="${{(FIT_META[tpl.fitInfo?.fit || "FIT"] || FIT_META.FIT).cls}}">${{tpl.fitInfo?.score || 0}}/100</strong>
                  <span class="text-[var(--muted-foreground)]"> — ${{esc((tpl.fitInfo?.reasons || []).join(" · "))}}</span>
                </div>
              </div>
            </div>

            <div class="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
              <a href="${{esc(DATA.webAppUrl)}}" target="_blank" rel="noopener noreferrer"
                 class="px-3 py-2 rounded-xl text-xs font-medium bg-[var(--secondary)] text-[var(--secondary-foreground)]">
                Xem trên Web App ↗
              </a>
              <button type="button" data-lock-tpl="${{esc(tpl.id)}}"
                 class="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--primary)] text-[var(--primary-foreground)] hover:opacity-90 transition">
                Chốt chọn ${{esc(tpl.id)}} &amp; Copy lệnh gửi Abu
              </button>
            </div>
          </div>
        </div>
      `;
    }}

    function render() {{
      const filtered = getFilteredTemplates();
      let body = "";
      if (state.topTab === "qa") {{
        body = renderQaTab();
      }} else if (state.topTab === "locked") {{
        body = renderLockedTab();
      }} else if (state.topTab === "ai") {{
        body = renderAiPanel();
      }} else {{
        body = `
          ${{renderFilters(filtered.length)}}
          ${{state.showAiPanel ? renderAiPanel() : ""}}
          <section class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            ${{filtered.map(renderCard).join("")}}
          </section>
        `;
      }}

      const toastHtml = state.toast
        ? `<div class="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] text-xs font-semibold shadow-lg">${{esc(state.toast)}}</div>`
        : "";

      app.innerHTML = `${{renderHeader()}}${{body}}${{renderModal()}}${{toastHtml}}`;

      app.querySelectorAll("[data-top-tab]").forEach((btn) => btn.addEventListener("click", () => {{
        state.topTab = btn.dataset.topTab;
        render();
      }}));
      app.querySelectorAll("[data-cat]").forEach((btn) => btn.addEventListener("click", () => {{
        state.category = btn.dataset.cat;
        render();
      }}));
      const mobBtn = app.querySelector("[data-toggle-mobile-filters]");
      if (mobBtn) mobBtn.addEventListener("click", () => {{ state.showFiltersMobile = !state.showFiltersMobile; render(); }});
      const fitCb = app.querySelector("[data-toggle-fit]");
      if (fitCb) fitCb.addEventListener("change", () => {{ state.onlyCompatible = fitCb.checked; render(); }});
      const sr = app.querySelector("[data-search]");
      if (sr) sr.addEventListener("input", () => {{
        const pos = sr.selectionStart || sr.value.length;
        state.search = sr.value;
        render();
        const nextSr = app.querySelector("[data-search]");
        if (nextSr) {{ nextSr.focus(); nextSr.setSelectionRange(pos, pos); }}
      }});
      const closeAi = app.querySelector("[data-close-ai]");
      if (closeAi) closeAi.addEventListener("click", () => {{
        state.showAiPanel = false;
        if (state.topTab === "ai") state.topTab = "templates";
        render();
      }});
      app.querySelectorAll("[data-open-detail]").forEach((el) => el.addEventListener("click", () => {{
        const id = el.dataset.openDetail;
        const tpl = DATA.templates.find((x) => x.id === id);
        if (!tpl) return;
        if (tpl.status === "AUTO_ROUTER") {{
          state.showAiPanel = true;
          render();
          return;
        }}
        state.selectedTplId = id;
        render();
      }}));
      app.querySelectorAll("[data-lock-tpl]").forEach((btn) => btn.addEventListener("click", (e) => {{
        e.stopPropagation();
        const tpl = DATA.templates.find((x) => x.id === btn.dataset.lockTpl);
        if (tpl) {{
          copyLockCommand(tpl);
          state.selectedTplId = null;
          render();
        }}
      }}));
      const cm = app.querySelector("[data-close-modal]");
      if (cm) cm.addEventListener("click", (e) => {{ if (e.target === cm) {{ state.selectedTplId = null; render(); }} }});
      const cmb = app.querySelector("[data-close-modal-btn]");
      if (cmb) cmb.addEventListener("click", () => {{ state.selectedTplId = null; render(); }});
    }}

    render();
  }})();
  </script>
</body>
</html>
"""


def main() -> int:
    parser = argparse.ArgumentParser(description="Render Antigravity Video Template Picker UI (Rule #22AL)")
    parser.add_argument("--product-name", required=True, help="Human-readable product name")
    parser.add_argument("--s0-image", default="", help="Path to real S0 product photo")
    parser.add_argument("--form-factor", default="", help="Product form factor (e.g. small_flat_tool, compact_box_12cm, handheld_brush, bottle_jar, kitchenware, apparel)")
    parser.add_argument("--size-cm", type=float, default=None, help="Physical longest dimension in cm")
    parser.add_argument("--has-mirror", action="store_true", help="Product has mirror/reflective metallic surface")
    parser.add_argument("--api-url", default=os.environ.get("CHL_API_URL", ""), help="Optional live Hook Lab URL")
    parser.add_argument("--token", default=os.environ.get("EVG_TOKEN", ""), help="Optional MCP bearer token")
    parser.add_argument("--web-app-url", default="https://100videosaday.happy-candlevn.workers.dev/workflow?view=templates")
    parser.add_argument("--out", required=True, help="Output HTML file path")
    args = parser.parse_args()

    reg = load_registry(args.api_url or None, args.token or None)
    thumb = encode_image_data_uri(Path(args.s0_image), max_w=200, quality=76) if args.s0_image else ""
    html = build_html(
        product_name=args.product_name,
        product_thumb_uri=thumb,
        form_factor=args.form_factor,
        size_cm=args.size_cm,
        has_mirror=args.has_mirror,
        web_app_url=args.web_app_url,
        registry=reg,
    )
    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(html, encoding="utf-8")
    print(f"PICKER_RENDER_OK: path={out_path} bytes={out_path.stat().st_size} templates={len(reg.get('templates') or [])} source={reg.get('source')}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
