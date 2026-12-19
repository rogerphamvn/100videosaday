# Hướng dẫn nối MCP Angle Radar cho Claude · Codex · Antigravity

**Bản 1.0 · 16/12/2026** — bộ kit: `server.py` (MCP stdio), `engine.py` (cào + phân tích), `classify.py` (18 angle), `assets/filters.json`, `mcp-configs/` (4 file cấu hình mẫu), `test_client.py`.

> Mục tiêu: agent (Claude Code / Claude Desktop / OpenAI Codex CLI / Google Antigravity) gọi **cùng một bộ tool** để cào ad thắng từ TikTok Creative Center Top Ads, gắn nhãn 18 angle, chấm `win_index`, đọc báo cáo, và đẩy kết quả vào web app EVG Growth OS (`/#/angles`).

---

## 0. TL;DR — 3 bước

```bash
# 1) Giải nén kit + cài (1 lần)
sudo mkdir -p /opt/angle-radar && sudo chown $USER /opt/angle-radar
unzip evg-angle-mcp-kit.zip -d /opt/angle-radar
bash /opt/angle-radar/install.sh /opt/angle-radar

# 2) Khai báo server vào agent (chọn 1 trong 4 mục ở phần 5)

# 3) Kiểm tra + chạy
python3 /opt/angle-radar/test_client.py
claude mcp list          # hoặc codex mcp list / xem bảng MCP trong Antigravity
```

Trong agent, chỉ cần nói:

> *“Dùng **angle-radar** chạy radar VN 30+180 ngày, xong thì tóm tắt top 10 angle thắng và 4 gap cho anh.”*

---

## 1. Cái này làm được gì

| Việc | Tool | Kết quả |
|---|---|---|
| Cào Top Ads TikTok (VN, 30/180 ngày, sort For You/CTR) | `angle_radar_run` | `raw/tiktok_topads.jsonl` (~1.000 ad) |
| Xem job đang chạy tới đâu | `angle_radar_job` | trạng thái + log + kết quả |
| Phân tích lại từ dữ liệu thô | `angle_radar_analyze` | `data/winning-angles.json` + CSV |
| Đọc báo cáo (KPI, top angle, gap) | `angle_radar_summary` | KPIs + top 10 angle + framework + media patterns |
| Lấy ad thắng thật (lọc theo angle/ngành) | `angle_radar_top_ads` | title, brand, CTR, like, duration, win, cover |
| Danh mục 18 angle + từ khoá | `angle_radar_angles` | 18 nhóm angle đầy đủ |
| Trạng thái dữ liệu đang có | `angle_radar_status` | đã cào chưa, bao nhiêu ad, report chưa |
| Đẩy vào web app EVG | `angle_radar_publish` | copy `winning-angles.json` + `angle-media/` |

Luồng chuẩn: `run` → `job` (chờ done) → `summary` → `top_ads` → (agent viết hook / đối chiếu framework) → `publish`.

---

## 2. Kiến trúc

```
┌──────────────────────┐   stdio (JSON-RPC 2.0)   ┌───────────────────────┐
│ Claude Code / Desktop│ ───────────────────────► │  server.py            │
│ Codex CLI            │ ◄─────────────────────── │  (MCP server, 8 tool) │
│ Antigravity          │                          └──────────┬────────────┘
└──────────────────────┘                                     │ gọi hàm
                                                             ▼
┌──────────────────────┐    Playwright + Chromium   ┌───────────────────────┐
│ ads.tiktok.com       │ ◄────────────────────────  │  engine.py            │
│ Creative Center      │    (bắt JSON top_ads)      │  crawl / analyze      │
└──────────────────────┘                            └──────────┬────────────┘
                                                             ▼
                          $ANGLE_RADAR_HOME/raw/tiktok_topads.jsonl
                          $ANGLE_RADAR_HOME/data/winning-angles.json (+CSV, thumbs)
                                                             │ publish
                                                             ▼
                          evg-mkt-os/public/winning-angles.json  →  deploy  →  /#/angles
```

- Server là **stdio** (đơn giản nhất, chạy local trên máy anh/VPS): client khởi chạy `python3 server.py` rồi nói chuyện qua stdin/stdout. Không cần mở port, không cần token.
- Server **không phụ thuộc thư viện MCP** — chỉ Python 3.9+ (JSON-RPC tự cài). Chỉ lúc cào mới cần Playwright + Chromium.
- Cào chạy **nền** (thread) vì mất 8–20 phút; `angle_radar_run` trả `job_id` ngay, agent poll `angle_radar_job`.

---

## 3. Cài đặt

### 3.1 Yêu cầu

| Thành phần | Ghi chú |
|---|---|
| Python 3.9+ | Linux / macOS / Windows đều được |
| Playwright + Chromium | Bắt buộc để cào (`pip install playwright && playwright install chromium`) |
| Pillow | Tuỳ chọn — tải/resize ảnh cover ad thắng |
| ImageMagick | Không cần (đã dùng Pillow) |

### 3.2 Cài (Ubuntu VPS / macOS / WSL)

```bash
sudo mkdir -p /opt/angle-radar && sudo chown $USER /opt/angle-radar
unzip evg-angle-mcp-kit.zip -d /opt/angle-radar
bash /opt/angle-radar/install.sh /opt/angle-radar
```

`install.sh` sẽ:
1. Copy `server.py`, `engine.py`, `classify.py`, `assets/filters.json`, `mcp-configs/*` vào `/opt/angle-radar`
2. `pip install -r requirements.txt` (playwright, pillow)
3. `python3 -m playwright install chromium`

> Máy có sẵn Chromium hệ thống (vd `/usr/local/bin/chromium`): engine tự tìm. Muốn ép đường dẫn khác thì set `CHROMIUM_PATH=/duong/dan/chromium`.

### 3.3 Windows (PowerShell)

```powershell
Expand-Archive .\evg-angle-mcp-kit.zip -DestinationPath C:\angle-radar -Force
cd C:\angle-radar
py -3 -m pip install -r requirements.txt
py -3 -m playwright install chromium
```

*(Trong config đổi `python3` → `py` nếu máy anh không có lệnh `python3`.)*

### 3.4 Biến môi trường (tuỳ chọn)

| Biến | Ý nghĩa | Mặc định |
|---|---|---|
| `ANGLE_RADAR_HOME` | Thư mục dữ liệu (raw, report, thumbs) | `~/.angle-radar` |
| `ANGLE_RADAR_PUBLISH_DIR` | Thư mục `public/` của web app để `publish` | *(không set → phải truyền `target_dir`)* |
| `CHROMIUM_PATH` | Đường dẫn Chromium/Chrome nếu không muốn Playwright tự tìm | dò `/usr/local/bin/chromium`, `/usr/bin/chromium`, … |

### 3.5 Test trước khi nối agent

```bash
ANGLE_RADAR_HOME=/opt/angle-radar/data python3 /opt/angle-radar/test_client.py
```

Thấy `OK initialize`, danh sách 8 tool, rồi `TEST_CLIENT_OK` là server chạy. Chưa cào thì `status` báo `has_raw: false` — bình thường.

Test cào nhanh (1 lượt, 1 lần View More, ~15 giây):

```bash
export ANGLE_RADAR_HOME=/opt/angle-radar/data
python3 /opt/angle-radar/engine.py crawl --periods 30 --orders for_you --max-clicks 1
# → unique ~50 ad
```

---

## 4. 8 tool — bảng tham số & ví dụ

### 4.1 `angle_radar_run` — chạy trọn vòng (nền)

| Tham số | Mặc định | Ý nghĩa |
|---|---|---|
| `country` | `"VN"` | Mã quốc gia TikTok |
| `periods` | `[30, 180]` | Cửa sổ ngày |
| `orders` | `["for_you", "ctr"]` | `for_you` \| `ctr` \| `likes` |
| `max_clicks` | `40` | Số lần bấm “View More” mỗi lượt (mỗi lần ~40–50 ad) |
| `thumbs` | `true` | Tải ảnh cover ad thắng (Pillow) |
| `wait_s` | `0` | > 0 thì chờ tối đa bấy nhiêu giây rồi trả trạng thái; `0` = trả `job_id` ngay |

Gọi mẫu:

```json
{ "name": "angle_radar_run",
  "arguments": { "country": "VN", "periods": [30, 180], "orders": ["for_you", "ctr"], "max_clicks": 40 } }
```

Trả về: `{ job_id, status: "running", progress, log_tail, ... }`.

Thời gian ước tính: mỗi lượt (period × order) ~2–4 phút với `max_clicks=40`; 4 lượt ~8–16 phút. Muốn nhanh: `periods=[30], orders=["ctr"], max_clicks=20` (~2 phút).

### 4.2 `angle_radar_job` — theo dõi job

Tham số: `job_id`. Trả `status` (`running` / `done` / `error`), `progress`, `log_tail`, `result` (khi done: `kpis`, `top_angles`, `report_path`).

> Lưu job trong RAM của server: restart agent/server giữa chừng thì `job_id` mất — dữ liệu cào dở trong `raw/*.new` cũng không được nhận. Lúc đó chỉ cần chạy lại `angle_radar_run`.
> Khi job `done`, **dữ liệu đã ghi xong** — không cần chạy lại `analyze`.

### 4.3 `angle_radar_status`

Không tham số. Trả: `has_raw`, `has_report`, `raw_lines`, `kpis`, `captured_at`, `top_angles` (5), `thumbs`, `meta`.

### 4.4 `angle_radar_analyze`

| Tham số | Mặc định | Ý nghĩa |
|---|---|---|
| `thumbs` | `false` | Tải/resize ảnh cover (chậm hơn) |
| `raw_path` | — | File jsonl khác (tuỳ chọn) |

Phân tích lại trong vài giây. Dùng khi đã có dữ liệu thô, hoặc sau khi sửa bộ từ khoá trong `classify.py`.

### 4.5 `angle_radar_summary`

Tham số: `top` (mặc định 10). Trả: `meta`, `kpis`, `top_angles` (kèm `examples`), `framework` (full/partial/gap), `media_patterns`, `summary` (text ngắn để agent đọc nhanh).

### 4.6 `angle_radar_top_ads`

| Tham số | Mặc định | Ý nghĩa |
|---|---|---|
| `angle_id` | — | `A1`…`A18` — lấy ad mẫu trong angle đó |
| `industry` | — | Lọc ngành (vd `Skincare`) |
| `min_win` | `0` | Ngưỡng win tối thiểu (0–1) |
| `limit` | `10` | Số ad trả về |

### 4.7 `angle_radar_angles`

Trả 18 angle: `id`, `name`, `short`, `desc`, `keywords`. Dùng để agent viết hook phủ đúng angle / tránh trùng.

### 4.8 `angle_radar_publish`

| Tham số | Mặc định | Ý nghĩa |
|---|---|---|
| `target_dir` | `$ANGLE_RADAR_PUBLISH_DIR` | Thư mục `public/` của `evg-mkt-os` |
| `with_thumbs` | `true` | Copy luôn `angle-media/*.jpg` |

Copy `winning-angles.json` → `target_dir/winning-angles.json`, ảnh → `target_dir/angle-media/`. Sau đó build + deploy app như bình thường để trang `/#/angles` nhận dữ liệu mới.

---

## 5. Nối vào từng agent

Tất cả dùng chung một khối JSON `mcpServers` (trừ Codex dùng TOML):

```json
{
  "mcpServers": {
    "angle-radar": {
      "command": "python3",
      "args": ["/opt/angle-radar/server.py"],
      "env": {
        "ANGLE_RADAR_HOME": "/opt/angle-radar/data",
        "ANGLE_RADAR_PUBLISH_DIR": "/opt/evg-mkt-os/public"
      }
    }
  }
}
```

*(Windows: đổi `command` thành `py`, `args` thành `["-3", "C:\\angle-radar\\server.py"]`.)*

### 5.1 Claude Code (CLI)

**Cách A — lệnh CLI (nhanh nhất):**

```bash
claude mcp add angle-radar \
  -e ANGLE_RADAR_HOME=/opt/angle-radar/data \
  -e ANGLE_RADAR_PUBLISH_DIR=/opt/evg-mkt-os/public \
  -- python3 /opt/angle-radar/server.py

claude mcp list        # thấy angle-radar ... ✓ Connected
```

Muốn dùng cho mọi project: thêm `--scope user` sau `add`.

**Cách B — file `.mcp.json` ở gốc project** (commit cho cả team dùng): copy `mcp-configs/claude-code.mcp.json` thành `.mcp.json` rồi sửa đường dẫn.

**Kiểm tra trong phiên Claude Code:** gõ `/mcp` → thấy `angle-radar` xanh, 8 tool. Thử: *“gọi angle-radar status xem có dữ liệu gì”*.

### 5.2 Claude Desktop

Mở file cấu hình (tạo mới nếu chưa có):

| OS | Đường dẫn |
|---|---|
| macOS | `~/Library/Application Support/Claude/claude_desktop_config.json` |
| Windows | `%APPDATA%\Claude\claude_desktop_config.json` |
| Linux | `~/.config/Claude/claude_desktop_config.json` |

Dán nội dung `mcp-configs/claude-desktop-config.json` (khối `mcpServers` ở trên, gộp vào file nếu đã có server khác). **Thoát hẳn Claude Desktop rồi mở lại** (không chỉ đóng cửa sổ). Trong chat thấy biểu tượng công cụ 🔨 → bấm vào thấy `angle-radar` với 8 tool.

### 5.3 OpenAI Codex CLI

Sửa `~/.codex/config.toml` (Windows: `%USERPROFILE%\.codex\config.toml`), thêm khối:

```toml
[mcp_servers.angle-radar]
command = "python3"
args = ["/opt/angle-radar/server.py"]
env = { ANGLE_RADAR_HOME = "/opt/angle-radar/data", ANGLE_RADAR_PUBLISH_DIR = "/opt/evg-mkt-os/public" }
startup_timeout_sec = 20
tool_timeout_sec = 1200
```

- `tool_timeout_sec` để đủ thời gian cho lệnh dài (publish, analyze có thumbs). Job cào chạy nền nên tool trả về ngay, không sợ timeout.
- Kiểm tra: `codex mcp list` (bản Codex mới có nhóm lệnh `codex mcp`); hoặc mở phiên Codex, bảo nó *“list MCP tools”*.
- Nếu Codex hỏi approve khi gọi tool → cho phép (phiên interactive). Muốn tự chạy: cấu hình approval của Codex theo cách anh đang dùng.

File mẫu: `mcp-configs/codex-config.toml`.

### 5.4 Google Antigravity

Antigravity quản lý MCP trong **Agent Manager**:

1. Mở **Agent Manager** → mục **MCP** (hoặc nút `...` → *MCP Servers* / *Manage MCP*).
2. Chọn **View raw config** (hoặc *Add MCP server* → tuỳ bản có ô dán JSON). Nó mở file `mcp_config.json` — dùng đúng file đó.
3. Thêm khối:

```json
{
  "mcpServers": {
    "angle-radar": {
      "command": "python3",
      "args": ["/opt/angle-radar/server.py"],
      "env": {
        "ANGLE_RADAR_HOME": "/opt/angle-radar/data",
        "ANGLE_RADAR_PUBLISH_DIR": "/opt/evg-mkt-os/public"
      }
    }
  }
}
```

4. Lưu → **Reload / Refresh MCP** → trong danh sách MCP thấy `angle-radar` bật xanh.
5. Trong cửa sổ agent (Editor hoặc Manager), bảo: *“dùng tool angle-radar chạy radar VN”*.

> Giao diện Antigravity thay đổi theo phiên bản: chỗ nào có *MCP* trong Agent Manager thì đó là nơi thêm; nếu bản của anh chỉ cho dán JSON thì dán đúng khối trên (Antigravity dùng chuẩn `mcpServers` giống Claude). File mẫu: `mcp-configs/antigravity-mcp-config.json`.

### 5.5 Client khác (Cursor / Windsurf / Cline / Continue…)

Cùng chuẩn `mcpServers` ở trên: Cursor → `~/.cursor/mcp.json` (hoặc `.cursor/mcp.json` trong project); Windsurf → `~/.codeium/windsurf/mcp_config.json`; Cline → panel MCP → *Configure MCP Servers*. Tất cả đều nhận khối JSON y hệt.

---

## 6. Prompt mẫu dán thẳng cho agent

**Chạy radar đầy đủ:**
> Dùng tool `angle-radar`: gọi `angle_radar_run` với country VN, periods [30,180], orders ["for_you","ctr"]. Poll `angle_radar_job` mỗi 30 giây tới khi done/error. Xong thì gọi `angle_radar_summary` top 10 và báo: top 5 angle thắng, 4 gap framework, media pattern theo độ dài, tổng số ad.

**Chạy nhanh để test:**
> Dùng `angle-radar` chạy `angle_radar_run` với periods [30], orders ["ctr"], max_clicks 20, wait_s 0. Poll tới khi xong rồi tóm tắt.

**Lấy ad thắng làm ví dụ viết hook:**
> Gọi `angle_radar_top_ads` với angle_id A12, limit 10. Đọc 10 title đó, rút ra công thức hook, rồi viết 15 hook mới cho SKU xịt khử mùi theo đúng angle A12 (giữ giọng miền Nam, dưới 12 chữ).

**Đối chiếu framework:**
> Gọi `angle_radar_summary`. Đối chiếu 18 angle với EVG Master Framework v1.2 (S1–S8, 8 verbal hook, 9 visual hook): liệt kê angle nào framework còn thiếu device, đề xuất bổ sung cụ thể.

**Đẩy vào web app:**
> Gọi `angle_radar_publish` với with_thumbs true. Báo lại số ảnh đã copy và nhắc anh deploy lại EVG Growth OS.

**Kiểm tra trạng thái:**
> Gọi `angle_radar_status`, cho anh biết dữ liệu đang có bao nhiêu ad, báo cáo chụp lúc nào.

---

## 7. Đẩy kết quả vào web app EVG Growth OS

Kết quả publish nằm ở thư mục `public/` của app (`evg-mkt-os/public/`):

```
evg-mkt-os/public/
  winning-angles.json      ← report (AnglesPage fetch('/winning-angles.json'))
  angle-media/<ad_id>.jpg  ← thumbnail 360×640 (nếu with_thumbs=true)
```

Sau đó build + deploy app EVG như bình thường (giữ nguyên domain `evg-mkt-os-7q4x.web.zaka.live`), mở `https://evg-mkt-os-7q4x.web.zaka.live/#/angles` để kiểm tra.

Nếu không set `ANGLE_RADAR_PUBLISH_DIR`, gọi tool kèm `target_dir`:

```json
{ "name": "angle_radar_publish", "arguments": { "target_dir": "/duong/dan/evg-mkt-os/public", "with_thumbs": true } }
```

---

## 8. Tự động hoá (cron hằng ngày)

Chạy radar 06:00 VN mỗi ngày, rồi publish:

```cron
0 6 * * * cd /opt/angle-radar && ANGLE_RADAR_HOME=/opt/angle-radar/data ANGLE_RADAR_PUBLISH_DIR=/opt/evg-mkt-os/public /usr/bin/python3 engine.py run --country VN --periods 30,180 --orders for_you,ctr --max-clicks 40 >> /opt/angle-radar/cron.log 2>&1 && /usr/bin/python3 engine.py publish /opt/evg-mkt-os/public >> /opt/angle-radar/cron.log 2>&1
```

Sau cron thì deploy lại app (hoặc để CI deploy) để trang `/angles` có số mới.

---

## 9. Nghiệm thu (checklist)

| # | Kiểm gì | Kỳ vọng |
|---|---|---|
| 1 | `python3 test_client.py` | `OK initialize` + 8 tool + `TEST_CLIENT_OK` |
| 2 | `engine.py crawl --periods 30 --orders for_you --max-clicks 1` | `unique` ≈ 50, `elapsed_s` ~12–20s |
| 3 | `angle_radar_run` + poll `angle_radar_job` | job `done`, `kpis.raw_ads` ≥ 500 (nếu max_clicks 40) |
| 4 | `angle_radar_summary` | `kpis.top_angle` + 18 angle + `gap_count` |
| 5 | `angle_radar_top_ads` A12 | trả ≥ 3 ad có title thật |
| 6 | `angle_radar_publish` | `winning-angles.json` + ảnh đã copy |
| 7 | Agent thấy tool | Claude `/mcp`, Codex list tools, Antigravity danh sách MCP |
| 8 | Trang `/angles` sau deploy | số liệu mới, không lỗi console |

---

## 10. Xử lý sự cố

| Lỗi / hiện tượng | Nguyên nhân | Cách xử lý |
|---|---|---|
| `Thiếu Playwright...` | Chưa cài playwright | `pip install playwright && playwright install chromium` |
| `executable doesn't exist` / chromium not found | Playwright chưa tải browser hoặc máy dùng Chromium hệ thống | `playwright install chromium`; hoặc `export CHROMIUM_PATH=/duong/dan/chromium` |
| `Không lấy được ad nào` | Mạng chặn TikTok, đổi giao diện, chưa mở trang | Thử tay mở link Top Ads trong trình duyệt; đổi mạng/VPN; chạy lại; giảm `max_clicks` |
| Job `error` giữa chừng | Một lượt bị chặn | Xem `log_tail`; chạy lại `angle_radar_run` với ít period/order hơn |
| Agent gọi tool báo “tool not found” | Client chưa reload / sai đường dẫn server | Restart app; `claude mcp list`; chạy `python3 /opt/angle-radar/server.py` bằng tay xem có lỗi import |
| Client timeout khi gọi | Gọi `analyze` có `thumbs=true` lâu, hoặc client timeout thấp | Dùng job nền (`run`) và poll; tăng timeout (Codex: `tool_timeout_sec`) |
| `Chưa có winning-angles.json` | Chưa analyze | Chạy `angle_radar_run` hoặc `angle_radar_analyze` |
| `publish` báo thiếu target | Chưa set env | Truyền `target_dir` hoặc set `ANGLE_RADAR_PUBLISH_DIR` |
| Kết quả khác lần trước | TikTok đổi UI / dữ liệu thay đổi theo ngày | Đối chiếu `meta.captured_at`; chấp nhận biến động |

---

## 11. Giới hạn & lưu ý (nói thật)

- `win_index` = percentile CTR (65%) + percentile like (35%) trong tập ad **tiếng Việt** — **không phải doanh thu/CVR**, chỉ là chỉ báo sức hút sáng tạo. Đọc cùng số liệu chạy thật ở bước G7.
- Gắn nhãn angle dựa trên **title + hashtag** (từ khoá trong `classify.py`) → phủ ~69% ad; ad không khớp từ khoá bị bỏ. Muốn phủ thêm thì bổ sung `kw` trong `classify.py` rồi `angle_radar_analyze` lại.
- Cào dựa vào giao diện/endpoint `top_ads/v2/list` của TikTok Creative Center → TikTok đổi giao diện có thể làm vỡ selector; khi đó sửa `engine.py` (`_crawl_run`) hoặc chờ cập nhật.
- Chỉ lấy được ad **công khai** ở Top Ads (không lấy ad ẩn, không lấy doanh số). Không có tài khoản/đăng nhập TikTok nào bị đụng.
- Chạy 4 lượt với `max_clicks=40` sẽ ra khoảng 900–1.000 ad; đừng spam dày hơn 1–2 lần/ngày.

---

## 12. Sửa nhanh khi cần

| Muốn đổi | Sửa ở đâu |
|---|---|
| Thêm/bớt từ khoá angle, thêm angle mới | `classify.py` → `ANGLES` (mỗi angle: `id`, `name`, `short`, `desc`, `kw`) |
| Nhiều quốc gia hơn | tham số `country` của `angle_radar_run` / `--country` (cào VN mặc định lọc tiếng Việt ở `analyze` — muốn nước khác thì sửa filter `_lang == 'vi'`) |
| Số thumbs / kích thước | `engine.py` → `_download_thumbs` |
| Tên field cho web app | `engine.py` → `payload` (khớp `AnglesPage.tsx` đang đọc) |
| Thư mục dữ liệu | `ANGLE_RADAR_HOME` |
