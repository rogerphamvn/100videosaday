/**
 * Caption Studio, Multi-Platform Publishing Pack & Scoped Taste Rulebook Engine (v0.47.0)
 * Pure ESM, Cloudflare Worker compatible, 100% product-agnostic & $0 paid API spend.
 *
 * Enforces:
 *  - TT 06/2011/TT-BYT & S0 Product Fidelity compliance (via auditDeepScriptCompliance)
 *  - Strict 2025-2026 platform publishing rules (TikTok, Facebook Reels, Instagram Reels, Shopee Video, YouTube Shorts)
 *  - Scoped Few-Shot Taste Memory (NEVER model-weight training) with separate observed metrics & non-self-approval gates.
 */

import { auditDeepScriptCompliance, stripViDiacritics } from './cd-creative-direction.mjs';

export const CAPTION_RESEARCH_PLAYBOOK = Object.freeze({
  dataPeriod: '2025–2026',
  retrievedDate: '2026-12-20',
  frameworks: Object.freeze([
    {
      id: 'AIDA',
      name: 'Attention → Interest → Desire → Action',
      stages: ['Attention (0–90 ký tự đầu)', 'Interest (Cơ chế / Cấu tạo thật)', 'Desire (Lợi ích dùng hằng ngày)', 'Action (CTA đúng nền tảng)'],
      bestForVi: 'Video demo vật lý & giới thiệu sản phẩm mới cần dẫn dắt từ tò mò đến hành động.',
      idealLengthChars: [120, 320],
      platformFit: ['tiktok', 'facebook_reels', 'instagram_reels', 'youtube_shorts'],
      toneFit: ['lab_proof', 'direct_response', 'editorial_luxury'],
      exampleHookPatternVi: 'Dừng lại 3 giây xem [chi tiết S0] xử lý [nỗi đau] thế nào.'
    },
    {
      id: 'PAS',
      name: 'Problem → Agitate → Solution',
      stages: ['Problem (Nỗi đau thực tế)', 'Agitate (Hệ quả khi dùng đồ kém bền)', 'Solution (Giải pháp chuẩn S0)'],
      bestForVi: 'Short-form chuyển đổi cao trên TikTok Shop và Shopee Video đánh thẳng vào rào cản cũ.',
      idealLengthChars: [90, 260],
      platformFit: ['tiktok', 'shopee_video', 'facebook_reels'],
      toneFit: ['direct_response', 'koc_authentic', 'pov_relatable'],
      exampleHookPatternVi: 'Dùng [đồ cũ] vài tuần đã [vấn đề]? Đây là lý do cần đổi sang [S0].'
    },
    {
      id: 'PASS',
      name: 'Problem → Agitate → Solution → Story/Safe Proof',
      stages: ['Problem', 'Agitate', 'Solution', 'Safe Proof (Bằng chứng vật lý an toàn TT 06)'],
      bestForVi: 'Sản phẩm cần thêm bước chứng minh vật liệu/kiểm nghiệm thực tế mà vẫn sạch pháp lý.',
      idealLengthChars: [140, 380],
      platformFit: ['facebook_reels', 'youtube_shorts', 'shopee_video'],
      toneFit: ['lab_proof', 'koc_authentic'],
      exampleHookPatternVi: '[Nỗi đau] kéo dài không chỉ do thói quen — hãy xem bài test thực tế của [SKU].'
    },
    {
      id: 'STORYTELLING',
      name: 'Hook Confession → Tension → Resolution → Reflection',
      stages: ['Hook Confession (Lời thú nhận thật)', 'Tension (Điểm nghẽn 7 ngày đầu)', 'Resolution (Bước ngoặt với S0)', 'Reflection (Gợi ý nhẹ)'],
      bestForVi: 'KOC review, kể chuyện trải nghiệm 7 ngày, giữ watch-time & tỷ lệ lưu bài trên IG/FB.',
      idealLengthChars: [160, 420],
      platformFit: ['facebook_reels', 'instagram_reels', 'youtube_shorts'],
      toneFit: ['koc_authentic', 'spa_calm', 'pov_relatable'],
      exampleHookPatternVi: 'Mình từng bỏ xó 3 món tương tự cho đến khi thử đúng cách với [SKU].'
    },
    {
      id: 'BAB',
      name: 'Before → After → Bridge',
      stages: ['Before (Trạng thái bất tiện trước đây)', 'After (Trải nghiệm gọn êm sau đổi)', 'Bridge (Cầu nối là cấu tạo S0)'],
      bestForVi: 'Video so sánh trước/sau trực quan, tối ưu tỷ lệ click giỏ hàng.',
      idealLengthChars: [100, 280],
      platformFit: ['tiktok', 'instagram_reels', 'shopee_video'],
      toneFit: ['direct_response', 'spa_calm'],
      exampleHookPatternVi: 'Trước kia [bất tiện] — giờ chỉ cần 1 bước với [SKU] khác hẳn.'
    },
    {
      id: 'FAB',
      name: 'Features → Advantages → Benefits',
      stages: ['Features (Thông số thật S0)', 'Advantages (Lợi thế so với bản thường)', 'Benefits (Giá trị người mua nhận được)'],
      bestForVi: 'Shopee Video & YouTube Shorts nơi người mua soi kỹ thông số và độ bền.',
      idealLengthChars: [130, 340],
      platformFit: ['shopee_video', 'youtube_shorts', 'tiktok'],
      toneFit: ['lab_proof', 'editorial_luxury'],
      exampleHookPatternVi: '[Thông số lõi] trên [SKU] giúp [lợi ích] bền gấp nhiều lần đồ phổ thông.'
    },
    {
      id: 'HVC',
      name: 'Hook → Value Proof → Native CTA (Short-Form)',
      stages: ['Hook <= 90 ký tự', 'Value Proof (1 điểm đắt giá nhất)', 'Native CTA (Lưu / Xem giỏ bản địa)'],
      bestForVi: 'Clip ngắn 15–30s cần chữ gọn trên nếp gấp, để người xem tập trung vào hình ảnh.',
      idealLengthChars: [80, 190],
      platformFit: ['tiktok', 'instagram_reels', 'shopee_video'],
      toneFit: ['direct_response', 'pov_relatable', 'spa_calm'],
      exampleHookPatternVi: 'Nhìn kỹ [điểm S0] — chỉ 1 chi tiết nhỏ mà đổi hẳn trải nghiệm.'
    },
    {
      id: 'OBJECTION_QA',
      name: 'Top 3 Buyer Doubts → Verified S0 Answers → Clean CTA',
      stages: ['Doubt 1–2–3 (Nghi ngại giá / độ bền / bảo quản)', 'Verified S0 Answers', 'Clean CTA'],
      bestForVi: 'Chuỗi 45s–60s đào sâu rào cản mua hàng, trả lời thẳng câu hỏi khách hay bình luận.',
      idealLengthChars: [180, 440],
      platformFit: ['facebook_reels', 'youtube_shorts', 'shopee_video'],
      toneFit: ['lab_proof', 'koc_authentic', 'direct_response'],
      exampleHookPatternVi: '3 câu hỏi khách hỏi nhiều nhất trước khi chốt [SKU] — trả lời thẳng bằng thông số thật.'
    }
  ]),
  platforms: Object.freeze({
    tiktok: {
      id: 'tiktok',
      labelVi: 'TikTok / TikTok Shop',
      hardLimit: 4000,
      apiLimit: 2200,
      foldChars: 90,
      optimalChars: [80, 220],
      hashtagRange: [3, 5],
      weeklyCadence: '5–7 video/tuần',
      seoRuleVi: 'Đưa từ khóa sản phẩm + nỗi đau vào 90 ký tự đầu và tên hiển thị tìm kiếm; tránh hashtag rác #fyp/#foryou/#xuhuong.',
      ctaRuleVi: 'Kêu gọi tự nhiên gắn giỏ hàng góc trái hoặc lưu clip xem lại, không ép bình luận máy móc.',
      forbiddenPatternsVi: ['Quá 8 hashtag', 'Nhồi #fyp #foryou #xuhuong', 'Từ ngữ y tế/chữa bệnh TT 06/2011']
    },
    facebook_reels: {
      id: 'facebook_reels',
      labelVi: 'Facebook Reels & Page',
      hardLimit: 63206,
      foldChars: 125,
      optimalChars: [100, 350],
      hashtagRange: [1, 2],
      weeklyCadence: '4–6 reels/tuần',
      seoRuleVi: 'Mở đầu 125 ký tự như một câu chia sẻ thật; dùng tối đa 1–2 hashtag chuyên ngành.',
      ctaRuleVi: 'Khuyến khích lưu bài hoặc chia sẻ trải nghiệm thật; cấm engagement-bait ("chấm .", "tag 3 bạn", "nhắn 1 nhận quà").',
      forbiddenPatternsVi: ['Engagement-bait: comment / chấm . / tag 3 bạn / ib nhận quà', 'Quá nhiều hashtag (>3)', 'Từ cấm TT 06/2011']
    },
    instagram_reels: {
      id: 'instagram_reels',
      labelVi: 'Instagram Reels & Carousel',
      hardLimit: 2200,
      foldChars: 125,
      optimalChars: [110, 320],
      hashtagRange: [3, 5],
      weeklyCadence: '3–5 reels/tuần',
      seoRuleVi: 'Viết 125 ký tự đầu gãy gọn giữ nhịp thẩm mỹ, tối đa 3–5 hashtag ngách; không dán URL chết http/https.',
      ctaRuleVi: 'Kêu gọi Save (Lưu lại) hoặc xem link bio/cửa hàng tự nhiên.',
      forbiddenPatternsVi: ['Dán URL http:// hoặc https:// trong caption', 'Quá 5 hashtag', 'Từ cấm TT 06/2011']
    },
    shopee_video: {
      id: 'shopee_video',
      labelVi: 'Shopee Video & Feed',
      hardLimit: 1500,
      foldChars: 100,
      optimalChars: [120, 350],
      hashtagRange: [3, 5],
      weeklyCadence: '7–14 clip/tuần',
      seoRuleVi: 'Nêu rõ tên SKU + thông số vật lý + công năng chuẩn S0 trong 100 ký tự đầu để ăn đề xuất tìm kiếm sàn.',
      ctaRuleVi: 'Chỉ dẫn bấm giỏ hàng cam/voucher trực tiếp trên Shopee; TUYỆT ĐỐI không kéo sang nền tảng ngoài hay xin SĐT/Zalo.',
      forbiddenPatternsVi: ['Zalo / SĐT / chuyển khoản / inbox riêng', 'Nhắc Facebook / TikTok / Instagram / YouTube / http / .vn / .com', 'Nói quá: số 1, khỏi 100%']
    },
    youtube_shorts: {
      id: 'youtube_shorts',
      labelVi: 'YouTube Shorts',
      titleHardLimit: 100,
      titleOptimal: 65,
      descHardLimit: 5000,
      foldChars: 100,
      optimalChars: [150, 450],
      hashtagRange: [3, 5],
      weeklyCadence: '3–5 shorts/tuần',
      seoRuleVi: 'Bắt buộc có Title SEO <= 65 ký tự (hard cap 100) chứa từ khóa chính + mô tả chi tiết kèm #Shorts.',
      ctaRuleVi: 'Kêu gọi đăng ký kênh hoặc xem mô tả/sản phẩm gắn thẻ chuẩn.',
      forbiddenPatternsVi: ['Thiếu Title hoặc Title > 100 ký tự', 'Thiếu #Shorts', 'Quá 15 hashtag']
    }
  }),
  tones: Object.freeze([
    {
      id: 'spa_calm',
      labelVi: 'Thư Thái & Tinh Tế',
      voiceFit: 'Ngọc Huyền / Thục Đoan',
      doVi: 'Nhịp câu nhẹ nhàng, giàu cảm giác chạm vật liệu và không gian sạch thoáng.',
      dontVi: 'Không viết hoa toàn bộ hay giật tít quá gắt.'
    },
    {
      id: 'lab_proof',
      labelVi: 'Khoa Học & Thông Số Thật',
      voiceFit: 'Hải Đăng / Ngọc Huyền',
      doVi: 'Đưa số đo, vật liệu, kết quả test cận cảnh rõ ràng, mạch lạc.',
      dontVi: 'Không suy diễn thành công dụng y tế hay cam kết quá giới hạn S0.'
    },
    {
      id: 'koc_authentic',
      labelVi: 'KOC Chia Sẻ Thật',
      voiceFit: 'Trúc Ly / Thục Đoan',
      doVi: 'Ngôn ngữ gần gũi như người đã dùng 7 ngày chia sẻ lại kinh nghiệm thật.',
      dontVi: 'Không dùng văn mẫu sáo rỗng hay câu view rẻ tiền.'
    },
    {
      id: 'direct_response',
      labelVi: 'Chốt Đơn Sắc Nét',
      voiceFit: 'Thùy Dung / Adam',
      doVi: 'Đi thẳng vào vấn đề, bằng chứng so sánh và giá trị dài hạn rõ ràng.',
      dontVi: 'Không tạo giá ảo hoặc thúc ép bằng từ cấm.'
    },
    {
      id: 'editorial_luxury',
      labelVi: 'Editorial Chuẩn TVC',
      voiceFit: 'Ngọc Huyền / Hải Đăng',
      doVi: 'Câu chữ chắt lọc, ít tính từ thừa, tôn vinh đường nét chế tác S0.',
      dontVi: 'Không lạm dụng emoji hay slang thiếu tinh tế.'
    },
    {
      id: 'pov_relatable',
      labelVi: 'POV Đời Thường Dễ Đồng Cảm',
      voiceFit: 'Trúc Ly / Adam',
      doVi: 'Mở đầu bằng tình huống ai cũng từng gặp trong sinh hoạt hằng ngày.',
      dontVi: 'Không công kích cá nhân hay tạo tình huống phi thực tế.'
    }
  ])
});

const FRAMEWORK_IDS = new Set(CAPTION_RESEARCH_PLAYBOOK.frameworks.map((f) => f.id));
const TONE_IDS = new Set(CAPTION_RESEARCH_PLAYBOOK.tones.map((t) => t.id));
const PLATFORM_IDS = Object.keys(CAPTION_RESEARCH_PLAYBOOK.platforms);

function cleanStr(v, max = 5000) {
  if (typeof v !== 'string') return '';
  return v.trim().slice(0, max);
}

function normalizeHashtags(raw) {
  const arr = Array.isArray(raw)
    ? raw
    : (typeof raw === 'string' ? raw.split(/[\s,]+/u) : []);
  const out = [];
  const seen = new Set();
  for (const item of arr) {
    let tag = String(item || '').trim().replace(/^#+/u, '');
    tag = tag.replace(/[^\p{L}\p{N}_]/gu, '');
    if (!tag) continue;
    const formatted = `#${tag}`;
    const key = formatted.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(formatted);
    }
  }
  return out;
}

function formatPriceVnd(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return null;
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(num))}đ`;
}

function normalizeProductCtx(raw) {
  const ctx = raw && typeof raw === 'object' ? raw : {};
  const list = (v, fb) => {
    const arr = Array.isArray(v) ? v.map((x) => cleanStr(String(x || ''), 240)).filter(Boolean) : [];
    return arr.length ? arr : fb;
  };
  return {
    brandName: cleanStr(ctx.brandName, 120) || 'Thương hiệu',
    skuName: cleanStr(ctx.skuName || ctx.productName || ctx.product, 160) || 'Sản phẩm chủ lực',
    skuCode: cleanStr(ctx.skuCode, 64) || '',
    category: cleanStr(ctx.category, 80) || '',
    retailPriceVnd: Number.isFinite(Number(ctx.retailPriceVnd)) && Number(ctx.retailPriceVnd) > 0 ? Number(ctx.retailPriceVnd) : null,
    comparePriceVnd: Number.isFinite(Number(ctx.comparePriceVnd)) && Number(ctx.comparePriceVnd) > 0 ? Number(ctx.comparePriceVnd) : null,
    keySpecs: list(ctx.keySpecs, ['Cấu tạo chuẩn nguyên bản S0 cầm chắc tay', 'Hoàn thiện tỉ mỉ dùng bền mỗi ngày']),
    corePain: cleanStr(ctx.corePain, 260) || 'đồ phổ thông nhanh xuống cấp và bất tiện khi dùng hằng ngày',
    proofPoints: list(ctx.proofPoints, ['Kiểm chứng trực tiếp cận cảnh thao tác thực tế']),
    routineNote: cleanStr(ctx.routineNote, 260) || 'Thao tác gọn nhẹ 1–2 phút mỗi ngày',
    careNote: cleanStr(ctx.careNote, 260) || 'Vệ sinh sạch và để khô thoáng sau khi dùng',
    packagingNote: cleanStr(ctx.packagingNote, 260) || 'Hộp chính hãng S0 nguyên vẹn đủ tem nhãn',
    blockedTokens: Array.isArray(ctx.blockedTokens) ? ctx.blockedTokens : []
  };
}

export function formatFullCaption(entry = {}) {
  const hashtags = normalizeHashtags(entry.hashtags || entry.hashtagsJson || []);
  const parts = [
    cleanStr(entry.hookLine || entry.hook_line || '', 1000),
    cleanStr(entry.bodyText || entry.body_text || '', 40000),
    cleanStr(entry.ctaLine || entry.cta_line || '', 1000),
    hashtags.join(' ')
  ].filter(Boolean);
  return parts.join('\n\n');
}

const SHOPEE_FORBIDDEN_PATTERNS = Object.freeze([
  { label: 'zalo', re: /(?:^|[^\p{L}\p{N}])zalo(?:$|[^\p{L}\p{N}])/iu },
  { label: 'sđt', re: /(?:^|[^\p{L}\p{N}])(sđt|sdt|so dien thoai|số điện thoại)(?:$|[^\p{L}\p{N}])/iu },
  { label: 'fb.com', re: /fb\.com/iu },
  { label: 'facebook', re: /(?:^|[^\p{L}\p{N}])facebook(?:$|[^\p{L}\p{N}])/iu },
  { label: 'tiktok', re: /(?:^|[^\p{L}\p{N}])tiktok(?:$|[^\p{L}\p{N}])/iu },
  { label: 'instagram', re: /(?:^|[^\p{L}\p{N}])instagram(?:$|[^\p{L}\p{N}])/iu },
  { label: 'youtube', re: /(?:^|[^\p{L}\p{N}])youtube(?:$|[^\p{L}\p{N}])/iu },
  { label: 'http://', re: /http:\/\//iu },
  { label: 'https://', re: /https:\/\//iu },
  { label: '.vn', re: /(?:^|\s|[a-z0-9-])\.vn(?:\b|\/|$)/iu },
  { label: '.com', re: /(?:^|\s|[a-z0-9-])\.com(?:\b|\/|$)/iu },
  { label: 'chuyển khoản', re: /(?:^|[^\p{L}\p{N}])(chuyển khoản|chuyen khoan)(?:$|[^\p{L}\p{N}])/iu },
  { label: 'inbox riêng', re: /(?:^|[^\p{L}\p{N}])(inbox riêng|inbox rieng)(?:$|[^\p{L}\p{N}])/iu },
  { label: 'số 1', re: /(?:^|[^\p{L}\p{N}])(số 1|so 1)(?:$|[^\p{L}\p{N}])/iu },
  { label: 'khỏi 100%', re: /(khỏi 100%|khoi 100%)/iu }
]);

/**
 * Lint a caption entry against TT 06/2011, S0 blocked tokens, AND 2025-2026 platform publishing rules.
 */
export function lintCaptionForPlatform(entry = {}, productContext = {}) {
  const platform = String(entry.platform || 'tiktok').trim().toLowerCase();
  const title = cleanStr(entry.title || '', 500);
  const hookLine = cleanStr(entry.hookLine || entry.hook_line || '', 1500);
  const hashtags = normalizeHashtags(entry.hashtags || entry.hashtagsJson || []);
  const fullCaption = cleanStr(entry.fullCaption || entry.full_caption || formatFullCaption(entry), 65000);

  const combinedText = [title, fullCaption].filter(Boolean).join('\n');
  const combinedNorm = stripViDiacritics(combinedText);

  const compliance = auditDeepScriptCompliance(
    [{
      clipIndex: 1,
      role: platform,
      storyDepthLayer: cleanStr(entry.frameworkId || entry.framework_id || 'caption', 64) || 'caption',
      deepVoScript: combinedText,
      continuityAnchor: cleanStr(entry.ctaLine || entry.cta_line || '', 500)
    }],
    productContext
  );

  const platformErrors = [];
  const platformWarnings = [];

  if (!fullCaption.trim()) {
    platformErrors.push('Nội dung caption không được để trống.');
  }

  if (platform === 'shopee_video') {
    for (const rule of SHOPEE_FORBIDDEN_PATTERNS) {
      if (rule.re.test(combinedText) || rule.re.test(combinedNorm)) {
        platformErrors.push(`Shopee Video cấm nội dung điều hướng/nói quá: "${rule.label}".`);
      }
    }
    if (fullCaption.length > 1500) {
      platformErrors.push(`Shopee Video vượt giới hạn 1.500 ký tự (${fullCaption.length}).`);
    }
    if (hookLine.length > 100) {
      platformWarnings.push(`Hook ${hookLine.length} ký tự dài hơn điểm gập 100 ký tự trên Shopee Video.`);
    }
  } else if (platform === 'tiktok') {
    if (hookLine.length > 100) {
      platformWarnings.push(`Hook TikTok ${hookLine.length} ký tự hơi dài (nên <= 90–100 ký tự trước "...xem thêm").`);
    }
    if (hashtags.some((h) => /^#(fyp|foryou|xuhuong)$/iu.test(h))) {
      platformWarnings.push('Tránh hashtag rác #fyp / #foryou / #xuhuong; ưu tiên hashtag đúng ngách sản phẩm.');
    }
    if (hashtags.length > 8) {
      platformErrors.push(`TikTok tối đa 8 hashtag (hiện có ${hashtags.length}).`);
    }
    if (fullCaption.length > 4000) {
      platformErrors.push(`TikTok vượt giới hạn cứng 4.000 ký tự (${fullCaption.length}).`);
    }
  } else if (platform === 'facebook_reels') {
    const low = combinedText.toLowerCase();
    if (
      low.includes('comment ') ||
      /ch[ấa]m\s*\./iu.test(low) ||
      /tag\s+3\s+b[ạa]n/iu.test(low) ||
      /nh[ắa]n\s+1\s+nh[ậa]n\s+qu[àa]/iu.test(low) ||
      /ib\s+nh[ậa]n\s+qu[àa]/iu.test(low)
    ) {
      platformErrors.push('Facebook Reels cấm câu kéo tương tác giả (engagement-bait: comment, chấm ., tag 3 bạn, nhắn 1 nhận quà, ib nhận quà).');
    }
    if (hashtags.length > 3) {
      platformWarnings.push(`Facebook Reels chỉ nên dùng 1–2 hashtag (hiện có ${hashtags.length}).`);
    }
    if (fullCaption.length > 63206) {
      platformErrors.push(`Facebook Reels vượt giới hạn ký tự (${fullCaption.length}).`);
    }
  } else if (platform === 'instagram_reels') {
    if (hookLine.length > 125) {
      platformWarnings.push(`Hook Instagram ${hookLine.length} ký tự vượt nếp gấp 125 ký tự.`);
    }
    if (hashtags.length > 5) {
      platformErrors.push(`Instagram Reels tối đa 5 hashtag (hiện có ${hashtags.length}).`);
    }
    if (/https?:\/\//iu.test(fullCaption)) {
      platformErrors.push('Instagram Reels không hỗ trợ bấm link URL trực tiếp trong caption.');
    }
    if (fullCaption.length > 2200) {
      platformErrors.push(`Instagram Reels vượt giới hạn 2.200 ký tự (${fullCaption.length}).`);
    }
  } else if (platform === 'youtube_shorts') {
    if (!title.trim()) {
      platformErrors.push('YouTube Shorts bắt buộc có Title SEO.');
    } else {
      if (title.length > 100) {
        platformErrors.push(`Title YouTube Shorts vượt giới hạn cứng 100 ký tự (${title.length}).`);
      } else if (title.length > 65) {
        platformWarnings.push(`Title YouTube Shorts ${title.length} ký tự hơi dài (tối ưu <= 65 ký tự).`);
      }
    }
    if (!hashtags.some((h) => /^#shorts$/i.test(h))) {
      platformWarnings.push('YouTube Shorts nên kèm #Shorts trong bộ hashtag.');
    }
    if (hashtags.length > 15) {
      platformErrors.push(`YouTube Shorts tối đa 15 hashtag (hiện có ${hashtags.length}).`);
    }
    if (fullCaption.length > 5000) {
      platformErrors.push(`Mô tả YouTube Shorts vượt giới hạn 5.000 ký tự (${fullCaption.length}).`);
    }
  }

  const pass =
    compliance.tt06Violations.length === 0 &&
    compliance.s0BlockedHits.length === 0 &&
    platformErrors.length === 0;

  return {
    pass,
    tt06Violations: compliance.tt06Violations,
    s0BlockedHits: compliance.s0BlockedHits,
    platformErrors,
    platformWarnings,
    charCount: fullCaption.length,
    hookLength: hookLine.length,
    hashtagCount: hashtags.length
  };
}

function buildSkuHashtagStem(skuName, brandName) {
  const toTag = (raw) => stripViDiacritics(raw).replace(/[^a-z0-9]+/g, '');
  const brandTag = toTag(brandName).slice(0, 20);
  const skuTag = toTag(skuName).slice(0, 26);
  return {
    brandTag: brandTag ? `#${brandTag}` : '#HangChinhHang',
    skuTag: skuTag ? `#${skuTag}` : '#ReviewThat'
  };
}

function buildFrameworkBody({ frameworkId, toneMood, ctx, hookText, proof1, proof2, spec1, spec2, priceLine, platformId }) {
  const toneLead = {
    spa_calm: 'Trải nghiệm nhẹ nhàng mỗi ngày:',
    lab_proof: 'Kiểm chứng cấu tạo thực tế:',
    koc_authentic: 'Chia sẻ thật sau khi dùng trực tiếp:',
    direct_response: 'Điểm chốt đáng giá nhất:',
    editorial_luxury: 'Chuẩn hoàn thiện tinh gọn:',
    pov_relatable: 'Tình huống quen thuộc hằng ngày:'
  }[toneMood] || 'Góc nhìn thực tế:';

  switch (frameworkId) {
    case 'AIDA':
      return `${toneLead} ${ctx.skuName} từ ${ctx.brandName} tập trung vào ${spec1} và ${spec2}. ${proof1}. ${ctx.routineNote}${priceLine ? ` (${priceLine})` : ''}.`;
    case 'PAS':
      return `Nhiều người vẫn gặp cảnh ${ctx.corePain}. Thay vì tốn công thay đồ kém bền, ${ctx.skuName} giải quyết gọn bằng ${spec1} — ${proof1}.`;
    case 'PASS':
      return `${toneLead} Khi gặp tình trạng ${ctx.corePain}, điểm mấu chốt nằm ở vật liệu: ${spec1} kết hợp ${spec2}. Bằng chứng cận cảnh: ${proof1}. ${proof2}.`;
    case 'STORYTELLING':
      return `${toneLead} Trước đây mình rất ngại vì ${ctx.corePain}. Đổi sang ${ctx.skuName} (${spec1}), duy trì ${ctx.routineNote.toLowerCase()} và ${ctx.careNote.toLowerCase()}, cảm giác khác hẳn ngay tuần đầu.`;
    case 'BAB':
      return `Trước: ${ctx.corePain}. Sau khi dùng ${ctx.skuName}: ${ctx.routineNote} với độ chắc tay từ ${spec1}. Cầu nối nằm ở ${spec2} — ${proof1}.`;
    case 'FAB':
      return `Thông số lõi S0: ${spec1} · ${spec2}. Lợi thế thực tế: ${proof1}. Nhờ vậy bạn dùng bền mỗi ngày mà vẫn giữ gọn thói quen chăm sóc (${ctx.careNote.toLowerCase()}).`;
    case 'OBJECTION_QA':
      return `1) Có bền không? ${spec1}. 2) Khác gì hàng rẻ? ${proof1}. 3) Bảo quản ra sao? ${ctx.careNote}.${priceLine ? ` Mức giá chuẩn: ${priceLine}.` : ''}`;
    case 'HVC':
    default: {
      const compactSpec = platformId === 'tiktok' ? spec1 : `${spec1} · ${spec2}`;
      return `${toneLead} ${compactSpec}. ${proof1}${hookText ? ` — ${hookText}` : ''}.`;
    }
  }
}

/**
 * Generate multi-platform, lint-clean captions parameterized 100% from productContext.
 */
export function generateMultiPlatformCaptions({
  projectId = '',
  videoInfo = null,
  conceptInfo = null,
  productContext = {},
  platforms = PLATFORM_IDS,
  frameworkId = 'PASS',
  toneMood = 'koc_authentic',
  goldenPatterns = [],
  activeTasteRule = null,
  authoredBy = 'caption-studio-engine'
} = {}) {
  const ctx = normalizeProductCtx(productContext);
  const fw = FRAMEWORK_IDS.has(String(frameworkId).toUpperCase())
    ? String(frameworkId).toUpperCase()
    : 'PASS';
  const tone = TONE_IDS.has(toneMood) ? toneMood : 'koc_authentic';
  const targetPlatforms = (Array.isArray(platforms) && platforms.length ? platforms : PLATFORM_IDS)
    .map((p) => String(p || '').toLowerCase())
    .filter((p) => CAPTION_RESEARCH_PLAYBOOK.platforms[p]);
  const finalPlatforms = targetPlatforms.length ? targetPlatforms : PLATFORM_IDS;

  const hookText = cleanStr(conceptInfo?.hookText || conceptInfo?.hook_text || videoInfo?.title || '', 140);
  const spec1 = ctx.keySpecs[0];
  const spec2 = ctx.keySpecs[1] || ctx.keySpecs[0];
  const proof1 = ctx.proofPoints[0];
  const proof2 = ctx.proofPoints[1] || ctx.proofPoints[0];
  const retailText = formatPriceVnd(ctx.retailPriceVnd);
  const compareText = formatPriceVnd(ctx.comparePriceVnd);
  const priceLine = retailText && compareText && ctx.comparePriceVnd > ctx.retailPriceVnd
    ? `${retailText} (thay vì ${compareText})`
    : (retailText || '');

  const { brandTag, skuTag } = buildSkuHashtagStem(ctx.skuName, ctx.brandName);
  const tasteKeywords = Array.isArray(activeTasteRule?.ruleDelta?.topCleanHashtags)
    ? activeTasteRule.ruleDelta.topCleanHashtags.map((t) => String(t)).filter((t) => !/^#(fyp|foryou|xuhuong)$/iu.test(t))
    : [];
  const goldenHint = Array.isArray(goldenPatterns) && goldenPatterns.length
    ? cleanStr(goldenPatterns[0]?.hookLine || goldenPatterns[0]?.hook_line || '', 80)
    : '';

  const results = [];
  for (const platformId of finalPlatforms) {
    const spec = CAPTION_RESEARCH_PLAYBOOK.platforms[platformId];
    let title = '';
    let hookLine = '';
    let ctaLine = '';
    let hashtags = [];
    let seoKeywords = [ctx.skuName, ctx.brandName, spec1].filter(Boolean).slice(0, 5);
    let publishingTipVi = '';

    if (platformId === 'tiktok') {
      hookLine = `${ctx.skuName}: ${spec1}`.slice(0, 88);
      ctaLine = 'Xem chi tiết bản chính hãng S0 ở giỏ hàng góc trái hoặc lưu video để đối chiếu.';
      hashtags = normalizeHashtags([brandTag, skuTag, '#ReviewChanThat', ...(tasteKeywords.slice(0, 1))]).slice(0, 4);
      publishingTipVi = `Hook ${hookLine.length}/90 ký tự trước điểm gập · ${spec.weeklyCadence}.`;
    } else if (platformId === 'facebook_reels') {
      hookLine = `Dùng ${ctx.skuName} mới thấy rõ khác biệt từ ${spec1}.`.slice(0, 118);
      ctaLine = 'Lưu lại bài viết này nếu bạn đang tìm một lựa chọn bền và dễ bảo quản hằng ngày.';
      hashtags = normalizeHashtags([brandTag, skuTag]).slice(0, 2);
      publishingTipVi = `Dưới nếp gấp 125 ký tự · ${hashtags.length} hashtag sạch, 0 engagement-bait.`;
    } else if (platformId === 'instagram_reels') {
      hookLine = `${ctx.brandName} · ${ctx.skuName}: gọn gàng từ ${spec1}.`.slice(0, 115);
      ctaLine = 'Nhấn Lưu để xem lại cách chọn và bảo quản chuẩn S0.';
      hashtags = normalizeHashtags([brandTag, skuTag, '#DailyRoutine', '#ProductCraft']).slice(0, 4);
      publishingTipVi = 'Tối đa 5 hashtag ngách, không dán URL chết trong caption.';
    } else if (platformId === 'shopee_video') {
      hookLine = `[Chính hãng ${ctx.brandName}] ${ctx.skuName} · ${spec1}`.slice(0, 96);
      ctaLine = `Bấm giỏ hàng để xem ưu đãi${retailText ? ` ${retailText}` : ''} và ${ctx.packagingNote.toLowerCase()}.`;
      hashtags = normalizeHashtags([brandTag, skuTag, '#ShopeeVideo', '#HangChinhHang']).slice(0, 4);
      publishingTipVi = 'Sạch 100% điều hướng ngoài sàn, nêu rõ thông số S0 trong 100 ký tự đầu.';
    } else if (platformId === 'youtube_shorts') {
      title = `${ctx.skuName} ${ctx.brandName}: Kiểm chứng ${spec1}`.slice(0, 62);
      hookLine = `Kiểm chứng thực tế ${ctx.skuName} (${ctx.brandName}) qua ${spec1}.`.slice(0, 95);
      ctaLine = 'Đăng ký kênh để xem thêm các bài test vật liệu cận cảnh và hướng dẫn sử dụng chi tiết.';
      hashtags = normalizeHashtags(['#Shorts', brandTag, skuTag, '#ReviewVatLieu']).slice(0, 4);
      publishingTipVi = `Title SEO ${title.length}/65 ký tự + kèm #Shorts trong mô tả.`;
    }

    const bodyText = buildFrameworkBody({
      frameworkId: fw,
      toneMood: tone,
      ctx,
      hookText: goldenHint ? '' : hookText,
      proof1,
      proof2,
      spec1,
      spec2,
      priceLine,
      platformId
    });

    const entry = {
      projectId,
      brandName: ctx.brandName,
      skuCode: ctx.skuCode,
      conceptId: conceptInfo?.conceptId || videoInfo?.conceptId || 'C02',
      videoId: videoInfo?.id || null,
      platform: platformId,
      frameworkId: fw,
      toneMood: tone,
      title,
      hookLine,
      bodyText,
      ctaLine,
      hashtags,
      seoKeywords,
      publishingTipVi,
      authoredBy,
      appliedTasteRuleVersion: activeTasteRule?.versionId || null
    };
    entry.fullCaption = formatFullCaption(entry);
    entry.charCount = entry.fullCaption.length;
    entry.platformLint = lintCaptionForPlatform(entry, ctx);
    results.push(entry);
  }

  return results;
}

/**
 * Distills a proposed Scoped Taste Rulebook update from verified Golden / observed captions.
 * Note: This is a Scoped Prompt & Pattern Rulebook (Few-Shot Taste Memory), NOT model-weight training.
 */
export function distillTasteRuleProposal({
  captions = [],
  observedMetricsByCaption = {},
  proposedBy = 'caption-backfill-agent'
} = {}) {
  const list = Array.isArray(captions) ? captions : [];
  const scored = list.map((c) => {
    const m = observedMetricsByCaption?.[c.id] || null;
    const isGolden = c.qaStatus === 'golden_verified' || c.qaStatus === 'cd_approved' || c.qa_status === 'golden_verified' || c.qa_status === 'cd_approved';
    const score = (isGolden ? 100 : 0) + (m ? Number(m.orders || 0) * 50 + Number(m.ctrPct || m.ctr_pct || 0) * 10 + Number(m.saves || 0) * 2 + Number(m.views || 0) * 0.01 : 0);
    return { caption: c, metrics: m, isGolden, score };
  }).sort((a, b) => b.score - a.score);

  const winners = scored.filter((x) => x.isGolden || x.metrics);
  const sample = winners.length ? winners : scored.slice(0, 5);

  const preferredFrameworksByPlatform = {};
  const hookLengths = [];
  const tagCounts = new Map();
  const fewShotCaptionIds = [];
  let totalViews = 0;
  let totalOrders = 0;
  let ctrSum = 0;
  let observedCount = 0;

  for (const item of sample) {
    const c = item.caption;
    const plat = c.platform || 'tiktok';
    const fw = c.frameworkId || c.framework_id || 'PASS';
    if (!preferredFrameworksByPlatform[plat]) preferredFrameworksByPlatform[plat] = fw;
    const hook = String(c.hookLine || c.hook_line || '');
    if (hook.length) hookLengths.push(hook.length);
    const tags = normalizeHashtags(c.hashtags || c.hashtagsJson || c.hashtags_json || []);
    for (const tag of tags) {
      if (/^#(fyp|foryou|xuhuong)$/iu.test(tag)) continue;
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    }
    if (c.id) fewShotCaptionIds.push(c.id);
    if (item.metrics) {
      observedCount += 1;
      totalViews += Number(item.metrics.views || 0);
      totalOrders += Number(item.metrics.orders || 0);
      ctrSum += Number(item.metrics.ctrPct ?? item.metrics.ctr_pct ?? 0);
    }
  }

  const avgWinningHookChars = hookLengths.length
    ? Math.round(hookLengths.reduce((a, b) => a + b, 0) / hookLengths.length)
    : 85;

  const topCleanHashtags = [...tagCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([tag]) => tag);

  return {
    proposedBy: cleanStr(proposedBy, 80) || 'caption-backfill-agent',
    ruleDelta: {
      rulebookType: 'scoped_few_shot_taste_memory',
      preferredFrameworksByPlatform,
      avgWinningHookChars,
      topCleanHashtags,
      bannedSlopReminders: ['Không từ cấm TT 06/2011', 'Không token S0 bị chặn', 'Không link ngoài trên Shopee Video', 'Không engagement-bait trên Facebook'],
      fewShotCaptionIds: fewShotCaptionIds.slice(0, 10),
      evidenceCount: sample.length
    },
    evalSummary: {
      totalInspected: list.length,
      goldenCount: scored.filter((x) => x.isGolden).length,
      observedCount,
      avgCtrPct: observedCount ? Number((ctrSum / observedCount).toFixed(2)) : 0,
      totalOrders,
      totalViews
    }
  };
}

/**
 * Builds clean NDJSON/JSONL lines for verified Golden/CD-approved captions paired with observed metrics & taste rules.
 */
export function buildFinetuneJsonl(captions = [], tasteRules = [], observedMetricsByCaption = {}) {
  const list = Array.isArray(captions) ? captions : [];
  const rules = Array.isArray(tasteRules) ? tasteRules : [];
  const activeRule = rules.find((r) => r.status === 'active') || rules[0] || null;
  const lines = [];

  for (const c of list) {
    const qaStatus = c.qaStatus || c.qa_status || 'draft';
    if (qaStatus !== 'golden_verified' && qaStatus !== 'cd_approved') continue;
    const metrics = observedMetricsByCaption?.[c.id] || c.observedMetrics || null;
    const record = {
      metadata: {
        captionId: c.id,
        projectId: c.projectId || c.project_id,
        brandName: c.brandName || c.brand_name || null,
        skuCode: c.skuCode || c.sku_code || null,
        conceptId: c.conceptId || c.concept_id || null,
        videoId: c.videoId || c.video_id || null,
        qaStatus,
        authoredBy: c.authoredBy || c.authored_by || null,
        approvedBy: c.approvedBy || c.approved_by || null,
        version: Number(c.version || 1)
      },
      platform: c.platform,
      frameworkId: c.frameworkId || c.framework_id,
      toneMood: c.toneMood || c.tone_mood,
      promptInput: {
        brandName: c.brandName || c.brand_name || null,
        skuCode: c.skuCode || c.sku_code || null,
        platform: c.platform,
        frameworkId: c.frameworkId || c.framework_id,
        toneMood: c.toneMood || c.tone_mood
      },
      goldenOutput: {
        title: c.title || '',
        hookLine: c.hookLine || c.hook_line || '',
        bodyText: c.bodyText || c.body_text || '',
        ctaLine: c.ctaLine || c.cta_line || '',
        hashtags: Array.isArray(c.hashtags) ? c.hashtags : (Array.isArray(c.hashtagsJson) ? c.hashtagsJson : []),
        fullCaption: c.fullCaption || c.full_caption || formatFullCaption(c)
      },
      observedMetrics: metrics,
      finetuneNotes: c.finetuneNotes || c.finetune_notes || null,
      activeTasteRuleVersion: activeRule?.versionId || activeRule?.version_id || null
    };
    lines.push(JSON.stringify(record));
  }

  return lines.join('\n');
}
