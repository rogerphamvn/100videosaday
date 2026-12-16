(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const asArray = (v) => (Array.isArray(v) ? v : []);
  const clean = (v, fb = "") => (typeof v === "string" && v.trim() ? v.trim() : fb);
  const root = $("[data-angle-radar-root]");
  if (!root) return;

  const state = {
    data: null,
    dataSource: "static_snapshot", // d1_live | static_snapshot
    loading: false,
    error: "",
    metric: "win_index", // win_index | count | top10_rate
    scope: "all", // all | beauty
    coverageFilter: "all", // all | gap | partial | full
    selectedAngleId: "A12",
    galleryIndustry: "all",
    galleryAngle: "all",
    gallerySearch: "",
    galleryLimit: 12,
    projectId: "",
    snapshot: null,
    evgHandoffs: []
  };

  // Deterministic keyword mapper for Gate G9 live hook audit (matches 18 VN angle groups)
  const ANGLE_KEYWORDS = [
    ["A1", /(mốc|ngứa|rát|xước|mụn|hôi|ố vàng|khô|nỗi đau|đau|khó chịu|khó ngủ|rụng tóc|sạm|thâm|bẩn|vi khuẩn|lãng phí|nhược điểm)/i],
    ["A2", /(trước|sau|before|after|biến đổi|thay đổi|khác hẳn|lột xác|7 ngày|14 ngày|24h|sạch bong|mịn hẳn)/i],
    ["A3", /(test|kiểm chứng|thử nghiệm|cà chua|tất da chân|qc|đo thực tế|chứng minh|ngâm nước|soi kính|kéo thử|thử ngay)/i],
    ["A4", /(giảm giá|sale|deal|voucher|freeship|mua ngay|giỏ hàng|chỉ còn|flash sale|99k|139k|169k|ưu đãi|đặt ngay|bấm link)/i],
    ["A5", /(so sánh|khác gì|hơn hẳn|thay vì|đừng mua|nhựa|đối thủ|bản thường|bản pro|tại sao chọn|đắt hơn|rẻ hơn)/i],
    ["A6", /(unbox|đập hộp|mở hộp|review thật|trên tay|cầm thử|đánh giá|chấm điểm|có đáng tiền)/i],
    ["A7", /(cách|mẹo|bí quyết|3 bước|lưu ý|sai lầm|đừng làm|hướng dẫn|típ|tip|kiến thức|bạn có biết|tại sao)/i],
    ["A8", /(thành phần|tự nhiên|tre|cacbon|không cồn|an toàn|y khoa|lành tính|nhạy cảm|không hóa chất|hữu cơ|organic|znpca)/i],
    ["A9", /(bác sĩ|chuyên gia|da liễu|được khuyên|triệu lượt|bán chạy|top 1|5 sao|khách khen|feedback|ai cũng dùng)/i],
    ["A10", /(pov|trend|vibe|meme|tới công chuyện|ảo thật|bất ngờ|giật mình|cú lừa|ngỡ ngàng|cực cuốn|không thể tin)/i],
    ["A11", /(quà tặng|sinh nhật|20\/10|8\/3|tết|lễ|valentine|tặng mẹ|tặng người yêu|tặng bạn|mùa hè|mùa mưa|du lịch)/i],
    ["A12", /(câu chuyện|mình từng|tôi từng|lần đầu|làm mẹ|sau sinh|tuổi 30|dân văn phòng|đồng cảm|tâm sự|nhật ký|spa tại nhà|tự thương mình)/i],
    ["A13", /(điểm đến|trải nghiệm|không gian|phòng tắm|resort|khách sạn|quán|nhà tắm|góc chill|decor)/i],
    ["A14", /(hài|cười|troll|lầy|giật gân|bóc phốt|cảnh báo|sốc|dở khóc dở cười|chết cười)/i],
    ["A15", /(routine|quy trình|mỗi tối|mỗi sáng|10 phút|chăm sóc|nghi thức|tắm xong|thay lõi|6 tháng|thói quen)/i],
    ["A16", /(phối đồ|outfit|mặc đẹp|tôn dáng|thời trang|phong cách|mix|match|set đồ)/i],
    ["A17", /(nhanh|tiện|1 giây|tháo rời|gọn nhẹ|tiết kiệm thời gian|dễ dùng|1 tay|cầm chắc|đa năng|2 trong 1)/i],
    ["A18", /(cam kết|bảo hành|đổi trả|hoàn tiền|chính hãng|chứng nhận|kiểm định|phiếu công bố|100%)/i]
  ];

  const COVERAGE_LABELS = {
    full: "Đủ",
    partial: "Một phần",
    gap: "Gap (thiếu)"
  };

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function formatNumber(n) {
    return Number.isFinite(Number(n)) ? Number(n).toLocaleString("vi-VN") : "0";
  }

  function formatPct(v) {
    const num = Number(v);
    return Number.isFinite(num) ? `${Math.round(num * 100)}%` : "0%";
  }

  function formatCtr(v) {
    const num = Number(v);
    return Number.isFinite(num) ? `${Math.round(num * 100)}%` : "—";
  }

  function formatDuration(s) {
    const num = Number(s);
    if (!Number.isFinite(num)) return "—";
    return `${Math.round(num)}s`;
  }

  function isSafeThumb(url) {
    return typeof url === "string" && /^\/angle-media\/\d{10,25}\.jpg$/u.test(url);
  }

  function isSafeExternalUrl(url) {
    return typeof url === "string" && url.startsWith("https://");
  }

  function extractProjectHooks() {
    const hooks = [];
    const firstEvg = asArray(state.evgHandoffs)[0] || null;
    const latestEvg = firstEvg?.payload || firstEvg?.handoff || firstEvg || null;
    if (latestEvg?.["03_creative_hooks"]?.hooks) {
      asArray(latestEvg["03_creative_hooks"].hooks).forEach((h) => {
        hooks.push({
          id: clean(h.id),
          text: clean(h.text || h.tu),
          angleId: clean(h.angle_id)
        });
      });
    }
    if (!hooks.length && state.snapshot?.artifacts) {
      const strategy = state.snapshot.artifacts.strategy || state.snapshot.artifacts.hooks || null;
      const list = asArray(strategy?.hooks || strategy?.creativeHooks || strategy?.items);
      list.forEach((h, idx) => {
        const text = typeof h === "string" ? h : clean(h?.text || h?.hook || h?.line || h?.tu);
        if (text) hooks.push({ id: clean(h?.id, `H${idx + 1}`), text, angleId: clean(h?.angle_id) });
      });
    }
    return hooks;
  }

  function auditGateG9(data) {
    const hooks = extractProjectHooks();
    const hitMap = new Map();
    hooks.forEach((h) => {
      if (h.angleId) {
        hitMap.set(h.angleId, (hitMap.get(h.angleId) || 0) + 1);
        return;
      }
      for (const [angleId, regex] of ANGLE_KEYWORDS) {
        if (regex.test(h.text)) {
          hitMap.set(angleId, (hitMap.get(angleId) || 0) + 1);
        }
      }
    });
    const coveredIds = [...hitMap.keys()];
    const top3Ids = asArray(data.beauty_top).slice(0, 3).map((x) => x.id);
    const hasTop3 = top3Ids.some((id) => hitMap.has(id));
    const missingGaps = asArray(data.angles)
      .filter((a) => a.coverage === "gap" && !hitMap.has(a.id))
      .map((a) => a);
    const passed = hooks.length > 0 && coveredIds.length >= 6 && hasTop3;
    return {
      totalHooks: hooks.length,
      coveredCount: coveredIds.length,
      coveredIds,
      top3Ids,
      hasTop3,
      missingGaps,
      passed
    };
  }

  function buildCopyBrief(angle) {
    const topEx = asArray(angle.examples)
      .slice(0, 3)
      .map((ex, i) => `${i + 1}. "${ex.title}" (${ex.industry} · ${formatNumber(ex.like)} like · ${formatDuration(ex.duration)})`)
      .join("\n");
    return [
      `[WINNING ANGLE VN · ${angle.id}] ${angle.name}`,
      `Win index: ${angle.win_index}/100 | Số ad VN: ${angle.count} | Beauty: ${angle.beauty_count} | Coverage v1.1: ${COVERAGE_LABELS[angle.coverage] || angle.coverage}`,
      `Mô tả góc đánh: ${angle.desc}`,
      `Ghi chú Framework: ${angle.coverage_note}`,
      `Ví dụ ad thật TikTok VN:\n${topEx || "—"}`,
      `Yêu cầu cho Opus 5.5 (Gate G9): Viết 3–5 biến thể hook tiếng Việt giữ nguyên Product Truth S0 theo góc ${angle.id}, ưu tiên nhịp mở đầu ≤15s.`
    ].join("\n");
  }

  function render() {
    root.textContent = "";
    if (state.loading) {
      root.append(el("div", "ar-card", "Đang tải dữ liệu Winning Angle Radar VN…"));
      return;
    }
    if (state.error || !state.data) {
      const box = el("div", "ar-card");
      box.append(el("strong", "", state.error || "Chưa tải được dữ liệu Winning Angle Radar VN."));
      const retry = el("button", "ar-btn is-primary", "Thử tải lại");
      retry.type = "button";
      retry.addEventListener("click", () => loadData(true));
      box.append(retry);
      root.append(box);
      return;
    }

    const data = state.data;
    const angles = asArray(data.angles);
    const angleById = new Map(angles.map((a) => [a.id, a]));
    if (!angleById.has(state.selectedAngleId) && angles[0]) {
      state.selectedAngleId = angles[0].id;
    }

    // 1. Header
    const head = el("header", "ar-head");
    const headText = el("div");
    headText.append(
      el("span", "gd-step-eyebrow", "Radar thị trường VN · Framework v1.2 · Gate G9"),
      el("h1", "", data.meta?.title || "Winning Angle Radar — VN"),
      el("p", "", "Phân tích 1.000 Top Ads TikTok VN (30 ngày + 180 ngày) theo 18 nhóm angle thắng, đối chiếu khoảng trống Framework v1.1 → v1.2 và kiểm Gate G9 trực tiếp cho dự án.")
    );
    const headMeta = el("div", "ar-head-meta");
    headMeta.append(
      el("span", "ar-pill is-full", `${data.meta?.source || "TikTok Creative Center"} · ${data.meta?.window || "30d + 180d"}`),
      el("span", "ar-pill", `Chụp dữ liệu: ${data.meta?.captured_at || "2026-12-16"}`),
      el("span", `ar-pill ${state.dataSource === "d1_live" ? "is-full" : ""}`, state.dataSource === "d1_live" ? "Live MCP Sync" : "Bản tích hợp tĩnh")
    );
    head.append(headText, headMeta);
    root.append(head);

    // 2. Honest Provenance Banner
    const noteBanner = el("div", "ar-note-banner");
    noteBanner.setAttribute("role", "note");
    const noteBody = el("div");
    const noteLead = el("strong", "", "Lưu ý thật (chỉ báo sức hút sáng tạo, không phải doanh thu/CVR): ");
    noteBody.append(
      noteLead,
      document.createTextNode(
        data.meta?.note ||
          "Phân loại dựa trên tiêu đề + hashtag của ad. win_index chuẩn hoá 0–100 từ percentile CTR (65%) + percentile like (35%) trong tập ad tiếng Việt — đọc cùng số liệu chạy thật ở Gate G7."
      )
    );
    noteBanner.append(noteBody);
    root.append(noteBanner);

    // 3. 6 KPI Cards
    const kpiGrid = el("section", "ar-kpi-grid");
    kpiGrid.setAttribute("aria-label", "6 chỉ số tổng quan Radar Angle VN");
    const fw = data.framework || {};
    const countOf = (v, fb) => (Array.isArray(v) ? v.length : Number.isFinite(Number(v)) ? Number(v) : fb);
    const fullCount = countOf(fw.covered_full, 6);
    const partialCount = countOf(fw.covered_partial, 8);
    const gapCount = countOf(fw.gaps, 4);
    const kpis = [
      { label: "Ad quét thật (VN)", val: formatNumber(data.kpis?.raw_ads || 1000), sub: "TikTok Top Ads · 30d + 180d" },
      { label: "Ad tiếng Việt", val: formatNumber(data.kpis?.vi_ads || 642), sub: `${Math.round(((data.kpis?.vi_ads || 642) / (data.kpis?.raw_ads || 1000)) * 100)}% sau lọc ngôn ngữ` },
      { label: "Ad gắn nhãn angle", val: formatNumber(data.kpis?.labeled || 443), sub: `${data.kpis?.angles || 18} nhóm angle thực chiến` },
      { label: "Win index cao nhất", val: `${data.kpis?.top_angle_index || 56}`, sub: data.kpis?.top_angle || "Câu chuyện – đồng cảm" },
      { label: "Độ phủ Framework", val: `${fullCount}/${partialCount}/${gapCount}`, sub: "Đủ · Một phần · 4 Gap cần vá" },
      { label: "Ngắn ≤15s · Beauty", val: "54 · " + formatNumber(data.kpis?.beauty_ads || 117), sub: "≤15s win 54 (cao nhất) · 117 ad Beauty" }
    ];
    kpis.forEach((item) => {
      const card = el("article", "ar-kpi-card");
      card.append(
        el("span", "ar-kpi-label", item.label),
        el("strong", "ar-kpi-val", item.val),
        el("span", "ar-kpi-sub", item.sub)
      );
      kpiGrid.append(card);
    });
    root.append(kpiGrid);

    // 4. Live Gate G9 Auditor for Active Project
    const g9 = auditGateG9(data);
    const g9Card = el("section", "ar-card");
    g9Card.setAttribute("data-ar-gate-g9", "");
    const g9Head = el("div", "ar-card-head");
    const g9TitleWrap = el("div");
    g9TitleWrap.append(
      el("h2", "", "Cổng Gate G9 — Kiểm độ đa dạng 18 góc trên dự án đang mở"),
      el("p", "", "Framework v1.2 yêu cầu bộ 50 hook phủ ≥6/18 nhóm angle và có ít nhất 1 hook thuộc Top-3 angle thắng ngành (Beauty: A10 Trend/POV · A1 Nỗi đau · A15 Routine).")
    );
    const g9Badge = el(
      "span",
      `ar-pill ${g9.totalHooks === 0 ? "is-partial" : g9.passed ? "is-full" : "is-gap"}`,
      g9.totalHooks === 0
        ? "Chưa có hook trong dự án"
        : g9.passed
          ? `GATE G9 · ĐẠT (${g9.coveredCount}/18 góc)`
          : `GATE G9 · CẦN BỔ SUNG (${g9.coveredCount}/18 góc)`
    );
    g9Head.append(g9TitleWrap, g9Badge);
    g9Card.append(g9Head);

    const g9Grid = el("div", "ar-g9-grid");
    const box1 = el("div", "ar-g9-box");
    box1.append(
      el("strong", "", `Độ phủ góc: ${g9.coveredCount} / 18 nhóm`),
      el("span", "", g9.totalHooks > 0 ? `Quét trên ${g9.totalHooks} hook hiện có của dự án. Mục tiêu Gate G9: ≥6/18 góc.` : "Hãy chọn dự án có gói EVG hoặc chạy Bước 3 để kiểm Gate G9 tự động.")
    );
    const box2 = el("div", "ar-g9-box");
    box2.append(
      el("strong", "", g9.hasTop3 ? "Top-3 ngành Beauty: Đã có" : "Top-3 ngành Beauty: Chưa phủ đủ"),
      el("span", "", `Top-3 Beauty volume: ${asArray(data.beauty_top).slice(0, 3).map((b) => `${b.id} (${b.count})`).join(" · ")}`)
    );
    const box3 = el("div", "ar-g9-box");
    box3.append(
      el("strong", "", `4 Family v1.2 còn trống (${g9.missingGaps.length})`),
      el("span", "", g9.missingGaps.length ? g9.missingGaps.map((g) => `${g.id} ${g.short}`).join(" · ") : "Dự án đã chạm đủ 4 family mới v1.2!")
    );
    g9Grid.append(box1, box2, box3);
    g9Card.append(g9Grid);

    if (g9.coveredIds.length) {
      const chipWrap = el("div", "ar-g9-chips");
      g9.coveredIds.forEach((id) => {
        const a = angleById.get(id);
        chipWrap.append(el("span", "ar-pill is-full", `${id} · ${a ? a.short : id}`));
      });
      g9Card.append(chipWrap);
    }
    root.append(g9Card);

    // 5. 5-Agent Pipeline
    const agentsCard = el("section", "ar-card");
    const agentsHead = el("div", "ar-card-head");
    const agentsTitle = el("div");
    agentsTitle.append(
      el("h2", "", "Phân công 5 Agent vận hành vòng Radar 7 ngày"),
      el("p", "", "Vòng học dữ liệu thật hằng tuần (W4): Scout → Curator → Angle Analyst → Framework Auditor → Publisher.")
    );
    agentsHead.append(agentsTitle, el("span", "ar-pill is-full", "5/5 Agent đã chạy mẫu thật"));
    agentsCard.append(agentsHead);

    const agentsGrid = el("div", "ar-agents-grid");
    asArray(data.agents).forEach((ag) => {
      const card = el("article", "ar-agent-card");
      const top = el("div", "ar-agent-top");
      const idBadge = el("span", "ar-agent-id");
      const dot = el("span", "ar-agent-dot");
      dot.style.background = ag.color || "#5ee0a8";
      idBadge.append(dot, document.createTextNode(`${ag.id} · ${ag.codename}`));
      top.append(idBadge, el("span", "ar-pill is-full", ag.status === "done" ? "Đã chạy" : ag.status));

      const dl = el("dl", "ar-agent-meta");
      const rows = [
        ["Nhịp chạy", ag.cadence],
        ["KPI nghiệm thu", ag.kpi],
        ["Bằng chứng đã chạy", ag.proof],
        ["Bàn giao cho", ag.handoff]
      ];
      rows.forEach(([k, v]) => {
        const row = el("div");
        row.append(el("dt", "", k), el("dd", "", v || "—"));
        dl.append(row);
      });

      card.append(top, el("h3", "", ag.name), el("p", "ar-agent-mission", ag.mission), dl);
      agentsGrid.append(card);
    });
    agentsCard.append(agentsGrid);
    root.append(agentsCard);

    // 6. Interactive 18-Angle Chart + Clicked Angle Real Ads Inspector
    const chartCard = el("section", "ar-card");
    const chartHead = el("div", "ar-card-head");
    const chartTitle = el("div");
    chartTitle.append(
      el("h2", "", "Biểu đồ 18 nhóm Angle thắng (bấm 1 dòng xem ad thật)"),
      el("p", "", "Đổi thước đo Win index / Số ad / Top 10% hoặc chuyển sang tập Beauty & Personal Care (117 ad có nhãn).")
    );

    const controls = el("div", "ar-controls");
    // Metric toggle
    const metricSeg = el("div", "ar-seg");
    metricSeg.setAttribute("role", "group");
    metricSeg.setAttribute("aria-label", "Chọn chỉ số biểu đồ");
    [
      ["win_index", "Win index"],
      ["count", "Số ad"],
      ["top10_rate", "Top 10%"]
    ].forEach(([key, label]) => {
      const btn = el("button", state.metric === key ? "is-active" : "", label);
      btn.type = "button";
      btn.dataset.arMetric = key;
      btn.setAttribute("aria-pressed", String(state.metric === key));
      btn.addEventListener("click", () => {
        state.metric = key;
        render();
      });
      metricSeg.append(btn);
    });

    // Scope toggle (All VN vs Beauty)
    const scopeSeg = el("div", "ar-seg");
    scopeSeg.setAttribute("role", "group");
    scopeSeg.setAttribute("aria-label", "Chọn tập thị trường");
    [
      ["all", "Toàn VN"],
      ["beauty", "Beauty"]
    ].forEach(([key, label]) => {
      const btn = el("button", state.scope === key ? "is-active" : "", label);
      btn.type = "button";
      btn.dataset.arScope = key;
      btn.setAttribute("aria-pressed", String(state.scope === key));
      btn.addEventListener("click", () => {
        state.scope = key;
        render();
      });
      scopeSeg.append(btn);
    });

    // Coverage filter
    const covSeg = el("div", "ar-seg");
    covSeg.setAttribute("role", "group");
    covSeg.setAttribute("aria-label", "Lọc theo độ phủ Framework");
    [
      ["all", "Tất cả (18)"],
      ["gap", "Gap (4)"],
      ["partial", "Một phần (8)"],
      ["full", "Đủ (6)"]
    ].forEach(([key, label]) => {
      const btn = el("button", state.coverageFilter === key ? "is-active" : "", label);
      btn.type = "button";
      btn.dataset.arCoverage = key;
      btn.setAttribute("aria-pressed", String(state.coverageFilter === key));
      btn.addEventListener("click", () => {
        state.coverageFilter = key;
        render();
      });
      covSeg.append(btn);
    });

    controls.append(metricSeg, scopeSeg, covSeg);
    chartHead.append(chartTitle, controls);
    chartCard.append(chartHead);

    const visibleAngles = angles
      .filter((a) => (state.coverageFilter === "all" ? true : a.coverage === state.coverageFilter))
      .filter((a) => (state.scope === "beauty" ? Number(a.beauty_count || 0) > 0 : true))
      .slice()
      .sort((a, b) => {
        if (state.scope === "beauty" && state.metric === "count") return (b.beauty_count || 0) - (a.beauty_count || 0);
        if (state.metric === "count") return (b.count || 0) - (a.count || 0);
        if (state.metric === "top10_rate") return (b.top10_rate || 0) - (a.top10_rate || 0);
        return (b.win_index || 0) - (a.win_index || 0);
      });

    if (visibleAngles.length && !visibleAngles.some((a) => a.id === state.selectedAngleId)) {
      state.selectedAngleId = visibleAngles[0].id;
    }

    const maxMetricVal = Math.max(
      1,
      ...visibleAngles.map((a) => {
        if (state.metric === "count") return state.scope === "beauty" ? a.beauty_count || 0 : a.count || 0;
        if (state.metric === "top10_rate") return (a.top10_rate || 0) * 100;
        return a.win_index || 0;
      })
    );

    const chartSplit = el("div", "ar-chart-split");
    const barsWrap = el("div", "ar-bars");
    barsWrap.setAttribute("data-ar-bars", "");
    visibleAngles.forEach((angle) => {
      const rawVal =
        state.metric === "count"
          ? state.scope === "beauty"
            ? angle.beauty_count || 0
            : angle.count || 0
          : state.metric === "top10_rate"
            ? Math.round((angle.top10_rate || 0) * 100)
            : angle.win_index || 0;
      const pctWidth = Math.max(6, Math.round((rawVal / maxMetricVal) * 100));
      const row = el("button", `ar-bar-row${angle.id === state.selectedAngleId ? " is-selected" : ""}`);
      row.type = "button";
      row.dataset.arAngleRow = angle.id;
      row.setAttribute("aria-pressed", String(angle.id === state.selectedAngleId));
      row.addEventListener("click", () => {
        state.selectedAngleId = angle.id;
        render();
      });

      const track = el("span", "ar-bar-track");
      const fill = el("span", `ar-bar-fill is-${angle.coverage || "full"}`);
      fill.style.width = `${pctWidth}%`;
      track.append(fill);

      const displayVal =
        state.metric === "count"
          ? `${rawVal} ad`
          : state.metric === "top10_rate"
            ? `${rawVal}%`
            : `${rawVal}`;

      row.append(
        el("span", "ar-bar-code", angle.id),
        el("span", "ar-bar-name", angle.name),
        track,
        el("span", "ar-bar-val", displayVal),
        el("span", `ar-pill is-${angle.coverage || "full"}`, COVERAGE_LABELS[angle.coverage] || angle.coverage)
      );
      barsWrap.append(row);
    });

    // Selected Angle Inspector
    const selected = angleById.get(state.selectedAngleId) || visibleAngles[0] || angles[0];
    const detail = el("aside", "ar-detail");
    detail.setAttribute("data-ar-detail", "");
    if (selected) {
      const dHead = el("div", "ar-detail-head");
      const dTitleWrap = el("div");
      dTitleWrap.append(
        el("span", `ar-pill is-${selected.coverage || "full"}`, `${selected.id} · ${COVERAGE_LABELS[selected.coverage] || selected.coverage}`),
        el("h3", "", selected.name)
      );
      const copyBtn = el("button", "ar-btn is-primary", "Chép brief góc này");
      copyBtn.type = "button";
      copyBtn.dataset.arCopyAngle = selected.id;
      copyBtn.addEventListener("click", () => {
        const text = buildCopyBrief(selected);
        navigator.clipboard?.writeText(text).then(() => {
          copyBtn.textContent = "Đã chép brief";
          setTimeout(() => {
            copyBtn.textContent = "Chép brief góc này";
          }, 1400);
        }).catch(() => {});
      });
      dHead.append(dTitleWrap, copyBtn);

      const stats = el("div", "ar-detail-stats");
      [
        ["Win index", `${selected.win_index}/100`],
        ["Số ad VN", `${selected.count} (${selected.beauty_count} Beauty)`],
        ["Avg CTR", formatCtr(selected.avg_ctr)],
        ["Median Like", formatNumber(selected.median_like)]
      ].forEach(([label, val]) => {
        const st = el("div", "ar-stat-mini");
        st.append(el("span", "", label), el("strong", "", val));
        stats.append(st);
      });

      const covNote = el("p", "ar-detail-desc");
      covNote.append(
        el("strong", "", "Đối chiếu Framework: "),
        document.createTextNode(selected.coverage_note || "—")
      );

      const mixChips = el("div", "ar-g9-chips");
      asArray(selected.industry_mix).forEach((mix) => {
        mixChips.append(el("span", "ar-pill", `${mix.name} (${mix.count})`));
      });

      const exList = el("div", "ar-detail-examples");
      exList.append(el("strong", "", `Ad thật tiêu biểu (${asArray(selected.examples).length})`));
      asArray(selected.examples).forEach((ex) => {
        const exCard = el("article", "ar-ex-card");
        const thumb = el("div", "ar-ex-thumb");
        if (isSafeThumb(ex.cover)) {
          const img = document.createElement("img");
          img.src = ex.cover;
          img.alt = clean(ex.title, `Ad ${ex.id}`).slice(0, 80);
          img.loading = "lazy";
          thumb.append(img);
        } else {
          thumb.textContent = `${selected.id}\n${clean(ex.industry, "VN")}`;
        }

        const body = el("div", "ar-ex-body");
        body.append(el("p", "ar-ex-title", ex.title || `Ad #${ex.id}`));
        const meta = el("div", "ar-ex-meta");
        meta.append(
          el("span", "", ex.industry || "VN"),
          el("span", "", `· ${formatNumber(ex.like)} like`),
          el("span", "", `· CTR ${formatCtr(ex.ctr)}`),
          el("span", "", `· ${formatDuration(ex.duration)}`)
        );
        body.append(meta);
        if (isSafeExternalUrl(ex.ad_url)) {
          const link = el("a", "ar-ex-link", "Mở TikTok Creative Center ↗");
          link.href = ex.ad_url;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          body.append(link);
        }
        exCard.append(thumb, body);
        exList.append(exCard);
      });

      detail.append(dHead, el("p", "ar-detail-desc", selected.desc), stats, covNote, mixChips, exList);
    }

    chartSplit.append(barsWrap, detail);
    chartCard.append(chartSplit);
    root.append(chartCard);

    // 7. Top Ads Gallery with Local Thumbnails
    const galCard = el("section", "ar-card");
    const galHead = el("div", "ar-card-head");
    const galTitle = el("div");
    galTitle.append(
      el("h2", "", "Thư viện Top Ads thật (ảnh thumbnail tải cục bộ)"),
      el("p", "", "60 ad nổi bật nhất trong tập tiếng Việt — lọc theo ngành, theo góc angle hoặc tìm từ khóa tiêu đề/hashtag.")
    );

    const galFilters = el("div", "ar-gallery-filters");
    const indSelect = document.createElement("select");
    indSelect.setAttribute("aria-label", "Lọc Top Ads theo ngành");
    indSelect.append(new Option("Tất cả ngành", "all"));
    const industries = [...new Set(asArray(data.top_ads).map((x) => clean(x.industry)).filter(Boolean))].sort();
    industries.forEach((ind) => indSelect.append(new Option(ind, ind)));
    indSelect.value = state.galleryIndustry;
    indSelect.addEventListener("change", () => {
      state.galleryIndustry = indSelect.value;
      state.galleryLimit = 12;
      render();
    });

    const angSelect = document.createElement("select");
    angSelect.setAttribute("aria-label", "Lọc Top Ads theo nhóm angle");
    angSelect.append(new Option("Tất cả 18 góc angle", "all"));
    angles.forEach((a) => angSelect.append(new Option(`${a.id} · ${a.short}`, a.id)));
    angSelect.value = state.galleryAngle;
    angSelect.addEventListener("change", () => {
      state.galleryAngle = angSelect.value;
      state.galleryLimit = 12;
      render();
    });

    const searchInput = document.createElement("input");
    searchInput.type = "search";
    searchInput.placeholder = "Tìm tiêu đề, hashtag…";
    searchInput.value = state.gallerySearch;
    searchInput.setAttribute("aria-label", "Tìm kiếm Top Ads");
    searchInput.addEventListener("input", () => {
      state.gallerySearch = searchInput.value;
      state.galleryLimit = 12;
      render();
    });

    galFilters.append(indSelect, angSelect, searchInput);
    galHead.append(galTitle, galFilters);
    galCard.append(galHead);

    const q = state.gallerySearch.trim().toLowerCase();
    const filteredAds = asArray(data.top_ads).filter((ad) => {
      if (state.galleryIndustry !== "all" && ad.industry !== state.galleryIndustry) return false;
      if (state.galleryAngle !== "all" && !asArray(ad.pos).includes(state.galleryAngle)) return false;
      if (q && !`${ad.title || ""} ${ad.industry || ""} ${asArray(ad.pos).join(" ")}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const galGrid = el("div", "ar-gallery-grid");
    galGrid.setAttribute("data-ar-gallery", "");
    filteredAds.slice(0, state.galleryLimit).forEach((ad) => {
      const card = el("article", "ar-ad-card");
      const media = el("div", "ar-ad-media");
      if (isSafeThumb(ad.cover)) {
        const img = document.createElement("img");
        img.src = ad.cover;
        img.alt = clean(ad.title, `Top Ad ${ad.id}`).slice(0, 80);
        img.loading = "lazy";
        media.append(img);
      }
      media.append(
        el("span", "ar-ad-win-badge", `Win ${Math.round((ad.win || 0) * 100)}`),
        el("span", "ar-ad-dur-badge", formatDuration(ad.duration))
      );

      const body = el("div", "ar-ad-body");
      const topPart = el("div");
      topPart.append(el("p", "ar-ad-title", ad.title || `Ad #${ad.id}`));
      const tags = el("div", "ar-ad-tags");
      tags.append(el("span", "ar-tag", ad.industry || "VN"));
      asArray(ad.pos).forEach((code) => tags.append(el("span", "ar-tag", code)));
      topPart.append(tags);

      const foot = el("div", "ar-ad-foot");
      foot.append(el("span", "", `${formatNumber(ad.like)} like · CTR ${formatCtr(ad.ctr)}`));
      if (isSafeExternalUrl(ad.ad_url)) {
        const link = el("a", "ar-ex-link", "Xem ↗");
        link.href = ad.ad_url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        foot.append(link);
      }
      body.append(topPart, foot);
      card.append(media, body);
      galGrid.append(card);
    });
    if (!filteredAds.length) {
      galGrid.append(el("p", "empty-state", "Không có ad nào khớp bộ lọc hiện tại."));
    }
    galCard.append(galGrid);

    if (filteredAds.length > state.galleryLimit) {
      const moreRow = el("div", "ar-actions-row");
      const moreBtn = el("button", "ar-btn", `Xem thêm (${filteredAds.length - state.galleryLimit} ad còn lại)`);
      moreBtn.type = "button";
      moreBtn.addEventListener("click", () => {
        state.galleryLimit = Math.min(filteredAds.length, state.galleryLimit + 16);
        render();
      });
      moreRow.append(moreBtn);
      galCard.append(moreRow);
    }
    root.append(galCard);

    // 8. Media Duration Pattern + Framework v1.2 Proposals Split
    const bottomSplit = el("div", "ar-bottom-split");

    // Left: Media Duration Pattern
    const mediaCard = el("section", "ar-card");
    const mediaHead = el("div", "ar-card-head");
    const mediaTitle = el("div");
    mediaTitle.append(
      el("h2", "", "Mẫu media theo độ dài (VN 180 ngày)"),
      el("p", "", "Ad ≤15s đạt Win index cao nhất (54) và giảm dần tới >60s (39) — ưu tiên test đoạn ngắn 15s trước khi dựng clip dài.")
    );
    mediaHead.append(mediaTitle);
    mediaCard.append(mediaHead);

    const durList = el("div", "ar-duration-list");
    asArray(data.media_patterns).forEach((pat) => {
      const winScore = Math.round((pat.avg_win || 0) * 100);
      const row = el("div", "ar-dur-row");
      const track = el("div", "ar-dur-track");
      const fill = el("span", "ar-dur-fill");
      fill.style.width = `${Math.min(100, Math.round((winScore / 60) * 100))}%`;
      track.append(fill);
      row.append(
        el("span", "ar-dur-label", pat.bucket),
        track,
        el("span", "ar-dur-stat", `Win ${winScore} · ${pat.count} ad`)
      );
      durList.append(row);
    });
    mediaCard.append(durList);
    bottomSplit.append(mediaCard);

    // Right: Framework v1.2 5 Proposals (W1-W5)
    const propCard = el("section", "ar-card");
    const propHead = el("div", "ar-card-head");
    const propTitle = el("div");
    propTitle.append(
      el("h2", "", "5 nâng cấp Framework v1.2 (W1 → W5)"),
      el("p", "", fw.verdict || "6/18 phủ đủ · 8/18 phủ một phần · 4/18 gap.")
    );
    propHead.append(propTitle, el("span", "ar-pill is-gap", "4 family mới"));
    propCard.append(propHead);

    const propList = el("div", "ar-proposals");
    asArray(fw.proposed_v12).forEach((item) => {
      const row = el("article", "ar-proposal-item");
      const body = el("div");
      body.append(el("strong", "", item.title), el("p", "", item.detail));
      row.append(el("span", "ar-proposal-id", item.id), body);
      propList.append(row);
    });
    propCard.append(propList);
    bottomSplit.append(propCard);
    root.append(bottomSplit);

    // 9. Full 18-Angle Framework Coverage Matrix Table
    const matCard = el("section", "ar-card");
    const matHead = el("div", "ar-card-head");
    const matTitle = el("div");
    matTitle.append(
      el("h2", "", "Ma trận đối chiếu 18 nhóm Angle ↔ Framework v1.1 / v1.2"),
      el("p", "", "Nhìn nhanh nhóm nào đã đủ (6), nhóm nào cần vá thêm visual template (8) và 4 khoảng trống cần bổ sung ngay vào S3.")
    );
    matHead.append(matTitle);
    matCard.append(matHead);

    const tableWrap = el("div", "ar-matrix-wrap");
    const table = el("table", "ar-matrix-table");
    const thead = document.createElement("thead");
    const headTr = document.createElement("tr");
    ["Mã", "Nhóm Angle", "Số ad", "Beauty", "Win", "Độ phủ", "Ghi chú khoảng trống"].forEach((h) => {
      headTr.append(el("th", "", h));
    });
    thead.append(headTr);
    const tbody = document.createElement("tbody");
    angles.forEach((a) => {
      const tr = document.createElement("tr");
      tr.append(
        el("td", "", a.id),
        el("td", "", a.name),
        el("td", "", String(a.count)),
        el("td", "", String(a.beauty_count)),
        el("td", "", String(a.win_index)),
        (() => {
          const td = document.createElement("td");
          td.append(el("span", `ar-pill is-${a.coverage || "full"}`, COVERAGE_LABELS[a.coverage] || a.coverage));
          return td;
        })(),
        el("td", "", a.coverage_note || "—")
      );
      tbody.append(tr);
    });
    table.append(thead, tbody);
    tableWrap.append(table);
    matCard.append(tableWrap);
    root.append(matCard);
  }

  async function loadData(force = false) {
    if (state.data && !force) return render();
    if (state.loading) return;
    state.loading = true;
    state.error = "";
    render();
    try {
      let loaded = null;
      try {
        const liveRes = await fetch("/api/integrations/angle-radar", { credentials: "same-origin" });
        if (liveRes.ok) {
          const livePayload = await liveRes.json();
          if (livePayload?.source === "d1_live" && livePayload?.data) {
            loaded = livePayload.data;
            state.dataSource = "d1_live";
          }
        }
      } catch {
        // Fall back to static winning-angles.json when local preview has no D1 endpoint.
      }
      if (!loaded) {
        const res = await fetch("/winning-angles.json", { credentials: "same-origin" });
        if (!res.ok) throw new Error(`Không tải được winning-angles.json (HTTP ${res.status}).`);
        loaded = await res.json();
        state.dataSource = "static_snapshot";
      }
      state.data = loaded;
    } catch (err) {
      state.error = err?.message || "Lỗi tải dữ liệu Winning Angle Radar VN.";
    } finally {
      state.loading = false;
      render();
    }
  }

  window.addEventListener("studio:view-changed", (event) => {
    if (event.detail?.view === "angles") loadData();
  });
  window.addEventListener("workflow:snapshot", (event) => {
    state.projectId = event.detail?.projectId || "";
    state.snapshot = event.detail?.snapshot || null;
    if (state.data) render();
  });
  window.addEventListener("workflow:evg-handoffs", (event) => {
    if (event.detail?.projectId !== state.projectId) return;
    state.evgHandoffs = asArray(event.detail?.handoffs);
    if (state.data) render();
  });

  if (new URLSearchParams(location.search).get("view") === "angles") {
    loadData();
  }
})();
