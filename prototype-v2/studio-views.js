(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const asArray = (v) => (Array.isArray(v) ? v : []);
  const safeObj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const clean = (v, fb = "") => (typeof v === "string" && v.trim() ? v.trim() : fb);

  const host = $("[data-wc-autopilot]");
  if (!host) return;

  const viewState = {
    view: "autopilot",
    projectId: "",
    snapshot: null,
    evgHandoffs: [],
    selectedMotivatorIndex: 0,
    selectedHookIndex: 0,
    selectedS0Index: 0,
    creativeSubtab: "matrix",
    hookFilter: "all",
    hookSearch: "",
    jsonTab: "mega",
    selectedWinnerIndex: 0,
    mutations: { hook: true, setting: true, format: true },
    liveStudioTab: "brand",
    liveStudioFullscreen: false,
    activeSkuCode: "",
    activeBrandName: "",
    skuList: [],
    lastBrandRefreshPid: "",
    captionPack: null,
    editedVideos: [],
    lastCaptionPid: "",
    pendingCloneIntent: null,
    cloneCtrl: null,
    cloneMountedProjectId: "",
    templateGalleryCtrl: null,
    templateGalleryProjectId: ""
  };

  function isSafeImageSrc(src) {
    return typeof src === "string" && (src.startsWith("data:image/") || src.startsWith("https://") || src.startsWith("/"));
  }

  const SVG_NS = "http://www.w3.org/2000/svg";

  function make(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = String(text);
    return el;
  }

  function makeSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
    return el;
  }

  function makeSvgLock() {
    const wrap = make("span", "sv-lock-icon");
    wrap.setAttribute("aria-hidden", "true");
    const svg = makeSvgEl("svg", { viewBox: "0 0 24 24" });
    svg.append(
      makeSvgEl("rect", { x: "5", y: "11", width: "14", height: "10", rx: "2" }),
      makeSvgEl("path", { d: "M8 11V7a4 4 0 0 1 8 0v4" })
    );
    wrap.append(svg);
    return wrap;
  }

  function makeSvgCheck() {
    const svg = makeSvgEl("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" });
    svg.append(makeSvgEl("path", { d: "M5 12.5 9.5 17 19 7" }));
    return svg;
  }

  function renderHighlightedJson(preEl, value) {
    if (!preEl) return;
    const raw = JSON.stringify(value === undefined ? {} : value, null, 2) || "{}";
    const frag = document.createDocumentFragment();
    const tokenRe = /(\s+)|("(?:\\.|[^"\\])*")|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b|([{}\[\]:,])|([^\s"{}\[\]:,]+)/g;
    let match;
    while ((match = tokenRe.exec(raw)) !== null) {
      const [full, ws, str, num, boolNull, punct] = match;
      if (ws) {
        frag.append(document.createTextNode(ws));
      } else if (str) {
        const isKey = /^\s*:/.test(raw.slice(tokenRe.lastIndex));
        const span = document.createElement("span");
        span.className = isKey ? "at-tok-key" : "at-tok-str";
        span.textContent = str;
        frag.append(span);
      } else if (num) {
        const span = document.createElement("span");
        span.className = "at-tok-num";
        span.textContent = num;
        frag.append(span);
      } else if (boolNull) {
        const span = document.createElement("span");
        span.className = "at-tok-bool";
        span.textContent = boolNull;
        frag.append(span);
      } else if (punct) {
        const span = document.createElement("span");
        span.className = "at-tok-punct";
        span.textContent = punct;
        frag.append(span);
      } else {
        frag.append(document.createTextNode(full));
      }
    }
    preEl.replaceChildren(frag);
  }

  function currentEvg() {
    return viewState.evgHandoffs[0] || null;
  }

  function extractContext() {
    const snap = viewState.snapshot || {};
    const project = safeObj(snap.project);
    const sources = asArray(snap.sources).filter((s) => ["product", "packaging"].includes(s.kind));
    const evg = safeObj(currentEvg()?.payload);
    const s1 = safeObj(evg["01_nguon_that"]);
    const s2 = safeObj(evg["02_motivator"]);
    const s3 = safeObj(evg["03_creative_hooks"]);
    const s4 = safeObj(evg["04_video_plan"]);

    const activeRunId = snap.activeRun?.id;
    const stages = asArray(snap.stages).filter((st) => !activeRunId || st.runId === activeRunId);
    const analyze = safeObj(stages.filter((s) => s.stage === "analyze").at(-1)?.output);
    const strategy = safeObj(stages.filter((s) => s.stage === "strategy").at(-1)?.output);
    const drafts = asArray(snap.drafts);
    const promptDraft = drafts.find((d) => ["prompt_pair", "clone"].includes(d.draftType) && d.validationStatus === "valid" && !d.stale && d.payload?.megaPrompt);

    const motivators = asArray(s2.motivators).length
      ? asArray(s2.motivators).map((m, idx) => ({
          id: m.id || `K${idx + 1}`,
          title: clean(m.driver, `Motivator ${idx + 1}`),
          summary: clean(m.benefit, "Chưa có lợi ích mô tả"),
          quote: clean(s2.key_message || m.anxiety_go, ""),
          target: clean(m.awareness, "Chưa phân loại"),
          useCase: clean(m.mechanism, "Chưa có use case"),
          alternative: clean(m.barrier, "Chưa có cách làm hiện tại"),
          evidence: asArray(s2.reason_to_believe).join(", ") || "Imported từ EVG (chưa có dữ liệu khách hàng đo thật)",
          counter: clean(s2.counter_message, "Cần kiểm chứng liệu người dùng có ưu tiên giải pháp này so với thói quen cũ."),
          provenance: "EVG Handoff · Giả thuyết cần test"
        }))
      : asArray(strategy.motivators).map((m, idx) => ({
          id: m.id || `M${idx + 1}`,
          title: clean(m.statement || m.title || m.motivator, `Motivator ${idx + 1}`),
          summary: clean(m.strengthRationale || m.whyStrong || m.rationale, "Từ stage strategy"),
          quote: clean(m.statement, ""),
          target: clean(analyze.targetHypotheses?.[0], "Chưa có target"),
          useCase: clean(analyze.useCases?.[0], "Chưa có use case"),
          alternative: clean(m.alternative || m.objection, "Chưa có dữ liệu"),
          evidence: asArray(m.evidenceRefs).length ? `${m.evidenceRefs.length} nguồn dẫn chứng` : "Chưa có nguồn khách hàng",
          counter: "Cần test thực tế để xác nhận motivator này đủ mạnh tạo quyết định mua.",
          provenance: "Strategy · Giả thuyết cần test"
        }));

    const hooks = asArray(s3.hooks).length
      ? asArray(s3.hooks).map((h, idx) => ({
          id: h.id || `H${String(idx + 1).padStart(2, "0")}`,
          concept: clean(h.concept, "K1"),
          awareness: clean(h.awareness, "Problem Aware"),
          angle: clean(h.verbal_style, idx % 3 === 0 ? "Nỗi đau quen thuộc" : idx % 3 === 1 ? "Demo thao tác" : "Góc nhìn bất ngờ"),
          text: clean(h.text, "Chưa có nội dung hook"),
          visualStyle: clean(h.visual_style, "Cận cảnh sản phẩm"),
          scoreAvg: h.score_avg ?? null,
          source: clean(h.source, "EVG Handoff")
        }))
      : asArray(strategy.hooks).map((h, idx) => ({
          id: h.id || `H${String(idx + 1).padStart(2, "0")}`,
          concept: clean(h.concept, "K1"),
          awareness: clean(h.awareness, "Problem Aware"),
          angle: idx % 3 === 0 ? "Nỗi đau quen thuộc" : idx % 3 === 1 ? "Demo thao tác" : "Góc nhìn bất ngờ",
          text: clean(h.hook || h.statement || h.title, "Chưa có nội dung hook"),
          visualStyle: clean(h.mechanism, "Từ stage strategy"),
          scoreAvg: null,
          source: "Strategy stage"
        }));

    return { snap, project, sources, evg, s1, s2, s3, s4, analyze, strategy, drafts, promptDraft, motivators, hooks };
  }

  function switchView(nextView) {
    const valid = ["autopilot", "insight", "creative", "remix", "export", "angles", "clone", "templates"];
    const target = valid.includes(nextView) ? nextView : "autopilot";
    const prevView = viewState.view;
    viewState.view = target;
    host.dataset.studioView = target;
    $$("[data-studio-view-btn]").forEach((btn) => {
      const active = btn.dataset.studioViewBtn === target;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-current", active ? "page" : "false");
    });
    const url = new URL(location.href);
    if (target === "autopilot") url.searchParams.delete("view");
    else url.searchParams.set("view", target);
    history.replaceState(null, "", url);
    renderActiveView();
    window.dispatchEvent(new CustomEvent("studio:view-changed", { detail: { view: target, prevView } }));
  }

  function renderInsightView(ctx) {
    const srcRoot = $("[data-sv-insight-sources]");
    const motRoot = $("[data-sv-motivator-cards]");
    const inspRoot = $("[data-sv-motivator-inspector]");
    if (!srcRoot || !motRoot || !inspRoot) return;

    // 1. Real sources
    srcRoot.replaceChildren();
    const productImg = ctx.sources.find((s) => s.kind === "product");
    const packImg = ctx.sources.find((s) => s.kind === "packaging");
    [
      { label: "Ảnh sản phẩm", item: productImg, count: ctx.sources.filter((s) => s.kind === "product").length },
      { label: "Bao bì", item: packImg, count: ctx.sources.filter((s) => s.kind === "packaging").length }
    ].forEach(({ label, item, count }) => {
      const tile = make("button", "sv-source-tile sv-source-tile-btn");
      tile.type = "button";
      tile.title = `Bấm để tải hoặc xem ${label}`;
      tile.addEventListener("click", () => {
        window.dispatchEvent(new CustomEvent("workflow:open-source-manager", { detail: { projectId: viewState.projectId } }));
      });
      const thumb = make("div", "sv-source-thumb");
      const src = item?.url || item?.previewUrl || item?.dataUrl;
      if (src && src.startsWith("data:image/")) {
        const img = new Image();
        img.src = src;
        img.alt = label;
        thumb.append(img);
      } else {
        thumb.append(make("span", "sv-pill", "Chưa tải ảnh thật"));
      }
      const cap = make("div", "sv-source-caption");
      const left = document.createElement("div");
      left.append(make("strong", "", label), make("small", "", `${count} ảnh đã lưu`));
      cap.append(left, make("span", "", "›"));
      tile.append(thumb, cap);
      srcRoot.append(tile);
    });
    const note = make("div", "sv-product-note");
    note.append(
      make("strong", "", ctx.s1.name || ctx.project.name || "Chưa chọn dự án"),
      make("span", "", ctx.s1.packaging ? `Bao bì: ${ctx.s1.packaging} · Giá: ${ctx.s1.price_text || "—"}` : (ctx.project.product || "Thêm nguồn thật hoặc import EVG để xem chi tiết sản phẩm."))
    );
    srcRoot.append(note);

    // 2. Motivators
    motRoot.replaceChildren();
    if (!ctx.motivators.length) {
      motRoot.append(make("p", "empty-state", "Chưa có motivator từ API hoặc EVG Handoff. Chạy pipeline hoặc mở Đấu nối EVG để nhập 3 motivator thật."));
      inspRoot.replaceChildren(make("p", "empty-state", "Chọn dự án có dữ liệu motivator để xem phân tích 'Vì sao đáng thử?'."));
      return;
    }

    if (viewState.selectedMotivatorIndex >= ctx.motivators.length) viewState.selectedMotivatorIndex = 0;
    ctx.motivators.forEach((mot, idx) => {
      const selected = idx === viewState.selectedMotivatorIndex;
      const card = make("button", `sv-motivator-card${selected ? " is-selected" : ""}`);
      card.type = "button";
      card.setAttribute("aria-pressed", String(selected));
      const head = make("div", "sv-mot-head");
      head.append(make("span", "sv-mot-num", String(idx + 1)));
      const titles = document.createElement("div");
      titles.append(make("strong", "", mot.title), make("small", "", mot.summary));
      head.append(titles);
      const right = document.createElement("div");
      right.style.display = "flex";
      right.style.alignItems = "center";
      right.style.gap = "8px";
      const radio = make("span", "sv-mot-radio");
      if (selected) radio.append(makeSvgCheck());
      right.append(make("span", "sv-pill is-amber", "Giả thuyết cần test"), radio);
      head.append(right);

      const meta = make("dl", "sv-mot-meta");
      [
        ["Tầng / Target", mot.target],
        ["Use-case", mot.useCase],
        ["Alternative", mot.alternative],
        ["Bằng chứng", mot.evidence]
      ].forEach(([dt, dd]) => {
        const row = document.createElement("div");
        row.append(make("dt", "", dt), make("dd", "", dd));
        meta.append(row);
      });

      card.append(head, meta);
      card.addEventListener("click", () => {
        viewState.selectedMotivatorIndex = idx;
        renderInsightView(ctx);
      });
      motRoot.append(card);
    });

    // 3. Inspector "Vì sao đáng thử?"
    const activeMot = ctx.motivators[viewState.selectedMotivatorIndex];
    inspRoot.replaceChildren();
    const rows = make("div", "sv-inspector-rows");
    [
      ["Tình huống & Motivator", activeMot.title],
      ["Cách đang làm / Rào cản", activeMot.alternative],
      ["Vai trò sản phẩm", activeMot.useCase],
      ["Nguồn dữ liệu", activeMot.evidence]
    ].forEach(([title, text]) => {
      const r = make("div", "sv-inspector-row");
      r.append(make("strong", "", title), make("p", "", text));
      rows.append(r);
    });

    const verifyRow = make("div", "sv-inspector-row");
    verifyRow.append(make("strong", "", "Cần kiểm chứng"));
    const ul = document.createElement("ul");
    [
      "Người dùng có thực sự gặp rào cản này trong bối cảnh sử dụng?",
      "Bằng chứng hiện có đủ thuyết phục so với giải pháp thay thế?",
      "Motivator này có tạo chuyển đổi thật khi test ads không?"
    ].forEach((q) => ul.append(make("li", "", q)));
    verifyRow.append(ul);
    rows.append(verifyRow);

    const counter = make("div", "sv-counter-box");
    counter.append(make("strong", "", `"${activeMot.counter}"`), make("span", "", "— Counter Message / Phản biện cần kiểm chứng."));

    const gapList = asArray(ctx.s2.gaps).filter((g) => g && (g.gap || g.our_evidence));
    let gapWrap = null;
    if (gapList.length) {
      gapWrap = make("div", "sv-gap-list");
      gapWrap.append(make("strong", "sv-gap-heading", `Dr.PONG Claim GAP & Counter Message (${gapList.length})`));
      gapList.slice(0, 4).forEach((item) => {
        const card = make("div", "sv-gap-item");
        const head = make("div", "sv-gap-item-head");
        head.append(make("b", "", clean(item.gap, "Claim đối thủ")));
        head.append(make("span", `sv-pill ${item.we_can_serve !== false ? "is-sage" : "is-amber"}`, item.we_can_serve !== false ? "Serve được" : "Phụ"));
        card.append(head);
        if (item.reality) card.append(make("p", "sv-gap-reality", `Thực tế 1★–3★: ${item.reality}`));
        if (item.our_evidence) card.append(make("p", "sv-gap-counter", `Counter: ${item.our_evidence}`));
        gapWrap.append(card);
      });
    }

    const actions = make("div", "sv-inspector-actions");
    const chooseBtn = make("button", "sv-btn-forest", "Viết kịch bản với Opus 5.5 →");
    chooseBtn.type = "button";
    chooseBtn.addEventListener("click", () => switchView("creative"));
    const srcBtn = make("button", "sv-btn-outline", "Xem nguồn");
    srcBtn.type = "button";
    srcBtn.addEventListener("click", () => window.dispatchEvent(new CustomEvent("workflow:open-source-manager", { detail: { projectId: viewState.projectId } })));
    actions.append(chooseBtn, srcBtn);

    if (gapWrap) inspRoot.append(rows, counter, gapWrap, actions);
    else inspRoot.append(rows, counter, actions);
  }

  function renderAutopilotV4Meta(ctx) {
    const skuEl = $("[data-v4-s0-sku]");
    const countEl = $("[data-v4-s0-count]");
    const evgEl = $("[data-v4-s0-evg]");
    const ahmcEl = $("[data-step1-ahmc-pill]");
    const hasEvg = Boolean(currentEvg());
    if (skuEl) skuEl.textContent = clean(ctx.s1.sku || ctx.project.product, "—");
    if (countEl) countEl.textContent = `${ctx.sources.length} tệp`;
    if (evgEl) evgEl.textContent = hasEvg ? "Đã nạp" : "Chưa nạp";
    if (ahmcEl) {
      const pack = viewState.snapshot?.ahmcPack;
      if (pack?.gate?.pass || pack?.gatePass) {
        const count = pack.gate?.stats?.variants || pack.pack?.variants?.length || 0;
        ahmcEl.textContent = `PASS · ${count} concepts`;
        ahmcEl.dataset.state = "pass";
      } else if (pack) {
        ahmcEl.textContent = "FAIL · Cần sửa pack";
        ahmcEl.dataset.state = "fail";
      } else {
        ahmcEl.textContent = "Bắt buộc khi chạy";
        ahmcEl.dataset.state = "pending";
      }
    }

    const strip = $("[data-v4-s0-strip]");
    if (!strip) return;
    strip.replaceChildren();

    const prodSrc = ctx.sources.find((s) => s.kind === "product") || ctx.sources[0] || null;
    const packSrc = ctx.sources.find((s) => s.kind === "packaging") || (ctx.sources.length > 1 ? ctx.sources[1] : null);
    const slots = [
      { label: "Ảnh chính S0", item: prodSrc, idx: 0 },
      { label: "Bao bì gốc", item: packSrc, idx: 1 }
    ];
    if (viewState.selectedS0Index > 1) viewState.selectedS0Index = 0;

    slots.forEach(({ label, item, idx }) => {
      const btn = make("button", `v4-s0-tile${viewState.selectedS0Index === idx ? " is-active" : ""}`);
      btn.type = "button";
      btn.setAttribute("aria-pressed", String(viewState.selectedS0Index === idx));
      const thumb = make("div", "v4-s0-thumb");
      const src = item?.url || item?.previewUrl || item?.dataUrl || "";
      if (isSafeImageSrc(src)) {
        const img = new Image();
        img.src = src;
        img.alt = label;
        thumb.append(img);
      } else {
        const svg = makeSvgEl("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" });
        svg.append(
          makeSvgEl("rect", { x: "3", y: "5", width: "18", height: "14", rx: "2" }),
          makeSvgEl("path", { d: "m7 15 3.5-3.5L14 15l2.5-2.5L20 16" })
        );
        thumb.append(svg);
      }
      btn.append(thumb, make("span", "v4-s0-label", label));
      btn.addEventListener("click", () => {
        viewState.selectedS0Index = idx;
        renderAutopilotV4Meta(ctx);
        const stage = $("[data-studio-preview-stage]");
        const stageSrc = item?.url || item?.previewUrl || item?.dataUrl || "";
        if (stage && isSafeImageSrc(stageSrc)) {
          stage.replaceChildren();
          const heroImg = new Image();
          heroImg.src = stageSrc;
          heroImg.alt = item?.filename || label;
          stage.append(heroImg);
        }
      });
      strip.append(btn);
    });

    const addTile = make("button", "v4-s0-tile is-add");
    addTile.type = "button";
    const addBox = make("div", "v4-s0-thumb");
    const plusSvg = makeSvgEl("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" });
    plusSvg.append(makeSvgEl("path", { d: "M12 5v14M5 12h14" }));
    addBox.append(plusSvg);
    addTile.append(addBox, make("span", "v4-s0-label", "+ Thêm ảnh S0"));
    addTile.addEventListener("click", () => {
      $("[data-auto-source-action]")?.click();
    });
    strip.append(addTile);
  }

  function classifyHookBucket(hk, idx) {
    const raw = `${hk.angle || ""} ${hk.type || ""}`.toLowerCase();
    if (/đau|pain|nỗi|fear|lỗi|ố/.test(raw)) return "pain";
    if (/demo|thao tác|công dụng|bằng chứng|proof/.test(raw)) return "demo";
    if (/bất ngờ|tò mò|phản biện|surprise|curio|góc/.test(raw)) return "surprise";
    return ["pain", "demo", "surprise"][idx % 3];
  }

  function renderCreativeView(ctx) {
    const flowRoot = $("[data-sv-creative-flow]");
    const matrixRoot = $("[data-sv-hook-matrix]");
    const jsonPre = $("[data-sv-json-pre]");
    const modelsRoot = $("[data-sv-prompt-models]");
    const countEl = $("[data-v4-hook-count]");
    const inspHookEl = $("[data-v4-inspector-hook]");
    if (!flowRoot || !matrixRoot || !jsonPre) return;

    const activeMot = ctx.motivators[viewState.selectedMotivatorIndex] || { id: "K1", title: "Chưa chọn motivator" };
    flowRoot.replaceChildren();
    [
      ["Motivator", activeMot.title],
      ["Concept", `${activeMot.id} · ${ctx.s1.sku || ctx.project.name || "Dự án"}`],
      ["Hooks hiện có", `${ctx.hooks.length} hooks (nguồn thật / imported)`],
      ["Video plans", `${asArray(ctx.s4.plans).length} kế hoạch 45–60s`]
    ].forEach(([k, v]) => {
      const node = make("div", "sv-flow-node");
      node.append(make("strong", "", k), make("small", "", v));
      flowRoot.append(node);
    });

    const query = viewState.hookSearch.trim().toLowerCase();
    const bucketFilter = viewState.hookFilter || "all";
    const indexedHooks = ctx.hooks.map((hk, idx) => ({
      hk,
      idx,
      bucket: classifyHookBucket(hk, idx)
    }));
    const filteredHooks = indexedHooks.filter(({ hk, bucket }) => {
      if (bucketFilter !== "all" && bucket !== bucketFilter) return false;
      if (!query) return true;
      const hay = `${hk.id} ${hk.text} ${hk.angle} ${hk.awareness} ${hk.visualStyle}`.toLowerCase();
      return hay.includes(query);
    });

    if (countEl) {
      countEl.textContent = ctx.hooks.length
        ? `${filteredHooks.length}/${ctx.hooks.length} kịch bản`
        : "0 kịch bản";
    }

    matrixRoot.replaceChildren();
    matrixRoot.classList.remove("is-gallery", "is-storyboard");
    const s0Thumbs = ctx.sources
      .filter((s) => Number(s.sourceSlot ?? s.slot ?? 0) !== 2 && isSafeImageSrc(s.dataUrl || s.url))
      .map((s) => ({ src: s.dataUrl || s.url, slot: s.sourceSlot ?? s.slot }));
    const fallbackImg = s0Thumbs[0]?.src
      || ctx.sources.find((s) => s.kind === "product")?.dataUrl
      || ctx.sources.find((s) => s.kind === "product")?.url
      || ctx.sources[0]?.dataUrl
      || ctx.sources[0]?.url
      || "";

    const makeHookCard = ({ hk, idx, bucket }) => {
      const selected = idx === viewState.selectedHookIndex;
      const card = make("button", `sv-hook-card${selected ? " is-selected" : ""}`);
      card.type = "button";
      const visual = make("div", "sv-hook-visual");
      const picked = s0Thumbs.length ? s0Thumbs[idx % s0Thumbs.length] : null;
      const cardImg = picked?.src || fallbackImg;
      if (isSafeImageSrc(cardImg)) {
        const img = new Image();
        img.src = cardImg;
        img.alt = "Ảnh nguồn sản phẩm thật";
        visual.append(img);
      } else {
        visual.append(make("span", "v4-hook-placeholder", "Ảnh nguồn S0"));
      }
      if (selected) {
        visual.append(make("span", "sv-hook-visual-tag is-selected", "SELECTED"));
      } else {
        visual.append(make("span", "sv-hook-visual-tag", picked?.slot ? `S0 #${picked.slot}` : (cardImg ? "S0" : "Chưa có S0")));
      }
      const bucketLabel = bucket === "pain" ? "Đau điểm" : bucket === "demo" ? "Demo thật" : "Bất ngờ";
      const chips = make("div", "sv-hook-chips");
      chips.append(
        make("span", "sv-pill", bucketLabel),
        make("span", "sv-pill is-sage", hk.awareness)
      );
      if (hk.scoreAvg != null) chips.append(make("span", "sv-pill", `${hk.scoreAvg}đ`));
      const foot = make("div", "v4-hook-foot");
      const footText = `${hk.id} · ${hk.source}`;
      const footSpan = make("span", "", footText);
      footSpan.title = footText;
      foot.append(make("i", "v4-status-dot"), footSpan);
      card.append(visual, make("div", "sv-hook-text", hk.text), chips, foot);
      card.addEventListener("click", () => {
        viewState.selectedHookIndex = idx;
        renderCreativeView(ctx);
      });
      return card;
    };

    if (!ctx.hooks.length) {
      matrixRoot.append(make("p", "empty-state", "Chưa có hooks từ pipeline hoặc EVG Handoff. Hãy chạy pilot hoặc nhập EVG JSON."));
    } else if (viewState.creativeSubtab === "storyboard") {
      matrixRoot.classList.add("is-storyboard");
      const plans = asArray(ctx.s4.plans);
      if (!plans.length) {
        matrixRoot.append(make("p", "empty-state", "Chưa có video plan 45–60s. Nhập EVG Handoff để xem timeline storyboard theo giây."));
      } else {
        plans.slice(0, 3).forEach((plan) => {
          const col = make("div", "sv-hook-col");
          const head = make("div", "sv-hook-col-head");
          head.append(make("strong", "", `${plan.asset_id} · ${plan.variant_id}`), make("small", "", `${plan.ratio || "9:16"} · ${plan.duration_s}s · chưa render`));
          col.append(head);
          asArray(plan.scenes).forEach((sc) => {
            const card = make("article", "sv-hook-card");
            const chips = make("div", "sv-hook-chips");
            chips.append(make("span", "sv-pill is-sage", `${sc.duration_s}s`), make("span", "sv-pill", sc.shot || "Shot"));
            card.append(
              chips,
              make("div", "sv-hook-text", `${sc.t_start}–${sc.t_end}s [${sc.role}]: ${sc.spoken || sc.on_screen || "—"}`)
            );
            col.append(card);
          });
          matrixRoot.append(col);
        });
      }
    } else if (!filteredHooks.length) {
      matrixRoot.append(make("p", "empty-state", "Không có kịch bản hook khớp bộ lọc hiện tại."));
    } else if (viewState.creativeSubtab === "gallery" || bucketFilter !== "all" || query) {
      matrixRoot.classList.add("is-gallery");
      filteredHooks.slice(0, 8).forEach((item) => matrixRoot.append(makeHookCard(item)));
      const addCard = make("button", "v4-hook-add-card");
      addCard.type = "button";
      addCard.dataset.evgOpen = "import";
      const plus = make("span", "v4-hook-add-icon");
      const svg = makeSvgEl("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" });
      svg.append(makeSvgEl("path", { d: "M12 5v14M5 12h14" }));
      plus.append(svg);
      addCard.append(plus, make("strong", "", "+ Thêm ý tưởng"), make("small", "", "Nạp thêm Hook từ EVG"));
      matrixRoot.append(addCard);
    } else {
      const groups = [
        { bucket: "pain", title: "Nỗi đau quen thuộc", sub: "Tạo điểm dừng 3s đầu", items: [] },
        { bucket: "demo", title: "Demo thao tác", sub: "Chứng minh theo nguồn thật", items: [] },
        { bucket: "surprise", title: "Góc nhìn bất ngờ", sub: "Phản biện / tò mò", items: [] }
      ];
      filteredHooks.slice(0, 9).forEach((item) => {
        const grp = groups.find((g) => g.bucket === item.bucket) || groups[0];
        grp.items.push(item);
      });

      groups.forEach((grp) => {
        const col = make("div", "sv-hook-col");
        const head = make("div", "sv-hook-col-head");
        head.append(make("strong", "", grp.title), make("small", "", grp.sub));
        col.append(head);
        grp.items.forEach((item) => col.append(makeHookCard(item)));
        matrixRoot.append(col);
      });
    }

    // Prompt Inspector Header + (Mega JSON | Negative JSON)
    if (viewState.selectedHookIndex >= ctx.hooks.length) viewState.selectedHookIndex = 0;
    const activeHook = ctx.hooks[viewState.selectedHookIndex] || null;
    if (inspHookEl) {
      inspHookEl.replaceChildren();
      const topRow = make("div", "v4-inspector-hook-top");
      topRow.append(make("strong", "", activeHook ? activeHook.text : "Chưa có kịch bản Hook"));
      const badges = make("div", "v4-inspector-badges");
      badges.append(
        make("span", "sv-pill", activeHook ? `Hook ${activeHook.id}` : "Trống"),
        make("span", "sv-pill is-sage", activeHook?.source || "Opus 5.5")
      );
      topRow.append(badges);
      inspHookEl.append(
        topRow,
        make("p", "", activeHook ? `${activeHook.awareness} · ${activeHook.visualStyle}` : "Chọn một Hook bên trái hoặc nhập EVG Handoff để xem Mega JSON & Negative JSON.")
      );
    }
    const matchedPlan = asArray(ctx.s4.plans).find((p) => p.hook_id === activeHook?.id) || asArray(ctx.s4.plans)[0] || null;
    let payloadToShow;
    if (viewState.jsonTab === "negative") {
      payloadToShow = ctx.promptDraft?.payload?.negativePrompt || matchedPlan?.negative || {
        status: "chua_co_negative_json_validate",
        note: "Mở Canvas nâng cao hoặc nhập EVG Handoff có negative JSON để hiển thị."
      };
    } else {
      payloadToShow = ctx.promptDraft?.payload?.megaPrompt || (matchedPlan ? {
        provenance: "evg_handoff_v1 · unverified_external",
        asset_id: matchedPlan.asset_id,
        variant_id: matchedPlan.variant_id,
        hook: activeHook,
        ratio: matchedPlan.ratio,
        duration_s: matchedPlan.duration_s,
        product_truth: matchedPlan.product_truth,
        scenes: matchedPlan.scenes
      } : {
        status: "chua_co_mega_json_validate",
        selectedHook: activeHook || null,
        note: "Chưa có cặp MEGA + Negative JSON đã qua backend validator."
      });
    }
    renderHighlightedJson(jsonPre, payloadToShow);

    if (modelsRoot) {
      const orModels = safeObj(ctx.snap.providerReadiness?.openrouter?.models);
      const kieReady = Boolean(ctx.snap.providerReadiness?.kie?.configured);
      const orReady = Boolean(ctx.snap.providerReadiness?.openrouter?.configured);
      modelsRoot.replaceChildren();
      [
        ["Strategy / Prompt (KIE.ai)", orModels.prompt || "anthropic/claude-opus-5.5", kieReady ? "KIE.ai đã cấu hình" : orReady ? "Dự phòng OpenRouter" : "Chưa kết nối"],
        ["Research", orModels.research || "google/gemini-3.8-flash", orReady ? "OpenRouter đã cấu hình" : "Chưa kết nối"]
      ].forEach(([name, id, st]) => {
        const card = make("div", "sv-model-card");
        card.append(make("strong", "", name), make("small", "", `${id} · ${st}`));
        modelsRoot.append(card);
      });
    }
  }

  function renderRemixView(ctx) {
    const tbody = $("[data-sv-winners-tbody]");
    const treeRoot = $("[data-sv-lineage-tree]");
    const drawerTitle = $("[data-sv-remix-title]");
    const locksRoot = $("[data-sv-remix-locks]");
    const refsRoot = $("[data-sv-remix-refs]");
    const batchRoot = $("[data-sv-remix-batch]");
    if (!tbody || !treeRoot || !locksRoot) return;

    const measurements = asArray(ctx.snap.measurements);
    const winners = asArray(ctx.snap.winners);
    const clones = asArray(ctx.snap.clones);
    const creatives = ctx.drafts.filter((d) => d.draftType === "creative");
    const plans = asArray(ctx.s4.plans);

    const rows = creatives.length
      ? creatives.map((d, i) => {
          const m = measurements.filter((x) => x.draftId === d.id);
          const ctr = m.find((x) => /ctr/i.test(x.metric));
          const cpa = m.find((x) => /cpa/i.test(x.metric));
          const spend = m.find((x) => /spend|chi/i.test(x.metric));
          const isWinner = winners.some((w) => w.draftId === d.id);
          return {
            id: `C${String(i + 1).padStart(2, "0")}`,
            title: d.title || d.id,
            status: isWinner ? "Ứng viên winner (có đo lường)" : m.length ? "Đang đo lường" : "Chưa đủ dữ liệu",
            statusKind: isWinner ? "is-sage" : m.length ? "is-amber" : "",
            ctr: ctr ? `${ctr.value}${ctr.unit}` : "—",
            cpa: cpa ? `${cpa.value} ${cpa.unit}` : "—",
            spend: spend ? `${spend.value} ${spend.unit}` : "—",
            note: m.length ? `${m.length} measurement đã ghi nhận` : "Chưa nhập số liệu đo thật"
          };
        })
      : plans.slice(0, 5).map((p, i) => ({
          id: p.asset_id || `P${String(i + 1).padStart(2, "0")}`,
          title: p.variant_id,
          status: "Kế hoạch EVG · chưa chạy ads",
          statusKind: "is-amber",
          ctr: "—",
          cpa: "—",
          spend: "—",
          note: `${p.ratio || "9:16"} · ${p.duration_s}s · chờ sản xuất & đo thật`
        }));

    tbody.replaceChildren();
    if (!rows.length) {
      const tr = document.createElement("tr");
      const td = make("td", "", "Chưa có creative hoặc video plan để theo dõi kết quả thử nghiệm.");
      td.colSpan = 7;
      tr.append(td);
      tbody.append(tr);
    } else {
      if (viewState.selectedWinnerIndex >= rows.length) viewState.selectedWinnerIndex = 0;
      rows.forEach((row, idx) => {
        const tr = document.createElement("tr");
        if (idx === viewState.selectedWinnerIndex) tr.className = "is-selected";
        tr.append(
          make("td", "", row.id),
          make("td", "", row.title),
          (() => { const td = document.createElement("td"); td.append(make("span", `sv-pill ${row.statusKind}`, row.status)); return td; })(),
          make("td", "", row.ctr),
          make("td", "", row.cpa),
          make("td", "", row.spend),
          make("td", "", row.note)
        );
        tr.addEventListener("click", () => {
          viewState.selectedWinnerIndex = idx;
          renderRemixView(ctx);
        });
        tbody.append(tr);
      });
    }

    const selectedRow = rows[viewState.selectedWinnerIndex] || { id: "—", title: "Chưa có creative gốc" };
    if (drawerTitle) drawerTitle.textContent = selectedRow.id !== "—" ? `Chi tiết nhánh · ${selectedRow.id}` : "Chi tiết nhánh & Remix";

    const remixPlan = plans[viewState.selectedWinnerIndex] || plans[0] || null;
    const fmtEl = $("[data-v4-remix-format]");
    const ratioEl = $("[data-v4-remix-ratio]");
    const durEl = $("[data-v4-remix-duration]");
    if (fmtEl) fmtEl.textContent = "Social Plan HTML";
    if (ratioEl) ratioEl.textContent = clean(remixPlan?.ratio, "9:16");
    if (durEl) durEl.textContent = remixPlan?.duration_s ? `${remixPlan.duration_s} giây` : "45–60 giây";

    // Visual Lineage Tree
    treeRoot.replaceChildren();
    const rootNode = make("div", "sv-tree-root");
    rootNode.append(
      make("strong", "", `Gốc: ${selectedRow.id} · ${selectedRow.title}`),
      make("div", "", ""),
      make("small", "", clones.length ? `${clones.length} clone có lineage đã lưu` : "Sơ đồ dự kiến — chỉ thành clone thật sau khi lưu")
    );
    const branches = make("div", "sv-tree-branches");
    const sampleHooks = ctx.hooks.slice(0, 3);
    ["Hook A", "Hook B", "Hook C"].forEach((label, idx) => {
      const b = make("div", "sv-tree-branch");
      b.append(
        make("strong", "", sampleHooks[idx]?.id || label),
        make("small", "", sampleHooks[idx]?.text ? sampleHooks[idx].text.slice(0, 44) : "Nhánh thử nghiệm dự kiến")
      );
      const leaves = make("div", "sv-tree-leaves");
      leaves.append(make("div", "sv-tree-leaf", `${label.slice(-1)}1 · 9:16`), make("div", "sv-tree-leaf", `${label.slice(-1)}2 · 1:1`));
      b.append(leaves);
      branches.append(b);
    });
    treeRoot.append(rootNode, branches);

    // Locks
    locksRoot.replaceChildren();
    [
      ["Sản phẩm", ctx.s1.name || ctx.project.product || "Chưa gắn sản phẩm"],
      ["Motivator", ctx.motivators[viewState.selectedMotivatorIndex]?.title || "Chưa chọn motivator"],
      ["Claim (nguồn thật)", ctx.s1.claims?.[0] ? `${ctx.s1.claims[0].claim} [${ctx.s1.claims[0].source || "thiếu source"}]` : "Chưa duyệt claim — cần kiểm chứng"]
    ].forEach(([label, val]) => {
      const r = make("div", "sv-lock-row");
      const left = document.createElement("div");
      left.append(make("strong", "", label), make("small", "", val));
      r.append(left, makeSvgLock());
      locksRoot.append(r);
    });

    // Visual refs (real product photos only)
    if (refsRoot) {
      refsRoot.replaceChildren();
      ctx.sources.slice(0, 2).forEach((s) => {
        if (s.dataUrl) {
          const img = new Image();
          img.src = s.dataUrl;
          img.alt = s.kind;
          img.style.width = "100%";
          img.style.height = "78px";
          img.style.objectFit = "contain";
          img.style.borderRadius = "8px";
          img.style.border = "1px solid var(--at-hairline, #e3e2da)";
          img.style.background = "var(--at-bg-well, #F7F6F1)";
          refsRoot.append(img);
        }
      });
      if (!refsRoot.children.length) refsRoot.append(make("p", "empty-state", "Chưa có ảnh nguồn S0."));
    }

    // Batch preview chips
    if (batchRoot) {
      const enabledCount = Object.values(viewState.mutations).filter(Boolean).length;
      const hookMult = viewState.mutations.hook ? 3 : 1;
      const formatMult = viewState.mutations.format ? 2 : 1;
      const totalPlanned = enabledCount ? hookMult * formatMult : 0;
      batchRoot.replaceChildren();
      for (let i = 0; i < Math.min(6, totalPlanned); i += 1) {
        const letter = ["A", "B", "C"][Math.floor(i / 2)] || "A";
        const ratio = i % 2 === 0 ? "9:16" : "1:1";
        batchRoot.append(make("div", "sv-batch-chip", `${letter}${(i % 2) + 1} · ${ratio}`));
      }
      const label = $("[data-sv-batch-count]");
      if (label) label.textContent = `${totalPlanned} biến thể dự kiến (chưa chạy generation)`;
    }

    window.dispatchEvent(new CustomEvent("studio:lineage-data", {
      detail: {
        projectName: ctx.s1.name || ctx.project.name || "Dự án",
        selectedIndex: viewState.selectedWinnerIndex,
        rows,
        motivators: ctx.motivators.slice(0, 3),
        hooks: ctx.hooks.slice(0, 3),
        mutations: { ...viewState.mutations }
      }
    }));
  }

  function syncStudioUrlParams(tab, skuCode) {
    try {
      const url = new URL(location.href);
      if (tab && ["brand", "social", "concept"].includes(tab)) {
        url.searchParams.set("studioTab", tab);
      } else {
        url.searchParams.delete("studioTab");
      }
      if (skuCode && skuCode !== "all") {
        url.searchParams.set("sku", skuCode);
      } else {
        url.searchParams.delete("sku");
      }
      history.replaceState(null, "", url);
    } catch {
      // Ignore URL update errors in restricted environments
    }
  }

  function renderSkuDrillBar() {
    const drillBar = $("[data-sv-sku-drill-bar]");
    if (!drillBar) return;
    const tab = ["brand", "social", "concept"].includes(viewState.liveStudioTab) ? viewState.liveStudioTab : "brand";
    if (tab === "brand") {
      drillBar.hidden = true;
      drillBar.replaceChildren();
      return;
    }

    const spData = globalThis.CreativeDeliverables
      ? globalThis.CreativeDeliverables.buildSocialPlanData(viewState.snapshot || {}, currentEvg())
      : null;
    const fallbackBrand = clean(viewState.activeBrandName || spData?.brandMeta?.brand || viewState.snapshot?.project?.name, "Brand đang chọn");
    const fallbackSku = clean(spData?.brandMeta?.sku || viewState.snapshot?.project?.product, "");
    const activeSku = clean(viewState.activeSkuCode || fallbackSku, "");

    const skuOptions = [];
    const seen = new Set();
    asArray(viewState.skuList).forEach((s) => {
      const code = clean(s?.skuCode || s?.sku || "");
      if (code && !seen.has(code)) {
        seen.add(code);
        skuOptions.push({ skuCode: code, skuName: clean(s?.skuName || s?.name, code) });
      }
    });
    if (fallbackSku && !seen.has(fallbackSku)) {
      seen.add(fallbackSku);
      skuOptions.unshift({ skuCode: fallbackSku, skuName: clean(spData?.brandMeta?.product, fallbackSku) });
    }
    if (activeSku && !seen.has(activeSku)) {
      seen.add(activeSku);
      skuOptions.push({ skuCode: activeSku, skuName: activeSku });
    }

    drillBar.hidden = false;
    drillBar.replaceChildren();

    const left = make("div", "sv-drill-left");
    const backBtn = make("button", "sv-btn-outline sv-drill-btn", "← 01 Brand Performance");
    backBtn.type = "button";
    backBtn.addEventListener("click", () => {
      viewState.liveStudioTab = "brand";
      syncLiveStudioModeUi();
      syncStudioUrlParams("brand", viewState.activeSkuCode);
    });

    const ctxBadge = make("div", "sv-drill-context");
    ctxBadge.append(
      make("span", "sv-drill-brand", fallbackBrand),
      make("span", "sv-drill-arrow", "→"),
      make("strong", "sv-drill-sku", activeSku ? `SKU: ${activeSku}` : "Tất cả SKU"),
      make("span", "sv-pill is-sage", tab === "social" ? "02 Social Plan" : "03 Concept Demo")
    );
    left.append(backBtn, ctxBadge);

    const right = make("div", "sv-drill-right");
    if (skuOptions.length) {
      const sel = document.createElement("select");
      sel.className = "sv-drill-select";
      sel.setAttribute("aria-label", "Chuyển nhanh SKU");
      skuOptions.forEach((opt) => {
        const o = new Option(`${opt.skuCode} · ${opt.skuName}`, opt.skuCode);
        if (opt.skuCode === activeSku) o.selected = true;
        sel.add(o);
      });
      sel.addEventListener("change", () => {
        viewState.activeSkuCode = sel.value;
        syncStudioUrlParams(viewState.liveStudioTab, viewState.activeSkuCode);
        renderSkuDrillBar();
        if (viewState.view === "export") renderExportView(extractContext());
      });
      right.append(sel);
    }

    const siblingTab = tab === "social" ? "concept" : "social";
    const switchBtn = make(
      "button",
      "sv-btn-forest sv-drill-btn",
      tab === "social" ? "02 Social Plan ↔ 03 Concept Demo →" : "← 03 Concept Demo ↔ 02 Social Plan"
    );
    switchBtn.type = "button";
    switchBtn.addEventListener("click", () => {
      viewState.liveStudioTab = siblingTab;
      syncLiveStudioModeUi();
      syncStudioUrlParams(siblingTab, viewState.activeSkuCode);
    });
    right.append(switchBtn);

    drillBar.append(left, right);
  }

  function syncLiveStudioModeUi() {
    const cdMount = $("[data-sv-live-concept-mount]");
    const spMount = $("[data-sv-live-social-mount]");
    const bpMount = $("[data-sv-live-brand-mount]");
    const shell = $("[data-sv-live-studio-shell]");
    const fsHead = $("[data-sv-fullscreen-head]");
    const fsBtn = $("[data-sv-live-studio-fullscreen]");
    const tab = ["brand", "social", "concept"].includes(viewState.liveStudioTab) ? viewState.liveStudioTab : "brand";

    $$("[data-sv-live-studio-tab]").forEach((btn) => {
      const active = btn.dataset.svLiveStudioTab === tab;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    if (bpMount) bpMount.hidden = tab !== "brand";
    if (spMount) spMount.hidden = tab !== "social";
    if (cdMount) cdMount.hidden = tab !== "concept";
    if (tab === "brand" && viewState.view === "export" && window.BrandPerformanceUI) {
      const pid = viewState.snapshot?.project?.id || viewState.projectId || new URLSearchParams(location.search).get("projectId") || "";
      if (pid && (viewState.lastBrandRefreshPid !== pid || !bpMount?.children.length)) {
        viewState.lastBrandRefreshPid = pid;
        window.BrandPerformanceUI.refresh(pid);
      }
    }
    renderSkuDrillBar();
    if (shell) shell.classList.toggle("is-fullscreen", viewState.liveStudioFullscreen);
    if (fsHead) fsHead.hidden = !viewState.liveStudioFullscreen;
    if (fsBtn) {
      fsBtn.setAttribute("aria-pressed", String(viewState.liveStudioFullscreen));
      fsBtn.textContent = viewState.liveStudioFullscreen ? "✕ Thu gọn toàn màn hình" : "⛶ Mở toàn màn hình";
    }
  }

  async function refreshCaptionPack(pid, force) {
    const cleanPid = clean(pid);
    if (!cleanPid) return;
    if (!force && viewState.lastCaptionPid === cleanPid) return;
    viewState.lastCaptionPid = cleanPid;
    try {
      const capPromise = (window.CaptionStudioUI && typeof window.CaptionStudioUI.fetchCaptions === "function")
        ? window.CaptionStudioUI.fetchCaptions(cleanPid, Boolean(force))
        : fetch(`/api/captions?projectId=${encodeURIComponent(cleanPid)}`).then((r) => r.json());
      const vidPromise = fetch(`/api/edited-videos?projectId=${encodeURIComponent(cleanPid)}`).then((r) => r.json()).catch(() => ({}));
      const [capData, vidData] = await Promise.all([capPromise, vidPromise]);
      if (viewState.projectId !== cleanPid) return;
      if (capData && capData.ok !== false) viewState.captionPack = capData;
      if (vidData && Array.isArray(vidData.videos)) viewState.editedVideos = vidData.videos;
      if (viewState.view === "export") {
        renderExportView(extractContext());
      }
    } catch (_) {}
  }

  function renderExportView(ctx) {
    const spGates = $("[data-sv-sp-gates]");
    const cdGates = $("[data-sv-cd-gates]");
    const cdMount = $("[data-sv-live-concept-mount]");
    const spMount = $("[data-sv-live-social-mount]");
    if (!spGates || !cdGates || !globalThis.CreativeDeliverables) return;

    globalThis.CreativeDeliverables.ensureStudioStyles();

    if (viewState.projectId && viewState.lastCaptionPid !== viewState.projectId) {
      refreshCaptionPack(viewState.projectId, false);
    }

    const liveCaptions = viewState.captionPack?.captions || [];
    const liveEditedVideos = viewState.editedVideos || [];
    const spData = globalThis.CreativeDeliverables.buildSocialPlanData(ctx.snap, currentEvg(), {
      captions: liveCaptions,
      editedVideos: liveEditedVideos
    });
    const cdData = globalThis.CreativeDeliverables.buildConceptDetailData(ctx.snap, currentEvg());

    if (!viewState.activeBrandName && spData.brandMeta?.brand) {
      viewState.activeBrandName = spData.brandMeta.brand;
    }
    if (!viewState.activeSkuCode && spData.brandMeta?.sku) {
      viewState.activeSkuCode = spData.brandMeta.sku;
    }

    spGates.replaceChildren(
      make("span", `sv-pill ${spData.skuAllocation.length ? "is-sage" : "is-amber"}`, `SKU: ${spData.brandMeta.sku}`),
      make("span", `sv-pill ${spData.channels.length ? "is-sage" : "is-amber"}`, `${spData.channels.length} kênh`),
      make("span", `sv-pill ${spData.calendar.length ? "is-sage" : "is-amber"}`, `${spData.calendar.length} lịch bài / plans`),
      make("span", `sv-pill ${liveCaptions.length ? "is-sage" : "is-info"}`, liveCaptions.length ? `6 Views · ${liveCaptions.length} Caption` : "6 Views · Offline")
    );

    cdGates.replaceChildren(
      make("span", `sv-pill ${cdData.s0Refs.length ? "is-sage" : "is-amber"}`, `Ảnh S0: ${cdData.s0Refs.length}`),
      make("span", `sv-pill ${cdData.concepts.length ? "is-sage" : "is-amber"}`, `${cdData.concepts.length} concepts`),
      make("span", `sv-pill ${cdData.generatedAssets.length ? "is-sage" : "is-info"}`, cdData.generatedAssets.length ? `${cdData.generatedAssets.length} Creative AI` : "Chưa render AI"),
      make("span", `sv-pill ${ctx.promptDraft ? "is-sage" : "is-amber"}`, ctx.promptDraft ? "Prompt JSON đã validate" : "Dùng EVG / Planning JSON")
    );

    if (cdMount) {
      globalThis.CreativeDeliverables.mountConceptStudio(cdMount, cdData, { standalone: false, activeSkuCode: viewState.activeSkuCode });
    }
    if (spMount) {
      if (typeof spMount._spCancelAnim === "function") spMount._spCancelAnim();
      globalThis.CreativeDeliverables.mountSocialPlanStudio(spMount, spData, {
        standalone: false,
        activeSkuCode: viewState.activeSkuCode,
        projectId: viewState.projectId,
        captions: liveCaptions,
        editedVideos: liveEditedVideos,
        projectMedia: { sourceImages: ctx.sources || [] }
      });
    }
    syncLiveStudioModeUi();
  }

  function renderStandaloneCloneView(ctx) {
    const mountEl = $("[data-standalone-clone-root]");
    if (!mountEl) return;
    const pid = clean(ctx?.project?.id || viewState.projectId);
    const cloneApi = window.VideoCloneCanvas || window.CHLVideoCloneCanvas;
    if (!cloneApi || typeof cloneApi.mount !== "function" || !pid) {
      mountEl.replaceChildren(make("p", "empty-state", "Chọn hoặc mở một dự án để khởi chạy Studio Clone Video 1-1."));
      return;
    }
    const productSource = (ctx?.sources || []).find((s) => s.kind === "product") || (ctx?.sources || [])[0];
    const productName = clean(ctx?.s1?.name || ctx?.project?.name, "Active Project");
    const productThumbUrl = productSource?.dataUrl || productSource?.previewUrl || productSource?.url || "";
    const intent = viewState.pendingCloneIntent || null;
    if (!viewState.cloneCtrl || viewState.cloneMountedProjectId !== pid || !mountEl.children.length) {
      if (viewState.cloneCtrl && typeof viewState.cloneCtrl.destroy === "function") {
        viewState.cloneCtrl.destroy();
      }
      viewState.cloneMountedProjectId = pid;
      viewState.cloneCtrl = cloneApi.mount(mountEl, {
        projectId: pid,
        projectName: productName,
        productThumbUrl,
        sourceCount: (ctx?.sources || []).length,
        pendingCloneIntent: intent
      });
      viewState.pendingCloneIntent = null;
    } else if (intent) {
      if (typeof viewState.cloneCtrl.applyIntent === "function") {
        viewState.cloneCtrl.applyIntent(intent);
      } else if (typeof viewState.cloneCtrl.refresh === "function") {
        viewState.cloneCtrl.refresh();
      }
      viewState.pendingCloneIntent = null;
    }
  }

  window.addEventListener("studio:open-evg-review", () => {
    const openBtn = $('[data-evg-open="review"]') || $('[data-evg-open]');
    if (openBtn) openBtn.click();
    const reviewTab = $('[data-evg-tab="review"]');
    if (reviewTab) reviewTab.click();
  });

  const execBridgeState = {
    mcpAgents: [],
    mcpOnlineCount: 0,
    cloudProviders: [],
    mediaExecutionEnabled: false,
    preferredMode: "auto"
  };

  function resolveExecMode() {
    if (execBridgeState.preferredMode === "cloud" || execBridgeState.preferredMode === "mcp") {
      return execBridgeState.preferredMode;
    }
    return execBridgeState.mcpOnlineCount > 0 ? "mcp" : "cloud";
  }

  function renderExecModePill() {
    const pill = $("[data-exec-mode-pill]");
    if (!pill) return;
    const mode = resolveExecMode();
    const online = execBridgeState.mcpOnlineCount;
    const cloudList = execBridgeState.cloudProviders.map((p) => ({ apimart: "APIMart", kie: "KIE", fal: "fal", openrouter: "OR", replicate: "Rep" }[p] || p));
    pill.dataset.mode = mode;
    const span = pill.querySelector("span");
    if (span) {
      if (mode === "mcp" && online > 0) {
        span.textContent = `⚡ MCP Laptop (${online})`;
      } else {
        span.textContent = cloudList.length ? `☁️ Cloud · ${cloudList.slice(0, 2).join("+")}` : "☁️ Cloud (iPad/Web)";
      }
    }
    pill.title = online > 0
      ? `MCP Laptop đang Online (${online} agent). Bấm để đổi giữa MCP Laptop và Cloud Provider (iPad/Mobile).`
      : `Không có MCP Laptop — tự động dùng Cloud Provider đã lưu key trên web (${cloudList.join(", ") || "cần cấu hình"}). Bấm để xem/đổi.`;
  }

  async function refreshExecCapabilities() {
    const pid = viewState.projectId || $("[data-wc-project]")?.value || "";
    try {
      const [bridgeRes, cloudRes] = await Promise.all([
        fetch(`/api/integrations/agent-bridge/status${pid ? `?projectId=${encodeURIComponent(pid)}&limit=5` : "?limit=5"}`, { credentials: "same-origin", headers: { Accept: "application/json" } }).then((r) => r.ok ? r.json() : null).catch(() => null),
        fetch("/api/media/cloud-providers", { credentials: "same-origin", headers: { Accept: "application/json" } }).then((r) => r.ok ? r.json() : null).catch(() => null)
      ]);
      if (bridgeRes?.ok && Array.isArray(bridgeRes.agents)) {
        execBridgeState.mcpAgents = bridgeRes.agents;
        execBridgeState.mcpOnlineCount = bridgeRes.agents.filter((a) => a.online).length;
      }
      if (cloudRes?.ok) {
        execBridgeState.cloudProviders = asArray(cloudRes.configuredProviders);
        execBridgeState.mediaExecutionEnabled = Boolean(cloudRes.mediaExecutionEnabled);
      }
    } catch {
      // Keep safe defaults
    }
    renderExecModePill();
  }

  function ensureDualExecModal() {
    let backdrop = $("[data-dual-exec-backdrop]");
    if (backdrop) return backdrop;
    backdrop = make("div", "nl-dual-backdrop");
    backdrop.dataset.dualExecBackdrop = "1";
    backdrop.hidden = true;

    const modal = make("section", "nl-dual-sheet");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "nl-dual-title");
    modal.dataset.dualExecSheet = "1";

    backdrop.append(modal);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) backdrop.hidden = true;
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !backdrop.hidden) backdrop.hidden = true;
    });
    document.body.append(backdrop);
    return backdrop;
  }

  async function openConceptExecutionSheet(concept, meta = {}) {
    const backdrop = ensureDualExecModal();
    const sheet = $("[data-dual-exec-sheet]", backdrop);
    const projectId = viewState.projectId || $("[data-wc-project]")?.value || "";

    sheet.replaceChildren(
      make("div", "nl-dual-loading", "Đang kiểm tra trạng thái MCP Laptop & Cloud Provider đã lưu…")
    );
    backdrop.hidden = false;

    await refreshExecCapabilities();

    let budget = null;
    if (projectId) {
      try {
        const bRes = await fetch(`/api/media/budget?projectId=${encodeURIComponent(projectId)}`, { credentials: "same-origin", headers: { Accept: "application/json" } });
        if (bRes.ok) budget = (await bRes.json())?.budget || null;
      } catch {}
    }

    const stateLocal = {
      mode: resolveExecMode(),
      mediaType: meta.initialMediaType === "video" ? "video" : "image",
      videoStage: meta.initialStage === "2k" ? "2k" : "720p",
      duration: Number(meta.initialDuration) || 15,
      pricing: null,
      selectedProvider: meta.overrideProvider || (execBridgeState.cloudProviders.includes("apimart") ? "apimart" : (execBridgeState.cloudProviders[0] || "apimart")),
      selectedModelId: meta.overrideModelId || "",
      goldenPromptId: meta.goldenPromptId || "",
      promptDraft: typeof meta.overridePrompt === "string" ? meta.overridePrompt : "",
      mcpAgentId: "antigravity",
      busy: false,
      savingGolden: false,
      goldenSavedId: "",
      statusMsg: "",
      statusKind: "",
      resultJobId: "",
      resultAssetUrl: "",
      resultMediaType: ""
    };

    const refSlots = Array.isArray(meta.overrideRefSlots) && meta.overrideRefSlots.length
      ? meta.overrideRefSlots
      : (asArray(concept?.megaPromptJson?.reference_slots).length
        ? asArray(concept.megaPromptJson.reference_slots)
        : [8, 9, 10]);

    function pickPreferredModel(models) {
      if (stateLocal.mediaType === "image") {
        return models.find((m) => execBridgeState.cloudProviders.includes(m.provider) && m.provider === "apimart" && /gpt-image-2\.5-flare$/i.test(m.modelId))
          || models.find((m) => execBridgeState.cloudProviders.includes(m.provider) && /gpt-image-2\.5-flare/i.test(m.modelId))
          || models.find((m) => execBridgeState.cloudProviders.includes(m.provider))
          || models[0];
      }
      if (stateLocal.videoStage === "2k") {
        return models.find((m) => execBridgeState.cloudProviders.includes(m.provider) && m.provider === "kie" && m.modelId === "minimax-h3/reference-to-video")
          || models.find((m) => execBridgeState.cloudProviders.includes(m.provider) && m.modelId === "MiniMax-H3")
          || models.find((m) => execBridgeState.cloudProviders.includes(m.provider) && /seedance-2\.5$|happywan-prime/i.test(m.modelId))
          || models.find((m) => execBridgeState.cloudProviders.includes(m.provider))
          || models[0];
      }
      return models.find((m) => execBridgeState.cloudProviders.includes(m.provider) && m.provider === "apimart" && /omni-1\.2-flash/i.test(m.modelId))
        || models.find((m) => execBridgeState.cloudProviders.includes(m.provider) && /omni-1\.2-flash|omni-flash-1-2/i.test(m.modelId))
        || models.find((m) => execBridgeState.cloudProviders.includes(m.provider))
        || models[0];
    }

    function resolvedResolution() {
      if (stateLocal.mediaType === "image") return "1k";
      if (stateLocal.videoStage === "720p") return "720p";
      if (/minimax-h3/i.test(stateLocal.selectedModelId)) return "2K";
      if (/happywan-prime/i.test(stateLocal.selectedModelId)) return "1080P";
      return "1080p";
    }

    async function loadSheetPricing(keepOverride = false) {
      try {
        const r = await fetch(`/api/media/pricing?mediaType=${encodeURIComponent(stateLocal.mediaType)}&duration=${stateLocal.duration}`, { credentials: "same-origin", headers: { Accept: "application/json" } });
        if (r.ok) {
          stateLocal.pricing = await r.json();
          const models = asArray(stateLocal.pricing?.models);
          if (keepOverride && stateLocal.selectedModelId && models.some((m) => m.provider === stateLocal.selectedProvider && m.modelId === stateLocal.selectedModelId)) {
            return;
          }
          const preferred = pickPreferredModel(models);
          if (preferred) {
            stateLocal.selectedProvider = preferred.provider;
            stateLocal.selectedModelId = preferred.modelId;
          }
        }
      } catch {}
    }

    await loadSheetPricing(Boolean(meta.overrideModelId));

    function currentModelRow() {
      return asArray(stateLocal.pricing?.models).find(
        (m) => m.provider === stateLocal.selectedProvider && m.modelId === stateLocal.selectedModelId
      ) || asArray(stateLocal.pricing?.models)[0] || null;
    }

    function renderSheet() {
      sheet.replaceChildren();
      const head = make("div", "nl-dual-head");
      const titleBox = make("div");
      titleBox.append(
        make("span", "nl-dual-eyebrow", concept ? `${concept.id} · ${concept.awarenessStage || ""}` : "Chế độ chạy hệ thống"),
        Object.assign(make("h2", "", concept ? (concept.name || `Tạo creative ${concept.id}`) : "Chế độ MCP Laptop vs Cloud Provider (iPad)"), { id: "nl-dual-title" })
      );
      const closeBtn = make("button", "nl-dual-close", "×");
      closeBtn.type = "button";
      closeBtn.setAttribute("aria-label", "Đóng");
      closeBtn.addEventListener("click", () => { backdrop.hidden = true; });
      head.append(titleBox, closeBtn);

      const modeRow = make("div", "nl-dual-mode-switch");
      const btnCloud = make("button", `nl-dual-mode-btn${stateLocal.mode === "cloud" ? " is-active" : ""}`);
      btnCloud.type = "button";
      btnCloud.dataset.dualModePick = "cloud";
      btnCloud.append(
        make("strong", "", "☁️ Cloud Provider trực tiếp"),
        make("small", "", execBridgeState.cloudProviders.length ? `iPad / Mobile · Dùng key ${execBridgeState.cloudProviders.join(", ").toUpperCase()} đã lưu` : "Chưa có key provider trong Vault")
      );
      btnCloud.addEventListener("click", () => {
        stateLocal.mode = "cloud";
        execBridgeState.preferredMode = "cloud";
        renderExecModePill();
        renderSheet();
      });

      const btnMcp = make("button", `nl-dual-mode-btn${stateLocal.mode === "mcp" ? " is-active" : ""}`);
      btnMcp.type = "button";
      btnMcp.dataset.dualModePick = "mcp";
      btnMcp.append(
        make("strong", "", "⚡ MCP Laptop (Anti · Codex · Claude)"),
        make("small", "", execBridgeState.mcpOnlineCount > 0 ? `Đang Online (${execBridgeState.mcpOnlineCount} agent)` : "Đang Offline · Bật laptop hoặc dùng Cloud")
      );
      btnMcp.addEventListener("click", () => {
        stateLocal.mode = "mcp";
        execBridgeState.preferredMode = "mcp";
        renderExecModePill();
        renderSheet();
      });
      modeRow.append(btnCloud, btnMcp);

      const body = make("div", "nl-dual-body");

      if (!concept) {
        const info = make("div", "nl-dual-info-box");
        info.append(
          make("p", "", execBridgeState.mcpOnlineCount > 0
            ? `Laptop MCP hiện đang Online (${execBridgeState.mcpOnlineCount} agent). Khi bạn rời laptop và mở web trên iPad/Điện thoại, chỉ cần chuyển sang "Cloud Provider trực tiếp" để tạo ảnh/video bằng key APIMart / KIE.ai đã lưu sẵn.`
            : `Không phát hiện MCP Laptop Online (đang dùng iPad/Điện thoại hoặc đã đóng laptop). Hệ thống đã tự động chuyển sang "Cloud Provider trực tiếp" dùng key đã lưu trên server: ${execBridgeState.cloudProviders.join(", ").toUpperCase() || "chưa cấu hình"}.`
          )
        );
        const actions = make("div", "nl-dual-actions");
        const goConcepts = make("button", "nl-dual-primary", "Mở 12 Concept Studio để tạo ngay →");
        goConcepts.type = "button";
        goConcepts.addEventListener("click", () => {
          backdrop.hidden = true;
          $('[data-studio-view-btn="export"]')?.click();
        });
        const openKeys = make("button", "nl-dual-secondary", "Quản lý API Key Vault");
        openKeys.type = "button";
        openKeys.addEventListener("click", () => {
          backdrop.hidden = true;
          $("[data-wc-provider-open-top]")?.click();
        });
        actions.append(goConcepts, openKeys);
        body.append(info, actions);
        sheet.append(head, modeRow, body);
        return;
      }

      if (stateLocal.mode === "cloud") {
        const metaStrip = make("div", "nl-dual-meta-strip");
        const budgetText = budget ? `Ngân sách còn: $${Number(budget.remainingUsd || 0).toFixed(3)} / $${Number(budget.totalUsd || 2).toFixed(2)}` : "Ngân sách: kiểm tra trên server";
        metaStrip.append(
          make("span", "nl-dual-chip", `🔑 Provider sẵn: ${execBridgeState.cloudProviders.length ? execBridgeState.cloudProviders.join(" · ").toUpperCase() : "Chưa có key"}`),
          make("span", "nl-dual-chip", `💰 ${budgetText}`),
          make("span", "nl-dual-chip", `📷 S0 lock: [${refSlots.join(", ")}]`)
        );

        const typeRow = make("div", "nl-dual-type-row");
        [
          ["image", "🖼️ Ảnh Keyframe · GPT Image 2.5 (~$0.034)"],
          ["video", "🎬 Video 2 Giai Đoạn (720p Test → 2K)"]
        ].forEach(([val, lbl]) => {
          const b = make("button", `nl-dual-pill${stateLocal.mediaType === val ? " is-active" : ""}`, lbl);
          b.type = "button";
          b.addEventListener("click", async () => {
            if (stateLocal.mediaType === val) return;
            stateLocal.mediaType = val;
            await loadSheetPricing(false);
            renderSheet();
          });
          typeRow.append(b);
        });

        body.append(metaStrip, typeRow);

        if (stateLocal.goldenPromptId) {
          body.append(make("div", "nl-dual-ok", `⭐ Đang dùng lại Mega JSON + Negative JSON đạt chuẩn (${stateLocal.goldenPromptId}) để chạy trên model cao cấp / 2K.`));
        }

        if (stateLocal.mediaType === "video") {
          const stageRow = make("div", "nl-dual-type-row");
          [
            ["720p", "🧪 GĐ 1: Test Draft 720p (Omni Flash 1.2 · ~$0.02/s)"],
            ["2k", "🚀 GĐ 2: Xuất 2K / Cao cấp (MiniMax H3 2K · Seedance · HappyWan)"]
          ].forEach(([stg, lbl]) => {
            const b = make("button", `nl-dual-pill${stateLocal.videoStage === stg ? " is-active" : ""}`, lbl);
            b.type = "button";
            b.dataset.dualVideoStage = stg;
            b.addEventListener("click", async () => {
              if (stateLocal.videoStage === stg) return;
              stateLocal.videoStage = stg;
              await loadSheetPricing(false);
              renderSheet();
            });
            stageRow.append(b);
          });
          body.append(stageRow);

          const stageNote = make(
            "p",
            "nl-dual-stage-note",
            stateLocal.videoStage === "720p"
              ? `Quy chuẩn test 720p (Omni Flash 1.2 · đo thật ~$0.84/15s · hoặc KIE MiniMax H3 768P ~$0.60/15s có stereo).${stateLocal.duration > 15 ? ` Lưu ý: gói ${stateLocal.duration}s gồm ${stateLocal.duration / 15} clip × 15s — mỗi lần xác nhận sẽ tạo 1 clip 15s và tự lưu vào Kho Media Assets (Social Plan HTML → Brand Performance).` : " Video tạo xong sẽ tự lưu vào Kho Media Assets (Social Plan HTML → Brand Performance)."}`
              : `Chế độ xuất bản 2K / Cao cấp (${resolvedResolution()}): Tái sử dụng Mega Prompt JSON & Negative Prompt JSON đã kiểm duyệt lên MiniMax H3 2K (KIE ~$0.065/s rẻ nhất 2K) hoặc model điện ảnh.`
          );
          body.append(stageNote);

          const durRow = make("div", "nl-dual-dur-row");
          [15, 30, 45, 60].forEach((d) => {
            const b = make("button", `nl-dual-pill${stateLocal.duration === d ? " is-active" : ""}`, d === 15 ? "15s (1 clip)" : `${d}s (${d / 15}×15s)`);
            b.type = "button";
            b.addEventListener("click", async () => {
              stateLocal.duration = d;
              await loadSheetPricing(true);
              renderSheet();
            });
            durRow.append(b);
          });
          body.append(durRow);
        }

        const modelField = make("label", "nl-dual-field");
        modelField.append(make("span", "", "Chọn Model & Giá ước tính trước khi tạo"));
        const modelSel = document.createElement("select");
        modelSel.dataset.dualModelSelect = "1";
        const models = asArray(stateLocal.pricing?.models);
        models.forEach((m) => {
          const hasKey = execBridgeState.cloudProviders.includes(m.provider);
          const priceStr = m.estimatedTotalUsd != null ? `~$${m.estimatedTotalUsd}` : "Quote";
          const opt = new Option(`${m.name} (${m.providerLabel}) · ${priceStr}${hasKey ? " ✓" : " (chưa có key)"}`, `${m.provider}|${m.modelId}`);
          opt.disabled = !hasKey;
          modelSel.add(opt);
        });
        modelSel.value = `${stateLocal.selectedProvider}|${stateLocal.selectedModelId}`;
        modelSel.addEventListener("change", () => {
          const [prov, mid] = modelSel.value.split("|");
          stateLocal.selectedProvider = prov;
          stateLocal.selectedModelId = mid;
          renderSheet();
        });
        modelField.append(modelSel);

        const chosen = currentModelRow();
        const promptField = make("label", "nl-dual-field");
        promptField.append(make("span", "", `Prompt đã khóa S0 (${stateLocal.mediaType === "image" ? "Image Prompt" : "Clip 15s Prompt"})`));
        const promptTa = document.createElement("textarea");
        promptTa.rows = 4;
        promptTa.value = stateLocal.promptDraft || (stateLocal.mediaType === "image"
          ? (concept.imagePrompt || "")
          : (concept.videoPrompt || concept.imagePrompt || ""));
        promptTa.addEventListener("input", () => { stateLocal.promptDraft = promptTa.value; });
        promptField.append(promptTa);

        const actions = make("div", "nl-dual-actions");
        const activeRes = resolvedResolution();
        const estLabel = chosen?.estimatedTotalUsd != null
          ? ` (${activeRes} · ~$${stateLocal.mediaType === "video" ? Number(chosen.estimatedPerClipUsd || chosen.estimated15sUsd || chosen.estimatedTotalUsd).toFixed(2) + "/clip" : chosen.estimatedTotalUsd})`
          : ` (${activeRes})`;
        const runBtn = make("button", "nl-dual-primary", stateLocal.busy ? "Đang tạo qua Cloud Provider…" : `✅ Xác nhận & Tạo qua Cloud${estLabel}`);
        runBtn.type = "button";
        runBtn.disabled = stateLocal.busy || !projectId || !execBridgeState.cloudProviders.includes(stateLocal.selectedProvider);
        runBtn.addEventListener("click", async () => {
          if (stateLocal.busy) return;
          stateLocal.busy = true;
          stateLocal.goldenSavedId = "";
          stateLocal.resultJobId = "";
          stateLocal.statusMsg = `Đang gửi yêu cầu ${activeRes} sang ${stateLocal.selectedProvider.toUpperCase()} (${stateLocal.selectedModelId})…`;
          stateLocal.statusKind = "";
          renderSheet();
          try {
            const subRes = await fetch("/api/media/concept-generate", {
              method: "POST",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json", Accept: "application/json" },
              body: JSON.stringify({
                projectId,
                provider: stateLocal.selectedProvider,
                mediaType: stateLocal.mediaType,
                modelId: stateLocal.selectedModelId,
                conceptId: concept.id,
                goldenPromptId: stateLocal.goldenPromptId || undefined,
                referenceSlots: refSlots,
                prompt: promptTa.value.trim(),
                parameters: stateLocal.mediaType === "video"
                  ? { aspectRatio: "9:16", duration: 15, segmentSeconds: 15, resolution: activeRes, generateAudio: stateLocal.videoStage === "2k" && /minimax-h3/i.test(stateLocal.selectedModelId) }
                  : { aspectRatio: "9:16", size: "9:16", resolution: activeRes },
                explicitConfirmation: true
              })
            });
            const subData = await subRes.json().catch(() => ({}));
            if (!subRes.ok) throw new Error(subData.message || subData.error || `HTTP ${subRes.status}`);
            const jobId = subData.job?.id;
            if (!jobId) throw new Error("Server không trả jobId.");
            stateLocal.statusMsg = `Đã gửi job ${jobId} (${activeRes}). Đang chờ provider trả kết quả thật…`;
            renderSheet();
            for (let i = 0; i < 45; i++) {
              await new Promise((r) => setTimeout(r, 3500));
              const pollRes = await fetch(`/api/media/jobs/${encodeURIComponent(jobId)}/poll`, {
                method: "POST",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json", Accept: "application/json" },
                body: "{}"
              });
              const pollData = await pollRes.json().catch(() => ({}));
              const job = pollData.job || {};
              if (job.status === "complete") {
                stateLocal.busy = false;
                stateLocal.resultJobId = jobId;
                stateLocal.statusMsg = `✅ Hoàn tất ${activeRes} (${jobId}) · chi phí thật: ${job.actualUsd != null ? `$${Number(job.actualUsd).toFixed(4)}` : "đã ghi nhận"}. Nếu kiểm duyệt đạt chuẩn, bấm ⭐ Lưu vào Thư Viện Golden Prompt bên dưới!`;
                stateLocal.statusKind = "ready";
                stateLocal.resultAssetUrl = `/api/media/assets/${encodeURIComponent(jobId)}/0`;
                stateLocal.resultMediaType = stateLocal.mediaType;
                renderSheet();
                window.dispatchEvent(new CustomEvent("workflow:evg-imported", { detail: { projectId } }));
                return;
              }
              if (job.status === "failed" || job.status === "canceled") {
                throw new Error(job.errorMessage || `Job ${job.status}`);
              }
            }
            stateLocal.busy = false;
            stateLocal.statusMsg = `Job ${jobId} vẫn đang xử lý ở provider; bấm F5 sau vài giây để xem kết quả.`;
            renderSheet();
          } catch (err) {
            stateLocal.busy = false;
            stateLocal.statusMsg = `Không tạo được: ${err.message}`;
            stateLocal.statusKind = "error";
            renderSheet();
          }
        });

        const keyBtn = make("button", "nl-dual-secondary", "Cấu hình key");
        keyBtn.type = "button";
        keyBtn.addEventListener("click", () => {
          backdrop.hidden = true;
          $("[data-wc-provider-open-top]")?.click();
        });
        actions.append(runBtn, keyBtn);
        body.append(modelField, promptField, actions);
      } else {
        const offlineWarn = execBridgeState.mcpOnlineCount === 0
          ? make("div", "nl-dual-warn", "⚠️ Chưa phát hiện Laptop MCP Online (bạn đang dùng iPad/điện thoại?). Bạn có thể chuyển sang tab \"☁️ Cloud Provider trực tiếp\" ở trên để chạy ngay mà không cần mở laptop.")
          : make("div", "nl-dual-ok", `⚡ Phát hiện ${execBridgeState.mcpOnlineCount} MCP agent đang Online trên Laptop.`);

        const agentField = make("label", "nl-dual-field");
        agentField.append(make("span", "", "Chọn Coding Agent trên Laptop"));
        const agentSel = document.createElement("select");
        [
          ["antigravity", "Antigravity (Flow · Nano Banana 3 · Orchestrator)"],
          ["codex", "Codex (GPT Image 2.5 Flare)"],
          ["claude", "Claude Code (Opus 5.5 Kịch bản)"]
        ].forEach(([id, lbl]) => agentSel.add(new Option(lbl, id)));
        agentSel.value = stateLocal.mcpAgentId;
        agentSel.addEventListener("change", () => { stateLocal.mcpAgentId = agentSel.value; });
        agentField.append(agentSel);

        const actions = make("div", "nl-dual-actions");
        const pushBtn = make("button", "nl-dual-primary", stateLocal.busy ? "Đang đẩy hàng đợi…" : "⚡ Đẩy sang hàng đợi MCP Laptop");
        pushBtn.type = "button";
        pushBtn.disabled = stateLocal.busy || !projectId;
        pushBtn.addEventListener("click", async () => {
          stateLocal.busy = true;
          stateLocal.statusMsg = `Đang đẩy ${concept.id} cho ${stateLocal.mcpAgentId}…`;
          stateLocal.statusKind = "";
          renderSheet();
          try {
            const promptText = [
              `Concept ${concept.id} (${concept.hookId || ""} · ${concept.conceptRef || "K1"} · ${meta.sku || ""})`,
              `Hook 3s: ${concept.hook3s || ""}`,
              `Meat: ${concept.meatScript || ""}`,
              `CTA: ${concept.cta5 || ""}`,
              `Image Prompt: ${concept.imagePrompt || ""}`,
              `Video Prompt: ${concept.videoPrompt || ""}`
            ].join("\n");
            const res = await fetch("/api/integrations/agent-bridge/jobs", {
              method: "POST",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json", Accept: "application/json" },
              body: JSON.stringify({
                projectId,
                agentId: stateLocal.mcpAgentId,
                taskType: stateLocal.mcpAgentId === "claude" ? "opus_script" : stateLocal.mcpAgentId === "codex" ? "image_gpt25" : "video_flow",
                modelHint: stateLocal.mcpAgentId === "claude" ? "anthropic/claude-opus-5.5" : stateLocal.mcpAgentId === "codex" ? "openai/gpt-image-2.5-flare" : "apimart/gpt-image-2.5-flare + omni-1.2-flash",
                promptText
              })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || data.error || `HTTP ${res.status}`);
            stateLocal.busy = false;
            stateLocal.statusMsg = `✅ Đã đẩy ${concept.id} vào hàng đợi MCP (${data.job?.id || "ok"}).`;
            stateLocal.statusKind = "ready";
            window.dispatchEvent(new CustomEvent("agent-bridge:refresh"));
            renderSheet();
          } catch (err) {
            stateLocal.busy = false;
            stateLocal.statusMsg = `Không đẩy được MCP: ${err.message}`;
            stateLocal.statusKind = "error";
            renderSheet();
          }
        });
        const switchCloudBtn = make("button", "nl-dual-secondary", "Dùng Cloud Provider ngay →");
        switchCloudBtn.type = "button";
        switchCloudBtn.addEventListener("click", () => {
          stateLocal.mode = "cloud";
          execBridgeState.preferredMode = "cloud";
          renderExecModePill();
          renderSheet();
        });
        actions.append(pushBtn, switchCloudBtn);
        body.append(offlineWarn, agentField, actions);
      }

      if (stateLocal.statusMsg) {
        const st = make("p", `nl-dual-status${stateLocal.statusKind ? ` is-${stateLocal.statusKind}` : ""}`, stateLocal.statusMsg);
        st.setAttribute("role", "status");
        body.append(st);
      }

      if (stateLocal.resultAssetUrl) {
        const prev = make("div", "nl-dual-result");
        if (stateLocal.resultMediaType === "video") {
          const v = document.createElement("video");
          v.src = stateLocal.resultAssetUrl;
          v.controls = true;
          v.playsInline = true;
          prev.append(v);
        } else {
          const img = new Image();
          img.src = stateLocal.resultAssetUrl;
          img.alt = concept.name || concept.id;
          prev.append(img);
        }
        if (stateLocal.resultJobId && projectId) {
          const gRow = make("div", "nl-dual-actions");
          const saveGoldBtn = make(
            "button",
            "nl-dual-primary",
            stateLocal.goldenSavedId
              ? `✅ Đã lưu Golden Prompt (${stateLocal.goldenSavedId.slice(0, 12)})`
              : (stateLocal.savingGolden ? "Đang lưu Mega/Negative JSON…" : "⭐ Lưu Golden Prompt (Back-Fill & Tái dùng 2K)")
          );
          saveGoldBtn.type = "button";
          saveGoldBtn.disabled = stateLocal.savingGolden || Boolean(stateLocal.goldenSavedId);
          saveGoldBtn.addEventListener("click", async () => {
            stateLocal.savingGolden = true;
            renderSheet();
            try {
              const res = await fetch("/api/golden-prompts", {
                method: "POST",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json", Accept: "application/json" },
                body: JSON.stringify({
                  projectId,
                  jobId: stateLocal.resultJobId,
                  conceptId: concept.id,
                  resolution: resolvedResolution(),
                  promotedFromId: stateLocal.goldenPromptId || undefined,
                  qaVerdict: "pass",
                  notes: `Duyệt từ Cloud Studio (${stateLocal.selectedProvider} · ${stateLocal.selectedModelId} · ${resolvedResolution()})`
                })
              });
              const data = await res.json().catch(() => ({}));
              if (!res.ok) throw new Error(data.message || data.error || `HTTP ${res.status}`);
              stateLocal.goldenSavedId = data.entry?.id || "saved";
              stateLocal.statusMsg = `⭐ Đã lưu Mega Prompt JSON & Negative Prompt JSON vào Thư Viện Golden Prompt (${stateLocal.goldenSavedId}) để back-fill & nâng cấp 2K!`;
              stateLocal.statusKind = "ready";
              window.dispatchEvent(new CustomEvent("golden-prompts:refresh", { detail: { projectId } }));
            } catch (err) {
              stateLocal.statusMsg = `Không lưu được Golden Prompt: ${err.message}`;
              stateLocal.statusKind = "error";
            } finally {
              stateLocal.savingGolden = false;
              renderSheet();
            }
          });
          gRow.append(saveGoldBtn);

          if (stateLocal.resultMediaType === "video" && stateLocal.videoStage === "720p") {
            const promoteBtn = make("button", "nl-dual-secondary", "🚀 Đạt 720p → Chuyển GĐ 2 Xuất 2K");
            promoteBtn.type = "button";
            promoteBtn.addEventListener("click", async () => {
              stateLocal.videoStage = "2k";
              if (stateLocal.goldenSavedId) stateLocal.goldenPromptId = stateLocal.goldenSavedId;
              await loadSheetPricing(false);
              stateLocal.statusMsg = "Đã chuyển sang GĐ 2 (Xuất 2K / Cao cấp) giữ nguyên Prompt JSON. Kiểm tra giá rồi bấm xác nhận khi sẵn sàng.";
              stateLocal.statusKind = "";
              renderSheet();
            });
            gRow.append(promoteBtn);
          }
          prev.append(gRow);
        }
        body.append(prev);
      }

      sheet.append(head, modeRow, body);
    }

    renderSheet();
  }

  $("[data-exec-mode-pill]")?.addEventListener("click", () => openConceptExecutionSheet(null, {}));

  window.addEventListener("studio:dispatch-concept-mcp", (event) => {
    const concept = event.detail?.concept;
    const meta = event.detail?.meta || {};
    if (!concept) return;
    openConceptExecutionSheet(concept, meta);
  });

  window.addEventListener("studio:promote-golden-prompt", (event) => {
    const entry = event.detail?.entry;
    const preset = event.detail?.preset || {};
    if (!entry) return;
    openConceptExecutionSheet(
      {
        id: entry.conceptId || "C01",
        name: `Nâng 2K từ Golden Prompt · ${entry.conceptId} (${entry.skuCode || entry.brandName})`,
        awarenessStage: entry.stageTier,
        imagePrompt: entry.compiledPromptPreview || "",
        videoPrompt: entry.compiledPromptPreview || "",
        megaPromptJson: { reference_slots: entry.referenceSlots || [8, 9, 10] }
      },
      {
        initialMediaType: "video",
        initialStage: "2k",
        initialDuration: entry.durationS || 15,
        goldenPromptId: entry.id,
        overridePrompt: entry.compiledPromptPreview || "",
        overrideRefSlots: entry.referenceSlots || [8, 9, 10],
        overrideProvider: preset.provider || "kie",
        overrideModelId: preset.modelId || "minimax-h3/reference-to-video"
      }
    );
  });

  window.addEventListener("workflow:snapshot", () => {
    refreshExecCapabilities();
  });
  refreshExecCapabilities();

  function syncFirstProjectButton() {
    const select = $("[data-wc-project]");
    const btn = $("[data-sv-pick-first-project]");
    if (!select || !btn) return;
    const firstReal = [...select.options].find((opt) => clean(opt.value) !== "");
    if (!clean(select.value) && firstReal) {
      const label = clean(firstReal.textContent, "dự án có sẵn");
      btn.textContent = `Mở dự án: ${label}`;
      btn.hidden = false;
    } else {
      btn.hidden = true;
    }
  }

  function renderThemeIcon(isDark) {
    const svg = makeSvgEl("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" });
    if (isDark) {
      svg.append(
        makeSvgEl("circle", { cx: "12", cy: "12", r: "4" }),
        makeSvgEl("path", { d: "M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" })
      );
    } else {
      svg.append(
        makeSvgEl("path", { d: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" })
      );
    }
    return svg;
  }

  function applyTheme(nextTheme, notify = false) {
    const theme = nextTheme === "light" ? "light" : "dark";
    const isDark = theme === "dark";
    document.documentElement.dataset.atTheme = theme;
    document.documentElement.dataset.theme = isDark ? "studio" : "daylight";
    document.documentElement.style.colorScheme = theme;
    const btn = $("[data-at-theme-toggle]");
    if (btn) {
      btn.setAttribute("aria-pressed", String(isDark));
      btn.replaceChildren(renderThemeIcon(isDark), make("span", "", isDark ? "Daylight" : "Studio"));
    }
    if (notify) {
      window.dispatchEvent(new CustomEvent("studio:theme-changed", { detail: { theme } }));
    }
  }

  function initTheme() {
    let saved = "dark";
    try {
      const stored = localStorage.getItem("chl_theme");
      if (stored === "dark" || stored === "light") saved = stored;
    } catch {
      saved = "dark";
    }
    applyTheme(saved, false);

    $("[data-at-theme-toggle]")?.addEventListener("click", () => {
      const current = document.documentElement.dataset.atTheme === "dark" ? "dark" : "light";
      const next = current === "dark" ? "light" : "dark";
      try {
        localStorage.setItem("chl_theme", next);
      } catch {
        // Ignore storage errors in restricted contexts.
      }
      applyTheme(next, true);
    });
  }

  function initProjectQuickPick() {
    const select = $("[data-wc-project]");
    const btn = $("[data-sv-pick-first-project]");
    if (!select || !btn) return;

    btn.addEventListener("click", () => {
      const firstReal = [...select.options].find((opt) => clean(opt.value) !== "");
      if (!firstReal) return;
      select.value = firstReal.value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      syncFirstProjectButton();
    });

    select.addEventListener("change", syncFirstProjectButton);
    if (typeof MutationObserver === "function") {
      new MutationObserver(syncFirstProjectButton).observe(select, {
        childList: true,
        subtree: true,
        attributes: true
      });
    }
    syncFirstProjectButton();
  }

  function renderActiveView() {
    syncFirstProjectButton();
    const ctx = extractContext();
    renderAutopilotV4Meta(ctx);
    const productSource = ctx.sources.find((s) => s.kind === "product") || ctx.sources[0];
    window.dispatchEvent(new CustomEvent("studio:hero-data", {
      detail: {
        projectName: ctx.s1.name || ctx.project.name || "",
        productImg: productSource?.dataUrl || productSource?.previewUrl || productSource?.url || "",
        hasEvg: Boolean(currentEvg())
      }
    }));
    if (viewState.view === "insight") renderInsightView(ctx);
    else if (viewState.view === "creative") renderCreativeView(ctx);
    else if (viewState.view === "remix") renderRemixView(ctx);
    else if (viewState.view === "export") renderExportView(ctx);
    else if (viewState.view === "clone") renderStandaloneCloneView(ctx);
    else if (viewState.view === "templates") renderTemplateGalleryView(ctx);
  }

  // Event bindings
  $$("[data-studio-view-btn]").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.studioViewBtn));
  });

  $$("[data-sv-creative-subtab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      viewState.creativeSubtab = btn.dataset.svCreativeSubtab;
      $$("[data-sv-creative-subtab]").forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
      renderActiveView();
    });
  });

  $("[data-v4-hook-search]")?.addEventListener("input", (event) => {
    viewState.hookSearch = event.currentTarget.value || "";
    if (viewState.view === "creative") renderActiveView();
  });

  $$("[data-v4-hook-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      viewState.hookFilter = btn.dataset.v4HookFilter || "all";
      $$("[data-v4-hook-filter]").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      if (viewState.view === "creative") renderActiveView();
    });
  });

  $$("[data-sv-json-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      viewState.jsonTab = btn.dataset.svJsonTab;
      $$("[data-sv-json-tab]").forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
      renderActiveView();
    });
  });

  $("[data-sv-json-copy]")?.addEventListener("click", (event) => {
    const text = $("[data-sv-json-pre]")?.textContent || "";
    const btn = event.currentTarget;
    navigator.clipboard?.writeText(text).then(() => {
      const old = btn.textContent;
      btn.textContent = "Đã copy";
      setTimeout(() => { btn.textContent = old; }, 1200);
    }).catch(() => {});
  });

  $$("[data-sv-mutation]").forEach((input) => {
    input.addEventListener("change", () => {
      viewState.mutations[input.dataset.svMutation] = input.checked;
      input.closest(".sv-toggle-pill")?.classList.toggle("is-on", input.checked);
      renderActiveView();
    });
  });

  $("[data-sv-open-prompt-editor]")?.addEventListener("click", () => {
    window.dispatchEvent(new CustomEvent("workflow:open-source-manager", { detail: { projectId: viewState.projectId } }));
  });
  $("[data-sv-open-batch-canvas]")?.addEventListener("click", () => {
    $('[data-wc-mode-button="canvas"]')?.click();
  });

  // Deliverable export buttons (1-click offline HTML + JSON + CSV)
  $("[data-sv-dl-social-html]")?.addEventListener("click", () => {
    const ctx = extractContext();
    const data = globalThis.CreativeDeliverables.buildSocialPlanData(ctx.snap, currentEvg(), {
      captions: viewState.captionPack?.captions || [],
      editedVideos: viewState.editedVideos || []
    });
    const html = globalThis.CreativeDeliverables.compileSocialPlanHtml(data);
    globalThis.CreativeDeliverables.downloadFile(`${data.brandMeta.sku}-Social-Plan-Studio.html`, html, "text/html;charset=utf-8");
  });
  $("[data-sv-dl-social-json]")?.addEventListener("click", () => {
    const ctx = extractContext();
    const data = globalThis.CreativeDeliverables.buildSocialPlanData(ctx.snap, currentEvg(), {
      captions: viewState.captionPack?.captions || [],
      editedVideos: viewState.editedVideos || []
    });
    globalThis.CreativeDeliverables.downloadFile(`${data.brandMeta.sku}-social-plan-data.json`, JSON.stringify(data, null, 2), "application/json;charset=utf-8");
  });
  $("[data-sv-dl-concept-html]")?.addEventListener("click", () => {
    const ctx = extractContext();
    const data = globalThis.CreativeDeliverables.buildConceptDetailData(ctx.snap, currentEvg());
    const html = globalThis.CreativeDeliverables.compileConceptDetailHtml(data);
    globalThis.CreativeDeliverables.downloadFile(`${data.meta.sku}-Concept-Detail-Studio.html`, html, "text/html;charset=utf-8");
  });
  $("[data-sv-dl-concept-json]")?.addEventListener("click", () => {
    const ctx = extractContext();
    const data = globalThis.CreativeDeliverables.buildConceptDetailData(ctx.snap, currentEvg());
    globalThis.CreativeDeliverables.downloadFile(`${data.meta.sku}-concepts-data.json`, JSON.stringify(data, null, 2), "application/json;charset=utf-8");
  });
  $("[data-sv-dl-concept-csv]")?.addEventListener("click", () => {
    const ctx = extractContext();
    const data = globalThis.CreativeDeliverables.buildConceptDetailData(ctx.snap, currentEvg());
    const csv = globalThis.CreativeDeliverables.buildConceptsCsv(data);
    globalThis.CreativeDeliverables.downloadFile(`${data.meta.sku}-concepts-ads.csv`, csv, "text/csv;charset=utf-8");
  });

  // Live Studio preview tabs + fullscreen toggle
  $$("[data-sv-live-studio-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.svLiveStudioTab;
      viewState.liveStudioTab = target === "social" ? "social" : target === "concept" ? "concept" : "brand";
      if (viewState.liveStudioTab === "brand") {
        viewState.lastBrandRefreshPid = "";
      }
      syncLiveStudioModeUi();
      syncStudioUrlParams(viewState.liveStudioTab, viewState.activeSkuCode);
    });
  });

  window.addEventListener("studio:switch-view", (ev) => {
    const target = clean(ev?.detail?.view);
    if (target) switchView(target);
  });

  function renderTemplateGalleryView(ctx) {
    const mountEl = $("[data-template-gallery-root]");
    if (!mountEl) return;
    const api = window.CHLTemplateGallery;
    if (!api || typeof api.mount !== "function") {
      mountEl.replaceChildren(make("p", "empty-state", "Đang tải Kho Template Video..."));
      return;
    }
    const pid = clean(ctx?.project?.id || viewState.projectId);
    const productSource = (ctx?.sources || []).find((s) => s.kind === "product") || (ctx?.sources || [])[0];
    const productName = clean(ctx?.s1?.name || ctx?.project?.name, "Sản phẩm hiện tại");
    const productThumbUrl = productSource?.dataUrl || productSource?.previewUrl || productSource?.url || "";
    if (!viewState.templateGalleryCtrl || !mountEl.children.length) {
      viewState.templateGalleryProjectId = pid;
      viewState.templateGalleryCtrl = api.mount(mountEl, {
        projectId: pid,
        projectName: productName,
        productThumbUrl
      });
    } else if (viewState.templateGalleryProjectId !== pid) {
      viewState.templateGalleryProjectId = pid;
      if (typeof viewState.templateGalleryCtrl.refresh === "function") {
        viewState.templateGalleryCtrl.refresh({
          projectId: pid,
          projectName: productName,
          productThumbUrl
        });
      }
    }
  }

  window.addEventListener("studio:open-clone-studio", (ev) => {
    viewState.pendingCloneIntent = ev?.detail ? { ...ev.detail } : null;
    if (ev?.detail?.projectId && !viewState.projectId) {
      viewState.projectId = clean(ev.detail.projectId);
    }
    switchView("clone");
  });

  window.addEventListener("studio:drill-sku", (event) => {
    const detail = event.detail || {};
    const targetTab = ["brand", "social", "concept"].includes(detail.tab) ? detail.tab : "social";
    if (detail.brandName) viewState.activeBrandName = clean(detail.brandName);
    if (detail.skuCode) viewState.activeSkuCode = clean(detail.skuCode);
    if (Array.isArray(detail.skus) && detail.skus.length) viewState.skuList = detail.skus;
    viewState.liveStudioTab = targetTab;
    if (viewState.view !== "export") {
      switchView("export");
    } else {
      syncLiveStudioModeUi();
    }
    syncStudioUrlParams(targetTab, viewState.activeSkuCode);
    $("[data-sv-live-studio-shell]")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  const toggleLiveFullscreen = (forceState) => {
    viewState.liveStudioFullscreen = typeof forceState === "boolean" ? forceState : !viewState.liveStudioFullscreen;
    syncLiveStudioModeUi();
  }

  function renderStandaloneCloneView(ctx) {
    const mountEl = $("[data-standalone-clone-root]");
    if (!mountEl) return;
    const pid = clean(ctx?.project?.id || viewState.projectId);
    const cloneApi = window.VideoCloneCanvas || window.CHLVideoCloneCanvas;
    if (!cloneApi || typeof cloneApi.mount !== "function" || !pid) {
      mountEl.replaceChildren(make("p", "empty-state", "Chọn hoặc mở một dự án để khởi chạy Studio Clone Video 1-1."));
      return;
    }
    const productSource = (ctx?.sources || []).find((s) => s.kind === "product") || (ctx?.sources || [])[0];
    const productName = clean(ctx?.s1?.name || ctx?.project?.name, "Active Project");
    const productThumbUrl = productSource?.dataUrl || productSource?.previewUrl || productSource?.url || "";
    const intent = viewState.pendingCloneIntent || null;
    if (!viewState.cloneCtrl || viewState.cloneMountedProjectId !== pid || !mountEl.children.length) {
      if (viewState.cloneCtrl && typeof viewState.cloneCtrl.destroy === "function") {
        viewState.cloneCtrl.destroy();
      }
      viewState.cloneMountedProjectId = pid;
      viewState.cloneCtrl = cloneApi.mount(mountEl, {
        projectId: pid,
        projectName: productName,
        productThumbUrl,
        sourceCount: (ctx?.sources || []).length,
        pendingCloneIntent: intent
      });
      viewState.pendingCloneIntent = null;
    } else if (intent) {
      if (typeof viewState.cloneCtrl.applyIntent === "function") {
        viewState.cloneCtrl.applyIntent(intent);
      } else if (typeof viewState.cloneCtrl.refresh === "function") {
        viewState.cloneCtrl.refresh();
      }
      viewState.pendingCloneIntent = null;
    }
  };
  $("[data-sv-live-studio-fullscreen]")?.addEventListener("click", () => toggleLiveFullscreen());
  $("[data-sv-live-studio-exit-fs]")?.addEventListener("click", () => toggleLiveFullscreen(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && viewState.liveStudioFullscreen) {
      if ($("[data-sv-live-studio-shell] .cd-lightbox.open")) return;
      toggleLiveFullscreen(false);
    }
  });

  window.addEventListener("workflow:snapshot", (event) => {
    viewState.projectId = event.detail?.projectId || "";
    viewState.snapshot = event.detail?.snapshot || null;
    viewState.lastBrandRefreshPid = "";
    viewState.lastCaptionPid = "";
    viewState.captionPack = null;
    renderActiveView();
  });
  window.addEventListener("studio:captions-updated", (event) => {
    const detail = event.detail || {};
    if (detail.projectId && detail.projectId === viewState.projectId && detail.data) {
      viewState.captionPack = detail.data;
      viewState.lastCaptionPid = detail.projectId;
      if (viewState.view === "export") {
        renderExportView(extractContext());
      }
    }
  });
  window.addEventListener("workflow:evg-handoffs", (event) => {
    if (event.detail?.projectId !== viewState.projectId) return;
    viewState.evgHandoffs = asArray(event.detail?.handoffs);
    renderActiveView();
  });
  window.addEventListener("studio:lineage-select", (e) => {
    const idx = Number(e.detail?.index);
    if (!Number.isInteger(idx) || idx < 0 || idx === viewState.selectedWinnerIndex) return;
    viewState.selectedWinnerIndex = idx;
    if (viewState.view === "remix") renderActiveView();
  });

  initTheme();
  initProjectQuickPick();

  const initParams = new URLSearchParams(location.search);
  const initStudioTab = initParams.get("studioTab");
  if (initStudioTab && ["brand", "social", "concept"].includes(initStudioTab)) {
    viewState.liveStudioTab = initStudioTab;
  }
  const initSku = initParams.get("sku");
  if (initSku) {
    viewState.activeSkuCode = initSku;
  }
  const initialView = initParams.get("view") || "autopilot";
  switchView(initialView);
})();
