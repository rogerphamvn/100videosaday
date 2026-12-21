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
    selectedPortfolioRole: "all",
    tasteV6Open: false,
    brandingActionBusy: false,
    brandingActionMsg: "",
    selectedPhaseIdx: 0,
    goldenEntries: [],
    goldenSummary: null,
    goldenPolicy: null,
    goldenFilter: "all",
    goldenBusy: false,
    goldenStatusMsg: "",
    importOpen: false,
    busyAction: false,
    statusMsg: "",
    bpWorkspaceMode: "clip_flow",
    activeClipId: "",
    activeClipStep: "step1_brief",
    userPickedStep: false,
    expandAllSteps: false,
    step2LibTab: "stage1",
    step3Lane: "media",
    step3ShowAllAssets: false,
    captionsList: [],
    bpSectionFilter: "all",
    bgmCatalog: [],
    fxPackCatalog: [],
    playingBgmId: null,
    bgmCtx: null,
    bgmTimer: null,
    bgmStopNodes: [],
    radarRecommendations: null,
    cloneBlueprints: [],
    productViralClips: [],
    productViralMonid: null,
    conceptPack: null,
    conceptPackGate: null,
    selectedRadarAngleId: "",
    step1PathMode: "new_ahmc",
    step1JsonOpen: false,
    step1ActionBusy: false,
    step1ActionMsg: "",
    attachedPlanAngles: {},
    chainVideoModelId: "muse-video-2-ext"
  };

  const VERTICAL_CLIP_STEPS = [
    {
      key: "step1_brief",
      num: "01",
      shortTitle: "Angle · AHMC · JSON",
      title: "Bước 01 · Chọn Angle Radar Auto-Recommend, Brief AHMC & Mega/Negative Prompt JSON",
      subtitle: "Xem ngay các Angle thắng được Auto-Recommend từ kho Radar (để Clone 1-1) HOẶC đi lộ trình Concept mới chuẩn skill Hook–Meat–CTA tham chiếu kho Radar + MegaPrompt/NegativePrompt JSON chi tiết.",
      assetRoleBadge: "📐 ĐẦU VÀO & BRIEF (CHƯA PHẢI ASSET ĐĂNG)",
      assetRoleTone: "is-role-brief",
      isFinalAssetStep: false
    },
    {
      key: "step2_direction",
      num: "02",
      shortTitle: "Style · BGM · Giọng",
      title: "Bước 02 · Khóa Mẫu Dựng, Nhạc Nền (BGM), Hiệu Ứng (FX) & Giọng TVC",
      subtitle: "Creative Director chọn & khóa trước khi dựng: 1/4 mẫu dựng, giọng VieNeu-TTS 48kHz (4 Nữ + 3 Nam), BGM ($0 nghe thử), FX Craft, 18 Muse & 132 Explainer.",
      assetRoleBadge: "🎚️ CẤU HÌNH DỰNG (CHƯA PHẢI ASSET ĐĂNG)",
      assetRoleTone: "is-role-config",
      isFinalAssetStep: false
    },
    {
      key: "step3_produce",
      num: "03",
      shortTitle: "Ảnh S0 · Demo · Clone",
      title: "Bước 03 · Dựng Ảnh S0, Video Demo 15–17s hoặc Canvas Clone 8-Node",
      subtitle: "Tạo nguyên liệu trung gian (Ảnh khóa S0 + Clip AI thô + Demo 15–17s) qua MCP / Cloud hoặc bóc tách bản Clone 1-1 qua 8-Node Canvas. Duyệt Demo trước khi kéo dài.",
      assetRoleBadge: "🎞️ ASSET TRUNG GIAN · RAW / DEMO (CHƯA PHẢI FINAL)",
      assetRoleTone: "is-role-raw",
      isFinalAssetStep: false
    },
    {
      key: "step4_expand",
      num: "04",
      shortTitle: "Chuỗi 30–60s & Biến thể",
      title: "Bước 04 · Mở Rộng Chuỗi 30s · 45s · 60s & Nhân Bản Đa Biến Thể",
      subtitle: "Sau khi chốt Demo 15–17s, mở rộng thành chuỗi đồng bộ 30s/45s/60s (riêng Muse 2 tối đa 30s/clip: 30s=1 clip, 60s=2 clip), hoặc nhân bản nhiều biến thể từ bản Clone thắng.",
      assetRoleBadge: "🧩 KỊCH BẢN CHUỖI & BIẾN THỂ (CHƯA PHẢI FINAL)",
      assetRoleTone: "is-role-chain",
      isFinalAssetStep: false
    },
    {
      key: "step5_cd_gate",
      num: "05",
      shortTitle: "🏆 Final MP4 & CD Gate",
      title: "Bước 05 · Cổng Duyệt Creative Director (≥40/50) & 🏆 FINAL VIDEO ASSET (MP4)",
      subtitle: "ĐÂY LÀ NƠI NHẬN FILE VIDEO CUỐI CÙNG ĐỂ ĐĂNG: bản MP4 hoàn chỉnh đã ghép phụ đề, giọng đọc, nhạc nền -14 LUFS & qua cổng duyệt mù Creative Director (≥40/50, 0 lỗi-tử).",
      assetRoleBadge: "🏆 FINAL VIDEO ASSET (THÀNH PHẨM CUỐI ĐỂ ĐĂNG)",
      assetRoleTone: "is-role-final",
      isFinalAssetStep: true
    },
    {
      key: "step6_publish",
      num: "06",
      shortTitle: "📦 Gói Đăng (MP4 + Cap)",
      title: "Bước 06 · 📦 GÓI XUẤT BẢN CUỐI CÙNG (Final MP4 + Caption 5 Nền Tảng → Tab 02)",
      subtitle: "Ghép Final Video MP4 từ Bước 05 cùng bộ Caption 5 nền tảng (TikTok · FB Reels · IG Reels · Shopee Video · YT Shorts) thành gói hoàn chỉnh đẩy sang Tab 02 Social Plan Studio.",
      assetRoleBadge: "📦 GÓI XUẤT BẢN CUỐI (FINAL MP4 + CAPTION 5 KÊNH)",
      assetRoleTone: "is-role-pack",
      isFinalAssetStep: true
    }
  ];

  const DEFAULT_BGM_CATALOG = [
    {
      id: "bgm-botanical-dew",
      titleVi: "Sương Mai Tĩnh Lặng",
      moodTag: "Organic · Calm Morning · Botanical",
      bpm: 88,
      instruments: "Acoustic felt piano + plucked kalimba + soft bamboo brush percussion",
      voDuckDb: -22,
      synthProfile: { chords: [["C4", "E4", "G4", "B4"], ["A3", "C4", "E4", "G4"], ["F3", "A3", "C4", "E4"], ["G3", "B3", "D4", "F4"]], wave: "sine", filterHz: 1150, groove: "ambient-dew" },
      bestForAngles: ["A9", "A10", "A14", "A16"],
      bestForCategories: ["bodycare", "skincare", "spa"],
      arcs: { 30: "0–15s Kalimba mở nhẹ · 15–30s Piano sáng & chime dịu", 45: "0–15s Intro tĩnh · 15–30s Guitar nhẹ · 30–45s Hợp âm ấm", 60: "0–15s Intro · 15–30s Kalimba · 30–45s Cello trầm · 45–60s Emotional bloom" }
    },
    {
      id: "bgm-crisp-lab",
      titleVi: "Nhịp Khoa Học Tinh Gọn",
      moodTag: "Precision · Lab Proof · Engineering",
      bpm: 108,
      instruments: "Muted marimba pulse + clean analog synth pluck + tight rimshot click",
      voDuckDb: -20,
      synthProfile: { chords: [["D4", "F4", "A4", "C5"], ["Bb3", "D4", "F4", "A4"], ["G3", "Bb3", "D4", "F4"], ["A3", "C#4", "E4", "G4"]], wave: "triangle", filterHz: 1850, groove: "lab-pulse" },
      bestForAngles: ["A3", "A8", "A9", "A11"],
      bestForCategories: ["gia dụng", "lab", "demo"],
      arcs: { 30: "0–15s Marimba 108 BPM · 15–30s Synth nhấn thông số", 45: "0–15s Tick chính xác · 15–30s Bass gọn · 30–45s Rimshot lab proof", 60: "0–15s Marimba · 15–30s Tách lớp bass · 30–45s Lab kiểm chứng · 45–60s Pad sáng CTA" }
    },
    {
      id: "bgm-ugc-groove",
      titleVi: "Lo-Fi Đời Thường",
      moodTag: "Authentic · KOC Storytelling",
      bpm: 96,
      instruments: "Warm Rhodes electric piano + brushed lo-fi snare + vinyl texture",
      voDuckDb: -22,
      synthProfile: { chords: [["E4", "G4", "B4", "D5"], ["C4", "E4", "G4", "B4"], ["A3", "C4", "E4", "G4"], ["B3", "D#4", "F#4", "A4"]], wave: "sine", filterHz: 1320, groove: "lofi-swing" },
      bestForAngles: ["A1", "A6", "A12", "A15"],
      bestForCategories: ["koc", "ugc", "review"],
      arcs: { 30: "0–15s Rhodes ấm · 15–30s Drum brush nhẹ", 45: "0–15s Groove tự nhiên · 15–30s Bass ấm · 30–45s Giải tỏa thắc mắc", 60: "0–15s Rhodes mộc · 15–30s Nhịp lo-fi · 30–45s Hòa thanh sáng · 45–60s Hành trình 7 ngày" }
    },
    {
      id: "bgm-luxury-tvc",
      titleVi: "TVC Ánh Sáng Studio",
      moodTag: "Editorial · Premium · Flagship",
      bpm: 78,
      instruments: "Grand piano resonance + lush chamber strings + glassy shimmer",
      voDuckDb: -23,
      synthProfile: { chords: [["F4", "A4", "C5", "E5"], ["D4", "F4", "A4", "C5"], ["Bb3", "D4", "F4", "A4"], ["C4", "E4", "G4", "Bb4"]], wave: "triangle", filterHz: 980, groove: "studio-swell" },
      bestForAngles: ["A10", "A14", "A16"],
      bestForCategories: ["luxury", "tvc", "quà tặng"],
      arcs: { 30: "0–15s Grand piano 78 BPM · 15–30s Chamber strings", 45: "0–15s Piano tối giản · 15–30s Strings nở dần · 30–45s Hòa âm trầm lắng", 60: "0–15s Mở không gian · 15–30s Shimmer mỏng · 30–45s Cao trào dây · 45–60s Unboxing S0" }
    },
    {
      id: "bgm-punch-hook",
      titleVi: "Nhịp Chốt Sắc Nét",
      moodTag: "High-Retention · Direct Response",
      bpm: 122,
      instruments: "Tight synth pluck + crisp finger snap + clean sub kick",
      voDuckDb: -19,
      synthProfile: { chords: [["A3", "C4", "E4", "G4"], ["F3", "A3", "C4", "E4"], ["C4", "E4", "G4", "B4"], ["G3", "B3", "D4", "F4"]], wave: "triangle", filterHz: 2200, groove: "direct-punch" },
      bestForAngles: ["A2", "A4", "A5", "A7"],
      bestForCategories: ["chốt đơn", "offer", "combo"],
      arcs: { 30: "0–15s Snap hit 0–2s · 15–30s Beat drive chốt CTA", 45: "0–15s Hook sắc · 15–30s Nhịp nhanh · 30–45s Half-time proof + CTA", 60: "0–15s Punch hook · 15–30s Drive · 30–45s Lab proof · 45–60s Full energy CTA" }
    },
    {
      id: "bgm-ritual-sunset",
      titleVi: "Chạm Hương Cuối Ngày",
      moodTag: "Warm Storytelling · Daily Ritual",
      bpm: 84,
      instruments: "Nylon acoustic guitar + soft shaker + warm wind chime",
      voDuckDb: -22,
      synthProfile: { chords: [["D4", "F#4", "A4", "C#5"], ["B3", "D4", "F#4", "A4"], ["G3", "B3", "D4", "F#4"], ["A3", "C#4", "E4", "G4"]], wave: "sine", filterHz: 1480, groove: "acoustic-arpeggio" },
      bestForAngles: ["A10", "A12", "A14", "A16"],
      bestForCategories: ["bodycare", "home-care", "story"],
      arcs: { 30: "0–15s Guitar mộc · 15–30s Chime nhẹ kết ấm", 45: "0–15s Motif guitar · 15–30s Bed gần gũi · 30–45s Bass ấm tin cậy", 60: "0–15s Motif · 15–30s Bed · 30–45s Bass entry · 45–60s Emotional swell & chime" }
    }
  ];

  const DEFAULT_FX_PACK_CATALOG = [
    {
      id: "fx-caustic-atelier",
      titleVi: "Ánh Sáng Thủy Tinh & Caustics",
      motionRecipeRef: "Muse-Light-04 · video-motion-715#G203",
      visualLayers: { light: "Animated daylight water-glass caustic shadow pass", type: "Editorial Fraunces + Be Vietnam Pro", transition: "0.35s optical light-leak dissolve", callout3d: "Floating translucent glass spec tag", foley: "Fine water/mist shimmer + soft glass clink (-18dB)" },
      craftUpgradeVsBasic: "Thay slide chữ phẳng bằng khúc xạ ánh nắng tự nhiên + âm thanh xúc giác chân thực.",
      bestForTemplates: ["tpl-product-demo-3d", "tpl-lookbook-beat"],
      bestForAngles: ["A9", "A10", "A14", "A16"]
    },
    {
      id: "fx-lab-telemetry",
      titleVi: "Phóng Đại Vật Lý & Macro Callout",
      motionRecipeRef: "Explainer-Vox · video-motion-715#G214",
      visualLayers: { light: "Clean studio rim-key neutral 5600K", type: "Tabular JetBrains Mono + crisp pill badges", transition: "Match-cut đúng micro-beat", callout3d: "Animated 3D SVG leader-lines + magnifier loupe", foley: "Subtle mechanical click + soft air whoosh" },
      craftUpgradeVsBasic: "Phóng đại thông số vật lý thật (0.08mm, vòng cổ, chất liệu) bằng đường dẫn 3D chính xác.",
      bestForTemplates: ["tpl-product-demo-3d", "tpl-spec-counter", "tpl-split-compare"],
      bestForAngles: ["A3", "A8", "A9", "A11"]
    },
    {
      id: "fx-kinetic-editorial",
      titleVi: "Chữ Chuyển Động Editorial Việt",
      motionRecipeRef: "video-motion-715#PM-096 · HyperFrames Beat-Snap",
      visualLayers: { light: "Warm linen cyclorama vignette", type: "Masked line-reveal + karaoke word highlight 9:16", transition: "1-frame crisp J-cut + mask wipe", callout3d: "Layered background typography behind S0 cutout", foley: "Crisp paper flick + subtle sub-thump on hook" },
      craftUpgradeVsBasic: "Loại bỏ phụ đề tĩnh nhàm chán; khóa retention 3 giây đầu với chữ Việt đủ dấu an toàn 9:16.",
      bestForTemplates: ["tpl-split-compare", "tpl-result-first", "tpl-top-list"],
      bestForAngles: ["A2", "A4", "A5", "A7"]
    },
    {
      id: "fx-macro-parallax-3d",
      titleVi: "Chiều Sâu 2.5D & Tách Lớp S0",
      motionRecipeRef: "HyperFrames-3D-Stage · Muse-Depth",
      visualLayers: { light: "Directional specular sweep across locked S0 photo", type: "Clean floating spatial caption card", transition: "Smooth 220ms spring camera push-in", callout3d: "2.5D depth-separated S0 pedestal + floating highlight", foley: "Velvet air swell + crisp box/wood tap" },
      craftUpgradeVsBasic: "Tạo chiều sâu máy quay điện ảnh từ ảnh S0 thật mà không làm méo hay dựng giả hình học sản phẩm.",
      bestForTemplates: ["tpl-product-demo-3d", "tpl-unboxing-asmr", "tpl-spec-counter"],
      bestForAngles: ["A9", "A11", "A14"]
    },
    {
      id: "fx-ugc-tactile-cut",
      titleVi: "Cắt Nhịp Thật & Foley Chạm Tay",
      motionRecipeRef: "TikReel-5Pass-Punch · video-motion-715#G045",
      visualLayers: { light: "Natural window-light color balance (zero glitch)", type: "High-contrast readable native caption (safe-zone)", transition: "Clean straight cuts + subtle 1.06x punch-in", callout3d: "Minimalist proof sticker & check-pill", foley: "Real hand touch, brush bristle & room-tone bed" },
      craftUpgradeVsBasic: "Xóa cảm giác nhựa AI / edit lố; giữ trọn sự chân thật của cảnh đời thường & bàn tay thật.",
      bestForTemplates: ["tpl-story-broll", "tpl-step-by-step", "tpl-pov-meme"],
      bestForAngles: ["A1", "A6", "A12", "A15", "A17"]
    },
    {
      id: "fx-luxury-anamorphic",
      titleVi: "Quang Học TVC & Bụi Sương Mịn",
      motionRecipeRef: "Muse-Studio-16 · video-motion-715#G112",
      visualLayers: { light: "Subtle warm gold-emerald edge bloom + micro-bokeh", type: "Wide-tracked Fraunces + Be Vietnam Pro titles", transition: "0.4s velvety cross-dissolve", callout3d: "Fine hairline brand crest & S0 packaging reveal frame", foley: "Soft silk shimmer + warm resonant chord" },
      craftUpgradeVsBasic: "Nâng chất lượng kể chuyện thương hiệu 60s lên đẳng cấp TVC flagship.",
      bestForTemplates: ["tpl-lookbook-beat", "tpl-unboxing-asmr", "tpl-story-broll"],
      bestForAngles: ["A10", "A14", "A16"]
    }
  ];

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
  const naturalMediaName = (item, ext = "mp4") => {
    if (item && typeof item.naturalFilename === "string" && item.naturalFilename.trim()) return item.naturalFilename.trim();
    const seed = String(item?.id || item?.jobId || "media");
    let h = 2166136261;
    for (let i = 0; i < seed.length; i += 1) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    const epoch = Number(item?.updatedAt || item?.createdAt || 0);
    const ms = epoch > 1e12 ? epoch : (epoch > 1e9 ? epoch * 1000 : Date.now());
    const d = new Date(ms + 7 * 3600 * 1000);
    const ymd = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
    const prefix = /^(mp4|mov|webm)$/i.test(ext) ? "VID" : "IMG";
    return `${prefix}_${ymd}_${1000 + (h % 9000)}.${ext}`;
  };
  const getMount = () => document.querySelector("[data-sv-live-brand-mount]");
  const getBgmList = () => (Array.isArray(state.bgmCatalog) && state.bgmCatalog.length ? state.bgmCatalog : DEFAULT_BGM_CATALOG);
  const getFxList = () => (Array.isArray(state.fxPackCatalog) && state.fxPackCatalog.length ? state.fxPackCatalog : DEFAULT_FX_PACK_CATALOG);

  function stopBgmSynth() {
    if (state.bgmTimer) {
      clearTimeout(state.bgmTimer);
      state.bgmTimer = null;
    }
    if (Array.isArray(state.bgmStopNodes)) {
      state.bgmStopNodes.forEach((fn) => { try { fn(); } catch {} });
    }
    state.bgmStopNodes = [];
    if (state.playingBgmId) {
      state.playingBgmId = null;
    }
  }

  function stopAllAuditions(exceptEl = null) {
    stopBgmSynth();
    document.querySelectorAll(".bp-root audio, .bp-root video").forEach((el) => {
      if (el !== exceptEl && !el.paused) {
        try { el.pause(); } catch {}
      }
    });
  }

  function bindSingletonMedia(el) {
    if (!el || el.dataset.bpSingletonBound) return el;
    el.dataset.bpSingletonBound = "1";
    el.addEventListener("play", () => {
      stopAllAuditions(el);
      document.querySelectorAll("[data-bp-bgm-play-btn]").forEach((b) => {
        b.textContent = "▶ Nghe thử BGM ($0)";
      });
    });
    return el;
  }

  function toggleBgmAudition(track) {
    if (!track) return;
    if (state.playingBgmId === track.id) {
      stopBgmSynth();
      render();
      return;
    }
    stopAllAuditions(null);
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      // Strictly instantiate/resume AudioContext inside click handler for iPad Safari
      if (!state.bgmCtx || state.bgmCtx.state === "closed") {
        state.bgmCtx = new AudioCtx();
      }
      if (state.bgmCtx.state === "suspended") {
        state.bgmCtx.resume().catch(() => {});
      }
      const ctx = state.bgmCtx;
      const now = ctx.currentTime;
      const dur = 10.0;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(0.14, now + 0.35);
      master.gain.setValueAtTime(0.14, now + dur - 0.8);
      master.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(Number(track.synthProfile?.filterHz) || 1250, now);
      filter.Q.setValueAtTime(1.1, now);
      filter.connect(master);
      master.connect(ctx.destination);

      const chords = Array.isArray(track.synthProfile?.chords) && track.synthProfile.chords.length
        ? track.synthProfile.chords
        : [[261.63, 329.63, 392.0], [220.0, 261.63, 329.63]];
      const wave = ["sine", "triangle", "sawtooth", "square"].includes(track.synthProfile?.wave)
        ? track.synthProfile.wave
        : "sine";
      const bpm = Math.max(60, Math.min(150, Number(track.bpm) || 96));
      const beatSec = 60 / bpm;
      const barSec = beatSec * 2;
      const stopFns = [];

      const NOTE_SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
      const noteToHz = (val) => {
        if (typeof val === "number" && Number.isFinite(val) && val > 20) return val;
        const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(String(val || "").trim());
        if (!m) return 261.63;
        const semi = (NOTE_SEMITONES[m[1].toUpperCase()] ?? 0) + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
        const midi = (Number(m[3]) + 1) * 12 + semi;
        return 440 * Math.pow(2, (midi - 69) / 12);
      };

      let t = now;
      let step = 0;
      while (t < now + dur - 0.15) {
        const rawChord = chords[step % chords.length];
        const chord = Array.isArray(rawChord) ? rawChord : [261.63, 329.63, 392.0];
        const segDur = Math.min(barSec, (now + dur) - t);
        chord.forEach((rawNote, idx) => {
          const freq = noteToHz(rawNote);
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = idx === 0 ? "sine" : wave;
          osc.frequency.setValueAtTime(idx === 0 ? freq * 0.5 : freq, t);
          const peak = idx === 0 ? 0.28 : 0.14;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(peak, t + 0.08);
          g.gain.exponentialRampToValueAtTime(0.001, t + segDur);
          osc.connect(g);
          g.connect(filter);
          osc.start(t);
          osc.stop(t + segDur + 0.02);
          stopFns.push(() => { try { osc.stop(); osc.disconnect(); } catch {} });
        });
        t += barSec;
        step += 1;
      }

      stopFns.push(() => { try { master.disconnect(); } catch {} });
      state.bgmStopNodes = stopFns;
      state.playingBgmId = track.id;
      state.bgmTimer = setTimeout(() => {
        stopBgmSynth();
        render();
      }, dur * 1000 + 150);
      render();
    } catch {
      stopBgmSynth();
    }
  }

  async function fetchFlowForClip(projectId, conceptId) {
    if (!projectId || !conceptId) return;
    try {
      const flowRes = await fetch(`/api/edited-videos/production-flow?projectId=${encodeURIComponent(projectId)}&conceptId=${encodeURIComponent(conceptId)}`, {
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      });
      if (!flowRes.ok) return;
      const fData = await flowRes.json().catch(() => ({}));
      if (fData.flow) state.prodFlow = fData.flow;
      if (Array.isArray(fData.stage1Versions)) state.stage1Versions = fData.stage1Versions;
      if (Array.isArray(fData.voiceCatalog)) state.voiceCatalog = fData.voiceCatalog;
      if (Array.isArray(fData.bgmCatalog) && fData.bgmCatalog.length) state.bgmCatalog = fData.bgmCatalog;
      if (Array.isArray(fData.fxPackCatalog) && fData.fxPackCatalog.length) state.fxPackCatalog = fData.fxPackCatalog;
      if (fData.flow?.selectedMuseStyleSlug) state.selectedMusePresetSlug = fData.flow.selectedMuseStyleSlug;
      if (fData.flow?.selectedExplainerStyleId) state.selectedExplainerStyleId = fData.flow.selectedExplainerStyleId;
      if (fData.explainerMeta) state.explainerMeta = fData.explainerMeta;
      render();
    } catch {}
  }

  function buildClipCatalog(mp, editedVideos, projectMedia) {
    const map = new Map();
    const concepts = Array.isArray(mp?.concepts) ? mp.concepts : [];
    concepts.forEach((c) => {
      const cid = String(c.id || "").trim();
      if (!cid || map.has(cid)) return;
      map.set(cid, {
        id: cid,
        title: c.title || `Concept ${cid}`,
        skuCode: c.skuCode || "",
        channel: c.channel || "TikTok / Reels",
        hookText: c.hookText || "",
        awareness: c.awareness || "",
        targetDurationS: Number(c.targetDurationS) || 30,
        requiresS0Upload: Boolean(c.requiresS0Upload),
        compliancePass: c.compliance?.pass !== false,
        portfolioRole: c.portfolioRole || "performance",
        creativeArchetype: c.creativeArchetype || null,
        isCloneEntry: /clone/i.test(cid)
      });
    });
    const evs = Array.isArray(editedVideos) ? editedVideos : [];
    evs.forEach((ev) => {
      const cid = String(ev.conceptId || "").trim();
      if (!cid || map.has(cid)) return;
      map.set(cid, {
        id: cid,
        title: ev.title || `Clip ${cid}`,
        skuCode: (mp?.skus || [])[0]?.skuCode || "",
        channel: "TikTok / Reels",
        hookText: "",
        awareness: /clone/i.test(cid) ? "Clone 1-1 Winning Angle" : "Performance Video",
        targetDurationS: Math.round(Number(ev.durationS) || 30),
        requiresS0Upload: false,
        compliancePass: ev.qaSummary?.tt06Compliant !== false,
        isCloneEntry: /clone/i.test(cid) || /clone/i.test(ev.id || "")
      });
    });
    const mediaItems = [
      ...(Array.isArray(projectMedia?.videos) ? projectMedia.videos : []),
      ...(Array.isArray(projectMedia?.images) ? projectMedia.images : [])
    ];
    mediaItems.forEach((m) => {
      const cid = String(m.conceptId || "").trim();
      if (!cid || map.has(cid)) return;
      map.set(cid, {
        id: cid,
        title: `Clip ${cid}`,
        skuCode: (mp?.skus || [])[0]?.skuCode || "",
        channel: "TikTok / Reels",
        hookText: "",
        awareness: /clone/i.test(cid) ? "Clone 1-1 Winning Angle" : "Media Production",
        targetDurationS: 30,
        requiresS0Upload: false,
        compliancePass: true,
        isCloneEntry: /clone/i.test(cid)
      });
    });
    if (!map.size) {
      map.set("C01", {
        id: "C01",
        title: "Concept C01",
        skuCode: (mp?.skus || [])[0]?.skuCode || "",
        channel: "TikTok / Reels",
        hookText: "",
        awareness: "Problem Aware",
        targetDurationS: 30,
        requiresS0Upload: false,
        compliancePass: true,
        isCloneEntry: false
      });
    }
    return [...map.values()].map((item) => {
      const clipEdited = evs.filter((v) => String(v.conceptId || "").toUpperCase() === item.id.toUpperCase());
      const approved = clipEdited.find((v) => v.cdStatus === "cd_approved") || null;
      const vidCount = (projectMedia?.videos || []).filter((v) => String(v.conceptId || "").toUpperCase() === item.id.toUpperCase()).length;
      const imgCount = (projectMedia?.images || []).filter((im) => String(im.conceptId || "").toUpperCase() === item.id.toUpperCase()).length;
      return {
        ...item,
        editedCount: clipEdited.length,
        approvedVideo: approved,
        rawVideoCount: vidCount,
        rawImageCount: imgCount
      };
    });
  }

  function computeClipStepStates({ clipObj, mp, flow, editedVideos, projectMedia, captionsList, bgmList, fxList, videoTemplates }) {
    const cid = clipObj?.id || "C01";
    const cidUpper = cid.toUpperCase();
    const sources = Array.isArray(projectMedia?.sources) ? projectMedia.sources : [];
    const clipImages = (Array.isArray(projectMedia?.images) ? projectMedia.images : []).filter((x) => String(x.conceptId || "").toUpperCase() === cidUpper);
    const clipVideos = (Array.isArray(projectMedia?.videos) ? projectMedia.videos : []).filter((x) => String(x.conceptId || "").toUpperCase() === cidUpper);
    const clipEdited = (Array.isArray(editedVideos) ? editedVideos : []).filter((v) => String(v.conceptId || "").toUpperCase() === cidUpper);
    const clipEditedIds = new Set(clipEdited.map((v) => v.id));
    const bestApproved = clipEdited.find((v) => v.cdStatus === "cd_approved") || null;
    const longestEdited = clipEdited.reduce((acc, v) => (!acc || Number(v.durationS || 0) > Number(acc.durationS || 0) ? v : acc), null);
    const clipCaptions = (Array.isArray(captionsList) ? captionsList : []).filter((c) => {
      const cCid = String(c.conceptId || "").toUpperCase();
      return cCid === cidUpper || (c.videoId && clipEditedIds.has(c.videoId));
    });

    const curTpl = (videoTemplates || []).find((t) => t.id === (flow?.selectedTemplateId || bestApproved?.templateId));
    const curBgm = (bgmList || []).find((b) => b.id === (flow?.selectedBgmId || flow?.cdDirection?.recommendedBgmId));
    const curFx = (fxList || []).find((f) => f.id === (flow?.selectedFxPackId || flow?.cdDirection?.recommendedFxPackId));

    const s1Done = Boolean(cid && sources.length > 0 && (clipObj?.compliancePass !== false));
    const s2Done = Boolean(flow?.cdDirectionApproved || (bestApproved && (flow?.selectedTemplateId || bestApproved.templateId)));
    const s3Done = Boolean(flow?.lockedDemoVideoId || clipEdited.length > 0 || clipVideos.length > 0);
    const s4Done = Boolean((longestEdited && Number(longestEdited.durationS || 0) >= 22) || (flow?.lockedDemoVideoId && Array.isArray(flow?.chainPlan?.clips) && flow.chainPlan.clips.length >= 2));
    const s5Done = Boolean(bestApproved);
    const s6Done = clipCaptions.length > 0;

    const states = [
      {
        key: "step1_brief",
        done: s1Done,
        summary: s1Done
          ? `Đã khóa ${cid} · ${sources.length} ảnh thật S0 · ${clipObj?.compliancePass !== false ? "TT 06/2011 PASS" : "Cần kiểm TT06"}`
          : `Đang chọn ${cid} · ${sources.length} ảnh S0 (cần ảnh nguồn S0 sản phẩm)`
      },
      {
        key: "step2_direction",
        done: s2Done,
        summary: `${curTpl?.title || flow?.selectedTemplateId || "Chọn mẫu"} · Giọng ${flow?.selectedVoicePreset || "Thục Đoan"} · ${curBgm?.titleVi || "BGM"} · ${curFx?.titleVi || "FX"}${s2Done ? " · ✅ CD khóa" : " · Chờ CD duyệt combo"}`
      },
      {
        key: "step3_produce",
        done: s3Done,
        summary: s3Done
          ? `${clipImages.length} ảnh S0 + ${clipVideos.length} clip AI${clipEdited.length ? ` · ${clipEdited.length} bản dựng MP4` : ""}${flow?.lockedDemoVideoId ? " · ✅ Đã chốt Demo" : ""}`
          : `Chưa có media/Demo 15–17s cho ${cid} — bấm chạy Ảnh S0 & Demo hoặc mở Clone 8-Node`
      },
      {
        key: "step4_expand",
        done: s4Done,
        summary: longestEdited && Number(longestEdited.durationS || 0) >= 22
          ? `✅ Đã dựng clip dài ${Math.round(longestEdited.durationS)}s (${cid}) · Chuỗi ${flow?.targetChainDurationS || 30}s sẵn sàng`
          : (flow?.lockedDemoVideoId
            ? `Đã mở khóa chuỗi ${flow?.targetChainDurationS || 30}s (${Math.round((flow?.targetChainDurationS || 30) / 15)}×15s) — chờ xếp lệnh dựng`
            : `Chờ chốt Demo 15–17s ở Bước 03 trước khi kéo dài 30–60s`)
      },
      {
        key: "step5_cd_gate",
        done: s5Done,
        summary: bestApproved
          ? `✅ CD SHIP ${bestApproved.cdScore ?? 0}/50 · ${Number(bestApproved.durationS).toFixed(1)}s${bestApproved.lufsMeasured != null ? ` · ${Number(bestApproved.lufsMeasured).toFixed(1)} LUFS` : ""} · Sẵn tải MP4`
          : (clipEdited.length
            ? `⏳ Có ${clipEdited.length} bản dựng chờ cổng duyệt CD (≥40/50)`
            : `Chưa có bản MP4 thành phẩm cho ${cid}`)
      },
      {
        key: "step6_publish",
        done: s6Done,
        summary: s6Done
          ? `✅ Đã có ${clipCaptions.length} caption đa kênh cho ${cid} — sẵn sang Tab 02 Social Plan`
          : `Chưa tạo bộ Caption 5 kênh cho ${cid} — bấm sinh caption & đẩy lên Tab 02`
      }
    ];

    const firstPending = states.find((st) => !st.done)?.key || "step5_cd_gate";
    const doneCount = states.filter((st) => st.done).length;
    return {
      states,
      byKey: Object.fromEntries(states.map((s) => [s.key, s])),
      doneCount,
      totalCount: states.length,
      recommendedStep: firstPending,
      clipImages,
      clipVideos,
      clipEdited,
      bestApproved,
      clipCaptions
    };
  }

  async function fetchPlan(projectId) {
    if (!projectId) return;
    const isSameProject = state.projectId === projectId;
    state.projectId = projectId;
    if (!isSameProject) {
      state.activeClipId = "";
      state.userPickedStep = false;
    }
    state.loading = true;
    state.error = null;
    render();
    try {
      const flowCid = state.activeClipId || "C02";
      const [res, goldRes, cloudRes, editedRes, flowRes, expRes, capData, cloneBpRes, prodViralRes, cpRes] = await Promise.all([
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
        fetch(`/api/edited-videos/production-flow?projectId=${encodeURIComponent(projectId)}&conceptId=${encodeURIComponent(flowCid)}`, {
          credentials: "same-origin",
          headers: { Accept: "application/json" }
        }).catch(() => null),
        fetch(`/api/edited-videos/explainer-styles?projectId=${encodeURIComponent(projectId)}&station=all&limit=${state.explainerLimit || 24}`, {
          credentials: "same-origin",
          headers: { Accept: "application/json" }
        }).catch(() => null),
        window.CaptionStudioUI?.fetchCaptions ? window.CaptionStudioUI.fetchCaptions(projectId, false).catch(() => null) : Promise.resolve(null),
        fetch(`/api/integrations/mcp/clone-blueprints?projectId=${encodeURIComponent(projectId)}&limit=8`, {
          credentials: "same-origin",
          headers: { Accept: "application/json" }
        }).catch(() => null),
        fetch(`/api/angle-radar/product-viral?projectId=${encodeURIComponent(projectId)}`, {
          credentials: "same-origin",
          headers: { Accept: "application/json" }
        }).catch(() => null),
        fetch(`/api/integrations/mcp/concept-pack?projectId=${encodeURIComponent(projectId)}`, {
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
      if (capData && Array.isArray(capData.captions)) {
        state.captionsList = capData.captions;
      }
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
        if (Array.isArray(fData.bgmCatalog) && fData.bgmCatalog.length) state.bgmCatalog = fData.bgmCatalog;
        if (Array.isArray(fData.fxPackCatalog) && fData.fxPackCatalog.length) state.fxPackCatalog = fData.fxPackCatalog;
        if (fData.flow?.selectedMuseStyleSlug) state.selectedMusePresetSlug = fData.flow.selectedMuseStyleSlug;
        if (fData.flow?.selectedExplainerStyleId) state.selectedExplainerStyleId = fData.flow.selectedExplainerStyleId;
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
      const clipCatalog = buildClipCatalog(state.masterPlan, state.editedVideos, state.projectMedia);
      if (!state.activeClipId || !clipCatalog.some((c) => c.id === state.activeClipId)) {
        const bestClip = clipCatalog.find((c) => c.approvedVideo) || clipCatalog[0];
        state.activeClipId = bestClip?.id || "C01";
        state.cloudConceptId = state.activeClipId;
      }
      if (state.activeClipId && state.activeClipId !== flowCid) {
        fetchFlowForClip(projectId, state.activeClipId);
      }
      if (state.editedVideos.length && !state.editedVideos.some((v) => v.id === state.activeEditedVideoId)) {
        const activeClipMatch = state.editedVideos.find((v) => String(v.conceptId || "").toUpperCase() === state.activeClipId.toUpperCase());
        const flowMatch = activeClipMatch || state.editedVideos.find((v) =>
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
      if (cloneBpRes && cloneBpRes.ok) {
        const cbData = await cloneBpRes.json().catch(() => ({}));
        state.radarRecommendations = cbData.recommendations || null;
        state.cloneBlueprints = Array.isArray(cbData.blueprints) ? cbData.blueprints : [];
      }
      if (prodViralRes && prodViralRes.ok) {
        const pvData = await prodViralRes.json().catch(() => ({}));
        state.productViralClips = Array.isArray(pvData.clips) ? pvData.clips : [];
        state.productViralMonid = pvData.monid || null;
      }
      if (cpRes && cpRes.ok) {
        const cpData = await cpRes.json().catch(() => ({}));
        state.conceptPack = cpData.pack || null;
        state.conceptPackGate = { pass: Boolean(cpData.gatePass), gate: cpData.gate || null };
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
          conceptId: payload.conceptId || state.activeClipId || "C02",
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
      if (Array.isArray(data.bgmCatalog) && data.bgmCatalog.length) state.bgmCatalog = data.bgmCatalog;
      if (Array.isArray(data.fxPackCatalog) && data.fxPackCatalog.length) state.fxPackCatalog = data.fxPackCatalog;
      if (data.flow?.selectedMuseStyleSlug) state.selectedMusePresetSlug = data.flow.selectedMuseStyleSlug;
      if (data.flow?.selectedExplainerStyleId) state.selectedExplainerStyleId = data.flow.selectedExplainerStyleId;
      if (Array.isArray(data.editedVideos)) state.editedVideos = data.editedVideos;
      if (["remix_cd_direction", "revoice_demo", "build_demo"].includes(payload.action)) {
        const refRes = await fetch(`/api/edited-videos?projectId=${encodeURIComponent(state.projectId)}`, {
          credentials: "same-origin",
          headers: { Accept: "application/json" }
        }).catch(() => null);
        if (refRes && refRes.ok) {
          const eData = await refRes.json().catch(() => ({}));
          if (Array.isArray(eData.videos)) state.editedVideos = eData.videos;
          if (Array.isArray(eData.editRequests)) state.editRequests = eData.editRequests;
        }
      }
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

    // 1. Top Hero + Human-in-the-Loop Staff Approval Bar + 2-Mode Workspace Switcher
    const approved = mp.overallApprovalStatus === "approved_for_production";
    const allVideos = Array.isArray(state.projectMedia?.videos) ? state.projectMedia.videos : [];
    const allImages = Array.isArray(state.projectMedia?.images) ? state.projectMedia.images : [];
    const allSources = Array.isArray(state.projectMedia?.sources) ? state.projectMedia.sources : [];
    const bgmList = getBgmList();
    const fxList = getFxList();

    const clipCatalogAll = buildClipCatalog(mp, state.editedVideos, state.projectMedia);
    const clipCatalog = state.selectedSku === "all"
      ? clipCatalogAll
      : clipCatalogAll.filter((c) => !c.skuCode || c.skuCode === state.selectedSku);
    const visibleClipList = clipCatalog.length ? clipCatalog : clipCatalogAll;
    if (!state.activeClipId || !visibleClipList.some((c) => c.id === state.activeClipId)) {
      state.activeClipId = (visibleClipList.find((c) => c.approvedVideo) || visibleClipList[0])?.id || "C01";
    }
    const activeClipId = state.activeClipId;
    const activeClipObj = visibleClipList.find((c) => c.id === activeClipId) || visibleClipList[0];
    state.cloudConceptId = activeClipId;

    const selectActiveClip = (nextCid, opts = {}) => {
      const target = String(nextCid || "").trim();
      if (!target) return;
      state.activeClipId = target;
      state.cloudConceptId = target;
      const matchEd = (state.editedVideos || []).find((v) => String(v.conceptId || "").toUpperCase() === target.toUpperCase());
      if (matchEd) {
        state.activeEditedVideoId = matchEd.id;
        if (matchEd.templateId) state.selectedTplId = matchEd.templateId;
      }
      if (opts.step) {
        state.activeClipStep = opts.step;
        state.userPickedStep = true;
      }
      if (opts.mode) state.bpWorkspaceMode = opts.mode;
      render();
      fetchFlowForClip(state.projectId, target);
      if (opts.scrollToFlow) {
        setTimeout(() => document.querySelector("[data-bp-clip-bar]")?.scrollIntoView({ behavior: "smooth", block: "start" }), 40);
      }
    };

    const goToVerticalStep = (stepKey, opts = {}) => {
      state.bpWorkspaceMode = "clip_flow";
      state.activeClipStep = stepKey;
      state.userPickedStep = true;
      if (opts.step2LibTab) state.step2LibTab = opts.step2LibTab;
      if (opts.step3Lane) state.step3Lane = opts.step3Lane;
      render();
      setTimeout(() => {
        const el = opts.selector
          ? document.querySelector(opts.selector)
          : document.querySelector(`[data-bp-vstep="${stepKey}"]`);
        el?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 40);
    };

    const hero = make("section", "bp-hero");
    const heroLeft = make("div", "bp-hero-info");
    const badgeRow = make("div", "bp-badge-row");
    const heroChips = [
      make("span", "bp-chip is-lime", `Brand: ${mp.brandName} · ${mp.shopUsername}`),
      make("span", "bp-chip", `${mp.skuCount} SKU trong Brand`),
      make("span", "bp-chip", `${mp.totalConcepts} Concept Demo`),
      mp.creativePortfolioMix
        ? make("span", "bp-chip is-violet", `🎨 Taste v6 · ${mp.creativePortfolioMix.performancePct}% Perf / ${mp.creativePortfolioMix.brandingPct}% Branding`)
        : null,
      make("span", `bp-chip ${mp.complianceSummary?.pass ? "is-mint" : "is-coral"}`,
        mp.complianceSummary?.pass
          ? `✅ ${mp.complianceSummary.regulation} · 0 vi phạm`
          : `⛔ ${mp.complianceSummary.violationCount} lỗi compliance`),
      make("span", `bp-chip ${approved ? "is-mint" : "is-amber"}`,
        approved ? "✅ Đã duyệt · Sẵn sàng Production Media" : "⏳ Chờ Marketing Staff duyệt Plan")
    ].filter(Boolean);
    badgeRow.append(...heroChips);
    heroLeft.append(
      badgeRow,
      make("h2", "bp-title", `Master Brand Performance & Dây Chuyền Dọc Từng Clip — ${mp.brandName}`),
      make("p", "bp-sub", "Chiều ngang 01 → 02 → 03 quản trị từ Brand → Lịch đăng → Concept Demo. Chiều dọc bên dưới chia rõ 6 bước tuần tự (01 → 06) cho từng clip cụ thể — chọn clip đang làm và đi thẳng từ trên xuống dưới.")
    );

    const heroActions = make("div", "bp-hero-actions");
    const btnImport = make("button", "bp-btn-outline", state.importOpen ? "✕ Đóng nhập R&D JSON" : "+ Nhập R&D Handoff JSON");
    btnImport.type = "button";
    btnImport.addEventListener("click", () => { state.importOpen = !state.importOpen; render(); });

    const defaultDrillSku = (mp.skus || [])[0] || {};
    const dispatchDrill = (tabName, skuObj = null) => {
      const targetSku = skuObj || (state.selectedSku !== "all" ? (mp.skus || []).find((x) => x.skuCode === state.selectedSku) : defaultDrillSku) || {};
      window.dispatchEvent(new CustomEvent("studio:drill-sku", {
        detail: {
          tab: tabName,
          brandName: mp.brandName,
          skuCode: targetSku.skuCode || "",
          skuName: targetSku.skuName || "",
          skus: mp.skus || []
        }
      }));
    };

    const btnApprove = make("button", `bp-btn-primary${approved ? " is-approved" : ""}`,
      approved ? "✅ Đã duyệt · 02. Mở Social Plan Studio →" : "✅ Duyệt Plan & Mở Sản Xuất Media");
    btnApprove.type = "button";
    btnApprove.disabled = state.busyAction;
    btnApprove.addEventListener("click", () => {
      if (approved) {
        dispatchDrill("social");
      } else {
        submitApproval("approved");
      }
    });
    const btnConceptJump = make("button", "bp-btn-outline", "03. Concept Demo →");
    btnConceptJump.type = "button";
    btnConceptJump.addEventListener("click", () => dispatchDrill("concept"));

    const btnClonePill = make("button", "bp-btn-outline bp-nav-pill", "🧬 Clone Video 8-Node →");
    btnClonePill.type = "button";
    btnClonePill.addEventListener("click", () => {
      const cloneNav = document.querySelector('[data-studio-view-btn="clone"]');
      if (cloneNav) {
        cloneNav.click();
      } else {
        window.dispatchEvent(new CustomEvent("studio:open-clone-studio", {
          detail: { projectId: state.projectId, from: "brand_performance_topbar" }
        }));
      }
    });

    heroActions.append(btnImport, btnClonePill, btnConceptJump, btnApprove);
    hero.append(heroLeft, heroActions);
    wrap.append(hero);

    // 1.05. Clean 2-Mode Top Switcher (Per-Clip Vertical 6-Step Flow vs Brand Portfolio & R&D D6.1)
    const modeBar = make("nav", "bp-workspace-mode-bar");
    modeBar.setAttribute("aria-label", "Chế độ làm việc Tab 01");
    modeBar.dataset.bpWorkspaceModeBar = "1";
    const modeBtns = make("div", "bp-workspace-mode-tabs");
    [
      ["clip_flow", `🎬 Lộ Trình Dọc 6 Bước Cho Từng Clip (${activeClipId})`, "Đi tuần tự Bước 01 → Bước 06 cho 1 clip cụ thể"],
      ["portfolio", `📊 Quản Trị Portfolio Brand, R&D D6.1 & Lịch 4 Tuần (${mp.skuCount} SKU)`, "Tổng quan tài chính, KPI ngưỡng dừng & lịch đa sản phẩm"]
    ].forEach(([mk, ml, msub]) => {
      const mb = make("button", `bp-wmode-btn${state.bpWorkspaceMode === mk ? " is-active" : ""}`);
      mb.type = "button";
      mb.dataset.bpWorkspaceMode = mk;
      mb.setAttribute("aria-pressed", String(state.bpWorkspaceMode === mk));
      mb.append(make("strong", "", ml), make("small", "", msub));
      mb.addEventListener("click", () => {
        state.bpWorkspaceMode = mk;
        render();
      });
      modeBtns.append(mb);
    });
    modeBar.append(modeBtns);
    wrap.append(modeBar);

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

    // 1.1. Portfolio Top Builder (Brand Rollup KPI Strip + Multi-SKU Portfolio Cards)
    const buildPortfolioTopSections = () => {
      const frag = document.createDocumentFragment();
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
      frag.append(kpiGrid);

      const skuSection = make("section", "bp-section");
      skuSection.append(make("h3", "bp-sec-title", `Danh mục sản phẩm thuộc Brand ${mp.brandName} (${mp.skuCount} SKU) — Chọn SKU để lọc hoặc drill-down sang Studio 02 / 03`));
      const skuGrid = make("div", "bp-sku-grid");
      (mp.skus || []).forEach((s) => {
        const card = make("article", `bp-sku-card${state.selectedSku === s.skuCode ? " is-active" : ""}`);
        card.append(
          make("div", "bp-sku-head", `${s.skuCode} · ${s.verdict}`),
          make("strong", "bp-sku-name", s.skuName),
          make("div", "bp-sku-metrics", `Giá bán: ${vndFull(s.retailPriceVnd)}${s.cogsVnd ? ` · COGS: ${vndFull(s.cogsVnd)}` : ""}${s.cmOnPlatformPct != null ? ` · CM sàn: ${s.cmOnPlatformPct}%` : ""}`),
          make("div", "bp-sku-metrics", `Pha 1: ${s.phase1Units} u (${vnd(s.phase1GmvVnd)}) · Pha 2: ${s.phase2Units} u (${vnd(s.phase2GmvVnd)}) · ${s.conceptCount} concepts`),
          s.roasTarget ? make("div", "bp-sku-guard", `ROAS_BE ${s.roasBe}× · Target ${s.roasTarget}× · CPA ≤ ${vndFull(s.cpaMaxVnd)} · CPC ≤ ${vndFull(s.cpcCapVnd)}`) : make("div", "bp-sku-guard", "Hero SKU đang hoạt động trong Concept Studio + S0 thật")
        );
        const skuActRow = make("div", "bp-sku-actions");
        const clipFlowBtn = make("button", "bp-btn-primary bp-btn-sm", "🎬 Lộ trình 6 bước SKU này →");
        clipFlowBtn.type = "button";
        clipFlowBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          state.selectedSku = s.skuCode;
          state.bpWorkspaceMode = "clip_flow";
          render();
        });
        const spDrillBtn = make("button", "bp-btn-outline bp-btn-sm", "📅 Social Plan →");
        spDrillBtn.type = "button";
        spDrillBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          dispatchDrill("social", s);
        });
        const cdDrillBtn = make("button", "bp-btn-outline bp-btn-sm", "Concept Demo →");
        cdDrillBtn.type = "button";
        cdDrillBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          dispatchDrill("concept", s);
        });
        skuActRow.append(clipFlowBtn, spDrillBtn, cdDrillBtn);
        card.append(skuActRow);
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
      frag.append(skuSection);
      return frag;
    };

    // 1.2. Shared Media Pools & Helpers for Per-Clip 6-Step Builders
    const visualPool = [
      ...allImages.map((im) => im.url),
      ...allSources.map((s) => s.dataUrl)
    ].filter(Boolean);
    const posterForConcept = (cid, fallbackIdx = 0) => {
      const exact = allImages.find((im) => im.conceptId === cid);
      return exact?.url || visualPool[fallbackIdx % Math.max(1, visualPool.length)] || "";
    };

    const buildCdDirectionConsole = (flowObj, activeEdited) => {
      const cdDir = flowObj.cdDirection || {};
      const selectedBgmId = flowObj.selectedBgmId || cdDir.recommendedBgmId || bgmList[0]?.id || "bgm-botanical-dew";
      const selectedFxPackId = flowObj.selectedFxPackId || cdDir.recommendedFxPackId || fxList[0]?.id || "fx-caustic-atelier";
      const musePresets = Array.isArray(state.musePromptKit?.presets) ? state.musePromptKit.presets : [];
      const selectedMuseSlug = flowObj.selectedMuseStyleSlug || state.selectedMusePresetSlug || cdDir.recommendedMuseSlug || state.musePromptKit?.autoMatch?.presetSlug || musePresets[0]?.slug || "";
      const selectedExpId = flowObj.selectedExplainerStyleId || state.selectedExplainerStyleId || cdDir.recommendedExplainerStyleId || state.explainerRecommended?.[0]?.id || state.explainerStyles?.[0]?.id || "";
      const curBgm = bgmList.find((b) => b.id === selectedBgmId) || bgmList[0];
      const curFx = fxList.find((f) => f.id === selectedFxPackId) || fxList[0];

      const consoleBox = make("div", "bp-cd-console");
      consoleBox.dataset.bpCdDirectionConsole = "1";

      const head = make("div", "bp-cd-console-head");
      const headCopy = make("div");
      const cdApproved = Boolean(flowObj.cdDirectionApproved || cdDir.approved);
      const scoreVal = cdDir.score != null ? cdDir.score : 92;
      const topBadges = make("div", "bp-badge-row");
      topBadges.append(
        make("span", "bp-chip is-lime", "🛡️ Creative Director In-Charge"),
        make("span", "bp-chip is-mint", `CD Match Score: ${scoreVal}/100`),
        make("span", `bp-chip ${cdApproved ? "is-mint" : "is-amber"}`, cdApproved ? "✅ CD Đã Duyệt Combo" : "⏳ Chờ CD Khóa Combo")
      );
      headCopy.append(
        topBadges,
        make("h4", "bp-cd-console-title", "🎛️ Phòng Đạo Diễn Creative Director — Nhạc Nền (BGM) · Hiệu Ứng Chi Tiết (FX) · Kho Style"),
        make("p", "bp-sub", cdDir.rationaleVi || `Đề xuất đồng bộ ${curBgm?.titleVi || "BGM"} + ${curFx?.titleVi || "FX Craft"} để tối ưu giữ chân 3s đầu và giữ nguyên 100% ảnh nguồn S0.`)
      );

      const gatesRow = make("div", "bp-cd-gates-row");
      const gates = Array.isArray(cdDir.gates) && cdDir.gates.length
        ? cdDir.gates
        : [
            { id: "s0", label: "S0 & Anti-Slop", pass: true },
            { id: "audio", label: "-14 LUFS + Ducking", pass: true },
            { id: "safe916", label: "Chữ Việt 9:16", pass: true },
            { id: "tt06", label: "TT 06/2011", pass: Boolean(mp.complianceSummary?.pass !== false) }
          ];
      gates.forEach((g) => {
        const gChip = make("span", `bp-chip ${g.pass ? "is-mint" : "is-coral"}`, `${g.pass ? "✅" : "⛔"} ${g.label}`);
        if (g.detail) gChip.title = g.detail;
        gatesRow.append(gChip);
      });
      head.append(headCopy, gatesRow);
      consoleBox.append(head);

      if (cdDir.overrideWarning) {
        consoleBox.append(make("div", "bp-alert", `⚠️ Lưu ý Creative Director: ${cdDir.overrideWarning}`));
      }

      const pickers = make("div", "bp-cd-pickers");
      const sendDirUpdate = (patch, msg) => updateProductionFlow({
        action: "update_cd_direction",
        conceptId: activeEdited?.conceptId || activeClipId || "C02",
        bgmId: patch.bgmId ?? selectedBgmId,
        fxPackId: patch.fxPackId ?? selectedFxPackId,
        museStyleSlug: patch.museStyleSlug ?? selectedMuseSlug,
        explainerStyleId: patch.explainerStyleId ?? selectedExpId,
        voicePreset: flowObj.selectedVoicePreset || "Ngọc Huyền",
        templateId: flowObj.selectedTemplateId || "tpl-split-compare",
        autoPickByCd: false
      }, msg, { keepViewStage: true });

      // Picker 1: BGM Music (6 Moods) + $0 Audition
      const bgmCard = make("div", "bp-cd-picker-card");
      const bgmSel = document.createElement("select");
      bgmList.forEach((b) => bgmSel.add(new Option(`${b.titleVi} (${b.bpm} BPM)`, b.id, false, b.id === selectedBgmId)));
      bgmSel.addEventListener("change", () => sendDirUpdate({ bgmId: bgmSel.value }, "Đã cập nhật nhạc nền BGM trong cấu hình CD."));
      const isPlayingThisBgm = state.playingBgmId === curBgm?.id;
      const audBtn = make("button", isPlayingThisBgm ? "bp-btn-primary bp-btn-sm" : "bp-btn-outline bp-btn-sm", isPlayingThisBgm ? "⏹ Dừng BGM" : "▶ Nghe thử BGM ($0)");
      audBtn.type = "button";
      audBtn.dataset.bpBgmPlayBtn = curBgm?.id || "";
      audBtn.addEventListener("click", () => toggleBgmAudition(curBgm));
      const bgmMeta = make("div", "bp-cd-picker-meta");
      bgmMeta.append(
        make("span", "", `🎼 ${curBgm?.bpm || 90} BPM · ${curBgm?.instruments || "Piano + Pad"}`),
        make("span", "", `🔊 VO Ducking: ${curBgm?.voDuckDb ?? -22} dB (${curBgm?.moodTag || "Editorial"})`)
      );
      const bgmAct = make("div", "bp-cd-picker-actions");
      bgmAct.append(audBtn);
      bgmCard.append(make("label", "", "🎵 1. Nhạc Nền (BGM — 6 Mood)"), bgmSel, bgmMeta, bgmAct);

      // Picker 2: Richer FX / Motion Pack (6 Craft Packs)
      const fxCard = make("div", "bp-cd-picker-card");
      const fxSel = document.createElement("select");
      fxList.forEach((f) => fxSel.add(new Option(`${f.titleVi} (${f.motionRecipeRef})`, f.id, false, f.id === selectedFxPackId)));
      fxSel.addEventListener("change", () => sendDirUpdate({ fxPackId: fxSel.value }, "Đã cập nhật gói hiệu ứng & motion chi tiết."));
      const layers = curFx?.visualLayers || {};
      const fxMeta = make("div", "bp-cd-picker-meta");
      fxMeta.append(
        make("span", "", `💡 Ánh sáng: ${layers.light || "Studio daylight"} · 🔤 Type: ${layers.type || "Editorial"}`),
        make("span", "", `🎞️ Transition: ${layers.transition || "Match-cut"} · 🧊 3D: ${layers.callout3d || "Pointer S0"}`),
        make("span", "", `🔊 Foley: ${layers.foley || "Tactile ASMR"} · ✨ ${curFx?.craftUpgradeVsBasic || ""}`)
      );
      fxCard.append(make("label", "", "✨ 2. Hiệu Ứng Chi Tiết & Motion (6 Gói Craft)"), fxSel, fxMeta);

      // Picker 3: Style Kho Quay Thật (18 Muse) & 3D (132 Explainer)
      const styleCard = make("div", "bp-cd-picker-card");
      const museSel = document.createElement("select");
      if (musePresets.length) {
        musePresets.forEach((p) => museSel.add(new Option(`Muse · ${p.titleVi} (${p.ratio || "9:16"})`, p.slug, false, p.slug === selectedMuseSlug)));
      } else {
        museSel.add(new Option(selectedMuseSlug ? `Muse · ${selectedMuseSlug}` : "Muse Preset (tải từ Kho Style)", selectedMuseSlug || ""));
      }
      museSel.addEventListener("change", () => {
        state.selectedMusePresetSlug = museSel.value;
        sendDirUpdate({ museStyleSlug: museSel.value }, "Đã cập nhật Style Quay Thật Muse.");
      });

      const expOptionsMap = new Map();
      [...(state.explainerRecommended || []), ...(state.explainerStyles || [])].forEach((st) => {
        if (st && st.id && !expOptionsMap.has(st.id)) expOptionsMap.set(st.id, st);
      });
      const expSel = document.createElement("select");
      if (expOptionsMap.size) {
        expOptionsMap.forEach((st) => expSel.add(new Option(`3D · ${st.title}`, st.id, false, st.id === selectedExpId)));
      } else {
        expSel.add(new Option(selectedExpId ? `3D · ${selectedExpId}` : "Explainer 3D Style (từ 132 mẫu)", selectedExpId || ""));
      }
      expSel.addEventListener("change", () => {
        state.selectedExplainerStyleId = expSel.value;
        sendDirUpdate({ explainerStyleId: expSel.value }, "Đã cập nhật Explainer 3D Style.");
      });

      const openStyleBtn = make("button", "bp-btn-outline bp-btn-sm", "👁️ Mở Kho Style trực quan ↓");
      openStyleBtn.type = "button";
      openStyleBtn.addEventListener("click", () => {
        goToVerticalStep("step2_direction", { step2LibTab: "muse", selector: "[data-bp-muse-gallery]" });
      });
      const styleMeta = make("div", "bp-cd-picker-meta");
      styleMeta.append(make("span", "", `Đang ghép: Muse (${selectedMuseSlug || "Auto"}) + 3D (${selectedExpId || "Auto"}) · Pass E++ S0`));
      const styleAct = make("div", "bp-cd-picker-actions");
      styleAct.append(openStyleBtn);
      styleCard.append(make("label", "", "🎨 3. Style Quay Thật & 3D (18 Muse + 132 Explainer)"), museSel, expSel, styleMeta, styleAct);

      pickers.append(bgmCard, fxCard, styleCard);
      consoleBox.append(pickers);

      // Honest Runtime Status Diff Bar (Kongming Guardrail)
      const bakedBgmId = activeEdited?.qaSummary?.bgmId || "";
      const bakedFxId = activeEdited?.qaSummary?.fxPackId || "";
      const isBakedMatch = Boolean(activeEdited && bakedBgmId && bakedFxId && bakedBgmId === selectedBgmId && bakedFxId === selectedFxPackId);
      const diffBar = make("div", `bp-cd-diff-bar${isBakedMatch ? " is-synced" : " is-pending"}`);
      const diffCopy = make("div", "bp-cd-diff-copy");
      diffCopy.append(
        make("strong", "", isBakedMatch
          ? "✅ Đã phối BGM + Hiệu Ứng này trong MP4 thật"
          : "🎛️ CD đã chọn & khóa cấu hình — chờ dựng lại MP4 thật"),
        make("small", "", isBakedMatch
          ? `MP4 đang phát (${activeEdited.id}) đã bake đúng ${curBgm?.titleVi || bakedBgmId} + ${curFx?.titleVi || bakedFxId}.`
          : `Đang chọn: ${curBgm?.titleVi || selectedBgmId} + ${curFx?.titleVi || selectedFxPackId}${activeEdited ? ` (MP4 hiện tại đang dùng: ${bakedBgmId || "mặc định cũ"} / ${bakedFxId || "mặc định cũ"})` : ""}. Bấm nút bên phải để dựng lại MP4 thật ($0).`)
      );

      const diffActions = make("div", "bp-stage-actions");
      const autoPickBtn = make("button", "bp-btn-outline bp-btn-sm", "🧠 Creative Director Tự Chọn & Duyệt Combo Tối Ưu");
      autoPickBtn.type = "button";
      autoPickBtn.disabled = state.flowBusy;
      autoPickBtn.addEventListener("click", () => updateProductionFlow({
        action: "cd_approve_direction",
        conceptId: activeEdited?.conceptId || activeClipId || "C02",
        bgmId: selectedBgmId,
        fxPackId: selectedFxPackId,
        museStyleSlug: selectedMuseSlug,
        explainerStyleId: selectedExpId,
        voicePreset: flowObj.selectedVoicePreset || "Ngọc Huyền",
        templateId: flowObj.selectedTemplateId || "tpl-split-compare",
        autoPickByCd: true
      }, "Creative Director đã tự chọn & phê duyệt combo BGM + FX + Style tối ưu!", { keepViewStage: true }));

      const remixBtn = make("button", "bp-btn-primary bp-btn-sm", "🎵 Phối Lại Nhạc Nền + Hiệu Ứng + Style Cho Clip Này (MCP · $0)");
      remixBtn.type = "button";
      remixBtn.disabled = state.flowBusy;
      remixBtn.addEventListener("click", () => updateProductionFlow({
        action: "remix_cd_direction",
        conceptId: activeEdited?.conceptId || activeClipId || "C02",
        demoVideoId: activeEdited?.id || null,
        bgmId: selectedBgmId,
        fxPackId: selectedFxPackId,
        museStyleSlug: selectedMuseSlug,
        explainerStyleId: selectedExpId,
        voicePreset: flowObj.selectedVoicePreset || "Ngọc Huyền",
        templateId: flowObj.selectedTemplateId || activeEdited?.templateId || "tpl-split-compare",
        targetDurationS: activeEdited ? Math.round(activeEdited.durationS || 15) : 15,
        cdApproveNow: true
      }, "Đã xếp lệnh phối lại BGM + Hiệu Ứng + Style thành MP4 mới ($0 API)!", { keepViewStage: true }));

      diffActions.append(autoPickBtn, remixBtn);
      diffBar.append(diffCopy, diffActions);
      consoleBox.append(diffBar);
      return consoleBox;
    };

    const buildAvLibrarySection = (flowObj) => {
      const avSec = make("section", "bp-section bp-av-lib-sec");
      avSec.dataset.bpAvLib = "1";
      const avHead = make("div", "bp-cal-head");
      const avCopy = make("div");
      avCopy.append(
        make("h3", "bp-sec-title", `🎵 Kho Nhạc Nền BGM (${bgmList.length} Mood · Nghe Thử $0) & ✨ ${fxList.length} Gói Hiệu Ứng Chi Tiết`),
        make("p", "bp-sub", "Nghe thử trực tiếp từng track nhạc nền BGM bằng Web Audio Synth ($0 API, tương thích iPad Safari) và xem thông số từng lớp Ánh sáng · Typography · Transition · 3D Callout · Foley trước khi khóa trong Phòng Đạo Diễn.")
      );
      avHead.append(avCopy);
      avSec.append(avHead);

      const split = make("div", "bp-av-lib-split");

      const bgmCol = make("div", "bp-av-lib-col");
      bgmCol.append(make("strong", "", `🎵 6 Mood Nhạc Nền BGM (Auto Ducking -22 dB cho VO)`));
      const bGrid = make("div", "bp-av-lib-grid");
      bgmList.forEach((b) => {
        const isSel = flowObj?.selectedBgmId === b.id;
        const isPlay = state.playingBgmId === b.id;
        const card = make("article", `bp-av-lib-card${isSel ? " is-selected" : ""}`);
        const cHead = make("div", "bp-av-lib-head");
        cHead.append(
          make("strong", "", b.titleVi),
          make("span", `bp-tag ${isSel ? "is-mint" : "is-id"}`, `${b.bpm} BPM · ${b.moodTag}`)
        );
        const cAct = make("div", "bp-cd-picker-actions");
        const pBtn = make("button", isPlay ? "bp-btn-primary bp-btn-sm" : "bp-btn-outline bp-btn-sm", isPlay ? "⏹ Dừng ($0)" : "▶ Nghe thử BGM ($0)");
        pBtn.type = "button";
        pBtn.dataset.bpBgmPlayBtn = b.id;
        pBtn.addEventListener("click", () => toggleBgmAudition(b));
        const pickBtn = make("button", isSel ? "bp-btn-primary bp-btn-sm" : "bp-btn-outline bp-btn-sm", isSel ? "✅ Đang chọn" : "Chọn BGM này");
        pickBtn.type = "button";
        pickBtn.disabled = state.flowBusy || isSel;
        pickBtn.addEventListener("click", () => updateProductionFlow({
          action: "update_cd_direction",
          bgmId: b.id,
          fxPackId: flowObj?.selectedFxPackId || fxList[0]?.id,
          museStyleSlug: flowObj?.selectedMuseStyleSlug || state.selectedMusePresetSlug || "",
          explainerStyleId: flowObj?.selectedExplainerStyleId || state.selectedExplainerStyleId || "",
          voicePreset: flowObj?.selectedVoicePreset || "Ngọc Huyền",
          templateId: flowObj?.selectedTemplateId || "tpl-split-compare",
          autoPickByCd: false
        }, `Đã chọn nhạc nền "${b.titleVi}" cho CD Console!`, { keepViewStage: true }));
        cAct.append(pBtn, pickBtn);
        card.append(cHead, make("small", "bp-post-meta", `🎹 ${b.instruments} · VO Duck ${b.voDuckDb} dB · Hợp góc: ${(b.bestForAngles || []).join(", ")}`), cAct);
        bGrid.append(card);
      });
      bgmCol.append(bGrid);

      const fxCol = make("div", "bp-av-lib-col");
      fxCol.append(make("strong", "", `✨ 6 Gói Hiệu Ứng Chi Tiết & Motion Craft (Thay thế slide thô)`));
      const fGrid = make("div", "bp-av-lib-grid");
      fxList.forEach((f) => {
        const isSel = flowObj?.selectedFxPackId === f.id;
        const card = make("article", `bp-av-lib-card${isSel ? " is-selected" : ""}`);
        const cHead = make("div", "bp-av-lib-head");
        cHead.append(
          make("strong", "", f.titleVi),
          make("span", `bp-tag ${isSel ? "is-mint" : "is-sku"}`, f.motionRecipeRef)
        );
        const ly = f.visualLayers || {};
        const pickBtn = make("button", isSel ? "bp-btn-primary bp-btn-sm" : "bp-btn-outline bp-btn-sm", isSel ? "✅ Đang chọn FX này" : "Chọn gói FX này");
        pickBtn.type = "button";
        pickBtn.disabled = state.flowBusy || isSel;
        pickBtn.addEventListener("click", () => updateProductionFlow({
          action: "update_cd_direction",
          bgmId: flowObj?.selectedBgmId || bgmList[0]?.id,
          fxPackId: f.id,
          museStyleSlug: flowObj?.selectedMuseStyleSlug || state.selectedMusePresetSlug || "",
          explainerStyleId: flowObj?.selectedExplainerStyleId || state.selectedExplainerStyleId || "",
          voicePreset: flowObj?.selectedVoicePreset || "Ngọc Huyền",
          templateId: flowObj?.selectedTemplateId || "tpl-split-compare",
          autoPickByCd: false
        }, `Đã chọn gói hiệu ứng "${f.titleVi}" cho CD Console!`, { keepViewStage: true }));
        card.append(
          cHead,
          make("small", "bp-post-meta", `💡 ${ly.light || ""} · 🎞️ ${ly.transition || ""} · 🧊 ${ly.callout3d || ""}`),
          make("small", "bp-post-meta", `🔊 Foley: ${ly.foley || ""} · ✨ ${f.craftUpgradeVsBasic || ""}`),
          pickBtn
        );
        fGrid.append(card);
      });
      fxCol.append(fGrid);

      split.append(bgmCol, fxCol);
      avSec.append(split);
      return avSec;
    };

    const flowForLibs = state.prodFlow || {
      selectedBgmId: bgmList[0]?.id,
      selectedFxPackId: fxList[0]?.id,
      selectedVoicePreset: "Ngọc Huyền",
      selectedTemplateId: "tpl-split-compare"
    };

    const editedList = Array.isArray(state.editedVideos) ? state.editedVideos : [];
    const editedByTpl = new Map();
    editedList.forEach((ev) => {
      if (!editedByTpl.has(ev.templateId)) editedByTpl.set(ev.templateId, ev);
    });
    const topRec = state.templateRecommendations[0] || null;
    const flow = state.prodFlow || {
      currentStage: "stage1_template_pick",
      selectedTemplateId: "tpl-split-compare",
      selectedVoicePreset: "Ngọc Huyền",
      lockedDemoVideoId: null,
      targetChainDurationS: 30,
      chainPlan: null
    };
    const isLocked17 = Boolean(flow.lockedDemoVideoId);
    const clipMatchingEdited = editedList.filter((v) => String(v.conceptId || "").toUpperCase() === activeClipId.toUpperCase());
    const activeEditedForClip = editedList.find((v) => v.id === state.activeEditedVideoId && String(v.conceptId || "").toUpperCase() === activeClipId.toUpperCase())
      || clipMatchingEdited[0]
      || editedList.find((v) => v.id === state.activeEditedVideoId)
      || editedList[0]
      || null;

    const activeDemoRef = activeEditedForClip;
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
          make("p", "bp-sub", `Bấm chọn giọng ở trên chỉ lưu lựa chọn cấu hình — file MP4 đã dựng không tự đổi giọng cũ. Bấm "🎙️ Áp Giọng ${flow.selectedVoicePreset}" để giữ nguyên 100% khung hình 3D và lồng lại giọng ${flow.selectedVoicePreset} 48kHz trong ~30s ($0 API).`)
        );
        const revoiceBtn = make("button", "bp-btn-primary bp-btn-sm", `🎙️ Áp Giọng ${flow.selectedVoicePreset} Vào Demo (~30s · $0)`);
        revoiceBtn.type = "button";
        revoiceBtn.disabled = state.flowBusy;
        revoiceBtn.addEventListener("click", () => updateProductionFlow({
          action: "revoice_demo",
          conceptId: activeDemoRef?.conceptId || activeClipId || "C02",
          demoVideoId: activeDemoRef?.id || null,
          templateId: flow.selectedTemplateId || "tpl-split-compare",
          voicePreset: flow.selectedVoicePreset
        }, `Đã xếp lệnh lồng lại Demo sang giọng ${flow.selectedVoicePreset} ($0 API)`, { keepViewStage: true }));
        actions.append(revoiceBtn);
      } else {
        copy.append(
          make("strong", "", `✅ Demo đang phát ĐÚNG giọng ${activeDemoVoice} (VieNeu-TTS 48kHz · -14.0 LUFS)`),
          make("p", "bp-sub", readyForPickedVer
            ? `Giọng và bản Demo đã khớp! Chuyển sang Bước 03 để chốt Demo hoặc Bước 05 để xem & tải MP4 thành phẩm.`
            : `Đang chọn ${pickedVerObj?.versionCode || "Ver mới"} (${pickedVerObj?.title || flow.selectedTemplateId}) — chưa có Demo MP4 riêng cho mẫu này. Bấm nút bên phải để xếp lệnh dựng Demo 15–17s mới!`)
        );
      }
      if (!readyForPickedVer && pickedVerObj) {
        const buildVerBtn = make("button", "bp-btn-primary bp-btn-sm", `🎬 Dựng Demo ${pickedVerObj.demoTargetS}s Theo ${pickedVerObj.versionCode} + Giọng ${flow.selectedVoicePreset} ($0)`);
        buildVerBtn.type = "button";
        buildVerBtn.disabled = state.flowBusy;
        buildVerBtn.addEventListener("click", () => updateProductionFlow({
          action: "build_demo",
          conceptId: activeClipId || "C02",
          templateId: pickedVerObj.templateId,
          voicePreset: flow.selectedVoicePreset
        }, `Đã xếp lệnh dựng Demo ${pickedVerObj.demoTargetS}s theo ${pickedVerObj.versionCode} + giọng ${flow.selectedVoicePreset}`, { keepViewStage: true }));
        actions.append(buildVerBtn);
      }
      const goS5 = make("button", "bp-btn-outline bp-btn-sm", "▶ Sang Bước 05: Nghe & Kiểm Duyệt MP4 →");
      goS5.type = "button";
      goS5.addEventListener("click", () => goToVerticalStep("step5_cd_gate", { selector: "[data-bp-edited-showcase]" }));
      actions.append(goS5);
      bar.append(copy, actions);
      return bar;
    };

    const buildStage1VoiceAndTemplatesPanel = () => {
      const stageBox = make("div", "bp-stage-flow");
      stageBox.dataset.bpStageFlow = "1";
      const allVoices = state.voiceCatalog || [];
      const femaleCount = allVoices.filter((v) => v.gender === "female").length;
      const maleCount = allVoices.filter((v) => v.gender === "male").length;
      const vWrap = make("div", "bp-voice-audition-box");
      const vHeadBar = make("div", "bp-cal-head");
      const vHeadCopy = make("div");
      vHeadCopy.append(
        make("strong", "bp-voice-head", `🎙️ Giọng đọc TVC tự nhiên — VieNeu-TTS v3 Turbo (${allVoices.length} giọng: ${femaleCount} Nữ + ${maleCount} Nam · 48 kHz · $0 API · Đang chọn: ${flow.selectedVoicePreset})`),
        make("p", "bp-sub", "Bấm ▶ nghe thử trực tiếp giọng Nữ / Nam TVC Việt bản địa rồi bấm Chọn → Chọn 1/4 bản mẫu khởi đầu bên dưới.")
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
        bindSingletonMedia(aud);
        const pickVBtn = make("button", isSel ? "bp-btn-primary bp-btn-sm" : "bp-btn-outline bp-btn-sm", isSel ? `✅ Đang chọn giọng ${vc.presetName}` : `Chọn giọng ${vc.presetName}`);
        pickVBtn.type = "button";
        pickVBtn.disabled = state.flowBusy || isSel;
        pickVBtn.addEventListener("click", () => updateProductionFlow({
          action: "select_template",
          conceptId: activeClipId || "C02",
          templateId: flow.selectedTemplateId || "tpl-split-compare",
          voicePreset: vc.presetName
        }, `Đã chọn giọng TVC VieNeu-TTS: ${vc.presetName} (48 kHz) cho ${activeClipId}!`, { keepViewStage: true }));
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
          ? posterForConcept(readyVer.conceptId || activeClipId || "C02", idx)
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
            ? (isPicked ? "✅ Đang chọn Ver này → Xem ở Bước 05" : `Chọn ${ver.versionCode} → Xem Demo ${Math.round(readyVer.durationS)}s`)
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
              conceptId: activeClipId || "C02",
              templateId: ver.templateId,
              voicePreset: flow.selectedVoicePreset || "Thục Đoan"
            }, `Đã chọn ${ver.versionCode} (${ver.title}) + Giọng ${flow.selectedVoicePreset} cho ${activeClipId}!`, { keepViewStage: true });
          } else {
            updateProductionFlow({
              action: "build_demo",
              conceptId: activeClipId || "C02",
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
      if (state.flowMsg) stageBox.append(make("p", "bp-status", state.flowMsg));
      return stageBox;
    };

    const buildStage2DemoLockPanel = () => {
      const box = make("div", "bp-stage-flow");
      const activeDemo = activeEditedForClip;
      const s2Bar = make("div", "bp-stage2-bar");
      const s2Info = make("div");
      s2Info.append(
        make("strong", "", `Cổng Chốt Demo Ngắn 15–17s cho ${activeClipId} (Giọng MP4: ${activeDemoVoice} · Đang chọn: ${flow.selectedVoicePreset})`),
        make("p", "bp-sub", activeDemo
          ? `Bản dựng gần nhất: ${activeDemo.conceptId} (${Number(activeDemo.durationS).toFixed(1)}s · CD ${activeDemo.cdScore ?? 0}/50). Chốt bản Demo đạt chuẩn để mở khóa Bước 04 (Chuỗi 30s / 45s / 60s).`
          : `Chưa có bản Demo MP4 cho ${activeClipId}. Chạy tạo ảnh S0 & video 15s ở bên dưới, hoặc chọn 1 mẫu dựng ở Bước 02.`)
      );
      const s2Btns = make("div", "bp-stage-actions");
      const backBtn = make("button", "bp-btn-outline bp-btn-sm", "↩ Đổi Mẫu / Giọng (Bước 02)");
      backBtn.type = "button";
      backBtn.addEventListener("click", () => goToVerticalStep("step2_direction", { step2LibTab: "stage1" }));
      s2Btns.append(backBtn);
      if (activeDemo && activeDemo.cdStatus === "cd_approved") {
        const lockBtn = make(
          "button",
          "bp-btn-primary bp-btn-sm",
          isLocked17 && flow.lockedDemoVideoId === activeDemo.id
            ? "✅ Đã chốt Demo → Sang Bước 04 (Chuỗi 30–60s)"
            : `✅ Chốt Demo ${Math.round(activeDemo.durationS)}s này → Mở Bước 04 (Chuỗi 30–60s)`
        );
        lockBtn.type = "button";
        lockBtn.disabled = state.flowBusy;
        lockBtn.addEventListener("click", () => {
          if (isLocked17 && flow.lockedDemoVideoId === activeDemo.id) {
            goToVerticalStep("step4_expand");
            return;
          }
          updateProductionFlow({
            action: "lock_demo_17s",
            conceptId: activeDemo.conceptId || activeClipId || "C02",
            demoVideoId: activeDemo.id,
            voicePreset: flow.selectedVoicePreset || "Thục Đoan",
            targetChainDurationS: flow.targetChainDurationS || 30
          }, `Đã chốt Demo ${activeDemo.conceptId} (${Math.round(activeDemo.durationS)}s) — mở khóa Bước 04 chuỗi 30s / 45s / 60s!`, { keepViewStage: true });
        });
        s2Btns.append(lockBtn);
      }
      s2Bar.append(s2Info, s2Btns);
      box.append(s2Bar, buildVoiceSyncBanner());
      if (state.flowMsg) box.append(make("p", "bp-status", state.flowMsg));
      return box;
    };

    const buildStage3DeepChainPanel = () => {
      const stageBox = make("div", "bp-stage-flow");
      const s3Box = make("div", "bp-stage3-box");
      if (!isLocked17) {
        const lockNotice = make("div", "bp-stage-lock-notice");
        lockNotice.append(
          make("strong", "", `🔒 Bước 04 đang khóa cho ${activeClipId} — Cần chốt Demo 15–17s ở Bước 03 trước`),
          make("p", "bp-sub", "Quy tắc chống lãng phí render: chỉ nhân rộng thành chuỗi 30s / 45s / 60s sau khi nghe giọng VieNeu-TTS và chốt 1 bản Demo 15–17s đạt cổng CD (≥40/50).")
        );
        const goS3Btn = make("button", "bp-btn-primary bp-btn-sm", "↩ Quay lại Bước 03 để Chốt Demo 15–17s");
        goS3Btn.type = "button";
        goS3Btn.addEventListener("click", () => goToVerticalStep("step3_produce", { step3Lane: "media" }));
        const goCloneVarBtn = make("button", "bp-btn-outline bp-btn-sm", "🧬 Hoặc mở Studio Clone 1-1 riêng →");
        goCloneVarBtn.type = "button";
        goCloneVarBtn.addEventListener("click", () => {
          window.dispatchEvent(new CustomEvent("studio:open-clone-studio", {
            detail: { projectId: state.projectId, clipId: activeClipId, from: "step4_lock_notice" }
          }));
        });
        const lockActs = make("div", "bp-stage-actions");
        lockActs.append(goS3Btn, goCloneVarBtn);
        lockNotice.append(lockActs);
        s3Box.append(lockNotice);
      } else {
        const cPlan = flow.chainPlan || {};
        const selectedBgmId = flow.selectedBgmId || flow.cdDirection?.recommendedBgmId || bgmList[0]?.id;
        const selectedFxPackId = flow.selectedFxPackId || flow.cdDirection?.recommendedFxPackId || fxList[0]?.id;
        const selectedMuseSlug = flow.selectedMuseStyleSlug || state.selectedMusePresetSlug || "";
        const selectedExpId = flow.selectedExplainerStyleId || state.selectedExplainerStyleId || "";
        const isMuse2Chain = state.chainVideoModelId === "muse-video-2-ext" || cPlan.muse2ExtendedMode === true;

        const modelModeRow = make("div", "bp-stage-actions");
        [
          { id: "muse-video-2-ext", label: "💎 Riêng Muse 2 (Tối đa 30s/clip: 30s=1 · 45s/60s=2 clip)" },
          { id: "", label: "🎬 Model khác (15s/clip: 30s=2 · 45s=3 · 60s=4 clip)" }
        ].forEach((mm) => {
          const active = (mm.id === "muse-video-2-ext") === isMuse2Chain;
          const mb = make("button", `bp-pill-btn${active ? " is-active" : ""}`, mm.label);
          mb.type = "button";
          mb.disabled = state.flowBusy;
          mb.addEventListener("click", () => {
            state.chainVideoModelId = mm.id;
            updateProductionFlow({
              action: "plan_chain",
              conceptId: activeClipId || "C02",
              targetChainDurationS: flow.targetChainDurationS || 30,
              videoModelId: mm.id,
              voicePreset: flow.selectedVoicePreset || "Ngọc Huyền",
              bgmId: selectedBgmId,
              fxPackId: selectedFxPackId,
              museStyleSlug: selectedMuseSlug,
              explainerStyleId: selectedExpId,
              queueJob: false
            }, mm.id === "muse-video-2-ext"
              ? `Đã chuyển chế độ Muse 2 (tối đa 30s/clip) cho ${activeClipId}!`
              : `Đã chuyển chế độ chuẩn 15s/clip cho ${activeClipId}!`, { keepViewStage: true });
          });
          modelModeRow.append(mb);
        });
        s3Box.append(modelModeRow);

        const durRow = make("div", "bp-stage-actions");
        [30, 45, 60].forEach((d) => {
          const segLabel = isMuse2Chain
            ? (d === 30 ? "1×30s" : d === 45 ? "30s+15s" : "2×30s")
            : `${Math.round(d / 15)}×15s`;
          const b = make("button", `bp-pill-btn${flow.targetChainDurationS === d ? " is-active" : ""}`, `🎬 Chuỗi ${d}s (${segLabel})`);
          b.type = "button";
          b.disabled = state.flowBusy;
          b.addEventListener("click", () => updateProductionFlow({
            action: "plan_chain",
            conceptId: activeClipId || "C02",
            targetChainDurationS: d,
            videoModelId: isMuse2Chain ? "muse-video-2-ext" : "",
            voicePreset: flow.selectedVoicePreset || "Ngọc Huyền",
            bgmId: selectedBgmId,
            fxPackId: selectedFxPackId,
            museStyleSlug: selectedMuseSlug,
            explainerStyleId: selectedExpId,
            queueJob: false
          }, `Đã cập nhật kịch bản chuỗi đồng bộ ${d}s (${segLabel}) cho ${activeClipId}!`, { keepViewStage: true }));
          durRow.append(b);
        });
        const queueBtn = make("button", "bp-btn-primary bp-btn-sm", `🚀 Xếp Lệnh Dựng Chuỗi ${flow.targetChainDurationS}s (VieNeu-TTS + BGM + FX · $0 API)`);
        queueBtn.type = "button";
        queueBtn.disabled = state.flowBusy;
        queueBtn.addEventListener("click", () => updateProductionFlow({
          action: "plan_chain",
          conceptId: activeClipId || "C02",
          targetChainDurationS: flow.targetChainDurationS || 30,
          videoModelId: isMuse2Chain ? "muse-video-2-ext" : "",
          voicePreset: flow.selectedVoicePreset || "Ngọc Huyền",
          bgmId: selectedBgmId,
          fxPackId: selectedFxPackId,
          museStyleSlug: selectedMuseSlug,
          explainerStyleId: selectedExpId,
          queueJob: true
        }, `Đã xếp lệnh dựng chuỗi ${flow.targetChainDurationS}s đồng bộ cho ${activeClipId}`, { keepViewStage: true }));
        durRow.append(queueBtn);

        const deepHead = make("div", "bp-deep-chain-head");
        const compAudit = cPlan.complianceAudit || { pass: true };
        const deepBadges = make("div", "bp-badge-row");
        deepBadges.append(
          make("span", "bp-chip is-lime", cPlan.depthTierLabel || `Chuỗi ${flow.targetChainDurationS || 30}s · Deep Narrative`),
          make("span", "bp-chip", `🎵 BGM: ${cPlan.bgmTrack?.titleVi || selectedBgmId}`),
          make("span", "bp-chip", `✨ FX: ${cPlan.fxPack?.titleVi || selectedFxPackId}`),
          make("span", `bp-chip ${compAudit.pass !== false ? "is-mint" : "is-coral"}`,
            compAudit.pass !== false
              ? "✅ TT 06/2011 & S0 PASS"
              : `⛔ ${(compAudit.tt06Violations || []).length} TT06 · ${(compAudit.s0BlockedHits || []).length} S0`)
        );
        deepHead.append(
          make("strong", "", `✅ Đã khóa Demo ${flow.lockedDemoVideoId} · Giọng VieNeu-TTS (${flow.selectedVoicePreset}) · Mẫu ${cPlan.motionRecipeId || "PM-096"}`),
          deepBadges,
          make("p", "bp-sub", cPlan.depthSummaryVi || cPlan.continuityRule || "Khóa đồng bộ 100% Product Fidelity S0 + Giọng VieNeu-TTS + BGM + FX giữa các clip 15s.")
        );

        s3Box.append(deepHead, durRow);

        if (Array.isArray(cPlan.clips) && cPlan.clips.length) {
          const clGrid = make("div", "bp-chain-clips");
          cPlan.clips.forEach((cl) => {
            const card = make("article", "bp-deep-clip-card");
            const cHead = make("div", "bp-deep-clip-head");
            const cTitle = make("div", "bp-deep-clip-title");
            cTitle.append(
              make("span", "bp-tag is-id", cl.range),
              make("strong", "", cl.storyDepthLayer || cl.role || "Phân đoạn")
            );
            cHead.append(cTitle);
            if (Number(cl.unlockedAtDurationS) >= 45) {
              cHead.append(make("span", "bp-chip is-lime", `✨ Mở sâu ở ${cl.unlockedAtDurationS}s`));
            }

            const cGrid = make("div", "bp-deep-clip-grid");
            [
              ["🎙️ Kịch bản lời đọc sâu (Deep VO)", cl.deepVoScript || cl.audioNotes || "—"],
              ["✨ Hiệu ứng & Style", cl.visualEffectsBeat || "—"],
              ["🎵 Diễn tiến nhạc nền (BGM Arc)", cl.bgmDynamicArc || "—"],
              ["🛡️ Gỡ rào cản / Điểm neo S0", `${cl.objectionHandled || "—"} · ${cl.continuityAnchor || ""}${cl.sourceEvidenceBasis ? ` (${cl.sourceEvidenceBasis})` : ""}`]
            ].forEach(([lbl, val]) => {
              const cell = make("div", "bp-deep-clip-cell");
              cell.append(make("b", "", lbl), document.createTextNode(val));
              cGrid.append(cell);
            });

            card.append(cHead, cGrid);
            clGrid.append(card);
          });
          s3Box.append(clGrid);
        }

        const nextBar = make("div", "bp-next-radar-bar");
        const cloneJump = make("button", "bp-btn-outline bp-btn-sm", "🧬 Mở Studio Clone 1-1 riêng →");
        cloneJump.type = "button";
        cloneJump.addEventListener("click", () => {
          window.dispatchEvent(new CustomEvent("studio:open-clone-studio", {
            detail: { projectId: state.projectId, clipId: activeClipId, from: "step4_variant_bar" }
          }));
        });
        nextBar.append(
          make("span", "bp-chip is-lime", "🧬 NHÂN BẢN ĐA BIẾN THỂ"),
          make("span", "", "Muốn nhân nhiều phiên bản từ 1 bản Clone thắng để test A/B (chọn 1/2/N biến thể chạy 1 lần)?"),
          cloneJump
        );
        s3Box.append(nextBar);
      }
      stageBox.append(s3Box);
      if (state.flowMsg) stageBox.append(make("p", "bp-status", state.flowMsg));
      return stageBox;
    };

    const buildEditedShowcasePanel = () => {
      const box = make("div", "bp-step5-wrap");
      if (!editedList.length) {
        const emptyCard = make("div", "bp-stage-lock-notice");
        emptyCard.append(
          make("strong", "", `Chưa có bản MP4 thành phẩm cho dự án này`),
          make("p", "bp-sub", `Hãy hoàn tất Bước 02 (chọn Style & Giọng) → Bước 03 (dựng Ảnh S0 & Video Demo hoặc Clone 8-Node) để tạo bản MP4 gửi qua cổng duyệt mù Creative Director (≥40/50).`)
        );
        const goS3 = make("button", "bp-btn-primary bp-btn-sm", "↩ Quay lại Bước 03 để dựng Demo");
        goS3.type = "button";
        goS3.addEventListener("click", () => goToVerticalStep("step3_produce"));
        emptyCard.append(goS3);
        box.append(emptyCard);
        return box;
      }

      const activeEdited = activeEditedForClip || editedList[0];
      const isFinalApproved = activeEdited.cdStatus === "cd_approved";
      const finalRibbon = make("div", `bp-step5-final-ribbon${isFinalApproved ? " is-final" : " is-draft"}`);
      finalRibbon.dataset.bpStep5FinalRibbon = isFinalApproved ? "final" : "draft";
      const ribbonLeft = make("div");
      ribbonLeft.append(
        make("strong", "", isFinalApproved
          ? `🏆 ĐÂY LÀ FINAL VIDEO ASSET CUỐI CÙNG ĐỂ ĐĂNG — ${activeEdited.conceptId || activeClipId} (${Number(activeEdited.durationS).toFixed(1)}s · CD SHIP ${activeEdited.cdScore ?? 0}/50)`
          : `⚠️ BẢN NHÁP / CHỜ DUYỆT — CHƯA PHẢI FINAL ASSET ĐỂ ĐĂNG (${activeEdited.conceptId || activeClipId})`),
        make("p", "bp-sub", isFinalApproved
          ? "Đã vượt Cổng duyệt mù Creative Director (≥40/50 · 0 lỗi-tử), chuẩn âm thanh -14 LUFS, đủ phụ đề & nhạc nền. Marketing Staff tải trực tiếp file MP4 này hoặc sang Bước 06 lấy kèm bộ Caption 5 kênh."
          : "Bản dựng này chưa đạt CD SHIP (≥40/50) nên mới là bản trung gian. Hãy hoàn tất chỉnh sửa / kiểm định CD trước khi xuất bản.")
      );
      finalRibbon.append(ribbonLeft);
      if (isFinalApproved) {
        const cleanName = naturalMediaName(activeEdited, "mp4");
        const quickDl = make("a", "bp-btn-primary bp-btn-sm", `⬇️ Tải Final MP4 (${cleanName} · ${activeEdited.sizeMb} MB)`);
        quickDl.href = activeEdited.downloadUrl;
        quickDl.download = cleanName;
        quickDl.title = "Đã xóa metadata kỹ thuật & đặt tên tự nhiên sẵn để upload trực tiếp";
        finalRibbon.append(quickDl);
      }
      box.append(finalRibbon);

      const showcase = make("div", `bp-edited-showcase${isFinalApproved ? " is-final-asset" : ""}`);
      showcase.dataset.bpEditedShowcase = "1";

      const playerCol = make("div", "bp-edited-player-col");
      const vEl = document.createElement("video");
      vEl.className = "bp-edited-main-video";
      vEl.src = activeEdited.streamUrl;
      const pImg = posterForConcept(activeEdited.conceptId || activeClipId || "C01", 0);
      if (pImg) vEl.poster = pImg;
      vEl.controls = true;
      vEl.playsInline = true;
      vEl.preload = "metadata";
      bindSingletonMedia(vEl);
      const playerFoot = make("div", "bp-edited-player-foot");
      const cleanNameMain = naturalMediaName(activeEdited, "mp4");
      const dlLink = make("a", "bp-btn-primary bp-btn-sm", `⬇️ Tải MP4 (${cleanNameMain} · ${activeEdited.sizeMb} MB)`);
      dlLink.href = activeEdited.downloadUrl;
      dlLink.download = cleanNameMain;
      const openLink = make("a", "bp-btn-outline bp-btn-sm", "↗ Mở tab mới");
      openLink.href = activeEdited.streamUrl;
      openLink.target = "_blank";
      openLink.rel = "noopener";
      playerFoot.append(dlLink, openLink, make("span", "bp-tag is-mint", "🧹 0 Metadata · Tên tự nhiên"));
      playerCol.append(vEl, playerFoot);

      const infoCol = make("div", "bp-edited-info-col");
      const orderedEdited = [
        ...editedList.filter((ev) => String(ev.conceptId || "").toUpperCase() === activeClipId.toUpperCase()),
        ...editedList.filter((ev) => String(ev.conceptId || "").toUpperCase() !== activeClipId.toUpperCase())
      ];
      const switchRow = make("div", "bp-edited-switcher");
      orderedEdited.forEach((ev) => {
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
          if (ev.conceptId && String(ev.conceptId).toUpperCase() !== activeClipId.toUpperCase()) {
            state.activeClipId = ev.conceptId;
            state.cloudConceptId = ev.conceptId;
          }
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
          : make("span", "bp-chip is-amber", "⏳ Chờ Creative Director Duyệt"));

      const qaRow = make("div", "bp-badge-row");
      const qaBadges = [
        cdChip,
        make("span", "bp-chip is-mint", `🎯 ${activeEdited.conceptId || activeClipId}`),
        make("span", "bp-chip is-mint", `⏱️ ${Number(activeEdited.durationS).toFixed(1)}s · ${activeEdited.width}×${activeEdited.height} · ${activeEdited.fps}fps`),
        activeEdited.lufsMeasured != null ? make("span", "bp-chip is-mint", `🔊 ${Number(activeEdited.lufsMeasured).toFixed(1)} LUFS · TP ${Number(activeEdited.truePeakDb ?? -1).toFixed(1)} dBTP`) : null,
        qa.ttsEngine
          ? make("span", "bp-chip is-lime", `🎙️ ${qa.ttsEngine}`)
          : (qa.vietnameseNeuralVo ? make("span", "bp-chip is-mint", "🎙️ Giọng đọc Việt thật") : null),
        qa.zeroHallucinatedBox ? make("span", "bp-chip is-mint", "✅ 0 lỗi hộp giả (S0)") : null,
        qa.zeroDoubleSidedBristles ? make("span", "bp-chip is-mint", "✅ 0 lỗi hình học S0") : null,
        qa.tt06Compliant ? make("span", "bp-chip is-mint", "✅ Chuẩn TT 06/2011") : null
      ].filter(Boolean);
      qaRow.append(...qaBadges);

      const remixJumpRow = make("div", "bp-stage-actions");
      const remixJumpBtn = make("button", "bp-btn-outline bp-btn-sm", "🎛️ Muốn đổi BGM / Hiệu Ứng / Giọng → Mở Bước 02");
      remixJumpBtn.type = "button";
      remixJumpBtn.addEventListener("click", () => goToVerticalStep("step2_direction", { step2LibTab: "stage1" }));
      remixJumpRow.append(remixJumpBtn);

      infoCol.append(
        make("small", "bp-edited-kicker", cdStatus === "cd_approved"
          ? `🛡️ THÀNH PHẨM ĐÃ QUA CỔNG DUYỆT CREATIVE DIRECTOR (${editedList.length} BẢN · ƯU TIÊN ${activeClipId})`
          : `🎬 THÀNH PHẨM VIDEO ĐÃ AUTO-EDIT (${editedList.length} BẢN)`),
        switchRow,
        make("h4", "bp-edited-title", activeEdited.title),
        qaRow,
        make("p", "bp-sub", `Mẫu dựng: ${activeEdited.templateTitle} (${activeEdited.motionRecipeId || "G203"}) · Skill: ${activeEdited.hubSkill || "video-motion-715"} · Nguồn ghép: ${(activeEdited.sourceJobIds || []).length} clip/ảnh S0 thật`),
        remixJumpRow
      );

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
      box.append(showcase);
      return box;
    };

    const buildTikReelTemplatesPanel = () => {
      const tplSec = make("section", "bp-section bp-tpl-section");
      const tplHead = make("div", "bp-cal-head");
      const headCopy = make("div");
      headCopy.append(
        make("h3", "bp-sec-title", `🎬 ${state.videoTemplates.length} Mẫu Dựng Video TikReel & Video Motion 715`),
        make("p", "bp-sub", "Chọn cấu trúc dựng phù hợp góc đánh của clip hiện tại rồi xếp lệnh Auto-Edit ($0 API). Bấm thẻ có nhãn 'Có MP4' để xem trực tiếp ở Bước 05.")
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

      if (topRec) {
        const autoBar = make("div", "bp-auto-tpl-bar");
        const autoInfo = make("div", "bp-auto-tpl-copy");
        autoInfo.append(
          make("span", "bp-chip is-lime", `🤖 Agent gợi ý · Khớp ${topRec.confidenceScore}/100`),
          make("strong", "", `Đề xuất cho ${topRec.conceptId} (${topRec.skuCode}): ${topRec.templateTitle} · ${topRec.motionRecipeId}`),
          make("p", "", `${(topRec.reasons || []).join(" · ")} · Skill dựng: ${topRec.hubSkill}`)
        );
        autoBar.append(autoInfo);
        tplSec.append(autoBar);
      }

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
          ? posterForConcept(readyEdited.conceptId || activeClipId || "C01", idx)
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
          }
          render();
        });
        tplGrid.append(card);
      });
      tplSec.append(tplGrid);

      const activeTpl = state.videoTemplates.find((t) => t.id === state.selectedTplId) || state.videoTemplates[0];
      if (activeTpl) {
        const readyForActive = editedByTpl.get(activeTpl.id) || null;
        const detail = make("div", "bp-tpl-detail");
        detail.append(
          make("strong", "", `Cấu trúc Auto-Edit đang chọn cho ${activeClipId}: ${activeTpl.title} (${activeTpl.motionRecipeId} · ${activeTpl.hubSkill})`),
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
            : (readyForActive ? `🔄 Dựng thêm bản mới (${state.editTargetDurS}s · $0)` : `🎬 Tự động Edit Clip theo mẫu này (${state.editTargetDurS}s · $0)`)
        );
        reqBtn.type = "button";
        reqBtn.disabled = state.editBusy;
        reqBtn.addEventListener("click", () => requestTemplateAutoEdit(activeTpl, Number(durSel.value) || 30));

        const actionNodes = [durSel, reqBtn];
        if (readyForActive) {
          const playBtn = make("button", "bp-btn-outline bp-btn-sm", `▶ Xem bản đã dựng ở Bước 05 (${Math.round(readyForActive.durationS)}s)`);
          playBtn.type = "button";
          playBtn.addEventListener("click", () => {
            state.activeEditedVideoId = readyForActive.id;
            goToVerticalStep("step5_cd_gate", { selector: "[data-bp-edited-showcase]" });
          });
          const cleanReadyName = naturalMediaName(readyForActive, "mp4");
          const dlBtn = make("a", "bp-btn-outline bp-btn-sm", `⬇️ Tải MP4 (${cleanReadyName})`);
          dlBtn.href = readyForActive.downloadUrl;
          dlBtn.download = cleanReadyName;
          actionNodes.push(playBtn, dlBtn);
        }
        editCtrlRow.append(...actionNodes);
        detail.append(editCtrlRow);

        if (state.editStatusMsg) detail.append(make("p", "bp-status", state.editStatusMsg));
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
      return tplSec;
    };

    // 1.32. Multi-Platform Caption Studio Builder (mounted in Bước 06)
    const buildCaptionStudioPanel = () => {
      const capHost = make("div", "bp-caption-studio-host");
      capHost.setAttribute("data-bp-caption-host", "1");
      if (window.CaptionStudioUI && state.projectId) {
        window.CaptionStudioUI.renderCaptionStudioSection(capHost, {
          projectId: state.projectId,
          masterPlan: mp,
          editedVideos: state.editedVideos || [],
          projectMedia: {
            sourceImages: allSources,
            generatedImages: allImages
          }
        });
      }
      return capHost;
    };

    // 1.35. Standalone Clone Video 1-1 Handoff Card (keeps Social Plan HTML clean & uncluttered)
    const buildCloneCanvasPanel = () => {
      const card = make("section", "bp-section bp-clone-handoff-card");
      card.dataset.bpCloneHandoff = "1";
      const copy = make("div", "bp-clone-handoff-copy");
      copy.append(
        make("span", "bp-chip is-lime", "🧬 REA-VIDEO (OPUS 5.5) · WORKSPACE RIÊNG"),
        make("strong", "bp-clone-handoff-title", "Studio Clone Video 1-1 đã tách riêng ở menu trái"),
        make("p", "bp-sub", "Toàn bộ Canvas 8-Node chuẩn REA-Video, bóc khung FFmpeg thật, tách 3 lớp độc lập & so sánh 1-1 được đặt ở trang riêng để Social Plan HTML luôn gọn nhẹ.")
      );
      const openBtn = make("button", "bp-btn-primary bp-btn-sm", "Mở Studio Clone 1-1 riêng →");
      openBtn.type = "button";
      openBtn.dataset.bpOpenStandaloneClone = "1";
      openBtn.addEventListener("click", () => {
        const cloneNav = document.querySelector('[data-studio-view-btn="clone"]');
        if (cloneNav) {
          cloneNav.click();
        } else {
          window.dispatchEvent(new CustomEvent("studio:open-clone-studio", {
            detail: { projectId: state.projectId, clipId: activeClipId, from: "brand_performance_handoff" }
          }));
        }
      });
      card.append(copy, openBtn);
      return card;
    };

    // 1.5. Unified Generated Media Asset Library Builder (mounted in Bước 03)
    const buildRawAssetsPanel = () => {
      const allAssets = [...allVideos, ...allImages].sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
      const clipScopedAssets = allAssets.filter((a) => String(a.conceptId || "").toUpperCase() === activeClipId.toUpperCase());
      const useScopedDefault = !state.step3ShowAllAssets && clipScopedAssets.length > 0;
      const baseAssets = useScopedDefault ? clipScopedAssets : allAssets;
      const assetSec = make("section", "bp-section bp-assets-section");
      const assetHead = make("div", "bp-cal-head");
      const assetCopy = make("div");
      assetCopy.append(
        make("h3", "bp-sec-title", useScopedDefault
          ? `🎬 Kho Media Gốc Của ${activeClipId} (${clipScopedAssets.length} file · Toàn dự án: ${allAssets.length})`
          : `🎬 Kho Media Assets Gốc Toàn Dự Án (${allVideos.length} Clip AI · ${allImages.length} Ảnh đạt chuẩn)`),
        make("p", "bp-sub", `Bấm "▶ Phát Video" trên từng clip AI gốc để stream trực tiếp (HTTP 206 Range mượt — đã tự ẩn ${state.projectMedia?.archivedCount || 0} bản lỗi trước Pass E++).`)
      );
      const aFilterRow = make("div", "bp-filter-pills");
      if (clipScopedAssets.length > 0 && clipScopedAssets.length < allAssets.length) {
        const scopeBtn = make("button", `bp-pill-btn${!state.step3ShowAllAssets ? " is-active" : ""}`, `🎯 Riêng ${activeClipId} (${clipScopedAssets.length})`);
        scopeBtn.type = "button";
        scopeBtn.addEventListener("click", () => { state.step3ShowAllAssets = false; state.assetFilter = "all"; render(); });
        const allScopeBtn = make("button", `bp-pill-btn${state.step3ShowAllAssets ? " is-active" : ""}`, `Tất cả dự án (${allAssets.length})`);
        allScopeBtn.type = "button";
        allScopeBtn.addEventListener("click", () => { state.step3ShowAllAssets = true; state.assetFilter = "all"; render(); });
        aFilterRow.append(scopeBtn, allScopeBtn);
      }
      const conceptIdsInAssets = [...new Set(baseAssets.map((a) => a.conceptId).filter(Boolean))];
      [
        ["all", `Tất cả (${baseAssets.length})`],
        ["video", `🎬 Video AI (${baseAssets.filter((a) => a.mediaType === "video").length})`],
        ["image", `🖼️ Ảnh (${baseAssets.filter((a) => a.mediaType === "image").length})`],
        ...(!useScopedDefault ? conceptIdsInAssets.map((cid) => [`cid:${cid}`, cid]) : [])
      ].forEach(([key, lbl]) => {
        const b = make("button", `bp-pill-btn${state.assetFilter === key ? " is-active" : ""}`, lbl);
        b.type = "button";
        b.addEventListener("click", () => { state.assetFilter = key; render(); });
        aFilterRow.append(b);
      });
      assetHead.append(assetCopy, aFilterRow);
      assetSec.append(assetHead);

      const visibleAssets = baseAssets.filter((a) => {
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
              bindSingletonMedia(v);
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
                stopAllAuditions(null);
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
      return assetSec;
    };

    // 4. D6.1 + 4-Week Calendar Portfolio Builder (mounted in Portfolio mode)
    const buildPortfolioD6AndCalendar = () => {
      const portFrag = document.createDocumentFragment();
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
      portFrag.append(d6);
    });

    // 5. Unified Multi-SKU 4-Week Social & Performance Calendar + Taste v6 70-80% Performance / 20-30% Ultra-Creative Branding Mix
    const calSec = make("section", "bp-section");
    const mix = mp.creativePortfolioMix || null;

    if (mix) {
      const mixCard = make("div", "bp-taste-mix-card");
      mixCard.dataset.bpTasteV6Mix = "1";
      const mixHead = make("div", "bp-taste-mix-head");
      const mixLeft = make("div", "bp-taste-mix-copy");
      mixLeft.append(
        make("div", "bp-badge-row"),
        make("h4", "bp-taste-mix-title", `🎨 Creative Director Taste v6 (64 Pins Pinterest) — Tỷ lệ ${mix.performancePct}% Performance Craft / ${mix.brandingPct}% Ultra-Creative Branding`),
        make("p", "bp-sub", "Khóa chuẩn 70–80% Performance Craft (chuyển đổi sắc bén, 0 UGC rẻ tiền) + 20–30% Ultra-Creative Branding (FOOH CGI, Thế Giới Tí Hon, Nhân Hóa Sản Phẩm, Lookbook Calm-Luxury, Retro-Pop Siêu Thực) — bắt buộc có 'gu' viral thật sự.")
      );
      mixLeft.firstChild.append(
        make("span", "bp-chip is-lime", `⚡ Performance: ${mix.performanceCount} bài (${mix.performancePct}%)`),
        make("span", "bp-chip is-violet", `🎨 Ultra-Creative Branding: ${mix.brandingCount} bài (${mix.brandingPct}%)`),
        make("span", `bp-chip ${mix.withinPolicy ? "is-mint" : "is-amber"}`, mix.withinPolicy ? "✅ Đạt chuẩn 20–30% Branding" : "⚙️ Đang cân tỷ lệ Branding")
      );
      const mixActions = make("div", "bp-taste-mix-actions");
      const toggleDeckBtn = make(
        "button",
        `bp-btn-outline bp-btn-sm${state.tasteV6Open ? " is-active" : ""}`,
        state.tasteV6Open ? "▲ Ẩn Kho 12 Gu Taste v6" : "✨ Mở Kho 12 Gu Pinterest (6 Perf · 6 Branding)"
      );
      toggleDeckBtn.type = "button";
      toggleDeckBtn.dataset.bpToggleTasteV6 = "1";
      toggleDeckBtn.addEventListener("click", () => { state.tasteV6Open = !state.tasteV6Open; render(); });

      const spawnBrandBtn = make(
        "button",
        "bp-btn-primary bp-btn-sm",
        state.brandingActionBusy ? "⏳ Đang gửi lệnh CD…" : "🧠 Giao CD Sinh 3 Concept Branding Viral (MCP)"
      );
      spawnBrandBtn.type = "button";
      spawnBrandBtn.disabled = state.brandingActionBusy;
      spawnBrandBtn.addEventListener("click", async () => {
        if (!state.projectId || state.brandingActionBusy) return;
        state.brandingActionBusy = true;
        const seedSkus = (mp.skus || []).map((s) => `${s.skuCode} (${s.skuName})`).join(", ") || mp.brandName;
        const promptTxt = [
          `[TASTE v6 ULTRA-CREATIVE BRANDING SPRINT · ${mp.brandName}]`,
          `Dự án: ${state.projectId} · SKU: ${seedSkus}`,
          `1) Nạp creative-taste-engine (Taste v6 · 64 Pins Pinterest) + marketing-creative-director + Anti-Cliché Kill Switch (hủy 2 ý tưởng an toàn đầu tiên).`,
          `2) Thiết kế 3 Concept Ultra-Creative Branding (thuộc quỹ 20–30% Branding của Social Plan) chọn từ 6 archetype B-V6-1..6: FOOH Architectural CGI, Tactile Miniature-World, Anthropomorphic Product Persona, Intimate POV Reflection, Calm-Luxury Lookbook, Playful Retro-Pop Surreal.`,
          `3) Bắt buộc vượt "1-Second Pinterest Save / Share Test", giữ 100% hình học & nhãn S0 thật, quang học Sony BURANO/VENICE 2 (Taste v4), tối đa 0–5 từ typo editorial, CẤM tem giá/CTA đè lên visual Branding.`
        ].join("\n");
        try { if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(promptTxt); } catch {}
        state.brandingActionMsg = "🧠 Đang giao lệnh sáng tạo 3 Concept Ultra-Creative Branding (Taste v6) cho Creative Director MCP…";
        render();
        try {
          const res = await fetch("/api/integrations/agent-bridge/jobs", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({
              projectId: state.projectId,
              agentId: "antigravity",
              taskType: "taste_v6_branding_concepts",
              title: `Taste v6 · 3 Ultra-Creative Branding Concepts [${mp.brandName}]`,
              payload: {
                tasteVersion: "taste_v6",
                portfolioRole: "branding",
                targetBrandingPct: mix.targetBrandingPct || 25,
                requireSkills: ["creative-taste-engine", "marketing-creative-director", "product-fidelity-lock"],
                archetypes: (mix.brandingSeedDeck || []).map((d) => d.archetypeId),
                prompt: promptTxt
              }
            })
          });
          if (res.ok) {
            const out = await res.json().catch(() => ({}));
            state.brandingActionMsg = `✅ Đã tạo lệnh CD MCP (${out.job?.id || "queued"}) + chép Brief Taste v6 Ultra-Creative Branding vào clipboard!`;
          } else {
            state.brandingActionMsg = "📋 Đã chép Brief Taste v6 Ultra-Creative Branding vào clipboard — dán thẳng vào Antigravity MCP.";
          }
        } catch {
          state.brandingActionMsg = "📋 Đã chép Brief Taste v6 Ultra-Creative Branding vào clipboard — dán thẳng vào Antigravity MCP.";
        } finally {
          state.brandingActionBusy = false;
          render();
        }
      });

      mixActions.append(toggleDeckBtn, spawnBrandBtn);
      mixHead.append(mixLeft, mixActions);

      const mixBar = make("div", "bp-taste-mix-bar");
      const perfSeg = make("div", "bp-taste-seg is-perf");
      perfSeg.style.width = `${Math.max(0, Math.min(100, Number(mix.performancePct) || 75))}%`;
      perfSeg.textContent = `Performance ${mix.performancePct}%`;
      const brandSeg = make("div", "bp-taste-seg is-brand");
      brandSeg.style.width = `${Math.max(0, Math.min(100, Number(mix.brandingPct) || 25))}%`;
      brandSeg.textContent = `Branding ${mix.brandingPct}%`;
      mixBar.append(perfSeg, brandSeg);

      mixCard.append(mixHead, mixBar);
      if (state.brandingActionMsg) {
        mixCard.append(make("div", "bp-status-banner", state.brandingActionMsg));
      }

      if (state.tasteV6Open && Array.isArray(mix.archetypes)) {
        const deckGrid = make("div", "bp-taste-archetype-grid");
        deckGrid.dataset.bpTasteV6Deck = "1";
        mix.archetypes.forEach((arch) => {
          const isBrand = arch.portfolioRole === "branding";
          const card = make("article", `bp-taste-arch-card ${isBrand ? "is-branding" : "is-performance"}`);
          const topTags = make("div", "bp-post-tags");
          topTags.append(
            make("span", `bp-tag ${isBrand ? "is-violet" : "is-id"}`, `${arch.code} · ${isBrand ? "🎨 BRANDING (20–30%)" : "⚡ PERFORMANCE (70–80%)"}`),
            make("span", "bp-tag", (arch.recommendedFormats || ["image", "video"]).join(" / ").toUpperCase())
          );
          card.append(
            topTags,
            make("strong", "bp-post-title", arch.nameVi),
            make("p", "bp-post-hook", arch.visualHookMechanism),
            make("small", "bp-post-meta", `🎯 Viral trigger: ${arch.shareTrigger}`),
            make("small", "bp-post-meta", `✍️ Typo: ${arch.typographyRule}`)
          );
          deckGrid.append(card);
        });
        mixCard.append(deckGrid);
      }
      calSec.append(mixCard);
    }

    const calHead = make("div", "bp-cal-head");
    calHead.append(make("h3", "bp-sec-title", `Lịch Social & Performance Plan 4 Tuần — Đủ tất cả SKU trong Brand ${mp.brandName}`));
    const filterRow = make("div", "bp-filter-pills");
    [["all", `Tất cả (${mp.totalConcepts})`], ...(mp.skus || []).map((s) => [s.skuCode, `${s.skuCode} (${s.conceptCount})`])].forEach(([code, lbl]) => {
      const b = make("button", `bp-pill-btn${state.selectedSku === code ? " is-active" : ""}`, lbl);
      b.type = "button";
      b.addEventListener("click", () => { state.selectedSku = code; render(); });
      filterRow.append(b);
    });
    if (mix) {
      [
        ["all", "Tất cả vai trò"],
        ["performance", `⚡ Performance (${mix.performanceCount})`],
        ["branding", `🎨 Branding (${mix.brandingCount})`]
      ].forEach(([roleVal, lbl]) => {
        const rb = make("button", `bp-pill-btn${state.selectedPortfolioRole === roleVal ? " is-active" : ""}`, lbl);
        rb.type = "button";
        rb.dataset.bpPortfolioFilter = roleVal;
        rb.addEventListener("click", () => { state.selectedPortfolioRole = roleVal; render(); });
        filterRow.append(rb);
      });
    }
    calHead.append(filterRow);
    calSec.append(calHead);

    const weekGrid = make("div", "bp-weeks-grid");
    (mp.weeks || []).forEach((wk) => {
      const items = (wk.items || []).filter((c) => {
        if (state.selectedSku !== "all" && c.skuCode !== state.selectedSku) return false;
        if (state.selectedPortfolioRole !== "all" && (c.portfolioRole || "performance") !== state.selectedPortfolioRole) return false;
        return true;
      });
      const col = make("div", "bp-week-col");
      const wHead = make("div", "bp-week-head");
      wHead.append(make("strong", "", `${wk.label} (${items.length} bài)`), make("small", "", wk.focus));
      col.append(wHead);
      if (!items.length) {
        col.append(make("p", "bp-empty-sm", "Không có bài thuộc bộ lọc đang chọn trong tuần này."));
      } else {
        items.forEach((item) => {
          const isBrandItem = item.portfolioRole === "branding";
          const card = make("article", `bp-post-card${isBrandItem ? " is-branding-card" : ""}`);
          const tags = make("div", "bp-post-tags");
          tags.append(
            make("span", "bp-tag is-id", item.id),
            make("span", `bp-tag ${isBrandItem ? "is-violet" : "is-lime-soft"}`, isBrandItem ? `🎨 Branding · ${item.creativeArchetype?.shortTag || "Taste v6"}` : `⚡ Perf · ${item.creativeArchetype?.shortTag || "Craft"}`),
            make("span", "bp-tag is-sku", item.skuCode),
            make("span", "bp-tag", item.channel),
            make("span", `bp-tag ${item.compliance?.pass ? "is-mint" : "is-coral"}`, item.compliance?.pass ? "TT06 OK" : "VI PHẠM")
          );
          const openFlowBtn = make("button", "bp-btn-outline bp-btn-sm bp-post-flow-btn", "🎬 Mở lộ trình 6 bước clip này →");
          openFlowBtn.type = "button";
          openFlowBtn.addEventListener("click", () => selectActiveClip(item.id, { mode: "clip_flow", step: "step1_brief", scrollToFlow: true }));
          card.append(
            tags,
            make("strong", "bp-post-title", item.title),
            make("p", "bp-post-hook", `“${item.hookText}”`),
            make("small", "bp-post-meta", `${item.awareness} · ${item.targetDurationS}s${item.creativeArchetype ? ` · ${item.creativeArchetype.code}` : ""}${item.kpiGate ? ` · ${item.kpiGate}` : ""}${item.requiresS0Upload ? " · 📷 Chờ ảnh S0 sản phẩm" : " · ✅ Sẵn sàng render"}`),
            openFlowBtn
          );
          col.append(card);
        });
      }
      weekGrid.append(col);
    });
    calSec.append(weekGrid);
    portFrag.append(calSec);
    return portFrag;
    };

    // 6.2. Visual-First Product-Agnostic Muse Cinematography Gallery Builder (mounted in Bước 02)
    const buildMuseGalleryPanel = () => {
      if (!state.musePromptKit || !Array.isArray(state.musePromptKit.presets) || !state.musePromptKit.presets.length) {
        return make("p", "bp-empty", "Chưa tải được Kho Muse Cinematography.");
      }
      const kit = state.musePromptKit;
      const activeMuseSlug = state.selectedMusePresetSlug || kit.autoMatch?.presetSlug || kit.presets[0]?.slug;
      const selectMusePreset = (p) => {
        state.selectedMusePresetSlug = p.slug;
        state.musePickMsg = `✅ Đã chọn thủ công preset quay thật "${p.titleVi}" (${p.ratio}) cho dự án hiện tại — Agent sẽ áp ngữ pháp máy quay & ánh sáng này (vẫn khóa Pass E++ S0 số 1).`;
        try { if (state.projectId) localStorage.setItem(`chl_muse_pick_${state.projectId}`, p.slug); } catch {}
        if (state.prodFlow) {
          updateProductionFlow({
            action: "update_cd_direction",
            conceptId: activeClipId || "C02",
            bgmId: state.prodFlow.selectedBgmId || bgmList[0]?.id,
            fxPackId: state.prodFlow.selectedFxPackId || fxList[0]?.id,
            museStyleSlug: p.slug,
            explainerStyleId: state.prodFlow.selectedExplainerStyleId || state.selectedExplainerStyleId || "",
            voicePreset: state.prodFlow.selectedVoicePreset || "Ngọc Huyền",
            templateId: state.prodFlow.selectedTemplateId || "tpl-split-compare",
            autoPickByCd: false
          }, `Đã đồng bộ preset quay thật "${p.titleVi}" vào Phòng Đạo Diễn CD!`, { keepViewStage: true });
        } else {
          render();
        }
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
      return museSec;
    };

    // 6.3. Visual-First 132 MIT YouTube Explainer Video Styles Gallery Builder (mounted in Bước 02)
    const buildExplainerGalleryPanel = () => {
      if (!state.explainerStations.length && !state.explainerStyles.length) {
        return make("p", "bp-empty", "Chưa tải được Kho 132 Style Explainer YouTube.");
      }
      const expSec = make("section", "bp-section bp-explainer-section");
      expSec.dataset.bpExplainerSection = "1";
      const pickExplainerStyle = (st) => {
        state.selectedExplainerStyleId = st.id;
        updateProductionFlow({
          action: "build_demo",
          conceptId: activeClipId || "C02",
          templateId: state.prodFlow?.selectedTemplateId || "tpl-split-compare",
          voicePreset: state.prodFlow?.selectedVoicePreset || "Thục Đoan",
          explainerStyleId: st.id
        }, `Đã chọn style Explainer "${st.title}" (${st.id}) + Giọng ${state.prodFlow?.selectedVoicePreset || "Thục Đoan"} cho ${activeClipId}!`, { keepViewStage: true });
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

      return expSec;
    };

    // 6.5. Autonomous Cloud Full-Process Control Center Builder (mounted in Bước 03)
    const buildCloudPipelinePanel = () => {
    const cloudSec = make("section", "bp-section bp-cloud-section");
    const cloudHead = make("div", "bp-cal-head");
    const cloudCopy = make("div");
    const remBudget = state.cloudBudget ? `$${Number(state.cloudBudget.remainingUsd || 0).toFixed(3)} / $${Number(state.cloudBudget.totalUsd || 5).toFixed(2)}` : "—";
    cloudCopy.append(
      make("h3", "bp-sec-title", "☁️ Chạy Full Process Tự Động Trên Cloud (Tắt laptop vẫn tự chạy xong)"),
      make("p", "bp-sub", `Cloudflare Cron (* * * * *) ${state.cloudCronAlive ? "🟢 ĐANG CHẠY LIVE" : "🟡 Sẵn sàng"} · Ngân sách Media còn: ${remBudget}. Tự chạy trọn chuỗi cho ${activeClipId}: ① Ảnh Keyframe S0 → ② Vision QA & Golden → ③ Video Draft 720p → ④ Gắn Template.`)
    );
    const cloudCtrl = make("div", "bp-hero-actions");
    const cSel = document.createElement("select");
    cSel.className = "bp-cloud-select";
    const conceptOpts = (mp.concepts || []).filter((c) => !c.requiresS0Upload).map((c) => c.id);
    const uniqueConceptIds = [...new Set([activeClipId, ...(conceptOpts.length ? conceptOpts : ["C01", "C02", "C04", "C07", "C08"])].filter(Boolean))];
    if (!uniqueConceptIds.includes(state.cloudConceptId)) state.cloudConceptId = activeClipId || uniqueConceptIds[0];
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
          bindSingletonMedia(vid);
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
    return cloudSec;
    };

    // 7. Golden Prompt Library & Back-Fill Experience Vault Builder (mounted in Bước 03)
    const buildGoldenVaultPanel = () => {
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
    return goldSec;
    };

    // 8. Assemble Active Workspace Mode: EITHER Per-Clip 6-Step Vertical Pipeline (DEFAULT) OR Brand Portfolio & D6.1
    if (state.bpWorkspaceMode === "portfolio") {
      const portBanner = make("div", "bp-vflow-banner");
      const portCopy = make("div");
      portCopy.append(
        make("strong", "", `📊 Chế độ Quản trị Brand & R&D D6.1 (${mp.brandName})`),
        make("p", "bp-sub", "Kiểm tra tổng thể Unit Economics, ngưỡng tài chính cứng (ROAS/CPA/MER) và lịch đăng 4 tuần. Khi muốn sản xuất từng clip cụ thể, bấm nút bên phải hoặc chọn trực tiếp 1 bài trong lịch 4 tuần.")
      );
      const backToFlowBtn = make("button", "bp-btn-primary bp-btn-sm", `🎬 Sang Lộ Trình Dọc 6 Bước Cho Clip (${activeClipId}) →`);
      backToFlowBtn.type = "button";
      backToFlowBtn.addEventListener("click", () => { state.bpWorkspaceMode = "clip_flow"; render(); });
      portBanner.append(portCopy, backToFlowBtn);
      wrap.append(portBanner, buildPortfolioTopSections(), buildPortfolioD6AndCalendar());
    } else {
      // Compute live per-clip 6-step status from real D1/API data
      const clipMeta = computeClipStepStates({
        clipObj: activeClipObj,
        mp,
        flow,
        editedVideos: editedList,
        projectMedia: state.projectMedia,
        captionsList: state.captionsList,
        bgmList,
        fxList,
        videoTemplates: state.videoTemplates
      });

      const pctDone = Math.round((clipMeta.doneCount / clipMeta.totalCount) * 100);
      const recStepObj = VERTICAL_CLIP_STEPS.find((s) => s.key === clipMeta.recommendedStep) || VERTICAL_CLIP_STEPS[0];

      // 8A. Sticky Per-Clip Context Bar + Progress + Mini 6-Step Jump Rail
      const clipBar = make("section", "bp-clip-bar");
      clipBar.dataset.bpClipBar = "1";
      clipBar.setAttribute("aria-label", "Thanh chọn clip và tiến độ 6 bước dọc");

      const barTop = make("div", "bp-clip-bar-top");
      const pickerWrap = make("div", "bp-clip-picker-group");
      pickerWrap.append(make("span", "bp-clip-bar-label", "🎬 Clip đang làm:"));
      const clipSel = document.createElement("select");
      clipSel.className = "bp-clip-select";
      clipSel.setAttribute("aria-label", "Chọn clip đang sản xuất");
      clipSel.dataset.bpActiveClipSelect = "1";
      visibleClipList.forEach((c) => {
        const badge = c.approvedVideo
          ? `✅ CD ${c.approvedVideo.cdScore ?? 0}/50 · ${Math.round(c.approvedVideo.durationS)}s`
          : (c.rawVideoCount > 0 ? `🎬 ${c.rawVideoCount} clip AI` : (c.rawImageCount > 0 ? `🖼️ ${c.rawImageCount} ảnh` : "⏳ Chưa chạy"));
        const shortT = String(c.title || "").length > 44 ? `${String(c.title).slice(0, 44)}…` : (c.title || c.id);
        clipSel.add(new Option(`${c.id} · ${shortT} [${badge}]`, c.id, false, c.id === activeClipId));
      });
      clipSel.addEventListener("change", () => selectActiveClip(clipSel.value));
      pickerWrap.append(clipSel);

      if ((mp.skus || []).length > 1) {
        const skuSel = document.createElement("select");
        skuSel.className = "bp-clip-sku-select";
        skuSel.setAttribute("aria-label", "Lọc theo SKU");
        skuSel.add(new Option(`Tất cả ${mp.skuCount} SKU`, "all", false, state.selectedSku === "all"));
        (mp.skus || []).forEach((s) => skuSel.add(new Option(`${s.skuCode} (${s.conceptCount})`, s.skuCode, false, state.selectedSku === s.skuCode)));
        skuSel.addEventListener("change", () => { state.selectedSku = skuSel.value; render(); });
        pickerWrap.append(skuSel);
      }

      const barControls = make("div", "bp-clip-bar-controls");
      const progChip = make("div", "bp-clip-progress-pill");
      const progBar = make("span", "bp-clip-progress-track");
      const progFill = make("i", "bp-clip-progress-fill");
      progFill.style.width = `${pctDone}%`;
      progBar.append(progFill);
      progChip.append(
        make("strong", "", `Tiến độ ${activeClipId}: ${clipMeta.doneCount}/${clipMeta.totalCount} bước`),
        progBar
      );

      const jumpRecBtn = make("button", "bp-btn-primary bp-btn-sm", `⚡ Tới Bước ${recStepObj.num}: ${recStepObj.shortTitle} ↓`);
      jumpRecBtn.type = "button";
      jumpRecBtn.addEventListener("click", () => goToVerticalStep(recStepObj.key));

      const toggleExpandBtn = make(
        "button",
        `bp-btn-outline bp-btn-sm${state.expandAllSteps ? " is-active" : ""}`,
        state.expandAllSteps ? "🎯 Thu gọn (Chỉ mở bước đang làm)" : "📂 Mở cả 6 bước dọc"
      );
      toggleExpandBtn.type = "button";
      toggleExpandBtn.dataset.bpToggleExpandAll = "1";
      toggleExpandBtn.addEventListener("click", () => {
        state.expandAllSteps = !state.expandAllSteps;
        render();
      });

      barControls.append(progChip, jumpRecBtn, toggleExpandBtn);
      barTop.append(pickerWrap, barControls);

      // 6-Step Horizontal Mini-Rail inside sticky bar for 1-click vertical jumping
      const miniRail = make("nav", "bp-vflow-minirail");
      miniRail.setAttribute("aria-label", "Nhảy nhanh giữa 6 bước dọc của clip");
      VERTICAL_CLIP_STEPS.forEach((stepDef) => {
        const stInfo = clipMeta.byKey[stepDef.key] || { done: false };
        const isCurrent = state.activeClipStep === stepDef.key;
        const isNextRec = clipMeta.recommendedStep === stepDef.key && !stInfo.done;
        const pill = make("button", `bp-minirail-btn${isCurrent ? " is-active" : ""}${stInfo.done ? " is-done" : ""}${isNextRec ? " is-next" : ""}`);
        pill.type = "button";
        pill.dataset.bpMinirailStep = stepDef.key;
        pill.append(
          make("span", "bp-minirail-num", stInfo.done ? "✓" : stepDef.num),
          make("span", "bp-minirail-lbl", stepDef.shortTitle)
        );
        pill.addEventListener("click", () => goToVerticalStep(stepDef.key));
        miniRail.append(pill);
      });

      // Dedicated Final Asset vs Intermediate Draft Clarity Banner inside sticky bar
      const finalBanner = make("div", `bp-final-asset-banner${clipMeta.bestApproved ? " is-ready" : " is-pending"}`);
      finalBanner.dataset.bpFinalAssetBanner = clipMeta.bestApproved ? "ready" : "pending";
      const fbCopy = make("div", "bp-final-asset-copy");
      if (clipMeta.bestApproved) {
        const ba = clipMeta.bestApproved;
        const lufsBit = ba.lufsMeasured != null ? ` · ${Number(ba.lufsMeasured).toFixed(1)} LUFS` : "";
        fbCopy.append(
          make("span", "bp-chip is-lime", "🏆 FINAL ASSET ĐỂ ĐĂNG"),
          make("strong", "", `Clip ${activeClipId} đã có Thành Phẩm Cuối: ${ba.title} (${Number(ba.durationS).toFixed(1)}s · CD ${ba.cdScore ?? 0}/50${lufsBit})`)
        );
        const fbActs = make("div", "bp-final-asset-actions");
        const viewFinalBtn = make("button", "bp-btn-outline bp-btn-sm", "▶ Xem Final (Bước 05)");
        viewFinalBtn.type = "button";
        viewFinalBtn.addEventListener("click", () => goToVerticalStep("step5_cd_gate"));
        const dlFinalBtn = make("a", "bp-btn-primary bp-btn-sm", `⬇️ Tải Final MP4 (${ba.sizeMb} MB)`);
        dlFinalBtn.href = ba.downloadUrl;
        dlFinalBtn.download = naturalMediaName(ba, "mp4");
        fbActs.append(viewFinalBtn, dlFinalBtn);
        finalBanner.append(fbCopy, fbActs);
      } else {
        fbCopy.append(
          make("span", "bp-chip is-amber", "⏳ CHƯA CÓ FINAL ASSET ĐỂ ĐĂNG"),
          make("strong", "", `Clip ${activeClipId} mới ở giai đoạn nguyên liệu trung gian (${clipMeta.clipImages.length} ảnh S0 raw · ${clipMeta.clipVideos.length} clip AI thô · ${clipMeta.clipEdited.length} bản dựng chờ duyệt) — Hoàn tất Bước 05 (CD ≥40/50) để nhận Final MP4.`)
        );
        const goNextFinal = make("button", "bp-btn-outline bp-btn-sm", `⚡ Tới Bước ${recStepObj.num} ↓`);
        goNextFinal.type = "button";
        goNextFinal.addEventListener("click", () => goToVerticalStep(recStepObj.key));
        finalBanner.append(fbCopy, goNextFinal);
      }

      clipBar.append(barTop, finalBanner, miniRail);
      wrap.append(clipBar);

      // Step 1 Body Builder: Bước 1A (AHMC Hook–Meat–CTA + Mega/Negative JSON) FIRST → Bước 1B (Auto-Check Kho Angle & Clip Viral Match) → Quick Clip Grid
      const buildStep1BriefBody = () => {
        const box = make("div", "bp-step1-body");

        const variantsList = Array.isArray(state.conceptPack?.variants) ? state.conceptPack.variants : [];
        const activeVariant = variantsList.find((v) => String(v.id || "").toUpperCase() === activeClipId.toUpperCase()) || null;
        const productTruth = state.conceptPack?.product_truth || null;
        const topAngles = Array.isArray(state.radarRecommendations?.topAngles) ? state.radarRecommendations.topAngles : [];
        const recAds = Array.isArray(state.radarRecommendations?.recommendedAds) ? state.radarRecommendations.recommendedAds : [];
        const prodClips = Array.isArray(state.productViralClips) ? state.productViralClips : [];
        const linkedRadarAngleId = activeVariant?.radar_inspiration?.angle_id || "";
        const effectiveSelectedAngleId = state.selectedRadarAngleId || linkedRadarAngleId || "";

        const openInStandaloneClone = (intent = {}) => {
          window.dispatchEvent(new CustomEvent("studio:open-clone-studio", {
            detail: {
              projectId: state.projectId,
              clipId: activeClipId,
              ...intent
            }
          }));
        };

        const launchCloneFromStep1Ad = async (item) => {
          const srcUrl = String(item?.ad_url || item?.sourceUrl || "").trim();
          if (!state.projectId || !srcUrl || state.step1ActionBusy) return;
          state.step1ActionBusy = true;
          state.step1ActionMsg = `🧬 Đang tạo phiên Clone 1-1 cho "${String(item.title || "").slice(0, 56)}" & mở Studio Clone 1-1…`;
          render();
          try {
            const res = await fetch("/api/video-clone", {
              method: "POST",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json", Accept: "application/json" },
              body: JSON.stringify({
                projectId: state.projectId,
                sourceUrl: srcUrl,
                sourcePlatform: item.platform || "tiktok_vn",
                sourceTitle: item.title || "Winning Viral Clip",
                sourceAdId: item.ad_id || item.id || "",
                sourceDurationS: Number(item.durationS || item.duration || 20),
                sourceThumbUrl: item.cover || item.thumbUrl || "",
                sourceLikes: Number(item.like || item.likes || 0),
                sourceEngagementTier: item.engagement_tier || item.viralTier || "high_viral",
                videoModelId: "muse-video-2-ext",
                voicePreset: flow?.selectedVoicePreset || "Thục Đoan"
              })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || data.error || `HTTP ${res.status}`);
            state.step1ActionMsg = `✅ Đã tạo phiên Clone 1-1 (${data.run?.id || "ready"}) — đang mở Studio Clone 1-1 riêng!`;
            openInStandaloneClone({
              runId: data.run?.id || "",
              adId: item.ad_id || item.id || "",
              sourceUrl: srcUrl,
              title: item.title || "",
              platform: item.platform || "tiktok_vn",
              thumbUrl: item.cover || item.thumbUrl || "",
              durationS: Number(item.durationS || item.duration || 20),
              likes: Number(item.like || item.likes || 0),
              angleId: item.angleId || "",
              from: "step1b_clone_clip"
            });
          } catch (err) {
            state.step1ActionMsg = `❌ Không tạo được phiên Clone 1-1: ${err.message}`;
            render();
          } finally {
            state.step1ActionBusy = false;
          }
        };

        const triggerAhmcRadarConceptUpgrade = async (angleObj) => {
          if (!state.projectId || state.step1ActionBusy) return;
          state.step1ActionBusy = true;
          const angleTag = angleObj ? `${angleObj.angle_id} (${angleObj.name})` : (linkedRadarAngleId || "AHMC Standalone");
          const briefText = [
            `[AHMC + RADAR DEEP CONCEPT AUTHORING · ${activeClipId}]`,
            `Dự án: ${state.projectId} · Brand: ${mp.brandName} · SKU: ${activeClipObj?.skuCode || "active"}`,
            `1) Đọc toàn bộ Deep Research sản phẩm + ${allSources.length} ảnh S0 thật (Pass E++ & Ergonomics).`,
            `2) BẮT BUỘC dùng skill ad-hook-meat-cta-engine (Hook 0–3s + Meat bằng chứng S0 + CTA check giỏ hàng 0 giá cứng).`,
            `3) Tham chiếu dữ liệu Angle Viral Radar đã chọn: ${angleTag} (Win ${angleObj?.radar_win_index || activeVariant?.radar_inspiration?.win_index || "—"}).`,
            `4) Xuất cực kỳ chi tiết: nội dung kịch bản + mega_prompt_json (khóa product_truth, reference_slots, Taste v4 Sony BURANO 8.6K ARRI PL / VENICE 2 X-OCN, Taste v6 Pinterest High-Craft Archetype [${activeClipObj?.portfolioRole === "branding" ? "ULTRA-CREATIVE BRANDING" : "PERFORMANCE CRAFT"} · ${activeClipObj?.creativeArchetype?.code || "P-V6"}], Negative Fill da khô matte, góc máy off-axis không AI, Muse 2 max 30s/clip) + negative_prompt_json chi tiết → đẩy lên MCP chl_push_concept_pack.`
          ].join("\n");
          try { if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(briefText); } catch {}
          state.step1ActionMsg = `🧠 Đang gửi lệnh lên Concept chuẩn AHMC (${angleTag}) + Mega/Negative JSON cho Agent Team…`;
          render();
          try {
            const res = await fetch("/api/integrations/agent-bridge/jobs", {
              method: "POST",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json", Accept: "application/json" },
              body: JSON.stringify({
                projectId: state.projectId,
                agentId: "antigravity",
                taskType: "ahmc_radar_concept_upgrade",
                title: `AHMC + Radar Concept & Mega/Negative JSON [${activeClipId} · ${angleTag}]`,
                payload: {
                  conceptId: activeClipId,
                  selectedAngleId: angleObj?.angle_id || linkedRadarAngleId || "",
                  requireSkills: ["ad-hook-meat-cta-engine", "product-fidelity-lock", "taste_v4_sony_cinema"],
                  requireFields: ["hook_text", "meat_script", "cta_5_custom", "radar_inspiration", "mega_prompt_json", "negative_prompt_json"],
                  prompt: briefText
                }
              })
            });
            if (res.ok) {
              const out = await res.json().catch(() => ({}));
              state.step1ActionMsg = `✅ Đã tạo lệnh Agent Team (${out.job?.id || "queued"}) + chép Brief AHMC (${angleTag}) vào clipboard!`;
            } else {
              state.step1ActionMsg = `📋 Đã chép Brief AHMC (${angleTag}) vào clipboard — dán thẳng vào Antigravity MCP để nâng cấp Concept & Mega/Negative JSON.`;
            }
          } catch {
            state.step1ActionMsg = `📋 Đã chép Brief AHMC (${angleTag}) vào clipboard — dán thẳng vào Antigravity MCP để nâng cấp Concept & Mega/Negative JSON.`;
          } finally {
            state.step1ActionBusy = false;
            render();
          }
        };

        // 1.0 Clip Header & Real S0 Photos Strip
        const briefCard = make("div", "bp-step1-brief-card");
        const briefCopy = make("div", "bp-step1-brief-copy");
        const bTags = make("div", "bp-post-tags");
        const bTagItems = [
          make("span", "bp-tag is-id", activeClipId),
          make("span", `bp-tag ${activeClipObj?.portfolioRole === "branding" ? "is-violet" : "is-lime-soft"}`,
            activeClipObj?.portfolioRole === "branding"
              ? `🎨 ULTRA-CREATIVE BRANDING · ${activeClipObj?.creativeArchetype?.shortTag || "Taste v6"}`
              : `⚡ PERFORMANCE CRAFT · ${activeClipObj?.creativeArchetype?.shortTag || "Taste v6"}`),
          activeClipObj?.skuCode ? make("span", "bp-tag is-sku", activeClipObj.skuCode) : null,
          make("span", "bp-tag", activeClipObj?.channel || "TikTok / Reels"),
          make("span", "bp-tag", `Mục tiêu: ${activeClipObj?.targetDurationS || 30}s`),
          make("span", `bp-tag ${activeClipObj?.compliancePass !== false ? "is-mint" : "is-coral"}`, activeClipObj?.compliancePass !== false ? "✅ TT 06/2011 PASS" : "⛔ Cần kiểm TT06"),
          make("span", `bp-tag ${allSources.length > 0 ? "is-mint" : "is-amber"}`, allSources.length > 0 ? `📷 ${allSources.length} ảnh thật S0 đã khóa` : "📷 Chưa có ảnh thật S0"),
          state.conceptPackGate?.pass ? make("span", "bp-tag is-mint", "✅ AHMC Gate PASS") : null
        ].filter(Boolean);
        bTags.append(...bTagItems);
        briefCopy.append(
          bTags,
          make("h4", "bp-step1-title", activeVariant?.title || activeClipObj?.title || `Clip ${activeClipId}`),
          activeVariant?.hook_text || activeClipObj?.hookText
            ? make("p", "bp-post-hook", `“${activeVariant?.hook_text || activeClipObj.hookText}”`)
            : make("p", "bp-sub", `${activeClipObj?.awareness || "Performance Creative"} · Bước 1A chốt Concept AHMC trước, sau đó Bước 1B tự động đối chiếu Kho Angle & Clip Viral.`)
        );

        if (allSources.length) {
          const s0Strip = make("div", "bp-step1-s0-strip");
          allSources.slice(0, 6).forEach((s, idx) => {
            const thumb = make("div", "bp-step1-s0-thumb");
            const im = new Image();
            im.src = s.dataUrl || s.url || "";
            im.alt = `Ảnh S0 #${idx + 1}`;
            im.loading = "lazy";
            thumb.append(im, make("span", "", `S0-${idx + 1}`));
            s0Strip.append(thumb);
          });
          if (allSources.length > 6) {
            s0Strip.append(make("span", "bp-step1-s0-more", `+${allSources.length - 6} ảnh S0`));
          }
          briefCopy.append(s0Strip);
        }
        briefCard.append(briefCopy);
        box.append(briefCard);

        if (state.step1ActionMsg) {
          box.append(make("div", "bp-status-banner", state.step1ActionMsg));
        }

        // Normalize warehouse clone pool & compute deterministic AHMC <-> Kho Angle / Monid Viral match
        const mergedClonePool = [
          ...prodClips.map((c) => ({
            kind: "product_viral",
            id: c.id,
            platform: c.platform || "tiktok_vn",
            angleId: c.angleId || "",
            title: c.title || "Product Viral Clip",
            fitScore: Number(c.fitScore || 75),
            likes: Number(c.likes || 0),
            views: Number(c.views || 0),
            ageDays: c.ageDays ?? null,
            engagementRate: Number(c.engagementRate || 0),
            cover: c.thumbProxyUrl || c.thumbUrl || "",
            sourceUrl: c.sourceUrl || "",
            durationS: Number(c.durationS || 20),
            tierLabel: c.viralTier === "mega_viral" ? "🔥 MEGA VIRAL" : (c.viralPass ? "⚡ HIGH VIRAL" : "📡 MONID VERIFIED"),
            why: c.fitReason || ""
          })),
          ...recAds.map((a) => ({
            kind: "radar_top_ad",
            id: a.ad_id || a.id,
            platform: a.platform || "tiktok_vn",
            angleId: a.primary_angle_id || "",
            title: a.title || "Winning Ad",
            fitScore: Number(a.fit_score || 75),
            likes: Number(a.like || 0),
            views: Number(a.views || 0),
            ageDays: null,
            engagementRate: 0,
            cover: a.cover || "",
            sourceUrl: a.ad_url || "",
            durationS: Number(a.duration || 20),
            tierLabel: a.engagement_label || "🔥 VIRAL",
            why: Array.isArray(a.why_it_fits) ? a.why_it_fits.slice(0, 2).join(" · ") : ""
          }))
        ];

        const normMatchTokens = (txt) => {
          const stop = new Set(["cho", "cua", "voi", "nay", "khi", "lam", "nhu", "trong", "duoc", "mot", "cac", "nhung", "the", "and", "for", "with"]);
          return [...new Set(
            String(txt || "")
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, "")
              .replace(/đ/g, "d")
              .replace(/Đ/g, "D")
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, " ")
              .trim()
              .split(/\s+/)
              .filter((w) => w.length >= 3 && !stop.has(w))
          )];
        };

        const computeWarehouseMatch = () => {
          const conceptBlob = [
            activeVariant?.title,
            activeVariant?.hook_text,
            activeVariant?.visual_family,
            activeVariant?.radar_inspiration?.angle_name,
            activeClipObj?.title,
            activeClipObj?.hookText,
            activeClipObj?.awareness
          ].filter(Boolean).join(" ");
          const conceptTokens = new Set(normMatchTokens(conceptBlob));

          let matchedAngle = effectiveSelectedAngleId
            ? topAngles.find((a) => a.angle_id === effectiveSelectedAngleId) || null
            : null;
          let matchReason = matchedAngle
            ? (state.selectedRadarAngleId
              ? `Đang đối chiếu theo Angle ${matchedAngle.angle_id} được chọn thủ công`
              : `Khớp trực tiếp Angle ${matchedAngle.angle_id} từ brief AHMC`)
            : "";

          if (!matchedAngle && topAngles.length && conceptTokens.size) {
            let bestAng = null;
            let bestScore = 0;
            topAngles.forEach((ang) => {
              const angBlob = [ang.angle_id, ang.name, ...(ang.why_apply || []), ...(ang.matched_keywords || [])].join(" ");
              const angTokens = normMatchTokens(angBlob);
              let score = 0;
              if (ang.angle_id && conceptTokens.has(ang.angle_id.toLowerCase())) score += 3;
              angTokens.forEach((t) => {
                if (conceptTokens.has(t)) score += 1;
              });
              if (score > bestScore) {
                bestScore = score;
                bestAng = ang;
              }
            });
            if (bestAng && bestScore >= 2) {
              matchedAngle = bestAng;
              matchReason = `Khớp ${bestScore} từ khóa giữa Concept AHMC và Angle ${bestAng.angle_id}`;
            }
          }

          let matchedClips = matchedAngle
            ? mergedClonePool.filter((c) => c.angleId && c.angleId === matchedAngle.angle_id)
            : [];

          if (!matchedAngle && mergedClonePool.length && conceptTokens.size) {
            const clipMatches = mergedClonePool.filter((c) => {
              const cToks = normMatchTokens(`${c.title} ${c.why}`);
              let hits = 0;
              cToks.forEach((t) => { if (conceptTokens.has(t)) hits += 1; });
              return hits >= 2;
            });
            if (clipMatches.length) {
              matchedClips = clipMatches;
              const topClip = clipMatches[0];
              matchedAngle = topAngles.find((a) => a.angle_id === topClip.angleId) || {
                angle_id: topClip.angleId || "MONID",
                name: topClip.title,
                product_fit_score: topClip.fitScore,
                radar_win_index: topClip.fitScore,
                matched_ads_count: clipMatches.length
              };
              matchReason = `Khớp trực tiếp với ${clipMatches.length} clip viral Monid trong kho`;
            }
          }

          if (matchedAngle && !matchedClips.length) {
            matchedClips = prodClips.length
              ? mergedClonePool.filter((c) => c.kind === "product_viral").slice(0, 4)
              : [];
          }

          const hasWarehouseMatch = Boolean(
            matchedAngle && (matchedClips.length > 0 || Number(matchedAngle.matched_ads_count || 0) > 0 || Boolean(state.selectedRadarAngleId) || Boolean(linkedRadarAngleId))
          );
          return { hasWarehouseMatch, matchedAngle, matchedClips, matchReason };
        };

        const warehouseMatch = computeWarehouseMatch();
        const selectedAngleObj = warehouseMatch.matchedAngle || topAngles.find((a) => a.angle_id === effectiveSelectedAngleId) || null;

        // =========================================================================
        // BƯỚC 1A (LUỒNG CHÍNH): AHMC (Hook – Meat – CTA) + Mega/Negative JSON
        // =========================================================================
        const ahmcPanel = make("div", "bp-step1-ahmc-panel");
        ahmcPanel.dataset.bpStep1AhmcSpec = "1";

        const ahmcHead = make("div", "bp-step1-stage-head");
        ahmcHead.append(
          make("span", "bp-chip is-lime", "BƯỚC 1A · LUỒNG CHÍNH AHMC (HOOK – MEAT – CTA)"),
          make("strong", "bp-step1-stage-title", "Concept & Kịch bản AHMC từ Deep Research Sản Phẩm + S0")
        );
        ahmcPanel.append(ahmcHead);

        const rIns = activeVariant?.radar_inspiration || null;
        const hasMegaJson = Boolean(activeVariant?.mega_prompt_json && Object.keys(activeVariant.mega_prompt_json).length);
        const hasNegJson = Boolean(activeVariant?.negative_prompt_json && Object.keys(activeVariant.negative_prompt_json).length);

        const pipeBar = make("div", "bp-step1-ahmc-pipe");
        [
          ["1️⃣ Deep Research SP + S0", `${allSources.length} ảnh S0 · ${productTruth?.must_keep?.length || 0} khóa hình học/cầm nắm`, allSources.length > 0],
          ["2️⃣ Skill Hook–Meat–CTA", `${state.conceptPackGate?.pass ? "AHMC Gate PASS" : "Chuẩn bị Gate"} · ${activeVariant?.visual_family || activeClipObj?.awareness || "Concept"}`, Boolean(activeVariant)],
          ["3️⃣ Đối chiếu Kho Angle", warehouseMatch.hasWarehouseMatch ? `Khớp ${warehouseMatch.matchedAngle?.angle_id || "Kho"}` : "Angle mới độc lập", warehouseMatch.hasWarehouseMatch],
          ["4️⃣ Mega & Negative Prompt JSON", hasMegaJson && hasNegJson ? "Đủ Mega JSON + Negative JSON + Taste v4 Sony Cinema" : "Cần sinh bộ JSON chi tiết", hasMegaJson && hasNegJson]
        ].forEach(([lbl, val, ok]) => {
          const cell = make("div", `bp-step1-pipe-cell${ok ? " is-ok" : ""}`);
          cell.append(make("span", "", lbl), make("strong", "", val));
          pipeBar.append(cell);
        });
        ahmcPanel.append(pipeBar);

        const hmcGrid = make("div", "bp-step1-hmc-grid");
        [
          [
            `🎣 HOOK (0–3s)${activeVariant?.visual_hook ? ` · ${activeVariant.visual_hook}` : ""}`,
            activeVariant?.hook_text || activeClipObj?.hookText || "Chưa có Hook chi tiết — bấm nút Sinh/Nâng cấp AHMC bên dưới.",
            activeVariant?.psychology ? `Tâm lý: ${activeVariant.psychology} · Giọng điệu: ${activeVariant.verbal_style || "—"}` : ""
          ],
          [
            `🥩 MEAT (Cơ chế & Bằng chứng S0)`,
            activeVariant?.meat_script || "Chưa có Meat script chi tiết — dùng dữ liệu Deep Research S0 để chứng minh trực diện.",
            activeVariant?.voiceover_vi ? `VO mẫu: “${String(activeVariant.voiceover_vi).slice(0, 140)}${String(activeVariant.voiceover_vi).length > 140 ? "…" : ""}”` : ""
          ],
          [
            `🛒 CTA (Chốt Đơn · Taste v3/v4 Giỏ Hàng)`,
            activeVariant?.cta_5_custom || "Check giỏ hàng góc trái bên dưới (Taste v3/v4: không gắn giá cứng trên end-card cuối).",
            "Taste v4 tự động áp Sony BURANO 8.6K ARRI PL / VENICE 2 X-OCN · Negative Fill da khô matte · Muse 2 tối đa 30s/clip."
          ],
          [
            `📡 GHI CHÚ THAM CHIẾU RADAR`,
            rIns?.learned_pattern || (selectedAngleObj ? `Angle ${selectedAngleObj.angle_id} (${selectedAngleObj.name}): ${(selectedAngleObj.why_apply || []).join(" · ")}` : "Angle mới độc lập theo Deep Research S0."),
            rIns ? `Nguồn: [${rIns.platform}] ${rIns.source_brand || ""} · “${String(rIns.source_title || "").slice(0, 72)}” (Win ${rIns.win_index})` : ""
          ]
        ].forEach(([headTxt, mainTxt, subTxt]) => {
          const c = make("div", "bp-step1-hmc-card");
          c.append(make("span", "bp-step1-hmc-lbl", headTxt), make("p", "bp-step1-hmc-main", mainTxt));
          if (subTxt) c.append(make("small", "bp-step1-hmc-sub", subTxt));
          hmcGrid.append(c);
        });
        ahmcPanel.append(hmcGrid);

        const jsonBar = make("div", "bp-stage-actions");
        const toggleJsonBtn = make(
          "button",
          `bp-btn-outline bp-btn-sm${state.step1JsonOpen ? " is-active" : ""}`,
          state.step1JsonOpen
            ? "▲ Ẩn MegaPrompt JSON & NegativePrompt JSON"
            : `🧬 Xem MegaPrompt JSON & NegativePrompt JSON Chi Tiết (${activeClipId})`
        );
        toggleJsonBtn.type = "button";
        toggleJsonBtn.dataset.bpToggleStep1Json = "1";
        toggleJsonBtn.addEventListener("click", () => {
          state.step1JsonOpen = !state.step1JsonOpen;
          render();
        });

        const copyJsonBtn = make("button", "bp-btn-outline bp-btn-sm", "📋 Chép Mega + Negative JSON");
        copyJsonBtn.type = "button";
        copyJsonBtn.addEventListener("click", async () => {
          const payload = {
            concept_id: activeClipId,
            skill: state.conceptPack?.skill || "ad-hook-meat-cta-engine@1.1-hub",
            taste_v4_cinema_camera: "Sony BURANO 8.6K (ARRI PL, 16-stop DR) / Sony VENICE 2 (8K X-OCN, Kodak 2383) / Negative Fill Dry Matte Skin",
            radar_inspiration: rIns || selectedAngleObj || null,
            product_truth: productTruth || null,
            mega_prompt_json: activeVariant?.mega_prompt_json || { image_prompt: activeVariant?.image_prompt || "", video_prompt: activeVariant?.video_prompt || "" },
            negative_prompt_json: activeVariant?.negative_prompt_json || { constraints: activeVariant?.negative_constraints || [] }
          };
          try {
            await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
            copyJsonBtn.textContent = "✅ Đã chép JSON";
            setTimeout(() => { copyJsonBtn.textContent = "📋 Chép Mega + Negative JSON"; }, 1800);
          } catch {}
        });

        const upgradeAhmcBtn = make("button", "bp-btn-outline bp-btn-sm", state.step1ActionBusy ? "⏳ Đang gửi lệnh…" : "🧠 Nâng Cấp Concept + Mega/Negative JSON (AHMC)");
        upgradeAhmcBtn.type = "button";
        upgradeAhmcBtn.disabled = state.step1ActionBusy;
        upgradeAhmcBtn.addEventListener("click", () => triggerAhmcRadarConceptUpgrade(selectedAngleObj));

        const goS2A = make("button", "bp-btn-primary bp-btn-sm", "⬇ Chốt Brief → Sang Bước 02: Style & Giọng →");
        goS2A.type = "button";
        goS2A.addEventListener("click", () => goToVerticalStep("step2_direction", { step2LibTab: "stage1" }));

        jsonBar.append(toggleJsonBtn, copyJsonBtn, upgradeAhmcBtn, goS2A);
        ahmcPanel.append(jsonBar);

        if (state.step1JsonOpen) {
          const jsonViewer = make("div", "bp-step1-json-grid");
          jsonViewer.dataset.bpStep1JsonViewer = "1";

          const megaCol = make("div", "bp-step1-json-box");
          megaCol.append(
            make("strong", "", `📦 MEGA PROMPT JSON (${activeClipId} · Khóa S0 + Sony Cinema Taste v4)`),
            make("pre", "bp-step1-json-pre", JSON.stringify(
              activeVariant?.mega_prompt_json || {
                note: "Concept này chưa có mega_prompt_json chi tiết trong concept_pack — bấm 'Nâng Cấp Concept + Mega/Negative JSON' để Agent Team sinh đầy đủ theo AHMC.",
                product_truth: productTruth || {},
                image_prompt: activeVariant?.image_prompt || "",
                video_prompt: activeVariant?.video_prompt || ""
              },
              null,
              2
            ))
          );

          const negCol = make("div", "bp-step1-json-box");
          negCol.append(
            make("strong", "", `🛡️ NEGATIVE PROMPT JSON (${activeClipId} · Chống da nhựa, góc AI & lỗi S0)`),
            make("pre", "bp-step1-json-pre", JSON.stringify(
              activeVariant?.negative_prompt_json || {
                constraints: activeVariant?.negative_constraints || [],
                taste_v4_auto_inject: [
                  "NO glossy/oily forehead, cheekbones, neck, collarbones, or shoulders",
                  "NO centered symmetrical smiling AI portrait or golden-beige fake leaf-shadow wall",
                  "NO double-sided bristles, mid-shaft grip, or hallucinated packaging"
                ]
              },
              null,
              2
            ))
          );

          jsonViewer.append(megaCol, negCol);
          ahmcPanel.append(jsonViewer);
        }
        box.append(ahmcPanel);

        // =========================================================================
        // BƯỚC 1B: TỰ ĐỘNG ĐỐI CHIẾU KHO ANGLE & CLIP VIRAL MONID
        // =========================================================================
        const matchBox = make("section", "bp-step1-match-box");
        matchBox.dataset.bpStep1AngleMatchBox = "1";

        const mHead = make("div", "bp-step1-radar-head");
        const mHeadCopy = make("div");
        const attachedEntry = state.attachedPlanAngles[activeClipId] || null;
        const mChipItems = [
          make("span", "bp-chip is-lime", "BƯỚC 1B · TỰ ĐỘNG ĐỐI CHIẾU KHO ANGLE & CLIP VIRAL MONID"),
          warehouseMatch.hasWarehouseMatch
            ? make("span", "bp-chip is-mint", `🎯 Đã có Angle khớp trong kho (${warehouseMatch.matchedAngle?.angle_id || "MATCH"})`)
            : make("span", "bp-chip", "✨ Angle mới độc lập"),
          attachedEntry ? make("span", "bp-chip is-mint", `✅ Đã đưa ${attachedEntry.angleId} vào Plan`) : null
        ].filter(Boolean);
        mHeadCopy.append(
          (() => { const r = make("div", "bp-badge-row"); r.append(...mChipItems); return r; })(),
          make("strong", "bp-step1-radar-title", "Đối chiếu Concept AHMC với Kho Angle Radar & Clip Viral Đích Danh (Monid.ai)"),
          make("p", "bp-sub", "Hệ thống tự kiểm tra xem Concept AHMC trên có trùng khớp Angle thắng hoặc Clip viral thật trong kho hay chưa để gợi ý Clone 1-1 đúng lúc.")
        );
        const openFullRadarBtn = make("button", "bp-btn-outline bp-btn-sm", "🎯 Mở Kho Radar Angle & Monid.ai →");
        openFullRadarBtn.type = "button";
        openFullRadarBtn.addEventListener("click", () => {
          document.querySelector('[data-studio-view-btn="angles"], [data-studio-view-btn="radar"]')?.click();
        });
        mHead.append(mHeadCopy, openFullRadarBtn);
        matchBox.append(mHead);

        // Visual cover helpers for Step 1B (allow local /angle-media/, D1 cached /api/angle-radar/product-viral/media/...?kind=thumb, /api/media/assets/, and https:// covers)
        const isSafeStep1Cover = (url) => {
          const u = String(url || "").trim();
          if (!u) return false;
          return /^\/(?:angle-media|api\/angle-radar\/product-viral\/media|api\/media\/assets)\//u.test(u) || /^https:\/\//u.test(u);
        };
        const resolveStep1AngleCover = (ang) => {
          if (!ang) return "";
          if (isSafeStep1Cover(ang.best_ad_cover)) return ang.best_ad_cover;
          const byPool = mergedClonePool.find((c) => c.angleId === ang.angle_id && isSafeStep1Cover(c.cover));
          if (byPool) return byPool.cover;
          const byRec = recAds.find((a) => (a.primary_angle_id === ang.angle_id || (Array.isArray(a.angles) && a.angles.includes(ang.angle_id))) && isSafeStep1Cover(a.cover));
          return byRec ? byRec.cover : "";
        };
        const makeStep1ThumbEl = (coverUrl, altText, wrapClass, badgeText = "") => {
          const wrap = make("div", wrapClass);
          if (isSafeStep1Cover(coverUrl)) {
            const img = new Image();
            img.src = coverUrl;
            img.alt = String(altText || "Preview").slice(0, 80);
            img.loading = "lazy";
            img.decoding = "async";
            img.addEventListener("error", () => {
              img.remove();
              wrap.classList.add("is-fallback");
              wrap.append(make("span", "bp-step1-thumb-fallback", badgeText || "CLIP"));
            });
            wrap.append(img);
          } else {
            wrap.classList.add("is-fallback");
            wrap.append(make("span", "bp-step1-thumb-fallback", badgeText || "CLIP"));
          }
          if (badgeText) wrap.append(make("span", "bp-step1-clone-badge", badgeText));
          return wrap;
        };

        // Case 1 vs Case 2 Verdict Card
        const verdictCard = make("div", `bp-step1-match-card ${warehouseMatch.hasWarehouseMatch ? "is-matched" : "is-new-angle"}`);
        if (warehouseMatch.hasWarehouseMatch && warehouseMatch.matchedAngle) {
          const mAng = warehouseMatch.matchedAngle;
          const topClip = warehouseMatch.matchedClips[0] || null;
          const verdictCover = isSafeStep1Cover(topClip?.cover) ? topClip.cover : resolveStep1AngleCover(mAng);
          const vLead = make("div", `bp-step1-verdict-lead${verdictCover ? " has-thumb" : ""}`);
          if (verdictCover) {
            vLead.append(makeStep1ThumbEl(verdictCover, topClip?.title || mAng.name, "bp-step1-verdict-thumb", mAng.angle_id || "MATCH"));
          }
          const vCopy = make("div", "bp-step1-match-copy");
          const statParts = [];
          if (topClip?.views > 0) statParts.push(`👁️ ${topClip.views.toLocaleString("vi-VN")} view`);
          if (topClip?.likes > 0) statParts.push(`❤️ ${topClip.likes.toLocaleString("vi-VN")} like`);
          if (topClip?.engagementRate > 0) statParts.push(`⚡ ER ${topClip.engagementRate}%`);
          if (mAng.product_fit_score != null) statParts.push(`Fit ${mAng.product_fit_score}/100`);

          vCopy.append(
            make("strong", "bp-step1-match-verdict", "🎯 Đã có Angle khớp trong kho · Có thể đưa vào Plan & Clone 1-1"),
            make("p", "bp-sub", `${mAng.angle_id} · ${mAng.name || ""} — ${warehouseMatch.matchReason || "Khớp dữ liệu kho Angle Radar & Monid.ai"}.`),
            statParts.length
              ? make("small", "bp-step1-clone-stats", `${topClip ? `[${topClip.platform}] ${topClip.title} · ` : ""}${statParts.join(" · ")}`)
              : make("small", "bp-step1-clone-stats", `${mAng.matched_ads_count || warehouseMatch.matchedClips.length} clip tham chiếu trong kho`)
          );
          vLead.append(vCopy);
          const vActs = make("div", "bp-stage-actions");
          const attachOpenBtn = make("button", "bp-btn-primary bp-btn-sm", "Đưa vào Plan & Mở Studio Clone 1-1 →");
          attachOpenBtn.type = "button";
          attachOpenBtn.dataset.bpAttachOpenClone = "1";
          attachOpenBtn.addEventListener("click", () => {
            state.attachedPlanAngles[activeClipId] = {
              angleId: mAng.angle_id,
              angleName: mAng.name || "",
              clipId: topClip?.id || "",
              attachedAt: Date.now()
            };
            state.step1ActionMsg = `✅ Đã đưa Angle ${mAng.angle_id} vào Plan cho ${activeClipId} & mở Studio Clone Video 1-1!`;
            openInStandaloneClone({
              angleId: mAng.angle_id,
              angleName: mAng.name || "",
              adId: topClip?.id || "",
              sourceUrl: topClip?.sourceUrl || "",
              title: topClip?.title || mAng.name || activeClipId,
              platform: topClip?.platform || "tiktok_vn",
              thumbUrl: verdictCover || "",
              durationS: topClip?.durationS || 20,
              likes: topClip?.likes || 0,
              fitScore: topClip?.fitScore || mAng.product_fit_score || 85,
              from: "step1b_attach_and_clone"
            });
          });
          vActs.append(attachOpenBtn);
          verdictCard.append(vLead, vActs);
        } else {
          const vCopy = make("div", "bp-step1-match-copy");
          vCopy.append(
            make("strong", "bp-step1-match-verdict", "✨ Angle mới độc lập — tiếp tục quy trình AHMC chuẩn"),
            make("p", "bp-sub", "Concept AHMC hiện tại chưa trùng với mẫu viral nào trong kho — giữ nguyên kịch bản gốc từ Bước 1A và đi tiếp sang chọn Direction & Style ở Bước 02.")
          );
          const vActs = make("div", "bp-stage-actions");
          const nextS2Btn = make("button", "bp-btn-primary bp-btn-sm", "Đi tiếp Bước 02 (Chọn Direction & Style) ↓");
          nextS2Btn.type = "button";
          nextS2Btn.addEventListener("click", () => goToVerticalStep("step2_direction", { step2LibTab: "stage1" }));
          vActs.append(nextS2Btn);
          verdictCard.append(vCopy, vActs);
        }
        matchBox.append(verdictCard);

        // Compact Warehouse Radar Angle Strip (for manual inspection/switching)
        const radarBox = make("div", "bp-step1-radar-box");
        radarBox.dataset.bpStep1RadarAngles = "1";
        if (topAngles.length) {
          const angleStrip = make("div", "bp-step1-angle-strip");
          topAngles.forEach((ang) => {
            const isLinkedToClip = linkedRadarAngleId && ang.angle_id === linkedRadarAngleId;
            const isSelected = (state.selectedRadarAngleId || (warehouseMatch.hasWarehouseMatch ? warehouseMatch.matchedAngle?.angle_id : "")) === ang.angle_id;
            const angCover = resolveStep1AngleCover(ang);
            const aCard = make("button", `bp-step1-angle-card${isSelected ? " is-selected" : ""}${isLinkedToClip ? " is-linked" : ""}${angCover ? " has-thumb" : ""}`);
            aCard.type = "button";
            aCard.dataset.bpRadarAngleCard = ang.angle_id;
            if (angCover) {
              aCard.append(makeStep1ThumbEl(angCover, ang.name || ang.angle_id, "bp-step1-angle-thumb", ang.angle_id));
            }
            const aBody = make("div", "bp-step1-angle-body");
            const topMeta = make("div", "bp-step1-angle-top");
            const topPills = [
              make("span", "bp-tag is-id", `${ang.angle_id} · Fit ${ang.product_fit_score}/100`),
              make("span", "bp-tag", `Win ${ang.radar_win_index}`),
              isLinkedToClip ? make("span", "bp-tag is-mint", `✓ Đang áp ${activeClipId}`) : null
            ].filter(Boolean);
            topMeta.append(...topPills);
            const platStr = Array.isArray(ang.platforms) ? ang.platforms.join(" · ") : "multi-platform";
            const reasonTxt = Array.isArray(ang.why_apply) && ang.why_apply[0] ? ang.why_apply[0] : `${ang.matched_ads_count || 0} ad thắng khớp sản phẩm`;
            aBody.append(
              topMeta,
              make("strong", "bp-step1-angle-name", ang.name || ang.angle_id),
              make("small", "bp-step1-angle-reason", `${reasonTxt} · ${ang.matched_ads_count || 0} ad (${platStr})`)
            );
            aCard.append(aBody);
            aCard.addEventListener("click", () => {
              state.selectedRadarAngleId = state.selectedRadarAngleId === ang.angle_id ? "" : ang.angle_id;
              render();
            });
            angleStrip.append(aCard);
          });
          radarBox.append(angleStrip);
        } else {
          radarBox.append(make("p", "bp-sub", "Chưa tải được danh sách Angle trong kho — hãy mở Radar Angle VN để đồng bộ dữ liệu."));
        }
        matchBox.append(radarBox);

        // Matched Viral Clips section (shown directly in Case 1; kept clutter-free in Case 2)
        const clonePanel = make("div", "bp-step1-clone-panel");
        clonePanel.dataset.bpStep1CloneRecs = "1";
        if (warehouseMatch.hasWarehouseMatch && warehouseMatch.matchedClips.length) {
          const cGrid = make("div", "bp-step1-clone-grid");
          warehouseMatch.matchedClips.slice(0, 6).forEach((item) => {
            const card = make("article", "bp-step1-clone-card is-angle-match");
            const thumbCover = isSafeStep1Cover(item.cover) ? item.cover : resolveStep1AngleCover({ angle_id: item.angleId });
            card.append(makeStep1ThumbEl(thumbCover, item.title, "bp-step1-clone-thumb", `${item.angleId || "VIRAL"} · Fit ${item.fitScore}`));
            const bodyCol = make("div", "bp-step1-clone-body");
            const mRow = make("div", "bp-post-tags");
            const mItems = [
              make("span", "bp-tag is-id", item.platform),
              item.angleId ? make("span", "bp-tag is-mint", `${item.angleId} · Fit ${item.fitScore}/100`) : null,
              make("span", "bp-tag", item.tierLabel),
              item.ageDays != null ? make("span", "bp-tag", `📅 ${item.ageDays}d`) : null
            ].filter(Boolean);
            mRow.append(...mItems);

            const statBits = [];
            if (item.views > 0) statBits.push(`👁️ ${item.views.toLocaleString("vi-VN")}`);
            if (item.likes > 0) statBits.push(`❤️ ${item.likes.toLocaleString("vi-VN")}`);
            if (item.engagementRate > 0) statBits.push(`⚡ ER ${item.engagementRate}%`);

            const actRow = make("div", "bp-stage-actions");
            const cloneNowBtn = make("button", "bp-btn-primary bp-btn-sm", state.step1ActionBusy ? "⏳ Đang tạo…" : "🧬 Clone 1-1 Clip Này →");
            cloneNowBtn.type = "button";
            cloneNowBtn.disabled = state.step1ActionBusy || !item.sourceUrl;
            cloneNowBtn.addEventListener("click", () => launchCloneFromStep1Ad(item));
            actRow.append(cloneNowBtn);
            if (item.sourceUrl) {
              const srcA = make("a", "bp-btn-outline bp-btn-sm", "🔗 Gốc");
              srcA.href = item.sourceUrl;
              srcA.target = "_blank";
              srcA.rel = "noopener noreferrer";
              actRow.append(srcA);
            }

            bodyCol.append(
              mRow,
              make("strong", "bp-step1-clone-title", item.title),
              statBits.length ? make("small", "bp-step1-clone-stats", statBits.join(" · ")) : make("small", "bp-step1-clone-stats", item.kind === "product_viral" ? "Clip đích danh sản phẩm (Monid)" : "Từ kho Radar Angle"),
              item.why ? make("p", "bp-sub", item.why) : make("p", "bp-sub", "Phù hợp bóc tách frame gốc → thay nhân vật & sản phẩm S0 ở Studio Clone 1-1."),
              actRow
            );
            card.append(bodyCol);
            cGrid.append(card);
          });
          clonePanel.append(cGrid);
        }
        matchBox.append(clonePanel);
        box.append(matchBox);

        // 1D. Quick Clip Switcher Cards (so staff see all clips & clearly see which already have FINAL MP4!)
        const quickHead = make("div", "bp-step1-quick-head");
        quickHead.append(
          make("strong", "", `Danh sách clip trong dự án (${visibleClipList.length} clip) — bấm chọn clip để theo dõi riêng 6 bước dọc:`),
          make("small", "bp-post-meta", "Nhãn 🏆 FINAL = đã có MP4 qua Cổng CD (≥40/50) sẵn đăng · 🎞️ Raw = mới có nguyên liệu trung gian.")
        );
        const quickGrid = make("div", "bp-step1-clip-grid");
        visibleClipList.slice(0, 14).forEach((c) => {
          const isSel = c.id === activeClipId;
          const btn = make("button", `bp-clip-quick-card${isSel ? " is-active" : ""}`);
          btn.type = "button";
          const stPill = c.approvedVideo
            ? make("span", "bp-tag is-mint", `🏆 FINAL · CD ${c.approvedVideo.cdScore ?? 0}/50 · ${Math.round(c.approvedVideo.durationS)}s`)
            : (c.rawVideoCount > 0
              ? make("span", "bp-tag is-id", `🎞️ Raw: ${c.rawVideoCount} clip AI`)
              : make("span", "bp-tag", c.requiresS0Upload ? "📷 Chờ ảnh S0" : "⏳ Chờ dựng"));
          const topR = make("div", "bp-clip-quick-top");
          topR.append(make("strong", "", c.id), stPill);
          btn.append(topR, make("span", "bp-clip-quick-title", c.title));
          btn.addEventListener("click", () => selectActiveClip(c.id));
          quickGrid.append(btn);
        });
        box.append(quickHead, quickGrid);
        return box;
      };

      // Step 2 Body Builder: Creative Director Console + Clean 5-Subtab Visual Style/Voice/BGM/FX Libraries
      const buildStep2DirectionBody = () => {
        const box = make("div", "bp-step2-body");
        box.append(buildCdDirectionConsole(state.prodFlow || flowForLibs, activeEditedForClip));

        const subBar = make("div", "bp-subtab-bar");
        subBar.setAttribute("role", "tablist");
        subBar.setAttribute("aria-label", "Kho lựa chọn Bước 02");
        [
          ["stage1", `🎙️ 7 Giọng VieNeu & 4 Mẫu Khởi Đầu`],
          ["templates", `🎬 ${state.videoTemplates.length || 12} Mẫu TikReel`],
          ["av_lib", `🎵 Kho ${bgmList.length} BGM ($0) & ${fxList.length} Gói FX`],
          ["muse", `✨ Kho ${state.musePromptKit?.presets?.length || 18} Muse Quay Thật`],
          ["explainer", `📺 Kho ${state.explainerMeta?.totalStyles || 132} Style YouTube`]
        ].forEach(([tk, tl]) => {
          const tb = make("button", `bp-pill-btn${state.step2LibTab === tk ? " is-active" : ""}`, tl);
          tb.type = "button";
          tb.setAttribute("role", "tab");
          tb.setAttribute("aria-selected", String(state.step2LibTab === tk));
          tb.addEventListener("click", () => {
            state.step2LibTab = tk;
            render();
          });
          subBar.append(tb);
        });
        box.append(subBar);

        if (state.step2LibTab === "stage1") {
          box.append(buildStage1VoiceAndTemplatesPanel());
        } else if (state.step2LibTab === "templates") {
          box.append(buildTikReelTemplatesPanel());
        } else if (state.step2LibTab === "av_lib") {
          box.append(buildAvLibrarySection(state.prodFlow || flowForLibs));
        } else if (state.step2LibTab === "muse") {
          box.append(buildMuseGalleryPanel());
        } else if (state.step2LibTab === "explainer") {
          box.append(buildExplainerGalleryPanel());
        }
        return box;
      };

      // Step 3 Body Builder: 2-Lane Production (Media Keyframe + Demo 15-17s + Golden JSON vs Clone 8-Node Canvas)
      const buildStep3ProduceBody = () => {
        const box = make("div", "bp-step3-body");

        const laneBar = make("div", "bp-subtab-bar");
        laneBar.setAttribute("role", "tablist");
        laneBar.setAttribute("aria-label", "Chọn làn sản xuất Bước 03");
        [
          ["media", `☁️ Làn A · Dựng Ảnh S0, Video Demo 15–17s & Kho Assets (${activeClipId})`],
          ["clone", `🧬 Làn B · Canvas Clone 1-1 8-Node & Nhân Bản Biến Thể Viral`]
        ].forEach(([lk, ll]) => {
          const lb = make("button", `bp-pill-btn${state.step3Lane === lk ? " is-active" : ""}`, ll);
          lb.type = "button";
          lb.setAttribute("role", "tab");
          lb.setAttribute("aria-selected", String(state.step3Lane === lk));
          lb.addEventListener("click", () => {
            state.step3Lane = lk;
            render();
          });
          laneBar.append(lb);
        });
        box.append(laneBar);

        if (state.step3Lane === "clone") {
          box.append(buildCloneCanvasPanel());
        } else {
          // Direct Dual-Execution Launch Strip (MCP Laptop vs Cloud Provider + Model Pricing Comparison)
          const launchCard = make("div", "bp-step3-launch-card");
          const lCopy = make("div");
          lCopy.append(
            make("strong", "", `⚡ Chạy tạo Ảnh S0 / Video Demo cho ${activeClipId} (So sánh giá model trước khi tạo)`),
            make("p", "bp-sub", "Chọn chạy qua MCP Laptop (Antigravity / Codex / Claude) hoặc trực tiếp qua Cloud Provider (APIMart GPT Image 2.6 Flare · Muse Video 2.0 Ext · Omni Flash 1.2 · KIE MiniMax H3 2K).")
          );
          const lBtns = make("div", "bp-stage-actions");
          const runImgBtn = make("button", "bp-btn-primary bp-btn-sm", `🖼️ Tạo Ảnh S0 cho ${activeClipId} (So sánh giá)`);
          runImgBtn.type = "button";
          runImgBtn.addEventListener("click", () => {
            window.dispatchEvent(new CustomEvent("studio:dispatch-concept-mcp", {
              detail: {
                concept: {
                  id: activeClipId,
                  name: activeClipObj?.title || `Clip ${activeClipId}`,
                  awarenessStage: activeClipObj?.awareness || "",
                  hook3s: activeClipObj?.hookText || ""
                },
                meta: { sku: activeClipObj?.skuCode || "", initialMediaType: "image" }
              }
            }));
          });
          const runVidBtn = make("button", "bp-btn-outline bp-btn-sm", `🎬 Tạo Video Demo 15s cho ${activeClipId}`);
          runVidBtn.type = "button";
          runVidBtn.addEventListener("click", () => {
            window.dispatchEvent(new CustomEvent("studio:dispatch-concept-mcp", {
              detail: {
                concept: {
                  id: activeClipId,
                  name: activeClipObj?.title || `Clip ${activeClipId}`,
                  awarenessStage: activeClipObj?.awareness || "",
                  hook3s: activeClipObj?.hookText || ""
                },
                meta: { sku: activeClipObj?.skuCode || "", initialMediaType: "video", initialDuration: 15 }
              }
            }));
          });
          lBtns.append(runImgBtn, runVidBtn);
          launchCard.append(lCopy, lBtns);

          box.append(
            launchCard,
            buildStage2DemoLockPanel(),
            buildCloudPipelinePanel(),
            buildRawAssetsPanel(),
            buildGoldenVaultPanel()
          );
        }
        return box;
      };

      // Step 6 Body Builder: Final Publishing Pack Verification (Final MP4 + 5-Platform Captions) + Caption Studio + Handoff to Tab 02
      const buildStep6PublishBody = () => {
        const box = make("div", "bp-step6-body");

        // Final Publishing Pack Card: pairs Final Video MP4 (Step 05) + Approved Captions (Step 06) unmistakably
        const finalPack = make("div", "bp-final-pack-box");
        finalPack.dataset.bpFinalPackBox = "1";
        finalPack.append(make("strong", "bp-final-pack-title", `📦 BẢNG KIỂM GÓI FINAL ASSET CUỐI CÙNG ĐỂ ĐĂNG — CLIP ${activeClipId}`));
        const packCols = make("div", "bp-final-pack-cols");

        const colVid = make("div", `bp-final-pack-item${clipMeta.bestApproved ? " is-ready" : " is-missing"}`);
        if (clipMeta.bestApproved) {
          const ba = clipMeta.bestApproved;
          const cleanPackName = naturalMediaName(ba, "mp4");
          const dlF = make("a", "bp-btn-primary bp-btn-sm", `⬇️ Tải Final MP4 (${cleanPackName} · ${ba.sizeMb} MB)`);
          dlF.href = ba.downloadUrl;
          dlF.download = cleanPackName;
          colVid.append(
            make("span", "bp-chip is-lime", "1️⃣ FINAL VIDEO MP4 · 🧹 0 METADATA · TÊN TỰ NHIÊN"),
            make("strong", "", `${ba.title} (${Number(ba.durationS).toFixed(1)}s · CD ${ba.cdScore ?? 0}/50)`),
            dlF
          );
        } else {
          const goS5 = make("button", "bp-btn-outline bp-btn-sm", "↩ Hoàn tất Bước 05 (CD ≥40/50)");
          goS5.type = "button";
          goS5.addEventListener("click", () => goToVerticalStep("step5_cd_gate"));
          colVid.append(
            make("span", "bp-chip is-amber", "1️⃣ FINAL VIDEO MP4 · CHƯA CÓ"),
            make("strong", "", `Clip ${activeClipId} chưa có bản MP4 qua cổng duyệt CD — chưa đủ điều kiện đăng.`),
            goS5
          );
        }

        const colCap = make("div", `bp-final-pack-item${clipMeta.clipCaptions.length ? " is-ready" : " is-missing"}`);
        colCap.append(
          make("span", `bp-chip ${clipMeta.clipCaptions.length ? "is-mint" : "is-amber"}`, `2️⃣ CAPTION 5 KÊNH · ${clipMeta.clipCaptions.length ? `ĐÃ CÓ ${clipMeta.clipCaptions.length} BẢN` : "CHƯA TẠO"}`),
          make("strong", "", clipMeta.clipCaptions.length
            ? "Đã sẵn sàng copy/xuất sang TikTok · FB Reels · IG Reels · Shopee Video · YT Shorts."
            : "Bấm tạo bộ Caption 5 nền tảng ở khung Caption Studio ngay bên dưới.")
        );

        packCols.append(colVid, colCap);
        finalPack.append(packCols);
        box.append(finalPack);

        box.append(buildCaptionStudioPanel());

        const handoffBar = make("div", "bp-step6-handoff-bar");
        const hCopy = make("div");
        hCopy.append(
          make("strong", "", `🚀 Hoàn tất dây chuyền dọc cho Clip ${activeClipId}!`),
          make("p", "bp-sub", "Chuyển sang Tab 02 (Social Plan Studio) để tải gói Video + Caption đi đăng lên các kênh, hoặc chọn clip tiếp theo ở thanh trên cùng.")
        );
        const hBtns = make("div", "bp-stage-actions");
        const toTab2 = make("button", "bp-btn-primary bp-btn-sm", "📅 Sang Tab 02 · Social Plan Studio →");
        toTab2.type = "button";
        toTab2.addEventListener("click", () => dispatchDrill("social"));
        const toTab3 = make("button", "bp-btn-outline bp-btn-sm", "🎬 Sang Tab 03 · Concept Demo Studio →");
        toTab3.type = "button";
        toTab3.addEventListener("click", () => dispatchDrill("concept"));
        const nextClipIdx = (visibleClipList.findIndex((c) => c.id === activeClipId) + 1) % Math.max(1, visibleClipList.length);
        const nextClip = visibleClipList[nextClipIdx];
        if (nextClip && nextClip.id !== activeClipId) {
          const nextClipBtn = make("button", "bp-btn-outline bp-btn-sm", `➕ Làm tiếp Clip ${nextClip.id} ↑`);
          nextClipBtn.type = "button";
          nextClipBtn.addEventListener("click", () => selectActiveClip(nextClip.id, { step: "step1_brief", scrollToFlow: true }));
          hBtns.append(nextClipBtn);
        }
        hBtns.append(toTab3, toTab2);
        handoffBar.append(hCopy, hBtns);
        box.append(handoffBar);
        return box;
      };

      const stepBodyBuilders = {
        step1_brief: buildStep1BriefBody,
        step2_direction: buildStep2DirectionBody,
        step3_produce: buildStep3ProduceBody,
        step4_expand: buildStage3DeepChainPanel,
        step5_cd_gate: buildEditedShowcasePanel,
        step6_publish: buildStep6PublishBody
      };

      // 8B. Ordered Vertical 6-Step Spine (01 ↓ 02 ↓ 03 ↓ 04 ↓ 05 ↓ 06)
      const vList = make("ol", "bp-vflow-list");
      vList.dataset.bpVerticalFlow = "1";
      vList.setAttribute("aria-label", `Lộ trình dọc 6 bước cho clip ${activeClipId}`);

      VERTICAL_CLIP_STEPS.forEach((stepDef, idx) => {
        const stInfo = clipMeta.byKey[stepDef.key] || { done: false, summary: "" };
        const isOpen = state.expandAllSteps || state.activeClipStep === stepDef.key;
        const isCurrent = state.activeClipStep === stepDef.key;
        const isRecommended = clipMeta.recommendedStep === stepDef.key && !stInfo.done;

        const li = make("li", `bp-vstep${isOpen ? " is-open" : ""}${isCurrent ? " is-current" : ""}${stInfo.done ? " is-done" : ""}${isRecommended ? " is-recommended" : ""}${stepDef.isFinalAssetStep ? " is-final-step" : ""}`);
        li.dataset.bpVstep = stepDef.key;
        li.dataset.stepNum = String(idx + 1);

        // Left numbered connector node
        const railCol = make("div", "bp-vstep-rail");
        const numNode = make("span", "bp-vstep-num", stInfo.done ? "✓" : stepDef.num);
        railCol.append(numNode);
        if (idx < VERTICAL_CLIP_STEPS.length - 1) {
          railCol.append(make("span", "bp-vstep-line", ""));
        }

        // Right step card
        const card = make("div", "bp-vstep-card");
        const headBtn = make("button", "bp-vstep-header");
        headBtn.type = "button";
        headBtn.setAttribute("aria-expanded", String(isOpen));
        headBtn.dataset.bpVstepToggle = stepDef.key;

        const headText = make("div", "bp-vstep-head-text");
        const kickerRow = make("div", "bp-vstep-kicker-row");
        const statusBadge = stInfo.done
          ? make("span", "bp-chip is-mint", "✅ Đã hoàn thành")
          : (isRecommended
            ? make("span", "bp-chip is-lime", "▶ Bước cần làm tiếp")
            : make("span", "bp-chip", "⏳ Chờ thực hiện"));
        const roleBadge = make("span", `bp-asset-role-pill ${stepDef.assetRoleTone || ""}`, stepDef.assetRoleBadge || "");
        kickerRow.append(
          make("span", "bp-vstep-kicker", `BƯỚC ${stepDef.num} / 06 · CLIP ${activeClipId}`),
          statusBadge,
          roleBadge
        );
        headText.append(
          kickerRow,
          make("h3", "bp-vstep-title", stepDef.title),
          make("p", "bp-vstep-summary", stInfo.summary || stepDef.subtitle)
        );

        const chev = make("span", "bp-vstep-chev", isOpen ? "▾ Đang mở" : "▸ Bấm mở bước này");
        headBtn.append(headText, chev);
        headBtn.addEventListener("click", () => {
          if (state.expandAllSteps) {
            state.activeClipStep = stepDef.key;
            state.userPickedStep = true;
            render();
            return;
          }
          state.activeClipStep = stepDef.key;
          state.userPickedStep = true;
          render();
          setTimeout(() => document.querySelector(`[data-bp-vstep="${stepDef.key}"]`)?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 30);
        });
        card.append(headBtn);

        if (isOpen) {
          const bodyWrap = make("div", "bp-vstep-body");
          const stepAssetStrip = make("div", `bp-step-asset-strip ${stepDef.assetRoleTone || ""}`);
          stepAssetStrip.dataset.bpStepAssetStrip = stepDef.key;
          const stripTextMap = {
            step1_brief: `📐 Đầu ra Bước 01: Angle Radar đã chọn + Brief AHMC (Hook–Meat–CTA) + Mega/Negative Prompt JSON · (Chưa phải file video đăng).`,
            step2_direction: `🎚️ Đầu ra Bước 02: Bộ cấu hình dựng đã khóa (Template + Giọng VieNeu + BGM + FX + Màu Sony Cinema) · (Chưa phải file video đăng).`,
            step3_produce: `🎞️ Đầu ra Bước 03: Nguyên liệu trung gian RAW (${clipMeta.clipImages.length} ảnh S0 + ${clipMeta.clipVideos.length} clip AI thô + Demo 15–17s) · ⚠️ CHƯA PHẢI FINAL ASSET ĐỂ ĐĂNG.`,
            step4_expand: `🧩 Đầu ra Bước 04: Kịch bản mở rộng 30s/45s/60s (Muse 2 tối đa 30s/clip) hoặc Biến thể Clone · (Chưa phải file video đăng).`,
            step5_cd_gate: clipMeta.bestApproved
              ? `🏆 ĐÂY LÀ FINAL VIDEO ASSET CUỐI CÙNG ĐỂ ĐĂNG (${Number(clipMeta.bestApproved.durationS).toFixed(1)}s · CD SHIP ${clipMeta.bestApproved.cdScore ?? 0}/50 · -14 LUFS).`
              : `🏆 ĐÂY LÀ CỔNG NHẬN FINAL VIDEO ASSET CUỐI CÙNG — Clip ${activeClipId} sẽ trở thành Final MP4 ngay sau khi qua Cổng CD (≥40/50).`,
            step6_publish: `📦 ĐÂY LÀ GÓI XUẤT BẢN CUỐI CÙNG: Final Video MP4 (Bước 05) + Bộ Caption 5 kênh (Bước 06) sẵn sàng đưa sang Tab 02 Social Plan đi đăng.`
          };
          stepAssetStrip.append(make("strong", "", stripTextMap[stepDef.key] || stepDef.subtitle));
          bodyWrap.append(stepAssetStrip);
          const builder = stepBodyBuilders[stepDef.key];
          if (typeof builder === "function") {
            bodyWrap.append(builder());
          }

          // Clear Bottom Step-to-Step Vertical Navigation Footer
          const navFoot = make("div", "bp-vstep-footer");
          if (idx > 0) {
            const prevDef = VERTICAL_CLIP_STEPS[idx - 1];
            const prevBtn = make("button", "bp-btn-outline bp-btn-sm", `↑ Quay lại Bước ${prevDef.num}: ${prevDef.shortTitle}`);
            prevBtn.type = "button";
            prevBtn.addEventListener("click", () => goToVerticalStep(prevDef.key));
            navFoot.append(prevBtn);
          } else {
            navFoot.append(make("span", "bp-post-meta", `Đang ở Bước đầu tiên (01/06) của clip ${activeClipId}`));
          }
          if (idx < VERTICAL_CLIP_STEPS.length - 1) {
            const nextDef = VERTICAL_CLIP_STEPS[idx + 1];
            const nextBtn = make("button", "bp-btn-primary bp-btn-sm", `⬇ Tiếp tục sang Bước ${nextDef.num}: ${nextDef.shortTitle} →`);
            nextBtn.type = "button";
            nextBtn.dataset.bpNextStep = nextDef.key;
            nextBtn.addEventListener("click", () => goToVerticalStep(nextDef.key));
            navFoot.append(nextBtn);
          } else {
            const doneBtn = make("button", "bp-btn-primary bp-btn-sm", "📅 Hoàn tất Clip → Mở Tab 02 Social Plan Studio →");
            doneBtn.type = "button";
            doneBtn.addEventListener("click", () => dispatchDrill("social"));
            navFoot.append(doneBtn);
          }
          bodyWrap.append(navFoot);
          card.append(bodyWrap);
        }

        li.append(railCol, card);
        vList.append(li);
      });

      wrap.append(vList);
    }

    mount.append(wrap);
  }

  window.addEventListener("golden-prompts:refresh", (ev) => {
    const pid = ev.detail?.projectId || state.projectId;
    if (pid) fetchPlan(pid);
  });

  window.addEventListener("studio:captions-updated", (ev) => {
    const detail = ev.detail || {};
    if (detail.projectId && detail.projectId === state.projectId && Array.isArray(detail.data?.captions)) {
      state.captionsList = detail.data.captions;
      render();
    }
  });

  window.addEventListener("studio:focus-clip-step", (ev) => {
    const detail = ev.detail || {};
    state.bpWorkspaceMode = "clip_flow";
    if (detail.clipId) {
      state.activeClipId = String(detail.clipId).trim();
      state.cloudConceptId = state.activeClipId;
    }
    if (detail.step && VERTICAL_CLIP_STEPS.some((s) => s.key === detail.step)) {
      state.activeClipStep = detail.step;
      state.userPickedStep = true;
    }
    if (detail.step2LibTab) state.step2LibTab = detail.step2LibTab;
    if (detail.step3Lane) state.step3Lane = detail.step3Lane;
    render();
    setTimeout(() => {
      const target = detail.selector
        ? document.querySelector(detail.selector)
        : document.querySelector(`[data-bp-vstep="${state.activeClipStep}"]`);
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  });

  window.BrandPerformanceUI = {
    refresh: fetchPlan,
    render,
    getVerticalSteps: () => VERTICAL_CLIP_STEPS.map((s) => ({ ...s })),
    getActiveClipId: () => state.activeClipId,
    selectClipStep: (stepKey, opts = {}) => {
      window.dispatchEvent(new CustomEvent("studio:focus-clip-step", { detail: { step: stepKey, ...opts } }));
    }
  };
})();
