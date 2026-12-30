/**
 * Video Template Studio Gallery UI (Trạm Render Video AI UX × Creative Hook Lab)
 * Connects directly to /api/templates (D1 0033 + Core SSOT), supports:
 *   - 4 top tabs (Tạo video | Template | Nhân vật | Đang làm)
 *   - Category filter pills + Product-Fit prefilter (Guardrail #1)
 *   - Toggle Bật/Tắt hình động (OFF by default on mobile < 640px, plays 1 active loop at a time)
 *   - Card #0 "Để AI tự chọn" -> Top-3 recommender with $ estimates (Guardrail #5, zero auto-spend)
 *   - Detail Drawer showing locked Pillar/Track/Muse2 Mode/S0 Slots/G1..G5 QA Gates + Select-Lock (Rule #22AL)
 *   - "+ Lưu từ Clip Clone" 1-click converter to DRAFT_CLONE (0 redeploy!)
 */
(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

  function mount(rootEl, opts = {}) {
    if (!rootEl) return null;
    const state = {
      projectId: opts.projectId || '',
      projectName: opts.projectName || 'Sản phẩm hiện tại',
      productThumbUrl: opts.productThumbUrl || '',
      topTab: 'templates',
      category: 'all',
      formFactor: '',
      sizeCm: '',
      hasMirror: false,
      search: '',
      motionEnabled: window.innerWidth >= 640,
      playingId: null,
      templates: [],
      categories: [],
      countsByStatus: {},
      activeLock: null,
      aiTop3: null,
      selectedDrawerTpl: null,
      showCloneForm: false,
      loading: false,
      notice: ''
    };

    async function fetchJson(url, init) {
      const res = await fetch(url, init);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.reasonVi || data.message || data.error || `HTTP ${res.status}`);
      return data;
    }

    async function loadTemplates() {
      state.loading = true;
      render();
      try {
        const qs = new URLSearchParams();
        if (state.category && state.category !== 'all') qs.set('category', state.category);
        if (state.category === 'clone_new') qs.set('includeDrafts', '1');
        if (state.formFactor) qs.set('formFactor', state.formFactor);
        if (state.sizeCm) qs.set('sizeCm', state.sizeCm);
        if (state.hasMirror) qs.set('hasMirror', '1');
        if (state.search.trim()) qs.set('q', state.search.trim());
        const data = await fetchJson(`/api/templates?${qs.toString()}`);
        state.templates = data.templates || [];
        state.categories = data.categories || [];
        state.countsByStatus = data.countsByStatus || {};
        if (state.projectId) {
          const lk = await fetchJson(`/api/templates/select-lock?projectId=${encodeURIComponent(state.projectId)}`).catch(() => ({ lock: null }));
          state.activeLock = lk.lock || null;
        }
      } catch (err) {
        state.notice = `Lỗi tải kho template: ${err.message}`;
      } finally {
        state.loading = false;
        render();
      }
    }

    async function runAiRecommend() {
      try {
        state.notice = 'Đang chấm điểm Top-3 mẫu phù hợp (chưa tiêu tiền API)...';
        render();
        const data = await fetchJson('/api/templates/recommend', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: state.projectName,
            category: state.category === 'all' ? '' : state.category,
            formFactor: state.formFactor,
            sizeCm: Number(state.sizeCm || 0),
            hasMirrorSurface: state.hasMirror
          })
        });
        state.aiTop3 = data.top3 || [];
        state.notice = '';
        render();
      } catch (err) {
        state.notice = `Không thể chấm gợi ý AI: ${err.message}`;
        render();
      }
    }

    async function lockTemplate(tpl) {
      if (!state.projectId) {
        state.notice = 'Hãy chọn 1 dự án ở thanh trên cùng trước khi khóa Template (Rule #22AL).';
        render();
        return;
      }
      try {
        const res = await fetchJson('/api/templates/select-lock', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId: state.projectId,
            templateId: tpl.id,
            productContext: {
              name: state.projectName,
              formFactor: state.formFactor,
              sizeCm: Number(state.sizeCm || 0),
              hasMirrorSurface: state.hasMirror
            },
            selectedBy: 'owner_web_ui'
          })
        });
        state.activeLock = res.lock;
        state.selectedDrawerTpl = null;
        state.notice = `Đã khóa ${tpl.code} (${tpl.ui.title}) cùng bộ cổng QA ${tpl.qaProfile.rules.join(', ')} cho dự án! Chưa tiêu $0.01 — sẵn sàng chạy Gate 0.`;
        render();
      } catch (err) {
        state.notice = `Không thể khóa mẫu: ${err.message}`;
        render();
      }
    }

    async function submitCloneToTemplate(formEl) {
      const fd = new FormData(formEl);
      const title = String(fd.get('title') || '').trim();
      const pillar = String(fd.get('pillar') || '#6A');
      const category = String(fd.get('category') || 'home_kitchen');
      const durationS = Number(fd.get('durationS') || 45);
      const cloneRunId = String(fd.get('cloneRunId') || '').trim();
      if (!title) {
        state.notice = 'Nhập tên mẫu viral cần chuyển thành Template.';
        render();
        return;
      }
      try {
        const res = await fetchJson('/api/templates/from-clone', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            cloneRunId: cloneRunId || `manual_${Date.now()}`,
            cloneRun: { id: cloneRunId || `manual_${Date.now()}`, sourceTitle: title, sourcePlatform: 'viral', durationS },
            overrides: { title, pillar, categories: [category], durationS }
          })
        });
        state.showCloneForm = false;
        state.category = 'clone_new';
        state.notice = `Đã lưu "${res.template.ui.title}" ở trạng thái DRAFT_CLONE (0 deploy!). Bấm xem để chạy Pilot #1 kiểm định G1..G5.`;
        await loadTemplates();
      } catch (err) {
        state.notice = `Lỗi lưu clone thành template: ${err.message}`;
        render();
      }
    }

    function renderCard(tpl) {
      const fit = tpl.fitCheck || { compatible: true, reasonVi: '' };
      const isSelected = state.activeLock?.templateId === tpl.id;
      const isPlaying = state.motionEnabled && state.playingId === tpl.id && tpl.ui?.previewVideoId;
      const streamUrl = tpl.ui?.previewVideoId
        ? `/api/edited-videos/${encodeURIComponent(tpl.ui.previewVideoId)}/stream#t=${(tpl.ui.previewClipWindowS || [0.5, 8.5]).join(',')}`
        : '';
      const insetHtml = state.productThumbUrl
        ? `<img src="${esc(state.productThumbUrl)}" alt="S0 SP">`
        : `<span>${esc(tpl.ui?.s0InsetLabel || 'S0 SP')}</span>`;
      const costTxt = tpl.status === 'AUTO_ROUTER'
        ? 'Top-3 miễn phí'
        : `$${Number(tpl.costEstimateUsd?.[0] || 0).toFixed(2)}–$${Number(tpl.costEstimateUsd?.[1] || 0).toFixed(2)}`;
      const durTxt = `${tpl.durationRangeS?.[0] || 30}–${tpl.durationRangeS?.[1] || 60}s`;
      const badgeCls = `tg-badge tg-badge-${esc(tpl.ui?.badgeTone || 'slate')}`;

      return `
        <button type="button" class="tg-card ${isSelected ? 'is-selected' : ''} ${!fit.compatible ? 'is-disabled' : ''}" data-tg-card="${esc(tpl.id)}">
          <div class="tg-media-wrap">
            <img class="tg-poster" src="${esc(tpl.ui?.posterPath || '/style-previews/templates/tpl_00_auto.webp')}" alt="${esc(tpl.ui?.title)}" loading="lazy">
            ${isPlaying ? `<video class="tg-loop" src="${esc(streamUrl)}" autoplay muted loop playsinline></video>` : ''}
            <div class="tg-s0-inset" title="Vị trí ghép SP thật S0">${insetHtml}</div>
            <span class="${badgeCls}">${esc(tpl.ui?.badge || tpl.status)}</span>
            ${tpl.ui?.previewVideoId ? `<span class="tg-play-pill">${isPlaying ? '● Đang phát' : '▶ Xem mẫu'}</span>` : ''}
          </div>
          <div class="tg-card-body">
            <div class="tg-card-title">${esc(tpl.ui?.title)}</div>
            <div class="tg-card-meta">${esc(tpl.code)} · ${esc(tpl.pillar)} · ${esc(tpl.track)}</div>
            <div class="tg-card-metrics">
              <span class="tg-chip">${esc(durTxt)}</span>
              <span class="tg-chip">${esc(costTxt)}</span>
              <span class="tg-chip">${tpl.muse2Mode?.anchorStrategy === 'reference_job_ids_only' ? 'Multi-Shot 8803' : tpl.muse2Mode?.anchorStrategy === 'first_frame_2k_unified' ? '1-Host 2K' : 'Auto'}</span>
            </div>
            ${!fit.compatible ? `<div class="tg-mismatch-note">⚠ ${esc(fit.reasonVi)}</div>` : ''}
          </div>
        </button>
      `;
    }

    function renderDrawer() {
      const tpl = state.selectedDrawerTpl;
      if (!tpl) return '';
      const gates = tpl.qaProfile?.gates || {};
      const streamUrl = tpl.ui?.previewVideoId
        ? `/api/edited-videos/${encodeURIComponent(tpl.ui.previewVideoId)}/stream`
        : '';
      return `
        <div class="tg-drawer-backdrop" data-tg-drawer-close>
          <div class="tg-drawer" role="dialog" aria-label="Chi tiết Template">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <strong>${esc(tpl.code)} · ${esc(tpl.ui.title)}</strong>
              <button type="button" class="tg-btn" data-tg-drawer-close>Đóng ✕</button>
            </div>
            <div class="tg-drawer-hero">
              <div class="tg-drawer-preview">
                ${streamUrl
                  ? `<video src="${esc(streamUrl)}" poster="${esc(tpl.ui.posterPath)}" controls muted playsinline></video>`
                  : `<img src="${esc(tpl.ui.posterPath)}" alt="${esc(tpl.ui.title)}">`}
              </div>
              <div style="flex:1;min-width:210px;display:flex;flex-direction:column;gap:8px;font-size:13px;">
                <div><strong>Trạng thái:</strong> ${esc(tpl.status)} (v${esc(tpl.version)})</div>
                <div><strong>Trụ & Track:</strong> ${esc(tpl.pillar)} · ${esc(tpl.track)}</div>
                <div><strong>Skill / Playbook:</strong> ${esc(tpl.hubSkill)}</div>
                <div><strong>Muse 2 Mode:</strong> <code>${esc(tpl.muse2Mode?.anchorStrategy)}</code> (${esc(tpl.muse2Mode?.promptMode)})</div>
                <div><strong>Thời lượng & Dự toán:</strong> ${esc(tpl.durationRangeS?.join('–'))}s · $${esc(tpl.costEstimateUsd?.[0])}–$${esc(tpl.costEstimateUsd?.[1])}</div>
                ${tpl.ui?.goldSourceClip ? `<div><strong>Clip chuẩn vàng:</strong> <code>${esc(tpl.ui.goldSourceClip)}</code></div>` : ''}
              </div>
            </div>
            <div class="tg-qa-box">
              <strong>Cổng Soi Chiếu Bắt Buộc Tự Động Gắn Kèm (Rule #22AJ / #22AK)</strong>
              <div>• <strong>G1 Cỡ hộp S0:</strong> box_w/face_w ≤ ${esc(gates.G1_box_face_max ?? 0.78)} · cạnh ≤ ${esc(gates.G1_side_box_max ?? 0.28)}</div>
              <div>• <strong>G2 Độ nét da thật:</strong> lap_720p ≥ ${esc(gates.G2_min_lap_720p ?? 180)} · face_px ≥ ${esc(gates.G2_min_face_px ?? 144)} · Single-Pass 2K 709³</div>
              <div>• <strong>G3 Nhịp chuyển cảnh 0–48s:</strong> ≥ ${esc(gates.G3_min_cuts_48s ?? 2)} cú cắt</div>
              <div>• <strong>G4 Âm thanh Sài Gòn 0–48s:</strong> p25 ≥ ${esc(gates.G4_min_p25_db_48s ?? -30)} dB · 1.000× (0 atempo) · 0% BGM Zone A (${esc(tpl.audioColorPreset?.zoneABgmS ?? 45)}s)</div>
              <div>• <strong>G5 Bảng đối chiếu chuẩn vàng:</strong> Soi ngang cùng <code>${esc((tpl.qaProfile?.goldBenchmarkIds || []).join(' | '))}</code></div>
            </div>
            <div class="tg-qa-box">
              <strong>Khe ảnh S0 bắt buộc trước khi quay</strong>
              ${(tpl.s0Slots || []).map((s) => `<div>• <strong>${esc(s.slot)}</strong> (${esc(s.productType)}): ${esc(s.labelVi)}</div>`).join('')}
            </div>
            <div class="tg-qa-box">
              <strong>Khung nhịp cảnh (${(tpl.shotBlueprint || []).length} chặng)</strong>
              ${(tpl.shotBlueprint || []).map((b) => `<div>• <strong>${esc(b.rangeS)}</strong> (${esc(b.cuts)} cắt): ${esc(b.role)}</div>`).join('')}
            </div>
            <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:auto;">
              <button type="button" class="tg-btn" data-tg-drawer-close>Xem mẫu khác</button>
              <button type="button" class="tg-btn tg-btn-primary" data-tg-lock-confirm="${esc(tpl.id)}">Chọn &amp; Khóa Template (Chạy Gate 0 · $0)</button>
            </div>
          </div>
        </div>
      `;
    }

    function render() {
      const catPills = (state.categories.length ? state.categories : [
        { id: 'all', label: 'Tất cả' }, { id: 'beauty', label: 'Làm đẹp' },
        { id: 'home_kitchen', label: 'Gia dụng & Bếp' }, { id: 'supplements_food', label: 'TPCN & Đồ uống' },
        { id: 'fashion', label: 'Thời trang' }, { id: 'viral_drama', label: 'Phim ngắn Viral' },
        { id: 'clone_new', label: 'Clone mới' }
      ]).map((c) => `<button type="button" class="tg-cat-pill ${state.category === c.id ? 'is-active' : ''}" data-tg-cat="${esc(c.id)}">${esc(c.label)}</button>`).join('');

      const aiPanel = state.aiTop3 ? `
        <div class="tg-ai-rec-panel">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>Top-3 AI đề xuất cho "${esc(state.projectName)}" (Chưa tiêu tiền API — chọn 1 mẫu bên dưới)</strong>
            <button type="button" class="tg-btn" data-tg-close-ai>Ẩn</button>
          </div>
          <div class="tg-ai-rec-grid">
            ${state.aiTop3.map((r) => `
              <div class="tg-ai-rec-item" data-tg-open-id="${esc(r.id)}">
                <div><strong>#${r.rank} · ${esc(r.code)} (${r.score}đ)</strong> — ${esc(r.title)}</div>
                <div style="font-size:12px;opacity:.85;margin-top:4px;">${esc(r.track)} · ${esc(r.durationRangeS.join('–'))}s · $${r.costEstimateUsd[0]}–$${r.costEstimateUsd[1]}</div>
                <div style="font-size:11.5px;opacity:.78;margin-top:4px;">${esc((r.reasons || []).join(' · '))}</div>
              </div>
            `).join('')}
          </div>
        </div>
      ` : '';

      const cloneForm = state.showCloneForm ? `
        <form class="tg-clone-modal-box" data-tg-clone-form>
          <strong>Chuyển Clip Viral / Clone Run thành Template Mới (DRAFT_CLONE · 0 deploy)</strong>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;">
            <label>Tên Template mới<input name="title" required placeholder="VD: So sánh trực quan 2 cốc nước 45s"></label>
            <label>Gắn vào Trụ #22AI
              <select name="pillar">
                <option value="#6A">#6A · Review Gia Dụng Đa Nhân Vật</option>
                <option value="#6B">#6B · Review &amp; Routine Beauty</option>
                <option value="#5">#5 · Affiliate Hiên Nhà (T1)</option>
                <option value="#7A">#7A · 1 Host Chuyên Gia / Q&amp;A</option>
                <option value="#1">#1 · Drama Phim Ngắn (T2)</option>
                <option value="#4">#4 · Hài Có Duyên</option>
                <option value="#3">#3 · Sunhouse 16-Shot</option>
              </select>
            </label>
            <label>Nhóm ngành
              <select name="category">
                <option value="home_kitchen">Gia dụng &amp; Bếp</option>
                <option value="beauty">Làm đẹp</option>
                <option value="supplements_food">TPCN &amp; Đồ uống</option>
                <option value="fashion">Thời trang</option>
                <option value="viral_drama">Phim ngắn Viral</option>
              </select>
            </label>
            <label>Thời lượng (giây)<input name="durationS" type="number" min="15" max="180" value="45"></label>
            <label>Clone Run ID (tùy chọn)<input name="cloneRunId" placeholder="vclone_..."></label>
          </div>
          <div style="display:flex;gap:8px;justify-content:flex-end;">
            <button type="button" class="tg-btn" data-tg-toggle-clone>Hủy</button>
            <button type="submit" class="tg-btn tg-btn-primary">Lưu thành DRAFT_CLONE</button>
          </div>
        </form>
      ` : '';

      rootEl.innerHTML = `
        <div class="tg-root">
          <div class="tg-header-bar">
            <div class="tg-header-title">
              <h2>Kho Template Video Chuẩn Hóa · Hyper-Real OS v2.3.1</h2>
              <p>Dự án: <strong>${esc(state.projectName)}</strong> · ${state.countsByStatus.GOLD_VERIFIED || 4} GOLD đã kiểm chứng · Cổng máy G1..G5 gắn cứng vào từng mẫu</p>
            </div>
            <div class="tg-header-actions">
              <button type="button" class="tg-btn" data-tg-toggle-clone>+ Lưu Clip Viral thành Template</button>
              <button type="button" class="tg-btn tg-btn-ghost" data-tg-toggle-motion>${state.motionEnabled ? 'Tắt hình động' : 'Bật hình động'}</button>
            </div>
          </div>

          <div class="tg-top-tabs" role="tablist">
            <button type="button" class="tg-top-tab ${state.topTab === 'create' ? 'is-active' : ''}" data-tg-tab="create">Tạo video</button>
            <button type="button" class="tg-top-tab ${state.topTab === 'templates' ? 'is-active' : ''}" data-tg-tab="templates">Template</button>
            <button type="button" class="tg-top-tab ${state.topTab === 'characters' ? 'is-active' : ''}" data-tg-tab="characters">Nhân vật &amp; S0</button>
            <button type="button" class="tg-top-tab ${state.topTab === 'active' ? 'is-active' : ''}" data-tg-tab="active">Đang khóa</button>
          </div>

          ${state.notice ? `<div class="tg-lock-banner"><span>${esc(state.notice)}</span></div>` : ''}
          ${state.activeLock ? `<div class="tg-lock-banner"><span>🔒 Đang khóa <strong>${esc(state.activeLock.templateId)}</strong> (v${esc(state.activeLock.templateVersion)}) · Cổng QA G1..G5 đã gắn cứng (Rule #22AL)</span></div>` : ''}

          <div class="tg-cat-strip">${catPills}</div>

          <div class="tg-toolbar">
            <span><strong>${state.templates.length} template</strong>, chạm để xem chi tiết &amp; cổng QA</span>
            <div class="tg-fit-filters">
              <select data-tg-fit="formFactor" aria-label="Dạng sản phẩm">
                <option value="">Mọi dạng SP</option>
                <option value="small_flat_tool" ${state.formFactor === 'small_flat_tool' ? 'selected' : ''}>Dụng cụ dẹt nhỏ (&lt;=12cm)</option>
                <option value="compact_box_12cm" ${state.formFactor === 'compact_box_12cm' ? 'selected' : ''}>Hộp gọn (&lt;=12cm)</option>
                <option value="handheld_brush" ${state.formFactor === 'handheld_brush' ? 'selected' : ''}>Lược / Cọ cầm tay</option>
                <option value="bottle_jar" ${state.formFactor === 'bottle_jar' ? 'selected' : ''}>Chai / Hũ / TPCN</option>
                <option value="kitchenware" ${state.formFactor === 'kitchenware' ? 'selected' : ''}>Đồ gia dụng / Bếp</option>
                <option value="apparel" ${state.formFactor === 'apparel' ? 'selected' : ''}>Thời trang / Mặc thử</option>
              </select>
              <input type="search" placeholder="Tìm mẫu..." value="${esc(state.search)}" data-tg-search>
            </div>
          </div>

          ${cloneForm}
          ${aiPanel}

          <div class="tg-grid">
            ${state.loading ? '<p>Đang tải kho template...</p>' : state.templates.map(renderCard).join('')}
          </div>
        </div>
        ${renderDrawer()}
      `;

      bindEvents();
    }

    function bindEvents() {
      rootEl.querySelectorAll('[data-tg-cat]').forEach((el) => el.addEventListener('click', () => {
        state.category = el.dataset.tgCat;
        loadTemplates();
      }));
      rootEl.querySelectorAll('[data-tg-tab]').forEach((el) => el.addEventListener('click', () => {
        const t = el.dataset.tgTab;
        if (t === 'create') {
          window.dispatchEvent(new CustomEvent('studio:switch-view', { detail: { view: 'creative' } }));
          return;
        }
        state.topTab = t;
        render();
      }));
      const tm = rootEl.querySelector('[data-tg-toggle-motion]');
      if (tm) tm.addEventListener('click', () => {
        state.motionEnabled = !state.motionEnabled;
        if (!state.motionEnabled) state.playingId = null;
        render();
      });
      const tc = rootEl.querySelector('[data-tg-toggle-clone]');
      if (tc) tc.addEventListener('click', () => { state.showCloneForm = !state.showCloneForm; render(); });
      const cai = rootEl.querySelector('[data-tg-close-ai]');
      if (cai) cai.addEventListener('click', () => { state.aiTop3 = null; render(); });
      const ff = rootEl.querySelector('[data-tg-fit="formFactor"]');
      if (ff) ff.addEventListener('change', () => { state.formFactor = ff.value; loadTemplates(); });
      const sr = rootEl.querySelector('[data-tg-search]');
      if (sr) sr.addEventListener('change', () => { state.search = sr.value; loadTemplates(); });
      const cf = rootEl.querySelector('[data-tg-clone-form]');
      if (cf) cf.addEventListener('submit', (e) => { e.preventDefault(); submitCloneToTemplate(cf); });

      rootEl.querySelectorAll('[data-tg-card]').forEach((card) => {
        card.addEventListener('mouseenter', () => {
          if (state.motionEnabled && state.playingId !== card.dataset.tgCard) {
            const tpl = state.templates.find((x) => x.id === card.dataset.tgCard);
            if (tpl?.ui?.previewVideoId) { state.playingId = tpl.id; render(); }
          }
        });
        card.addEventListener('click', () => {
          const tpl = state.templates.find((x) => x.id === card.dataset.tgCard);
          if (!tpl) return;
          if (tpl.status === 'AUTO_ROUTER') { runAiRecommend(); return; }
          state.selectedDrawerTpl = tpl;
          render();
        });
      });

      rootEl.querySelectorAll('[data-tg-open-id]').forEach((el) => el.addEventListener('click', () => {
        const tpl = state.templates.find((x) => x.id === el.dataset.tgOpenId);
        if (tpl) { state.selectedDrawerTpl = tpl; render(); }
      }));
      rootEl.querySelectorAll('[data-tg-drawer-close]').forEach((el) => el.addEventListener('click', (e) => {
        if (e.target === el) { state.selectedDrawerTpl = null; render(); }
      }));
      const lc = rootEl.querySelector('[data-tg-lock-confirm]');
      if (lc) lc.addEventListener('click', () => {
        const tpl = state.templates.find((x) => x.id === lc.dataset.tgLockConfirm);
        if (tpl) lockTemplate(tpl);
      });
    }

    loadTemplates();
    return {
      refresh(nextOpts = {}) {
        if (nextOpts.projectId !== undefined) state.projectId = nextOpts.projectId;
        if (nextOpts.projectName !== undefined) state.projectName = nextOpts.projectName;
        if (nextOpts.productThumbUrl !== undefined) state.productThumbUrl = nextOpts.productThumbUrl;
        loadTemplates();
      }
    };
  }

  window.CHLTemplateGallery = { mount };
})();
