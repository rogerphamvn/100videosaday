(function rdReportParserModule(scope) {
  "use strict";

  const MAX_FACT_SHEET_CHARS = 3500;
  const MAX_SECTION_CHARS = 1200;

  function decodeEntities(str) {
    return String(str || "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&nbsp;/g, " ")
      .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
      .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
  }

  function stripHtmlToLines(raw) {
    const input = String(raw || "");
    const looksHtml = /<(?:!doctype|html|head|body|h[1-6]|div|table|section|p|tr)\b/i.test(input);
    let text = input;
    if (looksHtml) {
      text = text
        .replace(/<(script|style|svg|noscript)[^>]*>[\s\S]*?<\/\1>/gi, "\n")
        .replace(/<\/(tr|p|div|li|h[1-6]|section|article|table|thead|tbody|blockquote|header|footer)>/gi, "\n")
        .replace(/<\/(td|th)>/gi, " | ")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]+>/g, " ");
      text = decodeEntities(text);
    }
    return text
      .split(/\r?\n/)
      .map((line) => line.replace(/[ \t]+/g, " ").replace(/\|\s*\|/g, "|").trim())
      .filter((line) => line.length > 0 && !/^(🌙|🖨️|✕\s*Đóng$)/.test(line));
  }

  function clip(str, max) {
    const s = String(str || "").trim();
    return s.length > max ? s.slice(0, max - 1).trimEnd() + "…" : s;
  }

  function pickLines(lines, regex, limit = 8) {
    const out = [];
    for (const line of lines) {
      if (regex.test(line)) {
        out.push(clip(line, 240));
        if (out.length >= limit) break;
      }
    }
    return out;
  }

  function extractPriceVnd(text) {
    const sweet = text.match(/tối ưu là\s*(\d{2,3})k/i)
      || text.match(/giá bán[^0-9]{0,20}(\d{2,3})[.,]000\s*đ/i)
      || text.match(/bán\s*(\d{2,3})k/i)
      || text.match(/(\d{2,3})[.,]000\s*đ/i);
    if (!sweet) return null;
    const n = Number(sweet[1]);
    return Number.isFinite(n) && n > 0 ? n * 1000 : null;
  }

  function extractSkuGuess(title) {
    const normalized = String(title || "SKU")
      .replace(/[đĐ]/g, "d")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toUpperCase();
    return (normalized.split("-").slice(0, 4).join("-") || "RD-SKU").slice(0, 32);
  }

  function parseRdReport(rawContent, filename = "rd-report.html") {
    const rawBytes = String(rawContent || "").length;
    const lines = stripHtmlToLines(rawContent);
    const fullText = lines.join("\n");
    const title = clip(lines[0] || filename.replace(/\.[^.]+$/, ""), 160);
    const heroMatch = fullText.match(/"([^"]{2,40})"/);
    const productName = heroMatch ? heroMatch[1] : clip(title.split("—")[0], 80);
    const sku = extractSkuGuess(productName || filename);
    const priceVnd = extractPriceVnd(fullText);

    const sections = {
      marketOverview: pickLines(lines, /(sub-niche|shopee|tiktok|hhi|median|yoy|tăng trưởng|trends|cpc|blue ocean|phân mảnh)/i, 10),
      competitors: pickLines(lines, /(đối thủ|nhóm đối thủ|tổng kho|muji|silicone|top\s*10|unique shops|phá giá|245k|31\.5k)/i, 8),
      painPoints: pickLines(lines, /(pain|1★|3★|mốc|rụng lông|rát da|trơn tuột|không với tới|lỗi|phàn nàn|28%|24%|17%|13%|10%)/i, 8),
      rtbAndSolution: pickLines(lines, /(sấy cacbon|refill|tháo rời|0\.08mm|thủy lực|dây đay|40–42cm|qc|lãi gộp|net|combo|solution|cải tiến|rtb|usp)/i, 10),
      claimSafety: pickLines(lines, /(không dùng|cấm claim|dùng thay thế|y khoa|tt 06|thải độc|viêm nang lông|trị mụn|hỗ trợ làm sạch)/i, 8),
      pnlAndGoToMarket: pickLines(lines, /(pnl|giá vốn|cogs|phí sàn|lãi ròng|hòa vốn|tuần\s*\d|affiliate|koc|vốn\s*\d)/i, 8)
    };

    const blocks = [
      `# FACT SHEET R&D (CINAI Context Envelope · Nén từ ${filename})`,
      `Sản phẩm: ${productName} | SKU gợi ý: ${sku}${priceVnd ? ` | Giá mục tiêu: ${priceVnd.toLocaleString("vi-VN")}đ` : ""}`,
      `Tiêu đề gốc: ${title}`,
      sections.marketOverview.length ? `\n## 1. Market Overview & Sub-Niches\n- ${sections.marketOverview.join("\n- ")}` : "",
      sections.competitors.length ? `\n## 2. Competitor Landscape\n- ${sections.competitors.join("\n- ")}` : "",
      sections.painPoints.length ? `\n## 3. Pareto Pain Points (1★–3★)\n- ${sections.painPoints.join("\n- ")}` : "",
      sections.rtbAndSolution.length ? `\n## 4. Product RTBs, USP & Solution\n- ${sections.rtbAndSolution.join("\n- ")}` : "",
      sections.claimSafety.length ? `\n## 5. Claim Safety Guard (Bắt buộc)\n- ${sections.claimSafety.join("\n- ")}` : "",
      sections.pnlAndGoToMarket.length ? `\n## 6. PnL & Go-To-Market\n- ${sections.pnlAndGoToMarket.join("\n- ")}` : ""
    ].filter(Boolean);

    const factSheet = clip(blocks.join("\n"), MAX_FACT_SHEET_CHARS);
    const savedPct = rawBytes > 0 ? Math.max(0, Math.round((1 - factSheet.length / rawBytes) * 1000) / 10) : 0;

    return {
      filename,
      title,
      productName,
      sku,
      priceVnd,
      stats: {
        rawChars: rawBytes,
        extractedLines: lines.length,
        extractedChars: fullText.length,
        factSheetChars: factSheet.length,
        compressionSavedPct: savedPct
      },
      sections,
      factSheet
    };
  }

  function buildAntigravityMcpPrompt(parsed, targetUrl = "https://100videosaday.happy-candlevn.workers.dev") {
    return [
      `Phân tích báo cáo R&D "${parsed.filename}" cho sản phẩm "${parsed.productName}" (SKU: ${parsed.sku}) bằng não Neo High / Opus 5.5 qua MCP Creative Hook Lab (ưu tiên MCP 0 đồng API; fallback OpenRouter nếu không có MCP):`,
      "",
      "1. Phân tích Marketing 6 bước kiểu Dr.PONG:",
      "   - Market Overview & Sub-Niches",
      "   - Competitor Landscape & Benefit Clusters",
      "   - Product RTBs, Consumer Benefits & USPs (chỉ dùng số liệu có trong Fact Sheet, tuân thủ tuyệt đối Claim Safety)",
      "   - Competitor Key Messages",
      "   - Bóc Claim GAP (đối thủ hứa gì vs review 1★–3★ thực tế chê gì) & kiểm tra sản phẩm mình SERVE được lỗ hổng nào",
      "   - Bảng Counter Message (Brand | Trải nghiệm 1★–3★ thật | Counter Message)",
      "2. Áp dụng skill `ad-hook-meat-cta-engine` (Hormozi 50–5–3 + Psych5 + Pain Playbook + cổng `ahmc_gate.py`):",
      "   - 3 Concept (3 động cơ khác nhau) → ≥50 Hooks (đủ 4–5 tầng Awareness, S.C.O.R.E ≥ 8, Unaware không nhắc SP/giá) → 3–5 Meats → 1–3 CTA 5/5 → ≥20 biến thể → 10 Concept Detail + Video Plan 45–60s.",
      `3. Đẩy gói Creative Handoff v1 lên ${targetUrl} bằng tool MCP \`chl_push_handoff\` (hoặc dán vào nút Đấu nối EVG) và xuất 2 file offline: Social Plan Studio HTML + Concept Detail Studio HTML.`,
      "",
      "--- FACT SHEET NÉN (KHÔNG NHỒI HTML THÔ) ---",
      parsed.factSheet
    ].join("\n");
  }

  scope.RdReportParser = {
    parseRdReport,
    stripHtmlToLines,
    buildAntigravityMcpPrompt,
    MAX_FACT_SHEET_CHARS,
    MAX_SECTION_CHARS
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
