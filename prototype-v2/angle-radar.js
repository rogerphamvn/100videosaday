(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const asArray = (v) => (Array.isArray(v) ? v : []);
  const clean = (v, fb = "") => (typeof v === "string" && v.trim() ? v.trim() : fb);
  const root = $("[data-angle-radar-root]");
  if (!root) return;

  const PLATFORM_ORDER = ["tiktok_vn", "douyin", "instagram_reels", "facebook_reels"];

  const PLATFORMS = {
    all: {
      id: "all",
      label: "Tất cả (4 nền tảng)",
      shortLabel: "4 nền tảng",
      badgeClass: "is-all"
    },
    tiktok_vn: {
      id: "tiktok_vn",
      label: "TikTok VN",
      shortLabel: "TikTok VN",
      badgeClass: "is-tiktok",
      sourceHint: "TikTok Creative Center · Top Ads (VN)"
    },
    douyin: {
      id: "douyin",
      label: "Douyin (抖音)",
      shortLabel: "Douyin",
      badgeClass: "is-douyin",
      sourceHint: "Douyin Creative / Export",
      emptyCues: [
        {
          title: "黄金3秒 (3s Visual Interrupt)",
          detail: "Mở đầu bằng chuyển động mạnh, cận cảnh vật lý hoặc câu hỏi gây tò mò ngay 0–3 giây đầu."
        },
        {
          title: "源头工厂 (Factory / Origin Proof)",
          detail: "Quay xưởng sản xuất, dây chuyền hoặc kiểm định lô hàng để tạo niềm tin trực diện về nguồn gốc."
        },
        {
          title: "ASMR Tactile Macro",
          detail: "Cận cảnh kết cấu, âm thanh bóc/thoa/xịt, nhịp cắt nhanh kích thích giác quan người xem."
        },
        {
          title: "Live Cutdown (Livestream Cắt Nhịp)",
          detail: "Cắt đoạn chốt đơn cao trào từ phòng livestream kèm bảng giá/deal nổi bật dễ ra đơn."
        }
      ]
    },
    instagram_reels: {
      id: "instagram_reels",
      label: "Instagram Reels",
      shortLabel: "IG Reels",
      badgeClass: "is-ig",
      sourceHint: "Meta Ad Library · IG Reels / Apify",
      emptyCues: [
        {
          title: "Aesthetic Visual Hook",
          detail: "Khung hình sạch, ánh sáng tự nhiên/studio đồng bộ moodboard ngay trong 1.5 giây đầu."
        },
        {
          title: "Save-Worthy Routine / Checklist",
          detail: "Công thức hoặc quy trình từng bước khiến người xem bấm Lưu (Save) để xem lại."
        },
        {
          title: "Clean Editorial Typography",
          detail: "Chữ tối giản, căn lề thoáng theo bố cục tạp chí, tránh nhồi banner chớp tắt rối mắt."
        },
        {
          title: "Subtle Product Placement",
          detail: "Đặt sản phẩm tự nhiên trong bối cảnh đời sống/lifestyle thay vì rao bán thô."
        }
      ]
    },
    facebook_reels: {
      id: "facebook_reels",
      label: "Facebook Reels",
      shortLabel: "FB Reels",
      badgeClass: "is-fb",
      sourceHint: "Meta Ad Library · FB Reels / Apify",
      emptyCues: [
        {
          title: "Problem-Solution Callout VN",
          detail: "Gọi thẳng vấn đề phổ biến của tệp khách Việt (tuổi 25–45, gia đình, mẹ bỉm) ngay câu đầu."
        },
        {
          title: "Before / After Proof",
          detail: "Đối chiếu trước–sau rõ ràng, dễ hiểu chỉ trong 3 giây lướt bảng tin Facebook."
        },
        {
          title: "Comment / Inbox CTA",
          detail: "Kêu gọi để lại bình luận hoặc nhắn tin nhận tư vấn/ưu đãi trực tiếp qua Messenger."
        },
        {
          title: "15–30s Storytelling",
          detail: "Kể chuyện ngắn có đầu–giữa–kết thực tế, giọng đọc gần gũi dễ tạo lượt chia sẻ."
        }
      ]
    }
  };

  // Canonical 18 winning angles aligned with mcp/angle-radar/classify.py (VI + 简体中文 + EN)
  const ANGLE_CATALOG = [
    {
      id: "A1",
      name: "Nỗi đau – gọi tên vấn đề",
      short: "Problem callout",
      desc: "Mở đầu bằng đúng nỗi đau khách đang chịu (mụn, thâm, mùi, mồ hôi, nhờn…) để khách thấy \"nói về tôi\".",
      coverage: "full",
      coverage_note: "Khớp S1–S3 (Pain Hook)",
      kw: [
        "mụn", "thâm", "sẹo", "nám", "tàn nhang", "lỗ chân lông", "nhờn", "khô", "bong tróc", "rụng tóc", "gàu", "hôi", "mùi", "mồ hôi", "ố vàng", "ố bẩn", "mệt mỏi", "uể oải", "đau", "ngứa", "viêm", "kích ứng", "béo", "mập", "nhăn", "quầng thâm", "chảy xệ", "bết dính", "nỗi đau", "lão hoá",
        "长痘", "痘痘", "痘印", "黑头", "毛孔", "暗沉", "黄褐斑", "干燥", "起皮", "脱发", "头屑", "异味", "口臭", "出油", "敏感肌", "泛红", "细纹", "皱纹", "黑眼圈", "痛点", "困扰",
        "acne", "pimple", "dark spot", "pore", "dry skin", "hair loss", "dandruff", "odor", "sweat", "pain", "itch", "wrinkle", "dark circle", "dullness", "oily", "problem"
      ]
    },
    {
      id: "A2",
      name: "Kết quả – Before/After",
      short: "Proof of result",
      desc: "Cho thấy kết quả thật sau khi dùng (sau 7/28 ngày, trước–sau, lột xác) — bằng chứng thay vì lời hứa.",
      coverage: "full",
      coverage_note: "Khớp Visual Proof",
      kw: [
        "kết quả", "sau 7 ngày", "sau 14 ngày", "sau 28 ngày", "sau 1 tháng", "sau 1 tuần", "trước sau", "before after", "before/after", "lột xác", "thay đổi", "hết hẳn", "cải thiện", "giảm hẳn", "sạch mụn", "trắng hơn", "mịn hơn", "hiệu quả", "thấy rõ", "căng bóng", "sáng da",
        "前后对比", "对比", "蜕变", "逆袭", "变白", "提亮", "淡斑", "祛痘", "7天", "14天", "28天", "效果", "肉眼可见", "变化", "焕肤", "水光", "见效",
        "before after", "before/after", "transformation", "results", "after 7 days", "14 days", "28 days", "glowing", "smoother", "brighter", "visibly"
      ]
    },
    {
      id: "A3",
      name: "Tò mò – bí mật / bất ngờ",
      short: "Curiosity gap",
      desc: "Mở vòng tò mò: bí quyết, sự thật, không ai nói, tại sao, hoá ra, sốc, lần đầu…",
      coverage: "full",
      coverage_note: "Khớp Curiosity Hook",
      kw: [
        "bí mật", "bí quyết", "không ai nói", "tại sao", "vì sao", "hóa ra", "hoá ra", "thì ra", "bất ngờ", "sốc", "shock", "lần đầu", "mẹo", "sự thật", "bạn có biết", "99%", "ít ai biết", "lý do",
        "秘密", "揭秘", "真相", "为什么", "居然", "竟然", "原来", "没想到", "难怪", "冷知识", "99%", "很少人知道", "震惊", "隐藏",
        "secret", "nobody talks about", "why", "truth", "turns out", "surprising", "shocked", "did you know", "little known", "hidden", "hack"
      ]
    },
    {
      id: "A4",
      name: "Review – trải nghiệm người thật",
      short: "UGC review",
      desc: "Người dùng thật tự nói: mình đã dùng, review thật, cảm nhận, có đáng mua, mua lần 2, chân ái.",
      coverage: "partial",
      coverage_note: "Cần tăng mẫu UGC người thật",
      kw: [
        "review", "rì viu", "riviu", "trải nghiệm", "dùng thử", "tôi đã", "mình đã", "em đã", "cảm nhận", "đánh giá", "ổn không", "có đáng", "chân ái", "mua lần 2", "mua lại", "đáng tiền", "chia sẻ thật", "must have",
        "测评", "实测", "真实测评", "亲测", "种草", "回购", "空瓶", "真爱", "爱用", "好用", "值得买", "体验", "分享", "真实反馈", "闭眼入",
        "review", "tried", "tested", "honest review", "repurchase", "empty bottle", "holy grail", "favorite", "worth it", "must have", "ugc"
      ]
    },
    {
      id: "A5",
      name: "Chuyên gia – thương hiệu – khoa học",
      short: "Authority / science",
      desc: "Mượn uy tín: bác sĩ da liễu, chuyên gia, thương hiệu lớn, số 1, nghiên cứu, thành phần – nồng độ.",
      coverage: "full",
      coverage_note: "Khớp Authority Proof",
      kw: [
        "bác sĩ", "bác sỹ", "chuyên gia", "da liễu", "dược sĩ", "bệnh viện", "nghiên cứu", "lâm sàng", "kiểm nghiệm", "thương hiệu", "số 1", "tiến sĩ", "nồng độ", "retinol", "bha", "aha", "niacinamide", "vitamin c", "ceramide", "spf", "khoa học", "chứng nhận", "chuẩn y khoa",
        "医生", "皮肤科", "专家", "教授", "博士", "实验室", "临床", "研发", "专利", "成分党", "浓度", "烟酰胺", "视黄醇", "玻色因", "神经酰胺", "水杨酸", "权威", "认证",
        "doctor", "dermatologist", "expert", "clinical", "lab", "research", "patent", "science", "certified", "retinol", "niacinamide", "hyaluronic", "ceramide", "spf"
      ]
    },
    {
      id: "A6",
      name: "Giá – ưu đãi – offer",
      short: "Offer / price",
      desc: "Đẩy mạnh giá và ưu đãi: giảm %, mua 1 tặng 1, freeship, voucher, combo, hạn sale.",
      coverage: "full",
      coverage_note: "Khớp S6 Offer Stack",
      kw: [
        "giảm", "sale", "ưu đãi", "khuyến mãi", "freeship", "miễn phí ship", "mua 1 tặng 1", "tặng kèm", "combo", "giá", "voucher", "mã giảm", "deal", "rẻ", "hời", "chỉ còn", "giá sốc", "flash sale", "quà tặng",
        "优惠", "折扣", "降价", "买一送一", "买1送1", "满减", "领券", "优惠券", "秒杀", "特价", "划算", "性价比", "福利", "限时", "到手价", "赠品",
        "sale", "discount", "promo", "free shipping", "bogo", "buy 1 get 1", "bundle", "voucher", "coupon", "deal", "limited time", "flash sale", "price drop"
      ]
    },
    {
      id: "A7",
      name: "So sánh – thay thế (us vs them)",
      short: "Comparison",
      desc: "Đặt cạnh đối thủ / cách cũ: so với, thay vì, tốt hơn, rẻ hơn, không cần… để chốt lợi thế.",
      coverage: "partial",
      coverage_note: "Bổ sung split-screen Us vs Them",
      kw: [
        "vs", "so với", "thay vì", "thay thế", "so sánh", "khác gì", "đắt hơn", "rẻ hơn", "tốt hơn", "hay hơn", "hơn hẳn", "vượt trội",
        "对比", "区别", "pk", "还是", "替代", "平替", "碾压", "更好", "更划算", "为什么选", "别再用", "升级款",
        "vs", "versus", "compared to", "instead of", "compare", "difference", "better than", "cheaper than", "dupe", "upgrade"
      ]
    },
    {
      id: "A8",
      name: "Cảnh báo – sợ hãi – đừng sai",
      short: "Fear / warning",
      desc: "Đánh vào sợ mất / sợ hại: cảnh báo, đừng làm sai, tác hại, nguy hiểm, hối hận.",
      coverage: "partial",
      coverage_note: "Giữ tuân thủ chính sách nền tảng",
      kw: [
        "nguy hiểm", "đừng", "chớ", "cẩn thận", "nguy cơ", "tác hại", "sai lầm", "hối hận", "đừng bao giờ", "bỏ ngay", "tránh", "sợ", "tổn thương", "bào mòn",
        "警告", "千万别", "不要", "避坑", "踩坑", "危害", "后悔", "伤肤", "烂脸", "误区", "智商税", "停用", "小心",
        "warning", "stop doing", "never", "mistake", "danger", "avoid", "regret", "damaging", "ruin", "toxic", "myth", "red flag"
      ]
    },
    {
      id: "A9",
      name: "Demo – cận cảnh – ASMR",
      short: "Demo / sensory",
      desc: "Cận cảnh thao tác / kết cấu: thoa, xịt, nặn mụn, bóc, lau, bọt, âm thanh, thử nghiệm tại chỗ.",
      coverage: "partial",
      coverage_note: "Cần shotlist macro/ASMR chuẩn",
      kw: [
        "cận cảnh", "thử nghiệm", "test", "demo", "bóc", "đắp", "thoa", "xịt", "phun", "lau", "chà", "bóp", "nặn", "bọt", "sủi bọt", "asmr", "âm thanh", "tan chảy", "thấm", "thử ngay",
        "实拍", "特写", "近景", "质地", "延展性", "乳化", "起泡", "asmr", "沉浸式", "声音", "解压", "涂抹", "喷雾", "擦拭", "实验", "演示",
        "asmr", "texture", "close up", "closeup", "macro", "demo", "swatch", "foam", "melt", "absorb", "spray", "squeeze", "peel", "satisfying"
      ]
    },
    {
      id: "A10",
      name: "Trend – vibe – POV / meme",
      short: "Trend / culture",
      desc: "Bắt trend âm thanh, POV, biến hình, nhảy, meme — mua bằng văn hoá giải trí chứ không bằng công dụng.",
      coverage: "gap",
      coverage_note: "Gap v1.2 — Bổ sung family Trend/POV",
      kw: [
        "pov", "xu hướng", "xuhuong", "trend", "vibe", "nhạc", "remix", "biến hình", "challenge", "nhảy", "meme", "capcut", "viral", "hot trend",
        "pov", "热门", "爆款", "变装", "挑战", "氛围感", "梗", "抖音热门", "上热门", "潮流", "爆火",
        "pov", "trend", "trending", "vibe", "aesthetic", "challenge", "transition", "meme", "viral", "fyp", "reels"
      ]
    },
    {
      id: "A11",
      name: "Thành phần – an toàn – tự nhiên",
      short: "Safety / natural",
      desc: "Trấn an bằng thành phần: thiên nhiên, lành tính, dịu nhẹ, không cồn, thuần chay, an toàn cho bà bầu/trẻ nhỏ.",
      coverage: "full",
      coverage_note: "Khớp Product Truth S0",
      kw: [
        "tự nhiên", "thiên nhiên", "lành tính", "an toàn", "dịu nhẹ", "không cồn", "không hương liệu", "thuần chay", "vegan", "organic", "hữu cơ", "thảo dược", "thảo mộc", "không gây kích ứng", "bà bầu", "trẻ em", "chính hãng", "100%", "chiết xuất",
        "天然", "植物", "草本", "温和", "敏感肌可用", "孕妇可用", "无酒精", "无香精", "无添加", "纯素", "有机", "安全", "正品", "源头工厂", "原产地", "萃取", "精华",
        "natural", "gentle", "safe", "alcohol free", "fragrance free", "vegan", "organic", "herbal", "botanical", "hypoallergenic", "clean beauty", "extract"
      ]
    },
    {
      id: "A12",
      name: "Câu chuyện – nhân vật – đồng cảm",
      short: "Story / relatability",
      desc: "Kể chuyện một người: làm mẹ, sau sinh, tuổi 3x, gia đình, từng thiếu tự tin… để khán giả thấy mình trong đó.",
      coverage: "partial",
      coverage_note: "Verbal Narrative; thiếu visual template storytime",
      kw: [
        "câu chuyện", "hồi đó", "ngày xưa", "đã từng", "làm mẹ", "mẹ đơn thân", "gia đình", "kể chuyện", "tâm sự", "trải lòng", "mình từng", "tuổi 3", "sau sinh", "hành trình", "tự ti",
        "故事", "宝妈", "产后", "经历", "曾经", "30岁", "上班族", "打工人", "熬夜党", "自卑", "分享我的", "日记", "妈妈",
        "story", "storytime", "my journey", "mom", "postpartum", "office worker", "relatable", "used to", "diary", "confession"
      ]
    },
    {
      id: "A13",
      name: "Quà tặng – cảm xúc – dịp",
      short: "Gifting / occasion",
      desc: "Bán bằng cảm xúc và dịp: tặng người yêu, vợ, mẹ, 8/3, 20/10, Valentine, Tết, Giáng sinh, sinh nhật.",
      coverage: "gap",
      coverage_note: "Gap v1.2 — Bổ sung family Gifting/Occasion",
      kw: [
        "tặng quà", "quà", "lễ", "8/3", "20/10", "20/11", "valentine", "giáng sinh", "noel", "tết", "trung thu", "người yêu", "bạn gái", "vợ", "chồng", "tặng mẹ", "kỷ niệm", "sinh nhật",
        "送礼", "礼物", "礼盒", "情人节", "七夕", "520", "母亲节", "生日", "闺蜜", "女友", "老婆", "妈妈", "仪式感", "节日", "新年", "春节",
        "gift", "gifting", "present", "valentine", "mother's day", "birthday", "anniversary", "holiday", "christmas", "for mom", "gift box"
      ]
    },
    {
      id: "A14",
      name: "Tiện lợi – nhanh – tức thì",
      short: "Convenience / speed",
      desc: "Bán sự tiện: 1 phút, 10 giây, bỏ túi, 2 trong 1, dùng là thấy ngay, giải pháp tức thì.",
      coverage: "partial",
      coverage_note: "Cần thêm hook tốc độ ≤15s",
      kw: [
        "nhanh", "1 phút", "2 phút", "5 phút", "10 giây", "30 giây", "tiện lợi", "gọn", "dễ dùng", "bỏ túi", "cầm tay", "tức thì", "đa năng", "2 trong 1", "3 trong 1", "tiết kiệm", "gọn nhẹ", "chỉ 1 bước",
        "快速", "1分钟", "10秒", "30秒", "懒人", "便携", "随身", "多合一", "2合1", "省时", "方便", "一秒", "即刻", "一步到位",
        "fast", "quick", "1 minute", "10 seconds", "30 seconds", "easy", "convenient", "portable", "pocket", "instant", "all-in-one", "2-in-1", "lazy", "effortless"
      ]
    },
    {
      id: "A15",
      name: "Routine – quy trình – hướng dẫn",
      short: "Routine / how-to",
      desc: "Dạy cách dùng/kết hợp: routine sáng tối, các bước, dùng sao cho đúng, kết hợp với gì.",
      coverage: "partial",
      coverage_note: "Cần template checklist bước 1–2–3",
      kw: [
        "routine", "quy trình", "các bước", "sáng tối", "buổi sáng", "buổi tối", "hướng dẫn", "cách dùng", "kết hợp", "bước 1", "bước 2", "đúng cách",
        "护肤流程", "流程", "步骤", "早c晚a", "早晚", "教程", "怎么用", "用法", "搭配", "第一步", "习惯", "日常", "攻略", "指南",
        "routine", "morning routine", "night routine", "steps", "step 1", "how to", "tutorial", "guide", "skincare routine", "regimen"
      ]
    },
    {
      id: "A16",
      name: "Trải nghiệm – địa điểm – sự kiện",
      short: "Experience / event",
      desc: "Bán trải nghiệm: địa điểm, du lịch, quán, không khí lễ, show, phim, sự kiện.",
      coverage: "gap",
      coverage_note: "Gap v1.2 — Bổ sung family Experience/Event",
      kw: [
        "địa điểm", "check in", "checkin", "du lịch", "quán", "cà phê", "homestay", "khách sạn", "resort", "sự kiện", "lễ hội",
        "打卡", "探店", "旅游", "度假", "酒店", "民宿", "咖啡店", "现场", "活动", "沉浸体验",
        "travel", "resort", "hotel", "cafe", "check in", "event", "concert", "experience", "lifestyle", "getaway", "salon"
      ]
    },
    {
      id: "A17",
      name: "Hài hước – giật gân – nhây",
      short: "Humor / shock",
      desc: "Gây cười, gây sốc, nhây: \"quý vị ơi\", xỉu, cú lừa, trời ơi, tình huống dở khóc dở cười.",
      coverage: "gap",
      coverage_note: "Gap v1.2 — Bổ sung family Humor/Shock",
      kw: [
        "hài hước", "vui nhộn", "troll", "giật mình", "cú lừa", "trời ơi", "xỉu", "cười", "haha", "quý vị ơi", "dở khóc", "nhây",
        "搞笑", "幽默", "沙雕", "整蛊", "反转", "笑死", "哈哈", "离谱", "绝了", "神转折",
        "funny", "humor", "comedy", "prank", "plot twist", "lol", "haha", "unexpected", "hilarious", "wait for it"
      ]
    },
    {
      id: "A18",
      name: "Chốt đơn – CTA trực tiếp",
      short: "Direct CTA",
      desc: "CTA thẳng vào đơn: nhắn tin, inbox, link giỏ hàng, nhấp, mua ngay, đặt hàng, shop, hotline.",
      coverage: "partial",
      coverage_note: "Chuẩn hóa nút CTA theo từng nền tảng",
      kw: [
        "inbox", "nhắn tin", "link", "giỏ hàng", "nhấp", "bấm", "mua ngay", "đặt hàng", "đặt ngay", "shop", "hotline", "zalo", "chốt đơn", "lên đơn", "săn ngay", "comment",
        "小黄车", "购物车", "点击下方", "链接", "立即购买", "下单", "抢购", "评论区", "私信", "进直播间", "橱窗",
        "shop now", "link in bio", "click below", "order now", "buy now", "dm us", "comment below", "check out", "cart", "swipe up"
      ]
    }
  ];

  const COVERAGE_LABELS = {
    full: "Đủ",
    partial: "Một phần",
    gap: "Gap (thiếu)"
  };

  const state = {
    data: null,
    dataSource: "static_snapshot", // d1_live | static_snapshot
    loading: false,
    error: "",
    platform: "all", // all | tiktok_vn | douyin | instagram_reels | facebook_reels
    metric: "win_index", // win_index | count | top10_rate
    scope: "all", // all | beauty
    coverageFilter: "all", // all | gap | partial | full
    selectedAngleId: "A12",
    galleryPlatform: "all",
    galleryIndustry: "all",
    galleryAngle: "all",
    gallerySearch: "",
    galleryLimit: 12,
    projectId: "",
    snapshot: null,
    evgHandoffs: [],
    importModalOpen: false,
    importPlatform: "douyin",
    importText: "",
    importFileName: "",
    importBusy: false,
    importStatus: "",
    importStatusTone: "" // ok | err | ""
  };

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function formatNumber(n) {
    return Number.isFinite(Number(n)) ? Number(n).toLocaleString("vi-VN") : "0";
  }

  function formatCtr(v) {
    const num = Number(v);
    if (!Number.isFinite(num) || num <= 0) return "—";
    return `${Math.round(num * 100)}%`;
  }

  function formatDuration(s) {
    const num = Number(s);
    if (!Number.isFinite(num) || num <= 0) return "—";
    return `${Math.round(num)}s`;
  }

  function isSafeThumb(url) {
    return typeof url === "string" && /^\/angle-media\/\d{10,25}\.jpg$/u.test(url);
  }

  function isSafeExternalUrl(url) {
    return typeof url === "string" && url.startsWith("https://");
  }

  function getPlatformMeta(pid) {
    return PLATFORMS[pid] || PLATFORMS.tiktok_vn;
  }

  function adPlatform(ad) {
    const raw = clean(ad?.platform).toLowerCase();
    return PLATFORM_ORDER.includes(raw) ? raw : "tiktok_vn";
  }

  function isBeautyAd(ad) {
    const hay = `${ad?.industry || ""} ${ad?.title || ""}`.toLowerCase();
    return /(beauty|skincare|cosmetic|makeup|hair|personal care|làm đẹp|mỹ phẩm|chăm sóc da|son|kem|serum|sữa rửa mặt|美妆|护肤|彩妆|洗护|精华|面霜|口红)/i.test(hay);
  }

  function matchKeyword(kw, lowerText) {
    const term = kw.trim().toLowerCase();
    if (!term) return false;
    // CJK or multi-word phrases: direct substring match
    if (/[\u4e00-\u9fff]/u.test(term) || term.includes(" ")) {
      return lowerText.includes(term);
    }
    // Single short ASCII/VN token: guard boundaries so "vs" doesn't match inside words
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(`(?:^|[^\\p{L}\\p{N}_])${escaped}(?:$|[^\\p{L}\\p{N}_])`, "iu");
    return rx.test(lowerText);
  }

  function classifyMultilingualText(text) {
    const lower = clean(text).toLowerCase().replace(/https?:\/\/\S+/gi, " ");
    if (!lower) return [];
    const hits = [];
    for (const angle of ANGLE_CATALOG) {
      let count = 0;
      for (const kw of angle.kw) {
        if (matchKeyword(kw, lower)) count += 1;
      }
      if (count > 0) hits.push(angle.id);
    }
    return hits;
  }

  function parseNumericMetric(raw) {
    if (typeof raw === "number") return Number.isFinite(raw) ? raw : 0;
    if (typeof raw !== "string") return 0;
    const s = raw.trim().toLowerCase().replace(/,/g, "");
    if (!s) return 0;
    const match = s.match(/^([0-9]+(?:\.[0-9]+)?)\s*([kmw万亿])?$/u);
    if (!match) {
      const fallback = Number(s.replace(/[^0-9.]/g, ""));
      return Number.isFinite(fallback) ? fallback : 0;
    }
    const base = Number(match[1]);
    const unit = match[2];
    if (unit === "k") return base * 1000;
    if (unit === "m") return base * 1000000;
    if (unit === "w" || unit === "万") return base * 10000;
    if (unit === "亿") return base * 100000000;
    return base;
  }

  function parseCsvRows(text) {
    const cleanText = text.replace(/^\uFEFF/, "");
    const firstLine = cleanText.split(/\r?\n/)[0] || "";
    const delimiter = firstLine.includes(";") && !firstLine.includes(",") ? ";" : ",";
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;

    for (let i = 0; i < cleanText.length; i += 1) {
      const ch = cleanText[i];
      if (inQuotes) {
        if (ch === '"') {
          if (cleanText[i + 1] === '"') {
            field += '"';
            i += 1;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(field.trim());
        field = "";
      } else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && cleanText[i + 1] === "\n") i += 1;
        row.push(field.trim());
        if (row.some((c) => c !== "")) rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }
    row.push(field.trim());
    if (row.some((c) => c !== "")) rows.push(row);
    if (rows.length < 2) return [];

    const headers = rows[0].map((h) => h.trim());
    return rows.slice(1).map((cols) => {
      const obj = {};
      headers.forEach((h, idx) => {
        if (h) obj[h] = cols[idx] ?? "";
      });
      return obj;
    });
  }

  function parseBatchInput(rawText) {
    const trimmed = clean(rawText);
    if (!trimmed) return { format: "", items: [], error: "Chưa có dữ liệu để phân tích." };

    if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return { format: "JSON", items: parsed, error: "" };
        }
        if (parsed && typeof parsed === "object") {
          const nested = parsed.items || parsed.ads || parsed.data || parsed.top_ads || parsed.results || parsed.records;
          if (Array.isArray(nested)) {
            return { format: "JSON", items: nested, error: "" };
          }
          return { format: "JSON", items: [parsed], error: "" };
        }
      } catch {
        // Might be JSONL starting with '{'
      }
    }

    const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length >= 1 && lines[0].startsWith("{")) {
      const jsonlItems = [];
      let jsonlOk = true;
      for (const line of lines) {
        try {
          const item = JSON.parse(line);
          if (item && typeof item === "object") jsonlItems.push(item);
        } catch {
          jsonlOk = false;
          break;
        }
      }
      if (jsonlOk && jsonlItems.length) {
        return { format: "JSONL", items: jsonlItems, error: "" };
      }
    }

    const csvItems = parseCsvRows(trimmed);
    if (csvItems.length) {
      return { format: "CSV", items: csvItems, error: "" };
    }
    return { format: "", items: [], error: "Không đọc được định dạng JSON, JSONL hoặc CSV." };
  }

  function pickFirstText(obj, keys) {
    for (const k of keys) {
      const val = obj?.[k];
      if (typeof val === "string" && val.trim()) return val.trim();
      if (Array.isArray(val) && typeof val[0] === "string" && val[0].trim()) return val[0].trim();
    }
    return "";
  }

  function extractAdFields(raw, idx, platform) {
    const snapshotBody = raw?.snapshot?.body?.text || raw?.snapshot?.title || raw?.creative?.body || "";
    const title = pickFirstText(raw, [
      "title", "ad_title", "caption", "text", "desc", "description",
      "ad_creative_body", "ad_creative_bodies", "body", "hook", "name", "content"
    ]) || clean(snapshotBody);
    const hashtags = Array.isArray(raw?.hashtags)
      ? raw.hashtags.map((h) => (typeof h === "string" ? h : h?.name || h?.title || "")).filter(Boolean).join(" ")
      : clean(raw?.hashtags);
    const fullTitle = [title, hashtags && !title.includes(hashtags) ? hashtags : ""].filter(Boolean).join(" ").trim();

    const rawId = clean(String(
      raw?.id || raw?.ad_id || raw?.ad_archive_id || raw?.aweme_id || raw?.shortCode ||
      raw?.shortcode || raw?.code || raw?.pk || raw?.video_id || raw?.post_id || ""
    ));
    const id = rawId || `${platform}_${Date.now()}_${idx + 1}`;
    const brand = pickFirstText(raw, [
      "brand", "brand_name", "page_name", "advertiser_name", "author", "ownerUsername", "username", "nickname"
    ]);
    const industry = pickFirstText(raw, ["industry", "category", "niche", "page_categories"]) || "Khác";
    const like = parseNumericMetric(raw?.like ?? raw?.likes ?? raw?.likesCount ?? raw?.digg_count ?? raw?.like_count ?? raw?.reactions ?? 0);
    const views = parseNumericMetric(raw?.views ?? raw?.play_count ?? raw?.videoPlayCount ?? raw?.videoViewCount ?? raw?.impressions ?? 0);
    let ctr = Number(raw?.ctr ?? raw?.click_rate ?? 0);
    if (!Number.isFinite(ctr) || ctr < 0) ctr = 0;
    if (ctr > 1) ctr = ctr / 100;
    const duration = Number(raw?.duration ?? raw?.videoDuration ?? raw?.video_duration ?? raw?.length_sec ?? 0) || 0;
    const rawUrl = pickFirstText(raw, ["ad_url", "url", "postUrl", "link", "ad_snapshot_url", "permalink"]);
    const ad_url = isSafeExternalUrl(rawUrl) ? rawUrl : "";
    const rawCover = clean(raw?.cover || raw?.cover_url || raw?.thumbnail);
    const cover = isSafeThumb(rawCover) ? rawCover : "";

    const existingPos = asArray(raw?.pos).filter((code) => ANGLE_CATALOG.some((a) => a.id === code));
    const classifiedPos = existingPos.length ? existingPos : classifyMultilingualText(`${fullTitle} ${brand}`);

    return {
      id,
      platform,
      title: fullTitle || `${getPlatformMeta(platform).shortLabel} Ad #${id}`,
      brand,
      industry,
      like,
      views,
      ctr,
      duration,
      ad_url,
      cover,
      pos: classifiedPos
    };
  }

  function percentileRank(sortedVals, val) {
    if (!sortedVals.length) return 0.5;
    let countBelow = 0;
    for (let i = 0; i < sortedVals.length; i += 1) {
      if (sortedVals[i] < val) countBelow += 1;
      else break;
    }
    return countBelow / Math.max(1, sortedVals.length);
  }

  function computeBatchMetrics(items, platform, baseAngles) {
    const normalized = items.map((item, idx) => extractAdFields(item, idx, platform)).filter((ad) => ad.title);
    if (!normalized.length) return null;

    const ctrs = normalized.map((a) => a.ctr).sort((a, b) => a - b);
    const likes = normalized.map((a) => a.like).sort((a, b) => a - b);
    const views = normalized.map((a) => a.views).sort((a, b) => a - b);
    const hasCtr = ctrs.some((v) => v > 0);
    const hasViews = views.some((v) => v > 0);
    const hasLikes = likes.some((v) => v > 0);

    normalized.forEach((ad) => {
      const ctrPct = hasCtr ? percentileRank(ctrs, ad.ctr) : 0;
      const likePct = hasLikes ? percentileRank(likes, ad.like) : 0;
      const viewPct = hasViews ? percentileRank(views, ad.views) : 0;
      let win = 0.5;
      if (hasCtr && hasViews) win = 0.55 * ctrPct + 0.30 * likePct + 0.15 * viewPct;
      else if (hasCtr) win = 0.65 * ctrPct + 0.35 * likePct;
      else if (hasViews && hasLikes) win = 0.55 * likePct + 0.45 * viewPct;
      else if (hasLikes) win = likePct;
      else if (hasViews) win = viewPct;
      ad.win = Number(win.toFixed(4));
    });

    const sortedAds = normalized.slice().sort((a, b) => (b.win || 0) - (a.win || 0));
    const baseById = new Map(asArray(baseAngles).map((a) => [a.id, a]));

    const angles = ANGLE_CATALOG.map((cat) => {
      const base = baseById.get(cat.id) || cat;
      const matched = sortedAds.filter((ad) => asArray(ad.pos).includes(cat.id));
      const count = matched.length;
      const beautyAds = matched.filter(isBeautyAd);
      const avgWin = count ? matched.reduce((acc, ad) => acc + (ad.win || 0), 0) / count : 0;
      const ctrVals = matched.filter((ad) => ad.ctr > 0).map((ad) => ad.ctr);
      const avgCtr = ctrVals.length ? ctrVals.reduce((a, b) => a + b, 0) / ctrVals.length : 0;
      const likeSorted = matched.map((ad) => ad.like || 0).sort((a, b) => a - b);
      const medianLike = likeSorted.length ? likeSorted[Math.floor(likeSorted.length / 2)] : 0;
      const top10Rate = count ? matched.filter((ad) => (ad.win || 0) >= 0.9).length / count : 0;
      const indCounts = new Map();
      matched.forEach((ad) => {
        const ind = clean(ad.industry, "Khác");
        indCounts.set(ind, (indCounts.get(ind) || 0) + 1);
      });
      const industryMix = [...indCounts.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([name, c]) => ({ name, count: c }));

      return {
        id: cat.id,
        name: base.name || cat.name,
        short: base.short || cat.short,
        desc: base.desc || cat.desc,
        count,
        share: Number((count / normalized.length).toFixed(3)),
        avg_win: Number(avgWin.toFixed(3)),
        win_index: Math.round(avgWin * 100),
        avg_ctr: Number(avgCtr.toFixed(3)),
        median_like: Math.round(medianLike),
        top10_rate: Number(top10Rate.toFixed(2)),
        beauty_count: beautyAds.length,
        beauty_share: 0,
        industry_mix: industryMix,
        coverage: base.coverage || cat.coverage,
        coverage_note: base.coverage_note || cat.coverage_note,
        examples: matched.slice(0, 4)
      };
    });

    const buckets = [
      { bucket: "≤15s", test: (d) => d > 0 && d <= 15 },
      { bucket: "16–30s", test: (d) => d > 15 && d <= 30 },
      { bucket: "31–45s", test: (d) => d > 30 && d <= 45 },
      { bucket: "46–60s", test: (d) => d > 45 && d <= 60 },
      { bucket: ">60s", test: (d) => d > 60 }
    ];
    const withDur = sortedAds.filter((ad) => ad.duration > 0);
    const mediaPatterns = buckets.map((b) => {
      const itemsInBucket = withDur.filter((ad) => b.test(ad.duration));
      const avgWin = itemsInBucket.length
        ? itemsInBucket.reduce((s, ad) => s + (ad.win || 0), 0) / itemsInBucket.length
        : 0;
      return {
        bucket: b.bucket,
        count: itemsInBucket.length,
        share: withDur.length ? Number((itemsInBucket.length / withDur.length).toFixed(3)) : 0,
        avg_win: Number(avgWin.toFixed(3))
      };
    });

    const labeledCount = sortedAds.filter((ad) => asArray(ad.pos).length > 0).length;
    const beautyCount = sortedAds.filter(isBeautyAd).length;
    const topByWin = angles.slice().sort((a, b) => b.win_index - a.win_index || b.count - a.count)[0];
    const beautyTop = angles
      .filter((a) => a.beauty_count > 0)
      .sort((a, b) => b.beauty_count - a.beauty_count)
      .slice(0, 5)
      .map((a) => ({ id: a.id, name: a.name, count: a.beauty_count }));

    return {
      platform,
      label: getPlatformMeta(platform).label,
      captured_at: new Date().toISOString().slice(0, 16).replace("T", " "),
      source: `${getPlatformMeta(platform).sourceHint} (UI Import)`,
      raw_ads: normalized.length,
      labeled: labeledCount,
      beauty_ads: beautyCount,
      top_angle: topByWin ? topByWin.name : "—",
      top_angle_index: topByWin ? topByWin.win_index : 0,
      angles,
      beauty_top: beautyTop,
      media_patterns: mediaPatterns,
      ads: sortedAds.slice(0, 80)
    };
  }

  function mergePlatformReport(baseData, platform, incomingItems) {
    const cloned = JSON.parse(JSON.stringify(baseData || {}));
    if (!cloned.platforms || typeof cloned.platforms !== "object") {
      cloned.platforms = {};
    }
    // Preserve TikTok VN baseline snapshot non-destructively before adding/merging other platforms
    if (!cloned.platforms.tiktok_vn) {
      cloned.platforms.tiktok_vn = {
        platform: "tiktok_vn",
        label: PLATFORMS.tiktok_vn.label,
        captured_at: cloned.meta?.captured_at || "",
        source: cloned.meta?.source || PLATFORMS.tiktok_vn.sourceHint,
        raw_ads: Number(cloned.kpis?.raw_ads ?? cloned.meta?.raw_ads ?? 1000),
        vi_ads: Number(cloned.kpis?.vi_ads ?? cloned.meta?.vi_ads ?? 642),
        labeled: Number(cloned.kpis?.labeled ?? cloned.meta?.labeled_ads ?? 443),
        beauty_ads: Number(cloned.kpis?.beauty_ads ?? 117),
        top_angle: cloned.kpis?.top_angle || "",
        top_angle_index: Number(cloned.kpis?.top_angle_index ?? 56),
        angles: asArray(cloned.angles),
        beauty_top: asArray(cloned.beauty_top),
        media_patterns: asArray(cloned.media_patterns),
        ads: asArray(cloned.top_ads).filter((ad) => adPlatform(ad) === "tiktok_vn")
      };
    }

    const existingPlatformAds = [
      ...asArray(cloned.platforms[platform]?.ads),
      ...asArray(cloned.top_ads).filter((ad) => adPlatform(ad) === platform)
    ];
    const dedupMap = new Map();
    existingPlatformAds.forEach((ad) => {
      const normalizedAd = { ...ad, platform };
      dedupMap.set(`${platform}:${normalizedAd.id}`, normalizedAd);
    });
    incomingItems.forEach((item, idx) => {
      const extracted = extractAdFields(item, idx, platform);
      dedupMap.set(`${platform}:${extracted.id}`, extracted);
    });

    const combinedRaw = [...dedupMap.values()];
    const batch = computeBatchMetrics(combinedRaw, platform, cloned.angles);
    if (!batch) return null;

    cloned.platforms[platform] = batch;

    // Keep all existing non-target platform ads untouched; update target platform ads in top_ads
    const otherAds = asArray(cloned.top_ads)
      .filter((ad) => adPlatform(ad) !== platform)
      .map((ad) => ({ ...ad, platform: adPlatform(ad) }));
    cloned.top_ads = [...otherAds, ...batch.ads].sort((a, b) => (b.win || 0) - (a.win || 0));

    // If user imported directly into tiktok_vn, update root kpis/angles too; otherwise keep TikTok VN root intact
    if (platform === "tiktok_vn") {
      cloned.angles = batch.angles;
      cloned.media_patterns = batch.media_patterns;
      cloned.beauty_top = batch.beauty_top;
      cloned.kpis = {
        ...(cloned.kpis || {}),
        raw_ads: batch.raw_ads,
        labeled: batch.labeled,
        beauty_ads: batch.beauty_ads,
        top_angle: batch.top_angle,
        top_angle_index: batch.top_angle_index
      };
    }
    return { mergedReport: cloned, batch };
  }

  function getPlatformCount(data, pid) {
    if (!data) return 0;
    if (pid === "all") {
      return PLATFORM_ORDER.reduce((sum, p) => sum + getPlatformCount(data, p), 0);
    }
    const pBlock = data.platforms?.[pid];
    if (pBlock && Number(pBlock.raw_ads) > 0) return Number(pBlock.raw_ads);
    if (pid === "tiktok_vn") {
      const rootCount = Number(data.kpis?.raw_ads ?? data.meta?.raw_ads ?? 0);
      if (rootCount > 0) return rootCount;
    }
    const matchingAds = asArray(data.top_ads).filter((ad) => adPlatform(ad) === pid);
    return matchingAds.length;
  }

  function aggregateAllPlatforms(data) {
    const activePlatforms = PLATFORM_ORDER.filter((p) => getPlatformCount(data, p) > 0);
    // When only TikTok VN has data, return exact VN baseline tagged with tiktok_vn
    if (activePlatforms.length <= 1 && activePlatforms[0] === "tiktok_vn") {
      const tikAds = asArray(data.top_ads).map((ad) => ({ ...ad, platform: adPlatform(ad) }));
      return {
        empty: false,
        platformId: "all",
        rawAds: Number(data.kpis?.raw_ads || 1000),
        viAds: Number(data.kpis?.vi_ads || 642),
        labeled: Number(data.kpis?.labeled || 443),
        beautyAds: Number(data.kpis?.beauty_ads || 117),
        topAngle: data.kpis?.top_angle || "Câu chuyện – đồng cảm",
        topAngleIndex: Number(data.kpis?.top_angle_index || 56),
        angles: asArray(data.angles).map((a) => ({
          ...a,
          examples: asArray(a.examples).map((ex) => ({ ...ex, platform: adPlatform(ex) }))
        })),
        beautyTop: asArray(data.beauty_top),
        mediaPatterns: asArray(data.media_patterns),
        topAds: tikAds,
        activePlatforms
      };
    }

    const platformSlices = activePlatforms.map((pid) => resolvePlatformView(data, pid)).filter((s) => !s.empty);
    const totalRaw = platformSlices.reduce((s, p) => s + p.rawAds, 0);
    const totalLabeled = platformSlices.reduce((s, p) => s + p.labeled, 0);
    const totalBeauty = platformSlices.reduce((s, p) => s + p.beautyAds, 0);
    const totalVi = platformSlices.reduce((s, p) => s + (p.viAds || p.rawAds), 0);

    const baseById = new Map(asArray(data.angles).map((a) => [a.id, a]));
    const mergedAngles = ANGLE_CATALOG.map((cat) => {
      const base = baseById.get(cat.id) || cat;
      let count = 0;
      let beautyCount = 0;
      let weightedWin = 0;
      let weightedCtr = 0;
      let ctrWeight = 0;
      let weightedTop10 = 0;
      const examples = [];
      const indMap = new Map();

      platformSlices.forEach((slice) => {
        const match = slice.angles.find((a) => a.id === cat.id);
        if (!match) return;
        const c = Number(match.count || 0);
        count += c;
        beautyCount += Number(match.beauty_count || 0);
        weightedWin += Number(match.win_index || 0) * c;
        if (Number(match.avg_ctr || 0) > 0 && c > 0) {
          weightedCtr += Number(match.avg_ctr) * c;
          ctrWeight += c;
        }
        weightedTop10 += Number(match.top10_rate || 0) * c;
        asArray(match.examples).forEach((ex) => {
          examples.push({ ...ex, platform: ex.platform || slice.platformId });
        });
        asArray(match.industry_mix).forEach((m) => {
          indMap.set(m.name, (indMap.get(m.name) || 0) + Number(m.count || 0));
        });
      });

      const sortedExamples = examples.sort((a, b) => (b.win || 0) - (a.win || 0)).slice(0, 6);
      const winIndex = count ? Math.round(weightedWin / count) : 0;
      return {
        ...base,
        count,
        beauty_count: beautyCount,
        win_index: winIndex,
        avg_win: Number((winIndex / 100).toFixed(3)),
        avg_ctr: ctrWeight ? Number((weightedCtr / ctrWeight).toFixed(3)) : Number(base.avg_ctr || 0),
        median_like: sortedExamples.length ? sortedExamples[Math.floor(sortedExamples.length / 2)].like || 0 : Number(base.median_like || 0),
        top10_rate: count ? Number((weightedTop10 / count).toFixed(2)) : 0,
        industry_mix: [...indMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name, c]) => ({ name, count: c })),
        examples: sortedExamples
      };
    });

    const topAngleObj = mergedAngles.slice().sort((a, b) => b.win_index - a.win_index || b.count - a.count)[0];
    const mergedBeautyTop = mergedAngles
      .filter((a) => a.beauty_count > 0)
      .sort((a, b) => b.beauty_count - a.beauty_count)
      .slice(0, 5)
      .map((a) => ({ id: a.id, name: a.name, count: a.beauty_count }));

    const bucketOrder = ["≤15s", "16–30s", "31–45s", "46–60s", ">60s"];
    const mergedMedia = bucketOrder.map((bucketName) => {
      let c = 0;
      let wSum = 0;
      platformSlices.forEach((slice) => {
        const pat = asArray(slice.mediaPatterns).find((m) => m.bucket === bucketName);
        if (pat) {
          c += Number(pat.count || 0);
          wSum += Number(pat.avg_win || 0) * Number(pat.count || 0);
        }
      });
      return {
        bucket: bucketName,
        count: c,
        avg_win: c ? Number((wSum / c).toFixed(3)) : 0
      };
    });

    const adSeen = new Map();
    platformSlices.forEach((slice) => {
      slice.topAds.forEach((ad) => {
        const key = `${adPlatform(ad)}:${ad.id}`;
        if (!adSeen.has(key)) adSeen.set(key, ad);
      });
    });

    return {
      empty: false,
      platformId: "all",
      rawAds: totalRaw,
      viAds: totalVi,
      labeled: totalLabeled,
      beautyAds: totalBeauty,
      topAngle: topAngleObj?.name || "—",
      topAngleIndex: topAngleObj?.win_index || 0,
      angles: mergedAngles,
      beautyTop: mergedBeautyTop,
      mediaPatterns: mergedMedia,
      topAds: [...adSeen.values()].sort((a, b) => (b.win || 0) - (a.win || 0)),
      activePlatforms
    };
  }

  function resolvePlatformView(data, platformId) {
    if (platformId === "all") return aggregateAllPlatforms(data);

    const count = getPlatformCount(data, platformId);
    if (count === 0) {
      return { empty: true, platformId, count: 0 };
    }

    const pBlock = data.platforms?.[platformId];
    if (platformId === "tiktok_vn" && !pBlock) {
      const tikAds = asArray(data.top_ads)
        .filter((ad) => adPlatform(ad) === "tiktok_vn")
        .map((ad) => ({ ...ad, platform: "tiktok_vn" }));
      return {
        empty: false,
        platformId: "tiktok_vn",
        rawAds: Number(data.kpis?.raw_ads || 1000),
        viAds: Number(data.kpis?.vi_ads || 642),
        labeled: Number(data.kpis?.labeled || 443),
        beautyAds: Number(data.kpis?.beauty_ads || 117),
        topAngle: data.kpis?.top_angle || "Câu chuyện – đồng cảm",
        topAngleIndex: Number(data.kpis?.top_angle_index || 56),
        angles: asArray(data.angles).map((a) => ({
          ...a,
          examples: asArray(a.examples).map((ex) => ({ ...ex, platform: "tiktok_vn" }))
        })),
        beautyTop: asArray(data.beauty_top),
        mediaPatterns: asArray(data.media_patterns),
        topAds: tikAds
      };
    }

    if (pBlock) {
      const pAds = [
        ...asArray(pBlock.ads),
        ...asArray(data.top_ads).filter((ad) => adPlatform(ad) === platformId)
      ];
      const dedup = new Map();
      pAds.forEach((ad) => dedup.set(String(ad.id), { ...ad, platform: platformId }));
      return {
        empty: false,
        platformId,
        rawAds: Number(pBlock.raw_ads || dedup.size),
        viAds: Number(pBlock.vi_ads || pBlock.raw_ads || dedup.size),
        labeled: Number(pBlock.labeled || 0),
        beautyAds: Number(pBlock.beauty_ads || 0),
        topAngle: pBlock.top_angle || "—",
        topAngleIndex: Number(pBlock.top_angle_index || 0),
        angles: asArray(pBlock.angles).length ? pBlock.angles : asArray(data.angles),
        beautyTop: asArray(pBlock.beauty_top),
        mediaPatterns: asArray(pBlock.media_patterns),
        topAds: [...dedup.values()].sort((a, b) => (b.win || 0) - (a.win || 0))
      };
    }

    // Fallback: platform ads exist in top_ads without data.platforms[platformId]
    const rawAds = asArray(data.top_ads).filter((ad) => adPlatform(ad) === platformId);
    const derived = computeBatchMetrics(rawAds, platformId, data.angles);
    return {
      empty: false,
      platformId,
      rawAds: derived.raw_ads,
      viAds: derived.raw_ads,
      labeled: derived.labeled,
      beautyAds: derived.beauty_ads,
      topAngle: derived.top_angle,
      topAngleIndex: derived.top_angle_index,
      angles: derived.angles,
      beautyTop: derived.beauty_top,
      mediaPatterns: derived.media_patterns,
      topAds: derived.ads
    };
  }

  function extractProjectHooks() {
    const hooks = [];
    const firstEvg = asArray(state.evgHandoffs)[0] || null;
    const latestEvg = firstEvg?.payload || firstEvg?.handoff || firstEvg || null;
    if (latestEvg?.["03_creative_hooks"]?.hooks) {
      asArray(latestEvg["03_creative_hooks"].hooks).forEach((h) => {
        hooks.push({
          id: clean(h.id),
          text: clean(h.text || h.tu),
          angleId: clean(h.angle_id)
        });
      });
    }
    if (!hooks.length && state.snapshot?.artifacts) {
      const strategy = state.snapshot.artifacts.strategy || state.snapshot.artifacts.hooks || null;
      const list = asArray(strategy?.hooks || strategy?.creativeHooks || strategy?.items);
      list.forEach((h, idx) => {
        const text = typeof h === "string" ? h : clean(h?.text || h?.hook || h?.line || h?.tu);
        if (text) hooks.push({ id: clean(h?.id, `H${idx + 1}`), text, angleId: clean(h?.angle_id) });
      });
    }
    return hooks;
  }

  function auditGateG9(data, viewAngles, beautyTop) {
    const hooks = extractProjectHooks();
    const hitMap = new Map();
    hooks.forEach((h) => {
      if (h.angleId) {
        hitMap.set(h.angleId, (hitMap.get(h.angleId) || 0) + 1);
        return;
      }
      classifyMultilingualText(h.text).forEach((angleId) => {
        hitMap.set(angleId, (hitMap.get(angleId) || 0) + 1);
      });
    });
    const coveredIds = [...hitMap.keys()];
    const top3Source = asArray(beautyTop).length ? beautyTop : asArray(data.beauty_top);
    const top3Ids = asArray(top3Source).slice(0, 3).map((x) => x.id);
    const hasTop3 = top3Ids.some((id) => hitMap.has(id));
    const missingGaps = asArray(viewAngles)
      .filter((a) => a.coverage === "gap" && !hitMap.has(a.id))
      .map((a) => a);
    const passed = hooks.length > 0 && coveredIds.length >= 6 && hasTop3;
    return {
      totalHooks: hooks.length,
      coveredCount: coveredIds.length,
      coveredIds,
      top3Ids,
      hasTop3,
      missingGaps,
      passed
    };
  }

  function buildCopyBrief(angle) {
    const platformLabel = getPlatformMeta(state.platform).label;
    const topEx = asArray(angle.examples)
      .slice(0, 3)
      .map((ex, i) => `${i + 1}. [${getPlatformMeta(adPlatform(ex)).shortLabel}] "${ex.title}" (${ex.industry || "—"} · ${formatNumber(ex.like)} like · ${formatDuration(ex.duration)})`)
      .join("\n");
    return [
      `[WINNING ANGLE · ${platformLabel} · ${angle.id}] ${angle.name}`,
      `Nền tảng: ${platformLabel} | Win index: ${angle.win_index}/100 | Số ad: ${angle.count} | Beauty: ${angle.beauty_count} | Coverage v1.1: ${COVERAGE_LABELS[angle.coverage] || angle.coverage}`,
      `Mô tả góc đánh: ${angle.desc}`,
      `Ghi chú Framework: ${angle.coverage_note}`,
      `Ví dụ ad thật (${platformLabel}):\n${topEx || "—"}`,
      `Yêu cầu cho Opus 5.5 (Gate G9): Viết 3–5 biến thể hook tiếng Việt giữ nguyên Product Truth S0 theo góc ${angle.id} (${platformLabel}), ưu tiên nhịp mở đầu ≤15s.`
    ].join("\n");
  }

  function openImportModal(defaultPlatform) {
    const chosen = PLATFORM_ORDER.includes(defaultPlatform)
      ? defaultPlatform
      : PLATFORM_ORDER.includes(state.platform) && state.platform !== "tiktok_vn"
        ? state.platform
        : "douyin";
    state.importPlatform = chosen;
    state.importModalOpen = true;
    state.importStatus = "";
    state.importStatusTone = "";
    render();
  }

  function closeImportModal() {
    if (state.importBusy) return;
    state.importModalOpen = false;
    render();
  }

  function updatePreviewSummary(previewNode, text, platform) {
    if (!previewNode) return;
    previewNode.textContent = "";
    if (!clean(text)) {
      previewNode.append(el("span", "ar-muted", "Hỗ trợ JSON array, JSONL hoặc CSV (Meta Ad Library, Apify Reels, Douyin export)."));
      return;
    }
    const parsed = parseBatchInput(text);
    if (parsed.error) {
      previewNode.append(el("span", "ar-preview-err", parsed.error));
      return;
    }
    const batch = computeBatchMetrics(parsed.items, platform, state.data?.angles);
    if (!batch) {
      previewNode.append(el("span", "ar-preview-err", "Không tìm thấy bản ghi ad hợp lệ (cần có tiêu đề/caption)."));
      return;
    }
    const topAngles = batch.angles
      .filter((a) => a.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 4)
      .map((a) => `${a.id} (${a.count})`)
      .join(" · ");
    previewNode.append(
      el("strong", "", `Nhận diện ${parsed.format}: ${batch.raw_ads} ad (${batch.labeled} ad gắn nhãn 18 góc)`),
      el("span", "", topAngles ? `Top góc phát hiện: ${topAngles}` : "Chưa khớp từ khoá A1–A18; vẫn lưu raw ad & win_index.")
    );
  }

  async function submitImport(previewNode) {
    if (state.importBusy) return;
    const parsed = parseBatchInput(state.importText);
    if (parsed.error) {
      state.importStatus = parsed.error;
      state.importStatusTone = "err";
      render();
      return;
    }
    const merged = mergePlatformReport(state.data, state.importPlatform, parsed.items);
    if (!merged) {
      state.importStatus = "Không trích xuất được bản ghi hợp lệ từ dữ liệu đã dán/tải.";
      state.importStatusTone = "err";
      render();
      return;
    }

    state.importBusy = true;
    state.importStatus = `Đang đồng bộ ${merged.batch.raw_ads} ad (${getPlatformMeta(state.importPlatform).label}) lên Cloudflare D1…`;
    state.importStatusTone = "";
    render();

    let d1Saved = false;
    let d1Note = "";
    try {
      const res = await fetch("/api/integrations/angle-radar", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          report: merged.mergedReport,
          source: "ui_multiplatform_import"
        })
      });
      if (res.ok) {
        d1Saved = true;
      } else {
        let errText = `HTTP ${res.status}`;
        try {
          const errJson = await res.json();
          if (errJson?.message || errJson?.error) errText = errJson.message || errJson.error;
        } catch {
          // ignore non-json error
        }
        d1Note = errText;
      }
    } catch (err) {
      d1Note = err?.message || "Mất kết nối mạng";
    }

    state.data = merged.mergedReport;
    if (d1Saved) state.dataSource = "d1_live";
    state.platform = state.importPlatform;
    state.galleryPlatform = "all";
    state.importBusy = false;

    if (d1Saved) {
      state.importStatus = `Đã phân loại ${merged.batch.labeled}/${merged.batch.raw_ads} ad cho ${getPlatformMeta(state.importPlatform).label} và lưu vào live Cloudflare D1.`;
      state.importStatusTone = "ok";
      state.importText = "";
      state.importFileName = "";
    } else {
      state.importStatus = `Đã nạp ${merged.batch.raw_ads} ad vào phiên làm việc hiện tại (${getPlatformMeta(state.importPlatform).label}), nhưng chưa ghi vào D1 (${d1Note}).`;
      state.importStatusTone = "err";
    }
    if (previewNode) updatePreviewSummary(previewNode, state.importText, state.importPlatform);
    render();
  }

  function renderPlatformBar() {
    const bar = el("section", "ar-platform-bar");
    bar.setAttribute("aria-label", "Bộ lọc 4 nền tảng Radar");

    const tabs = el("div", "ar-platform-tabs");
    tabs.setAttribute("role", "group");
    tabs.setAttribute("aria-label", "Chuyển nền tảng dữ liệu");

    ["all", ...PLATFORM_ORDER].forEach((pid) => {
      const meta = getPlatformMeta(pid);
      const count = getPlatformCount(state.data, pid);
      const btn = el("button", `ar-platform-tab${state.platform === pid ? " is-active" : ""}`);
      btn.type = "button";
      btn.dataset.arPlatform = pid;
      btn.setAttribute("aria-pressed", String(state.platform === pid));

      const labelSpan = el("span", "ar-platform-tab-label", meta.label);
      const countBadge = el(
        "span",
        `ar-platform-count${count === 0 ? " is-zero" : ""}`,
        `${formatNumber(count)} ad`
      );
      btn.append(labelSpan, countBadge);
      btn.addEventListener("click", () => {
        state.platform = pid;
        state.galleryPlatform = "all";
        state.galleryIndustry = "all";
        state.galleryAngle = "all";
        state.galleryLimit = 12;
        render();
      });
      tabs.append(btn);
    });

    const importBtn = el("button", "ar-btn is-primary ar-import-trigger", "+ Nạp batch Douyin / IG / FB Reels");
    importBtn.type = "button";
    importBtn.setAttribute("data-ar-open-import", "");
    importBtn.addEventListener("click", () => openImportModal());

    bar.append(tabs, importBtn);
    return bar;
  }

  function renderEmptyPlatformCard(platformId) {
    const meta = getPlatformMeta(platformId);
    const card = el("section", "ar-card ar-platform-empty");
    card.setAttribute("data-ar-platform-empty", platformId);

    const head = el("div", "ar-card-head");
    const titleWrap = el("div");
    titleWrap.append(
      el("span", "ar-pill is-partial", `0 ad đã nạp — chưa chạy batch cào cho ${meta.label}`),
      el("h2", "", `${meta.label} — Sẵn sàng nhận dữ liệu thật`),
      el(
        "p",
        "",
        `Hệ thống giữ trung thực tuyệt đối: không tạo số liệu giả cho ${meta.label}. Hãy nạp file JSON/JSONL/CSV từ batch cào thật hoặc chạy MCP tool để tính win_index và phân loại 18 góc.`
      )
    );

    const ctaBtn = el("button", "ar-btn is-primary", `+ Nạp file JSON / CSV ${meta.shortLabel}`);
    ctaBtn.type = "button";
    ctaBtn.addEventListener("click", () => openImportModal(platformId));
    head.append(titleWrap, ctaBtn);

    const mcpHint = el("div", "ar-mcp-hint");
    mcpHint.append(
      el("strong", "", "Hoặc đẩy trực tiếp từ Agent / MCP tool:"),
      el("code", "", `angle_radar_ingest_platform(platform="${platformId}", items=[...])`)
    );

    const cuesBox = el("div", "ar-empty-cues");
    const cuesHead = el("div", "ar-empty-cues-head");
    cuesHead.append(
      el("strong", "", `Khung tham chiếu góc đánh đặc thù — ${meta.label}`),
      el("span", "ar-pill", "Chưa phải số liệu cào thật")
    );
    const cuesGrid = el("div", "ar-cues-grid");
    asArray(meta.emptyCues).forEach((cue, i) => {
      const item = el("article", "ar-cue-item");
      item.append(
        el("span", "ar-cue-num", `0${i + 1}`),
        el("strong", "", cue.title),
        el("p", "", cue.detail)
      );
      cuesGrid.append(item);
    });
    cuesBox.append(cuesHead, cuesGrid);

    card.append(head, mcpHint, cuesBox);
    return card;
  }

  function renderImportModal() {
    if (!state.importModalOpen) return null;
    const backdrop = el("div", "ar-modal-backdrop");
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.setAttribute("aria-label", "Nạp batch dữ liệu đa nền tảng");
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeImportModal();
    });

    const modal = el("div", "ar-modal");
    const mHead = el("div", "ar-modal-head");
    const mTitle = el("div");
    mTitle.append(
      el("span", "gd-step-eyebrow", "Client Classifier 18 góc (VI · 简体中文 · EN) + Live D1 Sync"),
      el("h2", "", "Nạp batch dữ liệu đa nền tảng")
    );
    const closeBtn = el("button", "ar-btn", "Đóng ✕");
    closeBtn.type = "button";
    closeBtn.disabled = state.importBusy;
    closeBtn.addEventListener("click", closeImportModal);
    mHead.append(mTitle, closeBtn);

    const form = el("div", "ar-modal-body");

    // Platform select + file upload row
    const rowTop = el("div", "ar-modal-row");
    const platGroup = el("label", "ar-field");
    platGroup.append(el("span", "ar-field-label", "Nền tảng đích"));
    const platSelect = document.createElement("select");
    platSelect.setAttribute("aria-label", "Chọn nền tảng nạp batch");
    [
      ["douyin", "Douyin (抖音)"],
      ["instagram_reels", "Instagram Reels"],
      ["facebook_reels", "Facebook Reels"],
      ["tiktok_vn", "TikTok VN (gộp thêm)"]
    ].forEach(([val, lbl]) => platSelect.append(new Option(lbl, val)));
    platSelect.value = state.importPlatform;
    platGroup.append(platSelect);

    const fileGroup = el("label", "ar-field");
    fileGroup.append(
      el("span", "ar-field-label", state.importFileName ? `Tải file (${state.importFileName})` : "Hoặc chọn file .json / .jsonl / .csv")
    );
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = ".json,.jsonl,.csv";
    fileGroup.append(fileInput);
    rowTop.append(platGroup, fileGroup);

    // Paste textarea
    const textGroup = el("label", "ar-field");
    textGroup.append(el("span", "ar-field-label", "Dán JSON array / JSONL / CSV (Meta Ad Library, Apify Reels, Douyin export)"));
    const textarea = document.createElement("textarea");
    textarea.rows = 8;
    textarea.placeholder = 'Ví dụ JSON: [{"id":"dy01","title":"源头工厂 实测30秒去黑头","like":12400,"views":185000,"duration":22,"industry":"Skincare"}]';
    textarea.value = state.importText;
    textGroup.append(textarea);

    const previewBox = el("div", "ar-import-preview");
    previewBox.setAttribute("data-ar-import-preview", "");
    updatePreviewSummary(previewBox, state.importText, state.importPlatform);

    platSelect.addEventListener("change", () => {
      state.importPlatform = platSelect.value;
      updatePreviewSummary(previewBox, state.importText, state.importPlatform);
    });

    fileInput.addEventListener("change", async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        const content = await file.text();
        state.importFileName = file.name;
        state.importText = content;
        textarea.value = content;
        updatePreviewSummary(previewBox, content, state.importPlatform);
      } catch {
        state.importStatus = "Không đọc được file đã chọn.";
        state.importStatusTone = "err";
        render();
      }
    });

    textarea.addEventListener("input", () => {
      state.importText = textarea.value;
      updatePreviewSummary(previewBox, state.importText, state.importPlatform);
    });

    form.append(rowTop, textGroup, previewBox);

    if (state.importStatus) {
      const statusBox = el(
        "div",
        `ar-import-status${state.importStatusTone === "ok" ? " is-ok" : state.importStatusTone === "err" ? " is-err" : ""}`,
        state.importStatus
      );
      form.append(statusBox);
    }

    const footer = el("div", "ar-modal-foot");
    footer.append(
      el("span", "ar-muted", "Dữ liệu TikTok VN hiện có luôn được giữ nguyên, không bị ghi đè.")
    );
    const actions = el("div", "ar-actions-row");
    const cancelBtn = el("button", "ar-btn", "Hủy");
    cancelBtn.type = "button";
    cancelBtn.disabled = state.importBusy;
    cancelBtn.addEventListener("click", closeImportModal);

    const submitBtn = el(
      "button",
      "ar-btn is-primary",
      state.importBusy ? "Đang phân loại & đồng bộ…" : "Phân loại 18 góc & Lưu vào D1"
    );
    submitBtn.type = "button";
    submitBtn.disabled = state.importBusy;
    submitBtn.addEventListener("click", () => submitImport(previewBox));

    actions.append(cancelBtn, submitBtn);
    footer.append(actions);

    modal.append(mHead, form, footer);
    backdrop.append(modal);
    return backdrop;
  }

  function render() {
    root.textContent = "";
    if (state.loading) {
      root.append(el("div", "ar-card", "Đang tải dữ liệu Winning Angle Radar VN…"));
      return;
    }
    if (state.error || !state.data) {
      const box = el("div", "ar-card");
      box.append(el("strong", "", state.error || "Chưa tải được dữ liệu Winning Angle Radar VN."));
      const retry = el("button", "ar-btn is-primary", "Thử tải lại");
      retry.type = "button";
      retry.addEventListener("click", () => loadData(true));
      box.append(retry);
      root.append(box);
      return;
    }

    const data = state.data;
    const view = resolvePlatformView(data, state.platform);
    const baseAngles = asArray(data.angles);
    const activePlatformMeta = getPlatformMeta(state.platform);

    // 1. Header
    const head = el("header", "ar-head");
    const headText = el("div");
    headText.append(
      el("span", "gd-step-eyebrow", "Radar đa nền tảng · TikTok VN · Douyin · Instagram Reels · Facebook Reels · Gate G9"),
      el("h1", "", data.meta?.title || "Winning Angle Radar — Đa nền tảng"),
      el(
        "p",
        "",
        "Phân tích Top Ads thật theo 4 nền tảng (TikTok VN · Douyin · Instagram Reels · Facebook Reels) trên 18 nhóm angle thắng, đối chiếu khoảng trống Framework v1.1 → v1.2 và kiểm Gate G9 trực tiếp."
      )
    );
    const headMeta = el("div", "ar-head-meta");
    headMeta.append(
      el("span", "ar-pill is-full", `${activePlatformMeta.shortLabel} · ${data.meta?.window || "30d + 180d"}`),
      el("span", "ar-pill", `Chụp dữ liệu: ${data.meta?.captured_at || "2026-12-16"}`),
      el("span", `ar-pill ${state.dataSource === "d1_live" ? "is-full" : ""}`, state.dataSource === "d1_live" ? "Live D1 Sync" : "Bản tích hợp tĩnh")
    );
    head.append(headText, headMeta);
    root.append(head);

    // 1.5 4-Platform Switcher Bar
    root.append(renderPlatformBar());

    // 2. Honest Provenance Banner
    const noteBanner = el("div", "ar-note-banner");
    noteBanner.setAttribute("role", "note");
    const noteBody = el("div");
    const noteLead = el("strong", "", "Lưu ý thật (chỉ báo sức hút sáng tạo, không phải doanh thu/CVR): ");
    noteBody.append(
      noteLead,
      document.createTextNode(
        data.meta?.note ||
          "Phân loại dựa trên tiêu đề + hashtag đa ngôn ngữ (Việt/Trung/Anh). win_index chuẩn hoá 0–100 từ percentile CTR/Like/View; các nền tảng chưa nạp batch luôn hiển thị 0 ad."
      )
    );
    noteBanner.append(noteBody);
    root.append(noteBanner);

    const fw = data.framework || {};
    const anglesForMatrix = view.empty ? baseAngles : asArray(view.angles);
    const angleById = new Map(anglesForMatrix.map((a) => [a.id, a]));
    if (!angleById.has(state.selectedAngleId) && anglesForMatrix[0]) {
      state.selectedAngleId = anglesForMatrix[0].id;
    }

    if (view.empty) {
      // Honest Empty State for Douyin / Instagram Reels / Facebook Reels until real data is imported
      root.append(renderEmptyPlatformCard(state.platform));
    } else {
      // 3. 6 KPI Cards (Platform-scoped)
      const kpiGrid = el("section", "ar-kpi-grid");
      kpiGrid.setAttribute("aria-label", `6 chỉ số tổng quan ${activePlatformMeta.label}`);
      const countOf = (v, fb) => (Array.isArray(v) ? v.length : Number.isFinite(Number(v)) ? Number(v) : fb);
      const fullCount = countOf(fw.covered_full, 6);
      const partialCount = countOf(fw.covered_partial, 8);
      const gapCount = countOf(fw.gaps, 4);

      const bestDur = asArray(view.mediaPatterns)
        .filter((p) => Number(p.count || 0) > 0)
        .sort((a, b) => (b.avg_win || 0) - (a.avg_win || 0))[0];
      const bestDurLabel = bestDur ? `${bestDur.bucket} win ${Math.round((bestDur.avg_win || 0) * 100)}` : "≤15s win 54";

      const kpis = [
        {
          label: `Ad quét thật (${activePlatformMeta.shortLabel})`,
          val: formatNumber(view.rawAds),
          sub: state.platform === "all" ? `${view.activePlatforms?.length || 1}/4 nền tảng có dữ liệu` : activePlatformMeta.sourceHint || activePlatformMeta.label
        },
        {
          label: state.platform === "tiktok_vn" ? "Ad tiếng Việt" : "Ad đã xử lý",
          val: formatNumber(view.viAds),
          sub: `${view.rawAds ? Math.round((view.viAds / view.rawAds) * 100) : 0}% sau lọc đầu vào`
        },
        {
          label: "Ad gắn nhãn angle",
          val: formatNumber(view.labeled),
          sub: `${anglesForMatrix.filter((a) => a.count > 0).length}/18 nhóm angle có dữ liệu`
        },
        {
          label: "Win index cao nhất",
          val: `${view.topAngleIndex}`,
          sub: view.topAngle || "—"
        },
        {
          label: "Độ phủ Framework",
          val: `${fullCount}/${partialCount}/${gapCount}`,
          sub: "Đủ · Một phần · 4 Gap cần vá"
        },
        {
          label: "Độ dài tối ưu · Beauty",
          val: `${bestDur ? Math.round((bestDur.avg_win || 0) * 100) : 0} · ${formatNumber(view.beautyAds)}`,
          sub: `${bestDurLabel} · ${formatNumber(view.beautyAds)} ad Beauty`
        }
      ];
      kpis.forEach((item) => {
        const card = el("article", "ar-kpi-card");
        card.append(
          el("span", "ar-kpi-label", item.label),
          el("strong", "ar-kpi-val", item.val),
          el("span", "ar-kpi-sub", item.sub)
        );
        kpiGrid.append(card);
      });
      root.append(kpiGrid);

      // 6. Interactive 18-Angle Chart + Clicked Angle Real Ads Inspector
      const chartCard = el("section", "ar-card");
      const chartHead = el("div", "ar-card-head");
      const chartTitle = el("div");
      chartTitle.append(
        el("h2", "", `Biểu đồ 18 nhóm Angle thắng — ${activePlatformMeta.label} (bấm 1 dòng xem ad thật)`),
        el("p", "", `Đổi thước đo Win index / Số ad / Top 10% hoặc chuyển sang tập Beauty & Personal Care (${formatNumber(view.beautyAds)} ad).`)
      );

      const controls = el("div", "ar-controls");
      const metricSeg = el("div", "ar-seg");
      metricSeg.setAttribute("role", "group");
      metricSeg.setAttribute("aria-label", "Chọn chỉ số biểu đồ");
      [
        ["win_index", "Win index"],
        ["count", "Số ad"],
        ["top10_rate", "Top 10%"]
      ].forEach(([key, label]) => {
        const btn = el("button", state.metric === key ? "is-active" : "", label);
        btn.type = "button";
        btn.dataset.arMetric = key;
        btn.setAttribute("aria-pressed", String(state.metric === key));
        btn.addEventListener("click", () => {
          state.metric = key;
          render();
        });
        metricSeg.append(btn);
      });

      const scopeSeg = el("div", "ar-seg");
      scopeSeg.setAttribute("role", "group");
      scopeSeg.setAttribute("aria-label", "Chọn tập thị trường");
      [
        ["all", activePlatformMeta.shortLabel],
        ["beauty", "Beauty"]
      ].forEach(([key, label]) => {
        const btn = el("button", state.scope === key ? "is-active" : "", label);
        btn.type = "button";
        btn.dataset.arScope = key;
        btn.setAttribute("aria-pressed", String(state.scope === key));
        btn.addEventListener("click", () => {
          state.scope = key;
          render();
        });
        scopeSeg.append(btn);
      });

      const covSeg = el("div", "ar-seg");
      covSeg.setAttribute("role", "group");
      covSeg.setAttribute("aria-label", "Lọc theo độ phủ Framework");
      [
        ["all", "Tất cả (18)"],
        ["gap", "Gap (4)"],
        ["partial", "Một phần (8)"],
        ["full", "Đủ (6)"]
      ].forEach(([key, label]) => {
        const btn = el("button", state.coverageFilter === key ? "is-active" : "", label);
        btn.type = "button";
        btn.dataset.arCoverage = key;
        btn.setAttribute("aria-pressed", String(state.coverageFilter === key));
        btn.addEventListener("click", () => {
          state.coverageFilter = key;
          render();
        });
        covSeg.append(btn);
      });

      controls.append(metricSeg, scopeSeg, covSeg);
      chartHead.append(chartTitle, controls);
      chartCard.append(chartHead);

      const visibleAngles = anglesForMatrix
        .filter((a) => (state.coverageFilter === "all" ? true : a.coverage === state.coverageFilter))
        .filter((a) => (state.scope === "beauty" ? Number(a.beauty_count || 0) > 0 : true))
        .slice()
        .sort((a, b) => {
          if (state.scope === "beauty" && state.metric === "count") return (b.beauty_count || 0) - (a.beauty_count || 0);
          if (state.metric === "count") return (b.count || 0) - (a.count || 0);
          if (state.metric === "top10_rate") return (b.top10_rate || 0) - (a.top10_rate || 0);
          return (b.win_index || 0) - (a.win_index || 0) || (b.count || 0) - (a.count || 0);
        });

      if (visibleAngles.length && !visibleAngles.some((a) => a.id === state.selectedAngleId)) {
        state.selectedAngleId = visibleAngles[0].id;
      }

      const maxMetricVal = Math.max(
        1,
        ...visibleAngles.map((a) => {
          if (state.metric === "count") return state.scope === "beauty" ? a.beauty_count || 0 : a.count || 0;
          if (state.metric === "top10_rate") return (a.top10_rate || 0) * 100;
          return a.win_index || 0;
        })
      );

      const chartSplit = el("div", "ar-chart-split");
      const barsWrap = el("div", "ar-bars");
      barsWrap.setAttribute("data-ar-bars", "");
      if (!visibleAngles.length) {
        barsWrap.append(el("p", "empty-state", "Chưa có nhóm angle nào thuộc bộ lọc hiện tại."));
      }
      visibleAngles.forEach((angle) => {
        const rawVal =
          state.metric === "count"
            ? state.scope === "beauty"
              ? angle.beauty_count || 0
              : angle.count || 0
            : state.metric === "top10_rate"
              ? Math.round((angle.top10_rate || 0) * 100)
              : angle.win_index || 0;
        const pctWidth = rawVal === 0 ? 0 : Math.max(6, Math.round((rawVal / maxMetricVal) * 100));
        const row = el("button", `ar-bar-row${angle.id === state.selectedAngleId ? " is-selected" : ""}`);
        row.type = "button";
        row.dataset.arAngleRow = angle.id;
        row.setAttribute("aria-pressed", String(angle.id === state.selectedAngleId));
        row.addEventListener("click", () => {
          state.selectedAngleId = angle.id;
          render();
        });

        const track = el("span", "ar-bar-track");
        const fill = el("span", `ar-bar-fill is-${angle.coverage || "full"}`);
        fill.style.width = `${pctWidth}%`;
        track.append(fill);

        const displayVal =
          state.metric === "count"
            ? `${rawVal} ad`
            : state.metric === "top10_rate"
              ? `${rawVal}%`
              : `${rawVal}`;

        row.append(
          el("span", "ar-bar-code", angle.id),
          el("span", "ar-bar-name", angle.name),
          track,
          el("span", "ar-bar-val", displayVal),
          el("span", `ar-pill is-${angle.coverage || "full"}`, COVERAGE_LABELS[angle.coverage] || angle.coverage)
        );
        barsWrap.append(row);
      });

      const selected = angleById.get(state.selectedAngleId) || visibleAngles[0] || anglesForMatrix[0];
      const detail = el("aside", "ar-detail");
      detail.setAttribute("data-ar-detail", "");
      if (selected) {
        const dHead = el("div", "ar-detail-head");
        const dTitleWrap = el("div");
        dTitleWrap.append(
          el("span", `ar-pill is-${selected.coverage || "full"}`, `${selected.id} · ${COVERAGE_LABELS[selected.coverage] || selected.coverage}`),
          el("h3", "", selected.name)
        );
        const copyBtn = el("button", "ar-btn is-primary", "Chép brief góc này");
        copyBtn.type = "button";
        copyBtn.dataset.arCopyAngle = selected.id;
        copyBtn.addEventListener("click", () => {
          const text = buildCopyBrief(selected);
          navigator.clipboard?.writeText(text).then(() => {
            copyBtn.textContent = "Đã chép brief";
            setTimeout(() => {
              copyBtn.textContent = "Chép brief góc này";
            }, 1400);
          }).catch(() => {});
        });
        dHead.append(dTitleWrap, copyBtn);

        const stats = el("div", "ar-detail-stats");
        [
          ["Win index", `${selected.win_index}/100`],
          [`Số ad (${activePlatformMeta.shortLabel})`, `${selected.count} (${selected.beauty_count} Beauty)`],
          ["Avg CTR", formatCtr(selected.avg_ctr)],
          ["Median Like", formatNumber(selected.median_like)]
        ].forEach(([label, val]) => {
          const st = el("div", "ar-stat-mini");
          st.append(el("span", "", label), el("strong", "", val));
          stats.append(st);
        });

        const covNote = el("p", "ar-detail-desc");
        covNote.append(
          el("strong", "", "Đối chiếu Framework: "),
          document.createTextNode(selected.coverage_note || "—")
        );

        const mixChips = el("div", "ar-g9-chips");
        asArray(selected.industry_mix).forEach((mix) => {
          mixChips.append(el("span", "ar-pill", `${mix.name} (${mix.count})`));
        });

        const exList = el("div", "ar-detail-examples");
        exList.append(el("strong", "", `Ad thật tiêu biểu (${asArray(selected.examples).length})`));
        asArray(selected.examples).forEach((ex) => {
          const exPid = adPlatform(ex);
          const exP = getPlatformMeta(exPid);
          const exCard = el("article", "ar-ex-card");
          const thumb = el("div", "ar-ex-thumb");
          if (isSafeThumb(ex.cover)) {
            const img = document.createElement("img");
            img.src = ex.cover;
            img.alt = clean(ex.title, `Ad ${ex.id}`).slice(0, 80);
            img.loading = "lazy";
            thumb.append(img);
          } else {
            thumb.textContent = `${exP.shortLabel}\n${selected.id}`;
          }

          const body = el("div", "ar-ex-body");
          body.append(el("p", "ar-ex-title", ex.title || `Ad #${ex.id}`));
          const meta = el("div", "ar-ex-meta");
          meta.append(
            el("span", `ar-platform-pill ${exP.badgeClass}`, exP.shortLabel),
            el("span", "", ex.industry || "—"),
            el("span", "", `· ${formatNumber(ex.like)} like`),
            el("span", "", `· CTR ${formatCtr(ex.ctr)}`),
            el("span", "", `· ${formatDuration(ex.duration)}`)
          );
          body.append(meta);
          if (isSafeExternalUrl(ex.ad_url)) {
            const link = el("a", "ar-ex-link", `Mở nguồn ${exP.shortLabel} ↗`);
            link.href = ex.ad_url;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            body.append(link);
          }
          exCard.append(thumb, body);
          exList.append(exCard);
        });

        detail.append(dHead, el("p", "ar-detail-desc", selected.desc), stats, covNote, mixChips, exList);
      }

      chartSplit.append(barsWrap, detail);
      chartCard.append(chartSplit);
      root.append(chartCard);

      // 7. Top Ads Gallery
      const galCard = el("section", "ar-card");
      const galHead = el("div", "ar-card-head");
      const galTitle = el("div");
      galTitle.append(
        el("h2", "", `Thư viện Top Ads thật — ${activePlatformMeta.label}`),
        el("p", "", `${formatNumber(view.topAds.length)} ad nổi bật đã nạp — lọc theo nền tảng, ngành, góc angle hoặc từ khóa.`)
      );

      const galFilters = el("div", "ar-gallery-filters");
      if (state.platform === "all") {
        const platFilter = document.createElement("select");
        platFilter.setAttribute("aria-label", "Lọc Top Ads theo nền tảng");
        platFilter.append(new Option("Tất cả nền tảng", "all"));
        PLATFORM_ORDER.forEach((pid) => {
          const pCnt = view.topAds.filter((a) => adPlatform(a) === pid).length;
          if (pCnt > 0) platFilter.append(new Option(`${getPlatformMeta(pid).shortLabel} (${pCnt})`, pid));
        });
        platFilter.value = state.galleryPlatform;
        platFilter.addEventListener("change", () => {
          state.galleryPlatform = platFilter.value;
          state.galleryLimit = 12;
          render();
        });
        galFilters.append(platFilter);
      }

      const indSelect = document.createElement("select");
      indSelect.setAttribute("aria-label", "Lọc Top Ads theo ngành");
      indSelect.append(new Option("Tất cả ngành", "all"));
      const industries = [...new Set(view.topAds.map((x) => clean(x.industry)).filter(Boolean))].sort();
      industries.forEach((ind) => indSelect.append(new Option(ind, ind)));
      indSelect.value = state.galleryIndustry;
      indSelect.addEventListener("change", () => {
        state.galleryIndustry = indSelect.value;
        state.galleryLimit = 12;
        render();
      });

      const angSelect = document.createElement("select");
      angSelect.setAttribute("aria-label", "Lọc Top Ads theo nhóm angle");
      angSelect.append(new Option("Tất cả 18 góc angle", "all"));
      anglesForMatrix.forEach((a) => angSelect.append(new Option(`${a.id} · ${a.short}`, a.id)));
      angSelect.value = state.galleryAngle;
      angSelect.addEventListener("change", () => {
        state.galleryAngle = angSelect.value;
        state.galleryLimit = 12;
        render();
      });

      const searchInput = document.createElement("input");
      searchInput.type = "search";
      searchInput.placeholder = "Tìm tiêu đề, hashtag…";
      searchInput.value = state.gallerySearch;
      searchInput.setAttribute("aria-label", "Tìm kiếm Top Ads");
      searchInput.addEventListener("input", () => {
        state.gallerySearch = searchInput.value;
        state.galleryLimit = 12;
        render();
      });

      galFilters.append(indSelect, angSelect, searchInput);
      galHead.append(galTitle, galFilters);
      galCard.append(galHead);

      const q = state.gallerySearch.trim().toLowerCase();
      const filteredAds = view.topAds.filter((ad) => {
        if (state.platform === "all" && state.galleryPlatform !== "all" && adPlatform(ad) !== state.galleryPlatform) return false;
        if (state.galleryIndustry !== "all" && ad.industry !== state.galleryIndustry) return false;
        if (state.galleryAngle !== "all" && !asArray(ad.pos).includes(state.galleryAngle)) return false;
        if (q && !`${ad.title || ""} ${ad.industry || ""} ${adPlatform(ad)} ${asArray(ad.pos).join(" ")}`.toLowerCase().includes(q)) return false;
        return true;
      });

      const galGrid = el("div", "ar-gallery-grid");
      galGrid.setAttribute("data-ar-gallery", "");
      filteredAds.slice(0, state.galleryLimit).forEach((ad) => {
        const pid = adPlatform(ad);
        const pMeta = getPlatformMeta(pid);
        const card = el("article", "ar-ad-card");
        const media = el("div", "ar-ad-media");
        if (isSafeThumb(ad.cover)) {
          const img = document.createElement("img");
          img.src = ad.cover;
          img.alt = clean(ad.title, `Top Ad ${ad.id}`).slice(0, 80);
          img.loading = "lazy";
          media.append(img);
        } else {
          const placeholder = el("div", "ar-ad-placeholder");
          placeholder.append(
            el("span", `ar-platform-pill ${pMeta.badgeClass}`, pMeta.shortLabel),
            el("span", "ar-ad-placeholder-code", asArray(ad.pos).join(" · ") || "Chưa gắn góc")
          );
          media.append(placeholder);
        }
        media.append(
          el("span", "ar-ad-win-badge", `Win ${Math.round((ad.win || 0) * 100)}`),
          el("span", "ar-ad-dur-badge", formatDuration(ad.duration))
        );

        const body = el("div", "ar-ad-body");
        const topPart = el("div");
        topPart.append(el("p", "ar-ad-title", ad.title || `Ad #${ad.id}`));
        const tags = el("div", "ar-ad-tags");
        tags.append(el("span", `ar-platform-pill ${pMeta.badgeClass}`, pMeta.shortLabel));
        tags.append(el("span", "ar-tag", ad.industry || "Khác"));
        asArray(ad.pos).forEach((code) => tags.append(el("span", "ar-tag", code)));
        topPart.append(tags);

        const foot = el("div", "ar-ad-foot");
        const metricLabel = ad.views > 0
          ? `${formatNumber(ad.like)} like · ${formatNumber(ad.views)} view`
          : `${formatNumber(ad.like)} like · CTR ${formatCtr(ad.ctr)}`;
        foot.append(el("span", "", metricLabel));
        if (isSafeExternalUrl(ad.ad_url)) {
          const link = el("a", "ar-ex-link", "Xem ↗");
          link.href = ad.ad_url;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          foot.append(link);
        }
        body.append(topPart, foot);
        card.append(media, body);
        galGrid.append(card);
      });
      if (!filteredAds.length) {
        galGrid.append(el("p", "empty-state", "Không có ad nào khớp bộ lọc hiện tại."));
      }
      galCard.append(galGrid);

      if (filteredAds.length > state.galleryLimit) {
        const moreRow = el("div", "ar-actions-row");
        const moreBtn = el("button", "ar-btn", `Xem thêm (${filteredAds.length - state.galleryLimit} ad còn lại)`);
        moreBtn.type = "button";
        moreBtn.addEventListener("click", () => {
          state.galleryLimit = Math.min(filteredAds.length, state.galleryLimit + 16);
          render();
        });
        moreRow.append(moreBtn);
        galCard.append(moreRow);
      }
      root.append(galCard);

      // 8. Media Duration Pattern + Framework v1.2 Proposals Split
      const bottomSplit = el("div", "ar-bottom-split");
      const mediaCard = el("section", "ar-card");
      const mediaHead = el("div", "ar-card-head");
      const mediaTitle = el("div");
      mediaTitle.append(
        el("h2", "", `Mẫu media theo độ dài (${activePlatformMeta.shortLabel})`),
        el("p", "", "So sánh win_index trung bình theo từng mốc thời lượng video để ưu tiên nhịp dựng S4/S7.")
      );
      mediaHead.append(mediaTitle);
      mediaCard.append(mediaHead);

      const durList = el("div", "ar-duration-list");
      asArray(view.mediaPatterns).forEach((pat) => {
        const winScore = Math.round((pat.avg_win || 0) * 100);
        const row = el("div", "ar-dur-row");
        const track = el("div", "ar-dur-track");
        const fill = el("span", "ar-dur-fill");
        fill.style.width = `${winScore > 0 ? Math.min(100, Math.round((winScore / 70) * 100)) : 0}%`;
        track.append(fill);
        row.append(
          el("span", "ar-dur-label", pat.bucket),
          track,
          el("span", "ar-dur-stat", `Win ${winScore} · ${pat.count} ad`)
        );
        durList.append(row);
      });
      mediaCard.append(durList);
      bottomSplit.append(mediaCard);

      const propCard = el("section", "ar-card");
      const propHead = el("div", "ar-card-head");
      const propTitle = el("div");
      propTitle.append(
        el("h2", "", "5 nâng cấp Framework v1.2 (W1 → W5)"),
        el("p", "", fw.verdict || "6/18 phủ đủ · 8/18 phủ một phần · 4/18 gap.")
      );
      propHead.append(propTitle, el("span", "ar-pill is-gap", "4 family mới"));
      propCard.append(propHead);

      const propList = el("div", "ar-proposals");
      asArray(fw.proposed_v12).forEach((item) => {
        const row = el("article", "ar-proposal-item");
        const body = el("div");
        body.append(el("strong", "", item.title), el("p", "", item.detail));
        row.append(el("span", "ar-proposal-id", item.id), body);
        propList.append(row);
      });
      propCard.append(propList);
      bottomSplit.append(propCard);
      root.append(bottomSplit);
    }

    // 4. Live Gate G9 Auditor for Active Project
    const g9 = auditGateG9(data, anglesForMatrix, view.beautyTop);
    const g9Card = el("section", "ar-card");
    g9Card.setAttribute("data-ar-gate-g9", "");
    const g9Head = el("div", "ar-card-head");
    const g9TitleWrap = el("div");
    g9TitleWrap.append(
      el("h2", "", "Cổng Gate G9 — Kiểm độ đa dạng 18 góc trên dự án đang mở"),
      el("p", "", "Framework v1.2 yêu cầu bộ 50 hook phủ ≥6/18 nhóm angle và có ít nhất 1 hook thuộc Top-3 angle thắng ngành (Beauty: A10 Trend/POV · A1 Nỗi đau · A15 Routine).")
    );
    const g9Badge = el(
      "span",
      `ar-pill ${g9.totalHooks === 0 ? "is-partial" : g9.passed ? "is-full" : "is-gap"}`,
      g9.totalHooks === 0
        ? "Chưa có hook trong dự án"
        : g9.passed
          ? `GATE G9 · ĐẠT (${g9.coveredCount}/18 góc)`
          : `GATE G9 · CẦN BỔ SUNG (${g9.coveredCount}/18 góc)`
    );
    g9Head.append(g9TitleWrap, g9Badge);
    g9Card.append(g9Head);

    const g9Grid = el("div", "ar-g9-grid");
    const box1 = el("div", "ar-g9-box");
    box1.append(
      el("strong", "", `Độ phủ góc: ${g9.coveredCount} / 18 nhóm`),
      el("span", "", g9.totalHooks > 0 ? `Quét trên ${g9.totalHooks} hook hiện có của dự án. Mục tiêu Gate G9: ≥6/18 góc.` : "Hãy chọn dự án có gói EVG hoặc chạy Bước 3 để kiểm Gate G9 tự động.")
    );
    const box2 = el("div", "ar-g9-box");
    const beautySource = asArray(view.beautyTop).length ? view.beautyTop : asArray(data.beauty_top);
    box2.append(
      el("strong", "", g9.hasTop3 ? "Top-3 ngành Beauty: Đã có" : "Top-3 ngành Beauty: Chưa phủ đủ"),
      el("span", "", `Top-3 Beauty volume: ${beautySource.slice(0, 3).map((b) => `${b.id} (${b.count})`).join(" · ") || "—"}`)
    );
    const box3 = el("div", "ar-g9-box");
    box3.append(
      el("strong", "", `4 Family v1.2 còn trống (${g9.missingGaps.length})`),
      el("span", "", g9.missingGaps.length ? g9.missingGaps.map((g) => `${g.id} ${g.short}`).join(" · ") : "Dự án đã chạm đủ 4 family mới v1.2!")
    );
    g9Grid.append(box1, box2, box3);
    g9Card.append(g9Grid);

    if (g9.coveredIds.length) {
      const chipWrap = el("div", "ar-g9-chips");
      g9.coveredIds.forEach((id) => {
        const a = angleById.get(id);
        chipWrap.append(el("span", "ar-pill is-full", `${id} · ${a ? a.short : id}`));
      });
      g9Card.append(chipWrap);
    }
    root.append(g9Card);

    // 5. 5-Agent Pipeline (Scout & Curator updated for 4 platforms)
    const agentsCard = el("section", "ar-card");
    const agentsHead = el("div", "ar-card-head");
    const agentsTitle = el("div");
    agentsTitle.append(
      el("h2", "", "Phân công 5 Agent vận hành vòng Radar đa nền tảng 7 ngày"),
      el("p", "", "Vòng học dữ liệu thật hằng tuần (W4) trên TikTok VN · Douyin · Instagram Reels · Facebook Reels: Scout → Curator → Angle Analyst → Framework Auditor → Publisher.")
    );
    agentsHead.append(agentsTitle, el("span", "ar-pill is-full", "5/5 Agent sẵn sàng 4 nền tảng"));
    agentsCard.append(agentsHead);

    const agentsGrid = el("div", "ar-agents-grid");
    asArray(data.agents).forEach((ag) => {
      const card = el("article", "ar-agent-card");
      const top = el("div", "ar-agent-top");
      const idBadge = el("span", "ar-agent-id");
      const dot = el("span", "ar-agent-dot");
      dot.style.background = ag.color || "#5ee0a8";
      idBadge.append(dot, document.createTextNode(`${ag.id} · ${ag.codename}`));
      top.append(idBadge, el("span", "ar-pill is-full", ag.status === "done" ? "Đã chạy" : ag.status));

      let missionText = ag.mission || "";
      let kpiText = ag.kpi || "—";
      if (ag.id === "AG-01" || ag.codename === "Scout") {
        missionText = "Cào & nhập batch ad thắng thật trên 4 nền tảng: TikTok VN (Creative Center), Douyin (抖音), Instagram Reels & Facebook Reels (Meta Ad Library / Apify).";
        kpiText = "TikTok VN + Douyin + IG Reels + FB Reels · dedupe theo platform + id";
      } else if (ag.id === "AG-02" || ag.codename === "Curator") {
        missionText = "Chuẩn hoá đa ngôn ngữ (Tiếng Việt · 简体中文 · English), lọc bỏ rác hệ thống, map ngành và gắn 18 nhãn angle A1–A18 theo từng nền tảng.";
        kpiText = "Gắn nhãn 18 góc đa ngôn ngữ · tách riêng metric theo 4 nền tảng";
      }

      const dl = el("dl", "ar-agent-meta");
      const rows = [
        ["Nhịp chạy", ag.cadence],
        ["KPI nghiệm thu", kpiText],
        ["Bằng chứng đã chạy", ag.proof],
        ["Bàn giao cho", ag.handoff]
      ];
      rows.forEach(([k, v]) => {
        const row = el("div");
        row.append(el("dt", "", k), el("dd", "", v || "—"));
        dl.append(row);
      });

      card.append(top, el("h3", "", ag.name), el("p", "ar-agent-mission", missionText), dl);
      agentsGrid.append(card);
    });
    agentsCard.append(agentsGrid);
    root.append(agentsCard);

    // 9. Full 18-Angle Framework Coverage Matrix Table
    const matCard = el("section", "ar-card");
    const matHead = el("div", "ar-card-head");
    const matTitle = el("div");
    matTitle.append(
      el("h2", "", `Ma trận đối chiếu 18 nhóm Angle ↔ Framework v1.1 / v1.2 (${activePlatformMeta.shortLabel})`),
      el("p", "", "Nhìn nhanh nhóm nào đã đủ (6), nhóm nào cần vá thêm visual template (8) và 4 khoảng trống cần bổ sung ngay vào S3.")
    );
    matHead.append(matTitle);
    matCard.append(matHead);

    const tableWrap = el("div", "ar-matrix-wrap");
    const table = el("table", "ar-matrix-table");
    const thead = document.createElement("thead");
    const headTr = document.createElement("tr");
    ["Mã", "Nhóm Angle", "Số ad", "Beauty", "Win", "Độ phủ", "Ghi chú khoảng trống"].forEach((h) => {
      headTr.append(el("th", "", h));
    });
    thead.append(headTr);
    const tbody = document.createElement("tbody");
    anglesForMatrix.forEach((a) => {
      const tr = document.createElement("tr");
      tr.append(
        el("td", "", a.id),
        el("td", "", a.name),
        el("td", "", view.empty ? "—" : String(a.count)),
        el("td", "", view.empty ? "—" : String(a.beauty_count)),
        el("td", "", view.empty ? "—" : String(a.win_index)),
        (() => {
          const td = document.createElement("td");
          td.append(el("span", `ar-pill is-${a.coverage || "full"}`, COVERAGE_LABELS[a.coverage] || a.coverage));
          return td;
        })(),
        el("td", "", a.coverage_note || "—")
      );
      tbody.append(tr);
    });
    table.append(thead, tbody);
    tableWrap.append(table);
    matCard.append(tableWrap);
    root.append(matCard);

    // 10. Multi-Platform Import Modal
    const modal = renderImportModal();
    if (modal) root.append(modal);
  }

  async function loadData(force = false) {
    if (state.data && !force) return render();
    if (state.loading) return;
    state.loading = true;
    state.error = "";
    render();
    try {
      let loaded = null;
      try {
        const liveRes = await fetch("/api/integrations/angle-radar", { credentials: "same-origin" });
        if (liveRes.ok) {
          const livePayload = await liveRes.json();
          if (livePayload?.source === "d1_live" && livePayload?.data) {
            loaded = livePayload.data;
            state.dataSource = "d1_live";
          }
        }
      } catch {
        // Fall back to static winning-angles.json when local preview has no D1 endpoint.
      }
      if (!loaded) {
        const res = await fetch("/winning-angles.json", { credentials: "same-origin" });
        if (!res.ok) throw new Error(`Không tải được winning-angles.json (HTTP ${res.status}).`);
        loaded = await res.json();
        state.dataSource = "static_snapshot";
      }
      state.data = loaded;
    } catch (err) {
      state.error = err?.message || "Lỗi tải dữ liệu Winning Angle Radar VN.";
    } finally {
      state.loading = false;
      render();
    }
  }

  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.importModalOpen) {
      closeImportModal();
    }
  });
  window.addEventListener("studio:view-changed", (event) => {
    if (event.detail?.view === "angles") loadData();
  });
  window.addEventListener("workflow:snapshot", (event) => {
    state.projectId = event.detail?.projectId || "";
    state.snapshot = event.detail?.snapshot || null;
    if (state.data) render();
  });
  window.addEventListener("workflow:evg-handoffs", (event) => {
    if (event.detail?.projectId !== state.projectId) return;
    state.evgHandoffs = asArray(event.detail?.handoffs);
    if (state.data) render();
  });

  if (new URLSearchParams(location.search).get("view") === "angles") {
    loadData();
  }
})();
