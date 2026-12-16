# Creative Hook Lab — MCP Hub (Antigravity · Claude Code/Desktop · Codex CLI · Cursor · Windsurf)

Repo cung cấp **2 MCP stdio server không phụ thuộc SDK ngoài** để bất kỳ coding agent nào kết nối thẳng với **Creative Hook Lab** trên Cloudflare Worker (`https://100videosaday.happy-candlevn.workers.dev`):

1. **`creative-hook-lab`** (`mcp/creative-hook-lab-mcp.mjs` — Node.js, **7 tools**):
   - `chl_parse_rd_report`: Bóc báo cáo R&D / Hero-Finder `.html`/`.md` thành Fact Sheet nén `≤ 3,5k` ký tự (CINAI Context Envelope) + prompt sẵn cho agent.
   - `chl_validate_handoff`: Kiểm tra cổng `G-H1 → G-H6` trước khi đẩy.
   - `chl_push_handoff`: Đẩy gói `Creative Handoff v1` lên live Worker (`POST /api/integrations/evg/handoff`).
   - `chl_get_project_handoff`: Đọc lại handoff đã lưu theo `projectId` hoặc `sku`.
   - `chl_export_studios`: Biên dịch 2 file HTML Studio chạy offline (`Social Plan Studio` + `Concept Detail Studio`).
   - `chl_get_angle_radar`: Đọc báo cáo **Winning Angle Radar VN** đang live trên Worker (`GET /api/integrations/angle-radar`).
   - `chl_push_angle_radar`: Đẩy trực tiếp `winning-angles.json` lên live Worker (`POST /api/integrations/angle-radar`) — cập nhật ngay màn hình `/workflow?view=angles` mà không cần redeploy.

2. **`angle-radar`** (`mcp/angle-radar/server.py` — Python 3.9+, **8 tools**):
   - `angle_radar_run`: Cào nền TikTok Creative Center Top Ads (`VN`, `30+180 ngày`, `for_you + ctr`) → lọc tiếng Việt → gắn 18 nhãn angle → chấm `win_index`.
   - `angle_radar_job`: Poll tiến độ job cào nền theo `job_id`.
   - `angle_radar_status`: Kiểm tra trạng thái dữ liệu thô & báo cáo hiện có.
   - `angle_radar_analyze`: Phân tích lại từ `raw/tiktok_topads.jsonl` (mất vài giây).
   - `angle_radar_summary`: Đọc KPI, top 10 angle thắng, 4 gap Framework v1.2, media pattern theo độ dài.
   - `angle_radar_top_ads`: Lọc ad thắng thật theo `angle_id` (`A1..A18`), `industry`, `min_win`.
   - `angle_radar_angles`: Lấy danh mục 18 nhóm angle + bộ từ khóa nhận diện để viết hook phủ Gate G9.
   - `angle_radar_publish`: Copy `winning-angles.json` (đã làm sạch CSP) + `angle-media/*.jpg` vào `ANGLE_RADAR_PUBLISH_DIR`, **và hỗ trợ `push_live: true`** để đẩy thẳng lên live Cloudflare Worker (`POST /api/integrations/angle-radar`).

---

## 1. Bí mật kết nối (`EVG_TOKEN`)

Cả 2 server dùng chung `EVG_TOKEN` (Bearer token server-to-server, không bao giờ commit vào Git hoặc lộ ra trình duyệt):

```powershell
npx wrangler secret put EVG_TOKEN
```

## 2. Cấu hình mẫu cho từng Coding Agent

Các file mẫu (không chứa secret) nằm sẵn tại `mcp/configs/`:

| Coding Agent | File cấu hình | File mẫu trong repo |
|---|---|---|
| **Google Antigravity** | `C:\Users\admin\.gemini\antigravity\mcp_config.json` (Agent Manager → MCP → View raw config → Reload) | `mcp/configs/antigravity-mcp-config.json` |
| **Claude Code CLI** | `.mcp.json` ở gốc project hoặc `claude mcp add ...` | `mcp/configs/claude-code.mcp.json` |
| **Claude Desktop** | `%APPDATA%\Claude\claude_desktop_config.json` (Windows) / `~/Library/Application Support/Claude/claude_desktop_config.json` (macOS) | `mcp/configs/claude-code.mcp.json` |
| **OpenAI Codex CLI** | `%USERPROFILE%\.codex\config.toml` / `~/.codex/config.toml` | `mcp/configs/codex-config.toml` |
| **Cursor / Windsurf / Cline** | `~/.cursor/mcp.json` · `~/.codeium/windsurf/mcp_config.json` | `mcp/configs/antigravity-mcp-config.json` |

### Lệnh đăng ký nhanh cho Claude Code CLI (Windows PowerShell)
```powershell
claude mcp add creative-hook-lab --scope user -e HOOKLAB_BASE_URL=https://100videosaday.happy-candlevn.workers.dev -e EVG_TOKEN=<EVG_TOKEN> -- node "D:/_CLAUDE_CODEX_Anti/nhân bản video_creative hook/mcp/creative-hook-lab-mcp.mjs"
claude mcp add angle-radar --scope user -e PYTHONUTF8=1 -e ANGLE_RADAR_HOME=C:/Users/admin/.angle-radar -e ANGLE_RADAR_PUBLISH_DIR="D:/_CLAUDE_CODEX_Anti/nhân bản video_creative hook/prototype-v2" -e HOOKLAB_BASE_URL=https://100videosaday.happy-candlevn.workers.dev -e EVG_TOKEN=<EVG_TOKEN> -- python "D:/_CLAUDE_CODEX_Anti/nhân bản video_creative hook/mcp/angle-radar/server.py"
```

## 3. Kiểm tra cục bộ trước khi dùng trên Agent

```powershell
# Kiểm tra angle-radar MCP (8 tools)
$env:PYTHONUTF8 = "1"
$env:ANGLE_RADAR_HOME = "C:\Users\admin\.angle-radar"
python "mcp/angle-radar/test_client.py"

# Kiểm tra toàn bộ tích hợp Worker + MCP
node scripts/test-angle-radar.mjs
node scripts/test-rd-mcp-bridge.mjs
```

Xem thêm hướng dẫn đầy đủ 12 mục của bộ Angle Radar tại [`mcp/angle-radar/HUONG-DAN-MCP-ANGLE-RADAR.md`](./angle-radar/HUONG-DAN-MCP-ANGLE-RADAR.md).
