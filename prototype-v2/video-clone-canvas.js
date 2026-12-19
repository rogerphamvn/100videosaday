(() => {
  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = String(text);
    return el;
  };

  const QUICK_PRESETS = [
    {
      label: "Douyin Win 87 · Angle A7 (So sánh thay thế)",
      url: "https://www.douyin.com/video/7690541018457951538",
      title: "Douyin Win 87 · Angle A7 — Đổi Cọ Ngắn Sang Tre 40cm",
      thumb: "/angle-media/dy_7690541018457951538.webp",
      durationS: 28
    },
    {
      label: "Facebook Reel Mẫu (1523611069683029)",
      url: "https://www.facebook.com/reel/1523611069683029",
      title: "Facebook Reel Winning Clone — Quy trình 8 Node",
      thumb: "/angle-media/dy_7690541018457951538.webp",
      durationS: 15
    },
    {
      label: "Douyin Win 84 · Angle A2/A6 (Demo trực quan)",
      url: "https://www.douyin.com/video/7689112233445566778",
      title: "Douyin Win 84 · Demo Trực Quan Lông 0.08mm",
      thumb: "/angle-media/dy_7690541018457951538.webp",
      durationS: 30
    }
  ];

  const VIDEO_MODELS = [
    { id: "gemini-omni-1.2-flash", label: "Omni Flash 1.2 (720p · $0.02/s)" },
    { id: "minimax-h3/reference-to-video", label: "MiniMax H3 (2K · $0.065/s)" },
    { id: "seedance-2.5", label: "Seedance 2.5 (1080p)" },
    { id: "happywan-prime", label: "HappyWan Prime" }
  ];

  const WIRE_PAIRS = [
    ["source_video", "analyze"],
    ["source_video", "character"],
    ["product_s0", "keyframes"],
    ["analyze", "keyframes"],
    ["character", "video_clips"],
    ["keyframes", "video_clips"],
    ["video_clips", "assemble_sub"],
    ["assemble_sub", "final_clone"]
  ];

  function createCloneCanvasController(container, opts) {
    const state = {
      projectId: opts.projectId,
      projectName: opts.projectName || "Sương Mềm Pro — Cây Chà Lưng",
      productThumbUrl: opts.productThumbUrl || "",
      framePool: Array.isArray(opts.framePool) ? opts.framePool.filter(Boolean) : [],
      voicePreset: opts.voicePreset || "Thục Đoan",
      explainerStyleId: opts.explainerStyleId || "",
      runs: [],
      activeRunId: null,
      loading: true,
      busy: false,
      statusMsg: "",
      compareOpen: false,
      sourceUrlInput: "",
      productUrlInput: "https://tinhmo.vn/suong-mem-pro",
      cloneCount: 1,
      hookVariants: 3,
      videoModelId: "gemini-omni-1.2-flash",
      resizeObserver: null
    };

    async function fetchRuns() {
      if (!state.projectId) return;
      state.loading = true;
      render();
      try {
        const res = await fetch(`/api/video-clone?projectId=${encodeURIComponent(state.projectId)}`, {
          credentials: "same-origin",
          headers: { Accept: "application/json" }
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || data.error || `HTTP ${res.status}`);
        state.runs = Array.isArray(data.runs) ? data.runs : [];
        if (state.runs.length && !state.runs.some((r) => r.id === state.activeRunId)) {
          state.activeRunId = state.runs[0].id;
        }
      } catch (err) {
        state.statusMsg = `Không tải được danh sách Clone 8-Node: ${err.message}`;
      } finally {
        state.loading = false;
        render();
      }
    }

    async function submitCloneRun(override = {}) {
      if (!state.projectId || state.busy) return;
      const sourceUrl = String(override.sourceUrl || state.sourceUrlInput || "").trim();
      if (!sourceUrl || !/^https?:\/\//i.test(sourceUrl)) {
        state.statusMsg = "⚠️ Vui lòng dán link video gốc hợp lệ (TikTok, Instagram, Facebook Reel, Douyin) hoặc chọn 1 mẫu nhanh bên dưới.";
        render();
        return;
      }
      state.busy = true;
      state.statusMsg = "Đang khởi tạo pipeline Clone 8-Node và đẩy lệnh sang Antigravity Agent Hub…";
      render();
      try {
        const res = await fetch("/api/video-clone", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            projectId: state.projectId,
            sourceUrl,
            sourceTitle: override.sourceTitle || "",
            sourceThumbUrl: override.sourceThumbUrl || "/angle-media/dy_7690541018457951538.webp",
            sourceDurationS: override.sourceDurationS || 15,
            productUrl: state.productUrlInput || "https://tinhmo.vn/suong-mem-pro",
            productName: state.projectName,
            productThumbUrl: state.productThumbUrl,
            cloneCount: Number(override.cloneCount ?? state.cloneCount) || 1,
            hookVariants: Number(override.hookVariants ?? state.hookVariants) || 3,
            videoModelId: state.videoModelId,
            voicePreset: state.voicePreset,
            explainerStyleId: state.explainerStyleId || null
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || data.error || `HTTP ${res.status}`);
        if (data.run) {
          state.runs = [data.run, ...state.runs.filter((r) => r.id !== data.run.id)];
          state.activeRunId = data.run.id;
        }
        state.statusMsg = `✅ ${data.message || "Đã tạo phiên Clone 8-Node thành công!"}`;
      } catch (err) {
        state.statusMsg = `Lỗi tạo phiên Clone: ${err.message}`;
      } finally {
        state.busy = false;
        render();
      }
    }

    function drawWires(boardEl, svgEl) {
      if (!boardEl || !svgEl) return;
      const rect = boardEl.getBoundingClientRect();
      if (rect.width < 80 || rect.height < 80) return;
      svgEl.setAttribute("viewBox", `0 0 ${Math.round(rect.width)} ${Math.round(rect.height)}`);
      svgEl.setAttribute("width", String(Math.round(rect.width)));
      svgEl.setAttribute("height", String(Math.round(rect.height)));
      while (svgEl.firstChild) svgEl.removeChild(svgEl.firstChild);

      const nodeMap = new Map();
      boardEl.querySelectorAll("[data-vc-node]").forEach((el) => {
        nodeMap.set(el.dataset.vcNode, el);
      });

      const ns = "http://www.w3.org/2000/svg";
      for (const [fromKey, toKey] of WIRE_PAIRS) {
        const a = nodeMap.get(fromKey);
        const b = nodeMap.get(toKey);
        if (!a || !b) continue;
        const ar = a.getBoundingClientRect();
        const br = b.getBoundingClientRect();
        let x1, y1, x2, y2, d;
        const sameColumn = Math.abs(ar.left - br.left) < 40;
        if (sameColumn) {
          x1 = ar.left + ar.width / 2 - rect.left;
          y1 = ar.bottom - rect.top;
          x2 = br.left + br.width / 2 - rect.left;
          y2 = br.top - rect.top;
          const midY = (y1 + y2) / 2;
          d = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;
        } else {
          x1 = ar.right - rect.left;
          y1 = ar.top + ar.height / 2 - rect.top;
          x2 = br.left - rect.left;
          y2 = br.top + br.height / 2 - rect.top;
          const dx = Math.max(28, (x2 - x1) * 0.5);
          d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
        }
        const path = document.createElementNS(ns, "path");
        path.setAttribute("d", d);
        path.setAttribute("class", "vc-wire-path");
        const isActive = a.dataset.vcDone === "1" && b.dataset.vcDone === "1";
        if (isActive) path.classList.add("is-done");
        svgEl.appendChild(path);

        for (const [cx, cy] of [[x1, y1], [x2, y2]]) {
          const dot = document.createElementNS(ns, "circle");
          dot.setAttribute("cx", String(cx));
          dot.setAttribute("cy", String(cy));
          dot.setAttribute("r", "3");
          dot.setAttribute("class", `vc-wire-dot${isActive ? " is-done" : ""}`);
          svgEl.appendChild(dot);
        }
      }
    }

    function openCompareModal(run) {
      const existing = document.querySelector("[data-vc-compare-modal]");
      if (existing) existing.remove();
      const backdrop = make("div", "vc-compare-backdrop");
      backdrop.dataset.vcCompareModal = "1";
      backdrop.addEventListener("click", (e) => { if (e.target === backdrop) backdrop.remove(); });

      const modal = make("div", "vc-compare-modal");
      const head = make("div", "vc-compare-head");
      const headCopy = make("div");
      headCopy.append(
        make("small", "bp-edited-kicker", "⚖️ SO SÁNH 1-1 · VIDEO GỐC WINNING ANGLE VS BẢN LÀM LẠI S0"),
        make("h4", "vc-compare-title", run.sourceTitle)
      );
      const closeBtn = make("button", "vc-close-btn", "✕ Đóng");
      closeBtn.type = "button";
      closeBtn.addEventListener("click", () => backdrop.remove());
      head.append(headCopy, closeBtn);

      const grid = make("div", "vc-compare-grid");
      // Left: Original Winning Video
      const leftCard = make("div", "vc-compare-col");
      leftCard.append(make("div", "vc-compare-col-head", `01 · BẢN GỐC (${String(run.sourcePlatform || "DOUYIN").toUpperCase()} · ${run.sourceDurationS}s)`));
      const origBox = make("div", "vc-compare-media");
      if (run.sourceThumbUrl) {
        const im = new Image();
        im.src = run.sourceThumbUrl;
        im.alt = run.sourceTitle;
        origBox.append(im);
      }
      const origLink = make("a", "bp-btn-outline bp-btn-sm", "↗ Mở Video Gốc Ngoài Trình Duyệt");
      origLink.href = run.sourceUrl;
      origLink.target = "_blank";
      origLink.rel = "noopener noreferrer";
      leftCard.append(
        origBox,
        make("p", "bp-sub", `Nguồn: ${run.sourceUrl}`),
        origLink
      );

      // Right: Cloned Deliverable
      const rightCard = make("div", "vc-compare-col is-clone");
      rightCard.append(make("div", "vc-compare-col-head", `08 · BẢN LÀM LẠI (${run.productName} · Giọng ${run.voicePreset})`));
      const cloneBox = make("div", "vc-compare-media");
      if (run.finalVideoUrl) {
        const vid = document.createElement("video");
        vid.src = run.finalVideoUrl;
        vid.controls = true;
        vid.playsInline = true;
        vid.preload = "metadata";
        cloneBox.append(vid);
      } else {
        cloneBox.append(make("p", "bp-empty", "Đang chạy render bản làm lại (xem tiến độ 8 node trên Canvas)…"));
      }
      const rightFoot = make("div", "bp-stage-actions");
      if (run.finalVideoUrl) {
        const dl = make("a", "bp-btn-primary bp-btn-sm", "⬇️ Tải MP4 Bản Làm Lại");
        dl.href = run.finalVideoUrl + (run.finalVideoUrl.includes("?") ? "&download=1" : "?download=1");
        dl.download = `${run.id}.mp4`;
        rightFoot.append(dl);
      }
      rightCard.append(
        cloneBox,
        make("p", "bp-sub", `Model: ${run.videoModelId} · Giọng: VieNeu-TTS 48kHz (${run.voicePreset}) · Khóa S0 + TT 06/2011`),
        rightFoot
      );
      grid.append(leftCard, rightCard);

      // Scene-by-scene 1-to-1 alignment table
      const n3 = (run.nodes || []).find((n) => n.key === "analyze");
      const scenes = Array.isArray(n3?.scenes) ? n3.scenes : [];
      const tableWrap = make("div", "vc-compare-scenes");
      tableWrap.append(make("strong", "bp-edited-tl-head", "📋 Đối Chiếu Bóc Tách Từng Cảnh (100% Cấu Trúc Nhịp Gốc → Sản Phẩm S0 Tinh Mơ):"));
      scenes.forEach((sc) => {
        const row = make("div", "vc-compare-scene-row");
        row.append(
          make("span", "bp-tag is-id", `Cảnh ${sc.idx} · ${sc.range}`),
          make("span", "vc-scene-orig", `Gốc: ${sc.origAction}`),
          make("span", "vc-scene-clone", `Làm lại S0: ${sc.cloneAction}`)
        );
        tableWrap.append(row);
      });

      modal.append(head, grid, tableWrap);
      backdrop.append(modal);
      document.body.append(backdrop);
    }

    function renderNodeCard(node, run) {
      const isDone = node.status === "done";
      const isRun = node.status === "running";
      const card = make("article", `vc-node vc-node-${node.key}${isDone ? " is-done" : isRun ? " is-running" : ""}`);
      card.dataset.vcNode = node.key;
      card.dataset.vcDone = isDone ? "1" : "0";

      const head = make("div", "vc-node-head");
      head.append(
        make("span", "vc-node-title", `${node.nodeNo} · ${node.title}`),
        make("span", `vc-node-dot${isDone ? " is-done" : isRun ? " is-running" : ""}`, "")
      );
      card.append(head);

      const body = make("div", "vc-node-body");
      const frames = (Array.isArray(node.thumbs) && node.thumbs.length ? node.thumbs : state.framePool).slice(0, 5);

      if (node.key === "source_video") {
        const poster = make("div", "vc-portrait-frame");
        const srcThumb = node.thumbUrl || run.sourceThumbUrl || "/angle-media/dy_7690541018457951538.webp";
        if (srcThumb) {
          const im = new Image();
          im.src = srcThumb;
          im.alt = run.sourceTitle;
          im.loading = "lazy";
          poster.append(im);
        }
        poster.append(make("span", "vc-frame-badge", `${run.sourceDurationS}s · ${String(run.sourcePlatform || "douyin").toUpperCase()}`));
        body.append(poster, make("small", "vc-node-sub", run.sourceTitle));
      } else if (node.key === "product_s0") {
        const pFrame = make("div", "vc-square-frame");
        const pSrc = node.thumbUrl || run.productThumbUrl || state.productThumbUrl || state.framePool[0] || "";
        if (pSrc) {
          const im = new Image();
          im.src = pSrc;
          im.alt = run.productName;
          im.loading = "lazy";
          pFrame.append(im);
        }
        body.append(
          pFrame,
          make("small", "vc-node-sub", `${(run.productUrl || "tinhmo.vn").replace(/^https?:\/\//i, "")} · ${node.metric || "Khóa S0"}`)
        );
      } else if (node.key === "analyze") {
        body.append(make("strong", "vc-node-big", node.metric || "5 cảnh"));
        const wave = make("div", "vc-waveform");
        const bars = Array.isArray(node.waveform) && node.waveform.length ? node.waveform : [35, 70, 50, 88, 62, 92, 44, 78, 66, 84, 52, 74];
        bars.forEach((h) => {
          const bar = make("span", "vc-wave-bar");
          bar.style.height = `${Math.max(16, Math.min(100, Number(h)))}%`;
          wave.append(bar);
        });
        body.append(wave, make("small", "vc-node-sub", node.summary || "lời thoại · nhịp · góc máy"));
      } else if (node.key === "character") {
        const avRow = make("div", "vc-avatar-row");
        (Array.isArray(node.characters) && node.characters.length ? node.characters : [
          { role: "Góc sau lưng U5", note: "Ẩn danh 0 mặt" },
          { role: "Bàn tay cầm S0", note: "Đúng dây đay 40cm" }
        ]).forEach((ch, idx) => {
          const av = make("div", "vc-avatar-pill");
          const thumb = state.framePool[idx % Math.max(1, state.framePool.length)] || "";
          if (thumb) {
            const im = new Image();
            im.src = thumb;
            im.alt = ch.role;
            av.append(im);
          }
          const tx = make("div");
          tx.append(make("strong", "", ch.role), make("small", "", ch.note));
          av.append(tx);
          avRow.append(av);
        });
        body.append(avRow, make("small", "vc-node-sub", node.summary));
      } else if (node.key === "keyframes" || node.key === "video_clips") {
        const strip = make("div", "vc-strip-5");
        for (let i = 0; i < 5; i += 1) {
          const cell = make("div", "vc-strip-cell");
          const src = frames[i % Math.max(1, frames.length)] || "";
          if (src) {
            const im = new Image();
            im.src = src;
            im.alt = `Frame ${i + 1}`;
            im.loading = "lazy";
            cell.append(im);
          }
          cell.append(make("span", "vc-strip-num", String(i + 1)));
          strip.append(cell);
        }
        body.append(strip, make("small", "vc-node-sub", `${node.metric || "5/5"} · ${node.summary || ""}`));
      } else if (node.key === "assemble_sub") {
        body.append(
          make("strong", "vc-node-big", node.metric || "16.8s · có phụ đề"),
          make("small", "vc-node-sub", node.summary || `VieNeu-TTS 48kHz (${run.voicePreset}) · Karaoke từng chữ · -14.0 LUFS`)
        );
      } else if (node.key === "final_clone") {
        const finalBox = make("div", "vc-portrait-frame is-final");
        if (run.finalVideoUrl) {
          const vid = document.createElement("video");
          vid.src = run.finalVideoUrl;
          vid.controls = true;
          vid.playsInline = true;
          vid.preload = "metadata";
          if (state.framePool[0]) vid.poster = state.framePool[0];
          finalBox.append(vid);
        } else {
          finalBox.append(make("div", "vc-pending-box", "⏳ Đang dựng MP4 thành phẩm…"));
        }
        body.append(finalBox, make("small", "vc-node-sub", node.metric || "Sẵn sàng đối chiếu"));
      }

      card.append(body);
      return card;
    }

    function render() {
      if (state.resizeObserver) {
        state.resizeObserver.disconnect();
        state.resizeObserver = null;
      }
      container.replaceChildren();

      const sec = make("section", "bp-section vc-studio-section");
      sec.dataset.vcCloneStudio = "1";

      // Title Strip
      const intro = make("div", "vc-intro");
      const introLeft = make("div");
      introLeft.append(
        make("small", "bp-edited-kicker", "🧬 WINNING VIDEO CLONE STUDIO · 8-NODE VISUAL CANVAS (MCP ANTIGRAVITY)"),
        make("h3", "bp-sec-title", "Nhân Bản Video Winning Angle (8 Node Trực Quan: Video Gốc → S0 → Phân Tích → Nhân Vật → Ảnh Khung → Clip → Ghép Phụ Đề → So Sánh 1-1)"),
        make("p", "bp-sub", "Dán link clip thắng từ TikTok / Facebook Reel / Instagram / Douyin (hoặc bấm chọn nhanh từ Radar Angle) → đội Agent tự bóc từng cảnh, vẽ từng khung khóa sản phẩm S0, dựng qua model video + giọng VieNeu-TTS 48kHz rồi đối chiếu 1-1 với bản gốc.")
      );
      intro.append(introLeft);
      sec.append(intro);

      // Top Command Bar (Matching Screenshot #2)
      const topBar = make("div", "vc-topbar");
      const urlInput = document.createElement("input");
      urlInput.type = "url";
      urlInput.className = "vc-input vc-input-url";
      urlInput.placeholder = "Link video gốc (TikTok, Instagram, Facebook Reel, Douyin)…";
      urlInput.value = state.sourceUrlInput;
      urlInput.addEventListener("input", () => { state.sourceUrlInput = urlInput.value; });

      const prodInput = document.createElement("input");
      prodInput.type = "url";
      prodInput.className = "vc-input vc-input-prod";
      prodInput.placeholder = "Link trang sản phẩm của bạn";
      prodInput.value = state.productUrlInput;
      prodInput.addEventListener("input", () => { state.productUrlInput = prodInput.value; });

      const makeStepper = (label, getVal, setVal, min, max) => {
        const box = make("div", "vc-counter");
        box.append(make("span", "vc-counter-lbl", label));
        const minus = make("button", "vc-step-btn", "−");
        minus.type = "button";
        minus.addEventListener("click", () => { setVal(Math.max(min, getVal() - 1)); render(); });
        const val = make("strong", "vc-counter-val", String(getVal()));
        const plus = make("button", "vc-step-btn", "+");
        plus.type = "button";
        plus.addEventListener("click", () => { setVal(Math.min(max, getVal() + 1)); render(); });
        box.append(minus, val, plus);
        return box;
      };

      const cloneCounter = makeStepper("Nhân bản", () => state.cloneCount, (v) => { state.cloneCount = v; }, 1, 10);
      const hookCounter = makeStepper("Hook mới", () => state.hookVariants, (v) => { state.hookVariants = v; }, 0, 10);

      const modelSel = document.createElement("select");
      modelSel.className = "vc-model-select";
      VIDEO_MODELS.forEach((m) => modelSel.add(new Option(m.label, m.id)));
      modelSel.value = state.videoModelId;
      modelSel.addEventListener("change", () => { state.videoModelId = modelSel.value; });

      const runBtn = make("button", "bp-btn-primary vc-run-btn", state.busy ? "Đang tạo…" : "🎬 Làm lại video");
      runBtn.type = "button";
      runBtn.disabled = state.busy;
      runBtn.addEventListener("click", () => submitCloneRun());

      topBar.append(urlInput, prodInput, cloneCounter, hookCounter, modelSel, runBtn);
      sec.append(topBar);

      // Quick Preset Pills (1-click fill from Top Radar / FB Reel)
      const presetRow = make("div", "vc-preset-row");
      presetRow.append(make("small", "vc-preset-lbl", "Chọn nhanh clip mẫu:"));
      QUICK_PRESETS.forEach((pr) => {
        const b = make("button", "bp-pill-btn", `⚡ ${pr.label}`);
        b.type = "button";
        b.addEventListener("click", () => {
          state.sourceUrlInput = pr.url;
          urlInput.value = pr.url;
          state.statusMsg = `Đã nạp link mẫu: ${pr.label} — bấm "🎬 Làm lại video" để chạy 8 node!`;
          render();
        });
        presetRow.append(b);
      });
      sec.append(presetRow);

      if (state.statusMsg) {
        sec.append(make("p", "bp-status", state.statusMsg));
      }

      // Main Split Workspace: Left Batch Sidebar + Right 8-Node Connected Canvas
      const workspace = make("div", "vc-workspace");

      // Left Sidebar
      const side = make("aside", "vc-sidebar");
      side.append(make("div", "vc-side-head", `VIDEO LÀM LẠI · ${state.runs.length}`));
      const sideList = make("div", "vc-side-list");
      if (state.loading && !state.runs.length) {
        sideList.append(make("p", "bp-empty", "Đang tải lô clone…"));
      } else if (!state.runs.length) {
        sideList.append(make("p", "bp-empty", "Chưa có phiên clone nào — dán link phía trên để bắt đầu."));
      } else {
        state.runs.forEach((r) => {
          const isAct = r.id === state.activeRunId;
          const item = make("button", `vc-run-item${isAct ? " is-active" : ""}`);
          item.type = "button";
          const thumb = make("div", "vc-run-thumb");
          const tSrc = r.sourceThumbUrl || state.productThumbUrl || "";
          if (tSrc) {
            const im = new Image();
            im.src = tSrc;
            im.alt = r.sourceTitle;
            im.loading = "lazy";
            thumb.append(im);
          }
          const meta = make("div", "vc-run-meta");
          meta.append(
            make("small", "vc-run-batch", r.batchLabel),
            make("strong", "vc-run-name", r.sourceTitle),
            make("span", "vc-run-sub", `${r.videoModelId} · ${r.voicePreset}`)
          );
          const badge = make(
            "span",
            `vc-status-pill is-${r.status}`,
            r.status === "done" ? "Xong" : r.status === "running" ? "Đang chạy" : r.status
          );
          item.append(thumb, meta, badge);
          item.addEventListener("click", () => { state.activeRunId = r.id; render(); });
          sideList.append(item);
        });
      }
      side.append(sideList);

      // Right 8-Node Stage
      const stage = make("div", "vc-stage");
      const activeRun = state.runs.find((r) => r.id === state.activeRunId) || state.runs[0] || null;

      if (!activeRun) {
        stage.append(make("p", "bp-empty", "Chọn 1 phiên ở thanh trái hoặc bấm \"Làm lại video\" để mở Canvas 8 Node."));
      } else {
        // Stage Header + 4 Buttons (Matching Screenshot #2)
        const stHead = make("div", "vc-stage-head");
        const stCopy = make("div");
        stCopy.append(
          make("h4", "vc-stage-title", activeRun.sourceTitle),
          make("small", "vc-stage-meta", `JOB ${activeRun.id.toUpperCase()} · ${(activeRun.productUrl || "TINHMO.VN").replace(/^https?:\/\//i, "").toUpperCase()} · 5 CẢNH · ${activeRun.progressLabel}`)
        );
        const stBtns = make("div", "vc-stage-btns");
        if (activeRun.finalVideoUrl) {
          const dl = make("a", "bp-btn-primary bp-btn-sm", "⬇️ Tải video");
          dl.href = activeRun.finalVideoUrl + (activeRun.finalVideoUrl.includes("?") ? "&download=1" : "?download=1");
          dl.download = `${activeRun.id}.mp4`;
          stBtns.append(dl);
        }
        const subBtn = make("button", "bp-btn-outline bp-btn-sm", `🎙️ Bản có phụ đề (${activeRun.voicePreset})`);
        subBtn.type = "button";
        subBtn.addEventListener("click", () => openCompareModal(activeRun));

        const cmpBtn = make("button", "bp-btn-outline bp-btn-sm vc-compare-btn", "⚖️ So với bản gốc");
        cmpBtn.type = "button";
        cmpBtn.dataset.vcOpenCompare = "1";
        cmpBtn.addEventListener("click", () => openCompareModal(activeRun));

        const retryBtn = make("button", "bp-btn-outline bp-btn-sm", "↻ Thử lại");
        retryBtn.type = "button";
        retryBtn.disabled = state.busy;
        retryBtn.addEventListener("click", () => submitCloneRun({
          sourceUrl: activeRun.sourceUrl,
          sourceTitle: `${activeRun.sourceTitle} (Lượt mới)`,
          sourceThumbUrl: activeRun.sourceThumbUrl,
          sourceDurationS: activeRun.sourceDurationS
        }));

        stBtns.append(subBtn, cmpBtn, retryBtn);
        stHead.append(stCopy, stBtns);

        // Quick Fork Bar ("Làm tiếp từ bản này")
        const forkBar = make("div", "vc-fork-bar");
        forkBar.append(make("span", "", "Làm tiếp từ bản này:"));
        const btnCloneMore = make("button", "bp-pill-btn", `➕ Nhân bản (+${state.cloneCount} biến thể)`);
        btnCloneMore.type = "button";
        btnCloneMore.disabled = state.busy;
        btnCloneMore.addEventListener("click", () => submitCloneRun({
          sourceUrl: activeRun.sourceUrl,
          sourceTitle: `Biến thể S0 · ${activeRun.sourceTitle}`,
          sourceThumbUrl: activeRun.sourceThumbUrl,
          cloneCount: state.cloneCount,
          hookVariants: 0
        }));
        const btnHookMore = make("button", "bp-pill-btn", `✨ Tạo ${state.hookVariants} Hook mới`);
        btnHookMore.type = "button";
        btnHookMore.disabled = state.busy;
        btnHookMore.addEventListener("click", () => submitCloneRun({
          sourceUrl: activeRun.sourceUrl,
          sourceTitle: `${state.hookVariants} Hook Mới · ${activeRun.sourceTitle}`,
          sourceThumbUrl: activeRun.sourceThumbUrl,
          cloneCount: 1,
          hookVariants: state.hookVariants
        }));
        forkBar.append(btnCloneMore, btnHookMore);

        // Connected 8-Node Board with SVG Wires
        const boardWrap = make("div", "vc-board-wrap");
        boardWrap.append(make("div", "vc-board-label", "CANVAS · 8 NODE · NỐI TRỰC QUAN TỪ BẢN GỐC ĐẾN BẢN LÀM LẠI"));

        const board = make("div", "vc-board");
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("class", "vc-wires");
        svg.setAttribute("aria-hidden", "true");
        board.append(svg);

        const nodesByKey = new Map((activeRun.nodes || []).map((n) => [n.key, n]));
        const colDefs = [
          ["source_video", "product_s0"],
          ["analyze", "character"],
          ["keyframes", "video_clips"],
          ["assemble_sub"],
          ["final_clone"]
        ];
        colDefs.forEach((keys, ci) => {
          const col = make("div", `vc-col vc-col-${ci + 1}`);
          keys.forEach((k) => {
            const node = nodesByKey.get(k);
            if (node) col.append(renderNodeCard(node, activeRun));
          });
          board.append(col);
        });
        boardWrap.append(board);

        const foot = make(
          "div",
          "vc-stage-foot",
          `> antigravity-clone-hub · ${activeRun.status} · ${activeRun.progressLabel} · Model: ${activeRun.videoModelId}`
        );

        stage.append(stHead, forkBar, boardWrap, foot);

        // Draw curved SVG Bézier connectors after layout settles
        requestAnimationFrame(() => drawWires(board, svg));
        if (typeof ResizeObserver !== "undefined") {
          const ro = new ResizeObserver(() => drawWires(board, svg));
          ro.observe(board);
          state.resizeObserver = ro;
        }
      }

      workspace.append(side, stage);
      sec.append(workspace);
      container.append(sec);
    }

    fetchRuns();
    return {
      refresh: fetchRuns,
      setVoicePreset(vp) {
        if (vp && vp !== state.voicePreset) {
          state.voicePreset = vp;
          render();
        }
      },
      prefillSource(url, title) {
        state.sourceUrlInput = url || "";
        if (title) state.statusMsg = `Đã nạp từ Radar: ${title}`;
        render();
        container.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };
  }

  window.CHLVideoCloneCanvas = {
    mount: createCloneCanvasController
  };
})();
