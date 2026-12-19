"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

require("../prototype-v2/deliverables-export.js");
const {
  buildConceptDetailData,
  buildSocialPlanData,
  buildConceptsCsv,
  compileConceptDetailHtml,
  compileSocialPlanHtml
} = globalThis.CreativeDeliverables;

const root = path.resolve(__dirname, "..");
const sampleEvg = JSON.parse(fs.readFileSync(path.join(root, "examples", "creative-handoff.v1.sample.json"), "utf8"));
const sampleWithScriptTag = structuredClone(sampleEvg);
sampleWithScriptTag["03_creative_hooks"].hooks[0].text = "Áo trắng </script><script>alert(1)</script> bị ố?";

const snapshot = {
  project: { id: "proj_1", name: "Xịt khử mùi T3/2026", product: "T3-SPRAY", market: "Việt Nam" },
  sources: [{ id: "src_1", kind: "product", filename: "bottle.png", dataUrl: "data:image/png;base64,AAAA" }],
  activeRun: { id: "run_1" },
  stages: [],
  drafts: [],
  mediaJobs: [
    { id: "mj_1", status: "complete", mediaType: "image", provider: "fal", modelId: "flux-pro", assets: ["data:image/png;base64,BBBB"] }
  ]
};

const evgHandoff = { id: "evgh_1", sku: "T3-SPRAY", payload: sampleWithScriptTag, review: { hooklab_review: { approved_hook_ids: ["H01"] } } };

const cdData = buildConceptDetailData(snapshot, evgHandoff);
assert.equal(cdData.meta.sku, "T3-SPRAY");
assert.equal(cdData.s0Refs.length, 1);
assert.equal(cdData.generatedAssets.length, 1);
assert.equal(cdData.concepts.length, 3);
assert.equal(cdData.concepts[0].hookId, "H01");
assert.equal(cdData.concepts[0].selectedTaste, true);
assert.equal(cdData.concepts[0].isAiGenerated, true);
assert.match(cdData.concepts[0].imageNote, /Creative đã tạo bởi AI/);

const cdHtml = compileConceptDetailHtml(cdData);
assert.match(cdHtml, /Concept Detail Studio/);
assert.match(cdHtml, /chl-cd-studio/);
assert.match(cdHtml, /cd-ahmc-grid/);
assert.doesNotMatch(cdHtml, /https:\/\/cdn\.jsdelivr\.net|fonts\.googleapis\.com/, "Concept Detail HTML must stay 100% offline-safe without CDN dependencies");
assert.doesNotMatch(cdHtml, /<\/script><script>alert\(1\)<\/script>/, "embedded JSON must escape </script> tags");
assert.match(cdHtml, /\\u003c\/script>/, "escaped script closing sequence must be present");

const csv = buildConceptsCsv(cdData);
assert.ok(csv.startsWith("\uFEFF"), "CSV export must include UTF-8 BOM for Excel");
assert.match(csv, /"H01"/);

const spData = buildSocialPlanData(snapshot, evgHandoff);
assert.equal(spData.brandMeta.sku, "T3-SPRAY");
assert.equal(spData.skuAllocation.length, 1);
assert.equal(spData.calendar.length, 1);
assert.equal(spData.calendar[0].assetId, "A01");

const spHtml = compileSocialPlanHtml(spData);
assert.match(spHtml, /Social Plan Studio/);
assert.match(spHtml, /chl-sp-studio/);
assert.match(spHtml, /sp-hero-canvas/);
assert.doesNotMatch(spHtml, /https:\/\/cdn\.jsdelivr\.net|fonts\.googleapis\.com/, "Social Plan HTML must stay 100% offline-safe without CDN dependencies");
assert.doesNotMatch(spHtml, /<\/script><script>alert\(1\)<\/script>/, "social plan HTML must escape </script> tags");

const html = fs.readFileSync(path.join(root, "prototype-v2", "workflow.html"), "utf8");
for (const view of ["autopilot", "insight", "creative", "remix", "export"]) {
  assert.match(html, new RegExp(`data-view-screen="${view}"`), `workflow.html must render ${view} screen`);
  assert.match(html, new RegExp(`data-studio-view-btn="${view}"`), `workflow.html sidebar must expose ${view} button`);
}
for (const attr of [
  "data-sv-live-concept-mount",
  "data-sv-live-social-mount",
  "data-sv-live-studio-tab",
  "data-sv-live-studio-fullscreen",
  "data-sv-dl-social-html",
  "data-sv-dl-social-json",
  "data-sv-dl-concept-html",
  "data-sv-dl-concept-json",
  "data-sv-dl-concept-csv",
  "data-sv-sp-gates",
  "data-sv-cd-gates"
]) {
  assert.ok(html.includes(attr), `workflow.html must retain ${attr}`);
}
assert.doesNotMatch(html, /srcdoc=/, "workflow.html must render native DOM without iframe srcdoc CSP risks");

console.log("DELIVERABLES EXPORT & 5-VIEW STUDIO PASS: Concept Detail HTML, Social Plan HTML, Live Native DOM Mounts, UTF-8 CSV, XSS script escaping, and 5 studio views.");
