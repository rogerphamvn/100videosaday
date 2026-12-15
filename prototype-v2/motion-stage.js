(() => {
  'use strict';

  const NODE_STRIDE = 12;
  const EDGE_STRIDE = 10;
  const HIGHLIGHTS_LEN = 8;
  const MAX_NODES = 64;
  const MAX_EDGES = 96;
  const MAX_SPRINGS = 64;
  const CAM_DIST = 920;
  const MIN_VIEW_Z = 120;
  const MAX_DT = 0.05;
  const MAX_SUBSTEP = 1 / 120;
  const REVEAL_DURATION_SEC = 0.4;
  const NODE_HALF_W = 86;
  const NODE_HALF_H = 34;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const finiteOr = (v, fb) => (Number.isFinite(v) ? v : fb);
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  // =========================================================================
  // Deterministic Pure-JS Fallback Engine (exact parity with Rust/WASM ABI)
  // =========================================================================
  function createJsFallbackEngine() {
    const presetParams = (preset) => {
      if (preset === 0) return [38.0, 0.98];
      if (preset === 1) return [21.0, 0.96];
      if (preset === 2) return [12.5, 0.98];
      if (preset === 3) return [29.0, 1.0];
      return [21.0, 0.96];
    };

    const makeSpring = (initial = 0, omega = 21, zeta = 0.96) => ({
      value: initial,
      velocity: 0,
      target: initial,
      omega,
      zeta,
      settled: true
    });

    const setSpringTarget = (s, target, preset, rm) => {
      const t = finiteOr(target, s.target);
      const [w, z] = presetParams(preset);
      s.omega = w;
      s.zeta = z;
      s.target = t;
      if (rm || (Math.abs(s.value - t) < 1e-4 && Math.abs(s.velocity) < 1e-3)) {
        s.value = t;
        s.velocity = 0;
        s.settled = true;
      } else {
        s.settled = false;
      }
    };

    const snapSpring = (s, val) => {
      const v = finiteOr(val, s.value);
      s.value = v;
      s.target = v;
      s.velocity = 0;
      s.settled = true;
    };

    const stepSpringRk4 = (s, dt) => {
      if (s.settled) return;
      const w2 = s.omega * s.omega;
      const c = 2 * s.zeta * s.omega;
      const tgt = s.target;
      const x0 = s.value;
      const v0 = s.velocity;
      const a0 = -c * v0 - w2 * (x0 - tgt);
      const x1 = x0 + 0.5 * dt * v0;
      const v1 = v0 + 0.5 * dt * a0;
      const a1 = -c * v1 - w2 * (x1 - tgt);
      const x2 = x0 + 0.5 * dt * v1;
      const v2 = v0 + 0.5 * dt * a1;
      const a2 = -c * v2 - w2 * (x2 - tgt);
      const x3 = x0 + dt * v2;
      const v3 = v0 + dt * a2;
      const a3 = -c * v3 - w2 * (x3 - tgt);
      s.value = x0 + (dt / 6) * (v0 + 2 * v1 + 2 * v2 + v3);
      s.velocity = v0 + (dt / 6) * (a0 + 2 * a1 + 2 * a2 + a3);
      if (!Number.isFinite(s.value) || !Number.isFinite(s.velocity)) {
        snapSpring(s, tgt);
        return;
      }
      if (Math.abs(s.value - tgt) < 1e-4 && Math.abs(s.velocity) < 1e-3) {
        s.value = tgt;
        s.velocity = 0;
        s.settled = true;
      }
    };

    let sceneKind = 0;
    let viewportW = 960;
    let viewportH = 540;
    let reducedMotion = false;
    const nodes = [];
    const edges = [];
    const springs = Array.from({ length: MAX_SPRINGS }, () => makeSpring(0, 21, 0.96));
    const cam = {
      yaw: makeSpring(0, 12.5, 0.98),
      pitch: makeSpring(0.12, 12.5, 0.98),
      zoom: makeSpring(1, 21, 0.96),
      panX: makeSpring(0, 21, 0.96),
      panY: makeSpring(0, 21, 0.96),
      mode3d: makeSpring(1, 12.5, 0.98)
    };
    const ptr = {
      x: makeSpring(0, 38, 0.98),
      y: makeSpring(0, 38, 0.98),
      active: makeSpring(0, 29, 1.0)
    };
    let revealT = 1;
    let revealActive = false;

    const nodeOut = new Float32Array(MAX_NODES * NODE_STRIDE);
    const sortedOrigIndices = new Int32Array(MAX_NODES);
    const screenCache = Array.from({ length: MAX_NODES }, () => [0, 0, 1]);
    const edgeOut = new Float32Array(MAX_EDGES * EDGE_STRIDE);
    let renderedEdgeCount = 0;
    const highlightsOut = new Float32Array(HIGHLIGHTS_LEN);

    const recompute = () => {
      const cx = viewportW * 0.5;
      const cy = viewportH * 0.5;
      const mode3d = clamp(cam.mode3d.value, 0, 1);
      const zoom = clamp(cam.zoom.value, 0.25, 3.0);
      const panX = cam.panX.value;
      const panY = cam.panY.value;

      const ptrInf = reducedMotion ? 0 : mode3d * ptr.active.value;
      const effYaw = (cam.yaw.value + ptr.x.value * 0.14 * ptrInf) * mode3d;
      const effPitch = (cam.pitch.value - ptr.y.value * 0.10 * ptrInf) * mode3d;
      const sy = Math.sin(effYaw);
      const cyRot = Math.cos(effYaw);
      const sp = Math.sin(effPitch);
      const cpRot = Math.cos(effPitch);

      const projected = [];
      for (let i = 0; i < nodes.length; i += 1) {
        const n = nodes[i];
        const hoverT = clamp(n.hover.value, 0, 1);
        const selectT = clamp(n.select.value, 0, 1);
        const zIn = n.z + (hoverT * 14 + selectT * 22) * mode3d;
        const x1 = n.x * cyRot + zIn * sy;
        const z1 = -n.x * sy + zIn * cyRot;
        const y2 = n.y * cpRot + z1 * sp;
        const z2 = -n.y * sp + z1 * cpRot;
        const viewZ = Math.max(MIN_VIEW_Z, CAM_DIST - z2);
        const persp = 1 + mode3d * (CAM_DIST / viewZ - 1);
        const scale = zoom * persp;
        const sx = cx + (x1 + panX) * scale;
        const syPos = cy + (y2 + panY) * scale;
        const depthFade = clamp(1 - clamp((viewZ - CAM_DIST) / 900, -0.15, 0.24), 0.72, 1.0);
        const layerBoost = (3 - Math.min(3, n.layer)) * 0.015;
        const alpha = clamp(depthFade + layerBoost * 0.2 + hoverT * 0.18 + selectT * 0.25, 0, 1);
        const rimIntensity = clamp(0.25 + layerBoost + hoverT * 0.45 + selectT * 0.65, 0, 1.2);
        const tiltX = reducedMotion || mode3d <= 0.001 ? 0 : (-ptr.y.value * 3 * ptrInf + hoverT * 1.5) * mode3d;
        const tiltY = reducedMotion || mode3d <= 0.001 ? 0 : ptr.x.value * 3 * ptrInf * mode3d;
        screenCache[i] = [sx, syPos, scale];
        projected.push({
          origIdx: i,
          id: n.id,
          sx,
          sy: syPos,
          depthZ: viewZ,
          scale,
          alpha,
          hoverT,
          selectT,
          rimIntensity,
          tiltX,
          tiltY,
          flags: n.flags
        });
      }

      projected.sort((a, b) => b.depthZ - a.depthZ);
      for (let i = 0; i < projected.length; i += 1) {
        const p = projected[i];
        sortedOrigIndices[i] = p.origIdx;
        const base = i * NODE_STRIDE;
        nodeOut[base] = p.id;
        nodeOut[base + 1] = p.sx;
        nodeOut[base + 2] = p.sy;
        nodeOut[base + 3] = p.depthZ;
        nodeOut[base + 4] = p.scale;
        nodeOut[base + 5] = p.alpha;
        nodeOut[base + 6] = p.hoverT;
        nodeOut[base + 7] = p.selectT;
        nodeOut[base + 8] = p.rimIntensity;
        nodeOut[base + 9] = p.tiltX;
        nodeOut[base + 10] = p.tiltY;
        nodeOut[base + 11] = p.flags;
      }

      let outIdx = 0;
      for (let i = 0; i < edges.length; i += 1) {
        const e = edges[i];
        if (e.fromIdx >= nodes.length || e.toIdx >= nodes.length) continue;
        const [fx, fy, fscale] = screenCache[e.fromIdx];
        const [tx, ty, tscale] = screenCache[e.toIdx];
        const x0 = fx;
        const y0 = fy + 22 * fscale;
        const x1 = tx;
        const y1 = ty - 22 * tscale;
        const dy = (y1 - y0) * 0.48;
        const fromSel = nodes[e.fromIdx].select.value;
        const toSel = nodes[e.toIdx].select.value;
        const fromHov = nodes[e.fromIdx].hover.value;
        const toHov = nodes[e.toIdx].hover.value;
        const boost = Math.max(Math.max(fromSel, toSel), Math.max(fromHov, toHov) * 0.72);
        const emphasis = clamp(Math.max(e.weight * (e.active ? 0.85 : 0.35), boost), 0, 1);
        const base = outIdx * EDGE_STRIDE;
        edgeOut[base] = x0;
        edgeOut[base + 1] = y0;
        edgeOut[base + 2] = x0;
        edgeOut[base + 3] = y0 + dy;
        edgeOut[base + 4] = x1;
        edgeOut[base + 5] = y1 - dy;
        edgeOut[base + 6] = x1;
        edgeOut[base + 7] = y1;
        edgeOut[base + 8] = revealT;
        edgeOut[base + 9] = emphasis;
        outIdx += 1;
      }
      renderedEdgeCount = outIdx;

      const pxEff = reducedMotion ? 0 : ptr.x.value * ptr.active.value;
      const pyEff = reducedMotion ? 0 : ptr.y.value * ptr.active.value;
      highlightsOut[0] = viewportW * (0.5 + pxEff * 0.22);
      highlightsOut[1] = viewportH * (0.34 + pyEff * 0.16);
      highlightsOut[2] = Math.abs(pxEff) < 1e-4 && Math.abs(pyEff) < 1e-4 ? -0.6 : Math.atan2(pyEff, pxEff);
      highlightsOut[3] = reducedMotion ? 0.35 : 0.35 + 0.45 * ptr.active.value;
      highlightsOut[4] = reducedMotion ? 0 : -pyEff * 3.5 * mode3d;
      highlightsOut[5] = reducedMotion ? 0 : pxEff * 3.5 * mode3d;
      highlightsOut[6] = -pxEff * 18 * mode3d + panX * 0.15;
      highlightsOut[7] = -pyEff * 10 * mode3d + panY * 0.15;
    };

    const isAnimating = () => {
      if (revealActive) return true;
      for (const s of Object.values(cam)) if (!s.settled) return true;
      for (const s of Object.values(ptr)) if (!s.settled) return true;
      for (const n of nodes) if (!n.hover.settled || !n.select.settled) return true;
      for (const s of springs) if (!s.settled) return true;
      return false;
    };

    return {
      isWasm: false,
      init_scene(kind, vw, vh) {
        sceneKind = kind >>> 0;
        viewportW = Math.max(1, finiteOr(vw, 960));
        viewportH = Math.max(1, finiteOr(vh, 540));
        nodes.length = 0;
        edges.length = 0;
        renderedEdgeCount = 0;
        const yaw = sceneKind === 1 ? 0.08 : sceneKind === 2 || sceneKind === 3 ? 0.35 : 0;
        const pitch = sceneKind === 1 ? 0.18 : sceneKind === 2 || sceneKind === 3 ? 0.28 : 0.12;
        snapSpring(cam.yaw, yaw);
        snapSpring(cam.pitch, pitch);
        snapSpring(cam.zoom, 1);
        snapSpring(cam.panX, 0);
        snapSpring(cam.panY, 0);
        snapSpring(cam.mode3d, 1);
        snapSpring(ptr.x, 0);
        snapSpring(ptr.y, 0);
        snapSpring(ptr.active, 0);
        revealT = 1;
        revealActive = false;
        recompute();
      },
      resize_viewport(vw, vh) {
        viewportW = Math.max(1, finiteOr(vw, viewportW));
        viewportH = Math.max(1, finiteOr(vh, viewportH));
        recompute();
      },
      set_reduced_motion(enabled) {
        reducedMotion = Boolean(enabled);
        if (reducedMotion) {
          for (const s of Object.values(cam)) snapSpring(s, s.target);
          snapSpring(ptr.x, 0);
          snapSpring(ptr.y, 0);
          snapSpring(ptr.active, 0);
          revealT = 1;
          revealActive = false;
          for (const n of nodes) {
            snapSpring(n.hover, n.hover.target);
            snapSpring(n.select, n.select.target);
          }
          for (const s of springs) snapSpring(s, s.target);
        }
        recompute();
      },
      clear_graph() {
        nodes.length = 0;
        edges.length = 0;
        renderedEdgeCount = 0;
        recompute();
      },
      push_node(id, layer, x, y, z, flags) {
        if (nodes.length >= MAX_NODES) return 0xffffffff;
        const idx = nodes.length;
        nodes.push({
          id: id >>> 0,
          layer: layer >>> 0,
          x: finiteOr(x, 0),
          y: finiteOr(y, 0),
          z: finiteOr(z, 0),
          flags: flags >>> 0,
          hover: makeSpring(0, 38, 0.98),
          select: makeSpring(0, 21, 0.96)
        });
        recompute();
        return idx;
      },
      push_edge(fromIdx, toIdx, weight, active) {
        if (edges.length >= MAX_EDGES) return 0xffffffff;
        const idx = edges.length;
        edges.push({
          fromIdx: fromIdx >>> 0,
          toIdx: toIdx >>> 0,
          weight: clamp(finiteOr(weight, 1), 0, 1),
          active: active ? 1 : 0
        });
        recompute();
        return idx;
      },
      set_camera_target(yaw, pitch, zoom, panX, panY, mode3d) {
        setSpringTarget(cam.yaw, clamp(finiteOr(yaw, 0), -1.4, 1.4), 2, reducedMotion);
        setSpringTarget(cam.pitch, clamp(finiteOr(pitch, 0), -1.2, 1.2), 2, reducedMotion);
        setSpringTarget(cam.zoom, clamp(finiteOr(zoom, 1), 0.25, 3.0), 1, reducedMotion);
        setSpringTarget(cam.panX, clamp(finiteOr(panX, 0), -2400, 2400), 1, reducedMotion);
        setSpringTarget(cam.panY, clamp(finiteOr(panY, 0), -2400, 2400), 1, reducedMotion);
        setSpringTarget(cam.mode3d, clamp(finiteOr(mode3d, 1), 0, 1), 2, reducedMotion);
        recompute();
      },
      set_pointer(nx, ny, active) {
        if (reducedMotion) {
          snapSpring(ptr.x, 0);
          snapSpring(ptr.y, 0);
          snapSpring(ptr.active, 0);
        } else {
          setSpringTarget(ptr.x, clamp(finiteOr(nx, 0), -1.5, 1.5), 0, false);
          setSpringTarget(ptr.y, clamp(finiteOr(ny, 0), -1.5, 1.5), 0, false);
          setSpringTarget(ptr.active, active ? 1 : 0, active ? 0 : 3, false);
        }
        recompute();
      },
      select_node(nodeIdx) {
        for (let i = 0; i < nodes.length; i += 1) {
          const t = i === nodeIdx ? 1 : 0;
          setSpringTarget(nodes[i].select, t, t > 0.5 ? 1 : 3, reducedMotion);
        }
        recompute();
      },
      hover_node(nodeIdx) {
        for (let i = 0; i < nodes.length; i += 1) {
          const t = i === nodeIdx ? 1 : 0;
          setSpringTarget(nodes[i].hover, t, t > 0.5 ? 0 : 3, reducedMotion);
        }
        recompute();
      },
      hit_test(px, py) {
        if (!Number.isFinite(px) || !Number.isFinite(py) || !nodes.length) return -1;
        for (let i = nodes.length - 1; i >= 0; i -= 1) {
          const base = i * NODE_STRIDE;
          const sx = nodeOut[base + 1];
          const sy = nodeOut[base + 2];
          const sc = nodeOut[base + 4];
          if (Math.abs(px - sx) <= NODE_HALF_W * sc && Math.abs(py - sy) <= NODE_HALF_H * sc) {
            return sortedOrigIndices[i];
          }
        }
        return -1;
      },
      trigger_reveal() {
        if (reducedMotion) {
          revealT = 1;
          revealActive = false;
        } else {
          revealT = 0;
          revealActive = true;
        }
        recompute();
      },
      spring_set(slot, target, preset) {
        if (slot < 0 || slot >= MAX_SPRINGS) return;
        setSpringTarget(springs[slot], target, preset, reducedMotion);
      },
      spring_snap(slot, value) {
        if (slot < 0 || slot >= MAX_SPRINGS) return;
        snapSpring(springs[slot], value);
      },
      spring_get(slot) {
        if (slot < 0 || slot >= MAX_SPRINGS) return 0;
        return springs[slot].value;
      },
      step(dtSec) {
        const dt = clamp(finiteOr(dtSec, 0), 0, MAX_DT);
        if (reducedMotion) {
          this.set_reduced_motion(1);
          return 0;
        }
        if (dt > 0) {
          const substeps = Math.max(1, Math.ceil(dt / MAX_SUBSTEP));
          const subDt = dt / substeps;
          for (let s = 0; s < substeps; s += 1) {
            for (const sp of Object.values(cam)) stepSpringRk4(sp, subDt);
            for (const sp of Object.values(ptr)) stepSpringRk4(sp, subDt);
            for (const n of nodes) {
              stepSpringRk4(n.hover, subDt);
              stepSpringRk4(n.select, subDt);
            }
            for (const sp of springs) stepSpringRk4(sp, subDt);
          }
          if (revealActive) {
            revealT += dt / REVEAL_DURATION_SEC;
            if (revealT >= 1) {
              revealT = 1;
              revealActive = false;
            }
          }
        }
        recompute();
        return isAnimating() ? 1 : 0;
      },
      get_node_count: () => nodes.length,
      get_edge_count: () => renderedEdgeCount,
      nodesView: () => nodeOut.subarray(0, nodes.length * NODE_STRIDE),
      edgesView: () => edgeOut.subarray(0, renderedEdgeCount * EDGE_STRIDE),
      highlightsView: () => highlightsOut
    };
  }

  function wrapWasmInstance(instance) {
    const ex = instance.exports;
    const mem = ex.memory;
    const readF32 = (ptr, count) => {
      if (!count || !mem) return new Float32Array(0);
      return new Float32Array(mem.buffer, ptr, count);
    };
    return {
      isWasm: true,
      init_scene: (k, w, h) => ex.init_scene(k, w, h),
      resize_viewport: (w, h) => ex.resize_viewport(w, h),
      set_reduced_motion: (e) => ex.set_reduced_motion(e ? 1 : 0),
      clear_graph: () => ex.clear_graph(),
      push_node: (id, l, x, y, z, f) => ex.push_node(id, l, x, y, z, f),
      push_edge: (f, t, w, a) => ex.push_edge(f, t, w, a ? 1 : 0),
      set_camera_target: (yaw, pitch, zoom, px, py, m3d) => ex.set_camera_target(yaw, pitch, zoom, px, py, m3d),
      set_pointer: (nx, ny, a) => ex.set_pointer(nx, ny, a ? 1 : 0),
      select_node: (idx) => ex.select_node(idx),
      hover_node: (idx) => ex.hover_node(idx),
      hit_test: (px, py) => ex.hit_test(px, py),
      trigger_reveal: () => ex.trigger_reveal(),
      spring_set: (slot, target, preset) => ex.spring_set(slot, target, preset),
      spring_snap: (slot, value) => ex.spring_snap(slot, value),
      spring_get: (slot) => ex.spring_get(slot),
      step: (dt) => ex.step(dt),
      get_node_count: () => ex.get_node_count(),
      get_edge_count: () => ex.get_edge_count(),
      nodesView: () => readF32(ex.get_nodes_ptr(), ex.get_node_count() * NODE_STRIDE),
      edgesView: () => readF32(ex.get_edges_ptr(), ex.get_edge_count() * EDGE_STRIDE),
      highlightsView: () => readF32(ex.get_stage_highlights_ptr(), HIGHLIGHTS_LEN)
    };
  }

  // =========================================================================
  // Shared Scheduler & Canvas Sizing Helpers
  // =========================================================================
  const reduceQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let reducedMotion = Boolean(reduceQuery && reduceQuery.matches);
  let compiledWasmModule = null;
  let engineBackend = 'pending';
  const stageUpdaters = [];
  const engineRegistry = new Set();
  let rafId = 0;
  let lastFrameTs = 0;

  function updateEngineBadges() {
    const label = engineBackend === 'wasm' ? 'Rust/WASM 3D' : engineBackend === 'js' ? 'JS 3D Fallback' : 'Đang khởi tạo…';
    $$('[data-lineage-engine-badge]').forEach((el) => {
      el.textContent = label;
      el.dataset.engineKind = engineBackend;
    });
  }

  async function spawnEngine() {
    let eng;
    if (compiledWasmModule) {
      try {
        const instance = await WebAssembly.instantiate(compiledWasmModule, {});
        eng = wrapWasmInstance(instance);
      } catch {
        eng = createJsFallbackEngine();
      }
    } else {
      eng = createJsFallbackEngine();
    }
    eng.set_reduced_motion(reducedMotion ? 1 : 0);
    engineRegistry.add(eng);
    return eng;
  }

  function swapToWasmIfAvailable(stageObj, setupFn) {
    if (!compiledWasmModule || stageObj.engine?.isWasm) return;
    WebAssembly.instantiate(compiledWasmModule, {}).then((instance) => {
      const prev = stageObj.engine;
      if (prev) engineRegistry.delete(prev);
      const next = wrapWasmInstance(instance);
      next.set_reduced_motion(reducedMotion ? 1 : 0);
      engineRegistry.add(next);
      stageObj.engine = next;
      setupFn(next);
      stageObj.dirty = true;
      requestFrame();
    }).catch(() => {});
  }

  function requestFrame() {
    if (document.hidden || rafId) return;
    lastFrameTs = performance.now();
    rafId = window.requestAnimationFrame(tickAll);
  }

  function parkRaf() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function tickAll(now) {
    rafId = 0;
    if (document.hidden) return;
    const rawDt = (now - lastFrameTs) / 1000;
    lastFrameTs = now;
    const dt = clamp(Number.isFinite(rawDt) ? rawDt : 0.016, 0, MAX_DT);

    let anyAnimating = false;
    for (const updater of stageUpdaters) {
      if (updater.tick(dt)) anyAnimating = true;
    }
    if (anyAnimating) {
      rafId = window.requestAnimationFrame(tickAll);
    }
  }

  function syncCanvasResolution(canvas) {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(0, Math.round(rect.width || canvas.clientWidth || 0));
    const h = Math.max(0, Math.round(rect.height || canvas.clientHeight || 0));
    if (w < 2 || h < 2) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    return { w, h, dpr };
  }

  function drawCycloramaFloor(ctx, w, h, shiftX, shiftY, intensity = 1) {
    const horizonY = h * 0.48;
    const vanishX = w * 0.5 + shiftX * 0.35;
    const vanishY = h * 0.31 + shiftY * 0.15;

    // Perspective vertical rays
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, horizonY, w, h - horizonY);
    ctx.clip();

    const cols = 14;
    for (let i = -cols; i <= cols; i += 1) {
      const ratio = i / cols;
      const bottomX = w * 0.5 + ratio * w * 1.15 + shiftX;
      ctx.beginPath();
      ctx.moveTo(vanishX, vanishY);
      ctx.lineTo(bottomX, h + 10);
      ctx.strokeStyle = i === 0
        ? `rgba(184, 242, 85, ${(0.11 * intensity).toFixed(3)})`
        : `rgba(38, 122, 86, ${(0.22 * intensity).toFixed(3)})`;
      ctx.lineWidth = i === 0 ? 1.2 : 1;
      ctx.stroke();
    }

    // Horizontal depth rungs
    const rows = 9;
    for (let r = 1; r <= rows; r += 1) {
      const t = Math.pow(r / rows, 2.05);
      const y = horizonY + t * (h - horizonY) + shiftY * 0.25 * t;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.strokeStyle = `rgba(38, 122, 86, ${(0.08 + 0.16 * t * intensity).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  // =========================================================================
  // 1. View 1 Hero Cyclorama 3D Stage (canvas[data-hero-stage])
  // =========================================================================
  function initHeroStage() {
    const canvas = $('canvas[data-hero-stage]');
    const frame = $('.wc-studio-preview-frame');
    if (!canvas) return null;

    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const toggleBtn = $('[data-stage-toggle="hero"]');
    const stageObj = {
      engine: createJsFallbackEngine(),
      dirty: true,
      lastSize: { w: 0, h: 0 },
      tick(dt) {
        const size = syncCanvasResolution(canvas);
        if (!size) {
          this.dirty = false;
          return false;
        }
        if (size.w !== this.lastSize.w || size.h !== this.lastSize.h) {
          this.lastSize = { w: size.w, h: size.h };
          this.engine.resize_viewport(size.w, size.h);
          this.dirty = true;
        }
        const animating = this.engine.step(dt) === 1;
        if (animating || this.dirty) {
          this.dirty = false;
          renderHero(size);
        }
        return animating;
      }
    };

    const isHero3dEnabled = () => {
      if (reducedMotion || window.innerWidth < 768) return false;
      if (!toggleBtn) return true;
      if (toggleBtn.tagName === 'INPUT') return toggleBtn.checked !== false;
      return toggleBtn.getAttribute('aria-pressed') !== 'false' && toggleBtn.dataset.stageEnabled !== 'false';
    };

    const setupEngine = (eng) => {
      const rect = canvas.getBoundingClientRect();
      eng.init_scene(0, Math.max(1, rect.width || 640), Math.max(1, rect.height || 360));
      eng.set_camera_target(0, 0.12, 1, 0, 0, isHero3dEnabled() ? 1 : 0);
    };

    setupEngine(stageObj.engine);
    engineRegistry.add(stageObj.engine);

    function renderHero(size) {
      const { w, h, dpr } = size;
      const hl = stageObj.engine.highlightsView();
      const keyX = hl[0] || w * 0.5;
      const keyY = hl[1] || h * 0.34;
      const rimAngle = hl[2] || -0.6;
      const spec = hl[3] || 0.35;
      const rotX = hl[4] || 0;
      const rotY = hl[5] || 0;
      const gridShiftX = hl[6] || 0;
      const gridShiftY = hl[7] || 0;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Obsidian Cyclorama gradient
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.28, w * 0.06, w * 0.5, h * 0.52, Math.max(w, h) * 0.85);
      bg.addColorStop(0, '#123C2D');
      bg.addColorStop(0.45, '#0D1411');
      bg.addColorStop(1, '#070B09');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Perspective floor grid
      drawCycloramaFloor(ctx, w, h, gridShiftX, gridShiftY, isHero3dEnabled() ? 1 : 0.55);

      // Volumetric overhead key light
      const keyGrad = ctx.createRadialGradient(keyX, keyY, 8, keyX, keyY, Math.max(w, h) * 0.55);
      keyGrad.addColorStop(0, `rgba(184, 242, 85, ${(0.12 * spec).toFixed(3)})`);
      keyGrad.addColorStop(0.35, `rgba(28, 102, 72, ${(0.22 * spec).toFixed(3)})`);
      keyGrad.addColorStop(1, 'rgba(13, 20, 17, 0)');
      ctx.fillStyle = keyGrad;
      ctx.fillRect(0, 0, w, h);

      // Grounded studio pedestal shadow ring behind real S0 frame
      const pedX = w * 0.5 + gridShiftX * 0.25;
      const pedY = h * 0.78 + gridShiftY * 0.15;
      const rx = Math.min(w * 0.34, 210);
      const ry = rx * 0.26;

      ctx.save();
      ctx.translate(pedX, pedY);
      ctx.scale(1, ry / rx);
      const shadow = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
      shadow.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
      shadow.addColorStop(0.65, 'rgba(6, 10, 8, 0.45)');
      shadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();

      // Crisp emerald + chartreuse optical rim ring
      ctx.beginPath();
      ctx.arc(0, 0, rx * 0.82, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(18, 60, 45, 0.9)';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, rx * 0.82, rimAngle - 0.85, rimAngle + 0.85);
      ctx.strokeStyle = `rgba(184, 242, 85, ${(0.45 * spec + 0.15).toFixed(3)})`;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();

      ctx.restore();

      // Apply subtle ±3.5° perspective tilt to preview frame when enabled
      if (frame) {
        if (isHero3dEnabled()) {
          frame.style.transform = `perspective(980px) rotateX(${rotX.toFixed(3)}deg) rotateY(${rotY.toFixed(3)}deg)`;
          frame.style.setProperty('--stage-spec-x', `${((keyX / w) * 100).toFixed(1)}%`);
          frame.style.setProperty('--stage-spec-y', `${((keyY / h) * 100).toFixed(1)}%`);
          frame.style.setProperty('--stage-rim-angle', `${rimAngle.toFixed(3)}rad`);
        } else {
          frame.style.transform = '';
          frame.style.removeProperty('--stage-spec-x');
          frame.style.removeProperty('--stage-spec-y');
          frame.style.removeProperty('--stage-rim-angle');
        }
      }
    }

    const pointerTarget = frame || canvas;
    pointerTarget.addEventListener('pointermove', (e) => {
      if (!isHero3dEnabled()) return;
      const rect = pointerTarget.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      stageObj.engine.set_pointer(nx, ny, 1);
      requestFrame();
    });
    const resetPointer = () => {
      stageObj.engine.set_pointer(0, 0, 0);
      requestFrame();
    };
    pointerTarget.addEventListener('pointerleave', resetPointer);
    pointerTarget.addEventListener('pointercancel', resetPointer);

    if (toggleBtn) {
      if (toggleBtn.tagName === 'INPUT') {
        toggleBtn.addEventListener('change', () => {
          stageObj.engine.set_camera_target(0, 0.12, 1, 0, 0, isHero3dEnabled() ? 1 : 0);
          if (!isHero3dEnabled()) stageObj.engine.set_pointer(0, 0, 0);
          stageObj.dirty = true;
          requestFrame();
        });
      } else {
        toggleBtn.addEventListener('click', () => {
          toggleBtn._prevAriaPressed = toggleBtn.getAttribute('aria-pressed');
          queueMicrotask(() => {
            if (toggleBtn.getAttribute('aria-pressed') === toggleBtn._prevAriaPressed) {
              const next = toggleBtn._prevAriaPressed === 'false' ? 'true' : 'false';
              toggleBtn.setAttribute('aria-pressed', next);
            }
            stageObj.engine.set_camera_target(0, 0.12, 1, 0, 0, isHero3dEnabled() ? 1 : 0);
            if (!isHero3dEnabled()) stageObj.engine.set_pointer(0, 0, 0);
            stageObj.dirty = true;
            requestFrame();
          });
        });
      }
    }

    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(() => {
        stageObj.dirty = true;
        requestFrame();
      }).observe(canvas);
    }

    stageObj.swapWasm = () => swapToWasmIfAvailable(stageObj, setupEngine);
    stageUpdaters.push(stageObj);
    return stageObj;
  }

  // =========================================================================
  // 2. View 4 Interactive 3D Spatial Lineage Stage (canvas[data-lineage-canvas])
  // =========================================================================
  function initLineageStage() {
    const canvas = $('canvas[data-lineage-canvas]');
    const stageHost = $('[data-sv-lineage-stage]');
    if (!canvas) return null;

    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const mode3dBtn = $('[data-lineage-mode="3d"]');
    const modeListBtn = $('[data-lineage-mode="list"]');
    const fitBtn = $('[data-lineage-action="fit"]');
    const centerBtn = $('[data-lineage-action="center"]');
    const resetBtn = $('[data-lineage-action="reset"]');

    let currentMode = window.innerWidth < 768 ? 'list' : '3d';
    let camState = { yaw: 0.08, pitch: 0.18, zoom: 1.0, panX: 0, panY: 0 };
    let lineageData = {
      projectName: 'Sản phẩm S0',
      selectedIndex: 0,
      rows: [],
      motivators: [],
      hooks: [],
      mutations: { hook: true, setting: true, format: true }
    };
    let nodeMeta = [];
    let hoveredIdx = -1;

    const stageObj = {
      engine: createJsFallbackEngine(),
      dirty: true,
      lastSize: { w: 0, h: 0 },
      tick(dt) {
        if (stageHost && stageHost.dataset.stageView === 'list') {
          return false;
        }
        const size = syncCanvasResolution(canvas);
        if (!size) {
          this.dirty = false;
          return false;
        }
        if (size.w !== this.lastSize.w || size.h !== this.lastSize.h) {
          this.lastSize = { w: size.w, h: size.h };
          this.engine.resize_viewport(size.w, size.h);
          fitCameraToViewport(size.w, size.h, false);
          this.dirty = true;
        }
        const animating = this.engine.step(dt) === 1;
        if (animating || this.dirty) {
          this.dirty = false;
          renderLineage(size);
        }
        return animating;
      }
    };

    function applyMode(mode, shouldReveal = false) {
      currentMode = mode === 'list' ? 'list' : '3d';
      if (stageHost) stageHost.dataset.stageView = currentMode;
      if (mode3dBtn) {
        mode3dBtn.classList.toggle('is-active', currentMode === '3d');
        mode3dBtn.setAttribute('aria-pressed', String(currentMode === '3d'));
      }
      if (modeListBtn) {
        modeListBtn.classList.toggle('is-active', currentMode === 'list');
        modeListBtn.setAttribute('aria-pressed', String(currentMode === 'list'));
      }
      if (currentMode === '3d') {
        stageObj.engine.set_camera_target(camState.yaw, camState.pitch, camState.zoom, camState.panX, camState.panY, 1);
        if (shouldReveal) stageObj.engine.trigger_reveal();
        stageObj.dirty = true;
        requestFrame();
      }
    }

    function fitCameraToViewport(w, h, animate = true) {
      const fitZoom = clamp(Math.min(w / 860, h / 460), 0.52, 1.18);
      camState.zoom = fitZoom;
      camState.panX = 0;
      camState.panY = 0;
      stageObj.engine.set_camera_target(
        camState.yaw,
        camState.pitch,
        camState.zoom,
        camState.panX,
        camState.panY,
        currentMode === '3d' ? 1 : 0
      );
      if (!animate && reducedMotion) stageObj.engine.set_reduced_motion(1);
    }

    function rebuildGraph(eng, triggerDraw = true) {
      eng.clear_graph();
      nodeMeta = [];

      const addNode = (layer, x, y, z, flags, meta) => {
        const idx = nodeMeta.length;
        const pushed = eng.push_node(idx, layer, x, y, z, flags);
        if (pushed === 0xffffffff) return -1;
        nodeMeta.push(meta);
        return pushed;
      };

      // Layer 0: S0 Anchor (top/back)
      const s0Idx = addNode(0, 0, -155, -125, 1, {
        kind: 's0',
        badge: 'S0',
        title: lineageData.projectName || 'Sản phẩm S0',
        status: 'Nguồn thật',
        isChartreuse: false
      });

      // Layer 1: Motivators K1..K3
      const rawMots = Array.isArray(lineageData.motivators) && lineageData.motivators.length
        ? lineageData.motivators.slice(0, 3)
        : [{ id: 'K1', title: 'Chưa có motivator' }];
      const motSpacing = rawMots.length > 2 ? 215 : 230;
      const motIndices = rawMots.map((m, i) => {
        const x = (i - (rawMots.length - 1) / 2) * motSpacing;
        const idx = addNode(1, x, -52, -42, 2, {
          kind: 'motivator',
          badge: m.id || `K${i + 1}`,
          title: m.title || m.driver || `Motivator ${i + 1}`,
          status: 'Giả thuyết',
          isChartreuse: false
        });
        if (s0Idx >= 0 && idx >= 0) eng.push_edge(s0Idx, idx, 0.85, 1);
        return idx;
      });

      // Layer 2: Active Creative / Plans (rows[0..3])
      const rawRows = Array.isArray(lineageData.rows) && lineageData.rows.length
        ? lineageData.rows.slice(0, 4)
        : [{ id: 'P01', title: 'Chưa có creative', status: 'Chưa có dữ liệu' }];
      const selRow = clamp(Number(lineageData.selectedIndex) || 0, 0, rawRows.length - 1);
      const rowSpacing = rawRows.length > 3 ? 196 : 225;
      let selectedPlanNodeIdx = -1;

      rawRows.forEach((row, i) => {
        const x = (i - (rawRows.length - 1) / 2) * rowSpacing;
        const isSel = i === selRow;
        const idx = addNode(2, x, 54, 42, isSel ? 4 : 3, {
          kind: 'plan',
          badge: row.id || `C0${i + 1}`,
          title: row.title || `Creative ${i + 1}`,
          status: row.ctr && row.ctr !== '—' ? `CTR ${row.ctr}` : (row.status || 'Chưa đo'),
          rowIndex: i,
          isChartreuse: isSel
        });
        if (isSel) selectedPlanNodeIdx = idx;
        if (idx >= 0) {
          const parentMot = motIndices[i % motIndices.length];
          if (parentMot >= 0) eng.push_edge(parentMot, idx, isSel ? 0.98 : 0.55, isSel ? 1 : 0);
        }
      });

      // Layer 3: Controlled Remix Branches (front)
      const mut = lineageData.mutations || { hook: true, setting: true, format: true };
      const hookGroups = mut.hook !== false ? ['A', 'B', 'C'] : ['A'];
      const ratios = mut.format !== false ? ['9:16', '1:1'] : ['9:16'];
      const branches = [];
      hookGroups.forEach((g, gi) => {
        const hookInfo = Array.isArray(lineageData.hooks) ? lineageData.hooks[gi] : null;
        ratios.forEach((r, ri) => {
          branches.push({
            badge: `${g}${ri + 1} · ${r}`,
            title: hookInfo?.text ? hookInfo.text : `Nhánh ${g}${ri + 1}`,
            status: 'Biến thể dự kiến'
          });
        });
      });
      const branchSlice = branches.slice(0, 6);
      const brSpacing = branchSlice.length > 4 ? 132 : 165;
      branchSlice.forEach((br, i) => {
        const x = (i - (branchSlice.length - 1) / 2) * brSpacing;
        const idx = addNode(3, x, 162, 125, 5, {
          kind: 'branch',
          badge: br.badge,
          title: br.title,
          status: br.status,
          isChartreuse: false
        });
        if (selectedPlanNodeIdx >= 0 && idx >= 0) {
          eng.push_edge(selectedPlanNodeIdx, idx, 0.9, 1);
        }
      });

      if (selectedPlanNodeIdx >= 0) eng.select_node(selectedPlanNodeIdx);
      if (triggerDraw) eng.trigger_reveal();
    }

    const setupEngine = (eng) => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, rect.width || 820);
      const h = Math.max(1, rect.height || 440);
      eng.init_scene(1, w, h);
      rebuildGraph(eng, true);
      fitCameraToViewport(w, h, false);
    };

    setupEngine(stageObj.engine);
    engineRegistry.add(stageObj.engine);
    applyMode(currentMode, false);

    function drawChamferedRect(c, x, y, w, h, ch) {
      const r = Math.min(ch, w * 0.25, h * 0.25);
      c.beginPath();
      c.moveTo(x + r, y);
      c.lineTo(x + w - r, y);
      c.lineTo(x + w, y + r);
      c.lineTo(x + w, y + h - r);
      c.lineTo(x + w - r, y + h);
      c.lineTo(x + r, y + h);
      c.lineTo(x, y + h - r);
      c.lineTo(x, y + r);
      c.closePath();
    }

    function trimText(c, text, maxW) {
      const str = String(text || '');
      if (c.measureText(str).width <= maxW) return str;
      let out = str;
      while (out.length > 1 && c.measureText(`${out}…`).width > maxW) {
        out = out.slice(0, -1);
      }
      return `${out}…`;
    }

    function drawPartialCubic(c, x0, y0, cx0, cy0, cx1, cy1, x1, y1, revealT) {
      const steps = Math.max(2, Math.round(22 * clamp(revealT, 0, 1)));
      const maxT = clamp(revealT, 0, 1);
      c.beginPath();
      c.moveTo(x0, y0);
      for (let i = 1; i <= steps; i += 1) {
        const t = (i / steps) * maxT;
        const mt = 1 - t;
        const bx = mt * mt * mt * x0 + 3 * mt * mt * t * cx0 + 3 * mt * t * t * cx1 + t * t * t * x1;
        const by = mt * mt * mt * y0 + 3 * mt * mt * t * cy0 + 3 * mt * t * t * cy1 + t * t * t * y1;
        c.lineTo(bx, by);
      }
    }

    function renderLineage(size) {
      const { w, h, dpr } = size;
      const hl = stageObj.engine.highlightsView();
      const gridShiftX = hl[6] || 0;
      const gridShiftY = hl[7] || 0;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Cyclorama dark stage background
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.25, 24, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
      bg.addColorStop(0, '#123C2D');
      bg.addColorStop(0.5, '#0D1411');
      bg.addColorStop(1, '#070B09');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      drawCycloramaFloor(ctx, w, h, gridShiftX, gridShiftY, 0.72);

      // 1. Cubic Bezier Ribbons
      const edges = stageObj.engine.edgesView();
      const edgeCount = stageObj.engine.get_edge_count();
      for (let i = 0; i < edgeCount; i += 1) {
        const b = i * EDGE_STRIDE;
        const x0 = edges[b];
        const y0 = edges[b + 1];
        const cx0 = edges[b + 2];
        const cy0 = edges[b + 3];
        const cx1 = edges[b + 4];
        const cy1 = edges[b + 5];
        const x1 = edges[b + 6];
        const y1 = edges[b + 7];
        const rev = edges[b + 8];
        const emph = edges[b + 9];
        if (rev <= 0.002) continue;

        ctx.save();
        drawPartialCubic(ctx, x0, y0, cx0, cy0, cx1, cy1, x1, y1, rev);
        if (emph >= 0.75) {
          ctx.strokeStyle = 'rgba(184, 242, 85, 0.22)';
          ctx.lineWidth = 5;
          ctx.stroke();
          drawPartialCubic(ctx, x0, y0, cx0, cy0, cx1, cy1, x1, y1, rev);
          ctx.strokeStyle = `rgba(184, 242, 85, ${(0.55 + emph * 0.4).toFixed(3)})`;
          ctx.lineWidth = 1.9;
          ctx.stroke();
        } else {
          ctx.strokeStyle = `rgba(128, 184, 154, ${(0.22 + emph * 0.35).toFixed(3)})`;
          ctx.lineWidth = 1.25;
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. Painter's Sorted Beveled 3D Architectural Cards
      const nodes = stageObj.engine.nodesView();
      const nodeCount = stageObj.engine.get_node_count();
      for (let i = 0; i < nodeCount; i += 1) {
        const b = i * NODE_STRIDE;
        const id = Math.round(nodes[b]);
        const sx = nodes[b + 1];
        const sy = nodes[b + 2];
        const sc = nodes[b + 4];
        const alpha = nodes[b + 5];
        const hoverT = nodes[b + 6];
        const selectT = nodes[b + 7];
        const rim = nodes[b + 8];
        const meta = nodeMeta[id] || { badge: `#${id}`, title: `Node ${id}`, status: '', isChartreuse: false };

        const cw = 166 * sc;
        const ch = 62 * sc;
        const lift = (hoverT * 3 + selectT * 4) * sc;
        const x = sx - cw * 0.5;
        const y = sy - ch * 0.5 - lift;
        const chamfer = 6.5 * sc;
        const isChartreuse = selectT > 0.35 || meta.isChartreuse;

        ctx.save();
        ctx.globalAlpha = alpha;

        // Soft drop shadow
        drawChamferedRect(ctx, x + 2 * sc, y + 6 * sc, cw, ch, chamfer);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
        ctx.fill();

        // Obsidian-emerald card body
        drawChamferedRect(ctx, x, y, cw, ch, chamfer);
        const cardGrad = ctx.createLinearGradient(x, y, x, y + ch);
        if (isChartreuse) {
          cardGrad.addColorStop(0, '#1A382A');
          cardGrad.addColorStop(1, '#0F1B16');
        } else {
          cardGrad.addColorStop(0, '#14231C');
          cardGrad.addColorStop(1, '#0C1411');
        }
        ctx.fillStyle = cardGrad;
        ctx.fill();

        // Card border
        ctx.strokeStyle = isChartreuse
          ? '#B8F255'
          : hoverT > 0.2
            ? '#6EE7A8'
            : 'rgba(130, 178, 152, 0.34)';
        ctx.lineWidth = (isChartreuse ? 1.7 : 1.05) * sc;
        ctx.stroke();

        // Optical top rim highlight
        ctx.beginPath();
        ctx.moveTo(x + chamfer, y + 1 * sc);
        ctx.lineTo(x + cw - chamfer, y + 1 * sc);
        ctx.strokeStyle = isChartreuse
          ? `rgba(184, 242, 85, ${clamp(rim, 0.4, 1).toFixed(3)})`
          : `rgba(110, 231, 168, ${(0.28 * rim).toFixed(3)})`;
        ctx.lineWidth = 1.4 * sc;
        ctx.stroke();

        // Badge pill + Status
        const padX = 9 * sc;
        const topY = y + 16 * sc;
        ctx.font = `700 ${Math.max(8, 9.5 * sc).toFixed(1)}px "JetBrains Mono", ui-monospace, monospace`;
        ctx.fillStyle = isChartreuse ? '#B8F255' : '#85D4AC';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(trimText(ctx, meta.badge, cw * 0.48), x + padX, topY);

        if (meta.status) {
          ctx.font = `600 ${Math.max(7.5, 8.5 * sc).toFixed(1)}px "Be Vietnam Pro", system-ui, sans-serif`;
          ctx.fillStyle = isChartreuse ? 'rgba(229, 250, 185, 0.92)' : 'rgba(195, 214, 203, 0.72)';
          ctx.textAlign = 'right';
          ctx.fillText(trimText(ctx, meta.status, cw * 0.48), x + cw - padX, topY);
        }

        // Title
        ctx.font = `700 ${Math.max(9, 11.2 * sc).toFixed(1)}px "Be Vietnam Pro", system-ui, sans-serif`;
        ctx.fillStyle = '#F2F6F3';
        ctx.textAlign = 'left';
        ctx.fillText(trimText(ctx, meta.title, cw - padX * 2), x + padX, y + 39 * sc);

        ctx.restore();
      }

      ctx.restore();
    }

    // Pointer / Pan / Click hit-test
    let dragState = null;

    const toLocalCoords = (e) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        w: Math.max(1, rect.width),
        h: Math.max(1, rect.height)
      };
    };

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || currentMode !== '3d') return;
      const pt = toLocalCoords(e);
      dragState = {
        id: e.pointerId,
        startX: pt.x,
        startY: pt.y,
        startPanX: camState.panX,
        startPanY: camState.panY,
        moved: false
      };
      canvas.setPointerCapture?.(e.pointerId);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (currentMode !== '3d') return;
      const pt = toLocalCoords(e);
      const nx = (pt.x / pt.w) * 2 - 1;
      const ny = (pt.y / pt.h) * 2 - 1;
      stageObj.engine.set_pointer(nx, ny, 1);

      if (dragState && dragState.id === e.pointerId) {
        const dx = pt.x - dragState.startX;
        const dy = pt.y - dragState.startY;
        if (Math.hypot(dx, dy) > 4) {
          dragState.moved = true;
          camState.panX = clamp(dragState.startPanX + dx / Math.max(0.4, camState.zoom), -600, 600);
          camState.panY = clamp(dragState.startPanY + dy / Math.max(0.4, camState.zoom), -400, 400);
          stageObj.engine.set_camera_target(camState.yaw, camState.pitch, camState.zoom, camState.panX, camState.panY, 1);
          canvas.style.cursor = 'grabbing';
        }
      } else {
        const hit = stageObj.engine.hit_test(pt.x, pt.y);
        if (hit !== hoveredIdx) {
          hoveredIdx = hit;
          stageObj.engine.hover_node(hit);
        }
        canvas.style.cursor = hit >= 0 ? 'pointer' : 'grab';
      }
      requestFrame();
    });

    canvas.addEventListener('pointerup', (e) => {
      if (!dragState || dragState.id !== e.pointerId) return;
      const wasClick = !dragState.moved;
      const pt = toLocalCoords(e);
      dragState = null;
      canvas.releasePointerCapture?.(e.pointerId);
      canvas.style.cursor = 'grab';

      if (wasClick && currentMode === '3d') {
        const hit = stageObj.engine.hit_test(pt.x, pt.y);
        if (hit >= 0) {
          stageObj.engine.select_node(hit);
          nodeMeta.forEach((m, idx) => { m.isChartreuse = idx === hit; });
          const meta = nodeMeta[hit];
          if (meta && typeof meta.rowIndex === 'number') {
            window.dispatchEvent(new CustomEvent('studio:lineage-select', {
              detail: { rowIndex: meta.rowIndex, index: meta.rowIndex, nodeIndex: hit }
            }));
          }
          stageObj.dirty = true;
          requestFrame();
        }
      }
    });

    const clearHover = () => {
      dragState = null;
      if (hoveredIdx !== -1) {
        hoveredIdx = -1;
        stageObj.engine.hover_node(-1);
      }
      stageObj.engine.set_pointer(0, 0, 0);
      canvas.style.cursor = 'default';
      requestFrame();
    };
    canvas.addEventListener('pointerleave', clearHover);
    canvas.addEventListener('pointercancel', clearHover);

    // HUD buttons
    mode3dBtn?.addEventListener('click', () => applyMode('3d', true));
    modeListBtn?.addEventListener('click', () => applyMode('list', false));
    fitBtn?.addEventListener('click', () => {
      const rect = canvas.getBoundingClientRect();
      fitCameraToViewport(Math.max(1, rect.width || 820), Math.max(1, rect.height || 440), true);
      requestFrame();
    });
    centerBtn?.addEventListener('click', () => {
      camState.panX = 0;
      camState.panY = 0;
      stageObj.engine.set_camera_target(camState.yaw, camState.pitch, camState.zoom, 0, 0, currentMode === '3d' ? 1 : 0);
      requestFrame();
    });
    resetBtn?.addEventListener('click', () => {
      camState.yaw = 0.08;
      camState.pitch = 0.18;
      const rect = canvas.getBoundingClientRect();
      fitCameraToViewport(Math.max(1, rect.width || 820), Math.max(1, rect.height || 440), true);
      stageObj.engine.trigger_reveal();
      requestFrame();
    });

    // Authoritative lineage data listener
    window.addEventListener('studio:lineage-data', (event) => {
      const detail = event.detail || {};
      lineageData = {
        projectName: detail.projectName || 'Sản phẩm S0',
        selectedIndex: Number(detail.selectedIndex) || 0,
        rows: Array.isArray(detail.rows) ? detail.rows : [],
        motivators: Array.isArray(detail.motivators) ? detail.motivators : [],
        hooks: Array.isArray(detail.hooks) ? detail.hooks : [],
        mutations: detail.mutations || { hook: true, setting: true, format: true }
      };
      rebuildGraph(stageObj.engine, currentMode === '3d');
      stageObj.dirty = true;
      requestFrame();
    });

    window.addEventListener('studio:view-changed', (event) => {
      if (event.detail?.view === 'remix' && currentMode === '3d') {
        stageObj.engine.trigger_reveal();
        stageObj.dirty = true;
        requestFrame();
      }
    });

    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(() => {
        stageObj.dirty = true;
        requestFrame();
      }).observe(canvas);
    }

    stageObj.swapWasm = () => swapToWasmIfAvailable(stageObj, setupEngine);
    stageUpdaters.push(stageObj);
    return stageObj;
  }

  // =========================================================================
  // 3. View 5 Miniature 3D Isometric Layer Stacks
  // =========================================================================
  function initExportStage(kind) {
    const canvas = $(`canvas[data-export-stage="${kind}"]`);
    if (!canvas) return null;

    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const layers = kind === 'social'
      ? ['01 Lịch triển khai', '02 SKU & Định mức', '03 Kênh & Waves', '04 Prompt Assets']
      : ['S0 Fidelity Lock', 'Visual Board', 'Prompt Studio', 'JSON Runner'];

    const stageObj = {
      engine: createJsFallbackEngine(),
      dirty: true,
      lastSize: { w: 0, h: 0 },
      tick(dt) {
        const size = syncCanvasResolution(canvas);
        if (!size) {
          this.dirty = false;
          return false;
        }
        if (size.w !== this.lastSize.w || size.h !== this.lastSize.h) {
          this.lastSize = { w: size.w, h: size.h };
          this.engine.resize_viewport(size.w, size.h);
          this.dirty = true;
        }
        const animating = this.engine.step(dt) === 1;
        if (animating || this.dirty) {
          this.dirty = false;
          renderStack(size);
        }
        return animating;
      }
    };

    const setupEngine = (eng) => {
      const rect = canvas.getBoundingClientRect();
      eng.init_scene(kind === 'social' ? 2 : 3, Math.max(1, rect.width || 320), Math.max(1, rect.height || 150));
      eng.spring_snap(0, 0);
    };

    setupEngine(stageObj.engine);
    engineRegistry.add(stageObj.engine);

    function renderStack(size) {
      const { w, h, dpr } = size;
      const hl = stageObj.engine.highlightsView();
      const spread = stageObj.engine.spring_get(0);
      const spec = hl[3] || 0.35;
      const shiftX = hl[6] || 0;
      const shiftY = hl[7] || 0;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const bg = ctx.createRadialGradient(w * 0.5, h * 0.35, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
      bg.addColorStop(0, '#123C2D');
      bg.addColorStop(0.6, '#0D1411');
      bg.addColorStop(1, '#080C0A');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5 + shiftX * 0.25;
      const baseCy = h * 0.68 + shiftY * 0.15;
      const pw = Math.min(w * 0.44, 152);
      const ph = pw * 0.36;
      const gap = (12 + spread * 7) * (h / 150);

      for (let i = 0; i < layers.length; i += 1) {
        const cy = baseCy - i * gap;
        const isTop = i === layers.length - 1;

        ctx.save();
        // Isometric diamond plate
        ctx.beginPath();
        ctx.moveTo(cx, cy - ph);
        ctx.lineTo(cx + pw, cy);
        ctx.lineTo(cx, cy + ph);
        ctx.lineTo(cx - pw, cy);
        ctx.closePath();

        ctx.fillStyle = isTop ? 'rgba(20, 48, 36, 0.94)' : 'rgba(13, 24, 19, 0.88)';
        ctx.fill();

        ctx.strokeStyle = isTop
          ? `rgba(184, 242, 85, ${(0.55 + spec * 0.4).toFixed(3)})`
          : 'rgba(110, 231, 168, 0.28)';
        ctx.lineWidth = isTop ? 1.6 : 1;
        ctx.stroke();

        // Plate edge thickness
        ctx.beginPath();
        ctx.moveTo(cx - pw, cy);
        ctx.lineTo(cx, cy + ph);
        ctx.lineTo(cx + pw, cy);
        ctx.lineTo(cx + pw, cy + 4);
        ctx.lineTo(cx, cy + ph + 4);
        ctx.lineTo(cx - pw, cy + 4);
        ctx.closePath();
        ctx.fillStyle = isTop ? 'rgba(18, 60, 45, 0.95)' : 'rgba(10, 20, 16, 0.9)';
        ctx.fill();

        // Compact plate label on side
        ctx.font = '600 9.5px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillStyle = isTop ? '#B8F255' : 'rgba(195, 214, 203, 0.72)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (isTop) {
          ctx.fillText(layers[i], cx, cy);
        }
        ctx.restore();
      }

      ctx.restore();
    }

    const hoverTarget = canvas.closest('.sv-deliverable-card') || canvas;
    hoverTarget.addEventListener('pointermove', (e) => {
      const rect = hoverTarget.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      stageObj.engine.set_pointer(nx, ny, 1);
      stageObj.engine.spring_set(0, 1, 0);
      requestFrame();
    });
    const onLeave = () => {
      stageObj.engine.set_pointer(0, 0, 0);
      stageObj.engine.spring_set(0, 0, 3);
      requestFrame();
    };
    hoverTarget.addEventListener('pointerleave', onLeave);
    hoverTarget.addEventListener('pointercancel', onLeave);

    window.addEventListener('studio:view-changed', (event) => {
      if (event.detail?.view === 'export') {
        stageObj.dirty = true;
        requestFrame();
      }
    });

    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(() => {
        stageObj.dirty = true;
        requestFrame();
      }).observe(canvas);
    }

    stageObj.swapWasm = () => swapToWasmIfAvailable(stageObj, setupEngine);
    stageUpdaters.push(stageObj);
    return stageObj;
  }

  // =========================================================================
  // 4. Spring-Glided Left Nav Indicator ([data-nav-indicator])
  // =========================================================================
  function initNavIndicator() {
    const indicator = $('[data-nav-indicator]');
    const navList = $('.wc-studio-nav-list');
    if (!indicator || !navList) return null;

    const stageObj = {
      engine: createJsFallbackEngine(),
      dirty: true,
      initialized: false,
      tick(dt) {
        const animating = this.engine.step(dt) === 1;
        if (animating || this.dirty) {
          this.dirty = false;
          const y = this.engine.spring_get(0);
          const h = this.engine.spring_get(1);
          if (h > 0) {
            indicator.style.opacity = '1';
            indicator.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
            indicator.style.height = `${h.toFixed(2)}px`;
          }
        }
        return animating;
      }
    };

    const measureActive = (snap = false) => {
      const mobileHidden = window.innerWidth < 768;
      navList.classList.toggle('has-indicator', !mobileHidden);
      if (mobileHidden) {
        indicator.style.opacity = '0';
        return;
      }
      const activeBtn = $('.wc-studio-nav-list [data-studio-view-btn].is-active') || $('.wc-studio-nav-list [data-studio-view-btn]');
      if (!activeBtn) return;
      const parentRect = (indicator.offsetParent || navList).getBoundingClientRect();
      const btnRect = activeBtn.getBoundingClientRect();
      if (!btnRect.height) return;
      indicator.style.transition = 'none';
      const targetY = btnRect.top - parentRect.top;
      const targetH = btnRect.height;
      if (snap || !stageObj.initialized || reducedMotion) {
        stageObj.engine.spring_snap(0, targetY);
        stageObj.engine.spring_snap(1, targetH);
        stageObj.initialized = true;
      } else {
        stageObj.engine.spring_set(0, targetY, 1); // PRESET_SELECT 220ms
        stageObj.engine.spring_set(1, targetH, 1);
      }
      stageObj.dirty = true;
      requestFrame();
    };

    const setupEngine = (eng) => {
      eng.init_scene(0, 240, 600);
      stageObj.initialized = false;
      measureActive(true);
    };

    setupEngine(stageObj.engine);
    engineRegistry.add(stageObj.engine);

    window.addEventListener('studio:view-changed', () => measureActive(false));
    window.addEventListener('resize', () => measureActive(true));
    $$('[data-studio-view-btn]').forEach((btn) => {
      btn.addEventListener('click', () => queueMicrotask(() => measureActive(false)));
    });

    stageObj.swapWasm = () => swapToWasmIfAvailable(stageObj, setupEngine);
    stageUpdaters.push(stageObj);
    return stageObj;
  }

  // =========================================================================
  // Global Lifecycle: Reduced Motion, Visibility, WASM Hydration
  // =========================================================================
  function handleReducedMotionChange(matches) {
    reducedMotion = Boolean(matches);
    for (const eng of engineRegistry) {
      eng.set_reduced_motion(reducedMotion ? 1 : 0);
    }
    for (const up of stageUpdaters) up.dirty = true;
    requestFrame();
  }

  if (reduceQuery) {
    const listener = (e) => handleReducedMotionChange(e.matches);
    if (typeof reduceQuery.addEventListener === 'function') {
      reduceQuery.addEventListener('change', listener);
    } else if (typeof reduceQuery.addListener === 'function') {
      reduceQuery.addListener(listener);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      parkRaf();
    } else {
      for (const up of stageUpdaters) up.dirty = true;
      requestFrame();
    }
  });

  const stages = [
    initHeroStage(),
    initLineageStage(),
    initExportStage('social'),
    initExportStage('concept'),
    initNavIndicator()
  ].filter(Boolean);

  updateEngineBadges();
  requestFrame();

  async function loadWasmEngine() {
    try {
      const response = await fetch('/rust-motion-engine.wasm');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const buffer = await response.arrayBuffer();
      const instantiated = await WebAssembly.instantiate(buffer, {});
      compiledWasmModule = instantiated.module;
      engineBackend = 'wasm';
      updateEngineBadges();
      for (const st of stages) st.swapWasm?.();
    } catch {
      engineBackend = 'js';
      updateEngineBadges();
    }
  }

  const readyPromise = loadWasmEngine();

  globalThis.AtelierMotionStage = {
    getBackend: () => engineBackend,
    isReducedMotion: () => reducedMotion,
    ready: readyPromise,
    createEngine: spawnEngine,
    createJsFallbackEngine,
    requestFrame
  };
})();
