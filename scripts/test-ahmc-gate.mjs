import assert from 'node:assert/strict';
import { evaluateAhmcPack } from '../integrations/ahmc-gate.mjs';

const intake = { name: 'Sương Mềm Pro — Cây chà lưng', sku: 'TM-SUONGMEM-PRO', price_vnd: 139000, price_text: '139.000 đ (Chuẩn) · 169.000 đ (Pro)', claims: [{ claim: 'Lông 0.08mm', source: 'QC' }] };
const visualHooks = ['demonstration cut', 'before/after split', 'pattern-interrupt frame-1', 'hands-only POV', 'unboxing + ASMR', 'price reveal'];
const tiers = ['Unaware', 'Problem Aware', 'Solution Aware', 'Product Aware', 'Most Aware', 'Problem Aware'];

function basePack() {
  return {
    pack_version: 'chl-ahmc-concept-pack/1.0',
    skill: 'ad-hook-meat-cta-engine@1.1-hub',
    sku: 'TM-SUONGMEM-PRO',
    product_truth: {
      identity: 'one-piece bamboo bath brush',
      dimensions: { total_length_cm: 41, head_length_cm: 11.5, handle_to_head_ratio: 2.8 },
      use_orientation: { contactFace: 'bristles', oppositeFace: 'smooth bamboo', cameraSees: '3/4', failCondition: 'double-sided' },
      must_keep: ['white ring'], forbidden_changes: ['short handle']
    },
    concepts: [
      { id: 'K1', dong_co: 'bảo vệ da', rao_can: 'rát', loi_ich: 'êm', anxiety_go: 'demo', goc_mo: 'demo' },
      { id: 'K2', dong_co: 'giá trị', rao_can: 'đắt', loi_ich: 'tiết kiệm', anxiety_go: 'bảng giá', goc_mo: 'uu dai' },
      { id: 'K3', dong_co: 'nghi thức spa', rao_can: 'trơn tay', loi_ich: 'thư giãn', anxiety_go: 'demo tay ướt', goc_mo: 'cam xuc' }
    ],
    meats: [
      { id: 'M1', format: 'demonstration', chat_lieu: ['problem', 'solution'], bang_chung: ['QC cà chua'] },
      { id: 'M2', format: 'educational', chat_lieu: ['offer'], bang_chung: ['giá 139.000'] },
      { id: 'M3', format: 'story', chat_lieu: ['product'], bang_chung: ['S0 ảnh thật'] }
    ],
    ctas: [
      { id: 'C1', what: 'Bấm giỏ', why: 'êm', when: '30 ngày', easy: '1 chạm', next: 'giao hộp' },
      { id: 'C2', what: 'Comment', why: 'link', when: '30 ngày', easy: '1 từ', next: 'DM' }
    ],
    variants: visualHooks.map((vh, i) => ({
      id: `C0${i + 1}`, concept: ['K1', 'K2', 'K3'][i % 3], hook_id: `H0${i + 1}`,
      hook_text: i === 0 ? 'Bạn có để ý góc nhà tắm?' : `Hook khác biệt số ${i + 1}`,
      visual_hook: vh, visual_family: `family ${i + 1}`, awareness: tiers[i], meat_id: ['M1', 'M2', 'M3'][i % 3], cta_id: i % 2 ? 'C2' : 'C1',
      truc_doi: 'hook', subtitle: `Góc riêng ${i + 1}`, score: { S: 9, C: 9, O: 9, R: 9, E: 9 }, image_prompt: 'full 41 cm brush', requires_unverified_claim: false
    }))
  };
}

// 1. Valid pack passes
const ok = evaluateAhmcPack(basePack(), intake);
assert.equal(ok.pass, true, JSON.stringify(ok.errors));

// 2. The rejected web-app state: identical subtitles reused from one motivator + same visual family
{
  const p = basePack();
  p.variants.forEach((v) => { v.subtitle = 'Làm sạch sâu tế bào chết vùng lưng dịu nhẹ như sương'; v.visual_family = 'S0 product photo'; });
  const r = evaluateAhmcPack(p, intake);
  assert.equal(r.pass, false);
  assert.ok(r.errors.some((e) => e.includes('subtitle duplicates')));
  assert.ok(r.errors.some((e) => e.includes('visual_family')));
}

// 3. Unaware hook mentioning brand/price fails
{
  const p = basePack();
  p.variants[0].hook_text = 'Sương Mềm chỉ 139k';
  const r = evaluateAhmcPack(p, intake);
  assert.ok(r.errors.some((e) => e.includes('Unaware')));
}

// 4. Invented number fails (rule 4b)
{
  const p = basePack();
  p.variants[1].hook_text = 'Giảm 70% hôm nay';
  const r = evaluateAhmcPack(p, intake);
  assert.ok(r.errors.some((e) => e.includes('not found in intake')));
}

// 5. Unverified claim (detachable head) on a renderable variant fails
{
  const p = basePack();
  p.variants[2].hook_text = 'Đầu cọ tháo rời 1 giây';
  const r = evaluateAhmcPack(p, intake);
  assert.ok(r.errors.some((e) => e.includes('unverified claim')));
  p.variants[2].requires_unverified_claim = true;
  assert.ok(!evaluateAhmcPack(p, intake).errors.some((e) => e.includes('unverified claim')));
}

// 6. Missing Pass E / numeric proportions fails
{
  const p = basePack();
  delete p.product_truth.dimensions.handle_to_head_ratio;
  delete p.product_truth.use_orientation.oppositeFace;
  const r = evaluateAhmcPack(p, intake);
  assert.ok(r.errors.some((e) => e.includes('handle_to_head_ratio')));
  assert.ok(r.errors.some((e) => e.includes('oppositeFace')));
}

// 7. Wrong skill id fails
{
  const p = basePack();
  p.skill = 'freestyle';
  assert.equal(evaluateAhmcPack(p, intake).pass, false);
}

// 8. Pass E++: Skin-contact prompt omitting smooth back facing camera & inward bristle fringe fails
{
  const p = basePack();
  p.variants[0].image_prompt = 'Woman brushing her upper back with the bamboo bath brush in sunlight.';
  const bad = evaluateAhmcPack(p, intake);
  assert.equal(bad.pass, false);
  assert.ok(bad.errors.some((e) => e.includes('Pass E++ skin-contact prompt')));
  p.variants[0].image_prompt = '3/4 oblique shot of woman brushing her upper back: smooth bare bamboo back face facing camera while cream bristles press inward against skin showing a crisp bristle fringe along the contact rim.';
  const good = evaluateAhmcPack(p, intake);
  assert.equal(good.pass, true, JSON.stringify(good.errors));
}

console.log('AHMC GATE PASS: valid pack, duplicate subtitle/visual-family, Unaware brand/price, invented numbers, unverified detachable claim, missing Pass E proportions, Pass E++ skin-contact orientation, and skill-id enforcement.');
