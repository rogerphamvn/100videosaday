# Hướng dẫn Nhân viên / Staff: Chạy Creative Hook Lab trực tiếp từ Antigravity (MCP-First)

> **Mô hình vận hành chuẩn (Bắt buộc):**
> - **Antigravity (Anti) + Agent Team** = nơi nhân viên suy luận, điều phối **Creative Director (`Neo High`) + `@kongming` Red-Team + Reverse-Engineer Analyst**, chạy đúng 3 skill bắt buộc (`ad-hook-meat-cta-engine`, `product-fidelity-lock` Pass A–E, `video-reverse-engineer`), rồi ra lệnh tạo ảnh/video qua MCP.
> - **Web App (`https://100videosaday.happy-candlevn.workers.dev`)** = **kho lưu trữ dự án tập trung**, quản lý ảnh nguồn thật **S0**, giữ API key an toàn (AES-GCM Vault), thực thi **AHMC Skill Gate** & trần ngân sách, và màn hình duyệt **Radar Angle 4 nền tảng + Clone Studio + 10-Concept Demo Studio + Social Plan**.

---

## 1. Cài đặt 1 lần trên máy nhân viên (2 phút)

1. Yêu cầu Admin cấp `EVG_TOKEN` (token nội bộ nối MCP, **tuyệt đối không gửi vào git hoặc chụp màn hình**).
2. Mở PowerShell tại thư mục repo và chạy lệnh 1-click:
   ```powershell
   .\scripts\connect-coding-agents.ps1
   ```
   *(Script hỏi ẩn `EVG_TOKEN`, tự cấu hình `creative-hook-lab` MCP vào Antigravity — và tùy chọn Codex / Claude Code — rồi gửi nhịp tim kiểm tra kết nối.)*
3. Trong Antigravity: vào **`...` → MCP Servers → Reload** để nạp đủ **24 tool** của `creative-hook-lab`.

---

## 2. Danh sách 24 MCP Tool nhân viên đang có

| Nhóm việc | Tool MCP | Tác dụng |
|---|---|---|
| **Xem dự án & nạp ảnh S0** | `chl_list_projects`, `chl_upload_source`, `chl_list_media_jobs`, `chl_get_project_handoff` | Xem dự án, đẩy hàng loạt ảnh S0 đa góc (tối đa **20 ảnh/dự án**), xem creative đã tạo & ngân sách còn lại |
| **Phân tích R&D & đẩy Plan** | `chl_parse_rd_report`, `chl_validate_handoff`, `chl_push_handoff`, `chl_export_studios` | Nén báo cáo R&D HTML → kiểm cổng G-H1..G-H6 → đẩy bộ 50 Hooks + 10 Video Plan lên Web App |
| **Cổng Skill AHMC bắt buộc** | `chl_push_concept_pack`, `chl_get_concept_pack` | Đẩy gói `chl-ahmc-concept-pack/1.0` (3 motivator khác nhau, 3–5 meat, 1–3 CTA 5/5, Pass A–E S0 truth, biến thể khác biệt) qua cổng JS AHMC Gate trước khi được tạo media |
| **Radar Angle 4 nền tảng** | `chl_get_angle_radar`, `chl_push_angle_radar` | Đọc/cập nhật Winning Angles đa nền tảng (**TikTok VN · Douyin · Instagram Reels · Facebook Reels**) |
| **Bóc tách & Clone 100% Winning Ad** | `chl_recommend_clone_angles`, `chl_list_clone_blueprints`, `chl_push_clone_blueprint`, `chl_deploy_clone_concept` | Chấm Fit Score cho SP đang chạy → bóc tách từng frame/scene (`video-reverse-engineer`) → khóa S0 → Deploy thẳng thành Final Concept đạt AHMC Gate |
| **So sánh giá & Tách clip 15s–60s** | `chl_compare_model_prices`, `chl_plan_video_segments` | So sánh bảng giá tất cả model tạo ảnh & video (`15s / 30s / 45s / 60s`) trước khi tạo; tự chia video `30s–60s` thành `2–4 clip × 15s` kèm **Continuity Bible + Start-Frame Anchor + End-Frame Handoff** để ghép liền mạch |
| **Tạo ảnh & video thật** | `chl_generate_media`, `chl_poll_media_job` | Gọi APIMart / KIE qua Vault trên Web App; **chặn cứng HTTP 409 nếu chưa PASS AHMC Gate hoặc claim chưa có ảnh S0** |
| **Đồng bộ 3 Coding Agent** | `chl_agent_heartbeat`, `chl_list_agent_jobs`, `chl_claim_agent_job`, `chl_submit_agent_job` | Báo trạng thái Online & nhận/trả việc giữa Antigravity · Codex · Claude |

---

## 3. Quy trình 5 bước chuẩn (0% sai sản phẩm · 100% đúng Skill)

### Bước 1 — Kiểm tra dự án & Audit ảnh nguồn thật S0
Gõ trong Antigravity:
> *"Liệt kê dự án (`chl_list_projects`), xem ảnh S0 + ngân sách của `<Tên SP>` và audit từng ảnh S0 theo `product-fidelity-lock` Pass A–E (đo tỷ lệ, loại bỏ ảnh chứa đạo cụ lạ / chữ infographic, đánh dấu claim nào KHÔNG có trong ảnh S0)."*

### Bước 2 — Creative Director + `@kongming` lên AHMC Concept Pack & đẩy qua Gate
> *"Gọi Creative Director (Neo High) áp skill `ad-hook-meat-cta-engine` viết gói `chl-ahmc-concept-pack/1.0` cho `<Tên SP>`, cho `@kongming` red-team S0 truth & chọn `reference_slots` sạch, rồi đẩy qua `chl_push_concept_pack` đảm bảo Gate PASS."*

*(Hệ thống tự động chặn biến thể chứa claim chưa kiểm chứng bằng HTTP `409 ahmc_claim_unverified` và đồng bộ thẳng vào **10-Concept Demo Studio** + **Social Plan**.)*

### Bước 3 — (Tùy chọn mạnh) Clone 100% Winning Ad từ Radar 4 nền tảng
> *"Gọi `chl_recommend_clone_angles` cho `<Tên SP>` từ Radar 4 nền tảng (TikTok VN · Douyin · IG Reels · FB Reels). Chọn ad Fit Score cao nhất, cho Creative Director + `@kongming` dùng skill `video-reverse-engineer` bóc tách từng frame/scene, đổi sang sản phẩm thật S0, đẩy lên bằng `chl_push_clone_blueprint` rồi gọi `chl_deploy_clone_concept`."*

→ Concept Clone 100% xuất hiện ngay trong **Radar Clone Studio**, **10-Concept Demo Studio** (gắn nhãn `🧬 Clone 100%`) và **Social Plan**.

### Bước 4 — BẮT BUỘC test 1 ảnh Keyframe trên GPT Image 2.5 trước (`~$0.034`) & Luật Pass E++ chọn góc S0
> **Luật vàng chống đốt tiền & chống ngược mặt sản phẩm (Pass E++):**
> - **Cảnh tiếp xúc da / bề mặt (`In-Use`: chải lưng, chải vai/tay, test cà chua/lụa):** BẮT BUỘC chọn **ảnh mặt lưng gỗ (`S0 #11`) + ảnh góc ngang (`S0 #6`)** làm reference chính (`[11, 6, 9]`), KHÔNG gửi 3 ảnh cutout mặt lông thẳng! Prompt phải ghi rõ **2 vế**: *(1) mặt lưng gỗ tre nhẵn hướng ra camera* + *(2) chụp góc nghiêng 3/4 thấy viền vòng cổ trắng 4mm và mép sợi lông kem úp VÀO trong chạm da (tránh cả lỗi ngược mặt lông ra ngoài lẫn lỗi ẩn hết lông nhìn như mái chèo gỗ)*.
> - **Cảnh trưng bày / so sánh trực diện (`Hero`):** dùng cutout mặt trước (`[8, 9, 10]`).
> - **Cảnh bao bì / quà tặng (`Packaging`):** dùng ảnh hộp thật (`[8, 10, 13, 14]`).
> - Luôn render **1 ảnh keyframe (`apimart · gpt-image-2.5-flare`, `~$0.033`)** đạt chuẩn 100% trước khi render video (`Omni Flash 1.2 ~$0.30/15s`).

Gõ trong Antigravity:
> *"Tạo 1 ảnh keyframe cho `C01` (hoặc `C13` bản Clone) trên `<Tên SP>` bằng `chl_generate_media` (`apimart · gpt-image-2.5-flare`, `9:16`). Kiểm tra ảnh xuất ra đúng 100% hình dáng, tỷ lệ và số mặt tác động so với S0."*

### Bước 5 — Duyệt keyframe đạt → Render Video & tự đính vào Social Plan
Chỉ khi ảnh keyframe Bước 4 đạt 100% hình học sản phẩm thật, mới ra lệnh render video (`apimart · happywan-prime`, `720p`, neo theo keyframe) để tự động đính vào **10-Concept Demo Studio** + **Social Plan**.
