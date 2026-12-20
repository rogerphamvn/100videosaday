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
const PACKAGING_SCENE_RE = /\b(box|boxes|packaging|unbox(?:ing)?|carton|hộp|bao bì|khui hộp|mở hộp)\b/iu;
const PACKAGING_LINE_RE = /(bao\s*bì|hộp\s*(?:giấy|bán\s*lẻ|trắng|kraft|quà)|packaging\s*box|s0\s*#?13|s0\s*#?14)/iu;
const SINGLE_SIDED_RE = /(1\s*mặt\s*lông|single[\s-]*sided|mặt\s*lưng\s*gỗ|smooth\s*(?:bare\s*)?wood\s*back|không\s*có\s*lông\s*ở\s*mặt\s*sau|one[\s-]*sided)/iu;
const TAIL_JUTE_GRIP_SPEC_RE = /(dây\s*đay\s*(?:đuôi\s*cán|quấn|chống\s*trượt)?|jute[\s-]*(?:wrap|cord|tail|sleeve)|đuôi\s*cán|tail[\s-]*grip|hand\s+grips?\s+only\s+the\s+tail)/iu;
const HAND_ACTIVE_SCENE_RE = /\b(hand|hands|grips?|gripping|holding|holds|brushing|brushes|scrubbing|sweeping|glides?|gliding|cầm|nắm|chải|chà)\b/iu;
const FORBIDDEN_GRIP_CLAUSE_RE = /\b(mid[\s-]*shaft|mid[\s-]*handle|middle\s+(?:of\s+(?:the\s+)?)?(?:bamboo\s+)?(?:handle|shaft)|middle\/lower\s+(?:bamboo\s+)?handle|near\s+(?:the\s+)?(?:brush\s+)?neck|on\s+top\s+of\s+(?:the\s+)?(?:round\s+)?(?:brush\s+)?head|choked[\s-]*up\s+grip|nắm\s+(?:ở\s+)?giữa\s+(?:thân\s+)?cán|cầm\s+(?:ở\s+)?giữa\s+(?:thân\s+)?cán|cầm\s+sát\s+cổ\s+cọ|nắm\s+sát\s+cổ\s+cọ|đặt\s+tay\s+lên\s+đầu\s+gỗ)\b/iu;
const NEGATED_GRIP_CLAUSE_RE = /\b(?:no|not|never|avoid|forbid(?:den)?|without|zero|never\s+grip|do\s+not\s+grip|don't\s+grip|không|tránh|cấm|tuyệt\s+đối\s+không)\b[^.;,\n]{0,55}\b(?:mid[\s-]*shaft|mid[\s-]*handle|middle\s+(?:of\s+(?:the\s+)?)?(?:bamboo\s+)?(?:handle|shaft)|middle\/lower\s+(?:bamboo\s+)?handle|near\s+(?:the\s+)?(?:brush\s+)?neck|on\s+top\s+of\s+(?:the\s+)?(?:round\s+)?(?:brush\s+)?head|choked[\s-]*up\s+grip|nắm\s+(?:ở\s+)?giữa\s+(?:thân\s+)?cán|cầm\s+(?:ở\s+)?giữa\s+(?:thân\s+)?cán|cầm\s+sát\s+cổ\s+cọ|nắm\s+sát\s+cổ\s+cọ|đặt\s+tay\s+lên\s+đầu\s+gỗ)\b/giu;
const TAIL_GRIP_AFFIRM_RE = /(jute[\s-]*(?:wrap|cord|tail|sleeve|grip)|tail[\s-]*(?:wrap|grip|sleeve|end)|dây\s*đay|đuôi\s*cán)/iu;
const BACK_SLOT_RE = /(back\s*face|backface|mặt\s*(?:lưng|sau)|handscale)/iu;
const FRONT_SLOT_RE = /(front|bristle|collar|mặt\s*lông|roundhead|round_head)/iu;
const BOX_SLOT_RE = /(box|hộp|packaging)/iu;
const HUMAN_SUBJECT_RE = /(?:woman|man|person|model|girl|lady|creator|koc|human|face|skin|portrait|shoulder|collarbone|neck|forearm|arm|back|hand|fingers|hair|smile|vietnamese|nhân\s*vật|cô\s*gái|người\s*(?:dùng|thật|mẫu)|da\s*(?:mặt|lưng|tay|người)|bàn\s*tay)/iu;

/**
 * Curated Sony CineAlta & Film Print Color Science Profiles (Taste v4 — Anti-"AI Look")
 * Grounded in real motion-picture camera color pipelines (Sony BURANO 8.6K ARRI PL 16-stop DR,
 * Sony VENICE 2 Full-Frame 8K/6K X-OCN, Sony FX5 Full-Frame 5K Open Gate 3:2, Kodak 2383 Print).
 */
export const CINEMA_CAMERA_PROFILES = Object.freeze({
  sony_burano_arri_pl: Object.freeze({
    id: 'sony_burano_arri_pl',
    label: 'Sony BURANO 8.6K (ARRI PL · 16-Stop DR · X-OCN)',
    cameraRig: 'Sony BURANO 8.6K Full-Frame Digital Motion Picture Camera with ARRI PL mount + Zeiss Supreme Prime 40mm–50mm at T4.5 (50mm f/5.6 deep-focus equivalent)',
    colorScience: '16-stop dynamic range · 16-bit X-OCN S-Gamut3.Cine graded to clean neutral editorial commercial Rec.709 (velvety organic highlight roll-off, rich architectural shadow depth, true-to-life Asian skin undertone with ZERO orange/beige AI tint)',
    lightingSetup: 'Motivated directional overcast window key (5200K–5600K) through unbleached muslin + HEAVY BLACK DUVETYNE NEGATIVE FILL on the shadow side to carve 3D facial/product relief and kill flat specular bounce',
    antiAiFraming: 'Candid off-axis 3/4 motion-picture framing (rule-of-thirds, natural handheld eye-level cinema weight, foreground/background architectural depth, subject absorbed in natural physical action — NEVER dead-center symmetrical smiling AI beauty portrait against a flat beige wall with fake leaf shadows)'
  }),
  sony_venice2_xocn_2383: Object.freeze({
    id: 'sony_venice2_xocn_2383',
    label: 'Sony VENICE 2 (8K/6K Full-Frame · X-OCN · Kodak 2383)',
    cameraRig: 'Sony VENICE 2 Full-Frame 8K/6K cinema camera (Dual Base ISO 800/3200, 16-bit X-OCN) with ARRI Signature / Cooke S7/i PL prime at T4.5 (50mm f/5.6 deep-focus equivalent)',
    colorScience: 'S-Gamut3.Cine → Kodak 2383 Print Film Emulation (65% mix): dense organic blacks, subtle cool-slate shadow separation, natural fleshy matte skin without artificial orange/magenta cast, fine 35mm photochemical emulsion micro-grain',
    lightingSetup: 'Single motivated cool-neutral window side-key + strict black negative fill flag opposite key to absorb stray bounce off forehead, nose bridge, cheeks, and collarbones',
    antiAiFraming: 'Deliberate editorial MCU / off-center 3/4 composition with real room geometry, natural asymmetric posture, and authentic documentary lens falloff — ZERO centered AI catalog headshot framing'
  }),
  sony_fx5_opengate_docu: Object.freeze({
    id: 'sony_fx5_opengate_docu',
    label: 'Sony FX5 Full-Frame 5K (Open Gate 3:2 · Documentary)',
    cameraRig: 'Sony FX5 Full-Frame 5K cinema camera shooting Open Gate 3:2 cropped cleanly to 9:16 with 35mm cinema prime at T4.5 (50mm f/5.6 deep-focus clarity)',
    colorScience: 'Sony CineAlta S-Cinetone / S-Gamut3.Cine natural documentary grade: crisp neutral whites, true material fidelity on wood/ceramic/textiles, grounded unretouched skin tones with fine sensor texture',
    lightingSetup: 'Authentic practical interior + diffused side window daylight + dark negative-fill side shadows (zero flat beauty ring-light, zero glossy specular hotspots)',
    antiAiFraming: 'Intimate handheld documentary perspective (slight over-the-shoulder, natural mirror-axis or waist-up observational angle, candid unposed expression looking at task/object rather than grinning at camera)'
  }),
  kodak_2383_matte_editorial: Object.freeze({
    id: 'kodak_2383_matte_editorial',
    label: 'Kodak 2383 Print Film · Cool-Neutral Matte Editorial',
    cameraRig: 'Sony BURANO 8.6K ARRI PL + 50mm cinema prime at T5.6 (50mm f/5.6 deep-focus dual-plane clarity)',
    colorScience: 'Kodak 2383 print stock palette: cool mineral-slate shadows, clean neutral architectural midtones, rich natural honey/terracotta accents without warm AI haze, true dry matte skin',
    lightingSetup: 'Cross-polarized soft architectural skylight + black Duvetyne negative fill carving clean shadow contrast with zero oily specular patches',
    antiAiFraming: 'Asymmetric architectural documentary composition with real layered foreground/background depth and natural unposed human ergonomics'
  })
});

export function selectCinemaCameraProfile(profileOrText = '') {
  const raw = String(profileOrText || '').trim().toLowerCase();
  if (raw && Object.hasOwn(CINEMA_CAMERA_PROFILES, raw)) {
    return CINEMA_CAMERA_PROFILES[raw];
  }
  if (/venice\s*2|x-?ocn|2383|kodak/iu.test(raw)) return CINEMA_CAMERA_PROFILES.sony_venice2_xocn_2383;
  if (/fx5|fx3|fx6|open\s*gate|handheld|storytime|ugc/iu.test(raw)) return CINEMA_CAMERA_PROFILES.sony_fx5_opengate_docu;
  if (/nordic|slate|cool\s*matte|architectural/iu.test(raw)) return CINEMA_CAMERA_PROFILES.kodak_2383_matte_editorial;
  return CINEMA_CAMERA_PROFILES.sony_burano_arri_pl;
}

/**
 * Taste v4 (upgrading v3) — Sony BURANO 8.6K (ARRI PL · 16-Stop DR) / Sony VENICE 2 (8K/6K X-OCN) /
 * Sony FX5 (5K Open Gate 3:2) Cinema Color Science, Negative-Fill Dry Matte Skin, Dual Sharpness & Anti-"AI Look" Lock.
 * Engineered specifically for apimart:gpt-image-2.6-flare keyframes & muse-video-2-ext clips.
 */
export function buildHyperRealPhotographyLock({ promptText = '', mediaType = 'image', modelId = '', cinemaProfile = '' } = {}) {
  const hasHuman = HUMAN_SUBJECT_RE.test(String(promptText || ''));
  const profile = selectCinemaCameraProfile(cinemaProfile || promptText);
  const lines = [
    '=== HYPER-REAL RAW PHOTOGRAPHY, NATURAL SKIN TEXTURE & DUAL SHARPNESS LOCK (TASTE V4 · SONY CINEMA ANTI-AI) ===',
    `CINEMA CAMERA & OPTICAL DUAL SHARPNESS (${modelId || mediaType} · ${profile.label}): Shot on ${profile.cameraRig} (60MP raw motion-picture frame clarity, subtle organic 35mm film emulsion micro-grain, ZERO soft-focus beauty filter, ZERO dreamy glow haze). BOTH the physical S0 product AND human subject remain simultaneously tack-sharp — crisp micro-contrast across organic wood grain fibers, individual fine bristle tips, fuzzy woven cord strands, matte paperboard ink grain, and woven cotton fabric threads.`,
    `CINEMATIC COLOR SCIENCE & LIGHTING (${profile.id}): ${profile.colorScience}. LIGHTING: ${profile.lightingSetup}.`,
    `ANTI-"AI LOOK" MOTION-PICTURE FRAMING: ${profile.antiAiFraming}.`
  ];
  const negativeConstraints = [
    'CRITICAL [hyperreal_dual_sharpness]: NO dreamy soft-focus blur, NO beauty-filter haze, NO glossy CGI/3D-render material sheen, NO generic golden-beige AI wall wash, NO fake symmetrical leaf-shadow wallpaper',
    'CRITICAL [cinema_anti_ai_framing]: NO dead-center symmetrical smiling AI headshot staring blankly into camera, NO flat commercial ring-light bounce, NO sterile plastic CGI studio look'
  ];
  if (hasHuman) {
    lines.push(
      'TRUE-TO-LIFE NATURAL SKIN TEXTURE (ANTI-PLASTIC LOCK — FILM-SET MATTE PREP): Render completely DRY, POWDER-MATTE light-absorbing natural skin under negative-fill cinema daylight (professional film-set translucent matte powder finish). Clearly show authentic micro-pores, natural skin micro-grain, faint tonal variations, fine vellus hair, natural under-eye/neck creases, realistic stray eyebrow/hair flyaways, and 100% DRY MATTE forehead, nose bridge, cheekbones, neck, and DRY MATTE collarbones/shoulders — STRICTLY ZERO oily sheen, ZERO sweaty/wet/lotion specular glare, ZERO waxy forehead highlight, ZERO glossy collarbone reflection, and ZERO beauty-app porcelain smoothing.'
    );
    negativeConstraints.push(
      'CRITICAL [hyperreal_skin_anti_plastic]: NO glossy/shiny/oily forehead, nose bridge, cheekbones, neck, collarbones, or shoulders; NO waxy/plastic/wet specular skin highlights; NO beauty-filter airbrushing, porcelain doll smoothing, or artificial "skin radiance" glow'
    );
  }
  return { hasHuman, profile, lines, negativeConstraints };
}

export function isContactPressScene(promptText = '') {
  return CONTACT_SCENE_RE.test(String(promptText || ''));
}

export function isPackagingScene(promptText = '', sources = []) {
  if (PACKAGING_SCENE_RE.test(String(promptText || ''))) return true;
  return Array.isArray(sources) && sources.some((s) => s?.kind === 'packaging' || BOX_SLOT_RE.test(String(s?.filename || '')));
}

export function stripPackagingTextFromLock(productLock = {}) {
  const cleanLine = (str) => String(str || '')
    .replace(/,?\s*hộp\s*bán\s*lẻ[^)]*/giu, '')
    .replace(/,?\s*bao\s*bì[^.;]*/giu, '')
    .trim();
  const filterArr = (arr) => (Array.isArray(arr) ? arr.filter((line) => !PACKAGING_LINE_RE.test(String(line || ''))) : []);
  return {
    ...productLock,
    identity: cleanLine(productLock.identity || ''),
    geometry: filterArr(productLock.geometry),
    materials: filterArr(productLock.materials),
    distinctiveFeatures: filterArr(productLock.distinctiveFeatures),
    packaging: []
  };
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
  if (source.refRole === 'pose_reference') {
    return {
      code: 'POSE_COMPOSITION_REF',
      label: 'ORIGINAL EXTRACTED VIDEO FRAME — 1:1 POSE, FRAMING, CAMERA HEIGHT, ARM/LEG POSITION & LIGHTING TEMPLATE (copy pose & framing 100%, change ONLY hero woman to Vietnamese character + replace brush with S0 product + subtle bathroom finish refresh)'
    };
  }
  if (source.refRole === 'character_reference') {
    return {
      code: 'CHARACTER_IDENTITY_REF',
      label: 'APPROVED HERO CHARACTER & BATHROOM LOCK FROM SHOT #1 — KEEP IDENTICAL VIETNAMESE WOMAN FACE, LONG DARK HAIR, MODEST CREAM OUTFIT & TRAVERTINE BATHROOM ACROSS ALL 5 SHOTS'
    };
  }
  if (source.refRole === 'approved_first_frame') {
    return {
      code: 'APPROVED_FRAME_0',
      label: 'APPROVED 1:1 CLONED FRAME 0 — START VIDEO STRICTLY FROM THIS EXACT FRAME WITH ZERO MORPHING'
    };
  }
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
  const pinnedFront = baseOrdered.filter((s) => s?.fromApprovedJob === true);
  const s0Candidates = baseOrdered.filter((s) => s?.fromApprovedJob !== true);
  const contact = isContactPressScene(promptText);
  const singleSided = isSingleSidedProduct(productLock);
  const packagingScene = isPackagingScene(promptText, baseOrdered);
  const hasPackagingRef = s0Candidates.some((s) => classifySourceRole(s, slotMetaMap).code === 'PACKAGING_BOX');

  if (!contact || !singleSided) {
    return {
      ordered: [...pinnedFront, ...s0Candidates],
      slotMetaMap,
      contactScene: contact,
      singleSided,
      packagingScene,
      hasPackagingRef,
      reorderedForBackFace: false
    };
  }

  const backs = [];
  const fronts = [];
  const others = [];
  for (const s of s0Candidates) {
    const role = classifySourceRole(s, slotMetaMap);
    if (role.code === 'SMOOTH_WOOD_BACK') backs.push(s);
    else if (role.code === 'SINGLE_SIDED_FRONT') fronts.push(s);
    else others.push(s);
  }

  if (!backs.length) {
    return {
      ordered: [...pinnedFront, ...s0Candidates],
      slotMetaMap,
      contactScene: true,
      singleSided: true,
      packagingScene,
      hasPackagingRef,
      reorderedForBackFace: false
    };
  }

  // Keep pinned clone/Frame-0 refs FIRST (-2 pose, -1 character, 0 approved frame), then smooth wood back, then at most 2 front/angle refs + any box/other refs
  const ordered = [...pinnedFront, ...backs, ...fronts.slice(0, 2), ...others];
  return {
    ordered,
    slotMetaMap,
    contactScene: true,
    singleSided: true,
    packagingScene,
    hasPackagingRef,
    reorderedForBackFace: true
  };
}

export function hasTailJuteGripSpec(productLock = {}) {
  const uo = productLock.useOrientation || productLock.use_orientation || {};
  const dims = productLock.dimensions || {};
  const ergo = productLock.how_to_use_ergonomics || productLock.howToUseErgonomics || {};
  const blob = [
    productLock.identity,
    ...(Array.isArray(productLock.geometry) ? productLock.geometry : []),
    ...(Array.isArray(productLock.distinctiveFeatures || productLock.distinctive_features) ? (productLock.distinctiveFeatures || productLock.distinctive_features) : []),
    dims.jute_wrap_position,
    uo.grip,
    uo.cameraSees || uo.camera_sees,
    uo.failCondition || uo.fail_condition,
    ergo.primary_grip_zone,
    ergo.rejection_rule
  ].filter(Boolean).join(' ');
  return TAIL_JUTE_GRIP_SPEC_RE.test(blob);
}

export function auditPromptErgonomicGrip(promptText = '', productTruth = {}) {
  const errors = [];
  const raw = String(promptText || '').trim();
  if (!raw || !hasTailJuteGripSpec(productTruth)) return { ok: true, errors };
  if (!HAND_ACTIVE_SCENE_RE.test(raw)) return { ok: true, errors };

  // Strip negated clauses first so "NEVER grip mid-shaft" never false-positives
  const affirmativeOnly = raw.replace(NEGATED_GRIP_CLAUSE_RE, ' ');
  const badHit = affirmativeOnly.match(FORBIDDEN_GRIP_CLAUSE_RE);
  if (badHit) {
    errors.push(`Ergonomic grip violation ("${badHit[0]}"): product research locks gripping directly onto the tail jute anti-slip wrap (NOT bare mid-shaft, neck, or brush head).`);
  }
  if (isContactPressScene(raw) && !TAIL_GRIP_AFFIRM_RE.test(affirmativeOnly)) {
    errors.push('Active brushing/contact prompt on a tail-grip long-handle product MUST explicitly specify gripping the woven jute tail wrap (near cotton loop) so the model never slides fingers up to mid-shaft.');
  }
  return { ok: errors.length === 0, errors };
}

export function buildEnglishPhysicsHeader({ productLock = {}, orderedSources = [], slotMetaMap = new Map(), contactScene = false, singleSided = false, hasPackagingRef = false } = {}) {
  const lines = [];
  const poseIdx = orderedSources.findIndex((s) => classifySourceRole(s, slotMetaMap).code === 'POSE_COMPOSITION_REF');
  const charIdx = orderedSources.findIndex((s) => classifySourceRole(s, slotMetaMap).code === 'CHARACTER_IDENTITY_REF');
  const hasPoseRef = poseIdx >= 0;
  const tailGripSpec = hasTailJuteGripSpec(productLock);
  const customGrip = String(productLock?.useOrientation?.grip || productLock?.use_orientation?.grip || '').trim();
  if (singleSided) {
    const backIdx = orderedSources.findIndex((s) => classifySourceRole(s, slotMetaMap).code === 'SMOOTH_WOOD_BACK');
    const backRef = backIdx >= 0 ? `<Picture ${backIdx + 1}>` : 'the back-face reference photo';
    lines.push('=== HARD PHYSICAL ANATOMY LOCK (PASS E++ — NON-NEGOTIABLE) ===');
    if (hasPoseRef) {
      const poseRef = `<Picture ${poseIdx + 1}>`;
      const charClause = charIdx >= 0
        ? ` locked 100% to the exact Vietnamese woman, face, hairline, skin tone, short natural nails, EXACT clothing silhouette/stripe-color, ZERO mismatched jewelry/necklaces & refreshed bathroom in <Picture ${charIdx + 1}> (strict frame-to-frame character & outfit continuity across every scene)`
        : '';
      lines.push(`0. 1:1 REVERSE-ENGINEERED CLONE POSE & KINEMATIC LEVER LOCK (${poseRef} = ORIGINAL FRAME): Replicate ${poseRef}'s EXACT camera height, framing (MCU/MS/MLS/Full), body orientation (keep FRONT-FACING whenever ${poseRef} is front-facing!), target body zone, and daylight direction 100%. Change ONLY 3 controlled variables: (1) swap subject to our Vietnamese hero woman${charClause}, (2) swap the original brush to the exact 40cm S0 product from the S0 references, (3) subtly refresh bathroom wall/stone texture. KINEMATIC 40CM LEVER ADAPTATION: Because our S0 brush has a full 40cm straight bamboo handle with a 6.5cm tail jute grip (NOT a short palm brush), drop/extend the gripping elbow ~30-35cm outward/downward so ALL fingers wrap 100% DIRECTLY ON TOP OF the 6.5cm woven jute tail sleeve (pinky bordering the ivory cotton loop, >=20cm unobstructed bare bamboo shaft bridging smoothly to the target body zone) — NEVER shrink the handle, NEVER twist wrists backward behind legs, and NEVER slide fingers onto bare mid-shaft wood!`);
    }
    lines.push('1. STRICTLY ONE-SIDED CONSTRUCTION: Bristles exist on ONE SIDE ONLY. The opposite side of the circular head is 100% SOLID, FLAT, COMPLETELY SMOOTH BARE HONEY-GOLD BAMBOO WOOD (exact wood grain of ' + backRef + ') with ZERO bristles, ZERO tufts, ZERO white collar, and ZERO dots on the wooden back.');
    if (contactScene) {
      lines.push(hasPoseRef
        ? `2. CONTACT SCENE PHYSICS (CLONE 1:1): Follow ${`<Picture ${poseIdx + 1}>`}'s exact camera framing & body posture while ensuring the cream 0.08mm bristles face INWARD gently against skin/target and the opposite outer face of the brush head is 100% SOLID SMOOTH BARE BAMBOO WOOD ONLY (with thin 4mm matte-white collar rim between wood cap and bristles). NEVER draw bristles on both sides!`
        : '2. CONTACT SCENE CAMERA PHYSICS (CRITICAL): Because the bristle underside is pressed against the target (tomato/skin), the TOP/OUTER surface facing upward toward the camera MUST be 100% SOLID SMOOTH BARE BAMBOO WOOD ONLY. Use a LOW EYE-LEVEL 3/4 SIDE-PROFILE CAMERA ANGLE (0–20 degrees) showing: (top) solid smooth bare bamboo wood cap → (middle) thin 4mm matte-white collar rim → (bottom) dense cream bristles gently touching the target. NEVER draw bristles on top of the wood cap!');
    } else {
      lines.push('2. SINGLE-SIDE ORIENTATION: Show clearly which single face holds the cream 0.08mm bristles (framed by the 4mm matte-white collar) and keep the opposite face 100% solid smooth bare honey-bamboo wood.');
    }
    lines.push(
      `3. PROPORTIONS, ONE-PIECE BODY & HARD ERGONOMIC GRIP LAW (FROM INITIAL PRODUCT RESEARCH — ZERO EXCEPTIONS): Wide circular round head (~8.5cm diameter) flaring seamlessly into a straight 40cm one-piece bamboo handle (handle ≈ 3.1x head diameter), NO detachable seam/joint, NO curved shaft, tail 6.5cm sand-brown woven jute anti-slip wrap with knotted ivory cotton hanging loop.${customGrip ? ` RESEARCH GRIP SPEC: ${customGrip}.` : ''}${tailGripSpec || !hasPoseRef ? ' MANDATORY HAND PLACEMENT: Hand MUST wrap 100% DIRECTLY AROUND the 6.5cm sand-brown woven jute-cord tail sleeve (pinky finger bordering the ivory cotton hanging loop; ZERO bare wood visible below pinky; >=20cm unobstructed smooth bamboo shaft between fingers and round head). NEVER grip the smooth bare mid-shaft leaving an unused jute wrap dangling empty below the hand!' : ''}`
    );
    if (hasPackagingRef) {
      const boxIdx = orderedSources.findIndex((s) => classifySourceRole(s, slotMetaMap).code === 'PACKAGING_BOX');
      const boxRef = boxIdx >= 0 ? `<Picture ${boxIdx + 1}>` : 'the packaging reference photo';
      lines.push(`4. PACKAGING BOX FIDELITY LOCK (COPY ${boxRef} PIXEL-FOR-PIXEL): When the retail box appears, it MUST match ${boxRef} EXACTLY — a TALL SLIM VERTICAL rectangular matte-white box (height ≈ 3.5x width matching the full 40cm brush length — NEVER a short square cube!). Keep the EXACT minimalist front print of ${boxRef}: terracotta oval leaf emblem + "Tinh Mơ", bold black "SƯƠNG MỀM", slate-blue & terracotta bottom waves, "1 CHIẾC". ZERO-OCCLUSION CLEAR-ZONE: Frame BOTH the full brush and the full retail box cleanly inside y = 32%..78% so the TOP 30% (y = 0%..30%) stays pure unobstructed sunlit background wall for editorial typography and the bottom ledge stays clear for subtitles — ZERO text covering any pixel of packaging or brush. STRICTLY FORBIDDEN on box: any human face, brown cardboard lid/flap, extra invented waves, or distorted Vietnamese diacritics.`);
    } else {
      lines.push('4. NO PACKAGING BOX IN SCENE (STRICT): No packaging reference was supplied for this scene. Do NOT draw, show, or invent ANY retail box, carton, or cardboard packaging anywhere in the frame — show ONLY the bare bamboo brush itself.');
    }
    lines.push('5. INSTANT REJECT DEFECTS (STRICTLY FORBIDDEN): double-sided bristles (bristles on both top and bottom), bristles growing out of the top wood back, inverted brush head facing away from skin/tomato, hand gripping bare smooth bamboo mid-shaft with unused empty jute wrap dangling below hand, fingers choking near brush neck/head, hallucinated/wrong packaging box, detachable head joint, narrow oval head, stubby short handle (<2.5x head), garbled AI text.');
  }
  return lines;
}

export function auditPromptPhysicsContradiction(promptText = '', productTruth = {}) {
  const errors = [];
  const text = String(promptText || '');
  const gripAudit = auditPromptErgonomicGrip(text, productTruth);
  if (!gripAudit.ok) errors.push(...gripAudit.errors);

  const singleSided = isSingleSidedProduct({
    identity: productTruth.identity,
    geometry: productTruth.geometry,
    distinctiveFeatures: productTruth.distinctive_features,
    useOrientation: productTruth.use_orientation
  });
  if (!singleSided) return { ok: errors.length === 0, errors };
  if (isContactPressScene(text)) {
    const mentionsSmoothTopOrSide = /(smooth\s+(?:solid\s+)?(?:bare\s+)?(?:honey[- ]gold\s+)?(?:bamboo\s+)?wood\s+(?:back|top|cap)|side[- ]profile|eye[- ]level|mặt\s*lưng\s*gỗ\s*(?:tre\s*)?nhẵn|bristles?\s+(?:only\s+)?(?:on\s+)?(?:the\s+)?underside|underside\s+only)/iu.test(text);
    const forbidsTopBristles = /(zero\s+bristles?\s+on\s+top|no\s+bristles?\s+on\s+(?:the\s+)?(?:top|back|upper)|not\s+double[- ]sided|single[- ]sided)/iu.test(text);
    if (!mentionsSmoothTopOrSide || !forbidsTopBristles) {
      errors.push('Contact/press scene on a single-sided product must explicitly lock the camera-facing smooth wood back/top (side-profile angle) AND explicitly forbid bristles on the top/opposite wood face.');
    }
  }
  return { ok: errors.length === 0, errors };
}
