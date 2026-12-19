(() => {
  const state = {
    projectId: null,
    loading: false,
    error: null,
    masterPlan: null,
    videoTemplates: [],
    templateRecommendations: [],
    projectMedia: { videos: [], images: [], sources: [] },
    editedVideos: [],
    editRequests: [],
    activeEditedVideoId: null,
    prodFlow: null,
    stage1Versions: [],
    voiceCatalog: [],
    voiceGenderFilter: "all",
    explainerMeta: null,
    explainerStations: [],
    explainerStyles: [],
    explainerRecommended: [],
    explainerTotalMatched: 132,
    explainerStation: "all",
    explainerQuery: "",
    explainerLimit: 24,
    explainerLoading: false,
    selectedExplainerStyleId: null,
    cloneHostEl: null,
    cloneHostProjectId: null,
    cloneCtrl: null,
    flowViewStage: null,
    flowBusy: false,
    flowMsg: "",
    editTargetDurS: 30,
    editBusy: false,
    editStatusMsg: "",
    musePromptKit: null,
    selectedMuseTopic: "all",
    selectedMusePresetSlug: null,
    musePickMsg: "",
    playingRawIds: {},
    assetFilter: "all",
    cloudRuns: [],
    cloudCronAlive: false,
    cloudBudget: null,
    cloudConceptId: "C01",
    cloudBusy: false,
    cloudMsg: "",
    cloudPollTimer: null,
    selectedTplCategory: "all",
    selectedTplId: "tpl-product-demo-3d",
    selectedSku: "all",
    selectedPhaseIdx: 0,
    goldenEntries: [],
    goldenSummary: null,
    goldenPolicy: null,
    goldenFilter: "all",
    goldenBusy: false,
    goldenStatusMsg: "",
    importOpen: false,
    busyAction: false,
    statusMsg: ""
  };

  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = String(text);
    return el;
  };
  const vnd = (n) => {
    const num = Number(n);
    if (!Number.isFinite(num)) return "—";
    if (Math.abs(num) >= 1_000_000) return `${(num / 1_000_000).toFixed(2).replace(/\.00$/, "")}M đ`;
    return `${Math.round(num).toLocaleString("vi-VN")} đ`;
  };
  const vndFull = (n) => (Number.isFinite(Number(n)) ? `${Math.round(Number(n)).toLocaleString("vi-VN")}đ` : "—");
  const getMount = () => document.querySelector("[data-sv-live-brand-mount]");

  async function fetchPlan(projectId) {
    if (!projectId) return;
    state.projectId = projectId;
    state.loading = true;
    state.error = null;
    render();
    try {
      const [res, goldRes, cloudRes, editedRes, flowRes, expRes] = await Promise.all([
        fetch(`/api/brand-plan?projectId=${encodeURIComponent(projectId)}`, {
          credentials: "same-origin",
          headers: { Accept: "application/json" }
        }),
        fetch(`/api/golden-prompts?projectId=${encodeURIComponent(projectId)}`, {
          credentials: "same-origin",
          headers: { Accept: "application/json" }
        }).catch(() => null),
        fetch(`/api/cloud-pipeline/status?projectId=${encodeURIComponent(projectId)}`, {
          credentials: "same-origin",
          headers: { Accept: "application/json" }
        }).catch(() => null),
        fetch(`/api/edited-videos?projectId=${encodeURIComponent(projectId)}`, {
          credentials: "same-origin",
          headers: { Accept: "application/json" }
        }).catch(() => null),
        fetch(`/api/edited-videos/production-flow?projectId=${encodeURIComponent(projectId)}&conceptId=C02`, {
          credentials: "same-origin",
          headers: { Accept: "application/json" }
        }).catch(() => null),
        fetch(`/api/edited-videos/explainer-styles?projectId=${encodeURIComponent(projectId)}&station=all&limit=${state.explainerLimit || 24}`, {
          credentials: "same-origin",
          headers: { Accept: "application/json" }
        }).catch(() => null)
      ]);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || data.error || `HTTP ${res.status}`);
      state.masterPlan = data.masterPlan || null;
      state.videoTemplates = Array.isArray(data.videoTemplates) ? data.videoTemplates : [];
      state.templateRecommendations = Array.isArray(data.templateRecommendations) ? data.templateRecommendations : [];
      state.projectMedia = data.projectMedia || { videos: [], images: [], sources: [] };
      state.editedVideos = Array.isArray(data.editedVideos) ? data.editedVideos : [];
      state.musePromptKit = data.musePromptKit || null;
      try {
        const savedMuse = localStorage.getItem(`chl_muse_pick_${projectId}`);
        state.selectedMusePresetSlug = savedMuse || state.musePromptKit?.autoMatch?.presetSlug || null;
      } catch {
        state.selectedMusePresetSlug = state.musePromptKit?.autoMatch?.presetSlug || null;
      }
      if (editedRes && editedRes.ok) {
        const eData = await editedRes.json().catch(() => ({}));
        if (Array.isArray(eData.videos)) state.editedVideos = eData.videos;
        state.editRequests = Array.isArray(eData.editRequests) ? eData.editRequests : [];
      }
      if (flowRes && flowRes.ok) {
        const fData = await flowRes.json().catch(() => ({}));
        if (fData.flow) state.prodFlow = fData.flow;
        if (Array.isArray(fData.stage1Versions)) state.stage1Versions = fData.stage1Versions;
        if (Array.isArray(fData.voiceCatalog)) state.voiceCatalog = fData.voiceCatalog;
        if (fData.explainerMeta) state.explainerMeta = fData.explainerMeta;
        if (!state.flowViewStage && fData.flow?.currentStage) {
          state.flowViewStage = fData.flow.currentStage;
        }
      }
      if (expRes && expRes.ok) {
        const exData = await expRes.json().catch(() => ({}));
        if (exData.meta) state.explainerMeta = exData.meta;
        if (Array.isArray(exData.stations)) state.explainerStations = exData.stations;
        if (Array.isArray(exData.styles)) state.explainerStyles = exData.styles;
        if (Array.isArray(exData.recommended)) state.explainerRecommended = exData.recommended;
        if (typeof exData.totalMatched === "number") state.explainerTotalMatched = exData.totalMatched;
      }
      if (state.editedVideos.length && !state.editedVideos.some((v) => v.id === state.activeEditedVideoId)) {
        const flowMatch = state.editedVideos.find((v) =>
          (state.prodFlow?.lockedDemoVideoId && v.id === state.prodFlow.lockedDemoVideoId)
          || (state.prodFlow?.selectedTemplateId && v.templateId === state.prodFlow.selectedTemplateId)
        );
        state.activeEditedVideoId = flowMatch ? flowMatch.id : state.editedVideos[0].id;
      }
      if (state.templateRecommendations[0]?.templateId) {
        state.selectedTplId = state.templateRecommendations[0].templateId;
      }
      if (goldRes && goldRes.ok) {
        const gData = await goldRes.json().catch(() => ({}));
        state.goldenEntries = Array.isArray(gData.entries) ? gData.entries : [];
        state.goldenSummary = gData.summary || null;
        state.goldenPolicy = gData.policy || null;
      }
      if (cloudRes && cloudRes.ok) {
        const cData = await cloudRes.json().catch(() => ({}));
        state.cloudRuns = Array.isArray(cData.runs) ? cData.runs : [];
        state.cloudCronAlive = Boolean(cData.cronAlive);
        state.cloudBudget = cData.budget || null;
        scheduleCloudPollIfActive();
      }
    } catch (err) {
      state.error = err.message || "Không tải được Brand Performance Plan.";
    } finally {
      state.loading = false;
      render();
    }
  }

  function scheduleCloudPollIfActive() {
    if (state.cloudPollTimer) { clearTimeout(state.cloudPollTimer); state.cloudPollTimer = null; }
    const active = state.cloudRuns.some((r) => ["queued", "submitting_image", "polling_image", "submitting_video_720p", "polling_video_720p"].includes(r.status));
    if (active && state.projectId) {
      state.cloudPollTimer = setTimeout(() => {
        if (state.projectId) refreshCloudStatusOnly(state.projectId);
      }, 15000);
    }
  }

  async function refreshCloudStatusOnly(projectId) {
    try {
      const r = await fetch(`/api/cloud-pipeline/status?projectId=${encodeURIComponent(projectId)}`, {
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      });
      if (!r.ok) return;
      const cData = await r.json().catch(() => ({}));
      const prevTop = state.cloudRuns[0]?.status;
      state.cloudRuns = Array.isArray(cData.runs) ? cData.runs : [];
      state.cloudCronAlive = Boolean(cData.cronAlive);
      state.cloudBudget = cData.budget || null;
      if (prevTop && prevTop !== "complete" && state.cloudRuns[0]?.status === "complete") {
        fetchPlan(projectId);
        return;
      }
      render();
      scheduleCloudPollIfActive();
    } catch {}
  }

  async function fetchExplainerStyles(station = state.explainerStation, query = state.explainerQuery, limit = state.explainerLimit) {
    state.explainerStation = station || "all";
    state.explainerQuery = query || "";
    state.explainerLimit = Math.max(12, Math.min(132, Number(limit) || 24));
    state.explainerLoading = true;
    render();
    try {
      const qs = new URLSearchParams({
        station: state.explainerStation,
        q: state.explainerQuery,
        limit: String(state.explainerLimit)
      });
      if (state.projectId) qs.set("projectId", state.projectId);
      const r = await fetch(`/api/edited-videos/explainer-styles?${qs.toString()}`, {
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        if (d.meta) state.explainerMeta = d.meta;
        if (Array.isArray(d.stations)) state.explainerStations = d.stations;
        if (Array.isArray(d.recommended)) state.explainerRecommended = d.recommended;
        state.explainerStyles = Array.isArray(d.styles) ? d.styles : [];
        state.explainerTotalMatched = typeof d.totalMatched === "number" ? d.totalMatched : state.explainerStyles.length;
      }
    } catch {} finally {
      state.explainerLoading = false;
      render();
    }
  }

  function composeMusePrompt(p, brandLabel) {
    return [
      `=== PASS E++ PRODUCT TRUTH PRIORITY (Brand: ${brandLabel || "Active Project"}) ===`,
      `Keep 100% authentic S0 geometry, materials, proportions, and official packaging lock. Do NOT copy unrelated demo clothing/characters/locations.`,
      `=== MUSE CINEMATOGRAPHY GRAMMAR (${p.topicSlug}:${p.slug} · ${p.ratio}) ===`,
      `1. PERSPECTIVE & 1X REAL-TIME: All left/right are from viewer's perspective. Real-time 1x speed, use first frame as frame 0.`,
      `2. CAMERA: ${p.cameraGrammar}`,
      `3. LIGHTING: ${p.lightingRealism}`,
      `4. MICRO-BEAT CADENCE: ${p.microBeatCadence}`,
      `NEGATIVE ANTI-PLASTIC: no digital zoom, no whip pans, no speed ramps, no teleporting, no HDR sharpening, no plastic skin, no glossy CGI look, no extra fingers, no flickering, no subtitles, no text watermark.`
    ].join("\n");
  }

  function openStylePreviewModal({ kind, item, brandName, isSelected, onPick }) {
    const prev = document.querySelector("[data-bp-style-modal]");
    if (prev) prev.remove();
    const backdrop = make("div", "bp-style-modal-backdrop");
    backdrop.dataset.bpStyleModal = "1";
    backdrop.addEventListener("click", (e) => { if (e.target === backdrop) backdrop.remove(); });

    const dialog = make("div", "bp-style-modal");
    const head = make("div", "vc-compare-head");
    const hCopy = make("div");
    hCopy.append(
      make(
        "small",
        "bp-edited-kicker",
        kind === "muse"
          ? `🎬 XEM TRỰC QUAN PRESET QUAY THẬT MUSE · TRUNG LẬP SẢN PHẨM (${item.ratio || "9:16"})`
          : `📺 XEM TRỰC QUAN STYLE EXPLAINER 3D/CANVAS · TRUNG LẬP SẢN PHẨM (#${item.order || ""})`
      ),
      make("h4", "vc-compare-title", kind === "muse" ? item.titleVi : item.title)
    );
    const closeBtn = make("button", "vc-close-btn", "✕ Đóng");
    closeBtn.type = "button";
    closeBtn.addEventListener("click", () => backdrop.remove());
    head.append(hCopy, closeBtn);

    const mediaStage = make("div", `bp-style-modal-media${kind === "muse" && item.ratio === "9:16" ? " is-vertical" : ""}`);
    if (item.previewUrl) {
      const im = new Image();
      im.src = item.previewUrl;
      im.alt = kind === "muse" ? item.titleVi : item.title;
      mediaStage.append(im);
    }
    mediaStage.append(make("span", "bp-visual-live-pill", "▶ LOOP ĐỘNG THẬT · KHÔNG GẮN SẢN PHẨM CỐ ĐỊNH"));

    const info = make("div", "bp-style-modal-info");
    if (kind === "muse") {
      info.append(
        make("p", "bp-sub", `🎯 ${item.commercialUseCase || item.visualCueVi || ""}`),
        make("div", "bp-post-tags", "")
      );
      const tagBar = info.lastChild;
      (item.bestForCategories || []).forEach((c) => tagBar.append(make("span", "bp-tag is-mint", c)));
      (item.bestForAngles || []).slice(0, 3).forEach((a) => tagBar.append(make("span", "bp-tag is-sku", `Góc ${a}`)));

      const det = document.createElement("details");
      det.className = "bp-style-tech-details";
      det.append(make("summary", "", "📐 Xem thông số kỹ thuật máy quay / ánh sáng / nhịp cắt (tự động nạp cho Agent)"));
      det.append(
        make("small", "bp-post-meta", `🎥 Camera: ${item.cameraGrammar}`),
        make("small", "bp-post-meta", `💡 Ánh sáng: ${item.lightingRealism}`),
        make("small", "bp-post-meta", `⏱️ Nhịp cắt: ${item.microBeatCadence}`)
      );
      info.append(det);
    } else {
      info.append(
        make("p", "bp-sub", item.tagline || ""),
        make("small", "bp-post-meta", `🎯 Hợp cho: ${(item.bestFor || []).join(" · ")}${item.channel ? ` · Kênh tham chiếu: ${item.channel} (${item.subscribers || ""})` : ""}`)
      );
    }

    const actions = make("div", "bp-stage-actions");
    const pickBtn = make("button", "bp-btn-primary bp-btn-sm", isSelected ? "✅ Đang chọn cho dự án hiện tại" : (kind === "muse" ? "📌 Chọn Preset Quay Này Cho Dự Án" : "🎬 Chọn & Dựng Demo Style Này ($0)"));
    pickBtn.type = "button";
    pickBtn.addEventListener("click", () => {
      if (typeof onPick === "function") onPick();
      backdrop.remove();
    });
    actions.append(pickBtn);

    if (kind === "muse") {
      const copyBtn = make("button", "bp-btn-outline bp-btn-sm", "📋 Chép Prompt Muse + Pass E++");
      copyBtn.type = "button";
      copyBtn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(composeMusePrompt(item, brandName));
          copyBtn.textContent = "✅ Đã chép Prompt!";
        } catch {}
      });
      const ext = make("a", "bp-btn-outline bp-btn-sm", "↗ Trang Muse gốc");
      ext.href = item.urlEn;
      ext.target = "_blank";
      ext.rel = "noopener noreferrer";
      actions.append(copyBtn, ext);
    }

    dialog.append(head, mediaStage, info, actions);
    backdrop.append(dialog);
    document.body.append(backdrop);
  }

  async function updateProductionFlow(payload, okMsg, opts = {}) {
    if (!state.projectId || state.flowBusy) return;
    state.flowBusy = true;
    state.flowMsg = "Đang lưu cấu hình quy trình 3 bước…";
    render();
    try {
      const res = await fetch("/api/edited-videos/production-flow", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          projectId: state.projectId,
          conceptId: payload.conceptId || "C02",
          ...payload
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || data.error || `HTTP ${res.status}`);
      if (data.flow) {
        state.prodFlow = data.flow;
        if (!opts.keepViewStage) {
          state.flowViewStage = data.flow.currentStage;
        }
        if (state.cloneCtrl && data.flow.selectedVoicePreset) {
          state.cloneCtrl.setVoicePreset(data.flow.selectedVoicePreset);
        }
      }
      if (Array.isArray(data.stage1Versions)) state.stage1Versions = data.stage1Versions;
      if (Array.isArray(data.voiceCatalog)) state.voiceCatalog = data.voiceCatalog;
      state.flowMsg = data.message
        ? `✅ ${data.message}`
        : (data.queuedJobId
          ? `✅ ${okMsg || "Đã xếp lệnh dựng chuỗi clip dài"} (Job: ${data.queuedJobId})`
          : `✅ ${okMsg || "Đã cập nhật bước sản xuất thành công!"}`);
    } catch (err) {
      state.flowMsg = `Lỗi quy trình 3 bước: ${err.message}`;
    } finally {
      state.flowBusy = false;
      render();
    }
  }

  async function requestTemplateAutoEdit(tpl, targetDurationS) {
    if (!state.projectId || !tpl || state.editBusy) return;
    state.editBusy = true;
    state.editStatusMsg = `Đang gửi lệnh Auto-Edit clip dài ${targetDurationS}s theo mẫu "${tpl.title}" (${tpl.motionRecipeId})…`;
    render();
    try {
      const res = await fetch("/api/edited-videos/request-edit", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          projectId: state.projectId,
          templateId: tpl.id,
          targetDurationS,
          conceptId: state.cloudConceptId || "C01"
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || data.error || `HTTP ${res.status}`);
      state.editStatusMsg = `✅ ${data.message || `Đã xếp lệnh ${data.requestId}`} (Job: ${data.requestId})`;
      const refRes = await fetch(`/api/edited-videos?projectId=${encodeURIComponent(state.projectId)}`, {
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      }).catch(() => null);
      if (refRes && refRes.ok) {
        const eData = await refRes.json().catch(() => ({}));
        if (Array.isArray(eData.videos)) state.editedVideos = eData.videos;
        if (Array.isArray(eData.editRequests)) state.editRequests = eData.editRequests;
      }
    } catch (err) {
      state.editStatusMsg = `Lỗi xếp lệnh Auto-Edit: ${err.message}`;
    } finally {
      state.editBusy = false;
      render();
    }
  }

  async function startCloudFullProcess(conceptId) {
    if (!state.projectId || state.cloudBusy) return;
    state.cloudBusy = true;
    state.cloudMsg = `Đang khởi chạy Cloud Full-Process cho ${conceptId} (GPT Image 2.5 1K → Omni Flash 1.2 720p → Golden Prompt)…`;
    render();
    try {
      const res = await fetch("/api/cloud-pipeline/start", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          projectId: state.projectId,
          conceptId,
          imageProvider: "apimart",
          imageModelId: "gpt-image-2.5-flare",
          imageResolution: "1k",
          videoProvider: "apimart",
          videoModelId: "gemini-omni-1.2-flash",
          videoResolution: "720p",
          videoDurationS: 15,
          explicitConfirmation: true
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || data.error || `HTTP ${res.status}`);
      state.cloudMsg = `✅ Đã đẩy phiên ${data.run?.id} lên Cloudflare Cloud! Anh có thể tắt máy/đóng trình duyệt — Cloudflare Cron tự chạy tiếp mỗi 1 phút và lưu kết quả + Golden Prompt.`;
      await refreshCloudStatusOnly(state.projectId);
    } catch (err) {
      state.cloudMsg = `Không khởi chạy được Cloud Process: ${err.message}`;
    } finally {
      state.cloudBusy = false;
      render();
    }
  }

  async function runGoldenBackfill() {
    if (!state.projectId || state.goldenBusy) return;
    state.goldenBusy = true;
    state.goldenStatusMsg = "Đang quét các job đã hoàn tất trong D1 để back-fill Mega JSON + Negative JSON ($0)…";
    render();
    try {
      const res = await fetch("/api/golden-prompts/backfill", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ projectId: state.projectId })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || data.error || `HTTP ${res.status}`);
      state.goldenEntries = Array.isArray(data.entries) ? data.entries : state.goldenEntries;
      state.goldenSummary = data.summary || state.goldenSummary;
      state.goldenPolicy = data.policy || state.goldenPolicy;
      state.goldenStatusMsg = `✅ Back-fill xong: quét ${data.scannedCompletedJobs || 0} job hoàn tất · thêm mới ${data.insertedCount || 0} · đã có sẵn ${data.skippedExistingCount || 0} Golden Prompt.`;
    } catch (err) {
      state.goldenStatusMsg = `Lỗi Back-fill: ${err.message}`;
    } finally {
      state.goldenBusy = false;
      render();
    }
  }

  async function submitHandoffJson(rawText) {
    if (!state.projectId) return;
    let parsed;
    try { parsed = JSON.parse(rawText); } catch {
      state.statusMsg = "JSON không hợp lệ — vui lòng kiểm tra lại file R&D handoff.";
      render();
      return;
    }
    state.busyAction = true;
    state.statusMsg = "Đang tính toán Unit Economics, MER 4 pha & Compliance TT 06/2011…";
    render();
    try {
      const res = await fetch("/api/brand-plan/handoff", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ projectId: state.projectId, handoff: parsed })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || data.error || `HTTP ${res.status}`);
      state.masterPlan = data.masterPlan || state.masterPlan;
      state.importOpen = false;
      state.statusMsg = `Đã nạp SKU ${data.skuCode} thành công & cập nhật Master Plan!`;
    } catch (err) {
      state.statusMsg = `Lỗi nhập R&D JSON: ${err.message}`;
    } finally {
      state.busyAction = false;
      render();
    }
  }

  async function submitApproval(status) {
    if (!state.projectId) return;
    state.busyAction = true;
    state.statusMsg = status === "approved" ? "Đang lưu phê duyệt Marketing Staff…" : "Đang cập nhật trạng thái…";
    render();
    try {
      const res = await fetch("/api/brand-plan/approve", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          projectId: state.projectId,
          status,
          approvedBy: "marketing_staff",
          note: status === "approved" ? "Marketing Staff đã duyệt Master Brand Plan & mở khóa sản xuất Media Assets." : "Yêu cầu chỉnh sửa trước khi chạy Media."
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || data.error || `HTTP ${res.status}`);
      state.masterPlan = data.masterPlan || state.masterPlan;
      state.statusMsg = status === "approved"
        ? "✅ Đã duyệt Master Brand Plan — sẵn sàng bấm sản xuất Media Assets!"
        : "Đã chuyển trạng thái yêu cầu chỉnh sửa.";
    } catch (err) {
      state.statusMsg = `Lỗi cập nhật duyệt: ${err.message}`;
    } finally {
      state.busyAction = false;
      render();
    }
  }

  function render() {
    const mount = getMount();
    if (!mount) return;
    mount.replaceChildren();

    const wrap = make("div", "bp-root");
    if (state.loading && !state.masterPlan) {
      wrap.append(make("p", "bp-empty", "Đang tải Master Brand Performance & Multi-SKU Plan…"));
      mount.append(wrap);
      return;
    }
    if (state.error) {
      wrap.append(make("p", "bp-alert is-critical", state.error));
      mount.append(wrap);
      return;
    }

    const mp = state.masterPlan;
    if (!mp) {
      wrap.append(make("p", "bp-empty", "Chọn dự án để xem Master Brand Performance & Multi-SKU Plan."));
      mount.append(wrap);
      return;
    }

    // 1. Top Hero + Human-in-the-Loop Staff Approval Bar
    const approved = mp.overallApprovalStatus === "approved_for_production";
    const hero = make("section", "bp-hero");
    const heroLeft = make("div", "bp-hero-info");
    const badgeRow = make("div", "bp-badge-row");
    badgeRow.append(
      make("span", "bp-chip is-lime", `Brand: ${mp.brandName} · ${mp.shopUsername}`),
      make("span", "bp-chip", `${mp.skuCount} SKU trong Brand`),
      make("span", "bp-chip", `${mp.totalConcepts} Concept Demo`),
      make("span", `bp-chip ${mp.complianceSummary?.pass ? "is-mint" : "is-coral"}`,
        mp.complianceSummary?.pass
          ? `✅ ${mp.complianceSummary.regulation} · 0 vi phạm`
          : `⛔ ${mp.complianceSummary.violationCount} lỗi compliance`),
      make("span", `bp-chip ${approved ? "is-mint" : "is-amber"}`,
        approved ? "✅ Đã duyệt · Sẵn sàng Production Media" : "⏳ Chờ Marketing Staff duyệt Plan")
    );
    heroLeft.append(
      badgeRow,
      make("h2", "bp-title", `Master Brand Performance & Multi-SKU Social Plan — ${mp.brandName}`),
      make("p", "bp-sub", "Tự động hợp nhất kế hoạch R&D (HF-SKU-DETAIL-V9.0), ngưỡng tài chính cứng, ngân sách MER 4 pha, khóa pháp lý TT 06/2011 và lịch nội dung đa sản phẩm. Nhân sự Marketing chỉ cần kiểm tra → Duyệt Plan → Bấm sản xuất Media Assets.")
    );

    const heroActions = make("div", "bp-hero-actions");
    const btnImport = make("button", "bp-btn-outline", state.importOpen ? "✕ Đóng nhập R&D JSON" : "+ Nhập R&D Handoff JSON");
    btnImport.type = "button";
    btnImport.addEventListener("click", () => { state.importOpen = !state.importOpen; render(); });

    const btnApprove = make("button", `bp-btn-primary${approved ? " is-approved" : ""}`,
      approved ? "✅ Đã duyệt Plan · Mở Studio Sản Xuất →" : "✅ Duyệt Plan & Mở Sản Xuất Media");
    btnApprove.type = "button";
    btnApprove.disabled = state.busyAction;
    btnApprove.addEventListener("click", () => {
      if (approved) {
        document.querySelector('[data-sv-live-studio-tab="concept"]')?.click();
      } else {
        submitApproval("approved");
      }
    });
    const btnCloneJump = make("button", "bp-btn-outline", "🧬 Clone Video 8-Node ↓");
    btnCloneJump.type = "button";
    btnCloneJump.addEventListener("click", () => {
      document.querySelector("[data-vc-clone-studio]")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    const btnExplainerJump = make("button", "bp-btn-outline", "📺 132 Style YouTube ↓");
    btnExplainerJump.type = "button";
    btnExplainerJump.addEventListener("click", () => {
      document.querySelector("[data-bp-explainer-section]")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    const btnMuse = make("button", "bp-btn-outline", "✨ 126 Prompt Muse ↓");
    btnMuse.type = "button";
    btnMuse.addEventListener("click", () => {
      document.querySelector(".bp-muse-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    heroActions.append(btnCloneJump, btnExplainerJump, btnMuse, btnImport, btnApprove);
    hero.append(heroLeft, heroActions);
    wrap.append(hero);

    // 1.2. PROMOTED TO TOP: Master Auto-Edited Long-Form Deliverables (2 Cuts Ready) + 12 TikReel Video Templates Gallery
    const allVideos = Array.isArray(state.projectMedia?.videos) ? state.projectMedia.videos : [];
    const allImages = Array.isArray(state.projectMedia?.images) ? state.projectMedia.images : [];
    const allSources = Array.isArray(state.projectMedia?.sources) ? state.projectMedia.sources : [];
    const visualPool = [
      ...allImages.map((im) => im.url),
      ...allSources.map((s) => s.dataUrl)
    ].filter(Boolean);
    const posterForConcept = (cid, fallbackIdx = 0) => {
      const exact = allImages.find((im) => im.conceptId === cid);
      return exact?.url || visualPool[fallbackIdx % Math.max(1, visualPool.length)] || "";
    };

    if (state.videoTemplates.length) {
      const tplSec = make("section", "bp-section bp-tpl-section");
      const tplHead = make("div", "bp-cal-head");
      const headCopy = make("div");
      const cdApprovedCount = (Array.isArray(state.editedVideos) ? state.editedVideos : []).filter((v) => v.cdStatus === "cd_approved").length;
      headCopy.append(
        make("h3", "bp-sec-title", `🎬 Thành Phẩm Video Hoàn Chỉnh (${cdApprovedCount} bản ✅ CD Duyệt / ${state.editedVideos.length} bản) & ${state.videoTemplates.length} Mẫu Dựng TikReel`),
        make("p", "bp-sub", "Mọi clip thành phẩm theo từng concept đều qua cổng kiểm định mù của Creative Director (creative-taste-engine 50đ · 0 Lỗi-Tử) & Kongming Product Truth S0 trước khi gắn nhãn ✅ CD Duyệt. Bấm phát trực tiếp bên dưới hoặc chọn mẫu TikReel để dựng thêm ($0 API).")
      );
      const cats = ["all", ...new Set(state.videoTemplates.map((t) => t.category))];
      const catRow = make("div", "bp-filter-pills");
      cats.forEach((cat) => {
        const b = make("button", `bp-pill-btn${state.selectedTplCategory === cat ? " is-active" : ""}`, cat === "all" ? `Tất cả (${state.videoTemplates.length})` : cat);
        b.type = "button";
        b.addEventListener("click", () => { state.selectedTplCategory = cat; render(); });
        catRow.append(b);
      });
      tplHead.append(headCopy, catRow);
      tplSec.append(tplHead);

      const editedList = Array.isArray(state.editedVideos) ? state.editedVideos : [];
      const editedByTpl = new Map();
      editedList.forEach((ev) => {
        if (!editedByTpl.has(ev.templateId)) editedByTpl.set(ev.templateId, ev);
      });
      const heroVideo = allVideos[0] || null;
      const topRec = state.templateRecommendations[0] || null;

      // 3-Stage Staged Video Production Workflow (Stage 1: 4 Template Versions + VieNeu-TTS 48kHz -> Stage 2: 15-17s Demo Lock -> Stage 3: 30s/45s/60s Chain)
      if (state.prodFlow || state.stage1Versions.length) {
        const flow = state.prodFlow || {
          currentStage: "stage1_template_pick",
          selectedTemplateId: "tpl-split-compare",
          selectedVoicePreset: "Ngọc Huyền",
          lockedDemoVideoId: null,
          targetChainDurationS: 30,
          chainPlan: null
        };
        const viewStage = state.flowViewStage || flow.currentStage || "stage1_template_pick";
        const isLocked17 = Boolean(flow.lockedDemoVideoId);

        const stageBox = make("div", "bp-stage-flow");
        stageBox.dataset.bpStageFlow = "1";

        const stageHead = make("div", "bp-stage-head");
        const stageHeadCopy = make("div");
        stageHeadCopy.append(
          make("small", "bp-edited-kicker", "🎬 QUY TRÌNH DỰNG CHUẨN 3 BƯỚC · VIENEU-TTS 48KHZ TVC ($0 API)"),
          make("h4", "bp-stage-title", "Bước 1: Tham khảo 4 Bản Mẫu & Giọng TVC → Bước 2: Chốt Demo 17s → Bước 3: Mở Chuỗi 30s / 45s / 60s")
        );
        stageHead.append(stageHeadCopy);

        const stepper = make("div", "bp-stage-stepper");
        [
          { key: "stage1_template_pick", num: "1", lbl: "Chọn 1/4 Mẫu & Giọng VieNeu", done: Boolean(flow.selectedTemplateId) && flow.currentStage !== "stage1_template_pick" },
          { key: "stage2_demo_17s", num: "2", lbl: "Duyệt & Chốt Demo 15–17s", done: isLocked17 },
          { key: "stage3_chain_expand", num: "3", lbl: isLocked17 ? `Chuỗi ${flow.targetChainDurationS}s (${Math.round(flow.targetChainDurationS / 15)}×15s)` : "🔒 Chuỗi 30s / 45s / 60s", done: false }
        ].forEach((st) => {
          const btn = make("button", `bp-stage-tab${viewStage === st.key ? " is-active" : ""}${st.done ? " is-done" : ""}`, `${st.done ? "✅ " : `${st.num}. `}${st.lbl}`);
          btn.type = "button";
          btn.addEventListener("click", () => {
            state.flowViewStage = st.key;
            render();
          });
          stepper.append(btn);
        });
        stageBox.append(stageHead, stepper);

        // STAGE 1 PANEL: 7 Real VieNeu-TTS Voice Auditions (4 Nữ + 3 Nam) + 4 Template Preview Versions + Clear Next-Step Action Banner
        const activeDemoRef = editedList.find((v) => v.id === state.activeEditedVideoId) || editedList[0] || null;
        const activeDemoVoice = activeDemoRef?.qaSummary?.voicePreset || "Ngọc Huyền";
        const voiceMismatch = Boolean(activeDemoRef && flow.selectedVoicePreset && flow.selectedVoicePreset !== activeDemoVoice);
        const pickedVerObj = (state.stage1Versions || []).find((v) => v.templateId === flow.selectedTemplateId) || null;
        const readyForPickedVer = editedByTpl.get(flow.selectedTemplateId) || null;

        const buildVoiceSyncBanner = () => {
          const bar = make("div", `bp-voice-sync-bar${voiceMismatch || !readyForPickedVer ? " is-action" : " is-synced"}`);
          const copy = make("div", "bp-voice-sync-copy");
          const actions = make("div", "bp-stage-actions");
          if (voiceMismatch) {
            copy.append(
              make("strong", "", `⚠️ Chọn giọng xong → Bấm nút bên phải để thay vào video! (MP4 hiện dùng giọng "${activeDemoVoice}", anh đang chọn "${flow.selectedVoicePreset}")`),
              make("p", "bp-sub", `Bấm chọn giọng ở trên chỉ lưu lựa chọn cấu hình — file MP4 đã dựng không tự đổi giọng cũ. Bấm "🎙️ Áp Giọng ${flow.selectedVoicePreset}" để Antigravity giữ nguyên 100% khung hình 3D và lồng lại giọng ${flow.selectedVoicePreset} 48kHz trong ~30s ($0 API).`)
            );
            const revoiceBtn = make("button", "bp-btn-primary bp-btn-sm", `🎙️ Áp Giọng ${flow.selectedVoicePreset} Vào Demo 17s (~30s · $0)`);
            revoiceBtn.type = "button";
            revoiceBtn.disabled = state.flowBusy;
            revoiceBtn.addEventListener("click", () => updateProductionFlow({
              action: "revoice_demo",
              conceptId: activeDemoRef?.conceptId || "C02",
              demoVideoId: activeDemoRef?.id || null,
              templateId: flow.selectedTemplateId || "tpl-split-compare",
              voicePreset: flow.selectedVoicePreset
            }, `Đã xếp lệnh lồng lại Demo sang giọng ${flow.selectedVoicePreset} ($0 API)`, { keepViewStage: true }));
            actions.append(revoiceBtn);
          } else {
            copy.append(
              make("strong", "", `✅ Demo 17s bên dưới ĐANG PHÁT ĐÚNG giọng ${activeDemoVoice} (VieNeu-TTS 48kHz · -14.0 LUFS)`),
              make("p", "bp-sub", readyForPickedVer
                ? `Giọng và bản Demo đã khớp! Anh kéo xuống nghe thử video, ưng rồi bấm "Chốt Demo 17s" ở Bước 2 để mở chuỗi 30s / 45s / 60s.`
                : `Anh đang chọn ${pickedVerObj?.versionCode || "Ver mới"} (${pickedVerObj?.title || flow.selectedTemplateId}) — chưa có Demo MP4 riêng cho mẫu này. Bấm nút bên phải để xếp lệnh dựng Demo 15–17s mới!`)
            );
          }
          if (!readyForPickedVer && pickedVerObj) {
            const buildVerBtn = make("button", "bp-btn-primary bp-btn-sm", `🎬 Dựng Demo ${pickedVerObj.demoTargetS}s Theo ${pickedVerObj.versionCode} + Giọng ${flow.selectedVoicePreset} ($0)`);
            buildVerBtn.type = "button";
            buildVerBtn.disabled = state.flowBusy;
            buildVerBtn.addEventListener("click", () => updateProductionFlow({
              action: "build_demo",
              conceptId: "C02",
              templateId: pickedVerObj.templateId,
              voicePreset: flow.selectedVoicePreset
            }, `Đã xếp lệnh dựng Demo ${pickedVerObj.demoTargetS}s theo ${pickedVerObj.versionCode} + giọng ${flow.selectedVoicePreset}`, { keepViewStage: true }));
            actions.append(buildVerBtn);
          }
          if (viewStage === "stage1_template_pick") {
            const goS2 = make("button", "bp-btn-outline bp-btn-sm", "▶ Sang Bước 2: Nghe & Chốt Demo 17s →");
            goS2.type = "button";
            goS2.addEventListener("click", () => {
              state.flowViewStage = "stage2_demo_17s";
              render();
              document.querySelector("[data-bp-edited-showcase]")?.scrollIntoView({ behavior: "smooth", block: "start" });
            });
            actions.append(goS2);
          }
          bar.append(copy, actions);
          return bar;
        };

        if (viewStage === "stage1_template_pick") {
          const allVoices = state.voiceCatalog || [];
          const femaleCount = allVoices.filter((v) => v.gender === "female").length;
          const maleCount = allVoices.filter((v) => v.gender === "male").length;
          const vWrap = make("div", "bp-voice-audition-box");
          const vHeadBar = make("div", "bp-cal-head");
          const vHeadCopy = make("div");
          vHeadCopy.append(
            make("strong", "bp-voice-head", `🎙️ Giọng đọc TVC tự nhiên — VieNeu-TTS v3 Turbo (${allVoices.length} giọng: ${femaleCount} Nữ + ${maleCount} Nam · 48 kHz · $0 API · Đang chọn: ${flow.selectedVoicePreset})`),
            make("p", "bp-sub", "Bước 1A: Bấm ▶ nghe thử trực tiếp giọng Nữ / Nam TVC Việt bản địa rồi bấm Chọn. Bước 1B: Bấm nút Áp Giọng / Dựng Demo ngay bên dưới để xuất MP4 mới!")
          );
          const gPills = make("div", "bp-filter-pills");
          [
            ["all", `Tất cả (${allVoices.length})`],
            ["female", `👩 Giọng Nữ (${femaleCount})`],
            ["male", `👨 Giọng Nam TVC (${maleCount})`]
          ].forEach(([gk, gl]) => {
            const gb = make("button", `bp-pill-btn${state.voiceGenderFilter === gk ? " is-active" : ""}`, gl);
            gb.type = "button";
            gb.addEventListener("click", () => { state.voiceGenderFilter = gk; render(); });
            gPills.append(gb);
          });
          vHeadBar.append(vHeadCopy, gPills);
          vWrap.append(vHeadBar);

          const shownVoices = allVoices.filter((vc) => state.voiceGenderFilter === "all" || vc.gender === state.voiceGenderFilter);
          const vGrid = make("div", "bp-voice-grid");
          shownVoices.forEach((vc) => {
            const isSel = flow.selectedVoicePreset === vc.presetName;
            const vcCard = make("div", `bp-voice-card${isSel ? " is-selected" : ""}`);
            const vcTop = make("div", "bp-voice-top");
            const genderIcon = vc.gender === "male" ? "👨 " : "👩 ";
            vcTop.append(
              make("strong", "", `${genderIcon}${vc.label}`),
              make("span", `bp-tag ${isSel ? "is-mint" : "is-id"}`, isSel ? "✅ Đang chọn" : vc.region)
            );
            const aud = document.createElement("audio");
            aud.className = "bp-voice-audio";
            aud.controls = true;
            aud.preload = "none";
            aud.src = vc.sampleUrl;
            const pickVBtn = make("button", isSel ? "bp-btn-primary bp-btn-sm" : "bp-btn-outline bp-btn-sm", isSel ? `✅ Đang chọn giọng ${vc.presetName}` : `Chọn giọng ${vc.presetName}`);
            pickVBtn.type = "button";
            pickVBtn.disabled = state.flowBusy || isSel;
            pickVBtn.addEventListener("click", () => updateProductionFlow({
              action: "select_template",
              templateId: flow.selectedTemplateId || "tpl-split-compare",
              voicePreset: vc.presetName
            }, `Đã chọn giọng TVC VieNeu-TTS: ${vc.presetName} (48 kHz) — bấm nút "Áp Giọng" ngay bên dưới để thay giọng vào video!`, { keepViewStage: true }));
            vcCard.append(vcTop, make("small", "bp-voice-tone", vc.tone), aud, pickVBtn);
            vGrid.append(vcCard);
          });
          vWrap.append(vGrid, buildVoiceSyncBanner());

          const verGrid = make("div", "bp-stage1-grid");
          (state.stage1Versions || []).forEach((ver, idx) => {
            const isPicked = flow.selectedTemplateId === ver.templateId;
            const readyVer = editedByTpl.get(ver.templateId) || null;
            const vCard = make("article", `bp-ver-card${isPicked ? " is-selected" : ""}`);
            const vHead = make("div", "bp-ver-head");
            vHead.append(
              make("span", "bp-chip is-lime", `${ver.versionCode} · ${ver.motionRecipeId}`),
              readyVer ? make("span", "bp-chip is-mint", `✅ Có Demo ${Math.round(readyVer.durationS)}s`) : make("span", "bp-chip", `Chưa dựng · ${ver.demoTargetS}s`)
            );
            const posterSrc = readyVer
              ? posterForConcept(readyVer.conceptId || "C02", idx)
              : (visualPool[idx % Math.max(1, visualPool.length)] || "");
            const vThumb = make("div", "bp-ver-thumb");
            if (posterSrc) {
              const im = new Image();
              im.src = posterSrc;
              im.alt = ver.title;
              im.loading = "lazy";
              vThumb.append(im);
            }
            const pickBtn = make(
              "button",
              isPicked ? "bp-btn-primary bp-btn-sm" : "bp-btn-outline bp-btn-sm",
              readyVer
                ? (isPicked ? "✅ Đang chọn Ver này → Xem Demo" : `Chọn ${ver.versionCode} → Xem Demo ${Math.round(readyVer.durationS)}s`)
                : (isPicked ? `🎬 Dựng Demo ${ver.demoTargetS}s (${ver.versionCode} · $0)` : `Chọn ${ver.versionCode} → Dựng Demo ${ver.demoTargetS}s`)
            );
            pickBtn.type = "button";
            pickBtn.disabled = state.flowBusy;
            pickBtn.addEventListener("click", () => {
              state.selectedTplId = ver.templateId;
              if (readyVer) {
                state.activeEditedVideoId = readyVer.id;
                updateProductionFlow({
                  action: "select_template",
                  templateId: ver.templateId,
                  voicePreset: flow.selectedVoicePreset || "Thục Đoan"
                }, `Đã chọn ${ver.versionCode} (${ver.title}) + Giọng ${flow.selectedVoicePreset} → chuyển sang Bước 2 duyệt Demo!`);
              } else {
                updateProductionFlow({
                  action: "build_demo",
                  templateId: ver.templateId,
                  voicePreset: flow.selectedVoicePreset || "Thục Đoan"
                }, `Đã xếp lệnh dựng Demo ${ver.demoTargetS}s cho ${ver.versionCode} + Giọng ${flow.selectedVoicePreset}!`, { keepViewStage: true });
              }
            });
            vCard.append(
              vHead,
              vThumb,
              make("strong", "bp-ver-title", ver.title),
              make("p", "bp-ver-copy", ver.visualHook),
              make("small", "bp-post-meta", `🎯 ${ver.bestFor} · ${ver.rhythm}`),
              pickBtn
            );
            verGrid.append(vCard);
          });
          stageBox.append(vWrap, verGrid);
        }

        // STAGE 2 SUMMARY BANNER (points right down to the CD-Approved 15-17s Player + shows live voice sync!)
        if (viewStage === "stage2_demo_17s") {
          const activeDemo = editedList.find((v) => v.id === state.activeEditedVideoId) || editedList[0] || null;
          const s2Bar = make("div", "bp-stage2-bar");
          const s2Info = make("div");
          s2Info.append(
            make("strong", "", `Bước 2 · Xem & Chốt Demo Ngắn 15–17s (Giọng đang phát: ${activeDemoVoice} · Giọng đang chọn: ${flow.selectedVoicePreset})`),
            make("p", "bp-sub", activeDemo
              ? `Đang xem ${activeDemo.conceptId} (${Number(activeDemo.durationS).toFixed(1)}s · CD ${activeDemo.cdScore ?? 0}/50). Sau khi anh nghe giọng TVC & duyệt hình bên dưới, bấm "Chốt Demo 17s" để mở khóa nhân chuỗi 30s / 45s / 60s.`
              : "Chọn 1 bản mẫu ở Bước 1 để dựng Demo 15–17s qua cổng Creative Director.")
          );
          const s2Btns = make("div", "bp-stage-actions");
          const backBtn = make("button", "bp-btn-outline bp-btn-sm", "↩ Đổi Mẫu / Nghe 7 Giọng Nữ & Nam (Bước 1)");
          backBtn.type = "button";
          backBtn.addEventListener("click", () => { state.flowViewStage = "stage1_template_pick"; render(); });
          s2Btns.append(backBtn);
          if (activeDemo && activeDemo.cdStatus === "cd_approved") {
            const lockBtn = make(
              "button",
              "bp-btn-primary bp-btn-sm",
              isLocked17 && flow.lockedDemoVideoId === activeDemo.id
                ? "✅ Đã chốt Demo này → Mở Bước 3 (Chuỗi 30–60s)"
                : `✅ Chốt Demo ${Math.round(activeDemo.durationS)}s này → Mở Chuỗi 30s / 45s / 60s`
            );
            lockBtn.type = "button";
            lockBtn.disabled = state.flowBusy;
            lockBtn.addEventListener("click", () => updateProductionFlow({
              action: "lock_demo_17s",
              conceptId: activeDemo.conceptId || "C02",
              demoVideoId: activeDemo.id,
              voicePreset: flow.selectedVoicePreset || "Thục Đoan",
              targetChainDurationS: flow.targetChainDurationS || 30
            }, `Đã chốt Demo ${activeDemo.conceptId} (${Math.round(activeDemo.durationS)}s) — mở khóa chuỗi 30s / 45s / 60s!`));
            s2Btns.append(lockBtn);
          }
          s2Bar.append(s2Info, s2Btns);
          stageBox.append(s2Bar, buildVoiceSyncBanner());
        }

        // STAGE 3 PANEL: Locked 17s Demo -> Synchronized 30s / 45s / 60s Multi-Clip Chain Expansion + Next Step (Clone Winning Angle)
        if (viewStage === "stage3_chain_expand") {
          const s3Box = make("div", "bp-stage3-box");
          if (!isLocked17) {
            const lockNotice = make("div", "bp-stage-lock-notice");
            lockNotice.append(
              make("strong", "", "🔒 Bước 3 đang khóa — Cần duyệt & chốt Demo 15–17s ở Bước 2 trước"),
              make("p", "bp-sub", "Quy tắc chống lãng phí render: chỉ nhân rộng thành chuỗi 30s / 45s / 60s sau khi anh đã nghe giọng VieNeu-TTS và chốt 1 bản Demo 15–17s đạt cổng CD (≥40/50).")
            );
            const goS2Btn = make("button", "bp-btn-primary bp-btn-sm", "↩ Quay lại Bước 2 để Chốt Demo 17s");
            goS2Btn.type = "button";
            goS2Btn.addEventListener("click", () => { state.flowViewStage = "stage2_demo_17s"; render(); });
            lockNotice.append(goS2Btn);
            s3Box.append(lockNotice);
          } else {
            const cPlan = flow.chainPlan || {};
            const durRow = make("div", "bp-stage-actions");
            [30, 45, 60].forEach((d) => {
              const b = make("button", `bp-pill-btn${flow.targetChainDurationS === d ? " is-active" : ""}`, `🎬 Chuỗi ${d}s (${Math.round(d / 15)}×15s)`);
              b.type = "button";
              b.disabled = state.flowBusy;
              b.addEventListener("click", () => updateProductionFlow({
                action: "plan_chain",
                targetChainDurationS: d,
                voicePreset: flow.selectedVoicePreset || "Ngọc Huyền",
                queueJob: false
              }, `Đã cập nhật kịch bản chuỗi đồng bộ ${d}s (${Math.round(d / 15)}×15s)!`));
              durRow.append(b);
            });
            const queueBtn = make("button", "bp-btn-primary bp-btn-sm", `🚀 Xếp Lệnh Dựng Chuỗi ${flow.targetChainDurationS}s (VieNeu-TTS · $0 API)`);
            queueBtn.type = "button";
            queueBtn.disabled = state.flowBusy;
            queueBtn.addEventListener("click", () => updateProductionFlow({
              action: "plan_chain",
              targetChainDurationS: flow.targetChainDurationS || 30,
              voicePreset: flow.selectedVoicePreset || "Ngọc Huyền",
              queueJob: true
            }, `Đã xếp lệnh dựng chuỗi ${flow.targetChainDurationS}s đồng bộ theo Demo ${flow.lockedDemoVideoId}`));
            durRow.append(queueBtn);

            s3Box.append(
              make("strong", "", `✅ Đã khóa Demo ${flow.lockedDemoVideoId} · Giọng VieNeu-TTS (${flow.selectedVoicePreset}) · Mẫu ${cPlan.motionRecipeId || "PM-096"}`),
              make("p", "bp-sub", cPlan.continuityRule || "Khóa đồng bộ 100% Product Fidelity S0 + Giọng VieNeu-TTS + Ánh sáng giữa các clip 15s."),
              durRow
            );

            if (Array.isArray(cPlan.clips) && cPlan.clips.length) {
              const clGrid = make("div", "bp-chain-clips");
              cPlan.clips.forEach((cl) => {
                const row = make("div", "bp-edited-scene-row");
                row.append(
                  make("span", "bp-tag is-id", cl.range),
                  make("strong", "", cl.role),
                  make("span", "bp-edited-scene-desc", `${cl.continuityAnchor} · ${cl.audioNotes}`)
                );
                clGrid.append(row);
              });
              s3Box.append(clGrid);
            }

            const nextBar = make("div", "bp-next-radar-bar");
            nextBar.append(
              make("span", "bp-chip is-lime", "🎯 BƯỚC TIẾP THEO SAU KHI ỔN"),
              make("span", "", "Clone 1 Winning Angle từ Radar Angle VN (bóc tách từng frame → nạp 4 bản mẫu Bước 1 → chốt Demo 17s → chuỗi 30–60s).")
            );
            s3Box.append(nextBar);
          }
          stageBox.append(s3Box);
        }

        if (state.flowMsg) {
          stageBox.append(make("p", "bp-status", state.flowMsg));
        }
        tplSec.append(stageBox);
      }

      // Master Auto-Edited Deliverable Showcase (ONLY 1 active <video> player — zero connection storm!)
      if (editedList.length) {
        const activeEdited = editedList.find((v) => v.id === state.activeEditedVideoId) || editedList[0];
        const showcase = make("div", "bp-edited-showcase");
        showcase.dataset.bpEditedShowcase = "1";

        const playerCol = make("div", "bp-edited-player-col");
        const vEl = document.createElement("video");
        vEl.className = "bp-edited-main-video";
        vEl.src = activeEdited.streamUrl;
        const pImg = posterForConcept(activeEdited.conceptId || "C01", 0);
        if (pImg) vEl.poster = pImg;
        vEl.controls = true;
        vEl.playsInline = true;
        vEl.preload = "metadata";
        const playerFoot = make("div", "bp-edited-player-foot");
        const dlLink = make("a", "bp-btn-primary bp-btn-sm", `⬇️ Tải MP4 thành phẩm (${activeEdited.sizeMb} MB)`);
        dlLink.href = activeEdited.downloadUrl;
        dlLink.download = `${activeEdited.templateId}-${activeEdited.id}.mp4`;
        const openLink = make("a", "bp-btn-outline bp-btn-sm", "↗ Mở tab mới");
        openLink.href = activeEdited.streamUrl;
        openLink.target = "_blank";
        openLink.rel = "noopener";
        playerFoot.append(dlLink, openLink);
        playerCol.append(vEl, playerFoot);

        const infoCol = make("div", "bp-edited-info-col");
        const switchRow = make("div", "bp-edited-switcher");
        editedList.forEach((ev, i) => {
          const isAct = ev.id === activeEdited.id;
          const cdPrefix = ev.cdStatus === "cd_approved"
            ? `✅ CD ${ev.cdScore ?? 0}/50 · `
            : (ev.cdStatus === "cd_killed" || ev.cdStatus === "cd_fix_required" ? "⚠️ CD Sửa · " : "⏳ Chờ CD · ");
          const conceptTag = ev.conceptId ? `${ev.conceptId} · ` : "";
          const label = `${cdPrefix}${conceptTag}${ev.templateTitle} (${Math.round(ev.durationS)}s)`;
          const swBtn = make("button", `bp-pill-btn${isAct ? " is-active" : ""}`, label);
          swBtn.type = "button";
          swBtn.addEventListener("click", () => {
            state.activeEditedVideoId = ev.id;
            state.selectedTplId = ev.templateId;
            render();
          });
          switchRow.append(swBtn);
        });

        const qa = activeEdited.qaSummary || {};
        const cdStatus = activeEdited.cdStatus || "pending_cd_review";
        const cdReview = activeEdited.cdReview || null;
        const cdChip = cdStatus === "cd_approved"
          ? make("span", "bp-chip is-lime", `🛡️ CD Đã Duyệt · ✅ SHIP (${activeEdited.cdScore ?? cdReview?.totalScore ?? 0}/50 · 0 Lỗi-Tử)`)
          : (cdStatus === "cd_fix_required" || cdStatus === "cd_killed"
            ? make("span", "bp-chip is-coral", `🛡️ CD Chặn: ${activeEdited.cdVerdict || "FIX"} (${activeEdited.cdScore ?? 0}/50)`)
            : make("span", "bp-chip is-amber", "⏳ Chờ Creative Director Duyệt (Bản ghép đa-clip cũ)"));

        const qaRow = make("div", "bp-badge-row");
        const qaBadges = [
          cdChip,
          make("span", "bp-chip is-mint", `🎯 ${activeEdited.conceptId || "C01"}`),
          make("span", "bp-chip is-mint", `⏱️ ${Number(activeEdited.durationS).toFixed(1)}s · ${activeEdited.width}×${activeEdited.height} · ${activeEdited.fps}fps`),
          activeEdited.lufsMeasured != null ? make("span", "bp-chip is-mint", `🔊 ${Number(activeEdited.lufsMeasured).toFixed(1)} LUFS · TP ${Number(activeEdited.truePeakDb ?? -1).toFixed(1)} dBTP`) : null,
          qa.ttsEngine
            ? make("span", "bp-chip is-lime", `🎙️ ${qa.ttsEngine}`)
            : (qa.vietnameseNeuralVo ? make("span", "bp-chip is-mint", "🎙️ Giọng đọc nữ Việt thật") : null),
          qa.zeroHallucinatedBox ? make("span", "bp-chip is-mint", "✅ 0 lỗi hộp giả (S0 chính hãng)") : null,
          qa.zeroDoubleSidedBristles ? make("span", "bp-chip is-mint", "✅ 0 lỗi lông 2 mặt") : null,
          qa.tt06Compliant ? make("span", "bp-chip is-mint", "✅ Chuẩn TT 06/2011") : null
        ].filter(Boolean);
        qaRow.append(...qaBadges);

        infoCol.append(
          make("small", "bp-edited-kicker", cdStatus === "cd_approved"
            ? `🛡️ THÀNH PHẨM CONCEPT ĐÃ QUA CỔNG DUYỆT CREATIVE DIRECTOR (${editedList.length} PHIÊN BẢN · $0 API)`
            : `🎬 THÀNH PHẨM VIDEO ĐÃ AUTO-EDIT (${editedList.length} PHIÊN BẢN · $0 API)`),
          switchRow,
          make("h4", "bp-edited-title", activeEdited.title),
          qaRow,
          make("p", "bp-sub", `Mẫu dựng: ${activeEdited.templateTitle} (${activeEdited.motionRecipeId || "G203"}) · Skill: ${activeEdited.hubSkill || "video-motion-715"} · Nguồn ghép: ${(activeEdited.sourceJobIds || []).length} clip/ảnh S0 thật`)
        );

        // Creative Director & Kongming Red-Team Scorecard Panel
        if (cdReview && cdReview.scores) {
          const cdBox = make("div", `bp-cd-card${cdStatus === "cd_approved" ? " is-approved" : " is-warn"}`);
          const cdHead = make("div", "bp-cd-head");
          cdHead.append(
            make("strong", "bp-cd-title", `🛡️ Phiếu Duyệt Creative Director · Vòng ${cdReview.round || 1} — ${cdReview.verdict} (${cdReview.totalScore}/50)`),
            make("span", "bp-cd-meta", `Người chấm: ${cdReview.reviewer || activeEdited.cdReviewer || "Blind CD"} · Kongming S0/TT06: ${cdReview.kongmingVerdict || "PASS"} · ${cdReview.fatalDefectCount ?? 0} Lỗi-Tử`)
          );
          const scoreGrid = make("div", "bp-cd-scores");
          [
            ["ARC", cdReview.scores.arc],
            ["SEAM", cdReview.scores.seam],
            ["TEXT-LAYER", cdReview.scores.textLayer],
            ["BRAND-FIT", cdReview.scores.brandFit],
            ["CRAFT", cdReview.scores.craft]
          ].forEach(([lbl, val]) => {
            const cell = make("div", "bp-cd-score-cell");
            cell.append(
              make("span", "bp-cd-score-lbl", lbl),
              make("strong", `bp-cd-score-val${Number(val) >= 8 ? " is-high" : (Number(val) < 7 ? " is-low" : "")}`, `${val}/10`)
            );
            scoreGrid.append(cell);
          });
          cdBox.append(cdHead, scoreGrid);
          if (cdReview.priorRoundSummary) {
            cdBox.append(make("p", "bp-cd-prior", `🔄 Lịch sử sửa lỗi bắt buộc: ${cdReview.priorRoundSummary}`));
          }
          if (Array.isArray(cdReview.notes) && cdReview.notes.length) {
            const noteUl = make("ul", "bp-cd-notes");
            cdReview.notes.slice(0, 4).forEach((nt) => noteUl.append(make("li", "", nt)));
            cdBox.append(noteUl);
          }
          infoCol.append(cdBox);
        }

        if (Array.isArray(activeEdited.scenes) && activeEdited.scenes.length) {
          const tlWrap = make("div", "bp-edited-timeline");
          tlWrap.append(make("strong", "bp-edited-tl-head", "📋 Kịch bản phân cảnh đã ghép & kiểm định 2-Pass QA:"));
          activeEdited.scenes.forEach((sc) => {
            const row = make("div", "bp-edited-scene-row");
            row.append(
              make("span", "bp-tag is-id", sc.range || `${sc.tStart ?? 0}–${sc.tEnd ?? 0}s`),
              make("strong", "", sc.role || "Cảnh"),
              make("span", "bp-edited-scene-desc", sc.detail || sc.source || "")
            );
            tlWrap.append(row);
          });
          infoCol.append(tlWrap);
        }

        showcase.append(playerCol, infoCol);
        tplSec.append(showcase);
      } else if (topRec) {
        const autoBar = make("div", "bp-auto-tpl-bar");
        const autoInfo = make("div", "bp-auto-tpl-copy");
        autoInfo.append(
          make("span", "bp-chip is-lime", `🤖 Agent tự chọn · Khớp ${topRec.confidenceScore}/100`),
          make("strong", "", `Đề xuất cho ${topRec.conceptId} (${topRec.skuCode}): ${topRec.templateTitle} · ${topRec.motionRecipeId}`),
          make("p", "", `${(topRec.reasons || []).join(" · ")} · Skill dựng: ${topRec.hubSkill}`)
        );
        autoBar.append(autoInfo);
        tplSec.append(autoBar);
      }

      // 12 TikReel Template Cards — crisp instant <img> posters (ZERO background <video autoplay> storm!)
      const visibleTpls = state.videoTemplates.filter((t) => state.selectedTplCategory === "all" || t.category === state.selectedTplCategory);
      const tplGrid = make("div", "bp-tpl-grid");
      visibleTpls.forEach((tpl, idx) => {
        const isPicked = state.selectedTplId === tpl.id;
        const readyEdited = editedByTpl.get(tpl.id) || null;
        const isAutoTop = (readyEdited && readyEdited.agentRecommended) || (topRec && topRec.templateId === tpl.id);
        const card = make("article", `bp-tpl-card${isPicked ? " is-selected" : ""}`);
        const poster = make("div", "bp-tpl-poster");
        poster.style.background = tpl.previewAccent || "linear-gradient(160deg,#253328,#101612)";

        const posterSrc = readyEdited
          ? posterForConcept(readyEdited.conceptId || "C01", idx)
          : (visualPool[idx % Math.max(1, visualPool.length)] || "");
        if (posterSrc) {
          const img = new Image();
          img.className = "bp-tpl-media";
          img.src = posterSrc;
          img.alt = tpl.title;
          img.loading = "lazy";
          poster.append(img);
        }

        const scrim = make("div", "bp-tpl-scrim");
        const pillNode = readyEdited
          ? make("span", "bp-tpl-auto-pill", `${readyEdited.agentRecommended ? "🤖 Agent chọn · " : ""}▶ Xem ${Math.round(readyEdited.durationS)}s`)
          : isAutoTop
            ? make("span", "bp-tpl-auto-pill", "🤖 Agent đề xuất")
            : make("span", "bp-tpl-dur", `${tpl.durationRangeS[0]}–${tpl.durationRangeS[1]}s`);
        poster.append(
          scrim,
          make("span", "bp-tpl-recipe", tpl.motionRecipeId),
          pillNode,
          make("div", "bp-tpl-caption-mock", tpl.previewCaption)
        );
        const meta = make("div", "bp-tpl-meta");
        const titleRow = make("div", "bp-tpl-title-row");
        titleRow.append(
          make("strong", "bp-tpl-name", tpl.title),
          make("span", `bp-tpl-badge is-${tpl.badgeTone || "coral"}`, readyEdited ? "Có MP4" : tpl.badge)
        );
        meta.append(
          titleRow,
          make("small", "bp-tpl-cat", `${tpl.category} · ${tpl.hubSkill}`)
        );
        card.append(poster, meta);
        card.addEventListener("click", () => {
          state.selectedTplId = tpl.id;
          if (readyEdited) {
            state.activeEditedVideoId = readyEdited.id;
            render();
            document.querySelector("[data-bp-edited-showcase]")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
          } else {
            render();
          }
        });
        tplGrid.append(card);
      });
      tplSec.append(tplGrid);

      const activeTpl = state.videoTemplates.find((t) => t.id === state.selectedTplId) || state.videoTemplates[0];
      if (activeTpl) {
        const readyForActive = editedByTpl.get(activeTpl.id) || null;
        const detail = make("div", "bp-tpl-detail");
        detail.append(
          make("strong", "", `Cấu trúc Auto-Edit đang chọn: ${activeTpl.title} (${activeTpl.motionRecipeId} · ${activeTpl.hubSkill})`),
          make("p", "", `• Quy trình dựng: ${activeTpl.editPipeline}`),
          make("p", "", `• Typography & Phụ đề: ${activeTpl.captionStyle}`),
          make("p", "", `• Phù hợp các góc Radar: ${(activeTpl.bestForAngles || []).join(", ")}`)
        );

        const editCtrlRow = make("div", "bp-tpl-action-bar");
        const durSel = document.createElement("select");
        durSel.className = "bp-cloud-select";
        [
          [15, "Thời lượng: 15s (Hook nhanh)"],
          [30, "Thời lượng: 30s (Khuyên dùng)"],
          [45, "Thời lượng: 45s (Story + Proof)"],
          [60, "Thời lượng: 60s (Full Advertorial)"]
        ].forEach(([val, lbl]) => durSel.add(new Option(lbl, String(val))));
        durSel.value = String(state.editTargetDurS || 30);
        durSel.addEventListener("change", () => { state.editTargetDurS = Number(durSel.value) || 30; });

        const reqBtn = make(
          "button",
          "bp-btn-primary bp-btn-sm",
          state.editBusy
            ? "Đang gửi lệnh Auto-Edit…"
            : (readyForActive ? `🔄 Dựng thêm bản mới (${state.editTargetDurS}s · $0)` : `🎬 Tự động Edit Clip Dài theo mẫu này (${state.editTargetDurS}s · $0)`)
        );
        reqBtn.type = "button";
        reqBtn.disabled = state.editBusy;
        reqBtn.addEventListener("click", () => requestTemplateAutoEdit(activeTpl, Number(durSel.value) || 30));

        const actionNodes = [durSel, reqBtn];
        if (readyForActive) {
          const playBtn = make("button", "bp-btn-outline bp-btn-sm", `▶ Xem ngay bản đã dựng (${Math.round(readyForActive.durationS)}s)`);
          playBtn.type = "button";
          playBtn.addEventListener("click", () => {
            state.activeEditedVideoId = readyForActive.id;
            render();
            document.querySelector("[data-bp-edited-showcase]")?.scrollIntoView({ behavior: "smooth", block: "start" });
          });
          const dlBtn = make("a", "bp-btn-outline bp-btn-sm", `⬇️ Tải MP4 (${readyForActive.sizeMb} MB)`);
          dlBtn.href = readyForActive.downloadUrl;
          dlBtn.download = `${readyForActive.templateId}-${readyForActive.id}.mp4`;
          actionNodes.push(playBtn, dlBtn);
        }
        editCtrlRow.append(...actionNodes);
        detail.append(editCtrlRow);

        if (state.editStatusMsg) {
          detail.append(make("p", "bp-status", state.editStatusMsg));
        }

        if (state.editRequests.length) {
          const reqList = make("div", "bp-edit-req-list");
          state.editRequests.slice(0, 4).forEach((rq) => {
            const dt = rq.createdAt ? new Date(rq.createdAt * 1000).toLocaleTimeString("vi-VN") : "";
            reqList.append(
              make("small", "bp-post-meta", `• [${dt}] ${rq.status.toUpperCase()} · ${rq.templateTitle || rq.templateId} (${rq.targetDurationS}s · ${rq.motionRecipeId || "hub"}) · Job ${rq.jobId}`)
            );
          });
          detail.append(reqList);
        }

        tplSec.append(detail);
      }
      wrap.append(tplSec);
    }

    // 1.35. 8-Node Visual Winning Video Clone Studio (Persistent mount so input & canvas state survive rerenders)
    if (window.CHLVideoCloneCanvas && state.projectId) {
      if (!state.cloneHostEl || state.cloneHostProjectId !== state.projectId) {
        state.cloneHostEl = make("div", "vc-mount-host");
        state.cloneHostProjectId = state.projectId;
        state.cloneCtrl = window.CHLVideoCloneCanvas.mount(state.cloneHostEl, {
          projectId: state.projectId,
          projectName: mp.brandName ? `${mp.brandName} — Sương Mềm Pro` : "Sương Mềm Pro — Cây Chà Lưng",
          productThumbUrl: allSources[0]?.dataUrl || allImages[0]?.url || "",
          sourceCount: allSources.length || 14,
          voicePreset: state.prodFlow?.selectedVoicePreset || "Thục Đoan"
        });
      }
      wrap.append(state.cloneHostEl);
    }

    // 1.5. Unified Generated Media Asset Library (Click-to-play Video Poster -> ZERO spinning stalls!)
    const allAssets = [...allVideos, ...allImages].sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
    const assetSec = make("section", "bp-section bp-assets-section");
    const assetHead = make("div", "bp-cal-head");
    const assetCopy = make("div");
    assetCopy.append(
      make("h3", "bp-sec-title", `🎬 Kho Media Assets Gốc (${allVideos.length} Clip AI · ${allImages.length} Ảnh đạt chuẩn)`),
      make("p", "bp-sub", `Bấm "▶ Phát Video" trên từng clip AI gốc để stream trực tiếp (HTTP 206 Range mượt, không tải tràn cùng lúc — đã tự ẩn ${state.projectMedia?.archivedCount || 0} bản lỗi trước Pass E++).`)
    );
    const aFilterRow = make("div", "bp-filter-pills");
    const conceptIdsInAssets = [...new Set(allAssets.map((a) => a.conceptId).filter(Boolean))];
    [
      ["all", `Tất cả (${allAssets.length})`],
      ["video", `🎬 Video AI (${allVideos.length})`],
      ["image", `🖼️ Ảnh (${allImages.length})`],
      ...conceptIdsInAssets.map((cid) => [`cid:${cid}`, cid])
    ].forEach(([key, lbl]) => {
      const b = make("button", `bp-pill-btn${state.assetFilter === key ? " is-active" : ""}`, lbl);
      b.type = "button";
      b.addEventListener("click", () => { state.assetFilter = key; render(); });
      aFilterRow.append(b);
    });
    assetHead.append(assetCopy, aFilterRow);
    assetSec.append(assetHead);

    const visibleAssets = allAssets.filter((a) => {
      if (state.assetFilter === "all") return true;
      if (state.assetFilter === "video") return a.mediaType === "video";
      if (state.assetFilter === "image") return a.mediaType === "image";
      if (state.assetFilter.startsWith("cid:")) return a.conceptId === state.assetFilter.slice(4);
      return true;
    });

    if (!visibleAssets.length) {
      assetSec.append(make("p", "bp-empty", "Chưa có Media Asset trong bộ lọc này."));
    } else {
      const aGrid = make("div", "bp-assets-grid");
      visibleAssets.forEach((a, idx) => {
        const card = make("article", "bp-asset-card");
        const mediaBox = make("div", "bp-asset-media");
        if (a.mediaType === "video") {
          const isPlaying = Boolean(state.playingRawIds[a.jobId]);
          const pImg = posterForConcept(a.conceptId || "C01", idx);
          if (isPlaying) {
            const v = document.createElement("video");
            v.src = a.url;
            if (pImg) v.poster = pImg;
            v.controls = true;
            v.autoplay = true;
            v.playsInline = true;
            v.preload = "auto";
            mediaBox.append(v);
          } else {
            const cover = make("div", "bp-video-poster-cover");
            if (pImg) {
              const im = new Image();
              im.src = pImg;
              im.alt = `${a.conceptId} ${a.modelId}`;
              im.loading = "lazy";
              cover.append(im);
            }
            const playOverlay = make("button", "bp-video-play-btn", "▶ Phát Video AI");
            playOverlay.type = "button";
            playOverlay.addEventListener("click", () => {
              state.playingRawIds[a.jobId] = true;
              render();
            });
            cover.append(playOverlay);
            mediaBox.append(cover);
          }
        } else {
          const im = new Image();
          im.src = a.url;
          im.alt = `${a.conceptId} ${a.modelId}`;
          im.loading = "lazy";
          mediaBox.append(im);
        }
        const tags = make("div", "bp-post-tags");
        const tagNodes = [
          make("span", `bp-tag ${a.mediaType === "video" ? "is-mint" : "is-id"}`, a.mediaType === "video" ? "🎬 VIDEO" : "🖼️ ẢNH"),
          make("span", "bp-tag is-id", a.conceptId || "C01"),
          make("span", "bp-tag", a.resolution || "720p"),
          a.usd != null ? make("span", "bp-tag is-mint", `$${Number(a.usd).toFixed(4)}`) : null,
          a.goldenId ? make("span", "bp-tag is-sku", "⭐ Golden") : null
        ].filter(Boolean);
        tags.append(...tagNodes);

        const dtStr = a.createdAt ? new Date(a.createdAt * 1000).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" }) : "";
        const info = make("div", "bp-asset-info");
        info.append(
          tags,
          make("strong", "bp-asset-model", `${a.provider} · ${a.modelId}`),
          make("small", "bp-post-meta", `Tạo lúc: ${dtStr} · ${a.authoredVia === "cloud_provider_direct" ? "☁️ Cloud Direct" : "⚡ MCP"} · ${a.jobId.slice(0, 13)}`)
        );

        const actRow = make("div", "bp-golden-actions");
        const openLink = make("a", "bp-btn-outline bp-btn-sm", "↗ Mở / Tải về");
        openLink.href = a.url;
        openLink.target = "_blank";
        openLink.rel = "noopener";
        actRow.append(openLink);

        if (!a.goldenId) {
          const saveBtn = make("button", "bp-btn-primary bp-btn-sm", "⭐ Lưu Golden");
          saveBtn.type = "button";
          saveBtn.addEventListener("click", async () => {
            saveBtn.disabled = true;
            saveBtn.textContent = "Đang lưu…";
            try {
              const r = await fetch("/api/golden-prompts", {
                method: "POST",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json", Accept: "application/json" },
                body: JSON.stringify({ projectId: state.projectId, jobId: a.jobId, conceptId: a.conceptId, resolution: a.resolution, qaVerdict: "pass" })
              });
              if (r.ok) {
                saveBtn.textContent = "✅ Đã lưu";
                fetchPlan(state.projectId);
              } else {
                saveBtn.disabled = false;
                saveBtn.textContent = "Thử lại";
              }
            } catch {
              saveBtn.disabled = false;
              saveBtn.textContent = "Thử lại";
            }
          });
          actRow.append(saveBtn);
        }
        info.append(actRow);
        card.append(mediaBox, info);
        aGrid.append(card);
      });
      assetSec.append(aGrid);
    }
    wrap.append(assetSec);

    if (state.statusMsg) {
      wrap.append(make("div", "bp-status-banner", state.statusMsg));
    }

    // Optional R&D JSON Importer Drawer
    if (state.importOpen) {
      const box = make("section", "bp-import-box");
      box.append(make("strong", "", "Nạp file R&D Handoff JSON (chuẩn HF-SKU-DETAIL-V9.0) — hỗ trợ nhiều SKU trong cùng 1 Brand"));
      const fileRow = make("div", "bp-import-row");
      const fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.accept = ".json,application/json";
      const ta = document.createElement("textarea");
      ta.rows = 6;
      ta.placeholder = "Chọn file .json từ team R&D hoặc dán thẳng nội dung HF-SKU-DETAIL-V9.0 JSON vào đây…";
      fileInput.addEventListener("change", async () => {
        const f = fileInput.files?.[0];
        if (f) ta.value = await f.text();
      });
      const goBtn = make("button", "bp-btn-primary", "Tính toán & Thêm SKU vào Master Plan");
      goBtn.type = "button";
      goBtn.disabled = state.busyAction;
      goBtn.addEventListener("click", () => submitHandoffJson(ta.value));
      fileRow.append(fileInput, goBtn);
      box.append(fileRow, ta);
      wrap.append(box);
    }

    // 2. Brand Rollup KPI Strip (All SKUs Combined)
    const kpiGrid = make("section", "bp-kpi-grid");
    const r1 = mp.brandRollup?.phase1 || {};
    const r2 = mp.brandRollup?.phase2 || {};
    [
      ["Tổng Brand Pha 1 (M1–M2)", `${(r1.units || 0).toLocaleString("vi-VN")} sp/tháng`, `GMV ${vnd(r1.gmvVnd)} · MKT ${vnd(r1.mktBudgetVnd)} (MER ${r1.mer || "—"}×)`],
      ["Tổng Brand Pha 2 Base (M3–M6)", `${(r2.units || 0).toLocaleString("vi-VN")} sp/tháng`, `GMV ${vnd(r2.gmvVnd)} · MKT ${vnd(r2.mktBudgetVnd)} (MER ${r2.mer || "—"}×)`],
      ["Danh mục dưới 1 Brand", `${mp.skuCount} SKU đồng bộ`, (mp.skus || []).map((s) => s.skuCode).join(" + ") || "—"],
      ["Compliance TT 06/2011/TT-BYT", mp.complianceSummary?.pass ? "PASS · 0 từ cấm" : `${mp.complianceSummary?.violationCount} cảnh báo`, `Đã quét tự động ${mp.complianceSummary?.checkedConcepts || 0}/${mp.totalConcepts} concept`]
    ].forEach(([lbl, val, sub]) => {
      const card = make("article", "bp-kpi-card");
      card.append(make("span", "bp-kpi-lbl", lbl), make("strong", "bp-kpi-val", val), make("small", "bp-kpi-sub", sub));
      kpiGrid.append(card);
    });
    wrap.append(kpiGrid);

    // 3. Multi-SKU Portfolio Cards + Cross-SKU Combo Banner
    const skuSection = make("section", "bp-section");
    skuSection.append(make("h3", "bp-sec-title", `Danh mục sản phẩm thuộc Brand ${mp.brandName} (${mp.skuCount} SKU)`));
    const skuGrid = make("div", "bp-sku-grid");
    (mp.skus || []).forEach((s) => {
      const card = make("article", `bp-sku-card${state.selectedSku === s.skuCode ? " is-active" : ""}`);
      card.append(
        make("div", "bp-sku-head", `${s.skuCode} · ${s.verdict}`),
        make("strong", "bp-sku-name", s.skuName),
        make("div", "bp-sku-metrics", `Giá bán: ${vndFull(s.retailPriceVnd)}${s.cogsVnd ? ` · COGS: ${vndFull(s.cogsVnd)}` : ""}${s.cmOnPlatformPct != null ? ` · CM sàn: ${s.cmOnPlatformPct}%` : ""}`),
        make("div", "bp-sku-metrics", `Pha 1: ${s.phase1Units} u (${vnd(s.phase1GmvVnd)}) · Pha 2: ${s.phase2Units} u (${vnd(s.phase2GmvVnd)}) · ${s.conceptCount} concepts`),
        s.roasTarget ? make("div", "bp-sku-guard", `ROAS_BE ${s.roasBe}× · Target ${s.roasTarget}× · CPA ≤ ${vndFull(s.cpaMaxVnd)} · CPC ≤ ${vndFull(s.cpcCapVnd)}`) : make("div", "bp-sku-guard", "Hero SKU đang hoạt động trong 12-Concept Studio + S0 thật")
      );
      card.addEventListener("click", () => {
        state.selectedSku = state.selectedSku === s.skuCode ? "all" : s.skuCode;
        render();
      });
      skuGrid.append(card);
    });
    skuSection.append(skuGrid);

    (mp.combos || []).forEach((cb) => {
      const comboBar = make("div", "bp-combo-bar");
      comboBar.append(
        make("strong", "", `🔥 Chiến lược Cross-SKU: ${cb.name} — ${vndFull(cb.comboPriceVnd)} (tiết kiệm ${vndFull(cb.savingsVnd)} so với mua lẻ ${vndFull(cb.standaloneSumVnd)})`),
        make("p", "", cb.strategicRole)
      );
      skuSection.append(comboBar);
    });
    wrap.append(skuSection);

    // 4. D6.1 — 7 Khối Dữ Liệu Bàn Giao R&D (for every imported R&D SKU)
    (mp.handoffs || []).forEach((hf) => {
      const p = hf.plan;
      if (!p) return;
      const d6 = make("section", "bp-section");
      d6.append(make("h3", "bp-sec-title", `D6.1 — 7 Khối Performance & Compliance cho ${p.skuName} (${p.schemaVersion})`));

      // Critical Baseline Alerts
      if (p.alerts?.length) {
        const alertGrid = make("div", "bp-alerts-grid");
        p.alerts.forEach((a) => {
          const box = make("div", `bp-alert is-${a.severity}`);
          box.append(make("strong", "", a.title), make("p", "", a.action));
          alertGrid.append(box);
        });
        d6.append(alertGrid);
      }

      // 7-Block Grid
      const grid7 = make("div", "bp-d6-grid");
      const addBlock = (title, lines, extraCls = "") => {
        const b = make("article", `bp-d6-card ${extraCls}`.trim());
        b.append(make("h4", "", title));
        lines.forEach((ln) => b.append(make("p", "", ln)));
        grid7.append(b);
      };

      const ue = p.unitEconomics;
      const hg = p.hardGuardrails;
      const uLines = [
        `${p.skuName} · Verdict: ${p.verdict}`,
        `Giá bán: ${vndFull(ue.retailPriceVnd)} · COGS: ${vndFull(ue.cogsVnd)} · Biến phí khác: ${vndFull(ue.otherVarVnd)}`,
        `Phí sàn (${ue.platformFeePct}%): ${vndFull(ue.platformFeeVnd)} · CM_Pre: ${ue.cmPrePct}% (${vndFull(ue.cmPreVnd)})`,
        `CM_On_Platform: ${ue.cmOnPlatformPct}% (${vndFull(ue.cmOnPlatformVnd)}) · Lãi ròng mục tiêu ${ue.targetNetPct}% (${vndFull(ue.targetNetVnd)}) → Trần MKT/đơn: ${vndFull(ue.allowableMktPerOrderVnd)}`
      ];
      if (p.cogsScenarios) {
        const sc = p.cogsScenarios;
        if (sc.batch_100u_current) uLines.push(`• Lô 100u hiện tại: COGS ${vndFull(sc.batch_100u_current.cogs_vnd)} → Giá an toàn ${vndFull(sc.batch_100u_current.safe_price_vnd)} (${sc.batch_100u_current.note || ""})`);
        if (sc.batch_500u_1688_scale) uLines.push(`• Lô 500u Scale 1688: COGS ${vndFull(sc.batch_500u_1688_scale.cogs_vnd)} → Giá ${vndFull(sc.batch_500u_1688_scale.retail_price_vnd)} (Net ${sc.batch_500u_1688_scale.net_pct}% · ROAS_BE ${sc.batch_500u_1688_scale.roas_be_20pct}×)`);
        if (sc.hero_combo_xabong) uLines.push(`• Hero Combo Xà Bông: COGS ${vndFull(sc.hero_combo_xabong.cogs_vnd)} → Giá ${vndFull(sc.hero_combo_xabong.retail_price_vnd)} (Ads BE ${sc.hero_combo_xabong.ads_breakeven_pct}%)`);
      }
      addBlock("1. Định danh SKU & Kịch bản COGS / Unit Economics", uLines);

      addBlock("2. Ngưỡng Tài Chính Cứng (Hard Guardrails)", [
        `ROAS_BE: ${hg.roasBe}× · ROAS_Target (Net ${ue.targetNetPct}%): ${hg.roasTarget}×`,
        `CPA_Max: ${vndFull(hg.cpaMaxVnd)} · CPC_Cap: ≤ ${vndFull(hg.cpcCapVnd)} (Shopee hiện tại ${vndFull(p.shopBaseline.shopeeCpcVnd)})`,
        `CVR mục tiêu: ≥ ${hg.cvrTargetPct}% (Baseline ${p.shopBaseline.shopeeCvrPct}%) · MER_Min: ≥ ${hg.merMin}.0× (Dừng < 2.4×)`,
        `AOV tối thiểu: ≥ ${vndFull(hg.aovMinVnd)} · Tỷ lệ hoàn tối đa: ≤ ${hg.returnMaxPct}%`
      ]);

      const f1 = p.forecasts.phase1, f2 = p.forecasts.phase2, f3 = p.forecasts.phase3, fc = p.forecasts.ceiling;
      addBlock("3. Forecast Traffic & Doanh Thu (Tháng / Tuần)", [
        `Pha 1 (M1–M2): ${f1.units} u/tháng (~${f1.weeklyUnits} u/tuần) · GMV ${vnd(f1.gmvVnd)} · ~${f1.clicks.toLocaleString("vi-VN")} clicks`,
        `Pha 2 Base (M3–M6): ${f2.units.toLocaleString("vi-VN")} u/tháng (~${f2.weeklyUnits} u/tuần) · GMV ${vnd(f2.gmvVnd)}`,
        `Clicks Base cần: ${f2.clicks.toLocaleString("vi-VN")} clicks/tháng · Impressions: ${f2.impressions.toLocaleString("vi-VN")}/tháng`,
        `Pha 3 Bull: ${f3.units.toLocaleString("vi-VN")} u (${vnd(f3.gmvVnd)}) · Trần phân khúc: ${fc.units.toLocaleString("vi-VN")} u (${vnd(fc.gmvVnd)})`
      ]);

      addBlock("5. Creative Brief & Compliance TT 06/2011/TT-BYT", [
        `⛔ TỪ KHÓA CẤM TUYỆT ĐỐI: ${(p.legalCompliance.forbiddenKeywords || []).join(", ")}`,
        `✅ ĐỊNH VỊ ĐƯỢC PHÉP: "${p.legalCompliance.approvedPositioning}"`,
        `Yêu cầu pháp lý: ${p.legalCompliance.requirement}`
      ], "is-compliance");

      d6.append(grid7);

      // 4-Phase MER Budget Taper Table (Exact VND)
      const phWrap = make("div", "bp-table-wrap");
      phWrap.append(make("h4", "bp-sub-h4", "4. Ngân Sách MKT 4 Pha & Phân Bổ 5 Đầu Mục MER (Tính ra VNĐ thực tế)"));
      const tbl = make("table", "bp-table");
      tbl.innerHTML = `<thead><tr>
        <th>Pha</th><th>Sản lượng</th><th>GMV / tháng</th><th>% MKT / DT</th><th>Ngân sách MKT</th>
        <th>Media</th><th>Creative</th><th>KOC</th><th>Voucher</th><th>Tools</th>
      </tr></thead>`;
      const tb = document.createElement("tbody");
      (p.budgetPhases || []).forEach((ph) => {
        const bMap = Object.fromEntries((ph.buckets || []).map((b) => [b.key, b]));
        const tr = document.createElement("tr");
        [
          ph.phase,
          `${ph.unitsMonthly.toLocaleString("vi-VN")} u`,
          vnd(ph.gmvMonthlyVnd),
          ph.mktPctRange,
          `${vnd(ph.mktMinVnd)}–${vnd(ph.mktMaxVnd)}`,
          `${bMap.media?.pct || 0}% (${vnd(bMap.media?.vndMid)})`,
          `${bMap.creative?.pct || 0}% (${vnd(bMap.creative?.vndMid)})`,
          `${bMap.koc?.pct || 0}% (${vnd(bMap.koc?.vndMid)})`,
          `${bMap.voucher?.pct || 0}% (${vnd(bMap.voucher?.vndMid)})`,
          `${bMap.tools?.pct || 0}% (${vnd(bMap.tools?.vndMid)})`
        ].forEach((txt) => tr.append(make("td", "", txt)));
        tb.append(tr);
      });
      tbl.append(tb);
      phWrap.append(tbl);
      d6.append(phWrap);

      // Channels + 17 KPI Kill-Gate & 24M Lifecycle
      const split = make("div", "bp-two-col");
      const chBox = make("div", "bp-d6-card");
      chBox.append(make("h4", "", "6. Kênh Ưu Tiên & Hành Động Cụ Thể"));
      (p.channels || []).forEach((ch) => {
        const item = make("div", "bp-ch-item");
        item.append(
          make("strong", "", `#${ch.priority} ${ch.channel} (${ch.sharePct}%) — ${ch.role}`),
          make("small", "", ch.guardrail),
          make("p", "", ch.action)
        );
        chBox.append(item);
      });

      const kpiBox = make("div", "bp-d6-card");
      kpiBox.append(make("h4", "", `7. Bộ KPI Ngưỡng Dừng/Scale & Khóa Vòng Đời ${p.lifecycleLock.maxMonths} Tháng`));
      const kList = make("div", "bp-kpi-mini-list");
      (p.kpiGates || []).forEach((g) => {
        const row = make("div", "bp-kpi-mini-row");
        row.append(
          make("strong", "", g.metric),
          make("span", "bp-k-target", `Target: ${g.target}`),
          make("span", "bp-k-kill", `Dừng: ${g.kill}`)
        );
        kList.append(row);
      });
      kpiBox.append(
        kList,
        make("p", "bp-life-note", `Soát xét Kill-Gate: ${(p.lifecycleLock.reviewGates || []).join(" · ")} · Điều kiện gia hạn Hero: ${(p.lifecycleLock.heroExtensionConditions || []).join(" · ")}`)
      );
      split.append(chBox, kpiBox);
      d6.append(split);
      wrap.append(d6);
    });

    // 5. Unified Multi-SKU 4-Week Social & Performance Calendar
    const calSec = make("section", "bp-section");
    const calHead = make("div", "bp-cal-head");
    calHead.append(make("h3", "bp-sec-title", `Lịch Social & Performance Plan 4 Tuần — Đủ tất cả SKU trong Brand ${mp.brandName}`));
    const filterRow = make("div", "bp-filter-pills");
    [["all", `Tất cả (${mp.totalConcepts})`], ...(mp.skus || []).map((s) => [s.skuCode, `${s.skuCode} (${s.conceptCount})`])].forEach(([code, lbl]) => {
      const b = make("button", `bp-pill-btn${state.selectedSku === code ? " is-active" : ""}`, lbl);
      b.type = "button";
      b.addEventListener("click", () => { state.selectedSku = code; render(); });
      filterRow.append(b);
    });
    calHead.append(filterRow);
    calSec.append(calHead);

    const weekGrid = make("div", "bp-weeks-grid");
    (mp.weeks || []).forEach((wk) => {
      const items = (wk.items || []).filter((c) => state.selectedSku === "all" || c.skuCode === state.selectedSku);
      const col = make("div", "bp-week-col");
      const wHead = make("div", "bp-week-head");
      wHead.append(make("strong", "", `${wk.label} (${items.length} bài)`), make("small", "", wk.focus));
      col.append(wHead);
      if (!items.length) {
        col.append(make("p", "bp-empty-sm", "Không có bài thuộc SKU đang lọc trong tuần này."));
      } else {
        items.forEach((item) => {
          const card = make("article", "bp-post-card");
          const tags = make("div", "bp-post-tags");
          tags.append(
            make("span", "bp-tag is-id", item.id),
            make("span", "bp-tag is-sku", item.skuCode),
            make("span", "bp-tag", item.channel),
            make("span", `bp-tag ${item.compliance?.pass ? "is-mint" : "is-coral"}`, item.compliance?.pass ? "TT06 OK" : "VI PHẠM")
          );
          card.append(
            tags,
            make("strong", "bp-post-title", item.title),
            make("p", "bp-post-hook", `“${item.hookText}”`),
            make("small", "bp-post-meta", `${item.awareness} · ${item.targetDurationS}s${item.kpiGate ? ` · ${item.kpiGate}` : ""}${item.requiresS0Upload ? " · 📷 Chờ ảnh S0 sản phẩm" : " · ✅ Sẵn sàng render"}`)
          );
          col.append(card);
        });
      }
      weekGrid.append(col);
    });
    calSec.append(weekGrid);
    wrap.append(calSec);

    // 6.2. Visual-First Product-Agnostic Muse Cinematography Gallery (18 Real Animated Motion Previews · Zero Bias)
    if (state.musePromptKit && Array.isArray(state.musePromptKit.presets) && state.musePromptKit.presets.length) {
      const kit = state.musePromptKit;
      const activeMuseSlug = state.selectedMusePresetSlug || kit.autoMatch?.presetSlug || kit.presets[0]?.slug;
      const selectMusePreset = (p) => {
        state.selectedMusePresetSlug = p.slug;
        state.musePickMsg = `✅ Đã chọn thủ công preset quay thật "${p.titleVi}" (${p.ratio}) cho dự án hiện tại — Agent sẽ áp ngữ pháp máy quay & ánh sáng này (vẫn khóa Pass E++ S0 số 1).`;
        try { if (state.projectId) localStorage.setItem(`chl_muse_pick_${state.projectId}`, p.slug); } catch {}
        render();
      };

      const museSec = make("section", "bp-section bp-muse-section");
      museSec.dataset.bpMuseGallery = "1";
      const mHead = make("div", "bp-cal-head");
      const mCopy = make("div");
      mCopy.append(
        make("h3", "bp-sec-title", `✨ Kho Trực Quan Đạo Diễn Quay Thật — Muse Cinematography (${kit.presets.length} Video Động · Trung Lập Sản Phẩm)`),
        make("p", "bp-sub", "Xem trực quan chuyển động máy quay & ánh sáng thật (KHÔNG gắn cố định 1 sản phẩm nào để tránh bias). Đổi sang sản phẩm khác → Agent tự đề xuất Top 3 phù hợp, hoặc anh bấm chọn trực tiếp bằng mắt bất kỳ thẻ nào bên dưới.")
      );
      const mBadgeRow = make("div", "bp-badge-row");
      mBadgeRow.append(
        make("span", "bp-chip is-mint", "✅ 18/18 Video Động Thật ($0)"),
        make("span", "bp-chip is-lime", "Trung lập mọi ngành hàng"),
        make("span", "bp-chip", "MIT · awesome-muse-prompts")
      );
      mHead.append(mCopy, mBadgeRow);
      museSec.append(mHead);

      // Compact 1-line collapsible for 6 Muse Realism Rules (no more giant text wall!)
      if (Array.isArray(kit.rules) && kit.rules.length) {
        const det = document.createElement("details");
        det.className = "bp-muse-rules-toggle";
        det.append(make("summary", "", "📐 6 Luật Chống Nhựa AI Tự Động Bật (M1–M6: 1x real-time · tọa độ % · micro-beat · ánh sáng handheld · Pass E++ số 1) — bấm mở chi tiết"));
        const ruleGrid = make("div", "bp-muse-rules-grid");
        kit.rules.forEach((r) => {
          const box = make("div", "bp-muse-rule-box");
          box.append(make("strong", "", `${r.id} · ${r.title}`), make("small", "", r.viBenefit));
          ruleGrid.append(box);
        });
        det.append(ruleGrid);
        museSec.append(det);
      }

      // Agent Top-3 Visual Recommendations Strip (adapts dynamically to ANY active project!)
      const topRecs = Array.isArray(kit.topRecommendations) && kit.topRecommendations.length
        ? kit.topRecommendations
        : (kit.autoMatch ? [kit.autoMatch] : []);
      if (topRecs.length) {
        const recWrap = make("div", "bp-visual-rec-box");
        recWrap.append(make("strong", "bp-visual-rec-head", `🤖 Agent Đề Xuất Top ${topRecs.length} Cho Dự Án Hiện Tại (${mp.brandName || "Sản phẩm đang mở"}) — bấm chọn nhanh hoặc lướt kho 18 mẫu bên dưới:`));
        const recStrip = make("div", "bp-visual-rec-strip");
        topRecs.forEach((rec, idx) => {
          const fullObj = kit.presets.find((x) => x.slug === rec.presetSlug);
          const isPicked = activeMuseSlug === rec.presetSlug;
          const rc = make("button", `bp-visual-rec-card${isPicked ? " is-selected" : ""}`);
          rc.type = "button";
          const th = make("div", "bp-visual-rec-thumb");
          const pUrl = rec.previewUrl || fullObj?.previewUrl || `/style-previews/muse/${rec.presetSlug}.webp`;
          const im = new Image();
          im.src = pUrl;
          im.alt = rec.titleVi;
          im.loading = "lazy";
          th.append(im);
          const tx = make("div", "bp-visual-rec-copy");
          tx.append(
            make("span", "bp-tag is-mint", `#${idx + 1} · Khớp ${rec.score || 80}/100${isPicked ? " · ✅ Đang chọn" : ""}`),
            make("strong", "", rec.titleVi),
            make("small", "", (rec.reasons || []).slice(0, 2).join(" · "))
          );
          rc.append(th, tx);
          rc.addEventListener("click", () => { if (fullObj) selectMusePreset(fullObj); });
          recStrip.append(rc);
        });
        recWrap.append(recStrip);
        museSec.append(recWrap);
      }

      if (state.musePickMsg) {
        museSec.append(make("p", "bp-status", state.musePickMsg));
      }

      const topicPills = make("div", "bp-filter-pills");
      const allTopics = [
        { slug: "all", label: `Tất cả (${kit.presets.length} mẫu trực quan)` },
        ...(kit.topics || []).map((t) => ({ slug: t.slug, label: `${t.titleVi} (${kit.presets.filter((p) => p.topicSlug === t.slug).length})` }))
      ];
      allTopics.forEach((tp) => {
        const btn = make("button", `bp-pill-btn${state.selectedMuseTopic === tp.slug ? " is-active" : ""}`, tp.label);
        btn.type = "button";
        btn.addEventListener("click", () => { state.selectedMuseTopic = tp.slug; render(); });
        topicPills.append(btn);
      });
      museSec.append(topicPills);

      const visiblePresets = kit.presets.filter((p) => state.selectedMuseTopic === "all" || p.topicSlug === state.selectedMuseTopic);
      const pGrid = make("div", "bp-muse-visual-grid");
      visiblePresets.forEach((p) => {
        const isAuto = kit.autoMatch && kit.autoMatch.presetSlug === p.slug;
        const isPicked = activeMuseSlug === p.slug;
        const card = make("article", `bp-muse-visual-card${isPicked ? " is-selected" : isAuto ? " is-auto" : ""}`);

        // Visual-First Animated Motion Preview Box (click to open large Lightbox!)
        const pBox = make("div", "bp-muse-preview-box");
        pBox.title = "Bấm xem lớn hiệu ứng quay thật & thông số máy quay";
        pBox.addEventListener("click", () => openStylePreviewModal({
          kind: "muse",
          item: p,
          brandName: mp.brandName,
          isSelected: isPicked,
          onPick: () => selectMusePreset(p)
        }));
        const pImg = new Image();
        pImg.src = p.previewUrl || `/style-previews/muse/${p.slug}.webp`;
        pImg.alt = p.titleVi;
        pImg.loading = "lazy";
        pBox.append(pImg);
        if (isPicked) {
          pBox.append(make("span", "bp-preview-badge-tl is-selected", "✅ Đang chọn"));
        } else if (isAuto) {
          pBox.append(make("span", "bp-preview-badge-tl is-agent", "🤖 Agent gợi ý"));
        }
        pBox.append(make("span", "bp-preview-badge-tr", `▶ ${p.ratio}`));
        pBox.append(make("span", "bp-preview-hover-hint", "🔍 Xem lớn"));

        const body = make("div", "bp-visual-card-body");
        body.append(
          make("strong", "bp-muse-card-title", p.titleVi),
          make("p", "bp-visual-cue", p.visualCueVi || p.commercialUseCase)
        );
        const cats = make("div", "bp-post-tags");
        (p.bestForCategories || []).slice(0, 3).forEach((c) => cats.append(make("span", "bp-tag", c)));
        body.append(cats);

        const actRow = make("div", "bp-visual-card-actions");
        const pickBtn = make("button", isPicked ? "bp-btn-primary bp-btn-sm" : "bp-btn-outline bp-btn-sm", isPicked ? "✅ Đang chọn" : "📌 Chọn Preset");
        pickBtn.type = "button";
        pickBtn.addEventListener("click", () => selectMusePreset(p));

        const zoomBtn = make("button", "bp-btn-outline bp-btn-sm", "🔍 Xem & Prompt");
        zoomBtn.type = "button";
        zoomBtn.addEventListener("click", () => openStylePreviewModal({
          kind: "muse",
          item: p,
          brandName: mp.brandName,
          isSelected: isPicked,
          onPick: () => selectMusePreset(p)
        }));

        actRow.append(pickBtn, zoomBtn);
        body.append(actRow);
        card.append(pBox, body);
        pGrid.append(card);
      });
      museSec.append(pGrid);
      wrap.append(museSec);
    }

    // 6.3. Visual-First 132 MIT YouTube Explainer Video Styles Gallery (132 Real Animated Motion WebPs · Zero Bias · $0 API)
    if (state.explainerStations.length || state.explainerStyles.length) {
      const expSec = make("section", "bp-section bp-explainer-section");
      expSec.dataset.bpExplainerSection = "1";
      const pickExplainerStyle = (st) => {
        state.selectedExplainerStyleId = st.id;
        updateProductionFlow({
          action: "build_demo",
          conceptId: "C02",
          templateId: state.prodFlow?.selectedTemplateId || "tpl-split-compare",
          voicePreset: state.prodFlow?.selectedVoicePreset || "Thục Đoan",
          explainerStyleId: st.id
        }, `Đã chọn style Explainer "${st.title}" (${st.id}) + Giọng ${state.prodFlow?.selectedVoicePreset || "Thục Đoan"}!`, { keepViewStage: true });
      };

      const expHead = make("div", "bp-cal-head");
      const expCopy = make("div");
      const totalExp = state.explainerMeta?.totalStyles || 132;
      expCopy.append(
        make("h3", "bp-sec-title", `📺 Kho Trực Quan ${totalExp} Style Video Explainer 3D & YouTube (132 Video Động · Trung Lập Sản Phẩm · $0 API)`),
        make("p", "bp-sub", "100% hiển thị bằng ảnh động thật của từng style (Vox, Kurzgesagt, Fern, 3Blue1Brown, TED-Ed, 3D Cutaway…) — không thiên vị sản phẩm nào. Agent tự đề xuất Top 3 theo sản phẩm đang mở, hoặc anh chọn trực tiếp bằng mắt bất kỳ style nào trong 132 mẫu.")
      );
      const searchForm = make("div", "bp-exp-search-row");
      const qInput = document.createElement("input");
      qInput.type = "search";
      qInput.className = "vc-input bp-exp-search";
      qInput.placeholder = "Tìm style: Vox, Kurzgesagt, Fern, 3Blue1Brown, cutaway, map…";
      qInput.value = state.explainerQuery;
      qInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") fetchExplainerStyles(state.explainerStation, qInput.value, 24);
      });
      const qBtn = make("button", "bp-btn-primary bp-btn-sm", state.explainerLoading ? "Đang tìm…" : "🔍 Tìm Style");
      qBtn.type = "button";
      qBtn.addEventListener("click", () => fetchExplainerStyles(state.explainerStation, qInput.value, 24));
      searchForm.append(qInput, qBtn);
      expHead.append(expCopy, searchForm);
      expSec.append(expHead);

      // Agent Top-3 Visual Explainer Recommendations Strip
      if (state.explainerRecommended.length) {
        const recWrap = make("div", "bp-visual-rec-box");
        recWrap.append(make("strong", "bp-visual-rec-head", `🤖 Agent Đề Xuất Top ${state.explainerRecommended.length} Style Explainer Cho Dự Án Hiện Tại — bấm chọn nhanh hoặc lướt cả ${totalExp} mẫu bên dưới:`));
        const recStrip = make("div", "bp-visual-rec-strip");
        state.explainerRecommended.forEach((st, idx) => {
          const isSel = state.selectedExplainerStyleId === st.id;
          const rc = make("button", `bp-visual-rec-card${isSel ? " is-selected" : ""}`);
          rc.type = "button";
          const th = make("div", "bp-visual-rec-thumb is-wide");
          const im = new Image();
          im.src = st.previewUrl || `/style-previews/explainer/${st.id}.webp`;
          im.alt = st.title;
          im.loading = "lazy";
          th.append(im);
          const tx = make("div", "bp-visual-rec-copy");
          tx.append(
            make("span", "bp-tag is-mint", `#${idx + 1} · ${st.channel || st.stationTitle}${isSel ? " · ✅ Đang chọn" : ""}`),
            make("strong", "", st.title),
            make("small", "", st.recommendReason || st.tagline)
          );
          rc.append(th, tx);
          rc.addEventListener("click", () => openStylePreviewModal({
            kind: "explainer",
            item: st,
            brandName: mp.brandName,
            isSelected: isSel,
            onPick: () => pickExplainerStyle(st)
          }));
          recStrip.append(rc);
        });
        recWrap.append(recStrip);
        expSec.append(recWrap);
      }

      const stRow = make("div", "bp-filter-pills");
      const allStBtn = make("button", `bp-pill-btn${state.explainerStation === "all" ? " is-active" : ""}`, `Tất cả (${totalExp})`);
      allStBtn.type = "button";
      allStBtn.addEventListener("click", () => fetchExplainerStyles("all", qInput.value, 24));
      stRow.append(allStBtn);
      state.explainerStations.forEach((st) => {
        const sb = make("button", `bp-pill-btn${state.explainerStation === st.id ? " is-active" : ""}`, `${st.title} (${st.count})`);
        sb.type = "button";
        sb.addEventListener("click", () => fetchExplainerStyles(st.id, qInput.value, 36));
        stRow.append(sb);
      });
      expSec.append(stRow);

      expSec.append(make("small", "bp-post-meta", `Đang hiển thị ${state.explainerStyles.length} / ${state.explainerTotalMatched} style có ảnh động trực quan · Hỗ trợ 16:9 & 9:16 + Giọng VieNeu-TTS 48kHz (${state.prodFlow?.selectedVoicePreset || "Thục Đoan"})`));

      const expGrid = make("div", "bp-exp-grid");
      state.explainerStyles.forEach((st) => {
        const isSel = state.selectedExplainerStyleId === st.id;
        const isRec = state.explainerRecommended.some((r) => r.id === st.id);
        const card = make("article", `bp-exp-card bp-exp-visual-card${isSel ? " is-selected" : ""}`);

        // Visual-First Animated 16:9 Motion Preview (click to open Lightbox!)
        const eBox = make("div", "bp-exp-preview-box");
        eBox.title = "Bấm xem lớn hoạt ảnh 3D/Canvas của style này";
        eBox.addEventListener("click", () => openStylePreviewModal({
          kind: "explainer",
          item: st,
          brandName: mp.brandName,
          isSelected: isSel,
          onPick: () => pickExplainerStyle(st)
        }));
        const eImg = new Image();
        eImg.src = st.previewUrl || `/style-previews/explainer/${st.id}.webp`;
        eImg.alt = st.title;
        eImg.loading = "lazy";
        eBox.append(eImg);
        eBox.append(make(
          "span",
          `bp-preview-badge-tl${isSel ? " is-selected" : isRec ? " is-agent" : ""}`,
          isSel ? "✅ Đang chọn" : isRec ? "🤖 Agent gợi ý" : (st.channel ? `▶ ${st.channel}${st.subscribers ? ` · ${st.subscribers}` : ""}` : `#${st.order}`)
        ));
        eBox.append(make("span", "bp-preview-badge-tr", (st.supports || ["16:9", "9:16"]).join(" / ")));
        eBox.append(make("span", "bp-preview-hover-hint", "🔍 Xem lớn"));

        const body = make("div", "bp-visual-card-body");
        body.append(
          make("strong", "bp-exp-title", `#${st.order} · ${st.title}`),
          make("p", "bp-visual-cue", st.tagline)
        );

        const actRow = make("div", "bp-visual-card-actions");
        const useBtn = make(
          "button",
          isSel ? "bp-btn-primary bp-btn-sm" : "bp-btn-outline bp-btn-sm",
          isSel ? "✅ Đã chọn Style" : "🎬 Chọn & Dựng ($0)"
        );
        useBtn.type = "button";
        useBtn.disabled = state.flowBusy;
        useBtn.addEventListener("click", () => pickExplainerStyle(st));

        const zoomBtn = make("button", "bp-btn-outline bp-btn-sm", "🔍 Xem lớn");
        zoomBtn.type = "button";
        zoomBtn.addEventListener("click", () => openStylePreviewModal({
          kind: "explainer",
          item: st,
          brandName: mp.brandName,
          isSelected: isSel,
          onPick: () => pickExplainerStyle(st)
        }));

        actRow.append(useBtn, zoomBtn);
        body.append(actRow);
        card.append(eBox, body);
        expGrid.append(card);
      });
      if (!state.explainerStyles.length) {
        expGrid.append(make("p", "bp-empty", "Không tìm thấy style khớp từ khóa — thử tìm \"Vox\", \"Kurzgesagt\", \"Fern\", hoặc \"3Blue1Brown\"."));
      }
      expSec.append(expGrid);

      if (state.explainerStyles.length < state.explainerTotalMatched) {
        const moreRow = make("div", "bp-exp-more-row");
        const nextLimit = Math.min(state.explainerTotalMatched, state.explainerStyles.length + 36);
        const moreBtn = make("button", "bp-btn-outline bp-btn-sm", `⬇ Xem thêm style (${state.explainerStyles.length}/${state.explainerTotalMatched})`);
        moreBtn.type = "button";
        moreBtn.disabled = state.explainerLoading;
        moreBtn.addEventListener("click", () => fetchExplainerStyles(state.explainerStation, state.explainerQuery, nextLimit));

        const allBtn = make("button", "bp-btn-outline bp-btn-sm", `👁️ Xem trọn bộ ${state.explainerTotalMatched} style`);
        allBtn.type = "button";
        allBtn.disabled = state.explainerLoading;
        allBtn.addEventListener("click", () => fetchExplainerStyles(state.explainerStation, state.explainerQuery, 132));
        moreRow.append(moreBtn, allBtn);
        expSec.append(moreRow);
      }

      wrap.append(expSec);
    }

    // 6.5. Autonomous Cloud Full-Process Control Center (Runs 100% on Cloudflare Cron even when laptop is off)
    const cloudSec = make("section", "bp-section bp-cloud-section");
    const cloudHead = make("div", "bp-cal-head");
    const cloudCopy = make("div");
    const remBudget = state.cloudBudget ? `$${Number(state.cloudBudget.remainingUsd || 0).toFixed(3)} / $${Number(state.cloudBudget.totalUsd || 5).toFixed(2)}` : "—";
    cloudCopy.append(
      make("h3", "bp-sec-title", "☁️ Chạy Full Process Tự Động Trên Cloud (Tắt laptop vẫn tự chạy xong)"),
      make("p", "bp-sub", `Cloudflare Cron (* * * * *) ${state.cloudCronAlive ? "🟢 ĐANG CHẠY LIVE" : "🟡 Sẵn sàng"} · Ngân sách Media còn: ${remBudget}. Tự chạy trọn chuỗi: ① Ảnh GPT Image 2.5 (1K) → ② Tự lưu Golden Prompt Ảnh → ③ Video Omni Flash 1.2 (720p 15s) → ④ Tự lưu Golden Prompt Video & gắn vào Template.`)
    );
    const cloudCtrl = make("div", "bp-hero-actions");
    const cSel = document.createElement("select");
    cSel.className = "bp-cloud-select";
    const conceptOpts = (mp.concepts || []).filter((c) => !c.requiresS0Upload).map((c) => c.id);
    const uniqueConceptIds = conceptOpts.length ? [...new Set(conceptOpts)] : ["C01", "C02", "C04", "C07", "C08", "C11"];
    if (!uniqueConceptIds.includes(state.cloudConceptId)) state.cloudConceptId = uniqueConceptIds[0];
    uniqueConceptIds.forEach((cid) => cSel.add(new Option(`Concept ${cid}`, cid)));
    cSel.value = state.cloudConceptId;
    cSel.addEventListener("change", () => { state.cloudConceptId = cSel.value; });

    const startCloudBtn = make("button", "bp-btn-primary", state.cloudBusy ? "Đang gửi lên Cloud…" : "🚀 Bắt đầu chạy Full Process Cloud (~$0.34)");
    startCloudBtn.type = "button";
    startCloudBtn.disabled = state.cloudBusy;
    startCloudBtn.addEventListener("click", () => startCloudFullProcess(state.cloudConceptId));

    const refreshCloudBtn = make("button", "bp-btn-outline", "↻ Làm mới trạng thái");
    refreshCloudBtn.type = "button";
    refreshCloudBtn.addEventListener("click", () => refreshCloudStatusOnly(state.projectId));

    cloudCtrl.append(cSel, startCloudBtn, refreshCloudBtn);
    cloudHead.append(cloudCopy, cloudCtrl);
    cloudSec.append(cloudHead);

    if (state.cloudMsg) {
      cloudSec.append(make("p", "bp-status", state.cloudMsg));
    }

    const latestRun = state.cloudRuns[0] || null;
    if (latestRun) {
      const rCard = make("div", "bp-cloud-run-card");
      const statusMap = {
        queued: "⏳ Đã xếp hàng trên Cloudflare",
        submitting_image: "🖼️ Đang gửi Ảnh GPT Image 2.5…",
        polling_image: "🖼️ Đang tạo Ảnh GPT Image 2.5 (Cloud Cron tự poll)…",
        submitting_video_720p: "🎬 Đang gửi Video Omni Flash 1.2 (720p 15s)…",
        polling_video_720p: "🎬 Đang render Video Omni Flash 1.2 720p (tắt máy vẫn chạy)…",
        complete: "✅ Hoàn tất Full Process trên Cloud!",
        failed: "❌ Dừng có lỗi"
      };
      const headRow = make("div", "bp-post-tags");
      headRow.append(
        make("span", `bp-tag ${latestRun.status === "complete" ? "is-mint" : latestRun.status === "failed" ? "is-coral" : "is-id"}`, statusMap[latestRun.status] || latestRun.status),
        make("span", "bp-tag is-id", latestRun.conceptId),
        make("span", "bp-tag", latestRun.id),
        make("span", "bp-tag is-mint", `Tổng chi: $${Number(latestRun.totalUsd || 0).toFixed(4)}`)
      );
      rCard.append(headRow);

      const stepRow = make("div", "bp-cloud-steps");
      const imgDone = Boolean(latestRun.image?.assetUrl);
      const vidDone = Boolean(latestRun.video?.assetUrl);
      const qaBadge = latestRun.qaStatus === "passed"
        ? `🛡️ Vision QA PASS (${latestRun.imageQa?.score ?? "?"}/100)`
        : latestRun.qaStatus === "rejected"
          ? `🛑 Vision QA CHẶN (${(latestRun.imageQa?.hardFails || []).join(", ") || "lỗi sản phẩm"})`
          : (latestRun.image?.goldenPromptId ? `⭐ Đã lưu (${latestRun.image.goldenPromptId.slice(0, 10)})` : "Chờ Vision QA");
      [
        ["① Ảnh GPT Image 2.5 (1K)", imgDone ? `✅ Xong ($${latestRun.image.usd ?? "?"})` : (latestRun.image?.jobId ? `⏳ Đang chạy (${latestRun.image.jobId.slice(0, 11)})` : "Chờ")],
        ["② Cổng Vision QA + Golden", qaBadge],
        ["③ Video Omni Flash 720p", latestRun.qaStatus === "rejected" ? "🛑 Đã chặn ($0 tốn video)" : (vidDone ? `✅ Xong ($${latestRun.video.usd ?? "?"})` : (latestRun.video?.jobId ? `⏳ Đang render (${latestRun.video.jobId.slice(0, 11)})` : "Chờ Vision QA PASS"))],
        ["④ Golden Video + Mẫu dựng", latestRun.template ? `🎬 ${latestRun.template.title}` : "Chờ video xong"]
      ].forEach(([t, s]) => {
        const box = make("div", "bp-cloud-step-box");
        box.append(make("strong", "", t), make("small", "", s));
        stepRow.append(box);
      });
      rCard.append(stepRow);

      if (latestRun.errorMessage) {
        rCard.append(make("p", "bp-alert is-critical", `Lỗi: ${latestRun.errorMessage}`));
      }

      if (imgDone || vidDone) {
        const prevRow = make("div", "bp-cloud-media-row");
        if (imgDone) {
          const imBox = make("div", "bp-cloud-media-item");
          const im = new Image();
          im.src = latestRun.image.assetUrl;
          im.alt = `Keyframe ${latestRun.conceptId}`;
          imBox.append(im, make("small", "", `🖼️ Ảnh Keyframe · ${latestRun.image.modelId} (${latestRun.image.resolution})`));
          prevRow.append(imBox);
        }
        if (vidDone) {
          const vBox = make("div", "bp-cloud-media-item");
          const vid = document.createElement("video");
          vid.src = latestRun.video.assetUrl;
          if (latestRun.image?.assetUrl) vid.poster = latestRun.image.assetUrl;
          vid.controls = true;
          vid.playsInline = true;
          vid.preload = "none";
          vBox.append(vid, make("small", "", `🎬 Video Draft · ${latestRun.video.modelId} (${latestRun.video.resolution} · ${latestRun.video.durationS}s)`));
          prevRow.append(vBox);
        }
        rCard.append(prevRow);
      }

      if (Array.isArray(latestRun.logs) && latestRun.logs.length) {
        const logBox = make("div", "bp-cloud-logs");
        latestRun.logs.slice(-5).forEach((l) => {
          const dt = new Date(Number(l.ts) * 1000).toLocaleTimeString("vi-VN");
          logBox.append(make("small", "", `[${dt}] ${l.msg}`));
        });
        rCard.append(logBox);
      }
      cloudSec.append(rCard);
    }
    wrap.append(cloudSec);

    // 7. Golden Prompt Library & Back-Fill Experience Vault (GPT Image 2.5 -> Omni Flash 1.2 720p -> Promote 2K)
    const goldSec = make("section", "bp-section bp-golden-section");
    const goldHead = make("div", "bp-cal-head");
    const goldCopy = make("div");
    goldCopy.append(
      make("h3", "bp-sec-title", `⭐ Thư Viện Golden Prompt & Back-Fill Kinh Nghiệm (${state.goldenEntries.length} bộ JSON đạt chuẩn)`),
      make("p", "bp-sub", "Quy chuẩn chạy hiện tại: Ảnh Keyframe dùng GPT Image 2.5 Flare · Video GĐ 1 test Omni Flash 1.2 (720p ~0.30$/15s) kiểm hình học & nhịp trước → Đạt chuẩn mới lưu Mega/Negative JSON vào thư viện để học kinh nghiệm và nâng cấp 1-click sang GĐ 2 (2K MiniMax H3 / Seedance 2.5 / HappyWan Prime).")
    );
    const goldActions = make("div", "bp-hero-actions");
    const bfBtn = make("button", "bp-btn-primary", state.goldenBusy ? "Đang Back-Fill…" : "🔄 Back-Fill từ Jobs đã đạt ($0)");
    bfBtn.type = "button";
    bfBtn.disabled = state.goldenBusy;
    bfBtn.addEventListener("click", () => runGoldenBackfill());
    goldActions.append(bfBtn);
    goldHead.append(goldCopy, goldActions);
    goldSec.append(goldHead);

    const policyStrip = make("div", "bp-policy-strip");
    [
      ["🖼️ Ảnh Keyframe Mặc Định", "GPT Image 2.5 Flare (APIMart · 1K · ~$0.034/ảnh)"],
      ["🧪 Video GĐ 1 · Test Draft", "Omni Flash 1.2 (APIMart · 720p · ~$0.02/s ≈ $0.30/15s)"],
      ["🚀 Video GĐ 2 · Xuất 2K / Cao Cấp", "MiniMax H3 2K (KIE ~$0.065/s rẻ nhất 2K) · Seedance 2.5 · HappyWan Prime"]
    ].forEach(([k, v]) => {
      const box = make("div", "bp-policy-box");
      box.append(make("strong", "", k), make("small", "", v));
      policyStrip.append(box);
    });
    goldSec.append(policyStrip);

    if (state.goldenStatusMsg) {
      goldSec.append(make("p", "bp-status", state.goldenStatusMsg));
    }

    const passEntries = state.goldenEntries.filter((e) => e.qaVerdict !== "needs_retest");
    const antiCount = state.goldenEntries.length - passEntries.length;
    const gFilterRow = make("div", "bp-filter-pills");
    [
      ["all", `✅ Đạt chuẩn (${passEntries.length})`],
      ["image_verified", `Ảnh GPT Image (${passEntries.filter((e) => e.stageTier === "image_verified").length})`],
      ["720p_verified", `Video 720p Đạt (${passEntries.filter((e) => e.stageTier === "720p_verified").length})`],
      ["2k_or_premium", `Đã nâng 2K / Cao cấp (${passEntries.filter((e) => e.stageTier === "2k_promoted" || e.stageTier === "premium_promoted").length})`],
      ...(antiCount > 0 ? [["needs_retest", `⚠️ Anti-pattern học lỗi (${antiCount})`]] : [])
    ].forEach(([key, lbl]) => {
      const b = make("button", `bp-pill-btn${state.goldenFilter === key ? " is-active" : ""}`, lbl);
      b.type = "button";
      b.addEventListener("click", () => { state.goldenFilter = key; render(); });
      gFilterRow.append(b);
    });
    goldSec.append(gFilterRow);

    const visibleGolden = state.goldenEntries.filter((e) => {
      if (state.goldenFilter === "needs_retest") return e.qaVerdict === "needs_retest";
      if (e.qaVerdict === "needs_retest") return false;
      if (state.goldenFilter === "all") return true;
      if (state.goldenFilter === "2k_or_premium") return e.stageTier === "2k_promoted" || e.stageTier === "premium_promoted";
      return e.stageTier === state.goldenFilter;
    });

    if (!visibleGolden.length) {
      goldSec.append(make("p", "bp-empty", "Chưa có Golden Prompt trong bộ lọc này. Bấm \"🔄 Back-Fill từ Jobs đã đạt ($0)\" để nạp toàn bộ Mega/Negative JSON từ các asset đã chạy thành công."));
    } else {
      const gGrid = make("div", "bp-golden-grid");
      visibleGolden.forEach((entry) => {
        const card = make("article", "bp-golden-card");
        const topTags = make("div", "bp-post-tags");
        const stageLabel = entry.stageTier === "image_verified"
          ? "🖼️ Ảnh Chuẩn"
          : entry.stageTier === "2k_promoted"
            ? "🚀 2K Promoted"
            : entry.stageTier === "premium_promoted"
              ? "🎬 Premium"
              : "🧪 720p Đạt";
        const stageCls = entry.stageTier === "2k_promoted" || entry.stageTier === "premium_promoted" ? "is-mint" : entry.stageTier === "image_verified" ? "is-id" : "is-sku";
        const topTagItems = [
          make("span", `bp-tag ${stageCls}`, stageLabel),
          make("span", "bp-tag is-id", entry.conceptId || "C01"),
          entry.skuCode ? make("span", "bp-tag", entry.skuCode) : null,
          make("span", "bp-tag", `${entry.provider} · ${entry.modelId}`),
          make("span", "bp-tag", entry.resolution || "720p"),
          entry.measuredUsd != null ? make("span", "bp-tag is-mint", `$${Number(entry.measuredUsd).toFixed(4)}`) : null
        ].filter(Boolean);
        topTags.append(...topTagItems);

        card.append(
          topTags,
          make("p", "bp-golden-preview", entry.compiledPromptPreview || entry.notes || "Mega Prompt JSON đã kiểm duyệt"),
          make("small", "bp-post-meta", `S0 refs: [${(entry.referenceSlots || []).join(", ")}] · Tái dùng 2K: ${entry.promotedCount || 0} lần${entry.sourceJobId ? ` · Job: ${entry.sourceJobId.slice(0, 14)}` : ""}`)
        );

        if (Array.isArray(entry.lessonsTags) && entry.lessonsTags.length) {
          const lRow = make("div", "bp-golden-tags");
          entry.lessonsTags.slice(0, 6).forEach((t) => lRow.append(make("span", "bp-lesson-chip", `#${t}`)));
          card.append(lRow);
        }

        const jsonDetails = make("details", "bp-golden-json");
        jsonDetails.append(make("summary", "", "Xem Mega Prompt JSON & Negative Prompt JSON (Back-fill Data)"));
        const pre = make("pre", "bp-golden-pre", JSON.stringify({ megaPrompt: entry.megaPrompt, negativePrompt: entry.negativePrompt }, null, 2));
        jsonDetails.append(pre);
        card.append(jsonDetails);

        const cActions = make("div", "bp-golden-actions");
        if (entry.qaVerdict !== "needs_retest") {
          const promoteBtn = make("button", "bp-btn-primary bp-btn-sm", "🚀 Nâng 2K / Model Cao Cấp");
          promoteBtn.type = "button";
          promoteBtn.addEventListener("click", () => {
            window.dispatchEvent(new CustomEvent("studio:promote-golden-prompt", {
              detail: { entry, preset: { provider: "kie", modelId: "minimax-h3/reference-to-video", resolution: "2K" } }
            }));
          });
          cActions.append(promoteBtn);
        } else {
          cActions.append(make("span", "bp-tag is-coral", "⚠️ Bản học lỗi — không promote 2K"));
        }
        const copyBtn = make("button", "bp-btn-outline bp-btn-sm", "📋 Chép JSON");
        copyBtn.type = "button";
        copyBtn.addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(JSON.stringify({ megaPrompt: entry.megaPrompt, negativePrompt: entry.negativePrompt }, null, 2));
            copyBtn.textContent = "✅ Đã chép";
            setTimeout(() => { copyBtn.textContent = "📋 Chép JSON"; }, 1800);
          } catch {}
        });
        cActions.append(copyBtn);
        card.append(cActions);

        gGrid.append(card);
      });
      goldSec.append(gGrid);
    }
    wrap.append(goldSec);

    mount.append(wrap);
  }

  window.addEventListener("golden-prompts:refresh", (ev) => {
    const pid = ev.detail?.projectId || state.projectId;
    if (pid) fetchPlan(pid);
  });

  window.BrandPerformanceUI = {
    refresh: fetchPlan,
    render
  };
})();
