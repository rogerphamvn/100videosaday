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

  function extractCompletedMediaAssets(snapshot) {
    const out = [];
    const jobs = asArray(snapshot?.mediaJobs);
    jobs.forEach((job, jIdx) => {
      if (job?.status !== "complete") return;
      const assets = asArray(job.assets);
      assets.forEach((rawAsset, aIdx) => {
        const url = typeof rawAsset === "string"
          ? rawAsset
          : clean(rawAsset?.dataUrl || rawAsset?.url || rawAsset?.locator);
        if (!url) return;
        const modelLabel = clean(job.modelId || job.provider, "Media Job");
        const costTag = job.actualUsd != null && Number.isFinite(Number(job.actualUsd)) ? ` · $${Number(job.actualUsd).toFixed(4)}` : "";
        const srcDraft = asArray(snapshot?.drafts).find((d) => d && d.id === job.draftId);
        const conceptTag = clean(srcDraft?.payload?.megaPrompt?.provenance?.conceptId);
        out.push({
          id: clean(job.id, `job_${jIdx + 1}`) + `_${aIdx + 1}`,
          jobId: clean(job.id),
          promptDraftId: clean(job.promptDraftId || job.draftId),
          conceptId: conceptTag,
          createdAt: Number(job.createdAt || 0),
          mediaType: clean(job.mediaType, "image"),
          provider: clean(job.provider, "provider"),
          modelId: clean(job.modelId),
          url,
          provenance: `Creative đã tạo bởi AI (${modelLabel}${costTag})`
        });
      });
    });

    // Also include completed/eligible creative drafts that carry real locators
    asArray(snapshot?.drafts).forEach((d) => {
      const art = d?.payload?.artifact;
      if (d?.draftType !== "creative" || !art?.locator) return;
      if (out.some((x) => x.url === art.locator)) return;
      out.push({
        id: d.id,
        jobId: clean(d.payload?.mediaJobId),
        promptDraftId: clean(d.payload?.promptDraftId),
        mediaType: clean(art.mediaType, "image"),
        provider: clean(art.origin, "creative_draft"),
        modelId: clean(d.title, d.id),
        url: art.locator,
        provenance: art.origin === "external_import"
          ? "Creative import bên ngoài (unverified external)"
          : "Creative đã tạo bởi AI (provider output)"
      });
    });

    return out;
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
    const generatedAssets = extractCompletedMediaAssets(snapshot);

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

    return {
      project, evg, s1, s2, s3, s4, stageAnalysis, stageStrategy,
      promptPair, realSources, generatedAssets, sku, productName, brandName,
      motivators, rawHooks, selectedTop, plans
    };
  }

  function buildAhmcConceptsFromPack(ctx, ahmc) {
    const pack = safeObj(ahmc?.pack);
    const variants = asArray(pack.variants);
    if (!variants.length) return null;
    const conceptById = new Map(asArray(pack.concepts).map((c) => [c.id, c]));
    const meatById = new Map(asArray(pack.meats).map((m) => [m.id, m]));
    const ctaById = new Map(asArray(pack.ctas).map((c) => [c.id, c]));
    const s0BySlot = new Map(ctx.realSources.map((s) => [Number(s.slot), clean(s.dataUrl || s.previewUrl || s.url)]));
    const s0Urls = ctx.realSources.map((s) => clean(s.dataUrl || s.previewUrl || s.url)).filter(Boolean);
    const truth = safeObj(pack.product_truth);
    return variants.map((v, idx) => {
      const k = safeObj(conceptById.get(v.concept));
      const meat = safeObj(meatById.get(v.meat_id));
      const cta = safeObj(ctaById.get(v.cta_id));
      const packTime = Number(ahmc?.firstCreatedAt || ahmc?.createdAt || 0);
      const fresh = (a) => a.conceptId === v.id && Number(a.createdAt || 0) >= packTime;
      const aiVideo = ctx.generatedAssets.find((a) => a.mediaType === "video" && fresh(a));
      const aiImage = ctx.generatedAssets.find((a) => a.mediaType === "image" && fresh(a));
      const previewSlot = Number(v.preview_s0_slot || 0);
      const refSlot = Number(asArray(v.reference_slots)[0]);
      const chosenSlot = (previewSlot && s0BySlot.has(previewSlot)) ? previewSlot : (s0BySlot.has(refSlot) ? refSlot : 0);
      const s0Thumb = chosenSlot ? s0BySlot.get(chosenSlot) : (s0Urls[idx % Math.max(1, s0Urls.length)] || "");
      const s0Index = chosenSlot || (s0Urls.length ? (idx % s0Urls.length) + 1 : 0);
      const blocked = v.requires_unverified_claim === true;
      const ctaText = clean(v.cta_5_custom) || [cta.what, cta.why, cta.when].filter(Boolean).join(" · ");
      const targetDur = Number(v.target_duration_s || 15);
      const clipNote = targetDur > 15 ? ` (${Math.ceil(targetDur / 15)}×15s)` : "";
      const structuredMega = v.mega_prompt_json && typeof v.mega_prompt_json === "object"
        ? {
            ...v.mega_prompt_json,
            product_truth: v.mega_prompt_json.product_truth || truth,
            reference_slots: asArray(v.reference_slots).length ? asArray(v.reference_slots) : asArray(v.mega_prompt_json.reference_slots),
            ...(asArray(v.video_segments).length ? { video_segments: asArray(v.video_segments) } : {}),
            ...(v.radar_inspiration ? { radar_inspiration: v.radar_inspiration } : {}),
            ...(v.clone_lineage ? { clone_lineage: v.clone_lineage, clone_scenes: asArray(v.clone_scenes) } : {})
          }
        : {
            variant: v,
            product_truth: truth,
            reference_slots: asArray(v.reference_slots),
            ...(asArray(v.video_segments).length ? { video_segments: asArray(v.video_segments) } : {}),
            ...(v.radar_inspiration ? { radar_inspiration: v.radar_inspiration } : {}),
            ...(v.clone_lineage ? { clone_lineage: v.clone_lineage, clone_scenes: asArray(v.clone_scenes) } : {})
          };
      const structuredNeg = v.negative_prompt_json && typeof v.negative_prompt_json === "object"
        ? v.negative_prompt_json
        : { constraints: asArray(v.negative_constraints), forbidden_changes: asArray(truth.forbidden_changes) };
      return {
        id: clean(v.id, `C${String(idx + 1).padStart(2, "0")}`),
        hookId: clean(v.hook_id),
        conceptRef: clean(v.concept, "K1"),
        name: clean(v.title) || `${clean(v.hook_id)} · ${clean(v.visual_family, "Visual")}`,
        subtitle: clean(v.subtitle, ""),
        awarenessStage: clean(v.awareness, "Problem Aware"),
        channel: asArray(ctx.s1.channels).join(" · ") || "TikTok · Facebook Reels · Shopee",
        format: `9:16 · ${targetDur}s${clipNote}`,
        painTag: clean(v.visual_hook, clean(v.verbal_style, "Hook")),
        visualFamily: clean(v.visual_family),
        visualHook: clean(v.visual_hook),
        verbalStyle: clean(v.verbal_style),
        truc_doi: clean(v.truc_doi),
        motivator: clean(v.motivator_angle) || clean(k.dong_co, "—"),
        barrier: clean(v.barrier_angle) || clean(k.rao_can, "—"),
        benefit: clean(v.benefit_angle) || clean(k.loi_ich, "—"),
        anxietyGo: clean(v.anxiety_go) || clean(k.anxiety_go, "—"),
        psychTriggers: asArray(v.psychology),
        hook3s: clean(v.hook_text, "—"),
        meatScript: clean(v.meat_script) || asArray(meat.beats).join(" → ") || clean(meat.format, "—"),
        cta5: ctaText || "—",
        scoreAvg: (() => { const s = safeObj(v.score); const vals = ["S", "C", "O", "R", "E"].map((x) => Number(s[x])); return vals.every(Number.isFinite) ? Number((vals.reduce((a, b) => a + b, 0) / 5).toFixed(1)) : null; })(),
        selectedTaste: true,
        sourceProvenance: `AHMC pack ${clean(ahmc.id)} · ${clean(pack.skill)}${pack.authored_by?.creative_director ? ` · ${pack.authored_by.creative_director}` : ""}`,
        imageUrl: aiImage?.url || s0Thumb,
        videoUrl: aiVideo?.url || "",
        s0ImageUrl: s0Thumb,
        s0Index,
        isAiGenerated: Boolean(aiImage?.url || aiVideo?.url),
        aiMediaType: aiVideo?.url ? "video" : (aiImage?.url ? "image" : ""),
        blockedClaim: blocked,
        imageNote: aiVideo?.url ? aiVideo.provenance : (aiImage?.url ? aiImage.provenance : (blocked ? "⛔ Chờ ảnh thật chứng minh claim — chưa được render" : (s0Thumb ? `Ảnh nguồn S0 #${s0Index} (chưa render AI)` : "Chưa có ảnh nguồn S0"))),
        voiceover15s: clean(v.voiceover_vi) || [v.hook_text, ...asArray(meat.beats).slice(0, 2), cta.what].filter(Boolean).join(" "),
        imagePrompt: clean(v.image_prompt),
        videoPrompt: clean(v.video_prompt),
        megaPromptJson: structuredMega,
        negativePromptJson: structuredNeg,
        radarInspiration: v.radar_inspiration || null,
        cloneLineage: v.clone_lineage || null,
        cloneScenes: asArray(v.clone_scenes)
      };
    });
  }

  function buildConceptDetailData(snapshot, evgHandoff) {
    const ctx = collectDataSources(snapshot, evgHandoff);
    const ahmc = snapshot?.ahmcPack && snapshot.ahmcPack.gatePass ? snapshot.ahmcPack : null;
    const ahmcConcepts = ahmc ? buildAhmcConceptsFromPack(ctx, ahmc) : null;
    const s0Urls = ctx.realSources.map((s) => clean(s?.dataUrl || s?.previewUrl || s?.url)).filter(Boolean);
    const primaryThumb = s0Urls[0] || "";
    const motById = new Map(ctx.motivators.map((m) => [m.id, m]));
    const planByHook = new Map(ctx.plans.map((p) => [p.hook_id, p]));
    const completedImageAssets = ctx.generatedAssets.filter((a) => a.mediaType === "image");
    const completedVideoAssets = ctx.generatedAssets.filter((a) => a.mediaType === "video");

    const orderedHooks = [...ctx.rawHooks].sort((a, b) => {
      const aTop = ctx.selectedTop.includes(a.id) ? 1 : 0;
      const bTop = ctx.selectedTop.includes(b.id) ? 1 : 0;
      if (aTop !== bTop) return bTop - aTop;
      return (Number(b.score_avg) || 0) - (Number(a.score_avg) || 0);
    }).slice(0, 12);

    const defaultChannels = asArray(ctx.s1.channels).length
      ? asArray(ctx.s1.channels).join(" · ")
      : "TikTok · Facebook Reels · Shopee";

    const concepts = ahmcConcepts || orderedHooks.map((hook, idx) => {
      const mot = motById.get(hook.concept) || ctx.motivators[0] || {};
      const plan = planByHook.get(hook.id) || ctx.plans[idx] || ctx.plans[0] || null;
      const scenes = asArray(plan?.scenes);
      const meatScenes = scenes.filter((sc) => ["context", "meat", "proof"].includes(sc.role));
      const ctaScene = scenes.find((sc) => sc.role === "cta");
      const matchedAiVideo = completedVideoAssets[idx] || null;
      const matchedAiImage = completedImageAssets[idx] || null;
      const s0SlotIdx = s0Urls.length ? (idx % s0Urls.length) : 0;
      const s0Thumb = s0Urls[s0SlotIdx] || primaryThumb;
      const displayImg = matchedAiImage?.url || s0Thumb;
      const displayVideo = matchedAiVideo?.url || "";
      const isAiGenerated = Boolean(displayVideo || matchedAiImage?.url);
      const aiMediaType = displayVideo ? "video" : (matchedAiImage?.url ? "image" : "");

      const megaJson = ctx.promptPair?.megaPrompt || (plan ? {
        schema: "evg-creative-hooklab/1.0",
        asset_id: plan.asset_id,
        variant_id: plan.variant_id,
        concept_id: hook.concept || "K1",
        hook_id: hook.id,
        ratio: plan.ratio || "9:16",
        duration_s: plan.duration_s,
        scene: plan.scene || {},
        visual: plan.visual || {},
        audio: plan.audio || {},
        product_truth: plan.product_truth || {}
      } : {
        asset_id: `${ctx.sku}_${hook.id}`,
        concept_id: hook.concept || "K1",
        hook_id: hook.id,
        awareness_stage: clean(hook.awareness, "Problem Aware"),
        visual_style: clean(hook.visual_style, "Cận cảnh sản phẩm thật"),
        note: "Chưa có MEGA Prompt JSON được validate cho concept này."
      });

      const negJson = ctx.promptPair?.negativePrompt || plan?.negative || {
        strict_avoid: [
          "distorted product shape",
          "changed label typography",
          "unverified medical claims"
        ],
        flat_negative_prompt: "distorted product shape, changed packaging label, medical symbols, garbled Vietnamese text, hex codes on screen, blurry",
        note: "Chưa có Negative Prompt JSON được validate — hiển thị guard mặc định."
      };

      const videoPrompt = scenes.length
        ? scenes.map((sc) => `[${sc.t_start}-${sc.t_end}s · ${sc.role}] Shot: ${sc.shot || "Cận sản phẩm"} | Spoken: ${sc.spoken || "—"} | On-screen: ${sc.on_screen || "—"}`).join("\n")
        : `Hook 0-3s: ${hook.text || "—"} · Visual: ${hook.visual_style || "Cận cảnh sản phẩm thật"} · Cần hoàn tất video plan để có kịch bản chi tiết theo giây.`;
      const voiceover = scenes.length
        ? scenes.map((sc) => sc.spoken).filter(Boolean).join(" ")
        : (hook.text || "Chưa có lời thoại.");

      return {
        id: `C${String(idx + 1).padStart(2, "0")}`,
        hookId: hook.id,
        conceptRef: hook.concept || "K1",
        name: `${hook.id} · ${clean(hook.verbal_style || mot.driver || "Concept", "Concept")}`,
        subtitle: clean([hook.visual_style, hook.verbal_style, hook.awareness].filter(Boolean).join(" · "), clean(mot.benefit, "Chạm đúng insight sản phẩm thật")),
        awarenessStage: clean(hook.awareness, "Problem Aware"),
        channel: defaultChannels,
        format: plan ? `${plan.ratio || "9:16"} · ${plan.duration_s || 15}s` : "9:16 · Kế hoạch",
        painTag: hook.score_avg != null ? `Điểm: ${hook.score_avg}` : clean(hook.verbal_style, `Nhóm ${hook.concept || "K1"}`),
        motivator: clean(mot.driver, "Chưa có motivator"),
        barrier: clean(mot.barrier, "Chưa có rào cản"),
        benefit: clean(mot.benefit, "Chưa có lợi ích"),
        anxietyGo: clean(mot.anxiety_go, "Chưa có dữ liệu"),
        psychTriggers: asArray(hook.psychology),
        hook3s: clean(hook.text, "Chưa có hook"),
        meatScript: meatScenes.length ? meatScenes.map((s) => s.spoken || s.on_screen).filter(Boolean).join(" → ") : clean(mot.mechanism, "Chưa có kịch bản meat"),
        cta5: clean(ctaScene?.spoken || ctaScene?.on_screen, "Chưa có CTA cụ thể trong video plan"),
        scoreAvg: hook.score_avg ?? null,
        selectedTaste: ctx.selectedTop.includes(hook.id),
        sourceProvenance: clean(hook.source, "Dự án / EVG Handoff"),
        imageUrl: displayImg,
        videoUrl: displayVideo,
        s0ImageUrl: s0Thumb,
        s0Index: s0Urls.length ? (s0SlotIdx + 1) : 0,
        isAiGenerated,
        aiMediaType,
        imageNote: displayVideo
          ? matchedAiVideo.provenance
          : (matchedAiImage
            ? matchedAiImage.provenance
            : (s0Thumb ? `Ảnh nguồn S0 #${s0SlotIdx + 1} (chưa render AI)` : "Chưa có ảnh nguồn S0")),
        voiceover15s: voiceover,
        imagePrompt: `Product truth locked to ${ctx.productName} (${ctx.sku}). Visual hook: ${hook.visual_style || "clean tactile close-up"}. Preserve real packaging and exact label proportions. Natural daylight editorial frame, no hex codes or font names in prompt.`,
        videoPrompt,
        megaPromptJson: megaJson,
        negativePromptJson: negJson
      };
    });

    const lockItems = [
      ...asArray(ctx.plans[0]?.product_truth?.must_keep).map((x) => `Giữ nguyên: ${x}`),
      ...asArray(ctx.plans[0]?.product_truth?.forbidden_changes).map((x) => `Cấm đổi: ${x}`)
    ];

    const swatchPalette = [
      { swatch: "#EFE9DF", dot: "#8C7D70" },
      { swatch: "#C9D6C5", dot: "#6F856B" },
      { swatch: "#E5B8AF", dot: "#A67369" }
    ];
    const ahmcTruth = safeObj(ahmc?.pack?.product_truth);
    const ahmcConceptsMeta = asArray(ahmc?.pack?.concepts);
    const swatches = [0, 1, 2].map((i) => {
      const m = ahmcConceptsMeta[i] || ctx.motivators[i];
      const pal = swatchPalette[i];
      return {
        name: m ? `${m.id || `K${i + 1}`} · Pillar` : `Pillar 0${i + 1}`,
        mood: m ? clean(m.dong_co || m.driver, "Chưa có dữ liệu motivator").slice(0, 68) : "Chờ bổ sung motivator từ Strategy / EVG",
        swatch: pal.swatch,
        dot: pal.dot
      };
    });

    const gatesReadyCount = [
      ctx.realSources.length > 0,
      ctx.motivators.length > 0,
      ctx.rawHooks.length > 0,
      Boolean(ctx.promptPair || ctx.plans.length > 0)
    ].filter(Boolean).length;

    const complianceTable = [
      { avoid: "Ngôn từ y tế / lâm sàng chưa kiểm chứng", replace: "Ngôn ngữ trải nghiệm thực tế & thông số có nguồn S0" },
      { avoid: "Số liệu ROAS / CTR / doanh thu bịa đặt", replace: "Ghi nhận đo lường thật sau khi chạy thử nghiệm" },
      { avoid: "Thay đổi dáng sản phẩm, tem nhãn, bao bì", replace: "Khóa Product Fidelity trực tiếp từ ảnh nguồn S0" },
      { avoid: "Ghi tên font / mã #HEX trong prompt render", replace: "Mô tả sắc độ tự nhiên (nâu đất ấm, kem sáng, xanh sương)" }
    ];
    if (clean(ctx.s1.legal)) {
      complianceTable.unshift({
        avoid: "Claim ngoài phạm vi cho phép",
        replace: clean(ctx.s1.legal)
      });
    }

    return {
      schemaVersion: "creative-hook-lab.concept-detail-export/1.0",
      generatedAt: new Date().toISOString(),
      meta: {
        projectId: clean(ctx.project.id),
        brand: ctx.brandName,
        product: clean(ahmcTruth.product_display_name) || clean(ctx.productName).replace(/\s*Đầu Tháo Rời/gi, ""),
        sku: ctx.sku,
        category: clean(ctx.s1.category || ctx.stageAnalysis.category, "Chưa phân loại"),
        priceText: clean(ahmcTruth.price_text) || clean(ctx.s1.price_text, "Chưa có giá"),
        packaging: clean(ahmcTruth.packaging_verified) || (ahmcTruth.packaging_slots_clean?.length ? "Hộp giấy trắng Tinh Mơ SƯƠNG MỀM (1 chiếc · xác minh theo S0 #13–#14)" : clean(ctx.s1.packaging, "Chưa mô tả bao bì")),
        keyMessage: clean(ahmcTruth.key_message_verified) || clean(ctx.s2.key_message, "Chưa có key message").replace(/tháo rời/gi, "liền khối"),
        counterMessage: clean(ctx.s2.counter_message, "Chưa có counter message"),
        complianceRule: clean(ctx.s1.legal, "Chỉ sử dụng claim có nguồn thật; không bịa số liệu hoặc công dụng y tế."),
        productFidelityLock: lockItems.length ? lockItems : ["Giữ đúng hình dáng, màu sắc và nhãn sản phẩm từ ảnh nguồn S0."],
        claims: asArray(ctx.s1.claims),
        sellingPoints: asArray(ctx.s1.selling_points),
        swatches,
        gatesReadyCount,
        gatesTotal: 4,
        ahmcGate: snapshot?.ahmcPack ? { pass: Boolean(snapshot.ahmcPack.gatePass), packId: clean(snapshot.ahmcPack.id), stats: safeObj(snapshot.ahmcPack.gate?.stats), errors: asArray(snapshot.ahmcPack.gate?.errors).slice(0, 6) } : null
      },
      s0Refs: ctx.realSources.map((src, i) => ({
        id: src.id,
        slot: Number(src.slot || src.source_slot || (i + 1)),
        kind: src.kind,
        filename: src.filename || src.id,
        dataUrl: src.dataUrl || src.previewUrl || src.url || ""
      })),
      generatedAssets: ctx.generatedAssets,
      complianceTable,
      concepts
    };
  }

  function buildSocialPlanData(snapshot, evgHandoff, extra = {}) {
    const ctx = collectDataSources(snapshot, evgHandoff);
    const ahmc = snapshot?.ahmcPack && snapshot.ahmcPack.gatePass ? snapshot.ahmcPack : null;
    const ahmcConcepts = ahmc ? buildAhmcConceptsFromPack(ctx, ahmc) : null;
    const s0Urls = ctx.realSources.map((s) => clean(s?.dataUrl || s?.previewUrl || s?.url)).filter(Boolean);
    const primaryThumb = s0Urls[0] || "";
    const completedImageAssets = ctx.generatedAssets.filter((a) => a.mediaType === "image");
    const completedVideoAssets = ctx.generatedAssets.filter((a) => a.mediaType === "video");

    const channelsList = asArray(ctx.s1.channels).length ? asArray(ctx.s1.channels) : ["TikTok", "Facebook", "Shopee"];
    const channels = channelsList.map((name, idx) => ({
      id: `CH${idx + 1}`,
      group: /tiktok/i.test(name) ? "TikTok" : /shopee/i.test(name) ? "Shopee" : "Facebook / Social",
      name,
      role: idx === 0 ? "Hero Awareness & Hook Testing" : "Conversion & Retargeting",
      status: "Kế hoạch từ dữ liệu dự án"
    }));

    const activeMotivators = ahmc && asArray(ahmc.pack?.concepts).length
      ? asArray(ahmc.pack.concepts).map((c) => ({
          id: clean(c.id, "K1"),
          driver: clean(c.dong_co, "—"),
          barrier: clean(c.rao_can, "—"),
          benefit: clean(c.loi_ich, "—"),
          mechanism: clean(c.co_che_moi || c.goc_mo, "—"),
          anxiety_go: clean(c.anxiety_go, "—"),
          awareness: clean(c.tang_chu_dao, "Problem Aware")
        }))
      : ctx.motivators;

    const skuAllocation = [{
      sku: ctx.sku,
      name: ctx.productName,
      wave: ahmc ? "Wave 1 · AHMC Gate PASS" : "Wave 1 · Launch / Test",
      priceVnd: ctx.s1.price_vnd ?? null,
      priceText: clean(ctx.s1.price_text, "Chưa có giá"),
      videoMaster: ahmcConcepts ? ahmcConcepts.length : ctx.plans.length,
      imageMaster: ctx.realSources.length,
      aiGeneratedCount: ahmcConcepts ? ahmcConcepts.filter((c) => c.isAiGenerated).length : ctx.generatedAssets.length,
      totalMaster: (ahmcConcepts ? ahmcConcepts.length : ctx.plans.length) + ctx.realSources.length,
      videoAngles: activeMotivators.map((m) => `${m.id}: ${m.driver || "—"}`),
      imageAngles: asArray(ctx.s1.selling_points).map((p) => p.point || "").filter(Boolean)
    }];

    const waves = [
      { id: "W1", name: "Wave 1 · Hook Testing (Ngày 1–14)", focus: clean(ctx.s2.key_message, "Kiểm chứng 3 motivator chính"), hooksCount: Math.min(ahmcConcepts ? ahmcConcepts.length : ctx.rawHooks.length, 15) },
      { id: "W2", name: "Wave 2 · Proof & Demo (Ngày 15–30)", focus: clean(ctx.s2.counter_message, "Chứng minh công dụng từ nguồn thật"), hooksCount: Math.max(0, (ahmcConcepts ? ahmcConcepts.length : ctx.rawHooks.length) - 6) }
    ];

    const calendarDays = [];
    let shootList = [];
    let promptAssets = ctx.plans;
    let planHooks = ctx.rawHooks.slice(0, 50);

    if (ahmcConcepts && ahmcConcepts.length) {
      const truth = safeObj(ahmc.pack?.product_truth);
      const half = Math.ceil(ahmcConcepts.length / 2);
      ahmcConcepts.forEach((c, idx) => {
        const ch = channels[idx % channels.length];
        const clonePrefix = c.cloneLineage ? `🧬 [Clone ${String(c.cloneLineage.source_platform || "").toUpperCase()} · ${c.cloneLineage.source_angle_id}] ` : "";
        const blockedPrefix = c.blockedClaim ? "⛔ [Chờ ảnh thật claim] " : "";
        calendarDays.push({
          dayNum: idx * 2 + 1,
          wave: idx < half ? "W1" : "W2",
          channel: ch.name,
          sku: ctx.sku,
          assetId: c.id,
          variantId: `${ctx.sku}_${c.conceptRef}_${c.hookId}`,
          conceptId: c.conceptRef,
          hookId: c.hookId || c.id,
          format: c.format || "9:16 · 10s",
          hookText: `${blockedPrefix}${clonePrefix}${c.hook3s}`,
          awareness: c.awarenessStage,
          thumbUrl: c.imageUrl,
          videoUrl: c.videoUrl,
          s0Index: c.s0Index,
          isAiGenerated: c.isAiGenerated,
          aiMediaType: c.aiMediaType,
          aiProvenance: c.imageNote,
          blockedClaim: c.blockedClaim,
          cloneLineage: c.cloneLineage,
          status: c.blockedClaim ? "blocked" : (c.isAiGenerated ? "approved" : "planned")
        });
      });
      shootList = ahmcConcepts.map((c) => ({
        assetId: c.id,
        variantId: `${ctx.sku}_${c.conceptRef}_${c.hookId}`,
        setting: c.visualFamily || c.subtitle || "Bối cảnh sản phẩm thật khóa S0",
        action: c.blockedClaim ? "⛔ Chờ ảnh S0 thật chứng minh claim mới được quay/render" : (c.meatScript || c.hook3s),
        mustKeep: asArray(truth.must_keep),
        forbidden: asArray(truth.forbidden_changes),
        scenesCount: c.cloneScenes?.length || 4
      }));
      promptAssets = ahmcConcepts.map((c) => ({
        asset_id: c.id,
        variant_id: `${ctx.sku}_${c.conceptRef}_${c.hookId}`,
        concept_id: c.conceptRef,
        hook_id: c.hookId,
        ratio: "9:16",
        duration_s: 15,
        visual_family: c.visualFamily,
        blocked_claim: c.blockedClaim,
        clone_lineage: c.cloneLineage,
        image_prompt: c.imagePrompt,
        video_prompt: c.videoPrompt,
        product_truth: truth,
        negative: c.negativePromptJson
      }));
      planHooks = ahmcConcepts.map((c) => ({
        id: c.hookId || c.id,
        concept: c.conceptRef,
        awareness: c.awarenessStage,
        text: c.hook3s,
        verbal_style: c.verbalStyle || "Hook",
        visual_style: c.visualFamily || c.visualHook || "Visual",
        psychology: c.psychTriggers,
        score_avg: c.scoreAvg,
        source: c.sourceProvenance
      }));
    } else {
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
        const matchedAiVideo = completedVideoAssets[idx] || null;
        const matchedAiImage = completedImageAssets[idx] || null;
        const s0SlotIdx = s0Urls.length ? (idx % s0Urls.length) : 0;
        const s0Thumb = s0Urls[s0SlotIdx] || primaryThumb;
        const matchedImg = matchedAiImage?.url || s0Thumb;
        const matchedVideo = matchedAiVideo?.url || "";
        const hasAiOutput = Boolean(matchedVideo || matchedAiImage?.url);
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
          thumbUrl: matchedImg,
          videoUrl: matchedVideo,
          s0Index: s0Urls.length ? (s0SlotIdx + 1) : 0,
          isAiGenerated: hasAiOutput,
          aiMediaType: matchedVideo ? "video" : (matchedAiImage?.url ? "image" : ""),
          aiProvenance: matchedAiVideo?.provenance || matchedAiImage?.provenance || (s0Thumb ? `Ảnh nguồn S0 #${s0SlotIdx + 1} (chưa render AI)` : "Chưa có ảnh nguồn S0"),
          status: hasAiOutput ? "approved" : "planned"
        });
      });

      shootList = usablePlans.map((plan) => ({
        assetId: plan.asset_id,
        variantId: plan.variant_id,
        setting: clean(plan.scene?.setting, "Bối cảnh thực tế theo sản phẩm"),
        action: clean(plan.scene?.subject_action, "Demo trực tiếp sản phẩm thật"),
        mustKeep: asArray(plan.product_truth?.must_keep),
        forbidden: asArray(plan.product_truth?.forbidden_changes),
        scenesCount: asArray(plan.scenes).length
      }));
    }

    const TASTE_V6_PERF_ARCHETYPES = [
      { code: "P-V6-1", id: "perf_scale_shift_prop", shortTag: "Scale-Shift Prop", nameVi: "Phóng Đại Siêu Thực & Đạo Cụ Bất Khả Thi" },
      { code: "P-V6-2", id: "perf_frame_break_ui", shortTag: "Frame-Break UI", nameVi: "Phá Khung UI & Chia Đôi Truyền Sản Phẩm" },
      { code: "P-V6-3", id: "perf_tactile_benefit_metaphor", shortTag: "Tactile Metaphor", nameVi: "Ẩn Dụ Xúc Giác Biểu Trưng Công Dụng" },
      { code: "P-V6-4", id: "perf_fisheye_insider_pov", shortTag: "Fisheye Insider POV", nameVi: "Góc Nhìn Siêu Rộng Từ Bên Trong" },
      { code: "P-V6-5", id: "perf_kinetic_contrast_freeze", shortTag: "Motion-Blur Freeze", nameVi: "Nhòe Chuyển Động Đối Lập Nét Căng" },
      { code: "P-V6-6", id: "perf_hard_light_editorial_grid", shortTag: "Hard-Light Editorial", nameVi: "Nắng Gắt Editorial & Typo Cấu Trúc" }
    ];
    const TASTE_V6_BRAND_ARCHETYPES = [
      { code: "B-V6-1", id: "brand_fooh_architectural_cgi", shortTag: "FOOH Street CGI", nameVi: "FOOH Kiến Trúc Đường Phố Siêu Thực" },
      { code: "B-V6-2", id: "brand_miniature_world_macro", shortTag: "Miniature World", nameVi: "Thế Giới Tí Hon Trên Sản Phẩm Macro" },
      { code: "B-V6-3", id: "brand_anthropomorphic_persona", shortTag: "Product Persona", nameVi: "Nhân Hóa Sản Phẩm Thành Nhân Vật Có Gu" },
      { code: "B-V6-4", id: "brand_reflection_intimate_pov", shortTag: "Reflection & POV", nameVi: "Khung Gương Chiếu Hậu & Nghi Thức POV" },
      { code: "B-V6-5", id: "brand_wellness_locker_editorial", shortTag: "Editorial Lookbook", nameVi: "Lookbook Calm-Luxury & Sporty-Chic" },
      { code: "B-V6-6", id: "brand_retro_pop_surreal_mashup", shortTag: "Retro-Pop Surreal", nameVi: "Retro-Pop Dí Dỏm & Ghép Cảnh Siêu Thực" }
    ];
    const totalCal = calendarDays.length;
    const targetBrandingCount = totalCal >= 4
      ? Math.max(Math.ceil(totalCal * 0.2), Math.min(Math.floor(totalCal * 0.3), Math.round(totalCal * 0.25)))
      : (totalCal >= 2 ? 1 : 0);
    const brandAffinityRe = /\b(branding|brand|story|storytime|ritual|vibe|aesthetic|lookbook|lifestyle|pov|trend|qua tang|quà tặng|nghi thức|thư giãn|spa|unaware|fooh|miniature|editorial)\b/iu;
    const brandRankedIdx = calendarDays
      .map((item, idx) => ({
        idx,
        score: (item.portfolioRole === "branding" ? 100 : 0) + (brandAffinityRe.test(`${item.hookText} ${item.awareness}`) ? 12 : 0) + ((idx % 4) === 3 ? 2 : 0)
      }))
      .sort((a, b) => b.score - a.score || a.idx - b.idx);
    const brandingIdxSet = new Set(brandRankedIdx.slice(0, targetBrandingCount).map((x) => x.idx));
    let pArchIdx = 0;
    let bArchIdx = 0;
    calendarDays.forEach((item, idx) => {
      const isB = brandingIdxSet.has(idx);
      const arch = isB
        ? TASTE_V6_BRAND_ARCHETYPES[bArchIdx++ % TASTE_V6_BRAND_ARCHETYPES.length]
        : TASTE_V6_PERF_ARCHETYPES[pArchIdx++ % TASTE_V6_PERF_ARCHETYPES.length];
      item.portfolioRole = isB ? "branding" : "performance";
      item.tasteVersion = "taste_v6";
      item.creativeArchetypeCode = arch.code;
      item.creativeArchetypeTag = arch.shortTag;
      item.creativeArchetypeName = arch.nameVi;
    });
    const spBrandCount = calendarDays.filter((x) => x.portfolioRole === "branding").length;
    const spPerfCount = calendarDays.length - spBrandCount;
    const creativePortfolioMix = {
      tasteVersion: "taste_v6",
      minBrandingPct: 20,
      maxBrandingPct: 30,
      targetBrandingPct: 25,
      performanceCount: spPerfCount,
      brandingCount: spBrandCount,
      performancePct: totalCal > 0 ? Number(((spPerfCount / totalCal) * 100).toFixed(1)) : 0,
      brandingPct: totalCal > 0 ? Number(((spBrandCount / totalCal) * 100).toFixed(1)) : 0
    };

    const rawCaptions = asArray(extra?.captions);
    const rawEditedVideos = asArray(extra?.editedVideos);
    const vidById = new Map();
    rawEditedVideos.forEach((v) => {
      if (v && v.id) vidById.set(clean(v.id), v);
    });
    const pubGroups = new Map();
    rawCaptions.forEach((c) => {
      if (!c) return;
      const gKey = clean(c.videoId || c.conceptId || "GENERAL");
      if (!pubGroups.has(gKey)) {
        const matchedV = c.videoId ? vidById.get(clean(c.videoId)) : null;
        pubGroups.set(gKey, {
          groupKey: gKey,
          videoId: clean(c.videoId || matchedV?.id || ""),
          conceptId: clean(c.conceptId || matchedV?.conceptId || ""),
          skuCode: clean(c.skuCode || matchedV?.skuCode || ctx.sku),
          title: clean(matchedV?.titleVi || c.conceptId || c.videoId || ctx.productName),
          mediaStreamUrl: clean(c.mediaStreamUrl || matchedV?.streamUrl || ""),
          mediaDownloadUrl: clean(c.mediaDownloadUrl || matchedV?.downloadUrl || ""),
          posterUrl: clean(matchedV?.posterUrl || primaryThumb),
          platforms: {}
        });
      }
      const grp = pubGroups.get(gKey);
      const platId = clean(c.platform || "tiktok");
      grp.platforms[platId] = {
        id: clean(c.id),
        platform: platId,
        frameworkId: clean(c.frameworkId || "PAS"),
        toneMood: clean(c.toneMood || "warm_editorial"),
        title: clean(c.title),
        hookLine: clean(c.hookLine),
        bodyText: clean(c.bodyText),
        ctaLine: clean(c.ctaLine),
        hashtags: asArray(c.hashtags),
        seoKeywords: asArray(c.seoKeywords),
        fullCaption: clean(c.fullCaption),
        charCount: c.charCount ?? clean(c.fullCaption).length,
        publishingTipVi: clean(c.publishingTipVi),
        qaStatus: clean(c.qaStatus || "draft"),
        publishStatus: clean(c.publishStatus || "draft"),
        platformLint: c.platformLint || null
      };
    });
    const publishingPack = Array.from(pubGroups.values());

    return {
      schemaVersion: "creative-hook-lab.social-plan-export/1.0",
      generatedAt: new Date().toISOString(),
      brandMeta: {
        projectId: clean(ctx.project.id),
        brand: ctx.brandName,
        product: ctx.productName,
        sku: ctx.sku,
        priceText: clean(ctx.s1.price_text, "Chưa có giá"),
        packaging: clean(ctx.s1.packaging, "Chưa mô tả bao bì"),
        keyMessage: clean(ctx.s2.key_message, "Chưa có key message"),
        counterMessage: clean(ctx.s2.counter_message, "Chưa có counter message"),
        provenanceNote: ahmc
          ? `Đồng bộ trực tiếp từ AHMC Skill Pack (${ahmc.id} · Gate PASS · ${ahmcConcepts.length} variants) — chỉ hiển thị media hậu kiểm S0.`
          : "Biên dịch từ dữ liệu thật trong Creative Hook Lab (không có số liệu ROAS/CTR giả lập)."
      },
      skuThumbs: Object.fromEntries(ctx.realSources.slice(0, 1).map((s) => [ctx.sku, s.dataUrl || s.previewUrl || s.url || ""])),
      generatedAssets: ctx.generatedAssets,
      skuAllocation,
      channels,
      waves,
      painCards: asArray(ctx.s2.gaps),
      motivators: activeMotivators,
      hooks: planHooks,
      shootList,
      promptAssets,
      calendar: calendarDays,
      creativePortfolioMix,
      captions: rawCaptions,
      editedVideos: rawEditedVideos,
      publishingPack
    };
  }

  function buildConceptsCsv(conceptData) {
    const rows = [
      ["ID", "HookID", "Concept", "Awareness", "SelectedTaste", "ScoreAvg", "Motivator", "Hook3s", "MeatScript", "CTA", "Voiceover", "ImagePrompt", "VideoPrompt", "Provenance"]
    ];
    asArray(conceptData?.concepts).forEach((c) => {
      rows.push([
        c.id, c.hookId, c.conceptRef, c.awarenessStage, c.selectedTaste ? "YES" : "NO",
        c.scoreAvg ?? "", c.motivator, c.hook3s, c.meatScript, c.cta5, c.voiceover15s, c.imagePrompt, c.videoPrompt, c.sourceProvenance
      ]);
    });
    const escapeCell = (val) => `"${String(val ?? "").replace(/"/g, "\"\"")}"`;
    return `\uFEFF${rows.map((r) => r.map(escapeCell).join(",")).join("\r\n")}\r\n`;
  }

  /* ============================================================================
     CONCEPT DETAIL STUDIO CSS (Exact Warm Editorial Luxury · 100% Offline-Safe)
     ============================================================================ */
  const CONCEPT_STUDIO_CSS = `
    .chl-cd-studio {
      --bg: #FAF6F1;
      --surface: #FFFFFF;
      --surface-soft: #F3ECE3;
      --surface-warm: #EFE6DB;
      --border: #E5D9CA;
      --border-strong: #D4C3B0;
      --ink: #2C1E17;
      --ink-soft: #5D4B41;
      --ink-muted: #88766A;
      --terracotta: #8C6A5D;
      --terracotta-dark: #6D4E42;
      --sage: #5A7663;
      --sage-soft: #EBF1EC;
      --blush: #C58F85;
      --blush-soft: #F7ECE9;
      --shadow-sm: 0 2px 10px rgba(44, 30, 23, 0.05);
      --shadow-md: 0 10px 30px rgba(44, 30, 23, 0.08);
      --shadow-lg: 0 22px 60px rgba(44, 30, 23, 0.16);
      background: var(--bg);
      color: var(--ink);
      font-family: 'Be Vietnam Pro', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
      line-height: 1.55;
      -webkit-font-smoothing: antialiased;
      position: relative;
      border-radius: 20px;
      overflow-x: clip;
    }
    .chl-cd-studio *, .chl-cd-studio *::before, .chl-cd-studio *::after { box-sizing: border-box; }
    .chl-cd-studio .cd-serif,
    .chl-cd-studio h1,
    .chl-cd-studio h2,
    .chl-cd-studio h3 {
      font-family: 'Playfair Display', 'Be Vietnam Pro', 'Times New Roman', serif;
      letter-spacing: -0.01em;
    }
    .chl-cd-studio .cd-mono,
    .chl-cd-studio pre,
    .chl-cd-studio code {
      font-family: 'JetBrains Mono', 'Cascadia Code', Consolas, monospace;
    }
    .chl-cd-studio .cd-topbar {
      position: sticky;
      top: 0;
      z-index: 25;
      background: rgba(250, 246, 241, 0.94);
      backdrop-filter: blur(14px);
      border-bottom: 1px solid var(--border);
    }
    .chl-cd-studio .cd-topbar-inner {
      max-width: 1420px;
      margin: 0 auto;
      padding: 12px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      flex-wrap: wrap;
    }
    .chl-cd-studio .cd-brand-lock { display: flex; align-items: center; gap: 12px; }
    .chl-cd-studio .cd-brand-mark {
      width: 40px; height: 40px; border-radius: 50%;
      border: 1.5px solid var(--terracotta);
      display: grid; place-items: center;
      background: #FFFDFB; color: var(--terracotta);
      font-family: 'Playfair Display', 'Be Vietnam Pro', serif;
      font-weight: 700; font-size: 15px; flex-shrink: 0;
    }
    .chl-cd-studio .cd-brand-title {
      font-family: 'Playfair Display', 'Be Vietnam Pro', serif;
      font-size: 18px; font-weight: 700; letter-spacing: 0.01em;
      color: var(--ink); line-height: 1.15;
    }
    .chl-cd-studio .cd-brand-sub {
      font-size: 11px; color: var(--ink-muted);
      letter-spacing: 0.04em; text-transform: uppercase;
    }
    .chl-cd-studio .cd-nav-tabs {
      display: flex; gap: 6px; background: var(--surface-soft);
      padding: 4px; border-radius: 999px; border: 1px solid var(--border);
      flex-wrap: wrap;
    }
    .chl-cd-studio .cd-nav-tab {
      border: none; background: transparent; color: var(--ink-soft);
      padding: 8px 15px; border-radius: 999px;
      font-size: 12.5px; font-weight: 600; cursor: pointer;
      transition: all 0.2s ease; font-family: inherit;
    }
    .chl-cd-studio .cd-nav-tab:hover { color: var(--ink); }
    .chl-cd-studio .cd-nav-tab.active {
      background: var(--ink); color: #FAF6F1;
      box-shadow: 0 4px 12px rgba(44, 30, 23, 0.18);
    }
    .chl-cd-studio .cd-top-actions { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
    .chl-cd-studio .cd-btn {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 8px 13px; border-radius: 10px;
      font-size: 12px; font-weight: 600; cursor: pointer;
      border: 1px solid var(--border-strong); background: var(--surface);
      color: var(--ink); transition: all 0.18s ease; font-family: inherit;
    }
    .chl-cd-studio .cd-btn:hover { background: var(--surface-soft); transform: translateY(-1px); }
    .chl-cd-studio .cd-btn-primary {
      background: var(--terracotta); color: #FFFDFB; border-color: var(--terracotta);
    }
    .chl-cd-studio .cd-btn-primary:hover { background: var(--terracotta-dark); border-color: var(--terracotta-dark); }
    .chl-cd-studio .cd-btn-dark { background: var(--ink); color: #FAF6F1; border-color: var(--ink); }
    .chl-cd-studio .cd-btn-dark:hover { background: #412D23; }
    .chl-cd-studio .cd-btn-sm { padding: 6px 10px; font-size: 11.5px; border-radius: 8px; }

    .chl-cd-studio .cd-container { max-width: 1420px; margin: 0 auto; padding: 22px 24px 56px; }
    .chl-cd-studio .cd-hero {
      background: linear-gradient(135deg, #FFFDFB 0%, #F4ECE2 60%, #EFE5D9 100%);
      border: 1px solid var(--border); border-radius: 24px;
      padding: 26px 28px; box-shadow: var(--shadow-sm); margin-bottom: 22px;
      display: grid; grid-template-columns: 1.55fr 1fr; gap: 22px; align-items: center;
    }
    .chl-cd-studio .cd-hero-eyebrow {
      display: inline-flex; align-items: center; gap: 8px;
      font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase;
      color: var(--terracotta); background: rgba(140, 106, 93, 0.12);
      padding: 5px 12px; border-radius: 999px; margin-bottom: 10px;
    }
    .chl-cd-studio .cd-hero h1 {
      margin: 0 0 10px; font-size: clamp(22px, 2.8vw, 32px);
      line-height: 1.2; color: var(--ink); font-weight: 700;
    }
    .chl-cd-studio .cd-hero p { margin: 0 0 14px; color: var(--ink-soft); font-size: 13.5px; max-width: 680px; }
    .chl-cd-studio .cd-compliance-strip { display: flex; flex-wrap: wrap; gap: 8px; }
    .chl-cd-studio .cd-pill {
      display: inline-flex; align-items: center; gap: 6px;
      font-size: 11.5px; font-weight: 600; padding: 5px 11px; border-radius: 999px;
      background: var(--surface); border: 1px solid var(--border); color: var(--ink-soft);
    }
    .chl-cd-studio .cd-pill.ok { background: var(--sage-soft); border-color: #C7D9CC; color: #365240; }
    .chl-cd-studio .cd-pill.accent { background: var(--blush-soft); border-color: #E8C7BF; color: #7D4D45; }

    .chl-cd-studio .cd-hero-right {
      background: rgba(255, 255, 255, 0.82); border: 1px solid var(--border);
      border-radius: 18px; padding: 16px; display: flex; flex-direction: column; gap: 13px;
    }
    .chl-cd-studio .cd-swatch-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 9px; }
    .chl-cd-studio .cd-swatch-card {
      background: #FFFDFB; border: 1px solid var(--border); border-radius: 12px;
      padding: 9px; display: flex; flex-direction: column; gap: 5px;
    }
    .chl-cd-studio .cd-swatch-dot {
      width: 100%; height: 22px; border-radius: 7px;
      border: 1px solid rgba(44, 30, 23, 0.12); position: relative; overflow: hidden;
    }
    .chl-cd-studio .cd-swatch-name { font-size: 11.5px; font-weight: 700; color: var(--ink); }
    .chl-cd-studio .cd-swatch-mood {
      font-size: 10.5px; color: var(--ink-muted); line-height: 1.3;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    }
    .chl-cd-studio .cd-kpi-mini-row {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;
      border-top: 1px dashed var(--border); padding-top: 11px;
    }
    .chl-cd-studio .cd-kpi-mini { text-align: center; }
    .chl-cd-studio .cd-kpi-mini strong {
      display: block; font-size: 18px;
      font-family: 'Playfair Display', 'Be Vietnam Pro', serif; color: var(--ink);
    }
    .chl-cd-studio .cd-kpi-mini span {
      font-size: 10px; color: var(--ink-muted); text-transform: uppercase; letter-spacing: 0.04em;
    }

    .chl-cd-studio .cd-filter-bar {
      background: var(--surface); border: 1px solid var(--border); border-radius: 16px;
      padding: 13px 16px; margin-bottom: 20px; display: flex; flex-wrap: wrap;
      gap: 10px 14px; align-items: center; justify-content: space-between; box-shadow: var(--shadow-sm);
    }
    .chl-cd-studio .cd-filter-group { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    .chl-cd-studio .cd-filter-label {
      font-size: 11px; font-weight: 700; color: var(--ink-muted);
      text-transform: uppercase; letter-spacing: 0.06em; margin-right: 4px;
    }
    .chl-cd-studio .cd-chip {
      border: 1px solid var(--border); background: var(--bg); color: var(--ink-soft);
      padding: 5px 11px; border-radius: 999px; font-size: 12px; font-weight: 600;
      cursor: pointer; transition: all 0.16s ease; font-family: inherit;
    }
    .chl-cd-studio .cd-chip:hover { border-color: var(--terracotta); color: var(--ink); }
    .chl-cd-studio .cd-chip.active { background: var(--terracotta); border-color: var(--terracotta); color: #FFFDFB; }
    .chl-cd-studio .cd-search-box {
      padding: 8px 14px; border-radius: 999px; border: 1px solid var(--border-strong);
      background: var(--bg); color: var(--ink); font-size: 12.5px; min-width: 230px;
      font-family: inherit; outline: none;
    }
    .chl-cd-studio .cd-search-box:focus { border-color: var(--terracotta); background: #FFFFFF; }

    .chl-cd-studio .cd-view-section { display: none; }
    .chl-cd-studio .cd-view-section.active { display: block; }

    .chl-cd-studio .cd-concept-grid {
      display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px;
    }
    .chl-cd-studio .cd-concept-card {
      background: var(--surface); border: 1px solid var(--border); border-radius: 22px;
      overflow: hidden; box-shadow: var(--shadow-sm); display: grid;
      grid-template-columns: 250px 1fr; transition: transform 0.2s ease, box-shadow 0.2s ease;
    }
    .chl-cd-studio .cd-concept-card:hover { transform: translateY(-2px); box-shadow: var(--shadow-md); }
    .chl-cd-studio .cd-card-media {
      position: relative; background: var(--surface-soft); cursor: zoom-in;
      overflow: hidden; display: flex; flex-direction: column; min-height: 320px;
      align-items: center; justify-content: center;
    }
    .chl-cd-studio .cd-card-media img,
    .chl-cd-studio .cd-card-media video {
      width: 100%; height: 100%; min-height: 320px; object-fit: contain;
      display: block; transition: transform 0.35s ease; background: #EFE7DC;
    }
    .chl-cd-studio .cd-card-media:hover img { transform: scale(1.03); }
    .chl-cd-studio .cd-card-media.has-video { cursor: default; }
    .chl-cd-studio .cd-media-empty {
      padding: 20px; text-align: center; font-size: 12px; color: var(--ink-muted);
    }
    .chl-cd-studio .cd-media-badges {
      position: absolute; top: 10px; left: 10px; right: 10px;
      display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start;
      gap: 6px; pointer-events: none;
    }
    .chl-cd-studio .cd-id-badge {
      background: rgba(44, 30, 23, 0.88); color: #FAF6F1;
      font-weight: 700; font-size: 11.5px; padding: 4px 10px;
      border-radius: 999px; letter-spacing: 0.04em;
    }
    .chl-cd-studio .cd-stage-badge {
      background: rgba(255, 253, 251, 0.94); color: var(--ink);
      font-weight: 600; font-size: 10.5px; padding: 4px 9px;
      border-radius: 999px; border: 1px solid rgba(44, 30, 23, 0.12);
    }
    .chl-cd-studio .cd-taste-badge {
      background: #FFF4D6; color: #7C5310; border: 1px solid #E8C77B;
      font-weight: 700; font-size: 10.5px; padding: 3px 8px; border-radius: 999px;
    }
    .chl-cd-studio .cd-media-prov {
      position: absolute; bottom: 10px; left: 10px;
      background: rgba(255, 253, 251, 0.92); color: var(--ink-soft);
      font-size: 10px; font-weight: 700; padding: 3px 8px; border-radius: 999px;
      border: 1px solid var(--border); max-width: calc(100% - 95px);
      overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
    }
    .chl-cd-studio .cd-media-prov.is-ai {
      background: var(--sage-soft); color: #2E4B39; border-color: #C7D9CC;
    }
    .chl-cd-studio .cd-zoom-hint {
      position: absolute; bottom: 10px; right: 10px;
      background: rgba(44, 30, 23, 0.8); color: #FAF6F1;
      font-size: 10.5px; font-weight: 600; padding: 4px 9px;
      border-radius: 999px; opacity: 0; transition: opacity 0.2s ease;
    }
    .chl-cd-studio .cd-card-media:hover .cd-zoom-hint { opacity: 1; }

    .chl-cd-studio .cd-card-body {
      padding: 16px 18px; display: flex; flex-direction: column; gap: 10px; min-width: 0;
    }
    .chl-cd-studio .cd-card-top-meta { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    .chl-cd-studio .cd-color-tag {
      display: inline-flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 600;
      padding: 3px 9px; border-radius: 999px; background: var(--surface-soft);
      color: var(--ink); border: 1px solid var(--border);
    }
    .chl-cd-studio .cd-color-dot-mini {
      width: 9px; height: 9px; border-radius: 50%; border: 1px solid rgba(44, 30, 23, 0.25);
    }
    .chl-cd-studio .cd-pain-tag {
      font-size: 11px; font-weight: 600; color: var(--terracotta-dark);
      background: rgba(140, 106, 93, 0.11); padding: 3px 9px; border-radius: 999px;
    }
    .chl-cd-studio .cd-card-title {
      margin: 0; font-size: 18.5px; font-weight: 700; line-height: 1.25; color: var(--ink);
    }
    .chl-cd-studio .cd-card-sub { margin: -4px 0 0; font-size: 12px; color: var(--ink-muted); }
    .chl-cd-studio .cd-hook-box {
      background: #FCF8F3; border-left: 3.5px solid var(--terracotta);
      border-radius: 0 10px 10px 0; padding: 9px 12px; font-size: 12.5px; color: var(--ink);
    }
    .chl-cd-studio .cd-hook-box strong {
      display: block; font-size: 10px; text-transform: uppercase;
      letter-spacing: 0.06em; color: var(--terracotta); margin-bottom: 2px;
    }
    .chl-cd-studio .cd-ahmc-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; }
    .chl-cd-studio .cd-ahmc-cell {
      background: var(--bg); border: 1px solid var(--border); border-radius: 10px;
      padding: 7px 9px; font-size: 11.5px; line-height: 1.42; color: var(--ink-soft);
    }
    .chl-cd-studio .cd-ahmc-cell b {
      display: block; font-size: 9.8px; text-transform: uppercase;
      letter-spacing: 0.06em; color: var(--ink); margin-bottom: 2px;
    }
    .chl-cd-studio details.cd-script-toggle {
      border: 1px solid var(--border); border-radius: 10px;
      background: #FFFDFB; padding: 8px 11px; font-size: 12px;
    }
    .chl-cd-studio details.cd-script-toggle summary {
      cursor: pointer; font-weight: 600; color: var(--ink); list-style: none;
      display: flex; justify-content: space-between; align-items: center;
    }
    .chl-cd-studio details.cd-script-toggle summary::-webkit-details-marker { display: none; }
    .chl-cd-studio details.cd-script-toggle summary::after { content: "▾"; font-size: 12px; color: var(--ink-muted); }
    .chl-cd-studio details.cd-script-toggle[open] summary::after { content: "▴"; }
    .chl-cd-studio .cd-script-content {
      margin-top: 8px; padding-top: 8px; border-top: 1px dashed var(--border);
      color: var(--ink-soft); display: flex; flex-direction: column; gap: 6px; font-size: 12px;
    }
    .chl-cd-studio .cd-card-actions {
      margin-top: auto; padding-top: 10px; border-top: 1px solid var(--border);
      display: flex; flex-wrap: wrap; gap: 6px; align-items: center; justify-content: space-between;
    }
    .chl-cd-studio .cd-copy-mini-group { display: flex; flex-wrap: wrap; gap: 5px; }

    /* Prompt Studio View */
    .chl-cd-studio .cd-studio-layout {
      display: grid; grid-template-columns: 310px 1fr; gap: 20px; align-items: start;
    }
    .chl-cd-studio .cd-studio-sidebar {
      background: var(--surface); border: 1px solid var(--border); border-radius: 20px;
      padding: 12px; position: sticky; top: 78px; max-height: calc(100vh - 104px);
      overflow-y: auto; box-shadow: var(--shadow-sm);
    }
    .chl-cd-studio .cd-studio-item {
      width: 100%; border: 1px solid transparent; background: transparent;
      border-radius: 14px; padding: 9px; display: flex; align-items: center; gap: 10px;
      text-align: left; cursor: pointer; transition: all 0.16s ease;
      font-family: inherit; margin-bottom: 5px; color: var(--ink);
    }
    .chl-cd-studio .cd-studio-item:hover { background: var(--bg); }
    .chl-cd-studio .cd-studio-item.active { background: var(--surface-soft); border-color: var(--terracotta); }
    .chl-cd-studio .cd-studio-thumb {
      width: 46px; height: 58px; border-radius: 8px; object-fit: cover;
      flex-shrink: 0; border: 1px solid var(--border); background: var(--surface-soft);
      display: grid; place-items: center; font-size: 10px; color: var(--ink-muted);
    }
    .chl-cd-studio .cd-studio-item-id {
      font-size: 10.5px; font-weight: 700; color: var(--terracotta); text-transform: uppercase;
    }
    .chl-cd-studio .cd-studio-item-name { font-size: 12.5px; font-weight: 600; color: var(--ink); line-height: 1.25; }
    .chl-cd-studio .cd-studio-item-color { font-size: 10.5px; color: var(--ink-muted); }

    .chl-cd-studio .cd-studio-main {
      background: var(--surface); border: 1px solid var(--border); border-radius: 22px;
      padding: 22px; box-shadow: var(--shadow-sm); min-width: 0;
    }
    .chl-cd-studio .cd-studio-header {
      display: grid; grid-template-columns: 220px 1fr; gap: 20px;
      padding-bottom: 18px; border-bottom: 1px solid var(--border);
      margin-bottom: 16px; align-items: start;
    }
    .chl-cd-studio .cd-studio-preview {
      width: 100%; min-height: 220px; max-height: 290px; object-fit: cover;
      border-radius: 14px; border: 1px solid var(--border); cursor: zoom-in;
      display: block; background: var(--surface-soft);
    }
    .chl-cd-studio .cd-prompt-tabs { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
    .chl-cd-studio .cd-ptab {
      border: 1px solid var(--border); background: var(--bg); color: var(--ink-soft);
      padding: 8px 13px; border-radius: 10px; font-size: 12px; font-weight: 600;
      cursor: pointer; font-family: inherit;
    }
    .chl-cd-studio .cd-ptab.active { background: var(--ink); color: #FAF6F1; border-color: var(--ink); }
    .chl-cd-studio .cd-code-shell {
      background: #1F1916; color: #F4EDE6; border-radius: 16px;
      overflow: hidden; border: 1px solid #3A2E28;
    }
    .chl-cd-studio .cd-code-bar {
      background: #2A211D; padding: 10px 16px; display: flex;
      justify-content: space-between; align-items: center;
      border-bottom: 1px solid #3A2E28; gap: 10px; flex-wrap: wrap;
    }
    .chl-cd-studio .cd-code-label { font-size: 12px; font-weight: 600; color: #DECBB8; }
    .chl-cd-studio .cd-code-pre {
      margin: 0; padding: 18px; font-size: 12.5px; line-height: 1.65;
      white-space: pre-wrap; word-break: break-word; max-height: 520px; overflow-y: auto;
      background: #1F1916; color: #F4EDE6; border: 0;
    }
    .chl-cd-studio .json-key { color: #E8B898; }
    .chl-cd-studio .json-str { color: #C4DFC9; }
    .chl-cd-studio .json-num { color: #F5CE7E; }

    /* Multi-clip 15s-60s Continuity Planner */
    .chl-cd-studio .cd-seg-wrap {
      margin-top: 14px; display: grid; gap: 12px;
    }
    .chl-cd-studio .cd-seg-bar {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
      gap: 10px; padding: 12px 14px; border-radius: 14px;
      background: var(--surface-soft); border: 1px solid var(--border);
    }
    .chl-cd-studio .cd-seg-pills { display: flex; flex-wrap: wrap; gap: 6px; }
    .chl-cd-studio .cd-seg-btn {
      border: 1px solid var(--border-strong); background: var(--surface); color: var(--ink-soft);
      padding: 6px 11px; border-radius: 999px; font-size: 12px; font-weight: 700;
      cursor: pointer; font-family: inherit;
    }
    .chl-cd-studio .cd-seg-btn.active {
      background: var(--ink); color: #FAF6F1; border-color: var(--ink);
    }
    .chl-cd-studio .cd-seg-meta { font-size: 12px; color: var(--ink-soft); }
    .chl-cd-studio .cd-seg-bible {
      padding: 12px 14px; border-radius: 14px;
      background: #FFF9F2; border: 1px solid #E5D4C2; font-size: 12px; color: var(--ink-soft);
      display: grid; gap: 5px;
    }
    .chl-cd-studio .cd-seg-bible strong { color: var(--ink); font-size: 12.5px; }
    .chl-cd-studio .cd-seg-list { display: grid; gap: 10px; }
    .chl-cd-studio .cd-seg-card {
      border: 1px solid var(--border); border-radius: 14px; background: var(--bg);
      padding: 12px 14px; display: grid; gap: 8px;
    }
    .chl-cd-studio .cd-seg-head {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px;
    }
    .chl-cd-studio .cd-seg-title { font-size: 13px; font-weight: 700; color: var(--ink); }
    .chl-cd-studio .cd-seg-anchors {
      display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; font-size: 11.5px;
    }
    .chl-cd-studio .cd-seg-anchor-box {
      padding: 8px 10px; border-radius: 10px; background: var(--surface); border: 1px solid var(--border);
      color: var(--ink-soft); line-height: 1.4;
    }
    .chl-cd-studio .cd-seg-anchor-box b { display: block; color: var(--terracotta-dark); font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 2px; }
    .chl-cd-studio .cd-seg-prompt {
      margin: 0; padding: 10px 12px; border-radius: 10px; background: #1F1916; color: #F4EDE6;
      font-size: 11.5px; line-height: 1.5; white-space: pre-wrap; word-break: break-word;
    }
    @media (max-width: 720px) {
      .chl-cd-studio .cd-seg-anchors { grid-template-columns: 1fr; }
    }

    /* Ref & Rules View */
    .chl-cd-studio .cd-ref-grid {
      display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px;
    }
    .chl-cd-studio .cd-panel {
      background: var(--surface); border: 1px solid var(--border); border-radius: 20px;
      padding: 20px; box-shadow: var(--shadow-sm);
    }
    .chl-cd-studio .cd-panel h2 { margin: 0 0 8px; font-size: 20px; color: var(--ink); }
    .chl-cd-studio .cd-panel p.cd-lead { margin: 0 0 14px; font-size: 13px; color: var(--ink-muted); }
    .chl-cd-studio .cd-s0-gallery {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px;
    }
    .chl-cd-studio .cd-s0-tile {
      border: 1px solid var(--border); border-radius: 12px; overflow: hidden;
      background: var(--bg); cursor: zoom-in; display: flex; flex-direction: column;
    }
    .chl-cd-studio .cd-s0-tile img {
      width: 100%; height: 150px; object-fit: cover; display: block;
    }
    .chl-cd-studio .cd-s0-cap {
      padding: 8px 10px; font-size: 11px; color: var(--ink-soft);
      border-top: 1px solid var(--border);
    }
    .chl-cd-studio .cd-s0-cap strong { display: block; color: var(--ink); }
    .chl-cd-studio .cd-rules-table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .chl-cd-studio .cd-rules-table th, .chl-cd-studio .cd-rules-table td {
      text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--border); vertical-align: top;
    }
    .chl-cd-studio .cd-rules-table th {
      font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em;
      color: var(--ink-muted); background: var(--bg);
    }
    .chl-cd-studio .cd-bad-txt { color: #A63A32; text-decoration: line-through; font-weight: 500; }
    .chl-cd-studio .cd-good-txt { color: #2F5D43; font-weight: 600; }

    /* Lightbox */
    .chl-cd-studio .cd-lightbox {
      position: fixed; inset: 0; z-index: 200;
      background: rgba(24, 17, 13, 0.88); backdrop-filter: blur(8px);
      display: none; align-items: center; justify-content: center; padding: 24px;
    }
    .chl-cd-studio .cd-lightbox.open { display: flex; }
    .chl-cd-studio .cd-lightbox-inner {
      max-width: 960px; width: 100%; display: flex; flex-direction: column;
      align-items: center; gap: 12px;
    }
    .chl-cd-studio .cd-lightbox img,
    .chl-cd-studio .cd-lightbox video {
      max-height: 80vh; max-width: 100%; border-radius: 16px;
      box-shadow: var(--shadow-lg); background: #1A1412;
    }
    .chl-cd-studio .cd-lightbox-bar {
      display: flex; align-items: center; justify-content: space-between;
      width: 100%; color: #FAF6F1; font-size: 13.5px; gap: 12px; flex-wrap: wrap;
    }
    .chl-cd-studio .cd-lightbox-close {
      background: rgba(255, 255, 255, 0.14); color: #FFFFFF;
      border: 1px solid rgba(255, 255, 255, 0.25); border-radius: 999px;
      padding: 6px 14px; cursor: pointer; font-family: inherit; font-weight: 600;
    }
    .chl-cd-studio .cd-toast {
      position: fixed; bottom: 24px; right: 24px; z-index: 220;
      background: var(--ink); color: #FAF6F1; padding: 11px 18px;
      border-radius: 12px; font-size: 13px; font-weight: 600;
      box-shadow: var(--shadow-lg); opacity: 0; transform: translateY(12px);
      pointer-events: none; transition: all 0.22s ease;
    }
    .chl-cd-studio .cd-toast.show { opacity: 1; transform: translateY(0); }

    @media (max-width: 1180px) {
      .chl-cd-studio .cd-concept-grid { grid-template-columns: 1fr; }
      .chl-cd-studio .cd-hero { grid-template-columns: 1fr; }
      .chl-cd-studio .cd-studio-layout { grid-template-columns: 1fr; }
      .chl-cd-studio .cd-studio-sidebar {
        position: static; max-height: none; display: flex; flex-direction: row;
        overflow-x: auto; gap: 8px; padding: 10px; -webkit-overflow-scrolling: touch;
      }
      .chl-cd-studio .cd-studio-item {
        width: auto; min-width: 210px; flex: 0 0 auto; margin-bottom: 0;
      }
      .chl-cd-studio .cd-ref-grid { grid-template-columns: 1fr; }
    }
    @media (max-width: 767px) {
      .chl-cd-studio,
      .chl-cd-studio * { box-sizing: border-box; }
      .chl-cd-studio { width: 100%; max-width: 100%; overflow-x: clip; }
      .chl-cd-studio .cd-topbar-inner { padding: 10px 12px; gap: 8px; flex-wrap: wrap; max-width: 100%; }
      .chl-cd-studio .cd-nav-tabs { width: 100%; max-width: 100%; overflow-x: auto; flex-wrap: nowrap; -webkit-overflow-scrolling: touch; }
      .chl-cd-studio .cd-nav-tab { white-space: nowrap; flex-shrink: 0; min-height: 38px; }
      .chl-cd-studio .cd-top-actions { width: 100%; flex-wrap: wrap; }
      .chl-cd-studio .cd-container { padding: 14px 10px 32px; max-width: 100%; }
      .chl-cd-studio .cd-hero { padding: 14px; border-radius: 16px; grid-template-columns: minmax(0, 1fr); max-width: 100%; }
      .chl-cd-studio .cd-hero > *, .chl-cd-studio .cd-concept-card > * { min-width: 0; max-width: 100%; }
      .chl-cd-studio .cd-hero h1 { font-size: 20px; word-break: break-word; }
      .chl-cd-studio .cd-search-box { min-width: 0; width: 100%; }
      .chl-cd-studio .cd-concept-grid { grid-template-columns: minmax(0, 1fr); }
      .chl-cd-studio .cd-concept-card { grid-template-columns: minmax(0, 1fr); max-width: 100%; }
      .chl-cd-studio .cd-card-media img { min-height: 220px; max-height: 340px; }
      .chl-cd-studio .cd-studio-header { grid-template-columns: minmax(0, 1fr); }
      .chl-cd-studio .cd-studio-main { padding: 12px; }
      .chl-cd-studio .cd-ahmc-grid { grid-template-columns: minmax(0, 1fr); }
      .chl-cd-studio .cd-swatch-row { grid-template-columns: minmax(0, 1fr); }
      .chl-cd-studio .cd-btn { min-height: 38px; }
      .chl-cd-studio .cd-filter-bar { padding: 10px 12px; max-width: 100%; }
      .chl-cd-studio .cd-filter-group { overflow-x: auto; flex-wrap: nowrap; width: 100%; padding-bottom: 2px; }
      .chl-cd-studio .cd-chip { white-space: nowrap; flex-shrink: 0; }
    }
  `;

  /* ============================================================================
     SOCIAL PLAN STUDIO CSS (Exact Warm Cream + Deep Plum 3-Col Editorial Shell)
     ============================================================================ */
  const SOCIAL_PLAN_STUDIO_CSS = `
    .chl-sp-studio {
      --bg: #FAF5EF;
      --bg-warm: #F3EAE0;
      --card: #FFFFFF;
      --rail: #3E1E36;
      --ink: #221A1E;
      --ink-soft: #5C4F56;
      --muted: #8B7D84;
      --line: #E9DFD5;
      --line-strong: #D9CABE;
      --accent: #6C3D72;
      --accent-soft: #F2E8F4;
      --burgundy: #8C1D2C;
      --terracotta: #8C6A5D;
      --emerald: #1F7A5A;
      --emerald-soft: #E6F4EE;
      --amber: #B4690E;
      --amber-soft: #FEF3E2;
      --rose: #B4233B;
      --rose-soft: #FDECEF;
      --shadow-sm: 0 4px 16px rgba(45, 28, 36, 0.05);
      --shadow-md: 0 12px 32px rgba(45, 28, 36, 0.08);
      background: var(--bg);
      color: var(--ink);
      font-family: 'Be Vietnam Pro', 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif;
      font-size: 13.5px;
      line-height: 1.5;
      border-radius: 20px;
      position: relative;
      overflow-x: clip;
    }
    .chl-sp-studio *, .chl-sp-studio *::before, .chl-sp-studio *::after { box-sizing: border-box; }
    .chl-sp-studio h1,
    .chl-sp-studio h2,
    .chl-sp-studio h3,
    .chl-sp-studio .sp-serif {
      font-family: 'Playfair Display', 'Be Vietnam Pro', 'Times New Roman', serif;
      letter-spacing: -0.015em;
    }
    .chl-sp-studio pre,
    .chl-sp-studio code,
    .chl-sp-studio .sp-mono {
      font-family: 'JetBrains Mono', 'Cascadia Code', Consolas, monospace;
    }
    .chl-sp-studio .sp-app-frame {
      display: grid;
      grid-template-columns: 70px minmax(0, 1fr) 268px;
      gap: 16px;
      max-width: 1560px;
      margin: 0 auto;
      padding: 16px;
      min-height: 680px;
    }
    .chl-sp-studio .sp-left-rail {
      position: sticky;
      top: 16px;
      height: fit-content;
      min-height: 540px;
      background: linear-gradient(180deg, #3F1D38 0%, #2D1428 100%);
      border-radius: 22px;
      padding: 14px 10px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      box-shadow: var(--shadow-md);
      z-index: 20;
    }
    .chl-sp-studio .sp-rail-top,
    .chl-sp-studio .sp-rail-bottom {
      display: flex; flex-direction: column; align-items: center; gap: 10px;
    }
    .chl-sp-studio .sp-brand-logo {
      width: 44px; height: 44px; border-radius: 999px;
      background: #FFF; color: #3F1D38;
      display: flex; align-items: center; justify-content: center;
      font-family: 'Playfair Display', 'Be Vietnam Pro', serif;
      font-weight: 700; font-size: 16px; letter-spacing: -0.04em;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.22);
      cursor: pointer; border: 2px solid #EAD7D1;
    }
    .chl-sp-studio .sp-rail-btn {
      width: 44px; height: 44px; border-radius: 999px; border: none;
      background: transparent; color: rgba(255, 255, 255, 0.78);
      display: flex; align-items: center; justify-content: center;
      cursor: pointer; font-size: 17px; position: relative; transition: all 0.18s;
    }
    .chl-sp-studio .sp-rail-btn:hover { background: rgba(255, 255, 255, 0.14); color: #FFF; }
    .chl-sp-studio .sp-rail-btn.active {
      background: #FFF; color: #3F1D38; box-shadow: 0 6px 16px rgba(0, 0, 0, 0.25);
    }
    .chl-sp-studio .sp-rail-badge {
      position: absolute; top: 2px; right: 2px;
      background: #D97706; color: #FFF; font-size: 8.5px; font-weight: 800;
      padding: 1px 4px; border-radius: 999px; line-height: 1.2;
      border: 1.5px solid #3F1D38;
    }
    .chl-sp-studio .sp-rail-btn[data-tip]:hover::after {
      content: attr(data-tip);
      position: absolute; left: 54px; top: 50%; transform: translateY(-50%);
      background: #221A1E; color: #FFF; font-size: 11.5px; font-weight: 600;
      padding: 6px 11px; border-radius: 8px; white-space: nowrap; z-index: 99;
      box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28); pointer-events: none;
    }
    .chl-sp-studio .sp-avatar-pill {
      width: 38px; height: 38px; border-radius: 999px;
      background: #EAD7D1; color: #3F1D38; font-weight: 800; font-size: 11.5px;
      display: flex; align-items: center; justify-content: center;
    }

    .chl-sp-studio .sp-main-col { min-width: 0; display: flex; flex-direction: column; gap: 16px; }
    .chl-sp-studio .sp-view-panel { display: none; }
    .chl-sp-studio .sp-view-panel.active { display: block; }

    .chl-sp-studio .sp-hero-banner {
      position: relative; border-radius: 24px;
      background: linear-gradient(135deg, #F3E9DF 0%, #EDE0D4 55%, #F6EFE8 100%);
      border: 1px solid var(--line); padding: 22px 24px; overflow: hidden;
      display: grid; grid-template-columns: minmax(0, 1fr) 220px; gap: 18px;
      box-shadow: var(--shadow-sm);
    }
    .chl-sp-studio .sp-hero-canvas {
      position: absolute; inset: 0; width: 100%; height: 100%;
      z-index: 0; pointer-events: none; opacity: 0.78;
    }
    .chl-sp-studio .sp-hero-left,
    .chl-sp-studio .sp-hero-stats { position: relative; z-index: 2; }
    .chl-sp-studio .sp-hero-eyebrow {
      font-size: 10.5px; font-weight: 700; letter-spacing: 0.1em;
      text-transform: uppercase; color: var(--terracotta); margin-bottom: 6px;
    }
    .chl-sp-studio .sp-hero-title {
      margin: 0 0 10px; font-size: clamp(24px, 3vw, 34px);
      font-weight: 600; color: #2F1B30; line-height: 1.15;
    }
    .chl-sp-studio .sp-hero-cta-row { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
    .chl-sp-studio .sp-btn-pill {
      appearance: none; background: #FFF; color: var(--ink);
      border: 1.5px solid #221A1E; border-radius: 999px; padding: 7px 15px;
      font-family: inherit; font-size: 12px; font-weight: 700; cursor: pointer;
      transition: all 0.16s; box-shadow: 0 3px 0 #221A1E;
    }
    .chl-sp-studio .sp-btn-pill:hover { transform: translateY(-1px); background: #2F1B30; color: #FFF; }
    .chl-sp-studio .sp-btn-pill.plum {
      background: #3F1D38; color: #FFF; border-color: #3F1D38; box-shadow: 0 3px 0 #1F0D1B;
    }
    .chl-sp-studio .sp-btn-pill.plum:hover { background: #5A2B50; }
    .chl-sp-studio .sp-hero-steps {
      display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px;
      padding-top: 10px; border-top: 1px solid rgba(108, 61, 114, 0.16);
    }
    .chl-sp-studio .sp-h-step .num { font-size: 10.5px; font-weight: 700; color: var(--terracotta); margin-bottom: 2px; }
    .chl-sp-studio .sp-h-step p { margin: 0; font-size: 11.8px; color: var(--ink-soft); line-height: 1.42; }

    .chl-sp-studio .sp-hero-stats {
      background: rgba(255, 255, 255, 0.86); backdrop-filter: blur(10px);
      border: 1px solid rgba(255, 255, 255, 0.95); border-radius: 18px;
      padding: 14px 15px; display: grid; grid-template-columns: 1fr 1fr;
      gap: 10px 12px; align-content: space-between;
    }
    .chl-sp-studio .sp-h-stat .v {
      font-family: 'Playfair Display', 'Be Vietnam Pro', serif;
      font-size: 22px; font-weight: 700; color: #2F1B30; line-height: 1.05;
    }
    .chl-sp-studio .sp-h-stat .l { font-size: 10.5px; color: var(--muted); margin-top: 2px; font-weight: 600; }
    .chl-sp-studio .sp-h-stat.full { grid-column: 1 / -1; padding-top: 8px; border-top: 1px solid var(--line); }

    .chl-sp-studio .sp-pillar-bar { height: 6px; border-radius: 999px; background: #F1E8DF; overflow: hidden; }
    .chl-sp-studio .sp-pillar-fill { height: 100%; border-radius: 999px; background: var(--emerald); transition: width 0.25s; }

    .chl-sp-studio .sp-sched-head {
      display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end;
      gap: 12px; margin: 4px 0 10px;
    }
    .chl-sp-studio .sp-kicker {
      font-size: 10.5px; font-weight: 700; letter-spacing: 0.08em;
      text-transform: uppercase; color: var(--muted);
    }
    .chl-sp-studio .sp-sched-head h2 { margin: 2px 0 0; font-size: 24px; font-weight: 600; color: #2F1B30; line-height: 1.15; }

    .chl-sp-studio .sp-filter-toolbar {
      display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px;
      align-items: center; justify-content: space-between;
    }
    .chl-sp-studio .sp-chip-bar { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    .chl-sp-studio .sp-chip {
      appearance: none; border: 1px solid var(--line-strong); background: #FFF;
      color: var(--ink-soft); font-family: inherit; font-size: 11.5px; font-weight: 600;
      padding: 5px 11px; border-radius: 999px; cursor: pointer; transition: all 0.15s;
    }
    .chl-sp-studio .sp-chip:hover { border-color: var(--accent); color: var(--accent); }
    .chl-sp-studio .sp-chip.active { background: #3F1D38; border-color: #3F1D38; color: #FFF; }
    .chl-sp-studio .sp-mini-select,
    .chl-sp-studio .sp-search-input {
      padding: 6px 11px; border-radius: 999px; border: 1px solid var(--line-strong);
      background: #FFF; color: var(--ink); font-family: inherit; font-size: 11.8px; font-weight: 600; outline: none;
    }

    .chl-sp-studio .sp-cal-feed-split {
      display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(270px, 0.85fr); gap: 16px; align-items: start;
    }
    .chl-sp-studio .sp-card {
      background: var(--card); border: 1px solid var(--line); border-radius: 20px;
      padding: 16px; box-shadow: var(--shadow-sm);
    }
    .chl-sp-studio .sp-box-kicker {
      font-size: 10.5px; font-weight: 700; letter-spacing: 0.08em;
      text-transform: uppercase; color: var(--muted);
      margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap;
    }
    .chl-sp-studio table.sp-tbl { width: 100%; border-collapse: collapse; font-size: 12.2px; }
    .chl-sp-studio table.sp-tbl th {
      background: #F5EDE5; color: #3F1D38; font-size: 10.5px; text-transform: uppercase;
      letter-spacing: 0.05em; padding: 10px; text-align: left; border-bottom: 1px solid var(--line);
    }
    .chl-sp-studio table.sp-tbl td {
      padding: 10px; border-bottom: 1px solid #F2EAE2; vertical-align: top; color: var(--ink);
    }
    .chl-sp-studio table.sp-tbl tr:hover td { background: #FCF8F4; }
    .chl-sp-studio .sp-pill-tag {
      display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 999px;
      font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em;
      background: var(--accent-soft); color: var(--accent);
    }
    .chl-sp-studio .sp-pill-tag.is-green { background: var(--emerald-soft); color: var(--emerald); }
    .chl-sp-studio .sp-pill-tag.is-amber { background: var(--amber-soft); color: var(--amber); }
    .chl-sp-studio .sp-status-sel {
      padding: 5px 8px; border-radius: 8px; border: 1px solid var(--line-strong);
      background: #FFF; color: var(--ink); font-family: inherit; font-size: 11.5px; font-weight: 700; cursor: pointer;
    }

    /* IG Feed Grid Preview */
    .chl-sp-studio .sp-ig-profile { border: 1px solid var(--line); border-radius: 16px; overflow: hidden; background: #FFF; }
    .chl-sp-studio .sp-ig-header { padding: 12px 14px 10px; border-bottom: 1px solid var(--line); }
    .chl-sp-studio .sp-ig-top-row { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; }
    .chl-sp-studio .sp-ig-avatar {
      width: 42px; height: 42px; border-radius: 999px;
      background: linear-gradient(135deg, #3F1D38, #8C6A5D); color: #FFF;
      font-family: 'Playfair Display', 'Be Vietnam Pro', serif; font-weight: 700; font-size: 15px;
      display: flex; align-items: center; justify-content: center; flex-shrink: 0; border: 2px solid #EAD7D1;
    }
    .chl-sp-studio .sp-ig-stats { display: flex; gap: 12px; font-size: 11px; color: var(--ink-soft); }
    .chl-sp-studio .sp-ig-stats strong { display: block; font-size: 13px; color: var(--ink); }
    .chl-sp-studio .sp-ig-grid {
      display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 3px;
      max-height: 440px; overflow-y: auto; padding: 3px;
    }
    .chl-sp-studio .sp-ig-tile {
      position: relative; aspect-ratio: 4/5; overflow: hidden; background: #F3EAE0;
      display: flex; align-items: center; justify-content: center; cursor: pointer;
    }
    .chl-sp-studio .sp-ig-tile img,
    .chl-sp-studio .sp-ig-tile video { width: 100%; height: 100%; object-fit: cover; display: block; background: #1A1412; }
    .chl-sp-studio .sp-ig-tile-badge {
      position: absolute; right: 4px; top: 4px; background: #1F7A5A;
      color: #FFF; font-size: 9px; font-weight: 800; padding: 2px 5px; border-radius: 4px;
    }
    .chl-sp-studio .sp-ig-tile-badge.is-s0 { background: rgba(45, 28, 36, 0.72); }
    .chl-sp-studio .sp-asset-badge {
      display: inline-flex; align-items: center; gap: 5px; margin-top: 4px;
      padding: 2px 8px; border-radius: 999px; font-size: 10.5px; font-weight: 700;
      background: #E6F4EE; color: #1F7A5A; border: 1px solid #BFE3D3; text-decoration: none;
    }
    .chl-sp-studio .sp-asset-badge:hover { background: #D2ECDF; }
    .chl-sp-studio .sp-preview-modal {
      position: fixed; inset: 0; z-index: 210;
      background: rgba(24, 17, 13, 0.86); backdrop-filter: blur(8px);
      display: none; align-items: center; justify-content: center; padding: 20px;
    }
    .chl-sp-studio .sp-preview-modal.open { display: flex; }
    .chl-sp-studio .sp-preview-box {
      max-width: 560px; width: 100%; background: #FFFDFB; border-radius: 18px;
      padding: 16px; display: grid; gap: 10px; box-shadow: var(--shadow-md);
    }
    .chl-sp-studio .sp-preview-box img,
    .chl-sp-studio .sp-preview-box video {
      width: 100%; max-height: 62vh; object-fit: contain; border-radius: 12px; background: #1A1412;
    }
    .chl-sp-studio .sp-ig-tile-date {
      position: absolute; left: 4px; bottom: 4px; background: rgba(63, 29, 56, 0.9);
      color: #FFF; font-size: 9.5px; font-weight: 800; padding: 2px 6px; border-radius: 5px;
    }
    .chl-sp-studio .sp-ig-tile-ch {
      position: absolute; left: 4px; top: 4px; background: rgba(255, 255, 255, 0.92);
      color: #2F1B30; font-size: 9px; font-weight: 800; padding: 1px 5px; border-radius: 4px;
    }

    .chl-sp-studio .sp-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
    .chl-sp-studio .sp-item-box {
      padding: 12px 14px; border-radius: 14px; border: 1px solid var(--line);
      background: #FDFAF7; margin-bottom: 8px;
    }
    .chl-sp-studio .sp-item-box strong { color: #2F1B30; }

    /* Prompt Assets Dark #1F1916 Codebox */
    .chl-sp-studio .sp-prompt-split { display: grid; grid-template-columns: 270px minmax(0, 1fr); gap: 14px; align-items: start; }
    .chl-sp-studio .sp-prompt-list { display: grid; gap: 6px; max-height: 460px; overflow-y: auto; }
    .chl-sp-studio .sp-prompt-item {
      width: 100%; text-align: left; padding: 10px 12px; border-radius: 12px;
      border: 1px solid var(--line); background: #FFF; color: var(--ink);
      cursor: pointer; font-family: inherit;
    }
    .chl-sp-studio .sp-prompt-item.active { border-color: #3F1D38; background: var(--accent-soft); }
    .chl-sp-studio .sp-code-shell {
      background: #1F1916; color: #F4EDE6; border-radius: 16px;
      overflow: hidden; border: 1px solid #3A2E28;
    }
    .chl-sp-studio .sp-code-bar {
      background: #2A211D; padding: 10px 15px; display: flex;
      justify-content: space-between; align-items: center; border-bottom: 1px solid #3A2E28; gap: 8px;
    }
    .chl-sp-studio .sp-code-pre {
      margin: 0; padding: 16px; font-size: 12px; line-height: 1.6;
      white-space: pre-wrap; word-break: break-word; max-height: 440px; overflow-y: auto;
      background: #1F1916; color: #F4EDE6; border: 0;
    }
    .chl-sp-studio .json-key { color: #E8B898; }
    .chl-sp-studio .json-str { color: #C4DFC9; }
    .chl-sp-studio .json-num { color: #F5CE7E; }

    /* Right Persistent Rail */
    .chl-sp-studio .sp-right-rail {
      position: sticky; top: 16px; height: fit-content;
      display: flex; flex-direction: column; gap: 12px;
    }
    .chl-sp-studio .sp-side-card {
      background: #FFF; border: 1px solid var(--line); border-radius: 18px;
      padding: 14px 15px; box-shadow: var(--shadow-sm);
    }
    .chl-sp-studio .sp-side-kicker {
      font-size: 10.2px; font-weight: 800; letter-spacing: 0.08em;
      text-transform: uppercase; color: var(--muted); margin-bottom: 8px;
    }
    .chl-sp-studio .sp-pillar-row { margin-bottom: 8px; }
    .chl-sp-studio .sp-pillar-lbl {
      display: flex; justify-content: space-between; font-size: 11.5px;
      color: var(--ink-soft); margin-bottom: 3px; font-weight: 600;
    }
    .chl-sp-studio .sp-toast {
      position: fixed; right: 22px; bottom: 22px; z-index: 220;
      background: #3F1D38; color: #FFF; padding: 10px 16px; border-radius: 12px;
      font-size: 12.5px; font-weight: 600; box-shadow: 0 14px 36px rgba(0, 0, 0, 0.25);
      opacity: 0; transform: translateY(10px); pointer-events: none; transition: all 0.2s;
    }
    .chl-sp-studio .sp-toast.show { opacity: 1; transform: translateY(0); }

    @media (max-width: 1180px) {
      .chl-sp-studio .sp-app-frame { grid-template-columns: 64px minmax(0, 1fr); }
      .chl-sp-studio .sp-right-rail { display: none; }
      .chl-sp-studio .sp-cal-feed-split,
      .chl-sp-studio .sp-prompt-split { grid-template-columns: 1fr; }
    }
    @media (max-width: 760px) {
      .chl-sp-studio { width: 100%; max-width: 100%; overflow-x: clip; }
      .chl-sp-studio .sp-app-frame { grid-template-columns: 1fr; padding: 10px; max-width: 100%; }
      .chl-sp-studio .sp-left-rail {
        flex-direction: row; min-height: auto; position: static;
        justify-content: space-around; padding: 10px; overflow-x: auto;
      }
      .chl-sp-studio .sp-rail-top,
      .chl-sp-studio .sp-rail-bottom { flex-direction: row; gap: 6px; }
      .chl-sp-studio .sp-hero-banner,
      .chl-sp-studio .sp-hero-steps,
      .chl-sp-studio .sp-grid-2 { grid-template-columns: 1fr; }
    }
    .chl-sp-studio .sp-pub-pack { display: grid; gap: 14px; }
    .chl-sp-studio .sp-pub-head { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 10px; }
    .chl-sp-studio .sp-pub-title { margin: 0; font-size: 18px; color: var(--ink); }
    .chl-sp-studio .sp-pub-sub { margin: 4px 0 0; font-size: 12.5px; color: var(--ink-soft); }
    .chl-sp-studio .sp-pub-mcp-badge { padding: 6px 11px; border-radius: 999px; font-size: 11px; font-weight: 700; background: #EFE7F0; color: var(--plum); border: 1px solid #DECDE0; }
    .chl-sp-studio .sp-pub-card { display: grid; grid-template-columns: minmax(220px, 260px) minmax(0, 1fr); gap: 16px; background: var(--surface); border: 1px solid var(--border); border-radius: 16px; padding: 14px; }
    .chl-sp-studio .sp-pub-media { display: grid; gap: 8px; align-content: start; min-width: 0; }
    .chl-sp-studio .sp-pub-video, .chl-sp-studio .sp-pub-poster { width: 100%; border-radius: 12px; max-height: 290px; object-fit: cover; background: #1B1512; border: 1px solid var(--border); }
    .chl-sp-studio .sp-pub-poster-placeholder { padding: 36px 12px; border-radius: 12px; text-align: center; background: var(--surface-soft); border: 1px dashed var(--border-strong); font-size: 12px; color: var(--ink-soft); }
    .chl-sp-studio .sp-pub-media-title { font-weight: 700; font-size: 13px; color: var(--ink); }
    .chl-sp-studio .sp-pub-tags, .chl-sp-studio .sp-pub-media-links, .chl-sp-studio .sp-pub-tabs, .chl-sp-studio .sp-pub-cap-meta { display: flex; flex-wrap: wrap; gap: 6px; }
    .chl-sp-studio .sp-pub-tag { font-size: 11px; padding: 3px 8px; border-radius: 999px; background: var(--surface-soft); border: 1px solid var(--border); color: var(--ink-soft); font-weight: 600; }
    .chl-sp-studio .sp-pub-tag.is-mcp { background: #E9F3EC; border-color: #C4DEC9; color: #2D5C3F; }
    .chl-sp-studio .sp-pub-content { display: grid; gap: 10px; min-width: 0; align-content: start; }
    .chl-sp-studio .sp-pub-tab { border: 1px solid var(--border); background: var(--surface-soft); color: var(--ink); border-radius: 999px; padding: 7px 12px; font-size: 12px; font-weight: 600; cursor: pointer; min-height: 36px; }
    .chl-sp-studio .sp-pub-tab.is-active { background: var(--plum); color: #FFF8F2; border-color: var(--plum); }
    .chl-sp-studio .sp-pub-tab.is-empty { opacity: 0.45; cursor: not-allowed; }
    .chl-sp-studio .sp-pub-copybox { background: #FCF8F3; border: 1px solid var(--border); border-radius: 12px; padding: 12px; display: grid; gap: 8px; font-size: 13px; line-height: 1.5; color: var(--ink); }
    .chl-sp-studio .sp-pub-hook { padding-left: 10px; border-left: 3px solid var(--plum); font-weight: 600; }
    .chl-sp-studio .sp-pub-hashtags { font-size: 12px; color: var(--plum); font-weight: 600; }
    .chl-sp-studio .sp-pub-tip { font-size: 11.5px; color: var(--ink-soft); background: var(--surface-soft); padding: 7px 10px; border-radius: 10px; }
    @media (max-width: 820px) {
      .chl-sp-studio .sp-pub-card { grid-template-columns: 1fr; }
    }
  `;

  function ensureStudioStyles() {
    if (typeof document === "undefined") return;
    if (document.getElementById("chl-studio-shared-styles")) return;
    const style = document.createElement("style");
    style.id = "chl-studio-shared-styles";
    style.textContent = CONCEPT_STUDIO_CSS + "\n" + SOCIAL_PLAN_STUDIO_CSS;
    document.head.appendChild(style);
  }

  /* ============================================================================
     CONCEPT DETAIL STUDIO — SELF-CONTAINED NATIVE DOM RENDERER
     (Shared 1:1 between Live Web App DOM & Standalone Offline 1-File HTML)
     ============================================================================ */
  function mountConceptStudio(root, data, opts = {}) {
    if (!root) return;
    const DATA = data && typeof data === "object" ? data : { meta: {}, s0Refs: [], generatedAssets: [], complianceTable: [], concepts: [] };
    const META = DATA.meta || {};
    const customStoreKey = `chl_custom_concepts_${String(META.sku || "SKU").replace(/[^a-zA-Z0-9_-]/g, "_")}`;
    function loadCustomConcepts() {
      try {
        const raw = localStorage.getItem(customStoreKey);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
      } catch { return []; }
    }
    function saveCustomConcepts(list) {
      try { localStorage.setItem(customStoreKey, JSON.stringify(list)); } catch {}
    }
    const BASE_CONCEPTS = Array.isArray(DATA.concepts) ? DATA.concepts : [];
    const CUSTOM_CONCEPTS = loadCustomConcepts();
    const CONCEPTS = [...BASE_CONCEPTS, ...CUSTOM_CONCEPTS];
    const S0_REFS = Array.isArray(DATA.s0Refs) ? DATA.s0Refs : [];
    const AI_ASSETS = Array.isArray(DATA.generatedAssets) ? DATA.generatedAssets : [];
    const COMPLIANCE = Array.isArray(DATA.complianceTable) ? DATA.complianceTable : [];
    const isStandalone = Boolean(opts.standalone);

    const state = {
      activeTab: "board",
      stageFilter: "ALL",
      conceptFilter: "ALL",
      search: "",
      selectedConceptId: CONCEPTS[0]?.id || "",
      activePromptTab: "mega",
      videoDuration: 15,
      lightboxIndex: -1
    };

    function buildContinuityPlanForConcept(c, durInput) {
      const dur = [15, 30, 45, 60].includes(Number(durInput)) ? Number(durInput) : 15;
      const expectedClips = Math.ceil(dur / 15);
      const mega = c.megaPromptJson && typeof c.megaPromptJson === "object" ? c.megaPromptJson : {};
      const slots = Array.isArray(mega.reference_slots) && mega.reference_slots.length ? mega.reference_slots : [8, 9, 10, 11];
      const existing = Array.isArray(mega.video_segments) ? mega.video_segments : [];
      const ptIdentity = (mega.product_truth && mega.product_truth.identity) || `${META.sku || "SKU"} (khóa theo S0 thật)`;
      const bible = {
        product_lock: `${ptIdentity} · S0 slots [${slots.join(", ")}] · Khóa hình học S0 (đầu tròn rộng, 1 mặt lông, cán liền khối không tháo rời).`,
        lighting_lock: "Warm sunlit travertine bathroom · 4800K–5000K daylight nhất quán 100% giữa tất cả các clip.",
        wardrobe_lock: "Cùng 1 bàn tay / cùng áo linen kem xuyên suốt — không đổi trang phục hoặc tông màu da khi nối clip.",
        vo_lock: "Cùng 1 giọng VO nữ Việt tự nhiên (~3.2 từ/giây), nền room-tone liền mạch, J-cut 0.2s qua điểm nối."
      };
      if (existing.length === expectedClips) {
        return {
          target_duration_s: dur,
          clip_count: existing.length,
          estimated_omni_usd: Number((dur * 0.02).toFixed(2)),
          continuity_bible: bible,
          segments: existing
        };
      }
      const specsByDur = {
        15: [
          { role: "hook_demo_cta", label: "Clip 1 · Hook 0–3s + Demo S0 + CTA (0–15s)", t_start: 0, t_end: 15, summary: "0–3s Hook dừng lướt · 3–11s Demo bằng chứng thật S0 · 11–15s CTA 5 yếu tố" }
        ],
        30: [
          { role: "hook_setup", label: "Clip 1 · Hook 0–3s + Bối cảnh & Nỗi đau (0–15s)", t_start: 0, t_end: 15, summary: "0–3s Hook 3 giây đầu · 3–9s Bối cảnh nỗi đau · 9–15s Đưa sản phẩm S0 vào khung chuẩn bị demo" },
          { role: "proof_cta", label: "Clip 2 · Chứng minh S0 + Kết quả & CTA (15–30s)", t_start: 15, t_end: 30, summary: "15–17s Nối mượt từ Frame cuối Clip 1 · 17–24s Demo cận cảnh & chứng minh · 24–30s Kết quả + CTA chốt đơn" }
        ],
        45: [
          { role: "hook_setup", label: "Clip 1 · Hook 0–3s + Đặt vấn đề & Bối cảnh (0–15s)", t_start: 0, t_end: 15, summary: "0–3s Hook giữ chân · 3–10s Rào cản cũ · 10–15s Xuất hiện sản phẩm S0 ở khung trung 3/4" },
          { role: "meat_demo", label: "Clip 2 · Demo Cơ chế & Bằng chứng vật lý (15–30s)", t_start: 15, t_end: 30, summary: "15–17s Nối Frame cuối Clip 1 · 17–26s Thao tác demo cốt lõi (Meat) khóa Pass E · 26–30s Cận kết quả" },
          { role: "proof_cta", label: "Clip 3 · Kiểm chứng cuối + Bao bì S0 & CTA (30–45s)", t_start: 30, t_end: 45, summary: "30–32s Nối Frame cuối Clip 2 · 32–39s Bằng chứng tổng kết & Hộp gốc · 39–45s CTA 5 yếu tố" }
        ],
        60: [
          { role: "hook_story", label: "Clip 1 · Hook 0–3s + Câu chuyện & Nỗi đau (0–15s)", t_start: 0, t_end: 15, summary: "0–3s Hook trực diện · 3–11s Kể nỗi đau & rào cản cũ · 11–15s Đưa sản phẩm S0 vào tay" },
          { role: "demo_part1", label: "Clip 2 · Cơ chế & Demo cận cảnh phần 1 (15–30s)", t_start: 15, t_end: 30, summary: "15–17s Nối Frame cuối Clip 1 · 17–30s Thao tác kiểm chứng độ êm & hình học thật S0" },
          { role: "demo_part2", label: "Clip 3 · Demo sử dụng thực tế & Xóa rào cản (30–45s)", t_start: 30, t_end: 45, summary: "30–32s Nối Frame cuối Clip 2 · 32–45s Chứng minh cầm nắm/vệ sinh thực tế khóa ánh sáng 4800K" },
          { role: "recap_cta", label: "Clip 4 · Tổng kết + Hộp S0 & CTA chốt đơn (45–60s)", t_start: 45, t_end: 60, summary: "45–47s Nối Frame cuối Clip 3 · 47–53s Tổng kết lợi ích + Hộp S0 · 53–60s CTA 5 yếu tố chốt đơn" }
        ]
      };
      const specs = specsByDur[dur];
      const segments = specs.map((sp, idx) => {
        const isFirst = idx === 0;
        const isLast = idx === specs.length - 1;
        const startAnchor = isFirst
          ? "Frame 0 cold-start trực diện vào hành động/sản phẩm S0 (không fade đen, thấy trọn chiều dài sản phẩm)."
          : `KHÓA FRAME ĐẦU = đúng frame cuối Clip #${idx} (cùng khoảng cách máy, ánh sáng 4800K, vị trí tay nắm đuôi dây đay) để ghép nối vô hình.`;
        const endHandoff = isLast
          ? "Giữ khung hình tĩnh 1.5s cuối có sản phẩm S0 + khoảng trống sạch góc trái dưới cho thẻ giỏ hàng."
          : `Kết thúc tại t=${sp.t_end}s ở tư thế sản phẩm 3/4 rõ nét giữ ổn định 0.6s làm Anchor Frame cho Clip #${idx + 2}.`;
        const transition = isLast
          ? "Fade nhạc nhẹ + giữ khung chốt đơn CTA."
          : `Match-cut chuyển động từ End-Frame Clip #${idx + 1} → Start-Frame Clip #${idx + 2} + J-cut VO 0.2s.`;
        const spokenVi = isFirst ? (c.hook3s || "") : isLast ? (c.cta5 || "") : `${c.meatScript || c.subtitle || ""} (Clip ${idx + 1}/${specs.length})`;
        const promptText = [
          `[CLIP ${idx + 1}/${specs.length} · ${sp.t_start}–${sp.t_end}s (15s segment cho video ${dur}s) · 9:16]`,
          `CONTINUITY: ${bible.lighting_lock} | ${bible.wardrobe_lock}`,
          `PRODUCT S0 LOCK (slots [${slots.join(", ")}]): ${bible.product_lock}`,
          `START ANCHOR: ${startAnchor}`,
          `ACTION (${sp.role}): ${sp.summary}. Nội dung: ${spokenVi}`,
          `END HANDOFF: ${endHandoff}`,
          `NO BAKED TEXT · NO DOUBLE-SIDED BRISTLES · NO DETACHABLE SEAM.`
        ].join("\n");
        return {
          clip_index: idx + 1,
          total_clips: specs.length,
          t_start: sp.t_start,
          t_end: sp.t_end,
          duration_s: 15,
          role: sp.role,
          label: sp.label,
          start_frame_anchor: startAnchor,
          end_frame_handoff: endHandoff,
          transition_to_next: transition,
          recommended_model: "apimart:gemini-omni-1.2-flash",
          reference_slots: slots,
          spoken_vi: spokenVi,
          segment_prompt: promptText
        };
      });
      return {
        target_duration_s: dur,
        clip_count: segments.length,
        estimated_omni_usd: Number((dur * 0.02).toFixed(2)),
        continuity_bible: bible,
        segments
      };
    }

    const esc = (v) => String(v ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" })[ch]);
    const isSafeImg = (src) => typeof src === "string" && (src.startsWith("data:image/") || src.startsWith("/") || (isStandalone && /^https?:\/\//i.test(src)));

    function makeEl(tag, cls, text) {
      const node = document.createElement(tag);
      if (cls) node.className = cls;
      if (text !== undefined) node.textContent = String(text);
      return node;
    }

    function highlightJsonFrag(obj) {
      const raw = JSON.stringify(obj === undefined ? {} : obj, null, 2) || "{}";
      const frag = document.createDocumentFragment();
      const re = /(\s+)|("(?:\\.|[^"\\])*")|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b|([{}\[\]:,])|([^\s"{}\[\]:,]+)/g;
      let m;
      while ((m = re.exec(raw)) !== null) {
        const [full, ws, str, num, boolNull] = m;
        if (ws) {
          frag.appendChild(document.createTextNode(ws));
        } else if (str) {
          const isKey = /^\s*:/.test(raw.slice(re.lastIndex));
          frag.appendChild(makeEl("span", isKey ? "json-key" : "json-str", str));
        } else if (num) {
          frag.appendChild(makeEl("span", "json-num", num));
        } else if (boolNull) {
          frag.appendChild(makeEl("span", "json-num", boolNull));
        } else {
          frag.appendChild(document.createTextNode(full));
        }
      }
      return frag;
    }

    function dlFile(filename, content, mime) {
      const url = URL.createObjectURL(new Blob([content], { type: mime }));
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 900);
    }

    function buildImgNode(src, alt, cls, fallbackText) {
      if (isSafeImg(src)) {
        const img = document.createElement("img");
        if (cls) img.className = cls;
        img.src = src;
        img.alt = alt || "Preview";
        img.loading = "lazy";
        img.addEventListener("error", () => {
          const box = makeEl("div", "cd-media-empty", fallbackText || "Không tải được ảnh");
          img.replaceWith(box);
        });
        return img;
      }
      if (typeof src === "string" && /^https?:\/\//i.test(src)) {
        const box = makeEl("div", "cd-media-empty");
        box.appendChild(makeEl("div", "", "Creative AI (URL ngoài)"));
        const link = document.createElement("a");
        link.href = src;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Mở ảnh creative ↗";
        link.style.color = "var(--terracotta-dark)";
        link.style.fontWeight = "700";
        box.appendChild(link);
        return box;
      }
      return makeEl("div", "cd-media-empty", fallbackText || "Chưa có ảnh nguồn S0");
    }

    function colorDotBg(conceptRef) {
      const idx = Math.max(0, parseInt(String(conceptRef || "1").replace(/\D+/g, ""), 10) - 1) % 3;
      return ["#EFE9DF", "#C9D6C5", "#E5B8AF"][idx];
    }

    const brandText = String(META.brand || "CH").trim();
    const initials = brandText.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "CH";

    root.classList.add("chl-cd-studio");
    root.replaceChildren();

    // Topbar
    const topbar = makeEl("header", "cd-topbar");
    const topInner = makeEl("div", "cd-topbar-inner");

    const brandLock = makeEl("div", "cd-brand-lock");
    brandLock.appendChild(makeEl("div", "cd-brand-mark", initials));
    const brandMeta = document.createElement("div");
    brandMeta.appendChild(makeEl("div", "cd-brand-title", `${brandText} · ${META.sku || "SKU"}`));
    brandMeta.appendChild(makeEl("div", "cd-brand-sub", "Concept Detail Studio · Offline 1-File"));
    brandLock.appendChild(brandMeta);

    const navTabs = makeEl("nav", "cd-nav-tabs");
    navTabs.setAttribute("aria-label", "Chuyển đổi góc nhìn Concept Studio");
    const tabDefs = [
      ["board", "🎨 Visual Board"],
      ["studio", "🧩 Prompt Studio & JSON Runner"],
      ["refs", "📁 Kho Ref Gốc (S0) & Luật Vibe"]
    ];
    const tabBtns = new Map();
    tabDefs.forEach(([id, label]) => {
      const btn = makeEl("button", `cd-nav-tab${id === state.activeTab ? " active" : ""}`, label);
      btn.type = "button";
      btn.dataset.cdTab = id;
      navTabs.appendChild(btn);
      tabBtns.set(id, btn);
    });

    const topActions = makeEl("div", "cd-top-actions");
    const btnAddConcept = makeEl("button", "cd-btn cd-btn-primary", "+ Tạo Concept mới");
    btnAddConcept.type = "button";
    const btnSwitchEvg = makeEl("button", "cd-btn", "🔄 Đổi từ 50 Hooks");
    btnSwitchEvg.type = "button";
    const btnJson = makeEl("button", "cd-btn", "⬇ Xuất JSON");
    btnJson.type = "button";
    const btnCsv = makeEl("button", "cd-btn", "⬇ Xuất CSV");
    btnCsv.type = "button";
    topActions.append(btnAddConcept, btnSwitchEvg, btnJson, btnCsv);

    topInner.append(brandLock, navTabs, topActions);
    topbar.appendChild(topInner);

    // Main Container
    const container = makeEl("div", "cd-container");

    // Hero
    const hero = makeEl("section", "cd-hero");
    const heroLeft = document.createElement("div");
    heroLeft.appendChild(makeEl("div", "cd-hero-eyebrow", `✦ Creative Direction · ${META.product || "Sản phẩm"} (${META.sku || "SKU"})`));
    heroLeft.appendChild(makeEl("h1", "cd-serif", `${META.product || "Sản phẩm"} — ${CONCEPTS.length} Concept AHMC & Prompt Studio`));
    const heroDesc = document.createElement("p");
    heroDesc.innerHTML = `Key message: <strong>${esc(META.keyMessage || "Chưa có key message")}</strong> · Giá: <strong>${esc(META.priceText || "Chưa có giá")}</strong> · Bao bì: ${esc(META.packaging || "Chưa mô tả")}.`;
    heroLeft.appendChild(heroDesc);

    const strip = makeEl("div", "cd-compliance-strip");
    strip.appendChild(makeEl("span", "cd-pill ok", `✅ Ảnh nguồn S0 thật (${S0_REFS.length})`));
    if (META.ahmcGate) {
      const g = META.ahmcGate;
      strip.appendChild(makeEl("span", g.pass ? "cd-pill ok" : "cd-pill accent", g.pass
        ? `🧪 AHMC GATE PASS · ${g.stats?.variants || 0} variants · ${g.stats?.uniqueVisualFamilies || 0} visual families · ${g.stats?.awarenessTiers || 0}/5 tầng`
        : `⛔ AHMC GATE FAIL — ${g.errors?.[0] || "concept pack chưa đạt"}`));
    } else {
      strip.appendChild(makeEl("span", "cd-pill accent", "⛔ Chưa có AHMC concept pack — đang hiển thị hook EVG thô (không được render)"));
    }
    if (AI_ASSETS.length) {
      strip.appendChild(makeEl("span", "cd-pill ok", `✨ Creative đã tạo bởi AI (${AI_ASSETS.length})`));
    }
    strip.appendChild(makeEl("span", "cd-pill ok", "✅ 0% Từ Y Tế / Lâm Sàng"));
    strip.appendChild(makeEl("span", "cd-pill accent", "🔒 Product Fidelity Lock"));
    heroLeft.appendChild(strip);

    const heroRight = makeEl("div", "cd-hero-right");
    const swatchRow = makeEl("div", "cd-swatch-row");
    const swatches = Array.isArray(META.swatches) && META.swatches.length ? META.swatches : [
      { name: "K1 · Pillar", mood: "Insight & Động cơ chính", swatch: "#EFE9DF", dot: "#8C7D70" },
      { name: "K2 · Pillar", mood: "Thao tác & Bằng chứng thật", swatch: "#C9D6C5", dot: "#6F856B" },
      { name: "K3 · Pillar", mood: "Xóa rào cản & CTA", swatch: "#E5B8AF", dot: "#A67369" }
    ];
    swatches.slice(0, 3).forEach((sw) => {
      const card = makeEl("div", "cd-swatch-card");
      const dot = makeEl("div", "cd-swatch-dot");
      dot.style.background = sw.swatch || "#EFE9DF";
      card.append(dot, makeEl("div", "cd-swatch-name", sw.name), makeEl("div", "cd-swatch-mood", sw.mood));
      swatchRow.appendChild(card);
    });
    const kpiRow = makeEl("div", "cd-kpi-mini-row");
    const promptReadyCount = CONCEPTS.filter((c) => c.megaPromptJson && !c.megaPromptJson.note).length;
    [
      [String(CONCEPTS.length), "Concepts AHMC"],
      [String(promptReadyCount ? CONCEPTS.length * 4 : CONCEPTS.length), "Prompts Sẵn Chạy"],
      [`${META.gatesReadyCount ?? 0}/${META.gatesTotal ?? 4}`, "EVG / Workflow Gates"]
    ].forEach(([val, lbl]) => {
      const k = makeEl("div", "cd-kpi-mini");
      k.append(makeEl("strong", "", val), makeEl("span", "", lbl));
      kpiRow.appendChild(k);
    });
    heroRight.append(swatchRow, kpiRow);
    hero.append(heroLeft, heroRight);

    // View 1: Visual Board
    const viewBoard = makeEl("section", "cd-view-section active");
    const filterBar = makeEl("div", "cd-filter-bar");

    const stageGroup = makeEl("div", "cd-filter-group");
    stageGroup.appendChild(makeEl("span", "cd-filter-label", "Nhận thức:"));
    const stages = ["ALL", "Unaware", "Problem Aware", "Solution Aware", "Product Aware", "Most Aware"];
    stages.forEach((st) => {
      const label = st === "ALL" ? `Tất cả (${CONCEPTS.length})` : st;
      const chip = makeEl("button", `cd-chip${st === state.stageFilter ? " active" : ""}`, label);
      chip.type = "button";
      chip.dataset.cdStage = st;
      stageGroup.appendChild(chip);
    });

    const conceptRefs = ["ALL", ...new Set(CONCEPTS.map((c) => c.conceptRef).filter(Boolean))];
    const motGroup = makeEl("div", "cd-filter-group");
    motGroup.appendChild(makeEl("span", "cd-filter-label", "Motivator:"));
    conceptRefs.forEach((cr) => {
      const chip = makeEl("button", `cd-chip${cr === state.conceptFilter ? " active" : ""}`, cr === "ALL" ? "Tất cả" : cr);
      chip.type = "button";
      chip.dataset.cdConceptRef = cr;
      motGroup.appendChild(chip);
    });

    const searchInput = makeEl("input", "cd-search-box");
    searchInput.type = "search";
    searchInput.placeholder = "Tìm concept, hook, motivator, rào cản...";

    filterBar.append(stageGroup, motGroup, searchInput);
    const conceptGrid = makeEl("div", "cd-concept-grid");
    viewBoard.append(filterBar, conceptGrid);

    // View 2: Prompt Studio & JSON Runner
    const viewStudio = makeEl("section", "cd-view-section");
    const studioLayout = makeEl("div", "cd-studio-layout");
    const studioSidebar = makeEl("aside", "cd-studio-sidebar");
    const studioMain = makeEl("div", "cd-studio-main");
    studioLayout.append(studioSidebar, studioMain);
    viewStudio.appendChild(studioLayout);

    // View 3: Kho Ref Gốc S0 & Compliance
    const viewRefs = makeEl("section", "cd-view-section");
    const refsTopGrid = makeEl("div", "cd-ref-grid");
    const panelS0 = makeEl("div", "cd-panel");
    const s0HeadRow = makeEl("div", "");
    s0HeadRow.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-bottom:6px;";
    const s0TitleEl = makeEl("h2", "", `📸 Kho Ảnh Sản Phẩm Gốc S0 (${S0_REFS.length}/20)`);
    s0TitleEl.style.margin = "0";
    s0HeadRow.appendChild(s0TitleEl);

    const activeProjectId = META.projectId || new URLSearchParams(location.search).get("projectId") || "";
    const isLiveApp = Boolean(activeProjectId && location.protocol.startsWith("http"));
    const s0UploadStatus = makeEl("p", "cd-lead", "Product Fidelity Lock trực tiếp từ ảnh nguồn S0 đã tải lên dự án. Bấm ảnh để phóng to kiểm tra chi tiết (hỗ trợ tối đa 20 ảnh nhiều góc để Agent quét kỹ sản phẩm).");

    if (isLiveApp) {
      const uploadBar = makeEl("div", "");
      uploadBar.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;gap:8px;";
      const kindSelect = document.createElement("select");
      kindSelect.setAttribute("aria-label", "Loại ảnh S0");
      kindSelect.style.cssText = "padding:6px 10px;border-radius:10px;border:1px solid var(--border-strong);background:var(--surface);color:var(--ink);font:600 12px inherit;";
      kindSelect.append(new Option("Sản phẩm (product)", "product"), new Option("Bao bì (packaging)", "packaging"));

      const fileInput = document.createElement("input");
      fileInput.type = "file";
      fileInput.accept = "image/jpeg,image/png,image/webp";
      fileInput.multiple = true;
      fileInput.style.display = "none";
      fileInput.setAttribute("data-cd-s0-file-input", "");

      const btnImportS0 = makeEl("button", "cd-btn cd-btn-primary cd-btn-sm", "＋ Import thêm ảnh S0");
      btnImportS0.type = "button";
      btnImportS0.setAttribute("data-cd-s0-upload-btn", "");
      btnImportS0.addEventListener("click", () => fileInput.click());

      async function compressForS0(file) {
        const limit = 256 * 1024;
        const maxEdge = 1600;
        const readAsDataUrl = (blob) => new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result || ""));
          r.onerror = () => reject(new Error("Không đọc được tệp ảnh."));
          r.readAsDataURL(blob);
        });
        const imgUrl = URL.createObjectURL(file);
        try {
          const img = await new Promise((resolve, reject) => {
            const im = new Image();
            im.onload = () => resolve(im);
            im.onerror = () => reject(new Error(`Không giải mã được ảnh ${file.name}`));
            im.src = imgUrl;
          });
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (file.size <= limit && Math.max(w, h) <= maxEdge && ["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
            return { filename: file.name, dataUrl: await readAsDataUrl(file) };
          }
          const canvas = document.createElement("canvas");
          const ctx2d = canvas.getContext("2d");
          let scale = Math.min(1, maxEdge / Math.max(w, h, 1));
          let blob = null;
          for (let pass = 0; pass < 5; pass += 1) {
            const tw = Math.max(120, Math.round(w * scale));
            const th = Math.max(120, Math.round(h * scale));
            canvas.width = tw;
            canvas.height = th;
            ctx2d.fillStyle = "#FFFFFF";
            ctx2d.fillRect(0, 0, tw, th);
            ctx2d.drawImage(img, 0, 0, tw, th);
            for (const q of [0.88, 0.78, 0.68, 0.56]) {
              blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", q));
              if (blob && blob.size <= limit) break;
            }
            if (blob && blob.size <= limit) break;
            scale *= 0.8;
          }
          if (!blob || blob.size > limit) throw new Error(`Không thể nén ${file.name} dưới 256 KiB.`);
          const cleanName = file.name.replace(/\.[^.]+$/, "") + ".jpg";
          return { filename: cleanName, dataUrl: await readAsDataUrl(blob) };
        } finally {
          URL.revokeObjectURL(imgUrl);
        }
      }

      async function handleS0Files(fileList) {
        const files = [...(fileList || [])].filter((f) => /^image\/(jpeg|png|webp)$/i.test(f.type));
        if (!files.length) return showToast("⚠️ Chọn ảnh định dạng JPG, PNG hoặc WEBP.");
        const remaining = Math.max(0, 20 - S0_REFS.length);
        if (remaining <= 0) return showToast("⚠️ Đã đạt tối đa 20 ảnh S0. Hãy xóa bớt ảnh nhiễu trước.");
        const batch = files.slice(0, remaining);
        btnImportS0.disabled = true;
        let okCount = 0;
        try {
          for (let i = 0; i < batch.length; i += 1) {
            const f = batch[i];
            btnImportS0.textContent = `Đang tải ${i + 1}/${batch.length}…`;
            s0UploadStatus.textContent = `Đang nén & tải lên (${i + 1}/${batch.length}): ${f.name}…`;
            const prepared = await compressForS0(f);
            const res = await fetch("/api/workflow", {
              method: "POST",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "source.put",
                projectId: activeProjectId,
                kind: kindSelect.value || "product",
                filename: prepared.filename,
                dataUrl: prepared.dataUrl
              })
            });
            const out = await res.json().catch(() => ({}));
            if (res.ok && out.source) {
              okCount += 1;
              S0_REFS.push({
                id: out.source.id,
                slot: Number(out.source.slot || S0_REFS.length + 1),
                kind: out.source.kind,
                filename: out.source.filename || prepared.filename,
                dataUrl: out.source.dataUrl || prepared.dataUrl
              });
            } else if (out.error !== "duplicate_source") {
              throw new Error(out.message || out.error || `HTTP ${res.status}`);
            }
          }
          s0TitleEl.textContent = `📸 Kho Ảnh Sản Phẩm Gốc S0 (${S0_REFS.length}/20)`;
          s0UploadStatus.textContent = okCount > 0
            ? `✅ Đã import thêm ${okCount} ảnh S0 mới (tổng ${S0_REFS.length}/20). Agent có thể quét ngay chi tiết sản phẩm!`
            : "Các ảnh đã chọn đều đã tồn tại trong Kho S0.";
          renderRefs();
          showToast(okCount > 0 ? `✅ Đã import ${okCount} ảnh sản phẩm S0` : "Ảnh đã có sẵn trong Kho S0");
          const snapRes = await fetch(`/api/workflow?projectId=${encodeURIComponent(activeProjectId)}`, { credentials: "same-origin" });
          if (snapRes.ok) {
            const snapPayload = await snapRes.json();
            if (snapPayload?.snapshot) {
              window.dispatchEvent(new CustomEvent("workflow:snapshot", { detail: { projectId: activeProjectId, snapshot: snapPayload.snapshot } }));
            }
          }
        } catch (err) {
          s0UploadStatus.textContent = `⛔ Lỗi tải ảnh S0: ${err?.message || "Không xác định"}`;
          showToast(`⛔ ${err?.message || "Lỗi tải ảnh S0"}`);
        } finally {
          btnImportS0.disabled = false;
          btnImportS0.textContent = "＋ Import thêm ảnh S0";
          fileInput.value = "";
        }
      }

      fileInput.addEventListener("change", () => handleS0Files(fileInput.files));
      panelS0.addEventListener("dragover", (e) => { e.preventDefault(); panelS0.style.outline = "2px dashed var(--terracotta)"; });
      panelS0.addEventListener("dragleave", () => { panelS0.style.outline = ""; });
      panelS0.addEventListener("drop", (e) => {
        e.preventDefault();
        panelS0.style.outline = "";
        handleS0Files(e.dataTransfer?.files);
      });

      uploadBar.append(kindSelect, btnImportS0, fileInput);
      s0HeadRow.appendChild(uploadBar);
    }

    panelS0.append(s0HeadRow, s0UploadStatus);
    const s0Gallery = makeEl("div", "cd-s0-gallery");
    panelS0.appendChild(s0Gallery);

    const panelAi = makeEl("div", "cd-panel");
    panelAi.append(
      makeEl("h2", "", `✨ Creative Đã Tạo Bởi AI (${AI_ASSETS.length})`),
      makeEl("p", "cd-lead", "Chỉ hiển thị các asset thật từ mediaJobs đã complete hoặc creative draft đã lưu — không tạo output giả.")
    );
    const aiGallery = makeEl("div", "cd-s0-gallery");
    panelAi.appendChild(aiGallery);
    refsTopGrid.append(panelS0, panelAi);

    const refsBottomGrid = makeEl("div", "cd-ref-grid");
    const panelLock = makeEl("div", "cd-panel");
    panelLock.append(
      makeEl("h2", "", "🔒 Product Fidelity Lock & Quy Chuẩn"),
      makeEl("p", "cd-lead", META.complianceRule || "Giữ nguyên hình dáng, màu sắc và tem nhãn sản phẩm thật S0.")
    );
    const lockList = document.createElement("ul");
    lockList.style.cssText = "margin:0;padding-left:18px;font-size:13px;color:var(--ink-soft);display:flex;flex-direction:column;gap:6px;";
    (Array.isArray(META.productFidelityLock) ? META.productFidelityLock : []).forEach((item) => {
      lockList.appendChild(makeEl("li", "", item));
    });
    panelLock.appendChild(lockList);

    const panelGuard = makeEl("div", "cd-panel");
    panelGuard.append(
      makeEl("h2", "", "🛡️ Bộ Lọc Ngôn Ngữ (Compliance Guard)"),
      makeEl("p", "cd-lead", "Thanh lọc từ nhạy cảm y khoa và các lỗi render phổ biến trước khi chạy quảng cáo.")
    );
    const rulesTable = makeEl("table", "cd-rules-table");
    rulesTable.innerHTML = "<thead><tr><th>Tránh dùng (Cấm)</th><th>Thay thế chuẩn</th></tr></thead>";
    const rulesBody = document.createElement("tbody");
    COMPLIANCE.forEach((row) => {
      const tr = document.createElement("tr");
      tr.append(makeEl("td", "cd-bad-txt", row.avoid), makeEl("td", "cd-good-txt", row.replace));
      rulesBody.appendChild(tr);
    });
    rulesTable.appendChild(rulesBody);
    panelGuard.appendChild(rulesTable);
    refsBottomGrid.append(panelLock, panelGuard);
    viewRefs.append(refsTopGrid, refsBottomGrid);

    container.append(hero, viewBoard, viewStudio, viewRefs);

    // Lightbox & Toast
    const lightbox = makeEl("div", "cd-lightbox");
    lightbox.setAttribute("role", "dialog");
    lightbox.setAttribute("aria-modal", "true");
    const lbInner = makeEl("div", "cd-lightbox-inner");
    const lbBar = makeEl("div", "cd-lightbox-bar");
    const lbCaption = document.createElement("span");
    const lbBtns = document.createElement("div");
    lbBtns.style.cssText = "display:flex;gap:8px;";
    const lbPrev = makeEl("button", "cd-lightbox-close", "← Trước");
    lbPrev.type = "button";
    const lbNext = makeEl("button", "cd-lightbox-close", "Sau →");
    lbNext.type = "button";
    const lbClose = makeEl("button", "cd-lightbox-close", "✕ Đóng (ESC)");
    lbClose.type = "button";
    lbBtns.append(lbPrev, lbNext, lbClose);
    lbBar.append(lbCaption, lbBtns);
    const lbImg = document.createElement("img");
    lbImg.alt = "Zoom preview";
    const lbVideo = document.createElement("video");
    lbVideo.controls = true;
    lbVideo.playsInline = true;
    lbVideo.preload = "metadata";
    lbVideo.style.display = "none";
    lbInner.append(lbBar, lbImg, lbVideo);
    lightbox.appendChild(lbInner);

    const toastEl = makeEl("div", "cd-toast");

    // Inline Create Concept Modal
    const addModal = makeEl("div", "cd-lightbox");
    addModal.setAttribute("role", "dialog");
    addModal.setAttribute("aria-modal", "true");
    const addBox = makeEl("form", "cd-panel");
    addBox.style.cssText = "max-width:560px;width:100%;max-height:86vh;overflow:auto;display:grid;gap:10px;background:#FFFDFB;color:#2C1E17;";
    addBox.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <h3 style="margin:0;font-size:17px;">+ Tạo Concept mới (${esc(META.sku || "SKU")})</h3>
        <button type="button" class="cd-btn cd-btn-sm" data-cd-add-close>✕ Đóng</button>
      </div>
      <label style="display:grid;gap:4px;font-size:12px;font-weight:700;">Tên Concept
        <input name="name" required placeholder="VD: H51 · Demo test độ mềm trên cánh hoa / cà chua" style="padding:8px 10px;border:1px solid #DFD4C6;border-radius:10px;font:inherit;">
      </label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <label style="display:grid;gap:4px;font-size:12px;font-weight:700;">Nhóm Motivator
          <select name="conceptRef" style="padding:8px 10px;border:1px solid #DFD4C6;border-radius:10px;font:inherit;">
            <option value="K1">K1 · Motivator 1</option>
            <option value="K2">K2 · Motivator 2</option>
            <option value="K3">K3 · Motivator 3</option>
          </select>
        </label>
        <label style="display:grid;gap:4px;font-size:12px;font-weight:700;">Tầng Awareness
          <select name="awarenessStage" style="padding:8px 10px;border:1px solid #DFD4C6;border-radius:10px;font:inherit;">
            <option value="Unaware">Unaware</option>
            <option value="Problem Aware" selected>Problem Aware</option>
            <option value="Solution Aware">Solution Aware</option>
            <option value="Product Aware">Product Aware</option>
          </select>
        </label>
      </div>
      <label style="display:grid;gap:4px;font-size:12px;font-weight:700;">Hook 3 giây đầu
        <input name="hook3s" required placeholder="Câu mở màn giữ chân người xem trong 3 giây đầu..." style="padding:8px 10px;border:1px solid #DFD4C6;border-radius:10px;font:inherit;">
      </label>
      <label style="display:grid;gap:4px;font-size:12px;font-weight:700;">Kịch bản Meat / Demo
        <textarea name="meatScript" rows="2" placeholder="Diễn biến demo sản phẩm thật 3–45s..." style="padding:8px 10px;border:1px solid #DFD4C6;border-radius:10px;font:inherit;"></textarea>
      </label>
      <label style="display:grid;gap:4px;font-size:12px;font-weight:700;">CTA / Chốt đơn
        <input name="cta5" placeholder="Bấm giỏ hàng góc trái..." style="padding:8px 10px;border:1px solid #DFD4C6;border-radius:10px;font:inherit;">
      </label>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px;">
        <button type="button" class="cd-btn" data-cd-add-close>Hủy</button>
        <button type="submit" class="cd-btn cd-btn-primary">Lưu Concept mới</button>
      </div>
    `;
    addModal.appendChild(addBox);
    root.append(topbar, container, lightbox, addModal, toastEl);

    btnAddConcept.addEventListener("click", () => addModal.classList.add("open"));
    btnSwitchEvg.addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("studio:open-evg-review"));
      showToast("🔄 Đang mở bảng 50 Hooks EVG để chọn/đổi bộ Concept...");
    });
    addBox.querySelectorAll("[data-cd-add-close]").forEach((b) => b.addEventListener("click", () => addModal.classList.remove("open")));
    addModal.addEventListener("click", (e) => { if (e.target === addModal) addModal.classList.remove("open"); });
    addBox.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(addBox);
      const nextNum = CONCEPTS.length + 1;
      const cid = `C${String(nextNum).padStart(2, "0")}`;
      const hookId = `CUSTOM_${nextNum}`;
      const s0Pick = S0_REFS.length ? S0_REFS[(nextNum - 1) % S0_REFS.length] : null;
      const hookText = String(fd.get("hook3s") || "").trim();
      const meatText = String(fd.get("meatScript") || "").trim() || "Demo cận cảnh chi tiết sản phẩm thật theo ảnh S0.";
      const ctaText = String(fd.get("cta5") || "").trim() || "Bấm giỏ hàng góc trái để xem ưu đãi.";
      const newConcept = {
        id: cid,
        hookId,
        conceptRef: String(fd.get("conceptRef") || "K1"),
        name: String(fd.get("name") || "").trim() || `${hookId} · Custom Concept`,
        subtitle: "Concept tạo thêm trực tiếp bởi team",
        awarenessStage: String(fd.get("awarenessStage") || "Problem Aware"),
        channel: "TikTok · Facebook Reels · Shopee",
        format: "9:16 · 15s",
        painTag: "Custom",
        motivator: "Tạo mới trong Concept Studio",
        barrier: "Kiểm chứng bằng nguồn sản phẩm thật S0",
        benefit: meatText,
        anxietyGo: "—",
        psychTriggers: ["custom"],
        hook3s: hookText,
        meatScript: meatText,
        cta5: ctaText,
        scoreAvg: null,
        selectedTaste: true,
        sourceProvenance: "Team Custom Concept",
        imageUrl: s0Pick?.dataUrl || "",
        videoUrl: "",
        s0ImageUrl: s0Pick?.dataUrl || "",
        s0Index: s0Pick ? (((nextNum - 1) % S0_REFS.length) + 1) : 0,
        isAiGenerated: false,
        aiMediaType: "",
        imageNote: s0Pick ? `Ảnh nguồn S0 #${((nextNum - 1) % S0_REFS.length) + 1} (chưa render AI)` : "Chưa có ảnh nguồn S0",
        voiceover15s: `${hookText} ${meatText} ${ctaText}`,
        imagePrompt: `Product truth locked to ${META.product || "Product"} (${META.sku || "SKU"}). Still-life editorial close-up illustrating: ${hookText}`,
        videoPrompt: `[0-3s Hook] ${hookText}\n[3-12s Meat] ${meatText}\n[12-15s CTA] ${ctaText}`,
        megaPromptJson: { concept_id: cid, hook_id: hookId, hook_3s: hookText, meat: meatText, cta: ctaText, sku: META.sku },
        negativePromptJson: { strict_avoid: ["distorted product shape", "changed label typography", "unverified medical claims"] }
      };
      CUSTOM_CONCEPTS.push(newConcept);
      CONCEPTS.push(newConcept);
      saveCustomConcepts(CUSTOM_CONCEPTS);
      addBox.reset();
      addModal.classList.remove("open");
      renderBoard();
      renderStudio();
      showToast(`✅ Đã thêm ${cid} vào Concept Studio`);
    });

    let toastTimer = null;
    function showToast(msg) {
      toastEl.textContent = msg;
      toastEl.classList.add("show");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2200);
      if (typeof opts.onToast === "function") opts.onToast(msg);
    }

    function copyText(text, label) {
      const value = String(text ?? "");
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(value).then(() => showToast(`✅ Đã copy ${label}`)).catch(() => {
          showToast(`Đã chọn ${label}`);
        });
      } else {
        const ta = document.createElement("textarea");
        ta.value = value;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); } catch {}
        document.body.removeChild(ta);
        showToast(`✅ Đã copy ${label}`);
      }
    }

    function showLightboxMedia(c) {
      if (c.videoUrl && isSafeImg(c.videoUrl)) {
        lbImg.style.display = "none";
        lbVideo.style.display = "block";
        lbVideo.src = c.videoUrl;
        if (isSafeImg(c.imageUrl)) lbVideo.poster = c.imageUrl;
      } else {
        lbVideo.pause();
        lbVideo.removeAttribute("src");
        lbVideo.style.display = "none";
        lbImg.style.display = "block";
        lbImg.src = c.imageUrl;
      }
      lbCaption.textContent = `${c.id} · ${c.name} (${c.awarenessStage} · ${c.imageNote})`;
    }

    function openLightboxConcept(cid) {
      const idx = CONCEPTS.findIndex((c) => c.id === cid);
      if (idx < 0 || (!isSafeImg(CONCEPTS[idx].imageUrl) && !isSafeImg(CONCEPTS[idx].videoUrl))) return;
      state.lightboxIndex = idx;
      showLightboxMedia(CONCEPTS[idx]);
      lbPrev.style.display = "inline-flex";
      lbNext.style.display = "inline-flex";
      lightbox.classList.add("open");
    }

    function openCustomLightbox(src, caption, isVideo = false) {
      if (!isSafeImg(src)) return;
      state.lightboxIndex = -1;
      if (isVideo) {
        lbImg.style.display = "none";
        lbVideo.style.display = "block";
        lbVideo.src = src;
      } else {
        lbVideo.pause();
        lbVideo.removeAttribute("src");
        lbVideo.style.display = "none";
        lbImg.style.display = "block";
        lbImg.src = src;
      }
      lbCaption.textContent = caption;
      lbPrev.style.display = "none";
      lbNext.style.display = "none";
      lightbox.classList.add("open");
    }

    function closeLightbox() {
      lbVideo.pause();
      lightbox.classList.remove("open");
    }

    lbClose.addEventListener("click", closeLightbox);
    lightbox.addEventListener("click", (e) => { if (e.target === lightbox) closeLightbox(); });
    lbPrev.addEventListener("click", () => {
      if (state.lightboxIndex < 0 || !CONCEPTS.length) return;
      state.lightboxIndex = (state.lightboxIndex - 1 + CONCEPTS.length) % CONCEPTS.length;
      const c = CONCEPTS[state.lightboxIndex];
      if (isSafeImg(c.imageUrl) || isSafeImg(c.videoUrl)) showLightboxMedia(c);
    });
    lbNext.addEventListener("click", () => {
      if (state.lightboxIndex < 0 || !CONCEPTS.length) return;
      state.lightboxIndex = (state.lightboxIndex + 1) % CONCEPTS.length;
      const c = CONCEPTS[state.lightboxIndex];
      if (isSafeImg(c.imageUrl) || isSafeImg(c.videoUrl)) showLightboxMedia(c);
    });

    if (root._cdKeyHandler) document.removeEventListener("keydown", root._cdKeyHandler);
    root._cdKeyHandler = (e) => {
      if (!lightbox.classList.contains("open")) return;
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        closeLightbox();
      } else if (e.key === "ArrowLeft") lbPrev.click();
      else if (e.key === "ArrowRight") lbNext.click();
    };
    document.addEventListener("keydown", root._cdKeyHandler);
    if (root._cdDurHandler) window.removeEventListener("workflow:video-duration-changed", root._cdDurHandler);
    root._cdDurHandler = (e) => {
      const d = Number(e?.detail?.durationSeconds);
      if ([15, 30, 45, 60].includes(d)) {
        state.videoDuration = d;
        if (state.activeTab === "studio" && state.activePromptTab === "video") renderStudio();
      }
    };
    window.addEventListener("workflow:video-duration-changed", root._cdDurHandler);

    function switchTab(tabName) {
      state.activeTab = tabName;
      tabBtns.forEach((btn, id) => btn.classList.toggle("active", id === tabName));
      viewBoard.classList.toggle("active", tabName === "board");
      viewStudio.classList.toggle("active", tabName === "studio");
      viewRefs.classList.toggle("active", tabName === "refs");
      if (tabName === "studio") renderStudio();
    }

    tabBtns.forEach((btn, id) => btn.addEventListener("click", () => switchTab(id)));

    function getFilteredConcepts() {
      const q = state.search.trim().toLowerCase();
      return CONCEPTS.filter((c) => {
        if (state.stageFilter !== "ALL" && c.awarenessStage !== state.stageFilter) return false;
        if (state.conceptFilter !== "ALL" && c.conceptRef !== state.conceptFilter) return false;
        if (q) {
          const hay = [c.id, c.hookId, c.conceptRef, c.name, c.subtitle, c.awarenessStage, c.hook3s, c.motivator, c.barrier, c.benefit, c.voiceover15s].join(" ").toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    }

    function renderBoard() {
      conceptGrid.replaceChildren();
      const list = getFilteredConcepts();
      if (!list.length) {
        const empty = makeEl("div", "cd-panel", "Không tìm thấy concept nào khớp bộ lọc hiện tại.");
        empty.style.cssText = "grid-column:1/-1;text-align:center;padding:34px;";
        conceptGrid.appendChild(empty);
        return;
      }

      list.forEach((c) => {
        const card = makeEl("article", "cd-concept-card");
        card.dataset.cid = c.id;

        const media = makeEl("div", `cd-card-media${c.videoUrl && isSafeImg(c.videoUrl) ? " has-video" : ""}`);
        if (c.videoUrl && isSafeImg(c.videoUrl)) {
          const vid = document.createElement("video");
          vid.src = c.videoUrl;
          vid.controls = true;
          vid.muted = true;
          vid.playsInline = true;
          vid.preload = "metadata";
          if (isSafeImg(c.imageUrl)) vid.poster = c.imageUrl;
          media.appendChild(vid);
        } else {
          media.appendChild(buildImgNode(c.imageUrl, `${c.id} - ${c.name}`, "", c.imageNote));
        }
        const badges = makeEl("div", "cd-media-badges");
        badges.appendChild(makeEl("span", "cd-id-badge", c.id));
        const rightBadges = document.createElement("div");
        rightBadges.style.cssText = "display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;";
        rightBadges.appendChild(makeEl("span", "cd-stage-badge", c.awarenessStage));
        if (c.selectedTaste) rightBadges.appendChild(makeEl("span", "cd-taste-badge", "Taste ★"));
        badges.appendChild(rightBadges);

        const provLabel = c.blockedClaim
          ? "⛔ Chờ ảnh thật claim"
          : c.videoUrl && isSafeImg(c.videoUrl)
          ? "🎬 Video AI thật"
          : (c.isAiGenerated ? "✨ Creative AI" : (c.s0ImageUrl ? `📷 Ảnh S0 #${c.s0Index || 1}` : "Chưa có ảnh"));
        const provPill = makeEl("span", `cd-media-prov${c.isAiGenerated ? " is-ai" : ""}`, provLabel);
        media.append(badges, provPill);
        if (c.videoUrl && isSafeImg(c.videoUrl)) {
          const zoomBtn = makeEl("button", "cd-zoom-hint", "⛶ Toàn màn hình");
          zoomBtn.type = "button";
          zoomBtn.style.cssText = "border:0;cursor:pointer;opacity:0.92;";
          zoomBtn.addEventListener("click", (ev) => { ev.stopPropagation(); openLightboxConcept(c.id); });
          media.appendChild(zoomBtn);
        } else if (isSafeImg(c.imageUrl)) {
          media.appendChild(makeEl("span", "cd-zoom-hint", "🔍 Phóng to ảnh"));
          media.addEventListener("click", () => openLightboxConcept(c.id));
        }

        const body = makeEl("div", "cd-card-body");
        const topMeta = makeEl("div", "cd-card-top-meta");
        const cTag = makeEl("span", "cd-color-tag");
        const dot = makeEl("span", "cd-color-dot-mini");
        dot.style.background = colorDotBg(c.conceptRef);
        cTag.append(dot, document.createTextNode(`${c.conceptRef} · ${c.hookId}`));
        topMeta.append(cTag, makeEl("span", "cd-pain-tag", c.painTag));
        if (c.radarInspiration) {
          const ri = c.radarInspiration;
          const platMap = { tiktok_vn: "TikTok VN", douyin: "Douyin", instagram_reels: "IG Reels", facebook_reels: "FB Reels" };
          const radarPill = makeEl("span", "cd-pain-tag", `📡 Radar · ${platMap[ri.platform] || ri.platform || "4-kênh"} · ${ri.angle_id || ""}${ri.win_index ? ` (Win ${ri.win_index})` : ""}`);
          radarPill.style.background = "#FDF2E6";
          radarPill.style.color = "#8C4A1C";
          radarPill.style.borderColor = "rgba(181,105,69,0.38)";
          topMeta.append(radarPill);
        }
        if (c.cloneLineage) {
          const clonePill = makeEl("span", "cd-pain-tag", `🧬 Clone 100% · ${String(c.cloneLineage.source_platform || "").toUpperCase()} · ${c.cloneLineage.source_angle_id || ""}`);
          clonePill.style.background = "#E6F4EE";
          clonePill.style.color = "#1F7A5A";
          clonePill.style.borderColor = "rgba(31,122,90,0.35)";
          topMeta.append(clonePill);
        }

        const hookBox = makeEl("div", "cd-hook-box");
        hookBox.append(makeEl("strong", "", "⚡ Hook 3 giây đầu"), document.createTextNode(`“${c.hook3s}”`));

        const ahmcGrid = makeEl("div", "cd-ahmc-grid");
        [
          ["Motivator", c.motivator],
          ["Rào cản (Barrier)", c.barrier],
          ["Lợi ích (Benefit)", c.benefit],
          ["CTA / Chốt", c.cta5]
        ].forEach(([lbl, val]) => {
          const cell = makeEl("div", "cd-ahmc-cell");
          cell.append(makeEl("b", "", lbl), document.createTextNode(val));
          ahmcGrid.appendChild(cell);
        });

        const details = makeEl("details", "cd-script-toggle");
        const summary = makeEl("summary", "", "🎙️ Xem Kịch Bản Meat · Voiceover · Nguồn");
        const scContent = makeEl("div", "cd-script-content");
        [
          ["Meat:", c.meatScript],
          ["Voiceover:", c.voiceover15s],
          ["AnxietyGo:", c.anxietyGo],
          ...(c.radarInspiration ? [["Học từ Radar:", `${c.radarInspiration.platform} · #${c.radarInspiration.source_ad_id} (${c.radarInspiration.angle_id} ${c.radarInspiration.angle_name || ""}) · "${c.radarInspiration.source_title || ""}" → ${c.radarInspiration.learned_pattern || ""}`]] : []),
          ...(c.cloneLineage ? [["Clone nguồn:", `${c.cloneLineage.source_platform} · #${c.cloneLineage.source_ad_id} · "${c.cloneLineage.source_ad_title}" (Fit ${c.cloneLineage.fit_score}/100 · ${c.cloneLineage.scenes_count} scenes)`]] : []),
          ["Provenance:", `${c.sourceProvenance} · ${c.imageNote}`]
        ].forEach(([k, v]) => {
          const row = document.createElement("div");
          row.append(makeEl("strong", "", `${k} `), document.createTextNode(v));
          scContent.appendChild(row);
        });
        details.append(summary, scContent);

        const actions = makeEl("div", "cd-card-actions");
        const copyGroup = makeEl("div", "cd-copy-mini-group");
        const bHook = makeEl("button", "cd-btn cd-btn-sm", "📋 Copy Hook");
        bHook.type = "button";
        bHook.addEventListener("click", () => copyText(c.hook3s, `${c.id} Hook`));
        const bImg = makeEl("button", "cd-btn cd-btn-sm", "🖼️ Image Prompt");
        bImg.type = "button";
        bImg.addEventListener("click", () => copyText(c.imagePrompt, `${c.id} Image Prompt`));
        const bVid = makeEl("button", "cd-btn cd-btn-sm", "🎬 Video Prompt");
        bVid.type = "button";
        bVid.addEventListener("click", () => copyText(c.videoPrompt, `${c.id} Video Prompt`));
        copyGroup.append(bHook, bImg, bVid);

        const bStudio = makeEl("button", "cd-btn cd-btn-sm cd-btn-dark", "Mở Prompt Studio →");
        bStudio.type = "button";
        bStudio.addEventListener("click", () => {
          state.selectedConceptId = c.id;
          state.activePromptTab = "mega";
          switchTab("studio");
        });
        const bMcp = makeEl("button", "cd-btn cd-btn-sm cd-btn-primary", "🚀 Tạo / Đẩy MCP");
        bMcp.type = "button";
        bMcp.addEventListener("click", () => {
          window.dispatchEvent(new CustomEvent("studio:dispatch-concept-mcp", { detail: { concept: c, meta: META } }));
        });
        actions.append(copyGroup, bMcp, bStudio);

        body.append(topMeta, makeEl("h3", "cd-card-title", c.name), makeEl("p", "cd-card-sub", c.subtitle), hookBox, ahmcGrid, details, actions);
        card.append(media, body);
        conceptGrid.appendChild(card);
      });
    }

    function renderStudio() {
      studioSidebar.replaceChildren();
      studioMain.replaceChildren();
      if (!CONCEPTS.length) {
        studioMain.appendChild(makeEl("p", "", "Chưa có concept nào. Hãy chạy Stage Strategy hoặc nhập EVG Handoff."));
        return;
      }

      CONCEPTS.forEach((c) => {
        const item = makeEl("button", `cd-studio-item${c.id === state.selectedConceptId ? " active" : ""}`);
        item.type = "button";
        if (isSafeImg(c.imageUrl)) {
          const thumb = document.createElement("img");
          thumb.className = "cd-studio-thumb";
          thumb.src = c.imageUrl;
          thumb.alt = c.id;
          item.appendChild(thumb);
        } else {
          item.appendChild(makeEl("div", "cd-studio-thumb", c.id));
        }
        const meta = document.createElement("div");
        meta.append(
          makeEl("div", "cd-studio-item-id", `${c.id} · ${c.awarenessStage}`),
          makeEl("div", "cd-studio-item-name", c.name),
          makeEl("div", "cd-studio-item-color", `${c.conceptRef} · ${c.hookId}`)
        );
        item.appendChild(meta);
        item.addEventListener("click", () => {
          state.selectedConceptId = c.id;
          renderStudio();
        });
        studioSidebar.appendChild(item);
      });

      const c = CONCEPTS.find((x) => x.id === state.selectedConceptId) || CONCEPTS[0];
      const header = makeEl("div", "cd-studio-header");
      const previewWrap = document.createElement("div");
      const previewEl = buildImgNode(c.imageUrl, c.name, "cd-studio-preview", c.imageNote);
      if (isSafeImg(c.imageUrl)) {
        previewEl.addEventListener("click", () => openLightboxConcept(c.id));
      }
      previewWrap.appendChild(previewEl);

      const headInfo = document.createElement("div");
      const metaTags = makeEl("div", "cd-card-top-meta");
      metaTags.style.marginBottom = "8px";
      metaTags.append(
        makeEl("span", "cd-id-badge", c.id),
        makeEl("span", "cd-stage-badge", c.awarenessStage),
        makeEl("span", "cd-color-tag", c.conceptRef),
        makeEl("span", "cd-pain-tag", c.format)
      );
      if (c.selectedTaste) metaTags.appendChild(makeEl("span", "cd-taste-badge", "Taste ★"));

      const titleEl = makeEl("h2", "cd-serif", c.name);
      titleEl.style.cssText = "margin:0 0 6px;font-size:24px;color:var(--ink);";
      const subEl = makeEl("p", "", c.subtitle);
      subEl.style.cssText = "margin:0 0 10px;color:var(--ink-soft);font-size:13px;";
      const hookBox = makeEl("div", "cd-hook-box");
      hookBox.append(makeEl("strong", "", `Hook 3s · ${c.channel}`), document.createTextNode(`“${c.hook3s}”`));
      const provNote = makeEl("div", "", `${c.imageNote} · Nguồn: ${c.sourceProvenance}`);
      provNote.style.cssText = "margin-top:8px;font-size:11.5px;color:var(--ink-muted);";
      headInfo.append(metaTags, titleEl, subEl, hookBox, provNote);
      header.append(previewWrap, headInfo);

      const pTabs = makeEl("div", "cd-prompt-tabs");
      [
        ["mega", "🧩 Mega Prompt JSON"],
        ["neg", "🚫 Negative Prompt JSON"],
        ["video", "🎬 Video Prompt / Scenes"],
        ["image", "🖼️ Image Prompt"],
        ["vo", "🎙️ Voiceover"]
      ].forEach(([id, label]) => {
        const b = makeEl("button", `cd-ptab${state.activePromptTab === id ? " active" : ""}`, label);
        b.type = "button";
        b.addEventListener("click", () => {
          state.activePromptTab = id;
          renderStudio();
        });
        pTabs.appendChild(b);
      });

      const codeShell = makeEl("div", "cd-code-shell");
      const codeBar = makeEl("div", "cd-code-bar");
      const codePre = makeEl("pre", "cd-code-pre cd-mono");
      const codeEl = document.createElement("code");

      let codeLabel = "";
      let rawCopy = "";
      const barActions = document.createElement("div");
      barActions.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;";

      if (state.activePromptTab === "mega") {
        codeLabel = `${c.megaPromptJson?.asset_id || c.id} · mega_prompt.json`;
        codeEl.appendChild(highlightJsonFrag(c.megaPromptJson));
        rawCopy = JSON.stringify(c.megaPromptJson, null, 2);
      } else if (state.activePromptTab === "neg") {
        codeLabel = `${c.megaPromptJson?.asset_id || c.id} · negative_prompt.json`;
        codeEl.appendChild(highlightJsonFrag(c.negativePromptJson));
        rawCopy = JSON.stringify(c.negativePromptJson, null, 2);
        const flatNeg = c.negativePromptJson?.flat_negative_prompt || (Array.isArray(c.negativePromptJson?.strict_avoid) ? c.negativePromptJson.strict_avoid.join(", ") : "");
        if (flatNeg) {
          const flatBtn = makeEl("button", "cd-btn cd-btn-sm", "📋 Copy Flat Negative");
          flatBtn.type = "button";
          flatBtn.addEventListener("click", () => copyText(flatNeg, `${c.id} Flat Negative`));
          barActions.appendChild(flatBtn);
        }
      } else if (state.activePromptTab === "video") {
        const segPlan = buildContinuityPlanForConcept(c, state.videoDuration);
        codeLabel = `${c.id} · video_plan_${segPlan.target_duration_s}s (${segPlan.clip_count}×15s).txt`;
        const combined = segPlan.segments.map((s) => `${s.label}\n${s.segment_prompt}`).join("\n\n---\n\n");
        codeEl.textContent = `${c.videoPrompt ? `${c.videoPrompt}\n\n================ MULTI-CLIP CONTINUITY (${segPlan.target_duration_s}s = ${segPlan.clip_count}×15s) ================\n\n` : ""}${combined}`;
        rawCopy = codeEl.textContent;
        const jsonBtn = makeEl("button", "cd-btn cd-btn-sm", `📋 Copy JSON ${segPlan.clip_count}×15s`);
        jsonBtn.type = "button";
        jsonBtn.addEventListener("click", () => copyText(JSON.stringify(segPlan, null, 2), `${c.id} Continuity Plan ${segPlan.target_duration_s}s`));
        barActions.appendChild(jsonBtn);
      } else if (state.activePromptTab === "image") {
        codeLabel = `${c.id} · image_prompt_3x4.txt`;
        codeEl.textContent = c.imagePrompt;
        rawCopy = c.imagePrompt;
      } else {
        codeLabel = `${c.id} · voiceover_script.txt`;
        const fullVo = `CONCEPT ${c.id}: ${c.name}\nGiai đoạn: ${c.awarenessStage}\n\n[HOOK 3S]\n${c.hook3s}\n\n[MEAT]\n${c.meatScript}\n\n[CTA]\n${c.cta5}\n\n[VOICEOVER]\n${c.voiceover15s}`;
        codeEl.textContent = fullVo;
        rawCopy = fullVo;
      }

      const copyCodeBtn = makeEl("button", "cd-btn cd-btn-sm cd-btn-primary", "📋 Copy Prompt Này");
      copyCodeBtn.type = "button";
      copyCodeBtn.addEventListener("click", () => copyText(rawCopy, codeLabel));
      barActions.appendChild(copyCodeBtn);
      codeBar.append(makeEl("span", "cd-code-label cd-mono", codeLabel), barActions);
      codePre.appendChild(codeEl);
      codeShell.append(codeBar, codePre);

      studioMain.append(header, pTabs, codeShell);

      if (state.activePromptTab === "video") {
        const segPlan = buildContinuityPlanForConcept(c, state.videoDuration);
        const segWrap = makeEl("div", "cd-seg-wrap");
        segWrap.dataset.cdSegPlanner = "1";

        const segBar = makeEl("div", "cd-seg-bar");
        const pills = makeEl("div", "cd-seg-pills");
        [
          [15, "15s (1 clip · Omni Flash 1.2)"],
          [30, "30s (2×15s ghép liền mạch)"],
          [45, "45s (3×15s ghép liền mạch)"],
          [60, "60s (4×15s ghép liền mạch)"]
        ].forEach(([durVal, lbl]) => {
          const btn = makeEl("button", `cd-seg-btn${state.videoDuration === durVal ? " active" : ""}`, lbl);
          btn.type = "button";
          btn.dataset.cdSegDur = String(durVal);
          btn.addEventListener("click", () => {
            state.videoDuration = durVal;
            renderStudio();
          });
          pills.appendChild(btn);
        });
        const meta = makeEl("span", "cd-seg-meta", `Ước tính Omni Flash 1.2: ~$${segPlan.estimated_omni_usd.toFixed(2)} (${segPlan.clip_count}×15s)`);
        segBar.append(pills, meta);

        const bibleBox = makeEl("div", "cd-seg-bible");
        bibleBox.append(
          makeEl("strong", "", `🔗 Continuity Bible khóa đồng bộ (${segPlan.target_duration_s}s = ${segPlan.clip_count} clip × 15s)`),
          makeEl("div", "", `• Sản phẩm S0: ${segPlan.continuity_bible.product_lock}`),
          makeEl("div", "", `• Ánh sáng & Bối cảnh: ${segPlan.continuity_bible.lighting_lock}`),
          makeEl("div", "", `• Trang phục & Tay: ${segPlan.continuity_bible.wardrobe_lock}`),
          makeEl("div", "", `• Giọng đọc & Âm thanh: ${segPlan.continuity_bible.vo_lock}`)
        );

        const segList = makeEl("div", "cd-seg-list");
        segPlan.segments.forEach((seg) => {
          const card = makeEl("article", "cd-seg-card");
          const head = makeEl("div", "cd-seg-head");
          head.append(makeEl("div", "cd-seg-title", `${seg.label} · [${seg.t_start}s → ${seg.t_end}s]`));
          const copySegBtn = makeEl("button", "cd-btn cd-btn-sm cd-btn-primary", `📋 Copy Clip #${seg.clip_index}`);
          copySegBtn.type = "button";
          copySegBtn.addEventListener("click", () => copyText(seg.segment_prompt, `${c.id} Clip #${seg.clip_index} (${seg.t_start}-${seg.t_end}s)`));
          head.appendChild(copySegBtn);

          const anchors = makeEl("div", "cd-seg-anchors");
          const aStart = makeEl("div", "cd-seg-anchor-box");
          aStart.append(makeEl("b", "", "Start-Frame Anchor"), document.createTextNode(seg.start_frame_anchor || "—"));
          const aEnd = makeEl("div", "cd-seg-anchor-box");
          aEnd.append(makeEl("b", "", "End-Frame Handoff & Nối cảnh"), document.createTextNode(`${seg.end_frame_handoff || "—"} ${seg.transition_to_next ? `· ${seg.transition_to_next}` : ""}`));
          anchors.append(aStart, aEnd);

          const pre = makeEl("pre", "cd-seg-prompt cd-mono", seg.segment_prompt);
          card.append(head, anchors, pre);
          segList.appendChild(card);
        });

        segWrap.append(segBar, bibleBox, segList);
        studioMain.appendChild(segWrap);
      }
    }

    function renderRefs() {
      s0Gallery.replaceChildren();
      if (!S0_REFS.length) {
        s0Gallery.appendChild(makeEl("p", "", "Chưa có ảnh nguồn S0 trong dự án."));
      } else {
        S0_REFS.forEach((ref, idx) => {
          const tile = makeEl("div", "cd-s0-tile");
          tile.style.position = "relative";
          tile.appendChild(buildImgNode(ref.dataUrl, ref.filename, "", "Chưa có preview"));
          const cap = makeEl("div", "cd-s0-cap");
          const slotLabel = ref.slot ? `S0 #${ref.slot} · ` : `S0 #${idx + 1} · `;
          cap.append(makeEl("strong", "", `${slotLabel}${ref.kind || "product"}`), document.createTextNode(ref.filename || ref.id));
          tile.appendChild(cap);
          if (isLiveApp && ref.id) {
            const delBtn = makeEl("button", "", "×");
            delBtn.type = "button";
            delBtn.title = "Xóa ảnh S0 này khỏi dự án";
            delBtn.style.cssText = "position:absolute;top:6px;right:6px;width:24px;height:24px;border-radius:999px;border:none;background:rgba(44,30,23,0.78);color:#fff;font-size:15px;line-height:1;cursor:pointer;";
            delBtn.addEventListener("click", async (ev) => {
              ev.stopPropagation();
              if (!window.confirm(`Xóa ảnh ${ref.filename || ref.id} khỏi Kho S0?`)) return;
              delBtn.disabled = true;
              try {
                const res = await fetch("/api/workflow", {
                  method: "POST",
                  credentials: "same-origin",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "source.delete", projectId: activeProjectId, sourceId: ref.id })
                });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const pos = S0_REFS.findIndex((x) => x.id === ref.id);
                if (pos >= 0) S0_REFS.splice(pos, 1);
                s0TitleEl.textContent = `📸 Kho Ảnh Sản Phẩm Gốc S0 (${S0_REFS.length}/20)`;
                renderRefs();
                showToast("🗑️ Đã xóa ảnh S0");
              } catch (err) {
                delBtn.disabled = false;
                showToast(`⛔ Không xóa được: ${err?.message || "Lỗi"}`);
              }
            });
            tile.appendChild(delBtn);
          }
          if (isSafeImg(ref.dataUrl)) {
            tile.addEventListener("click", () => openCustomLightbox(ref.dataUrl, `Ảnh nguồn ${slotLabel}${ref.kind}: ${ref.filename || ref.id}`));
          }
          s0Gallery.appendChild(tile);
        });
      }

      aiGallery.replaceChildren();
      if (!AI_ASSETS.length) {
        aiGallery.appendChild(makeEl("p", "", "Chưa có mediaJob nào complete hoặc creative artifact đã tạo."));
      } else {
        AI_ASSETS.forEach((asset) => {
          const tile = makeEl("div", "cd-s0-tile");
          if (asset.mediaType === "image") {
            tile.appendChild(buildImgNode(asset.url, asset.modelId, "", asset.provenance));
            if (isSafeImg(asset.url)) {
              tile.addEventListener("click", () => openCustomLightbox(asset.url, asset.provenance, false));
            }
          } else if (asset.mediaType === "video" && isSafeImg(asset.url)) {
            const vid = document.createElement("video");
            vid.src = asset.url;
            vid.controls = true;
            vid.muted = true;
            vid.playsInline = true;
            vid.preload = "metadata";
            vid.style.cssText = "width:100%;height:150px;object-fit:cover;display:block;background:#1A1412;";
            tile.appendChild(vid);
          } else {
            tile.appendChild(makeEl("div", "cd-media-empty", `🎬 ${asset.mediaType.toUpperCase()} · ${asset.modelId || asset.provider}`));
          }
          const cap = makeEl("div", "cd-s0-cap");
          cap.append(makeEl("strong", "", asset.modelId || asset.provider), document.createTextNode(asset.provenance));
          tile.appendChild(cap);
          aiGallery.appendChild(tile);
        });
      }
    }

    stageGroup.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cd-stage]");
      if (!btn) return;
      state.stageFilter = btn.dataset.cdStage;
      stageGroup.querySelectorAll(".cd-chip").forEach((b) => b.classList.toggle("active", b === btn));
      renderBoard();
    });
    motGroup.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cd-concept-ref]");
      if (!btn) return;
      state.conceptFilter = btn.dataset.cdConceptRef;
      motGroup.querySelectorAll(".cd-chip").forEach((b) => b.classList.toggle("active", b === btn));
      renderBoard();
    });
    searchInput.addEventListener("input", (e) => {
      state.search = e.target.value || "";
      renderBoard();
    });

    btnJson.addEventListener("click", () => {
      dlFile(`${META.sku || "SKU"}-concepts-data.json`, JSON.stringify(DATA, null, 2), "application/json;charset=utf-8");
      showToast(`⬇ Đã xuất ${META.sku || "SKU"}-concepts-data.json`);
    });
    btnCsv.addEventListener("click", () => {
      const headers = ["ID", "HookID", "Concept", "Awareness", "Motivator", "Hook3s", "Meat", "CTA", "Voiceover", "ImagePrompt", "VideoPrompt", "Provenance"];
      const escCsv = (v) => `"${String(v ?? "").replace(/"/g, "\"\"")}"`;
      const rows = [headers.map(escCsv).join(",")];
      CONCEPTS.forEach((c) => {
        rows.push([c.id, c.hookId, c.conceptRef, c.awarenessStage, c.motivator, c.hook3s, c.meatScript, c.cta5, c.voiceover15s, c.imagePrompt, c.videoPrompt, c.sourceProvenance].map(escCsv).join(","));
      });
      dlFile(`${META.sku || "SKU"}-concepts-ads.csv`, `\uFEFF${rows.join("\r\n")}\r\n`, "text/csv;charset=utf-8");
      showToast(`⬇ Đã xuất ${META.sku || "SKU"}-concepts-ads.csv`);
    });

    renderBoard();
    renderStudio();
    renderRefs();
  }

  /* ============================================================================
     SOCIAL PLAN STUDIO — SELF-CONTAINED NATIVE DOM RENDERER
     (5 Views + Canvas 2D Sóng Sương Motif + LocalStorage Status Persistence)
     ============================================================================ */
  function mountSocialPlanStudio(root, data, opts = {}) {
    if (!root) return;
    const DATA = data && typeof data === "object" ? data : { brandMeta: {}, skuAllocation: [], channels: [], waves: [], hooks: [], shootList: [], promptAssets: [], calendar: [], motivators: [] };
    const META = DATA.brandMeta || {};
    const CALENDAR = Array.isArray(DATA.calendar) ? DATA.calendar : [];
    const CHANNELS = Array.isArray(DATA.channels) ? DATA.channels : [];
    const WAVES = Array.isArray(DATA.waves) ? DATA.waves : [];
    const SKUS = Array.isArray(DATA.skuAllocation) ? DATA.skuAllocation : [];
    const SHOOTS = Array.isArray(DATA.shootList) ? DATA.shootList : [];
    const HOOKS = Array.isArray(DATA.hooks) ? DATA.hooks : [];
    const PROMPTS = Array.isArray(DATA.promptAssets) ? DATA.promptAssets : [];
    const CAPTIONS_LIST = Array.isArray(opts.captions) && opts.captions.length ? opts.captions : (Array.isArray(DATA.captions) ? DATA.captions : []);
    const EDITED_VIDEOS = Array.isArray(opts.editedVideos) && opts.editedVideos.length ? opts.editedVideos : (Array.isArray(DATA.editedVideos) ? DATA.editedVideos : []);
    const PUBLISHING_PACK = Array.isArray(DATA.publishingPack) ? DATA.publishingPack : [];
    const isStandalone = Boolean(opts.standalone);

    const STORE_KEY = `social-plan-status:${META.sku || "default"}`;
    let statuses = {};
    try { statuses = JSON.parse(localStorage.getItem(STORE_KEY) || "{}"); } catch { statuses = {}; }
    const saveStatuses = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(statuses)); } catch {} };

    const state = {
      activeView: "calendar",
      waveFilter: "ALL",
      channelFilter: "ALL",
      roleFilter: "ALL",
      statusFilter: "ALL",
      hookSearch: "",
      selectedPromptIdx: 0,
      pubPackTab: {}
    };

    const isSafeImg = (src) => typeof src === "string" && (src.startsWith("data:image/") || src.startsWith("/") || (isStandalone && /^https?:\/\//i.test(src)));

    function makeEl(tag, cls, text) {
      const node = document.createElement(tag);
      if (cls) node.className = cls;
      if (text !== undefined) node.textContent = String(text);
      return node;
    }

    function highlightJsonFrag(obj) {
      const raw = JSON.stringify(obj === undefined ? {} : obj, null, 2) || "{}";
      const frag = document.createDocumentFragment();
      const re = /(\s+)|("(?:\\.|[^"\\])*")|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b|([{}\[\]:,])|([^\s"{}\[\]:,]+)/g;
      let m;
      while ((m = re.exec(raw)) !== null) {
        const [full, ws, str, num, boolNull] = m;
        if (ws) {
          frag.appendChild(document.createTextNode(ws));
        } else if (str) {
          const isKey = /^\s*:/.test(raw.slice(re.lastIndex));
          frag.appendChild(makeEl("span", isKey ? "json-key" : "json-str", str));
        } else if (num) {
          frag.appendChild(makeEl("span", "json-num", num));
        } else if (boolNull) {
          frag.appendChild(makeEl("span", "json-num", boolNull));
        } else {
          frag.appendChild(document.createTextNode(full));
        }
      }
      return frag;
    }

    function dlFile(filename, content, mime) {
      const url = URL.createObjectURL(new Blob([content], { type: mime }));
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 900);
    }

    root.classList.add("chl-sp-studio");
    root.replaceChildren();

    const frame = makeEl("div", "sp-app-frame");
    const brandText = String(META.brand || "TM").trim();
    const initials = brandText.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "TM";

    // Left Deep Plum Icon Rail
    const leftRail = makeEl("aside", "sp-left-rail");
    const railTop = makeEl("div", "sp-rail-top");
    const logoBtn = makeEl("div", "sp-brand-logo", initials);
    logoBtn.title = `${brandText} · Social Plan Studio`;
    logoBtn.addEventListener("click", () => switchView("calendar"));
    railTop.appendChild(logoBtn);

    const capTotalCount = CAPTIONS_LIST.length || PUBLISHING_PACK.reduce((sum, g) => sum + Object.keys(g.platforms || {}).length, 0);
    const viewDefs = [
      ["calendar", "📅", "Lịch đăng Calendar", CALENDAR.length],
      ["sku", "🎬", "SKU & Định mức", SKUS.length],
      ["channels", "📡", "Kênh & Waves", CHANNELS.length],
      ["shoot", "🪝", "Shoot List & Hooks", HOOKS.length],
      ["prompts", "🧩", "Prompt Assets", PROMPTS.length],
      ["captions", "✍️", "Gói Đăng Kênh (Caption + Media)", capTotalCount]
    ];
    const railBtns = new Map();
    viewDefs.forEach(([id, icon, tip, badgeCount]) => {
      const btn = makeEl("button", `sp-rail-btn${id === state.activeView ? " active" : ""}`);
      btn.type = "button";
      btn.dataset.tip = tip;
      btn.setAttribute("aria-label", tip);
      btn.textContent = icon;
      if (badgeCount > 0) btn.appendChild(makeEl("span", "sp-rail-badge", String(badgeCount)));
      btn.addEventListener("click", () => switchView(id));
      railTop.appendChild(btn);
      railBtns.set(id, btn);
    });

    const railBottom = makeEl("div", "sp-rail-bottom");
    const railJsonBtn = makeEl("button", "sp-rail-btn", "💾");
    railJsonBtn.type = "button";
    railJsonBtn.dataset.tip = "Xuất JSON Social Plan";
    const railCsvBtn = makeEl("button", "sp-rail-btn", "⬇");
    railCsvBtn.type = "button";
    railCsvBtn.dataset.tip = "Xuất CSV Lịch đăng";
    railBottom.append(railJsonBtn, railCsvBtn, makeEl("div", "sp-avatar-pill", initials));
    leftRail.append(railTop, railBottom);

    // Center Workspace
    const mainCol = makeEl("div", "sp-main-col");

    // Hero Banner with Canvas 2D Sóng Sương wave motif (100% offline-safe)
    const hero = makeEl("header", "sp-hero-banner");
    const heroCanvas = makeEl("canvas", "sp-hero-canvas");
    heroCanvas.setAttribute("aria-hidden", "true");
    const heroLeft = makeEl("div", "sp-hero-left");
    heroLeft.appendChild(makeEl("div", "sp-hero-eyebrow", `${brandText} · SKU ${META.sku || "SKU"} · SOCIAL PLAN STUDIO (OFFLINE)`));
    heroLeft.appendChild(makeEl("h1", "sp-hero-title", `${brandText} — ${META.product || "Social Plan"}`));

    const heroCta = makeEl("div", "sp-hero-cta-row");
    const btnGoSku = makeEl("button", "sp-btn-pill plum", "🎬 Xem Định Mức SKU");
    btnGoSku.type = "button";
    btnGoSku.addEventListener("click", () => switchView("sku"));
    const btnGoCaptions = makeEl("button", "sp-btn-pill plum", `✍️ Mở Gói Đăng Kênh (${capTotalCount} Caption)`);
    btnGoCaptions.type = "button";
    btnGoCaptions.addEventListener("click", () => switchView("captions"));
    const btnHeroCsv = makeEl("button", "sp-btn-pill", "⬇ Xuất CSV Lịch Đăng");
    btnHeroCsv.type = "button";
    heroCta.append(btnGoSku, btnGoCaptions, btnHeroCsv);
    heroLeft.appendChild(heroCta);

    const heroSteps = makeEl("div", "sp-hero-steps");
    [
      ["01 · CHIẾN LƯỢC", META.keyMessage || "Chưa có key message"],
      ["02 · ĐỐI CHỨNG", META.counterMessage || "Kiểm chứng thực tế từ nguồn thật"],
      ["03 · TRUNG THỰC", META.provenanceNote || "Không giả lập số liệu ROAS/CTR"]
    ].forEach(([num, txt]) => {
      const s = makeEl("div", "sp-h-step");
      s.append(makeEl("div", "num", num), makeEl("p", "", txt));
      heroSteps.appendChild(s);
    });
    heroLeft.appendChild(heroSteps);

    const heroStats = makeEl("div", "sp-hero-stats");
    const statSku = makeEl("div", "sp-h-stat");
    statSku.append(makeEl("div", "v", String(SKUS.length)), makeEl("div", "l", "SKU triển khai"));
    const statCh = makeEl("div", "sp-h-stat");
    statCh.append(makeEl("div", "v", String(CHANNELS.length)), makeEl("div", "l", "Kênh phân phối"));
    const statHooks = makeEl("div", "sp-h-stat");
    statHooks.append(makeEl("div", "v", String(HOOKS.length)), makeEl("div", "l", "Creative Hooks"));
    const statCal = makeEl("div", "sp-h-stat");
    statCal.append(makeEl("div", "v", String(CALENDAR.length)), makeEl("div", "l", "Lịch bài / Plans"));
    const statProg = makeEl("div", "sp-h-stat full");
    const progHead = document.createElement("div");
    progHead.style.cssText = "display:flex;justify-content:space-between;font-size:10.5px;font-weight:700;color:var(--ink-soft);margin-bottom:4px;";
    const progLbl = makeEl("span", "", "Đã đăng");
    const progVal = makeEl("span", "", `0/${CALENDAR.length}`);
    progHead.append(progLbl, progVal);
    const progBar = makeEl("div", "sp-pillar-bar");
    const progFill = makeEl("div", "sp-pillar-fill");
    progBar.appendChild(progFill);
    statProg.append(progHead, progBar);
    heroStats.append(statSku, statCh, statHooks, statCal, statProg);
    hero.append(heroCanvas, heroLeft, heroStats);

    // Views
    const viewPanels = {};
    ["calendar", "sku", "channels", "shoot", "prompts", "captions"].forEach((id) => {
      const sec = makeEl("section", `sp-view-panel${id === state.activeView ? " active" : ""}`);
      sec.dataset.spPanel = id;
      viewPanels[id] = sec;
    });

    // View 1: Calendar + Feed Grid
    const calToolbar = makeEl("div", "sp-filter-toolbar");
    const waveChipBar = makeEl("div", "sp-chip-bar");
    ["ALL", ...WAVES.map((w) => w.id)].forEach((wId) => {
      const c = makeEl("button", `sp-chip${wId === state.waveFilter ? " active" : ""}`, wId === "ALL" ? "Tất cả Waves" : wId);
      c.type = "button";
      c.dataset.spWave = wId;
      waveChipBar.appendChild(c);
    });
    const filterRight = document.createElement("div");
    filterRight.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;";
    const selChannel = makeEl("select", "sp-mini-select");
    selChannel.add(new Option("📡 Tất cả kênh", "ALL"));
    CHANNELS.forEach((ch) => selChannel.add(new Option(ch.name, ch.name)));
    const selRole = makeEl("select", "sp-mini-select");
    selRole.add(new Option("🎨 Tất cả vai trò (75/25)", "ALL"));
    selRole.add(new Option("⚡ Performance Craft (70–80%)", "performance"));
    selRole.add(new Option("🎨 Ultra-Creative Branding (20–30%)", "branding"));
    const selStatus = makeEl("select", "sp-mini-select");
    [
      ["ALL", "Tất cả trạng thái"],
      ["planned", "Kế hoạch"],
      ["filming", "Đang quay"],
      ["approved", "Đã duyệt"],
      ["published", "Đã đăng"]
    ].forEach(([v, l]) => selStatus.add(new Option(l, v)));
    filterRight.append(selChannel, selRole, selStatus);
    calToolbar.append(waveChipBar, filterRight);

    const calSplit = makeEl("div", "sp-cal-feed-split");
    const calCard = makeEl("div", "sp-card");
    const calKicker = makeEl("div", "sp-box-kicker");
    const calCountBadge = makeEl("span", "sp-pill-tag", "0 bài");
    calKicker.append(makeEl("span", "", "LỊCH TRIỂN KHAI THEO NGÀY (LƯU TRẠNG THÁI CỤC BỘ)"), calCountBadge);
    const calWrap = document.createElement("div");
    calWrap.style.overflowX = "auto";
    const calTable = makeEl("table", "sp-tbl");
    calTable.innerHTML = "<thead><tr><th>Ngày</th><th>Wave</th><th>Kênh</th><th>Asset / Variant</th><th>Hook</th><th>Trạng thái</th></tr></thead>";
    const calTbody = document.createElement("tbody");
    calTable.appendChild(calTbody);
    calWrap.appendChild(calTable);
    calCard.append(calKicker, calWrap);

    const feedCard = makeEl("div", "sp-card");
    const feedKicker = makeEl("div", "sp-box-kicker");
    const feedCountLbl = makeEl("span", "", `${CALENDAR.length} posts`);
    feedKicker.append(makeEl("span", "", "SOCIAL FEED GRID PREVIEW"), feedCountLbl);
    const igProfile = makeEl("div", "sp-ig-profile");
    const igHeader = makeEl("div", "sp-ig-header");
    const igTop = makeEl("div", "sp-ig-top-row");
    igTop.appendChild(makeEl("div", "sp-ig-avatar", initials));
    const igStats = makeEl("div", "sp-ig-stats");
    const s1 = document.createElement("div"); s1.append(makeEl("strong", "", String(CALENDAR.length)), document.createTextNode("Posts"));
    const s2 = document.createElement("div"); s2.append(makeEl("strong", "", `${SKUS.length} SKU`), document.createTextNode("Focus"));
    const s3 = document.createElement("div"); s3.append(makeEl("strong", "", `${CHANNELS.length} Kênh`), document.createTextNode("Channels"));
    igStats.append(s1, s2, s3);
    igTop.appendChild(igStats);
    igHeader.append(igTop, makeEl("strong", "", `${brandText} · ${META.sku || ""}`));
    const igGrid = makeEl("div", "sp-ig-grid");
    igProfile.append(igHeader, igGrid);
    feedCard.append(feedKicker, igProfile);
    calSplit.append(calCard, feedCard);
    viewPanels.calendar.append(calToolbar, calSplit);

    // View 2: SKU & Định mức
    const skuCard = makeEl("div", "sp-card");
    skuCard.appendChild(makeEl("h2", "", `Định Mức Sản Xuất (${SKUS.length} SKU)`));
    if (!SKUS.length) {
      skuCard.appendChild(makeEl("p", "", "Chưa có dữ liệu SKU."));
    } else {
      SKUS.forEach((s) => {
        const box = makeEl("div", "sp-item-box");
        const head = document.createElement("div");
        head.style.cssText = "display:flex;gap:12px;align-items:center;margin-bottom:8px;flex-wrap:wrap;";
        const thumbSrc = (DATA.skuThumbs && DATA.skuThumbs[s.sku]) || "";
        if (isSafeImg(thumbSrc)) {
          const img = document.createElement("img");
          img.src = thumbSrc;
          img.alt = s.sku;
          img.style.cssText = "width:54px;height:54px;border-radius:12px;object-fit:cover;border:1px solid var(--line);";
          head.appendChild(img);
        }
        const meta = document.createElement("div");
        meta.append(
          makeEl("strong", "", `${s.sku} · ${s.name}`),
          makeEl("div", "", `${s.wave} · Giá: ${s.priceText} · Video plans: ${s.videoMaster} · Ảnh S0: ${s.imageMaster}${s.aiGeneratedCount ? ` · Creative AI: ${s.aiGeneratedCount}` : ""}`)
        );
        head.appendChild(meta);
        box.appendChild(head);
        box.appendChild(makeEl("div", "", `Góc Video: ${(s.videoAngles || []).join(" | ") || "—"}`));
        if ((s.imageAngles || []).length) {
          box.appendChild(makeEl("div", "", `Selling Points: ${s.imageAngles.join(" · ")}`));
        }
        skuCard.appendChild(box);
      });
    }
    viewPanels.sku.appendChild(skuCard);

    // View 3: Channels & Waves
    const chGrid = makeEl("div", "sp-grid-2");
    const chBox = makeEl("div", "sp-card");
    chBox.appendChild(makeEl("h2", "", `Kênh Triển Khai (${CHANNELS.length})`));
    CHANNELS.forEach((c) => {
      const item = makeEl("div", "sp-item-box");
      item.append(makeEl("strong", "", `${c.name} (${c.group})`), makeEl("div", "", `${c.role} — ${c.status}`));
      chBox.appendChild(item);
    });
    const waveBox = makeEl("div", "sp-card");
    waveBox.appendChild(makeEl("h2", "", `Waves Chiến Dịch (${WAVES.length})`));
    WAVES.forEach((w) => {
      const item = makeEl("div", "sp-item-box");
      item.append(makeEl("strong", "", w.name), makeEl("div", "", `${w.focus} (${w.hooksCount} hooks)`));
      waveBox.appendChild(item);
    });
    chGrid.append(chBox, waveBox);
    viewPanels.channels.appendChild(chGrid);

    // View 4: Shoot List & Hooks
    const shootGrid = makeEl("div", "sp-grid-2");
    const shootBox = makeEl("div", "sp-card");
    shootBox.appendChild(makeEl("h2", "", `Shoot List (${SHOOTS.length})`));
    if (!SHOOTS.length) {
      shootBox.appendChild(makeEl("p", "", "Chưa có shoot list."));
    } else {
      SHOOTS.forEach((s) => {
        const item = makeEl("div", "sp-item-box");
        item.append(
          makeEl("strong", "", `${s.assetId} · ${s.variantId}`),
          makeEl("div", "", `Bối cảnh: ${s.setting}`),
          makeEl("div", "", `Action: ${s.action} (${s.scenesCount} cảnh)`)
        );
        if ((s.mustKeep || []).length) {
          item.appendChild(makeEl("small", "", `Giữ nguyên: ${s.mustKeep.join(" · ")}`));
        }
        shootBox.appendChild(item);
      });
    }
    const hookBox = makeEl("div", "sp-card");
    const hookHead = document.createElement("div");
    hookHead.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;";
    hookHead.appendChild(makeEl("h2", "", `Hooks & Motivators (${HOOKS.length})`));
    const hookSearch = makeEl("input", "sp-search-input");
    hookSearch.type = "search";
    hookSearch.placeholder = "Tìm hook...";
    hookHead.appendChild(hookSearch);
    const hookListEl = document.createElement("div");
    hookBox.append(hookHead, hookListEl);
    shootGrid.append(shootBox, hookBox);
    viewPanels.shoot.appendChild(shootGrid);

    // View 5: Prompt Assets
    const promptCard = makeEl("div", "sp-card");
    promptCard.appendChild(makeEl("h2", "", `Prompt Assets (${PROMPTS.length})`));
    const promptSplit = makeEl("div", "sp-prompt-split");
    const promptList = makeEl("div", "sp-prompt-list");
    const promptDetail = makeEl("div", "");
    promptSplit.append(promptList, promptDetail);
    promptCard.appendChild(promptSplit);
    viewPanels.prompts.appendChild(promptCard);

    mainCol.append(hero, viewPanels.calendar, viewPanels.sku, viewPanels.channels, viewPanels.shoot, viewPanels.prompts, viewPanels.captions);

    // Right Persistent Rail
    const rightRail = makeEl("aside", "sp-right-rail");
    const sideSummary = makeEl("div", "sp-side-card");
    sideSummary.append(
      makeEl("div", "sp-side-kicker", "TỔNG QUAN CHIẾN DỊCH"),
      makeEl("strong", "", `${brandText} · ${META.sku || "SKU"}`),
      makeEl("p", "", `${META.priceText || ""} · ${META.packaging || ""}`)
    );
    const sideProgress = makeEl("div", "sp-side-card");
    sideProgress.appendChild(makeEl("div", "sp-side-kicker", "TIẾN ĐỘ TRẠNG THÁI (CỤC BỘ)"));
    const sideBars = document.createElement("div");
    sideProgress.appendChild(sideBars);
    const sideMix = makeEl("div", "sp-side-card");
    const mixData = DATA.creativePortfolioMix || { performancePct: 75, brandingPct: 25, performanceCount: 0, brandingCount: 0 };
    sideMix.append(
      makeEl("div", "sp-side-kicker", "TASTE v6 · TỶ LỆ PERF / BRANDING"),
      makeEl("strong", "", `⚡ ${mixData.performancePct}% Performance · 🎨 ${mixData.brandingPct}% Branding`),
      makeEl("p", "", `${mixData.performanceCount} bài Performance Craft + ${mixData.brandingCount} bài Ultra-Creative Branding (khóa chuẩn 20–30% Branding giàu gu viral).`)
    );
    rightRail.append(sideSummary, sideMix, sideProgress);

    frame.append(leftRail, mainCol, rightRail);
    const spModal = makeEl("div", "sp-preview-modal");
    spModal.setAttribute("role", "dialog");
    spModal.setAttribute("aria-modal", "true");
    const spModalBox = makeEl("div", "sp-preview-box");
    const spModalHead = document.createElement("div");
    spModalHead.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:10px;";
    const spModalTitle = makeEl("strong", "", "");
    const spModalClose = makeEl("button", "sp-btn-pill", "✕ Đóng");
    spModalClose.type = "button";
    spModalHead.append(spModalTitle, spModalClose);
    const spModalMedia = document.createElement("div");
    const spModalMeta = makeEl("div", "", "");
    spModalMeta.style.cssText = "font-size:12px;color:#5E4B52;display:grid;gap:4px;";
    spModalBox.append(spModalHead, spModalMedia, spModalMeta);
    spModal.appendChild(spModalBox);
    function closeSpModal() {
      const v = spModalMedia.querySelector("video");
      if (v) v.pause();
      spModal.classList.remove("open");
    }
    function openSpModal(item) {
      spModalTitle.textContent = `Ngày ${item.dayNum} · ${item.assetId} (${item.channel})`;
      spModalMedia.replaceChildren();
      if (item.videoUrl && isSafeImg(item.videoUrl)) {
        const vid = document.createElement("video");
        vid.src = item.videoUrl;
        vid.controls = true;
        vid.playsInline = true;
        vid.preload = "metadata";
        if (isSafeImg(item.thumbUrl)) vid.poster = item.thumbUrl;
        spModalMedia.appendChild(vid);
      } else if (isSafeImg(item.thumbUrl)) {
        const img = document.createElement("img");
        img.src = item.thumbUrl;
        img.alt = item.assetId;
        spModalMedia.appendChild(img);
      }
      spModalMeta.replaceChildren(
        makeEl("div", "", `Hook: “${item.hookText}”`),
        makeEl("div", "", `Nguồn media: ${item.aiProvenance || "Chưa render AI"}`)
      );
      const rawUrl = item.videoUrl || (item.isAiGenerated ? item.thumbUrl : "");
      if (rawUrl && isSafeImg(rawUrl)) {
        const link = makeEl("a", "sp-asset-badge", item.videoUrl ? "🎬 Mở file video gốc ↗" : "✨ Mở file ảnh gốc ↗");
        link.href = rawUrl;
        link.target = "_blank";
        link.rel = "noreferrer";
        spModalMeta.appendChild(link);
      }
      spModal.classList.add("open");
    }
    spModalClose.addEventListener("click", closeSpModal);
    spModal.addEventListener("click", (e) => { if (e.target === spModal) closeSpModal(); });

    const toastEl = makeEl("div", "sp-toast");
    root.append(frame, spModal, toastEl);

    let toastTimer = null;
    function showToast(msg) {
      toastEl.textContent = msg;
      toastEl.classList.add("show");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2200);
      if (typeof opts.onToast === "function") opts.onToast(msg);
    }

    function copyText(text, label) {
      const val = String(text ?? "");
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val).then(() => showToast(`✅ Đã copy ${label}`)).catch(() => {});
      }
    }

    function switchView(nextView) {
      state.activeView = nextView;
      railBtns.forEach((btn, id) => btn.classList.toggle("active", id === nextView));
      Object.entries(viewPanels).forEach(([id, sec]) => sec.classList.toggle("active", id === nextView));
      if (nextView === "prompts") renderPrompts();
      if (nextView === "captions") renderCaptionsPanel();
    }

    function renderSideStatusBars() {
      const counts = { published: 0, approved: 0, filming: 0, planned: 0 };
      CALENDAR.forEach((item) => {
        const cur = statuses[item.variantId] || item.status || "planned";
        counts[cur] = (counts[cur] || 0) + 1;
      });
      const total = Math.max(1, CALENDAR.length);
      const pct = Math.round((counts.published / total) * 100);
      progVal.textContent = `${counts.published}/${CALENDAR.length} (${pct}%)`;
      progFill.style.width = `${pct}%`;

      sideBars.replaceChildren();
      [
        ["Đã đăng", counts.published, "#1F7A5A"],
        ["Đã duyệt", counts.approved, "#6C3D72"],
        ["Đang quay", counts.filming, "#B4690E"],
        ["Kế hoạch", counts.planned, "#8C6A5D"]
      ].forEach(([lbl, n, color]) => {
        const row = makeEl("div", "sp-pillar-row");
        const head = makeEl("div", "sp-pillar-lbl");
        head.append(makeEl("span", "", lbl), makeEl("strong", "", `${n}/${CALENDAR.length}`));
        const bar = makeEl("div", "sp-pillar-bar");
        const fill = makeEl("div", "sp-pillar-fill");
        fill.style.width = `${Math.round((n / total) * 100)}%`;
        fill.style.background = color;
        bar.appendChild(fill);
        row.append(head, bar);
        sideBars.appendChild(row);
      });
    }

    function renderCalendar() {
      calTbody.replaceChildren();
      igGrid.replaceChildren();
      const filtered = CALENDAR.filter((item) => {
        const cur = statuses[item.variantId] || item.status || "planned";
        if (state.waveFilter !== "ALL" && item.wave !== state.waveFilter) return false;
        if (state.channelFilter !== "ALL" && item.channel !== state.channelFilter) return false;
        if (state.roleFilter !== "ALL" && (item.portfolioRole || "performance") !== state.roleFilter) return false;
        if (state.statusFilter !== "ALL" && cur !== state.statusFilter) return false;
        return true;
      });
      calCountBadge.textContent = `${filtered.length}/${CALENDAR.length} bài`;
      feedCountLbl.textContent = `${filtered.length} posts`;

      if (!filtered.length) {
        const tr = document.createElement("tr");
        const td = makeEl("td", "", "Chưa có lịch bài khớp bộ lọc.");
        td.colSpan = 6;
        tr.appendChild(td);
        calTbody.appendChild(tr);
      } else {
        filtered.forEach((item) => {
          const cur = statuses[item.variantId] || item.status || "planned";
          const tr = document.createElement("tr");
          const tdDay = document.createElement("td"); tdDay.appendChild(makeEl("strong", "", `Ngày ${item.dayNum}`));
          const tdWave = document.createElement("td"); tdWave.appendChild(makeEl("span", "sp-pill-tag", item.wave));
          const tdCh = makeEl("td", "", item.channel);
          const tdAsset = document.createElement("td");
          const isBrandCal = item.portfolioRole === "branding";
          const rolePill = makeEl("span", "sp-pill-tag", isBrandCal ? `🎨 Branding · ${item.creativeArchetypeTag || "Taste v6"}` : `⚡ Perf · ${item.creativeArchetypeTag || "Craft"}`);
          rolePill.style.cssText = isBrandCal ? "background:#f3e8ff;color:#6b21a8;margin-top:4px;display:inline-block;" : "margin-top:4px;display:inline-block;";
          tdAsset.append(makeEl("code", "", item.assetId), document.createElement("br"), makeEl("small", "", item.variantId), document.createElement("br"), rolePill);
          if (item.videoUrl && isSafeImg(item.videoUrl)) {
            const vBadge = makeEl("a", "sp-asset-badge", "🎬 Video AI thật ↗");
            vBadge.href = item.videoUrl;
            vBadge.target = "_blank";
            vBadge.rel = "noreferrer";
            tdAsset.append(document.createElement("br"), vBadge);
          } else if (item.isAiGenerated && isSafeImg(item.thumbUrl)) {
            const iBadge = makeEl("a", "sp-asset-badge", "✨ Ảnh AI thật ↗");
            iBadge.href = item.thumbUrl;
            iBadge.target = "_blank";
            iBadge.rel = "noreferrer";
            tdAsset.append(document.createElement("br"), iBadge);
          }
          const tdHook = makeEl("td", "", item.hookText);
          const tdSt = document.createElement("td");
          const sel = makeEl("select", "sp-status-sel");
          [["planned", "Kế hoạch"], ["filming", "Đang quay"], ["approved", "Đã duyệt"], ["published", "Đã đăng"]].forEach(([v, l]) => sel.add(new Option(l, v, false, v === cur)));
          sel.addEventListener("change", () => {
            statuses[item.variantId] = sel.value;
            saveStatuses();
            renderCalendar();
          });
          tdSt.appendChild(sel);
          tr.append(tdDay, tdWave, tdCh, tdAsset, tdHook, tdSt);
          calTbody.appendChild(tr);

          const tile = makeEl("div", "sp-ig-tile");
          if (item.videoUrl && isSafeImg(item.videoUrl)) {
            const vid = document.createElement("video");
            vid.src = item.videoUrl;
            vid.muted = true;
            vid.playsInline = true;
            vid.preload = "metadata";
            if (isSafeImg(item.thumbUrl)) vid.poster = item.thumbUrl;
            tile.appendChild(vid);
            tile.appendChild(makeEl("span", "sp-ig-tile-badge", "▶ VIDEO"));
          } else if (isSafeImg(item.thumbUrl)) {
            const img = document.createElement("img");
            img.src = item.thumbUrl;
            img.alt = item.assetId;
            tile.appendChild(img);
            tile.appendChild(makeEl("span", `sp-ig-tile-badge${item.isAiGenerated ? "" : " is-s0"}`, item.isAiGenerated ? "✨ AI" : `S0 #${item.s0Index || 1}`));
          } else {
            tile.appendChild(makeEl("small", "", item.assetId));
          }
          tile.append(
            makeEl("span", "sp-ig-tile-ch", item.channel.slice(0, 8)),
            makeEl("span", "sp-ig-tile-date", `D${item.dayNum} · ${item.wave}`)
          );
          tile.addEventListener("click", () => openSpModal(item));
          igGrid.appendChild(tile);
        });
      }
      renderSideStatusBars();
    }

    function renderHooks() {
      hookListEl.replaceChildren();
      const q = state.hookSearch.trim().toLowerCase();
      const list = HOOKS.filter((h) => !q || `${h.id} ${h.awareness} ${h.text} ${h.concept}`.toLowerCase().includes(q));
      if (!list.length) {
        hookListEl.appendChild(makeEl("p", "", "Chưa có hook khớp bộ lọc."));
        return;
      }
      list.slice(0, 25).forEach((h) => {
        const item = makeEl("div", "sp-item-box");
        item.append(
          makeEl("code", "", `${h.id} · ${h.concept || "K1"}`),
          document.createTextNode(` [${h.awareness || "Problem Aware"}] `),
          makeEl("div", "", h.text)
        );
        hookListEl.appendChild(item);
      });
    }

    function renderPrompts() {
      promptList.replaceChildren();
      promptDetail.replaceChildren();
      if (!PROMPTS.length) {
        promptDetail.appendChild(makeEl("p", "", "Chưa có Prompt Asset nào từ Video Plan."));
        return;
      }
      if (state.selectedPromptIdx >= PROMPTS.length) state.selectedPromptIdx = 0;
      PROMPTS.forEach((p, idx) => {
        const b = makeEl("button", `sp-prompt-item${idx === state.selectedPromptIdx ? " active" : ""}`);
        b.type = "button";
        b.append(
          makeEl("strong", "", `${p.asset_id || `PLAN_${idx + 1}`}`),
          makeEl("div", "", `${p.variant_id || ""} · ${p.ratio || "9:16"} · ${p.duration_s || 15}s`)
        );
        b.addEventListener("click", () => {
          state.selectedPromptIdx = idx;
          renderPrompts();
        });
        promptList.appendChild(b);
      });
      const active = PROMPTS[state.selectedPromptIdx];
      const shell = makeEl("div", "sp-code-shell");
      const bar = makeEl("div", "sp-code-bar");
      const label = `${active.asset_id || "asset"} · ${active.variant_id || "plan"}.json`;
      const copyBtn = makeEl("button", "sp-btn-pill", "📋 Copy JSON");
      copyBtn.type = "button";
      copyBtn.addEventListener("click", () => copyText(JSON.stringify(active, null, 2), label));
      bar.append(makeEl("span", "sp-mono", label), copyBtn);
      const pre = makeEl("pre", "sp-code-pre sp-mono");
      const code = document.createElement("code");
      code.appendChild(highlightJsonFrag(active));
      pre.appendChild(code);
      shell.append(bar, pre);
      promptDetail.appendChild(shell);
    }

    waveChipBar.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-sp-wave]");
      if (!btn) return;
      state.waveFilter = btn.dataset.spWave;
      waveChipBar.querySelectorAll(".sp-chip").forEach((b) => b.classList.toggle("active", b === btn));
      renderCalendar();
    });
    selChannel.addEventListener("change", () => { state.channelFilter = selChannel.value; renderCalendar(); });
    selRole.addEventListener("change", () => { state.roleFilter = selRole.value; renderCalendar(); });
    selStatus.addEventListener("change", () => { state.statusFilter = selStatus.value; renderCalendar(); });
    hookSearch.addEventListener("input", (e) => { state.hookSearch = e.target.value || ""; renderHooks(); });

    const exportJson = () => {
      dlFile(`${META.sku || "SKU"}-social-plan.json`, JSON.stringify(DATA, null, 2), "application/json;charset=utf-8");
      showToast(`⬇ Đã xuất ${META.sku || "SKU"}-social-plan.json`);
    };
    const exportCsv = () => {
      const rows = [["Day", "Wave", "Channel", "SKU", "AssetID", "VariantID", "Hook", "Status"], ...CALENDAR.map((c) => [c.dayNum, c.wave, c.channel, c.sku, c.assetId, c.variantId, c.hookText, statuses[c.variantId] || c.status])];
      dlFile(`${META.sku || "SKU"}-social-plan.csv`, `\uFEFF${rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, "\"\"")}"`).join(",")).join("\r\n")}\r\n`, "text/csv;charset=utf-8");
      showToast(`⬇ Đã xuất ${META.sku || "SKU"}-social-plan.csv`);
    };
    railJsonBtn.addEventListener("click", exportJson);
    railCsvBtn.addEventListener("click", exportCsv);
    btnHeroCsv.addEventListener("click", exportCsv);

    // Pure Canvas 2D Sóng Sương animated wave motif (zero external CDN)
    (function initWaveMotif() {
      const ctx2d = heroCanvas.getContext("2d");
      if (!ctx2d) return;
      const reduced = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let t = 0;
      let rafId = 0;

      function drawFrame() {
        const w = heroCanvas.clientWidth || 600;
        const h = heroCanvas.clientHeight || 220;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (heroCanvas.width !== w * dpr || heroCanvas.height !== h * dpr) {
          heroCanvas.width = w * dpr;
          heroCanvas.height = h * dpr;
        }
        ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx2d.clearRect(0, 0, w, h);

        const waves = [
          { amp: 14, freq: 0.008, speed: 1.0, yBase: h * 0.52, color: "rgba(140, 106, 93, 0.14)" },
          { amp: 10, freq: 0.011, speed: -0.7, yBase: h * 0.66, color: "rgba(108, 61, 114, 0.11)" },
          { amp: 8, freq: 0.014, speed: 0.55, yBase: h * 0.78, color: "rgba(90, 118, 99, 0.10)" }
        ];
        waves.forEach((wv) => {
          ctx2d.beginPath();
          ctx2d.moveTo(0, h);
          for (let x = 0; x <= w; x += 12) {
            const y = wv.yBase + Math.sin(x * wv.freq + t * wv.speed) * wv.amp + Math.cos(x * wv.freq * 0.6 - t * 0.4) * (wv.amp * 0.45);
            ctx2d.lineTo(x, y);
          }
          ctx2d.lineTo(w, h);
          ctx2d.closePath();
          ctx2d.fillStyle = wv.color;
          ctx2d.fill();
        });
      }

      drawFrame();
      if (!reduced) {
        const loop = () => {
          if (!root.isConnected) return;
          t += 0.018;
          drawFrame();
          rafId = requestAnimationFrame(loop);
        };
        rafId = requestAnimationFrame(loop);
        root._spCancelAnim = () => cancelAnimationFrame(rafId);
      }
    })();

    function renderCaptionsPanel() {
      const mount = viewPanels.captions;
      if (!mount) return;
      if (!isStandalone && typeof window !== "undefined" && window.CaptionStudioUI && typeof window.CaptionStudioUI.renderSocialPublishPackPanel === "function") {
        window.CaptionStudioUI.renderSocialPublishPackPanel(mount, {
          projectId: META.projectId || opts.projectId || "",
          captions: CAPTIONS_LIST,
          editedVideos: EDITED_VIDEOS,
          projectMedia: opts.projectMedia || null,
          isStandalone: false
        });
        return;
      }

      // Self-contained offline fallback for standalone HTML exports
      mount.replaceChildren();
      const wrap = makeEl("div", "sp-pub-pack");
      const head = makeEl("div", "sp-pub-head");
      const hLeft = makeEl("div", "");
      hLeft.append(
        makeEl("h3", "sp-pub-title", "✍️ Gói Đăng Kênh (Caption 5 Nền Tảng + Media Đi Kèm)"),
        makeEl("p", "sp-pub-sub", "Chế độ HTML ngoại tuyến: bấm tab nền tảng để xem và sao chép nhanh caption + hashtag.")
      );
      head.append(hLeft, makeEl("span", "sp-pub-mcp-badge", "🔌 Sẵn sàng MCP Auto-Publish"));
      wrap.appendChild(head);

      const platOrder = ["tiktok", "facebook_reels", "instagram_reels", "shopee_video", "youtube_shorts"];
      const platLabels = {
        tiktok: "🎵 TikTok",
        facebook_reels: "📘 FB Reels",
        instagram_reels: "📸 IG Reels",
        shopee_video: "🛒 Shopee Video",
        youtube_shorts: "▶️ YT Shorts"
      };

      const groups = PUBLISHING_PACK.length ? PUBLISHING_PACK : (() => {
        const gMap = new Map();
        CAPTIONS_LIST.forEach((c) => {
          const k = String(c.videoId || c.conceptId || "GENERAL");
          if (!gMap.has(k)) gMap.set(k, { groupKey: k, videoId: c.videoId || "", conceptId: c.conceptId || "", skuCode: c.skuCode || "", title: c.conceptId || c.videoId || "Asset", posterUrl: "", mediaDownloadUrl: c.mediaDownloadUrl || "", mediaStreamUrl: c.mediaStreamUrl || "", platforms: {} });
          gMap.get(k).platforms[c.platform || "tiktok"] = c;
        });
        return Array.from(gMap.values());
      })();

      if (!groups.length) {
        wrap.appendChild(makeEl("div", "sp-card", "Chưa có caption trong gói xuất. Tạo bộ caption tại Tab 01 rồi xuất lại."));
        mount.appendChild(wrap);
        return;
      }

      groups.forEach((g) => {
        const plats = g.platforms || {};
        const avail = platOrder.filter((p) => Boolean(plats[p]));
        const curPlat = state.pubPackTab[g.groupKey] && plats[state.pubPackTab[g.groupKey]] ? state.pubPackTab[g.groupKey] : (avail[0] || "tiktok");
        state.pubPackTab[g.groupKey] = curPlat;

        const card = makeEl("div", "sp-pub-card");
        const left = makeEl("div", "sp-pub-media");
        if (isSafeImg(g.posterUrl)) {
          const img = document.createElement("img");
          img.className = "sp-pub-poster";
          img.src = g.posterUrl;
          img.alt = g.title || g.groupKey;
          left.appendChild(img);
        } else {
          left.appendChild(makeEl("div", "sp-pub-poster-placeholder", g.videoId ? `🎬 ${g.videoId}` : `💡 ${g.conceptId || "Concept"}`));
        }
        left.appendChild(makeEl("div", "sp-pub-media-title", g.title || g.groupKey));
        const tags = makeEl("div", "sp-pub-tags");
        if (g.conceptId) tags.appendChild(makeEl("span", "sp-pub-tag", g.conceptId));
        if (g.skuCode) tags.appendChild(makeEl("span", "sp-pub-tag", g.skuCode));
        left.appendChild(tags);

        const right = makeEl("div", "sp-pub-content");
        const tabs = makeEl("div", "sp-pub-tabs");
        platOrder.forEach((pid) => {
          const b = makeEl("button", `sp-pub-tab${curPlat === pid ? " is-active" : ""}${plats[pid] ? "" : " is-empty"}`, platLabels[pid] || pid);
          b.type = "button";
          b.disabled = !plats[pid];
          b.addEventListener("click", () => {
            state.pubPackTab[g.groupKey] = pid;
            renderCaptionsPanel();
          });
          tabs.appendChild(b);
        });
        right.appendChild(tabs);

        const cap = plats[curPlat];
        if (cap) {
          const fullText = cap.fullCaption || [cap.title, cap.hookLine, cap.bodyText, cap.ctaLine, (cap.hashtags || []).join(" ")].filter(Boolean).join("\n\n");
          const box = makeEl("div", "sp-pub-copybox");
          if (cap.title) box.appendChild(makeEl("strong", "", cap.title));
          if (cap.hookLine) box.appendChild(makeEl("div", "sp-pub-hook", cap.hookLine));
          if (cap.bodyText) box.appendChild(makeEl("div", "", cap.bodyText));
          if (cap.ctaLine) box.appendChild(makeEl("div", "", cap.ctaLine));
          if (Array.isArray(cap.hashtags) && cap.hashtags.length) box.appendChild(makeEl("div", "sp-pub-hashtags", cap.hashtags.join(" ")));
          right.appendChild(box);
          if (cap.publishingTipVi) right.appendChild(makeEl("div", "sp-pub-tip", `💡 ${cap.publishingTipVi}`));
          const cBtn = makeEl("button", "sp-btn-pill plum", "📋 Chép Caption + Hashtag");
          cBtn.type = "button";
          cBtn.addEventListener("click", () => copyText(fullText, `caption ${platLabels[curPlat] || curPlat}`));
          right.appendChild(cBtn);
        }
        card.append(left, right);
        wrap.appendChild(card);
      });
      mount.appendChild(wrap);
    }

    renderCalendar();
    renderHooks();
    renderPrompts();
    renderCaptionsPanel();
  }

  function compileConceptDetailHtml(data) {
    const jsonPayload = safeScriptJson(data);
    const title = escHtml(`${data.meta.brand} · ${data.meta.sku} — Concept Detail Studio`);
    const runtimeSource = mountConceptStudio.toString().replace(/<\/script>/gi, "<\\/script>");
    return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
  html, body { margin: 0; padding: 0; background: #FAF6F1; color: #2C1E17; }
  ${CONCEPT_STUDIO_CSS}
</style>
</head>
<body>
<div id="studio-root" class="chl-cd-studio"></div>
<script id="concept-data" type="application/json">${jsonPayload}</script>
<script>
(function(){
  const DATA = JSON.parse(document.getElementById('concept-data').textContent);
  const mount = ${runtimeSource};
  mount(document.getElementById('studio-root'), DATA, { standalone: true });
})();
</script>
</body>
</html>`;
  }

  function compileSocialPlanHtml(data) {
    const jsonPayload = safeScriptJson(data);
    const title = escHtml(`${data.brandMeta.brand} · ${data.brandMeta.sku} — Social Plan Studio`);
    const runtimeSource = mountSocialPlanStudio.toString().replace(/<\/script>/gi, "<\\/script>");
    return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title>
<style>
  html, body { margin: 0; padding: 0; background: #FAF5EF; color: #221A1E; }
  ${SOCIAL_PLAN_STUDIO_CSS}
</style>
</head>
<body>
<div id="studio-root" class="chl-sp-studio"></div>
<script id="social-plan-data" type="application/json">${jsonPayload}</script>
<script>
(function(){
  const DATA = JSON.parse(document.getElementById('social-plan-data').textContent);
  const mount = ${runtimeSource};
  mount(document.getElementById('studio-root'), DATA, { standalone: true });
})();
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
    ensureStudioStyles,
    mountConceptStudio,
    mountSocialPlanStudio,
    downloadFile
  };
})(globalThis);
