(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const panel = $("[data-agent-bridge-panel]");
  const dialog = $("[data-wc-provider-dialog]");
  if (!panel || !dialog) return;

  const PRESETS = [
    {
      value: "claude|opus_script|anthropic/claude-opus-5.5",
      label: "Claude · Opus 5.5 (Kịch bản & MEGA JSON)",
      agentId: "claude",
      taskType: "opus_script",
      modelHint: "anthropic/claude-opus-5.5"
    },
    {
      value: "codex|image_gpt25|openai/gpt-image-2.5-flare",
      label: "Codex · GPT Image 2.5 Flare (Ảnh sản phẩm)",
      agentId: "codex",
      taskType: "image_gpt25",
      modelHint: "openai/gpt-image-2.5-flare"
    },
    {
      value: "antigravity|image_banana3|google/nano-banana-3",
      label: "Antigravity · Nano Banana 3 (Ảnh visual)",
      agentId: "antigravity",
      taskType: "image_banana3",
      modelHint: "google/nano-banana-3"
    },
    {
      value: "antigravity|video_flow|google/flow-video",
      label: "Antigravity · Google Flow (Video)",
      agentId: "antigravity",
      taskType: "video_flow",
      modelHint: "google/flow-video"
    }
  ];

  const DEFAULT_AGENTS = [
    {
      agentId: "antigravity",
      displayName: "Antigravity",
      online: false,
      statusLabel: "Chưa kết nối",
      lastSeenAt: null,
      quotaProfile: { summary: "Flow Video · Google Nano Banana 3 · Gemini" }
    },
    {
      agentId: "codex",
      displayName: "Codex",
      online: false,
      statusLabel: "Chưa kết nối",
      lastSeenAt: null,
      quotaProfile: { summary: "GPT Image 2.5 Flare · GPT-6.1" }
    },
    {
      agentId: "claude",
      displayName: "Claude Code",
      online: false,
      statusLabel: "Chưa kết nối",
      lastSeenAt: null,
      quotaProfile: { summary: "Claude Opus 5.5 · Kịch bản & JSON" }
    }
  ];

  const state = {
    projectId: "",
    snapshot: null,
    agents: DEFAULT_AGENTS,
    jobs: [],
    loading: false,
    dispatching: false,
    statusText: "",
    statusKind: ""
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function currentOrigin() {
    const origin = window.location.origin;
    if (origin && origin.startsWith("http")) return origin;
    return "https://100videosaday.happy-candlevn.workers.dev";
  }

  function readProjectId() {
    if (state.projectId) return state.projectId;
    const wcProject = $("[data-wc-project]")?.value || "";
    const legacyProject = $("[data-workflow-project-select]")?.value || "";
    return wcProject || legacyProject || "";
  }

  function formatTime(epochSeconds) {
    if (!Number.isFinite(Number(epochSeconds)) || Number(epochSeconds) <= 0) return "";
    try {
      return new Intl.DateTimeFormat("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit"
      }).format(new Date(Number(epochSeconds) * 1000));
    } catch {
      return "";
    }
  }

  async function copyText(text, triggerButton, feedbackNode, label) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const temp = document.createElement("textarea");
        temp.value = text;
        temp.setAttribute("readonly", "");
        temp.style.position = "fixed";
        temp.style.opacity = "0";
        document.body.appendChild(temp);
        temp.select();
        document.execCommand("copy");
        document.body.removeChild(temp);
      }
      if (feedbackNode) {
        feedbackNode.textContent = `Đã copy ${label}. Nhớ thay <EVG_TOKEN> bằng token thật khi chạy local.`;
        feedbackNode.dataset.kind = "ready";
      }
      if (triggerButton) {
        const old = triggerButton.textContent;
        triggerButton.textContent = "Đã copy";
        window.setTimeout(() => { triggerButton.textContent = old; }, 1600);
      }
    } catch {
      if (feedbackNode) {
        feedbackNode.textContent = `Không tự copy được ${label}; hãy bôi đen và copy thủ công.`;
        feedbackNode.dataset.kind = "error";
      }
    }
  }

  function buildSnippets() {
    const origin = currentOrigin();
    const psCommand = `.\\scripts\\connect-coding-agents.ps1 -Url ${origin}`;
    const antigravityJson = JSON.stringify({
      mcpServers: {
        "creative-hook-lab": {
          command: "node",
          args: ["D:\\_CLAUDE_CODEX_Anti\\nhân bản video_creative hook\\mcp\\creative-hook-lab-mcp.mjs"],
          env: {
            HOOKLAB_BASE_URL: origin,
            EVG_TOKEN: "<EVG_TOKEN>",
            CHL_AGENT_ID: "antigravity"
          }
        }
      }
    }, null, 2);
    const codexToml = [
      "[mcp_servers.creative-hook-lab]",
      'command = "node"',
      'args = ["D:\\\\_CLAUDE_CODEX_Anti\\\\nhân bản video_creative hook\\\\mcp\\\\creative-hook-lab-mcp.mjs"]',
      "",
      "[mcp_servers.creative-hook-lab.env]",
      `HOOKLAB_BASE_URL = "${origin}"`,
      'EVG_TOKEN = "<EVG_TOKEN>"',
      'CHL_AGENT_ID = "codex"'
    ].join("\n");
    const claudeCli = `claude mcp add creative-hook-lab -e CHL_BASE_URL=${origin} -e CHL_EVG_TOKEN=<EVG_TOKEN> -e CHL_AGENT_ID=claude -- node "D:\\_CLAUDE_CODEX_Anti\\nhân bản video_creative hook\\mcp\\creative-hook-lab-mcp.mjs"`;
    return { psCommand, antigravityJson, codexToml, claudeCli };
  }

  function buildBriefFromProject() {
    const snap = state.snapshot;
    const project = snap?.project;
    if (project) {
      const parts = [
        `Dự án: ${project.name || project.id}`,
        project.product ? `Sản phẩm: ${project.product}` : "",
        project.market ? `Thị trường: ${project.market}` : "",
        project.audience ? `Khách hàng: ${project.audience}` : ""
      ].filter(Boolean);
      const selectedHook = Array.isArray(snap?.drafts) && snap.drafts[0]
        ? (snap.drafts[0].hook || snap.drafts[0].title || "")
        : "";
      if (selectedHook) parts.push(`Hook tham chiếu: ${selectedHook}`);
      parts.push("Yêu cầu: Tạo output đúng format Creative Hook Lab, bám sát claim-safety của sản phẩm thật.");
      return parts.join("\n");
    }
    const select = $("[data-wc-project]") || $("[data-workflow-project-select]");
    const selectedLabel = select?.selectedOptions?.[0]?.textContent?.trim();
    if (selectedLabel && select?.value) {
      return `Dự án: ${selectedLabel}\nYêu cầu: Viết 3 hook & kịch bản hoặc tạo visual concept bám sát sản phẩm thật.`;
    }
    return "";
  }

  function buildShellOnce() {
    if (panel.dataset.initialized === "true") return;
    panel.dataset.initialized = "true";
    panel.replaceChildren();

    const head = el("div", "wc-agent-bridge-head");
    const headText = el("div");
    headText.append(
      el("span", "eyebrow", "Unified MCP Quota Bridge"),
      Object.assign(el("h3", "", "Kết nối đồng loạt 3 Coding Agent (Anti · Codex · Claude)"), { id: "agent-bridge-title" }),
      el("p", "", "Dùng chung 1 MCP server để tận dụng quota của từng coding agent trên máy. Mỗi agent mặc định là Chưa kết nối cho đến khi gửi heartbeat thật.")
    );
    const refreshBtn = el("button", "wc-button", "Làm mới");
    refreshBtn.type = "button";
    refreshBtn.dataset.agentBridgeRefresh = "true";
    refreshBtn.addEventListener("click", () => loadStatus());
    head.append(headText, refreshBtn);

    const cardsWrap = el("div", "wc-agent-cards");
    cardsWrap.dataset.agentCards = "true";

    const snippets = buildSnippets();
    const setupBox = el("div", "wc-agent-setup-box");
    const setupRow = el("div", "wc-agent-setup-row");
    const cmdCode = el("code", "wc-agent-cmd", snippets.psCommand);
    const copyPsBtn = el("button", "wc-button", "Copy lệnh cài 1-click (PS1)");
    copyPsBtn.type = "button";
    const copyFeedback = el("p", "wc-agent-feedback", "Chạy PowerShell tại thư mục repo; token nhập an toàn khi chạy, không lưu vào UI.");
    copyFeedback.setAttribute("role", "status");
    copyPsBtn.addEventListener("click", () => copyText(snippets.psCommand, copyPsBtn, copyFeedback, "lệnh PowerShell 1-click"));
    setupRow.append(cmdCode, copyPsBtn);

    const details = el("details", "wc-agent-snippets");
    const summary = el("summary", "", "Xem cấu hình copy tay cho Antigravity · Codex · Claude Code");
    const snippetGrid = el("div", "wc-agent-snippet-grid");

    const addSnippetItem = (title, codeText, copyLabel) => {
      const card = el("div", "wc-agent-snippet-item");
      const top = el("div", "wc-agent-snippet-top");
      top.append(el("strong", "", title));
      const btn = el("button", "wc-button", "Copy");
      btn.type = "button";
      btn.addEventListener("click", () => copyText(codeText, btn, copyFeedback, copyLabel));
      top.append(btn);
      const pre = el("pre", "", codeText);
      card.append(top, pre);
      snippetGrid.append(card);
    };
    addSnippetItem("Antigravity (mcp_config.json)", snippets.antigravityJson, "JSON Antigravity");
    addSnippetItem("Codex CLI (.codex/config.toml)", snippets.codexToml, "TOML Codex");
    addSnippetItem("Claude Code (CLI chính thức)", snippets.claudeCli, "lệnh Claude CLI");
    details.append(summary, snippetGrid);
    setupBox.append(setupRow, copyFeedback, details);

    const dispatchForm = el("form", "wc-agent-dispatch");
    dispatchForm.autocomplete = "off";
    const dispatchTitle = el("div", "wc-agent-dispatch-head");
    dispatchTitle.append(
      el("strong", "", "Giao việc dùng quota Coding Agent"),
      el("small", "", "Đẩy brief vào hàng đợi D1 để agent local nhận và trả kết quả về dự án.")
    );
    const dispatchControls = el("div", "wc-agent-dispatch-controls");
    const presetSelect = el("select");
    presetSelect.name = "preset";
    presetSelect.setAttribute("aria-label", "Chọn Coding Agent và model quota");
    PRESETS.forEach((p) => presetSelect.add(new Option(p.label, p.value)));

    const fillBtn = el("button", "wc-button", "Lấy brief từ dự án");
    fillBtn.type = "button";

    const submitBtn = el("button", "wc-button wc-button-run", "Đẩy vào hàng đợi Agent");
    submitBtn.type = "submit";
    submitBtn.dataset.agentDispatchSubmit = "true";

    const promptInput = el("textarea");
    promptInput.name = "promptText";
    promptInput.rows = 3;
    promptInput.required = true;
    promptInput.placeholder = "Nhập brief / prompt cho agent (ví dụ: Viết 5 hook góc nỗi đau + JSON MEGA cho dự án này)...";

    const dispatchStatus = el("p", "wc-agent-feedback", "");
    dispatchStatus.setAttribute("role", "status");
    dispatchStatus.dataset.agentDispatchStatus = "true";

    fillBtn.addEventListener("click", () => {
      const brief = buildBriefFromProject();
      if (!brief) {
        dispatchStatus.textContent = "Hãy chọn một dự án trước để lấy brief tự động.";
        dispatchStatus.dataset.kind = "error";
        return;
      }
      promptInput.value = brief;
      dispatchStatus.textContent = "Đã điền brief từ dự án hiện tại. Kiểm tra lại rồi bấm Đẩy vào hàng đợi Agent.";
      dispatchStatus.dataset.kind = "ready";
    });

    dispatchForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (state.dispatching) return;
      const projectId = readProjectId();
      if (!projectId) {
        dispatchStatus.textContent = "Cần chọn một dự án ở thanh trên trước khi đẩy việc vào hàng đợi.";
        dispatchStatus.dataset.kind = "error";
        return;
      }
      const promptText = promptInput.value.trim();
      if (!promptText) {
        dispatchStatus.textContent = "Vui lòng nhập nội dung brief/prompt.";
        dispatchStatus.dataset.kind = "error";
        return;
      }
      const preset = PRESETS.find((item) => item.value === presetSelect.value) || PRESETS[0];
      state.dispatching = true;
      submitBtn.disabled = true;
      dispatchStatus.textContent = `Đang đẩy job cho ${preset.agentId} (${preset.modelHint})…`;
      dispatchStatus.dataset.kind = "";
      try {
        const response = await fetch("/api/integrations/agent-bridge/jobs", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            projectId,
            agentId: preset.agentId,
            taskType: preset.taskType,
            modelHint: preset.modelHint,
            promptText
          })
        });
        if (response.status === 401) {
          location.assign(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
          return;
        }
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.message || payload.error || `HTTP ${response.status}`);
        promptInput.value = "";
        dispatchStatus.textContent = `Đã đẩy job ${payload.job?.id || ""} cho ${preset.agentId}. Agent chạy tool chl_list_agent_jobs / chl_claim_agent_job để xử lý.`;
        dispatchStatus.dataset.kind = "ready";
        await loadStatus();
      } catch (err) {
        dispatchStatus.textContent = `Không đẩy được job: ${err.message || "lỗi kết nối"}`;
        dispatchStatus.dataset.kind = "error";
      } finally {
        state.dispatching = false;
        submitBtn.disabled = false;
      }
    });

    dispatchControls.append(presetSelect, fillBtn, submitBtn);
    dispatchForm.append(dispatchTitle, dispatchControls, promptInput, dispatchStatus);

    const jobsWrap = el("div", "wc-agent-jobs");
    jobsWrap.dataset.agentJobs = "true";

    panel.append(head, cardsWrap, setupBox, dispatchForm, jobsWrap);
  }

  function renderCards() {
    const wrap = $("[data-agent-cards]", panel);
    if (!wrap) return;
    wrap.replaceChildren();
    const onlineCount = state.agents.filter((a) => a.online).length;
    const banner = el(
      "div",
      `wc-agent-cloud-banner ${onlineCount > 0 ? "is-mcp" : "is-cloud"}`,
      onlineCount > 0
        ? `⚡ Đang kết nối ${onlineCount} MCP Agent trên Laptop — khi dùng iPad/Điện thoại không mở laptop, hệ thống vẫn tự động cho phép chạy qua Cloud Provider đã lưu key trên web.`
        : "☁️ Chế độ Cloud Provider (iPad / Điện thoại) đang bật sẵn: không cần kết nối MCP Laptop — bấm \"Tạo / Đẩy MCP\" trên từng Concept hoặc chạy ở Bước 1 để dùng trực tiếp APIMart / KIE.ai (Opus 5.5) đã lưu trong Vault."
    );
    banner.style.cssText = "grid-column:1/-1;padding:10px 12px;border-radius:10px;font-size:12.5px;line-height:1.45;font-weight:600;border:1px solid #9cc7ab;background:#edf7f0;color:#143822;";
    wrap.append(banner);
    state.agents.forEach((agent) => {
      const card = el("article", `wc-agent-card ${agent.online ? "is-online" : "is-offline"}`);
      const top = el("div", "wc-agent-card-top");
      top.append(el("strong", "", agent.displayName || agent.agentId));
      const badge = el("span", "wc-agent-badge", agent.online ? "Online" : "Chưa kết nối");
      badge.dataset.kind = agent.online ? "ready" : "offline";
      top.append(badge);
      const quota = el("p", "wc-agent-quota", agent.quotaProfile?.summary || "");
      const seen = agent.online && agent.lastSeenAt
        ? `Heartbeat: ${formatTime(agent.lastSeenAt)}`
        : "Chưa nhận MCP heartbeat";
      const meta = el("small", "wc-agent-meta", seen);
      card.append(top, quota, meta);
      wrap.append(card);
    });
  }

  async function cancelJob(jobId) {
    try {
      const response = await fetch(`/api/integrations/agent-bridge/jobs/${encodeURIComponent(jobId)}/cancel`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: "{}"
      });
      if (response.status === 401) {
        location.assign(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
        return;
      }
      await loadStatus();
    } catch {
      // Keep UI responsive; next refresh will show latest state
    }
  }

  function renderJobs() {
    const wrap = $("[data-agent-jobs]", panel);
    if (!wrap) return;
    wrap.replaceChildren();
    const header = el("div", "wc-agent-jobs-head");
    const pid = readProjectId();
    header.append(
      el("strong", "", pid ? `Hàng đợi Coding Agent (Dự án ${pid})` : "Hàng đợi Coding Agent (Tất cả dự án)"),
      el("small", "", `${state.jobs.length} job gần nhất`)
    );
    wrap.append(header);

    if (!state.jobs.length) {
      wrap.append(el("p", "wc-agent-empty", "Chưa có job nào trong hàng đợi cho scope hiện tại."));
      return;
    }

    const list = el("div", "wc-agent-job-list");
    state.jobs.forEach((job) => {
      const row = el("article", "wc-agent-job-item");
      const top = el("div", "wc-agent-job-top");
      const left = el("div", "wc-agent-job-title");
      left.append(
        el("strong", "", `${job.agentId} · ${job.modelHint}`),
        el("small", "", `${job.taskType} · ${formatTime(job.createdAt)}`)
      );
      const right = el("div", "wc-agent-job-actions");
      const pill = el("span", "wc-agent-badge", job.status);
      pill.dataset.kind = job.status === "complete" ? "ready" : (job.status === "failed" || job.status === "cancelled") ? "error" : "offline";
      right.append(pill);
      if (job.status === "queued") {
        const cancelBtn = el("button", "wc-button", "Huỷ");
        cancelBtn.type = "button";
        cancelBtn.addEventListener("click", () => cancelJob(job.id));
        right.append(cancelBtn);
      }
      top.append(left, right);

      const promptPreview = el("p", "wc-agent-job-prompt", job.promptText);
      row.append(top, promptPreview);

      if (job.status === "complete" && job.result) {
        const resBox = el("div", "wc-agent-job-result");
        const originLabel = job.result.origin ? `Nguồn: ${job.result.origin}` : "Kết quả từ MCP";
        resBox.append(el("small", "", originLabel));
        if (job.result.assetUrl) {
          const link = document.createElement("a");
          link.href = job.result.assetUrl;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = `Mở asset: ${job.result.assetUrl}`;
          resBox.append(link);
        }
        if (job.result.output !== null && job.result.output !== undefined) {
          const outText = typeof job.result.output === "string"
            ? job.result.output
            : JSON.stringify(job.result.output, null, 2);
          resBox.append(el("pre", "", outText.slice(0, 600)));
        }
        row.append(resBox);
      } else if (job.status === "failed" && job.errorMessage) {
        row.append(el("p", "wc-agent-job-error", `Lỗi: ${job.errorMessage}`));
      }

      list.append(row);
    });
    wrap.append(list);
  }

  async function loadStatus() {
    if (state.loading) return;
    buildShellOnce();
    state.loading = true;
    const refreshBtn = $("[data-agent-bridge-refresh]", panel);
    if (refreshBtn) refreshBtn.disabled = true;
    try {
      const pid = readProjectId();
      const qs = pid ? `?projectId=${encodeURIComponent(pid)}&limit=15` : "?limit=15";
      const response = await fetch(`/api/integrations/agent-bridge/status${qs}`, {
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      });
      if (response.status === 401) return;
      const payload = await response.json().catch(() => null);
      if (response.ok && payload?.ok) {
        if (Array.isArray(payload.agents)) state.agents = payload.agents;
        if (Array.isArray(payload.jobs)) state.jobs = payload.jobs;
      }
    } catch {
      // Keep default offline cards honestly if backend unreachable
    } finally {
      state.loading = false;
      if (refreshBtn) refreshBtn.disabled = false;
      renderCards();
      renderJobs();
    }
  }

  buildShellOnce();
  renderCards();
  renderJobs();

  const observer = new MutationObserver(() => {
    if (!dialog.hidden) loadStatus();
  });
  observer.observe(dialog, { attributes: true, attributeFilter: ["hidden"] });

  window.addEventListener("workflow:snapshot", (event) => {
    state.projectId = event.detail?.projectId || "";
    state.snapshot = event.detail?.snapshot || null;
    if (!dialog.hidden) loadStatus();
  });

  window.addEventListener("workflow:project-changing", (event) => {
    state.projectId = event.detail?.projectId || "";
    if (!dialog.hidden) loadStatus();
  });
})();
