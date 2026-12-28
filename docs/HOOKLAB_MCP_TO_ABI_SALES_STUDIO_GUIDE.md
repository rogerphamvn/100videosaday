# Hướng Dẫn & Setup Đấu Nối Creative Hook Lab MCP → Abi Sales Studio (Đăng Bài Tự Động Theo Social Plan & Performance Plan)

> **Cập nhật:** 28/12/2026 · **Phạm vi:** Session `_Antigravity_Quản trị page và chat bot` (**Abi Sales Studio**) lấy trực tiếp Video, Ảnh, Caption đã duyệt CD, Social Plan (Lịch 4 tuần + Tỷ lệ 60/40 Branding/Performance) và Performance Plan (Ngân sách / ROAS / Đơn / Unit Economics) từ **Creative Hook Lab** (`https://100videosaday.happy-candlevn.workers.dev/workflow`) qua MCP để lên bản nháp, hẹn giờ hoặc đăng thẳng lên Facebook Fanpage (**Đăng bài & Bình luận**) và đồng bộ ngược kết quả về Hook Lab.

---

## 1. Kiến Trúc Kết Nối (Zero-Secret-Leak · Sẵn Sàng Cho Meta Graph API)

```text
Creative Hook Lab (100videosaday.happy-candlevn.workers.dev)
  ├── Brand & Performance Plan (Social Plan 4 tuần · 60/40 Mix · Phase 1/2 Budget & ROAS · TT 06/2011)
  ├── Edited Videos (MP4 1080p <= 27 MB · Gate 9 sạch metadata · 709^3)
  ├── Media Assets (Ảnh 2K đã duyệt)
  └── Caption Studio (Caption 5 nền tảng đã cd_approved + ready_to_post)
        │
        ▼  [MCP: creative-hook-lab v0.28.0 — 43 tools, cấu hình global tại C:/Users/admin/.gemini/antigravity/mcp_config.json]
        │  1 lệnh duy nhất: chl_get_social_publish_bundle(sku_code, platform="facebook_reels", ttl_hours=48)
        │  → Tự ký link public tạm HMAC-SHA256 (/api/public/edited-videos/:id/stream?exp=...&sig=...)
        │    KHÔNG lộ EVG_TOKEN · KHÔNG cần cookie · Facebook Graph API đọc thẳng file_url trả HTTP 200/206!
        ▼
Abi Sales Studio (https://abi-page-sales-agent.still-boat-4a79.workers.dev)
  ├── Màn hình "Đăng bài & Bình luận" (POST /api/admin/pages/:pageId/posts)
  │     • Lưu Nháp (draft)  |  Hẹn giờ theo Social Plan (scheduled · Cron */15 phút tự đăng)  |  Đăng ngay (publishNow: true)
  │     • Tự bật Comment -> Messenger DM theo từng SKU + Ẩn SĐT khách bình luận
  └── Meta Graph API v22.0 (POST /{pageId}/videos { file_url, description } hoặc /{pageId}/photos)
        │
        ▼  [Feedback Loop khép kín]
        │  chl_caption_studio(action="approve", publish_status="published", external_post_id=fbPostId)
        │  chl_caption_studio(action="log_metrics", views, comments, shares, orders)
        ▼
Creative Hook Lab (cập nhật trạng thái đã đăng & tự học Performance Plan)
```

---

## 2. Xác Nhận Setup Đã Hoàn Tất Trên Máy

1. **Global MCP Config (`C:/Users/admin/.gemini/antigravity/mcp_config.json`):**
   - Server **`creative-hook-lab`** đã được khai báo sẵn ở cấp máy (mọi session Antigravity kể cả `_Antigravity_Quản trị page và chat bot` đều gọi trực tiếp được không cần cài lại):
     - Command: `node D:/_CLAUDE_CODEX_Anti/nhân bản video_creative hook/mcp/creative-hook-lab-mcp.mjs` (`v0.28.0`, `43` tools)
     - Env: `HOOKLAB_BASE_URL=https://100videosaday.happy-candlevn.workers.dev`, `EVG_TOKEN` (đã nạp sẵn).
2. **Signed Public Stream trên Cloudflare Worker Hook Lab (`v0.63.0`):**
   - `GET /api/public/edited-videos/:videoId/stream?exp=<unix>&sig=<hmac_b64url>` → trả `video/mp4` (`HTTP 200 / 206 Range`) trực tiếp cho máy chủ Facebook khi Meta Graph API tải `file_url`.
   - `GET /api/public/media/assets/:jobId/:assetIndex?exp=<unix>&sig=<hmac_b64url>` → trả ảnh (`image/png` / `image/jpeg`) cho bài đăng ảnh/carousel.
   - Link tự hết hạn tối đa `168 giờ` (`7 ngày`). Nếu lịch hẹn giờ xa hơn `48–168h`, gọi `chl_sign_public_media_url` để cấp link ký mới ngay trước khi đăng.
3. **Bridge CLI Tích Hợp Sẵn Trong Abi Sales Studio:**
   - File: `D:/_CLAUDE_CODEX_Anti/Abi Group/_Antigravity_Quản trị page và chat bot/scripts/hooklab-mcp-publisher.mjs`
   - Tự đọc `EVG_TOKEN` từ `mcp_config.json` và `ADMIN_PASSWORD` từ `.env` cục bộ (không in secret ra log).

---

## 3. Bảng Ánh Xạ Dự Án Hook Lab ↔ SKU ↔ Fanpage Abi Sales Studio

| SKU (Abi Sales Studio) | Tên sản phẩm (Chăm Mình & Chăm Nhà) | Giá bán | Hook Lab `project_id` | Fanpage `pageId` |
|---|---|---:|---|---|
| **`GUASHA-304-269`** | Miếng Thép Massage Guasha 304 Nguyên Khối **Sóng Vuốt** (`90×60×4.5 mm · 87.4 g`) | `269.000đ` | `project_e55f0de3-3a20-4463-879f-01c9de99b5ee` | `106168815180647` |
| **`LUOC-SILICONE-129`** | Lược Gội Đầu Massage Silicone Mềm **Sóng Xoa** (`~8 cm`) | `129.000đ` | `proj_d4902e08-2f79-4a04-afaf-36e13c9c7b2b` | `106168815180647` |
| **`TM-SUONGMEM-PRO`** | Cây Chà Lưng & Chải Khô Cán Tre **Sương Mềm** (`40–42 cm`) | `139.000đ` | `proj_9c5ae97b-3236-4ecf-83ff-41133e687e7b` | `106168815180647` |
| *(Phim Ngắn / Kênh phụ)* | Phim Ngắn AI Sài Gòn & Công Sở (Drama nuôi page / kéo traffic) | — | `proj_f6823f50-5c32-47e4-b289-accf52e65a5a` | *(Page vệ tinh)* |

- **Lưu ý độ phân giải:**
  - **Đăng tự động qua Meta Graph API (Cloud-to-Cloud):** Dùng `publicSignedMediaUrl` từ Hook Lab (`1080×1920`, `709³`, `≤ 26 MB` tải cực nhanh, không timeout 35s của Cloudflare Worker).
  - **Đăng tay chuẩn `2K` Siêu Nét (`1440×2560 · 25 Mbps`) trên Meta Business Suite / TikTok / Reels:** Lấy file trực tiếp tại ổ D `D:/_CLAUDE_CODEX_Anti/nhân bản video_creative hook/local-media-output/_THU_VIEN_VIDEO_THANH_PHAM/`.

---

## 4. Bộ Lệnh Cho Agent Trong Session `_Antigravity_Quản trị page và chat bot`

### Cách A — Gọi trực tiếp qua MCP Tools (`creative-hook-lab`)

1. **Lấy trọn gói Social Plan + Performance Plan + Video (có link ký sẵn) + Caption đã duyệt CD (1 lệnh):**
   - Tool: `chl_get_social_publish_bundle`
   - Arguments:
     ```json
     {
       "sku_code": "GUASHA-304-269",
       "platform": "facebook_reels",
       "only_approved": true,
       "ttl_hours": 48
     }
     ```
   - Đầu ra gồm:
     - `socialPlan`: lịch 4 tuần (`weeks`), tỷ lệ danh mục (`creativePortfolioMix`: 60% Branding / 40% Performance), danh sách `concepts`.
     - `performancePlan`: mục tiêu Phase 1/2 (`brandRollup`: ngân sách, ROAS, đơn hàng), Unit Economics từng SKU (`skus`), trạng thái tuân thủ `TT 06/2011` (`complianceSummary`).
     - `publishQueue[]`: từng bài đã ghép sẵn **`fullCaption` + `publicSignedMediaUrl` + `postType` + `abiSalesStudioPostPayload`** sẵn sàng gửi thẳng vào `POST /api/admin/pages/106168815180647/posts`.
2. **Cấp lại link ký mới (nếu cần đăng lại hoặc hẹn lịch xa):**
   - Tool: `chl_sign_public_media_url` → `{ "video_id": "evid_guasha304_beauty_v4_2k_subbed", "ttl_hours": 72 }`
3. **Báo ngược về Hook Lab sau khi bài lên Facebook thành công (khép vòng tự học):**
   - Tool: `chl_caption_studio`
   - Đánh dấu đã đăng: `{ "action": "approve", "project_id": "...", "caption_id": "...", "qa_status": "cd_approved", "publish_status": "published", "approved_by": "abi-sales-studio-publisher", "external_post_id": "<fbPostId>" }`
   - Ghi nhận chỉ số thật: `{ "action": "log_metrics", "project_id": "...", "caption_id": "...", "views": 12500, "comments": 42, "shares": 19, "orders": 6, "source_origin": "abi_sales_studio_meta_sync", "recorded_by": "abi-sales-studio-publisher" }`

### Cách B — Chạy 1 dòng CLI Bridge có sẵn (`scripts/hooklab-mcp-publisher.mjs`)

```powershell
# 1. Kiểm tra thông tuyến 100% (MCP + Signed Stream HTTP 206 không cần auth + Abi Sales Studio /health)
node scripts/hooklab-mcp-publisher.mjs doctor

# 2. Kéo toàn bộ Social Plan + Performance Plan + Video + Caption cả 3 SKU về data/hooklab-publish-bundle.json
node scripts/hooklab-mcp-publisher.mjs pull --sku ALL --platform facebook_reels

# 3. Đẩy vào tab "Đăng bài & Bình luận" dưới dạng BẢN NHÁP để anh duyệt trước (AN TOÀN MẶC ĐỊNH)
node scripts/hooklab-mcp-publisher.mjs stage-posts --page 106168815180647 --sku GUASHA-304-269 --mode draft --limit 2

# 4. Hẹn giờ tự động đăng theo Social Plan (khung vàng 12:00 & 20:00 giờ VN · Cron */15 phút tự bắn lên Facebook)
node scripts/hooklab-mcp-publisher.mjs stage-posts --page 106168815180647 --sku ALL --mode schedule --limit 2 --start-date 2026-12-29

# 5. Đăng ngay lập tức lên Facebook (bắt buộc kèm --confirm-live, tự đồng bộ fbPostId ngược về Hook Lab!)
node scripts/hooklab-mcp-publisher.mjs stage-posts --page 106168815180647 --sku GUASHA-304-269 --mode publish --limit 1 --confirm-live

# 6. Đồng bộ ngược tất cả fbPostId đã đăng về Hook Lab Caption Studio
node scripts/hooklab-mcp-publisher.mjs sync-back --page 106168815180647
```

---

## 5. Rào Chắn An Toàn & Điều Kiện Meta Trước Khi Bấm "Đăng Ngay"

1. **Quyền Meta Page Token:** Page Access Token nạp trong Abi Sales Studio phải có đủ scope **`pages_manage_posts`**, **`pages_read_engagement`**, **`pages_manage_engagement`**, **`pages_messaging`** (kiểm tra trong mục **Cài đặt hệ thống** → **Kiểm tra Token**).
2. **Hạn link ký khi hẹn giờ (`scheduled`):** Link ký có hạn tối đa `168h` (`7 ngày`). Với bài hẹn giờ xa hơn `5 ngày`, chạy lại `chl_sign_public_media_url` trước ngày đăng hoặc giữ lịch đăng trong cửa sổ `<= 5 ngày`.
3. **Tuân thủ `TT 06/2011` & Anti-Slop:** Chỉ đăng các caption có `qaStatus: "cd_approved"` hoặc `"golden_verified"` và `lintPass: true`; tuyệt đối không tự chèn từ cấm (`"y tế"`, `"chữa trị"`, `"đặc trị"`, `"giảm đau"`, `"Pro"`).
4. **Quy tắc duyệt chủ:** Mặc định luôn tạo **`draft`** hoặc **`schedule`** trước để anh nhìn trên tab **Đăng bài & Bình luận**, chỉ dùng `--mode publish --confirm-live` khi anh ra lệnh đăng ngay.

---

## 6. Prompt Mẫu Copy-Paste Dán Thẳng Vào Session `_Antigravity_Quản trị page và chat bot`

> Anh chỉ cần copy khung bên dưới dán thẳng vào ô chat của session bên trái (`_Antigravity_Quản trị page và chat bot`):

```text
Đọc ngay hướng dẫn tại `docs/HOOKLAB_MCP_SOCIAL_PUBLISHING_GUIDE.md` và kiểm tra kết nối Hook Lab MCP (`creative-hook-lab`) bằng lệnh:
`node scripts/hooklab-mcp-publisher.mjs doctor`

Sau khi xác nhận `ok: true` và `metaGraphReady: true` (HTTP 200/206):
1. Chạy `node scripts/hooklab-mcp-publisher.mjs pull --sku ALL --platform facebook_reels` (hoặc gọi MCP tool `chl_get_social_publish_bundle`) để kéo toàn bộ Social Plan (lịch 4 tuần, tỷ lệ Branding/Performance), Performance Plan (mục tiêu ngân sách/ROAS/SKU), danh sách Video đã duyệt kèm `publicSignedMediaUrl`, và Caption đã `cd_approved` cho cả 3 SKU (`GUASHA-304-269`, `LUOC-SILICONE-129`, `TM-SUONGMEM-PRO`).
2. Trình bày bảng lịch đăng đề xuất bám đúng Social Plan & Performance Plan cho Fanpage Chăm Mình & Chăm Nhà (`106168815180647`), đồng thời đẩy trước vào mục "Đăng bài & Bình luận" dưới dạng Bản Nháp (`--mode draft`) kèm sẵn kịch bản Comment → Messenger DM cho từng SKU.
3. Chờ anh xác nhận bài nào đổi sang Hẹn Giờ (`--mode schedule`) hoặc Đăng Ngay (`--mode publish --confirm-live`), sau khi đăng thành công thì chạy `sync-back` để cập nhật `fbPostId` ngược về Creative Hook Lab.
```
