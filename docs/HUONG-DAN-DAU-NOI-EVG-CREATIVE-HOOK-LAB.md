# HƯỚNG DẪN ĐẤU NỐI EVG GROWTH OS ↔ CREATIVE HOOK LAB

**Phiên bản:** 1.1 · 15/12/2026  
**Đích (Creative Hook Lab):** `https://100videosaday.happy-candlevn.workers.dev/workflow`  
**Nguồn (EVG Growth OS):** `https://evg-mkt-os-7q4x.web.zaka.live`

---

## 1. Tóm tắt kiến trúc & phân vai

- **EVG Growth OS** là nguồn chân lý sản phẩm (`intake`, `claim_gap`, `analysis`, `concepts`, `hooks`, `meats`, `ctas`, `variants`, `prompts`, `qa`).
- **Creative Hook Lab** nhận gói `Creative Handoff v1` (`evg-creative-hooklab/1.0`) qua **server-to-server API (Cách C)** hoặc **Import JSON / dán tay trong UI (Cách A)**, giữ nguyên ID (`K1..K3`, `H01..H50`, `variant_id`, `asset_id`) và cho phép duyệt taste hook + video plan 45–60 giây để xuất ngược về EVG (`hooks_hooklab`, `hooklab_review`, `assets_patch`) mà không ghi đè dữ liệu gốc.
- Do Hook Lab bật `X-Frame-Options: DENY` và `Content-Security-Policy: frame-ancestors 'none'; default-src 'self'`, **không nhúng iframe và không fetch chéo từ browser EVG**. Luôn đi qua server-to-server hoặc mở tab `/workflow`.

---

## 2. Endpoints chính thức trên Cloudflare Worker (`cloudflare/evg-handoff.mjs`)

| Route | Auth | Chức năng |
|---|---|---|
| `POST /api/integrations/evg/handoff` | `Authorization: Bearer <EVG_TOKEN>` (server-to-server) **hoặc** session cookie + same-origin `Origin` (UI) | Kiểm tra phiên bản `evg-creative-hooklab/`, quét cổng G-H1 → G-H6 (chặn cứng nếu lộ secret ở G-H6), idempotent theo `(sku, generated_at)`, tạo/gắn `production_projects` và lưu `evg_handoffs` + `workflow_drafts` + `workflow_stage_outputs` với `origin='imported'`, `authoring_trust='unverified_external'`. |
| `GET /api/integrations/evg/handoff?projectId=...` hoặc `?sku=...` | Bearer token **hoặc** session cookie | Liệt kê tối đa 20 handoff gần nhất của dự án hoặc SKU kèm kết quả gate và review. |
| `GET /api/integrations/evg/handoff/:id` | Bearer token **hoặc** session cookie | Đọc chi tiết 1 handoff. |
| `GET /api/integrations/evg/handoff/:id/review` | Bearer token **hoặc** session cookie | Trả payload ghi ngược về EVG (`hooks_hooklab`, `hooklab_review`, `assets_patch`). |
| `POST /api/integrations/evg/handoff/:id/review` | Bearer token **hoặc** session cookie + same-origin | Lưu danh sách `approved_hook_ids`, `taste_scores`, `hook_notes`, `video_plans`, `reviewer` (bắt buộc mọi `hook_id` phải thuộc handoff gốc). |

### D1 Migration

- `cloudflare/migrations/0010_evg_handoff.sql` tạo bảng `evg_handoffs` với `UNIQUE (sku, generated_at)` để chống gửi trùng khi retry.
- Secret `EVG_TOKEN` chỉ khai báo ở Worker Secrets / `.dev.vars` (mẫu tại `.env.example`); nếu chưa cấu hình, route Bearer trả `503 evg_integration_not_configured` (fail closed).

---

## 3. Bảng ánh xạ trường EVG → Hook Lab (4 bước)

| Bước Hook Lab | Nguồn EVG | Quy tắc áp dụng trong `integrations/evg-handoff.mjs` |
|---|---|---|
| **01 Nguồn thật** | `intake` + `project` | `ten`/`name`, `sku`, `loai`, `gia_ban` (`price_vnd` + `price_text`), `bao_bi`, `cong_dung[]` → `{claim, source}`, `diem_ban[]` → `{point, source}`, `usps[]`, `rtbs[]`, `proof[]`, `phap_ly`, `kenh[]`, `flash_sale`, `anh_sp[]`, `unit_economics`, `brief`. Thiếu trường để `null` hoặc `[]`, không tự bịa. |
| **02 Motivator** | `claim_gap` + `analysis` + `concepts[]` | `key_message`, `counter_message`, `reason_to_believe[]`, `gap[]`, `consumer_benefits[]`, 3 motivators `K1..K3` (`driver`, `barrier`, `benefit`, `mechanism`, `anxiety_go`, `awareness`, `pain_ids`). |
| **03 Creative hooks** | `hooks[]` | Giữ nguyên `id`, `concept`, `type`, `text`, `verbal_style`, `visual_style`, `awareness`, `psychology`, `pain_ids`, `score`, `score_avg` (tính trung bình S.C.O.R.E nếu thiếu), `source`; xếp giảm dần và chọn sẵn `selected_top` (15 hook đầu). |
| **04 Video plan (45–60s)** | `prompts[]` (fallback top 10 `variants[]` theo `uu_tien` kèm cảnh báo `[V01]`) + `meats[]` + `ctas[]` | Chuẩn hóa timeline về 52s (trong khung 45–60s) theo 5 vai trò `hook (3s) → context (6s) → meat (30s chia theo beats) → proof (6s) → cta (7s)`, giữ nguyên `variant_id`, `asset_id`, `product_truth.{ref_images, must_keep, forbidden_changes}` và `negative`. |

---

## 4. Công cụ CLI & UI trong repo

### CLI `tools/evg-to-hooklab.mjs`

```bash
# Chuyển bundle EVG -> 3 file (handoff JSON, bản paste 4 khối, báo cáo gate G-H1..G-H6)
node tools/evg-to-hooklab.mjs path/to/sku-bundle.json --out ./out

# Chuyển và đẩy thẳng lên Worker (đọc EVG_TOKEN từ biến môi trường, không lưu file)
EVG_TOKEN="..." node tools/evg-to-hooklab.mjs path/to/sku-bundle.json --out ./out --push https://100videosaday.happy-candlevn.workers.dev
```

### Giao diện `/workflow` (`prototype-v2/evg-handoff-ui.js`)

- Nút **Đấu nối EVG** ở sidebar / strip `Creative của dự án` mở hộp thoại 2 tab:
  1. **Import JSON / Bundle EVG**: đọc file `.json` hoặc dán trực tiếp `{ project, artifacts }` hay `Creative Handoff v1`, hiển thị kết quả cổng `G-H1..G-H6` trước khi gửi `POST /api/integrations/evg/handoff`.
  2. **Duyệt 4 bước & Xuất ngược EVG**: xem đủ 4 bước `01 Nguồn thật` → `02 Motivator` → `03 Creative hooks` (tích chọn taste + ghi chú) → `04 Video plan (45–60s)`, lưu về D1 (`POST .../review`) và tải file `<SKU>-hooklab-review.json` để ghi ngược vào EVG.

---

## 5. Cổng nghiệm thu (G-H1 → G-H6)

- **G-H1 (`[N01]`)**: 100% `claims`, `selling_points`, `rtbs` có `source`.
- **G-H2 (`[H01..H03]`)**: `>= 50` hooks, đủ `concept`, `awareness`, `score`, `selected_top` hợp lệ, hook `Unaware` không nhắc giá/tiền.
- **G-H3 (`[V02..V03]`)**: Tổng `duration_s` mỗi video plan nằm trong `[45, 60]` và mọi cảnh có `spoken` hoặc `on_screen`.
- **G-H4 (`[N05]`, `[V04]`)**: Có ảnh sản phẩm `01_nguon_that.images` và `product_truth` có `ref_images`, `must_keep`, `forbidden_changes`.
- **G-H5 (`[I01]`)**: Khớp `sku`, `concept_id`, `hook_id`, `variant_id`, `asset_id`.
- **G-H6 (`[S01]`)**: Không chứa token/secret trong payload (bị chặn HTTP `422` nếu phát hiện).
