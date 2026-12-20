// AHMC concept-pack gate — deterministic JS port of the hub skill gate
// `ad-hook-meat-cta-engine/scripts/ahmc_gate.py` (S2–S6 subset) adapted to the
// Creative Hook Lab concept pack (`chl-ahmc-concept-pack/1.0`).
// Agents must NOT self-declare "pass": the Worker stores the pack together with
// this gate report and media generation is blocked unless the gate passes.

import { validateVideoSegments } from './video-segment-planner.mjs';
import { auditPromptPhysicsContradiction } from './pass-e-physics.mjs';

export const AHMC_PACK_VERSION = 'chl-ahmc-concept-pack/1.0';
export const AHMC_SKILL_ID = 'ad-hook-meat-cta-engine@1.1-hub';

const TIERS = ['unaware', 'problem aware', 'solution aware', 'product aware', 'most aware'];
const MEAT_MATERIALS = ['offer', 'product', 'solution', 'problem'];
const MEAT_FORMATS = ['demonstration', 'testimonial', 'educational', 'story', 'faceless'];
const CTA_FIELDS = ['what', 'why', 'when', 'easy', 'next'];
const AXES = ['hook', 'goc_hinh', 'claim', 'cta', 'meat'];
const NUM_RE = /(\d[\d.,]*)\s*(k|nghìn|nghin|đ|vnđ|vnd|%|★|sao|mm|cm)(?![\p{L}\d])/giu;
const MIN_VARIANTS = 6;
const MIN_VISUAL_HOOK_TYPES = 5;
const MIN_TIERS = 4;
const DEFAULT_BLOCKED_TOKENS = ['thao roi', 'refill', 'kraft', 'tui luoi', 'cong 15'];
const BRAND_TOKENS = ['suong mem', 'tinh mo'];

export function normText(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}

function tierOf(value) {
  const n = normText(value).replace(/[-_]/g, ' ');
  return TIERS.find((t) => n === t || n.startsWith(t)) || null;
}

function intakeNumbers(intake) {
  const out = new Set();
  const text = JSON.stringify(intake || {});
  for (const m of text.matchAll(/\d[\d.,]*/g)) {
    const raw = m[0].replace(/[.,]+$/, '');
    const digits = raw.replace(/[.,]/g, '');
    out.add(raw); out.add(digits);
    if (digits.endsWith('000') && digits.length > 3) out.add(digits.slice(0, -3));
  }
  return out;
}

const str = (v) => typeof v === 'string' && v.trim().length > 0;
const arr = (v) => (Array.isArray(v) ? v : []);

export function evaluateAhmcPack(pack, intake = {}) {
  const errors = [];
  const warns = [];
  if (!pack || typeof pack !== 'object' || Array.isArray(pack)) {
    return { pass: false, errors: ['pack must be a JSON object'], warns, stats: {} };
  }
  if (pack.pack_version !== AHMC_PACK_VERSION) errors.push(`pack_version must be "${AHMC_PACK_VERSION}"`);
  if (!normText(pack.skill).startsWith('ad-hook-meat-cta-engine')) errors.push('skill must be "ad-hook-meat-cta-engine@…" (owner-mandated skill)');

  // Product truth (product-fidelity-lock Pass A–E)
  const pt = pack.product_truth || {};
  if (!str(pt.identity)) errors.push('product_truth.identity missing');
  const dims = pt.dimensions || {};
  for (const k of ['total_length_cm', 'head_length_cm', 'handle_to_head_ratio']) {
    if (!(Number(dims[k]) > 0)) errors.push(`product_truth.dimensions.${k} must be a positive number (lesson: write countable numbers)`);
  }
  const uo = pt.use_orientation || {};
  for (const k of ['contactFace', 'oppositeFace', 'cameraSees', 'failCondition']) {
    if (!str(uo[k])) errors.push(`product_truth.use_orientation.${k} missing (Pass E)`);
  }
  if (!str(uo.grip)) warns.push('product_truth.use_orientation.grip missing (extract exact ergonomic grip zone from initial product research)');
  if (!arr(pt.must_keep).length) errors.push('product_truth.must_keep empty');
  if (!arr(pt.forbidden_changes).length) errors.push('product_truth.forbidden_changes empty');

  // S2 concepts
  const concepts = arr(pack.concepts);
  if (concepts.length < 3) errors.push(`S2: ${concepts.length} concept < 3`);
  const motives = concepts.map((c) => normText(c.dong_co));
  if (new Set(motives).size !== motives.length) errors.push('S2: 2 concepts share the same buying motive (dong_co) — 3 concepts must be DIFFERENT motives');
  const conceptIds = new Set();
  for (const c of concepts) {
    conceptIds.add(c.id);
    for (const k of ['dong_co', 'rao_can', 'loi_ich', 'anxiety_go']) if (!str(c[k])) errors.push(`S2: ${c.id || '?'} missing ${k}`);
  }
  const openings = new Set(concepts.map((c) => normText(c.goc_mo)).filter(Boolean));
  if (concepts.length >= 3 && openings.size < 2) warns.push('S2/§0c: concepts should use different opening angles (goc_mo)');

  // S4 meats
  const meats = arr(pack.meats);
  if (meats.length < 3 || meats.length > 5) errors.push(`S4: ${meats.length} meat — need 3–5`);
  const mats = new Set();
  const meatIds = new Set();
  for (const m of meats) {
    meatIds.add(m.id);
    arr(m.chat_lieu).forEach((x) => mats.add(normText(x)));
    if (!arr(m.bang_chung).some(str)) errors.push(`S4: ${m.id || '?'} has no concrete proof (bang_chung)`);
    if (!MEAT_FORMATS.includes(normText(m.format))) errors.push(`S4: ${m.id || '?'} format must be one of ${MEAT_FORMATS.join('|')}`);
  }
  const missingMats = MEAT_MATERIALS.filter((x) => !mats.has(x));
  if (missingMats.length) errors.push(`S4: meats missing materials ${missingMats.join(',')}`);

  // S5 CTAs
  const ctas = arr(pack.ctas);
  if (ctas.length < 1 || ctas.length > 3) errors.push(`S5: ${ctas.length} CTA — need 1–3`);
  const ctaIds = new Set();
  for (const c of ctas) {
    ctaIds.add(c.id);
    const miss = CTA_FIELDS.filter((k) => !str(c[k]));
    if (miss.length) errors.push(`S5: ${c.id || '?'} missing ${miss.join(',')} (need 5/5)`);
  }

  // S3/S6 variants (the cards rendered on the web app)
  const variants = arr(pack.variants);
  if (variants.length < MIN_VARIANTS) errors.push(`S6: ${variants.length} variants < ${MIN_VARIANTS}`);
  const nums = intakeNumbers(intake);
  const productName = normText(intake?.name || '').split('—')[0].trim();
  const ids = new Set();
  const families = new Set();
  const subtitles = new Set();
  const motivatorAngles = new Set();
  const barrierAngles = new Set();
  const visualHooks = new Set();
  const tiers = new Set();
  const lookKeys = new Set();
  const usedConcepts = new Set();
  const ctaUse = new Map();
  const tierCounts = new Map();
  const conceptCounts = new Map();
  let renderable = 0;
  let withRadarInspiration = 0;
  let withDetailedMegaJson = 0;
  let withDetailedNegativeJson = 0;
  for (const v of variants) {
    const vid = v.id || '?';
    if (ids.has(vid)) errors.push(`S6: duplicate variant id ${vid}`);
    ids.add(vid);
    if (!conceptIds.has(v.concept)) errors.push(`S6: ${vid} concept "${v.concept}" not in concepts`);
    usedConcepts.add(v.concept);
    if (!meatIds.has(v.meat_id)) errors.push(`S6: ${vid} meat_id "${v.meat_id}" not in meats`);
    if (!ctaIds.has(v.cta_id)) errors.push(`S6: ${vid} cta_id "${v.cta_id}" not in ctas`);
    ctaUse.set(v.cta_id, (ctaUse.get(v.cta_id) || 0) + 1);
    if (!AXES.includes(v.truc_doi)) errors.push(`S6: ${vid} truc_doi must be one of ${AXES.join('|')} (each variant changes exactly 1 axis)`);
    if (!str(v.hook_text)) errors.push(`S3: ${vid} hook_text missing`);
    const tier = tierOf(v.awareness);
    if (!tier) errors.push(`S3: ${vid} awareness "${v.awareness}" is not a Schwartz tier`);
    else tiers.add(tier);
    const fam = normText(v.visual_family);
    if (!fam) errors.push(`S6: ${vid} visual_family missing`);
    else if (families.has(fam)) errors.push(`S6: ${vid} visual_family "${v.visual_family}" duplicates another card (cards must look different)`);
    families.add(fam);
    const sub = normText(v.subtitle);
    if (!sub) errors.push(`S6: ${vid} subtitle missing`);
    else if (subtitles.has(sub)) errors.push(`S6: ${vid} subtitle duplicates another card (no reused motivator text)`);
    subtitles.add(sub);
    const motAngle = normText(v.motivator_angle);
    if (motAngle) {
      if (motivatorAngles.has(motAngle)) errors.push(`S6: ${vid} motivator_angle duplicates another card (each concept card must show a unique motivator angle)`);
      motivatorAngles.add(motAngle);
    }
    const barAngle = normText(v.barrier_angle);
    if (barAngle) {
      if (barrierAngles.has(barAngle)) errors.push(`S6: ${vid} barrier_angle duplicates another card (each concept card must show a unique barrier)`);
      barrierAngles.add(barAngle);
    }
    if (str(v.visual_hook)) visualHooks.add(normText(v.visual_hook));
    else errors.push(`S3: ${vid} visual_hook missing`);
    const look = `${normText(v.hook_id)}|${fam}`;
    if (lookKeys.has(look)) errors.push(`S6: ${vid} duplicates look+hook of another variant (Meta merges them into 1 creative)`);
    lookKeys.add(look);
    const sc = v.score || {};
    const vals = ['S', 'C', 'O', 'R', 'E'].map((k) => Number(sc[k]));
    if (vals.some((x) => !Number.isFinite(x))) errors.push(`S3: ${vid} missing S.C.O.R.E score`);
    else if (vals.reduce((a, b) => a + b, 0) / 5 < 8) errors.push(`S3: ${vid} S.C.O.R.E < 8`);
    const text = String(v.hook_text || '');
    for (const m of text.matchAll(NUM_RE)) {
      const raw = m[1].replace(/[.,]+$/, '');
      if (!nums.has(raw) && !nums.has(raw.replace(/[.,]/g, ''))) errors.push(`S3: ${vid} number "${m[0]}" not found in intake (rule 4b)`);
    }
    if (tier === 'unaware') {
      NUM_RE.lastIndex = 0;
      const n = normText(text);
      if (NUM_RE.test(text) || (productName && n.includes(productName)) || BRAND_TOKENS.some((b) => n.includes(b))) errors.push(`S3: ${vid} Unaware hook must not mention product/brand/price`);
      NUM_RE.lastIndex = 0;
    }
    if (v.requires_unverified_claim !== true) {
      const blockedTokens = [...DEFAULT_BLOCKED_TOKENS, ...arr(pack.blocked_tokens).map(normText)].filter(Boolean);
      const visible = normText(`${v.hook_text || ''} ${v.subtitle || ''} ${v.motivator_angle || ''} ${v.barrier_angle || ''} ${v.benefit_angle || ''} ${v.cta_5_custom || ''}`);
      const hit = blockedTokens.find((tok) => visible.includes(tok));
      if (hit) errors.push(`S7: ${vid} mentions unverified claim "${hit}" but requires_unverified_claim is not true (rule 4c: real S0 photo is truth)`);
    }
    const tierCount = tierCounts.get(tier) || 0;
    tierCounts.set(tier, tierCount + 1);
    conceptCounts.set(v.concept, (conceptCounts.get(v.concept) || 0) + 1);
    if (!str(v.image_prompt)) errors.push(`S7: ${vid} image_prompt missing`);
    else {
      const ip = normText(v.image_prompt);
      const isSkinContactShot = /(brushing|scrubbing|reaching.*back|upper back|shoulder|forearm|upper arm|against.*skin|touching.*back|touching.*skin|dry-brushing)/i.test(ip);
      if (isSkinContactShot) {
        const hasBackFacingCamera = /(smooth.*back|bare.*back|wood.*back|bamboo back|back face.*facing camera|back facing.*camera)/i.test(ip);
        const hasInwardBristles = /(pressed inward|bristles.*against|bristles.*into|bristle fringe|contact edge|contact rim|bristles facing inward)/i.test(ip);
        if (!hasBackFacingCamera || !hasInwardBristles) {
          errors.push(`S7/${vid}: Pass E++ skin-contact prompt MUST state BOTH smooth back face facing camera AND bristles pressed inward with visible contact-edge fringe (prevents inverted brush-on-skin bug)`);
        }
      }
      const physCheck = auditPromptPhysicsContradiction(v.image_prompt, pt);
      if (!physCheck.ok) {
        physCheck.errors.forEach((e) => errors.push(`S7/${vid}: ${e}`));
      }
    }
    if (str(v.video_prompt)) {
      const vidPhys = auditPromptPhysicsContradiction(v.video_prompt, pt);
      if (!vidPhys.ok) {
        vidPhys.errors.forEach((e) => errors.push(`S7/${vid} (video_prompt): ${e}`));
      }
    }
    if (Number(v.target_duration_s) > 15) {
      const segModel = v.recommended_model || v.video_model_id || v.video_segments?.[0]?.recommended_model || '';
      const segCheck = validateVideoSegments(v.video_segments, Number(v.target_duration_s), { modelId: segModel });
      if (!segCheck.valid) segCheck.errors.forEach((e) => errors.push(`S7/${vid}: ${e}`));
    }
    const hasRadar = Boolean(v.radar_inspiration && typeof v.radar_inspiration === 'object' && (str(v.radar_inspiration.angle_id) || str(v.radar_inspiration.learned_pattern)));
    const hasMega = Boolean(v.mega_prompt_json && typeof v.mega_prompt_json === 'object' && Object.keys(v.mega_prompt_json).length >= 3);
    const hasNeg = Boolean(v.negative_prompt_json && typeof v.negative_prompt_json === 'object' && Object.keys(v.negative_prompt_json).length >= 2);
    if (hasRadar) withRadarInspiration += 1;
    if (hasMega) withDetailedMegaJson += 1;
    if (hasNeg) withDetailedNegativeJson += 1;
    if (v.requires_unverified_claim !== true) renderable += 1;
  }
  if (variants.length && withRadarInspiration === 0) warns.push('Radar: variants lack radar_inspiration cross-reference from Angle Radar winning data');
  if (variants.length && withDetailedMegaJson === 0) warns.push('Prompt Spec: variants lack detailed structured mega_prompt_json (product_truth + camera/Sony Cinema + lighting + beats)');
  if (variants.length && withDetailedNegativeJson === 0) warns.push('Prompt Spec: variants lack detailed structured negative_prompt_json');
  if (usedConcepts.size < 2) errors.push(`S6: variants use ${usedConcepts.size} concept(s) — need ≥2`);
  const maxPerTier = Math.ceil(variants.length / 3);
  for (const [t, n] of tierCounts) if (t && n > maxPerTier) errors.push(`S3: ${n} variants on tier "${t}" > ${maxPerTier} — spread awareness tiers`);
  const maxPerConcept = Math.ceil((variants.length * 5) / 12);
  for (const [c, n] of conceptCounts) if (n > maxPerConcept) errors.push(`S6: ${n} variants on concept ${c} > ${maxPerConcept}`);
  if (visualHooks.size < Math.min(MIN_VISUAL_HOOK_TYPES, variants.length)) errors.push(`S3: only ${visualHooks.size} distinct visual_hook types — need ≥${MIN_VISUAL_HOOK_TYPES}`);
  if (tiers.size < MIN_TIERS) errors.push(`S3: awareness covers ${tiers.size} tiers — need ≥${MIN_TIERS}`);
  if (variants.length && renderable < Math.ceil(variants.length / 2)) errors.push(`S7: only ${renderable}/${variants.length} variants renderable from verified S0 photos`);
  for (const [cta, n] of ctaUse) if (variants.length && n / variants.length > 0.5) warns.push(`L5: CTA ${cta} covers ${n}/${variants.length} (> 1/2) — CTA fatigue comes before hook fatigue`);

  return {
    pass: errors.length === 0,
    errors,
    warns,
    stats: {
      concepts: concepts.length,
      meats: meats.length,
      ctas: ctas.length,
      variants: variants.length,
      uniqueVisualFamilies: families.size,
      distinctVisualHooks: visualHooks.size,
      awarenessTiers: tiers.size,
      renderableVariants: renderable,
      blockedVariants: variants.length - renderable,
      withRadarInspiration,
      withDetailedMegaJson,
      withDetailedNegativeJson
    }
  };
}
