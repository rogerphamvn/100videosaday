/**
 * Pass E++ Physical & Optical Anatomy Guard (v0.35.0)
 *
 * Root-cause fix for single-sided product defects (e.g., double-sided bristle sandwich when
 * pressing a brush onto a tomato/skin from a 45° top-down camera while feeding 3 front-bristle
 * S0 cutouts vs only 1 smooth-back photo).
 *
 * Responsibilities:
 *  1. Detect press/contact scenes where the working face points DOWNWARD or INWARD.
 *  2. Auto-prioritize the BACK-FACE S0 reference photo FIRST (<Picture 1>) so image/video models
 *     anchor the camera-facing outer/top surface to the solid smooth bare wood back.
 *  3. Annotate every <Picture N> with its exact anatomical role (BACK FACE vs FRONT BRISTLES vs BOX).
 *  4. Generate a concise, top-priority English HARD ANATOMY LOCK block placed at the very top of
 *     compiled prompts (where diffusion & video models attend strongest).
 *  5. Detect contradictory prompts (pressing bristles down while asking for a top-down view of the
 *     circular bristle face) during AHMC gating.
 */

const CONTACT_SCENE_RE = /\b(tomato|cà chua|chà lưng|on back|on skin|across skin|upper back|shoulder|stocking|tất da|glides? across|press(?:es|ing)? (?:down|onto|against)|brushes? across|brushing|resting in a shallow|ceramic dish|scrubbing)\b/iu;
const SINGLE_SIDED_RE = /(1\s*mặt\s*lông|single[\s-]*sided|mặt\s*lưng\s*gỗ|smooth\s*(?:bare\s*)?wood\s*back|không\s*có\s*lông\s*ở\s*mặt\s*sau|one[\s-]*sided)/iu;
const BACK_SLOT_RE = /(back\s*face|backface|mặt\s*(?:lưng|sau)|handscale)/iu;
const FRONT_SLOT_RE = /(front|bristle|collar|mặt\s*lông|roundhead|round_head)/iu;
const BOX_SLOT_RE = /(box|hộp|packaging)/iu;

export function isContactPressScene(promptText = '') {
  return CONTACT_SCENE_RE.test(String(promptText || ''));
}

export function isSingleSidedProduct(productLock = {}) {
  const blob = [
    productLock.identity,
    ...(Array.isArray(productLock.geometry) ? productLock.geometry : []),
    ...(Array.isArray(productLock.distinctiveFeatures) ? productLock.distinctiveFeatures : []),
    productLock.useOrientation?.contactFace,
    productLock.useOrientation?.oppositeFace,
    productLock.useOrientation?.failCondition
  ].filter(Boolean).join(' ');
  return SINGLE_SIDED_RE.test(blob);
}

export function classifySourceRole(source = {}, slotMetaMap = new Map()) {
  const slot = Number(source.source_slot || source.slot || 0);
  const meta = slotMetaMap.get(slot);
  const text = `${source.filename || ''} ${meta?.use || ''} ${meta?.notes || ''}`;
  if (source.kind === 'packaging' || BOX_SLOT_RE.test(text)) {
    return {
      code: 'PACKAGING_BOX',
      label: 'RETAIL PACKAGING BOX (exact white box typography & graphics)'
    };
  }
  if (BACK_SLOT_RE.test(text)) {
    return {
      code: 'SMOOTH_WOOD_BACK',
      label: 'SMOOTH SOLID BARE BAMBOO WOOD BACK FACE (NO bristles on this side — exact top/outer surface & 40cm hand scale)'
    };
  }
  if (FRONT_SLOT_RE.test(text)) {
    return {
      code: 'SINGLE_SIDED_FRONT',
      label: 'FRONT SINGLE-SIDED BRISTLE FACE (bristles exist ONLY on this underside/working face, framed by 4mm white collar)'
    };
  }
  return {
    code: 'PRODUCT_REF',
    label: 'REAL PRODUCT REFERENCE (preserve exact shape, proportions & materials)'
  };
}

/**
 * For single-sided contact scenes (brush pressing onto tomato/skin), place SMOOTH_WOOD_BACK
 * FIRST (<Picture 1>) and cap front-bristle cutouts to at most 2 so front-bristle views never
 * outnumber the smooth back face 3-to-1 and trigger double-sided bristle hallucinations.
 */
export function orderSourcesForPhysics(sources = [], { promptText = '', productLock = {}, referenceSlotMeta = [] } = {}) {
  const slotMetaMap = new Map();
  for (const item of Array.isArray(referenceSlotMeta) ? referenceSlotMeta : []) {
    if (Number.isInteger(Number(item?.slot))) slotMetaMap.set(Number(item.slot), item);
  }
  const baseOrdered = [...sources].sort((a, b) => Number(a.source_slot || 0) - Number(b.source_slot || 0));
  const contact = isContactPressScene(promptText);
  const singleSided = isSingleSidedProduct(productLock);

  if (!contact || !singleSided) {
    return {
      ordered: baseOrdered,
      slotMetaMap,
      contactScene: contact,
      singleSided,
      reorderedForBackFace: false
    };
  }

  const backs = [];
  const fronts = [];
  const others = [];
  for (const s of baseOrdered) {
    const role = classifySourceRole(s, slotMetaMap);
    if (role.code === 'SMOOTH_WOOD_BACK') backs.push(s);
    else if (role.code === 'SINGLE_SIDED_FRONT') fronts.push(s);
    else others.push(s);
  }

  if (!backs.length) {
    return {
      ordered: baseOrdered,
      slotMetaMap,
      contactScene: true,
      singleSided: true,
      reorderedForBackFace: false
    };
  }

  // Put smooth wood back FIRST, then at most 2 front/angle refs + any box/other refs
  const ordered = [...backs, ...fronts.slice(0, 2), ...others];
  return {
    ordered,
    slotMetaMap,
    contactScene: true,
    singleSided: true,
    reorderedForBackFace: true
  };
}

export function buildEnglishPhysicsHeader({ productLock = {}, orderedSources = [], slotMetaMap = new Map(), contactScene = false, singleSided = false } = {}) {
  const lines = [];
  if (singleSided) {
    const backIdx = orderedSources.findIndex((s) => classifySourceRole(s, slotMetaMap).code === 'SMOOTH_WOOD_BACK');
    const backRef = backIdx >= 0 ? `<Picture ${backIdx + 1}>` : 'the back-face reference photo';
    lines.push('=== HARD PHYSICAL ANATOMY LOCK (PASS E++ — NON-NEGOTIABLE) ===');
    lines.push('1. STRICTLY ONE-SIDED CONSTRUCTION: Bristles exist on ONE SIDE ONLY. The opposite side of the circular head is 100% SOLID, FLAT, COMPLETELY SMOOTH BARE HONEY-GOLD BAMBOO WOOD (exact wood grain of ' + backRef + ') with ZERO bristles, ZERO tufts, ZERO white collar, and ZERO dots on the wooden back.');
    if (contactScene) {
      lines.push('2. CONTACT SCENE CAMERA PHYSICS (CRITICAL): Because the bristle underside is pressed against the target (tomato/skin), the TOP/OUTER surface facing upward toward the camera MUST be 100% SOLID SMOOTH BARE BAMBOO WOOD ONLY. Use a LOW EYE-LEVEL 3/4 SIDE-PROFILE CAMERA ANGLE (0–20 degrees) showing: (top) solid smooth bare bamboo wood cap → (middle) thin 4mm matte-white collar rim → (bottom) dense cream bristles gently touching the target. NEVER draw bristles on top of the wood cap!');
    } else {
      lines.push('2. SINGLE-SIDE ORIENTATION: Show clearly which single face holds the cream 0.08mm bristles (framed by the 4mm matte-white collar) and keep the opposite face 100% solid smooth bare honey-bamboo wood.');
    }
    lines.push('3. PROPORTIONS & ONE-PIECE BODY: Wide circular round head (~8.5cm diameter) flaring seamlessly into a straight 40cm one-piece bamboo handle (handle ≈ 3.1x head diameter), NO detachable seam/joint, NO curved shaft, tail 6.5cm sand-brown jute wrap with knotted ivory cotton hanging loop. Hand grips ONLY the tail jute wrap.');
    lines.push('4. INSTANT REJECT DEFECTS (STRICTLY FORBIDDEN): double-sided bristles (bristles on both top and bottom), bristles growing out of the top wood back, inverted brush head facing away from skin/tomato, detachable head joint, narrow oval head, stubby short handle (<2.5x head), garbled AI text.');
  }
  return lines;
}

export function auditPromptPhysicsContradiction(promptText = '', productTruth = {}) {
  const errors = [];
  const text = String(promptText || '');
  const singleSided = isSingleSidedProduct({
    identity: productTruth.identity,
    geometry: productTruth.geometry,
    distinctiveFeatures: productTruth.distinctive_features,
    useOrientation: productTruth.use_orientation
  });
  if (!singleSided) return { ok: true, errors };
  if (isContactPressScene(text)) {
    const mentionsSmoothTopOrSide = /(smooth\s+(?:solid\s+)?(?:bare\s+)?(?:honey[- ]gold\s+)?(?:bamboo\s+)?wood\s+(?:back|top|cap)|side[- ]profile|eye[- ]level|mặt\s*lưng\s*gỗ\s*(?:tre\s*)?nhẵn|bristles?\s+(?:only\s+)?(?:on\s+)?(?:the\s+)?underside|underside\s+only)/iu.test(text);
    const forbidsTopBristles = /(zero\s+bristles?\s+on\s+top|no\s+bristles?\s+on\s+(?:the\s+)?(?:top|back|upper)|not\s+double[- ]sided|single[- ]sided)/iu.test(text);
    if (!mentionsSmoothTopOrSide || !forbidsTopBristles) {
      errors.push('Contact/press scene on a single-sided product must explicitly lock the camera-facing smooth wood back/top (side-profile angle) AND explicitly forbid bristles on the top/opposite wood face.');
    }
  }
  return { ok: errors.length === 0, errors };
}
