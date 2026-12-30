(() => {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const STORAGE_MOTION_KEY = "chl_motion";
  const STORAGE_SIDEBAR_KEY = "chl_side_collapsed";
  const VALID_VIEWS = new Set(["autopilot", "insight", "creative", "remix", "angles", "export", "clone", "templates"]);

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  function safeStorageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignore storage errors in restricted contexts.
    }
  }

  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = String(text);
    return el;
  }

  function makeSvg(paths, viewBox = "0 0 24 24") {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", viewBox);
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.9");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    for (const def of paths) {
      const node = document.createElementNS(SVG_NS, def.tag || "path");
      for (const [k, v] of Object.entries(def)) {
        if (k !== "tag") node.setAttribute(k, String(v));
      }
      svg.append(node);
    }
    return svg;
  }

  function normalizeText(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase()
      .trim();
  }

  function clickSelector(selector) {
    const target = $(selector);
    if (target && typeof target.click === "function") {
      target.click();
      return true;
    }
    return false;
  }

  function navigateToView(viewId) {
    if (clickSelector(`[data-studio-view-btn="${viewId}"]`)) return true;
    const host = $("[data-wc-autopilot]");
    if (host && VALID_VIEWS.has(viewId)) {
      const prevView = host.dataset.studioView || "autopilot";
      host.dataset.studioView = viewId;
      window.dispatchEvent(new CustomEvent("studio:view-changed", { detail: { view: viewId, prevView } }));
      return true;
    }
    return false;
  }

  function navigateToAccount() {
    const link = $('.wc-studio-nav a[href="/account"], a[href="/account"]');
    if (link && typeof link.click === "function") {
      link.click();
      return;
    }
    window.location.assign("/account");
  }

  function getActiveView() {
    const host = $("[data-wc-autopilot]");
    if (host && host.dataset.studioView) return host.dataset.studioView;
    const activeBtn = $("[data-studio-view-btn].is-active, [data-studio-view-btn][aria-current='page']");
    return activeBtn?.dataset.studioViewBtn || "autopilot";
  }

  /* ------------------------------------------------------------------ */
  /* 1. Preferences: Reduced Motion & Collapsible Sidebar               */
  /* ------------------------------------------------------------------ */

  function isMotionOff() {
    return document.documentElement.dataset.motion === "off";
  }

  function syncMotionButtons() {
    const off = isMotionOff();
    $$("[data-nl-motion-toggle]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(off));
      btn.classList.toggle("is-active", off);
    });
  }

  function setMotionOff(off) {
    if (off) {
      document.documentElement.dataset.motion = "off";
      safeStorageSet(STORAGE_MOTION_KEY, "off");
    } else {
      delete document.documentElement.dataset.motion;
      safeStorageSet(STORAGE_MOTION_KEY, "on");
    }
    syncMotionButtons();
    window.dispatchEvent(new CustomEvent("studio:motion-changed", { detail: { motionOff: off } }));
  }

  function toggleMotion() {
    setMotionOff(!isMotionOff());
  }

  function syncSidebarCollapseState(collapsed) {
    const shell = $(".wc-studio-shell");
    if (shell) {
      if (collapsed) {
        shell.setAttribute("data-nl-collapsed", "true");
      } else {
        shell.removeAttribute("data-nl-collapsed");
      }
    }
    $$("[data-nl-side-collapse]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(collapsed));
      btn.setAttribute("aria-expanded", String(!collapsed));
      btn.classList.toggle("is-active", collapsed);
    });
  }

  function setSidebarCollapsed(collapsed) {
    safeStorageSet(STORAGE_SIDEBAR_KEY, collapsed ? "true" : "false");
    syncSidebarCollapseState(collapsed);
    window.dispatchEvent(new CustomEvent("studio:sidebar-toggled", { detail: { collapsed } }));
  }

  function toggleSidebarCollapse() {
    const shell = $(".wc-studio-shell");
    const current = shell
      ? shell.getAttribute("data-nl-collapsed") === "true"
      : safeStorageGet(STORAGE_SIDEBAR_KEY) === "true";
    setSidebarCollapsed(!current);
  }

  function initPreferences() {
    if (safeStorageGet(STORAGE_MOTION_KEY) === "off") {
      document.documentElement.dataset.motion = "off";
    }
    syncMotionButtons();

    const savedCollapsed = safeStorageGet(STORAGE_SIDEBAR_KEY) === "true";
    syncSidebarCollapseState(savedCollapsed);

    document.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      if (target.closest("[data-nl-side-collapse]")) {
        event.preventDefault();
        toggleSidebarCollapse();
        return;
      }
      if (target.closest("[data-nl-motion-toggle]")) {
        event.preventDefault();
        toggleMotion();
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* 2. Native WebGL GLSL Aurora Background                             */
  /* ------------------------------------------------------------------ */

  const VERTEX_SHADER = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FRAGMENT_SHADER = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec2 vUv;
    uniform float uTime;
    uniform vec2 uRes;
    uniform vec2 uMouse;
    uniform float uLight;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p *= 2.02;
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec2 uv = vUv;
      vec2 p = (uv - 0.5) * vec2(uRes.x / max(uRes.y, 1.0), 1.0);
      p += uMouse * 0.06;
      float t = uTime * 0.035;

      float n1 = fbm(p * 1.6 + vec2(t, -t * 0.7));
      float n2 = fbm(p * 2.4 + vec2(-t * 0.8, t * 0.5) + n1);
      float ribbon = smoothstep(0.42, 0.86, n1 * 0.65 + n2 * 0.5);

      vec3 lime = vec3(0.776, 0.949, 0.306);
      vec3 mint = vec3(0.204, 0.827, 0.6);
      vec3 base = mix(vec3(0.024, 0.035, 0.027), vec3(0.04, 0.06, 0.048), uLight);

      float top = smoothstep(0.15, 1.05, uv.y + (n2 - 0.5) * 0.4);
      vec3 col = base;
      col += lime * ribbon * 0.10 * top;
      col += mint * smoothstep(0.55, 0.95, n2) * 0.07 * (1.0 - uv.y * 0.5);

      float glow = smoothstep(0.95, 0.0, distance(uv, vec2(0.78, 0.92)));
      col += lime * glow * 0.05;

      float vig = smoothstep(1.25, 0.35, length((uv - 0.5) * vec2(1.15, 1.0)));
      col *= mix(0.72, 1.0, vig);

      float g = hash(uv * uRes + fract(uTime));
      col += (g - 0.5) * 0.012;

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  function initAmbientCanvas() {
    if (!document.body || $(".nl-gl-ambient")) return;

    const canvas = make("canvas", "nl-gl-ambient");
    canvas.setAttribute("aria-hidden", "true");
    document.body.prepend(canvas);

    let gl = null;
    let program = null;
    let buffer = null;
    let vs = null;
    let fs = null;

    const cleanupFailure = () => {
      try {
        if (gl) {
          if (buffer) gl.deleteBuffer(buffer);
          if (program) gl.deleteProgram(program);
          if (vs) gl.deleteShader(vs);
          if (fs) gl.deleteShader(fs);
        }
      } catch {
        // Silent fallback.
      }
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    };

    try {
      const ctxOpts = {
        antialias: false,
        alpha: false,
        depth: false,
        stencil: false,
        powerPreference: "low-power"
      };
      gl = canvas.getContext("webgl", ctxOpts)
        || canvas.getContext("experimental-webgl", ctxOpts)
        || canvas.getContext("webgl2", ctxOpts);
      if (!gl) {
        cleanupFailure();
        return;
      }

      vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
      fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      if (!vs || !fs) {
        cleanupFailure();
        return;
      }

      program = gl.createProgram();
      if (!program) {
        cleanupFailure();
        return;
      }
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        cleanupFailure();
        return;
      }

      gl.useProgram(program);

      const posLoc = gl.getAttribLocation(program, "aPos");
      const uTimeLoc = gl.getUniformLocation(program, "uTime");
      const uResLoc = gl.getUniformLocation(program, "uRes");
      const uMouseLoc = gl.getUniformLocation(program, "uMouse");
      const uLightLoc = gl.getUniformLocation(program, "uLight");

      buffer = gl.createBuffer();
      if (!buffer || posLoc < 0) {
        cleanupFailure();
        return;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      let width = 1;
      let height = 1;
      let lightVal = document.documentElement.dataset.atTheme === "light" ? 1 : 0;

      const updateTheme = () => {
        lightVal = document.documentElement.dataset.atTheme === "light" ? 1 : 0;
      };

      const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
        width = canvas.clientWidth || window.innerWidth || 1;
        height = canvas.clientHeight || window.innerHeight || 1;
        const pixelW = Math.max(1, Math.round(width * dpr));
        const pixelH = Math.max(1, Math.round(height * dpr));
        if (canvas.width !== pixelW || canvas.height !== pixelH) {
          canvas.width = pixelW;
          canvas.height = pixelH;
        }
        gl.viewport(0, 0, canvas.width, canvas.height);
        updateTheme();
      };

      resize();

      let targetX = 0;
      let targetY = 0;
      let mouseX = 0;
      let mouseY = 0;

      const onPointerMove = (event) => {
        const vw = window.innerWidth || 1;
        const vh = window.innerHeight || 1;
        targetX = (event.clientX / vw - 0.5) * 2;
        targetY = (event.clientY / vh - 0.5) * -2;
      };

      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("resize", resize, { passive: true });

      let ro = null;
      if (typeof ResizeObserver === "function") {
        ro = new ResizeObserver(resize);
        ro.observe(document.documentElement);
      }

      let themeObs = null;
      if (typeof MutationObserver === "function") {
        themeObs = new MutationObserver(updateTheme);
        themeObs.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ["data-at-theme"]
        });
      }

      const reduceMedia = typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : { matches: false };

      let uTime = 0;
      let lastNow = performance.now();
      let rafId = 0;
      let contextLost = false;

      canvas.addEventListener("webglcontextlost", (event) => {
        event.preventDefault();
        contextLost = true;
        if (rafId) cancelAnimationFrame(rafId);
      });

      canvas.addEventListener("webglcontextrestored", () => {
        contextLost = false;
        lastNow = performance.now();
        rafId = requestAnimationFrame(frame);
      });

      const frame = (now) => {
        if (contextLost) return;
        rafId = requestAnimationFrame(frame);
        const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
        lastNow = now;

        const paused = Boolean(reduceMedia.matches) || isMotionOff();
        if (!paused) {
          uTime += dt;
        }

        mouseX += (targetX - mouseX) * 0.04;
        mouseY += (targetY - mouseY) * 0.04;

        gl.uniform1f(uTimeLoc, uTime);
        gl.uniform2f(uResLoc, width, height);
        gl.uniform2f(uMouseLoc, mouseX, mouseY);
        gl.uniform1f(uLightLoc, lightVal);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };

      rafId = requestAnimationFrame(frame);

      window.addEventListener("pagehide", () => {
        if (rafId) cancelAnimationFrame(rafId);
        if (ro) ro.disconnect();
        if (themeObs) themeObs.disconnect();
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("resize", resize);
      }, { once: true });
    } catch {
      cleanupFailure();
    }
  }

  /* ------------------------------------------------------------------ */
  /* 3. Command Palette (⌘K / Ctrl+K)                                   */
  /* ------------------------------------------------------------------ */

  const ICONS = {
    view: [{ tag: "rect", x: "3", y: "4", width: "18", height: "16", rx: "3" }, { tag: "path", d: "M8 10h8M8 14h5" }],
    tool: [{ tag: "path", d: "M12 3l2.4 5.2L20 10l-5.6 1.8L12 17l-2.4-5.2L4 10l5.6-1.8Z" }],
    theme: [{ tag: "path", d: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" }],
    motion: [{ tag: "circle", cx: "12", cy: "12", r: "8" }, { tag: "path", d: "M10 9l5 3-5 3Z" }],
    search: [{ tag: "circle", cx: "11", cy: "11", r: "7" }, { tag: "path", d: "m20 20-3.5-3.5" }],
    close: [{ tag: "path", d: "M18 6 6 18M6 6l12 12" }],
    menu: [{ tag: "path", d: "M4 7h16M4 12h16M4 17h16" }]
  };

  function getCommandItems() {
    return [
      {
        id: "view:autopilot",
        label: "01 Sản phẩm thật",
        hint: "Nguồn thật S0 · Ảnh sản phẩm & bao bì",
        tag: "Quy trình",
        icon: "view",
        run: () => navigateToView("autopilot")
      },
      {
        id: "view:insight",
        label: "02 Động cơ mua",
        hint: "Phân tích motivator & góc đánh",
        tag: "Quy trình",
        icon: "view",
        run: () => navigateToView("insight")
      },
      {
        id: "view:creative",
        label: "03 Kịch bản Opus 5.5",
        hint: "Ma trận hook & kịch bản video",
        tag: "Quy trình",
        icon: "view",
        run: () => navigateToView("creative")
      },
      {
        id: "view:remix",
        label: "04 Dựng & Xuất bản",
        hint: "Dựng clip, kiểm tra & xuất bản",
        tag: "Quy trình",
        icon: "view",
        run: () => navigateToView("remix")
      },
      {
        id: "view:angles",
        label: "Radar Angle VN",
        hint: "Soi angle thắng thị trường Việt Nam",
        tag: "Công cụ",
        icon: "tool",
        run: () => navigateToView("angles")
      },
      {
        id: "view:export",
        label: "Social Plan HTML",
        hint: "Xuất bản kế hoạch & deliverables HTML",
        tag: "Công cụ",
        icon: "tool",
        run: () => navigateToView("export")
      },
      {
        id: "view:templates",
        label: "Kho Template Video",
        hint: "17 mẫu khung video chuẩn GOLD (8803/8911/9510/9621) + Để AI tự chọn + Clone-to-Template",
        tag: "Công cụ",
        icon: "tool",
        run: () => navigateToView("templates")
      },
      {
        id: "view:clone",
        label: "Clone Video 1-1",
        hint: "Studio nhân bản 1-1 chuẩn REA-Video · Opus 5.5 (tách riêng khỏi Social Plan)",
        tag: "Công cụ",
        icon: "tool",
        run: () => navigateToView("clone")
      },
      {
        id: "tool:evg",
        label: "Đấu nối EVG",
        hint: "Mở luồng nhập EVG Handoff",
        tag: "Công cụ",
        icon: "tool",
        run: () => clickSelector('[data-evg-open="import"]') || clickSelector("[data-evg-open]")
      },
      {
        id: "tool:projects",
        label: "Dự án & Nguồn",
        hint: "Quản lý dự án và nguồn sản phẩm",
        tag: "Công cụ",
        icon: "tool",
        run: () => clickSelector('[data-studio-nav="projects"]')
      },
      {
        id: "tool:provider",
        label: "Thiết lập chạy & Provider",
        hint: "Cấu hình OpenRouter / API key & model",
        tag: "Công cụ",
        icon: "tool",
        run: () => clickSelector("[data-wc-provider-open-top]") || clickSelector("[data-gd-open-provider]")
      },
      {
        id: "tool:account",
        label: "Tài khoản",
        hint: "Đi tới trang tài khoản",
        tag: "Hệ thống",
        icon: "tool",
        run: navigateToAccount
      },
      {
        id: "tool:settings",
        label: "Cài đặt",
        hint: "Mở cài đặt studio",
        tag: "Hệ thống",
        icon: "tool",
        run: () => clickSelector('[data-studio-nav="settings"]')
      },
      {
        id: "pref:theme",
        label: "Đổi giao diện Studio / Daylight",
        hint: document.documentElement.dataset.atTheme === "dark" ? "Đang ở chế độ Tối · Bấm để chuyển Sáng" : "Đang ở chế độ Sáng · Bấm để chuyển Tối",
        tag: "Tùy chỉnh",
        icon: "theme",
        run: () => clickSelector("[data-at-theme-toggle]")
      },
      {
        id: "pref:motion",
        label: "Bật / Tắt Giảm chuyển động",
        hint: isMotionOff() ? "Đang giảm chuyển động · Bấm để bật lại" : "Đang bật hiệu ứng · Bấm để giảm chuyển động",
        tag: "Tùy chỉnh",
        icon: "motion",
        run: toggleMotion
      }
    ];
  }

  function initCommandPalette() {
    if (!document.body || $(".nl-cmd-dialog")) return;

    const backdrop = make("div", "nl-cmd-backdrop");
    backdrop.hidden = true;

    const dialog = make("section", "nl-cmd-dialog");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-label", "Bảng lệnh nhanh");
    dialog.hidden = true;

    const head = make("div", "nl-cmd-head");
    const searchIcon = make("span", "nl-cmd-search-icon");
    searchIcon.append(makeSvg(ICONS.search));

    const input = make("input", "nl-cmd-input");
    input.type = "search";
    input.placeholder = "Đi tới màn hình, công cụ, đổi giao diện…";
    input.setAttribute("aria-label", "Tìm lệnh nhanh");
    input.setAttribute("autocomplete", "off");
    input.setAttribute("spellcheck", "false");

    const escHint = make("kbd", "nl-cmd-kbd", "ESC");
    head.append(searchIcon, input, escHint);

    const list = make("div", "nl-cmd-list");
    list.setAttribute("role", "listbox");
    list.setAttribute("aria-label", "Danh sách lệnh");

    const foot = make("div", "nl-cmd-foot");
    const navHint = make("span", "nl-cmd-foot-hints", "↑↓ chọn · ↵ mở · ESC đóng");
    const countLabel = make("span", "nl-cmd-count", "0 lệnh");
    foot.append(navHint, countLabel);

    dialog.append(head, list, foot);
    document.body.append(backdrop, dialog);

    let isOpen = false;
    let activeIndex = 0;
    let filteredItems = [];
    let lastFocused = null;

    function syncOpenTriggers() {
      $$("[data-nl-cmd-open]").forEach((btn) => {
        btn.setAttribute("aria-expanded", String(isOpen));
      });
    }

    function updateSelectionVisual() {
      const buttons = $$("[data-nl-cmd-idx]", list);
      buttons.forEach((btn, idx) => {
        const active = idx === activeIndex;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", String(active));
        if (active) {
          btn.scrollIntoView({ block: "nearest" });
        }
      });
    }

    function runItem(item) {
      if (!item) return;
      closePalette(false);
      item.run();
      if (!document.activeElement || document.activeElement === document.body || dialog.contains(document.activeElement)) {
        if (lastFocused && typeof lastFocused.focus === "function" && lastFocused.isConnected) {
          lastFocused.focus();
        }
      }
      lastFocused = null;
    }

    function renderList() {
      const query = normalizeText(input.value);
      const all = getCommandItems();
      filteredItems = query
        ? all.filter((item) => normalizeText(`${item.label} ${item.hint} ${item.tag}`).includes(query))
        : all;

      if (activeIndex >= filteredItems.length) {
        activeIndex = 0;
      }

      list.replaceChildren();
      countLabel.textContent = `${filteredItems.length} lệnh`;

      if (filteredItems.length === 0) {
        list.append(make("p", "nl-cmd-empty", `Không có kết quả cho “${input.value.trim()}”`));
        return;
      }

      filteredItems.forEach((item, idx) => {
        const btn = make("button", "nl-cmd-item");
        btn.type = "button";
        btn.setAttribute("role", "option");
        btn.dataset.nlCmdIdx = String(idx);
        const active = idx === activeIndex;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", String(active));

        const iconWrap = make("span", "nl-cmd-item-icon");
        iconWrap.append(makeSvg(ICONS[item.icon] || ICONS.view));

        const copy = make("span", "nl-cmd-item-copy");
        copy.append(
          make("span", "nl-cmd-item-label", item.label),
          make("span", "nl-cmd-item-hint", item.hint)
        );

        const tag = make("span", "nl-cmd-item-tag", item.tag);
        btn.append(iconWrap, copy, tag);

        btn.addEventListener("mouseenter", () => {
          activeIndex = idx;
          updateSelectionVisual();
        });

        btn.addEventListener("click", () => runItem(item));

        list.append(btn);
      });
    }

    function openPalette() {
      if (isOpen) return;
      lastFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      isOpen = true;
      backdrop.hidden = false;
      dialog.hidden = false;
      input.value = "";
      activeIndex = 0;
      renderList();
      syncOpenTriggers();
      window.requestAnimationFrame(() => input.focus());
    }

    function closePalette(restoreFocus = true) {
      if (!isOpen) return;
      isOpen = false;
      backdrop.hidden = true;
      dialog.hidden = true;
      syncOpenTriggers();
      if (restoreFocus && lastFocused && typeof lastFocused.focus === "function" && lastFocused.isConnected) {
        lastFocused.focus();
        lastFocused = null;
      }
    }

    input.addEventListener("input", () => {
      activeIndex = 0;
      renderList();
    });

    dialog.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closePalette(true);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        if (filteredItems.length > 0) {
          activeIndex = (activeIndex + 1) % filteredItems.length;
          updateSelectionVisual();
        }
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        if (filteredItems.length > 0) {
          activeIndex = (activeIndex - 1 + filteredItems.length) % filteredItems.length;
          updateSelectionVisual();
        }
      } else if (event.key === "Enter") {
        event.preventDefault();
        runItem(filteredItems[activeIndex]);
      }
    });

    backdrop.addEventListener("click", () => closePalette(true));

    document.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      if (target.closest("[data-nl-cmd-open]")) {
        event.preventDefault();
        if (isOpen) closePalette(true);
        else openPalette();
      }
    });

    document.addEventListener("keydown", (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (isOpen) closePalette(true);
        else openPalette();
      }
    });

    syncOpenTriggers();
  }

  /* ------------------------------------------------------------------ */
  /* 4. Mobile Bottom Navigation (< 1024px) + "Thêm" Sheet              */
  /* ------------------------------------------------------------------ */

  function initMobileNav() {
    if (!document.body || $(".nl-mobile-nav")) return;
    if (!$(".wc-studio-shell, [data-wc-autopilot], [data-studio-view-btn]")) return;

    const quickItems = [
      { view: "autopilot", label: "01 Sản phẩm", paths: [{ tag: "rect", x: "4", y: "4", width: "7", height: "7", rx: "1" }, { tag: "rect", x: "13", y: "4", width: "7", height: "7", rx: "1" }, { tag: "rect", x: "4", y: "13", width: "7", height: "7", rx: "1" }, { tag: "rect", x: "13", y: "13", width: "7", height: "7", rx: "1" }] },
      { view: "angles", label: "Radar", paths: [{ tag: "circle", cx: "12", cy: "12", r: "8" }, { tag: "circle", cx: "12", cy: "12", r: "3" }, { tag: "path", d: "M12 4v2m8 6h-2m-6 8v-2M4 12h2" }] },
      { view: "export", label: "Concepts", paths: [{ tag: "path", d: "M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" }] },
      { view: "creative", label: "Kịch bản", paths: [{ tag: "rect", x: "3", y: "4", width: "18", height: "16", rx: "2" }, { tag: "path", d: "M7 9h10M7 13h6" }] }
    ];

    const allTenItems = [
      { type: "view", id: "autopilot", label: "01 Sản phẩm thật" },
      { type: "view", id: "insight", label: "02 Động cơ mua" },
      { type: "view", id: "creative", label: "03 Kịch bản Opus 5.5" },
      { type: "view", id: "remix", label: "04 Dựng & Xuất bản" },
      { type: "view", id: "angles", label: "Radar Angle VN (4 kênh)" },
      { type: "view", id: "export", label: "12 Concepts & Social Plan" },
      { type: "view", id: "templates", label: "Kho Template Video · Trạm Render AI" },
      { type: "view", id: "clone", label: "Clone Video 1-1 · REA-Video" },
      { type: "action", id: "execmode", label: "☁️ Cloud / MCP Laptop", run: () => clickSelector("[data-exec-mode-pill]") },
      { type: "action", id: "evg", label: "Đấu nối EVG", run: () => clickSelector('[data-evg-open="import"]') || clickSelector("[data-evg-open]") },
      { type: "action", id: "projects", label: "Dự án & Nguồn", run: () => clickSelector('[data-studio-nav="projects"]') },
      { type: "action", id: "settings", label: "Cài đặt API Key", run: () => clickSelector('[data-studio-nav="settings"]') },
      { type: "action", id: "account", label: "Tài khoản", run: navigateToAccount }
    ];

    const nav = make("nav", "nl-mobile-nav");
    nav.setAttribute("aria-label", "Điều hướng nhanh di động");

    const barList = make("ul", "nl-mobile-nav-list");
    const quickButtons = new Map();

    quickItems.forEach((item) => {
      const li = make("li");
      const btn = make("button", "nl-mobile-nav-btn");
      btn.type = "button";
      btn.dataset.nlMobileView = item.view;
      btn.append(makeSvg(item.paths), make("span", "", item.label));
      btn.addEventListener("click", () => {
        closeSheet(false);
        navigateToView(item.view);
      });
      quickButtons.set(item.view, btn);
      li.append(btn);
      barList.append(li);
    });

    const moreLi = make("li");
    const moreBtn = make("button", "nl-mobile-nav-btn");
    moreBtn.type = "button";
    moreBtn.setAttribute("aria-haspopup", "dialog");
    moreBtn.setAttribute("aria-expanded", "false");
    moreBtn.append(makeSvg(ICONS.menu), make("span", "", "Thêm"));
    moreLi.append(moreBtn);
    barList.append(moreLi);
    nav.append(barList);

    const sheet = make("div", "nl-mobile-sheet");
    sheet.hidden = true;

    const scrim = make("div", "nl-mobile-sheet-scrim");
    const panel = make("section", "nl-mobile-sheet-panel");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-label", "Tất cả màn hình & công cụ");

    const sheetHead = make("div", "nl-mobile-sheet-head");
    sheetHead.append(make("strong", "nl-mobile-sheet-title", "Creative Hook Lab"));
    const closeBtn = make("button", "nl-mobile-sheet-close");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Đóng menu");
    closeBtn.append(makeSvg(ICONS.close));
    sheetHead.append(closeBtn);

    const sheetGrid = make("div", "nl-mobile-sheet-grid");
    const sheetViewButtons = new Map();

    allTenItems.forEach((item) => {
      const btn = make("button", "nl-mobile-sheet-item");
      btn.type = "button";
      if (item.type === "view") {
        btn.dataset.nlSheetView = item.id;
        sheetViewButtons.set(item.id, btn);
      }
      btn.append(
        makeSvg(item.type === "view" ? ICONS.view : ICONS.tool),
        make("span", "", item.label)
      );
      btn.addEventListener("click", () => {
        closeSheet(false);
        if (item.type === "view") {
          navigateToView(item.id);
        } else if (typeof item.run === "function") {
          item.run();
        }
      });
      sheetGrid.append(btn);
    });

    panel.append(sheetHead, sheetGrid);
    sheet.append(scrim, panel);
    document.body.append(nav, sheet);

    let sheetOpen = false;

    function syncActiveView(viewId) {
      const current = VALID_VIEWS.has(viewId) ? viewId : "autopilot";
      quickButtons.forEach((btn, id) => {
        const active = id === current;
        btn.classList.toggle("is-active", active);
        if (active) btn.setAttribute("aria-current", "page");
        else btn.removeAttribute("aria-current");
      });
      sheetViewButtons.forEach((btn, id) => {
        const active = id === current;
        btn.classList.toggle("is-active", active);
        if (active) btn.setAttribute("aria-current", "page");
        else btn.removeAttribute("aria-current");
      });
    }

    function openSheet() {
      if (sheetOpen) return;
      sheetOpen = true;
      sheet.hidden = false;
      moreBtn.setAttribute("aria-expanded", "true");
      moreBtn.classList.add("is-active");
      window.requestAnimationFrame(() => closeBtn.focus());
    }

    function closeSheet(restoreFocus = true) {
      if (!sheetOpen) return;
      sheetOpen = false;
      sheet.hidden = true;
      moreBtn.setAttribute("aria-expanded", "false");
      moreBtn.classList.remove("is-active");
      if (restoreFocus) moreBtn.focus();
    }

    moreBtn.addEventListener("click", () => {
      if (sheetOpen) closeSheet(true);
      else openSheet();
    });

    $("[data-mobile-drawer-toggle]")?.addEventListener("click", () => {
      if (sheetOpen) closeSheet(false);
      else openSheet();
    });

    scrim.addEventListener("click", () => closeSheet(true));
    closeBtn.addEventListener("click", () => closeSheet(true));

    document.addEventListener("keydown", (event) => {
      if (sheetOpen && event.key === "Escape") {
        event.preventDefault();
        closeSheet(true);
      }
    });

    window.addEventListener("studio:view-changed", (event) => {
      const next = event?.detail?.view || getActiveView();
      syncActiveView(next);
    });

    syncActiveView(getActiveView());
  }

  /* ------------------------------------------------------------------ */
  /* Bootstrap                                                          */
  /* ------------------------------------------------------------------ */

  function bootstrap() {
    initPreferences();
    initAmbientCanvas();
    initCommandPalette();
    initMobileNav();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap, { once: true });
  } else {
    bootstrap();
  }
})();
