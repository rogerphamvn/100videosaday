# Creative Hook Lab — Antigravity MCP Server Bridge

Kết nối trực tiếp agent **Antigravity (Neo High / Claude Opus 5.5)** với **Creative Hook Lab** trên Cloudflare Worker (`https://100videosaday.happy-candlevn.workers.dev`) để chạy phân tích **R&D HTML → Dr.PONG 6 bước → Ad Hook-Meat-CTA → Social Plan + Concept Detail Studio** ưu tiên **0 đồng API** trước khi gọi model tạo ảnh/video (APIMart / KIE.ai).

## 1. Đặt `EVG_TOKEN` trên Cloudflare Worker (1 lần duy nhất)
```powershell
npx wrangler secret put EVG_TOKEN
```

## 2. Đăng ký vào Antigravity `mcp_config.json`
```json
{
  "mcpServers": {
    "creative-hook-lab": {
      "command": "node",
      "args": [
        "D:/_CLAUDE_CODEX_Anti/nhân bản video_creative hook/mcp/creative-hook-lab-mcp.mjs"
      ],
      "env": {
        "HOOKLAB_BASE_URL": "https://100videosaday.happy-candlevn.workers.dev",
        "EVG_TOKEN": "<EVG_TOKEN_TU_WRANGLER_SECRET>"
      }
    }
  }
}
```

## 3. Danh sách 5 MCP tools
- `chl_parse_rd_report`: Bóc báo cáo R&D / Hero-Finder `.html` hoặc `.md` thành Fact Sheet nén `≤ 3,5k` ký tự (CINAI Context Envelope) + prompt sẵn cho agent Neo/Opus.
- `chl_validate_handoff`: Kiểm tra cổng `G-H1 → G-H6` trước khi đẩy.
- `chl_push_handoff`: Đẩy gói `Creative Handoff v1` lên live Cloudflare Worker (`POST /api/integrations/evg/handoff`).
- `chl_get_project_handoff`: Đọc lại handoff đã lưu theo `projectId` hoặc `sku`.
- `chl_export_studios`: Biên dịch 2 file HTML Studio chạy offline (`Social Plan Studio` + `Concept Detail Studio`).
