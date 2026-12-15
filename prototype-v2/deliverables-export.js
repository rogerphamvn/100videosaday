((scope) => {
  "use strict";

  const asArray = (v) => (Array.isArray(v) ? v : []);
  const safeObj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const clean = (v, fb = "") => (typeof v === "string" && v.trim() ? v.trim() : fb);
  const escHtml = (v) => String(v ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" })[ch]);
  const safeScriptJson = (value) => JSON.stringify(value, null, 2).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

  function latestStage(snapshot, stageName) {
    const activeRunId = snapshot?.activeRun?.id;
    const stages = asArray(snapshot?.stages).filter((s) => s.stage === stageName && (!activeRunId || s.runId === activeRunId));
    return stages.at(-1)?.output || null;
  }

  function latestPromptPair(snapshot) {
    const drafts = asArray(snapshot?.drafts);
    const valid = drafts.find((d) => ["prompt_pair", "clone"].includes(d.draftType) && d.validationStatus === "valid" && !d.stale && d.payload?.megaPrompt);
    return valid?.payload || null;
  }

  function collectDataSources(snapshot, evgHandoff) {
    const project = safeObj(snapshot?.project);
    const evg = safeObj(evgHandoff?.payload);
    const s1 = safeObj(evg["01_nguon_that"]);
    const s2 = safeObj(evg["02_motivator"]);
    const s3 = safeObj(evg["03_creative_hooks"]);
    const s4 = safeObj(evg["04_video_plan"]);
    const stageAnalysis = safeObj(latestStage(snapshot, "analyze"));
    const stageStrategy = safeObj(latestStage(snapshot, "strategy"));
    const promptPair = latestPromptPair(snapshot);
    const realSources = asArray(snapshot?.sources).filter((src) => ["product", "packaging"].includes(src.kind));

    const sku = clean(evg.source?.sku || s1.sku || project.product, "SKU-CHUA-GAN");
    const productName = clean(s1.name || stageAnalysis.productName || project.name, "Sản phẩm chưa đặt tên");
    const brandName = clean(project.name || s1.name, "Creative Hook Lab");
    const motivators = asArray(s2.motivators).length
      ? asArray(s2.motivators)
      : asArray(stageStrategy.motivators).map((m, idx) => ({
          id: m.id || `K${idx + 1}`,
          driver: clean(m.statement || m.title || m.motivator, "Chưa có dữ liệu"),
          barrier: clean(m.objection || m.barrier, "Chưa có dữ liệu"),
          benefit: clean(m.benefit, "Chưa có dữ liệu"),
          mechanism: clean(m.strengthRationale || m.whyStrong || m.rationale, "Chưa có dữ liệu"),
          anxiety_go: clean(m.anxiety_go, "Chưa có dữ liệu"),
          awareness: clean(m.awareness, "Problem Aware")
        }));

    const rawHooks = asArray(s3.hooks).length
      ? asArray(s3.hooks)
      : asArray(stageStrategy.hooks).map((h, idx) => ({
          id: h.id || `H${String(idx + 1).padStart(2, "0")}`,
          concept: h.concept || motivators[idx % Math.max(1, motivators.length)]?.id || "K1",
          awareness: clean(h.awareness, "Problem Aware"),
          text: clean(h.hook || h.statement || h.title, "Chưa có dữ liệu"),
          verbal_style: clean(h.verbal_style, "Hook"),
          visual_style: clean(h.visual_style, "Cận cảnh sản phẩm thật"),
          psychology: asArray(h.psychology),
          score_avg: h.score_avg ?? null,
          source: clean(h.source, "Workflow strategy")
        }));

    const approvedSet = new Set(asArray(evgHandoff?.review?.hooklab_review?.approved_hook_ids));
    const selectedTop = approvedSet.size ? [...approvedSet] : asArray(s3.selected_top);
    const plans = asArray(s4.plans);

    return { project, evg, s1, s2, s3, s4, stageAnalysis, stageStrategy, promptPair, realSources, sku, productName, brandName, motivators, rawHooks, selectedTop, plans };
  }

  function buildConceptDetailData(snapshot, evgHandoff) {
    const ctx = collectDataSources(snapshot, evgHandoff);
    const primaryThumb = ctx.realSources.find((s) => s.kind === "product")?.dataUrl || ctx.realSources[0]?.dataUrl || "";
    const motById = new Map(ctx.motivators.map((m) => [m.id, m]));
    const planByHook = new Map(ctx.plans.map((p) => [p.hook_id, p]));

    const orderedHooks = [...ctx.rawHooks].sort((a, b) => {
      const aTop = ctx.selectedTop.includes(a.id) ? 1 : 0;
      const bTop = ctx.selectedTop.includes(b.id) ? 1 : 0;
      if (aTop !== bTop) return bTop - aTop;
      return (Number(b.score_avg) || 0) - (Number(a.score_avg) || 0);
    }).slice(0, 12);

    const concepts = orderedHooks.map((hook, idx) => {
      const mot = motById.get(hook.concept) || ctx.motivators[0] || {};
      const plan = planByHook.get(hook.id) || ctx.plans[idx] || ctx.plans[0] || null;
      const scenes = asArray(plan?.scenes);
      const meatScenes = scenes.filter((sc) => ["context", "meat", "proof"].includes(sc.role));
      const ctaScene = scenes.find((sc) => sc.role === "cta");
      const megaJson = ctx.promptPair?.megaPrompt || (plan ? {
        schema: "evg-creative-hooklab/1.0",
        asset_id: plan.asset_id,
        variant_id: plan.variant_id,
        ratio: plan.ratio || "9:16",
        duration_s: plan.duration_s,
        scene: plan.scene || {},
        visual: plan.visual || {},
        audio: plan.audio || {},
        product_truth: plan.product_truth || {}
      } : { note: "Chưa có MEGA Prompt JSON được validate cho concept này." });
      const negJson = ctx.promptPair?.negativePrompt || plan?.negative || {
        note: "Chưa có Negative Prompt JSON được validate cho concept này."
      };

      const videoPrompt = scenes.length
        ? scenes.map((sc) => `[${sc.t_start}-${sc.t_end}s · ${sc.role}] Shot: ${sc.shot || "Cận sản phẩm"} | Spoken: ${sc.spoken || "—"} | On-screen: ${sc.on_screen || "—"}`).join("\n")
        : `Hook 0-3s: ${hook.text || "—"} · Visual: ${hook.visual_style || "Cận sản phẩm thật"} · Cần hoàn tất video plan để có kịch bản chi tiết theo giây.`;
      const voiceover = scenes.length
        ? scenes.map((sc) => sc.spoken).filter(Boolean).join(" ")
        : (hook.text || "Chưa có lời thoại.");

      return {
        id: `C${String(idx + 1).padStart(2, "0")}`,
        hookId: hook.id,
        conceptRef: hook.concept || "K1",
        name: `${hook.id} · ${clean(hook.verbal_style || mot.driver || "Concept", "Concept")}`,
        awarenessStage: clean(hook.awareness, "Problem Aware"),
        motivator: clean(mot.driver, "Chưa có motivator"),
        barrier: clean(mot.barrier, "Chưa có rào cản"),
        benefit: clean(mot.benefit, "Chưa có lợi ích"),
        anxietyGo: clean(mot.anxiety_go, "Chưa có dữ liệu"),
        psychTriggers: asArray(hook.psychology),
        hook3s: clean(hook.text, "Chưa có hook"),
        meatScript: meatScenes.length ? meatScenes.map((s) => s.spoken || s.on_screen).filter(Boolean).join(" → ") : clean(mot.mechanism, "Chưa có kịch bản meat"),
        cta5: clean(ctaScene?.spoken || ctaScene?.on_screen, "Chưa có CTA cụ thể"),
        scoreAvg: hook.score_avg ?? null,
        selectedTaste: ctx.selectedTop.includes(hook.id),
        sourceProvenance: clean(hook.source, "Dự án / EVG Handoff"),
        imageUrl: primaryThumb,
        imageNote: primaryThumb ? "Ảnh nguồn sản phẩm thật (chưa render AI)" : "Chưa có ảnh nguồn S0",
        voiceover15s: voiceover,
        imagePrompt: `Product truth locked to ${ctx.productName} (${ctx.sku}). Visual hook: ${hook.visual_style || "clean tactile close-up"}. Preserve real packaging and exact label proportions. No text overlays with hex codes or font names.`,
        videoPrompt,
        megaPromptJson: megaJson,
        negativePromptJson: negJson
      };
    });

    const lockItems = [
      ...asArray(ctx.plans[0]?.product_truth?.must_keep).map((x) => `Giữ nguyên: ${x}`),
      ...asArray(ctx.plans[0]?.product_truth?.forbidden_changes).map((x) => `Cấm đổi: ${x}`)
    ];

    return {
      schemaVersion: "creative-hook-lab.concept-detail-export/1.0",
      generatedAt: new Date().toISOString(),
      meta: {
        brand: ctx.brandName,
        product: ctx.productName,
        sku: ctx.sku,
        category: clean(ctx.s1.category || ctx.stageAnalysis.category, "Chưa phân loại"),
        priceText: clean(ctx.s1.price_text, "Chưa có giá"),
        packaging: clean(ctx.s1.packaging, "Chưa mô tả bao bì"),
        keyMessage: clean(ctx.s2.key_message, "Chưa có key message"),
        counterMessage: clean(ctx.s2.counter_message, "Chưa có counter message"),
        complianceRule: clean(ctx.s1.legal, "Chỉ sử dụng claim có nguồn thật; không bịa số liệu hoặc công dụng y tế."),
        productFidelityLock: lockItems.length ? lockItems : ["Giữ đúng hình dáng, màu sắc và nhãn sản phẩm từ ảnh nguồn S0."],
        claims: asArray(ctx.s1.claims),
        sellingPoints: asArray(ctx.s1.selling_points)
      },
      s0Refs: ctx.realSources.map((src) => ({
        id: src.id,
        kind: src.kind,
        filename: src.filename || src.id,
        dataUrl: src.dataUrl || ""
      })),
      concepts
    };
  }

  function buildSocialPlanData(snapshot, evgHandoff) {
    const ctx = collectDataSources(snapshot, evgHandoff);
    const channelsList = asArray(ctx.s1.channels).length ? asArray(ctx.s1.channels) : ["TikTok", "Facebook", "Shopee"];
    const channels = channelsList.map((name, idx) => ({
      id: `CH${idx + 1}`,
      group: /tiktok/i.test(name) ? "TikTok" : /shopee/i.test(name) ? "Shopee" : "Facebook / Social",
      name,
      role: idx === 0 ? "Hero Awareness & Hook Testing" : "Conversion & Retargeting",
      status: "Kế hoạch từ dữ liệu dự án"
    }));

    const skuAllocation = [{
      sku: ctx.sku,
      name: ctx.productName,
      wave: "Wave 1 · Launch / Test",
      priceVnd: ctx.s1.price_vnd ?? null,
      priceText: clean(ctx.s1.price_text, "Chưa có giá"),
      videoMaster: ctx.plans.length,
      imageMaster: ctx.realSources.length,
      totalMaster: ctx.plans.length + ctx.realSources.length,
      videoAngles: ctx.motivators.map((m) => `${m.id}: ${m.driver || "—"}`),
      imageAngles: asArray(ctx.s1.selling_points).map((p) => p.point || "").filter(Boolean)
    }];

    const waves = [
      { id: "W1", name: "Wave 1 · Hook Testing (Ngày 1–14)", focus: clean(ctx.s2.key_message, "Kiểm chứng 3 motivator chính"), hooksCount: Math.min(ctx.rawHooks.length, 15) },
      { id: "W2", name: "Wave 2 · Proof & Demo (Ngày 15–30)", focus: clean(ctx.s2.counter_message, "Chứng minh công dụng từ nguồn thật"), hooksCount: Math.max(0, ctx.rawHooks.length - 15) }
    ];

    const calendarDays = [];
    const usablePlans = ctx.plans.length ? ctx.plans : ctx.rawHooks.slice(0, 10).map((h, i) => ({
      asset_id: `PLAN_${String(i + 1).padStart(2, "0")}`,
      variant_id: `${ctx.sku}_${h.concept}_${h.id}`,
      concept_id: h.concept,
      hook_id: h.id,
      ratio: "9:16",
      duration_s: 52,
      scenes: [{ role: "hook", t_start: 0, t_end: 3, duration_s: 3, spoken: h.text }]
    }));

    usablePlans.forEach((plan, idx) => {
      const ch = channels[idx % channels.length];
      const hook = ctx.rawHooks.find((h) => h.id === plan.hook_id) || ctx.rawHooks[idx] || {};
      calendarDays.push({
        dayNum: idx * 2 + 1,
        wave: idx < 5 ? "W1" : "W2",
        channel: ch.name,
        sku: ctx.sku,
        assetId: plan.asset_id,
        variantId: plan.variant_id,
        conceptId: plan.concept_id || hook.concept || "K1",
        hookId: plan.hook_id || hook.id || "—",
        format: `${plan.ratio || "9:16"} · ${plan.duration_s || 52}s`,
        hookText: clean(hook.text || plan.scenes?.[0]?.spoken, "Chưa có hook"),
        awareness: clean(hook.awareness, "Problem Aware"),
        status: "planned"
      });
    });

    const shootList = usablePlans.map((plan) => ({
      assetId: plan.asset_id,
      variantId: plan.variant_id,
      setting: clean(plan.scene?.setting, "Bối cảnh thực tế theo sản phẩm"),
      action: clean(plan.scene?.subject_action, "Demo trực tiếp sản phẩm thật"),
      mustKeep: asArray(plan.product_truth?.must_keep),
      forbidden: asArray(plan.product_truth?.forbidden_changes),
      scenesCount: asArray(plan.scenes).length
    }));

    return {
      schemaVersion: "creative-hook-lab.social-plan-export/1.0",
      generatedAt: new Date().toISOString(),
      brandMeta: {
        brand: ctx.brandName,
        product: ctx.productName,
        sku: ctx.sku,
        keyMessage: clean(ctx.s2.key_message, "Chưa có key message"),
        provenanceNote: "Biên dịch từ dữ liệu thật trong Creative Hook Lab (không có số liệu ROAS/CTR giả lập)."
      },
      skuThumbs: Object.fromEntries(ctx.realSources.slice(0, 1).map((s) => [ctx.sku, s.dataUrl || ""])),
      skuAllocation,
      channels,
      waves,
      painCards: asArray(ctx.s2.gaps),
      motivators: ctx.motivators,
      hooks: ctx.rawHooks.slice(0, 50),
      shootList,
      promptAssets: ctx.plans,
      calendar: calendarDays
    };
  }

  function buildConceptsCsv(conceptData) {
    const rows = [
      ["ID", "HookID", "Concept", "Awareness", "SelectedTaste", "ScoreAvg", "Motivator", "Hook3s", "MeatScript", "CTA", "Voiceover", "Provenance"]
    ];
    asArray(conceptData?.concepts).forEach((c) => {
      rows.push([
        c.id, c.hookId, c.conceptRef, c.awarenessStage, c.selectedTaste ? "YES" : "NO",
        c.scoreAvg ?? "", c.motivator, c.hook3s, c.meatScript, c.cta5, c.voiceover15s, c.sourceProvenance
      ]);
    });
    const escapeCell = (val) => `"${String(val ?? "").replace(/"/g, "\"\"")}"`;
    return `\uFEFF${rows.map((r) => r.map(escapeCell).join(",")).join("\r\n")}\r\n`;
  }

  function compileConceptDetailHtml(data) {
    const jsonPayload = safeScriptJson(data);
    const title = escHtml(`${data.meta.brand} · ${data.meta.sku} — Concept Detail Studio`);
    return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
:root{--bg:#FAF6F1;--surface:#FFF;--soft:#F3ECE3;--line:#E5D9CA;--ink:#2C1E17;--muted:#7A6A5E;--accent:#184A33;--accent-soft:#E8F3EC;--amber:#FFF4D6;--amber-ink:#7C5310;--radius:14px}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:13.5px/1.55 "Segoe UI",Inter,system-ui,sans-serif}
.top{position:sticky;top:0;z-index:20;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:12px 22px;background:rgba(250,246,241,.94);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
.brand{display:flex;align-items:center;gap:10px}.mark{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:var(--accent);color:#fff;font-weight:800}
.tabs{display:flex;gap:6px;background:var(--soft);padding:4px;border-radius:999px;border:1px solid var(--line)}.tabs button{border:0;background:transparent;padding:7px 14px;border-radius:999px;font-weight:700;cursor:pointer;color:var(--muted)}.tabs button.active{background:var(--ink);color:#fff}
.actions{display:flex;gap:8px}.btn{padding:8px 13px;border-radius:9px;border:1px solid var(--line);background:#fff;color:var(--ink);font-weight:700;cursor:pointer;font-size:12px}.btn.primary{background:var(--accent);border-color:var(--accent);color:#fff}
.wrap{max-width:1360px;margin:0 auto;padding:20px 22px 60px}.hero{padding:20px;border:1px solid var(--line);border-radius:var(--radius);background:#fff;margin-bottom:18px}.hero h1{margin:4px 0 8px;font-size:24px;letter-spacing:-.02em}.eyebrow{font-size:10px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--accent)}
.bar{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px;align-items:center}.bar input,.bar select{min-height:38px;padding:0 11px;border:1px solid var(--line);border-radius:9px;background:#fff}
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}@media(max-width:900px){.grid,.prompt-layout,.s0-grid{grid-template-columns:1fr!important}}
.card{border:1px solid var(--line);border-radius:var(--radius);background:#fff;overflow:hidden;display:grid;gap:10px;padding:16px}.card-top{display:flex;justify-content:space-between;align-items:center;gap:8px}.pill{padding:3px 9px;border-radius:999px;font-size:10.5px;font-weight:750;background:var(--accent-soft);color:var(--accent)}.pill.warn{background:var(--amber);color:var(--amber-ink)}
.thumb{height:180px;border-radius:10px;background:#f2ede6;display:grid;place-items:center;overflow:hidden;border:1px solid var(--line)}.thumb img{max-width:100%;max-height:100%;object-fit:contain}.meta-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:12px;color:var(--muted)}.meta-grid b{color:var(--ink)}
.prompt-layout{display:grid;grid-template-columns:280px minmax(0,1fr);gap:16px}.list{display:grid;gap:6px;align-content:start}.list button{text-align:left;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:#fff;cursor:pointer}.list button.active{border-color:var(--accent);background:var(--accent-soft)}
.codebox{background:#1c231f;color:#e6ece7;padding:12px;border-radius:10px;font:11.5px/1.5 Consolas,monospace;overflow:auto;max-height:260px;white-space:pre-wrap;margin:6px 0 12px}
.s0-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.panel[hidden]{display:none}
</style>
</head>
<body>
<header class="top">
  <div class="brand"><div class="mark">CH</div><div><strong>${escHtml(data.meta.brand)}</strong><div style="font-size:11px;color:var(--muted)">${escHtml(data.meta.sku)} · Concept Detail Studio (Offline)</div></div></div>
  <nav class="tabs" role="tablist">
    <button type="button" class="active" data-tab="board">1. Visual Board</button>
    <button type="button" data-tab="prompts">2. Prompt Studio & JSON</button>
    <button type="button" data-tab="s0">3. Kho Ref S0 & Luật</button>
  </nav>
  <div class="actions">
    <button type="button" class="btn" id="btn-json">⬇ JSON</button>
    <button type="button" class="btn primary" id="btn-csv">⬇ CSV Ads</button>
  </div>
</header>
<main class="wrap">
  <section class="hero">
    <span class="eyebrow">Creative Hook Lab · Xuất bản Concept Detail Studio</span>
    <h1>${escHtml(data.meta.product)} (${escHtml(data.meta.sku)})</h1>
    <p style="margin:0;color:var(--muted)">Key message: <strong>${escHtml(data.meta.keyMessage)}</strong> · Giá: ${escHtml(data.meta.priceText)} · Bao bì: ${escHtml(data.meta.packaging)}</p>
  </section>
  <section class="panel" data-panel="board">
    <div class="bar">
      <input id="search" type="search" placeholder="Tìm theo hook, motivator, ID…">
      <select id="stage"><option value="">Tất cả Awareness Stage</option><option>Unaware</option><option>Problem Aware</option><option>Solution Aware</option><option>Product Aware</option><option>Most Aware</option></select>
    </div>
    <div class="grid" id="board-grid"></div>
  </section>
  <section class="panel" data-panel="prompts" hidden>
    <div class="prompt-layout">
      <div class="list" id="prompt-list"></div>
      <div class="card" id="prompt-detail"></div>
    </div>
  </section>
  <section class="panel" data-panel="s0" hidden>
    <div class="card" style="margin-bottom:14px">
      <strong>Product Fidelity Lock & Compliance</strong>
      <p style="margin:4px 0;color:var(--muted)">${escHtml(data.meta.complianceRule)}</p>
      <ul style="margin:6px 0 0;padding-left:18px">${data.meta.productFidelityLock.map((x) => `<li>${escHtml(x)}</li>`).join("")}</ul>
    </div>
    <div class="s0-grid" id="s0-grid"></div>
  </section>
</main>
<script id="concept-data" type="application/json">${jsonPayload}</script>
<script>
const DATA = JSON.parse(document.getElementById('concept-data').textContent);
let activeIdx = 0;
function dl(name, content, type){const b=new Blob([content],{type});const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),800);}
document.querySelectorAll('[data-tab]').forEach(btn=>btn.addEventListener('click',()=>{
  document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b===btn));
  document.querySelectorAll('[data-panel]').forEach(p=>p.hidden=p.dataset.panel!==btn.dataset.tab);
}));
function renderBoard(){
  const q=document.getElementById('search').value.trim().toLowerCase(), st=document.getElementById('stage').value;
  const root=document.getElementById('board-grid'); root.innerHTML='';
  const list=DATA.concepts.filter(c=>(!st||c.awarenessStage===st)&&(!q||JSON.stringify(c).toLowerCase().includes(q)));
  if(!list.length){root.innerHTML='<p style="color:var(--muted)">Chưa có concept khớp bộ lọc.</p>';return;}
  list.forEach((c,i)=>{
    const el=document.createElement('article'); el.className='card';
    el.innerHTML='<div class="card-top"><strong>'+c.id+' · '+c.name+'</strong><div><span class="pill">'+c.awarenessStage+'</span>'+(c.selectedTaste?' <span class="pill warn">Taste ★</span>':'')+'</div></div>'
      +'<div class="thumb">'+(c.imageUrl?'<img src="'+c.imageUrl+'" alt="Ảnh nguồn S0">':'<span style="color:var(--muted);font-size:12px">'+c.imageNote+'</span>')+'</div>'
      +'<div><strong>Hook 3s:</strong> '+c.hook3s+'</div>'
      +'<div class="meta-grid"><div><b>Motivator:</b> '+c.motivator+'</div><div><b>Barrier:</b> '+c.barrier+'</div><div><b>Benefit:</b> '+c.benefit+'</div><div><b>CTA:</b> '+c.cta5+'</div></div>'
      +'<div style="font-size:11px;color:var(--muted)">Provenance: '+c.sourceProvenance+' · '+c.imageNote+'</div>';
    root.append(el);
  });
}
function renderPrompts(){
  const list=document.getElementById('prompt-list'), detail=document.getElementById('prompt-detail');
  list.innerHTML='';
  DATA.concepts.forEach((c,i)=>{
    const b=document.createElement('button'); b.type='button'; b.className=i===activeIdx?'active':'';
    b.textContent=c.id+' · '+c.hookId+' ('+c.awarenessStage+')';
    b.onclick=()=>{activeIdx=i;renderPrompts();};
    list.append(b);
  });
  const c=DATA.concepts[activeIdx];
  if(!c){detail.innerHTML='<p>Chưa có concept.</p>';return;}
  const blocks=[
    ['1. Mega Prompt JSON', JSON.stringify(c.megaPromptJson,null,2)],
    ['2. Negative Prompt JSON', JSON.stringify(c.negativePromptJson,null,2)],
    ['3. Video Prompt / Scene Plan', c.videoPrompt],
    ['4. Image Prompt', c.imagePrompt],
    ['5. Voiceover', c.voiceover15s]
  ];
  detail.innerHTML='<h2 style="margin:0">'+c.id+' · '+c.hook3s+'</h2>';
  blocks.forEach(([label,text])=>{
    const wrap=document.createElement('div');
    const head=document.createElement('div'); head.className='card-top';
    const strong=document.createElement('strong'); strong.textContent=label;
    const copy=document.createElement('button'); copy.type='button'; copy.className='btn'; copy.textContent='Copy';
    copy.onclick=()=>navigator.clipboard?.writeText(text).then(()=>{copy.textContent='Đã copy';setTimeout(()=>copy.textContent='Copy',1200);});
    head.append(strong,copy);
    const pre=document.createElement('pre'); pre.className='codebox'; pre.textContent=text;
    wrap.append(head,pre); detail.append(wrap);
  });
}
function renderS0(){
  const grid=document.getElementById('s0-grid'); grid.innerHTML='';
  if(!DATA.s0Refs.length){grid.innerHTML='<p style="color:var(--muted)">Chưa có ảnh nguồn S0 trong dự án.</p>';return;}
  DATA.s0Refs.forEach(ref=>{
    const card=document.createElement('article'); card.className='card';
    card.innerHTML='<div class="thumb">'+(ref.dataUrl?'<img src="'+ref.dataUrl+'" alt="'+ref.kind+'">':'<span>Không có preview</span>')+'</div><strong>'+ref.kind+'</strong><small style="color:var(--muted)">'+ref.filename+'</small>';
    grid.append(card);
  });
}
document.getElementById('search').addEventListener('input',renderBoard);
document.getElementById('stage').addEventListener('change',renderBoard);
document.getElementById('btn-json').onclick=()=>dl(DATA.meta.sku+'-concepts-data.json',JSON.stringify(DATA,null,2),'application/json');
document.getElementById('btn-csv').onclick=()=>{
  const rows=[['ID','HookID','Awareness','Motivator','Hook3s','CTA'],...DATA.concepts.map(c=>[c.id,c.hookId,c.awarenessStage,c.motivator,c.hook3s,c.cta5])];
  dl(DATA.meta.sku+'-concepts.csv','\\uFEFF'+rows.map(r=>r.map(v=>'"'+String(v||'').replace(/"/g,'""')+'"').join(',')).join('\\r\\n'),'text/csv;charset=utf-8');
};
renderBoard(); renderPrompts(); renderS0();
</script>
</body>
</html>`;
  }

  function compileSocialPlanHtml(data) {
    const jsonPayload = safeScriptJson(data);
    const title = escHtml(`${data.brandMeta.brand} · ${data.brandMeta.sku} — Social Plan Studio`);
    return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
:root{--bg:#FAF5EF;--card:#FFF;--rail:#233B2E;--ink:#1E2420;--muted:#68726B;--line:#E6DFD6;--accent:#184A33;--accent-soft:#E8F3EC;--amber:#FEF3E2;--amber-ink:#8A5710}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:13.5px/1.5 "Segoe UI",Inter,system-ui,sans-serif}
.shell{display:grid;grid-template-columns:220px minmax(0,1fr);min-height:100vh}@media(max-width:900px){.shell{grid-template-columns:1fr}.rail{position:static!important;height:auto!important;flex-direction:row!important;overflow-x:auto}}
.rail{position:sticky;top:0;height:100vh;padding:18px 12px;background:var(--rail);color:#fff;display:flex;flex-direction:column;gap:8px}
.rail h2{margin:0 0 8px;font-size:16px}.rail button{text-align:left;padding:10px 12px;border:0;border-radius:10px;background:transparent;color:rgba(255,255,255,.78);font-weight:700;cursor:pointer}.rail button.active{background:#fff;color:var(--rail)}
.main{padding:20px 24px 60px;min-width:0;display:grid;gap:16px;align-content:start}
.hero{position:relative;overflow:hidden;border-radius:18px;border:1px solid var(--line);background:linear-gradient(135deg,#F3EDE4 0%,#E9F1EC 100%);padding:22px 24px}
.hero h1{margin:4px 0 8px;font-size:26px}.eyebrow{font-size:10px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--accent)}
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:12px}@media(max-width:760px){.stats,.grid-2{grid-template-columns:1fr!important}}
.stat,.card{padding:14px;border:1px solid var(--line);border-radius:14px;background:#fff}.stat b{display:block;font-size:20px;color:var(--accent)}
.grid-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
table{width:100%;border-collapse:collapse;font-size:12.5px}th,td{padding:10px;border-bottom:1px solid var(--line);text-align:left}th{color:var(--muted);font-size:11px;text-transform:uppercase}
.pill{display:inline-block;padding:3px 8px;border-radius:999px;font-size:10.5px;font-weight:750;background:var(--accent-soft);color:var(--accent)}
.status-sel{padding:5px 8px;border-radius:7px;border:1px solid var(--line);background:#fff;font-size:11.5px;font-weight:700}
.panel[hidden]{display:none}
.btn{padding:8px 13px;border-radius:9px;border:1px solid var(--line);background:#fff;font-weight:700;cursor:pointer;font-size:12px}
</style>
</head>
<body>
<div class="shell">
  <aside class="rail">
    <h2>Social Plan Studio</h2>
    <small style="opacity:.75;margin-bottom:8px">${escHtml(data.brandMeta.sku)} · Offline HTML</small>
    <button type="button" class="active" data-view="calendar">1. Lịch đăng (Calendar)</button>
    <button type="button" data-view="sku">2. SKU & Định mức</button>
    <button type="button" data-view="channels">3. Kênh & Waves</button>
    <button type="button" data-view="shoot">4. Shoot List & Hooks</button>
    <button type="button" data-view="prompts">5. Prompt Assets</button>
    <div style="margin-top:auto;display:grid;gap:6px">
      <button type="button" id="btn-export-json" style="background:rgba(255,255,255,.14);color:#fff">⬇ Xuất JSON</button>
      <button type="button" id="btn-export-csv" style="background:rgba(255,255,255,.14);color:#fff">⬇ Xuất CSV Lịch</button>
    </div>
  </aside>
  <main class="main">
    <section class="hero">
      <span class="eyebrow">Creative Hook Lab · Social Plan Studio (Planar + Offline Safe)</span>
      <h1>${escHtml(data.brandMeta.brand)} — ${escHtml(data.brandMeta.product)}</h1>
      <p style="margin:0;color:var(--muted)">${escHtml(data.brandMeta.keyMessage)} · ${escHtml(data.brandMeta.provenanceNote)}</p>
      <div class="stats" id="hero-stats"></div>
    </section>
    <section class="panel card" data-panel="calendar">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><strong>Lịch triển khai theo ngày (lưu trạng thái cục bộ)</strong><span class="pill" id="done-count">0 hoàn tất</span></div>
      <div style="overflow:auto"><table><thead><tr><th>Ngày</th><th>Wave</th><th>Kênh</th><th>Asset / Variant</th><th>Hook</th><th>Trạng thái</th></tr></thead><tbody id="cal-body"></tbody></table></div>
    </section>
    <section class="panel card" data-panel="sku" hidden><div id="sku-box"></div></section>
    <section class="panel grid-2" data-panel="channels" hidden><div class="card" id="ch-box"></div><div class="card" id="wave-box"></div></section>
    <section class="panel grid-2" data-panel="shoot" hidden><div class="card" id="shoot-box"></div><div class="card" id="hook-box"></div></section>
    <section class="panel card" data-panel="prompts" hidden><div id="prompt-box"></div></section>
  </main>
</div>
<script id="social-plan-data" type="application/json">${jsonPayload}</script>
<script>
const DATA=JSON.parse(document.getElementById('social-plan-data').textContent);
const STORE='social-plan-status:'+DATA.brandMeta.sku;
let statuses={}; try{statuses=JSON.parse(localStorage.getItem(STORE)||'{}');}catch{}
function saveStatuses(){try{localStorage.setItem(STORE,JSON.stringify(statuses));}catch{}}
document.querySelectorAll('[data-view]').forEach(btn=>btn.addEventListener('click',()=>{
  document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b===btn));
  document.querySelectorAll('[data-panel]').forEach(p=>p.hidden=p.dataset.panel!==btn.dataset.view);
}));
document.getElementById('hero-stats').innerHTML=[
  [DATA.skuAllocation.length,'SKU'],
  [DATA.channels.length,'Kênh phân phối'],
  [DATA.hooks.length,'Creative Hooks'],
  [DATA.calendar.length,'Lịch bài / Video plans']
].map(([n,l])=>'<div class="stat"><b>'+n+'</b><span>'+l+'</span></div>').join('');
function renderCalendar(){
  const tbody=document.getElementById('cal-body'); tbody.innerHTML='';
  let done=0;
  DATA.calendar.forEach(item=>{
    const cur=statuses[item.variantId]||item.status||'planned';
    if(cur==='published') done++;
    const tr=document.createElement('tr');
    tr.innerHTML='<td><strong>Ngày '+item.dayNum+'</strong></td><td><span class="pill">'+item.wave+'</span></td><td>'+item.channel+'</td><td><code>'+item.assetId+'</code><br><small>'+item.variantId+'</small></td><td>'+item.hookText+'</td><td></td>';
    const sel=document.createElement('select'); sel.className='status-sel';
    [['planned','Kế hoạch'],['filming','Đang quay'],['approved','Đã duyệt'],['published','Đã đăng']].forEach(([v,t])=>sel.add(new Option(t,v,false,v===cur)));
    sel.onchange=()=>{statuses[item.variantId]=sel.value;saveStatuses();renderCalendar();};
    tr.lastElementChild.append(sel); tbody.append(tr);
  });
  document.getElementById('done-count').textContent=done+'/'+DATA.calendar.length+' đã đăng';
}
document.getElementById('sku-box').innerHTML=DATA.skuAllocation.map(s=>'<h3>'+s.sku+' · '+s.name+'</h3><p>Giá: '+s.priceText+' · Video plans: '+s.videoMaster+' · Ảnh S0: '+s.imageMaster+'</p><p><strong>Góc Video:</strong> '+(s.videoAngles.join(' | ')||'—')+'</p>').join('');
document.getElementById('ch-box').innerHTML='<h3>Kênh triển khai</h3>'+DATA.channels.map(c=>'<p><strong>'+c.name+'</strong> ('+c.group+') — '+c.role+'</p>').join('');
document.getElementById('wave-box').innerHTML='<h3>Waves chiến dịch</h3>'+DATA.waves.map(w=>'<p><strong>'+w.name+'</strong> — '+w.focus+' ('+w.hooksCount+' hooks)</p>').join('');
document.getElementById('shoot-box').innerHTML='<h3>Shoot List</h3>'+DATA.shootList.map(s=>'<p><strong>'+s.assetId+' · '+s.variantId+'</strong><br>Bối cảnh: '+s.setting+' · Action: '+s.action+' ('+s.scenesCount+' cảnh)</p>').join('');
document.getElementById('hook-box').innerHTML='<h3>Hooks & Motivators</h3>'+DATA.hooks.slice(0,20).map(h=>'<p><code>'+h.id+'</code> ['+h.awareness+'] '+h.text+'</p>').join('');
document.getElementById('prompt-box').innerHTML='<h3>Prompt Assets ('+DATA.promptAssets.length+')</h3><pre style="background:#1c231f;color:#e6ece7;padding:12px;border-radius:10px;overflow:auto;max-height:420px">'+JSON.stringify(DATA.promptAssets,null,2).replace(/</g,'&lt;')+'</pre>';
function dl(name,content,type){const u=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),800);}
document.getElementById('btn-export-json').onclick=()=>dl(DATA.brandMeta.sku+'-social-plan.json',JSON.stringify(DATA,null,2),'application/json');
document.getElementById('btn-export-csv').onclick=()=>{
  const rows=[['Day','Wave','Channel','SKU','AssetID','VariantID','Hook','Status'],...DATA.calendar.map(c=>[c.dayNum,c.wave,c.channel,c.sku,c.assetId,c.variantId,c.hookText,statuses[c.variantId]||c.status])];
  dl(DATA.brandMeta.sku+'-social-plan.csv','\\uFEFF'+rows.map(r=>r.map(v=>'"'+String(v||'').replace(/"/g,'""')+'"').join(',')).join('\\r\\n'),'text/csv;charset=utf-8');
};
renderCalendar();
</script>
</body>
</html>`;
  }

  function downloadFile(filename, content, mimeType = "text/plain;charset=utf-8") {
    const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  scope.CreativeDeliverables = {
    buildConceptDetailData,
    buildSocialPlanData,
    buildConceptsCsv,
    compileConceptDetailHtml,
    compileSocialPlanHtml,
    downloadFile
  };
})(globalThis);
