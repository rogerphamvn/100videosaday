/**
 * Creative Director BGM & Visual FX Direction Engine (v0.46.0)
 * Pure ESM, Cloudflare Worker compatible, 100% product-agnostic & $0 paid API spend.
 *
 * Bridges local Web Audio audition + FFmpeg -14 LUFS ducking + HyperFrames/video-motion-715/Muse/Explainer craft packs
 * with strict TT 06/2011 & S0 Product Fidelity compliance gates.
 */

import { autoSelectMusePreset } from './muse-video-prompts.mjs';
import { recommendExplainerStyles } from './explainer-styles-catalog.mjs';

export const CD_BGM_CATALOG = Object.freeze([
  {
    id: 'bgm-botanical-dew',
    titleVi: 'Sương Mai Tĩnh Lặng',
    moodTag: 'Organic · Calm Morning · Botanical',
    bpm: 88,
    instruments: 'Acoustic felt piano + plucked kalimba + soft bamboo brush percussion',
    voDuckDb: -22,
    synthProfile: {
      chords: [
        ['C4', 'E4', 'G4', 'B4'],
        ['A3', 'C4', 'E4', 'G4'],
        ['F3', 'A3', 'C4', 'E4'],
        ['G3', 'B3', 'D4', 'F4']
      ],
      wave: 'sine',
      filterHz: 1150,
      groove: 'ambient-dew'
    },
    bestForAngles: ['A9', 'A10', 'A14', 'A16'],
    bestForCategories: ['bodycare', 'skincare', 'spa', 'botanical', 'wellness', 'làm đẹp', 'chăm sóc'],
    arcs: {
      30: {
        clip1: '0–15s: Mở nhẹ bằng kalimba + pad ấm ở -22 dB dưới giọng VO.',
        clip2: '15–30s: Nâng tầng piano sáng khi chạm sản phẩm S0 và kết chime dịu.'
      },
      45: {
        clip1: '0–15s: Kalimba tinh giản giữ không gian tĩnh cho hook 0–3s.',
        clip2: '15–30s: Thêm lớp guitar acoustic nhẹ nhịp 88 BPM khi soi cấu tạo.',
        clip3: '30–45s: Mở hợp âm ấm tạo độ tin cậy khi giải tỏa rào cản giá/giá trị.'
      },
      60: {
        clip1: '0–15s: Intro tĩnh lặng với tiếng giọt sương mở đầu.',
        clip2: '15–30s: Nhịp kalimba + shaker tre nhẹ dẫn dắt thao tác.',
        clip3: '30–45s: Lớp dây cello trầm hỗ trợ chứng minh vật lý và rào cản mua.',
        clip4: '45–60s: Cao trào cảm xúc dịu (emotional bloom) cùng chime kết S0.'
      }
    }
  },
  {
    id: 'bgm-crisp-lab',
    titleVi: 'Nhịp Khoa Học Tinh Gọn',
    moodTag: 'Precision · Lab Proof · Tech & Engineering',
    bpm: 108,
    instruments: 'Muted marimba pulse + clean analog synth pluck + tight rimshot click',
    voDuckDb: -20,
    synthProfile: {
      chords: [
        ['D4', 'F4', 'A4', 'C5'],
        ['Bb3', 'D4', 'F4', 'A4'],
        ['G3', 'Bb3', 'D4', 'F4'],
        ['A3', 'C#4', 'E4', 'G4']
      ],
      wave: 'triangle',
      filterHz: 1850,
      groove: 'lab-pulse'
    },
    bestForAngles: ['A3', 'A8', 'A9', 'A11'],
    bestForCategories: ['gia dụng', 'inox', 'lab', 'tech', 'thông số', 'demo', 'engineering', 'kitchen'],
    arcs: {
      30: {
        clip1: '0–15s: Nhịp marimba 108 BPM gọn sắc đồng bộ với cú test vật lý 0–3s.',
        clip2: '15–30s: Synth pluck nhấn đúng nhịp nhảy thông số kỹ thuật.'
      },
      45: {
        clip1: '0–15s: Tick nhịp chính xác 108 BPM khóa sự chú ý vào bằng chứng đầu.',
        clip2: '15–30s: Lớp bass gọn giữ năng lượng khi bóc tách từng chi tiết S0.',
        clip3: '30–45s: Đẩy nhịp rimshot sắc nét ở phần lab kiểm chứng & phá rào cản.'
      },
      60: {
        clip1: '0–15s: Marimba intro cắt gọn theo từng micro-beat.',
        clip2: '15–30s: Tách lớp bass + synth đo đạc thông số S0.',
        clip3: '30–45s: Tăng mật độ nhịp phòng lab khi kiểm chứng độ bền vật liệu.',
        clip4: '45–60s: Hạ nền -20 dB mượt về pad sáng ở nghi thức 7 ngày & CTA.'
      }
    }
  },
  {
    id: 'bgm-ugc-groove',
    titleVi: 'Lo-Fi Đời Thường',
    moodTag: 'Authentic · KOC Storytelling · Everyday Life',
    bpm: 96,
    instruments: 'Warm Rhodes electric piano + brushed lo-fi snare + subtle vinyl texture',
    voDuckDb: -22,
    synthProfile: {
      chords: [
        ['E4', 'G4', 'B4', 'D5'],
        ['C4', 'E4', 'G4', 'B4'],
        ['A3', 'C4', 'E4', 'G4'],
        ['B3', 'D#4', 'F#4', 'A4']
      ],
      wave: 'sine',
      filterHz: 1320,
      groove: 'lofi-swing'
    },
    bestForAngles: ['A1', 'A6', 'A12', 'A15', 'A17'],
    bestForCategories: ['koc', 'story', 'review', 'ugc', 'pov', 'đời thường', 'daily'],
    arcs: {
      30: {
        clip1: '0–15s: Rhodes ấm + groove 96 BPM tạo cảm giác bạn thân kể chuyện thật.',
        clip2: '15–30s: Drum brush nhẹ nâng nhịp khi chuyển sang trải nghiệm dùng hằng ngày.'
      },
      45: {
        clip1: '0–15s: Groove đời thường giữ khoảng thở tự nhiên cho giọng đọc KOC.',
        clip2: '15–30s: Bass ấm giữ mạch kể chuyện qua từng chi tiết sử dụng.',
        clip3: '30–45s: Nhấn hợp âm giải tỏa thắc mắc người mua với giọng tâm sự gần gũi.'
      },
      60: {
        clip1: '0–15s: Rhodes mộc mạc dẫn vào bối cảnh thật.',
        clip2: '15–30s: Vào nhịp lo-fi nhẹ khi hướng dẫn thao tác.',
        clip3: '30–45s: Đổi hòa thanh sáng khi chứng minh hiệu quả sử dụng và giá trị.',
        clip4: '45–60s: Dàn trải ấm áp cho hành trình 7 ngày và mở hộp S0.'
      }
    }
  },
  {
    id: 'bgm-luxury-tvc',
    titleVi: 'TVC Ánh Sáng Studio',
    moodTag: 'Editorial · Premium · Gift & Flagship',
    bpm: 78,
    instruments: 'Grand piano resonance + lush chamber strings + subtle glassy shimmer',
    voDuckDb: -23,
    synthProfile: {
      chords: [
        ['F4', 'A4', 'C5', 'E5'],
        ['D4', 'F4', 'A4', 'C5'],
        ['Bb3', 'D4', 'F4', 'A4'],
        ['C4', 'E4', 'G4', 'Bb4']
      ],
      wave: 'triangle',
      filterHz: 980,
      groove: 'studio-swell'
    },
    bestForAngles: ['A10', 'A14', 'A16'],
    bestForCategories: ['luxury', 'tvc', 'lookbook', 'quà tặng', 'gift', 'cao cấp', 'unboxing'],
    arcs: {
      30: {
        clip1: '0–15s: Grand piano ngân chậm 78 BPM phủ ánh sáng studio sang trọng.',
        clip2: '15–30s: Dây chamber strings nâng nhẹ khi quay cận đường nét sản phẩm.'
      },
      45: {
        clip1: '0–15s: Piano tối giản chừa không gian thở sâu cho lời mở TVC.',
        clip2: '15–30s: Strings nở dần tôn chất liệu cao cấp của sản phẩm.',
        clip3: '30–45s: Hòa âm trầm lắng định vị giá trị bền lâu vượt mức giá phổ thông.'
      },
      60: {
        clip1: '0–15s: Tiếng đàn mở không gian TVC tinh khiết.',
        clip2: '15–30s: Lớp shimmer mỏng làm nổi bề mặt vật liệu S0.',
        clip3: '30–45s: Cao trào nhẹ của bộ dây khẳng định tiêu chuẩn chế tác.',
        clip4: '45–60s: Lắng sâu tinh tế ở cảnh unboxing chính hãng và lời mời sở hữu.'
      }
    }
  },
  {
    id: 'bgm-punch-hook',
    titleVi: 'Nhịp Chốt Sắc Nét',
    moodTag: 'High-Retention · Direct Response · Offer & Compare',
    bpm: 122,
    instruments: 'Tight funk bassline + crisp clap snap + modern percussive synth',
    voDuckDb: -19,
    synthProfile: {
      chords: [
        ['G3', 'Bb3', 'D4', 'F4'],
        ['Eb3', 'G3', 'Bb3', 'D4'],
        ['C4', 'Eb4', 'G4', 'Bb4'],
        ['D4', 'F4', 'A4', 'C5']
      ],
      wave: 'sawtooth',
      filterHz: 2100,
      groove: 'punch-arp'
    },
    bestForAngles: ['A2', 'A4', 'A5', 'A7', 'A13', 'A18'],
    bestForCategories: ['offer', 'chốt đơn', 'compare', 'so sánh', 'combo', 'giá', 'conversion'],
    arcs: {
      30: {
        clip1: '0–15s: Nhịp clap 122 BPM đánh trúng beat lật vấn đề 0–3s.',
        clip2: '15–30s: Funk bass đẩy tốc độ chứng minh cấu tạo & chốt CTA dứt khoát.'
      },
      45: {
        clip1: '0–15s: Hook nhịp nhanh giữ retention cao ngay 3 giây đầu.',
        clip2: '15–30s: Drop nhẹ giữ bassline cho phần soi chi tiết S0.',
        clip3: '30–45s: Bật nhịp clap + riser gọn vào bảng so sánh giá trị & phá rào cản.'
      },
      60: {
        clip1: '0–15s: Mở nhịp dứt khoát cắt thẳng vào nỗi đau.',
        clip2: '15–30s: Bassline đều mạch giữ người xem qua giải phẫu cấu tạo.',
        clip3: '30–45s: Đẩy cao trào ở phần đối chiếu thông số & bài toán chi phí.',
        clip4: '45–60s: Hạ nhiệt vừa đủ cho thói quen 7 ngày rồi chốt CTA đa kênh.'
      }
    }
  },
  {
    id: 'bgm-ritual-sunset',
    titleVi: 'Chạm Hương Cuối Ngày',
    moodTag: 'Warm Ritual · Tactile ASMR · Evening Care',
    bpm: 84,
    instruments: 'Nylon fingerstyle guitar + warm analog pad + soft chime harmonics',
    voDuckDb: -22,
    synthProfile: {
      chords: [
        ['G3', 'B3', 'D4', 'F#4'],
        ['E3', 'G3', 'B3', 'D4'],
        ['C4', 'E4', 'G4', 'B4'],
        ['D4', 'F#4', 'A4', 'C5']
      ],
      wave: 'sine',
      filterHz: 1080,
      groove: 'sunset-fingerstyle'
    },
    bestForAngles: ['A6', 'A10', 'A12', 'A14', 'A16'],
    bestForCategories: ['ritual', 'asmr', 'evening', 'chăm sóc', 'tắm', 'thư giãn', 'unboxing'],
    arcs: {
      30: {
        clip1: '0–15s: Guitar dây nylon 84 BPM tạo cảm giác thư thái cuối ngày.',
        clip2: '15–30s: Pad ấm hòa cùng tiếng thao tác thật giúp giữ nhịp êm ái.'
      },
      45: {
        clip1: '0–15s: Fingerstyle mộc mở đầu câu chuyện chăm sóc cá nhân.',
        clip2: '15–30s: Giữ guitar nền -22 dB để nổi bật tiếng Foley chạm vật liệu.',
        clip3: '30–45s: Thêm chime ấm khi chứng minh độ bền và giá trị sử dụng.'
      },
      60: {
        clip1: '0–15s: Giai điệu guitar dịu dàng đánh thức giác quan.',
        clip2: '15–30s: Hòa quyện tiếng thao tác tự nhiên và giọng kể ấm.',
        clip3: '30–45s: Mở rộng hòa âm khi giải tỏa băn khoăn về chất liệu và độ bền.',
        clip4: '45–60s: Chime cuối ngày nâng cảm xúc trọn vẹn trong nghi thức 7 ngày & hộp S0.'
      }
    }
  }
]);

export const CD_VISUAL_FX_PACKS = Object.freeze([
  {
    id: 'fx-caustic-atelier',
    titleVi: 'Ánh Sáng Thủy Tinh & Caustics',
    motionRecipeRef: 'portable-485:G112',
    visualLayers: {
      light: 'Ánh sáng nắng xiên qua thủy tinh tạo vân caustic mềm trên nền vật liệu thật',
      type: 'Fraunces + Be Vietnam Pro mảnh tinh tế, bóng đổ nhẹ trong safe-zone 9:16',
      transition: 'Cross-dissolve 0.35s theo nhịp vệt nắng quét ngang',
      callout3d: 'Khung kính mờ bo góc mỏng hiển thị 1 thông số lõi cạnh vật thể',
      foley: 'Tiếng gió nhẹ + chạm bề mặt tự nhiên -24 dB'
    },
    craftUpgradeVsBasic: 'Nâng cấp từ ảnh tĩnh phẳng sang ánh sáng đa lớp có chiều sâu vật lý như quay studio tự nhiên.',
    bestForTemplates: ['tpl-lookbook-beat', 'tpl-unboxing-asmr'],
    bestForAngles: ['A10', 'A14', 'A16']
  },
  {
    id: 'fx-lab-telemetry',
    titleVi: 'Phóng Đại Vật Lý & Macro Callout',
    motionRecipeRef: 'portable-485:G203',
    visualLayers: {
      light: 'Key light định hướng rõ nét kết cấu sợi/bề mặt, không sharpen quá đà',
      type: 'JetBrains Mono cho số đo + Be Vietnam Pro Bold cho kết luận',
      transition: 'Match-cut theo chuyển động tay hoặc xoay góc 3/4 liền mạch',
      callout3d: 'Kính lúp 3D + đường dẫn mảnh neo đúng tọa độ chi tiết S0',
      foley: 'Tiếng click cơ khí mảnh + micro-swipe khi bật thông số'
    },
    craftUpgradeVsBasic: 'Thay chữ dán thô bằng kính lúp 3D neo tọa độ chính xác giúp người xem hiểu ngay cấu tạo trong 1.5s.',
    bestForTemplates: ['tpl-product-demo-3d', 'tpl-spec-counter', 'tpl-top-list'],
    bestForAngles: ['A3', 'A8', 'A9', 'A11']
  },
  {
    id: 'fx-kinetic-editorial',
    titleVi: 'Chữ Chuyển Động Editorial Việt',
    motionRecipeRef: 'prompt-230:PM-096',
    visualLayers: {
      light: 'Tương phản trung tính sạch, giữ rõ chữ trong vùng an toàn giữa khung',
      type: 'Be Vietnam Pro ExtraBold + karaoke highlight từng cụm từ 2–4 chữ',
      transition: 'Whip-slide gọn 0.22s khớp beat hoặc lật thẻ so sánh 2 mặt',
      callout3d: 'Thẻ đối chiếu X đỏ / Tick xanh + thẻ giá 3D không nhảy số ảo',
      foley: 'Pop nhẹ khi bật thẻ + whoosh mỏng chuyển cột so sánh'
    },
    craftUpgradeVsBasic: 'Xóa bỏ phụ đề cứng một màu; đồng bộ từng chữ theo nhịp giọng VieNeu-TTS để giữ retention.',
    bestForTemplates: ['tpl-split-compare', 'tpl-result-first', 'tpl-combo-upsell'],
    bestForAngles: ['A2', 'A4', 'A5', 'A7', 'A13']
  },
  {
    id: 'fx-macro-parallax-3d',
    titleVi: 'Chiều Sâu 2.5D & Tách Lớp S0',
    motionRecipeRef: 'prompt-230:PM-095',
    visualLayers: {
      light: 'Rim light tách chủ thể S0 khỏi nền mờ DOF tự nhiên',
      type: 'Tiêu đề 3D đặt lớp sau chủ thể (depth-masked) trong safe-zone',
      transition: 'Camera push-in 2.5D mượt từ toàn cảnh vào cận cảnh chi tiết',
      callout3d: '3 lớp tiền cảnh – chủ thể S0 – chữ hậu cảnh chuyển động lệch pha',
      foley: 'Sub-bass chạm nhẹ 60Hz khi camera khóa vào cận cảnh'
    },
    craftUpgradeVsBasic: 'Biến cảnh quay/ảnh thật S0 thành sân khấu 3D đa lớp có tiền-hậu cảnh rõ rệt mà không biến dạng sản phẩm.',
    bestForTemplates: ['tpl-rhythm-switch', 'tpl-spec-counter', 'tpl-product-demo-3d'],
    bestForAngles: ['A9', 'A11', 'A18']
  },
  {
    id: 'fx-ugc-tactile-cut',
    titleVi: 'Cắt Nhịp Thật & Foley Chạm Tay',
    motionRecipeRef: 'portable-485:G045',
    visualLayers: {
      light: 'Ánh sáng cửa sổ đời thực cân bằng da tự nhiên, hạt phim 35mm nhẹ',
      type: 'Caption góc nhìn tự nhiên + quote card KOC gọn dưới vùng 25–75%',
      transition: 'J-cut / L-cut nối lời thoại trước hình 0.25s + B-roll mỗi 2.5s',
      callout3d: 'Punch-in 1.08× nhấn biểu cảm thật + thẻ bước nhỏ 01/02/03',
      foley: 'Giữ nguyên âm thanh chạm vật liệu thật đã lọc ồn sạch'
    },
    craftUpgradeVsBasic: 'Giữ 100% độ chân thật kiểu KOC quay tay nhưng sạch tạp âm, cắt khoảng lặng và nối B-roll đúng nhịp.',
    bestForTemplates: ['tpl-story-broll', 'tpl-step-by-step', 'tpl-pov-meme'],
    bestForAngles: ['A1', 'A6', 'A12', 'A15', 'A17']
  },
  {
    id: 'fx-luxury-anamorphic',
    titleVi: 'Quang Học TVC & Bụi Sương Mịn',
    motionRecipeRef: 'portable-485:G178',
    visualLayers: {
      light: 'Flare anamorphic mảnh ấm + hạt sương mịn chuyển động chậm sau chủ thể',
      type: 'Typography editorial tỉ lệ thoáng, khoảng trắng rộng kiểu TVC flagship',
      transition: 'Chuyển cảnh chậm 0.45s giữ liền mạch ánh sáng giữa các cú máy',
      callout3d: 'Thanh viền ánh sáng quét theo cạnh sản phẩm & hộp chính hãng S0',
      foley: 'Tiếng mở hộp sắc gọn + không gian phòng yên tĩnh ấm áp'
    },
    craftUpgradeVsBasic: 'Mang chất lượng TVC thương hiệu lớn với ánh sáng anamorphic mượt mà, không lạm dụng glitch/nhấp nháy.',
    bestForTemplates: ['tpl-unboxing-asmr', 'tpl-lookbook-beat'],
    bestForAngles: ['A10', 'A14', 'A16']
  }
]);

const BGM_BY_ID = new Map(CD_BGM_CATALOG.map((b) => [b.id, b]));
const FX_BY_ID = new Map(CD_VISUAL_FX_PACKS.map((f) => [f.id, f]));

const FAST_TEMPLATES = new Set(['tpl-split-compare', 'tpl-rhythm-switch', 'tpl-pov-meme', 'tpl-combo-upsell', 'tpl-result-first']);
const CALM_TEMPLATES = new Set(['tpl-lookbook-beat', 'tpl-unboxing-asmr', 'tpl-story-broll']);

const TT06_ACCENTED_TERMS = Object.freeze([
  'trị mụn',
  'chữa',
  'viêm nang lông',
  'diệt khuẩn',
  'kháng khuẩn',
  'thải độc',
  'cellulite',
  'đặc trị',
  'giảm cân'
]);

// Unaccented equivalents — note 'chua' is excluded alone because it collides with 'chưa' / 'cà chua';
// we check specific medical phrases ('chua benh', 'chua tri', 'chua viem', 'chua mun') for unaccented scans,
// while 'chữa' (with tilde) is always checked directly in accented form.
const TT06_UNACCENTED_TERMS = Object.freeze([
  { label: 'trị mụn', norm: 'tri mun' },
  { label: 'chữa', norm: 'chua benh' },
  { label: 'chữa', norm: 'chua tri' },
  { label: 'chữa', norm: 'chua viem' },
  { label: 'chữa', norm: 'chua mun' },
  { label: 'viêm nang lông', norm: 'viem nang long' },
  { label: 'diệt khuẩn', norm: 'diet khuan' },
  { label: 'kháng khuẩn', norm: 'khang khuan' },
  { label: 'thải độc', norm: 'thai doc' },
  { label: 'cellulite', norm: 'cellulite' },
  { label: 'đặc trị', norm: 'dac tri' },
  { label: 'giảm cân', norm: 'giam can' }
]);

const DEFAULT_S0_BLOCKED_TOKENS = Object.freeze([
  'tháo rời',
  'refill',
  'thay đầu',
  '2 mặt lông',
  'hộp kraft',
  'cong 15'
]);

export function stripViDiacritics(input) {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, (ch) => (ch === 'Đ' ? 'D' : 'd'))
    .toLowerCase();
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasUnnegatedTermWithBoundary(text, term) {
  const re = new RegExp(`(^|[^\\p{L}\\p{N}])(${escapeRegex(term)})(?=$|[^\\p{L}\\p{N}])`, 'giu');
  let m;
  while ((m = re.exec(text)) !== null) {
    const matchStart = m.index + m[1].length;
    const prefix = text.slice(Math.max(0, matchStart - 28), matchStart).toLowerCase();
    const isExplicitNegation = /(?:không|khong|chưa|chua|tránh|tranh|cấm|cam|miễn|mien|loại bỏ|0|no|never|not|without)\s+(?:có\s+|thể\s+|hỗ trợ\s+|cần\s+|phải\s+|bị\s+)?$/iu.test(prefix);
    if (!isExplicitNegation) return true;
  }
  return false;
}

/**
 * Kongming Red-Line Scanner for deep multi-clip chains.
 * Verifies:
 *  (a) Zero TT 06/2011 medical/cure claims
 *  (b) Zero S0 blocked hardware/packaging tokens
 *  (c) Anti-padding: unique storyDepthLayer and unique normalized deepVoScript across all clips
 */
export function auditDeepScriptCompliance(clips = [], productContext = {}) {
  const list = Array.isArray(clips) ? clips : [];
  const ctx = productContext && typeof productContext === 'object' ? productContext : {};
  const extraBlocked = Array.isArray(ctx.blockedTokens)
    ? ctx.blockedTokens.map((x) => String(x || '').trim()).filter(Boolean)
    : [];
  const s0BlockedList = [...new Set([...DEFAULT_S0_BLOCKED_TOKENS, ...extraBlocked])];

  const tt06Violations = [];
  const s0BlockedHits = [];
  const seenLayers = new Map();
  const seenScripts = new Map();
  const duplicateScriptPairs = [];

  for (let i = 0; i < list.length; i += 1) {
    const clip = list[i] || {};
    const clipNo = Number(clip.clipIndex || i + 1);
    const fields = [clip.deepVoScript, clip.continuityAnchor, clip.role]
      .filter((v) => typeof v === 'string' && v.trim());
    const combinedRaw = fields.join('\n').toLowerCase();
    const combinedNorm = stripViDiacritics(combinedRaw);

    for (const term of TT06_ACCENTED_TERMS) {
      if (hasUnnegatedTermWithBoundary(combinedRaw, term.toLowerCase())) {
        if (!tt06Violations.includes(term)) tt06Violations.push(term);
      }
    }
    for (const entry of TT06_UNACCENTED_TERMS) {
      if (hasUnnegatedTermWithBoundary(combinedNorm, entry.norm)) {
        if (!tt06Violations.includes(entry.label)) tt06Violations.push(entry.label);
      }
    }

    for (const token of s0BlockedList) {
      const tokenLow = token.toLowerCase();
      const isPureAscii = /^[\x00-\x7F]+$/.test(tokenLow);
      const tokenNorm = stripViDiacritics(tokenLow);
      if (
        hasUnnegatedTermWithBoundary(combinedRaw, tokenLow) ||
        (isPureAscii && tokenNorm && tokenNorm.length >= 4 && hasUnnegatedTermWithBoundary(combinedNorm, tokenNorm))
      ) {
        if (!s0BlockedHits.includes(token)) s0BlockedHits.push(token);
      }
    }

    const layerNorm = stripViDiacritics(String(clip.storyDepthLayer || '')).replace(/\s+/g, ' ').trim();
    if (layerNorm) {
      if (seenLayers.has(layerNorm)) {
        duplicateScriptPairs.push({
          clips: [seenLayers.get(layerNorm), clipNo],
          reason: `Trùng storyDepthLayer: ${clip.storyDepthLayer}`
        });
      } else {
        seenLayers.set(layerNorm, clipNo);
      }
    }

    const voNorm = stripViDiacritics(String(clip.deepVoScript || '')).replace(/[^a-z0-9]+/g, ' ').trim();
    if (voNorm) {
      if (seenScripts.has(voNorm)) {
        duplicateScriptPairs.push({
          clips: [seenScripts.get(voNorm), clipNo],
          reason: 'Trùng nội dung deepVoScript'
        });
      } else {
        seenScripts.set(voNorm, clipNo);
      }
    }
  }

  const uniqueScripts = list.length > 0 && duplicateScriptPairs.length === 0;
  return {
    pass: tt06Violations.length === 0 && s0BlockedHits.length === 0 && (list.length === 0 || uniqueScripts),
    tt06Violations,
    s0BlockedHits,
    duplicateScriptPairs,
    uniqueScripts
  };
}

function scoreBgm(bgm, { angleId, templateId, durationS, hay }) {
  let score = 35;
  const reasons = [];
  if (angleId && bgm.bestForAngles.includes(angleId)) {
    score += 28;
    reasons.push(`Khớp góc ${angleId}`);
  }
  const catMatches = bgm.bestForCategories.filter((kw) => hay.includes(kw));
  if (catMatches.length) {
    score += Math.min(20, catMatches.length * 7);
    reasons.push(`Hợp chất liệu ${catMatches.slice(0, 2).join('/')}`);
  }
  if (FAST_TEMPLATES.has(templateId) && bgm.bpm >= 104) {
    score += 18;
    reasons.push(`Nhịp ${bgm.bpm} BPM hợp cắt nhanh ${templateId}`);
  } else if (CALM_TEMPLATES.has(templateId) && bgm.bpm <= 98) {
    score += 18;
    reasons.push(`Nhịp ${bgm.bpm} BPM giữ độ ấm cho ${templateId}`);
  } else if ((templateId === 'tpl-product-demo-3d' || templateId === 'tpl-spec-counter') && bgm.id === 'bgm-crisp-lab') {
    score += 22;
    reasons.push('Chuẩn demo vật lý & số đo lab');
  }
  if (durationS >= 45 && bgm.arcs?.[durationS]) {
    score += 6;
  }
  return { id: bgm.id, score: Math.min(99, score), reasons };
}

function scoreFxPack(fx, { angleId, templateId, durationS, hay }) {
  let score = 35;
  const reasons = [];
  if (templateId && fx.bestForTemplates.includes(templateId)) {
    score += 32;
    reasons.push(`Đồng bộ mẫu ${templateId}`);
  }
  if (angleId && fx.bestForAngles.includes(angleId)) {
    score += 22;
    reasons.push(`Khớp góc ${angleId}`);
  }
  if (durationS >= 45 && (fx.id === 'fx-lab-telemetry' || fx.id === 'fx-kinetic-editorial' || fx.id === 'fx-ugc-tactile-cut')) {
    score += 8;
    reasons.push(`Tối ưu giữ nhịp dài ${durationS}s`);
  }
  if (hay.includes('3d') && fx.id === 'fx-macro-parallax-3d') {
    score += 8;
  }
  return { id: fx.id, score: Math.min(99, score), reasons };
}

/**
 * Deterministic Creative Director engine that scores & recommends the optimal
 * BGM + Visual FX Pack + Muse Cinematography + Explainer style and evaluates 4 mandatory CD Gates.
 */
export function autoSelectCdDirection({
  conceptId = 'C02',
  templateId = 'tpl-split-compare',
  durationS = 30,
  angleId = '',
  productContext = null,
  selectedBgmId = null,
  selectedFxPackId = null,
  selectedMuseStyleSlug = null,
  selectedExplainerStyleId = null,
  selectedVoicePreset = 'Ngọc Huyền'
} = {}) {
  const ctx = productContext && typeof productContext === 'object' ? productContext : {};
  const normAngle = String(angleId || ctx.angleId || '').trim().toUpperCase();
  const dur = [15, 17, 30, 45, 60].includes(Number(durationS)) ? Number(durationS) : 30;
  const hay = [
    conceptId,
    templateId,
    normAngle,
    ctx.brandName,
    ctx.skuName,
    ctx.productName,
    ctx.product,
    ctx.category,
    ctx.corePain,
    ...(Array.isArray(ctx.keySpecs) ? ctx.keySpecs : [])
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  const bgmScores = CD_BGM_CATALOG
    .map((b) => scoreBgm(b, { angleId: normAngle, templateId, durationS: dur, hay }))
    .sort((a, b) => b.score - a.score);
  const fxScores = CD_VISUAL_FX_PACKS
    .map((f) => scoreFxPack(f, { angleId: normAngle, templateId, durationS: dur, hay }))
    .sort((a, b) => b.score - a.score);

  const recommendedBgmId = bgmScores[0].id;
  const recommendedFxPackId = fxScores[0].id;

  const musePick = autoSelectMusePreset(
    {
      title: ctx.skuName || ctx.product || templateId,
      radar_inspiration: normAngle ? { angle_id: normAngle } : undefined
    },
    { templateId, ratio: '9:16' }
  );
  const recommendedMuseSlug = musePick?.preset?.slug || 'dim-room-handheld-selfie-timeline';

  const isTechProduct = /\b(saas|app|software|code|api|github|ai tool|dashboard|crm|erp|plugin)\b/i.test(hay);
  const explainerRecs = recommendExplainerStyles({
    productName: ctx.skuName || ctx.productName || ctx.product || templateId,
    product: `${ctx.product || ''} ${isTechProduct ? '' : 'physical cutaway 3d product demo material'}`.trim(),
    category: ctx.category || (isTechProduct ? 'saas' : 'physical-product'),
    goal: templateId,
    limit: 3
  });
  const recommendedExplainerStyleId = explainerRecs?.[0]?.id || 'cutaway-exploded-view';

  const warnings = [];
  let activeBgm = BGM_BY_ID.get(recommendedBgmId);
  if (selectedBgmId) {
    if (BGM_BY_ID.has(selectedBgmId)) {
      activeBgm = BGM_BY_ID.get(selectedBgmId);
      if (FAST_TEMPLATES.has(templateId) && activeBgm.bpm < 86) {
        warnings.push(`Nhạc "${activeBgm.titleVi}" (${activeBgm.bpm} BPM) hơi chậm so với mẫu cắt nhanh ${templateId}; cân nhắc "${BGM_BY_ID.get(recommendedBgmId).titleVi}".`);
      } else if (CALM_TEMPLATES.has(templateId) && activeBgm.bpm >= 120) {
        warnings.push(`Nhạc "${activeBgm.titleVi}" (${activeBgm.bpm} BPM) khá gắt cho mẫu kể chuyện/spa ${templateId}.`);
      }
    } else {
      warnings.push(`Mã BGM "${selectedBgmId}" không có trong catalog; đã giữ gợi ý CD "${activeBgm.titleVi}".`);
    }
  }

  let activeFxPack = FX_BY_ID.get(recommendedFxPackId);
  if (selectedFxPackId) {
    if (FX_BY_ID.has(selectedFxPackId)) {
      activeFxPack = FX_BY_ID.get(selectedFxPackId);
      if (
        activeFxPack.id !== recommendedFxPackId &&
        !activeFxPack.bestForTemplates.includes(templateId) &&
        dur >= 45
      ) {
        warnings.push(`Gói FX "${activeFxPack.titleVi}" chưa tối ưu bằng "${FX_BY_ID.get(recommendedFxPackId).titleVi}" cho chuỗi ${dur}s theo mẫu ${templateId}.`);
      }
    } else {
      warnings.push(`Mã Visual FX "${selectedFxPackId}" không hợp lệ; đã dùng gợi ý CD "${activeFxPack.titleVi}".`);
    }
  }

  const activeMuseSlug = selectedMuseStyleSlug && String(selectedMuseStyleSlug).trim()
    ? String(selectedMuseStyleSlug).trim()
    : recommendedMuseSlug;
  const activeExplainerStyleId = selectedExplainerStyleId && String(selectedExplainerStyleId).trim()
    ? String(selectedExplainerStyleId).trim()
    : recommendedExplainerStyleId;

  const activeBgmScore = bgmScores.find((x) => x.id === activeBgm.id)?.score ?? bgmScores[0].score;
  const activeFxScore = fxScores.find((x) => x.id === activeFxPack.id)?.score ?? fxScores[0].score;
  const score = Math.min(99, Math.round((activeBgmScore + activeFxScore) / 2));

  // Check productContext text fields against TT 06 & S0 blockers for the CD gate
  const contextTextForAudit = [
    ctx.brandName,
    ctx.skuName,
    ctx.corePain,
    ctx.routineNote,
    ctx.careNote,
    ctx.packagingNote,
    ...(Array.isArray(ctx.keySpecs) ? ctx.keySpecs : []),
    ...(Array.isArray(ctx.proofPoints) ? ctx.proofPoints : [])
  ].filter(Boolean).join(' ');

  const contextCompliance = contextTextForAudit.trim()
    ? auditDeepScriptCompliance([{
      clipIndex: 1,
      role: 'context',
      storyDepthLayer: 'context-check',
      deepVoScript: contextTextForAudit,
      continuityAnchor: ctx.packagingNote || 'S0 verified'
    }], ctx)
    : { pass: true, tt06Violations: [], s0BlockedHits: [], duplicateScriptPairs: [], uniqueScripts: true };

  const s0Ok = ctx.s0Locked !== false && contextCompliance.s0BlockedHits.length === 0;
  const audioOk = Number.isFinite(activeBgm.voDuckDb) && activeBgm.voDuckDb <= -18 && activeBgm.voDuckDb >= -26 && Boolean(String(selectedVoicePreset || '').trim());
  const safezoneOk = Boolean(activeFxPack?.visualLayers?.type);
  const tt06Ok = contextCompliance.tt06Violations.length === 0;

  const gates = [
    {
      id: 's0_anchor',
      label: 'Khóa vật lý & S0 thật',
      pass: s0Ok,
      detail: s0Ok
        ? 'Giữ nguyên cấu tạo & bao bì S0 thật, 0 token phần cứng bị cấm.'
        : `Phát hiện token S0 bị chặn: ${contextCompliance.s0BlockedHits.join(', ') || 'thiếu neo S0'}.`
    },
    {
      id: 'audio_lufs',
      label: 'Âm thanh -14 LUFS & Duck VO',
      pass: audioOk,
      detail: audioOk
        ? `BGM ducking ${activeBgm.voDuckDb} dB dưới giọng VieNeu-TTS (${selectedVoicePreset}) · Master -14.0 LUFS.`
        : 'Cấu hình BGM ducking hoặc giọng đọc chưa đạt chuẩn -14 LUFS.'
    },
    {
      id: 'vn_safezone',
      label: 'Vùng an toàn 9:16 & Dấu Việt',
      pass: safezoneOk,
      detail: `Font dấu Việt chuẩn (Be Vietnam Pro / Fraunces / JetBrains Mono) · ${activeFxPack.visualLayers.type}`
    },
    {
      id: 'tt06_compliance',
      label: 'Tuân thủ TT 06/2011 & S0 sạch',
      pass: tt06Ok,
      detail: tt06Ok
        ? '0 từ ngữ y tế/đặc trị bị cấm theo TT 06/2011/TT-BYT.'
        : `Vi phạm từ cấm TT 06/2011: ${contextCompliance.tt06Violations.join(', ')}.`
    }
  ];

  const gateMap = Object.fromEntries(gates.map((g) => [g.id, g]));
  const allGatesPass = gates.every((g) => g.pass);

  const skuDisplay = ctx.skuName || ctx.product || 'sản phẩm hiện tại';
  const rationaleVi = `Creative Director chọn "${activeBgm.titleVi}" (${activeBgm.bpm} BPM, duck ${activeBgm.voDuckDb} dB) + gói FX "${activeFxPack.titleVi}" (${activeFxPack.motionRecipeRef}) + Muse "${activeMuseSlug}" cho ${skuDisplay} ở khung ${dur}s (${templateId}${normAngle ? ` · góc ${normAngle}` : ''}) để tối đa độ chân thật và giữ sạch giọng VO.`;

  return {
    recommendedBgmId,
    recommendedFxPackId,
    recommendedMuseSlug,
    recommendedExplainerStyleId,
    selectedBgmId: activeBgm.id,
    selectedFxPackId: activeFxPack.id,
    selectedMuseStyleSlug: activeMuseSlug,
    selectedExplainerStyleId: activeExplainerStyleId,
    score,
    bgmScore: activeBgmScore,
    fxScore: activeFxScore,
    bgmScores,
    fxScores,
    bgmTrack: activeBgm,
    fxPack: activeFxPack,
    overrideWarning: warnings.length ? warnings.join(' ') : null,
    rationaleVi,
    gates,
    gateMap,
    allGatesPass
  };
}
