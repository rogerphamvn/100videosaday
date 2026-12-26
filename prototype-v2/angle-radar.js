(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const asArray = (v) => (Array.isArray(v) ? v : []);
  const clean = (v, fb = "") => (typeof v === "string" && v.trim() ? v.trim() : fb);
  const root = $("[data-angle-radar-root]");
  if (!root) return;

  const PLATFORM_ORDER = ["tiktok_vn", "douyin", "instagram_reels", "facebook_reels"];
  const MONID_PLATFORM_ORDER = ["tiktok_vn", "douyin", "instagram_reels", "facebook_reels", "youtube_shorts", "threads"];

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
    },
    youtube_shorts: {
      id: "youtube_shorts",
      label: "YouTube Shorts",
      shortLabel: "YouTube",
      badgeClass: "is-yt",
      sourceHint: "Monid.ai / Deep Research · YouTube"
    },
    threads: {
      id: "threads",
      label: "Threads",
      shortLabel: "Threads",
      badgeClass: "is-threads",
      sourceHint: "Monid.ai · Threads Trending & Topic Posts"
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
    gallerySort: "newest_crawled", // newest_crawled | win_fit | engagement | newest_published
    galleryLimit: 16,
    playingClipId: "",
    projectId: "",
    snapshot: null,
    evgHandoffs: [],
    importModalOpen: false,
    importPlatform: "douyin",
    importText: "",
    importFileName: "",
    importBusy: false,
    importStatus: "",
    importStatusTone: "", // ok | err | ""
    cloneLoading: false,
    cloneError: "",
    cloneRecommendations: null,
    cloneBlueprints: [],
    selectedCloneKey: "", // `${platform}:${ad_id}`
    selectedCloneAd: null,
    cloneActionBusy: false,
    cloneActionMessage: "",
    cloneActionTone: "",
    productViralLoading: false,
    productViralBusy: false,
    productViralMode: "mcp_neo_high", // mcp_neo_high | cloud_opus
    productViralPlatform: "all", // all | tiktok_vn | douyin | instagram_reels | facebook_reels | youtube_shorts | threads
    productViralData: null,
    productViralStatus: "",
    productViralTone: "",
    productViralEnKw: "",
    productViralZhKw: "",
    proposalGoalFilter: "all", // all | performance | ctr | branding
    approvedProposalKeys: (() => {
      try {
        const raw = localStorage.getItem("chl_approved_proposal_angles_v1");
        const parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
      } catch {
        return {};
      }
    })(),
    monidKeyInput: "",
    monidKeyPanelOpen: false,
    monidSavingKey: false,
    monidChecking: false,
    monidVerified: null,
    monidIdentity: null,
    monidSelectedPlatforms: ["tiktok_vn", "douyin", "instagram_reels", "facebook_reels", "youtube_shorts", "threads"],
    monidMaxAgeDays: 90,
    monidThresholdPreset: "high", // high | mega | broad
    monidCrawling: false,
    monidLastSummary: null,
    // Plug-and-Play 8 Radar UGC Templates Studio ($0 Blueprint Dry-Run)
    ugcCatalog: null,
    ugcLoading: false,
    ugcError: "",
    ugcFilter: "all", // all | conversion | hook_ctr | compare_proof | routine_gap
    ugcSelectedId: "UGC-T01",
    ugcForm: {
      product_name: "",
      category_key: "body_care",
      core_benefit: "",
      key_spec_fact: "",
      s0_ref_anchor: "",
      contact_face_mode: "single_sided_down",
      proof_test_prop: "",
      competitor_contrast: "",
      honest_limitation: "",
      forbidden_claims: "trị bệnh, chữa khỏi, diệt khuẩn 99%",
      outfit_swap: "",
      bg_accent_10pct: ""
    },
    ugcCompiling: false,
    ugcCompiled: null,
    ugcCompiledMarkdown: "",
    ugcOutputTab: "storyboard", // storyboard | prompts | gates
    ugcStatusMsg: "",
    // Curated US & VN Follow Channels Library (41+ verified channels + user-added)
    followChannelsData: null,
    followChannelsLoading: false,
    followChannelsError: "",
    followChannelsStorage: "",
    followMarketFilter: "all", // all | VN | US | GLOBAL
    followCategoryFilter: "all", // all | drama_storytelling | tvc_creative_ads | pro_product_intro | comedy_viral_skits
    followOwnerSeedOnly: false,
    followTierSOnly: false,
    followSearch: "",
    followSort: "priority", // priority | plays | name
    followAddFormOpen: false,
    followSaving: false,
    followStatusMsg: "",
    followStatusTone: "",
    followLocalOverrides: (() => {
      try {
        const raw = localStorage.getItem("chl_follow_channel_overrides_v1");
        const parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
      } catch {
        return {};
      }
    })(),
    followLocalAdded: (() => {
      try {
        const raw = localStorage.getItem("chl_follow_channels_local_v1");
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    })(),
    followForm: {
      name: "",
      handle: "",
      url: "",
      market: "VN",
      platform: "facebook",
      category: "comedy_viral_skits",
      tier: "A",
      hook_signature: "",
      retention_secret: "",
      what_to_study: "",
      sample_urls: "",
      notes: ""
    }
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
    return typeof url === "string" && (
      /^\/angle-media\/[A-Za-z0-9_-]{4,80}\.(?:jpg|jpeg|webp|png|avif)$/u.test(url)
      || /^\/api\/angle-radar\/product-viral\/media\/[A-Za-z0-9._:%-]+\?kind=thumb$/u.test(url)
    );
  }

  function isSafeVideoProxy(url) {
    return typeof url === "string" && /^\/api\/angle-radar\/product-viral\/media\/[A-Za-z0-9._:%-]+\?kind=video$/u.test(url);
  }

  function formatVnDate(tsOrStr, includeTime = false) {
    if (tsOrStr === null || tsOrStr === undefined || tsOrStr === "") return "";
    let d = null;
    if (typeof tsOrStr === "number" && Number.isFinite(tsOrStr) && tsOrStr > 0) {
      d = new Date(tsOrStr > 1_000_000_000_000 ? tsOrStr : tsOrStr * 1000);
    } else if (typeof tsOrStr === "string") {
      const s = tsOrStr.trim();
      if (/^\d{10,13}$/u.test(s)) {
        const n = Number(s);
        d = new Date(n > 1_000_000_000_000 ? n : n * 1000);
      } else {
        const ms = Date.parse(s.includes(" ") && !s.includes("T") ? s.replace(" ", "T") : s);
        if (Number.isFinite(ms)) d = new Date(ms);
        else return s.slice(0, 16);
      }
    }
    if (!d || Number.isNaN(d.getTime())) return "";
    const pad = (n) => String(n).padStart(2, "0");
    const dateStr = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
    if (!includeTime) return dateStr;
    return `${dateStr} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function parseDateEpochSeconds(raw) {
    if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
      return raw > 1_000_000_000_000 ? Math.floor(raw / 1000) : Math.floor(raw);
    }
    if (typeof raw === "string" && raw.trim()) {
      const s = raw.trim();
      if (/^\d{10,13}$/u.test(s)) {
        const n = Number(s);
        return n > 1_000_000_000_000 ? Math.floor(n / 1000) : Math.floor(n);
      }
      const ms = Date.parse(s.includes(" ") && !s.includes("T") ? s.replace(" ", "T") : s);
      if (Number.isFinite(ms)) return Math.floor(ms / 1000);
    }
    return 0;
  }

  function normalizeClipUrlKey(url) {
    const raw = clean(url);
    if (!raw) return "";
    const ytMatch = raw.match(/(?:youtube\.com\/watch\?(?:[^#]*&)?v=|youtu\.be\/)([A-Za-z0-9_-]{6,20})/iu);
    if (ytMatch) return `youtube.com/watch?v=${ytMatch[1].toLowerCase()}`;
    return raw.toLowerCase().replace(/^https?:\/\/(?:www\.|m\.)?/u, "").replace(/[?#].*$/u, "").replace(/\/+$/u, "");
  }

  function isGenericPortalUrlKey(urlKey) {
    if (!urlKey) return true;
    if (/^youtube\.com\/watch\?v=[a-z0-9_-]+$/iu.test(urlKey)) return false;
    return (
      /^ads\.tiktok\.com\/business\/creativecenter/u.test(urlKey) ||
      /\/(?:search|explore|ads\/library|discover)(?:\/|$)/u.test(urlKey) ||
      !/\/(?:video|reel|reels|p|shorts|status|post|share\/video|videos)\//u.test(urlKey)
    );
  }

  function isSafeExternalUrl(url) {
    return typeof url === "string" && url.startsWith("https://");
  }

  function getPlatformMeta(pid) {
    return PLATFORMS[pid] || PLATFORMS.tiktok_vn;
  }

  function adPlatform(ad) {
    const raw = clean(ad?.platform).toLowerCase();
    return MONID_PLATFORM_ORDER.includes(raw) ? raw : "tiktok_vn";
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
    const liveClips = asArray(state.productViralData?.clips).filter((c) => c && (c.evidenceStatus === "verified_live_crawl" || Number(c.likes || 0) > 0 || Number(c.views || 0) > 0));
    if (pid === "all") {
      const baseAll = PLATFORM_ORDER.reduce((sum, p) => sum + getPlatformCount(data, p), 0);
      const ytCount = getPlatformCount(data, "youtube_shorts");
      return baseAll + ytCount;
    }
    const pBlock = data.platforms?.[pid];
    if (pBlock) {
      const cnt = Number(pBlock.raw_ads ?? pBlock.raw_count ?? (Array.isArray(pBlock.ads) ? pBlock.ads.length : 0));
      if (cnt > 0) return cnt;
    }
    if (pid === "tiktok_vn") {
      const rootCount = Number(data.kpis?.raw_ads ?? data.meta?.raw_ads ?? 0);
      if (rootCount > 0) return rootCount;
    }
    const matchingAds = asArray(data.top_ads).filter((ad) => adPlatform(ad) === pid);
    if (matchingAds.length > 0) return matchingAds.length;
    return liveClips.filter((c) => (c.platform || "tiktok_vn") === pid).length;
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

      const seenEx = new Set();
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
          const exPlat = ex.platform || slice.platformId;
          const exKey = `${exPlat}:${clean(String(ex.id || "")).toLowerCase() || clean(ex.title).toLowerCase().slice(0, 60)}`;
          const titleKey = `${exPlat}:t:${clean(ex.title).toLowerCase().slice(0, 60)}`;
          if (seenEx.has(exKey) || (ex.title && seenEx.has(titleKey))) return;
          seenEx.add(exKey);
          if (ex.title) seenEx.add(titleKey);
          examples.push({ ...ex, platform: exPlat });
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

    // Fallback: platform ads exist in top_ads or live verified clips without data.platforms[platformId]
    const rawAds = asArray(data.top_ads).filter((ad) => adPlatform(ad) === platformId);
    const livePlatformAds = rawAds.length
      ? rawAds
      : asArray(state.productViralData?.clips)
          .filter((c) => (c.platform || "tiktok_vn") === platformId && (c.evidenceStatus === "verified_live_crawl" || Number(c.likes || 0) > 0 || Number(c.views || 0) > 0))
          .map((c) => ({
            id: c.id,
            platform: c.platform || platformId,
            title: c.title,
            brand: c.creatorHandle || "",
            industry: "Beauty & Personal Care",
            like: Number(c.likes || 0),
            views: Number(c.views || 0),
            duration: Number(c.durationS || 15),
            ad_url: c.sourceUrl || "",
            cover: c.thumbProxyUrl || c.thumbUrl || "",
            pos: c.angleId ? [c.angleId] : ["A9"]
          }));
    const derived = computeBatchMetrics(livePlatformAds, platformId, data.angles);
    if (!derived) return { empty: true, platformId, count: 0 };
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

  function mergeMonidClipsIntoAngleView(view, monidClips) {
    if (!view || view.empty) return view;
    const verifiedClips = asArray(monidClips).filter((c) => (
      c && (c.evidenceStatus === "verified_live_crawl" || Number(c.likes || 0) > 0 || Number(c.views || 0) > 0)
    ));
    if (!verifiedClips.length) {
      return {
        ...view,
        monidVerifiedCount: 0,
        latestMonidCrawlAt: 0,
        angles: asArray(view.angles).map((a) => ({ ...a, monid_count: 0, monid_examples: [] }))
      };
    }

    const latestMonidCrawlAt = verifiedClips.reduce(
      (mx, c) => Math.max(mx, Number(c.crawledAt || c.updatedAt || c.createdAt || 0)),
      0
    );

    const monidByAngle = new Map();
    verifiedClips.forEach((clip) => {
      const pid = clip.platform || "tiktok_vn";
      if (state.platform !== "all" && pid !== state.platform) return;
      const codes = new Set();
      if (clip.angleId && ANGLE_CATALOG.some((a) => a.id === clip.angleId)) {
        codes.add(clip.angleId);
      }
      classifyMultilingualText(`${clip.title || ""} ${clip.hookPattern || ""}`).forEach((code) => codes.add(code));
      if (!codes.size) codes.add("A9");

      const coverUrl = isSafeThumb(clip.thumbProxyUrl) ? clip.thumbProxyUrl : (isSafeThumb(clip.thumbUrl) ? clip.thumbUrl : "");
      const crawledAt = Number(clip.crawledAt || clip.updatedAt || clip.createdAt || 0);
      const publishedAt = Number(clip.publishedAt || 0);
      const exObj = {
        id: clip.id,
        platform: pid,
        title: clip.title || "Clip mới cào Monid.ai",
        industry: "Mới cào Monid.ai",
        like: Number(clip.likes || 0),
        views: Number(clip.views || 0),
        ctr: 0,
        duration: Number(clip.durationS || 15),
        win: Math.min(0.99, Math.max(0.55, Number(clip.fitScore || 80) / 100)),
        cover: coverUrl,
        ad_url: clip.sourceUrl || "",
        isFreshCrawl: true,
        crawledAt,
        crawledLabel: formatVnDate(crawledAt, true) || "Mới cào",
        publishedLabel: publishedAt > 0 ? formatVnDate(publishedAt, false) : "",
        ageDays: clip.ageDays != null ? Number(clip.ageDays) : null,
        engagementRate: Number(clip.engagementRate || 0)
      };

      codes.forEach((code) => {
        if (!monidByAngle.has(code)) monidByAngle.set(code, []);
        monidByAngle.get(code).push(exObj);
      });
    });

    const activeMonidCount = verifiedClips.filter((c) => state.platform === "all" || (c.platform || "tiktok_vn") === state.platform).length;
    const mergedAngles = asArray(view.angles).map((ang) => {
      const mList = (monidByAngle.get(ang.id) || []).slice().sort((a, b) => (b.crawledAt - a.crawledAt) || (b.like - a.like));
      if (!mList.length) {
        return { ...ang, monid_count: 0, monid_examples: [] };
      }
      const seenUrl = new Set(mList.map((m) => normalizeClipUrlKey(m.ad_url)).filter(Boolean));
      const existing = asArray(ang.examples).filter((ex) => {
        const k = normalizeClipUrlKey(ex.ad_url);
        return !k || !seenUrl.has(k);
      });
      const combinedExamples = [...mList.slice(0, 4), ...existing].slice(0, 8);
      const baseCount = Number(ang.count || 0);
      const nextCount = baseCount + mList.length;
      const monidAvgWin = Math.round((mList.reduce((s, x) => s + (x.win || 0.75) * 100, 0)) / mList.length);
      const nextWin = baseCount > 0
        ? Math.round((Number(ang.win_index || 0) * baseCount + monidAvgWin * mList.length) / nextCount)
        : monidAvgWin;
      return {
        ...ang,
        count: nextCount,
        beauty_count: Number(ang.beauty_count || 0) + mList.length,
        monid_count: mList.length,
        monid_win_index: monidAvgWin,
        monid_examples: mList,
        win_index: nextWin,
        examples: combinedExamples
      };
    });

    const activePlatSet = new Set(asArray(view.activePlatforms));
    verifiedClips.forEach((c) => { if (c.platform) activePlatSet.add(c.platform); });

    return {
      ...view,
      rawAds: Number(view.rawAds || 0) + activeMonidCount,
      labeled: Number(view.labeled || 0) + activeMonidCount,
      beautyAds: Number(view.beautyAds || 0) + activeMonidCount,
      monidVerifiedCount: activeMonidCount,
      latestMonidCrawlAt,
      activePlatforms: [...activePlatSet],
      angles: mergedAngles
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

    ["all", ...PLATFORM_ORDER, "youtube_shorts"].forEach((pid) => {
      const meta = getPlatformMeta(pid);
      const count = getPlatformCount(state.data, pid);
      const btn = el("button", `ar-platform-tab${state.platform === pid ? " is-active" : ""}`);
      btn.type = "button";
      btn.dataset.arPlatform = pid;
      btn.setAttribute("aria-pressed", String(state.platform === pid));

      const labelSpan = el("span", "ar-platform-tab-label", pid === "all" ? "Tất cả (5 nền tảng)" : meta.label);
      const countBadge = el(
        "span",
        `ar-platform-count${count === 0 ? " is-zero" : ""}`,
        `${formatNumber(count)} ad`
      );
      btn.append(labelSpan, countBadge);
      btn.addEventListener("click", () => {
        state.platform = pid;
        state.productViralPlatform = pid;
        state.galleryPlatform = "all";
        state.galleryIndustry = "all";
        state.galleryAngle = "all";
        state.galleryLimit = 16;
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

  function buildAgentClonePrompt(ad, projectName, sku) {
    const pid = adPlatform(ad);
    const pMeta = getPlatformMeta(pid);
    return [
      `[AGENT TEAM CLONE REQUEST · Creative Director (Neo High) + @kongming + video-reverse-engineer]`,
      `Dự án: ${projectName || "Dự án hiện tại"} (${sku || "SKU"}) · projectId=${state.projectId || "<projectId>"}`,
      `Winning Ad nguồn: [${pMeta.label}] ID=${ad.ad_id || ad.id} · Angle=${asArray(ad.angles || ad.pos).join(",") || "A9"}`,
      `Tiêu đề gốc: "${ad.title || ""}"`,
      `URL gốc: ${ad.ad_url || ""}`,
      `Yêu cầu bắt buộc:`,
      `1. Đọc skill video-reverse-engineer (7 phase) + ad-hook-meat-cta-engine + product-fidelity-lock (Pass A-E) và toàn bộ ảnh S0 của dự án.`,
      `2. Creative Director bóc tách từng frame & từng scene (Shot #1..#N: timestamp, shot_type, camera_move, lighting, color_grade, original_frame_action -> cloned_product_action khóa 100% S0, on_screen_text_vi, spoken_vi, keyframe_prompt, video_prompt, reference_slots sạch).`,
      `3. @kongming red-team từng cảnh: cấm bịa claim không có ảnh S0, khóa tỷ lệ sản phẩm thật.`,
      `4. Đẩy lên Web App bằng MCP chl_push_clone_blueprint rồi gọi chl_deploy_clone_concept để xuất Final Concept đạt AHMC Gate.`
    ].join("\n");
  }

  async function loadCloneData(force = false, opts = {}) {
    const projectId = state.projectId || new URLSearchParams(location.search).get("projectId") || "";
    if (!projectId) return;
    if (state.cloneLoading && !force) return;
    state.cloneLoading = true;
    state.cloneError = "";
    if (force && !opts.silent) {
      state.cloneActionMessage = "⏳ Đang quét lại 4 nền tảng & chấm Fit Score theo chuẩn Tương tác Cao / Mega Viral…";
      state.cloneActionTone = "";
      if (state.data) render();
    }
    try {
      const bust = force ? `&t=${Date.now()}` : "";
      const res = await fetch(`/api/integrations/mcp/clone-blueprints?projectId=${encodeURIComponent(projectId)}${bust}`, {
        credentials: "same-origin",
        cache: "no-store"
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = await res.json();
      if (payload?.ok) {
        state.cloneRecommendations = payload.recommendations || null;
        state.cloneBlueprints = asArray(payload.blueprints);
        const stillExists = state.selectedCloneKey && (
          state.cloneBlueprints.some((b) => `${b.sourcePlatform}:${b.sourceAdId}` === state.selectedCloneKey)
          || asArray(state.cloneRecommendations?.recommendedAds).some((r) => `${r.platform}:${r.ad_id}` === state.selectedCloneKey)
        );
        if (!stillExists) {
          const firstBp = state.cloneBlueprints[0];
          const firstRec = asArray(state.cloneRecommendations?.recommendedAds)[0];
          if (firstBp) {
            state.selectedCloneKey = `${firstBp.sourcePlatform}:${firstBp.sourceAdId}`;
            state.selectedCloneAd = null;
          } else if (firstRec) {
            state.selectedCloneKey = `${firstRec.platform}:${firstRec.ad_id}`;
            state.selectedCloneAd = firstRec;
          }
        }
        if (force && !opts.silent) {
          const ef = state.cloneRecommendations?.engagementFilter || {};
          const nowStr = new Date().toLocaleTimeString("vi-VN");
          const recCount = asArray(state.cloneRecommendations?.recommendedAds).length;
          state.cloneActionMessage = `✅ Đã chấm lại Fit Score lúc ${nowStr} — chọn ${recCount} ad Tương tác Cao / Mega Viral (đã tự động lọc bỏ ${ef.rejectedLowEngagement || 0} bài tương tác thấp / ẩn like).`;
          state.cloneActionTone = "ok";
        }
      }
    } catch (err) {
      state.cloneError = err?.message || "Chưa tải được dữ liệu đề xuất Clone.";
      if (force && !opts.silent) {
        state.cloneActionMessage = `⛔ Chấm lại Fit Score thất bại: ${state.cloneError}`;
        state.cloneActionTone = "err";
      }
    } finally {
      state.cloneLoading = false;
      if (state.data) render();
    }
  }

  async function deployCloneBlueprint(bpId) {
    if (!bpId || state.cloneActionBusy) return;
    state.cloneActionBusy = true;
    state.cloneActionMessage = "⏳ Đang kiểm AHMC Skill Gate (Pass E++ & Product Truth S0) & Deploy vào Concept Studio…";
    state.cloneActionTone = "";
    render();
    try {
      const res = await fetch(`/api/integrations/mcp/clone-blueprints/${encodeURIComponent(bpId)}/deploy`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: "{}"
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.ok) {
        const gateErrs = asArray(out?.gate?.errors).slice(0, 3).join(" | ");
        throw new Error(gateErrs ? `${out.message || out.error}: ${gateErrs}` : (out.message || out.error || `HTTP ${res.status}`));
      }
      state.cloneActionMessage = `✅ Đã Deploy 100% Clone Blueprint thành Final Concept ${out.deployedConceptId} (AHMC Gate PASS · Pack ${out.packId}).`;
      state.cloneActionTone = "ok";
      await loadCloneData(true, { silent: true });
      // Refresh active workflow snapshot so 10-Concept Studio & Social Plan show the new concept immediately
      if (state.projectId) {
        try {
          const snapRes = await fetch(`/api/workflow?projectId=${encodeURIComponent(state.projectId)}`, { credentials: "same-origin" });
          if (snapRes.ok) {
            const snapPayload = await snapRes.json();
            if (snapPayload?.snapshot) {
              state.snapshot = snapPayload.snapshot;
              window.dispatchEvent(new CustomEvent("workflow:snapshot", { detail: { projectId: state.projectId, snapshot: snapPayload.snapshot } }));
            }
          }
        } catch { /* ignore */ }
      }
    } catch (err) {
      state.cloneActionMessage = `⛔ Deploy thất bại: ${err?.message || "Lỗi không xác định"}`;
      state.cloneActionTone = "err";
    } finally {
      state.cloneActionBusy = false;
      render();
    }
  }

  async function dispatchCloneToAgentTeam(ad) {
    const projName = state.cloneRecommendations?.project?.name || state.snapshot?.project?.name || "Sản phẩm";
    const sku = state.cloneRecommendations?.project?.sku || state.snapshot?.project?.product || "SKU";
    const promptText = buildAgentClonePrompt(ad, projName, sku);
    try { await navigator.clipboard?.writeText(promptText); } catch { /* ignore */ }
    if (!state.projectId) {
      state.cloneActionMessage = "📋 Đã copy brief bóc tách frame-by-frame cho Agent Team (CD + Kongming + video-reverse-engineer).";
      state.cloneActionTone = "ok";
      render();
      return;
    }
    state.cloneActionBusy = true;
    state.cloneActionMessage = "🤖 Đang gửi job bóc tách từng frame sang Agent Team (Antigravity MCP)…";
    state.cloneActionTone = "";
    render();
    try {
      const res = await fetch("/api/integrations/agent-bridge/jobs", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: state.projectId,
          agentId: "antigravity",
          taskType: "clone_blueprint_reverse_engineer",
          title: `Clone 100% [${adPlatform(ad)}] ${clean(ad.title).slice(0, 68)}`,
          payload: {
            sourceAd: {
              id: ad.ad_id || ad.id,
              platform: adPlatform(ad),
              angle_id: ad.primary_angle_id || asArray(ad.pos)[0] || "A9",
              title: ad.title,
              url: ad.ad_url
            },
            prompt: promptText
          }
        })
      });
      if (res.ok) {
        const out = await res.json().catch(() => ({}));
        state.cloneActionMessage = `✅ Đã tạo Agent Team Job (${out.job?.id || "queued"}) + copy brief CD/Kongming. Dán vào Antigravity để bóc tách từng frame và tự đẩy lên đây!`;
        state.cloneActionTone = "ok";
      } else {
        state.cloneActionMessage = "📋 Đã copy brief bóc tách frame-by-frame cho Agent Team (dán trực tiếp vào Antigravity MCP).";
        state.cloneActionTone = "ok";
      }
    } catch {
      state.cloneActionMessage = "📋 Đã copy brief bóc tách frame-by-frame cho Agent Team (dán trực tiếp vào Antigravity MCP).";
      state.cloneActionTone = "ok";
    } finally {
      state.cloneActionBusy = false;
      render();
    }
  }

  async function loadProductViralClips(force = false) {
    if (!state.projectId) {
      state.productViralData = null;
      return;
    }
    if (state.productViralLoading && !force) return;
    state.productViralLoading = true;
    try {
      const res = await fetch(`/api/angle-radar/product-viral?projectId=${encodeURIComponent(state.projectId)}`, {
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      });
      if (res.ok) {
        state.productViralData = await res.json();
      }
    } catch {
      // Keep previous data silently on transient network issues
    } finally {
      state.productViralLoading = false;
      if (state.data) render();
    }
  }

  async function triggerProductViralResearch() {
    if (!state.projectId || state.productViralBusy) return;
    state.productViralBusy = true;
    state.productViralStatus = state.productViralMode === "mcp_neo_high"
      ? "🧠 Đang giao Creative Director Neo High + Research Agent (MCP) quét clip viral thật về sản phẩm trên đủ 4 nền tảng..."
      : "☁️ Đang kích hoạt Cloud Director Claude Opus 5.5 → Cloud Research Sub-Agent quét clip viral 4 nền tảng...";
    state.productViralTone = "";
    render();
    try {
      const res = await fetch("/api/angle-radar/product-viral/research", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          action: "run_research",
          projectId: state.projectId,
          orchestrationMode: state.productViralMode,
          englishName: state.productViralEnKw || undefined,
          chineseKeyword: state.productViralZhKw || undefined
        })
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || payload.error || `HTTP ${res.status}`);
      await loadProductViralClips(true);
      if (payload.ingestedCount > 0) {
        state.productViralStatus = `✅ Đã quét & nạp ${payload.ingestedCount} clip sản phẩm (${payload.verifiedViralIngested || 0} đạt Viral Gate) · Chế độ: ${payload.orchestration?.shortLabel || state.productViralMode}`;
        state.productViralTone = "ok";
      } else if (payload.queuedJobId) {
        const cloudHint = payload.cloudSearch && !payload.cloudSearch.executed
          ? ` (Cloud Web Search chưa bật: ${payload.cloudSearch.reason} → đã tự đẩy job chờ sang hàng đợi)`
          : "";
        state.productViralStatus = `📡 Đã tạo lệnh Deep Research 4 nền tảng (#${payload.queuedJobId}) cho ${payload.orchestration?.creativeDirector?.name || "Agent Team"}${cloudHint}. Kết quả thật khi quét xong sẽ tự đổ thẳng vào bảng bên dưới.`;
        state.productViralTone = "ok";
      } else {
        state.productViralStatus = "ℹ️ Đã tạo bộ query 4 nền tảng. Chưa có clip mới đạt điều kiện xác minh URL thật.";
        state.productViralTone = "";
      }
    } catch (err) {
      state.productViralStatus = `❌ Lỗi Deep Research clip sản phẩm: ${err.message}`;
      state.productViralTone = "err";
    } finally {
      state.productViralBusy = false;
      render();
    }
  }

  async function checkMonidStatus() {
    if (state.monidChecking) return;
    state.monidChecking = true;
    render();
    try {
      const res = await fetch("/api/angle-radar/product-viral/research", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ action: "monid_status" })
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || payload.error || `HTTP ${res.status}`);
      state.monidVerified = Boolean(payload.verified);
      state.monidIdentity = payload.identity || null;
      if (payload.verified) {
        const email = payload.identity?.email || payload.identity?.user?.email || payload.identity?.workspace?.name || "Workspace đã xác thực";
        state.productViralStatus = `✅ Monid.ai API Key hoạt động bình thường (${email}) · Sẵn sàng cào số thật 6 nền tảng!`;
        state.productViralTone = "ok";
      } else if (!payload.configured) {
        state.productViralStatus = "🔑 Chưa lưu Monid.ai API Key. Hãy dán key monid_live_... vào ô bên dưới để mã hóa lưu vào Vault.";
        state.productViralTone = "";
      } else {
        state.productViralStatus = `⚠️ Monid.ai từ chối API Key (${payload.error || "invalid_key"}). Vui lòng kiểm tra lại key tại app.monid.ai/api-keys.`;
        state.productViralTone = "err";
      }
    } catch (err) {
      state.monidVerified = false;
      state.productViralStatus = `❌ Không kiểm tra được Monid.ai: ${err.message}`;
      state.productViralTone = "err";
    } finally {
      state.monidChecking = false;
      render();
    }
  }

  async function saveMonidApiKey() {
    const rawKey = clean(state.monidKeyInput);
    if (rawKey.length < 16) {
      state.productViralStatus = "⚠️ Monid API Key phải dài tối thiểu 16 ký tự (VD: monid_live_...).";
      state.productViralTone = "err";
      render();
      return;
    }
    if (state.monidSavingKey) return;
    state.monidSavingKey = true;
    state.productViralStatus = "🔐 Đang mã hóa AES-GCM & lưu Monid.ai API Key vào D1 Vault...";
    state.productViralTone = "";
    render();
    try {
      const res = await fetch("/api/provider-credentials", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ provider: "monid", apiKey: rawKey })
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || payload.error || `HTTP ${res.status}`);
      state.monidKeyInput = "";
      state.monidKeyPanelOpen = false;
      await loadProductViralClips(true);
      await checkMonidStatus();
    } catch (err) {
      state.productViralStatus = `❌ Không lưu được Monid API Key: ${err.message}`;
      state.productViralTone = "err";
    } finally {
      state.monidSavingKey = false;
      render();
    }
  }

  async function triggerMonidLiveCrawl() {
    if (!state.projectId || state.monidCrawling || state.productViralBusy) return;
    const selectedPlats = asArray(state.monidSelectedPlatforms).filter((p) => MONID_PLATFORM_ORDER.includes(p));
    if (!selectedPlats.length) {
      state.productViralStatus = "⚠️ Hãy bật ít nhất 1 nền tảng để Monid.ai cào số liệu thật.";
      state.productViralTone = "err";
      render();
      return;
    }
    const presetMap = {
      high: { minViews: 50000, minLikes: 2000, label: "View ≥ 50K · Like ≥ 2K" },
      mega: { minViews: 200000, minLikes: 10000, label: "View ≥ 200K · Like ≥ 10K" },
      broad: { minViews: 20000, minLikes: 1000, label: "View ≥ 20K · Like ≥ 1K" }
    };
    const thresh = presetMap[state.monidThresholdPreset] || presetMap.high;

    state.monidCrawling = true;
    state.productViralStatus = `⚡ Đang cào số tương tác thật qua Monid.ai trên ${selectedPlats.length} nền tảng (lọc ≤ ${state.monidMaxAgeDays} ngày · ${thresh.label})...`;
    state.productViralTone = "";
    render();
    try {
      const res = await fetch("/api/angle-radar/product-viral/research", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          action: "monid_crawl",
          projectId: state.projectId,
          orchestrationMode: state.productViralMode,
          platforms: selectedPlats,
          maxAgeDays: state.monidMaxAgeDays,
          minViews: thresh.minViews,
          minLikes: thresh.minLikes,
          maxBudgetUsd: 0.25,
          englishName: state.productViralEnKw || undefined,
          chineseKeyword: state.productViralZhKw || undefined
        })
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || payload.error || `HTTP ${res.status}`);
      state.monidLastSummary = {
        totalScanned: Number(payload.totalScanned || 0),
        totalPassed: Number(payload.totalPassed || 0),
        totalRejectedOutdated: Number(payload.totalRejectedOutdated || 0),
        totalRejectedLowEngagement: Number(payload.totalRejectedLowEngagement || 0),
        totalCostUsd: Number(payload.totalCostUsd || 0),
        maxAgeDays: Number(payload.filters?.maxAgeDays || state.monidMaxAgeDays),
        byPlatform: payload.byPlatform || {}
      };
      await loadProductViralClips(true);
      const costStr = `$${Number(payload.totalCostUsd || 0).toFixed(4)}`;
      if (payload.totalPassed > 0) {
        state.productViralStatus = `✅ Monid.ai quét ${payload.totalScanned} clip thật → đạt ${payload.totalPassed} clip mới & viral cao (đã loại ${payload.totalRejectedOutdated} clip cũ > ${state.monidMaxAgeDays} ngày & ${payload.totalRejectedLowEngagement} clip tương tác thấp) · Chi phí ${costStr}`;
        state.productViralTone = "ok";
      } else {
        state.productViralStatus = `ℹ️ Monid.ai quét ${payload.totalScanned} clip (${costStr}) nhưng 0 clip vượt ngưỡng (${payload.totalRejectedOutdated} clip quá cũ, ${payload.totalRejectedLowEngagement} tương tác thấp). Thử thêm từ khóa EN/ZH hoặc hạ ngưỡng xuống Mở rộng.`;
        state.productViralTone = "";
      }
    } catch (err) {
      state.productViralStatus = `❌ Lỗi cào Monid.ai: ${err.message}`;
      state.productViralTone = "err";
    } finally {
      state.monidCrawling = false;
      render();
    }
  }

  function openStandaloneCloneStudio(intent = {}) {
    window.dispatchEvent(new CustomEvent("studio:open-clone-studio", {
      detail: { projectId: state.projectId, ...intent }
    }));
    const hostEl = document.querySelector("[data-wc-autopilot]");
    if (!hostEl || hostEl.dataset.studioView !== "clone") {
      const cloneBtn = document.querySelector('[data-studio-view-btn="clone"], [data-sv-nav="clone"], [data-view-tab="clone"]');
      if (cloneBtn) {
        cloneBtn.click();
      } else {
        const u = new URL(window.location.href);
        u.searchParams.set("view", "clone");
        window.location.href = u.toString();
      }
    }
  }

  function computeMuse15sSegments(durationSec) {
    const raw = Number(durationSec || 15);
    if (!Number.isFinite(raw) || raw <= 0) return 1;
    const cleanDur = Math.abs(raw - 60) < 1 ? 60 : Math.ceil(raw);
    return Math.max(1, Math.ceil(cleanDur / 15));
  }

  function classifyProposalGoal(clip) {
    const explicit = clean(clip?.raw?.proposalGoal || clip?.proposalGoal).toLowerCase();
    if (explicit === "performance" || explicit === "ctr" || explicit === "branding") return explicit;
    const aid = clean(clip?.angleId).toUpperCase();
    if (aid === "A2" || aid === "A16") return "branding";
    if (aid === "A10" || aid === "A4" || aid === "A15") return "ctr";
    return "performance";
  }

  function markProposalApproved(clip) {
    if (!clip) return;
    const keys = [clip.id, clip.sourceUrl].filter(Boolean);
    const next = { ...(state.approvedProposalKeys || {}) };
    keys.forEach((k) => { next[k] = Date.now(); });
    state.approvedProposalKeys = next;
    try {
      localStorage.setItem("chl_approved_proposal_angles_v1", JSON.stringify(next));
    } catch {}
  }

  function isProposalApproved(clip) {
    if (!clip) return false;
    const map = state.approvedProposalKeys || {};
    return Boolean((clip.id && map[clip.id]) || (clip.sourceUrl && map[clip.sourceUrl]));
  }

  async function launchCloneFromProductViralClip(clip, opts = {}) {
    if (!state.projectId || !clip?.sourceUrl || state.productViralBusy) return;
    if (opts.approvedSourceReview) {
      markProposalApproved(clip);
    }
    state.productViralBusy = true;
    state.productViralStatus = `🎬 Đang đưa clip "${clip.title.slice(0, 60)}" vào Studio Clone 1-1 để bóc khung gốc thật...`;
    state.productViralTone = "";
    render();
    try {
      const res = await fetch("/api/video-clone", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          projectId: state.projectId,
          sourceUrl: clip.sourceUrl,
          sourcePlatform: clip.platform,
          sourceTitle: clip.title,
          sourceAdId: clip.id,
          sourceDurationS: clip.durationS || 20,
          sourceThumbUrl: clip.thumbProxyUrl || clip.thumbUrl || "",
          sourceLikes: clip.likes || 0,
          sourceEngagementTier: clip.viralTier || "high_viral",
          videoModelId: "muse-video-2-ext",
          segmentSeconds: Number(opts.recommendedSegmentSec || 15),
          approvedSourceReview: Boolean(opts.approvedSourceReview),
          proposalGoal: opts.proposalGoal || classifyProposalGoal(clip),
          voicePreset: "Thục Đoan"
        })
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || payload.error || `HTTP ${res.status}`);
      state.productViralStatus = `✅ Đã tạo phiên Clone 1-1 (${payload.run?.id || "ready"})! Đang mở Studio Clone Video 1-1...`;
      state.productViralTone = "ok";
      render();
      openStandaloneCloneStudio({
        runId: payload.run?.id || "",
        adId: clip.id || "",
        sourceUrl: clip.sourceUrl || "",
        title: clip.title || "",
        platform: clip.platform || "",
        thumbUrl: clip.thumbProxyUrl || clip.thumbUrl || "",
        durationS: clip.durationS || 20,
        likes: clip.likes || 0,
        angleId: clip.angleId || "",
        videoModelId: "muse-video-2-ext",
        segmentSeconds: Number(opts.recommendedSegmentSec || 15),
        approvedSourceReview: Boolean(opts.approvedSourceReview),
        proposalGoal: opts.proposalGoal || classifyProposalGoal(clip),
        from: opts.approvedSourceReview ? "angle_proposal_gate" : "angle_radar_product_viral"
      });
    } catch (err) {
      state.productViralStatus = `❌ Không tạo được phiên Clone 1-1: ${err.message}`;
      state.productViralTone = "err";
      render();
    } finally {
      state.productViralBusy = false;
    }
  }

  function buildUnifiedRadarItems(monidClips, topAds, data) {
    const items = [];
    const legacyUnverified = [];
    const seenUrls = new Set();

    // 1. Live Monid.ai / Deep-Researched product viral clips (highest freshness priority)
    asArray(monidClips).forEach((clip) => {
      const urlKey = normalizeClipUrlKey(clip.sourceUrl);
      const crawledAt = Number(clip.crawledAt || clip.updatedAt || clip.createdAt || 0);
      const publishedAt = Number(clip.publishedAt || 0);
      const coverUrl = isSafeThumb(clip.thumbProxyUrl) ? clip.thumbProxyUrl : (isSafeThumb(clip.thumbUrl) ? clip.thumbUrl : "");
      const videoUrl = isSafeVideoProxy(clip.videoProxyUrl) ? clip.videoProxyUrl : "";
      const angleCodes = clip.angleId ? [clip.angleId] : [];
      const likesNum = Number(clip.likes || 0);
      const viewsNum = Number(clip.views || 0);
      const isVerifiedOrVisual = clip.evidenceStatus === "verified_live_crawl" || Boolean(coverUrl) || likesNum > 0 || viewsNum > 0;
      const entry = {
        uid: `monid:${clip.id}`,
        id: clip.id,
        sourceKind: isVerifiedOrVisual ? "monid_live" : "legacy_unverified",
        isFreshCrawl: isVerifiedOrVisual,
        platform: clip.platform || "tiktok_vn",
        title: clip.title || "Clip viral mới cào",
        contentNote: clean(clip.fitReason || clip.hookPattern || ""),
        creatorHandle: clean(clip.creatorHandle).replace(/^@+/u, ""),
        industry: "Sản phẩm đang mở",
        angles: angleCodes,
        primaryAngleId: clip.angleId || "",
        scoreLabel: `Fit ${Math.round(Number(clip.fitScore || 0))}`,
        scoreValue: Number(clip.fitScore || 0),
        durationS: Number(clip.durationS || 15),
        views: viewsNum,
        likes: likesNum,
        comments: Number(clip.comments || 0),
        shares: Number(clip.shares || 0),
        ctr: 0,
        engagementRate: Number(clip.engagementRate || 0),
        viralTier: clip.viralTier || (clip.viralPass ? "high_viral" : "low_engagement"),
        viralPass: Boolean(clip.viralPass),
        coverUrl,
        videoUrl,
        sourceUrl: clip.sourceUrl || "",
        crawledAt,
        crawledLabel: formatVnDate(crawledAt, true) || "Mới cào",
        publishedAt,
        publishedLabel: publishedAt > 0 ? formatVnDate(publishedAt, false) : "",
        ageDays: clip.ageDays != null ? Number(clip.ageDays) : null,
        provenanceLabel: [clip.monidEndpoint ? `Monid: ${clip.monidEndpoint}` : clip.evidenceStatus, clip.directorModel].filter(Boolean).join(" · "),
        rawClip: clip,
        rawAd: null
      };
      if (!isVerifiedOrVisual) {
        legacyUnverified.push(entry);
        return;
      }
      if (urlKey && !isGenericPortalUrlKey(urlKey)) seenUrls.add(urlKey);
      items.push(entry);
    });

    // 2. Curated Multi-Platform Top Ads from Winning Angle Radar (deduplicated by unique ID & specific permalink only — NEVER collapse shared TikTok Creative Center portal URLs!)
    const seenAdIds = new Set();
    const fallbackCaptured = data?.meta?.captured_at || "2026-12-16";
    asArray(topAds).forEach((ad) => {
      const pid = adPlatform(ad);
      const adIdKey = `${pid}:${String(ad.id || "").trim()}`;
      if (ad.id && seenAdIds.has(adIdKey)) return;
      const urlKey = normalizeClipUrlKey(ad.ad_url);
      const isSpecificPermalink = Boolean(urlKey) && !isGenericPortalUrlKey(urlKey);
      if (isSpecificPermalink && seenUrls.has(urlKey)) return;
      if (ad.id) seenAdIds.add(adIdKey);
      if (isSpecificPermalink) seenUrls.add(urlKey);
      const platMetaCaptured = data?.platforms?.[pid]?.updated_at || data?.platforms?.[pid]?.captured_at || ad.captured_at || fallbackCaptured;
      const crawledAt = parseDateEpochSeconds(platMetaCaptured);
      const publishedAt = parseDateEpochSeconds(ad.published_at || ad.posted_at || 0);
      const likeNum = Number(ad.like || 0);
      const viewNum = Number(ad.views || 0);
      const tier = ad.engagement_tier === "mega_viral" || likeNum >= 50_000
        ? "mega_viral"
        : likeNum >= 5_000 || viewNum >= 50_000
          ? "high_viral"
          : "high_viral";
      const winPct = Math.round(Number(ad.win || 0) * 100);
      const angleCodes = asArray(ad.pos).filter(Boolean);
      items.push({
        uid: `ad:${pid}:${ad.id}`,
        id: String(ad.id || ""),
        sourceKind: "radar_top_ad",
        isFreshCrawl: false,
        platform: pid,
        title: ad.title || `Ad #${ad.id}`,
        contentNote: [clean(ad.brand), clean(ad.hook_pattern || ad.summary || "")].filter(Boolean).join(" · "),
        creatorHandle: clean(ad.brand).replace(/^@+/u, ""),
        industry: clean(ad.industry, "Khác"),
        angles: angleCodes,
        primaryAngleId: ad.primary_angle_id || angleCodes[0] || "",
        scoreLabel: `Win ${winPct}`,
        scoreValue: winPct,
        durationS: Number(ad.duration || 0),
        views: viewNum,
        likes: likeNum,
        comments: Number(ad.comments || 0),
        shares: Number(ad.shares || 0),
        ctr: Number(ad.ctr || 0),
        engagementRate: Number(ad.engagement_rate || 0),
        viralTier: tier,
        viralPass: true,
        coverUrl: isSafeThumb(ad.cover) ? ad.cover : "",
        videoUrl: "",
        sourceUrl: ad.ad_url || "",
        crawledAt,
        crawledLabel: formatVnDate(platMetaCaptured, false) || String(platMetaCaptured).slice(0, 16),
        publishedAt,
        publishedLabel: publishedAt > 0 ? formatVnDate(publishedAt, false) : "",
        ageDays: null,
        provenanceLabel: getPlatformMeta(pid).sourceHint || getPlatformMeta(pid).label,
        rawClip: null,
        rawAd: ad
      });
    });

    items._legacyUnverified = legacyUnverified;
    return items;
  }

  function buildPosterFallback(item, platMeta) {
    const placeholder = el("div", "ar-ad-placeholder");
    const excerpt = el("p", "ar-ad-placeholder-title", clean(item.title, `Clip #${item.id}`).slice(0, 105));
    const subParts = [
      item.creatorHandle ? `@${item.creatorHandle}` : platMeta.shortLabel,
      item.angles.join(" · ") || item.industry
    ].filter(Boolean);
    const brandLine = el("small", "ar-ad-placeholder-sub", subParts.join(" · "));
    placeholder.append(
      el("span", `ar-platform-pill ${platMeta.badgeClass}`, item.isFreshCrawl ? `${platMeta.shortLabel} · Mới cào` : `${platMeta.shortLabel} · Chỉ mục thật`),
      excerpt,
      brandLine
    );
    return placeholder;
  }

  function renderUnifiedMediaStage(item, platMeta, cardIdx = 0) {
    const media = el("div", "ar-ad-media");
    const isPlaying = Boolean(item.videoUrl) && state.playingClipId === item.uid;

    if (isPlaying) {
      const video = document.createElement("video");
      video.className = "ar-ad-video-player";
      video.src = item.videoUrl;
      if (item.coverUrl) video.poster = item.coverUrl;
      video.controls = true;
      video.autoplay = true;
      video.playsInline = true;
      video.loop = true;
      video.preload = "metadata";
      video.addEventListener("error", () => {
        media.textContent = "";
        if (item.coverUrl) {
          const fallbackImg = document.createElement("img");
          fallbackImg.src = item.coverUrl;
          fallbackImg.alt = clean(item.title, `Clip ${item.id}`).slice(0, 80);
          fallbackImg.addEventListener("error", () => fallbackImg.replaceWith(buildPosterFallback(item, platMeta)));
          media.append(fallbackImg);
        } else {
          media.append(buildPosterFallback(item, platMeta));
        }
        const errBar = el("div", "ar-ad-video-err");
        errBar.append(el("span", "", `${platMeta.shortLabel} khóa luồng video trực tiếp — xem bản gốc:`));
        if (isSafeExternalUrl(item.sourceUrl)) {
          const ext = el("a", "ar-btn is-primary", `🔗 Mở clip ${platMeta.shortLabel} ↗`);
          ext.href = item.sourceUrl;
          ext.target = "_blank";
          ext.rel = "noopener noreferrer";
          errBar.append(ext);
        }
        media.append(errBar);
      });
      const closeBtn = el("button", "ar-ad-video-close", "✕");
      closeBtn.type = "button";
      closeBtn.title = "Đóng trình phát clip";
      closeBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        state.playingClipId = "";
        render();
      });
      media.append(video, closeBtn);
      return media;
    }

    if (item.coverUrl) {
      const img = document.createElement("img");
      img.src = item.coverUrl;
      img.alt = clean(item.title, `Clip ${item.id}`).slice(0, 80);
      img.loading = cardIdx < 8 ? "eager" : "lazy";
      img.decoding = "async";
      img.addEventListener("error", () => {
        img.replaceWith(buildPosterFallback(item, platMeta));
      });
      media.append(img);
    } else {
      media.append(buildPosterFallback(item, platMeta));
    }

    media.append(el("span", "ar-ad-win-badge", item.scoreLabel));
    if (item.isFreshCrawl) {
      media.append(el("span", "ar-ad-fresh-badge", "✨ MỚI CÀO"));
    }
    media.append(el("span", "ar-ad-dur-badge", formatDuration(item.durationS)));

    if (item.videoUrl) {
      const playBtn = el("button", "ar-ad-play-btn", "▶ Xem clip");
      playBtn.type = "button";
      playBtn.setAttribute("data-ar-play-clip", item.uid);
      playBtn.setAttribute("aria-label", `Phát trực tiếp clip ${clean(item.title).slice(0, 60)}`);
      playBtn.addEventListener("click", () => {
        state.playingClipId = item.uid;
        render();
      });
      media.append(playBtn);
    }
    return media;
  }

  function renderProposalGateSection(monidClips) {
    const panel = el("section", "ar-card ar-proposal-gate-panel");
    panel.id = "angleProposalGatePanel";
    panel.setAttribute("data-ar-proposal-gate", "1");

    const verifiedProposals = asArray(monidClips)
      .filter((c) => c && (c.raw?.shortlistApprovedGate || c.raw?.proposalGoal || c.evidenceStatus === "verified_live_crawl"))
      .map((c) => ({
        clip: c,
        goal: classifyProposalGoal(c),
        segments: computeMuse15sSegments(c.durationS),
        coverUrl: isSafeThumb(c.thumbProxyUrl) ? c.thumbProxyUrl : `/api/angle-radar/product-viral/media/${encodeURIComponent(c.id)}?kind=thumb`
      }))
      .sort((a, b) => {
        const sa = a.clip.raw?.shortlistApprovedGate ? 1 : 0;
        const sb = b.clip.raw?.shortlistApprovedGate ? 1 : 0;
        if (sb !== sa) return sb - sa;
        return (Number(b.clip.fitScore || 0) - Number(a.clip.fitScore || 0)) || (Number(b.clip.views || 0) - Number(a.clip.views || 0));
      });

    const goalCounts = {
      all: verifiedProposals.length,
      performance: verifiedProposals.filter((x) => x.goal === "performance").length,
      ctr: verifiedProposals.filter((x) => x.goal === "ctr").length,
      branding: verifiedProposals.filter((x) => x.goal === "branding").length
    };

    const head = el("div", "ar-card-head");
    const headCopy = el("div");
    headCopy.append(
      el("span", "ar-pill is-full", `🛡️ Cổng Duyệt Đề Xuất Trước Khi Clone · ${verifiedProposals.length} Clip Đa Nền Tảng · Muse 2.0 Ext 15s/clip`),
      el("h2", "", "Đề xuất Angle & Duyệt Link Gốc Trước Khi Clone"),
      el(
        "p",
        "",
        "Kiểm tra ảnh bìa + số đo thật và bấm \"Xem clip gốc ↗\" trước khi chốt. Mọi clip dài được Muse 2.0 Ext chia chuẩn 15s/clip (60s → 4×15s) để giữ độ nét, màu Sony Cinema và đồng bộ nhân vật."
      )
    );

    const goalTabs = el("div", "ar-proposal-goal-tabs");
    goalTabs.setAttribute("role", "group");
    goalTabs.setAttribute("aria-label", "Lọc đề xuất theo mục tiêu");
    [
      { id: "all", label: `Tất cả (${goalCounts.all})` },
      { id: "performance", label: `⚡ Performance ra đơn (${goalCounts.performance})` },
      { id: "ctr", label: `🎯 CTR Hook thị giác (${goalCounts.ctr})` },
      { id: "branding", label: `🎨 Branding 20–30% (${goalCounts.branding})` }
    ].forEach((tab) => {
      const b = el("button", `ar-platform-tab${state.proposalGoalFilter === tab.id ? " is-active" : ""}`, tab.label);
      b.type = "button";
      b.setAttribute("data-ar-proposal-goal", tab.id);
      b.addEventListener("click", () => {
        state.proposalGoalFilter = tab.id;
        render();
      });
      goalTabs.append(b);
    });
    head.append(headCopy, goalTabs);
    panel.append(head);

    const visibleProposals = verifiedProposals.filter((x) => (
      state.proposalGoalFilter === "all" || x.goal === state.proposalGoalFilter
    ));

    if (!visibleProposals.length) {
      const emptyBox = el("div", "ar-pviral-empty");
      emptyBox.append(
        el("strong", "", state.productViralLoading ? "Đang tải danh sách đề xuất đa nền tảng..." : "Chưa có clip đề xuất khớp bộ lọc mục tiêu này."),
        el("p", "", "Chọn dự án sản phẩm hoặc chuyển bộ lọc sang Tất cả để xem các clip đã xác minh trên TikTok, Douyin, IG Reels, FB Reels và YouTube.")
      );
      panel.append(emptyBox);
      return panel;
    }

    const goalLabels = {
      performance: "⚡ Performance ra đơn",
      ctr: "🎯 CTR Hook thị giác",
      branding: "🎨 Branding 20–30%"
    };

    const grid = el("div", "ar-proposal-grid");
    visibleProposals.slice(0, 16).forEach((entry) => {
      const { clip, goal, segments, coverUrl } = entry;
      const pMeta = getPlatformMeta(clip.platform);
      const approved = isProposalApproved(clip);
      const card = el("article", `ar-proposal-card${approved ? " is-approved" : ""}`);
      card.setAttribute("data-ar-proposal-card", clip.id);

      const media = el("div", "ar-proposal-media");
      const img = document.createElement("img");
      img.src = coverUrl;
      img.alt = clean(clip.title, `Clip ${clip.id}`).slice(0, 80);
      img.loading = "eager";
      img.decoding = "async";
      img.addEventListener("error", () => {
        img.replaceWith(buildPosterFallback({
          id: clip.id,
          title: clip.title,
          creatorHandle: clean(clip.creatorHandle).replace(/^@+/u, ""),
          angles: clip.angleId ? [clip.angleId] : [],
          industry: "",
          isFreshCrawl: true
        }, pMeta));
      });
      media.append(img);

      const cleanDur = Math.abs(Number(clip.durationS || 15) - 60) < 1 ? 60 : Math.round(Number(clip.durationS || 15));
      media.append(
        el("span", `ar-platform-pill ${pMeta.badgeClass} ar-proposal-plat-float`, pMeta.shortLabel),
        el("span", "ar-ad-dur-badge", `${cleanDur}s → ${segments}×15s Muse 2`)
      );

      const body = el("div", "ar-proposal-body");
      const badgeRow = el("div", "ar-ad-tags");
      badgeRow.append(
        el("span", "ar-tag", clip.angleId || "A9"),
        el("span", `ar-pill ${goal === "branding" ? "is-partial" : "is-full"}`, goalLabels[goal] || goal),
        el("span", "ar-pill", `Fit ${Math.round(Number(clip.fitScore || 0))}`)
      );

      const noteText = clean(clip.raw?.proposalNote || clip.fitReason || clip.hookPattern);
      const mParts = [];
      if (clip.views > 0) mParts.push(`👁️ ${formatNumber(clip.views)}`);
      if (clip.likes > 0) mParts.push(`❤️ ${formatNumber(clip.likes)}`);
      if (clip.shares > 0) mParts.push(`🔁 ${formatNumber(clip.shares)}`);
      if (clip.ageDays != null) mParts.push(`📅 ${clip.ageDays}d trước`);
      else if (clip.publishedAt > 0) mParts.push(`📅 ${formatVnDate(clip.publishedAt, false)}`);
      if (!mParts.length && clip.creatorHandle) mParts.push(`Creator: ${clip.creatorHandle}`);

      const actions = el("div", "ar-proposal-actions");
      if (isSafeExternalUrl(clip.sourceUrl)) {
        const srcLink = el("a", "ar-btn ar-proposal-src-link", "Xem clip gốc ↗");
        srcLink.href = clip.sourceUrl;
        srcLink.target = "_blank";
        srcLink.rel = "noopener noreferrer";
        actions.append(srcLink);
      }

      const approveBtn = el(
        "button",
        `ar-btn is-primary ar-proposal-approve-btn${approved ? " is-approved" : ""}`,
        approved ? "✅ Đã chốt · Mở Clone 1-1" : "✓ Chốt Angle này → Mở Clone 1-1"
      );
      approveBtn.type = "button";
      approveBtn.disabled = state.productViralBusy;
      approveBtn.setAttribute("data-ar-approve-proposal", clip.id);
      approveBtn.addEventListener("click", () => {
        launchCloneFromProductViralClip(clip, {
          approvedSourceReview: true,
          recommendedSegmentSec: 15,
          proposalGoal: goal
        });
      });
      actions.append(approveBtn);

      body.append(
        badgeRow,
        el("h3", "ar-proposal-title", clip.title),
        noteText ? el("p", "ar-proposal-note", noteText) : document.createTextNode(""),
        el("div", "ar-ad-metric-line", mParts.join(" · ") || "Đã xác minh nguồn gốc"),
        actions
      );

      card.append(media, body);
      grid.append(card);
    });
    panel.append(grid);
    return panel;
  }

  async function loadUgcTemplatesCatalog(force = false, applyPrefill = false) {
    if (state.ugcCatalog && !force && !applyPrefill) return;
    if (state.ugcLoading) return;
    state.ugcLoading = true;
    state.ugcError = "";
    try {
      const qs = state.projectId ? `?projectId=${encodeURIComponent(state.projectId)}` : "";
      const res = await fetch(`/api/ugc-templates${qs}`, { credentials: "same-origin" });
      if (!res.ok) throw new Error(`Không tải được thư viện Template UGC (HTTP ${res.status}).`);
      const payload = await res.json();
      if (payload?.ok && Array.isArray(payload.templates)) {
        state.ugcCatalog = payload;
        if (!payload.templates.some((t) => t.id === state.ugcSelectedId) && payload.templates[0]) {
          state.ugcSelectedId = payload.templates[0].id;
        }
        if (payload.projectPrefill && (applyPrefill || !state.ugcForm.product_name)) {
          Object.entries(payload.projectPrefill).forEach(([k, v]) => {
            if (typeof v === "string" && v.trim()) state.ugcForm[k] = v.trim();
          });
          if (applyPrefill) {
            state.ugcStatusMsg = "✅ Đã nạp thông tin thật S0 từ dự án đang mở (anh kiểm tra bổ sung các ô còn trống rồi bấm Compile Blueprint).";
          }
        }
      }
    } catch (err) {
      state.ugcError = err?.message || "Chưa kết nối được API thư viện Template UGC.";
    } finally {
      state.ugcLoading = false;
      render();
    }
  }

  async function compileSelectedUgcTemplate() {
    if (state.ugcCompiling) return;
    state.ugcCompiling = true;
    state.ugcStatusMsg = "⏳ Đang compile Blueprint ($0) và kiểm định 4 cổng Rule #22B...";
    render();
    try {
      const res = await fetch("/api/ugc-templates/compile", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId: state.ugcSelectedId,
          productSlots: { ...state.ugcForm },
          options: { priceAllowed: false, budgetCapUsd: 6.5 }
        })
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload?.blueprint) {
        throw new Error(payload?.message || payload?.error || `HTTP ${res.status}`);
      }
      state.ugcCompiled = payload.blueprint;
      state.ugcCompiledMarkdown = payload.markdown || "";
      state.ugcStatusMsg = payload.blueprint.pass
        ? `✅ Compile thành công ${payload.blueprint.template_id} ($0.00 Blueprint) — Vượt 4/4 cổng cứng Rule #22B!`
        : `⚠️ Bị chặn tại Cổng cứng Rule #22B (${payload.blueprint.hard_gates_report?.error_count || 0} lỗi cần sửa trong form sản phẩm).`;
      if (!payload.blueprint.pass) state.ugcOutputTab = "gates";
    } catch (err) {
      state.ugcStatusMsg = `❌ Lỗi compile: ${err?.message || "Không kết nối được server"}`;
    } finally {
      state.ugcCompiling = false;
      render();
    }
  }

  function downloadUgcBlueprintJson(bp) {
    if (!bp) return;
    const rawSlug = `${bp.template_id}_${bp.facts_vs_hypotheses?.owner_s0_facts?.product_name || "product"}`
      .replace(/[^a-zA-Z0-9_-]+/gu, "_")
      .slice(0, 64);
    const blob = new Blob([JSON.stringify(bp, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${rawSlug}_blueprint.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function renderUgcTemplateStudioSection() {
    const panel = el("section", "ar-card ar-ugc-studio");
    panel.id = "ugcTemplateStudioPanel";
    panel.setAttribute("data-ar-ugc-studio", "1");

    const head = el("div", "ar-card-head");
    const titleWrap = el("div");
    titleWrap.append(
      el("span", "ar-pill is-full", "🧩 8 Template UGC Từ Radar Angle · Plug-and-Play 10 Trường SP · Host Minh An v1.1"),
      el("h2", "", "Thư Viện Template UGC Cắm Sản Phẩm Chạy Ngay (Từ Dữ Liệu Radar Angle)"),
      el(
        "p",
        "",
        "Chọn 1 trong 8 cấu trúc UGC đã kiểm chứng từ Radar 5 nền tảng (phủ Top Win Index VN + lấp 4 GAP A10/A13/A16/A17), điền 10 trường sản phẩm thật S0 hoặc nạp tự động từ dự án đang mở để xuất ngay Blueprint ($0) gồm Storyboard, Văn nói Sài Gòn, Mega/Negative Prompt JSON và kiểm định 4 cổng Rule #22B."
      )
    );
    const boundaryPill = el("span", "ar-pill is-partial ar-ugc-boundary-pill", "🧪 Blueprint / Dry-Run ($0) — Chưa tạo media/render MP4");
    head.append(titleWrap, boundaryPill);
    panel.append(head);

    if (!state.ugcCatalog && !state.ugcLoading && !state.ugcError) {
      loadUgcTemplatesCatalog(false, false);
    }

    if (state.ugcLoading && !state.ugcCatalog) {
      panel.append(el("p", "ar-muted", "⏳ Đang tải 8 Template UGC từ dữ liệu Radar Angle..."));
      return panel;
    }

    if (state.ugcError && !state.ugcCatalog) {
      const errBox = el("div", "ar-ugc-status-box is-warn");
      errBox.append(el("p", "", state.ugcError));
      const retryBtn = el("button", "ar-btn", "↻ Tải lại thư viện Template UGC");
      retryBtn.type = "button";
      retryBtn.addEventListener("click", () => loadUgcTemplatesCatalog(true, false));
      errBox.append(retryBtn);
      panel.append(errBox);
      return panel;
    }

    const catalog = state.ugcCatalog || { templates: [], categories: [], contactFaceModes: [], defaultHostPack: {} };
    const allTemplates = asArray(catalog.templates);
    const filterDefs = [
      { id: "all", label: `Tất cả (${allTemplates.length})` },
      { id: "conversion", label: "Chuyển đổi & Review" },
      { id: "hook_ctr", label: "Hook 3s & Cảnh báo (A8)" },
      { id: "compare_proof", label: "So sánh & Test vật lý" },
      { id: "routine_gap", label: "Routine & Lấp GAP VN" }
    ];
    const filtered = state.ugcFilter === "all"
      ? allTemplates
      : allTemplates.filter((t) => t.funnel_bucket === state.ugcFilter);
    const activeList = filtered.length ? filtered : allTemplates;
    const selectedTpl = activeList.find((t) => t.id === state.ugcSelectedId) || activeList[0] || null;
    if (selectedTpl && state.ugcSelectedId !== selectedTpl.id) {
      state.ugcSelectedId = selectedTpl.id;
    }

    // Filter toolbar
    const filterBar = el("div", "ar-proposal-filters");
    filterDefs.forEach((f) => {
      const btn = el("button", `ar-chip${state.ugcFilter === f.id ? " is-active" : ""}`, f.label);
      btn.type = "button";
      btn.setAttribute("data-ugc-filter", f.id);
      btn.addEventListener("click", () => {
        state.ugcFilter = f.id;
        render();
      });
      filterBar.append(btn);
    });
    panel.append(filterBar);

    // Planar 2-column grid (Left: 8 Template cards with keyboard ArrowUp/ArrowDown | Right: 10-Field Form + Blueprint Inspector)
    const split = el("div", "ar-ugc-split");

    const listCol = el("div", "ar-ugc-list");
    listCol.setAttribute("role", "listbox");
    listCol.setAttribute("aria-label", "Danh sách 8 Template UGC từ Radar Angle");
    listCol.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const idx = activeList.findIndex((t) => t.id === state.ugcSelectedId);
      const nextIdx = e.key === "ArrowDown"
        ? (idx + 1) % activeList.length
        : (idx - 1 + activeList.length) % activeList.length;
      if (activeList[nextIdx]) {
        state.ugcSelectedId = activeList[nextIdx].id;
        render();
        const nextBtn = panel.querySelector(`[data-ugc-tpl-id="${state.ugcSelectedId}"]`);
        if (nextBtn) nextBtn.focus();
      }
    });

    activeList.forEach((tpl) => {
      const isSelected = tpl.id === selectedTpl?.id;
      const item = el("button", `ar-ugc-tpl-card${isSelected ? " is-selected" : ""}`);
      item.type = "button";
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", isSelected ? "true" : "false");
      item.setAttribute("data-ugc-tpl-id", tpl.id);
      item.addEventListener("click", () => {
        state.ugcSelectedId = tpl.id;
        render();
      });

      const topRow = el("div", "ar-ugc-tpl-top");
      topRow.append(
        el("span", "ar-tag", tpl.id),
        el("span", "ar-pill is-full", asArray(tpl.radar_angles).join(" + ")),
        el("span", "ar-pill", `${tpl.default_duration_s}s`),
        el("span", "ar-pill is-partial", `~$${Number(tpl.estimated_bom_usd?.full_ai_low || 0).toFixed(2)}–$${Number(tpl.estimated_bom_usd?.full_ai_high || 0).toFixed(2)}`)
      );
      item.append(
        topRow,
        el("strong", "ar-ugc-tpl-name", tpl.name),
        el("p", "ar-ugc-tpl-meta", `${tpl.funnel_label} · ${asArray(tpl.radar_proof)[0]?.ref || "Radar VN"} (${asArray(tpl.radar_proof)[0]?.metric || ""})`),
        el("p", "ar-ugc-tpl-hook", `Hook 0–3s: "${tpl.hook_template_vi}"`)
      );
      listCol.append(item);
    });

    // Right column: Selected template details + 10-field form + Compile output
    const rightCol = el("div", "ar-ugc-workspace");
    if (selectedTpl) {
      const detailBox = el("div", "ar-ugc-detail-box");
      detailBox.append(
        el("h3", "", `${selectedTpl.id} · ${selectedTpl.name}`),
        el("p", "ar-muted", `🎬 Cấu trúc Cam A / Cam B: ${selectedTpl.cam_split}`),
        el("p", "ar-muted", `✨ Motion Graphic (chỉ Cam B · Cam A sạch 100%): ${selectedTpl.cam_b_motion_graphic}`)
      );
      const proofList = el("div", "ar-ugc-proof-chips");
      asArray(selectedTpl.radar_proof).forEach((pr) => {
        proofList.append(el("span", "ar-pill", `📡 ${pr.ref}: ${pr.metric}`));
      });
      const hostInfo = catalog.defaultHostPack || {};
      proofList.append(el("span", "ar-pill is-full", `👩 Host mặc định: ${hostInfo.name || "Minh An"} (${hostInfo.character_id || "char_minh_an_c1"}) · Chỉ đổi Outfit / SP / Nền 10%`));
      detailBox.append(proofList);
      rightCol.append(detailBox);

      // 10-Field Universal Product Slot Form
      const formHead = el("div", "ar-ugc-form-head");
      formHead.append(el("strong", "", "Nhập 10 trường sản phẩm thật S0 (đa ngành — tách biệt Facts vs Creative)"));
      const formActionsTop = el("div", "ar-actions-row");
      const prefillBtn = el("button", "ar-btn", "⚡ Nạp từ Dự án đang mở");
      prefillBtn.type = "button";
      prefillBtn.setAttribute("data-ugc-prefill-project", "1");
      prefillBtn.disabled = !state.projectId || state.ugcLoading;
      prefillBtn.title = state.projectId ? "Tự động điền S0 từ dự án đang mở" : "Hãy chọn 1 dự án ở thanh trên cùng trước";
      prefillBtn.addEventListener("click", () => loadUgcTemplatesCatalog(true, true));
      formActionsTop.append(prefillBtn);
      formHead.append(formActionsTop);
      rightCol.append(formHead);

      const formGrid = el("div", "ar-ugc-form-grid");
      const schemaFields = asArray(catalog.productSlotSchema);
      const catOpts = asArray(catalog.categories);
      const contactOpts = asArray(catalog.contactFaceModes);

      schemaFields.forEach((field) => {
        const lbl = el("label", "ar-ugc-field");
        lbl.append(el("span", "", field.label));
        if (field.type === "select") {
          const sel = document.createElement("select");
          sel.className = "ar-ugc-input";
          sel.setAttribute("data-ugc-field", field.key);
          const opts = field.key === "category_key" ? catOpts : contactOpts;
          opts.forEach((o) => {
            const opt = document.createElement("option");
            opt.value = o.key;
            opt.textContent = o.label;
            if (state.ugcForm[field.key] === o.key) opt.selected = true;
            sel.append(opt);
          });
          sel.addEventListener("change", (e) => {
            state.ugcForm[field.key] = e.target.value;
          });
          lbl.append(sel);
        } else {
          const inp = document.createElement("input");
          inp.type = "text";
          inp.className = "ar-ugc-input";
          inp.setAttribute("data-ugc-field", field.key);
          inp.placeholder = field.placeholder || "";
          inp.value = state.ugcForm[field.key] || "";
          inp.addEventListener("input", (e) => {
            state.ugcForm[field.key] = e.target.value;
          });
          lbl.append(inp);
        }
        formGrid.append(lbl);
      });

      // 2 optional Host Swap fields (Minh An v1.1)
      [
        { key: "outfit_swap", label: "Tùy chọn Host · Đổi Outfit (Minh An)", placeholder: "VD: Áo dệt kim xanh khói / Áo linen kem tối giản" },
        { key: "bg_accent_10pct", label: "Tùy chọn Host · Đổi mảng nền nhẹ 10%", placeholder: "VD: Mảng tường phụ đồng tông màu bao bì sản phẩm" }
      ].forEach((optField) => {
        const lbl = el("label", "ar-ugc-field");
        lbl.append(el("span", "", optField.label));
        const inp = document.createElement("input");
        inp.type = "text";
        inp.className = "ar-ugc-input";
        inp.setAttribute("data-ugc-field", optField.key);
        inp.placeholder = optField.placeholder;
        inp.value = state.ugcForm[optField.key] || "";
        inp.addEventListener("input", (e) => {
          state.ugcForm[optField.key] = e.target.value;
        });
        lbl.append(inp);
        formGrid.append(lbl);
      });
      rightCol.append(formGrid);

      // Primary Compile Bar ($0 Blueprint Dry-Run)
      const compileRow = el("div", "ar-ugc-compile-bar");
      const compileBtn = el(
        "button",
        "ar-btn is-primary",
        state.ugcCompiling ? "⏳ Đang compile..." : `🧩 Compile Blueprint ($0) · ${selectedTpl.id}`
      );
      compileBtn.type = "button";
      compileBtn.disabled = state.ugcCompiling;
      compileBtn.setAttribute("data-ugc-compile-btn", "1");
      compileBtn.addEventListener("click", compileSelectedUgcTemplate);
      compileRow.append(compileBtn);

      if (state.ugcCompiled) {
        const copyJsonBtn = el("button", "ar-btn", "📋 Chép JSON");
        copyJsonBtn.type = "button";
        copyJsonBtn.addEventListener("click", () => {
          navigator.clipboard?.writeText(JSON.stringify(state.ugcCompiled, null, 2)).then(() => {
            copyJsonBtn.textContent = "✅ Đã chép JSON";
            setTimeout(() => { copyJsonBtn.textContent = "📋 Chép JSON"; }, 1400);
          }).catch(() => {});
        });
        const copyMdBtn = el("button", "ar-btn", "📄 Chép Markdown");
        copyMdBtn.type = "button";
        copyMdBtn.addEventListener("click", () => {
          navigator.clipboard?.writeText(state.ugcCompiledMarkdown || "").then(() => {
            copyMdBtn.textContent = "✅ Đã chép MD";
            setTimeout(() => { copyMdBtn.textContent = "📄 Chép Markdown"; }, 1400);
          }).catch(() => {});
        });
        const dlBtn = el("button", "ar-btn", "⬇ Tải Blueprint (.json)");
        dlBtn.type = "button";
        dlBtn.addEventListener("click", () => downloadUgcBlueprintJson(state.ugcCompiled));
        compileRow.append(copyJsonBtn, copyMdBtn, dlBtn);
      }
      rightCol.append(compileRow);

      if (state.ugcStatusMsg) {
        const stBox = el("div", `ar-ugc-status-box${state.ugcCompiled && !state.ugcCompiled.pass ? " is-warn" : ""}`);
        stBox.textContent = state.ugcStatusMsg;
        rightCol.append(stBox);
      }

      // Compiled Output Inspector (3 Tabs)
      if (state.ugcCompiled) {
        const bp = state.ugcCompiled;
        const outBox = el("div", "ar-ugc-output");
        outBox.setAttribute("data-ar-ugc-output", "1");
        const tabBar = el("div", "ar-ugc-tabs");
        [
          { id: "storyboard", label: `📋 Storyboard & Văn Nói (${asArray(bp.storyboard_and_vo).length} beats)` },
          { id: "prompts", label: `🧬 Mega & Negative JSON (${asArray(bp.mega_prompts_json).length} shots)` },
          { id: "gates", label: `🛡️ 4 Cổng Rule #22B (${bp.pass ? "PASS" : `${bp.hard_gates_report?.error_count || 0} lỗi`})` }
        ].forEach((tb) => {
          const b = el("button", `ar-chip${state.ugcOutputTab === tb.id ? " is-active" : ""}`, tb.label);
          b.type = "button";
          b.addEventListener("click", () => {
            state.ugcOutputTab = tb.id;
            render();
          });
          tabBar.append(b);
        });
        outBox.append(tabBar);

        if (state.ugcOutputTab === "storyboard") {
          const fvh = bp.facts_vs_hypotheses || {};
          const fGrid = el("div", "ar-ugc-fvh-grid");
          const fCard = el("div", "ar-ugc-fvh-card");
          fCard.append(
            el("strong", "", "🔒 Sự Thật S0 / Chủ Xác Nhận (Facts)"),
            el("p", "", `${fvh.owner_s0_facts?.product_name || "—"} · ${fvh.owner_s0_facts?.key_spec_fact || "—"}`),
            el("p", "ar-muted", `Neo S0: ${fvh.owner_s0_facts?.s0_ref_anchor || "—"} · Mặt tiếp xúc: ${fvh.owner_s0_facts?.contact_face_mode || "—"}`)
          );
          const hCard = el("div", "ar-ugc-fvh-card");
          hCard.append(
            el("strong", "", "✨ Giả Thuyết Sáng Tạo Template (Hypotheses)"),
            el("p", "", `Hook 0–3s: "${fvh.creative_template_hypotheses?.hook_0_3s || "—"}"`),
            el("p", "ar-muted", `Đạo cụ test: ${fvh.creative_template_hypotheses?.proof_test_prop || "—"}`)
          );
          fGrid.append(fCard, hCard);
          outBox.append(fGrid);

          const bList = el("div", "ar-ugc-beats-list");
          asArray(bp.storyboard_and_vo).forEach((b) => {
            const row = el("article", "ar-ugc-beat-row");
            const bHead = el("div", "ar-ugc-beat-head");
            bHead.append(
              el("span", "ar-tag", `${b.beat_id} · ${b.time_range_s[0]}–${b.time_range_s[1]}s`),
              el("span", `ar-pill ${b.camera_role === "cam_a_host" ? "is-full" : "is-partial"}`, b.camera_role === "cam_a_host" ? "Cam A Sạch 100%" : b.camera_role),
              el("span", "ar-pill", `${b.syllables} âm tiết (~${b.est_speech_s}s)`),
              el("span", "ar-pill", b.emotion_preset)
            );
            row.append(
              bHead,
              el("p", "ar-ugc-beat-vo", `🗣️ "${b.vo_vi}"`),
              el("p", "ar-muted", b.motion_graphic ? `✨ MG Cam B (${b.motion_graphic.type}): ${b.motion_graphic.label}` : "👩 Cam A giữ sạch 100% — chỉ phụ đề căn giữa cx=540"),
              el("p", "ar-muted", `🎥 ${b.shot_direction}`)
            );
            bList.append(row);
          });
          outBox.append(bList);
        } else if (state.ugcOutputTab === "prompts") {
          const pre = el("pre", "ar-ugc-json-pre");
          pre.textContent = JSON.stringify({
            mega_prompts_json: bp.mega_prompts_json,
            negative_prompts_json: bp.negative_prompts_json
          }, null, 2);
          outBox.append(pre);
        } else {
          const gWrap = el("div", "ar-ugc-gates-wrap");
          gWrap.append(
            el("p", "", `Kết quả kiểm định: ${bp.pass ? "✅ PASS 4/4 Cổng cứng Rule #22B" : `❌ BLOCKED (${bp.hard_gates_report?.error_count || 0} lỗi)`}`),
            el("p", "ar-muted", `Dự toán One-Shot BOM: Full-AI $${Number(bp.estimated_bom_usd?.full_ai_low || 0).toFixed(2)}–$${Number(bp.estimated_bom_usd?.full_ai_high || 0).toFixed(2)} USD · Hybrid quay Cam A thật ~$${Number(bp.estimated_bom_usd?.hybrid_real_cam_a || 0).toFixed(2)} USD.`),
            el("p", "ar-muted", `Khóa phụ đề & Audio: cx=${bp.gate0_creative_charter?.rule22b_locks?.subtitle_cx || 540}px · box_w ≤ ${bp.gate0_creative_charter?.rule22b_locks?.subtitle_max_box_w || 720}px · Cam A MG = ${bp.gate0_creative_charter?.rule22b_locks?.cam_a_mg_count ?? 0} · ${bp.gate0_creative_charter?.rule22b_locks?.audio_master || "-14 LUFS"}.`)
          );
          if (asArray(bp.hard_gates_report?.errors).length) {
            const ul = el("ul", "ar-ugc-err-list");
            bp.hard_gates_report.errors.forEach((e) => {
              ul.append(el("li", "", `❌ [${e.gate}] ${e.code}: ${e.detail}`));
            });
            gWrap.append(ul);
          }
          outBox.append(gWrap);
        }
        rightCol.append(outBox);
      }
    }

    split.append(listCol, rightCol);
    panel.append(split);
    return panel;
  }

  const FOLLOW_CATEGORIES = [
    { id: "drama_storytelling", label: "🎬 Drama Siêu Cuốn", shortLabel: "Drama Siêu Cuốn" },
    { id: "tvc_creative_ads", label: "📺 TVC Creative Ads", shortLabel: "TVC Creative Ads" },
    { id: "pro_product_intro", label: "🛍️ Giới Thiệu SP (Sunhouse)", shortLabel: "Giới Thiệu SP" },
    { id: "comedy_viral_skits", label: "😂 Hài · Giải Trí (Lê Tuấn Khang)", shortLabel: "Hài · Giải Trí" }
  ];

  const FOLLOW_CATEGORY_MAP = new Map(FOLLOW_CATEGORIES.map((c) => [c.id, c]));
  const FOLLOW_MARKET_META = {
    VN: { label: "Việt Nam (VN)", badge: "VN", cls: "is-vn" },
    US: { label: "Mỹ (US)", badge: "US", cls: "is-us" },
    GLOBAL: { label: "Global", badge: "GLOBAL", cls: "is-global" }
  };

  function formatCompactCount(num) {
    const n = Number(num);
    if (!Number.isFinite(n) || n <= 0) return "";
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 1 : 2)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1)}K`;
    return String(Math.round(n));
  }

  function saveFollowLocalState() {
    try {
      localStorage.setItem("chl_follow_channel_overrides_v1", JSON.stringify(state.followLocalOverrides));
      localStorage.setItem("chl_follow_channels_local_v1", JSON.stringify(state.followLocalAdded));
    } catch {
      // Ignore quota / privacy mode failures.
    }
  }

  function getMergedFollowChannels() {
    const base = asArray(state.followChannelsData?.channels);
    const seenIds = new Set(base.map((c) => c.id));
    const seenUrls = new Set(base.map((c) => String(c.url || "").toLowerCase()));
    const localExtra = asArray(state.followLocalAdded).filter((c) => (
      c && c.name && isSafeExternalUrl(c.url) && !seenIds.has(c.id) && !seenUrls.has(String(c.url).toLowerCase())
    ));
    return [...localExtra, ...base].map((ch) => {
      const ov = state.followLocalOverrides?.[ch.id];
      if (!ov) return ch;
      return {
        ...ch,
        is_following: ov.is_following !== undefined ? Boolean(ov.is_following) : ch.is_following !== false,
        notes: ov.notes !== undefined ? String(ov.notes) : (ch.notes || "")
      };
    });
  }

  function getFilteredFollowChannels(list) {
    const q = clean(state.followSearch).toLowerCase();
    const filtered = list.filter((ch) => {
      if (state.followMarketFilter !== "all" && ch.market !== state.followMarketFilter) return false;
      if (state.followCategoryFilter !== "all" && ch.category !== state.followCategoryFilter) return false;
      if (state.followOwnerSeedOnly && !ch.owner_seed) return false;
      if (state.followTierSOnly && ch.tier !== "S") return false;
      if (q) {
        const hay = [
          ch.name,
          ch.handle,
          ch.platform,
          ch.core_strength,
          ch.hook_signature,
          ch.retention_secret,
          ch.what_to_study,
          ch.notes,
          ...asArray(ch.applicable_for_pq)
        ].join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const tierRank = { S: 0, A: 1, B: 2 };
    return filtered.slice().sort((a, b) => {
      if (state.followSort === "plays") {
        const pa = Number(a.benchmark_metrics?.play_count || a.benchmark_metrics?.video_view_count || 0);
        const pb = Number(b.benchmark_metrics?.play_count || b.benchmark_metrics?.video_view_count || 0);
        if (pb !== pa) return pb - pa;
      } else if (state.followSort === "name") {
        return String(a.name || "").localeCompare(String(b.name || ""), "vi");
      }
      const oa = a.owner_seed ? 0 : 1;
      const ob = b.owner_seed ? 0 : 1;
      if (oa !== ob) return oa - ob;
      const ua = a.source_kind === "user_added" ? 0 : 1;
      const ub = b.source_kind === "user_added" ? 0 : 1;
      if (ua !== ub) return ua - ub;
      const ta = tierRank[a.tier] ?? 2;
      const tb = tierRank[b.tier] ?? 2;
      if (ta !== tb) return ta - tb;
      const pa = Number(a.benchmark_metrics?.play_count || 0);
      const pb = Number(b.benchmark_metrics?.play_count || 0);
      if (pb !== pa) return pb - pa;
      return String(a.name || "").localeCompare(String(b.name || ""), "vi");
    });
  }

  function buildFollowChannelBrief(ch) {
    const catMeta = FOLLOW_CATEGORY_MAP.get(ch.category);
    const bm = ch.benchmark_metrics;
    const lines = [
      `[BRIEF HỌC HỎI KÊNH FOLLOW · CONTENT DIRECTOR]`,
      `Kênh: ${ch.name}${ch.handle ? ` (${ch.handle})` : ""}`,
      `Thị trường: ${ch.market} | Nền tảng: ${String(ch.platform || "").toUpperCase()} | Tier: ${ch.tier}${ch.owner_seed ? " | ⭐ Mẫu Chủ Chọn" : ""}`,
      `Nhóm Template: ${catMeta ? catMeta.label : ch.category}`,
      `Link kênh: ${ch.url}`
    ];
    if (bm) {
      const mParts = [];
      if (bm.followers) mParts.push(`${formatCompactCount(bm.followers)} followers`);
      if (bm.play_count) mParts.push(`${formatCompactCount(bm.play_count)} plays`);
      if (bm.view_to_play_ratio_pct != null) mParts.push(`${bm.view_to_play_ratio_pct}% V/P (proxy public HTML)`);
      if (bm.reaction_rate_vs_play_pct != null) mParts.push(`${bm.reaction_rate_vs_play_pct}% reaction`);
      if (bm.comment_count != null) mParts.push(`${bm.comment_count} comments`);
      if (bm.asl_sec != null) mParts.push(`ASL ${bm.asl_sec}s`);
      if (bm.duration_s != null) mParts.push(`${Math.round(bm.duration_s)}s`);
      if (mParts.length) lines.push(`Số liệu thực chứng (public FB): ${mParts.join(" · ")}`);
    }
    if (ch.core_strength) lines.push(`Điểm mạnh lõi: ${ch.core_strength}`);
    lines.push(`Hook đặc trưng: ${ch.hook_signature || "—"}`);
    lines.push(`Bí kíp giữ chân: ${ch.retention_secret || "—"}`);
    lines.push(`Học gì áp cho Phú Quý / Tinh Mơ: ${ch.what_to_study || "—"}`);
    if (asArray(ch.applicable_for_pq).length) {
      lines.push(`Ý tưởng áp dụng: ${ch.applicable_for_pq.join(" · ")}`);
    }
    const samples = asArray(ch.sample_urls).filter((u) => isSafeExternalUrl(u));
    if (samples.length) {
      lines.push(`Clip/Kênh mẫu:`);
      samples.forEach((u, i) => lines.push(`  ${i + 1}. ${u}`));
    }
    if (ch.notes) lines.push(`Ghi chú thêm: ${ch.notes}`);
    return lines.join("\n");
  }

  async function loadFollowChannels(force = false) {
    if (state.followChannelsData && !force) return;
    if (state.followChannelsLoading) return;
    state.followChannelsLoading = true;
    state.followChannelsError = "";
    try {
      const res = await fetch("/api/angle-radar/follow-channels", { credentials: "same-origin" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = await res.json();
      if (!payload?.ok || !Array.isArray(payload.channels)) {
        throw new Error("Dữ liệu thư viện kênh follow không hợp lệ.");
      }
      state.followChannelsData = payload;
      state.followChannelsStorage = payload.storage || "static_fallback";
    } catch (err) {
      state.followChannelsError = err?.message || "Chưa tải được danh sách kênh follow.";
    } finally {
      state.followChannelsLoading = false;
      render();
    }
  }

  async function toggleFollowChannel(channel) {
    const nextFollowing = channel.is_following === false;
    try {
      const res = await fetch("/api/angle-radar/follow-channels", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_meta",
          id: channel.id,
          is_following: nextFollowing
        })
      });
      if (res.ok) {
        const payload = await res.json();
        if (payload?.channel && Array.isArray(state.followChannelsData?.channels)) {
          state.followChannelsData.channels = state.followChannelsData.channels.map((c) => (
            c.id === channel.id ? payload.channel : c
          ));
          state.followChannelsStorage = "d1_live";
        }
        delete state.followLocalOverrides[channel.id];
        saveFollowLocalState();
        render();
        return;
      }
      if (res.status !== 503) {
        const errPayload = await res.json().catch(() => ({}));
        state.followStatusMsg = `❌ Không cập nhật được trạng thái follow: ${errPayload.message || `HTTP ${res.status}`}`;
        state.followStatusTone = "err";
        render();
        return;
      }
    } catch {
      // Offline fallback below
    }
    state.followLocalOverrides[channel.id] = {
      ...(state.followLocalOverrides[channel.id] || {}),
      is_following: nextFollowing
    };
    saveFollowLocalState();
    state.followStatusMsg = "💾 Đã lưu trạng thái follow tạm trên trình duyệt (localStorage) — chưa đồng bộ D1.";
    state.followStatusTone = "warn";
    render();
  }

  async function submitNewFollowChannel(ev) {
    ev.preventDefault();
    if (state.followSaving) return;
    const f = state.followForm;
    const name = clean(f.name);
    const url = clean(f.url);
    if (name.length < 2) {
      state.followStatusMsg = "⚠️ Tên kênh tối thiểu 2 ký tự.";
      state.followStatusTone = "err";
      render();
      return;
    }
    if (!isSafeExternalUrl(url)) {
      state.followStatusMsg = "⚠️ Link kênh phải bắt đầu bằng https:// hợp lệ.";
      state.followStatusTone = "err";
      render();
      return;
    }
    const sampleUrls = clean(f.sample_urls)
      .split(/[\r\n,\s]+/u)
      .map((u) => u.trim())
      .filter((u) => isSafeExternalUrl(u));

    const body = {
      name,
      handle: clean(f.handle),
      url,
      market: f.market || "VN",
      platform: f.platform || "facebook",
      category: f.category || "comedy_viral_skits",
      tier: f.tier || "A",
      hook_signature: clean(f.hook_signature),
      retention_secret: clean(f.retention_secret),
      what_to_study: clean(f.what_to_study),
      sample_urls: sampleUrls,
      notes: clean(f.notes),
      is_following: true
    };

    state.followSaving = true;
    state.followStatusMsg = "⏳ Đang lưu kênh follow mới...";
    state.followStatusTone = "";
    render();

    const resetForm = () => {
      state.followForm = {
        name: "",
        handle: "",
        url: "",
        market: f.market || "VN",
        platform: f.platform || "facebook",
        category: f.category || "comedy_viral_skits",
        tier: "A",
        hook_signature: "",
        retention_secret: "",
        what_to_study: "",
        sample_urls: "",
        notes: ""
      };
    };

    let savedRemotely = false;
    let clientError = false;
    try {
      const res = await fetch("/api/angle-radar/follow-channels", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const payload = await res.json().catch(() => ({}));
      if (res.ok && payload?.channel) {
        if (Array.isArray(state.followChannelsData?.channels)) {
          state.followChannelsData.channels = [
            payload.channel,
            ...state.followChannelsData.channels.filter((c) => c.id !== payload.channel.id)
          ];
          state.followChannelsData.totalCount = payload.totalCount || state.followChannelsData.channels.length;
          state.followChannelsStorage = "d1_live";
        }
        resetForm();
        state.followAddFormOpen = false;
        state.followStatusMsg = `✅ Đã thêm kênh "${payload.channel.name}" vào Kho Follow (D1 live · tổng ${payload.totalCount || getMergedFollowChannels().length} kênh).`;
        state.followStatusTone = "ok";
        savedRemotely = true;
      } else if (res.status >= 400 && res.status < 500) {
        state.followStatusMsg = `❌ ${payload.message || payload.error || `HTTP ${res.status}`}`;
        state.followStatusTone = "err";
        clientError = true;
      }
    } catch {
      // Offline / network failure -> save locally below.
    } finally {
      state.followSaving = false;
    }

    if (savedRemotely || clientError) {
      render();
      return;
    }

    const localItem = {
      ...body,
      id: `local_${Date.now()}`,
      owner_seed: false,
      source_kind: "user_added",
      applicable_for_pq: [],
      sample_urls: sampleUrls.length ? sampleUrls : [url],
      created_at: Math.floor(Date.now() / 1000)
    };
    state.followLocalAdded = [localItem, ...asArray(state.followLocalAdded)];
    saveFollowLocalState();
    resetForm();
    state.followAddFormOpen = false;
    state.followStatusMsg = `💾 Offline / D1 chưa sẵn sàng: đã lưu tạm "${localItem.name}" vào localStorage trình duyệt.`;
    state.followStatusTone = "warn";
    render();
  }

  function renderFollowChannelCard(ch) {
    const mMeta = FOLLOW_MARKET_META[ch.market] || { label: ch.market, badge: ch.market, cls: "is-global" };
    const catMeta = FOLLOW_CATEGORY_MAP.get(ch.category);
    const isFollowing = ch.is_following !== false;
    const card = el("article", `ar-follow-card${ch.owner_seed ? " is-owner-seed" : ""}${ch.tier === "S" ? " is-tier-s" : ""}`);
    card.setAttribute("data-ar-follow-card", ch.id);

    const top = el("div", "ar-follow-card-top");
    const badges = el("div", "ar-follow-badges");
    if (ch.owner_seed) {
      badges.append(el("span", "ar-pill ar-follow-seed-badge", "⭐ Mẫu Chủ"));
    }
    if (ch.source_kind === "user_added") {
      badges.append(el("span", "ar-pill is-full", "👤 Tự thêm"));
    }
    badges.append(
      el("span", `ar-pill ar-follow-market ${mMeta.cls}`, mMeta.badge),
      el("span", `ar-pill ${ch.tier === "S" ? "is-full" : "is-partial"}`, `Tier ${ch.tier || "A"}`),
      el("span", "ar-tag", String(ch.platform || "other").toUpperCase())
    );
    if (catMeta) {
      badges.append(el("span", "ar-tag ar-follow-cat-tag", catMeta.shortLabel));
    }

    const followBtn = el(
      "button",
      `ar-follow-toggle${isFollowing ? " is-following" : ""}`,
      isFollowing ? "✓ Đang follow" : "+ Follow"
    );
    followBtn.type = "button";
    followBtn.setAttribute("aria-pressed", String(isFollowing));
    followBtn.addEventListener("click", () => toggleFollowChannel(ch));
    top.append(badges, followBtn);

    const heading = el("div", "ar-follow-heading");
    const titleRow = el("div", "ar-follow-title-row");
    titleRow.append(el("h3", "ar-follow-name", ch.name));
    if (ch.followers_label) {
      titleRow.append(el("span", "ar-follow-followers", ch.followers_label));
    }
    heading.append(
      titleRow,
      ch.handle ? el("span", "ar-follow-handle", ch.handle.startsWith("@") ? ch.handle : `@${ch.handle}`) : document.createTextNode("")
    );

    card.append(top, heading);

    // Verified FB public benchmark metrics strip (for 7 owner-seeded FB channels)
    const bm = ch.benchmark_metrics;
    if (bm && typeof bm === "object") {
      const mStrip = el("div", "ar-follow-metrics");
      const metricItems = [];
      if (bm.play_count) metricItems.push(`${formatCompactCount(bm.play_count)} plays`);
      else if (bm.video_view_count) metricItems.push(`${formatCompactCount(bm.video_view_count)} views`);
      if (bm.view_to_play_ratio_pct != null) metricItems.push(`${bm.view_to_play_ratio_pct}% V/P`);
      if (bm.reaction_rate_vs_play_pct != null) metricItems.push(`${Number(bm.reaction_rate_vs_play_pct).toFixed(2)}% react`);
      if (bm.comment_count != null) metricItems.push(`${formatNumber(bm.comment_count)} cmt`);
      if (bm.asl_sec != null) metricItems.push(`ASL ${bm.asl_sec}s`);
      if (bm.brand_integration_sec) {
        const pct = (bm.brand_integration_sec.split("=")[1] || "").trim().split(/\s+/u)[0];
        metricItems.push(`Collab ${pct || "10.1%"}`);
      }
      metricItems.forEach((txt) => mStrip.append(el("span", "ar-follow-metric-chip", txt)));
      card.append(mStrip);
    }

    // 3 practical learning lines
    const body = el("div", "ar-follow-lines");
    [
      ["Hook đặc trưng", ch.hook_signature || "—"],
      ["Bí kíp giữ chân", ch.retention_secret || "—"],
      ["Học gì áp cho Phú Quý / Tinh Mơ", ch.what_to_study || "—"]
    ].forEach(([label, val]) => {
      const row = el("div", "ar-follow-line");
      row.append(el("span", "ar-follow-line-label", label), el("p", "ar-follow-line-text", val));
      body.append(row);
    });
    if (ch.notes) {
      const noteRow = el("div", "ar-follow-line is-note");
      noteRow.append(el("span", "ar-follow-line-label", "Ghi chú riêng"), el("p", "ar-follow-line-text", ch.notes));
      body.append(noteRow);
    }
    card.append(body);

    // Applicable chips
    const apps = asArray(ch.applicable_for_pq).filter(Boolean);
    if (apps.length) {
      const chipRow = el("div", "ar-follow-apps");
      apps.slice(0, 3).forEach((a) => chipRow.append(el("span", "ar-tag", a)));
      card.append(chipRow);
    }

    // Footer actions: open channel + sample clip links + Copy Brief
    const foot = el("div", "ar-follow-foot");
    const linksWrap = el("div", "ar-follow-links");
    if (isSafeExternalUrl(ch.url)) {
      const openLink = el("a", "ar-btn is-primary ar-follow-open", "Mở kênh ↗");
      openLink.href = ch.url;
      openLink.target = "_blank";
      openLink.rel = "noopener noreferrer";
      linksWrap.append(openLink);
    }
    const sampleUrls = asArray(ch.sample_urls).filter((u) => isSafeExternalUrl(u) && u !== ch.url);
    sampleUrls.slice(0, 3).forEach((sUrl, idx) => {
      const isReel = /\/(?:reel|videos|watch)\//u.test(sUrl);
      const sLink = el("a", "ar-btn ar-follow-sample", `${isReel ? `Clip ${idx + 1}` : `Mẫu ${idx + 1}`} ↗`);
      sLink.href = sUrl;
      sLink.target = "_blank";
      sLink.rel = "noopener noreferrer";
      sLink.title = sUrl;
      linksWrap.append(sLink);
    });

    const copyBtn = el("button", "ar-btn ar-follow-copy", "📋 Copy Brief cho Content Director");
    copyBtn.type = "button";
    copyBtn.addEventListener("click", () => {
      const brief = buildFollowChannelBrief(ch);
      navigator.clipboard?.writeText(brief).then(() => {
        copyBtn.textContent = "✅ Đã chép Brief";
        setTimeout(() => { copyBtn.textContent = "📋 Copy Brief cho Content Director"; }, 1600);
      }).catch(() => {
        copyBtn.textContent = "⚠️ Không chép được";
      });
    });

    foot.append(linksWrap, copyBtn);
    card.append(foot);
    return card;
  }

  function populateFollowGrid(gridEl, countEl, allChannels) {
    const filtered = getFilteredFollowChannels(allChannels);
    gridEl.textContent = "";
    countEl.textContent = `Đang hiển thị ${filtered.length} / ${allChannels.length} kênh`;
    if (!filtered.length) {
      gridEl.append(el("div", "ar-pviral-empty ar-follow-empty", "Không tìm thấy kênh phù hợp bộ lọc hiện tại. Thử xóa từ khóa hoặc chuyển về Tất cả."));
      return;
    }
    filtered.forEach((ch) => gridEl.append(renderFollowChannelCard(ch)));
  }

  function renderFollowChannelsLibrarySection() {
    const panel = el("section", "ar-card ar-follow-library");
    panel.id = "followChannelsLibraryPanel";
    panel.setAttribute("data-ar-follow-library", "1");

    if (!state.followChannelsData && !state.followChannelsLoading && !state.followChannelsError) {
      loadFollowChannels(false);
    }

    const allChannels = getMergedFollowChannels();
    const totalCount = allChannels.length;
    const ownerSeedCount = allChannels.filter((c) => c.owner_seed).length;
    const marketCounts = {
      VN: allChannels.filter((c) => c.market === "VN").length,
      US: allChannels.filter((c) => c.market === "US").length,
      GLOBAL: allChannels.filter((c) => c.market === "GLOBAL").length
    };
    const catCounts = FOLLOW_CATEGORIES.reduce((acc, cat) => {
      acc[cat.id] = allChannels.filter((c) => c.category === cat.id).length;
      return acc;
    }, {});

    const head = el("div", "ar-card-head");
    const headText = el("div");
    const badgeRow = el("div", "ar-head-meta");
    badgeRow.append(
      el("span", "ar-pill is-full", `${totalCount} kênh · VN & US`),
      el("span", "ar-pill ar-follow-seed-badge", `⭐ ${ownerSeedCount} Kênh Mẫu Chủ Chọn`),
      el(
        "span",
        `ar-pill ${state.followChannelsStorage === "d1_live" ? "is-full" : ""}`,
        state.followChannelsStorage === "d1_live" ? "Live D1 Sync" : "Seed + Local"
      )
    );
    headText.append(
      badgeRow,
      el("h2", "", "📚 Kho Thư Viện Kênh Follow (US & VN)"),
      el(
        "p",
        "",
        "Tổng hợp các kênh thực chiến đã xác minh ở Việt Nam, Mỹ & Global — đầy đủ 7 mẫu Facebook của Chủ dự án (Sunhouse, Lê Tuấn Khang, Minh Cá Đuối, Xe Lầyy, Anh Mặt Vuông, Chính Nghĩa, Vũ Trụ Xà Lơ) kèm hook đặc trưng, bí kíp giữ chân và bài học áp dụng cho Phú Quý / Tinh Mơ."
      )
    );

    const addBtn = el(
      "button",
      `ar-btn is-primary ar-follow-add-btn`,
      state.followAddFormOpen ? "✕ Đóng form thêm kênh" : "+ Thêm Kênh Follow Mới"
    );
    addBtn.type = "button";
    addBtn.setAttribute("data-ar-follow-add-toggle", "1");
    addBtn.addEventListener("click", () => {
      state.followAddFormOpen = !state.followAddFormOpen;
      render();
    });
    head.append(headText, addBtn);
    panel.append(head);

    if (state.followChannelsLoading && !totalCount) {
      panel.append(el("p", "ar-muted", "⏳ Đang tải Kho Thư Viện Kênh Follow (US & VN)..."));
      return panel;
    }

    if (state.followChannelsError && !totalCount) {
      const errBox = el("div", "ar-ugc-status-box is-warn");
      errBox.append(el("p", "", `Chưa tải được thư viện kênh follow: ${state.followChannelsError}`));
      const retry = el("button", "ar-btn", "↻ Thử tải lại");
      retry.type = "button";
      retry.addEventListener("click", () => loadFollowChannels(true));
      errBox.append(retry);
      panel.append(errBox);
      return panel;
    }

    if (state.followStatusMsg) {
      const st = el(
        "div",
        `ar-ugc-status-box${state.followStatusTone === "err" || state.followStatusTone === "warn" ? " is-warn" : ""}`,
        state.followStatusMsg
      );
      st.setAttribute("role", "status");
      panel.append(st);
    }

    // Add New Channel Form
    if (state.followAddFormOpen) {
      const form = el("form", "ar-follow-form");
      form.setAttribute("data-ar-follow-form", "1");
      form.addEventListener("submit", submitNewFollowChannel);

      form.append(el("strong", "ar-follow-form-title", "➕ Thêm kênh follow mới vào thư viện (lưu D1, tự fallback localStorage khi offline)"));
      const grid = el("div", "ar-follow-form-grid");

      const mkInput = (labelText, key, placeholder, required = false) => {
        const lbl = el("label", "ar-ugc-field");
        lbl.append(el("span", "", required ? `${labelText} *` : labelText));
        const inp = document.createElement("input");
        inp.type = key === "url" ? "url" : "text";
        inp.className = "ar-ugc-input";
        inp.required = required;
        inp.placeholder = placeholder;
        inp.value = state.followForm[key] || "";
        inp.setAttribute("data-ar-follow-input", key);
        inp.addEventListener("input", (e) => { state.followForm[key] = e.target.value; });
        lbl.append(inp);
        return lbl;
      };

      const mkSelect = (labelText, key, options) => {
        const lbl = el("label", "ar-ugc-field");
        lbl.append(el("span", "", labelText));
        const sel = document.createElement("select");
        sel.className = "ar-ugc-input";
        sel.setAttribute("data-ar-follow-input", key);
        options.forEach(([val, txt]) => {
          const opt = document.createElement("option");
          opt.value = val;
          opt.textContent = txt;
          if (state.followForm[key] === val) opt.selected = true;
          sel.append(opt);
        });
        sel.addEventListener("change", (e) => { state.followForm[key] = e.target.value; });
        lbl.append(sel);
        return lbl;
      };

      grid.append(
        mkInput("Tên kênh", "name", "VD: Kênh Chảo Ngon VN", true),
        mkInput("Handle", "handle", "VD: @kenhchaongon"),
        mkInput("Link kênh (https://)", "url", "https://www.facebook.com/...", true),
        mkSelect("Thị trường", "market", [["VN", "Việt Nam (VN)"], ["US", "Mỹ (US)"], ["GLOBAL", "Global"]]),
        mkSelect("Nền tảng", "platform", [
          ["facebook", "Facebook"],
          ["tiktok", "TikTok"],
          ["youtube", "YouTube"],
          ["instagram", "Instagram"],
          ["douyin", "Douyin"],
          ["threads", "Threads"],
          ["other", "Khác"]
        ]),
        mkSelect("Nhóm Template", "category", FOLLOW_CATEGORIES.map((c) => [c.id, c.label])),
        mkSelect("Tier đánh giá", "tier", [["S", "Tier S (Ưu tiên cao)"], ["A", "Tier A"], ["B", "Tier B"]]),
        mkInput("Hook đặc trưng", "hook_signature", "Câu mở / hình ảnh dừng ngón 0–3s"),
        mkInput("Bí kíp giữ chân", "retention_secret", "Cấu trúc giữ retention / comment"),
        mkInput("Học gì áp cho Phú Quý / Tinh Mơ", "what_to_study", "Bài học áp dụng thực chiến"),
        mkInput("Link clip mẫu (cách nhau dấu phẩy)", "sample_urls", "https://www.facebook.com/reel/..."),
        mkInput("Ghi chú", "notes", "Lý do thêm / lưu ý bản quyền")
      );

      const submitRow = el("div", "ar-follow-form-actions");
      const saveBtn = el("button", "ar-btn is-primary", state.followSaving ? "⏳ Đang lưu..." : "💾 Lưu kênh vào thư viện");
      saveBtn.type = "submit";
      saveBtn.disabled = state.followSaving;
      const cancelBtn = el("button", "ar-btn", "Huỷ");
      cancelBtn.type = "button";
      cancelBtn.addEventListener("click", () => {
        state.followAddFormOpen = false;
        render();
      });
      submitRow.append(saveBtn, cancelBtn);
      form.append(grid, submitRow);
      panel.append(form);
    }

    // Honest observational note
    const caveatText = state.followChannelsData?.benchmarksNote ||
      "Số liệu Facebook của 7 mẫu Chủ dự án gửi trích xuất từ public logged-out HTML. Tỷ lệ V/P (video_view_count / play_count) là chỉ báo quan sát tham khảo, KHÔNG phải official Meta 3s ThruPlay.";
    const caveat = el("div", "ar-note-banner ar-follow-caveat");
    caveat.append(
      el("strong", "", "Lưu ý số liệu thực chứng: "),
      document.createTextNode(caveatText)
    );
    panel.append(caveat);

    // Filter rows
    const controls = el("div", "ar-follow-controls");

    const marketRow = el("div", "ar-follow-filter-row");
    marketRow.setAttribute("role", "group");
    marketRow.setAttribute("aria-label", "Lọc theo thị trường");
    marketRow.append(el("span", "ar-follow-filter-label", "Thị trường:"));
    [
      ["all", `Tất cả (${totalCount})`],
      ["VN", `Việt Nam (VN) (${marketCounts.VN})`],
      ["US", `Mỹ (US) (${marketCounts.US})`],
      ["GLOBAL", `Global (${marketCounts.GLOBAL})`]
    ].forEach(([key, label]) => {
      const btn = el("button", `ar-platform-tab${state.followMarketFilter === key ? " is-active" : ""}`, label);
      btn.type = "button";
      btn.setAttribute("data-ar-follow-market", key);
      btn.addEventListener("click", () => {
        state.followMarketFilter = key;
        render();
      });
      marketRow.append(btn);
    });

    const catRow = el("div", "ar-follow-filter-row");
    catRow.setAttribute("role", "group");
    catRow.setAttribute("aria-label", "Lọc theo 4 nhóm Template");
    catRow.append(el("span", "ar-follow-filter-label", "Nhóm Template:"));
    [
      ["all", `Tất cả (${totalCount})`],
      ...FOLLOW_CATEGORIES.map((c) => [c.id, `${c.label} (${catCounts[c.id] || 0})`])
    ].forEach(([key, label]) => {
      const btn = el("button", `ar-platform-tab${state.followCategoryFilter === key ? " is-active" : ""}`, label);
      btn.type = "button";
      btn.setAttribute("data-ar-follow-cat", key);
      btn.addEventListener("click", () => {
        state.followCategoryFilter = key;
        render();
      });
      catRow.append(btn);
    });

    const quickRow = el("div", "ar-follow-quick-row");
    const toggles = el("div", "ar-follow-toggles");
    const seedBtn = el(
      "button",
      `ar-platform-tab ar-follow-seed-toggle${state.followOwnerSeedOnly ? " is-active" : ""}`,
      `⭐ ${ownerSeedCount} Kênh Mẫu Chủ Chọn`
    );
    seedBtn.type = "button";
    seedBtn.setAttribute("data-ar-follow-owner-seed", "1");
    seedBtn.addEventListener("click", () => {
      state.followOwnerSeedOnly = !state.followOwnerSeedOnly;
      render();
    });

    const tierBtn = el(
      "button",
      `ar-platform-tab${state.followTierSOnly ? " is-active" : ""}`,
      `Tier S (${allChannels.filter((c) => c.tier === "S").length})`
    );
    tierBtn.type = "button";
    tierBtn.setAttribute("data-ar-follow-tier-s", "1");
    tierBtn.addEventListener("click", () => {
      state.followTierSOnly = !state.followTierSOnly;
      render();
    });
    toggles.append(seedBtn, tierBtn);

    const searchWrap = el("div", "ar-follow-search-wrap");
    const searchInput = document.createElement("input");
    searchInput.type = "search";
    searchInput.className = "ar-ugc-input ar-follow-search";
    searchInput.placeholder = "Tìm tên, handle, hook, kỹ thuật...";
    searchInput.value = state.followSearch;
    searchInput.setAttribute("aria-label", "Tìm kiếm kênh follow");
    searchInput.setAttribute("data-ar-follow-search", "1");

    const sortSelect = document.createElement("select");
    sortSelect.className = "ar-ugc-input ar-follow-sort";
    sortSelect.setAttribute("aria-label", "Sắp xếp danh sách kênh");
    [
      ["priority", "Ưu tiên: Mẫu Chủ & Tier S"],
      ["plays", "Lượt play thực chứng"],
      ["name", "Tên kênh A → Z"]
    ].forEach(([val, txt]) => {
      const opt = document.createElement("option");
      opt.value = val;
      opt.textContent = txt;
      if (state.followSort === val) opt.selected = true;
      sortSelect.append(opt);
    });
    sortSelect.addEventListener("change", (e) => {
      state.followSort = e.target.value;
      populateFollowGrid(gridEl, countEl, allChannels);
    });

    const countEl = el("span", "ar-follow-count");
    searchWrap.append(searchInput, sortSelect, countEl);
    quickRow.append(toggles, searchWrap);
    controls.append(marketRow, catRow, quickRow);
    panel.append(controls);

    const gridEl = el("div", "ar-follow-grid");
    gridEl.setAttribute("data-ar-follow-grid", "1");
    populateFollowGrid(gridEl, countEl, allChannels);
    searchInput.addEventListener("input", (e) => {
      state.followSearch = e.target.value;
      populateFollowGrid(gridEl, countEl, allChannels);
    });

    panel.append(gridEl);
    return panel;
  }

  function renderUnifiedViralLibrarySection(view, data, anglesForMatrix) {
    const card = el("section", "ar-card ar-pviral-card ar-unified-library");
    card.setAttribute("data-ar-product-viral", "");
    card.setAttribute("data-ar-unified-library", "1");

    const pv = state.productViralData;
    const prodName = pv?.product?.name || state.snapshot?.project?.name || "Sản phẩm đang mở";
    const monidClips = asArray(pv?.clips);
    const monidInfo = pv?.monid || { configured: false, source: "none" };
    const monidConfigured = Boolean(monidInfo.configured);
    const unifiedAll = buildUnifiedRadarItems(monidClips, view?.empty ? [] : asArray(view?.topAds), data);
    const freshCount = unifiedAll.filter((x) => x.isFreshCrawl).length;
    const latestCrawlEpoch = unifiedAll.reduce((m, x) => Math.max(m, Number(x.crawledAt || 0)), 0);

    const head = el("div", "ar-card-head");
    const titleWrap = el("div");
    titleWrap.append(
      el("span", "ar-pill is-full", `⚡ Thư Viện Hợp Nhất 6 Nền Tảng · ${unifiedAll.length} Clip & Top Ads Thật · Cập Nhật Mới Nhất: ${formatVnDate(latestCrawlEpoch, true) || data?.meta?.captured_at || "Hôm nay"}`),
      el("h2", "", `Kho Clip Viral & Top Ads Thật (Hợp Nhất): ${prodName}`),
      el(
        "p",
        "",
        "Gộp toàn bộ clip mới cào từ Monid.ai (6 nền tảng: TikTok · Douyin · IG Reels · FB Reels · YT Shorts · Threads) và Top Ads thắng thật vào 1 thư viện trực quan duy nhất — tự động đẩy bản mới cào lên đầu, hiển thị đầy đủ nội dung, phát clip trực tiếp ngay trong thẻ, kèm cả ngày đăng & ngày đi cào."
      )
    );

    const modeSwitch = el("div", "ar-pviral-modes");
    [
      { id: "mcp_neo_high", label: "🧠 MCP · CD Neo High + Taste Opus 5.5" },
      { id: "cloud_opus", label: "☁️ Cloud · CD Opus 5.5 → Sub-Agents" }
    ].forEach((m) => {
      const btn = el("button", `ar-pviral-mode-btn${state.productViralMode === m.id ? " is-active" : ""}`, m.label);
      btn.type = "button";
      btn.setAttribute("data-ar-pviral-mode", m.id);
      btn.addEventListener("click", () => {
        state.productViralMode = m.id;
        render();
      });
      modeSwitch.append(btn);
    });
    head.append(titleWrap, modeSwitch);
    card.append(head);

    if (state.projectId) {
      // Monid.ai 6-Platform Live Real-Metrics Crawler Box
      const monidBox = el("div", "ar-monid-box");
      monidBox.setAttribute("data-ar-monid-box", "1");

      const monidTop = el("div", "ar-monid-top");
      const monidTitleCol = el("div", "ar-monid-title-col");
      monidTitleCol.append(
        el(
          "span",
          `ar-pill ${monidConfigured ? "is-full" : "is-partial"}`,
          monidConfigured
            ? `🟢 Monid.ai Đã Kết Nối (${monidInfo.source === "vault" ? "AES-GCM Vault" : "Worker Secret"})${state.monidVerified === true ? " · Verified" : ""}`
            : "🔑 Chưa nối Monid.ai API Key"
        ),
        el("strong", "ar-monid-heading", "Cào Số Thật 6 Nền Tảng (TikTok · Douyin · IG · FB · YT Shorts · Threads)")
      );

      const monidKeyActions = el("div", "ar-monid-key-actions");
      const toggleKeyBtn = el(
        "button",
        "ar-btn",
        state.monidKeyPanelOpen || !monidConfigured ? "▲ Ẩn ô nhập Key" : "🔑 Đổi Monid API Key"
      );
      toggleKeyBtn.type = "button";
      toggleKeyBtn.addEventListener("click", () => {
        state.monidKeyPanelOpen = !state.monidKeyPanelOpen;
        render();
      });
      monidKeyActions.append(toggleKeyBtn);

      if (monidConfigured) {
        const testKeyBtn = el("button", "ar-btn", state.monidChecking ? "⏳ Đang kiểm tra..." : "🔄 Test Key");
        testKeyBtn.type = "button";
        testKeyBtn.disabled = state.monidChecking;
        testKeyBtn.setAttribute("data-ar-monid-check", "1");
        testKeyBtn.addEventListener("click", checkMonidStatus);
        monidKeyActions.append(testKeyBtn);
      }
      monidTop.append(monidTitleCol, monidKeyActions);
      monidBox.append(monidTop);

      if (!monidConfigured || state.monidKeyPanelOpen) {
        const keyRow = el("div", "ar-monid-key-row");
        const keyInp = document.createElement("input");
        keyInp.type = "password";
        keyInp.autocomplete = "off";
        keyInp.className = "ar-pviral-input ar-monid-key-input";
        keyInp.placeholder = "Dán monid_live_... từ app.monid.ai/api-keys (mã hóa AES-GCM trên server)";
        keyInp.value = state.monidKeyInput;
        keyInp.setAttribute("data-ar-monid-key-input", "1");
        keyInp.addEventListener("input", (e) => { state.monidKeyInput = e.target.value; });

        const saveKeyBtn = el(
          "button",
          "ar-btn is-primary",
          state.monidSavingKey ? "🔐 Đang mã hóa..." : "💾 Lưu Key Mã Hóa"
        );
        saveKeyBtn.type = "button";
        saveKeyBtn.disabled = state.monidSavingKey;
        saveKeyBtn.setAttribute("data-ar-monid-save-key", "1");
        saveKeyBtn.addEventListener("click", saveMonidApiKey);

        keyRow.append(keyInp, saveKeyBtn);
        monidBox.append(
          keyRow,
          el("div", "ar-monid-hint", "🔐 Key chỉ gửi qua HTTPS và mã hóa AES-GCM trong D1 Vault (không bao giờ trả ngược về trình duyệt). 0% markup (~$0.00015–$0.0014/lượt, trần bảo vệ $0.25/lần cào).")
        );
      }

      // 6-Platform Multi-Select Toggle Chips
      const platToggleRow = el("div", "ar-monid-plat-toggles");
      platToggleRow.setAttribute("data-ar-monid-platforms", "1");
      MONID_PLATFORM_ORDER.forEach((pid) => {
        const meta = getPlatformMeta(pid);
        const active = state.monidSelectedPlatforms.includes(pid);
        const chip = el("button", `ar-monid-plat-chip${active ? " is-selected" : ""}`, `${active ? "☑" : "☐"} ${meta.shortLabel}`);
        chip.type = "button";
        chip.setAttribute("data-ar-monid-plat", pid);
        chip.addEventListener("click", () => {
          if (state.monidSelectedPlatforms.includes(pid)) {
            state.monidSelectedPlatforms = state.monidSelectedPlatforms.filter((x) => x !== pid);
          } else {
            state.monidSelectedPlatforms = [...state.monidSelectedPlatforms, pid];
          }
          render();
        });
        platToggleRow.append(chip);
      });
      monidBox.append(platToggleRow);

      // Freshness Gate + Viral Threshold + Primary Monid Crawl CTA
      const monidFilters = el("div", "ar-monid-filters");

      const ageSel = document.createElement("select");
      ageSel.className = "ar-monid-select";
      ageSel.setAttribute("aria-label", "Giới hạn độ mới clip");
      ageSel.setAttribute("data-ar-monid-age", "1");
      [
        [30, "🗓️ Siêu mới: ≤ 30 ngày"],
        [60, "🗓️ Mới: ≤ 60 ngày"],
        [90, "🗓️ Chuẩn: ≤ 90 ngày (Chặn clip cũ)"],
        [180, "🗓️ Mở rộng: ≤ 180 ngày"]
      ].forEach(([days, label]) => {
        const opt = document.createElement("option");
        opt.value = String(days);
        opt.textContent = label;
        if (Number(state.monidMaxAgeDays) === days) opt.selected = true;
        ageSel.append(opt);
      });
      ageSel.addEventListener("change", (e) => { state.monidMaxAgeDays = Number(e.target.value) || 90; });

      const threshSel = document.createElement("select");
      threshSel.className = "ar-monid-select";
      threshSel.setAttribute("aria-label", "Ngưỡng view và tương tác viral");
      threshSel.setAttribute("data-ar-monid-threshold", "1");
      [
        ["high", "⚡ Viral Cao: View ≥ 50K · Like ≥ 2K"],
        ["mega", "🔥 Siêu Khủng: View ≥ 200K · Like ≥ 10K"],
        ["broad", "🔎 Mở rộng: View ≥ 20K · Like ≥ 1K"]
      ].forEach(([val, label]) => {
        const opt = document.createElement("option");
        opt.value = val;
        opt.textContent = label;
        if (state.monidThresholdPreset === val) opt.selected = true;
        threshSel.append(opt);
      });
      threshSel.addEventListener("change", (e) => { state.monidThresholdPreset = e.target.value; });

      const monidCrawlBtn = el(
        "button",
        "ar-btn is-primary ar-monid-crawl-btn",
        state.monidCrawling
          ? `⏳ Đang cào ${state.monidSelectedPlatforms.length} nền tảng qua Monid.ai...`
          : `🚀 Cào Số Thật ${state.monidSelectedPlatforms.length} Nền Tảng qua Monid.ai`
      );
      monidCrawlBtn.type = "button";
      monidCrawlBtn.disabled = state.monidCrawling || state.productViralBusy || !monidConfigured;
      monidCrawlBtn.setAttribute("data-ar-monid-crawl", "1");
      if (!monidConfigured) {
        monidCrawlBtn.title = "Dán và lưu Monid API Key (monid_live_...) trước khi bấm cào";
      }
      monidCrawlBtn.addEventListener("click", triggerMonidLiveCrawl);

      monidFilters.append(ageSel, threshSel, monidCrawlBtn);
      monidBox.append(monidFilters);

      if (state.monidLastSummary) {
        const s = state.monidLastSummary;
        const sumStrip = el("div", "ar-monid-summary");
        sumStrip.append(
          el("span", "ar-pill", `📊 Quét thật: ${s.totalScanned} clip`),
          el("span", "ar-pill is-full", `✅ Đạt mới & viral: ${s.totalPassed}`),
          el("span", "ar-pill is-gap", `🗓️ Loại quá cũ (>${s.maxAgeDays}d): ${s.totalRejectedOutdated}`),
          el("span", "ar-pill is-partial", `📉 Loại tương tác thấp: ${s.totalRejectedLowEngagement}`),
          el("span", "ar-pill", `💵 Chi phí: $${s.totalCostUsd.toFixed(4)}`)
        );
        monidBox.append(sumStrip);
      }

      card.append(monidBox);

      // Keyword & Deep Research controls bar
      const ctrlBar = el("div", "ar-pviral-controls");
      const kwWrap = el("div", "ar-pviral-kw-inputs");
      const enInp = document.createElement("input");
      enInp.type = "text";
      enInp.className = "ar-pviral-input";
      enInp.placeholder = "Từ khóa EN (IG · YT Shorts · Threads, VD: dry brushing bamboo)";
      enInp.value = state.productViralEnKw;
      enInp.addEventListener("input", (e) => { state.productViralEnKw = e.target.value; });

      const zhInp = document.createElement("input");
      zhInp.type = "text";
      zhInp.className = "ar-pviral-input";
      zhInp.placeholder = "Từ khóa ZH (Douyin, VD: 干刷 搓澡刷)";
      zhInp.value = state.productViralZhKw;
      zhInp.addEventListener("input", (e) => { state.productViralZhKw = e.target.value; });
      kwWrap.append(enInp, zhInp);

      const runBtn = el(
        "button",
        "ar-btn ar-pviral-run-btn",
        state.productViralBusy
          ? "⏳ Đang chạy Deep Research Agent..."
          : state.productViralMode === "mcp_neo_high"
            ? "🧠 Giao Agent MCP Deep Research"
            : "☁️ Giao Cloud Opus 5.5 Deep Research"
      );
      runBtn.type = "button";
      runBtn.disabled = state.productViralBusy || state.monidCrawling;
      runBtn.setAttribute("data-ar-pviral-run", "1");
      runBtn.addEventListener("click", triggerProductViralResearch);
      ctrlBar.append(kwWrap, runBtn);
      card.append(ctrlBar);

      if (state.productViralStatus) {
        card.append(el("div", `ar-import-status${state.productViralTone === "ok" ? " is-ok" : state.productViralTone === "err" ? " is-err" : ""}`, state.productViralStatus));
      }
    } else {
      card.append(el("p", "ar-muted", "Hãy chọn một dự án sản phẩm ở thanh trên cùng để cào thêm clip viral đích danh qua Monid.ai; bên dưới đang hiển thị kho Top Ads thắng thật đã nạp."));
    }

    // Unified Platform & Freshness Filter Pills
    const countByPlat = (pid) => unifiedAll.filter((x) => x.platform === pid).length;
    const platBar = el("div", "ar-pviral-plats");
    const platDefs = [
      { id: "all", label: `Tất cả (${unifiedAll.length})` },
      { id: "monid_live", label: `✨ Mới cào Monid (${freshCount})` },
      { id: "tiktok_vn", label: `TikTok (${countByPlat("tiktok_vn")})` },
      { id: "douyin", label: `Douyin (${countByPlat("douyin")})` },
      { id: "instagram_reels", label: `IG Reels (${countByPlat("instagram_reels")})` },
      { id: "facebook_reels", label: `FB Reels (${countByPlat("facebook_reels")})` },
      { id: "youtube_shorts", label: `YT Shorts (${countByPlat("youtube_shorts")})` },
      { id: "threads", label: `Threads (${countByPlat("threads")})` }
    ];
    platDefs.forEach((pd) => {
      const b = el("button", `ar-platform-tab${state.productViralPlatform === pd.id ? " is-active" : ""}`, pd.label);
      b.type = "button";
      b.addEventListener("click", () => {
        state.productViralPlatform = pd.id;
        state.galleryLimit = 16;
        render();
      });
      platBar.append(b);
    });

    // Unified Industry, Angle, Sort & Search Filters
    const galFilters = el("div", "ar-gallery-filters");

    const sortSel = document.createElement("select");
    sortSel.setAttribute("aria-label", "Sắp xếp thư viện clip");
    sortSel.setAttribute("data-ar-gallery-sort", "1");
    [
      ["newest_crawled", "🕒 Mới cào nhất (Ưu tiên mới update)"],
      ["win_fit", "🏆 Win / Fit cao nhất"],
      ["engagement", "❤️ Tương tác cao nhất"],
      ["newest_published", "📅 Ngày đăng mới nhất"]
    ].forEach(([val, lbl]) => sortSel.append(new Option(lbl, val)));
    sortSel.value = state.gallerySort;
    sortSel.addEventListener("change", () => {
      state.gallerySort = sortSel.value;
      state.galleryLimit = 16;
      render();
    });

    const indSelect = document.createElement("select");
    indSelect.setAttribute("aria-label", "Lọc theo ngành");
    indSelect.append(new Option("Tất cả ngành", "all"));
    const industries = [...new Set(unifiedAll.map((x) => clean(x.industry)).filter(Boolean))].sort();
    industries.forEach((ind) => indSelect.append(new Option(ind, ind)));
    indSelect.value = state.galleryIndustry;
    indSelect.addEventListener("change", () => {
      state.galleryIndustry = indSelect.value;
      state.galleryLimit = 16;
      render();
    });

    const angSelect = document.createElement("select");
    angSelect.setAttribute("aria-label", "Lọc theo 18 góc angle");
    angSelect.append(new Option("Tất cả 18 góc angle", "all"));
    asArray(anglesForMatrix).forEach((a) => angSelect.append(new Option(`${a.id} · ${a.short}`, a.id)));
    angSelect.value = state.galleryAngle;
    angSelect.addEventListener("change", () => {
      state.galleryAngle = angSelect.value;
      state.galleryLimit = 16;
      render();
    });

    const searchInput = document.createElement("input");
    searchInput.type = "search";
    searchInput.placeholder = "Tìm tiêu đề, nội dung, hashtag, @tác giả…";
    searchInput.value = state.gallerySearch;
    searchInput.setAttribute("aria-label", "Tìm kiếm thư viện clip hợp nhất");
    searchInput.addEventListener("input", () => {
      state.gallerySearch = searchInput.value;
      state.galleryLimit = 16;
      render();
    });

    galFilters.append(sortSel, indSelect, angSelect, searchInput);

    const unifiedToolbar = el("div", "ar-unified-toolbar");
    unifiedToolbar.append(platBar, galFilters);
    card.append(unifiedToolbar);

    const q = state.gallerySearch.trim().toLowerCase();
    const filteredItems = unifiedAll
      .filter((item) => {
        if (state.productViralPlatform === "monid_live" && !item.isFreshCrawl) return false;
        if (state.productViralPlatform !== "all" && state.productViralPlatform !== "monid_live" && item.platform !== state.productViralPlatform) return false;
        if (state.galleryIndustry !== "all" && item.industry !== state.galleryIndustry) return false;
        if (state.galleryAngle !== "all" && !item.angles.includes(state.galleryAngle)) return false;
        if (q) {
          const hay = `${item.title} ${item.contentNote} ${item.creatorHandle} ${item.industry} ${item.platform} ${item.angles.join(" ")}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (state.gallerySort === "win_fit") {
          return (b.scoreValue - a.scoreValue) || (b.crawledAt - a.crawledAt) || (b.likes - a.likes);
        }
        if (state.gallerySort === "engagement") {
          const engA = a.likes * 10 + a.views + a.shares * 25;
          const engB = b.likes * 10 + b.views + b.shares * 25;
          return (engB - engA) || (b.crawledAt - a.crawledAt);
        }
        if (state.gallerySort === "newest_published") {
          return (b.publishedAt - a.publishedAt) || (b.crawledAt - a.crawledAt) || (b.scoreValue - a.scoreValue);
        }
        // Default: newest_crawled — newly crawled Monid clips ALWAYS first, sorted by crawledAt desc then Fit/Win!
        if (a.isFreshCrawl !== b.isFreshCrawl) return a.isFreshCrawl ? -1 : 1;
        return (b.crawledAt - a.crawledAt) || (b.scoreValue - a.scoreValue) || (b.likes - a.likes);
      });

    if (!filteredItems.length) {
      const emptyBox = el("div", "ar-pviral-empty");
      emptyBox.append(
        el("strong", "", state.productViralLoading ? "Đang tải thư viện clip viral & Top Ads thật..." : "Không có clip nào khớp bộ lọc hiện tại."),
        el("p", "", "Thử đổi nền tảng/từ khóa hoặc bấm nút Cào Số Thật 6 Nền Tảng qua Monid.ai phía trên để nạp thêm clip mới nhất.")
      );
      card.append(emptyBox);
    } else {
      const galGrid = el("div", "ar-gallery-grid");
      galGrid.setAttribute("data-ar-gallery", "");

      filteredItems.slice(0, state.galleryLimit).forEach((item, cardIdx) => {
        const pMeta = getPlatformMeta(item.platform);
        const adCard = el("article", `ar-ad-card${item.isFreshCrawl ? " is-monid-fresh" : ""}`);
        adCard.setAttribute("data-ar-clip-card", item.uid);

        const media = renderUnifiedMediaStage(item, pMeta, cardIdx);

        const body = el("div", "ar-ad-body");
        const topPart = el("div", "ar-ad-top-part");
        topPart.append(el("p", "ar-ad-title", item.title));
        if (item.contentNote) {
          topPart.append(el("p", "ar-ad-excerpt", item.contentNote));
        }

        const tags = el("div", "ar-ad-tags");
        tags.append(el("span", `ar-platform-pill ${pMeta.badgeClass}`, pMeta.shortLabel));
        if (item.viralTier === "mega_viral") {
          tags.append(el("span", "ar-pill is-full", "🔥 MEGA VIRAL"));
        } else if (item.viralPass) {
          tags.append(el("span", "ar-pill is-partial", "⚡ HIGH VIRAL"));
        } else {
          tags.append(el("span", "ar-pill is-gap", "⛔ Tham khảo"));
        }
        if (item.industry && item.industry !== "Sản phẩm đang mở") {
          tags.append(el("span", "ar-tag", item.industry));
        }
        item.angles.forEach((code) => tags.append(el("span", "ar-tag", code)));
        if (item.creatorHandle) {
          tags.append(el("span", "ar-tag", `@${item.creatorHandle}`));
        }
        topPart.append(tags);

        // Explicit Crawl Date + Publish Date strip on EVERY card
        const dateRow = el("div", "ar-ad-dates");
        dateRow.setAttribute("data-ar-clip-dates", "1");
        dateRow.append(el("span", "ar-ad-date-pill is-crawl", `🕒 Cào: ${item.crawledLabel}`));
        if (item.publishedLabel || item.ageDays != null) {
          const pubText = item.publishedLabel && item.ageDays != null
            ? `📅 Đăng: ${item.publishedLabel} (${item.ageDays}d)`
            : item.publishedLabel
              ? `📅 Đăng: ${item.publishedLabel}`
              : `📅 ${item.ageDays === 0 ? "Hôm nay" : `${item.ageDays} ngày trước`}`;
          dateRow.append(el("span", "ar-ad-date-pill is-pub", pubText));
        }
        topPart.append(dateRow);

        const foot = el("div", "ar-ad-foot");
        const mParts = [];
        if (item.views > 0) mParts.push(`👁️ ${formatNumber(item.views)}`);
        if (item.likes > 0) mParts.push(`❤️ ${formatNumber(item.likes)}`);
        if (item.comments > 0) mParts.push(`💬 ${formatNumber(item.comments)}`);
        if (item.shares > 0) mParts.push(`🔁 ${formatNumber(item.shares)}`);
        if (item.engagementRate > 0) mParts.push(`ER ${item.engagementRate}%`);
        else if (item.ctr > 0) mParts.push(`CTR ${formatCtr(item.ctr)}`);
        foot.append(el("span", "ar-ad-metric-line", mParts.join(" · ") || "Chỉ mục thật"));

        const footActions = el("div", "ar-ad-foot-actions");
        const directCloneBtn = el("button", "ar-clone-mini-btn is-primary-mini", "🎬 Clone 1-1");
        directCloneBtn.type = "button";
        directCloneBtn.disabled = state.productViralBusy;
        directCloneBtn.addEventListener("click", () => {
          if (item.rawClip) {
            launchCloneFromProductViralClip(item.rawClip);
          } else {
            openStandaloneCloneStudio({
              adId: item.id,
              sourceUrl: item.sourceUrl,
              title: item.title,
              platform: item.platform,
              thumbUrl: item.coverUrl,
              durationS: item.durationS || 20,
              likes: item.likes,
              angleId: item.primaryAngleId,
              from: "angle_radar_unified_library"
            });
          }
        });
        footActions.append(directCloneBtn);

        if (item.rawAd) {
          const bpBtn = el("button", "ar-clone-mini-btn", "🧬 Blueprint");
          bpBtn.type = "button";
          bpBtn.addEventListener("click", () => {
            state.selectedCloneKey = `${item.platform}:${item.id}`;
            state.selectedCloneAd = item.rawAd;
            render();
            root.querySelector("[data-ar-clone-studio]")?.scrollIntoView({ behavior: "smooth", block: "start" });
          });
          footActions.append(bpBtn);
        }

        if (isSafeExternalUrl(item.sourceUrl)) {
          const link = el("a", "ar-ex-link", "Xem gốc ↗");
          link.href = item.sourceUrl;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          footActions.append(link);
        }
        foot.append(footActions);

        body.append(topPart, foot);
        adCard.append(media, body);
        galGrid.append(adCard);
      });

      card.append(galGrid);

      if (filteredItems.length > state.galleryLimit) {
        const moreRow = el("div", "ar-actions-row");
        const moreBtn = el("button", "ar-btn", `Xem thêm (${filteredItems.length - state.galleryLimit} clip còn lại)`);
        moreBtn.type = "button";
        moreBtn.addEventListener("click", () => {
          state.galleryLimit = Math.min(filteredItems.length, state.galleryLimit + 16);
          render();
        });
        moreRow.append(moreBtn);
        card.append(moreRow);
      }
    }

    const legacyLinks = asArray(unifiedAll._legacyUnverified);
    if (legacyLinks.length) {
      const legDet = document.createElement("details");
      legDet.className = "ar-pviral-queries ar-legacy-links";
      legDet.setAttribute("data-ar-legacy-links", String(legacyLinks.length));
      legDet.append(el("summary", "", `📎 ${legacyLinks.length} liên kết tham khảo cũ chưa có ảnh bìa & số đo thật (từ trước khi nối Monid.ai — đã ẩn khỏi lưới ảnh để tránh ô trống)`));
      const legList = el("ul", "ar-legacy-ul");
      legacyLinks.forEach((lk) => {
        const li = document.createElement("li");
        const pm = getPlatformMeta(lk.platform);
        li.append(el("span", `ar-platform-pill ${pm.badgeClass}`, pm.shortLabel), document.createTextNode(` ${lk.title} `));
        if (isSafeExternalUrl(lk.sourceUrl)) {
          const a = el("a", "ar-ex-link", "Mở link gốc ↗");
          a.href = lk.sourceUrl;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          li.append(a);
        }
        legList.append(li);
      });
      legDet.append(legList);
      card.append(legDet);
    }

    // Collapsible 4-platform research query blueprint
    if (pv?.queries?.platforms) {
      const qDet = document.createElement("details");
      qDet.className = "ar-pviral-queries";
      qDet.append(el("summary", "", "📋 Xem bộ Query Deep Research 4 nền tảng (tự sinh cho sản phẩm hiện tại)"));
      const qGrid = el("div", "ar-pviral-qgrid");
      PLATFORM_ORDER.forEach((pid) => {
        const entry = pv.queries.platforms[pid];
        if (!entry) return;
        const box = el("div", "ar-pviral-qbox");
        box.append(el("strong", "", `${entry.label} · ${entry.viralRule}`));
        const ul = document.createElement("ul");
        asArray(entry.queries).forEach((qItem) => ul.append(el("li", "", qItem)));
        box.append(ul);
        qGrid.append(box);
      });
      qDet.append(qGrid);
      card.append(qDet);
    }

    return card;
  }

  function renderCloneStudioSection() {
    const card = el("section", "ar-card ar-clone-studio");
    card.setAttribute("data-ar-clone-studio", "");

    const projMeta = state.cloneRecommendations?.project || null;
    const projName = projMeta?.name || state.snapshot?.project?.name || "Dự án đang mở";
    const head = el("div", "ar-card-head");
    const titleWrap = el("div");
    titleWrap.append(
      el("span", "ar-pill is-full", "Agent Team · Creative Director + Kongming + Video Reverse Engineer"),
      el("h2", "", `Đề xuất Angle thắng & Bóc tách Clone 100% cho ${projName}`),
      el("p", "", "Agent Team đọc dữ liệu 4 nền tảng (TikTok VN · Douyin · IG Reels · FB Reels) + ảnh nguồn thật S0 → chấm Fit Score → bóc tách từng frame/scene → khóa S0 & Deploy thành Final Concept đạt AHMC Gate.")
    );
    const headBtns = el("div", "ar-actions-row");
    const refreshBtn = el("button", "ar-btn is-primary", state.cloneLoading ? "⏳ Đang chấm lại…" : "↻ Chấm lại Fit Score");
    refreshBtn.type = "button";
    refreshBtn.dataset.arRefreshFit = "1";
    refreshBtn.disabled = state.cloneLoading;
    refreshBtn.addEventListener("click", () => loadCloneData(true));
    headBtns.append(refreshBtn);
    head.append(titleWrap, headBtns);
    card.append(head);

    // Viral Engagement Quality Gate Transparency Bar
    const ef = state.cloneRecommendations?.engagementFilter;
    if (ef) {
      const gateBar = el("div", "ar-note-banner");
      const gateText = el("div");
      gateText.append(
        el("strong", "", `🔥 Viral Engagement Gate ĐANG BẬT (${ef.megaViralCount || 0} MEGA VIRAL · ${ef.highViralCount || 0} HIGH VIRAL · đã loại ${ef.rejectedLowEngagement || 0} bài tương tác thấp): `),
        document.createTextNode("Chỉ chấm điểm & đề xuất bài có tương tác cao thật công khai (TikTok VN & Douyin ≥ 10.000 likes · IG Reels & FB Reels ≥ 5.000 likes). Mọi bài ẩn like hoặc tương tác thấp (như IG Reel 15 cmt) đều bị chặn tự động.")
      );
      gateBar.append(gateText);
      card.append(gateBar);
    }

    if (state.cloneActionMessage) {
      card.append(el("div", `ar-import-status${state.cloneActionTone === "ok" ? " is-ok" : state.cloneActionTone === "err" ? " is-err" : ""}`, state.cloneActionMessage));
    }

    if (!state.projectId) {
      card.append(el("p", "ar-muted", "Hãy chọn một dự án trong thanh tiêu đề phía trên để Agent Team tự động chấm Fit Score và bóc tách Clone Concept cho sản phẩm đó."));
      return card;
    }
    if (state.cloneError) {
      card.append(el("p", "ar-muted", state.cloneError));
    }

    const bpByKey = new Map(state.cloneBlueprints.map((b) => [`${b.sourcePlatform}:${b.sourceAdId}`, b]));
    const topAngles = asArray(state.cloneRecommendations?.topAngles);
    const recAds = asArray(state.cloneRecommendations?.recommendedAds);

    // Build cover lookup from all curated Top Ads + Monid live clips so every Angle chip, Clone Ad row & Inspector shows real visual thumbnails
    const coverByKey = new Map();
    const coverByUrl = new Map();
    const coverByAngle = new Map();
    const registerVisualCover = (platform, id, url, cover, angleIds = []) => {
      if (!isSafeThumb(cover)) return;
      const k = `${platform}:${String(id || "").trim()}`;
      if (id && !coverByKey.has(k)) coverByKey.set(k, cover);
      const uk = normalizeClipUrlKey(url);
      if (uk && !isGenericPortalUrlKey(uk) && !coverByUrl.has(uk)) coverByUrl.set(uk, cover);
      asArray(angleIds).filter(Boolean).forEach((aid) => {
        if (!coverByAngle.has(aid)) coverByAngle.set(aid, cover);
      });
    };
    asArray(state.productViralData?.clips).forEach((c) => {
      const cov = isSafeThumb(c.thumbProxyUrl) ? c.thumbProxyUrl : (isSafeThumb(c.thumbUrl) ? c.thumbUrl : "");
      registerVisualCover(c.platform || "tiktok_vn", c.id, c.sourceUrl, cov, [c.angleId]);
    });
    const allPlatformAds = [
      ...asArray(state.data?.top_ads),
      ...Object.entries(state.data?.platforms || {}).flatMap(([pid, pb]) => asArray(pb?.ads).map((a) => ({ ...a, platform: a.platform || pid })))
    ];
    allPlatformAds.forEach((a) => {
      registerVisualCover(adPlatform(a), a.id, a.ad_url, a.cover, [a.primary_angle_id, ...asArray(a.pos)]);
    });
    recAds.forEach((r) => {
      registerVisualCover(r.platform, r.ad_id, r.ad_url, r.cover, [r.primary_angle_id, ...asArray(r.angles)]);
    });
    const resolveVisualCover = (item) => {
      if (!item) return "";
      if (isSafeThumb(item.cover)) return item.cover;
      if (isSafeThumb(item.best_ad_cover)) return item.best_ad_cover;
      const k = `${item.platform || item.sourcePlatform || ""}:${String(item.ad_id || item.sourceAdId || item.id || "").trim()}`;
      if (coverByKey.has(k)) return coverByKey.get(k);
      const uk = normalizeClipUrlKey(item.ad_url || item.sourceAdUrl || "");
      if (uk && coverByUrl.has(uk)) return coverByUrl.get(uk);
      const aid = item.primary_angle_id || item.sourceAngleId || item.angle_id || "";
      if (aid && coverByAngle.has(aid)) return coverByAngle.get(aid);
      return "";
    };
    const buildVisualThumb = (coverUrl, altText, cls, badgeText = "") => {
      const wrap = el("div", cls);
      if (isSafeThumb(coverUrl)) {
        const img = document.createElement("img");
        img.src = coverUrl;
        img.alt = clean(altText, "Visual preview").slice(0, 80);
        img.loading = "lazy";
        img.decoding = "async";
        img.addEventListener("error", () => {
          img.remove();
          wrap.classList.add("is-fallback");
          wrap.append(el("span", "ar-thumb-fallback-tag", badgeText || "AD"));
        });
        wrap.append(img);
      } else {
        wrap.classList.add("is-fallback");
        wrap.append(el("span", "ar-thumb-fallback-tag", badgeText || "AD"));
      }
      if (badgeText) wrap.append(el("span", "ar-thumb-mini-badge", badgeText));
      return wrap;
    };

    // 1. Top Recommended Winning Angles strip (with visual sample thumbnail per Angle)
    if (topAngles.length) {
      const angStrip = el("div", "ar-clone-angles-strip");
      topAngles.slice(0, 6).forEach((ang) => {
        const angCover = resolveVisualCover(ang);
        const chip = el("div", `ar-clone-angle-chip${angCover ? " has-thumb" : ""}`);
        if (angCover) {
          chip.append(buildVisualThumb(angCover, ang.name || ang.angle_id, "ar-clone-angle-thumb", ang.angle_id));
        }
        const chipBody = el("div", "ar-clone-angle-body");
        chipBody.append(
          el("div", "ar-clone-angle-top", `${ang.angle_id} · Fit ${ang.product_fit_score}/100`),
          el("strong", "", ang.name),
          el("span", "ar-muted", `${ang.matched_ads_count} ad khớp · ${asArray(ang.platforms).map((p) => getPlatformMeta(p).shortLabel).join(" · ")}`)
        );
        chip.append(chipBody);
        angStrip.append(chip);
      });
      card.append(angStrip);
    }

    // 2. Cloneable Winning Ads Selector + Saved Blueprints
    const split = el("div", "ar-clone-split");
    const listCol = el("div", "ar-clone-list");
    listCol.append(el("h3", "ar-clone-subhead", `Top Ad thắng nên Clone (${recAds.length} đề xuất · ${state.cloneBlueprints.length} bản đã bóc tách)`));

    const combinedItems = [];
    const seenKeys = new Set();
    // Saved blueprints first (ONLY high-engagement verified blueprints!)
    state.cloneBlueprints.forEach((bp) => {
      const key = `${bp.sourcePlatform}:${bp.sourceAdId}`;
      seenKeys.add(key);
      const recMatch = recAds.find((r) => `${r.platform}:${r.ad_id}` === key);
      const bpLike = Number(bp.engagement?.likes || bp.blueprint?.source_ad?.like || recMatch?.like || 0);
      const bpViews = Number(bp.engagement?.views || bp.blueprint?.source_ad?.views || recMatch?.views || 0);
      const bpTier = bp.engagement?.tier || recMatch?.engagement_tier || (bpLike >= 25000 ? "mega_viral" : "high_viral");
      const bpTierLabel = bp.engagement?.tierLabel || recMatch?.engagement_label || (bpTier === "mega_viral" ? "🔥 MEGA VIRAL" : "⚡ HIGH VIRAL");
      const bpEngProof = bp.engagement?.engagementProof || recMatch?.engagement_proof || (bpLike > 0 ? `❤️ ${formatNumber(bpLike)} likes` : "");
      combinedItems.push({
        key,
        ad_id: bp.sourceAdId,
        platform: bp.sourcePlatform,
        title: bp.sourceAdTitle,
        ad_url: bp.sourceAdUrl,
        cover: resolveVisualCover({ platform: bp.sourcePlatform, ad_id: bp.sourceAdId, ad_url: bp.sourceAdUrl, cover: recMatch?.cover || bp.blueprint?.source_ad?.cover || "", primary_angle_id: bp.sourceAngleId }),
        primary_angle_id: bp.sourceAngleId,
        fit_score: bp.fitScore || recMatch?.fit_score || 90,
        win_index: bp.blueprint?.source_ad?.win_index || recMatch?.win_index || 0,
        like: bpLike,
        views: bpViews,
        engagement_tier: bpTier,
        engagement_label: bpTierLabel,
        engagement_proof: bpEngProof,
        why_it_fits: recMatch?.why_it_fits || [bpEngProof, bp.blueprint?.product_fit?.why_cloneable].filter(Boolean),
        s0_evidence_used: bp.blueprint?.product_fit?.s0_truth_mapping || recMatch?.s0_evidence_used || [],
        blueprint: bp
      });
    });
    recAds.forEach((r) => {
      const key = `${r.platform}:${r.ad_id}`;
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      combinedItems.push({ ...r, key, blueprint: bpByKey.get(key) || null });
    });

    if (state.selectedCloneAd && !seenKeys.has(state.selectedCloneKey)) {
      const ad = state.selectedCloneAd;
      combinedItems.unshift({
        key: state.selectedCloneKey,
        ad_id: ad.ad_id || ad.id,
        platform: adPlatform(ad),
        title: ad.title,
        ad_url: ad.ad_url,
        primary_angle_id: ad.primary_angle_id || asArray(ad.pos)[0] || "A9",
        fit_score: ad.fit_score || 78,
        win_index: ad.win_index || Math.round((ad.win || 0) * 100),
        why_it_fits: ad.why_it_fits || ["Được chọn trực tiếp từ Thư viện Top Ads"],
        s0_evidence_used: ad.s0_evidence_used || asArray(projMeta?.verifiedFeatures).slice(0, 2),
        blueprint: bpByKey.get(state.selectedCloneKey) || null
      });
    }

    combinedItems.slice(0, 12).forEach((item) => {
      const pMeta = getPlatformMeta(item.platform);
      const isSelected = state.selectedCloneKey === item.key;
      const itemCover = resolveVisualCover(item);
      const row = el("button", `ar-clone-item${isSelected ? " is-selected" : ""} has-thumb`);
      row.type = "button";
      row.addEventListener("click", () => {
        state.selectedCloneKey = item.key;
        state.selectedCloneAd = item;
        render();
      });
      const thumbEl = buildVisualThumb(itemCover, item.title || `Ad #${item.ad_id}`, "ar-clone-item-thumb", item.primary_angle_id || pMeta.shortLabel);
      const bodyEl = el("div", "ar-clone-item-body");
      const badges = el("div", "ar-clone-item-badges");
      badges.append(
        el("span", `ar-platform-pill ${pMeta.badgeClass}`, pMeta.shortLabel),
        el("span", "ar-pill is-full", `Fit ${item.fit_score}/100`),
        el("span", "ar-tag", item.primary_angle_id || "A9")
      );
      if (item.like > 0 || item.engagement_label) {
        const engTxt = item.like > 0
          ? `${item.engagement_tier === "mega_viral" ? "🔥" : "⚡"} ${formatNumber(item.like)} likes`
          : item.engagement_label;
        badges.append(el("span", `ar-pill ${item.engagement_tier === "mega_viral" ? "is-full" : "is-partial"}`, engTxt));
      }
      if (item.blueprint?.status === "deployed") {
        badges.append(el("span", "ar-pill is-full", `✅ Deployed → ${item.blueprint.deployedConceptId}`));
      } else if (item.blueprint) {
        badges.append(el("span", "ar-pill is-partial", "🧬 Đã bóc tách Frame"));
      }
      bodyEl.append(
        badges,
        el("p", "ar-clone-item-title", item.title || `Ad #${item.ad_id}`),
        el("span", "ar-muted", asArray(item.why_it_fits)[0] || "Phù hợp để clone cấu trúc 1:1")
      );
      row.append(thumbEl, bodyEl);
      listCol.append(row);
    });

    // 3. Frame-by-Frame Inspector Column
    const inspector = el("div", "ar-clone-inspector");
    const activeItem = combinedItems.find((x) => x.key === state.selectedCloneKey) || combinedItems[0] || null;
    if (!activeItem) {
      inspector.append(el("p", "ar-muted", "Chưa có dữ liệu đề xuất. Bấm 'Chấm lại Fit Score' để Agent Team quét 4 nền tảng."));
    } else if (activeItem.blueprint) {
      const bpWrap = activeItem.blueprint;
      const bp = bpWrap.blueprint || {};
      const pMeta = getPlatformMeta(bpWrap.sourcePlatform);
      const activeCover = resolveVisualCover(activeItem);
      const insHead = el("div", "ar-clone-ins-head");
      const insLead = el("div", "ar-clone-ins-lead");
      insLead.append(buildVisualThumb(activeCover, bpWrap.sourceAdTitle || activeItem.title, "ar-clone-ins-visual", activeItem.primary_angle_id || pMeta.shortLabel));
      const insTitle = el("div");
      insTitle.append(
        el("div", "ar-clone-item-badges", ""),
        el("h3", "", `Bản bóc tách 100% Frame-by-Frame · ${pMeta.label} #${bpWrap.sourceAdId}`),
        el("p", "ar-muted", `Nguồn gốc: "${bpWrap.sourceAdTitle}" · ${bp.authored_by || "Creative Director + Kongming"}`)
      );
      insLead.append(insTitle);
      const badgeHost = insTitle.firstChild;
      badgeHost.append(
        el("span", `ar-platform-pill ${pMeta.badgeClass}`, pMeta.label),
        el("span", "ar-pill is-full", `Fit ${bpWrap.fitScore}/100`),
        activeItem.like > 0 ? el("span", "ar-pill is-full", `${activeItem.engagement_tier === "mega_viral" ? "🔥 MEGA VIRAL" : "⚡ HIGH VIRAL"} · ❤️ ${formatNumber(activeItem.like)} likes`) : el("span", "ar-pill is-partial", "⚡ Viral Đã Kiểm"),
        el("span", "ar-pill", `${asArray(bp.scenes).length} scenes · ${bp.source_ad?.duration_s || 22}s`),
        el("span", `ar-pill ${bpWrap.status === "deployed" ? "is-full" : "is-partial"}`, bpWrap.status === "deployed" ? `✅ Đã Deploy → ${bpWrap.deployedConceptId}` : "🧪 Sẵn sàng Deploy AHMC")
      );

      const actBtns = el("div", "ar-actions-row");
      const deployBtn = el("button", "ar-btn is-primary", state.cloneActionBusy ? "Đang Deploy…" : (bpWrap.status === "deployed" ? `↻ Cập nhật Concept ${bpWrap.deployedConceptId}` : "🚀 Deploy thành Final Concept (AHMC Gate)"));
      deployBtn.type = "button";
      deployBtn.disabled = state.cloneActionBusy;
      deployBtn.dataset.arDeployClone = bpWrap.id;
      deployBtn.addEventListener("click", () => deployCloneBlueprint(bpWrap.id));
      actBtns.append(deployBtn);
      if (bpWrap.status === "deployed") {
        const jumpBtn = el("button", "ar-btn", `Mở Concept ${bpWrap.deployedConceptId} →`);
        jumpBtn.type = "button";
        jumpBtn.addEventListener("click", () => {
          const btn = document.querySelector('[data-studio-view-btn="export"]');
          if (btn) btn.click();
          setTimeout(() => {
            window.dispatchEvent(new CustomEvent("studio:focus-clip-step", {
              detail: { clipId: bpWrap.deployedConceptId, step: "step1_brief" }
            }));
          }, 120);
        });
        actBtns.append(jumpBtn);
      }
      if (isSafeExternalUrl(bpWrap.sourceAdUrl)) {
        const srcLink = el("a", "ar-btn", `Mở ad gốc ${pMeta.shortLabel} ↗`);
        srcLink.href = bpWrap.sourceAdUrl;
        srcLink.target = "_blank";
        srcLink.rel = "noopener noreferrer";
        actBtns.append(srcLink);
      }
      const openStandaloneBtn = el("button", "ar-btn", "🎬 Clone 1-1 ở Studio riêng →");
      openStandaloneBtn.type = "button";
      openStandaloneBtn.addEventListener("click", () => {
        openStandaloneCloneStudio({
          adId: bpWrap.sourceAdId || activeItem?.ad_id || "",
          sourceUrl: bpWrap.sourceAdUrl || activeItem?.ad_url || "",
          title: bp.source_ad?.title || activeItem?.title || "",
          platform: bpWrap.platform || activeItem?.platform || "",
          angleId: activeItem?.primary_angle_id || "",
          from: "angle_radar_blueprint"
        });
      });
      actBtns.append(openStandaloneBtn);
      insHead.append(insLead, actBtns);
      inspector.append(insHead);

      // Cinematography DNA 8-field grid
      const dna = bp.cinematography_dna || {};
      const dnaGrid = el("div", "ar-clone-dna-grid");
      [
        ["Visual Style", dna.visual_style],
        ["Color World", dna.color_world],
        ["Camera Energy", dna.camera_energy],
        ["Pacing", dna.pacing],
        ["Lighting Key", dna.lighting_key],
        ["Focal Depth", dna.focal_depth],
        ["Audio Mood", dna.audio_mood],
        ["Platform Fit", dna.platform_fit]
      ].forEach(([lbl, val]) => {
        const cell = el("div", "ar-stat-mini");
        cell.append(el("span", "", lbl), el("strong", "ar-clone-dna-val", val || "—"));
        dnaGrid.append(cell);
      });
      inspector.append(dnaGrid);

      // S0 Product Truth Lock + Forbidden Claims Filtered
      const fitBox = el("div", "ar-clone-truth-box");
      fitBox.append(
        el("strong", "", `🔒 Khóa sản phẩm thật S0 (${projName}): `),
        document.createTextNode(asArray(bp.product_fit?.s0_truth_mapping).join(" · ") || "—")
      );
      if (asArray(bp.product_fit?.forbidden_claims_filtered).length) {
        const warnLine = el("div", "ar-muted", `🛡️ Kongming lọc claim cấm: ${asArray(bp.product_fit.forbidden_claims_filtered).join(" · ")}`);
        fitBox.append(warnLine);
      }
      inspector.append(fitBox);

      // Scene-by-Scene Frame Breakdown Table
      const scWrap = el("div", "ar-matrix-wrap");
      const scTable = el("table", "ar-matrix-table ar-clone-scene-table");
      const scHead = document.createElement("thead");
      const scHeadTr = document.createElement("tr");
      ["Shot", "Giây · Vai trò", "Camera · Ánh sáng", "Frame gốc Winning Ad", `Clone 1:1 cho ${projName} (khóa S0)`, "On-screen & VO"].forEach((h) => scHeadTr.append(el("th", "", h)));
      scHead.append(scHeadTr);
      const scBody = document.createElement("tbody");
      asArray(bp.scenes).forEach((sc) => {
        const tr = document.createElement("tr");
        tr.append(
          el("td", "", `#${sc.shot_no}`),
          el("td", "", `${sc.t_start}–${sc.t_end}s · ${sc.role}`),
          el("td", "", `${sc.shot_type} · ${sc.camera_move} · ${sc.lighting}`),
          el("td", "", sc.original_frame_action),
          el("td", "", `${sc.cloned_product_action}${asArray(sc.reference_slots).length ? ` [S0 #${sc.reference_slots.join(",")}]` : ""}`),
          el("td", "", `📺 ${sc.on_screen_text_vi || "—"} | 🎙️ ${sc.spoken_vi || "—"}`)
        );
        scBody.append(tr);
      });
      scTable.append(scHead, scBody);
      scWrap.append(scTable);
      inspector.append(scWrap);
    } else {
      // Ad not yet deep-analyzed -> show visual preview + Agent Team Dispatch card
      const pMeta = getPlatformMeta(activeItem.platform);
      const activeCover = resolveVisualCover(activeItem);
      const preHead = el("div", "ar-clone-ins-lead");
      preHead.append(buildVisualThumb(activeCover, activeItem.title || `Ad #${activeItem.ad_id}`, "ar-clone-ins-visual", activeItem.primary_angle_id || pMeta.shortLabel));
      const preMeta = el("div");
      preMeta.append(
        el("h3", "", `Chuẩn bị bóc tách Frame-by-Frame · ${pMeta.label} #${activeItem.ad_id}`),
        el("p", "ar-detail-desc", `Ad nguồn: "${activeItem.title}" (Fit ${activeItem.fit_score}/100 · Góc ${activeItem.primary_angle_id})`),
        el("p", "ar-muted", `Lý do phù hợp SP: ${asArray(activeItem.why_it_fits).join(" · ") || "—"}`),
        el("p", "ar-muted", `Bằng chứng S0 sẽ khóa vào bản clone: ${asArray(activeItem.s0_evidence_used).join(" · ") || "—"}`)
      );
      preHead.append(preMeta);
      inspector.append(preHead);
      const actRow = el("div", "ar-actions-row");
      const dispatchBtn = el("button", "ar-btn is-primary", state.cloneActionBusy ? "Đang gửi Agent Team…" : "🤖 Giao Agent Team (CD + Kongming) bóc tách từng frame");
      dispatchBtn.type = "button";
      dispatchBtn.disabled = state.cloneActionBusy;
      dispatchBtn.addEventListener("click", () => dispatchCloneToAgentTeam(activeItem));
      actRow.append(dispatchBtn);
      const cloneStudioBtn = el("button", "ar-btn", "🎬 Clone 1-1 ở Studio riêng →");
      cloneStudioBtn.type = "button";
      cloneStudioBtn.addEventListener("click", () => {
        openStandaloneCloneStudio({
          adId: activeItem.ad_id || "",
          sourceUrl: activeItem.ad_url || "",
          title: activeItem.title || "",
          platform: activeItem.platform || "",
          thumbUrl: activeItem.cover || "",
          likes: activeItem.like || 0,
          angleId: activeItem.primary_angle_id || "",
          from: "angle_radar_inspector"
        });
      });
      actRow.append(cloneStudioBtn);
      if (isSafeExternalUrl(activeItem.ad_url)) {
        const link = el("a", "ar-btn", `Mở nguồn ${pMeta.shortLabel} ↗`);
        link.href = activeItem.ad_url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        actRow.append(link);
      }
      inspector.append(actRow);
    }

    split.append(listCol, inspector);
    card.append(split);
    return card;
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

    // 1.2 Latest Studio Update Quick-Jump Bar
    const latestBar = el("div", "ar-latest-bar");
    const latestCopy = el("div", "ar-latest-copy");
    latestCopy.append(
      el("span", "ar-pill is-full", "🔥 Cập nhật mới nhất · v0.60.0 · Cổng Duyệt Link Gốc Trước Khi Clone + Muse 2.0 Ext 15s/clip"),
      el("strong", "", "Đề xuất đa nền tảng (TikTok · Douyin · IG · FB · YouTube) theo Performance / CTR / Branding · Duyệt link gốc trước khi mở Clone 1-1 (chia 15s/clip giữ nét & đồng bộ nhân vật)")
    );
    const jumpActions = el("div", "ar-latest-actions");
    const followJumpBtn = el("button", "ar-btn", `📚 ${getMergedFollowChannels().length || 41} Kênh Follow (VN & US) ↓`);
    followJumpBtn.type = "button";
    followJumpBtn.addEventListener("click", () => {
      const target = document.getElementById("followChannelsLibraryPanel");
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    const jumpBtn = el("button", "ar-btn is-primary", "🧬 Mở Studio Clone 1-1 & 7 Giọng VieNeu →");
    jumpBtn.type = "button";
    jumpBtn.addEventListener("click", () => {
      openStandaloneCloneStudio({ from: "angle_radar_latest_bar" });
    });
    jumpActions.append(followJumpBtn, jumpBtn);
    latestBar.append(latestCopy, jumpActions);
    root.append(latestBar);

    const liveView = mergeMonidClipsIntoAngleView(view, state.productViralData?.clips);
    const fw = data.framework || {};
    const anglesForMatrix = liveView.empty ? baseAngles : asArray(liveView.angles);

    // 1.5 5-Platform Switcher Bar
    root.append(renderPlatformBar());

    // 1.6 Permanent Approve-Before-Clone Proposal Shortlist Gate
    root.append(renderProposalGateSection(state.productViralData?.clips));

    // 1.65 Plug-and-Play 8 UGC Concept Templates Studio ($0 Blueprint Compiler)
    root.append(renderUgcTemplateStudioSection());

    // 1.68 Curated US & VN Follow Channels Library (41+ verified channels + add new)
    root.append(renderFollowChannelsLibrarySection());

    // 1.7 Unified Visual Clip & Top Ads Library (Monid 6-Platform Live Crawl + Radar Top Ads in ONE gallery!)
    root.append(renderUnifiedViralLibrarySection(view, data, anglesForMatrix));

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

      // 3.5 Agent Team Winning-Ad Fit Recommender & 100% Clone Blueprint Studio
      root.append(renderCloneStudioSection());

      // 6. Interactive 18-Angle Chart + Clicked Angle Real Ads Inspector (LIVE merged with Monid.ai clips!)
      const chartCard = el("section", "ar-card");
      chartCard.setAttribute("data-ar-18-angle-chart", "1");
      const chartHead = el("div", "ar-card-head");
      const chartTitle = el("div");
      const monidCnt = Number(liveView.monidVerifiedCount || 0);
      const monidFreshTxt = liveView.latestMonidCrawlAt > 0
        ? `🕒 Cập nhật mới nhất: ${formatVnDate(liveView.latestMonidCrawlAt, true)} · +${monidCnt} clip mới cào Monid.ai`
        : `📊 Dữ liệu Benchmark thị trường (${formatNumber(liveView.rawAds)} ad)`;
      const activeProdLabel = state.productViralData?.product?.name || state.snapshot?.project?.name || "sản phẩm đang mở";
      chartTitle.append(
        el("span", `ar-pill ${monidCnt > 0 ? "is-full" : ""}`, monidFreshTxt),
        el("h2", "", `Biểu đồ 18 nhóm Angle thắng — ${activePlatformMeta.label}${monidCnt > 0 ? " + Clip Mới Cào Monid.ai" : ""}`),
        el("p", "", `Thống kê sức mạnh của 18 công thức mở đầu/kịch bản (Angle A1–A18) gộp từ kho Benchmark thị trường + ${monidCnt} clip vừa cào thực tế cho ${activeProdLabel}. Bấm 1 dòng bên trái để xem clip mẫu thật & chép brief góc đó.`)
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
      const scopeOpts = [
        ["all", `Thị trường + Mới cào`],
        ["beauty", "Beauty"]
      ];
      if (monidCnt > 0) {
        scopeOpts.unshift(["monid_live", `✨ Mới cào SP này (${monidCnt})`]);
      }
      scopeOpts.forEach(([key, label]) => {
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

      const effectiveScope = (state.scope === "monid_live" && monidCnt === 0) ? "all" : state.scope;
      const visibleAngles = anglesForMatrix
        .filter((a) => (state.coverageFilter === "all" ? true : a.coverage === state.coverageFilter))
        .filter((a) => (effectiveScope === "monid_live" ? Number(a.monid_count || 0) > 0 : effectiveScope === "beauty" ? Number(a.beauty_count || 0) > 0 : true))
        .slice()
        .sort((a, b) => {
          if (effectiveScope === "monid_live") return (b.monid_count || 0) - (a.monid_count || 0) || (b.monid_win_index || 0) - (a.monid_win_index || 0);
          if (effectiveScope === "beauty" && state.metric === "count") return (b.beauty_count || 0) - (a.beauty_count || 0);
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
          if (effectiveScope === "monid_live") return state.metric === "count" ? (a.monid_count || 0) : (a.monid_win_index || a.win_index || 0);
          if (state.metric === "count") return effectiveScope === "beauty" ? a.beauty_count || 0 : a.count || 0;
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
          effectiveScope === "monid_live"
            ? (state.metric === "count" ? (angle.monid_count || 0) : (angle.monid_win_index || angle.win_index || 0))
            : state.metric === "count"
              ? effectiveScope === "beauty"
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
            : state.metric === "top10_rate" && effectiveScope !== "monid_live"
              ? `${rawVal}%`
              : `${rawVal}`;

        const monidTagText = Number(angle.monid_count || 0) > 0 ? `+${angle.monid_count} mới` : (COVERAGE_LABELS[angle.coverage] || angle.coverage);
        row.append(
          el("span", "ar-bar-code", angle.id),
          el("span", "ar-bar-name", angle.name),
          track,
          el("span", "ar-bar-val", displayVal),
          el("span", `ar-pill ${Number(angle.monid_count || 0) > 0 ? "is-full" : `is-${angle.coverage || "full"}`}`, monidTagText)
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
          el("span", `ar-pill is-${selected.coverage || "full"}`, `${selected.id} · ${COVERAGE_LABELS[selected.coverage] || selected.coverage}${Number(selected.monid_count || 0) > 0 ? ` · ✨ +${selected.monid_count} clip Monid mới` : ""}`),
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
          [`Số ad (${activePlatformMeta.shortLabel})`, `${selected.count} (${selected.monid_count || 0} mới cào · ${selected.beauty_count} Beauty)`],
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

        const shownExamples = effectiveScope === "monid_live"
          ? asArray(selected.monid_examples)
          : asArray(selected.examples);
        const exList = el("div", "ar-detail-examples");
        exList.append(el("strong", "", `Ad & Clip thật tiêu biểu (${shownExamples.length}${Number(selected.monid_count || 0) > 0 ? ` · gồm ${selected.monid_count} clip mới cào Monid.ai` : ""})`));
        shownExamples.forEach((ex) => {
          const exPid = adPlatform(ex);
          const exP = getPlatformMeta(exPid);
          const exCard = el("article", `ar-ex-card${ex.isFreshCrawl ? " is-monid-ex" : ""}`);
          const thumb = el("div", "ar-ex-thumb");
          if (isSafeThumb(ex.cover)) {
            const img = document.createElement("img");
            img.src = ex.cover;
            img.alt = clean(ex.title, `Ad ${ex.id}`).slice(0, 80);
            img.loading = "eager";
            img.addEventListener("error", () => {
              img.remove();
              thumb.textContent = `${exP.shortLabel}\n${selected.id}`;
            });
            thumb.append(img);
          } else {
            thumb.textContent = `${exP.shortLabel}\n${selected.id}`;
          }

          const body = el("div", "ar-ex-body");
          body.append(el("p", "ar-ex-title", ex.title || `Ad #${ex.id}`));
          const meta = el("div", "ar-ex-meta");
          if (ex.isFreshCrawl) {
            meta.append(el("span", "ar-pill is-full", "✨ MỚI CÀO"));
          }
          meta.append(
            el("span", `ar-platform-pill ${exP.badgeClass}`, exP.shortLabel),
            el("span", "", ex.isFreshCrawl ? `🕒 Cào: ${ex.crawledLabel}${ex.publishedLabel ? ` · 📅 Đăng: ${ex.publishedLabel}` : ""}` : (ex.industry || "—")),
            el("span", "", `· ${formatNumber(ex.like)} like`),
            el("span", "", ex.views > 0 ? `· ${formatNumber(ex.views)} view` : `· CTR ${formatCtr(ex.ctr)}`),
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
    if (event.detail?.view === "angles") {
      loadData();
      loadCloneData();
      loadProductViralClips();
      loadUgcTemplatesCatalog();
      loadFollowChannels();
    }
  });
  window.addEventListener("workflow:snapshot", (event) => {
    const prevId = state.projectId;
    state.projectId = event.detail?.projectId || "";
    state.snapshot = event.detail?.snapshot || null;
    if (state.projectId && state.projectId !== prevId) {
      state.selectedCloneKey = "";
      state.selectedCloneAd = null;
      state.productViralData = null;
      loadCloneData(true);
      loadProductViralClips(true);
      loadUgcTemplatesCatalog(true, false);
    }
    if (state.data) render();
  });
  window.addEventListener("workflow:evg-handoffs", (event) => {
    if (event.detail?.projectId !== state.projectId) return;
    state.evgHandoffs = asArray(event.detail?.handoffs);
    if (state.data) render();
  });

  if (new URLSearchParams(location.search).get("view") === "angles") {
    state.projectId = new URLSearchParams(location.search).get("projectId") || "";
    loadData();
    loadFollowChannels();
    if (state.projectId) {
      loadCloneData();
      loadProductViralClips();
    }
  }
})();
