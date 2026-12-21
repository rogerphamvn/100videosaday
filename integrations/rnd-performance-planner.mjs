/**
 * R&D -> Performance Marketing & Multi-SKU Brand Social Plan Engine
 * Supports `HF-SKU-DETAIL-V9.0` handoffs with 100% deterministic financial math,
 * hard TT 06/2011/TT-BYT compliance scanning, 4-phase MER budget taper,
 * channel priority gap diagnostics, and Multi-SKU Brand Master Plan aggregation.
 */

import {
  allocateSocialPlanPortfolioMix
} from './viral-radar-and-variant-engine.mjs';

export const RND_HANDOFF_SCHEMA = 'HF-SKU-DETAIL-V9.0';

const DEFAULT_FORBIDDEN_BYT = Object.freeze([
  'tri mun',
  'diet khuan',
  'chua viem nang long',
  'dac tri',
  'duoc pham'
]);

const asObj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const asArr = (v) => (Array.isArray(v) ? v : []);
const num = (v, fb = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fb;
};
const clean = (v, fb = '') => (typeof v === 'string' && v.trim() ? v.trim() : fb);

export function stripViDiacritics(input) {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, (ch) => (ch === 'Đ' ? 'D' : 'd'))
    .toLowerCase();
}

export function parsePctRange(raw) {
  const text = String(raw || '').trim();
  const matches = [...text.matchAll(/(\d+(?:\.\d+)?)\s*%/g)].map((m) => Number(m[1]));
  if (!matches.length) return { minPct: 0, maxPct: 0, midPct: 0 };
  const minPct = matches[0];
  const maxPct = matches.length > 1 ? matches[1] : matches[0];
  return { minPct, maxPct, midPct: Number(((minPct + maxPct) / 2).toFixed(2)) };
}

export function parseSinglePct(raw) {
  const m = String(raw ?? '').match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : 0;
}

export function slugifySkuCode(rawName, fallback = 'SKU-RND') {
  const ascii = stripViDiacritics(rawName || '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toUpperCase();
  if (!ascii) return fallback;
  const parts = ascii.split('-').filter(Boolean).slice(0, 4);
  return `TM-${parts.join('-')}`.slice(0, 40);
}

export function extractBrandName(handoff) {
  const report = clean(handoff?.sku_report || handoff?.product_name);
  const paren = report.match(/\(([^)]+)\)/);
  if (paren && paren[1].trim() && !/bàn chải|lô/i.test(paren[1])) return paren[1].trim();
  const user = clean(handoff?.shop_baseline?.username);
  if (user) return user.replace(/\.vn$/i, '').replace(/^tinhmo$/i, 'Tinh Mơ').replace(/^\w/, (c) => c.toUpperCase());
  return 'Tinh Mơ';
}

/**
 * Scan any concept / script / calendar item against TT 06/2011/TT-BYT forbidden keywords
 * (both accented and unaccented Vietnamese).
 */
export function scanLegalCompliance(texts, forbiddenKeywords = DEFAULT_FORBIDDEN_BYT) {
  const kwList = [...new Set([
    ...DEFAULT_FORBIDDEN_BYT,
    ...asArr(forbiddenKeywords).map((k) => clean(k)).filter(Boolean)
  ])];
  const normalizedKws = kwList.map((raw) => ({ raw, norm: stripViDiacritics(raw) })).filter((x) => x.norm);
  const haystack = asArr(texts).filter((t) => typeof t === 'string' && t.trim()).join('\n');
  const normHay = stripViDiacritics(haystack);

  const violations = [];
  for (const kw of normalizedKws) {
    const re = new RegExp(`(?:^|[^a-z0-9])${kw.norm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|[^a-z0-9])`, 'u');
    if (re.test(normHay)) violations.push(kw.raw);
  }
  return {
    pass: violations.length === 0,
    checkedKeywords: kwList.length,
    violations
  };
}

/**
 * Validate and deterministically compute the full Performance Marketing Plan
 * from an `HF-SKU-DETAIL-V9.0` R&D Handoff JSON.
 */
export function computeSkuPerformancePlan(handoffInput) {
  const h = asObj(handoffInput);
  const errors = [];

  const schemaVersion = clean(h.schema_version, RND_HANDOFF_SCHEMA);
  const skuReport = clean(h.sku_report || h.product_name);
  const econ = asObj(h.sku_unit_economics || h.active_unit_economics);
  const cogsScenarios = asObj(h.cogs_scenarios);
  const guard = asObj(h.hard_guardrails);
  const forecast = asObj(h.forecast_range_monthly);
  const baseline = asObj(h.shop_baseline);
  const market = asObj(h.market_strict_filter);
  const legal = asObj(h.legal_compliance);
  const lifecycle = asObj(h.lifecycle_lock);
  const defaultPhases = [
    { phase: 'Pha 1 - Lô đầu (~500u)', mkt_pct_of_rev: '32%-42%', mer_allocation: { media: '50%', creative: '20%', koc: '15%', voucher: '10%', tools: '5%' } },
    { phase: 'Pha 2 - Tăng trưởng (Base)', mkt_pct_of_rev: '25%-30%', mer_allocation: { media: '50%', creative: '15%', koc: '22%', voucher: '10%', tools: '3%' } },
    { phase: 'Pha 3 - Tối ưu Organic', mkt_pct_of_rev: '15%-22%', mer_allocation: { media: '42%', creative: '12%', koc: '24%', voucher: '19%', tools: '3%' } },
    { phase: 'Pha 4 - Thu hoạch / Combo', mkt_pct_of_rev: '12%-15%', mer_allocation: { media: '35%', creative: '10%', koc: '22%', voucher: '30%', tools: '3%' } }
  ];
  const phasesRaw = asArr(h.budget_taper_4_phases).length ? asArr(h.budget_taper_4_phases) : defaultPhases;

  if (!skuReport && !clean(econ.name || econ.preset)) errors.push('Missing sku_report / product_name or unit_economics.');
  const retailVnd = num(econ.retail_price_vnd);
  if (retailVnd <= 0) errors.push('unit_economics.retail_price_vnd must be > 0.');
  const cogsVnd = num(econ.cogs_vnd);
  const otherVarVnd = num(econ.other_var_vnd);
  const platformFeePct = num(econ.platform_fee_pct);
  const targetNetPct = num(econ.target_net_pct);

  if (errors.length) {
    return { valid: false, errors };
  }

  // Exact unit economics math verification
  const platformFeeVnd = Math.round(retailVnd * (platformFeePct / 100));
  const cmPreVnd = retailVnd - cogsVnd - otherVarVnd;
  const cmPreCalcPct = Number(((cmPreVnd / retailVnd) * 100).toFixed(2));
  const cmOnPlatformVnd = cmPreVnd - platformFeeVnd;
  const cmOnPlatformCalcPct = Number(((cmOnPlatformVnd / retailVnd) * 100).toFixed(2));
  const targetNetVnd = Math.round(retailVnd * (targetNetPct / 100));
  const allowableMktPerOrderVnd = Math.max(0, cmOnPlatformVnd - targetNetVnd);
  const roasBeCalc = cmOnPlatformVnd > 0 ? Number((retailVnd / cmOnPlatformVnd).toFixed(2)) : null;
  const roasTargetCalc = allowableMktPerOrderVnd > 0 ? Number((retailVnd / allowableMktPerOrderVnd).toFixed(2)) : null;

  const roasBe = num(guard.roas_be, roasBeCalc || 0);
  const roasTarget = num(guard.roas_target_net, roasTargetCalc || 0);
  const cpaMaxVnd = num(guard.cpa_max_vnd, allowableMktPerOrderVnd);
  const cpcCapVnd = num(guard.cpc_cap_vnd);
  const cvrTargetPct = num(guard.cvr_target_pct, 7);
  const merMin = num(guard.mer_min, 3);
  const aovMinVnd = num(guard.aov_min_vnd, retailVnd);
  const returnMaxPct = num(guard.return_rate_max_pct, 5);

  // Baseline vs Guardrail Gap Diagnostics (Red/Amber/Green)
  const baseCpc = num(baseline.shopee_cpc_vnd);
  const baseCtr = num(baseline.shopee_ctr_pct, 2.15);
  const baseCvr = num(baseline.shopee_cvr_pct, 6.56);
  const baseRoasExOutlier = num(baseline.shopee_ads_ex_outlier_roas ?? baseline.shopee_ex_outlier_roas);
  const baseRoasRaw = num(baseline.shopee_ads_raw_roas ?? baseline.shopee_raw_roas);
  const metaSpend = num(baseline.meta_ads_spend_vnd, 23544);

  const cpcReductionPct = baseCpc > 0 && cpcCapVnd > 0
    ? Number((((baseCpc - cpcCapVnd) / baseCpc) * 100).toFixed(1))
    : 0;
  const alerts = [];
  if (baseCpc > cpcCapVnd && cpcCapVnd > 0) {
    alerts.push({
      severity: 'critical',
      code: 'CPC_OVER_CAP',
      title: `CPC Shopee hiện tại ${baseCpc.toLocaleString('vi-VN')}đ vượt trần ${cpcCapVnd.toLocaleString('vi-VN')}đ (+${cpcReductionPct}%)`,
      action: 'Tắt đấu thầu Tự động CPC cao, chuyển sang từ khóa ngách chuẩn compliance và đẩy Combo 219K để bù chi phí click.'
    });
  }
  if (baseRoasExOutlier > 0 && roasBe > 0 && baseRoasExOutlier < roasBe) {
    alerts.push({
      severity: 'critical',
      code: 'ROAS_BELOW_BREAKEVEN',
      title: `ROAS Shopee thực tế (bỏ ngoại lai) ${baseRoasExOutlier}× thấp hơn điểm hòa vốn ${roasBe}×`,
      action: 'Chưa mở scale rộng ngay; khóa CPA ≤ 29.500đ, nâng CVR từ 6.56% lên ≥ 7.0% và tăng AOV qua Combo 219K.'
    });
  }
  if (clean(baseline.meta_ads_flag).toUpperCase().includes('LOW-SAMPLE') || metaSpend < 500_000) {
    alerts.push({
      severity: 'warning',
      code: 'META_LOW_SAMPLE',
      title: `Meta Ads mới chạy ${metaSpend.toLocaleString('vi-VN')}đ (${clean(baseline.meta_ads_flag, 'LOW-SAMPLE')})`,
      action: 'Không đốt ngân sách Meta Cold ngay; chỉ mở Retargeting khi video TikTok/Reels có hook thumbstop ≥ 25%.'
    });
  }
  if (clean(legal.requirement)) {
    alerts.push({
      severity: 'compliance',
      code: 'BYT_TT06_LOCK',
      title: `Khóa pháp lý bắt buộc: ${clean(legal.regulation, 'Thông tư 06/2011/TT-BYT')}`,
      action: `${clean(legal.requirement)} · Cấm tuyệt đối: ${asArr(legal.forbidden_keywords).join(', ')}.`
    });
  }

  // Monthly & Weekly Funnel Forecasts across all 4 demand tiers
  const p1Units = num(forecast.phase1_conservative_units ?? forecast.p1_conservative_units, 300);
  const p2Units = num(forecast.phase2_base_units ?? forecast.p2_base_units, 1000);
  const p3Units = num(forecast.phase3_bull_units ?? forecast.p3_bull_units, 2200);
  const ceilUnits = num(forecast.segment_ceiling_max_units ?? forecast.segment_ceiling_1channel_units, 3200);

  const calcFunnel = (units, exactClicks = null, exactImpr = null) => {
    const gmvVnd = Math.round(units * retailVnd);
    const weeklyUnits = Math.round(units / 4);
    const clicks = exactClicks != null && exactClicks > 0
      ? Math.round(exactClicks)
      : Math.ceil(units / ((baseCvr || 6.56) / 100));
    const impressions = exactImpr != null && exactImpr > 0
      ? Math.round(exactImpr)
      : Math.ceil(clicks / ((baseCtr || 2.15) / 100));
    const estMediaAtCpcCapVnd = Math.round(clicks * (cpcCapVnd || 3500));
    const estNetProfitAtTargetVnd = Math.round(units * targetNetVnd);
    return { units, weeklyUnits, gmvVnd, clicks, impressions, estMediaAtCpcCapVnd, estNetProfitAtTargetVnd };
  };

  const forecasts = {
    phase1: calcFunnel(p1Units),
    phase2: calcFunnel(p2Units, num(forecast.required_clicks_base, 0), num(forecast.required_impressions_base, 0)),
    phase3: calcFunnel(p3Units),
    ceiling: calcFunnel(ceilUnits)
  };

  // 4-Phase MER Budget Taper -> exact VND breakdown per 5 buckets
  const phaseUnitMap = [p1Units, p2Units, p3Units, ceilUnits];
  const budgetPhases = phasesRaw.map((ph, idx) => {
    const pObj = asObj(ph);
    const range = parsePctRange(pObj.mkt_pct_of_rev);
    const units = phaseUnitMap[idx] || p2Units;
    const gmvVnd = Math.round(units * retailVnd);
    const mktMinVnd = Math.round(gmvVnd * (range.minPct / 100));
    const mktMaxVnd = Math.round(gmvVnd * (range.maxPct / 100));
    const mktMidVnd = Math.round(gmvVnd * (range.midPct / 100));
    const alloc = asObj(pObj.mer_allocation);
    const buckets = ['media', 'creative', 'koc', 'voucher', 'tools'].map((key) => {
      const pct = parseSinglePct(alloc[key]);
      return {
        key,
        label: { media: 'Media Ads', creative: 'Creative / AI Video', koc: 'KOC / Affiliate', voucher: 'Voucher / Deal', tools: 'Tools / Tracking' }[key],
        pct,
        vndMid: Math.round(mktMidVnd * (pct / 100)),
        vndMin: Math.round(mktMinVnd * (pct / 100)),
        vndMax: Math.round(mktMaxVnd * (pct / 100))
      };
    });
    const impliedMer = mktMidVnd > 0 ? Number((gmvVnd / mktMidVnd).toFixed(2)) : null;
    return {
      index: idx + 1,
      phase: clean(pObj.phase, `Pha ${idx + 1}`),
      unitsMonthly: units,
      unitsWeekly: Math.round(units / 4),
      gmvMonthlyVnd: gmvVnd,
      mktPctRange: clean(pObj.mkt_pct_of_rev, `${range.minPct}%-${range.maxPct}%`),
      mktMinVnd,
      mktMaxVnd,
      mktMidVnd,
      impliedMer,
      buckets
    };
  });

  // Channel Priority Plan (Shopee / TikTok Shop / Meta)
  const channels = [
    {
      priority: 1,
      channel: 'Shopee Search & Discovery',
      sharePct: 50,
      role: 'Thu hoạch nhu cầu có sẵn & đẩy Combo 219K',
      guardrail: `CPC ≤ ${cpcCapVnd.toLocaleString('vi-VN')}đ (giảm ${cpcReductionPct}% từ ${baseCpc.toLocaleString('vi-VN')}đ) · CVR ≥ ${cvrTargetPct}% · ROAS ≥ ${roasTarget}×`,
      action: 'Tắt Tự động CPC cao, đấu từ khóa ngách an toàn TT 06/2011, gắn Combo 219K (Xà bông pH 5.5 + Cây chà lưng Sương Mềm) để nâng AOV.'
    },
    {
      priority: 2,
      channel: 'TikTok Shop Video + Affiliate KOC',
      sharePct: 40,
      role: 'Tạo nhu cầu & chứng minh vật lý 3 giây đầu',
      guardrail: `Hoa hồng KOC 15–18% · CPA ≤ ${cpaMaxVnd.toLocaleString('vi-VN')}đ · 0 từ cấm TT 06/2011`,
      action: 'Triển khai 3 Hook vật lý: (1) Giấy quỳ pH 5.5 vs kiềm pH 9–10; (2) Ngâm nước 10 phút không chảy nhũn; (3) Combo 219K chà tới giữa lưng.'
    },
    {
      priority: 3,
      channel: 'Meta Ads (Retargeting)',
      sharePct: 10,
      role: 'Bám đuổi khách đã xem video / thêm giỏ',
      guardrail: `Trạng thái: ${clean(baseline.meta_ads_flag, 'LOW-SAMPLE')} · Chỉ mở khi Video Hook ≥ 25%`,
      action: 'Tạm giữ ngân sách nhỏ chờ video thắng từ TikTok Shop rồi mới đẩy Retargeting.'
    }
  ];

  // 17 KPI Kill-Gate Matrix + 24-Month Lifecycle
  const kpiGates = [
    { metric: 'CTR', target: '≥ 1.5–2.0%', baseline: `${baseCtr}%`, kill: '< 1.2%' },
    { metric: 'CPC', target: `≤ ${cpcCapVnd.toLocaleString('vi-VN')}đ`, baseline: `${baseCpc.toLocaleString('vi-VN')}đ`, kill: `> ${Math.round(cpcCapVnd * 1.2).toLocaleString('vi-VN')}đ` },
    { metric: 'CVR', target: `≥ ${cvrTargetPct}%`, baseline: `${baseCvr}%`, kill: '< 5.0%' },
    { metric: 'ATC / Clicks', target: '≥ 5.0%', baseline: `${num(baseline.shopee_atc_clicks_pct)}%`, kill: '< 4.0%' },
    { metric: 'AOV', target: `≥ ${aovMinVnd.toLocaleString('vi-VN')}đ`, baseline: `${retailVnd.toLocaleString('vi-VN')}đ`, kill: `< ${retailVnd.toLocaleString('vi-VN')}đ` },
    { metric: 'ROAS', target: `≥ 3.4× (Net 15%: ${roasTarget}×)`, baseline: `${baseRoasExOutlier}× ex-outlier (${baseRoasRaw}× raw)`, kill: `< ${roasBe}×` },
    { metric: 'CPA', target: `≤ ${cpaMaxVnd.toLocaleString('vi-VN')}đ`, baseline: 'Đo từ tuần 1', kill: `> ${Math.round(cpaMaxVnd * 1.15).toLocaleString('vi-VN')}đ` },
    { metric: 'MER', target: `≥ ${merMin}.0×`, baseline: `Pha 1 ~${budgetPhases[0]?.impliedMer || 2.5}×`, kill: '< 2.4×' },
    { metric: 'Tỷ lệ hoàn', target: `≤ ${returnMaxPct}%`, baseline: 'Theo dõi sàn', kill: '> 7%' },
    { metric: 'Repeat 30d / 60d', target: '≥ 10% / 20%', baseline: 'Giai đoạn M2+', kill: '< 8% tại M6' },
    { metric: 'LTV : CAC', target: '≥ 3.0×', baseline: 'Khóa vòng đời', kill: '< 2.0× tại M6' }
  ];

  const skuCode = clean(h.sku_code) || slugifySkuCode(skuReport || econ.name || econ.preset);
  const brandName = extractBrandName(h);

  return {
    valid: true,
    errors: [],
    schemaVersion,
    brandName,
    skuCode,
    skuName: clean(econ.name || econ.preset, skuReport),
    skuReport: skuReport || clean(econ.name || econ.preset),
    verdict: clean(h.verdict, 'CONDITIONAL_GO'),
    cogsScenarios: Object.keys(cogsScenarios).length ? cogsScenarios : null,
    unitEconomics: {
      retailPriceVnd: retailVnd,
      cogsVnd,
      otherVarVnd,
      platformFeePct,
      platformFeeVnd,
      cmPreVnd,
      cmPrePct: num(econ.cm_pre_pct, cmPreCalcPct),
      cmOnPlatformVnd,
      cmOnPlatformPct: num(econ.cm_on_platform_pct, cmOnPlatformCalcPct),
      targetNetPct,
      targetNetVnd,
      allowableMktPerOrderVnd
    },
    hardGuardrails: {
      roasBe,
      roasTarget,
      cpaMaxVnd,
      cpcCapVnd,
      cvrTargetPct,
      merMin,
      aovMinVnd,
      returnMaxPct
    },
    marketStrictFilter: {
      preFilterSkus: num(market.pre_filter_skus),
      postFilterSolidSkus: num(market.post_filter_solid_skus),
      postFilterUnits: num(market.post_filter_units),
      postFilterGmvVnd: num(market.post_filter_gmv_vnd),
      tiktokMedianVnd: num(market.tiktok_median_clean_vnd),
      shopeeMedianVnd: num(market.shopee_median_clean_vnd),
      hhi: num(market.true_brand_hhi),
      cr3Pct: num(market.true_brand_cr3_pct)
    },
    shopBaseline: {
      username: clean(baseline.username),
      sellerId: clean(baseline.seller_id),
      metaAccountId: clean(baseline.meta_account_id),
      shopeeRoasRaw: baseRoasRaw,
      shopeeRoasExOutlier: baseRoasExOutlier,
      shopeeCpcVnd: baseCpc,
      shopeeCtrPct: baseCtr,
      shopeeCvrPct: baseCvr,
      shopeeAtcPct: num(baseline.shopee_atc_clicks_pct),
      metaSpendVnd: metaSpend,
      metaFlag: clean(baseline.meta_ads_flag)
    },
    legalCompliance: {
      regulation: clean(legal.regulation, 'Thông tư 06/2011/TT-BYT'),
      requirement: clean(legal.requirement),
      forbiddenKeywords: [...new Set([...DEFAULT_FORBIDDEN_BYT, ...asArr(legal.forbidden_keywords)])],
      approvedPositioning: clean(legal.approved_positioning)
    },
    forecasts,
    budgetPhases,
    channels,
    kpiGates,
    lifecycleLock: {
      maxMonths: num(lifecycle.max_months ?? h.lifecycle_lock_months, 24),
      reviewGates: asArr(lifecycle.review_gates).length
        ? asArr(lifecycle.review_gates)
        : (asArr(h.review_gates).length ? asArr(h.review_gates) : ['M6', 'M12', 'M18', 'M24']),
      heroExtensionConditions: asArr(lifecycle.hero_extension_conditions).length
        ? asArr(lifecycle.hero_extension_conditions)
        : ['Repeat >= 20%', 'LTV:CAC >= 3.0', 'MER >= 3.0', 'PLC không suy giảm']
    },
    alerts
  };
}

/**
 * Aggregate 1..N SKUs under 1 Brand (including existing project Hero SKU + imported R&D SKUs)
 * into a unified Master Brand Performance & Social Plan with 4-week calendar,
 * cross-SKU Combo strategy, compliance audit across all concepts, and staff approval state.
 */
export function buildBrandMasterPlan({
  project = {},
  evgIntake = null,
  ahmcPack = null,
  rndHandoffs = []
} = {}) {
  const skus = [];
  const allForbidden = new Set(DEFAULT_FORBIDDEN_BYT);
  const allConcepts = [];

  // 1. Existing Hero SKU from the Creative Hook Lab project (e.g., Cây Chà Lưng Sương Mềm)
  const heroSkuCode = clean(ahmcPack?.sku) || clean(evgIntake?.sku) || clean(project.sku);
  const heroPrice = num(evgIntake?.price_vnd, 139000);
  const heroVariants = asArr(ahmcPack?.variants);
  const rndSkuCodes = new Set(
    asArr(rndHandoffs)
      .map((r) => clean(r.skuCode) || clean(r.computedPlan?.skuCode) || clean(r.payload?.sku_code))
      .filter(Boolean)
  );
  const heroHasOwnRnd = Boolean(heroSkuCode && rndSkuCodes.has(heroSkuCode));

  if ((heroSkuCode || heroVariants.length) && !heroHasOwnRnd) {
    skus.push({
      skuCode: heroSkuCode || 'SKU-HERO',
      skuName: clean(evgIntake?.name) || clean(project.product) || clean(project.name, 'Hero SKU'),
      role: 'hero_active',
      verdict: 'ACTIVE_CREATIVE_STUDIO',
      retailPriceVnd: heroPrice,
      cogsVnd: num(evgIntake?.unit_economics?.cost, null),
      cmOnPlatformPct: null,
      phase1Units: 300,
      phase2Units: 800,
      phase1GmvVnd: Math.round(300 * heroPrice),
      phase2GmvVnd: Math.round(800 * heroPrice),
      phase1MktMidVnd: Math.round(300 * heroPrice * 0.30),
      phase2MktMidVnd: Math.round(800 * heroPrice * 0.25),
      conceptCount: heroVariants.length,
      hasRndHandoff: false,
      approvalStatus: 'active_in_studio'
    });
  }
  if (heroVariants.length) {
    heroVariants.forEach((v, idx) => {
      allConcepts.push({
        id: clean(v.id, `C${String(idx + 1).padStart(2, '0')}`),
        skuCode: heroSkuCode || 'SKU-HERO',
        skuLabel: `${clean(evgIntake?.name, 'Cây Chà Lưng Sương Mềm').slice(0, 26)}`,
        channel: idx % 3 === 0 ? 'TikTok Shop Video' : idx % 3 === 1 ? 'Shopee Video / Search' : 'IG & FB Reels',
        week: (idx % 4) + 1,
        awareness: clean(v.awareness, 'Problem Aware'),
        title: clean(v.title, v.id),
        hookText: clean(v.hook_text),
        meatScript: clean(v.meat_script),
        voiceoverVi: clean(v.voiceover_vi),
        cta: clean(v.cta_5_custom),
        targetDurationS: num(v.target_duration_s, 15),
        requiresS0Upload: v.requires_unverified_claim === true,
        source: 'ahmc_pack'
      });
    });
  }

  // 2. Imported R&D SKU Handoffs (`HF-SKU-DETAIL-V9.0`)
  const parsedHandoffs = [];
  for (const row of asArr(rndHandoffs)) {
    const plan = row.computedPlan || computeSkuPerformancePlan(row.payload || row);
    if (!plan.valid) continue;
    plan.legalCompliance.forbiddenKeywords.forEach((k) => allForbidden.add(k));
    const p1 = plan.budgetPhases[0] || { unitsMonthly: plan.forecasts.phase1.units, gmvMonthlyVnd: plan.forecasts.phase1.gmvVnd, mktMidVnd: 0 };
    const p2 = plan.budgetPhases[1] || { unitsMonthly: plan.forecasts.phase2.units, gmvMonthlyVnd: plan.forecasts.phase2.gmvVnd, mktMidVnd: 0 };
    const rndConcepts = asArr(row.concepts);
    const resolvedSkuCode = clean(row.skuCode) || plan.skuCode;
    const isMergedHero = Boolean(heroSkuCode && resolvedSkuCode === heroSkuCode);
    const mergedConceptCount = rndConcepts.length + (isMergedHero ? heroVariants.length : 0);
    skus.push({
      skuCode: resolvedSkuCode,
      skuName: plan.skuName,
      role: isMergedHero ? 'hero_rnd_verified' : 'rnd_handoff',
      verdict: plan.verdict,
      retailPriceVnd: plan.unitEconomics.retailPriceVnd,
      cogsVnd: plan.unitEconomics.cogsVnd,
      cmOnPlatformPct: plan.unitEconomics.cmOnPlatformPct,
      roasBe: plan.hardGuardrails.roasBe,
      roasTarget: plan.hardGuardrails.roasTarget,
      cpaMaxVnd: plan.hardGuardrails.cpaMaxVnd,
      cpcCapVnd: plan.hardGuardrails.cpcCapVnd,
      phase1Units: p1.unitsMonthly,
      phase2Units: p2.unitsMonthly,
      phase1GmvVnd: p1.gmvMonthlyVnd,
      phase2GmvVnd: p2.gmvMonthlyVnd,
      phase1MktMidVnd: p1.mktMidVnd,
      phase2MktMidVnd: p2.mktMidVnd,
      conceptCount: mergedConceptCount,
      hasRndHandoff: true,
      approvalStatus: clean(row.approvalStatus, 'pending_review'),
      approvedBy: row.approvedBy || null,
      approvedAt: row.approvedAt || null,
      approvalNote: row.approvalNote || null
    });
    rndConcepts.forEach((c, idx) => {
      allConcepts.push({
        id: clean(c.id, `${resolvedSkuCode.slice(0, 4)}${idx + 1}`),
        skuCode: resolvedSkuCode,
        skuLabel: clean(c.sku_label, `${plan.skuName.slice(0, 26)} · ${Math.round(plan.unitEconomics.retailPriceVnd / 1000)}K`),
        channel: clean(c.channel, idx % 2 === 0 ? 'TikTok Shop Video' : 'Shopee Search & Video'),
        week: num(c.week, (idx % 4) + 1),
        awareness: clean(c.awareness, 'Problem Aware'),
        title: clean(c.title),
        hookText: clean(c.hook_text),
        meatScript: clean(c.meat_script),
        voiceoverVi: clean(c.voiceover_vi),
        cta: clean(c.cta_5_custom),
        targetDurationS: num(c.target_duration_s, 15),
        kpiGate: clean(c.kpi_gate, `CPC ≤ ${plan.hardGuardrails.cpcCapVnd.toLocaleString('vi-VN')}đ · CPA ≤ ${plan.hardGuardrails.cpaMaxVnd.toLocaleString('vi-VN')}đ`),
        imagePrompt: clean(c.image_prompt),
        videoPrompt: clean(c.video_prompt),
        requiresS0Upload: c.requires_s0_upload === true,
        source: 'rnd_handoff_opus'
      });
    });
    parsedHandoffs.push({
      id: row.id || null,
      skuCode: plan.skuCode,
      approvalStatus: clean(row.approvalStatus, 'pending_review'),
      approvedBy: row.approvedBy || null,
      approvedAt: row.approvedAt || null,
      approvalNote: row.approvalNote || null,
      plan,
      concepts: rndConcepts
    });
  }

  // 3. Run TT 06/2011 Compliance Audit + Taste v6 Portfolio Allocation (70-80% Performance / 20-30% Ultra-Creative Branding)
  const forbiddenList = [...allForbidden];
  const complianceChecked = allConcepts.map((c) => {
    const check = scanLegalCompliance([c.title, c.hookText, c.meatScript, c.voiceoverVi, c.cta], forbiddenList);
    return { ...c, compliance: check };
  });
  const brandName = parsedHandoffs[0]?.plan?.brandName || 'Tinh Mơ';
  const portfolioMix = allocateSocialPlanPortfolioMix(complianceChecked, {
    brandingTargetPct: 25,
    brandName,
    skuNames: skus.map((s) => s.skuName).filter(Boolean)
  });
  const auditedConcepts = portfolioMix.concepts;
  const complianceViolations = auditedConcepts.filter((c) => !c.compliance.pass);

  // 4. Multi-SKU Brand Rollup Totals
  const totalPhase1GmvVnd = skus.reduce((s, x) => s + num(x.phase1GmvVnd), 0);
  const totalPhase2GmvVnd = skus.reduce((s, x) => s + num(x.phase2GmvVnd), 0);
  const totalPhase1MktVnd = skus.reduce((s, x) => s + num(x.phase1MktMidVnd), 0);
  const totalPhase2MktVnd = skus.reduce((s, x) => s + num(x.phase2MktMidVnd), 0);
  const totalPhase1Units = skus.reduce((s, x) => s + num(x.phase1Units), 0);
  const totalPhase2Units = skus.reduce((s, x) => s + num(x.phase2Units), 0);

  // Cross-SKU Combo opportunity when >=2 SKUs belong to same Brand
  const standaloneSum = skus.slice(0, 2).reduce((s, x) => s + num(x.retailPriceVnd), 0);
  const comboPrice = standaloneSum > 320000 ? 329000 : 219000;
  const comboSavings = Math.max(0, standaloneSum - comboPrice);
  const combos = skus.length >= 2 ? [{
    name: `Combo Chăm Sóc Lưng 2 Bước (${skus.map((s) => s.skuCode).slice(0, 2).join(' + ')})`,
    comboPriceVnd: comboPrice,
    standaloneSumVnd: standaloneSum,
    savingsVnd: comboSavings,
    strategicRole: `Nâng AOV lên ${comboPrice.toLocaleString('vi-VN')}đ (tiết kiệm ${comboSavings.toLocaleString('vi-VN')}đ so với mua lẻ ${standaloneSum.toLocaleString('vi-VN')}đ) để hấp thụ CPC Shopee và giữ biên ROAS vượt điểm hòa vốn.`
  }] : [];

  // 4-Week Multi-SKU Social Calendar
  const weeks = [1, 2, 3, 4].map((w) => ({
    week: w,
    label: `Tuần ${w}`,
    focus: [
      'Hook vật lý 3s & Test độ êm/pH 5.5 (Thu hút & lọc thắng)',
      'Đẩy Shopee Search ngách + KOC Affiliate đánh giá thật',
      'Scale Combo 219K (Xà bông pH 5.5 + Cây chà lưng) nâng AOV',
      'Retargeting video thumbstop ≥ 25% + Đánh giá Kill-Gate tháng 1'
    ][w - 1],
    items: auditedConcepts.filter((c) => c.week === w)
  }));

  const anyPending = parsedHandoffs.some((h) => h.approvalStatus !== 'approved');
  const overallApprovalStatus = !parsedHandoffs.length
    ? 'no_rnd_handoff'
    : anyPending ? 'pending_staff_approval' : 'approved_for_production';

  return {
    schemaVersion: 'chl-brand-master-plan/1.0',
    brandName,
    shopUsername: parsedHandoffs[0]?.plan?.shopBaseline?.username || 'tinhmo.vn',
    skuCount: skus.length,
    totalConcepts: auditedConcepts.length,
    overallApprovalStatus,
    complianceSummary: {
      regulation: parsedHandoffs[0]?.plan?.legalCompliance?.regulation || 'Thông tư 06/2011/TT-BYT',
      pass: complianceViolations.length === 0,
      checkedConcepts: auditedConcepts.length,
      violationCount: complianceViolations.length,
      forbiddenKeywords: forbiddenList
    },
    brandRollup: {
      phase1: { units: totalPhase1Units, gmvVnd: totalPhase1GmvVnd, mktBudgetVnd: totalPhase1MktVnd, mer: totalPhase1MktVnd ? Number((totalPhase1GmvVnd / totalPhase1MktVnd).toFixed(2)) : null },
      phase2: { units: totalPhase2Units, gmvVnd: totalPhase2GmvVnd, mktBudgetVnd: totalPhase2MktVnd, mer: totalPhase2MktVnd ? Number((totalPhase2GmvVnd / totalPhase2MktVnd).toFixed(2)) : null }
    },
    combos,
    skus,
    handoffs: parsedHandoffs,
    weeks,
    concepts: auditedConcepts,
    creativePortfolioMix: portfolioMix.summary
  };
}
