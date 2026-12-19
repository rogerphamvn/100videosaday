import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { parseRdReport, buildAntigravityMcpPrompt, MAX_FACT_SHEET_CHARS } from '../integrations/rd-report-parser.mjs';
import { handleJsonRpc, TOOLS } from '../mcp/creative-hook-lab-mcp.mjs';

const sampleHtml = `<!doctype html><html><head><title>Deep-Dive Cây Chà Lưng "Sương Mềm" V8.8</title>
<style>body{color:red;}${'a'.repeat(5000)}</style>
<script>const huge = "${'x'.repeat(8000)}";</script>
</head><body>
<h1>Báo Cáo Deep-Dive Cây Chà Lưng "Sương Mềm" (Shop Tinh Mơ)</h1>
<p>Trong 40 listing Shopee VN thật: 62.5% là nhựa 2 mặt rẻ 31.5k, chỉ 1/40 (2.5%) là Gỗ tre chải khô 245.000đ. Điểm đặt giá tối ưu là 139k.</p>
<p>Pain-Point 1★–3★: 28% cán gỗ tre bị mốc đen sau 2–3 tuần; 24% lông cứng rát da rụng lông; 17% đầu cọ mòn phải vứt cả cây.</p>
<p>Solution: Tre sấy cacbon chống mốc + lông mềm 0.08mm ép thủy lực + đầu tháo rời Refill 49k + dây đay chống trượt.</p>
<p>KHÔNG DÙNG: thải độc cơ thể, trị mụn lưng. DÙNG THAY THẾ: hỗ trợ làm sạch sâu tế bào chết vùng lưng, giúp da mịn thoáng.</p>
<p>PnL: Giá bán 139.000đ, giá vốn 36.000đ, phí sàn 16%, lãi ròng +41.900đ (30.1%), hòa vốn tuần 6.</p>
</body></html>`;

// 1. Parser compression & Fact Sheet extraction
const parsed = parseRdReport(sampleHtml, 'Bao_Cao_Suong_Mem_V88.html');
assert.equal(parsed.productName, 'Sương Mềm');
assert.equal(parsed.priceVnd, 139000);
assert.ok(parsed.factSheet.length <= MAX_FACT_SHEET_CHARS, 'fact sheet must stay within CINAI cap');
assert.ok(parsed.stats.compressionSavedPct >= 80, `expected >=80% compression, got ${parsed.stats.compressionSavedPct}%`);
assert.ok(!parsed.factSheet.includes('const huge'), 'script tags must be stripped');
assert.ok(parsed.sections.painPoints.length >= 1);
assert.ok(parsed.sections.claimSafety.length >= 1);
const prompt = buildAntigravityMcpPrompt(parsed, 'https://100videosaday.happy-candlevn.workers.dev');
assert.match(prompt, /Dr\.PONG/);
assert.match(prompt, /ad-hook-meat-cta-engine/);
assert.match(prompt, /chl_push_handoff/);

// 2. MCP JSON-RPC initialize & tools/list
const initRes = await handleJsonRpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
assert.equal(initRes.result.serverInfo.name, 'creative-hook-lab');
const listRes = await handleJsonRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
assert.equal(listRes.result.tools.length, TOOLS.length);
assert.ok(listRes.result.tools.some((t) => t.name === 'chl_parse_rd_report'));
assert.ok(listRes.result.tools.some((t) => t.name === 'chl_push_handoff'));

// 3. MCP tools/call: chl_parse_rd_report
const parseCall = await handleJsonRpc({
  jsonrpc: '2.0', id: 3, method: 'tools/call',
  params: { name: 'chl_parse_rd_report', arguments: { rawText: sampleHtml, filename: 'v88.html' } }
});
assert.ok(!parseCall.result.isError);
const parseOut = JSON.parse(parseCall.result.content[0].text);
assert.equal(parseOut.priceVnd, 139000);

// 4. MCP tools/call: chl_validate_handoff + chl_push_handoff + chl_export_studios
const sampleHandoff = JSON.parse(readFileSync(new URL('../examples/creative-handoff.v1.sample.json', import.meta.url), 'utf8'));
const valCall = await handleJsonRpc({
  jsonrpc: '2.0', id: 4, method: 'tools/call',
  params: { name: 'chl_validate_handoff', arguments: { handoff: sampleHandoff } }
});
assert.ok(!valCall.result.isError);
const valOut = JSON.parse(valCall.result.content[0].text);
assert.equal(valOut.gates.safeToIngest, true);
assert.equal(valOut.gates.gates['G-H1'], true);
assert.equal(valOut.gates.gates['G-H6'], true);

let capturedAuth = '';
const pushCall = await handleJsonRpc({
  jsonrpc: '2.0', id: 5, method: 'tools/call',
  params: { name: 'chl_push_handoff', arguments: { handoff: sampleHandoff, baseUrl: 'https://hooklab.test' } }
}, {
  env: { EVG_TOKEN: 'test-mcp-evg-token-123456' },
  fetchImpl: async (url, init) => {
    assert.equal(url, 'https://hooklab.test/api/integrations/evg/handoff');
    capturedAuth = init.headers.Authorization;
    return Response.json({ ok: true, id: 'evgh_mcp_1', projectId: 'proj_mcp_1' }, { status: 201 });
  }
});
assert.ok(!pushCall.result.isError);
assert.equal(capturedAuth, 'Bearer test-mcp-evg-token-123456');
assert.equal(JSON.parse(pushCall.result.content[0].text).id, 'evgh_mcp_1');

const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'chl-mcp-studios-'));
try {
  const expCall = await handleJsonRpc({
    jsonrpc: '2.0', id: 6, method: 'tools/call',
    params: { name: 'chl_export_studios', arguments: { handoff: sampleHandoff, outDir: tmpDir } }
  });
  assert.ok(!expCall.result.isError);
  const expOut = JSON.parse(expCall.result.content[0].text);
  assert.ok((await stat(expOut.socialPlanHtml)).size > 2000);
  assert.ok((await stat(expOut.conceptDetailHtml)).size > 2000);
} finally {
  await rm(tmpDir, { recursive: true, force: true });
}

// 5. Verify UI wiring in workflow.html, evg-handoff-ui.js, studio-views.js
const html = readFileSync(new URL('../prototype-v2/workflow.html', import.meta.url), 'utf8');
const evgUi = readFileSync(new URL('../prototype-v2/evg-handoff-ui.js', import.meta.url), 'utf8');
const viewsJs = readFileSync(new URL('../prototype-v2/studio-views.js', import.meta.url), 'utf8');
assert.match(html, /src="rd-report-parser\.js"/);
assert.match(html, /data-rd-html-file/);
assert.match(html, /data-rd-copy-mcp/);
assert.match(evgUi, /RdReportParser\.parseRdReport/);
assert.match(viewsJs, /Dr\.PONG Claim GAP/);

console.log('RD REPORT PARSER + MCP BRIDGE + DR.PONG UI PASS: compression >=80%, 5 MCP tools, Bearer push, offline studio export & UI hooks.');
