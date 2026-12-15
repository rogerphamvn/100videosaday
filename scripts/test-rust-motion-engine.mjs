import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const wasmPath = new URL('../prototype-v2/rust-motion-engine.wasm', import.meta.url);
const wasmBytes = readFileSync(wasmPath);
assert.ok(wasmBytes.byteLength > 0, 'WASM binary must not be empty');

const { instance } = await WebAssembly.instantiate(wasmBytes, {});
const ex = instance.exports;
const mem = ex.memory;
assert.ok(mem instanceof WebAssembly.Memory, 'WASM must export linear memory');

const NODE_STRIDE = 12;
const EDGE_STRIDE = 10;
const HIGHLIGHTS_LEN = 8;

const requiredExports = [
  'init_scene',
  'resize_viewport',
  'set_reduced_motion',
  'clear_graph',
  'push_node',
  'push_edge',
  'set_camera_target',
  'set_pointer',
  'select_node',
  'hover_node',
  'hit_test',
  'trigger_reveal',
  'spring_set',
  'spring_snap',
  'spring_get',
  'step',
  'get_nodes_ptr',
  'get_node_count',
  'get_edges_ptr',
  'get_edge_count',
  'get_stage_highlights_ptr'
];

for (const name of requiredExports) {
  assert.equal(typeof ex[name], 'function', `Missing WASM export: ${name}`);
}

const readNodes = () => new Float32Array(mem.buffer, ex.get_nodes_ptr(), ex.get_node_count() * NODE_STRIDE);
const readEdges = () => new Float32Array(mem.buffer, ex.get_edges_ptr(), ex.get_edge_count() * EDGE_STRIDE);
const readHighlights = () => new Float32Array(mem.buffer, ex.get_stage_highlights_ptr(), HIGHLIGHTS_LEN);
const assertAllFinite = (arr, label) => {
  for (let i = 0; i < arr.length; i += 1) {
    assert.ok(Number.isFinite(arr[i]), `${label}[${i}] is not finite: ${arr[i]}`);
  }
};

// 1. Initialize scene & idle settle
ex.init_scene(1, 1000, 600);
ex.set_reduced_motion(0);
assert.equal(ex.step(0.016), 0, 'Freshly initialized scene should start settled (0)');

// 2. Push 4-layer graph & edges, verify depth-sort back-to-front + non-NaN
const nBack = ex.push_node(10, 0, 0, -140, -140, 1);
const nMid = ex.push_node(20, 1, -120, -40, -20, 2);
const nPlan = ex.push_node(30, 2, 120, 40, 40, 3);
const nFront = ex.push_node(40, 3, 0, 140, 140, 4);
assert.equal(ex.get_node_count(), 4);

ex.push_edge(nBack, nMid, 0.85, 1);
ex.push_edge(nMid, nPlan, 0.95, 1);
ex.push_edge(nPlan, nFront, 0.9, 1);
assert.equal(ex.get_edge_count(), 3);

ex.set_camera_target(0.12, 0.2, 1.0, 0, 0, 1.0);
ex.set_pointer(0.5, -0.4, 1);
ex.select_node(nPlan);
ex.hover_node(nFront);
ex.trigger_reveal();

assert.equal(ex.step(0.016), 1, 'Animating scene must return 1');

let settled = false;
for (let i = 0; i < 300; i += 1) {
  const active = ex.step(1 / 60);
  const nodes = readNodes();
  const edges = readEdges();
  const hl = readHighlights();
  assertAllFinite(nodes, 'nodes');
  assertAllFinite(edges, 'edges');
  assertAllFinite(hl, 'highlights');

  // Depth-sort back-to-front invariant: depth_z[k] >= depth_z[k+1]
  for (let k = 0; k < 3; k += 1) {
    const zA = nodes[k * NODE_STRIDE + 3];
    const zB = nodes[(k + 1) * NODE_STRIDE + 3];
    assert.ok(zA >= zB, `Painter depth-sort violated at step ${i}: ${zA} < ${zB}`);
  }
  if (active === 0) {
    settled = true;
    break;
  }
}
assert.ok(settled, 'Scene animations must settle and return 0');
assert.equal(ex.step(0.016), 0, 'Settled scene must continue returning 0');

// 3. 3D perspective vs 2D planar projection + frontmost hit-test
ex.clear_graph();
assert.equal(ex.get_node_count(), 0);
ex.resize_viewport(800, 600);
ex.set_reduced_motion(1);
ex.set_camera_target(0, 0, 1, 0, 0, 0); // planar 2D

const ovFront = ex.push_node(101, 3, 0, 0, 150, 1);
const ovBack = ex.push_node(102, 0, 0, 0, -150, 1);
ex.step(0.016);

let nodes = readNodes();
assert.ok(Math.abs(nodes[4] - 1.0) < 1e-3 && Math.abs(nodes[NODE_STRIDE + 4] - 1.0) < 1e-3, 'Planar 2D mode must have unit scale');
assert.equal(ex.hit_test(400, 300), ovFront, 'Overlapping hit_test must return frontmost node index');
assert.equal(ex.hit_test(20, 20), -1, 'Empty space hit_test must return -1');

ex.set_camera_target(0, 0, 1, 0, 0, 1); // perspective 3D
ex.step(0.016);
nodes = readNodes();
assert.equal(nodes[0], 102, 'Back node must sort first in painter order');
assert.equal(nodes[NODE_STRIDE], 101, 'Front node must sort last in painter order');
assert.ok(nodes[NODE_STRIDE + 4] > nodes[4], 'Front node must have larger perspective scale than back node');

// 4. Spring presets & overshoot-free convergence
ex.set_reduced_motion(0);
for (let preset = 0; preset <= 3; preset += 1) {
  ex.spring_snap(0, 0);
  ex.spring_set(0, 120, preset);
  let maxVal = 0;
  let springSettled = false;
  for (let i = 0; i < 240; i += 1) {
    const active = ex.step(1 / 60);
    const val = ex.spring_get(0);
    assert.ok(Number.isFinite(val));
    if (val > maxVal) maxVal = val;
    if (active === 0) {
      springSettled = true;
      break;
    }
  }
  assert.ok(springSettled, `Spring preset ${preset} must settle`);
  assert.ok(maxVal <= 120.05, `Spring preset ${preset} overshot: ${maxVal}`);
  assert.ok(Math.abs(ex.spring_get(0) - 120) < 1e-3);
}

// 5. Reduced motion instant snap + NaN resilience
ex.set_reduced_motion(1);
ex.spring_snap(3, 0);
ex.spring_set(3, 250, 2);
assert.equal(ex.spring_get(3), 250, 'Reduced motion must snap spring_set immediately');
ex.set_pointer(0.9, -0.9, 1);
assert.equal(ex.step(0.016), 0, 'Reduced motion step must always return 0');
const hlReduced = readHighlights();
assert.equal(hlReduced[4], 0, 'Reduced motion pedestal_rot_x must be 0');
assert.equal(hlReduced[5], 0, 'Reduced motion pedestal_rot_y must be 0');

ex.set_reduced_motion(0);
ex.set_pointer(Number.NaN, Number.POSITIVE_INFINITY, 1);
ex.spring_set(4, Number.NaN, 1);
ex.step(Number.NaN);
assertAllFinite(readNodes(), 'nan-guarded nodes');
assertAllFinite(readEdges(), 'nan-guarded edges');
assertAllFinite(readHighlights(), 'nan-guarded highlights');
assert.ok(Number.isFinite(ex.spring_get(4)), 'NaN spring_set must stay finite');

console.log(`PASS: rust-motion-engine.wasm (${wasmBytes.byteLength} bytes) passed all C-ABI, painter depth-sort, 3D perspective vs 2D planar, hit-test, spring settle, reduced-motion, and NaN resilience checks.`);
