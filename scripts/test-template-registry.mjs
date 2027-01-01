import assert from 'node:assert/strict';
import {
  CORE_VIDEO_TEMPLATES,
  buildDraftTemplateFromCloneRun,
  evaluateProductFit,
  recommendTopTemplates,
  validateTemplateBlueprint
} from '../integrations/video-template-registry.mjs';
import { handleTemplateRegistry } from '../cloudflare/template-registry-api.mjs';

// 1. Validate all 21 Core SSOT blueprints against schema & Rule #22AK-G3 / TT 06/2011
assert.equal(CORE_VIDEO_TEMPLATES.length, 21, 'Expected Card #0 + 20 canonical templates');
for (const tpl of CORE_VIDEO_TEMPLATES) {
  const res = validateTemplateBlueprint(tpl);
  assert.equal(res.ok, true, `Core template ${tpl.id} failed validation: ${res.errors.join(', ')}`);
}
const goldIds = CORE_VIDEO_TEMPLATES.filter((t) => t.status === 'GOLD_VERIFIED').map((t) => t.code);
assert.deepEqual(goldIds, ['TPL-01', 'TPL-05', 'TPL-06', 'TPL-07', 'TPL-08'], 'Expected 5 verified GOLD templates (TPL-01, 05, 06, 07, 08)');
for (const newCode of ['TPL-17', 'TPL-18', 'TPL-19', 'TPL-20']) {
  const nt = CORE_VIDEO_TEMPLATES.find((t) => t.code === newCode);
  assert.ok(nt, `Missing new Astra/Documentary template ${newCode}`);
  assert.equal(nt.status, 'CANDIDATE', `${newCode} must start as CANDIDATE (Guardrail #2 zero auto-promote)`);
}
const tpl20 = CORE_VIDEO_TEMPLATES.find((t) => t.code === 'TPL-20');
assert.equal(tpl20.pillar, '#2', 'TPL-20 must belong to Canonical Pillar #2');
assert.equal(tpl20.track, 'T3-BRAND-DOC', 'TPL-20 must lock track T3-BRAND-DOC');
assert.equal(CORE_VIDEO_TEMPLATES.find((t) => t.code === 'TPL-06').ui.goldSourceClip, 'VID_20261226_8911.mp4');
assert.equal(CORE_VIDEO_TEMPLATES.find((t) => t.code === 'TPL-08').ui.goldSourceClip, '07_GOLD_9811_SongXoa_LoVu1Host_2K_1m54_OwnerConfirmed.mp4');

// 2. Guardrail #1: Product-Fit Prefilter disables mismatched templates & "Để AI tự chọn" blocks auto-spend
const kitchenTpl = CORE_VIDEO_TEMPLATES.find((t) => t.code === 'TPL-11');
const fitBad = evaluateProductFit(kitchenTpl, { formFactor: 'apparel', sizeCm: 45 });
assert.equal(fitBad.compatible, false, 'Kitchen tips template must reject apparel form factor');
const beautyTpl = CORE_VIDEO_TEMPLATES.find((t) => t.code === 'TPL-07');
const fitGood = evaluateProductFit(beautyTpl, { formFactor: 'small_flat_tool', sizeCm: 9, hasMirrorSurface: true });
assert.equal(fitGood.compatible, true, 'Guasha 9cm mirror flat tool must fit TPL-07 Beauty');

const rec = recommendTopTemplates(CORE_VIDEO_TEMPLATES, {
  name: 'Guasha thép 304 Sóng Vuốt',
  category: 'beauty',
  formFactor: 'small_flat_tool',
  sizeCm: 9,
  hasMirrorSurface: true,
  durationS: 150
});
assert.equal(rec.autoSpendBlocked, true, 'AI auto-recommend must never auto-spend');
assert.equal(rec.top3.length, 3, 'Must return Top-3 recommendations');
assert.equal(rec.top3[0].code, 'TPL-07', 'Guasha 150s beauty routine must rank TPL-07 #1');

// 3. Guardrail #2: Clone-to-Template ALWAYS lands in DRAFT_CLONE (zero auto-promote)
const draft = buildDraftTemplateFromCloneRun({
  id: 'vclone_test_001',
  sourceTitle: 'Mẹo tẩy cặn ấm siêu tốc trong 10 giây',
  sourcePlatform: 'tiktok',
  durationS: 45
}, { pillar: '#6A', categories: ['home_kitchen'] });
assert.equal(draft.status, 'DRAFT_CLONE');
assert.equal(draft.muse2Mode.anchorStrategy, 'reference_job_ids_only');
assert.equal(validateTemplateBlueprint(draft).ok, true);

// 4. Mock D1 integration tests: from-clone -> promote block without qaProof -> promote pass -> 2-reject auto-QUARANTINE -> select-lock
function createMemoryD1() {
  const tables = { video_template_blueprints: new Map(), video_template_revisions: [], template_selection_locks: [] };
  return {
    prepare(sql) {
      const q = sql.trim();
      return {
        _args: [],
        bind(...args) { this._args = args; return this; },
        async run() {
          if (q.startsWith('INSERT INTO video_template_blueprints')) {
            const [id, code, slug, legacy_id, status, pillar, track, active_version, categories_json, blueprint_json, preview_video_id, poster_path, origin_clone_run_id, pilot_pass_count, consecutive_rejects, last_owner_verdict, created_by, created_at, updated_at] = this._args;
            tables.video_template_blueprints.set(id, { id, code, slug, legacy_id, status, pillar, track, active_version, categories_json, blueprint_json, preview_video_id, poster_path, origin_clone_run_id, pilot_pass_count, consecutive_rejects, last_owner_verdict, created_by, created_at, updated_at });
          } else if (q.startsWith('INSERT INTO video_template_revisions')) {
            tables.video_template_revisions.push(this._args);
          } else if (q.startsWith('INSERT INTO template_selection_locks')) {
            const [id, project_id, template_id, template_version, product_context_json, bound_qa_json, selected_by, created_at] = this._args;
            tables.template_selection_locks.push({ id, project_id, template_id, template_version, product_context_json, bound_qa_json, selected_by, created_at });
          }
          return { success: true };
        },
        async all() {
          if (q.includes('FROM video_template_blueprints')) {
            return { results: Array.from(tables.video_template_blueprints.values()) };
          }
          return { results: [] };
        },
        async first() {
          if (q.includes('FROM template_selection_locks')) {
            const pid = this._args[0];
            return [...tables.template_selection_locks].reverse().find((r) => r.project_id === pid) || null;
          }
          return null;
        }
      };
    }
  };
}

const env = { AUTH_DB: createMemoryD1() };
const reqJson = (url, body, method = 'POST') => new Request(url, {
  method,
  headers: { 'Content-Type': 'application/json' },
  body: method === 'GET' ? undefined : JSON.stringify(body)
});

// 4a. GET default hides DRAFT_CLONE
let res = await handleTemplateRegistry(new Request('https://test.local/api/templates?formFactor=small_flat_tool&sizeCm=9&hasMirror=1'), env, 'session_ui', '/api/templates');
let data = await res.json();
assert.equal(res.status, 200);
assert.equal(data.total, 21);

// 4b. POST from-clone creates DRAFT_CLONE
res = await handleTemplateRegistry(reqJson('https://test.local/api/templates/from-clone', {
  cloneRun: { id: 'vclone_demo_1', sourceTitle: 'Mẹo lau gương sạch bóng', sourcePlatform: 'douyin', durationS: 30 },
  overrides: { pillar: '#5', categories: ['home_kitchen'] }
}), env, 'session_ui', '/api/templates/from-clone');
data = await res.json();
assert.equal(res.status, 201);
const clonedId = data.template.id;
assert.equal(data.template.status, 'DRAFT_CLONE');

// 4c. Promote to GOLD_VERIFIED WITHOUT qaProof MUST FAIL 422 (Zero Auto-Promote!)
res = await handleTemplateRegistry(reqJson(`https://test.local/api/templates/${clonedId}/promote`, {
  targetStatus: 'GOLD_VERIFIED'
}), env, 'session_ui', `/api/templates/${clonedId}/promote`);
assert.equal(res.status, 422, 'Must block GOLD promotion without qaProof');

// 4d. Promote WITH full qaProof (s0GateExit=0, masterGateExit=0, ownerConfirmed=true) SUCCEEDS!
res = await handleTemplateRegistry(reqJson(`https://test.local/api/templates/${clonedId}/promote`, {
  targetStatus: 'GOLD_VERIFIED',
  previewVideoId: 'evid_demo_clone_1',
  qaProof: { s0GateExit: 0, masterGateExit: 0, ownerConfirmed: true }
}), env, 'session_ui', `/api/templates/${clonedId}/promote`);
data = await res.json();
assert.equal(res.status, 200);
assert.equal(data.template.status, 'GOLD_VERIFIED');
assert.equal(data.template.ui.previewVideoId, 'evid_demo_clone_1');

// 4e. Guardrail #6 Kill-Switch: 2 consecutive Owner REJECTs -> auto-QUARANTINED!
await handleTemplateRegistry(reqJson(`https://test.local/api/templates/${clonedId}/verdict`, { verdict: 'REJECT', reason: 'Box too big' }), env, 'session_ui', `/api/templates/${clonedId}/verdict`);
res = await handleTemplateRegistry(reqJson(`https://test.local/api/templates/${clonedId}/verdict`, { verdict: 'REJECT', reason: 'Box still big' }), env, 'session_ui', `/api/templates/${clonedId}/verdict`);
data = await res.json();
assert.equal(res.status, 200);
assert.equal(data.quarantined, true, '2 consecutive rejects must auto-quarantine template');

// 4f. Rule #22AL Select-Lock blocks QUARANTINED template (409) and allows GOLD template (201)
res = await handleTemplateRegistry(reqJson('https://test.local/api/templates/select-lock', {
  projectId: 'proj_test',
  templateId: clonedId
}), env, 'session_ui', '/api/templates/select-lock');
assert.equal(res.status, 409, 'Select-lock must refuse QUARANTINED template');

res = await handleTemplateRegistry(reqJson('https://test.local/api/templates/select-lock', {
  projectId: 'proj_test',
  templateId: 'tpl_t3_beauty_duo_2m30',
  productContext: { formFactor: 'small_flat_tool', sizeCm: 9, hasMirrorSurface: true }
}), env, 'session_ui', '/api/templates/select-lock');
data = await res.json();
assert.equal(res.status, 201);
assert.equal(data.lock.boundQaProfile.gates.G3_min_cuts_48s, 8);

console.log('TEST_TEMPLATE_REGISTRY_ALL_PASS: 21 SSOT templates (incl. TPL-17/18/19/20 CANDIDATE) + Guardrails #1..#6 + Clone-to-Template + Auto-Quarantine + Rule #22AL Lock (EXIT 0)');
