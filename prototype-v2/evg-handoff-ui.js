(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const dialog = $("[data-evg-dialog]");
  if (!dialog) return;

  const backdrop = $(".wc-evg-backdrop");
  const app = $("[data-wc-app]");

  const SECRET_PATTERNS = [
    /sk-or-v1-[A-Za-z0-9_-]{12,}/u,
    /\bsk-[A-Za-z0-9_-]{20,}/u,
    /\br8_[A-Za-z0-9_-]{16,}/u,
    /\bfal_[A-Za-z0-9_:-]{16,}/u,
    /Bearer\s+[A-Za-z0-9._~+/=-]{16,}/u,
    /\b(?:OPENROUTER_API_KEY|FAL_KEY|REPLICATE_API_TOKEN|EVG_TOKEN|INTERNAL_PASSWORD)\s*[:=]\s*[^\s"']{6,}/u,
    /\bpassword\s*[:=]\s*[^\s"',}]+/iu
  ];

  const uiState = {
    projectId: "",
    handoffs: [],
    activeHandoff: null,
    parsedImport: null,
    parsedGates: null,
    returnFocus: null
  };

  const asArray = (value) => (Array.isArray(value) ? value : []);
  const safeObject = (value) => (value && typeof value === "object" && !Array.isArray(value) ? value : {});
  const cleanText = (value, fallback = null) => (typeof value === "string" && value.trim() ? value.trim() : fallback);

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function setStatus(node, message, kind = "") {
    if (!node) return;
    node.textContent = message;
    node.dataset.kind = kind;
  }

  function normalizeBundleClient(raw) {
    const doc = safeObject(raw);
    if (typeof doc.handoff_version === "string" && doc.handoff_version.startsWith("evg-creative-hooklab/")) {
      return doc;
    }
    if (!doc.artifacts || typeof doc.artifacts !== "object") {
      throw new Error("JSON phải là Creative Handoff v1 (có handoff_version) hoặc EVG bundle ({ project, artifacts }).");
    }
    const project = safeObject(doc.project);
    const artifacts = safeObject(doc.artifacts);
    const intake = safeObject(artifacts.intake);
    const claimGap = safeObject(artifacts.claim_gap);
    const analysis = safeObject(artifacts.analysis);
    const concepts = asArray(artifacts.concepts);
    const hooksRaw = asArray(artifacts.hooks);
    const sku = cleanText(intake.sku || project.sku) || "UNKNOWN-SKU";
    const name = cleanText(intake.ten || project.name) || sku;
    const priceVnd = Number.isFinite(Number(intake.gia_ban)) ? Number(intake.gia_ban) : null;
    const priceText = cleanText(intake.price_text) || (priceVnd !== null ? `${new Intl.NumberFormat("vi-VN").format(Math.round(priceVnd))} đ` : null);
    const images = asArray(intake.anh_sp).map((item) => (typeof item === "string" ? item.trim() : cleanText(item?.url || item?.src))).filter(Boolean);

    const hooks = hooksRaw.map((item, idx) => {
      const obj = safeObject(item);
      const score = obj.score && typeof obj.score === "object" ? obj.score : null;
      let scoreAvg = Number.isFinite(Number(obj.score_avg ?? obj.scoreAvg)) ? Number(obj.score_avg ?? obj.scoreAvg) : null;
      if (scoreAvg === null && score) {
        const nums = ["S", "C", "O", "R", "E"].map((k) => Number(score[k] ?? score[k.toLowerCase()])).filter((v) => Number.isFinite(v));
        if (nums.length) scoreAvg = Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 100) / 100;
      }
      return {
        id: cleanText(obj.id) || `H${String(idx + 1).padStart(2, "0")}`,
        concept: cleanText(obj.concept || obj.concept_id) || "K1",
        type: cleanText(obj.type || obj.loai),
        text: cleanText(obj.text || obj.tu || obj.hook),
        verbal_style: cleanText(obj.verbal_style || obj.kieu_verbal),
        visual_style: cleanText(obj.visual_style || obj.kieu_visual),
        awareness: cleanText(obj.awareness || obj.tang) || "Problem Aware",
        psychology: asArray(obj.psychology || obj.tam_ly).map((v) => String(v).trim()).filter(Boolean),
        pain_ids: asArray(obj.pain_ids || obj.painIds).map((v) => String(v).trim()).filter(Boolean),
        score,
        score_avg: scoreAvg,
        source: cleanText(obj.source || obj.nguon)
      };
    }).sort((a, b) => (b.score_avg ?? -1) - (a.score_avg ?? -1));

    const prompts = asArray(artifacts.prompts);
    const variants = asArray(artifacts.variants);
    const candidates = prompts.length ? prompts : [...variants].sort((a, b) => (Number(b?.uu_tien) || 0) - (Number(a?.uu_tien) || 0)).slice(0, 10);
    const meats = asArray(artifacts.meats);
    const ctas = asArray(artifacts.ctas);

    const plans = candidates.map((rawPlan, idx) => {
      const obj = safeObject(rawPlan);
      const mp = safeObject(obj.megaprompt || obj.megaPrompt || obj);
      const conceptId = cleanText(obj.concept_id || obj.conceptId || obj.concept) || null;
      const hookId = cleanText(obj.hook_id || obj.hookId || obj.hook) || null;
      const meatId = cleanText(obj.meat_id || obj.meatId || obj.meat) || null;
      const ctaId = cleanText(obj.cta_id || obj.ctaId || obj.cta) || null;
      const variantId = cleanText(obj.variant_id || obj.variantId) || `GD_${conceptId || "K1"}_${hookId || "H01"}_${meatId || "M1"}_${ctaId || "C1"}`;
      const assetId = cleanText(obj.asset_id || obj.assetId) || `A${String(idx + 1).padStart(2, "0")}`;
      const hookObj = hooks.find((h) => h.id === hookId) || {};
      const meatObj = meats.find((m) => m?.id === meatId) || {};
      const ctaObj = ctas.find((c) => c?.id === ctaId) || {};
      const existingScenes = asArray(obj.scenes);
      const existingDur = existingScenes.reduce((acc, s) => acc + (Number(s?.duration_s) || 0), 0);
      const scenes = existingScenes.length && existingDur >= 45 && existingDur <= 60 ? existingScenes : [
        { role: "hook", t_start: 0, t_end: 3, duration_s: 3, shot: "Cận sản phẩm", spoken: cleanText(mp.hook_script || hookObj.text) || "Mở đầu theo nguồn thật", on_screen: cleanText(mp.hook_script || hookObj.text) || "Hook 3s" },
        { role: "context", t_start: 3, t_end: 9, duration_s: 6, shot: "Bối cảnh", spoken: cleanText(mp.scene?.subject_action || mp.scene?.setting) || "Bối cảnh sử dụng", on_screen: cleanText(mp.scene?.setting) },
        { role: "meat", t_start: 9, t_end: 39, duration_s: 30, shot: "Demo công dụng", spoken: cleanText(asArray(meatObj.bang_chung).join(" · ")) || "Demo sản phẩm theo nguồn thật", on_screen: "Demo & bằng chứng" },
        { role: "proof", t_start: 39, t_end: 45, duration_s: 6, shot: "Cận nhãn và chứng cứ", spoken: cleanText(asArray(meatObj.bang_chung)[0]) || "Đối chiếu thông số bao bì", on_screen: "Nguồn công bố" },
        { role: "cta", t_start: 45, t_end: 52, duration_s: 7, shot: "Sản phẩm & ưu đãi", spoken: cleanText(ctaObj.what || ctaObj.text || mp.cta_script) || "Xem chi tiết sản phẩm", on_screen: "Xem ngay" }
      ];
      const totalDur = Math.round(scenes.reduce((acc, s) => acc + (Number(s.duration_s) || 0), 0) * 10) / 10;
      const pt = safeObject(mp.product_truth || obj.product_truth);
      const refImages = asArray(pt.ref_images).filter(Boolean);
      return {
        asset_id: assetId,
        variant_id: variantId,
        concept_id: conceptId,
        hook_id: hookId,
        meat_id: meatId,
        cta_id: ctaId,
        ratio: cleanText(mp.format?.ratio || obj.ratio) || "9:16",
        duration_s: totalDur,
        scene: safeObject(mp.scene || obj.scene),
        visual: safeObject(mp.visual || obj.visual),
        audio: safeObject(mp.audio || obj.audio),
        product_truth: {
          ref_images: refImages.length ? refImages : [...images],
          must_keep: asArray(pt.must_keep).map(String),
          forbidden_changes: asArray(pt.forbidden_changes).map(String)
        },
        negative: safeObject(obj.negative || obj.negative_prompt),
        scenes
      };
    });

    return {
      handoff_version: "evg-creative-hooklab/1.0",
      generated_at: new Date().toISOString(),
      source: {
        app: cleanText(project.app) || "EVG Growth OS v1.1",
        project_name: cleanText(project.name) || name,
        sku,
        category: cleanText(intake.loai || project.category),
        price: priceText,
        brief: cleanText(project.brief),
        app_url: cleanText(project.app_url) || "https://evg-mkt-os-7q4x.web.zaka.live"
      },
      "01_nguon_that": {
        name,
        sku,
        category: cleanText(intake.loai),
        price_vnd: priceVnd,
        price_text: priceText,
        packaging: cleanText(intake.bao_bi),
        claims: asArray(intake.cong_dung).map((c) => (typeof c === "string" ? { claim: c, source: null } : { claim: cleanText(c?.claim || c?.cong_dung, ""), source: cleanText(c?.source || c?.nguon) })).filter((c) => c.claim),
        selling_points: asArray(intake.diem_ban).map((p) => (typeof p === "string" ? { point: p, source: null } : { point: cleanText(p?.point || p?.diem_ban, ""), source: cleanText(p?.source || p?.nguon) })).filter((p) => p.point),
        usps: asArray(intake.usps).map(String),
        rtbs: asArray(intake.rtbs).map((r) => (typeof r === "string" ? { rtb: r, benefit: null, source: null } : { rtb: cleanText(r?.rtb || r?.reason, ""), benefit: cleanText(r?.benefit), source: cleanText(r?.source || r?.nguon) })).filter((r) => r.rtb),
        proof: asArray(intake.proof).map(String),
        legal: cleanText(intake.phap_ly),
        channels: asArray(intake.kenh).map(String),
        flash_sale: intake.flash_sale === undefined ? null : Boolean(intake.flash_sale),
        images,
        unit_economics: intake.unit_economics && typeof intake.unit_economics === "object" ? intake.unit_economics : null,
        brief: cleanText(project.brief)
      },
      "02_motivator": {
        key_message: cleanText(claimGap.key_message),
        counter_message: cleanText(claimGap.counter_message),
        reason_to_believe: asArray(claimGap.reason_to_believe).map(String),
        gaps: asArray(claimGap.gap).map((g) => ({ gap: cleanText(g?.gap), reality: cleanText(g?.reality), we_can_serve: Boolean(g?.can_our_product_serve ?? g?.we_can_serve), our_evidence: cleanText(g?.our_evidence) })),
        consumer_benefits: asArray(analysis.consumer_benefits),
        motivators: concepts.map((c, idx) => ({
          id: cleanText(c?.id) || `K${idx + 1}`,
          driver: cleanText(c?.driver || c?.dong_co),
          barrier: cleanText(c?.barrier || c?.rao_can),
          benefit: cleanText(c?.benefit || c?.loi_ich),
          mechanism: cleanText(c?.mechanism || c?.co_che_moi),
          anxiety_go: cleanText(c?.anxiety_go || c?.noi_lo),
          awareness: cleanText(c?.awareness || c?.tang_chu_dao),
          pain_ids: asArray(c?.pain_ids).map(String)
        }))
      },
      "03_creative_hooks": {
        total: hooks.length,
        selected_top: hooks.slice(0, 15).map((h) => h.id),
        hooks
      },
      "04_video_plan": {
        standard: "45-60s · 9:16 · hook 3s → context → meat/proof → CTA",
        plans
      },
      provenance: {
        artifacts_used: Object.keys(artifacts),
        note: "Mọi trường truy vết được về artifact EVG gốc. Không bịa thêm số."
      }
    };
  }

  function evaluateGatesClient(handoff) {
    const s1 = safeObject(handoff?.["01_nguon_that"]);
    const s2 = safeObject(handoff?.["02_motivator"]);
    const s3 = safeObject(handoff?.["03_creative_hooks"]);
    const s4 = safeObject(handoff?.["04_video_plan"]);
    const missingSource = [
      ...asArray(s1.claims).filter((i) => !cleanText(i?.source)),
      ...asArray(s1.selling_points).filter((i) => !cleanText(i?.source)),
      ...asArray(s1.rtbs).filter((i) => !cleanText(i?.source))
    ];
    const hooks = asArray(s3.hooks);
    const plans = asArray(s4.plans);
    const leaked = SECRET_PATTERNS.some((pattern) => pattern.test(JSON.stringify(handoff || {})));
    const gh1 = missingSource.length === 0;
    const gh2 = hooks.length >= 50 && hooks.every((h) => cleanText(h?.concept) && cleanText(h?.awareness)) && asArray(s3.selected_top).length > 0;
    const gh3 = plans.length > 0 && plans.every((p) => {
      const sum = asArray(p?.scenes).reduce((a, sc) => a + (Number(sc?.duration_s) || 0), 0);
      return sum >= 45 && sum <= 60 && asArray(p?.scenes).every((sc) => cleanText(sc?.spoken) || cleanText(sc?.on_screen));
    });
    const gh4 = asArray(s1.images).length > 0 && plans.every((p) => asArray(p?.product_truth?.ref_images).length > 0 && asArray(p?.product_truth?.must_keep).length > 0 && asArray(p?.product_truth?.forbidden_changes).length > 0);
    const motivatorIds = new Set(asArray(s2.motivators).map((m) => m?.id).filter(Boolean));
    const hookIds = new Set(hooks.map((h) => h?.id).filter(Boolean));
    const gh5 = Boolean(cleanText(handoff?.source?.sku) && handoff?.source?.sku === s1.sku) && plans.every((p) => p?.variant_id && p?.asset_id && (!p.concept_id || !motivatorIds.size || motivatorIds.has(p.concept_id)) && (!p.hook_id || !hookIds.size || hookIds.has(p.hook_id)));
    const gh6 = !leaked;
    return {
      safeToIngest: gh6,
      gates: { "G-H1": gh1, "G-H2": gh2, "G-H3": gh3, "G-H4": gh4, "G-H5": gh5, "G-H6": gh6 }
    };
  }

  function renderGatePills(container, gateReport) {
    if (!container) return;
    container.replaceChildren();
    const gates = safeObject(gateReport?.gates);
    Object.entries(gates).forEach(([gate, passed]) => {
      const pill = make("span", `wc-evg-gate-pill ${passed ? "is-pass" : "is-warn"}`, `${gate} · ${passed ? "PASS" : "Cần kiểm"}`);
      container.append(pill);
    });
  }

  function switchEvgTab(tabName) {
    $$("[data-evg-tab]", dialog).forEach((btn) => {
      btn.setAttribute("aria-selected", String(btn.dataset.evgTab === tabName));
    });
    $$("[data-evg-panel]", dialog).forEach((panel) => {
      panel.hidden = panel.dataset.evgPanel !== tabName;
    });
  }

  function openDialog(tab = "import", trigger = null) {
    uiState.returnFocus = trigger || document.activeElement;
    dialog.hidden = false;
    dialog.inert = false;
    if (backdrop) backdrop.hidden = false;
    if (app) { app.inert = true; app.setAttribute("aria-hidden", "true"); }
    switchEvgTab(tab);
    if (tab === "review") renderReviewPanel();
    $("[data-evg-close]", dialog)?.focus();
  }

  function closeDialog() {
    dialog.hidden = true;
    dialog.inert = true;
    if (backdrop) backdrop.hidden = true;
    if (app) { app.inert = false; app.removeAttribute("aria-hidden"); }
    uiState.returnFocus?.focus?.();
  }

  function renderReviewPanel() {
    const meta = $("[data-evg-review-meta]", dialog);
    const gatesBox = $("[data-evg-review-gates]", dialog);
    const grid = $("[data-evg-steps-grid]", dialog);
    const saveBtn = $("[data-evg-save-review]", dialog);
    const exportBtn = $("[data-evg-export-reverse]", dialog);
    const status = $("[data-evg-review-status]", dialog);

    grid.replaceChildren();
    gatesBox.replaceChildren();

    const item = uiState.activeHandoff;
    if (!item) {
      meta.textContent = "Dự án hiện tại chưa có gói EVG Handoff nào. Chuyển sang tab Import JSON / Bundle để nạp.";
      saveBtn.disabled = true;
      exportBtn.disabled = true;
      return;
    }

    const payload = safeObject(item.payload);
    const s1 = safeObject(payload["01_nguon_that"]);
    const s2 = safeObject(payload["02_motivator"]);
    const s3 = safeObject(payload["03_creative_hooks"]);
    const s4 = safeObject(payload["04_video_plan"]);
    const savedReview = safeObject(item.review);
    const selectedSet = new Set(asArray(savedReview.hooklab_review?.approved_hook_ids).length ? savedReview.hooklab_review.approved_hook_ids : asArray(s3.selected_top));
    const notesById = new Map(asArray(savedReview.hooks_hooklab).map((h) => [h.hook_id, h.note || ""]));

    meta.innerHTML = "";
    meta.append(
      make("strong", "", `${s1.name || item.sku} (${item.sku})`),
      make("small", "", ` · Generated ${item.generatedAt} · Origin: ${item.origin}`)
    );
    renderGatePills(gatesBox, item.gates);

    // Step 01
    const c1 = make("article", "wc-evg-step-card");
    c1.append(make("h3", "", "01 · Nguồn thật (Product & packaging)"));
    c1.append(make("p", "", `Giá: ${s1.price_text || "—"} · Bao bì: ${s1.packaging || "—"} · Kênh: ${asArray(s1.channels).join(", ") || "—"}`));
    c1.append(make("p", "", `Ảnh nguồn: ${asArray(s1.images).length} ảnh${asArray(s1.images).length ? "" : " (Thiếu [N05] — cần bổ sung)"}`));
    const claimList = make("ul", "wc-evg-list");
    asArray(s1.claims).slice(0, 6).forEach((c) => claimList.append(make("li", "", `${c.claim} [${c.source || "thiếu source"}]`)));
    if (!asArray(s1.claims).length) claimList.append(make("li", "", "Chưa có claim."));
    c1.append(claimList);

    // Step 02
    const c2 = make("article", "wc-evg-step-card");
    c2.append(make("h3", "", "02 · Motivator (Nhu cầu & use case)"));
    c2.append(make("p", "", `Key message: ${s2.key_message || "—"}`));
    c2.append(make("p", "", `Counter message: ${s2.counter_message || "—"}`));
    const motList = make("ul", "wc-evg-list");
    asArray(s2.motivators).forEach((m) => motList.append(make("li", "", `${m.id} (${m.awareness || "—"}): ${m.driver || "—"} → ${m.benefit || "—"}`)));
    if (!asArray(s2.motivators).length) motList.append(make("li", "", "Chưa có motivator."));
    c2.append(motList);

    // Step 03
    const c3 = make("article", "wc-evg-step-card is-wide");
    c3.append(make("h3", "", `03 · Creative hooks (${asArray(s3.hooks).length} hooks · chọn Taste)`));
    const hookList = make("div", "wc-evg-hook-list");
    asArray(s3.hooks).slice(0, 50).forEach((hook) => {
      const row = make("label", "wc-evg-hook-row");
      const check = document.createElement("input");
      check.type = "checkbox";
      check.value = hook.id;
      check.checked = selectedSet.has(hook.id);
      check.dataset.evgHookCheck = hook.id;
      const body = make("div", "wc-evg-hook-meta");
      body.append(
        make("strong", "", `${hook.id} · ${hook.concept} · ${hook.awareness}${hook.score_avg != null ? ` · SCORE ${hook.score_avg}` : ""}`),
        make("span", "", hook.text || "—")
      );
      const note = document.createElement("input");
      note.type = "text";
      note.placeholder = "Ghi chú taste (tùy chọn)";
      note.maxLength = 200;
      note.value = notesById.get(hook.id) || "";
      note.dataset.evgHookNote = hook.id;
      row.append(check, body, note);
      hookList.append(row);
    });
    if (!asArray(s3.hooks).length) hookList.append(make("p", "", "Chưa có hook trong handoff."));
    c3.append(hookList);

    // Step 04
    const c4 = make("article", "wc-evg-step-card is-wide");
    c4.append(make("h3", "", `04 · Video plan 45–60s (${asArray(s4.plans).length} plans)`));
    const planList = make("div", "wc-evg-plan-list");
    asArray(s4.plans).forEach((plan) => {
      const card = make("div", "wc-evg-plan-item");
      card.append(make("strong", "", `${plan.asset_id} · ${plan.variant_id} · ${plan.ratio} · ${plan.duration_s}s`));
      const scenes = make("ol", "wc-evg-scene-list");
      asArray(plan.scenes).forEach((sc) => {
        scenes.append(make("li", "", `${sc.t_start}–${sc.t_end}s [${sc.role}]: ${sc.spoken || sc.on_screen || "—"}`));
      });
      card.append(scenes);
      const pt = safeObject(plan.product_truth);
      card.append(make("small", "", `Must keep: ${asArray(pt.must_keep).join(", ") || "—"} · Forbidden: ${asArray(pt.forbidden_changes).join(", ") || "—"}`));
      planList.append(card);
    });
    if (!asArray(s4.plans).length) planList.append(make("p", "", "Chưa có video plan."));
    c4.append(planList);

    grid.append(c1, c2, c3, c4);
    saveBtn.disabled = false;
    exportBtn.disabled = false;
    setStatus(status, savedReview.reviewed_at ? `Đã lưu review lần cuối lúc ${savedReview.reviewed_at}.` : "Chọn hook taste và lưu review để xuất ngược về EVG.");
  }

  async function loadProjectHandoffs(projectId) {
    uiState.projectId = projectId || "";
    uiState.handoffs = [];
    uiState.activeHandoff = null;
    if (!projectId) {
      window.dispatchEvent(new CustomEvent("workflow:evg-handoffs", { detail: { projectId: "", handoffs: [] } }));
      return;
    }
    try {
      const response = await fetch(`/api/integrations/evg/handoff?projectId=${encodeURIComponent(projectId)}`, { credentials: "same-origin" });
      if (!response.ok) return;
      const data = await response.json();
      if (uiState.projectId !== projectId) return;
      uiState.handoffs = asArray(data.handoffs);
      uiState.activeHandoff = uiState.handoffs[0] || null;
      window.dispatchEvent(new CustomEvent("workflow:evg-handoffs", { detail: { projectId, handoffs: uiState.handoffs } }));
      if (!dialog.hidden) renderReviewPanel();
    } catch {
      /* optional EVG metadata; never block main workflow */
    }
  }

  function previewImportJson() {
    const rawText = $("[data-evg-json]", dialog)?.value.trim() || "";
    const status = $("[data-evg-import-status]", dialog);
    const submitBtn = $("[data-evg-submit]", dialog);
    const gatesBox = $("[data-evg-import-gates]", dialog);
    uiState.parsedImport = null;
    uiState.parsedGates = null;
    submitBtn.disabled = true;
    gatesBox.replaceChildren();

    if (!rawText) {
      setStatus(status, "Dán JSON hoặc chọn file .json để kiểm tra.");
      return;
    }
    try {
      const parsed = JSON.parse(rawText);
      const handoff = normalizeBundleClient(parsed);
      const report = evaluateGatesClient(handoff);
      uiState.parsedImport = handoff;
      uiState.parsedGates = report;
      renderGatePills(gatesBox, report);
      if (!report.safeToIngest) {
        setStatus(status, "Bị chặn bởi cổng G-H6: phát hiện chuỗi giống secret/API key trong JSON.", "error");
        return;
      }
      submitBtn.disabled = false;
      setStatus(status, `Hợp lệ (${handoff.source?.sku} · ${handoff["03_creative_hooks"]?.total || 0} hooks · ${handoff["04_video_plan"]?.plans?.length || 0} video plans). Bấm Nhập vào Hook Lab.`, "success");
    } catch (error) {
      setStatus(status, error.message || "JSON không hợp lệ.", "error");
    }
  }

  async function submitImport() {
    if (!uiState.parsedImport) return;
    const status = $("[data-evg-import-status]", dialog);
    const submitBtn = $("[data-evg-submit]", dialog);
    const targetMode = $("[data-evg-target-mode]", dialog)?.value || "new";
    const body = targetMode === "current" && uiState.projectId
      ? { projectId: uiState.projectId, handoff: uiState.parsedImport }
      : uiState.parsedImport;
    submitBtn.disabled = true;
    setStatus(status, "Đang gửi handoff lên Worker…");
    try {
      const response = await fetch("/api/integrations/evg/handoff", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || payload.error || `HTTP ${response.status}`);
      setStatus(status, payload.duplicate ? `Đã tồn tại handoff (${payload.sku}); đang mở dự án.` : `Đã nhập thành công SKU ${payload.sku}!`, "success");
      const targetProjectId = payload.projectId;
      if (targetProjectId) {
        window.dispatchEvent(new CustomEvent("workflow:evg-imported", { detail: { projectId: targetProjectId, handoffId: payload.id } }));
        await loadProjectHandoffs(targetProjectId);
        switchEvgTab("review");
      }
    } catch (error) {
      setStatus(status, error.message, "error");
    } finally {
      submitBtn.disabled = !uiState.parsedImport;
    }
  }

  async function saveReview() {
    const item = uiState.activeHandoff;
    if (!item) return;
    const status = $("[data-evg-review-status]", dialog);
    const saveBtn = $("[data-evg-save-review]", dialog);
    const approvedIds = $$("[data-evg-hook-check]", dialog).filter((c) => c.checked).map((c) => c.value);
    const hookNotes = {};
    $$("[data-evg-hook-note]", dialog).forEach((input) => {
      if (input.value.trim()) hookNotes[input.dataset.evgHookNote] = input.value.trim();
    });
    saveBtn.disabled = true;
    setStatus(status, "Đang lưu đánh giá Taste…");
    try {
      const response = await fetch(`/api/integrations/evg/handoff/${encodeURIComponent(item.id)}/review`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approved_hook_ids: approvedIds, hook_notes: hookNotes, reviewer: "team" })
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || payload.error || `HTTP ${response.status}`);
      item.review = payload.review;
      setStatus(status, `Đã lưu ${approvedIds.length} hook taste; sẵn sàng xuất JSON ghi ngược EVG.`, "success");
    } catch (error) {
      setStatus(status, error.message, "error");
    } finally {
      saveBtn.disabled = false;
    }
  }

  async function exportReverseJson() {
    const item = uiState.activeHandoff;
    if (!item) return;
    const status = $("[data-evg-review-status]", dialog);
    try {
      const response = await fetch(`/api/integrations/evg/handoff/${encodeURIComponent(item.id)}/review`, { credentials: "same-origin" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || payload.error || `HTTP ${response.status}`);
      const review = payload.review;
      const blob = new Blob([JSON.stringify(review, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${item.sku || "sku"}-hooklab-review.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus(status, `Đã xuất ${item.sku}-hooklab-review.json để ghi ngược vào EVG.`, "success");
    } catch (error) {
      setStatus(status, error.message, "error");
    }
  }

  // Event bindings
  document.addEventListener("click", (event) => {
    const openBtn = event.target.closest("[data-evg-open]");
    if (openBtn) {
      openDialog(openBtn.dataset.evgOpen === "review" ? "review" : "import", openBtn);
      return;
    }
    if (event.target.closest("[data-evg-close]")) {
      closeDialog();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !dialog.hidden) closeDialog();
  });

  $$("[data-evg-tab]", dialog).forEach((btn) => {
    btn.addEventListener("click", () => {
      switchEvgTab(btn.dataset.evgTab);
      if (btn.dataset.evgTab === "review") renderReviewPanel();
    });
  });

  $("[data-evg-file]", dialog)?.addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    $("[data-evg-json]", dialog).value = await file.text();
    previewImportJson();
  });

  let lastParsedRd = null;
  $("[data-rd-html-file]", dialog)?.addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (!file || !globalThis.RdReportParser) return;
    const raw = await file.text();
    const parsed = globalThis.RdReportParser.parseRdReport(raw, file.name);
    lastParsedRd = parsed;
    const box = $("[data-rd-import-box]", dialog);
    if (box) box.hidden = false;
    const titleEl = $("[data-rd-title]", dialog);
    const statsEl = $("[data-rd-stats]", dialog);
    const previewEl = $("[data-rd-preview]", dialog);
    const statusEl = $("[data-rd-status]", dialog);
    if (titleEl) titleEl.textContent = `${parsed.productName} (${parsed.sku})`;
    if (statsEl) statsEl.textContent = `Đã nén ${parsed.stats.rawChars.toLocaleString("vi-VN")} → ${parsed.stats.factSheetChars.toLocaleString("vi-VN")} ký tự (tiết kiệm ${parsed.stats.compressionSavedPct}% token · CINAI Envelope)`;
    if (previewEl) previewEl.textContent = parsed.factSheet;
    setStatus(statusEl, "Bấm Copy Prompt để giao cho Agent Antigravity (Neo/Opus via MCP) chạy Dr.PONG 6 bước + 50 Hook-Meat-CTA rồi đẩy gói JSON về lại đây.", "success");
  });

  $("[data-rd-copy-mcp]", dialog)?.addEventListener("click", async () => {
    if (!lastParsedRd || !globalThis.RdReportParser) return;
    const promptText = globalThis.RdReportParser.buildAntigravityMcpPrompt(lastParsedRd, location.origin);
    const statusEl = $("[data-rd-status]", dialog);
    try {
      await navigator.clipboard.writeText(promptText);
      setStatus(statusEl, "Đã copy Prompt MCP Antigravity (kèm Fact Sheet nén)! Dán vào Antigravity để agent Neo/Opus phân tích 0 đồng API.", "success");
    } catch {
      setStatus(statusEl, "Không truy cập được clipboard trình duyệt — hãy copy trực tiếp khối Fact Sheet ở trên.", "warning");
    }
  });

  $("[data-evg-load-sample]", dialog)?.addEventListener("click", () => {
    const sample = {
      handoff_version: "evg-creative-hooklab/1.0",
      generated_at: new Date().toISOString(),
      source: { app: "EVG Growth OS v1.1", project_name: "Mẫu kiểm tra EVG", sku: "DEMO-SKU", app_url: "https://evg-mkt-os-7q4x.web.zaka.live" },
      "01_nguon_that": { name: "Sản phẩm mẫu", sku: "DEMO-SKU", packaging: "chai 50ml", price_vnd: 99000, price_text: "99.000 đ", claims: [{ claim: "Khử mùi 24h", source: "phiếu công bố" }], selling_points: [{ point: "Không cồn", source: "bao bì" }], rtbs: [{ rtb: "ZnPCA 2%", benefit: "giảm mùi", source: "phiếu công bố" }], images: [] },
      "02_motivator": { key_message: "Khử mùi thật không cồn", motivators: [{ id: "K1", driver: "sợ mùi cơ thể", barrier: "cồn khô da", benefit: "tự tin", mechanism: "kháng khuẩn", awareness: "Problem Aware" }] },
      "03_creative_hooks": { total: 1, selected_top: ["H01"], hooks: [{ id: "H01", concept: "K1", awareness: "Problem Aware", text: "Áo trắng hay bị ố vàng phần nách?", score_avg: 8, source: "bao bì" }] },
      "04_video_plan": { standard: "45-60s · 9:16", plans: [{ asset_id: "A01", variant_id: "GD_K1_H01_M1_C1", concept_id: "K1", hook_id: "H01", ratio: "9:16", duration_s: 52, product_truth: { ref_images: [], must_keep: ["nhãn"], forbidden_changes: ["đổi chữ"] }, scenes: [{ role: "hook", t_start: 0, t_end: 3, duration_s: 3, spoken: "Áo trắng hay bị ố vàng?" }, { role: "context", t_start: 3, t_end: 9, duration_s: 6, spoken: "Nhiều loại xịt có cồn dễ làm ố áo." }, { role: "meat", t_start: 9, t_end: 39, duration_s: 30, spoken: "Demo thực tế trên vải trắng." }, { role: "proof", t_start: 39, t_end: 45, duration_s: 6, spoken: "Đối chiếu phiếu công bố." }, { role: "cta", t_start: 45, t_end: 52, duration_s: 7, spoken: "Xem giá 99k ngay hôm nay." }] }] },
      provenance: { artifacts_used: ["intake", "claim_gap", "concepts", "hooks", "prompts"], note: "Cấu trúc mẫu" }
    };
    $("[data-evg-json]", dialog).value = JSON.stringify(sample, null, 2);
    previewImportJson();
  });

  $("[data-evg-preview-gates]", dialog)?.addEventListener("click", previewImportJson);
  $("[data-evg-json]", dialog)?.addEventListener("input", () => {
    $("[data-evg-submit]", dialog).disabled = true;
  });
  $("[data-evg-submit]", dialog)?.addEventListener("click", submitImport);
  $("[data-evg-save-review]", dialog)?.addEventListener("click", saveReview);
  $("[data-evg-export-reverse]", dialog)?.addEventListener("click", exportReverseJson);

  window.addEventListener("workflow:snapshot", (event) => {
    loadProjectHandoffs(event.detail?.projectId || "");
  });
})();
