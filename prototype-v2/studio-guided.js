(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const asArray = (v) => (Array.isArray(v) ? v : []);

  const STEP_MAP = Object.freeze({
    autopilot: 1,
    insight: 2,
    creative: 3,
    remix: 4,
    export: 4,
    angles: 2,
    clone: 4,
    templates: 3
  });

  const PROGRESS_MAP = Object.freeze({
    1: "0.25",
    2: "0.50",
    3: "0.75",
    4: "1.00"
  });

  const NEXT_VIEW = Object.freeze({
    autopilot: "insight",
    insight: "creative",
    creative: "export",
    remix: "export",
    export: "export",
    angles: "creative",
    clone: "export",
    templates: "creative"
  });

  const PREV_VIEW = Object.freeze({
    autopilot: "autopilot",
    insight: "autopilot",
    creative: "insight",
    remix: "creative",
    export: "creative",
    angles: "autopilot",
    clone: "angles",
    templates: "autopilot"
  });

  const VIEW_TITLES = Object.freeze({
    autopilot: "Sản phẩm thật",
    insight: "Động cơ mua",
    creative: "Kịch bản Opus 5.5",
    remix: "Dựng 3D & Xuất bản",
    export: "Social Plan Studio HTML",
    angles: "Radar Angle VN",
    clone: "Clone Video 1-1 · REA-Video",
    templates: "Kho Template Video · Trạm Render AI"
  });

  const VALID_VIEWS = Object.keys(STEP_MAP);

  const host = $("[data-wc-autopilot]");
  if (!host) return;

  const reduceQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;
  const isReducedMotion = () => Boolean(reduceQuery && reduceQuery.matches);

  function stepForView(view) {
    return STEP_MAP[view] || 1;
  }

  function resolveViewTarget(raw) {
    const val = typeof raw === "string" ? raw.trim() : "";
    if (!val) return "";
    if (VALID_VIEWS.includes(val)) return val;
    if (val === "1") return "autopilot";
    if (val === "2") return "insight";
    if (val === "3") return "creative";
    if (val === "4") return "export";
    return "";
  }

  function currentView() {
    const v = host.dataset.studioView;
    return VALID_VIEWS.includes(v) ? v : "autopilot";
  }

  function clickStudioViewBtn(targetView) {
    if (!targetView) return;
    const btn = $(`[data-studio-view-btn="${targetView}"]`);
    if (btn) btn.click();
  }

  let lastStep = stepForView(currentView());
  let enterAnimTimer = 0;

  function updateGuidedRail(activeStep) {
    const rail = $("[data-guided-rail]");
    const stepItems = $$("[data-guided-step]", rail || document);
    stepItems.forEach((el) => {
      const stepNum = Number(el.dataset.guidedStep);
      const isActive = stepNum === activeStep;
      const isDone = Number.isFinite(stepNum) && stepNum < activeStep;
      el.classList.toggle("is-active", isActive);
      el.classList.toggle("is-done", isDone);
      if (isActive) {
        el.setAttribute("aria-current", "step");
      } else {
        el.removeAttribute("aria-current");
      }
    });

    const fill = $("[data-gd-progress-fill]");
    if (fill) {
      fill.style.setProperty("--gd-progress", PROGRESS_MAP[activeStep] || "0.25");
    }
  }

  function updateStep4Tabs(activeView) {
    $$("[data-gd-step4-tab]").forEach((tab) => {
      const isActive = tab.dataset.gdStep4Tab === activeView;
      tab.classList.toggle("is-active", isActive);
      if (tab.getAttribute("role") === "tab" || tab.hasAttribute("aria-selected")) {
        tab.setAttribute("aria-selected", String(isActive));
      } else {
        tab.setAttribute("aria-pressed", String(isActive));
      }
    });
  }

  function updatePageTitle(activeView) {
    const titleText = VIEW_TITLES[activeView] || "Sản phẩm thật";
    $$("[data-v4-page-title]").forEach((el) => {
      el.textContent = titleText;
    });
  }

  function handleViewChanged(view, prevView) {
    const safeView = VALID_VIEWS.includes(view) ? view : "autopilot";
    const nextStep = stepForView(safeView);
    const prevStep = prevView ? stepForView(prevView) : lastStep;

    host.dataset.stepDir = nextStep < prevStep ? "prev" : "next";
    updatePageTitle(safeView);

    const activeScreen = $(`[data-view-screen="${safeView}"]`, host);
    if (activeScreen) {
      activeScreen.classList.remove("is-step-entering");
      if (!isReducedMotion()) {
        void activeScreen.offsetWidth;
        activeScreen.classList.add("is-step-entering");
        if (enterAnimTimer) window.clearTimeout(enterAnimTimer);
        enterAnimTimer = window.setTimeout(() => {
          activeScreen.classList.remove("is-step-entering");
        }, 380);
      }
    }

    lastStep = nextStep;
    updateGuidedRail(nextStep);
    updateStep4Tabs(safeView);
  }

  // =========================================================================
  // Honest Live Claude Opus 5.5 Background Telemetry
  // =========================================================================
  const telemetry = {
    credKieConfigured: null,
    credOpenrouterConfigured: null,
    snapshot: null,
    credFetchSeq: 0
  };

  function renderSidebarTelemetry(kieConfigured, openrouterConfigured) {
    const opusReady = Boolean(kieConfigured || openrouterConfigured);
    const activeProviderLabel = kieConfigured ? "KIE.ai" : openrouterConfigured ? "OpenRouter" : "KIE.ai";
    const pb = telemetry.snapshot?.pilotBudget;
    const spent = pb ? Number(pb.spentUsd || 0) : 0;
    const cap = pb ? Number(pb.capUsd || 2) : 2;
    const safeSpent = Number.isFinite(spent) ? spent : 0;
    const safeCap = Number.isFinite(cap) && cap > 0 ? cap : 2;
    const pct = pb && safeCap > 0
      ? Math.min(100, Math.max(0, Math.round((safeSpent / safeCap) * 100)))
      : 0;

    $$("[data-gd-side-budget-text]").forEach((el) => {
      el.textContent = pb
        ? `$${safeSpent.toFixed(2)} / $${safeCap.toFixed(2)}`
        : "$0.00 / $2.00";
    });

    $$("[data-gd-side-budget-bar]").forEach((el) => {
      el.style.width = `${pct}%`;
    });

    $$("[data-gd-side-opus]").forEach((el) => {
      el.classList.toggle("is-ready", opusReady);
      el.classList.toggle("is-warn", !opusReady);
    });

    $$("[data-gd-side-opus-copy]").forEach((el) => {
      el.textContent = opusReady
        ? `Sẵn sàng · ${activeProviderLabel}`
        : "Chờ kết nối KIE.ai key";
    });
  }

  function renderOpusTelemetry() {
    const snap = telemetry.snapshot || {};
    const snapKie = snap.providerReadiness?.kie?.configured;
    const snapOr = snap.providerReadiness?.openrouter?.configured;
    const kieConfigured =
      telemetry.credKieConfigured !== null
        ? telemetry.credKieConfigured
        : Boolean(snapKie);
    const openrouterConfigured =
      telemetry.credOpenrouterConfigured !== null
        ? telemetry.credOpenrouterConfigured
        : Boolean(snapOr);
    const opusReady = kieConfigured || openrouterConfigured;
    const providerLabel = kieConfigured ? "KIE.ai" : openrouterConfigured ? "OpenRouter" : "KIE.ai";

    renderSidebarTelemetry(kieConfigured, openrouterConfigured);

    const activeRunId = snap.activeRun?.id;
    const stages = asArray(snap.stages).filter(
      (st) => st && (!activeRunId || st.runId === activeRunId)
    );

    const hasCompletedScript = stages.some(
      (st) =>
        ["strategy", "prompt", "prompts"].includes(st.stage) &&
        st.status === "complete"
    );

    $$("[data-gd-opus-badge]").forEach((el) => {
      el.classList.remove("is-done", "is-ready", "is-warn");
      if (opusReady && hasCompletedScript) {
        el.textContent = `Opus 5.5 (${providerLabel}) · Đã viết kịch bản`;
        el.classList.add("is-done");
      } else if (opusReady) {
        el.textContent = `Opus 5.5 (${providerLabel}) · Sẵn sàng`;
        el.classList.add("is-ready");
      } else {
        el.textContent = "Opus 5.5 · Chờ KIE.ai key";
        el.classList.add("is-warn");
      }
    });

    const detailText =
      opusReady && hasCompletedScript
        ? `Đã viết bằng Claude Opus 5.5 (${providerLabel})`
        : opusReady
          ? `Sẵn sàng chạy ngầm · ${providerLabel} đã kết nối`
          : "Chờ kết nối KIE.ai key";
    const detailClass =
      opusReady && hasCompletedScript
        ? "is-done"
        : opusReady
          ? "is-ready"
          : "is-warn";

    $$("[data-gd-opus-mini-state], [data-gd-opus-status]").forEach((el) => {
      el.classList.remove("is-done", "is-ready", "is-warn");
      el.textContent = detailText;
      el.classList.add(detailClass);
    });

    $$(".gd-opus-pipeline").forEach((el) => {
      el.classList.toggle("is-ready", opusReady);
    });

    $$("[data-gd-stage]").forEach((stageEl) => {
      const key = stageEl.dataset.gdStage;
      const stateEl = $("[data-gd-stage-state]", stageEl);
      if (!key || !stateEl) return;

      const matches = stages.filter((st) =>
        key === "prompt"
          ? st.stage === "prompt" || st.stage === "prompts"
          : st.stage === key
      );
      const latest = matches.at(-1) || null;
      const status = latest?.status || "";

      stageEl.classList.remove("is-done", "is-imported", "is-running");
      stateEl.classList.remove("is-done", "is-imported", "is-running");

      if (status === "complete") {
        stateEl.textContent = "Hoàn tất";
        stageEl.classList.add("is-done");
        stateEl.classList.add("is-done");
      } else if (status === "imported") {
        stateEl.textContent = "Đã nạp EVG";
        stageEl.classList.add("is-imported");
        stateEl.classList.add("is-imported");
      } else if (status === "running") {
        stateEl.textContent = "Đang chạy ngầm…";
        stageEl.classList.add("is-running");
        stateEl.classList.add("is-running");
      } else {
        stateEl.textContent = opusReady ? "Sẵn sàng" : "Chờ key";
      }
    });
  }

  async function fetchProviderCredentials() {
    if (typeof fetch !== "function") return;
    const seq = ++telemetry.credFetchSeq;
    try {
      const response = await fetch("/api/provider-credentials", {
        method: "GET",
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      });
      if (!response.ok) return;
      const payload = await response.json();
      if (seq !== telemetry.credFetchSeq) return;
      const providers = asArray(payload?.providers);
      const kie = providers.find((item) => item && item.provider === "kie");
      const openrouter = providers.find((item) => item && item.provider === "openrouter");
      if (kie) telemetry.credKieConfigured = Boolean(kie.configured);
      if (openrouter) telemetry.credOpenrouterConfigured = Boolean(openrouter.configured);
      if (kie || openrouter) renderOpusTelemetry();
    } catch {
      // Fail gracefully when unauthenticated or offline.
    }
  }

  // =========================================================================
  // Step 1 Quick Goal Cards & Advanced Blocker Auto-Expand
  // =========================================================================
  function getGoalSelect() {
    return $('form[data-autopilot-form] select[name="goal"]');
  }

  function syncGoalPickCards() {
    const select = getGoalSelect();
    const currentGoal = select ? select.value : "";
    $$("[data-gd-goal-pick]").forEach((btn) => {
      const active = Boolean(currentGoal) && btn.dataset.gdGoalPick === currentGoal;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  function initBlockerObserver() {
    const openSetupBtn = $("[data-auto-open-setup]");
    if (!openSetupBtn) return;
    openSetupBtn.addEventListener("click", () => {
      const adv = $("details[data-guided-advanced]") || $("[data-guided-advanced]");
      if (adv) adv.open = true;
    });
  }

  // =========================================================================
  // Event Bindings (Navigation, Shortcuts, Provider & Telemetry)
  // =========================================================================
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!target || typeof target.closest !== "function") return;

    const guidedTarget = target.closest("[data-guided-target]");
    if (guidedTarget) {
      const view = resolveViewTarget(guidedTarget.dataset.guidedTarget);
      if (view) clickStudioViewBtn(view);
      return;
    }

    const step4Tab = target.closest("[data-gd-step4-tab]");
    if (step4Tab) {
      const view = resolveViewTarget(step4Tab.dataset.gdStep4Tab);
      if (view) clickStudioViewBtn(view);
      return;
    }

    const nextBtn = target.closest("[data-gd-next]");
    if (nextBtn) {
      const explicit = resolveViewTarget(nextBtn.dataset.gdNext);
      const view = explicit || NEXT_VIEW[currentView()] || "export";
      clickStudioViewBtn(view);
      return;
    }

    const prevBtn = target.closest("[data-gd-prev]");
    if (prevBtn) {
      const explicit = resolveViewTarget(prevBtn.dataset.gdPrev);
      const view = explicit || PREV_VIEW[currentView()] || "autopilot";
      clickStudioViewBtn(view);
      return;
    }

    const openProviderBtn = target.closest("[data-gd-open-provider]");
    if (openProviderBtn) {
      $("[data-wc-provider-open-top]")?.click();
      return;
    }

    const jumpAdvBtn = target.closest("[data-gd-jump-advanced]");
    if (jumpAdvBtn) {
      clickStudioViewBtn("autopilot");
      const adv = $("details[data-guided-advanced]") || $("[data-guided-advanced]");
      if (adv) {
        adv.open = true;
        window.requestAnimationFrame(() => {
          adv.scrollIntoView({
            behavior: isReducedMotion() ? "auto" : "smooth",
            block: "nearest"
          });
        });
      }
      return;
    }

    const goalBtn = target.closest("[data-gd-goal-pick]");
    if (goalBtn) {
      const select = getGoalSelect();
      const goalVal = goalBtn.dataset.gdGoalPick;
      if (select && goalVal && [...select.options].some((o) => o.value === goalVal)) {
        select.value = goalVal;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        syncGoalPickCards();
      }
    }
  });

  document.addEventListener("keydown", (event) => {
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;

    const targetEl = event.target;
    if (targetEl && typeof targetEl.closest === "function") {
      if (targetEl.closest("input, textarea, select") || targetEl.isContentEditable) {
        return;
      }
    }

    const view = currentView();
    const step = stepForView(view);
    if (event.key === "ArrowRight" && step < 4) {
      event.preventDefault();
      clickStudioViewBtn(NEXT_VIEW[view] || "export");
    } else if (event.key === "ArrowLeft" && step > 1) {
      event.preventDefault();
      clickStudioViewBtn(PREV_VIEW[view] || "autopilot");
    }
  });

  getGoalSelect()?.addEventListener("change", syncGoalPickCards);

  window.addEventListener("studio:view-changed", (event) => {
    handleViewChanged(event.detail?.view, event.detail?.prevView);
  });

  window.addEventListener("workflow:snapshot", (event) => {
    telemetry.snapshot = event.detail?.snapshot || null;
    renderOpusTelemetry();
    fetchProviderCredentials();
  });

  window.addEventListener("workflow:provider-credentials-changed", () => {
    fetchProviderCredentials();
  });

  // Initial sync
  const initialView = currentView();
  host.dataset.stepDir = "next";
  updatePageTitle(initialView);
  updateGuidedRail(stepForView(initialView));
  updateStep4Tabs(initialView);
  syncGoalPickCards();
  initBlockerObserver();
  renderOpusTelemetry();
  fetchProviderCredentials();
})();
