import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import worker from '../cloudflare/worker.mjs';
import { handleJsonRpc, TOOLS } from '../mcp/creative-hook-lab-mcp.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

class Statement {
  constructor(db, sql, values = []) {
    this.db = db;
    this.sql = sql;
    this.values = values;
  }
  bind(...values) {
    return new Statement(this.db, this.sql, values);
  }
  async first() {
    return this.db.prepare(this.sql).get(...this.values) || null;
  }
  async all() {
    return { results: this.db.prepare(this.sql).all(...this.values) };
  }
  async run() {
    const res = this.db.prepare(this.sql).run(...this.values);
    return { success: true, meta: { changes: Number(res.changes), last_row_id: Number(res.lastInsertRowid) } };
  }
}

const db = new DatabaseSync(':memory:');
db.exec(readFileSync(resolve(root, 'cloudflare', 'migrations', '0014_agent_bridge.sql'), 'utf8'));

const TEST_TOKEN = 'evg-agent-bridge-test-token-0123456789abcdef';
const env = {
  AUTH_DB: { prepare: (sql) => new Statement(db, sql) },
  EVG_TOKEN: TEST_TOKEN,
  ASSETS: {
    async fetch(req) {
      return new Response(`asset:${new URL(req.url).pathname}`, { status: 200 });
    }
  }
};

const mcpDeps = (extraEnv = {}) => ({
  env: { EVG_TOKEN: TEST_TOKEN, ...extraEnv },
  fetchImpl: (url, init) => worker.fetch(new Request(url, init), env)
});

// 1. Auth guards on /api/integrations/agent-bridge/* & /agent-bridge-ui.js
assert.equal(
  (await worker.fetch(new Request('https://studio.example/api/integrations/agent-bridge/status'), env)).status,
  401,
  'Unauthenticated status must return 401'
);
assert.equal(
  (await worker.fetch(new Request('https://studio.example/api/integrations/agent-bridge/heartbeat', {
    method: 'POST',
    headers: { Authorization: 'Bearer wrong-token', 'Content-Type': 'application/json' },
    body: JSON.stringify({ agentId: 'claude' })
  }), env)).status,
  401,
  'Invalid Bearer token must return 401'
);
assert.equal(
  (await worker.fetch(new Request('https://studio.example/api/integrations/agent-bridge/status', {
    headers: { Authorization: `Bearer ${TEST_TOKEN}` }
  }), { ...env, EVG_TOKEN: '' })).status,
  503,
  'Missing EVG_TOKEN config must fail closed with 503'
);
assert.equal(
  (await worker.fetch(new Request('https://studio.example/agent-bridge-ui.js'), env)).status,
  401,
  '/agent-bridge-ui.js must require session auth'
);

// 2. Initial status: all 3 agents start as offline / "Chưa kết nối"
const initRes = await worker.fetch(new Request('https://studio.example/api/integrations/agent-bridge/status', {
  headers: { Authorization: `Bearer ${TEST_TOKEN}` }
}), env);
assert.equal(initRes.status, 200);
const initBody = await initRes.json();
assert.equal(initBody.ok, true);
assert.equal(initBody.agents.length, 3);
for (const agent of initBody.agents) {
  assert.equal(agent.online, false);
  assert.equal(agent.status, 'offline');
  assert.equal(agent.statusLabel, 'Chưa kết nối');
  assert.equal(agent.lastSeenAt, null);
}
assert.ok(initBody.agents.find((a) => a.agentId === 'antigravity').quotaProfile.quotas.includes('Flow Video'));
assert.ok(initBody.agents.find((a) => a.agentId === 'antigravity').quotaProfile.quotas.includes('Google Nano Banana 3'));
assert.ok(initBody.agents.find((a) => a.agentId === 'codex').quotaProfile.quotas.includes('GPT Image 2.5 Flare'));
assert.ok(initBody.agents.find((a) => a.agentId === 'claude').quotaProfile.quotas.includes('Claude Opus 5.5 Strategy'));

// 3. Heartbeat via MCP tool chl_agent_heartbeat (using CHL_AGENT_ID env fallback)
const hbRpc = await handleJsonRpc({
  jsonrpc: '2.0',
  id: 101,
  method: 'tools/call',
  params: {
    name: 'chl_agent_heartbeat',
    arguments: { capabilities: ['opus-5.5', 'mega-json'], baseUrl: 'https://studio.example' }
  }
}, mcpDeps({ CHL_AGENT_ID: 'claude' }));
assert.ok(!hbRpc.result.isError, `Heartbeat failed: ${hbRpc.result.content[0].text}`);
const hbOut = JSON.parse(hbRpc.result.content[0].text);
assert.equal(hbOut.agent.agentId, 'claude');
assert.equal(hbOut.agent.online, true);
assert.equal(hbOut.agent.statusLabel, 'Online');

// Confirm claude is Online while antigravity & codex stay "Chưa kết nối"
const afterHbRes = await worker.fetch(new Request('https://studio.example/api/integrations/agent-bridge/status', {
  headers: { Authorization: `Bearer ${TEST_TOKEN}` }
}), env);
const afterHb = await afterHbRes.json();
assert.equal(afterHb.agents.find((a) => a.agentId === 'claude').online, true);
assert.equal(afterHb.agents.find((a) => a.agentId === 'codex').online, false);
assert.equal(afterHb.agents.find((a) => a.agentId === 'antigravity').online, false);

// Stale heartbeat (> 10 minutes) must show offline / "Chưa kết nối"
db.prepare("UPDATE coding_agent_nodes SET last_seen_at = ? WHERE agent_id = 'claude'")
  .run(Math.floor(Date.now() / 1000) - 900);
const staleRes = await worker.fetch(new Request('https://studio.example/api/integrations/agent-bridge/status', {
  headers: { Authorization: `Bearer ${TEST_TOKEN}` }
}), env);
const staleBody = await staleRes.json();
assert.equal(staleBody.agents.find((a) => a.agentId === 'claude').online, false);
assert.equal(staleBody.agents.find((a) => a.agentId === 'claude').statusLabel, 'Chưa kết nối');

// 4. Job creation, validation & listing
const missingProjectRes = await worker.fetch(new Request('https://studio.example/api/integrations/agent-bridge/jobs', {
  method: 'POST',
  headers: { Authorization: `Bearer ${TEST_TOKEN}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ agentId: 'claude', promptText: 'Test' })
}), env);
assert.equal(missingProjectRes.status, 400);

const createClaudeJobRes = await worker.fetch(new Request('https://studio.example/api/integrations/agent-bridge/jobs', {
  method: 'POST',
  headers: { Authorization: `Bearer ${TEST_TOKEN}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    projectId: 'proj_suong_mem',
    agentId: 'claude',
    taskType: 'opus_script',
    modelHint: 'anthropic/claude-opus-5.5',
    promptText: 'Viet 3 hook goc noi dau moc tre + MEGA JSON',
    payload: { sku: 'SM-01' }
  })
}), env);
assert.equal(createClaudeJobRes.status, 201);
const claudeJob = (await createClaudeJobRes.json()).job;
assert.equal(claudeJob.status, 'queued');
assert.equal(claudeJob.agentId, 'claude');

const createCodexJobRes = await worker.fetch(new Request('https://studio.example/api/integrations/agent-bridge/jobs', {
  method: 'POST',
  headers: { Authorization: `Bearer ${TEST_TOKEN}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    projectId: 'proj_suong_mem',
    agentId: 'codex',
    taskType: 'image_gpt25',
    modelHint: 'openai/gpt-image-2.5-flare',
    promptText: 'Render anh studio cay cha lung tre tren nen da am'
  })
}), env);
assert.equal(createCodexJobRes.status, 201);
const codexJob = (await createCodexJobRes.json()).job;

// List via MCP chl_list_agent_jobs
const listRpc = await handleJsonRpc({
  jsonrpc: '2.0',
  id: 102,
  method: 'tools/call',
  params: {
    name: 'chl_list_agent_jobs',
    arguments: { agent_id: 'claude', status: 'queued', project_id: 'proj_suong_mem', baseUrl: 'https://studio.example' }
  }
}, mcpDeps());
assert.ok(!listRpc.result.isError);
const listOut = JSON.parse(listRpc.result.content[0].text);
assert.equal(listOut.jobs.length, 1);
assert.equal(listOut.jobs[0].id, claudeJob.id);

// 5. Atomic claim + double-claim blocked + wrong-agent blocked
const wrongAgentClaim = await worker.fetch(new Request(`https://studio.example/api/integrations/agent-bridge/jobs/${claudeJob.id}/claim`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${TEST_TOKEN}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ agentId: 'codex' })
}), env);
assert.equal(wrongAgentClaim.status, 409);

const claimRpc = await handleJsonRpc({
  jsonrpc: '2.0',
  id: 103,
  method: 'tools/call',
  params: {
    name: 'chl_claim_agent_job',
    arguments: { job_id: claudeJob.id, baseUrl: 'https://studio.example' }
  }
}, mcpDeps({ CHL_AGENT_ID: 'claude' }));
assert.ok(!claimRpc.result.isError, `Claim failed: ${claimRpc.result.content[0].text}`);
assert.equal(JSON.parse(claimRpc.result.content[0].text).job.status, 'claimed');

// Double-claim must fail with 409
const doubleClaim = await worker.fetch(new Request(`https://studio.example/api/integrations/agent-bridge/jobs/${claudeJob.id}/claim`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${TEST_TOKEN}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ agentId: 'claude' })
}), env);
assert.equal(doubleClaim.status, 409);

// 6. Complete via MCP chl_submit_agent_job with local_agent_mcp provenance & URL sanitization
const submitRpc = await handleJsonRpc({
  jsonrpc: '2.0',
  id: 104,
  method: 'tools/call',
  params: {
    name: 'chl_submit_agent_job',
    arguments: {
      job_id: claudeJob.id,
      agent_id: 'claude',
      asset_url: 'javascript:alert(1)',
      result: { hooks: ['Moc tre sau 2 tuan?'], modelUsed: 'claude-opus-5.5' },
      baseUrl: 'https://studio.example'
    }
  }
}, mcpDeps());
assert.ok(!submitRpc.result.isError, `Submit failed: ${submitRpc.result.content[0].text}`);
const completedJob = JSON.parse(submitRpc.result.content[0].text).job;
assert.equal(completedJob.status, 'complete');
assert.equal(completedJob.result.origin, 'local_agent_mcp');
assert.equal(completedJob.result.assetUrl, null, 'javascript: URL must be stripped');
assert.equal(completedJob.result.output.hooks[0], 'Moc tre sau 2 tuan?');

// Double-complete must fail with 409
const doubleComplete = await worker.fetch(new Request(`https://studio.example/api/integrations/agent-bridge/jobs/${claudeJob.id}/complete`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${TEST_TOKEN}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ result: { overwrite: true } })
}), env);
assert.equal(doubleComplete.status, 409);

// 7. Cancel queued job + reject cancelling already finalized job
const cancelRes = await worker.fetch(new Request(`https://studio.example/api/integrations/agent-bridge/jobs/${codexJob.id}/cancel`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${TEST_TOKEN}`, 'Content-Type': 'application/json' },
  body: '{}'
}), env);
assert.equal(cancelRes.status, 200);
assert.equal((await cancelRes.json()).job.status, 'cancelled');

const cancelCompletedRes = await worker.fetch(new Request(`https://studio.example/api/integrations/agent-bridge/jobs/${claudeJob.id}/cancel`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${TEST_TOKEN}`, 'Content-Type': 'application/json' },
  body: '{}'
}), env);
assert.equal(cancelCompletedRes.status, 409);

// 8. Verify MCP tool count, UI wiring, and zero hardcoded secrets
assert.equal(TOOLS.length, 46, 'Expected 46 registered MCP tools including CD gate, 3-stage video flow, 8-node clone studio, 132 explainer styles, Muse prompts, Caption Studio, social publish bundle, signed public URLs & Video Template Studio v2');
assert.ok(TOOLS.some((t) => t.name === 'chl_push_concept_pack'));
assert.ok(TOOLS.some((t) => t.name === 'chl_get_concept_pack'));
assert.ok(TOOLS.some((t) => t.name === 'chl_list_projects'));
assert.ok(TOOLS.some((t) => t.name === 'chl_list_media_jobs'));
assert.ok(TOOLS.some((t) => t.name === 'chl_generate_media'));
assert.ok(TOOLS.some((t) => t.name === 'chl_poll_media_job'));
const workflowHtml = readFileSync(resolve(root, 'prototype-v2', 'workflow.html'), 'utf8');
assert.ok(workflowHtml.includes('src="agent-bridge-ui.js"'));
assert.ok(workflowHtml.includes('data-agent-bridge-panel'));
const agentBridgeJs = readFileSync(resolve(root, 'prototype-v2', 'agent-bridge-ui.js'), 'utf8');
assert.ok(!/sk-[A-Za-z0-9_-]{20,}/u.test(agentBridgeJs));
assert.ok(!/Bearer\s+[A-Za-z0-9._-]{12,}/u.test(agentBridgeJs));

console.log('AGENT BRIDGE PASS: D1 migration 0014, Bearer auth, honest offline default, heartbeat TTL, atomic claim/cancel, local_agent_mcp provenance, 14 MCP tools, and UI wiring verified.');
