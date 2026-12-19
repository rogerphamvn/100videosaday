export const HANDOFF_VERSION = 'evg-creative-hooklab/1.0';
export const DEFAULT_EVG_APP_URL = 'https://evg-mkt-os-7q4x.web.zaka.live';

const SECRET_PATTERNS = [
  /sk-or-v1-[A-Za-z0-9_-]{12,}/u,
  /\bsk-[A-Za-z0-9_-]{20,}/u,
  /\br8_[A-Za-z0-9_-]{16,}/u,
  /\bfal_[A-Za-z0-9_:-]{16,}/u,
  /Bearer\s+[A-Za-z0-9._~+/=-]{16,}/u,
  /\b(?:OPENROUTER_API_KEY|FAL_KEY|REPLICATE_API_TOKEN|EVG_TOKEN|INTERNAL_PASSWORD)\s*[:=]\s*[^\s"']{6,}/u,
  /\bpassword\s*[:=]\s*[^\s"',}]+/iu
];

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function safeObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function cleanText(value, fallback = null) {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return trimmed ? trimmed : fallback;
}

function finiteNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatVndPrice(value) {
  const num = finiteNumber(value);
  if (num === null) return null;
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(num))} đ`;
}

function computeScoreAvg(score, fallback) {
  const explicit = finiteNumber(fallback);
  if (explicit !== null) return Math.round(explicit * 100) / 100;
  const obj = safeObject(score);
  const nums = ['S', 'C', 'O', 'R', 'E']
    .map((key) => finiteNumber(obj[key] ?? obj[key.toLowerCase()]))
    .filter((value) => value !== null);
  if (!nums.length) return null;
  return Math.round((nums.reduce((sum, item) => sum + item, 0) / nums.length) * 100) / 100;
}

function normalizeClaimList(items, textKeys, defaultTextKey) {
  return asArray(items).map((item) => {
    if (typeof item === 'string') {
      return { [defaultTextKey]: item.trim(), source: null };
    }
    const obj = safeObject(item);
    const label = textKeys.map((key) => cleanText(obj[key])).find(Boolean) || '';
    const source = cleanText(obj.source ?? obj.nguon ?? obj.evidence ?? obj.citation);
    return { [defaultTextKey]: label, source };
  }).filter((item) => item[defaultTextKey]);
}

function normalizeRtbList(items) {
  return asArray(items).map((item) => {
    if (typeof item === 'string') {
      return { rtb: item.trim(), benefit: null, source: null };
    }
    const obj = safeObject(item);
    const rtb = cleanText(obj.rtb ?? obj.reason ?? obj.fact ?? obj.claim);
    if (!rtb) return null;
    return {
      rtb,
      benefit: cleanText(obj.benefit ?? obj.loi_ich),
      source: cleanText(obj.source ?? obj.nguon)
    };
  }).filter(Boolean);
}

function normalizeImages(items) {
  return asArray(items)
    .map((item) => (typeof item === 'string' ? item.trim() : cleanText(item?.url ?? item?.src)))
    .filter(Boolean);
}

function normalizeMotivators(concepts) {
  return asArray(concepts).map((concept, index) => {
    const obj = safeObject(concept);
    return {
      id: cleanText(obj.id) || `K${index + 1}`,
      driver: cleanText(obj.driver ?? obj.dong_co),
      barrier: cleanText(obj.barrier ?? obj.rao_can),
      benefit: cleanText(obj.benefit ?? obj.loi_ich),
      mechanism: cleanText(obj.mechanism ?? obj.co_che_moi),
      anxiety_go: cleanText(obj.anxiety_go ?? obj.noi_lo ?? obj.anxiety),
      awareness: cleanText(obj.awareness ?? obj.tang_chu_dao),
      pain_ids: asArray(obj.pain_ids ?? obj.painIds).map((item) => String(item).trim()).filter(Boolean)
    };
  });
}

function normalizeHooks(hooksRaw) {
  const mapped = asArray(hooksRaw).map((item, index) => {
    const obj = safeObject(item);
    const score = obj.score && typeof obj.score === 'object' ? obj.score : null;
    const scoreAvg = computeScoreAvg(score, obj.score_avg ?? obj.scoreAvg);
    return {
      id: cleanText(obj.id) || `H${String(index + 1).padStart(2, '0')}`,
      concept: cleanText(obj.concept ?? obj.concept_id ?? obj.conceptId) || 'K1',
      type: cleanText(obj.type ?? obj.loai),
      text: cleanText(obj.text ?? obj.tu ?? obj.hook),
      verbal_style: cleanText(obj.verbal_style ?? obj.kieu_verbal),
      visual_style: cleanText(obj.visual_style ?? obj.kieu_visual),
      awareness: cleanText(obj.awareness ?? obj.tang) || 'Problem Aware',
      psychology: asArray(obj.psychology ?? obj.tam_ly).map((entry) => String(entry).trim()).filter(Boolean),
      pain_ids: asArray(obj.pain_ids ?? obj.painIds).map((entry) => String(entry).trim()).filter(Boolean),
      score,
      score_avg: scoreAvg,
      source: cleanText(obj.source ?? obj.nguon)
    };
  });
  mapped.sort((left, right) => (right.score_avg ?? -1) - (left.score_avg ?? -1));
  return mapped;
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

function buildNormalizedScenes(rawPlan, hookMap, meatMap, ctaMap) {
  const hookObj = hookMap.get(rawPlan.hook_id) || {};
  const meatObj = meatMap.get(rawPlan.meat_id) || {};
  const ctaObj = ctaMap.get(rawPlan.cta_id) || {};
  const mp = safeObject(rawPlan.megaprompt ?? rawPlan.megaPrompt ?? rawPlan);

  if (Array.isArray(rawPlan.scenes) && rawPlan.scenes.length > 0) {
    const existingSum = rawPlan.scenes.reduce((acc, scene) => acc + (finiteNumber(scene.duration_s) || 0), 0);
    if (existingSum >= 45 && existingSum <= 60) {
      let cursor = 0;
      const scenes = rawPlan.scenes.map((scene) => {
        const dur = round1(finiteNumber(scene.duration_s) || 5);
        const out = {
          role: cleanText(scene.role) || 'meat',
          t_start: round1(cursor),
          t_end: round1(cursor + dur),
          duration_s: dur,
          shot: cleanText(scene.shot),
          spoken: cleanText(scene.spoken),
          on_screen: cleanText(scene.on_screen)
        };
        cursor += dur;
        return out;
      });
      return { duration_s: round1(cursor), scenes };
    }
  }

  const beats = asArray(mp.meat_script?.beats ?? meatObj.beats ?? meatObj.bang_chung);
  const hookDur = 3;
  const contextDur = 6;
  const meatTotalDur = 30;
  const proofDur = 6;
  const ctaDur = 7;
  const totalDur = hookDur + contextDur + meatTotalDur + proofDur + ctaDur; // 52s

  const hookSpoken = cleanText(mp.hook_script ?? hookObj.text ?? hookObj.tu);
  const hookOnScreen = cleanText(mp.visual?.text_overlay?.[0]?.text) || hookSpoken;
  const contextSpoken = cleanText(
    (typeof beats[0] === 'string' ? beats[0] : beats[0]?.spoken ?? beats[0]?.noi_dung)
    ?? mp.scene?.subject_action
    ?? mp.scene?.setting
  );

  const meatBeats = beats.length > 0 ? beats.slice(0, 4) : [
    cleanText(asArray(meatObj.bang_chung).join('; ')) || cleanText(meatObj.noi_dung) || 'Demo sản phẩm trực tiếp theo nguồn thật'
  ];
  const singleBeatDur = round1(meatTotalDur / meatBeats.length);
  const scenes = [];
  let cursor = 0;

  scenes.push({
    role: 'hook',
    t_start: 0,
    t_end: hookDur,
    duration_s: hookDur,
    shot: cleanText(mp.visual?.shot?.[0] ?? hookObj.visual_style) || 'Cận cảnh sản phẩm thật',
    spoken: hookSpoken,
    on_screen: hookOnScreen
  });
  cursor += hookDur;

  scenes.push({
    role: 'context',
    t_start: cursor,
    t_end: cursor + contextDur,
    duration_s: contextDur,
    shot: cleanText(mp.scene?.setting ?? mp.visual?.shot?.[1]) || 'Bối cảnh sử dụng thật',
    spoken: contextSpoken,
    on_screen: cleanText(mp.scene?.setting)
  });
  cursor += contextDur;

  let meatAccum = 0;
  meatBeats.forEach((beat, idx) => {
    const dur = idx === meatBeats.length - 1 ? round1(meatTotalDur - meatAccum) : singleBeatDur;
    meatAccum += dur;
    const beatObj = typeof beat === 'string' ? { spoken: beat } : safeObject(beat);
    const spoken = cleanText(beatObj.spoken ?? beatObj.noi_dung ?? beatObj.action ?? beatObj.text)
      || (typeof beat === 'string' ? beat.trim() : null);
    scenes.push({
      role: 'meat',
      t_start: round1(cursor),
      t_end: round1(cursor + dur),
      duration_s: dur,
      shot: cleanText(beatObj.shot ?? mp.visual?.shot?.[2 + idx]) || 'Demo chi tiết sản phẩm',
      spoken,
      on_screen: cleanText(beatObj.on_screen) || spoken
    });
    cursor += dur;
  });

  const proofText = cleanText(asArray(meatObj.bang_chung).join(' · '))
    || cleanText(mp.proof ?? mp.reason_to_believe)
    || 'Đối chiếu thông số theo nguồn đã công bố';
  scenes.push({
    role: 'proof',
    t_start: round1(cursor),
    t_end: round1(cursor + proofDur),
    duration_s: proofDur,
    shot: cleanText(mp.visual?.shot?.[3]) || 'Cận nhãn và chứng cứ nguồn thật',
    spoken: proofText,
    on_screen: proofText
  });
  cursor += proofDur;

  const ctaParts = [
    cleanText(ctaObj.what ?? ctaObj.text ?? ctaObj.noi_dung),
    cleanText(ctaObj.why),
    cleanText(ctaObj.when),
    cleanText(ctaObj.next)
  ].filter(Boolean);
  const ctaText = ctaParts.length ? ctaParts.join(' · ') : cleanText(mp.cta_script) || 'Xem chi tiết sản phẩm trong giỏ hàng';
  scenes.push({
    role: 'cta',
    t_start: round1(cursor),
    t_end: round1(totalDur),
    duration_s: round1(totalDur - cursor),
    shot: 'Cận sản phẩm và thông tin ưu đãi',
    spoken: ctaText,
    on_screen: ctaText
  });

  return { duration_s: totalDur, scenes };
}

export function buildVideoPlan(artifacts = {}, sourceImages = [], hooks = []) {
  const promptsRaw = asArray(artifacts.prompts);
  const variantsRaw = asArray(artifacts.variants);
  const meatsRaw = asArray(artifacts.meats);
  const ctasRaw = asArray(artifacts.ctas);

  const hookMap = new Map(hooks.map((item) => [item.id, item]));
  const meatMap = new Map(meatsRaw.map((item, idx) => [cleanText(item?.id) || `M${idx + 1}`, safeObject(item)]));
  const ctaMap = new Map(ctasRaw.map((item, idx) => [cleanText(item?.id) || `C${idx + 1}`, safeObject(item)]));

  let fallbackFromVariants = false;
  let candidates = promptsRaw;
  if (!candidates.length && variantsRaw.length) {
    fallbackFromVariants = true;
    candidates = [...variantsRaw]
      .sort((left, right) => (finiteNumber(right?.uu_tien) ?? 0) - (finiteNumber(left?.uu_tien) ?? 0))
      .slice(0, 10);
  }

  const plans = candidates.map((raw, index) => {
    const obj = safeObject(raw);
    const mp = safeObject(obj.megaprompt ?? obj.megaPrompt ?? obj);
    const assetId = cleanText(obj.asset_id ?? obj.assetId) || `A${String(index + 1).padStart(2, '0')}`;
    const conceptId = cleanText(obj.concept_id ?? obj.conceptId ?? obj.concept) || null;
    const hookId = cleanText(obj.hook_id ?? obj.hookId ?? obj.hook) || null;
    const meatId = cleanText(obj.meat_id ?? obj.meatId ?? obj.meat) || null;
    const ctaId = cleanText(obj.cta_id ?? obj.ctaId ?? obj.cta) || null;
    const variantId = cleanText(obj.variant_id ?? obj.variantId)
      || `GD_${conceptId || 'K1'}_${hookId || 'H01'}_${meatId || 'M1'}_${ctaId || 'C1'}`;

    const normalized = buildNormalizedScenes({ ...obj, concept_id: conceptId, hook_id: hookId, meat_id: meatId, cta_id: ctaId }, hookMap, meatMap, ctaMap);
    const rawProductTruth = safeObject(mp.product_truth ?? obj.product_truth);
    const refImages = normalizeImages(rawProductTruth.ref_images);

    return {
      asset_id: assetId,
      variant_id: variantId,
      concept_id: conceptId,
      hook_id: hookId,
      meat_id: meatId,
      cta_id: ctaId,
      ratio: cleanText(mp.format?.ratio ?? obj.ratio) || '9:16',
      duration_s: normalized.duration_s,
      scene: safeObject(mp.scene ?? obj.scene),
      visual: safeObject(mp.visual ?? obj.visual),
      audio: safeObject(mp.audio ?? obj.audio),
      product_truth: {
        ref_images: refImages.length ? refImages : [...sourceImages],
        must_keep: asArray(rawProductTruth.must_keep).map((entry) => String(entry).trim()).filter(Boolean),
        forbidden_changes: asArray(rawProductTruth.forbidden_changes).map((entry) => String(entry).trim()).filter(Boolean)
      },
      negative: safeObject(obj.negative ?? obj.negative_prompt ?? obj.negativePrompt),
      scenes: normalized.scenes
    };
  });

  return {
    standard: '45-60s · 9:16 · hook 3s → context → meat/proof → CTA',
    fallbackFromVariants,
    plans
  };
}

export function convertEvgBundleToHandoff(bundle, options = {}) {
  const doc = safeObject(bundle);
  if (typeof doc.handoff_version === 'string' && doc.handoff_version.startsWith('evg-creative-hooklab/')) {
    return doc;
  }
  const project = safeObject(doc.project);
  const artifacts = safeObject(doc.artifacts);
  const intake = safeObject(artifacts.intake);
  const claimGap = safeObject(artifacts.claim_gap);
  const analysis = safeObject(artifacts.analysis);
  const concepts = asArray(artifacts.concepts);
  const hooksRaw = asArray(artifacts.hooks);

  const sku = cleanText(intake.sku ?? project.sku) || 'UNKNOWN-SKU';
  const name = cleanText(intake.ten ?? project.name) || sku;
  const priceVnd = finiteNumber(intake.gia_ban);
  const priceText = cleanText(intake.price_text) || formatVndPrice(priceVnd);
  const images = normalizeImages(intake.anh_sp);
  const hooks = normalizeHooks(hooksRaw);
  const videoPlan = buildVideoPlan(artifacts, images, hooks);

  const artifactsUsed = Object.keys(artifacts).filter((key) => artifacts[key] !== null && artifacts[key] !== undefined);
  const gaps = asArray(claimGap.gap).map((item) => {
    const obj = safeObject(item);
    return {
      gap: cleanText(obj.gap),
      reality: cleanText(obj.reality),
      we_can_serve: Boolean(obj.can_our_product_serve ?? obj.we_can_serve),
      our_evidence: cleanText(obj.our_evidence)
    };
  });

  const handoff = {
    handoff_version: HANDOFF_VERSION,
    generated_at: options.generatedAt || new Date().toISOString(),
    source: {
      app: cleanText(project.app) || 'EVG Growth OS v1.1',
      project_name: cleanText(project.name) || name,
      sku,
      category: cleanText(intake.loai ?? project.category),
      price: priceText,
      brief: cleanText(project.brief),
      app_url: cleanText(project.app_url) || DEFAULT_EVG_APP_URL
    },
    '01_nguon_that': {
      name,
      sku,
      category: cleanText(intake.loai),
      price_vnd: priceVnd,
      price_text: priceText,
      packaging: cleanText(intake.bao_bi),
      claims: normalizeClaimList(intake.cong_dung, ['claim', 'cong_dung', 'text'], 'claim'),
      selling_points: normalizeClaimList(intake.diem_ban, ['point', 'diem_ban', 'text'], 'point'),
      usps: asArray(intake.usps).map((item) => (typeof item === 'string' ? item.trim() : cleanText(item?.usp ?? item?.text))).filter(Boolean),
      rtbs: normalizeRtbList(intake.rtbs),
      proof: asArray(intake.proof).map((item) => String(item).trim()).filter(Boolean),
      legal: cleanText(intake.phap_ly),
      channels: asArray(intake.kenh).map((item) => String(item).trim()).filter(Boolean),
      flash_sale: intake.flash_sale === undefined ? null : Boolean(intake.flash_sale),
      images,
      unit_economics: intake.unit_economics && typeof intake.unit_economics === 'object' ? intake.unit_economics : null,
      brief: cleanText(project.brief)
    },
    '02_motivator': {
      key_message: cleanText(claimGap.key_message),
      counter_message: cleanText(claimGap.counter_message),
      reason_to_believe: asArray(claimGap.reason_to_believe).map((item) => String(item).trim()).filter(Boolean),
      gaps,
      consumer_benefits: asArray(analysis.consumer_benefits),
      motivators: normalizeMotivators(concepts)
    },
    '03_creative_hooks': {
      total: hooks.length,
      selected_top: hooks.slice(0, 15).map((item) => item.id),
      hooks
    },
    '04_video_plan': {
      standard: videoPlan.standard,
      plans: videoPlan.plans
    },
    provenance: {
      artifacts_used: artifactsUsed,
      note: 'Mọi trường truy vết được về artifact EVG gốc. Không bịa thêm số.'
    }
  };

  if (videoPlan.fallbackFromVariants) {
    handoff.provenance.variant_fallback = true;
  }
  return handoff;
}

function hasPriceMention(text) {
  if (typeof text !== 'string') return false;
  return /\b\d+(?:[.,]\d+)?\s*(?:k|đ|vnd|usd|\$)\b/iu.test(text) || /giá\s+\d+/iu.test(text);
}

export function evaluateHandoffGates(handoff) {
  const warnings = [];
  const errors = [];
  const sourceStep = safeObject(handoff?.['01_nguon_that']);
  const motivatorStep = safeObject(handoff?.['02_motivator']);
  const hookStep = safeObject(handoff?.['03_creative_hooks']);
  const videoStep = safeObject(handoff?.['04_video_plan']);

  // G-H1: 100% claim / selling_point / rtb have non-empty source
  const missingSourceItems = [
    ...asArray(sourceStep.claims).filter((item) => !cleanText(item?.source)),
    ...asArray(sourceStep.selling_points).filter((item) => !cleanText(item?.source)),
    ...asArray(sourceStep.rtbs).filter((item) => !cleanText(item?.source))
  ];
  const gh1Pass = missingSourceItems.length === 0;
  if (!gh1Pass) {
    warnings.push({
      code: 'N01',
      gate: 'G-H1',
      message: `${missingSourceItems.length} dòng claim/selling_point/RTB thiếu source.`
    });
  }

  // G-H2: >= 50 hooks, each has concept/awareness/score, selected_top up to 15, Unaware free of price
  const hooks = asArray(hookStep.hooks);
  const selectedTop = asArray(hookStep.selected_top);
  const invalidHooks = hooks.filter((item) => !cleanText(item?.concept) || !cleanText(item?.awareness) || (!item?.score && item?.score_avg == null));
  const unawareWithPrice = hooks.filter((item) => String(item?.awareness || '').toLowerCase() === 'unaware' && hasPriceMention(item?.text));
  if (hooks.length < 50) {
    warnings.push({
      code: 'H01',
      gate: 'G-H2',
      message: `Hiện có ${hooks.length}/50 hooks (ngưỡng chuẩn G-H2 là >= 50 hooks).`
    });
  }
  if (invalidHooks.length > 0) {
    warnings.push({
      code: 'H02',
      gate: 'G-H2',
      message: `${invalidHooks.length} hook thiếu concept, awareness hoặc score.`
    });
  }
  if (unawareWithPrice.length > 0) {
    errors.push({
      code: 'H03',
      gate: 'G-H2',
      message: `${unawareWithPrice.length} hook tầng Unaware có nhắc giá/số tiền.`
    });
  }
  const gh2Pass = hooks.length >= 50 && invalidHooks.length === 0 && selectedTop.length > 0 && unawareWithPrice.length === 0;

  // G-H3: Video plan duration 45-60s and every scene has spoken or on_screen
  const plans = asArray(videoStep.plans);
  let gh3Issues = 0;
  if (!plans.length) {
    gh3Issues += 1;
    warnings.push({ code: 'V02', gate: 'G-H3', message: 'Chưa có video plan 45–60s.' });
  }
  for (const plan of plans) {
    const scenes = asArray(plan?.scenes);
    const sumDur = scenes.reduce((acc, scene) => acc + (finiteNumber(scene?.duration_s) || 0), 0);
    if (sumDur < 45 || sumDur > 60 || (finiteNumber(plan?.duration_s) ?? 0) < 45 || (finiteNumber(plan?.duration_s) ?? 0) > 60) {
      gh3Issues += 1;
      warnings.push({
        code: 'V02',
        gate: 'G-H3',
        message: `Plan ${plan?.asset_id || plan?.variant_id || '?'} có tổng thời lượng ${Math.round(sumDur * 10) / 10}s ngoài khung 45–60s.`
      });
    }
    const emptyScenes = scenes.filter((scene) => !cleanText(scene?.spoken) && !cleanText(scene?.on_screen));
    if (emptyScenes.length > 0) {
      gh3Issues += 1;
      warnings.push({
        code: 'V03',
        gate: 'G-H3',
        message: `Plan ${plan?.asset_id || '?'} có ${emptyScenes.length} cảnh thiếu cả spoken và on_screen.`
      });
    }
  }
  const gh3Pass = plans.length > 0 && gh3Issues === 0;

  // G-H4: Product truth has must_keep + forbidden_changes + >=1 ref_images, and 01_nguon_that.images non-empty
  const sourceImages = asArray(sourceStep.images);
  if (!sourceImages.length) {
    warnings.push({
      code: 'N05',
      gate: 'G-H4',
      message: 'intake.anh_sp trống — bước 01 Nguồn thật chưa có ảnh sản phẩm.'
    });
  }
  const incompleteTruthPlans = plans.filter((plan) => {
    const pt = safeObject(plan?.product_truth);
    return !asArray(pt.ref_images).length || !asArray(pt.must_keep).length || !asArray(pt.forbidden_changes).length;
  });
  if (incompleteTruthPlans.length > 0) {
    warnings.push({
      code: 'V04',
      gate: 'G-H4',
      message: `${incompleteTruthPlans.length} video plan thiếu product_truth (ref_images / must_keep / forbidden_changes).`
    });
  }
  if (handoff?.provenance?.variant_fallback) {
    warnings.push({
      code: 'V01',
      gate: 'G-H3',
      message: 'Chưa có artifact prompts; đang fallback từ top 10 variants.'
    });
  }
  const gh4Pass = sourceImages.length > 0 && incompleteTruthPlans.length === 0;

  // G-H5: IDs consistent
  const motivatorIds = new Set(asArray(motivatorStep.motivators).map((item) => item?.id).filter(Boolean));
  const hookIds = new Set(hooks.map((item) => item?.id).filter(Boolean));
  const skuOk = Boolean(cleanText(handoff?.source?.sku) && handoff?.source?.sku === sourceStep.sku);
  const brokenRefs = plans.filter((plan) => {
    if (!cleanText(plan?.variant_id) || !cleanText(plan?.asset_id)) return true;
    if (plan.concept_id && motivatorIds.size > 0 && !motivatorIds.has(plan.concept_id)) return true;
    if (plan.hook_id && hookIds.size > 0 && !hookIds.has(plan.hook_id)) return true;
    return false;
  });
  if (!skuOk || brokenRefs.length > 0) {
    warnings.push({
      code: 'I01',
      gate: 'G-H5',
      message: 'SKU hoặc ID liên kết (concept_id / hook_id / variant_id / asset_id) chưa khớp.'
    });
  }
  const gh5Pass = skuOk && brokenRefs.length === 0;

  // G-H6: No secrets in handoff JSON
  const serialized = JSON.stringify(handoff || {});
  const leaked = SECRET_PATTERNS.some((pattern) => pattern.test(serialized));
  if (leaked) {
    errors.push({
      code: 'S01',
      gate: 'G-H6',
      message: 'Phát hiện chuỗi giống secret/API key trong gói handoff. Bị chặn theo cổng G-H6.'
    });
  }
  const gh6Pass = !leaked;

  const gates = {
    'G-H1': gh1Pass,
    'G-H2': gh2Pass,
    'G-H3': gh3Pass,
    'G-H4': gh4Pass,
    'G-H5': gh5Pass,
    'G-H6': gh6Pass
  };

  return {
    passed: Object.values(gates).every(Boolean) && errors.length === 0,
    safeToIngest: gh6Pass && errors.length === 0,
    gates,
    warnings,
    errors
  };
}

export function formatPasteText(handoff) {
  const s1 = safeObject(handoff?.['01_nguon_that']);
  const s2 = safeObject(handoff?.['02_motivator']);
  const s3 = safeObject(handoff?.['03_creative_hooks']);
  const s4 = safeObject(handoff?.['04_video_plan']);
  const topHooks = asArray(s3.hooks).filter((item) => asArray(s3.selected_top).includes(item.id));
  const lines = [
    '================ 01. NGUỒN THẬT (Product & Packaging) ================',
    `Tên: ${s1.name || '—'} | SKU: ${s1.sku || '—'} | Ngành: ${s1.category || '—'}`,
    `Giá: ${s1.price_text || '—'} | Bao bì: ${s1.packaging || '—'} | Kênh: ${asArray(s1.channels).join(', ') || '—'}`,
    'Claims:',
    ...asArray(s1.claims).map((c) => `- ${c.claim} [nguồn: ${c.source || 'CHỜ KIỂM CHỨNG'}]`),
    'Điểm bán:',
    ...asArray(s1.selling_points).map((p) => `- ${p.point} [nguồn: ${p.source || 'CHỜ KIỂM CHỨNG'}]`),
    `Ảnh thật (${asArray(s1.images).length}): ${asArray(s1.images).join(', ') || 'CHƯA CÓ'}`,
    '',
    '================ 02. MOTIVATOR (Nhu cầu & Use case) ==================',
    `Key message: ${s2.key_message || '—'}`,
    `Counter message: ${s2.counter_message || '—'}`,
    ...asArray(s2.motivators).map((m) => `- [${m.id}] Driver: ${m.driver || '—'} | Barrier: ${m.barrier || '—'} | Benefit: ${m.benefit || '—'} | Awareness: ${m.awareness || '—'}`),
    '',
    '================ 03. CREATIVE HOOKS (Taste có kiểm soát) =============',
    `Tổng hook: ${s3.total ?? 0} | Top chọn sẵn: ${asArray(s3.selected_top).join(', ')}`,
    ...(topHooks.length ? topHooks : asArray(s3.hooks).slice(0, 15)).map((h) => `- [${h.id} · ${h.concept} · ${h.awareness} · avg=${h.score_avg ?? '—'}] ${h.text || ''}`),
    '',
    '================ 04. VIDEO PLAN (45–60 giây) =========================',
    `Chuẩn: ${s4.standard || '45-60s'}`,
    ...asArray(s4.plans).map((p) => {
      const sceneLines = asArray(p.scenes).map((sc) => `   ${sc.t_start}-${sc.t_end}s [${sc.role}]: ${sc.spoken || sc.on_screen || '—'}`);
      return [`Plan ${p.asset_id} (${p.variant_id}) · ${p.ratio} · ${p.duration_s}s`, ...sceneLines].join('\n');
    })
  ];
  return `${lines.join('\n')}\n`;
}

export function formatGateReport(handoff, report) {
  const lines = [
    `BÁO CÁO CỔNG NGHIỆM THU CREATIVE HANDOFF v1`,
    `SKU: ${handoff?.source?.sku || '—'} | Generated: ${handoff?.generated_at || '—'}`,
    `Kết quả chung: ${report.passed ? 'PASS (6/6 cổng)' : 'CÓ CẢNH BÁO / CHẶN'}`,
    '',
    'Chi tiết cổng:',
    ...Object.entries(report.gates).map(([gate, ok]) => `- ${gate}: ${ok ? 'PASS' : 'FAIL'}`)
  ];
  if (report.errors.length) {
    lines.push('', 'Lỗi chặn (Errors):', ...report.errors.map((e) => `- [${e.code}] (${e.gate}) ${e.message}`));
  }
  if (report.warnings.length) {
    lines.push('', 'Cảnh báo (Warnings):', ...report.warnings.map((w) => `- [${w.code}] (${w.gate}) ${w.message}`));
  }
  return `${lines.join('\n')}\n`;
}

export function buildReverseEvgReview(handoff, reviewInput = {}) {
  const hooks = asArray(handoff?.['03_creative_hooks']?.hooks);
  const hookIndex = new Map(hooks.map((item) => [item.id, item]));
  const plans = asArray(handoff?.['04_video_plan']?.plans);
  const planByVariant = new Map(plans.map((item) => [item.variant_id, item]));

  const requestedIds = Array.isArray(reviewInput.approved_hook_ids)
    ? reviewInput.approved_hook_ids
    : asArray(handoff?.['03_creative_hooks']?.selected_top);
  const approvedHookIds = [...new Set(requestedIds.map((item) => String(item).trim()).filter((id) => hookIndex.has(id)))];

  const notesById = safeObject(reviewInput.hook_notes);
  const scoresById = safeObject(reviewInput.taste_scores);
  const hooksHooklab = approvedHookIds.map((hookId) => {
    const original = hookIndex.get(hookId);
    const tasteScore = finiteNumber(scoresById[hookId]) ?? original?.score_avg ?? null;
    const note = cleanText(notesById[hookId]) || null;
    return {
      hook_id: hookId,
      selected: true,
      taste_score: tasteScore,
      note
    };
  });

  const reviewedPlans = Array.isArray(reviewInput.video_plans) && reviewInput.video_plans.length
    ? reviewInput.video_plans
    : plans;

  const assetsPatch = reviewedPlans.map((plan) => {
    const orig = planByVariant.get(plan?.variant_id) || plan || {};
    return {
      asset_id: cleanText(plan?.asset_id ?? orig.asset_id),
      variant_id: cleanText(plan?.variant_id ?? orig.variant_id),
      status: cleanText(plan?.status) || 'approved',
      url: cleanText(plan?.url) || null,
      megaprompt: plan?.megaprompt || null,
      negative: plan?.negative || orig.negative || null
    };
  }).filter((item) => item.asset_id && item.variant_id);

  const reviewedAt = cleanText(reviewInput.reviewed_at) || new Date().toISOString();
  const reviewer = cleanText(reviewInput.reviewer) || 'team';

  return {
    handoff_id: cleanText(reviewInput.handoff_id) || null,
    sku: cleanText(handoff?.source?.sku) || null,
    reviewed_at: reviewedAt,
    reviewer,
    hooks_hooklab: hooksHooklab,
    hooklab_review: {
      approved_hook_ids: approvedHookIds,
      video_plans: reviewedPlans,
      reviewed_at: reviewedAt,
      reviewer
    },
    assets_patch: assetsPatch
  };
}
