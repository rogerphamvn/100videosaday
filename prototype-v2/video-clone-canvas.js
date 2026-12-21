(() => {
  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = String(text);
    return el;
  };

  const MUSE_MAX_SEGMENT_S = 15;

  function computeMuse15sSegmentCount(durationSec) {
    const raw = Number(durationSec || MUSE_MAX_SEGMENT_S);
    if (!Number.isFinite(raw) || raw <= 0) return 1;
    const cleanDur = Math.abs(raw - 60) < 1 ? 60 : Math.ceil(raw);
    return Math.max(1, Math.ceil(cleanDur / MUSE_MAX_SEGMENT_S));
  }

  const VIDEO_MODELS = [
    { id: "muse-video-2-ext", label: "Muse Video 2.0 Ext (APIMart · 720p · $0.012/s · Chia 15s/clip: 30s=2 · 45s=3 · 60s=4 clip · Giữ nét & nhân vật)" },
    { id: "gemini-omni-1.2-flash", label: "Omni Flash 1.2 (720p · $0.02/s · 15s/clip)" },
    { id: "minimax-h3/reference-to-video", label: "MiniMax H3 (2K · $0.065/s · 15s/clip)" },
    { id: "seedance-2.5", label: "Seedance 2.5 (1080p)" },
    { id: "happywan-prime", label: "HappyWan Prime (15s/clip)" }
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

  function fmtLikes(n) {
    const v = Number(n || 0);
    if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
    if (v >= 10_000) return `${Math.round(v / 1000)}K`;
    if (v >= 1000) return `${(v / 1000).toFixed(1)}K`;
    return v > 0 ? String(v) : "";
  }

  function platLabel(p) {
    const s = String(p || "").toLowerCase();
    if (s === "instagram" || s === "ig_reels" || s === "instagram_reels") return "IG Reels";
    if (s === "douyin") return "Douyin";
    if (s === "tiktok" || s === "tiktok_vn") return "TikTok VN";
    if (s === "facebook" || s === "fb_reels" || s === "facebook_reels") return "FB Reels";
    if (s === "youtube" || s === "yt_shorts" || s === "youtube_shorts") return "YT Shorts";
    return s ? s.toUpperCase() : "Radar";
  }

  function normUrlKey(u) {
    return String(u || "").trim().toLowerCase().replace(/^https?:\/\/(?:www\.)?/u, "").replace(/[?#].*$/u, "").replace(/\/+$/u, "");
  }

  function findRunForAd(ad, runs) {
    if (!ad) return null;
    const aid = String(ad.id || "").trim();
    const uKey = normUrlKey(ad.url);
    return (runs || []).find((r) => {
      const rid = String(r.sourceAdId || "").trim();
      if (aid && rid && (rid === aid || rid === `ig_${aid}` || `ig_${rid}` === aid)) return true;
      if (uKey && normUrlKey(r.sourceUrl) === uKey) return true;
      return false;
    }) || null;
  }

  function normalizeRadarAd(raw) {
    const a = raw || {};
    const id = String(a.ad_id || a.id || "").trim();
    const cover = String(a.cover || a.thumb || "").trim();
    const thumb = cover
      ? (cover.startsWith("/") || /^https?:\/\//i.test(cover) ? cover : `/angle-media/${cover}`)
      : "";
    return {
      id,
      platform: String(a.platform || "tiktok_vn"),
      title: String(a.title || ""),
      url: String(a.ad_url || a.url || ""),
      thumb,
      duration: Number(a.duration || 15),
      like: Number(a.like || a.likes || 0),
      fitScore: Number(a.fit_score ?? a.fitScore ?? 0),
      engagementTier: String(a.engagement_tier || a.engagementTier || ""),
      primaryAngleId: String(a.primary_angle_id || "")
    };
  }

  function getRunNode(run, key) {
    return (Array.isArray(run?.nodes) ? run.nodes : []).find((n) => n.key === key) || null;
  }

  function runHasRealFrames(run) {
    const n3 = getRunNode(run, "analyze");
    return Boolean(n3?.extracted && Array.isArray(n3?.scenes) && n3.scenes.some((s) => Boolean(s.frameUrl)));
  }

  function createCloneCanvasController(container, opts) {
    const state = {
      projectId: opts.projectId,
      projectName: opts.projectName || "Active Project",
      productThumbUrl: opts.productThumbUrl || "",
      sourceCount: Number(opts.sourceCount || 0),
      voicePreset: opts.voicePreset || "Thục Đoan",
      explainerStyleId: opts.explainerStyleId || "",
      pendingCloneIntent: opts.pendingCloneIntent || null,
      reaProtocolOpen: Boolean(opts.reaProtocolOpen),
      runs: [],
      radarAds: [],
      selectedRadarAdId: "",
      activeRunId: null,
      loading: true,
      busy: false,
      statusMsg: "",
      cloneCount: 1,
      hookVariants: 3,
      videoModelId: "muse-video-2-ext",
      approvedGate: null,
      resizeObserver: null,
      variantsByRun: {},
      tasteRules: [],
      variantMode: "mcp_neo_high", // mcp_neo_high | cloud_opus
      variantCount: 4,
      variantVideoModelId: "muse-video-2-ext",
      variantBusy: false,
      variantStatusMsg: "",
      variantLoadedRunId: ""
    };

    function applyPendingIntent(intent) {
      if (!intent || typeof intent !== "object") return false;
      const intentRunId = String(intent.runId || "").trim();
      const intentAdId = String(intent.adId || intent.clipId || "").trim();
      const intentUrl = String(intent.sourceUrl || "").trim();
      const intentUrlKey = normUrlKey(intentUrl);

      if (intent.videoModelId) {
        state.videoModelId = String(intent.videoModelId);
      }
      if (intent.approvedSourceReview || intentUrl) {
        const dur = Number(intent.durationS || 15);
        state.approvedGate = {
          approvedSourceReview: Boolean(intent.approvedSourceReview),
          sourceUrl: intentUrl,
          title: String(intent.title || intent.angleName || ""),
          proposalGoal: String(intent.proposalGoal || ""),
          durationS: dur,
          segmentSeconds: MUSE_MAX_SEGMENT_S,
          segmentCount: computeMuse15sSegmentCount(dur)
        };
      }

      if (intentRunId) {
        const byRun = state.runs.find((r) => r.id === intentRunId);
        if (byRun) {
          state.activeRunId = byRun.id;
          loadVariantsForRun(byRun.id, { silent: true });
        }
      }

      let matchedAd = state.radarAds.find((a) => {
        if (intentAdId && a.id === intentAdId) return true;
        if (intentUrlKey && normUrlKey(a.url) === intentUrlKey) return true;
        return false;
      }) || null;

      if (!matchedAd && intentUrl) {
        matchedAd = normalizeRadarAd({
          ad_id: intentAdId || `intent_${Date.now()}`,
          platform: intent.platform || "tiktok_vn",
          title: intent.title || intent.angleName || "Clip Viral Đã Chọn",
          ad_url: intentUrl,
          cover: intent.thumbUrl || "",
          duration: Number(intent.durationS || 20),
          like: Number(intent.likes || 0),
          fit_score: Number(intent.fitScore || 90),
          primary_angle_id: intent.angleId || ""
        });
        state.radarAds = [matchedAd, ...state.radarAds];
      }

      if (matchedAd) {
        state.selectedRadarAdId = matchedAd.id;
        if (!intentRunId) {
          const matchedRun = findRunForAd(matchedAd, state.runs);
          if (matchedRun) {
            state.activeRunId = matchedRun.id;
            loadVariantsForRun(matchedRun.id, { silent: true });
          }
        }
      }

      const label = intent.title || intent.angleName || intent.angleId || intentRunId || "";
      if (label) {
        state.statusMsg = `🎯 Đã nạp "${String(label).slice(0, 72)}" vào Studio Clone 1-1 — sẵn sàng bóc khung FFmpeg thật & tách 3 lớp REA-Video.`;
      }
      return true;
    }

    function syncSelectedRadarToActiveRun() {
      const active = state.runs.find((r) => r.id === state.activeRunId);
      const matchedAd = active ? state.radarAds.find((a) => findRunForAd(a, [active])) : null;
      if (matchedAd) {
        state.selectedRadarAdId = matchedAd.id;
      } else if (!state.selectedRadarAdId && state.radarAds.length) {
        state.selectedRadarAdId = state.radarAds[0].id;
      }
    }

    async function fetchAll() {
      if (!state.projectId) return;
      state.loading = true;
      render();
      try {
        const [runsRes, radarRes] = await Promise.all([
          fetch(`/api/video-clone?projectId=${encodeURIComponent(state.projectId)}`, {
            credentials: "same-origin",
            headers: { Accept: "application/json" }
          }),
          fetch(`/api/integrations/mcp/clone-blueprints?projectId=${encodeURIComponent(state.projectId)}&limit=18`, {
            credentials: "same-origin",
            headers: { Accept: "application/json" }
          }).catch(() => null)
        ]);

        const runsData = await runsRes.json().catch(() => ({}));
        if (!runsRes.ok) throw new Error(runsData.message || runsData.error || `HTTP ${runsRes.status}`);
        state.runs = Array.isArray(runsData.runs) ? [...runsData.runs].sort((a, b) => {
          const rank = (r) => (r.status === "done" && r.finalVideoUrl ? 0 : (Array.isArray(getRunNode(r, "keyframes")?.thumbs) && getRunNode(r, "keyframes").thumbs.length ? 1 : (runHasRealFrames(r) ? 2 : 3)));
          return (rank(a) - rank(b)) || (Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
        }) : [];
        if (state.runs.length && !state.runs.some((r) => r.id === state.activeRunId)) {
          state.activeRunId = state.runs[0].id;
        }

        if (radarRes && radarRes.ok) {
          const radarData = await radarRes.json().catch(() => ({}));
          const rawRecAds = Array.isArray(radarData?.recommendations?.recommendedAds)
            ? radarData.recommendations.recommendedAds
            : [];
          const recAds = rawRecAds.map(normalizeRadarAd).filter((a) => a.id && a.url);
          // Put already real-extracted high-viral clips first, then by fitScore & likes
          state.radarAds = [...recAds].sort((a, b) => {
            const ar = findRunForAd(a, state.runs);
            const br = findRunForAd(b, state.runs);
            const ae = ar && runHasRealFrames(ar) ? 1 : 0;
            const be = br && runHasRealFrames(br) ? 1 : 0;
            if (be !== ae) return be - ae;
            return (b.fitScore - a.fitScore) || (b.like - a.like);
          });
        }
        if (state.pendingCloneIntent) {
          applyPendingIntent(state.pendingCloneIntent);
          state.pendingCloneIntent = null;
        }
        syncSelectedRadarToActiveRun();
        if (state.activeRunId) {
          loadVariantsForRun(state.activeRunId, { silent: true });
        }
      } catch (err) {
        state.statusMsg = `Không tải được dữ liệu Clone 8-Node: ${err.message}`;
      } finally {
        state.loading = false;
        render();
      }
    }

    function findSelectedRadarAd() {
      return state.radarAds.find((a) => a.id === state.selectedRadarAdId) || state.radarAds[0] || null;
    }

    async function submitCloneRun(override = {}) {
      if (!state.projectId || state.busy) return;
      const ad = override.ad || findSelectedRadarAd();
      const sourceUrl = String(override.sourceUrl || ad?.url || "").trim();
      if (!sourceUrl || !/^https?:\/\//i.test(sourceUrl)) {
        state.statusMsg = "⚠️ Vui lòng chọn 1 clip hot từ danh sách Radar Angle (tương tác cao) ở thanh trên.";
        render();
        return;
      }

      // If user clicked start on a Radar clip that already has real FFmpeg frames extracted and no fork requested, switch directly to it!
      if (!override.forceNew && ad) {
        const existingReal = findRunForAd(ad, state.runs);
        if (existingReal && runHasRealFrames(existingReal)) {
          const exCount = (getRunNode(existingReal, "analyze")?.scenes || []).length || 5;
          state.activeRunId = existingReal.id;
          state.statusMsg = `✅ Clip "${ad.title.slice(0, 60)}" đã có ${exCount} khung gốc thật FFmpeg ở Node 03 — xem bên dưới hoặc bấm "⚖️ Xem Khung Thật & So Sánh 1-1"!`;
          render();
          return;
        }
      }

      state.busy = true;
      state.statusMsg = "Đang khởi tạo phiên Bóc Khung Thật (FFmpeg) & đẩy lệnh sang Antigravity Agent Hub…";
      render();
      try {
        const res = await fetch("/api/video-clone", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            projectId: state.projectId,
            sourceAdId: override.sourceAdId || ad?.id || null,
            sourcePlatform: override.sourcePlatform || ad?.platform || "",
            sourceUrl,
            sourceTitle: override.sourceTitle || (ad ? `${platLabel(ad.platform)} ${fmtLikes(ad.like)} like · ${ad.title}` : ""),
            sourceThumbUrl: override.sourceThumbUrl || ad?.thumb || "",
            sourceDurationS: Number(override.sourceDurationS || ad?.duration || 20),
            sourceLikes: Number(override.sourceLikes ?? ad?.like ?? 0),
            sourceEngagementTier: override.sourceEngagementTier || ad?.engagementTier || null,
            productName: state.projectName,
            productThumbUrl: state.productThumbUrl,
            cloneCount: Number(override.cloneCount ?? state.cloneCount) || 1,
            hookVariants: Number(override.hookVariants ?? state.hookVariants) || 3,
            videoModelId: state.videoModelId,
            segmentSeconds: MUSE_MAX_SEGMENT_S,
            museSegmentCount: computeMuse15sSegmentCount(override.sourceDurationS || ad?.duration || 15),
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
        state.statusMsg = `✅ ${data.message || "Đã xếp lệnh bóc khung thật thành công!"}`;
      } catch (err) {
        state.statusMsg = `Lỗi tạo phiên Clone: ${err.message}`;
      } finally {
        state.busy = false;
        render();
      }
    }

    async function approveQueueKeyframes(run) {
      if (!run?.id || state.busy) return;
      const kfCount = (getRunNode(run, "analyze")?.scenes || []).length || 5;
      state.busy = true;
      state.statusMsg = `Đang xếp lệnh tạo ${kfCount} ảnh khung S0 tương đồng theo ${kfCount} khung gốc thật…`;
      render();
      try {
        const res = await fetch(`/api/video-clone/${encodeURIComponent(run.id)}/queue-keyframes`, {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({})
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || data.error || `HTTP ${res.status}`);
        if (data.run) {
          state.runs = state.runs.map((r) => (r.id === data.run.id ? data.run : r));
        }
        state.statusMsg = `✅ ${data.message || `Đã xếp lệnh tạo ${kfCount} khung S0 tương đồng!`}`;
      } catch (err) {
        state.statusMsg = `Không thể xếp lệnh tạo khung S0: ${err.message}`;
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

    async function loadVariantsForRun(runId, opts = {}) {
      if (!state.projectId || !runId) return;
      try {
        const res = await fetch(
          `/api/video-clone/variants?projectId=${encodeURIComponent(state.projectId)}&parentRunId=${encodeURIComponent(runId)}`,
          { credentials: "same-origin", headers: { Accept: "application/json" } }
        );
        if (!res.ok) return;
        const payload = await res.json().catch(() => ({}));
        state.variantsByRun[runId] = Array.isArray(payload.variants) ? payload.variants : [];
        if (Array.isArray(payload.approvedTasteRules)) {
          state.tasteRules = payload.approvedTasteRules;
        }
        state.variantLoadedRunId = runId;
        if (!opts.silent) render();
        else render();
      } catch {
        // Ignore transient network errors
      }
    }

    async function duplicateWinnerVariants(activeRun) {
      if (!state.projectId || !activeRun || state.variantBusy) return;
      state.variantBusy = true;
      state.variantStatusMsg = state.variantMode === "mcp_neo_high"
        ? `🧠 Creative Director Neo High + Advisor Taste Opus 5.5 đang nhân bản ${state.variantCount} phiên bản đa dạng angle từ clip thắng...`
        : `☁️ Cloud Director Claude Opus 5.5 đang lập kế hoạch ${state.variantCount} biến thể & phân việc sub-agent...`;
      render();
      try {
        const res = await fetch("/api/video-clone/variants/duplicate", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            projectId: state.projectId,
            parentRunId: activeRun.id,
            count: state.variantCount,
            videoModelId: state.variantVideoModelId,
            voicePreset: state.voicePreset,
            orchestrationMode: state.variantMode,
            queueDemoJob: state.variantMode === "mcp_neo_high"
          })
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(payload.message || payload.error || `HTTP ${res.status}`);
        state.variantsByRun[activeRun.id] = Array.isArray(payload.variants) ? payload.variants : [];
        const plannerTag = payload.plannerOrigin ? ` · Nguồn plan: ${payload.plannerOrigin}` : "";
        state.variantStatusMsg = `✅ Đã tạo bộ Demo ${state.variantsByRun[activeRun.id].length} biến thể đa dạng angle (${payload.orchestration?.shortLabel || state.variantMode}${plannerTag}). Tick chọn 1, 2 hoặc nhiều bản rồi bấm Sản xuất hàng loạt!`;
      } catch (err) {
        state.variantStatusMsg = `❌ Lỗi nhân bản biến thể: ${err.message}`;
      } finally {
        state.variantBusy = false;
        render();
      }
    }

    async function toggleVariantSelection(activeRun, variantId, selected) {
      if (!state.projectId || !activeRun) return;
      const list = state.variantsByRun[activeRun.id] || [];
      const target = list.find((v) => v.id === variantId);
      if (target) target.selected = Boolean(selected);
      render();
      try {
        await fetch("/api/video-clone/variants/demo", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            action: "toggle_select",
            projectId: state.projectId,
            variantId,
            selected: Boolean(selected)
          })
        });
      } catch {
        // Keep optimistic selection
      }
    }

    async function toggleAllVariants(activeRun, selectAll) {
      const list = state.variantsByRun[activeRun.id] || [];
      if (!list.length) return;
      list.forEach((v) => { v.selected = Boolean(selectAll); });
      render();
      try {
        await fetch("/api/video-clone/variants/demo", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            action: "toggle_select",
            projectId: state.projectId,
            variantIds: list.map((v) => v.id),
            selected: Boolean(selectAll)
          })
        });
      } catch {}
    }

    async function batchProduceSelectedVariants(activeRun) {
      const list = state.variantsByRun[activeRun.id] || [];
      const picked = list.filter((v) => v.selected);
      if (!picked.length || state.variantBusy) return;
      state.variantBusy = true;
      state.variantStatusMsg = `🚀 Đang tạo hàng loạt ${picked.length} biến thể (${picked.map((v) => v.variantCode).join(", ")}) ở chế độ ${state.variantMode === "mcp_neo_high" ? "MCP · CD Neo High" : "Cloud · CD Opus 5.5"}...`;
      render();
      try {
        const res = await fetch("/api/video-clone/variants/batch-produce", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            projectId: state.projectId,
            parentRunId: activeRun.id,
            variantIds: picked.map((v) => v.id),
            orchestrationMode: state.variantMode,
            videoModelId: state.variantVideoModelId
          })
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(payload.message || payload.error || `HTTP ${res.status}`);
        state.variantsByRun[activeRun.id] = Array.isArray(payload.variants) ? payload.variants : list;
        state.variantStatusMsg = `✅ Đã phát lệnh sản xuất hàng loạt ${payload.selectedCount} biến thể (Batch ${payload.batchId} · Ước tính ${payload.formattedTotalEstUsd} · ${payload.orchestration?.shortLabel}). Các bản mới đã xuất hiện trong danh sách Lịch sử bên trái!`;
        await fetchAll();
      } catch (err) {
        state.variantStatusMsg = `❌ Lỗi sản xuất hàng loạt: ${err.message}`;
      } finally {
        state.variantBusy = false;
        render();
      }
    }

    function renderVariantStudioSection(activeRun) {
      const wrap = make("section", "vc-var-studio");
      wrap.setAttribute("data-vc-variant-studio", activeRun.id);

      const variants = state.variantsByRun[activeRun.id] || [];
      const selected = variants.filter((v) => v.selected);
      const selectedTotalUsd = selected.reduce((s, v) => s + Number(v.estUsd || 0), 0);

      // Header + Dual-Brain Mode Switch
      const head = make("div", "vc-var-head");
      const copy = make("div");
      copy.append(
        make("span", "bp-chip is-lime", "🧬 Nhân Bản Đa Biến Thể Từ Clip Thắng · Demo → Chọn 1/Nhiều Bản → Sản Xuất 1 Lần"),
        make("h4", "vc-var-title", "Mở rộng nhiều góc thắng từ bản Clone này"),
        make(
          "p",
          "vc-var-sub",
          "Tạo trước bộ Demo nhiều biến thể (đổi Hook 3s, góc nỗi đau, bối cảnh ASMR, giọng TVC đối lập, Offer CTA, cắt nhanh 15s) giữ nguyên khóa S0 & công thái học → xem so sánh → tick chọn 1, 2 hoặc nhiều bản sản xuất cùng lúc."
        )
      );

      const modeRow = make("div", "vc-var-modes");
      [
        { id: "mcp_neo_high", label: "🧠 MCP · CD Neo High + Taste Opus 5.5" },
        { id: "cloud_opus", label: "☁️ Cloud · CD Opus 5.5 → Sub-Agents" }
      ].forEach((m) => {
        const b = make("button", `vc-var-mode-btn${state.variantMode === m.id ? " is-active" : ""}`, m.label);
        b.type = "button";
        b.setAttribute("data-vc-var-mode", m.id);
        b.addEventListener("click", () => {
          state.variantMode = m.id;
          render();
        });
        modeRow.append(b);
      });
      head.append(copy, modeRow);
      wrap.append(head);

      // Controls bar
      const ctrl = make("div", "vc-var-controls");
      const cntLbl = make("label", "vc-var-field");
      cntLbl.append(make("span", "", "Số biến thể Demo"));
      const cntSel = document.createElement("select");
      [3, 4, 6].forEach((n) => {
        const opt = document.createElement("option");
        opt.value = String(n);
        opt.textContent = `${n} phiên bản đa dạng góc`;
        if (state.variantCount === n) opt.selected = true;
        cntSel.append(opt);
      });
      cntSel.addEventListener("change", (e) => { state.variantCount = Number(e.target.value) || 4; });
      cntLbl.append(cntSel);

      const modLbl = make("label", "vc-var-field");
      modLbl.append(make("span", "", "Model video khi sản xuất"));
      const modSel = document.createElement("select");
      VIDEO_MODELS.forEach((m) => {
        const opt = document.createElement("option");
        opt.value = m.id;
        opt.textContent = m.label;
        if (state.variantVideoModelId === m.id) opt.selected = true;
        modSel.append(opt);
      });
      modSel.addEventListener("change", (e) => { state.variantVideoModelId = e.target.value; });
      modLbl.append(modSel);

      const dupBtn = make(
        "button",
        "bp-btn-primary bp-btn-sm",
        state.variantBusy ? "⏳ Đang nhân bản bộ Demo..." : `✨ Tạo Bộ Demo (${state.variantCount} biến thể)`
      );
      dupBtn.type = "button";
      dupBtn.disabled = state.variantBusy;
      dupBtn.setAttribute("data-vc-var-duplicate", "1");
      dupBtn.addEventListener("click", () => duplicateWinnerVariants(activeRun));

      ctrl.append(cntLbl, modLbl, dupBtn);

      if (variants.length) {
        const allSelected = selected.length === variants.length;
        const selAllBtn = make("button", "bp-btn-outline bp-btn-sm", allSelected ? "☐ Bỏ chọn hết" : `☑️ Chọn tất cả (${variants.length})`);
        selAllBtn.type = "button";
        selAllBtn.addEventListener("click", () => toggleAllVariants(activeRun, !allSelected));
        ctrl.append(selAllBtn);
      }
      wrap.append(ctrl);

      // Taste Learning Rules audit drawer (versioned, non-self-approved, rollback-ready)
      if (state.tasteRules.length) {
        const tasteDet = document.createElement("details");
        tasteDet.className = "vc-var-taste-drawer";
        const maxVer = state.tasteRules.reduce((m, r) => Math.max(m, Number(r.version || 1)), 1);
        tasteDet.append(make(
          "summary",
          "",
          `🎨 Taste Profile v${maxVer} từ Cố vấn Claude Opus 5.5 (${state.tasteRules.length} rule đã duyệt độc lập · hỗ trợ rollback · cấm tự duyệt)`
        ));
        const tList = make("div", "vc-var-taste-list");
        state.tasteRules.forEach((rule) => {
          const row = make("div", "vc-var-taste-item");
          row.append(
            make("strong", "", `v${rule.version} · ${rule.ruleTitle}`),
            make("small", "", `Cố vấn đề xuất: ${rule.sourceAdvisor} · Duyệt độc lập bởi: ${rule.approvedBy || "—"} · ${rule.evalNotes || ""}`)
          );
          tList.append(row);
        });
        tasteDet.append(tList);
        wrap.append(tasteDet);
      }

      if (state.variantStatusMsg) {
        wrap.append(make("div", "bp-status-banner", state.variantStatusMsg));
      }

      // Variant Demo Cards Grid
      if (!variants.length) {
        wrap.append(make(
          "p",
          "bp-empty",
          "Chưa có biến thể nhân bản nào cho bản thắng này. Bấm \"✨ Tạo Bộ Demo\" để Agent Team (MCP Neo High + Taste Opus 5.5 hoặc Cloud Opus 5.5) tạo ngay 3–6 bản Demo đa dạng angle để so sánh & chọn sản xuất."
        ));
      } else {
        const grid = make("div", "vc-var-grid");
        variants.forEach((v) => {
          const card = make("article", `vc-var-card${v.selected ? " is-selected" : ""}`);
          card.setAttribute("data-vc-var-card", v.variantCode);

          const cHead = make("div", "vc-var-card-head");
          const chkLabel = make("label", "vc-var-check");
          const chk = document.createElement("input");
          chk.type = "checkbox";
          chk.checked = Boolean(v.selected);
          chk.addEventListener("change", () => toggleVariantSelection(activeRun, v.id, chk.checked));
          chkLabel.append(chk, make("strong", "", `${v.variantCode} · ${v.angleId}`));

          const statusTxt = v.status === "producing"
            ? "🚀 Đang sản xuất"
            : v.demoStatus === "demo_ready"
              ? "✅ Demo sẵn sàng"
              : "🧪 Blueprint Demo";
          cHead.append(
            chkLabel,
            make("span", `bp-chip ${v.status === "producing" ? "is-mint" : "is-lime"}`, statusTxt),
            make("span", "bp-chip", `~$${Number(v.estUsd || 0).toFixed(2)}`)
          );

          // Demo preview media (video or keyframe thumb)
          const preview = make("div", "vc-var-preview");
          if (v.demoVideoUrl) {
            const vid = document.createElement("video");
            vid.src = v.demoVideoUrl;
            vid.controls = true;
            vid.muted = true;
            vid.playsInline = true;
            vid.preload = "metadata";
            preview.append(vid);
          } else if (v.demoThumbUrl) {
            const img = document.createElement("img");
            img.src = v.demoThumbUrl;
            img.alt = v.title;
            img.loading = "lazy";
            preview.append(img);
          } else {
            preview.append(make("div", "vc-var-preview-empty", `${v.variantCode} · ${v.angleLabel}`));
          }
          preview.append(make("span", "vc-var-preview-tag", `${v.targetDurationS}s · ${v.voicePreset} · ${v.videoModelId}`));

          const body = make("div", "vc-var-body");
          body.append(
            make("h5", "vc-var-card-title", v.title),
            make("p", "vc-var-hook", `🎯 Hook 3s: "${v.hookText}"`),
            make("p", "vc-var-cta", `🛒 CTA: "${v.ctaText}"`),
            make("div", "vc-var-meta-line", `Taste v${v.tasteProfileVersion} (ước lượng trước render: ${v.tasteScore}/100) · ${v.directorModel}`)
          );

          if (Array.isArray(v.sceneDiffs) && v.sceneDiffs.length) {
            const det = document.createElement("details");
            det.className = "vc-var-diffs";
            det.append(make("summary", "", `📋 Xem ${v.sceneDiffs.length} thay đổi cảnh & khóa S0/công thái học`));
            const ul = document.createElement("ul");
            v.sceneDiffs.forEach((sd) => {
              ul.append(make("li", "", `[${sd.timeRange || `Cảnh ${sd.scene}`}] ${sd.change} · Khóa: ${sd.lock}`));
            });
            det.append(ul);
            body.append(det);
          }

          if (v.childRunId) {
            const jumpChild = make("button", "bp-btn-outline bp-btn-sm", `🧭 Mở Canvas 8-Node (${v.childRunId})`);
            jumpChild.type = "button";
            jumpChild.addEventListener("click", () => {
              if (state.runs.some((r) => r.id === v.childRunId)) {
                state.activeRunId = v.childRunId;
                render();
              } else {
                fetchAll();
              }
            });
            body.append(jumpChild);
          }

          card.append(cHead, preview, body);
          grid.append(card);
        });
        wrap.append(grid);

        // Multi-Select Batch Action Bar
        const batchBar = make("div", "vc-var-batch-bar");
        const summaryText = selected.length
          ? `Đã chọn ${selected.length} biến thể (${selected.map((v) => v.variantCode).join(", ")}) · Ước tính tổng $${selectedTotalUsd.toFixed(2)} · Chế độ: ${state.variantMode === "mcp_neo_high" ? "MCP · Neo High" : "Cloud · Opus 5.5"}`
          : "Tick chọn 1, 2 hoặc nhiều biến thể ở trên để sản xuất hàng loạt 1 lần";
        batchBar.append(make("strong", "", summaryText));

        const prodBtn = make(
          "button",
          "bp-btn-primary",
          state.variantBusy
            ? "⏳ Đang phát lệnh sản xuất..."
            : `🚀 Sản xuất hàng loạt (${selected.length} bản · ~$${selectedTotalUsd.toFixed(2)})`
        );
        prodBtn.type = "button";
        prodBtn.disabled = state.variantBusy || selected.length === 0;
        prodBtn.setAttribute("data-vc-var-batch-produce", "1");
        prodBtn.addEventListener("click", () => batchProduceSelectedVariants(activeRun));
        batchBar.append(prodBtn);
        wrap.append(batchBar);
      }

      return wrap;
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
      const modalN3 = getRunNode(run, "analyze");
      const modalFrameCount = Array.isArray(modalN3?.scenes) ? modalN3.scenes.length : 0;
      headCopy.append(
        make("small", "bp-edited-kicker", `⚖️ ĐỐI CHIẾU 1-1 · VIDEO GỐC THẬT & ${modalFrameCount || 5} KHUNG FFMPEG → KẾ HOẠCH CLONE S0`),
        make("h4", "vc-compare-title", run.sourceTitle)
      );
      const closeBtn = make("button", "vc-close-btn", "✕ Đóng");
      closeBtn.type = "button";
      closeBtn.addEventListener("click", () => backdrop.remove());
      head.append(headCopy, closeBtn);

      const n1 = getRunNode(run, "source_video");
      const n3 = getRunNode(run, "analyze");
      const n5 = getRunNode(run, "keyframes");
      const sourceVideoUrl = run.sourceVideoUrl || n1?.videoUrl || null;
      const realFrames = Array.isArray(n3?.scenes) ? n3.scenes : [];
      const hasReal = runHasRealFrames(run);
      const cloneThumbs = Array.isArray(n5?.thumbs) ? n5.thumbs : [];

      const grid = make("div", "vc-compare-grid");
      // Left: REAL Playable Source Video
      const leftCard = make("div", "vc-compare-col");
      const likesTxt = fmtLikes(n1?.sourceLikes);
      leftCard.append(make(
        "div",
        "vc-compare-col-head",
        `01 · VIDEO GỐC THẬT (${platLabel(run.sourcePlatform)} · ${Number(run.sourceDurationS).toFixed(1)}s${likesTxt ? ` · 🔥 ${likesTxt} like` : ""})`
      ));
      const origBox = make("div", "vc-compare-media");
      if (sourceVideoUrl) {
        const vid = document.createElement("video");
        vid.src = sourceVideoUrl;
        vid.controls = true;
        vid.playsInline = true;
        vid.preload = "metadata";
        if (run.sourceThumbUrl) vid.poster = run.sourceThumbUrl;
        origBox.append(vid);
      } else if (run.sourceThumbUrl) {
        const im = new Image();
        im.src = run.sourceThumbUrl;
        im.alt = run.sourceTitle;
        origBox.append(im);
      } else {
        origBox.append(make("div", "vc-pending-box", "Đang chờ tải MP4 gốc thật…"));
      }
      const origLink = make("a", "bp-btn-outline bp-btn-sm", `↗ Mở Bài Gốc Trên ${platLabel(run.sourcePlatform)}`);
      origLink.href = run.sourceUrl;
      origLink.target = "_blank";
      origLink.rel = "noopener noreferrer";
      leftCard.append(
        origBox,
        make("p", "bp-sub", sourceVideoUrl
          ? `✅ Video MP4 gốc tải thật từ Radar · phát trực tiếp (HTTP 206) để đối chiếu từng giây với ${realFrames.length || 5} khung trích bên dưới.`
          : `Nguồn Radar: ${run.sourceUrl}`),
        origLink
      );

      // Right: Cloned Deliverable (honest pending state until actually generated!)
      const rightCard = make("div", "vc-compare-col is-clone");
      rightCard.append(make("div", "vc-compare-col-head", `08 · BẢN LÀM LẠI 1-1 (${run.productName} · Giọng ${run.voicePreset})`));
      const cloneBox = make("div", "vc-compare-media");
      if (run.finalVideoUrl) {
        const vid = document.createElement("video");
        vid.src = run.finalVideoUrl;
        vid.controls = true;
        vid.playsInline = true;
        vid.preload = "metadata";
        cloneBox.append(vid);
      } else {
        const pend = make("div", "vc-pending-box vc-pending-detailed");
        const frameTotalLabel = realFrames.length || 5;
        pend.append(
          make("strong", "", hasReal ? `🔒 Đã bóc ${frameTotalLabel} khung gốc thật · Chờ duyệt tạo khung S0` : "⏳ Chờ bóc khung gốc thật (Node 03)"),
          make("p", "", hasReal
            ? `Hệ thống giữ nguyên tắc không bịa cảnh và không ghép nhầm video concept khác vào. Kiểm tra ${frameTotalLabel} ảnh khung gốc thật bên dưới rồi bấm nút tạo ${frameTotalLabel} khung S0 tương đồng 1-1.`
            : "Agent đang cần tải MP4 gốc & bóc khung thật bằng FFmpeg trước khi tạo khung S0 tương đồng.")
        );
        cloneBox.append(pend);
      }
      const rightFoot = make("div", "bp-stage-actions");
      if (run.finalVideoUrl) {
        const seed = String(run.finalVideoId || run.id || "vid");
        let h = 2166136261;
        for (let i = 0; i < seed.length; i += 1) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
        const d = new Date(Date.now() + 7 * 3600 * 1000);
        const natName = `VID_${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}_${1000 + (h % 9000)}.mp4`;
        const dl = make("a", "bp-btn-primary bp-btn-sm", `⬇️ Tải MP4 (${natName})`);
        dl.href = run.finalVideoUrl + (run.finalVideoUrl.includes("?") ? "&download=1" : "?download=1");
        dl.download = natName;
        rightFoot.append(dl);
      } else if (hasReal && !cloneThumbs.length) {
        const frameTotalLabel = realFrames.length || 5;
        const approveBtn = make("button", "bp-btn-primary bp-btn-sm", `🎨 Duyệt ${frameTotalLabel} Khung Gốc → Xếp Lệnh Tạo ${frameTotalLabel} Khung S0 (Node 05)`);
        approveBtn.type = "button";
        approveBtn.addEventListener("click", async () => {
          backdrop.remove();
          await approveQueueKeyframes(run);
        });
        rightFoot.append(approveBtn);
      }
      rightCard.append(
        cloneBox,
        make("p", "bp-sub", `Model dự kiến: ${run.videoModelId} · Giọng: VieNeu-TTS 48kHz (${run.voicePreset}) · Khóa ${state.sourceCount} ảnh S0 + TT 06/2011`),
        rightFoot
      );
      grid.append(leftCard, rightCard);

      // Scene-by-scene REAL EXTRACTED FRAMES table
      const tableWrap = make("div", "vc-compare-scenes");
      tableWrap.append(make(
        "strong",
        "bp-edited-tl-head",
        hasReal
          ? `🎞️ ${realFrames.length} Khung Gốc Bóc Tách Thật Bằng FFmpeg → Kế Hoạch Tạo ${realFrames.length} Khung S0 Tương Đồng 1-1:`
          : "⏳ Chưa bóc khung gốc thật (0 khung bịa) — Chờ Agent chạy FFmpeg trích ảnh từ MP4 gốc:"
      ));

      if (!realFrames.length) {
        tableWrap.append(make("p", "bp-empty", "Hệ thống không tự bịa kịch bản cảnh khi chưa tải & trích khung thật từ video gốc."));
      } else {
        realFrames.forEach((sc, i) => {
          const row = make("div", "vc-compare-scene-row is-real-frame");

          // Col 1: Real extracted JPEG frame from source MP4
          const thumbCell = make("div", "vc-scene-thumb-cell");
          if (sc.frameUrl) {
            const im = new Image();
            im.src = sc.frameUrl;
            im.alt = `Khung gốc thật #${sc.idx}`;
            im.loading = "lazy";
            thumbCell.append(im);
          }
          thumbCell.append(make(
            "span",
            "bp-tag is-id",
            `#${sc.idx} · ${sc.range}${sc.sampleT != null ? ` (@${Number(sc.sampleT).toFixed(1)}s)` : ""}`
          ));

          // Col 2: Real audited frame content
          const origCell = make("div", "vc-scene-orig");
          origCell.append(make("strong", "vc-scene-col-lbl", "Khung gốc thật (FFmpeg):"));
          origCell.append(make("p", "", sc.origAction || "—"));
          if (sc.onScreenText) {
            origCell.append(make("code", "vc-scene-ocr", `Chữ trên video gốc: "${sc.onScreenText}"`));
          }

          // Col 3: Planned / Generated 1-to-1 S0 clone frame side-by-side at equal scale
          const cloneCell = make("div", "vc-scene-clone");
          cloneCell.append(make("strong", "vc-scene-col-lbl is-clone", `Khung Clone 1-1 (${cloneThumbs[i] ? "✅ Khớp Pose & S0" : "Chờ duyệt Node 05"}):`));
          const cloneBody = make("div", "vc-scene-clone-body");
          if (cloneThumbs[i]) {
            const cim = new Image();
            cim.className = "vc-scene-clone-img";
            cim.src = cloneThumbs[i];
            cim.alt = `Khung Clone 1-1 #${sc.idx}`;
            cim.loading = "lazy";
            cloneBody.append(cim);
          }
          const cloneTxtWrap = make("div", "vc-scene-clone-txt");
          cloneTxtWrap.append(make("p", "", sc.cloneAction || "Chờ Agent lên khung S0 tương đồng 1-1"));
          const dnaTags = [sc.cameraAngle, sc.poseLock, sc.ergonomicGrip].filter(Boolean);
          if (dnaTags.length) {
            const tagRow = make("div", "vc-scene-dna-tags");
            dnaTags.forEach((t) => tagRow.append(make("span", "bp-tag", t)));
            cloneTxtWrap.append(tagRow);
          }
          cloneBody.append(cloneTxtWrap);
          cloneCell.append(cloneBody);

          row.append(thumbCell, origCell, cloneCell);
          tableWrap.append(row);
        });
      }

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

      if (node.key === "source_video") {
        const poster = make("div", "vc-portrait-frame");
        const srcVideoUrl = run.sourceVideoUrl || node.videoUrl || null;
        const srcThumb = node.thumbUrl || run.sourceThumbUrl || "";
        if (srcVideoUrl) {
          const vid = document.createElement("video");
          vid.src = srcVideoUrl;
          vid.controls = true;
          vid.playsInline = true;
          vid.preload = "metadata";
          if (srcThumb) vid.poster = srcThumb;
          poster.append(vid);
        } else if (srcThumb) {
          const im = new Image();
          im.src = srcThumb;
          im.alt = run.sourceTitle;
          im.loading = "lazy";
          poster.append(im);
        }
        const likesTxt = fmtLikes(node.sourceLikes);
        poster.append(make(
          "span",
          "vc-frame-badge",
          `${Number(run.sourceDurationS).toFixed(1)}s · ${platLabel(run.sourcePlatform)}${likesTxt ? ` · ${likesTxt}` : ""}`
        ));
        body.append(poster, make("small", "vc-node-sub", run.sourceTitle));
      } else if (node.key === "product_s0") {
        const pFrame = make("div", "vc-square-frame");
        const pSrc = node.thumbUrl || run.productThumbUrl || state.productThumbUrl || "";
        if (pSrc) {
          const im = new Image();
          im.src = pSrc;
          im.alt = run.productName;
          im.loading = "lazy";
          pFrame.append(im);
        }
        body.append(
          pFrame,
          make("small", "vc-node-sub", `${run.productName} · ${node.metric || `Khóa ${state.sourceCount} ảnh S0`}`)
        );
      } else if (node.key === "analyze") {
        const realScenes = Array.isArray(node.scenes) ? node.scenes.slice(0, 12) : [];
        const hasReal = Boolean(node.extracted && realScenes.some((s) => Boolean(s.frameUrl)));
        body.append(make("strong", "vc-node-big", node.metric || (hasReal ? `${realScenes.length} khung gốc thật` : "Chờ FFmpeg")));
        if (hasReal) {
          const stripColsCls = realScenes.length > 5 && realScenes.length <= 9
            ? " is-cols-3"
            : realScenes.length === 4 || realScenes.length > 9
              ? " is-cols-4"
              : realScenes.length === 5
                ? " is-cols-5"
                : "";
          const strip = make("div", `vc-strip-5${stripColsCls} vc-strip-clickable`);
          strip.title = `Bấm xem ${realScenes.length} khung gốc thật phóng to & đối chiếu 1-1`;
          strip.addEventListener("click", () => openCompareModal(run));
          realScenes.forEach((sc) => {
            const cell = make("div", "vc-strip-cell is-real");
            if (sc.frameUrl) {
              const im = new Image();
              im.src = sc.frameUrl;
              im.alt = `Khung gốc thật #${sc.idx}`;
              im.loading = "lazy";
              cell.append(im);
            }
            cell.append(make("span", "vc-strip-num", sc.sampleT != null ? `${Number(sc.sampleT).toFixed(0)}s` : `#${sc.idx}`));
            strip.append(cell);
          });
          body.append(strip);
        }
        if (Array.isArray(node.waveform) && node.waveform.length) {
          const wave = make("div", "vc-waveform");
          node.waveform.forEach((h) => {
            const bar = make("span", "vc-wave-bar");
            bar.style.height = `${Math.max(16, Math.min(100, Number(h)))}%`;
            wave.append(bar);
          });
          body.append(wave);
        } else {
          body.append(make("div", "vc-pending-inline", "⏳ Chưa tải MP4 gốc · 0 khung bịa"));
        }
        body.append(make("small", "vc-node-sub", node.summary || ""));
      } else if (node.key === "character") {
        const avRow = make("div", "vc-avatar-row");
        (Array.isArray(node.characters) && node.characters.length ? node.characters : [
          { role: "Góc thao tác U5", note: "Ẩn danh 0 mặt · giữ góc máy bản gốc" },
          { role: "Bàn tay cầm S0", note: "Khóa 4 điểm cầm nắm S0 thật từ nguồn dự án" }
        ]).forEach((ch, idx) => {
          const av = make("div", "vc-avatar-pill");
          const tx = make("div");
          tx.append(make("strong", "", `${idx === 0 ? "🧍" : "✋"} ${ch.role}`), make("small", "", ch.note));
          av.append(tx);
          avRow.append(av);
        });
        body.append(avRow, make("small", "vc-node-sub", node.summary));
      } else if (node.key === "keyframes" || node.key === "video_clips") {
        const realThumbs = Array.isArray(node.thumbs) ? node.thumbs.filter(Boolean).slice(0, 12) : [];
        const n3 = getRunNode(run, "analyze");
        const realScenes = Array.isArray(n3?.scenes) ? n3.scenes.slice(0, 12) : [];
        const slotCount = Math.min(12, Math.max(realScenes.length, realThumbs.length) || 5);
        const stripColsCls = slotCount > 5 && slotCount <= 9
          ? " is-cols-3"
          : slotCount === 4 || slotCount > 9
            ? " is-cols-4"
            : slotCount === 5
              ? " is-cols-5"
              : "";
        const strip = make("div", `vc-strip-5${stripColsCls}${realThumbs.length ? " vc-strip-clickable" : ""}`);
        if (realThumbs.length) {
          strip.title = `Bấm để đối chiếu ${realThumbs.length}/${slotCount} Khung Gốc ↔ Khung Clone 1-1 phóng to`;
          strip.addEventListener("click", () => openCompareModal(run));
        }
        for (let i = 0; i < slotCount; i += 1) {
          const cell = make("div", `vc-strip-cell${realThumbs[i] ? " is-real" : " is-slot-pending"}`);
          if (realThumbs[i]) {
            const im = new Image();
            im.src = realThumbs[i];
            im.alt = `Clone #${i + 1}`;
            im.loading = "lazy";
            cell.append(im);
            cell.append(make("span", "vc-strip-num", `#${i + 1}`));
          } else {
            const sc = realScenes[i];
            cell.append(make("span", "vc-slot-mark", sc?.sampleT != null ? `#${i + 1}\n${Number(sc.sampleT).toFixed(0)}s` : `#${i + 1}`));
          }
          strip.append(cell);
        }
        body.append(strip, make("small", "vc-node-sub", `${node.metric || `0/${slotCount}`} · ${node.summary || ""}`));
        if (node.key === "keyframes" && realThumbs.length > 0) {
          const cmpStripBtn = make("button", "bp-btn-outline bp-btn-xs vc-node-cta", `⚖️ So Sánh ${realThumbs.length}/${slotCount} Khung Gốc ↔ Clone`);
          cmpStripBtn.type = "button";
          cmpStripBtn.addEventListener("click", () => openCompareModal(run));
          body.append(cmpStripBtn);
        } else if (node.key === "keyframes" && !realThumbs.length && runHasRealFrames(run)) {
          const genBtn = make("button", "bp-btn-primary bp-btn-xs vc-node-cta", `🎨 Duyệt & Tạo ${slotCount} Khung S0`);
          genBtn.type = "button";
          genBtn.disabled = state.busy;
          genBtn.addEventListener("click", () => approveQueueKeyframes(run));
          body.append(genBtn);
        }
      } else if (node.key === "assemble_sub") {
        body.append(
          make("strong", "vc-node-big", node.metric || "Chờ xong Node 06"),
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
          finalBox.append(vid);
        } else {
          const fc = (getRunNode(run, "analyze")?.scenes || []).length || 5;
          finalBox.append(make(
            "div",
            "vc-pending-box",
            `🔒 Chưa xuất bản cuối\n(Chờ duyệt ${fc} khung gốc thật ở Node 03 → tạo Node 05–07)`
          ));
        }
        body.append(finalBox, make("small", "vc-node-sub", node.metric || "Chờ dựng 1-1"));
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

      // Standalone Header Bar + Cross-View Navigation
      const standaloneHead = make("header", "vc-standalone-header");
      const headCopy = make("div", "vc-standalone-head-copy");
      headCopy.append(
        make("span", "vc-standalone-eyebrow", "REA-VIDEO (APACHE-2.0) · OPUS 5.5 · STANDALONE CLONE STUDIO"),
        make("h2", "vc-standalone-title", "Studio Clone Video 1-1 · Chuẩn REA-Video (Opus 5.5)"),
        make("p", "bp-sub", "Không gian nhân bản 1-1 tách riêng khỏi Social Plan HTML — giữ bảng kế hoạch gọn sạch, tập trung bóc khung FFmpeg thật & ghép 3 lớp độc lập.")
      );
      const navPills = make("div", "vc-standalone-nav-pills");
      const backPlanBtn = make("button", "bp-btn-outline bp-btn-sm vc-nav-pill", "← Quay lại Social Plan HTML");
      backPlanBtn.type = "button";
      backPlanBtn.addEventListener("click", () => {
        document.querySelector('[data-studio-view-btn="export"]')?.click();
      });
      const openRadarBtn = make("button", "bp-btn-outline bp-btn-sm vc-nav-pill", "📡 Mở Radar Angle VN");
      openRadarBtn.type = "button";
      openRadarBtn.addEventListener("click", () => {
        document.querySelector('[data-studio-view-btn="angles"]')?.click();
      });
      navPills.append(backPlanBtn, openRadarBtn);
      standaloneHead.append(headCopy, navPills);
      sec.append(standaloneHead);

      // Expandable REA-Video 4-Phase Protocol Card
      const reaCard = document.createElement("details");
      reaCard.className = "vc-rea-protocol-card";
      reaCard.dataset.vcReaProtocol = "1";
      reaCard.open = state.reaProtocolOpen;
      reaCard.addEventListener("toggle", () => {
        state.reaProtocolOpen = reaCard.open;
      });
      const reaSum = make("summary", "vc-rea-protocol-summary");
      reaSum.append(
        make("strong", "", "🛡️ REA-Video 4-Phase Protocol (JuneYaooo/rea-video · Apache-2.0 · Opus 5.5)"),
        make("span", "bp-chip is-mint", "4 lớp tách chuẩn 1-1 · Bấm xem/ẩn")
      );
      const reaGrid = make("div", "vc-rea-phases-grid");
      [
        ["01 · 11-Class Taxonomy + Look-Before-Decompose", "Phân loại thực quay / AI / 3D / code — đọc frame FFmpeg thật trước khi bóc tách, không đoán bừa."],
        ["02 · Tách 3 lớp độc lập", "Footage sạch đã xóa chữ · 3 track Audio (Vocals / BGM / SFX) · Lớp Packaging dựng lại ở HyperFrames."],
        ["03 · Intent Swap + Luật Adapt vật lý", "Đổi sản phẩm phải sửa thao tác cầm/chải hợp Pass E++ S0, giữ đúng nhịp cắt và góc máy bản gốc."],
        ["04 · Opus 5.5 Review & So sánh 1-1", "Đối chiếu song song Bản gốc vs Bản Clone trên từng frame & audio trước khi xuất MP4 cuối."]
      ].forEach(([pTitle, pDesc]) => {
        const pCard = make("div", "vc-rea-phase-item");
        pCard.append(make("strong", "", pTitle), make("small", "", pDesc));
        reaGrid.append(pCard);
      });
      reaCard.append(reaSum, reaGrid);
      sec.append(reaCard);

      // Title Strip
      const intro = make("div", "vc-intro");
      const introLeft = make("div");
      introLeft.append(
        make("small", "bp-edited-kicker", "🧬 WINNING VIDEO CLONE STUDIO · BÓC KHUNG THẬT FFMPEG · 8-NODE CANVAS"),
        make("h3", "bp-sec-title", "Nhân Bản Video Từ Clip Hot Radar (0 Dán Link · 0 Khung Bịa · Bóc Khung Gốc Thật → Tạo Khung S0 Tương Đồng 1-1)"),
        make("p", "bp-sub", "Chọn thẳng clip hot tương tác cao mà Agent đã cào về Radar Angle → khóa tự động sản phẩm S0 đang mở trong dự án → tải MP4 gốc thật & trích khung FFmpeg thật để duyệt trước khi dựng bản clone 1-1.")
      );
      intro.append(introLeft);
      sec.append(intro);

      // Top Command Bar — ZERO manual URL inputs! Radar Hot Clip picker + Auto-Locked Project Product
      const topBar = make("div", "vc-topbar");

      const radarSelWrap = make("div", "vc-radar-picker-wrap");
      radarSelWrap.append(make("label", "vc-bar-lbl", "🔥 Clip Hot Từ Radar (đã lọc tương tác cao):"));
      const radarSel = document.createElement("select");
      radarSel.className = "vc-radar-select";
      radarSel.dataset.vcRadarSelect = "1";
      if (!state.radarAds.length) {
        radarSel.add(new Option(state.loading ? "Đang nạp clip hot từ Radar Angle…" : "Chưa có clip hot trong Radar — bấm Cào lại ở tab Radar", ""));
      } else {
        state.radarAds.forEach((ad) => {
          const matchedRun = findRunForAd(ad, state.runs);
          const isReal = Boolean(matchedRun && runHasRealFrames(matchedRun));
          const lTxt = fmtLikes(ad.like);
          const tag = isReal ? "✅ Đã bóc khung thật · " : "🔥 ";
          const label = `${tag}${lTxt ? `${lTxt} like · ` : ""}${platLabel(ad.platform)} · Fit ${ad.fitScore ?? 0} · ${(ad.title || "").slice(0, 56)} (${Math.round(ad.duration || 15)}s)`;
          radarSel.add(new Option(label, ad.id));
        });
        if (state.selectedRadarAdId) radarSel.value = state.selectedRadarAdId;
      }
      radarSel.addEventListener("change", () => {
        state.selectedRadarAdId = radarSel.value;
        const selObj = state.radarAds.find((a) => a.id === radarSel.value);
        const matchedRun = findRunForAd(selObj, state.runs);
        if (matchedRun) state.activeRunId = matchedRun.id;
        render();
      });
      radarSelWrap.append(radarSel);

      const prodLock = make("div", "vc-product-lock");
      prodLock.dataset.vcProductLock = "1";
      if (state.productThumbUrl) {
        const pim = new Image();
        pim.src = state.productThumbUrl;
        pim.alt = state.projectName;
        prodLock.append(pim);
      }
      const prodLockTx = make("div");
      prodLockTx.append(
        make("small", "vc-bar-lbl", "🔒 Sản phẩm S0 dự án (tự khóa):"),
        make("strong", "vc-product-lock-name", `${state.projectName} · ${state.sourceCount} ảnh S0`)
      );
      prodLock.append(prodLockTx);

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

      const cloneCounter = makeStepper("Biến thể", () => state.cloneCount, (v) => { state.cloneCount = v; }, 1, 10);
      const hookCounter = makeStepper("Hook mới", () => state.hookVariants, (v) => { state.hookVariants = v; }, 0, 10);

      const modelSel = document.createElement("select");
      modelSel.className = "vc-model-select";
      VIDEO_MODELS.forEach((m) => modelSel.add(new Option(m.label, m.id)));
      modelSel.value = state.videoModelId;
      modelSel.addEventListener("change", () => { state.videoModelId = modelSel.value; });

      const selAd = findSelectedRadarAd();
      const selMatchedRun = findRunForAd(selAd, state.runs);
      const selAlreadyReal = Boolean(selMatchedRun && runHasRealFrames(selMatchedRun));
      const selFrameCount = (getRunNode(selMatchedRun, "analyze")?.scenes || []).length || 5;
      const runBtn = make(
        "button",
        "bp-btn-primary vc-run-btn",
        state.busy
          ? "Đang xếp lệnh…"
          : (selAlreadyReal ? `🎞️ Xem ${selFrameCount} Khung Gốc Thật` : "🧬 Bóc Khung Thật & Clone")
      );
      runBtn.type = "button";
      runBtn.disabled = state.busy || !state.radarAds.length;
      runBtn.addEventListener("click", () => submitCloneRun());

      topBar.append(radarSelWrap, prodLock, cloneCounter, hookCounter, modelSel, runBtn);
      sec.append(topBar);

      // Permanent Approve-Before-Clone Gate + Muse 15s/clip Continuity Banner
      const gateSourceUrl = state.approvedGate?.sourceUrl || selAd?.url || "";
      const gateDurS = Number(state.approvedGate?.durationS || selAd?.duration || 60);
      const gateSegCount = computeMuse15sSegmentCount(gateDurS);
      const gateBanner = make("div", "vc-proposal-gate-banner");
      gateBanner.setAttribute("data-vc-proposal-gate-banner", "1");
      const gateLeft = make("div", "vc-proposal-gate-copy");
      gateLeft.append(
        make(
          "strong",
          "",
          "🛡️ Cổng duyệt trước khi clone: Đã xem link gốc · Muse 2.0 Ext chia 15s/clip giữ nét & đồng bộ nhân vật"
        ),
        make(
          "small",
          "",
          `Quy tắc chia đoạn Muse 2.0 Ext: ${Math.round(gateDurS)}s → ${gateSegCount} × 15s/clip (30s = 2×15s · 45s = 3×15s · 60s = 4×15s) · Khóa đồng bộ nhân vật, màu Sony Cinema & cán thẳng S0 xuyên suốt từng đoạn.`
        )
      );
      const gateRight = make("div", "vc-proposal-gate-actions");
      gateRight.append(make("span", "bp-chip is-mint", `${Math.round(gateDurS)}s → ${gateSegCount}×15s Muse 2`));
      if (gateSourceUrl && /^https:\/\//i.test(gateSourceUrl)) {
        const srcA = make("a", "bp-btn-outline bp-btn-sm", "Xem clip gốc ↗");
        srcA.href = gateSourceUrl;
        srcA.target = "_blank";
        srcA.rel = "noopener noreferrer";
        gateRight.append(srcA);
      }
      gateBanner.append(gateLeft, gateRight);
      sec.append(gateBanner);

      if (state.statusMsg) {
        sec.append(make("p", "bp-status", state.statusMsg));
      }

      // Main Split Workspace: Left Extracted Clips Sidebar + Right 8-Node Connected Canvas
      const workspace = make("div", "vc-workspace");

      // Left Sidebar
      const side = make("aside", "vc-sidebar");
      side.append(make("div", "vc-side-head", `CLIP HOT ĐÃ NẠP · ${state.runs.length}`));
      const sideList = make("div", "vc-side-list");
      if (state.loading && !state.runs.length) {
        sideList.append(make("p", "bp-empty", "Đang tải danh sách clip bóc khung…"));
      } else if (!state.runs.length) {
        sideList.append(make("p", "bp-empty", "Chọn 1 clip hot từ Radar phía trên để bóc khung thật."));
      } else {
        state.runs.forEach((r) => {
          const isAct = r.id === state.activeRunId;
          const hasReal = runHasRealFrames(r);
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
          const topLine = make("div", "vc-run-topline");
          const badge = make(
            "span",
            `vc-status-pill ${r.finalVideoUrl ? "is-done" : hasReal ? "is-extracted" : "is-running"}`,
            r.finalVideoUrl ? "Xong 1-1" : hasReal ? "Khung thật" : "Chờ bóc"
          );
          topLine.append(make("small", "vc-run-batch", r.batchLabel), badge);
          const n3Run = getRunNode(r, "analyze");
          const n5Run = getRunNode(r, "keyframes");
          const scCount = Array.isArray(n3Run?.scenes) ? n3Run.scenes.length : 0;
          const kfDoneCount = Array.isArray(n5Run?.thumbs) ? n5Run.thumbs.filter(Boolean).length : 0;
          const slotTotal = Math.max(scCount, kfDoneCount) || 5;
          const runSubText = r.finalVideoUrl
            ? (r.progressLabel || `✅ 8/8 node · Đủ ${slotTotal} khung + ${slotTotal} clip + MP4 1-1`)
            : kfDoneCount > 0
              ? `✅ ${kfDoneCount}/${slotTotal} khung Clone 1-1 · Đang dựng Node 06–08`
              : (hasReal ? `${scCount || slotTotal} khung FFmpeg thật · Chờ Node 05` : "Chờ Agent bóc khung FFmpeg");
          meta.append(
            topLine,
            make("strong", "vc-run-name", r.sourceTitle),
            make("span", "vc-run-sub", runSubText)
          );
          item.append(thumb, meta);
          item.addEventListener("click", () => {
            state.activeRunId = r.id;
            if (state.pendingCloneIntent) {
          applyPendingIntent(state.pendingCloneIntent);
          state.pendingCloneIntent = null;
        }
        syncSelectedRadarToActiveRun();
            loadVariantsForRun(r.id, { silent: true });
            render();
          });
          sideList.append(item);
        });
      }
      side.append(sideList);

      // Right 8-Node Stage
      const stage = make("div", "vc-stage");
      const activeRun = state.runs.find((r) => r.id === state.activeRunId) || state.runs[0] || null;

      if (!activeRun) {
        stage.append(make("p", "bp-empty", "Chọn 1 clip hot từ Radar phía trên để mở Canvas 8 Node & bóc khung gốc thật."));
      } else {
        const hasReal = runHasRealFrames(activeRun);
        const n3Active = getRunNode(activeRun, "analyze");
        const activeSceneCount = (Array.isArray(n3Active?.scenes) ? n3Active.scenes.length : 0) || 5;
        const n5 = getRunNode(activeRun, "keyframes");
        const hasCloneThumbs = Array.isArray(n5?.thumbs) && n5.thumbs.length > 0;

        // Stage Header
        const stHead = make("div", "vc-stage-head");
        const stCopy = make("div");
        stCopy.append(
          make("h4", "vc-stage-title", activeRun.sourceTitle),
          make("small", "vc-stage-meta", `${activeRun.id.toUpperCase()} · ${platLabel(activeRun.sourcePlatform).toUpperCase()} ${Number(activeRun.sourceDurationS).toFixed(1)}S · ${activeRun.progressLabel}`)
        );
        const stBtns = make("div", "vc-stage-btns");
        if (activeRun.finalVideoUrl) {
          const seed = String(activeRun.finalVideoId || activeRun.id || "vid");
          let h = 2166136261;
          for (let i = 0; i < seed.length; i += 1) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
          const d = new Date(Date.now() + 7 * 3600 * 1000);
          const natName = `VID_${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}_${1000 + (h % 9000)}.mp4`;
          const dl = make("a", "bp-btn-primary bp-btn-sm", `⬇️ Tải MP4 (${natName})`);
          dl.href = activeRun.finalVideoUrl + (activeRun.finalVideoUrl.includes("?") ? "&download=1" : "?download=1");
          dl.download = natName;
          stBtns.append(dl);
        }
        const cmpBtn = make("button", "bp-btn-primary bp-btn-sm vc-compare-btn", "⚖️ Xem Khung Thật & So Sánh 1-1");
        cmpBtn.type = "button";
        cmpBtn.dataset.vcOpenCompare = "1";
        cmpBtn.addEventListener("click", () => openCompareModal(activeRun));
        stBtns.append(cmpBtn);

        if (hasReal && !hasCloneThumbs) {
          const kfBtn = make("button", "bp-btn-outline bp-btn-sm", `🎨 Duyệt & Tạo ${activeSceneCount} Khung S0 (Node 05)`);
          kfBtn.type = "button";
          kfBtn.disabled = state.busy;
          kfBtn.addEventListener("click", () => approveQueueKeyframes(activeRun));
          stBtns.append(kfBtn);
        }

        stHead.append(stCopy, stBtns);

        // Connected 8-Node Board with SVG Wires
        const boardWrap = make("div", "vc-board-wrap");
        boardWrap.append(make(
          "div",
          "vc-board-label",
          hasReal
            ? `CANVAS 8 NODE · ✅ ĐÃ BÓC ${activeSceneCount} KHUNG GỐC THẬT BẰNG FFMPEG (BẤM VÀO ${activeSceneCount} KHUNG Ở NODE 03 ĐỂ PHÓNG TO & ĐỐI CHIẾU)`
            : "CANVAS 8 NODE · ⏳ ĐANG CHỜ AGENT TẢI MP4 GỐC & BÓC KHUNG THẬT BẰNG FFMPEG"
        ));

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
          `> antigravity-real-frame-extractor · ${hasReal ? `${activeSceneCount}/${activeSceneCount} real FFmpeg frames verified` : "awaiting FFmpeg extraction"} · ${activeRun.progressLabel}`
        );

        const variantStudio = renderVariantStudioSection(activeRun);
        stage.append(stHead, boardWrap, foot, variantStudio);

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

    fetchAll();
    return {
      refresh: fetchAll,
      applyIntent(intent) {
        if (!intent) return;
        state.pendingCloneIntent = intent;
        if (!state.loading) {
          applyPendingIntent(intent);
          state.pendingCloneIntent = null;
          render();
        }
      },
      destroy() {
        if (state.resizeObserver) {
          state.resizeObserver.disconnect();
          state.resizeObserver = null;
        }
      },
      setVoicePreset(vp) {
        if (vp && vp !== state.voicePreset) {
          state.voicePreset = vp;
          render();
        }
      },
      selectRadarAd(adId) {
        if (!adId) return;
        state.selectedRadarAdId = adId;
        const matched = state.runs.find((r) => r.sourceAdId === adId);
        if (matched) state.activeRunId = matched.id;
        render();
        container.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };
  }

  const cloneCanvasApi = {
    mount: createCloneCanvasController
  };
  window.CHLVideoCloneCanvas = cloneCanvasApi;
  window.VideoCloneCanvas = cloneCanvasApi;
})();
