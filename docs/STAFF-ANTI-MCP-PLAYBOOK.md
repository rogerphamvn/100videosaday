# Hướng dẫn Nhân viên / Staff: Chạy Creative Hook Lab trực tiếp từ Antigravity (MCP-First)

> **Mô hình vận hành chuẩn:**
> - **Antigravity (Anti)** = nơi nhân viên suy luận, đọc báo cáo R&D, viết kịch bản / 50 hooks / Social Plan, khóa hình học sản phẩm (**Pass E**) và ra lệnh tạo ảnh/video.
> - **Web App (`https://100videosaday.happy-candlevn.workers.dev`)** = **kho lưu trữ dự án tập trung**, quản lý ảnh nguồn thật **S0**, giữ API key an toàn (AES-GCM Vault), kiểm soát trần ngân sách, và màn hình duyệt **10-Concept Demo Studio + Social Plan**.

---

## 1. Cài đặt 1 lần trên máy nhân viên (2 phút)

1. Yêu cầu Admin cấp `EVG_TOKEN` (token nội bộ nối MCP, **tuyệt đối không gửi vào git hoặc chụp màn hình**).
2. Mở PowerShell tại thư mục repo và chạy lệnh 1-click:
   ```powershell
   .\scripts\connect-coding-agents.ps1
   ```
   *(Script hỏi ẩn `EVG_TOKEN`, tự cấu hình `creative-hook-lab` MCP vào Antigravity — và tùy chọn Codex / Claude Code — rồi gửi nhịp tim kiểm tra kết nối.)*
3. Trong Antigravity: vào **`...` → MCP Servers → Reload** để nạp đủ **15 tool** của `creative-hook-lab`.

---

## 2. Danh sách 15 MCP Tool nhân viên đang có

| Nhóm việc | Tool MCP | Tác dụng |
|---|---|---|
| **Xem dự án & trạng thái** | `chl_list_projects`, `chl_list_media_jobs`, `chl_get_project_handoff` | Xem danh sách dự án, số ảnh S0, creative đã tạo, ngân sách còn lại (không cần copy ID từ URL) |
| **Phân tích R&D & đẩy Plan** | `chl_parse_rd_report`, `chl_validate_handoff`, `chl_push_handoff`, `chl_export_studios` | Nén báo cáo R&D HTML → kiểm cổng G-H1..G-H6 → đẩy thẳng bộ 50 Hooks + 10 Video Plan + Social Plan lên Web App |
| **Radar Angle 4 nền tảng** | `chl_get_angle_radar`, `chl_push_angle_radar` | Đọc/cập nhật Winning Angles (TikTok VN, Douyin, IG Reels, FB Reels) |
| **Tạo ảnh & video thật** | `chl_generate_media`, `chl_poll_media_job` | Gọi APIMart / KIE qua Vault trên Web App, **tự khóa đủ toàn bộ ảnh S0 (`图1..图N`) + Pass E Orientation Lock** |
| **Đồng bộ 3 Coding Agent** | `chl_agent_heartbeat`, `chl_list_agent_jobs`, `chl_claim_agent_job`, `chl_submit_agent_job` | Báo trạng thái Online & nhận/trả việc giữa Antigravity · Codex · Claude |

---

## 3. Quy trình 4 bước chuẩn (Tiết kiệm tối đa & 0% sai sản phẩm)

### Bước 1 — Xem dự án & ảnh nguồn S0
Gõ trong Antigravity:
> *"Liệt kê các dự án trên Creative Hook Lab (`chl_list_projects`) và kiểm tra số ảnh S0 + ngân sách của dự án `<Tên SP>`."*

*(Nếu sản phẩm mới chưa có ảnh S0, mở Web App → `01 Sản phẩm thật` → tải đủ 4–7 ảnh thật: mặt trước, mặt lưng, cạnh nghiêng/macro chi tiết, bao bì hộp.)*

### Bước 2 — Nạp R&D & đẩy bộ Concept + Social Plan lên Web App
Gõ trong Antigravity:
> *"Đọc file báo cáo R&D `<đường dẫn .html>` bằng `chl_parse_rd_report`, lên bộ Creative Handoff v1 (3 motivators, 50 hooks, 10 video plans 45–60s), kiểm cổng G-H1..G-H6 rồi đẩy thẳng lên dự án `<Tên SP>` bằng `chl_push_handoff`."*

→ Mở Web App tab **`Social Plan HTML`** là thấy ngay đủ **10-Concept Demo Studio** và **Social Plan 5 Views**.

### Bước 3 — BẮT BUỘC test 1 ảnh Keyframe khóa Pass E trước (`~$0.05`)
> **Luật vàng chống đốt tiền:** Luôn tạo **1 ảnh keyframe (`gemini-nano-banana-3` hoặc `gpt-image-2.6-flare`, `~$0.05`)** trước khi render video (`~$0.60–$1.30`).

Gõ trong Antigravity:
> *"Tạo 1 ảnh keyframe test cho Concept `C01` trên dự án `<Tên SP>` bằng `chl_generate_media` (`apimart · gemini-nano-banana-3`, tỷ lệ `9:16`). Bắt buộc khóa Pass E trong `product_lock.useOrientation`: ghi rõ `contactFace` (mặt tác động), `oppositeFace` (mặt lưng trơn tuyệt đối không nhân đôi bộ phận), `cameraSees` (góc 3/4 thấy đủ 2 yếu tố), và `negative_constraints` cấm dị dạng sản phẩm."*

→ Mở Web App xem ảnh vừa xuất trong **`Creative của dự án`** hoặc nhờ Anti kiểm tra bằng mắt.

### Bước 4 — Duyệt hình học đạt → Render Video & tự đính vào Social Plan
Chỉ khi ảnh keyframe Bước 3 đạt 100% đúng hình dáng sản phẩm thật, gõ trong Antigravity:
> *"Ảnh keyframe đã chuẩn. Tạo 1 video 10 giây 9:16 (`apimart · happywan-prime`, `720p`) cho Concept `C01` bằng `chl_generate_media` với đúng bộ `product_lock` Pass E và `negative_constraints` vừa duyệt, sau đó poll đến khi xong."*

→ Video MP4 tự động lưu trên Web App và gắn thẳng vào **`Ngày 1 · A01`** trong **Social Plan** + **`C01`** trong **10-Concept Demo Studio** để Sếp/Team mở link review ngay.
