// Generated cleanly from verified research inputs (data/viral-follow-channels.json).
// Keep synchronized with data/viral-follow-channels.json (verified by tests/viral-follow-channels.test.mjs).

export const VIRAL_FOLLOW_CHANNELS_META = {
  "schema_version": "1.0.0",
  "updated_at": "2026-12-26T05:45:00Z",
  "total_channels": 41,
  "owner_seed_count": 7,
  "market_counts": {
    "VN": 23,
    "US": 16,
    "GLOBAL": 2
  },
  "category_counts": {
    "drama_storytelling": 10,
    "tvc_creative_ads": 9,
    "pro_product_intro": 9,
    "comedy_viral_skits": 13
  },
  "tier_counts": {
    "S": 36,
    "A": 5
  },
  "categories": [
    {
      "id": "drama_storytelling",
      "label": "🎬 Drama Siêu Cuốn",
      "shortLabel": "Drama Siêu Cuốn"
    },
    {
      "id": "tvc_creative_ads",
      "label": "📺 TVC Creative Ads",
      "shortLabel": "TVC Creative Ads"
    },
    {
      "id": "pro_product_intro",
      "label": "🛍️ Giới Thiệu SP (Sunhouse)",
      "shortLabel": "Giới Thiệu SP"
    },
    {
      "id": "comedy_viral_skits",
      "label": "😂 Hài · Giải Trí (Lê Tuấn Khang)",
      "shortLabel": "Hài · Giải Trí"
    }
  ],
  "benchmarks_note": "Số liệu Facebook của 7 mẫu Chủ dự án gửi (Sunhouse, Lê Tuấn Khang, Minh Cá Đuối, Xe Lầyy, Anh Mặt Vuông, Chính Nghĩa, Vũ Trụ Xà Lơ) trích xuất từ public logged-out HTML ngày 26/12/2026. Tỷ lệ V/P (video_view_count / play_count) là chỉ báo quan sát tham khảo, KHÔNG phải official Meta 3s ThruPlay. Các trường chưa công khai được bỏ trống/null, không suy đoán.",
  "cross_link_benchmarks": {
    "organic_vs_corporate_reaction_rate": {
      "sunhouse_01_pct": 0.138,
      "humor_group_min_pct": 1.592,
      "humor_group_max_pct": 2.895,
      "multiplier_range": "11.5x to 21.0x"
    },
    "organic_vs_corporate_comment_rate": {
      "sunhouse_01_pct": 0.002,
      "humor_group_min_pct": 0.019,
      "humor_group_max_pct": 0.069,
      "multiplier_range": "9.0x to 32.7x"
    },
    "view_to_play_ratio_ranking": [
      "05_chinhnghia: 58.3% (249.9s)",
      "06_vutruxalo: 50.9% (68.7s)",
      "03_xelayy: 46.3% (30.3s)",
      "04_anhmatvuong: 46.1% (39.4s)",
      "02_minhcaduoi: 44.2% (91.8s)",
      "07a_ltk_longchau: 38.1% (217.1s)",
      "01_sunhouse: 31.3% (64.7s)"
    ],
    "creative_formulas_for_phu_quy_and_tinh_mo": [
      "F1_Honest_World_3_Beats (tu 05_chinhnghia): 'Nhan vien ban chao/luoc o the gioi noi that' — 45-60s + sticky banner tren dau.",
      "F2_Talking_Object_Old_vs_New (tu 03_xelayy): 'Chao cu bong troc / Luoc nhua gay rang tam su voi ban moi' — 25-35s, $0 quay that.",
      "F3_Linguistic_Pun_Sketch (tu 04_anhmatvuong): 1 choi chu tieng Viet sach + 2 goc OTS + physical button cuoi — 30-40s, ASL ~2s.",
      "F4_LTK_80_10_10_Family_Twist (tu 07a/07b/07c): 80% hanh dong phi ly + Visual-Audio dissonance -> 10% tra loi hoai nghi bang S0 that -> 10% twist cuoi cuoi nhe — 60-90s.",
      "F5_Cost_Per_Year_Math_Trap (tu 06_vutruxalo - ban sach phap ly): 'Bai toan lo/lai 3 nam' khien nguoi xem nham tinh & tranh luan comment — 40-55s.",
      "F6_Sunhouse_Proof_Pack_Vertical (tu 01_sunhouse): Ghep 4-6s bang chung vat lieu (3D/wipe/demo nhiet) 9:16 vao giua F1..F5 de chot Trust!"
    ]
  }
};

export const VIRAL_FOLLOW_CHANNELS_SEED = [
  {
    "id": "vn_vtv_giai_tri",
    "name": "VTV Giải Trí Official",
    "handle": "@VTVGiảiTríOfficial",
    "market": "VN",
    "platform": "youtube",
    "url": "https://www.youtube.com/@VTVGiảiTríOfficial",
    "category": "drama_storytelling",
    "tier": "S",
    "core_strength": "Kho trích đoạn phim truyền hình quốc dân Việt Nam với xung đột gia đình, mẹ chồng nàng dâu, ngoại tình và đạo lý đời thường cực mạnh.",
    "hook_signature": "Mở thẳng vào câu thoại đối đầu hoặc cảnh bật khóc/vạch mặt có phụ đề tâm điểm ngay giây đầu tiên.",
    "retention_secret": "Cắt đúng đỉnh mâu thuẫn chưa phân thắng bại (open loop) buộc người xem cãi nhau dưới bình luận và bấm xem tập tiếp theo.",
    "what_to_study": "Cách cắt trích đoạn 60–120s từ drama dài thành clip đứng độc lập vẫn đủ cao trào, cùng nhịp xưng hô đời thật miền Bắc/Nam.",
    "applicable_for_pq": [
      "micro-drama gia đình Việt",
      "kịch bản xung đột đời thường Tinh Mơ",
      "hook mở màn đối thoại 2 phe"
    ],
    "sample_urls": [
      "https://www.youtube.com/@VTVGiảiTríOfficial"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "vn_faptv",
    "name": "FAPTV",
    "handle": "@FAPtv2014",
    "market": "VN",
    "platform": "youtube",
    "url": "https://www.youtube.com/@FAPtv2014",
    "category": "drama_storytelling",
    "tier": "S",
    "core_strength": "Tổ hợp phim ngắn/sitcom học đường và tình cảm đời sống hàng đầu Việt Nam, xây dựng tuyến nhân vật quen mặt tạo độ trung thành series cực cao.",
    "hook_signature": "Tình huống hiểu lầm đời thường bùng phát nhanh trong 5 giây đầu kèm nhịp thoại trẻ, bén, dễ đồng cảm.",
    "retention_secret": "Xen kẽ mảng miếng hài giải tỏa căng thẳng trước khi đẩy vào cú twist tình cảm, giữ đường cong retention ổn định suốt tập dài.",
    "what_to_study": "Cách lồng ghép nhãn hàng tài trợ ngay trong tình huống phim ngắn (brand integration) mà khán giả vẫn xem hết không bỏ đi.",
    "applicable_for_pq": [
      "branded micro-drama 60–120s",
      "tuyến nhân vật định kỳ nhiều tập",
      "chèn sản phẩm tự nhiên không phản cảm"
    ],
    "sample_urls": [
      "https://www.youtube.com/@FAPtv2014"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "vn_gay_tv",
    "name": "Gãy TV",
    "handle": "@gaytv2025",
    "market": "VN",
    "platform": "youtube",
    "url": "https://www.youtube.com/@gaytv2025",
    "category": "drama_storytelling",
    "tier": "A",
    "core_strength": "Tiểu phẩm và phim ngắn gần gũi về tình yêu, gia đình và những tình huống trớ trêu đời sống hằng ngày dễ tạo đồng cảm đại chúng.",
    "hook_signature": "Đặt mâu thuẫn vợ chồng/bạn bè quen thuộc thành câu hỏi trực diện ngay đầu clip khiến người xem thấy mình trong đó.",
    "retention_secret": "Chuyển cảnh nhanh giữa các góc phản ứng và kết bài có cú lật nhẹ mang tính nhân văn hoặc châm biếm vừa phải.",
    "what_to_study": "Cấu trúc kịch bản ít bối cảnh, ít diễn viên nhưng vẫn giàu cảm xúc — tối ưu chi phí quay thật lẫn sản xuất AI.",
    "applicable_for_pq": [
      "drama ngắn bối cảnh 1 phòng/nhà bếp",
      "kịch bản cặp đôi vợ chồng VN",
      "Series ngắn 3–5 tập giữ follow"
    ],
    "sample_urls": [
      "https://www.youtube.com/@gaytv2025"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "vn_ve_ke_chuyen",
    "name": "Vẽ Kể Chuyện - Thủy Tiên Thư Pháp",
    "handle": "@thuytienthuphap",
    "market": "VN",
    "platform": "tiktok",
    "url": "https://www.tiktok.com/@thuytienthuphap",
    "category": "drama_storytelling",
    "tier": "A",
    "core_strength": "Kết hợp thủ pháp vẽ tay/thư pháp trực quan với kể chuyện cảm xúc nhân văn — biến thị giác thành nam châm giữ mắt xem đến nét cuối.",
    "hook_signature": "Nét cọ đầu tiên chạy ngay từ khung 0 kèm giọng kể chậm rãi giàu nội lực đặt ra câu hỏi về tình cảm/bài học sống.",
    "retention_secret": "Hiệu ứng Zeigarnik thị giác: khán giả không thể lướt đi khi bức tranh/dòng chữ thư pháp mới vẽ được một nửa.",
    "what_to_study": "Kỹ thuật giữ chân bằng quá trình hoàn thiện vật thể (visual progress loop) kết hợp câu chuyện chạm tim người lớn tuổi và gia đình.",
    "applicable_for_pq": [
      "brand storytelling giàu cảm xúc Tinh Mơ",
      "visual progress loop 30–45s",
      "tệp khách hàng gia đình & quà tặng"
    ],
    "sample_urls": [
      "https://www.youtube.com/channel/UCSMf2fyMnHTkD51ZWj8TuwQ",
      "https://www.facebook.com/thuphapthuytien"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "vn_khoai_lang_thang",
    "name": "Khoai Lang Thang",
    "handle": "@KhoaiLangThang",
    "market": "VN",
    "platform": "youtube",
    "url": "https://www.youtube.com/@KhoaiLangThang",
    "category": "drama_storytelling",
    "tier": "S",
    "core_strength": "Bậc thầy documentary storytelling đời thường và ẩm thực vùng miền Việt Nam với năng lượng tử tế, ấm áp và mức độ tin cậy khán giả rất cao.",
    "hook_signature": "Góc nhìn chân thật ngay tại hiện trường với con người địa phương cười hiền, màu sắc tự nhiên và lời dẫn thân tình không gồng.",
    "retention_secret": "Cấu trúc hành trình khám phá từng lớp (gặp người → nghe chuyện → cùng làm/nếm thử) tạo sự gắn bó cảm xúc bền bỉ.",
    "what_to_study": "Cách tạo uy tín không cần drama ồn ào: quay thật ánh sáng tự nhiên, tôn trọng nhân vật đời thường và nhịp thoại ấm.",
    "applicable_for_pq": [
      "brand documentary nguồn gốc nguyên liệu tự nhiên",
      "câu chuyện xưởng sản xuất/làng nghề Tinh Mơ",
      "trust content không ép bán"
    ],
    "sample_urls": [
      "https://www.facebook.com/KhoaiLangThang"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "vn_dien_may_xanh",
    "name": "Điện máy XANH",
    "handle": "@dienmay",
    "market": "VN",
    "platform": "youtube",
    "url": "https://www.youtube.com/@dienmay",
    "category": "tvc_creative_ads",
    "tier": "S",
    "core_strength": "Tượng đài TVC viral đại chúng Việt Nam nhờ công thức âm thanh lặp ám ảnh (earworm) và tạo hình táo bạo phủ sóng toàn quốc thành meme.",
    "hook_signature": "Hình ảnh tương phản cực mạnh + giai điệu jingle ngắn đánh thẳng vào nhận thức trong 2 giây đầu tiên.",
    "retention_secret": "Lặp lại cấu trúc đơn giản đến mức khán giả vừa bật cười vừa nhớ cứng tên thương hiệu và ngành hàng (không thể Swap-Logo).",
    "what_to_study": "Cách biến ngành hàng khô khan (điện máy, gia dụng) thành tài sản văn hóa đại chúng được chia sẻ tự nhiên miễn phí.",
    "applicable_for_pq": [
      "jingle/mnemonic âm thanh cho chiến dịch sale",
      "TVC táo bạo chống nhầm lẫn thương hiệu",
      "campaign Tết/siêu sale MT & sàn"
    ],
    "sample_urls": [
      "https://www.youtube.com/@dienmay"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "vn_bitis_official",
    "name": "Biti's Official",
    "handle": "@BitisOfficial",
    "market": "VN",
    "platform": "youtube",
    "url": "https://www.youtube.com/@BitisOfficial",
    "category": "tvc_creative_ads",
    "tier": "S",
    "core_strength": "Case study số 1 Việt Nam về storytelling thương hiệu dài hạn gắn liền với insight văn hóa gia đình qua chuỗi MV 'Đi Để Trở Về'.",
    "hook_signature": "Chạm thẳng nghịch lý cảm xúc của người trẻ Việt (đi xa khám phá nhưng Tết lại chỉ muốn về nhà) ngay mở đầu.",
    "retention_secret": "Gắn kết sản phẩm như nhân chứng hành trình sống thay vì đọc thông số kỹ thuật, thúc đẩy share cảm xúc trên Facebook/Zalo/TikTok.",
    "what_to_study": "Quy trình biến 1 insight văn hóa bền vững thành nền tảng chiến dịch lặp lại nhiều năm không bao giờ cũ.",
    "applicable_for_pq": [
      "TVC cảm xúc mùa Tết / quà tặng gia đình",
      "xây Big Idea vượt khỏi tính năng sản phẩm",
      "brand building Tinh Mơ & Phú Quý"
    ],
    "sample_urls": [
      "https://www.youtube.com/@BitisOfficial"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "vn_momo_official",
    "name": "MoMo Official",
    "handle": "@MoMoOfficial",
    "market": "VN",
    "platform": "youtube",
    "url": "https://www.youtube.com/@MoMoOfficial",
    "category": "tvc_creative_ads",
    "tier": "S",
    "core_strength": "Biến các chủ đề khô khan như tài chính cá nhân, lì xì, thanh toán thành phim ngắn và TVC dí dỏm, bắt trend sát đời sống Gen Z & văn phòng.",
    "hook_signature": "Tái hiện tình huống khó xử chuyện tiền nong đời thật bằng tiết tấu sitcom nhanh và màu thương hiệu đồng nhất.",
    "retention_secret": "Giữ thông điệp hành động đơn giản (một chạm) lồng trong khoảnh khắc bật cười giải quyết rắc rối.",
    "what_to_study": "Cách sản xuất TVC theo cụm micro-asset cắt ra được nhiều hook ngắn 15s cho TikTok/Reels từ cùng một ý tưởng lớn.",
    "applicable_for_pq": [
      "quảng cáo combo tiết kiệm / ưu đãi sàn",
      "hài công sở & gia đình ngắn 15–30s",
      "biến lợi ích nhàm chán thành trò đùa dễ share"
    ],
    "sample_urls": [
      "https://www.youtube.com/@MoMoOfficial"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "vn_mirinda_vn",
    "name": "Mirinda Việt Nam",
    "handle": "@mirindavietnam",
    "market": "VN",
    "platform": "youtube",
    "url": "https://www.youtube.com/@mirindavietnam",
    "category": "tvc_creative_ads",
    "tier": "A",
    "core_strength": "Chuyên gia TVC hài hước mùa lễ hội ('Chuyện cũ bỏ qua'), dùng năng lượng vui nhộn để giải tỏa mâu thuẫn nhỏ hằng ngày của người Việt.",
    "hook_signature": "Mở bằng cảnh cự cãi lặt vặt cực quen (hàng xóm, họ hàng, bạn bè) rồi phá băng bằng cú xoay vui bất ngờ.",
    "retention_secret": "Tạo cụm từ khóa cửa miệng tích cực khiến người xem muốn tag thẳng bạn bè/người thân để làm hòa hoặc trêu chọc.",
    "what_to_study": "Cơ chế chuyển hóa căng thẳng đời thường thành năng lượng vui và lời kêu gọi share/tag bạn bè tự nhiên.",
    "applicable_for_pq": [
      "chiến dịch viral mùa Tết / dọn nhà đầu năm",
      "hook mâu thuẫn nhỏ → giải quyết vui vẻ",
      "kích thích tag/DM share"
    ],
    "sample_urls": [
      "https://www.youtube.com/@mirindavietnam"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "vn_sunhouse_group",
    "name": "SUNHOUSE GROUP",
    "handle": "@SUNHOUSEGROUPCHANNEL",
    "market": "VN",
    "platform": "youtube",
    "url": "https://www.youtube.com/@SUNHOUSEGROUPCHANNEL",
    "category": "pro_product_intro",
    "tier": "S",
    "core_strength": "Chuẩn mực số 1 Việt Nam về video giới thiệu sản phẩm gia dụng & thiết bị nhà bếp: kết hợp TVC công năng chuyên nghiệp, cảnh nấu món Việt hấp dẫn và niềm tin thương hiệu quốc dân.",
    "hook_signature": "Hero shot sản phẩm bóng sạch trong căn bếp gia đình Việt kèm hành động nấu nướng sống động (xèo dầu, chiên vàng giòn, mở nắp nồi chiên).",
    "retention_secret": "Đi từ nỗi lo bếp núc hằng ngày sang bằng chứng trực quan từng lớp vật liệu (chảo Ultra Titanium, nồi chiên không dầu), giữ nhịp rõ ràng dễ hiểu cho cả mẹ nội trợ lẫn người mua trẻ.",
    "what_to_study": "Cấu trúc cân bằng giữa hình ảnh thương mại cao cấp (macro vật liệu/món ăn), thông điệp gia đình Việt và CTA đa kênh (YT/FB/TikTok Shop).",
    "applicable_for_pq": [
      "chuẩn mẫu giới thiệu nồi chảo/gia dụng Phú Quý",
      "video hero sản phẩm trên sàn TMĐT & MT",
      "demo công năng kết hợp bối cảnh bếp Việt thật"
    ],
    "sample_urls": [
      "https://www.facebook.com/reel/1164750093201547",
      "https://www.facebook.com/sunhouse.com.vn",
      "https://www.tiktok.com/@sunhouse.official"
    ],
    "owner_seed": true,
    "source_kind": "verified_seed",
    "benchmark_metrics": {
      "source": "fb_public_html_2026_12_26",
      "sample_title": "CHẢO INOX NGUYÊN KHỐI - AN TOÀN BỀN BỈ CHO MỌI BỮA ĂN (INxxM19 / Sunhouse Healthy IN28M19)",
      "sample_url": "https://www.facebook.com/reel/1164750093201547",
      "canonical_url": "https://www.facebook.com/sunhouse.com.vn/videos/1164750093201547/",
      "upload_date": "2026-12-22",
      "duration_s": 64.67,
      "aspect_ratio": "16:9_landscape",
      "play_count": 615924,
      "video_view_count": 192746,
      "view_to_play_ratio_pct": 31.3,
      "reaction_count": 847,
      "reaction_rate_vs_play_pct": 0.138,
      "comment_count": 13,
      "comment_rate_vs_play_pct": 0.002,
      "asl_sec": 4.04,
      "lufs_i": -14.1,
      "note": "Video TVC 16:9 chính hãng (mid/bottom-funnel product proof). Reaction/comment thấp phù hợp mẫu corporate hoặc paid boost; nên bọc thêm hook 0–3s dọc 9:16."
    }
  },
  {
    "id": "vn_elmich_official",
    "name": "Elmich Vietnam",
    "handle": "@elmichofficial",
    "market": "VN",
    "platform": "youtube",
    "url": "https://www.youtube.com/@elmichofficial",
    "category": "pro_product_intro",
    "tier": "S",
    "core_strength": "Định vị gia dụng cao cấp chuẩn châu Âu bằng hình ảnh sạch sáng, nhấn mạnh an toàn sức khỏe gia đình, vật liệu bền bỉ và độ hoàn thiện cơ khí.",
    "hook_signature": "Khung hình ánh sáng trắng-ấm sạch sẽ đặt sản phẩm vào trung tâm với callout vật liệu/công nghệ tinh gọn.",
    "retention_secret": "Bóc tách lý do người mua sẵn sàng trả giá cao hơn (an toàn không thôi nhiễm, thiết kế công thái học) bằng hình ảnh cận sắc nét.",
    "what_to_study": "Cách nâng tầm cảm nhận giá trị (perceived value) cho sản phẩm gia dụng tầm trung-cao cấp và chuyển thể mượt sang kênh TikTok.",
    "applicable_for_pq": [
      "định vị premium gia dụng Phú Quý & Tinh Mơ",
      "highlight chất liệu an toàn/đạt chuẩn",
      "video ra mắt SKU mới vào chuỗi MT (Emart/AEON)"
    ],
    "sample_urls": [
      "https://www.tiktok.com/@elmichvn"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "vn_locknlock_vn",
    "name": "LocknLock Vietnam",
    "handle": "@locknlock_vietnam",
    "market": "VN",
    "platform": "youtube",
    "url": "https://www.youtube.com/@locknlock_vietnam",
    "category": "pro_product_intro",
    "tier": "A",
    "core_strength": "Mạnh về demo sản phẩm gia dụng thông minh & hộp đựng/máy ép/nồi chiên với phong cách hiện đại, thẩm mỹ Hàn Quốc gọn gàng dễ ứng dụng.",
    "hook_signature": "Mở cảnh thao tác 1 tay giải quyết ngay sự bất tiện bếp núc/bảo quản thực phẩm bằng bố cục sáng sạch.",
    "retention_secret": "Trình tự sử dụng trực quan theo bước (bỏ nguyên liệu → bấm máy → thành phẩm đẹp → tháo rửa dễ) giúp tăng tỷ lệ Save.",
    "what_to_study": "Cách quay góc overhead/cận 45° cho sản phẩm nhà bếp nhỏ gọn và kết nối hướng dẫn dùng thực tế để thúc đẩy quyết định mua.",
    "applicable_for_pq": [
      "demo tính năng dễ vệ sinh & thao tác gọn",
      "video hướng dẫn sử dụng giữ Save cao",
      "style thẩm mỹ tối giản cho nhóm KH trẻ"
    ],
    "sample_urls": [
      "https://www.youtube.com/@locknlock_vietnam"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "vn_duy_tham",
    "name": "Duy Thẩm",
    "handle": "@duyyy.real.channel",
    "market": "VN",
    "platform": "tiktok",
    "url": "https://www.tiktok.com/@duyyy.real.channel",
    "category": "pro_product_intro",
    "tier": "S",
    "core_strength": "Nhà sáng tạo nội dung hàng đầu Việt Nam (giải Creator of the Year TikTok Awards) — biến review sản phẩm thành giải trí tốc độ cao, năng lượng thật và gần gũi.",
    "hook_signature": "Bùng năng lượng từ câu nói đầu tiên, jump-cut gọn gàng, đưa nhận định thật bất ngờ ngay 2 giây mở màn.",
    "retention_secret": "Trộn hoàn hảo phản ứng cá nhân hài hước với trải nghiệm cầm-nắm-dùng thật, không để 2 giây chết nào trên màn hình.",
    "what_to_study": "Nhịp edit, cách đặt máy selfie/2 góc trẻ trung và cách khen/chê có duyên khiến khán giả không cảm giác đang bị quảng cáo.",
    "applicable_for_pq": [
      "UGC review năng lượng cao TikTok Shop",
      "host persona gần gũi không cứng nhắc",
      "nhịp jump-cut giữ retention >55%"
    ],
    "sample_urls": [
      "https://www.youtube.com/@duythamchannel"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "vn_kien_review",
    "name": "Kiên Review",
    "handle": "@kienreview90",
    "market": "VN",
    "platform": "tiktok",
    "url": "https://www.tiktok.com/@kienreview90",
    "category": "pro_product_intro",
    "tier": "S",
    "core_strength": "Biểu tượng review gia dụng và đồ tiện ích thực tế tại Việt Nam với công thức test tận mắt (bền/dỏm, thật/giả) thuyết phục người mua khó tính.",
    "hook_signature": "Khởi đầu bằng lời hứa kiểm chứng thẳng thắn kèm vật phẩm đang đặt sẵn trong tay để test ngay không vòng vo.",
    "retention_secret": "Chạy bài test thực tế trước ống kính và luôn chốt rõ ưu + nhược điểm thật (honest caveat), khiến tỷ lệ tin tưởng và bấm giỏ cực cao.",
    "what_to_study": "Cách tạo định dạng 'Thử nghiệm thật' (torture/comparison test) cho gia dụng, chảo, đồ tắm để tăng Save & Share hỏi mua.",
    "applicable_for_pq": [
      "trust review format có 1 lưu ý thật",
      "so sánh trực diện SP Phú Quý vs hàng trôi nổi",
      "bài test độ bền gia dụng chuyển đổi cao"
    ],
    "sample_urls": [
      "https://www.youtube.com/@KienReview"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "vn_le_tuan_khang",
    "name": "Lê Tuấn Khang",
    "handle": "letuankhang2002",
    "market": "VN",
    "platform": "facebook",
    "url": "https://www.facebook.com/letuankhang2002",
    "category": "comedy_viral_skits",
    "tier": "S",
    "core_strength": "Hiện tượng giải trí số 1 Việt Nam (TikTok Awards 2024, video >300 triệu views): hài đời thường miền Tây mộc mạc, dàn diễn viên xóm làng thật 100% và câu cửa miệng quốc dân 'đám giỗ bên cồn'.",
    "hook_signature": "Mở đầu bằng bối cảnh thôn quê nghiêm túc rất thật (chạy xe, ngồi sân, hàng xóm gọi) không màu mè studio hay filter lố.",
    "retention_secret": "Setup bình dị → leo thang phi lý có logic cộng đồng → diễn xuất deadpan mặt tỉnh bơ của bà con địa phương → cú bẻ cua 180° kết dính catchphrase dễ lặp lại.",
    "what_to_study": "Sức mạnh tuyệt đối của Anti-OCD Realism (chân chất không bóng lộn), dàn nhân vật quần chúng đời thật và cách biến 1 cụm từ địa phương thành trigger viral toàn quốc.",
    "applicable_for_pq": [
      "template hài bẻ cua 180° gắn văn hóa Việt",
      "cài SP gia dụng/đời sống 2–5s kiểu đạo cụ",
      "casting bối cảnh thật không quảng cáo giả"
    ],
    "sample_urls": [
      "https://www.facebook.com/letuankhang2002/videos/1773046596932217/",
      "https://www.facebook.com/letuankhang2002/videos/1040103891156415/",
      "https://www.facebook.com/letuankhang2002/videos/1667352990335554/",
      "https://www.tiktok.com/@letuankhang2002"
    ],
    "owner_seed": true,
    "source_kind": "verified_seed",
    "followers": 3642423,
    "followers_label": "3.64M FB followers",
    "benchmark_metrics": {
      "source": "fb_public_html_2026_12_26",
      "followers": 3642423,
      "talking_about": 192514,
      "sample_title": "Đi làm giấy #letuankhang #HoptaccungLongChau",
      "sample_url": "https://www.facebook.com/letuankhang2002/videos/1773046596932217/",
      "canonical_url": "https://www.facebook.com/letuankhang2002/videos/1773046596932217/",
      "upload_date": "2026-08-29",
      "duration_s": 217.13,
      "play_count": 14611393,
      "video_view_count": 5565095,
      "view_to_play_ratio_pct": 38.1,
      "reaction_label": "360K (279,208 Like + others)",
      "reaction_rate_vs_play_pct": 2.46,
      "share_label": "2.3K",
      "asl_sec": 2.41,
      "lufs_i": -14.4,
      "brand_integration_sec": "178s–200s (22s / 217s = 10.1% thời lượng, đặt ở mốc 82% trước cú twist cuối)",
      "additional_samples": [
        {
          "id": "07b_ltk_damgio",
          "title": "Tháng chắc ba chục cái đám giỗ. #letuankhang",
          "url": "https://www.facebook.com/letuankhang2002/videos/1040103891156415/",
          "video_view_count": 14882546,
          "duration_s": 116.56,
          "asl_sec": 4.48
        },
        {
          "id": "07c_ltk_batngo_me",
          "title": "Bất ngờ hong mẹ. #letuankhang",
          "url": "https://www.facebook.com/letuankhang2002/videos/1667352990335554/",
          "video_view_count": 8157536,
          "duration_s": 99.94,
          "asl_sec": 2.7
        }
      ],
      "note": "3 clip mẫu đã phân tích: Long Châu collab (14.6M plays, 10.1% thời lượng tích hợp ở mốc 82%), Đám giỗ bên cồn (14.88M views), Tour Hợi Heo (8.16M views)."
    }
  },
  {
    "id": "vn_chi_ca_no",
    "name": "Chị Ca Nô Official (Lê Nhân)",
    "handle": "@ChiCano.Official",
    "market": "VN",
    "platform": "youtube",
    "url": "https://www.youtube.com/@ChiCano.Official",
    "category": "comedy_viral_skits",
    "tier": "S",
    "core_strength": "Đỉnh cao hài thoại bén, châm biếm tâm lý hàng xóm/công sở/dịch vụ bằng nhân vật thương hiệu độc quyền có khẩu khí không lẫn vào đâu được.",
    "hook_signature": "Khẩu ngữ xéo xắt cực duyên buông ngay giây 1 đánh trúng cảm giác ức chế đời thường mà người xem không dám nói ra.",
    "retention_secret": "Mỗi 5–8 giây nảy thêm 1 câu punchline phụ sắc bén (comment-quotable lines) khiến người xem trích lại nguyên văn dưới bình luận.",
    "what_to_study": "Cách viết thoại nhịp nhanh giàu tính trích dẫn để tự nhiên kéo comment rate vượt 1%.",
    "applicable_for_pq": [
      "kịch bản hài công sở / bà nội trợ xéo xắt",
      "viết thoại ngắn tạo câu quote dưới comment",
      "character voice độc quyền cho series kênh"
    ],
    "sample_urls": [
      "https://www.youtube.com/@ChiCano.Official"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "vn_1977_vlog",
    "name": "1977 Vlog",
    "handle": "@1977Vlog",
    "market": "VN",
    "platform": "youtube",
    "url": "https://www.youtube.com/@1977Vlog",
    "category": "comedy_viral_skits",
    "tier": "S",
    "core_strength": "Thể loại parody văn học Việt đen-trắng độc bản: cài hàng loạt insider jokes xã hội hiện đại vào lời thoại cổ điển tạo hiện tượng share bùng nổ.",
    "hook_signature": "Tương phản thẩm mỹ thị giác tức thì (hình đen-trắng hoài cổ + giọng lồng tiếng nghiêm nghị) nói ra vấn đề thời sự rất Gen Z.",
    "retention_secret": "Mật độ cài cắm ẩn ý dày đặc buộc khán giả phải xem lại lần 2–3 mới bắt hết trò đùa (rewatch multiplier cực cao).",
    "what_to_study": "Cách thắng lớn bằng phong cách thị giác tối giản khác biệt (pattern interrupt ngay trên feed đầy màu sắc) và ngôn ngữ đối lập tạo tính độc bản.",
    "applicable_for_pq": [
      "campaign parody sáng tạo bắt trend xã hội",
      "density joke kích thích xem lại (loop)",
      "chiến lược khác biệt hình ảnh khi ngân sách thấp"
    ],
    "sample_urls": [
      "https://www.youtube.com/@1977Vlog"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "vn_huynh_lap",
    "name": "Huỳnh Lập Official",
    "handle": "@NSHuynhLap",
    "market": "VN",
    "platform": "youtube",
    "url": "https://www.youtube.com/@NSHuynhLap",
    "category": "comedy_viral_skits",
    "tier": "S",
    "core_strength": "Bậc thầy kịch bản cấu trúc chặt chẽ, hóa thân đa vai và xử lý parody/tâm linh/đời sống với độ chỉn chu dàn dựng rất cao.",
    "hook_signature": "Tạo tình huống kịch tính quá đà một cách duyên dáng ngay từ cảnh mở đầu kèm góc máy điện ảnh gọn gàng.",
    "retention_secret": "Biết rõ nhịp nén–xả (setup nghiêm → bung hài → chạm cảm xúc thật) và khâu dựng cắt gọn từng phản ứng mặt.",
    "what_to_study": "Nghệ thuật kể chuyện 1 người đóng nhiều vai (rất hợp tối ưu nhân sự quay thật lẫn AI cast) và chèn thông điệp nhân văn cuối clip hài.",
    "applicable_for_pq": [
      "concept parody sản phẩm quy mô vừa",
      "format 1 host đóng 2–3 vai đối thoại",
      "nhịp nén–xả cảm xúc cho TVC 45–60s"
    ],
    "sample_urls": [
      "https://www.youtube.com/@NSHuynhLap"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "us_dhar_mann",
    "name": "Dhar Mann Studios",
    "handle": "@DharMannOfficial",
    "market": "US",
    "platform": "youtube",
    "url": "https://www.youtube.com/@DharMannOfficial",
    "category": "drama_storytelling",
    "tier": "S",
    "core_strength": "Đế chế moral-drama đại chúng thị trường Mỹ: công thức bất công xã hội rõ rệt → quả báo hả hê (karma payoff) → bài học dễ hiểu ở mức lớp 5.",
    "hook_signature": "Tiêu đề & 3 giây đầu nêu thẳng hành vi phản diện vô lý (ví dụ: khinh người nghèo/đuổi việc oan) kèm nhãn 'Instantly Regrets It'.",
    "retention_secret": "Khán giả bị khóa lại bởi nhu cầu công lý (cathartic justice): biết chắc kẻ xấu sẽ trả giá nhưng vẫn phải xem tận mắt khoảnh khắc lật mặt.",
    "what_to_study": "Cách viết xung đột nhị phân siêu rõ ràng (không mập mờ) để người xem mới ở mọi độ tuổi và quốc gia đều hiểu trong 1 giây.",
    "applicable_for_pq": [
      "template micro-drama nhân quả thị trường Mỹ",
      "tiêu đề/packaging hook 5th-grade level",
      "payoff hả hê kích share Facebook/TikTok"
    ],
    "sample_urls": [
      "https://www.youtube.com/@DharMannOfficial"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "us_reelshort",
    "name": "ReelShort",
    "handle": "@reelshortapp",
    "market": "US",
    "platform": "youtube",
    "url": "https://www.youtube.com/@reelshortapp",
    "category": "drama_storytelling",
    "tier": "S",
    "core_strength": "Cỗ máy tiên phong vertical micro-drama toàn cầu (doanh thu hàng tỷ USD ngành duanju) với khoa học jolt cadence và cliffhanger giữ chân bậc thầy.",
    "hook_signature": "Zero-latency crisis trong 2 giây đầu: tát mặt, sỉ nhục công khai, lộ thân phận, hoặc phản bội ngay khung 0.",
    "retention_secret": "Mỗi 15–30s tung 1 cú lật quyền lực nhỏ (micro-twist), rồi chặt đứt tập đúng giây cao trào trước cú trả đũa để buộc bấm tập sau.",
    "what_to_study": "Cấu trúc cắt tập dọc 9:16 60–90s, framing cận mặt đọc rõ biểu cảm trên điện thoại và cách thiết kế điểm dừng paywall/follow.",
    "applicable_for_pq": [
      "tối ưu cadence 12–15s cho B1/series drama",
      "framing 9:16 giàu kịch tính trên màn hình nhỏ",
      "cắt cliffhanger kéo Follow chờ Tập 2"
    ],
    "sample_urls": [
      "https://www.youtube.com/@reelshortapp"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "us_zack_d_films",
    "name": "Zack D. Films",
    "handle": "@zackdfilms",
    "market": "US",
    "platform": "youtube",
    "url": "https://www.youtube.com/@zackdfilms",
    "category": "drama_storytelling",
    "tier": "S",
    "core_strength": "Vua Shorts giải thích bằng hình ảnh 3D/mô phỏng siêu trực quan (hàng chục triệu views/clip) khai thác khoảng trống tò mò 'Điều gì thực sự xảy ra nếu...'.",
    "hook_signature": "Đưa hình ảnh 3D gây sốc nhưng sạch đẹp ngay khung 0 kết hợp câu hỏi/phát biểu cực ngắn dưới 10 từ.",
    "retention_secret": "Kể chuyện từng lớp cơ chế vật lý không thừa một frame nào, dẫn thẳng tới câu trả lời bất ngờ ở 3 giây cuối.",
    "what_to_study": "Phong cách kịch bản siêu cô đọng (60–100 chữ/clip 30s) và cách minh họa 3D/cutaway khiến người xem không rời mắt.",
    "applicable_for_pq": [
      "explainer cơ chế 3D bên trong nồi/chảo/vật liệu",
      "hook 'What actually happens if...' cho Amazon US",
      "dựng clip 25–35s APV vượt 90%"
    ],
    "sample_urls": [
      "https://www.youtube.com/@zackdfilms"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "us_jenny_hoyos",
    "name": "Jenny Hoyos",
    "handle": "@JennyHoyos",
    "market": "US",
    "platform": "youtube",
    "url": "https://www.youtube.com/@JennyHoyos",
    "category": "drama_storytelling",
    "tier": "S",
    "core_strength": "Chiến lược gia Shorts hàng đầu thế giới với công thức 34 giây, đọc hiểu lớp 5 (5th-grade reading level), foreshadow kết quả và mạch kể But/Therefore.",
    "hook_signature": "Đặt ràng buộc cực dễ hiểu ngay giây 0–3 ('I tried to live on $1...') kèm hình ảnh đối lập thị giác mạnh.",
    "retention_secret": "Foreshadow cái kết sớm để khóa curiosity gap, cắt mọi câu thừa không thúc đẩy cốt truyện và kết nối vòng lặp mượt (loop).",
    "what_to_study": "Chuẩn biên tập tàn nhẫn cho kịch bản dọc 30–40s: mỗi giây phải phục vụ trực tiếp cho payoff cuối.",
    "applicable_for_pq": [
      "khung viết kịch bản 34s chuẩn cho toàn đội",
      "bài test 'đọc hiểu lớp 5' trước khi quay",
      "thiết kế loop tăng replay rate >100%"
    ],
    "sample_urls": [
      "https://www.youtube.com/@JennyHoyos"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "us_ryan_trahan",
    "name": "Ryan Trahan",
    "handle": "@ryan",
    "market": "US",
    "platform": "youtube",
    "url": "https://www.youtube.com/@ryan",
    "category": "drama_storytelling",
    "tier": "S",
    "core_strength": "Bậc thầy biến ràng buộc nhỏ thành hành trình cảm xúc khổng lồ ('Penny Series' >24M subscribers) với giọng kể chân thành, hài khô và nhịp dựng bậc thầy.",
    "hook_signature": "Luật chơi đơn giản, rủi ro rõ ràng, và cảm giác thân thiện như bạn thân đang rủ đi phiêu lưu.",
    "retention_secret": "Liên tục thay đổi 'mục tiêu phụ' (micro-goals) và đưa tài trợ/sản phẩm thành yếu tố thú vị của trò chơi thay vì ngắt mạch xem.",
    "what_to_study": "Cách tạo 'stakes' cao từ chi phí/ngân sách cực nhỏ và nghệ thuật tự thú nhận khi tích hợp quảng cáo duyên dáng.",
    "applicable_for_pq": [
      "series thử thách gia dụng thực tế (VD: dọn bếp $5)",
      "native sponsor integration không gây phản cảm",
      "xây kết nối parasocial cho kênh brand"
    ],
    "sample_urls": [
      "https://www.youtube.com/@ryan"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "us_liquid_death",
    "name": "Liquid Death",
    "handle": "@liquiddeath",
    "market": "US",
    "platform": "tiktok",
    "url": "https://www.tiktok.com/@liquiddeath",
    "category": "tvc_creative_ads",
    "tier": "S",
    "core_strength": "Bậc thầy định vị sản phẩm đại trà (nước lọc đóng lon) thành thương hiệu cult tỷ đô nhờ tư duy Anti-Ad, hài đen và thẩm mỹ heavy-metal phá khuôn.",
    "hook_signature": "Đánh sập kỳ vọng ngành hàng ngay giây 1 bằng hình ảnh hoặc câu thoại ngông ngược hoàn toàn với vẻ dịu dàng của quảng cáo truyền thống.",
    "retention_secret": "Biến mọi video thành giải trí có giá trị share (Social Currency) — người xem chia sẻ quảng cáo chỉ để thể hiện gu hài hước của mình.",
    "what_to_study": "Tư duy biến một món hàng bình thường nhất (cọ tắm, chổi, chảo, nước lọc) thành cá tính thương hiệu không thể bắt chước.",
    "applicable_for_pq": [
      "đột phá thương hiệu hàng hóa cơ bản Amazon US",
      "concept Anti-Ad phá lối mòn review nhạt",
      "xây cá tính brand cho dòng SP trẻ"
    ],
    "sample_urls": [
      "https://www.youtube.com/@liquiddeath2793"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "us_duolingo",
    "name": "Duolingo",
    "handle": "@duolingo",
    "market": "US",
    "platform": "tiktok",
    "url": "https://www.tiktok.com/@duolingo",
    "category": "tvc_creative_ads",
    "tier": "S",
    "core_strength": "Chuẩn vàng social-native brand TikTok toàn cầu: biến linh vật cú xanh thành nhân vật hài lầy lội sống thật trên feed chứ không phải logo vô hồn.",
    "hook_signature": "Phóng đại sự thật khó chối cãi về sản phẩm (nỗi sợ quên học) bằng chuyển động hài lố đúng beat nhạc thịnh hành.",
    "retention_secret": "Tốc độ bắt trend tính bằng giờ, tương tác lầy dưới comment section biến bình luận thành sân khấu viral thứ hai.",
    "what_to_study": "Cách quản lý kênh thương hiệu như một creator hài thật sự và nghệ thuật trả lời comment tạo thêm hàng triệu impressions miễn phí.",
    "applicable_for_pq": [
      "xây mascot/persona vui nhộn cho kênh TikTok",
      "comment-section marketing đẩy vòng viral 2",
      "sản xuất rapid-trend 10–15s chi phí thấp"
    ],
    "sample_urls": [
      "https://www.youtube.com/@duolingo"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "us_old_spice",
    "name": "Old Spice",
    "handle": "@OldSpice",
    "market": "US",
    "platform": "youtube",
    "url": "https://www.youtube.com/@OldSpice",
    "category": "tvc_creative_ads",
    "tier": "S",
    "core_strength": "Huyền thoại TVC siêu thực hài deadpan nhắm trực tiếp tới cả người dùng lẫn người mua hộ (phụ nữ mua đồ tắm cho bạn trai/chồng).",
    "hook_signature": "Chuyển cảnh vật lý liền mạch không tưởng (one-take absurd transitions) kết hợp giọng thuyết minh lịch lãm tự tin tuyệt đối.",
    "retention_secret": "Mỗi 3 giây bẻ bối cảnh một lần nhưng vẫn khóa ánh mắt khán giả vào nhân vật và sản phẩm nằm gọn trên tay.",
    "what_to_study": "Kỹ thuật giữ sản phẩm luôn ở vị trí trung tâm trong suốt chuỗi cảnh quay phi lý để đạt Brand Recall gần 100%.",
    "applicable_for_pq": [
      "TVC AI/VFX chuyển cảnh sáng tạo không rời rạc",
      "nhắm đúng người mua thực sự (wife/mom buyer)",
      "signature hook cho SP chăm sóc cá nhân Tinh Mơ"
    ],
    "sample_urls": [
      "https://www.youtube.com/@OldSpice"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "us_harmon_brothers",
    "name": "Harmon Brothers",
    "handle": "@harmonbrothers",
    "market": "US",
    "platform": "youtube",
    "url": "https://www.youtube.com/@harmonbrothers",
    "category": "tvc_creative_ads",
    "tier": "S",
    "core_strength": "Agency tiên phong tạo ra các TVC bán hàng trực tiếp hài bựa gây bão trăm triệu views (Squatty Potty, Poo-Pourri) giải quyết mượt các sản phẩm 'khó nói'.",
    "hook_signature": "Đánh thẳng vào chủ đề ngại ngùng/nhạy cảm bằng hình tượng gây sốc dí dỏm và giọng điệu sang trọng đối lập hoàn toàn.",
    "retention_secret": "Công thức 'Educate + Entertain + Close': khán giả cười suốt 2 phút nhưng vẫn tiếp thu sạch cơ chế khoa học, lợi ích và ưu đãi chốt đơn.",
    "what_to_study": "Cách biến sản phẩm nhà tắm/vệ sinh/gia dụng kém sexy thành quảng cáo mọi người tự nguyện gửi bạn bè xem.",
    "applicable_for_pq": [
      "bán các SP nhà tắm/vệ sinh/cọ rửa khó quảng cáo",
      "kịch bản Paid Ads hiệu suất cao trên Meta/YT",
      "kết hợp hài hước + demo khoa học + CTA mạnh"
    ],
    "sample_urls": [
      "https://www.youtube.com/watch?v=YbYWhdLO43Q",
      "https://www.youtube.com/watch?v=Zk11vI-7czE"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "gl_thai_life_insurance",
    "name": "Thai Life Insurance",
    "handle": "@thailifechannel",
    "market": "GLOBAL",
    "platform": "youtube",
    "url": "https://www.youtube.com/@thailifechannel",
    "category": "tvc_creative_ads",
    "tier": "S",
    "core_strength": "Chuẩn mực TVC cảm xúc châu Á ('Unsung Hero') — không nói lời nào về sản phẩm suốt 95% thời lượng nhưng tạo làn sóng share toàn cầu vì chạm đúng lòng trắc ẩn.",
    "hook_signature": "Một hành động tử tế hoặc lặng lẽ bất thường ngay đầu clip khiến người xem tò mò 'Sao anh ta lại làm thế?' rồi vỡ òa ở đoạn kết.",
    "retention_secret": "Kể chuyện bằng hành động câm (show, don't tell) — vượt qua mọi rào cản ngôn ngữ, tạo giọt nước mắt thật và triết lý thương hiệu khó quên.",
    "what_to_study": "Cách dùng hành động lặp lại + 1 chi tiết trả quả cảm xúc ở cuối video để đạt khả năng 'mute-readable' 100%.",
    "applicable_for_pq": [
      "TVC thương hiệu dịp Vu Lan/Tết/Gia đình VN",
      "kịch bản show-don't-tell giảm tải thoại AI",
      "xây uy tín thương hiệu dài hạn vượt trội đối thủ"
    ],
    "sample_urls": [
      "https://www.youtube.com/watch?v=mqwUsWyyqIE"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "us_scrub_daddy",
    "name": "Scrub Daddy",
    "handle": "@scrubdaddy",
    "market": "US",
    "platform": "tiktok",
    "url": "https://www.tiktok.com/@scrubdaddy",
    "category": "pro_product_intro",
    "tier": "S",
    "core_strength": "Hình mẫu số 1 thế giới về thương hiệu đồ gia dụng/vệ sinh nhỏ (miếng bọt biển) làm chủ TikTok: vừa demo sạch bẩn thỏa mãn vừa diễn kịch hài táo bạo.",
    "hook_signature": "Tác động trực tiếp sản phẩm mặt cười lên vết bẩn cứng đầu hoặc ghép skit meme ngay khung 0.",
    "retention_secret": "Kết hợp 2 tuyến nội dung bổ trợ: Oddly Satisfying Cleaning ASMR (giữ Save/Watch time) + Brand Personality Skits (giữ Share/Follow).",
    "what_to_study": "Mô hình biến một dụng cụ vệ sinh giá rẻ thành thương hiệu giải trí triệu follow bán cháy hàng tại Walmart/Target/Amazon.",
    "applicable_for_pq": [
      "benchmark trực tiếp #1 cho đồ vệ sinh/tắm/bếp Phú Quý",
      "phối hợp 50% ASMR cleaning + 50% hài",
      "bán mạnh trên TikTok Shop VN & Amazon US"
    ],
    "sample_urls": [
      "https://www.youtube.com/@ScrubDaddyOfficial"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "us_hexclad",
    "name": "HexClad Cookware",
    "handle": "@HexCladCookware",
    "market": "US",
    "platform": "youtube",
    "url": "https://www.youtube.com/@HexCladCookware",
    "category": "pro_product_intro",
    "tier": "S",
    "core_strength": "Chuyên gia video giới thiệu chảo/nồi phân khúc cao cấp qua chứng minh khắc nghiệt (metal utensil proof), hợp tác đầu bếp uy tín (Gordon Ramsay, Uncle Roger).",
    "hook_signature": "Cận cảnh âm thanh xèo thịt + muỗng kim loại cạo thẳng lên lòng chảo ở giây 1 để đánh tan nghi ngờ lớn nhất của người mua.",
    "retention_secret": "Dựng nhịp món ăn nóng hổi, khói thật, bề mặt laser rõ mồn một — biến công nghệ kỹ thuật thành khoái cảm thị giác.",
    "what_to_study": "Cách xác định 'nỗi sợ #1 khiến khách không mua' (trầy lớp chống dính) rồi biến nó thành 3 giây Proof Hook không thể phản bác.",
    "applicable_for_pq": [
      "chứng minh độ bền trực diện cho cookware Phú Quý",
      "macro cooking demo chuẩn Amazon US",
      "hợp tác creator đúng ngành để nâng trust"
    ],
    "sample_urls": [
      "https://www.tiktok.com/@hexclad"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "us_ninja_kitchen",
    "name": "Ninja Kitchen",
    "handle": "@NinjaKitchenUS",
    "market": "US",
    "platform": "youtube",
    "url": "https://www.youtube.com/@NinjaKitchenUS",
    "category": "pro_product_intro",
    "tier": "S",
    "core_strength": "Cỗ máy tạo nhu cầu thiết bị nhà bếp thông minh tại Mỹ (Creami, Air Fryer) qua chuỗi công thức nhanh, dễ làm theo và khơi dậy ham muốn 'phải mua về thử'.",
    "hook_signature": "Thành phẩm béo mịn/giòn rụm cận sát ống kính ngay khung 0 + tiêu đề công thức 1 dòng cực kỳ dễ thử.",
    "retention_secret": "Áp dụng vòng lặp tốc độ 'Đổ vào → Bấm nút → Kết quả không tưởng' kích thích người xem Save để nấu theo và comment xin công thức.",
    "what_to_study": "Chiến lược bán công năng qua hệ sinh thái món ăn/kết quả hằng ngày thay vì nói về watt điện hay dung tích.",
    "applicable_for_pq": [
      "hero product video gia dụng Amazon US & VN",
      "nội dung recipe/use-case đẩy Save Rate",
      "chiến lược ra mắt đa SKU nhà bếp"
    ],
    "sample_urls": [
      "https://www.tiktok.com/@ninjakitchen"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "us_dyson",
    "name": "Dyson",
    "handle": "@Dyson",
    "market": "US",
    "platform": "youtube",
    "url": "https://www.youtube.com/@Dyson",
    "category": "pro_product_intro",
    "tier": "S",
    "core_strength": "Đỉnh cao thẩm mỹ engineering product film: biến kỹ thuật vô hình (luồng khí, bụi mịn) thành bằng chứng thị giác sắc như dao (laser xanh lộ bụi sàn).",
    "hook_signature": "Cú máy macro sạch tuyệt đối soi rõ 'kẻ thù vô hình' mà mắt thường bỏ lỡ ngay 2 giây đầu.",
    "retention_secret": "Thiết kế âm thanh chính xác, chuyển động mượt mà chậm rãi có chủ đích tạo cảm giác công nghệ dẫn đầu phân khúc.",
    "what_to_study": "Cách trực quan hóa vấn đề mà khách chưa từng thấy rõ (ví dụ: vi bụi, ẩm mốc, lớp dầu sót) để làm nổi bật giải pháp.",
    "applicable_for_pq": [
      "visual proof lab cho SP làm sạch/chăm sóc nhà cửa",
      "ánh sáng sạch cao cấp & macro vật liệu",
      "nâng định vị giá sản phẩm flagship"
    ],
    "sample_urls": [
      "https://www.youtube.com/@Dyson"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "us_steven_he",
    "name": "Steven He",
    "handle": "@StevenHe",
    "market": "US",
    "platform": "youtube",
    "url": "https://www.youtube.com/@StevenHe",
    "category": "comedy_viral_skits",
    "tier": "S",
    "core_strength": "Vua meme hài gia đình châu Á tại Mỹ với câu cửa miệng toàn cầu 'Emotional Damage' và nhịp leo thang phóng đại vô cùng chặt chẽ.",
    "hook_signature": "Khuôn mặt thất vọng nghiêm trọng của ông bố châu Á + câu mở đầu nghe bình thường nhưng mùi 'thảm họa' bốc lên ngay tức khắc.",
    "retention_secret": "Đẩy câu chuyện đi xa dần từ bình thường sang phi lý cực đại (physics-defying exaggeration) nhưng dừng chính xác bằng punchline bén ngọt.",
    "what_to_study": "Cách tạo một câu catchphrase 2 chữ gắn chặt khuôn mặt phản ứng để cộng đồng tự đem đi remix làm viral hộ mình.",
    "applicable_for_pq": [
      "xây reaction meme cho ads Amazon US",
      "kịch bản hài leo thang 3 nấc chuẩn US",
      "tạo catchphrase lặp lại xuyên suốt series"
    ],
    "sample_urls": [
      "https://www.youtube.com/@StevenHe"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "gl_uncle_roger",
    "name": "Uncle Roger (Nigel Ng)",
    "handle": "@mrnigelng",
    "market": "GLOBAL",
    "platform": "youtube",
    "url": "https://www.youtube.com/@mrnigelng",
    "category": "comedy_viral_skits",
    "tier": "S",
    "core_strength": "Bậc thầy biến reaction nấu ăn thành đế chế toàn cầu qua nhân vật cố định (áo cam, giọng đặc trưng, 'Haiyaa / Fuiyoh') và hợp tác tài trợ đồ bếp cực tự nhiên.",
    "hook_signature": "Đặt khung hình phản ứng sát một lỗi nấu ăn 'ngứa mắt' (chắt nước cơm bằng rây) khiến khán giả xem vì bực mình lẫn buồn cười.",
    "retention_secret": "Phân vai rõ ràng với đạo cụ quen thuộc (nồi cơm điện, chảo HexClad) và xen lẫn comment châm chọc mỗi 6–8 giây.",
    "what_to_study": "Cách tích hợp đối tác gia dụng nhà bếp (chảo, nồi) làm một phần tính cách nhân vật — khiến fan tự hào mua theo.",
    "applicable_for_pq": [
      "format reaction-roast đồ bếp/nấu ăn sai cách",
      "tạo nhân vật thương hiệu nhận diện bằng 1 màu áo",
      "mẫu collab hoàn hảo cho cookware Phú Quý US/VN"
    ],
    "sample_urls": [
      "https://www.youtube.com/@unclerogershorts"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "us_dude_dad",
    "name": "Dude Dad",
    "handle": "@DudeDad",
    "market": "US",
    "platform": "youtube",
    "url": "https://www.youtube.com/@DudeDad",
    "category": "comedy_viral_skits",
    "tier": "S",
    "core_strength": "Chuyên gia hài gia đình/gia dụng ngoại ô Mỹ ('How Dads...', 'Things Wives Say'): đánh trúng hành vi đời thường vợ–chồng với độ thân thiện gia đình tuyệt đối.",
    "hook_signature": "Phát biểu 1 câu thoại 'mọi ông bố/bà vợ Mỹ đều từng nói nguyên văn' ngay giây đầu tiên kèm trang phục đời thường.",
    "retention_secret": "Nhịp rapid-fire sketches nối tiếp các tình huống quen thuộc làm tăng vọt tỷ lệ gửi cho vợ/chồng qua DM ('literally you').",
    "what_to_study": "Cách biến các tình huống dọn nhà/sửa bếp/mua đồ gia dụng thành chuỗi hài khiến cặp đôi tag nhau dưới comment.",
    "applicable_for_pq": [
      "quảng cáo đồ gia dụng/dọn dẹp Amazon US",
      "đẩy Sends-per-Reach vợ chồng Mỹ",
      "cài sản phẩm 2–5s tự nhiên trong skit gia đình"
    ],
    "sample_urls": [
      "https://www.tiktok.com/@dudedadvlog"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "us_jordan_howlett",
    "name": "Jordan Howlett",
    "handle": "@jordan_the_stallion8",
    "market": "US",
    "platform": "tiktok",
    "url": "https://www.tiktok.com/@jordan_the_stallion8",
    "category": "comedy_viral_skits",
    "tier": "S",
    "core_strength": "Tạo ra format 'người giữ bí mật hậu trường' độc nhất bằng bố cục đứng soi gương phòng tắm, giọng điềm tĩnh deadpan và kéo kính đặc trưng.",
    "hook_signature": "Cú lắc/chỉnh kính trong gương phòng tắm + câu mở 'As a former employee, here is what they don't tell you...'.",
    "retention_secret": "Đánh vào tâm lý insider-secret (ai cũng thích biết mánh người trong nghề) cộng khoảng lặng deadpan tạo punchline cực gọn.",
    "what_to_study": "Sức mạnh của một bố cục quay siêu rẻ (chỉ 1 chiếc gương + 1 ánh sáng) lặp đi lặp lại để xây chữ ký thị giác không ai không nhận ra.",
    "applicable_for_pq": [
      "format 'bí mật xưởng/nhà sản xuất ít ai nói'",
      "setup chi phí 0đ tại gương phòng tắm/bếp",
      "deadpan twist chốt đơn mềm cho Tinh Mơ & Amazon"
    ],
    "sample_urls": [
      "https://www.youtube.com/@jordan_the_stallion8"
    ],
    "owner_seed": false,
    "source_kind": "verified_seed"
  },
  {
    "id": "vn_minh_ca_duoi",
    "name": "Minh Cá Đuối",
    "handle": "Minhcaduoireal",
    "market": "VN",
    "platform": "facebook",
    "url": "https://www.facebook.com/Minhcaduoireal",
    "category": "comedy_viral_skits",
    "tier": "S",
    "owner_seed": true,
    "source_kind": "verified_seed",
    "core_strength": "Creator hài lồng tiếng đa vai miền Tây Nam Bộ (Nguyễn Minh, SN 2000, >1M follower TikTok theo báo chí) — dùng ảnh tĩnh + filter mắt-miệng phóng đại và thoại xéo xắt liên thanh không 1 giây chết.",
    "hook_signature": "Vào thẳng xung đột dịch vụ 0.0s không dạo đầu (\"Cô ơi lấy tôi cái bánh — Bánh để sẵn đó tự lấy đi chứ!\") cùng biểu cảm mắt-miệng phóng đại gây dừng mắt tức thì.",
    "retention_secret": "Cấu trúc Rule of 3 leo thang vô lý (đuổi khách → khịa bánh chay có trứng → drama tiểu tam/đổ bột) với 0% khoảng lặng chết và ví von miền Tây cực \"bắt tai\" — đạt reaction rate 2.90% & comment rate 0.069% CAO NHẤT cả 7 mẫu.",
    "what_to_study": "Công thức sản xuất chi phí $0: 1 giọng đọc biến hóa 4 vai + 4 ảnh tĩnh + leo thang 3 nấc. Khi áp cho brand, hạ độ gay gắt xuống mức dí dỏm, KHÔNG bắt AI tạo filter mặt méo kinh dị.",
    "applicable_for_pq": [
      "tiểu phẩm chủ shop nói thật với khách mua nhầm hàng rẻ",
      "kịch bản leo thang 3 nấc 0% silence",
      "thoại ví von đời thường kích comment tự nhiên"
    ],
    "sample_urls": [
      "https://www.facebook.com/reel/29090603807257346",
      "https://www.facebook.com/Minhcaduoireal/videos/29090603807257346/"
    ],
    "benchmark_metrics": {
      "source": "fb_public_html_2026_12_26",
      "sample_title": "Câu chuyện mua bánh #minhcaduoi",
      "sample_url": "https://www.facebook.com/reel/29090603807257346",
      "canonical_url": "https://www.facebook.com/Minhcaduoireal/videos/29090603807257346/",
      "upload_date": "2026-11-23",
      "duration_s": 91.77,
      "aspect_ratio": "9:16_vertical_letterboxed_center_band",
      "play_count": 84077,
      "video_view_count": 37201,
      "view_to_play_ratio_pct": 44.2,
      "reaction_count": 2434,
      "reaction_rate_vs_play_pct": 2.895,
      "comment_count": 58,
      "comment_rate_vs_play_pct": 0.069,
      "asl_sec": 3.3,
      "asl_note": "visual est ~3.3s (ffmpeg=0 cuts do viền đen letterbox)",
      "lufs_i": -14.1,
      "silence_ratio_pct": 0,
      "note": "Tỷ lệ reaction (2.90%) và comment (0.069%) cao nhất nhóm 7 link mẫu FB."
    }
  },
  {
    "id": "vn_xe_layy",
    "name": "Xe Lầyy",
    "handle": "xelayneba",
    "market": "VN",
    "platform": "facebook",
    "url": "https://www.facebook.com/xelayneba",
    "category": "comedy_viral_skits",
    "tier": "A",
    "owner_seed": true,
    "source_kind": "verified_seed",
    "core_strength": "Kênh giải trí nhân cách hóa đồ vật tại bối cảnh thật (ảnh bãi xe + đối thoại 2 giọng Nam gọn gàng), biến chuyện xe hơi thành ẩn dụ tình yêu đại chúng.",
    "hook_signature": "Đồ vật vô tri biết nói chuyện trên nền ảnh thật kèm pill chữ vàng nổi bật 0–2.5s (\"NGƯỜI TỪNG TRẢI\") đánh trúng curiosity tức thì.",
    "retention_secret": "Micro-skit siêu gọn 30s, ASL 2.75s đều bằng jump-zoom, cài 3 phép chơi chữ nối tiếp (trải bạt/từng trải · phủ bạc/phủ phàng · nano/say no) + SFX meme \"Nope!\" và twist phũ cuối clip.",
    "what_to_study": "Format \"Đồ cũ từng trải tâm sự với Đồ mới tinh\" — chi phí quay $0, dễ nhân bản 10 biến thể/tuần để test góc (Andromeda testing) cho đồ gia dụng/chăm sóc cá nhân.",
    "applicable_for_pq": [
      "chảo cũ bong tróc tâm sự với chảo Inox mới",
      "lược nhựa gãy răng nói chuyện với lược gỗ tre Tinh Mơ",
      "micro-skit chơi chữ 30s tối ưu replay"
    ],
    "sample_urls": [
      "https://www.facebook.com/reel/1185367470490933",
      "https://www.facebook.com/xelayneba/videos/1185367470490933/"
    ],
    "benchmark_metrics": {
      "source": "fb_public_html_2026_12_26",
      "sample_title": "Thời gian đầu lúc nào cũng hạnh phúc",
      "sample_url": "https://www.facebook.com/reel/1185367470490933",
      "canonical_url": "https://www.facebook.com/xelayneba/videos/1185367470490933/",
      "upload_date": "2026-10-19",
      "duration_s": 30.25,
      "aspect_ratio": "9:16_vertical",
      "play_count": 564434,
      "video_view_count": 261452,
      "view_to_play_ratio_pct": 46.3,
      "reaction_count": 8987,
      "reaction_rate_vs_play_pct": 1.592,
      "comment_count": 105,
      "comment_rate_vs_play_pct": 0.019,
      "asl_sec": 2.75,
      "lufs_i": -14.5,
      "silence_ratio_pct": 0,
      "note": "Không dùng AI vẽ mắt-miệng đè lên ảnh sản phẩm S0 (tránh mất Product Fidelity Lock); ghép overlay hậu kỳ hoặc đối thoại người thật."
    }
  },
  {
    "id": "vn_anh_mat_vuong",
    "name": "Anh Mặt Vuông",
    "handle": "anhmatvuongne",
    "market": "VN",
    "platform": "facebook",
    "url": "https://www.facebook.com/anhmatvuongne",
    "category": "comedy_viral_skits",
    "tier": "S",
    "owner_seed": true,
    "source_kind": "verified_seed",
    "core_strength": "Creator tiểu phẩm hài ngắn nổi tiếng (Dương Minh Tân, SN 1999, >1M follower theo VnExpress) — bậc thầy \"1-Joke Linguistic Sketch\" dựng bằng 2 góc máy OTS ánh sáng tự nhiên cực sắc.",
    "hook_signature": "Setup quầy cafe đời thường dưới 4s bằng cắt OTS liên tục cực nhanh (ASL 1.88s — NHANH NHẤT cả 7 mẫu!), giữ trạng thái bình thường tuyệt đối để bùng nổ cú lật ở giây 09.",
    "retention_secret": "Lật đồng âm tiếng Việt sắc ngọt (\"size vừa\" = \"sai vừa vừa phải thôi\") → đẩy logic thêm 1 nấc (\"size lớn = sai lớn\") → visual button đóng rầm cửa kính deadpan, có 8.5% comedic silence giữ nhịp cười.",
    "what_to_study": "Chuẩn nhịp cắt ASL 1.8–2.2s, ánh sáng thực địa bokeh thật, room tone tự nhiên không lạm dụng nhạc nền và 1 trò chơi chữ Việt sạch gắn trực tiếp vào tính năng SP.",
    "applicable_for_pq": [
      "chơi chữ \"gỡ rối tóc / gỡ rối drama\" 30–39s",
      "chơi chữ \"bắt nhiệt bếp / bắt nhiệt chuyện nhà\"",
      "quay 2 góc OTS thật + visual button kết gọn"
    ],
    "sample_urls": [
      "https://www.facebook.com/reel/2429781334426031",
      "https://www.facebook.com/anhmatvuongne/videos/2429781334426031/"
    ],
    "benchmark_metrics": {
      "source": "fb_public_html_2026_12_26",
      "sample_title": "Cho chị size vừa",
      "sample_url": "https://www.facebook.com/reel/2429781334426031",
      "canonical_url": "https://www.facebook.com/anhmatvuongne/videos/2429781334426031/",
      "upload_date": "2026-10-28",
      "duration_s": 39.42,
      "aspect_ratio": "9:16_vertical",
      "play_count": 1482782,
      "video_view_count": 683283,
      "view_to_play_ratio_pct": 46.1,
      "reaction_count": 27924,
      "reaction_rate_vs_play_pct": 1.883,
      "comment_count": 380,
      "comment_rate_vs_play_pct": 0.026,
      "asl_sec": 1.88,
      "lufs_i": -16.7,
      "lra_lu": 14.6,
      "silence_ratio_pct": 8.5,
      "note": "1.48M plays, ASL 1.88s nhanh nhất 7 mẫu; ưu tiên quay thật vì AI lip-sync dễ sai dấu chơi chữ đồng âm tiếng Việt."
    }
  },
  {
    "id": "vn_chinh_nghia",
    "name": "Chính Nghĩa",
    "handle": "chinhnghiane",
    "market": "VN",
    "platform": "facebook",
    "url": "https://www.facebook.com/chinhnghiane",
    "category": "comedy_viral_skits",
    "tier": "S",
    "owner_seed": true,
    "source_kind": "verified_seed",
    "core_strength": "Creator tiểu phẩm high-concept đảo ngược quy ước xã hội (\"Nhân viên ... ở thế giới nói thật\") đạt 9.81M plays & tỷ lệ View/Play 58.3% CAO NHẤT cả 7 mẫu dù clip dài 4 phút 10 giây!",
    "hook_signature": "Thanh tiêu đề vàng-viền đen gắn cứng trên đỉnh suốt toàn bộ clip (\"*NV quán cà phê ở thế giới nói thật:\") — ai lướt giữa chừng ở phút 1 hay phút 3 vẫn hiểu luật chơi trong 0.5s, cộng câu thoại phá vỡ xã giao ngay 0.0s.",
    "retention_secret": "Check-list Ritual Escalation: mỗi 12–18 giây lật tẩy 1 thói quen/nghi thức quen thuộc (giá mắc → lựa lâu → upsell → ngồi lì → xã giao giả) khiến người xem ở lại kiểm tra \"mình có bị nhắc tới không?\" và tag bạn bè (3,163 comments).",
    "what_to_study": "Mỏ vàng cho Trust Review / Honest Brand: co lại thành 45–75s (3–4 beat × 15s) \"Nhân viên bán chảo/lược ở thế giới nói thật\" — nói thẳng ưu/nhược & bóc mẽ PR phồng để khóa niềm tin tuyệt đối.",
    "applicable_for_pq": [
      "format \"Nhân viên bán chảo/lược ở thế giới nói thật\"",
      "sticky always-on banner ở 15% đỉnh khung",
      "Anti-Bullshit Trust Review kèm Honest Caveat"
    ],
    "sample_urls": [
      "https://www.facebook.com/reel/1210646146770533/",
      "https://www.facebook.com/share/v/1FZRArxCp2/",
      "https://www.facebook.com/chinhnghiane/videos/1210646146770533/"
    ],
    "benchmark_metrics": {
      "source": "fb_public_html_2026_12_26",
      "sample_title": "Nhân viên quán cafe ở thế giới nói thật.",
      "sample_url": "https://www.facebook.com/reel/1210646146770533/",
      "share_url": "https://www.facebook.com/share/v/1FZRArxCp2/",
      "canonical_url": "https://www.facebook.com/chinhnghiane/videos/1210646146770533/",
      "upload_date": "2024-06-15",
      "duration_s": 249.93,
      "aspect_ratio": "9:16_vertical",
      "play_count": 9815031,
      "video_view_count": 5721569,
      "view_to_play_ratio_pct": 58.3,
      "reaction_count": 197154,
      "reaction_rate_vs_play_pct": 2.009,
      "comment_count": 3163,
      "comment_rate_vs_play_pct": 0.032,
      "asl_sec": 6.25,
      "lufs_i": -14.1,
      "silence_ratio_pct": 0,
      "note": "9.81M plays, 58.3% V/P (cao nhất 7 mẫu), 197K reactions, 3,163 comments. Tách 3–4 beat × 15s khi sản xuất AI/Reels."
    }
  },
  {
    "id": "vn_vu_tru_xa_lo",
    "name": "Vũ Trụ Xà Lơ",
    "handle": "vutruxalo",
    "market": "VN",
    "platform": "facebook",
    "url": "https://www.facebook.com/vutruxalo",
    "category": "comedy_viral_skits",
    "tier": "S",
    "owner_seed": true,
    "source_kind": "verified_seed",
    "core_strength": "Page giải trí Gen Z chuyên khung vuông 1:1 kèm thanh tiêu đề trắng trên đỉnh — nổi bật với tiểu phẩm \"Cognitive Math-Trap\" (7.35M plays, 50.9% V/P, 161.8K reactions) khiến người xem buộc nhẩm tính & xem lại nhiều lần.",
    "hook_signature": "Thanh tiêu đề ngược đời trên đỉnh (\"Cách đi ăn tiết kiệm\" + caption \"Hông nên làm theo\") + bối cảnh quán đêm thật đèn tuýp ấm + vào thẳng hành động trả tiền ở 0.0s.",
    "retention_secret": "Bẫy tính nhẩm tốc độ cao + close-up ánh mắt hoang mang + nhạc kịch tính tăng dần ở 0:30–0:55 + punchline muộn cuối clip — kích hoạt Rewatch Multiplier & tranh luận giải thích dưới bình luận (1,584 comments).",
    "what_to_study": "CẢNH BÁO PHÁP LÝ: Tuyệt đối KHÔNG sao chép hành vi lừa tiền lẻ! Chỉ lấy cơ chế \"Math Comparison Trap\" hợp pháp: bài toán chi phí mỗi năm (3 chảo rẻ × 3 năm vs 1 chảo Inox nguyên khối bền 10 năm — ai đang lỗ?) dựng số bằng HyperFrames.",
    "applicable_for_pq": [
      "bài toán chi phí/năm (Cost-Per-Year Math Trap)",
      "so sánh tổng chi 3 năm SP rẻ vs SP bền Phú Quý",
      "header banner khung rõ luật chơi kéo rewatch"
    ],
    "sample_urls": [
      "https://www.facebook.com/reel/2082370582469746",
      "https://www.facebook.com/vutruxalo/videos/2082370582469746/"
    ],
    "benchmark_metrics": {
      "source": "fb_public_html_2026_12_26",
      "sample_title": "Hông nên làm theo nha mí bà... #vutruxalo (Header trong video: 'Cách đi ăn tiết kiệm')",
      "sample_url": "https://www.facebook.com/reel/2082370582469746",
      "canonical_url": "https://www.facebook.com/vutruxalo/videos/2082370582469746/",
      "upload_date": "2026-11-11",
      "duration_s": 68.68,
      "aspect_ratio": "1:1_square_with_top_white_header_bar",
      "play_count": 7349172,
      "video_view_count": 3742922,
      "view_to_play_ratio_pct": 50.9,
      "reaction_count": 161762,
      "reaction_rate_vs_play_pct": 2.201,
      "comment_count": 1584,
      "comment_rate_vs_play_pct": 0.022,
      "asl_sec": 3.4,
      "asl_note": "visual est ~3.4s (ffmpeg=2 cuts do ánh sáng low-key)",
      "lufs_i": -14.3,
      "lra_lu": 7.4,
      "silence_ratio_pct": 3.4,
      "note": "7.35M plays, 50.9% V/P (re-upload clip hài khung 1:1; không gán tên diễn viên khi metadata public không xác thực)."
    }
  }
];
