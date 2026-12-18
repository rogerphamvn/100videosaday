(() => {
  const state = {
    projectId: null,
    loading: false,
    error: null,
    masterPlan: null,
    selectedSku: "all",
    selectedPhaseIdx: 0,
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
      const res = await fetch(`/api/brand-plan?projectId=${encodeURIComponent(projectId)}`, {
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || data.error || `HTTP ${res.status}`);
      state.masterPlan = data.masterPlan || null;
    } catch (err) {
      state.error = err.message || "Không tải được Brand Performance Plan.";
    } finally {
      state.loading = false;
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
    heroActions.append(btnImport, btnApprove);
    hero.append(heroLeft, heroActions);
    wrap.append(hero);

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
      addBlock("1. Định danh SKU & Unit Economics", [
        `${p.skuName} · Verdict: ${p.verdict}`,
        `Giá bán: ${vndFull(ue.retailPriceVnd)} · COGS: ${vndFull(ue.cogsVnd)} · Biến phí khác: ${vndFull(ue.otherVarVnd)}`,
        `Phí sàn (${ue.platformFeePct}%): ${vndFull(ue.platformFeeVnd)} · CM_Pre: ${ue.cmPrePct}% (${vndFull(ue.cmPreVnd)})`,
        `CM_On_Platform: ${ue.cmOnPlatformPct}% (${vndFull(ue.cmOnPlatformVnd)}) · Lãi ròng mục tiêu ${ue.targetNetPct}% (${vndFull(ue.targetNetVnd)}) → Trần MKT/đơn: ${vndFull(ue.allowableMktPerOrderVnd)}`
      ]);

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

    mount.append(wrap);
  }

  window.BrandPerformanceUI = {
    refresh: fetchPlan,
    render
  };
})();
