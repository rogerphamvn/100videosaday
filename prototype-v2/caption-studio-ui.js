(function () {
  "use strict";

  const cacheByProject = new Map();
  const inFlightByProject = new Map();

  const PLATFORM_ORDER = ["tiktok", "facebook_reels", "instagram_reels", "shopee_video", "youtube_shorts"];
  const PLATFORM_META = {
    tiktok: { id: "tiktok", label: "TikTok", fullLabel: "TikTok / TikTok Shop", icon: "🎵" },
    facebook_reels: { id: "facebook_reels", label: "FB Reels", fullLabel: "Facebook Reels", icon: "📘" },
    instagram_reels: { id: "instagram_reels", label: "IG Reels", fullLabel: "Instagram Reels", icon: "📸" },
    shopee_video: { id: "shopee_video", label: "Shopee Video", fullLabel: "Shopee Video", icon: "🛒" },
    youtube_shorts: { id: "youtube_shorts", label: "YT Shorts", fullLabel: "YouTube Shorts", icon: "▶️" }
  };

  const DEFAULT_FRAMEWORKS = [
    { id: "AIDA", name: "AIDA", stages: "Attention → Interest → Desire → Action" },
    { id: "PAS", name: "PAS", stages: "Problem → Agitate → Solution" },
    { id: "PASS", name: "PASS", stages: "Problem → Agitate → Solution → Social Proof" },
    { id: "STORYTELLING", name: "Storytelling", stages: "Hook cảnh thật → Trải nghiệm → Kết quả tự nhiên" },
    { id: "BAB", name: "BAB", stages: "Before → After → Bridge" },
    { id: "FAB", name: "FAB", stages: "Feature → Advantage → Benefit" },
    { id: "HVC", name: "HVC", stages: "Hook → Value → CTA" },
    { id: "OBJECTION_QA", name: "Objection Q&A", stages: "Câu hỏi rào cản → Trả lời S0 → CTA" }
  ];

  const DEFAULT_TONES = [
    { id: "spa_calm", labelVi: "Spa Dịu Ấm · Thư Giãn" },
    { id: "lab_proof", labelVi: "Chuyên Gia Kiểm Chứng Lab" },
    { id: "koc_authentic", labelVi: "KOC Tâm Sự Đời Thực" },
    { id: "direct_response", labelVi: "Chốt Đơn Trực Diện Sắc Nét" },
    { id: "editorial_luxury", labelVi: "Sang Trọng Editorial" },
    { id: "pov_relatable", labelVi: "Hài Hước POV Gần Gũi" }
  ];

  const uiStateByProject = new Map();
  function getUiState(pid) {
    const key = String(pid || "default");
    if (!uiStateByProject.has(key)) {
      uiStateByProject.set(key, {
        playbookOpen: false,
        playbookTab: "frameworks",
        filterVideo: "all",
        filterPlatform: "all",
        onlyGolden: false,
        selectedTargetKey: "",
        selectedFramework: "PASS",
        selectedTone: "spa_calm",
        selectedPlatforms: new Set(PLATFORM_ORDER),
        busyKey: "",
        statusMsg: "",
        statusType: "info",
        openMetricsId: "",
        openGoldenId: "",
        activeGroupTab: {}
      });
    }
    return uiStateByProject.get(key);
  }

  function clean(v) {
    return String(v == null ? "" : v).trim();
  }

  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }

  function platformLabel(pid) {
    const meta = PLATFORM_META[pid];
    return meta ? `${meta.icon} ${meta.label}` : String(pid || "Platform");
  }

  function qaStatusMeta(status) {
    if (status === "golden_verified") return { label: "⭐ Golden Verified", cls: "is-golden" };
    if (status === "cd_approved") return { label: "✅ CD Approved", cls: "is-approved" };
    if (status === "needs_edit") return { label: "✏️ Cần chỉnh", cls: "is-warn" };
    return { label: "📝 Bản nháp", cls: "is-draft" };
  }

  function publishStatusMeta(status) {
    if (status === "published") return { label: "🚀 Đã đăng", cls: "is-published" };
    if (status === "scheduled") return { label: "🕒 Đã lên lịch", cls: "is-scheduled" };
    if (status === "ready_to_post") return { label: "✅ Sẵn sàng đăng", cls: "is-ready" };
    return { label: "Draft", cls: "is-draft" };
  }

  function buildFullCopyText(c) {
    if (clean(c?.fullCaption)) return clean(c.fullCaption);
    const parts = [];
    if (clean(c?.title) && c?.platform === "youtube_shorts") parts.push(clean(c.title));
    if (clean(c?.hookLine)) parts.push(clean(c.hookLine));
    if (clean(c?.bodyText)) parts.push(clean(c.bodyText));
    if (clean(c?.ctaLine)) parts.push(clean(c.ctaLine));
    const tags = Array.isArray(c?.hashtags) ? c.hashtags.filter(Boolean).join(" ") : "";
    if (tags) parts.push(tags);
    return parts.join("\n\n");
  }

  async function copyTextWithFeedback(text, btn, defaultLabel) {
    const value = String(text || "");
    if (!value) return false;
    let copied = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(value);
        copied = true;
      }
    } catch (_) {
      copied = false;
    }
    if (!copied) {
      try {
        const ta = document.createElement("textarea");
        ta.value = value;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch (_) {
        copied = false;
      }
    }
    if (btn) {
      const orig = defaultLabel || btn.textContent;
      btn.textContent = copied ? "✅ Đã chép!" : "⚠️ Không chép được";
      btn.disabled = true;
      setTimeout(() => {
        btn.textContent = orig;
        btn.disabled = false;
      }, 1500);
    }
    return copied;
  }

  function emitUpdated(projectId, data) {
    const pid = clean(projectId);
    if (pid && data) {
      cacheByProject.set(pid, data);
    }
    try {
      window.dispatchEvent(
        new CustomEvent("studio:captions-updated", {
          detail: { projectId: pid, data }
        })
      );
    } catch (_) {}
  }

  async function fetchCaptions(projectId, force) {
    const pid = clean(projectId);
    if (!pid) return null;
    if (!force && cacheByProject.has(pid)) {
      return cacheByProject.get(pid);
    }
    if (!force && inFlightByProject.has(pid)) {
      return inFlightByProject.get(pid);
    }
    const req = (async () => {
      const res = await fetch(`/api/captions?projectId=${encodeURIComponent(pid)}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.ok === false) {
        throw new Error(json.error || `HTTP ${res.status}`);
      }
      cacheByProject.set(pid, json);
      return json;
    })();
    inFlightByProject.set(pid, req);
    try {
      const data = await req;
      return data;
    } finally {
      inFlightByProject.delete(pid);
    }
  }

  async function postJson(url, payload) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload || {})
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.ok === false) {
      throw new Error(json.error || `HTTP ${res.status}`);
    }
    return json;
  }

  function buildTargetOptions(editedVideos, masterPlan, captions) {
    const out = [];
    const seen = new Set();
    (Array.isArray(editedVideos) ? editedVideos : []).forEach((v) => {
      if (!v || !v.id) return;
      const key = `video:${v.id}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({
        key,
        videoId: clean(v.id),
        conceptId: clean(v.conceptId || ""),
        skuCode: clean(v.skuCode || masterPlan?.skus?.[0]?.skuCode || ""),
        label: `🎬 ${clean(v.title || v.titleVi || v.id)}${v.conceptId ? ` · ${v.conceptId}` : ""}`
      });
    });
    const concepts = Array.isArray(masterPlan?.concepts) ? masterPlan.concepts : [];
    concepts.forEach((c) => {
      const cid = clean(c.id || c.conceptId);
      if (!cid) return;
      const key = `concept:${cid}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push({
        key,
        videoId: "",
        conceptId: cid,
        skuCode: clean(c.skuCode || masterPlan?.skus?.[0]?.skuCode || ""),
        label: `💡 ${cid} · ${clean(c.title || c.hook || "Concept")}`.slice(0, 64)
      });
    });
    (Array.isArray(captions) ? captions : []).forEach((c) => {
      const vid = clean(c.videoId);
      const cid = clean(c.conceptId);
      const key = vid ? `video:${vid}` : cid ? `concept:${cid}` : "";
      if (!key || seen.has(key)) return;
      seen.add(key);
      out.push({
        key,
        videoId: vid,
        conceptId: cid,
        skuCode: clean(c.skuCode || ""),
        label: `${vid ? "🎬" : "💡"} ${vid || cid}${cid && vid ? ` · ${cid}` : ""}`
      });
    });
    return out;
  }

  function resolveMediaForCaption(c, editedVideos) {
    const vid = clean(c?.videoId);
    const list = Array.isArray(editedVideos) ? editedVideos : [];
    const matched = vid ? list.find((v) => clean(v.id) === vid) : null;
    return {
      downloadUrl: clean(c?.mediaDownloadUrl || matched?.downloadUrl || ""),
      streamUrl: clean(c?.mediaStreamUrl || matched?.streamUrl || ""),
      naturalFilename: clean(matched?.naturalFilename || ""),
      posterUrl: clean(matched?.posterUrl || matched?.thumbnailUrl || ""),
      title: clean(matched?.title || matched?.titleVi || vid || c?.conceptId || "")
    };
  }

  function renderPlaybookDrawer(uiState, research, onChange) {
    const box = make("div", "cap-playbook-box");
    const frameworks = Array.isArray(research?.frameworks) && research.frameworks.length ? research.frameworks : DEFAULT_FRAMEWORKS;
    const platforms = Array.isArray(research?.platforms) ? research.platforms : [];
    const tones = Array.isArray(research?.tones) && research.tones.length ? research.tones : DEFAULT_TONES;

    const head = make("div", "cap-playbook-head");
    const info = make("div", "cap-playbook-summary");
    info.append(
      make("span", "cap-badge is-research", `📚 Playbook 2025–2026`),
      make(
        "span",
        "cap-playbook-meta",
        `${frameworks.length} Framework · ${platforms.length || 5} Chuẩn Nền Tảng · ${tones.length} Tone${research?.retrievedDate ? ` · Cập nhật ${research.retrievedDate}` : ""}`
      )
    );
    const toggleBtn = make("button", "cap-btn cap-btn-ghost", uiState.playbookOpen ? "▲ Thu gọn Playbook" : "📖 Mở Playbook Nghiên Cứu 2025–2026");
    toggleBtn.type = "button";
    toggleBtn.addEventListener("click", () => {
      uiState.playbookOpen = !uiState.playbookOpen;
      onChange();
    });
    head.append(info, toggleBtn);
    box.append(head);

    if (!uiState.playbookOpen) {
      return box;
    }

    const tabs = make("div", "cap-subtabs");
    [
      ["frameworks", `📐 ${frameworks.length} Framework Viết Caption`],
      ["platforms", `📡 ${platforms.length || 5} Chuẩn Nền Tảng 2025–2026`],
      ["tones", `🎨 ${tones.length} Tone & Mood`]
    ].forEach(([tid, tlabel]) => {
      const b = make("button", `cap-subtab${uiState.playbookTab === tid ? " is-active" : ""}`, tlabel);
      b.type = "button";
      b.addEventListener("click", () => {
        uiState.playbookTab = tid;
        onChange();
      });
      tabs.append(b);
    });
    box.append(tabs);

    const body = make("div", "cap-playbook-grid");
    if (uiState.playbookTab === "frameworks") {
      frameworks.forEach((fw) => {
        const card = make("div", "cap-pb-card");
        card.append(
          make("div", "cap-pb-title", `${clean(fw.id || fw.name)} — ${clean(fw.nameVi || fw.name || fw.id)}`),
          make("div", "cap-pb-line", `Cấu trúc: ${clean(fw.stages || fw.structure || fw.formula || "Hook → Body → CTA")}`)
        );
        if (fw.bestFor || fw.bestForVi) card.append(make("div", "cap-pb-meta", `Phù hợp: ${clean(fw.bestForVi || fw.bestFor)}`));
        const idealLen = fw.idealLengthChars || fw.idealChars || fw.idealCharLength;
        if (idealLen) card.append(make("div", "cap-pb-meta", `Độ dài gợi ý: ${Array.isArray(idealLen) ? `${idealLen[0]}–${idealLen[1]} ký tự` : clean(idealLen)}`));
        if (fw.platformFit) {
          const fit = Array.isArray(fw.platformFit) ? fw.platformFit.map((p) => PLATFORM_META[p]?.label || p).join(", ") : clean(fw.platformFit);
          card.append(make("div", "cap-pb-meta", `Hợp kênh: ${fit}`));
        }
        const hookEx = fw.exampleHookPatternVi || fw.hookPattern || fw.hookExampleVi;
        if (hookEx) card.append(make("div", "cap-pb-hook", `Mẫu Hook: "${clean(hookEx)}"`));
        body.append(card);
      });
    } else if (uiState.playbookTab === "platforms") {
      (platforms.length ? platforms : PLATFORM_ORDER.map((id) => PLATFORM_META[id])).forEach((pf) => {
        const pid = clean(pf.id || pf.platform);
        const card = make("div", "cap-pb-card");
        card.append(make("div", "cap-pb-title", `${PLATFORM_META[pid]?.icon || "📡"} ${clean(pf.label || pf.name || PLATFORM_META[pid]?.fullLabel || pid)}`));
        if (pf.foldChars || pf.aboveTheFoldChars) card.append(make("div", "cap-pb-meta", `Trước nút "Xem thêm": ≤ ${pf.foldChars || pf.aboveTheFoldChars} ký tự`));
        const optLen = pf.optimalChars || pf.optimalLength;
        if (optLen) card.append(make("div", "cap-pb-meta", `Độ dài tối ưu: ${Array.isArray(optLen) ? `${optLen[0]}–${optLen[1]} ký tự` : clean(optLen)}`));
        const hRange = pf.hashtagRange || pf.hashtagRule || pf.hashtagCount;
        if (hRange) card.append(make("div", "cap-pb-meta", `Hashtag chuẩn: ${Array.isArray(hRange) ? `${hRange[0]}–${hRange[1]} hashtag đích` : clean(hRange)}`));
        if (pf.weeklyCadence) card.append(make("div", "cap-pb-meta", `Tần suất tuần: ${clean(pf.weeklyCadence)}`));
        if (pf.seoRuleVi) card.append(make("div", "cap-pb-line", `SEO: ${clean(pf.seoRuleVi)}`));
        if (pf.ctaRuleVi) card.append(make("div", "cap-pb-meta", `CTA: ${clean(pf.ctaRuleVi)}`));
        const redList = Array.isArray(pf.forbiddenPatternsVi) ? pf.forbiddenPatternsVi : (Array.isArray(pf.redLines) ? pf.redLines : []);
        if (redList.length) {
          card.append(make("div", "cap-pb-warn", `Cấm kỵ: ${redList.join(" · ")}`));
        }
        body.append(card);
      });
    } else {
      tones.forEach((tn) => {
        const card = make("div", "cap-pb-card");
        card.append(
          make("div", "cap-pb-title", clean(tn.labelVi || tn.label || tn.name || tn.id)),
          make("div", "cap-pb-line", clean(tn.doVi || tn.descriptionVi || tn.voiceCue || tn.brandFit || "Tone đồng bộ Brand DNA & Voice Preset"))
        );
        if (tn.voiceFit) card.append(make("div", "cap-pb-meta", `Hợp giọng đọc: ${Array.isArray(tn.voiceFit) ? tn.voiceFit.join(", ") : clean(tn.voiceFit)}`));
        if (tn.dontVi || tn.avoidVi) card.append(make("div", "cap-pb-warn", `Tránh: ${clean(tn.dontVi || tn.avoidVi)}`));
        body.append(card);
      });
    }
    box.append(body);
    return box;
  }

  function renderCaptionStudioSection(mountEl, opts) {
    if (!mountEl) return;
    const options = opts || {};
    const pid = clean(options.projectId);
    const uiState = getUiState(pid);
    const editedVideos = Array.isArray(options.editedVideos) ? options.editedVideos : [];
    const masterPlan = options.masterPlan || null;

    if (!pid) {
      mountEl.innerHTML = "";
      mountEl.append(make("div", "cap-empty", "Chọn hoặc tạo Project để mở Caption Studio & Kho Golden Backfill."));
      return;
    }

    const existingData = options.captionData || cacheByProject.get(pid) || null;
    if (!existingData) {
      mountEl.innerHTML = "";
      const shell = make("section", "cap-studio-shell");
      shell.append(make("div", "cap-loading", "⏳ Đang tải Caption Studio, Playbook 2025–2026 & Kho Golden Backfill..."));
      mountEl.append(shell);
      fetchCaptions(pid, false)
        .then((data) => {
          renderCaptionStudioSection(mountEl, Object.assign({}, options, { captionData: data }));
        })
        .catch((err) => {
          mountEl.innerHTML = "";
          const errBox = make("div", "cap-empty is-error", `Không tải được Caption Studio: ${err.message}`);
          const retry = make("button", "cap-btn cap-btn-primary", "Thử tải lại");
          retry.type = "button";
          retry.addEventListener("click", () => renderCaptionStudioSection(mountEl, options));
          errBox.append(retry);
          mountEl.append(errBox);
        });
      return;
    }

    const data = existingData;
    const research = data.research || {};
    const captions = Array.isArray(data.captions) ? data.captions : [];
    const tasteRules = Array.isArray(data.tasteRules) ? data.tasteRules : [];
    const summary = data.summary || {};

    const rerenderWith = (nextData) => {
      if (nextData) emitUpdated(pid, nextData);
      renderCaptionStudioSection(mountEl, Object.assign({}, options, { captionData: nextData || cacheByProject.get(pid) || data }));
    };

    const refreshFromServer = async () => {
      const fresh = await fetchCaptions(pid, true);
      rerenderWith(fresh);
    };

    mountEl.innerHTML = "";
    const shell = make("section", "cap-studio-shell");
    shell.setAttribute("data-caption-studio", "1");

    // Section Header
    const header = make("div", "cap-section-head");
    const headLeft = make("div", "cap-head-title-wrap");
    headLeft.append(
      make("div", "cap-eyebrow", "✍️ CAPTION STUDIO & GOLDEN BACKFILL · 2025–2026"),
      make("h3", "cap-title", "Biên Tập Caption 5 Nền Tảng · Kiểm Duyệt TT 06 · Luật Khẩu Vị Có Rollback"),
      make("p", "cap-sub", "Sinh caption đa kênh từ dữ liệu sản phẩm thật S0, kiểm tra độ dài above-the-fold, lưu bài Golden và trích xuất Luật Khẩu Vị (Prompt Rulebook — không giả mạo train trọng số model).")
    );
    const kpiStrip = make("div", "cap-kpi-strip");
    [
      ["Tổng caption", summary.totalCaptions ?? captions.length],
      ["⭐ Golden đã duyệt", summary.goldenCount ?? captions.filter((c) => c.qaStatus === "golden_verified").length],
      ["✅ Sẵn sàng đăng", summary.readyToPostCount ?? captions.filter((c) => c.publishStatus === "ready_to_post").length],
      ["📊 Có số liệu thật", summary.observedMetricsCount ?? captions.filter((c) => c.observedMetrics).length],
      ["Luật Khẩu Vị", summary.activeTasteRuleVersion || "v1 (base)"]
    ].forEach(([k, v]) => {
      const tile = make("div", "cap-kpi-tile");
      tile.append(make("span", "cap-kpi-val", String(v)), make("span", "cap-kpi-lbl", k));
      kpiStrip.append(tile);
    });
    header.append(headLeft, kpiStrip);
    shell.append(header);

    if (uiState.statusMsg) {
      const banner = make("div", `cap-toast-inline ${uiState.statusType === "error" ? "is-error" : "is-ok"}`, uiState.statusMsg);
      shell.append(banner);
    }

    // A) Deep Research Playbook Drawer
    shell.append(renderPlaybookDrawer(uiState, research, () => rerenderWith(data)));

    // B) 1-Click Multi-Platform Caption Generator
    const genBox = make("div", "cap-generator-card");
    genBox.append(make("div", "cap-card-h", "⚡ Tạo Bộ Caption 5 Nền Tảng ($0)"));
    const targets = buildTargetOptions(editedVideos, masterPlan, captions);
    if (!uiState.selectedTargetKey && targets.length) {
      uiState.selectedTargetKey = targets[0].key;
    }

    const genGrid = make("div", "cap-gen-controls");

    const targetWrap = make("label", "cap-field");
    targetWrap.append(make("span", "cap-field-lbl", "Video / Concept nguồn"));
    const targetSel = make("select", "cap-select");
    if (!targets.length) {
      const opt = make("option", "", "Mặc định Concept C01");
      opt.value = "concept:C01";
      targetSel.append(opt);
    } else {
      targets.forEach((t) => {
        const opt = make("option", "", t.label);
        opt.value = t.key;
        if (t.key === uiState.selectedTargetKey) opt.selected = true;
        targetSel.append(opt);
      });
    }
    targetSel.addEventListener("change", () => {
      uiState.selectedTargetKey = targetSel.value;
    });
    targetWrap.append(targetSel);

    const fwList = Array.isArray(research.frameworks) && research.frameworks.length ? research.frameworks : DEFAULT_FRAMEWORKS;
    const fwWrap = make("label", "cap-field");
    fwWrap.append(make("span", "cap-field-lbl", "Framework viết"));
    const fwSel = make("select", "cap-select");
    fwList.forEach((fw) => {
      const id = clean(fw.id || fw.name);
      const opt = make("option", "", `${id} — ${clean(fw.stages || fw.name || id)}`.slice(0, 56));
      opt.value = id;
      if (id === uiState.selectedFramework) opt.selected = true;
      fwSel.append(opt);
    });
    fwSel.addEventListener("change", () => {
      uiState.selectedFramework = fwSel.value;
    });
    fwWrap.append(fwSel);

    const toneList = Array.isArray(research.tones) && research.tones.length ? research.tones : DEFAULT_TONES;
    const toneWrap = make("label", "cap-field");
    toneWrap.append(make("span", "cap-field-lbl", "Tone & Mood"));
    const toneSel = make("select", "cap-select");
    toneList.forEach((tn) => {
      const id = clean(tn.id || tn.toneMood);
      const opt = make("option", "", clean(tn.labelVi || tn.label || id));
      opt.value = id;
      if (id === uiState.selectedTone) opt.selected = true;
      toneSel.append(opt);
    });
    toneSel.addEventListener("change", () => {
      uiState.selectedTone = toneSel.value;
    });
    toneWrap.append(toneSel);

    genGrid.append(targetWrap, fwWrap, toneWrap);
    genBox.append(genGrid);

    const platRow = make("div", "cap-gen-platforms");
    platRow.append(make("span", "cap-field-lbl", "Nền tảng đích:"));
    const platChecks = make("div", "cap-check-pills");
    PLATFORM_ORDER.forEach((platId) => {
      const lbl = make("label", `cap-check-pill${uiState.selectedPlatforms.has(platId) ? " is-checked" : ""}`);
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = uiState.selectedPlatforms.has(platId);
      cb.addEventListener("change", () => {
        if (cb.checked) uiState.selectedPlatforms.add(platId);
        else uiState.selectedPlatforms.delete(platId);
        lbl.classList.toggle("is-checked", cb.checked);
      });
      lbl.append(cb, make("span", "", platformLabel(platId)));
      platChecks.append(lbl);
    });

    const genBtn = make(
      "button",
      "cap-btn cap-btn-primary",
      uiState.busyKey === "generate" ? "⏳ Đang sinh caption..." : "✍️ Tạo Bộ Caption 5 Nền Tảng ($0)"
    );
    genBtn.type = "button";
    genBtn.disabled = uiState.busyKey === "generate";
    genBtn.addEventListener("click", async () => {
      const platforms = Array.from(uiState.selectedPlatforms);
      if (!platforms.length) {
        uiState.statusMsg = "Chọn ít nhất 1 nền tảng trước khi tạo caption.";
        uiState.statusType = "error";
        rerenderWith(data);
        return;
      }
      const chosen = targets.find((t) => t.key === uiState.selectedTargetKey) || { videoId: "", conceptId: "C01", skuCode: "" };
      uiState.busyKey = "generate";
      uiState.statusMsg = "";
      rerenderWith(data);
      try {
        await postJson("/api/captions/generate", {
          projectId: pid,
          videoId: chosen.videoId || undefined,
          conceptId: chosen.conceptId || undefined,
          skuCode: chosen.skuCode || undefined,
          platforms,
          frameworkId: uiState.selectedFramework,
          toneMood: uiState.selectedTone
        });
        uiState.busyKey = "";
        uiState.statusMsg = `✅ Đã tạo bộ caption (${platforms.length} nền tảng · ${uiState.selectedFramework}).`;
        uiState.statusType = "ok";
        await refreshFromServer();
      } catch (err) {
        uiState.busyKey = "";
        uiState.statusMsg = `Lỗi sinh caption: ${err.message}`;
        uiState.statusType = "error";
        rerenderWith(data);
      }
    });

    platRow.append(platChecks, genBtn);
    genBox.append(platRow);
    shell.append(genBox);

    // C) Multi-Platform Caption & Publishing Pack Cards
    const filterBar = make("div", "cap-filter-bar");
    const vidGroup = make("div", "cap-filter-group");
    vidGroup.append(make("span", "cap-filter-lbl", "Video / Concept:"));
    const filterKeys = new Map();
    filterKeys.set("all", "Tất cả");
    captions.forEach((c) => {
      const k = clean(c.conceptId || c.videoId);
      if (k && !filterKeys.has(k)) filterKeys.set(k, k);
    });
    filterKeys.forEach((lbl, k) => {
      const b = make("button", `cap-chip${uiState.filterVideo === k ? " is-active" : ""}`, lbl);
      b.type = "button";
      b.addEventListener("click", () => {
        uiState.filterVideo = k;
        rerenderWith(data);
      });
      vidGroup.append(b);
    });

    const platGroup = make("div", "cap-filter-group");
    platGroup.append(make("span", "cap-filter-lbl", "Nền tảng:"));
    [["all", "Tất cả"], ...PLATFORM_ORDER.map((id) => [id, PLATFORM_META[id].label])].forEach(([pk, pl]) => {
      const b = make("button", `cap-chip${uiState.filterPlatform === pk ? " is-active" : ""}`, pl);
      b.type = "button";
      b.addEventListener("click", () => {
        uiState.filterPlatform = pk;
        rerenderWith(data);
      });
      platGroup.append(b);
    });

    const goldenToggle = make("button", `cap-chip is-golden-chip${uiState.onlyGolden ? " is-active" : ""}`, "⭐ Chỉ Golden");
    goldenToggle.type = "button";
    goldenToggle.addEventListener("click", () => {
      uiState.onlyGolden = !uiState.onlyGolden;
      rerenderWith(data);
    });
    platGroup.append(goldenToggle);

    filterBar.append(vidGroup, platGroup);
    shell.append(filterBar);

    const filtered = captions.filter((c) => {
      if (uiState.filterVideo !== "all") {
        if (clean(c.conceptId) !== uiState.filterVideo && clean(c.videoId) !== uiState.filterVideo) return false;
      }
      if (uiState.filterPlatform !== "all" && clean(c.platform) !== uiState.filterPlatform) return false;
      if (uiState.onlyGolden && clean(c.qaStatus) !== "golden_verified") return false;
      return true;
    });

    const cardsWrap = make("div", "cap-cards-grid");
    if (!filtered.length) {
      cardsWrap.append(make("div", "cap-empty", "Chưa có caption khớp bộ lọc. Bấm '✍️ Tạo Bộ Caption 5 Nền Tảng ($0)' ở trên để khởi tạo."));
    } else {
      filtered.forEach((c) => {
        const card = make("article", `cap-card${c.qaStatus === "golden_verified" ? " is-golden-card" : ""}`);
        const top = make("div", "cap-card-top");
        const badges = make("div", "cap-badges");
        badges.append(
          make("span", `cap-badge is-platform`, platformLabel(c.platform)),
          make("span", "cap-badge is-fw", clean(c.frameworkId || "PAS")),
          make("span", "cap-badge is-tone", clean(c.toneMood || "warm")),
          make("span", "cap-badge is-chars", `${c.charCount ?? buildFullCopyText(c).length} ký tự`)
        );
        if (c.conceptId || c.videoId) {
          badges.append(make("span", "cap-badge is-ref", clean(c.conceptId || c.videoId)));
        }

        const lint = c.platformLint || {};
        const lintOk = lint.pass !== false;
        const lintMsg = lintOk
          ? "✅ Chuẩn TT 06 · S0 · Nền tảng"
          : `⚠️ ${[...(lint.tt06Violations || []), ...(lint.s0BlockedHits || []), ...(lint.platformErrors || []), ...(lint.platformWarnings || [])].slice(0, 2).join("; ") || "Cần rà lại chuẩn"}`;
        const lintEl = make("span", `cap-badge ${lintOk ? "is-lint-ok" : "is-lint-warn"}`, lintMsg);
        if (!lintOk) lintEl.title = lintMsg;

        const qaM = qaStatusMeta(c.qaStatus);
        const pubM = publishStatusMeta(c.publishStatus);
        const statusGroup = make("div", "cap-status-pills");
        statusGroup.append(lintEl, make("span", `cap-badge ${qaM.cls}`, qaM.label), make("span", `cap-badge ${pubM.cls}`, pubM.label));
        top.append(badges, statusGroup);
        card.append(top);

        // Copy-ready body box
        const preview = make("div", "cap-preview-box");
        if (clean(c.title)) {
          preview.append(make("div", "cap-preview-title", `Tiêu đề: ${clean(c.title)}`));
        }
        if (clean(c.hookLine)) {
          const hk = make("div", "cap-preview-hook");
          hk.append(make("span", "cap-fold-tag", "ABOVE THE FOLD"), make("strong", "", clean(c.hookLine)));
          preview.append(hk);
        }
        if (clean(c.bodyText)) {
          preview.append(make("div", "cap-preview-body", clean(c.bodyText)));
        }
        if (clean(c.ctaLine)) {
          preview.append(make("div", "cap-preview-cta", clean(c.ctaLine)));
        }
        if (Array.isArray(c.hashtags) && c.hashtags.length) {
          preview.append(make("div", "cap-preview-tags", c.hashtags.join(" ")));
        }
        if (Array.isArray(c.seoKeywords) && c.seoKeywords.length) {
          preview.append(make("div", "cap-preview-seo", `SEO: ${c.seoKeywords.join(" · ")}`));
        }
        card.append(preview);

        if (clean(c.publishingTipVi)) {
          card.append(make("div", "cap-tip-line", `💡 Mẹo đăng bài: ${clean(c.publishingTipVi)}`));
        }

        if (c.observedMetrics) {
          const m = c.observedMetrics;
          card.append(
            make(
              "div",
              "cap-observed-strip",
              `📊 Chỉ số thực tế sau khi đăng (tách biệt bản nháp): ${Number(m.views || 0).toLocaleString("vi-VN")} views · CTR ${m.ctrPct ?? 0}% · ${m.saves ?? 0} lưu · ${m.comments ?? 0} cmt · ${m.orders ?? 0} đơn${m.note ? ` — ${m.note}` : ""}`
            )
          );
        }

        const actions = make("div", "cap-card-actions");
        const copyBtn = make("button", "cap-btn cap-btn-primary", "📋 Chép Full Caption");
        copyBtn.type = "button";
        copyBtn.addEventListener("click", () => copyTextWithFeedback(buildFullCopyText(c), copyBtn, "📋 Chép Full Caption"));
        actions.append(copyBtn);

        const mediaInfo = resolveMediaForCaption(c, editedVideos);
        if (mediaInfo.downloadUrl || mediaInfo.streamUrl) {
          const dlLink = make("a", "cap-btn cap-btn-ghost", "⬇️ Tải Video MP4");
          const rawHref = mediaInfo.downloadUrl || mediaInfo.streamUrl;
          dlLink.href = rawHref.includes("download=1") ? rawHref : rawHref + (rawHref.includes("?") ? "&download=1" : "?download=1");
          dlLink.setAttribute("download", mediaInfo.naturalFilename || "");
          if (mediaInfo.naturalFilename) dlLink.title = `Tải sạch metadata (${mediaInfo.naturalFilename})`;
          dlLink.target = "_blank";
          dlLink.rel = "noopener";
          actions.append(dlLink);
        }

        const nextPub = c.publishStatus === "published" ? "ready_to_post" : c.publishStatus === "ready_to_post" ? "published" : "ready_to_post";
        const pubBtnLabel =
          c.publishStatus === "published"
            ? "✅ Đã đăng (Chuyển Sẵn sàng)"
            : c.publishStatus === "ready_to_post"
              ? "🚀 Đánh dấu Đã đăng"
              : "✅ Đánh dấu Sẵn sàng đăng";
        const pubBtn = make("button", "cap-btn cap-btn-ghost", pubBtnLabel);
        pubBtn.type = "button";
        pubBtn.addEventListener("click", async () => {
          pubBtn.disabled = true;
          try {
            await postJson("/api/captions/approve", {
              projectId: pid,
              captionId: c.id,
              qaStatus: c.qaStatus === "golden_verified" ? "golden_verified" : "cd_approved",
              publishStatus: nextPub,
              approvedBy: "marketing_staff_reviewer"
            });
            uiState.statusMsg = `✅ Đã cập nhật trạng thái đăng cho ${platformLabel(c.platform)}.`;
            uiState.statusType = "ok";
            await refreshFromServer();
          } catch (err) {
            pubBtn.disabled = false;
            uiState.statusMsg = `Lỗi cập nhật trạng thái: ${err.message}`;
            uiState.statusType = "error";
            rerenderWith(data);
          }
        });
        actions.append(pubBtn);

        const goldenBtn = make("button", `cap-btn ${c.qaStatus === "golden_verified" ? "cap-btn-golden-on" : "cap-btn-ghost"}`, "⭐ Duyệt Golden (Backfill)");
        goldenBtn.type = "button";
        goldenBtn.addEventListener("click", () => {
          uiState.openGoldenId = uiState.openGoldenId === c.id ? "" : c.id;
          rerenderWith(data);
        });
        actions.append(goldenBtn);

        const metBtn = make("button", "cap-btn cap-btn-ghost", "📊 Ghi Chỉ Số Thực Tế");
        metBtn.type = "button";
        metBtn.addEventListener("click", () => {
          uiState.openMetricsId = uiState.openMetricsId === c.id ? "" : c.id;
          rerenderWith(data);
        });
        actions.append(metBtn);
        card.append(actions);

        // Inline Golden Backfill Note Form
        if (uiState.openGoldenId === c.id) {
          const gForm = make("form", "cap-inline-form");
          gForm.append(make("div", "cap-inline-title", "⭐ Duyệt vào Kho Golden (Backfill Prompt Rulebook)"));
          const noteInput = make("input", "cap-input");
          noteInput.type = "text";
          noteInput.placeholder = "Ghi chú khẩu vị / lý do bài này đạt Golden (VD: Hook cảnh thật + CTA nhẹ...)";
          noteInput.value = clean(c.finetuneNotes || "");
          const submitG = make("button", "cap-btn cap-btn-primary", "Lưu & Duyệt Golden");
          submitG.type = "submit";
          gForm.append(noteInput, submitG);
          gForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            submitG.disabled = true;
            try {
              await postJson("/api/captions/approve", {
                projectId: pid,
                captionId: c.id,
                qaStatus: "golden_verified",
                publishStatus: c.publishStatus === "draft" ? "ready_to_post" : c.publishStatus,
                approvedBy: "cd_owner_review",
                finetuneNotes: noteInput.value.trim()
              });
              uiState.openGoldenId = "";
              uiState.statusMsg = "⭐ Đã duyệt caption vào Kho Golden Backfill.";
              uiState.statusType = "ok";
              await refreshFromServer();
            } catch (err) {
              submitG.disabled = false;
              uiState.statusMsg = `Lỗi duyệt Golden: ${err.message}`;
              uiState.statusType = "error";
              rerenderWith(data);
            }
          });
          card.append(gForm);
        }

        // Inline Observed Metrics Form
        if (uiState.openMetricsId === c.id) {
          const mForm = make("form", "cap-inline-form is-metrics");
          mForm.append(make("div", "cap-inline-title", "📊 Chỉ số thực tế sau khi đăng — tách biệt với bản nháp (Manual Observed Metrics)"));
          const mGrid = make("div", "cap-metrics-grid");
          const curM = c.observedMetrics || {};
          const mkNum = (lbl, val, step) => {
            const w = make("label", "cap-m-field");
            w.append(make("span", "", lbl));
            const inp = make("input", "cap-input");
            inp.type = "number";
            inp.min = "0";
            if (step) inp.step = step;
            inp.value = val != null ? String(val) : "0";
            w.append(inp);
            return { w, inp };
          };
          const fViews = mkNum("Views", curM.views ?? 0);
          const fCtr = mkNum("CTR %", curM.ctrPct ?? 0, "0.1");
          const fSaves = mkNum("Lưu", curM.saves ?? 0);
          const fCmts = mkNum("Bình luận", curM.comments ?? 0);
          const fShares = mkNum("Chia sẻ", curM.shares ?? 0);
          const fOrders = mkNum("Đơn hàng", curM.orders ?? 0);
          const noteWrap = make("label", "cap-m-field is-wide");
          noteWrap.append(make("span", "", "Ghi chú thực tế"));
          const noteInp = make("input", "cap-input");
          noteInp.type = "text";
          noteInp.placeholder = "VD: Tự chạy organic 48h sau khi đăng TikTok";
          noteInp.value = clean(curM.note || "");
          noteWrap.append(noteInp);

          mGrid.append(fViews.w, fCtr.w, fSaves.w, fCmts.w, fShares.w, fOrders.w, noteWrap);
          const submitM = make("button", "cap-btn cap-btn-primary", "💾 Lưu Chỉ Số Thực Tế");
          submitM.type = "submit";
          mForm.append(mGrid, submitM);
          mForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            submitM.disabled = true;
            try {
              await postJson("/api/captions/metrics", {
                projectId: pid,
                captionId: c.id,
                views: Number(fViews.inp.value || 0),
                ctrPct: Number(fCtr.inp.value || 0),
                saves: Number(fSaves.inp.value || 0),
                comments: Number(fCmts.inp.value || 0),
                shares: Number(fShares.inp.value || 0),
                orders: Number(fOrders.inp.value || 0),
                sourceOrigin: "manual_entry",
                note: noteInp.value.trim()
              });
              uiState.openMetricsId = "";
              uiState.statusMsg = "📊 Đã lưu chỉ số thực tế sau khi đăng.";
              uiState.statusType = "ok";
              await refreshFromServer();
            } catch (err) {
              submitM.disabled = false;
              uiState.statusMsg = `Lỗi lưu chỉ số: ${err.message}`;
              uiState.statusType = "error";
              rerenderWith(data);
            }
          });
          card.append(mForm);
        }

        cardsWrap.append(card);
      });
    }
    shell.append(cardsWrap);

    // D) Kho Golden Backfill & Luật Khẩu Vị Có Rollback (Prompt Rulebook)
    const backfillSec = make("div", "cap-backfill-panel");
    const bfHead = make("div", "cap-bf-head");
    const bfTitleWrap = make("div", "");
    bfTitleWrap.append(
      make("h4", "cap-bf-title", "⭐ Kho Golden Backfill & Luật Khẩu Vị Có Rollback (Prompt Rulebook)"),
      make("p", "cap-bf-sub", "Hệ thống trích xuất quy tắc viết từ các bài Golden & chỉ số thực tế vào Prompt Rulebook có phiên bản (không tự ý sửa trọng số model; mọi luật đề xuất đều cần người duyệt kích hoạt và có thể rollback).")
    );
    const bfBtns = make("div", "cap-bf-actions");
    const proposeBtn = make("button", "cap-btn cap-btn-primary", "🔄 Trích Xuất Luật Khẩu Vị Mới (Backfill)");
    proposeBtn.type = "button";
    proposeBtn.addEventListener("click", async () => {
      proposeBtn.disabled = true;
      try {
        await postJson("/api/captions/backfill", {
          projectId: pid,
          action: "propose_rule",
          proposedBy: "caption_studio_ui"
        });
        uiState.statusMsg = "🔄 Đã trích xuất bản đề xuất Luật Khẩu Vị mới (chờ Owner/CD duyệt kích hoạt).";
        uiState.statusType = "ok";
        await refreshFromServer();
      } catch (err) {
        proposeBtn.disabled = false;
        uiState.statusMsg = `Lỗi backfill: ${err.message}`;
        uiState.statusType = "error";
        rerenderWith(data);
      }
    });

    const jsonlLink = make("a", "cap-btn cap-btn-ghost", "📥 Tải Tập Fine-Tune / Backfill (.jsonl)");
    jsonlLink.href = `/api/captions/export-finetune?projectId=${encodeURIComponent(pid)}&format=jsonl`;
    jsonlLink.setAttribute("download", `captions-golden-backfill-${pid}.jsonl`);
    bfBtns.append(proposeBtn, jsonlLink);
    bfHead.append(bfTitleWrap, bfBtns);
    backfillSec.append(bfHead);

    const rulesList = make("div", "cap-rules-list");
    if (!tasteRules.length) {
      rulesList.append(make("div", "cap-empty", "Chưa có phiên bản Luật Khẩu Vị nào. Hãy duyệt ⭐ Golden cho 1–2 caption rồi bấm Trích Xuất Luật Khẩu Vị Mới."));
    } else {
      tasteRules.forEach((rule) => {
        const row = make("div", `cap-rule-card${rule.status === "active" ? " is-active" : rule.status === "proposed" ? " is-proposed" : ""}`);
        const top = make("div", "cap-rule-top");
        top.append(
          make("strong", "", `${clean(rule.versionId || rule.id)}`),
          make(
            "span",
            `cap-badge ${rule.status === "active" ? "is-approved" : rule.status === "proposed" ? "is-golden" : "is-draft"}`,
            rule.status === "active" ? "● Đang kích hoạt" : rule.status === "proposed" ? "⏳ Đề xuất (chờ duyệt)" : "Đã lưu trữ"
          )
        );
        const gCount = rule.evalSummary?.goldenCount ?? rule.ruleDelta?.evidenceCount ?? rule.goldenCount;
        if (gCount != null) top.append(make("span", "cap-badge is-chars", `${gCount} bài Golden`));
        if (rule.parentVersionId) top.append(make("span", "cap-badge is-draft", `Từ ${rule.parentVersionId}`));
        row.append(top);
        const delta = rule.ruleDelta || {};
        const deltaParts = [];
        if (delta.avgWinningHookChars) deltaParts.push(`Độ dài hook thắng TB: ~${delta.avgWinningHookChars} ký tự`);
        if (delta.preferredFrameworksByPlatform && Object.keys(delta.preferredFrameworksByPlatform).length) {
          deltaParts.push(`Framework ưu tiên: ${Object.entries(delta.preferredFrameworksByPlatform).map(([p, f]) => `${PLATFORM_META[p]?.label || p}=${f}`).join(", ")}`);
        }
        if (Array.isArray(delta.topCleanHashtags) && delta.topCleanHashtags.length) {
          deltaParts.push(`Hashtag sạch nổi bật: ${delta.topCleanHashtags.slice(0, 5).join(" ")}`);
        }
        const summaryText = clean(rule.evalSummary?.summaryVi || rule.summaryVi || deltaParts.join(" · ") || (Array.isArray(rule.rules) ? rule.rules.join(" · ") : rule.promptPatch || ""));
        if (summaryText) row.append(make("div", "cap-rule-body", summaryText));

        const rActions = make("div", "cap-rule-actions");
        if (rule.status === "proposed") {
          const actBtn = make("button", "cap-btn cap-btn-primary", "✅ Duyệt & Kích Hoạt Luật");
          actBtn.type = "button";
          actBtn.addEventListener("click", async () => {
            actBtn.disabled = true;
            try {
              await postJson("/api/captions/backfill", {
                projectId: pid,
                action: "activate_rule",
                versionId: rule.versionId || rule.id,
                approvedBy: "owner_cd_approver"
              });
              uiState.statusMsg = `✅ Đã kích hoạt Luật Khẩu Vị ${clean(rule.versionId || rule.id)}.`;
              uiState.statusType = "ok";
              await refreshFromServer();
            } catch (err) {
              actBtn.disabled = false;
              uiState.statusMsg = `Lỗi kích hoạt luật: ${err.message}`;
              uiState.statusType = "error";
              rerenderWith(data);
            }
          });
          rActions.append(actBtn);
        }
        if (rule.status === "active" && rule.parentVersionId) {
          const rbBtn = make("button", "cap-btn cap-btn-ghost", `↩ Rollback Về ${rule.parentVersionId}`);
          rbBtn.type = "button";
          rbBtn.addEventListener("click", async () => {
            rbBtn.disabled = true;
            try {
              await postJson("/api/captions/backfill", {
                projectId: pid,
                action: "rollback_rule",
                versionId: rule.versionId || rule.id
              });
              uiState.statusMsg = `↩ Đã rollback Luật Khẩu Vị về ${clean(rule.parentVersionId)}.`;
              uiState.statusType = "ok";
              await refreshFromServer();
            } catch (err) {
              rbBtn.disabled = false;
              uiState.statusMsg = `Lỗi rollback: ${err.message}`;
              uiState.statusType = "error";
              rerenderWith(data);
            }
          });
          rActions.append(rbBtn);
        }
        if (rActions.childNodes.length) row.append(rActions);
        rulesList.append(row);
      });
    }
    backfillSec.append(rulesList);
    shell.append(backfillSec);

    mountEl.append(shell);
  }

  function groupCaptionsForPublishing(captions, editedVideos) {
    const groups = new Map();
    const vidMap = new Map();
    (Array.isArray(editedVideos) ? editedVideos : []).forEach((v) => {
      if (v && v.id) vidMap.set(clean(v.id), v);
    });

    const ensureGroup = (key, seed) => {
      if (!groups.has(key)) {
        const v = vidMap.get(clean(seed.videoId)) || null;
        groups.set(key, {
          groupKey: key,
          videoId: clean(seed.videoId || v?.id || ""),
          conceptId: clean(seed.conceptId || v?.conceptId || ""),
          skuCode: clean(seed.skuCode || v?.skuCode || ""),
          title: clean(v?.titleVi || seed.conceptId || seed.videoId || "Asset"),
          mediaStreamUrl: clean(seed.mediaStreamUrl || v?.streamUrl || ""),
          mediaDownloadUrl: clean(seed.mediaDownloadUrl || v?.downloadUrl || ""),
          naturalFilename: clean(v?.naturalFilename || ""),
          posterUrl: clean(v?.posterUrl || v?.thumbnailUrl || ""),
          byPlatform: {}
        });
      }
      return groups.get(key);
    };

    (Array.isArray(captions) ? captions : []).forEach((c) => {
      const key = clean(c.videoId || c.conceptId || "GENERAL");
      const g = ensureGroup(key, c);
      if (c.mediaStreamUrl && !g.mediaStreamUrl) g.mediaStreamUrl = clean(c.mediaStreamUrl);
      if (c.mediaDownloadUrl && !g.mediaDownloadUrl) g.mediaDownloadUrl = clean(c.mediaDownloadUrl);
      const pid = clean(c.platform || "tiktok");
      g.byPlatform[pid] = c;
    });

    return Array.from(groups.values());
  }

  function renderSocialPublishPackPanel(mountEl, opts) {
    if (!mountEl) return;
    const options = opts || {};
    const pid = clean(options.projectId);
    const isStandalone = Boolean(options.isStandalone);
    const uiState = getUiState(pid);
    const editedVideos = Array.isArray(options.editedVideos) ? options.editedVideos : [];
    const sourceImages = Array.isArray(options.projectMedia?.sourceImages) ? options.projectMedia.sourceImages : [];
    const cached = !isStandalone && pid ? cacheByProject.get(pid) : null;
    const captions = Array.isArray(options.captions) && options.captions.length ? options.captions : cached?.captions || [];
    const groups = groupCaptionsForPublishing(captions, editedVideos);

    mountEl.innerHTML = "";
    const wrap = make("div", "sp-pub-pack");

    const topBar = make("div", "sp-pub-head");
    const hLeft = make("div", "");
    hLeft.append(
      make("h3", "sp-pub-title", "✍️ Gói Đăng Kênh (Caption 5 Nền Tảng + Video/Ảnh Đi Kèm)"),
      make("p", "sp-pub-sub", "Mỗi Video/Concept đã gom đủ caption cho TikTok, Facebook Reels, Instagram Reels, Shopee Video và YouTube Shorts — bấm Tab nền tảng để chép hoặc đánh dấu Đã Đăng / Golden.")
    );
    topBar.append(hLeft, make("span", "sp-pub-mcp-badge", "🔌 Sẵn sàng MCP Auto-Publish"));
    wrap.append(topBar);

    if (!groups.length) {
      wrap.append(
        make(
          "div",
          "sp-pub-empty",
          "Chưa có bộ caption nào trong Gói Đăng Kênh. Hãy vào Tab 01 (Brand Performance → ✍️ Caption & Backfill) để tạo bộ caption 5 nền tảng."
        )
      );
      mountEl.append(wrap);
      return;
    }

    groups.forEach((g) => {
      const availPlatforms = PLATFORM_ORDER.filter((p) => Boolean(g.byPlatform[p]));
      const activePlat =
        uiState.activeGroupTab[g.groupKey] && g.byPlatform[uiState.activeGroupTab[g.groupKey]]
          ? uiState.activeGroupTab[g.groupKey]
          : availPlatforms[0] || PLATFORM_ORDER[0];
      uiState.activeGroupTab[g.groupKey] = activePlat;

      const card = make("section", "sp-pub-card");
      // Left Column: Video / Photo Poster + Download
      const left = make("div", "sp-pub-media");
      const fallbackImg = g.posterUrl || (sourceImages[0] && (sourceImages[0].previewUrl || sourceImages[0].url)) || "";
      if (g.mediaStreamUrl && !isStandalone) {
        const vidEl = document.createElement("video");
        vidEl.className = "sp-pub-video";
        vidEl.src = g.mediaStreamUrl;
        if (fallbackImg) vidEl.poster = fallbackImg;
        vidEl.controls = true;
        vidEl.preload = "metadata";
        vidEl.playsInline = true;
        left.append(vidEl);
      } else if (fallbackImg) {
        const imgEl = document.createElement("img");
        imgEl.className = "sp-pub-poster";
        imgEl.src = fallbackImg;
        imgEl.alt = g.title;
        left.append(imgEl);
      } else {
        left.append(make("div", "sp-pub-poster-placeholder", g.videoId ? `🎬 ${g.videoId}` : `💡 ${g.conceptId || "Concept"}`));
      }

      const tagRow = make("div", "sp-pub-tags");
      if (g.conceptId) tagRow.append(make("span", "sp-pub-tag", g.conceptId));
      if (g.skuCode) tagRow.append(make("span", "sp-pub-tag", g.skuCode));
      tagRow.append(make("span", "sp-pub-tag is-mcp", "🔌 MCP Ready"));
      left.append(make("div", "sp-pub-media-title", g.title), tagRow);

      const mediaBtns = make("div", "sp-pub-media-links");
      if (g.mediaDownloadUrl) {
        const dl = make("a", "cap-btn cap-btn-ghost", "⬇️ Tải Video MP4");
        dl.href = g.mediaDownloadUrl.includes("download=1") ? g.mediaDownloadUrl : g.mediaDownloadUrl + (g.mediaDownloadUrl.includes("?") ? "&download=1" : "?download=1");
        dl.setAttribute("download", g.naturalFilename || "");
        if (g.naturalFilename) dl.title = `Tải sạch metadata (${g.naturalFilename})`;
        dl.target = "_blank";
        dl.rel = "noopener";
        mediaBtns.append(dl);
      }
      if (g.mediaStreamUrl) {
        const openV = make("a", "cap-btn cap-btn-ghost", "↗ Xem Video");
        openV.href = g.mediaStreamUrl;
        openV.target = "_blank";
        openV.rel = "noopener";
        mediaBtns.append(openV);
      }
      if (!g.mediaDownloadUrl && sourceImages.length) {
        const s0Link = make("a", "cap-btn cap-btn-ghost", "🖼️ Tải Ảnh S0");
        s0Link.href = sourceImages[0].url || sourceImages[0].previewUrl || "#";
        s0Link.setAttribute("download", "");
        s0Link.target = "_blank";
        s0Link.rel = "noopener";
        mediaBtns.append(s0Link);
      }
      left.append(mediaBtns);

      // Right Column: 5-Platform Tab Switcher + Active Caption
      const right = make("div", "sp-pub-content");
      const tabs = make("div", "sp-pub-tabs");
      PLATFORM_ORDER.forEach((platId) => {
        const hasCap = Boolean(g.byPlatform[platId]);
        const btn = make("button", `sp-pub-tab${activePlat === platId ? " is-active" : ""}${hasCap ? "" : " is-empty"}`, platformLabel(platId));
        btn.type = "button";
        btn.disabled = !hasCap;
        btn.addEventListener("click", () => {
          uiState.activeGroupTab[g.groupKey] = platId;
          renderSocialPublishPackPanel(mountEl, options);
        });
        tabs.append(btn);
      });
      right.append(tabs);

      const cap = g.byPlatform[activePlat];
      if (!cap) {
        right.append(make("div", "sp-pub-empty", "Nền tảng này chưa có caption cho clip này."));
      } else {
        const metaRow = make("div", "sp-pub-cap-meta");
        metaRow.append(
          make("span", "cap-badge is-fw", clean(cap.frameworkId || "PAS")),
          make("span", "cap-badge is-tone", clean(cap.toneMood || "warm")),
          make("span", "cap-badge is-chars", `${cap.charCount ?? buildFullCopyText(cap).length} ký tự`),
          make("span", `cap-badge ${cap.platformLint?.pass !== false ? "is-lint-ok" : "is-lint-warn"}`, cap.platformLint?.pass !== false ? "✅ Fold & TT 06 OK" : "⚠️ Kiểm tra fold/luật"),
          make("span", `cap-badge ${qaStatusMeta(cap.qaStatus).cls}`, qaStatusMeta(cap.qaStatus).label),
          make("span", `cap-badge ${publishStatusMeta(cap.publishStatus).cls}`, publishStatusMeta(cap.publishStatus).label)
        );
        right.append(metaRow);

        const capBox = make("div", "cap-preview-box");
        if (clean(cap.title)) capBox.append(make("div", "cap-preview-title", clean(cap.title)));
        if (clean(cap.hookLine)) {
          const hk = make("div", "cap-preview-hook");
          hk.append(make("span", "cap-fold-tag", "HOOK"), make("strong", "", clean(cap.hookLine)));
          capBox.append(hk);
        }
        if (clean(cap.bodyText)) capBox.append(make("div", "cap-preview-body", clean(cap.bodyText)));
        if (clean(cap.ctaLine)) capBox.append(make("div", "cap-preview-cta", clean(cap.ctaLine)));
        if (Array.isArray(cap.hashtags) && cap.hashtags.length) {
          capBox.append(make("div", "cap-preview-tags", cap.hashtags.join(" ")));
        }
        right.append(capBox);

        if (clean(cap.publishingTipVi)) {
          right.append(make("div", "cap-tip-line", `💡 ${clean(cap.publishingTipVi)}`));
        }

        const actRow = make("div", "cap-card-actions");
        const copyBtn = make("button", "cap-btn cap-btn-primary", "📋 Chép Caption + Hashtag");
        copyBtn.type = "button";
        copyBtn.addEventListener("click", () => copyTextWithFeedback(buildFullCopyText(cap), copyBtn, "📋 Chép Caption + Hashtag"));
        actRow.append(copyBtn);

        if (!isStandalone && pid) {
          const pubBtn = make(
            "button",
            "cap-btn cap-btn-ghost",
            cap.publishStatus === "published" ? "✅ Đã Đăng" : "✅ Đánh dấu Đã Đăng"
          );
          pubBtn.type = "button";
          pubBtn.addEventListener("click", async () => {
            pubBtn.disabled = true;
            try {
              await postJson("/api/captions/approve", {
                projectId: pid,
                captionId: cap.id,
                qaStatus: cap.qaStatus === "golden_verified" ? "golden_verified" : "cd_approved",
                publishStatus: "published",
                approvedBy: "marketing_staff_reviewer"
              });
              const fresh = await fetchCaptions(pid, true);
              emitUpdated(pid, fresh);
              renderSocialPublishPackPanel(mountEl, Object.assign({}, options, { captions: fresh.captions || [] }));
            } catch (_) {
              pubBtn.disabled = false;
            }
          });
          actRow.append(pubBtn);

          const goldBtn = make(
            "button",
            `cap-btn ${cap.qaStatus === "golden_verified" ? "cap-btn-golden-on" : "cap-btn-ghost"}`,
            cap.qaStatus === "golden_verified" ? "⭐ Đã Golden" : "⭐ Lưu Golden"
          );
          goldBtn.type = "button";
          goldBtn.addEventListener("click", async () => {
            goldBtn.disabled = true;
            try {
              await postJson("/api/captions/approve", {
                projectId: pid,
                captionId: cap.id,
                qaStatus: "golden_verified",
                publishStatus: cap.publishStatus === "draft" ? "ready_to_post" : cap.publishStatus,
                approvedBy: "cd_owner_review"
              });
              const fresh = await fetchCaptions(pid, true);
              emitUpdated(pid, fresh);
              renderSocialPublishPackPanel(mountEl, Object.assign({}, options, { captions: fresh.captions || [] }));
            } catch (_) {
              goldBtn.disabled = false;
            }
          });
          actRow.append(goldBtn);
        }
        right.append(actRow);
      }

      card.append(left, right);
      wrap.append(card);
    });

    mountEl.append(wrap);
  }

  window.CaptionStudioUI = {
    fetchCaptions,
    renderCaptionStudioSection,
    renderSocialPublishPackPanel
  };
})();
