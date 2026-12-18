import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  buildBrandMasterPlan,
  computeSkuPerformancePlan,
  scanLegalCompliance
} from '../integrations/rnd-performance-planner.mjs';

const handoff = JSON.parse(fs.readFileSync('c:/Users/admin/Downloads/_marketing_json_handoff_demo/hf_sku_detail_v90_xa_bong_mun_lung_handoff.json', 'utf8'));
const brushHandoff = JSON.parse(fs.readFileSync('data/hf_sku_detail_v90_cay_cha_lung_suong_mem_handoff.json', 'utf8'));
const xbConcepts = JSON.parse(fs.readFileSync('data/tinhmo-xabong-ph55-concepts.json', 'utf8'));
const smPack = JSON.parse(fs.readFileSync('data/suong-mem-radar-ahmc-pack-v2.json', 'utf8'));

// 1. Exact financial math on real HF-SKU-DETAIL-V9.0 handoff
const plan = computeSkuPerformancePlan(handoff);
assert.equal(plan.valid, true, `Expected valid plan, got errors: ${plan.errors.join('; ')}`);
assert.equal(plan.brandName, 'Tinh Mo');
assert.equal(plan.unitEconomics.retailPriceVnd, 149000);
assert.equal(plan.unitEconomics.cmPreVnd, 104000);
assert.equal(plan.unitEconomics.cmOnPlatformVnd, 51850);
assert.equal(plan.unitEconomics.allowableMktPerOrderVnd, 29500);
assert.equal(plan.hardGuardrails.roasBe, 2.87);
assert.equal(plan.hardGuardrails.roasTarget, 5.05);
assert.equal(plan.forecasts.phase1.gmvVnd, 44_700_000);
assert.equal(plan.forecasts.phase2.gmvVnd, 149_000_000);
assert.equal(plan.forecasts.phase2.clicks, 14802);
assert.equal(plan.forecasts.phase2.impressions, 688465);
assert.equal(plan.budgetPhases.length, 4);
assert.ok(plan.alerts.some((a) => a.code === 'CPC_OVER_CAP'), 'Must flag CPC 5480 > 3500 cap');
assert.ok(plan.alerts.some((a) => a.code === 'ROAS_BELOW_BREAKEVEN'), 'Must flag ROAS ex-outlier 2.57 < BE 2.87');
assert.ok(plan.alerts.some((a) => a.code === 'META_LOW_SAMPLE'), 'Must flag Meta LOW-SAMPLE');

// 2. TT 06/2011 Compliance Scanner catches BOTH accented & unaccented forbidden terms
const badScan = scanLegalCompliance(['Xà bông trị mụn lưng diệt khuẩn đặc trị viêm nang lông'], plan.legalCompliance.forbiddenKeywords);
assert.equal(badScan.pass, false);
assert.ok(badScan.violations.length >= 3);

// 3. All 6 Opus 5.5 XB concepts pass TT 06/2011 100%
assert.equal(xbConcepts.variants.length, 6);
for (const v of xbConcepts.variants) {
  const chk = scanLegalCompliance([v.title, v.hook_text, v.meat_script, v.voiceover_vi, v.cta_5_custom], plan.legalCompliance.forbiddenKeywords);
  assert.equal(chk.pass, true, `Concept ${v.id} violated TT 06/2011: ${chk.violations.join(', ')}`);
}

// 4. Multi-SKU Brand Master Plan rollup (Hero Cây Chà Lưng + R&D Xà Bông pH 5.5)
const master = buildBrandMasterPlan({
  project: { id: 'proj_9c5ae97b', name: 'Tinh Mơ Brand Workspace', product: 'Cây Chà Lưng Sương Mềm' },
  evgIntake: { sku: 'TM-SUONGMEM-PRO', name: 'Cây Chà Lưng Sương Mềm Tinh Mơ', price_vnd: 139000 },
  ahmcPack: smPack,
  rndHandoffs: [{ id: 'rnd_test', skuCode: 'TM-XABONG-PH55', payload: handoff, computedPlan: plan, concepts: xbConcepts.variants, approvalStatus: 'pending_review' }]
});

assert.equal(master.skuCount, 2);
assert.equal(master.totalConcepts, 18); // 12 Cây Chà Lưng + 6 Xà Bông pH 5.5
assert.equal(master.complianceSummary.pass, true);
assert.equal(master.complianceSummary.violationCount, 0);
assert.equal(master.combos.length, 1);
assert.equal(master.combos[0].comboPriceVnd, 219000);
assert.equal(master.combos[0].savingsVnd, 69000);
assert.equal(master.overallApprovalStatus, 'pending_staff_approval');

// 5. Dual R&D Handoff Merge (Hero TM-SUONGMEM-PRO + TM-XABONG-PH55) — zero duplicate SKUs
const brushPlan = computeSkuPerformancePlan(brushHandoff);
assert.equal(brushPlan.valid, true);
assert.equal(brushPlan.unitEconomics.retailPriceVnd, 253000);
assert.equal(brushPlan.unitEconomics.cogsVnd, 77976);
assert.equal(brushPlan.unitEconomics.cmPrePct, 68.39);
assert.equal(brushPlan.unitEconomics.allowableMktPerOrderVnd, 46524);
assert.equal(brushPlan.hardGuardrails.roasBe, 2.99);
assert.equal(brushPlan.hardGuardrails.roasTarget, 5.44);

const dualMaster = buildBrandMasterPlan({
  project: { id: 'proj_9c5ae97b', name: 'Tinh Mơ Brand Workspace', product: 'Cây Chà Lưng Sương Mềm' },
  evgIntake: { sku: 'TM-SUONGMEM-PRO', name: 'Cây Chà Lưng Sương Mềm Tinh Mơ', price_vnd: 253000 },
  ahmcPack: smPack,
  rndHandoffs: [
    { id: 'rnd_brush', skuCode: 'TM-SUONGMEM-PRO', payload: brushHandoff, computedPlan: brushPlan, concepts: [], approvalStatus: 'pending_review' },
    { id: 'rnd_soap', skuCode: 'TM-XABONG-PH55', payload: handoff, computedPlan: plan, concepts: xbConcepts.variants, approvalStatus: 'pending_review' }
  ]
});
assert.equal(dualMaster.skuCount, 2, 'Hero SKU must merge cleanly with its own R&D handoff without duplicating');
assert.equal(dualMaster.totalConcepts, 18);
assert.equal(dualMaster.skus.find((s) => s.skuCode === 'TM-SUONGMEM-PRO').conceptCount, 12);
assert.equal(dualMaster.skus.find((s) => s.skuCode === 'TM-XABONG-PH55').conceptCount, 6);
assert.equal(dualMaster.complianceSummary.pass, true);
assert.equal(dualMaster.combos[0].comboPriceVnd, 329000);
assert.equal(dualMaster.combos[0].savingsVnd, 73000);

console.log('RND_PERFORMANCE_PLANNER_TEST_OK', {
  skus: dualMaster.skuCount,
  concepts: dualMaster.totalConcepts,
  compliancePass: dualMaster.complianceSummary.pass,
  phase1BrandGmvVnd: dualMaster.brandRollup.phase1.gmvVnd,
  phase2BrandGmvVnd: dualMaster.brandRollup.phase2.gmvVnd,
  comboPriceVnd: dualMaster.combos[0].comboPriceVnd,
  comboSavingsVnd: dualMaster.combos[0].savingsVnd
});
