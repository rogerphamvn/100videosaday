(() => {
  "use strict";

  const STORAGE_KEY = "creative-hook-lab:onboarding-guide:v1";
  const $ = (selector, root = document) => root.querySelector(selector);
  const app = $("[data-wc-app]");
  if (!app) return;

  const STEPS = [
    {
      id: "project",
      num: "01",
      title: "Nạp dự án hoặc báo cáo R&D",
      body: "Chọn dự án ở thanh trên cùng, hoặc bấm Đấu nối EVG để import báo cáo R&D HTML / gói Handoff JSON đã phân tích sẵn 50 hook.",
      targetSelector: "[data-evg-open], [data-studio-project-select]",
      actionLabel: "Mở Đấu nối EVG / Import R&D",
      action: () => $("[data-evg-open]")?.click()
    },
    {
      id: "sources",
      num: "02",
      title: "Tải nhiều ảnh & video sản phẩm thật (S0)",
      body: "Tải nhiều ảnh sản phẩm, bao bì và video tham chiếu (MP4/WebM) — trình duyệt tự trích khung hình sắc nét để AI giữ đúng mẫu thật.",
      targetSelector: "[data-studio-open-legacy='source'], [data-v4-add-s0]",
      actionLabel: "Mở khung tải ảnh & video S0",
      action: () => {
        const btn = $("[data-studio-open-legacy='source']") || $("[data-v4-add-s0]");
        if (btn) btn.click();
        else window.dispatchEvent(new CustomEvent("workflow:open-source-manager", { detail: { projectId: state.projectId } }));
      }
    },
    {
      id: "insight",
      num: "03",
      title: "Duyệt Động cơ mua & 50 Hooks",
      body: "Xem 3 Motivator + thẻ Dr.PONG Claim GAP ở Bước 02, rồi duyệt 50 Hook & Prompt JSON ở Bước 03 trước khi xuất kế hoạch.",
      targetSelector: "[data-studio-view-btn='insight']",
      actionLabel: "Xem 02 Động cơ mua",
      action: () => $("[data-studio-view-btn='insight']")?.click()
    },
    {
      id: "model",
      num: "04",
      title: "Kết nối APIMart / KIE & Lưu Model",
      body: "Bấm Thiết lập chạy để lưu API key APIMart / KIE.ai vào Vault, rồi chọn Nano Banana 3 (ảnh) hoặc Seedance 2.5 / Kling 4.0 (video) và bấm Lưu model.",
      targetSelector: "[data-wc-provider-open-top]",
      actionLabel: "Mở Thiết lập chạy (Key & Model)",
      action: () => $("[data-wc-provider-open-top]")?.click()
    },
    {
      id: "output",
      num: "05",
      title: "Xuất 2 Studio HTML hoặc Chạy tạo ảnh/video",
      body: "Sang 04 Dựng & Xuất bản để tải ngay 2 file Social Plan HTML & Concept Detail HTML, hoặc quay về 01 Sản phẩm thật bấm Chuẩn bị chạy để render thật.",
      targetSelector: "[data-studio-view-btn='export']",
      actionLabel: "Mở 04 Dựng & Xuất bản",
      action: () => $("[data-studio-view-btn='export']")?.click()
    }
  ];

  const state = {
    projectId: "",
    sourceCount: 0,
    hasEvg: false,
    hasSavedModel: false,
    stepIndex: 0,
    dismissed: false,
    minimized: false
  };

  function loadPrefs() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && typeof saved === "object") {
        state.dismissed = saved.dismissed === true;
        state.minimized = saved.minimized === true;
        if (Number.isInteger(saved.stepIndex) && saved.stepIndex >= 0 && saved.stepIndex < STEPS.length) {
          state.stepIndex = saved.stepIndex;
        }
      }
    } catch { /* ignore storage errors */ }
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        dismissed: state.dismissed,
        minimized: state.minimized,
        stepIndex: state.stepIndex
      }));
    } catch { /* ignore */ }
  }

  function isStepDone(id) {
    if (id === "project") return Boolean(state.projectId);
    if (id === "sources") return state.sourceCount > 0;
    if (id === "insight") return state.hasEvg;
    if (id === "model") return state.hasSavedModel;
    return false;
  }

  function autoSelectNextStep() {
    const firstPending = STEPS.findIndex((step) => !isStepDone(step.id));
    if (firstPending >= 0) state.stepIndex = firstPending;
  }

  let spotlightEl = null;
  function clearSpotlight() {
    if (spotlightEl) {
      spotlightEl.classList.remove("og-spotlight-target");
      spotlightEl = null;
    }
  }

  function highlightCurrentTarget(scrollInto = false) {
    clearSpotlight();
    if (state.dismissed || state.minimized) return;
    const step = STEPS[state.stepIndex];
    if (!step?.targetSelector) return;
    const target = $(step.targetSelector);
    if (!target || target.offsetParent === null) return;
    spotlightEl = target;
    target.classList.add("og-spotlight-target");
    if (scrollInto) {
      try { target.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" }); } catch { /* ignore */ }
    }
  }

  // Create floating coach UI
  const root = document.createElement("aside");
  root.className = "og-coach";
  root.dataset.onboardingCoach = "";
  root.setAttribute("aria-label", "Hướng dẫn từng bước Creative Hook Lab");
  root.innerHTML = `
    <div class="og-coach-card" data-og-card>
      <header class="og-coach-head">
        <div>
          <span class="og-eyebrow">Hướng dẫn nhanh · Làm tới đâu chỉ tới đó</span>
          <strong data-og-progress>Bước 1 / 5</strong>
        </div>
        <div class="og-head-actions">
          <button type="button" class="og-icon-btn" data-og-minimize title="Thu gọn">−</button>
          <button type="button" class="og-icon-btn" data-og-dismiss title="Ẩn hướng dẫn">×</button>
        </div>
      </header>
      <ol class="og-step-dots" data-og-dots aria-label="Tiến độ 5 bước"></ol>
      <div class="og-coach-body">
        <div class="og-step-title-row">
          <span class="og-step-badge" data-og-badge>01</span>
          <h3 data-og-title></h3>
        </div>
        <p data-og-body></p>
      </div>
      <div class="og-coach-actions">
        <button type="button" class="og-btn-primary" data-og-go>Đi tới bước này</button>
        <button type="button" class="og-btn-ghost" data-og-highlight>Chỉ chỗ bấm</button>
      </div>
      <footer class="og-coach-foot">
        <button type="button" class="og-link-btn" data-og-prev>← Trước</button>
        <span class="og-done-pill" data-og-done-pill hidden>Đã hoàn thành bước này</span>
        <button type="button" class="og-link-btn" data-og-next>Tiếp →</button>
      </footer>
    </div>
    <button type="button" class="og-launcher" data-og-launcher hidden aria-label="Mở hướng dẫn từng bước">
      <span aria-hidden="true">?</span>
      <span>Hướng dẫn từng bước</span>
    </button>
  `;
  document.body.append(root);

  const card = $("[data-og-card]", root);
  const launcher = $("[data-og-launcher]", root);
  const dotsRoot = $("[data-og-dots]", root);

  function render() {
    const collapsed = state.dismissed || state.minimized;
    card.hidden = collapsed;
    launcher.hidden = !collapsed;
    if (collapsed) {
      clearSpotlight();
      return;
    }
    const step = STEPS[state.stepIndex];
    const doneCount = STEPS.filter((s) => isStepDone(s.id)).length;
    $("[data-og-progress]", root).textContent = `Bước ${state.stepIndex + 1} / ${STEPS.length} · Xong ${doneCount}/${STEPS.length}`;
    $("[data-og-badge]", root).textContent = step.num;
    $("[data-og-title]", root).textContent = step.title;
    $("[data-og-body]", root).textContent = step.body;
    $("[data-og-go]", root).textContent = step.actionLabel;
    const done = isStepDone(step.id);
    const donePill = $("[data-og-done-pill]", root);
    donePill.hidden = !done;
    $("[data-og-prev]", root).disabled = state.stepIndex === 0;
    $("[data-og-next]", root).textContent = state.stepIndex === STEPS.length - 1 ? "Hoàn tất ✓" : "Tiếp →";

    dotsRoot.replaceChildren();
    STEPS.forEach((item, idx) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `og-dot${idx === state.stepIndex ? " is-active" : ""}${isStepDone(item.id) ? " is-done" : ""}`;
      btn.title = `${item.num} · ${item.title}`;
      btn.textContent = isStepDone(item.id) ? "✓" : String(idx + 1);
      btn.addEventListener("click", () => {
        state.stepIndex = idx;
        savePrefs();
        render();
        highlightCurrentTarget(true);
      });
      li.append(btn);
      dotsRoot.append(li);
    });
    highlightCurrentTarget(false);
  }

  $("[data-og-minimize]", root).addEventListener("click", () => { state.minimized = true; savePrefs(); render(); });
  $("[data-og-dismiss]", root).addEventListener("click", () => { state.dismissed = true; savePrefs(); render(); });
  launcher.addEventListener("click", () => { state.dismissed = false; state.minimized = false; savePrefs(); render(); highlightCurrentTarget(true); });
  $("[data-og-prev]", root).addEventListener("click", () => {
    if (state.stepIndex > 0) { state.stepIndex -= 1; savePrefs(); render(); highlightCurrentTarget(true); }
  });
  $("[data-og-next]", root).addEventListener("click", () => {
    if (state.stepIndex < STEPS.length - 1) { state.stepIndex += 1; savePrefs(); render(); highlightCurrentTarget(true); }
    else { state.minimized = true; savePrefs(); render(); }
  });
  $("[data-og-highlight]", root).addEventListener("click", () => highlightCurrentTarget(true));
  $("[data-og-go]", root).addEventListener("click", () => {
    const step = STEPS[state.stepIndex];
    highlightCurrentTarget(true);
    step?.action?.();
  });

  window.addEventListener("workflow:snapshot", (event) => {
    const detail = event.detail || {};
    const prevDone = isStepDone(STEPS[state.stepIndex]?.id);
    state.projectId = detail.projectId || "";
    state.sourceCount = Array.isArray(detail.snapshot?.sources) ? detail.snapshot.sources.length : 0;
    const savedModelText = $("[data-auto-media-saved]")?.textContent || "";
    state.hasSavedModel = savedModelText.includes("Đã lưu");
    if (!prevDone && isStepDone(STEPS[state.stepIndex]?.id)) autoSelectNextStep();
    render();
  });

  window.addEventListener("workflow:evg-updated", (event) => {
    const list = event.detail?.handoffs;
    state.hasEvg = Array.isArray(list) && list.length > 0;
    if (state.hasEvg && state.stepIndex === 0) autoSelectNextStep();
    render();
  });

  window.addEventListener("workflow:provider-configuration-changed", () => {
    state.hasSavedModel = true;
    if (state.stepIndex === 3) autoSelectNextStep();
    render();
  });

  loadPrefs();
  render();
})();
