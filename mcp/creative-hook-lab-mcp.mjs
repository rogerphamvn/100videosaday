#!/usr/bin/env node
/**
 * Creative Hook Lab — Model Context Protocol (MCP) stdio server (zero dependencies).
 * Connects Antigravity agents (Neo High / Opus 5.5) directly to:
 *   1. Local Hero-Finder / R&D HTML report compression (CINAI Context Envelope)
 *   2. Creative Handoff v1 gate validation (G-H1 -> G-H6)
 *   3. Live Cloudflare Worker push/read (/api/integrations/evg/handoff) via Bearer EVG_TOKEN
 *   4. Offline Social Plan Studio HTML + Concept Detail Studio HTML compilation
 *
 * Env:
 *   HOOKLAB_BASE_URL  (default: https://100videosaday.happy-candlevn.workers.dev)
 *   EVG_TOKEN         (Cloudflare Worker Secret for server-to-server Bearer auth)
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseRdReport, buildAntigravityMcpPrompt } from '../integrations/rd-report-parser.mjs';
import { evaluateHandoffGates } from '../integrations/evg-handoff.mjs';
import '../prototype-v2/deliverables-export.js';

const DEFAULT_BASE_URL = (process.env.HOOKLAB_BASE_URL || 'https://100videosaday.happy-candlevn.workers.dev').replace(/\/+$/, '');
const SERVER_INFO = { name: 'creative-hook-lab', version: '0.21.0' };
const PROTOCOL_VERSION = '2024-11-05';

export const TOOLS = [
  {
    name: 'chl_parse_rd_report',
    description: 'Parse a local R&D / Hero-Finder HTML or Markdown report into a compressed <=3.5k CINAI Fact Sheet + Dr.PONG sections + Antigravity MCP prompt.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Absolute path to local .html or .md R&D report.' },
        rawText: { type: 'string', description: 'Optional raw HTML/Markdown text if not reading from filePath.' },
        filename: { type: 'string', description: 'Optional display filename.' }
      }
    }
  },
  {
    name: 'chl_validate_handoff',
    description: 'Validate a Creative Handoff v1 JSON payload (or file path) against gates G-H1 through G-H6.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Path to Creative Handoff v1 JSON file.' },
        handoff: { type: 'object', description: 'Inline Creative Handoff v1 object.' }
      }
    }
  },
  {
    name: 'chl_push_handoff',
    description: 'Push a validated Creative Handoff v1 JSON payload directly to the live Creative Hook Lab Worker (/api/integrations/evg/handoff) using EVG_TOKEN Bearer auth.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Path to Creative Handoff v1 JSON file.' },
        handoff: { type: 'object', description: 'Inline Creative Handoff v1 object.' },
        projectId: { type: 'string', description: 'Optional existing projectId on Creative Hook Lab.' },
        baseUrl: { type: 'string', description: 'Optional override for HOOKLAB_BASE_URL.' }
      }
    }
  },
  {
    name: 'chl_get_project_handoff',
    description: 'Read saved handoffs for a projectId or sku from Creative Hook Lab Worker using EVG_TOKEN Bearer auth.',
    inputSchema: {
      type: 'object',
      properties: {
        projectId: { type: 'string' },
        sku: { type: 'string' },
        baseUrl: { type: 'string' }
      }
    }
  },
  {
    name: 'chl_export_studios',
    description: 'Compile standalone offline Social Plan Studio HTML and Concept Detail Studio HTML from a Creative Handoff v1 JSON.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Path to Creative Handoff v1 JSON file.' },
        handoff: { type: 'object', description: 'Inline Creative Handoff v1 object.' },
        outDir: { type: 'string', description: 'Output directory to write the two HTML files.' }
      },
      required: ['outDir']
    }
  },
  {
    name: 'chl_get_angle_radar',
    description: 'Read the live Winning Angle Radar VN report (18 winning angles, KPIs, Gate G9 gaps, media patterns) from Creative Hook Lab Worker (/api/integrations/angle-radar) via EVG_TOKEN.',
    inputSchema: {
      type: 'object',
      properties: {
        baseUrl: { type: 'string', description: 'Optional override for HOOKLAB_BASE_URL.' },
        top: { type: 'integer', description: 'Optional number of top angles to summarize (default 18).' }
      }
    }
  },
  {
    name: 'chl_push_angle_radar',
    description: 'Push a Winning Angle Radar VN JSON report (from filePath or inline report object) directly to live Creative Hook Lab Worker (POST /api/integrations/angle-radar) via EVG_TOKEN so /workflow?view=angles updates immediately without redeploying.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Path to winning-angles.json file.' },
        report: { type: 'object', description: 'Inline winning-angles.json report object.' },
        baseUrl: { type: 'string', description: 'Optional override for HOOKLAB_BASE_URL.' }
      }
    }
  }
];

async function resolveHandoffArg(args) {
  if (args?.handoff && typeof args.handoff === 'object') return args.handoff;
  if (typeof args?.filePath === 'string' && args.filePath.trim()) {
    return JSON.parse(await readFile(args.filePath.trim(), 'utf8'));
  }
  throw new Error('Provide either handoff object or filePath.');
}

export async function handleToolCall(name, args = {}, deps = {}) {
  const fetchImpl = deps.fetchImpl || fetch;
  const env = deps.env || process.env;

  if (name === 'chl_parse_rd_report') {
    let content = typeof args.rawText === 'string' ? args.rawText : '';
    let filename = args.filename || 'rd-report.html';
    if (!content && typeof args.filePath === 'string' && args.filePath.trim()) {
      content = await readFile(args.filePath.trim(), 'utf8');
      filename = path.basename(args.filePath.trim());
    }
    if (!content) throw new Error('Provide filePath or rawText.');
    const parsed = parseRdReport(content, filename);
    const mcpPrompt = buildAntigravityMcpPrompt(parsed, env.HOOKLAB_BASE_URL || DEFAULT_BASE_URL);
    return { ...parsed, mcpPrompt };
  }

  if (name === 'chl_validate_handoff') {
    const handoff = await resolveHandoffArg(args);
    const report = evaluateHandoffGates(handoff);
    return { sku: handoff?.source?.sku || null, handoffVersion: handoff?.handoff_version || null, gates: report };
  }

  if (name === 'chl_push_handoff') {
    const token = String(env.EVG_TOKEN || '').trim();
    if (!token) throw new Error('EVG_TOKEN environment variable is required for server-to-server push.');
    const handoff = await resolveHandoffArg(args);
    const gates = evaluateHandoffGates(handoff);
    if (!gates.safeToIngest) throw new Error(`Handoff failed safety gate: ${JSON.stringify(gates.errors)}`);
    const base = String(args.baseUrl || env.HOOKLAB_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
    const body = args.projectId ? { projectId: args.projectId, handoff } : { handoff };
    const res = await fetchImpl(`${base}/api/integrations/evg/handoff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'CreativeHookLab-MCP/0.21.0',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(body)
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Hook Lab returned HTTP ${res.status}: ${payload.message || payload.error || 'unknown_error'}`);
    return { ok: true, baseUrl: base, ...payload };
  }

  if (name === 'chl_get_project_handoff') {
    const token = String(env.EVG_TOKEN || '').trim();
    if (!token) throw new Error('EVG_TOKEN environment variable is required.');
    const base = String(args.baseUrl || env.HOOKLAB_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
    const qs = new URLSearchParams();
    if (args.projectId) qs.set('projectId', String(args.projectId));
    if (args.sku) qs.set('sku', String(args.sku));
    const res = await fetchImpl(`${base}/api/integrations/evg/handoff?${qs.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json', 'User-Agent': 'CreativeHookLab-MCP/0.21.0', Authorization: `Bearer ${token}` }
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Hook Lab returned HTTP ${res.status}: ${payload.message || payload.error || 'unknown_error'}`);
    return payload;
  }

  if (name === 'chl_export_studios') {
    const handoff = await resolveHandoffArg(args);
    const outDir = String(args.outDir || '').trim();
    if (!outDir) throw new Error('outDir is required.');
    await mkdir(outDir, { recursive: true });
    const sku = String(handoff?.source?.sku || 'SKU').replace(/[^a-zA-Z0-9_-]+/g, '_');
    const snapshot = {
      project: { id: `mcp_${sku}`, name: handoff?.source?.project_name || sku, product: sku, market: 'Việt Nam' },
      sources: [],
      stages: [],
      drafts: []
    };
    const record = { id: `mcp_handoff_${sku}`, payload: handoff, gates: evaluateHandoffGates(handoff), review: null };
    const socialHtml = globalThis.CreativeDeliverables.compileSocialPlanHtml(globalThis.CreativeDeliverables.buildSocialPlanData(snapshot, record));
    const conceptHtml = globalThis.CreativeDeliverables.compileConceptDetailHtml(globalThis.CreativeDeliverables.buildConceptDetailData(snapshot, record));
    const socialPath = path.join(outDir, `${sku}_Social_Plan_Studio.html`);
    const conceptPath = path.join(outDir, `${sku}_Concept_Detail_Studio.html`);
    await writeFile(socialPath, socialHtml, 'utf8');
    await writeFile(conceptPath, conceptHtml, 'utf8');
    return { ok: true, sku, socialPlanHtml: socialPath, conceptDetailHtml: conceptPath };
  }

  if (name === 'chl_get_angle_radar') {
    const token = String(env.EVG_TOKEN || '').trim();
    if (!token) throw new Error('EVG_TOKEN environment variable is required.');
    const base = String(args.baseUrl || env.HOOKLAB_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
    const res = await fetchImpl(`${base}/api/integrations/angle-radar`, {
      method: 'GET',
      headers: { Accept: 'application/json', 'User-Agent': 'CreativeHookLab-MCP/0.21.0', Authorization: `Bearer ${token}` }
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Hook Lab returned HTTP ${res.status}: ${payload.message || payload.error || 'unknown_error'}`);
    const topN = Math.max(1, Number(args.top || 18));
    if (payload?.data && Array.isArray(payload.data.angles)) {
      return {
        ok: true,
        source: payload.source,
        id: payload.id || null,
        capturedAt: payload.capturedAt || payload.data?.meta?.captured_at || null,
        kpis: payload.data.kpis || null,
        framework: payload.data.framework || null,
        media_patterns: payload.data.media_patterns || [],
        angles: payload.data.angles.slice(0, topN)
      };
    }
    return payload;
  }

  if (name === 'chl_push_angle_radar') {
    const token = String(env.EVG_TOKEN || '').trim();
    if (!token) throw new Error('EVG_TOKEN environment variable is required for remote push.');
    let report = args?.report && typeof args.report === 'object' ? args.report : null;
    if (!report && typeof args?.filePath === 'string' && args.filePath.trim()) {
      report = JSON.parse(await readFile(args.filePath.trim(), 'utf8'));
    }
    if (!report) throw new Error('Provide either report object or filePath.');
    const base = String(args.baseUrl || env.HOOKLAB_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
    const res = await fetchImpl(`${base}/api/integrations/angle-radar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'CreativeHookLab-MCP/0.21.0',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(report)
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Hook Lab returned HTTP ${res.status}: ${payload.message || payload.error || 'unknown_error'}`);
    return { ok: true, baseUrl: base, ...payload };
  }

  throw new Error(`Unknown tool: ${name}`);
}

export async function handleJsonRpc(message, deps = {}) {
  const { id, method, params } = message || {};
  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO
      }
    };
  }
  if (method === 'notifications/initialized' || method === 'ping') {
    return id !== undefined ? { jsonrpc: '2.0', id, result: {} } : null;
  }
  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
  }
  if (method === 'tools/call') {
    try {
      const data = await handleToolCall(params?.name, params?.arguments || {}, deps);
      return {
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] }
      };
    } catch (error) {
      return {
        jsonrpc: '2.0',
        id,
        result: { isError: true, content: [{ type: 'text', text: String(error?.message || error) }] }
      };
    }
  }
  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` }
  };
}

// Stdio framing loop when executed directly
const isMain = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  let buffer = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', async (chunk) => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      let parsed;
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n');
        continue;
      }
      const reply = await handleJsonRpc(parsed);
      if (reply) process.stdout.write(JSON.stringify(reply) + '\n');
    }
  });
}
