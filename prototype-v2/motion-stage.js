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

  function getCurrentTheme() {
    return document.documentElement?.dataset?.atTheme === 'dark' ? 'dark' : 'light';
  }

  function getStagePalette(theme) {
    const isDark = theme === 'dark';
    return {
      isDark,
      cycTop: isDark ? '#142B21' : '#12211B',
      cycMid: isDark ? '#0B1712' : '#0D1713',
      cycEdge: isDark ? '#050A08' : '#09110E',
      gridRay: isDark ? 'rgba(61, 220, 151, ' : 'rgba(42, 128, 92, ',
      gridCenter: isDark ? 'rgba(232, 180, 74, ' : 'rgba(184, 242, 85, ',
      horizonTick: isDark ? 'rgba(61, 220, 151, 0.24)' : 'rgba(184, 242, 85, 0.16)',
      champagne: '#E8B44A',
      emerald: '#3DDC97',
      chartreuse: '#B8F255',
      rimBoost: isDark ? 1.24 : 1.0
    };
  }

  function drawRoundedRect(c, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
    c.beginPath();
    c.moveTo(x + rad, y);
    c.lineTo(x + w - rad, y);
    c.quadraticCurveTo(x + w, y, x + w, y + rad);
    c.lineTo(x + w, y + h - rad);
    c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    c.lineTo(x + rad, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - rad);
    c.lineTo(x, y + rad);
    c.quadraticCurveTo(x, y, x + rad, y);
    c.closePath();
  }

  function drawCycloramaFloor(ctx, w, h, shiftX, shiftY, intensity = 1, theme = 'light') {
    const pal = getStagePalette(theme);
    const horizonY = h * 0.48;
    const vanishX = w * 0.5 + shiftX * 0.35;
    const vanishY = h * 0.31 + shiftY * 0.15;

    // Subtle horizon datum + architectural telemetry ticks
    ctx.save();
    const horizonGrad = ctx.createLinearGradient(0, horizonY, w, horizonY);
    horizonGrad.addColorStop(0, 'rgba(61, 220, 151, 0)');
    horizonGrad.addColorStop(0.25, pal.isDark ? 'rgba(61, 220, 151, 0.22)' : 'rgba(130, 184, 154, 0.15)');
    horizonGrad.addColorStop(0.5, pal.isDark ? 'rgba(232, 180, 74, 0.30)' : 'rgba(232, 180, 74, 0.20)');
    horizonGrad.addColorStop(0.75, pal.isDark ? 'rgba(61, 220, 151, 0.22)' : 'rgba(130, 184, 154, 0.15)');
    horizonGrad.addColorStop(1, 'rgba(61, 220, 151, 0)');
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(w, horizonY);
    ctx.strokeStyle = horizonGrad;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Fine telemetry ruler ticks along horizon
    const tickStep = 22;
    const startX = (w * 0.5 + shiftX * 0.25) % tickStep;
    ctx.strokeStyle = pal.horizonTick;
    ctx.lineWidth = 1;
    for (let tx = startX, idx = 0; tx < w - 16; tx += tickStep, idx += 1) {
      if (tx < 16) continue;
      const major = idx % 4 === 0;
      const tickH = major ? 5.5 : 2.8;
      ctx.beginPath();
      ctx.moveTo(tx, horizonY - tickH * 0.5);
      ctx.lineTo(tx, horizonY + tickH * 0.5);
      ctx.stroke();
    }
    ctx.restore();

    // Perspective floor rays & depth rungs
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
        ? `${pal.gridCenter}${(0.15 * intensity * pal.rimBoost).toFixed(3)})`
        : `${pal.gridRay}${(0.20 * intensity).toFixed(3)})`;
      ctx.lineWidth = i === 0 ? 1.25 : 0.95;
      ctx.stroke();
    }

    const rows = 9;
    for (let r = 1; r <= rows; r += 1) {
      const t = Math.pow(r / rows, 2.05);
      const y = horizonY + t * (h - horizonY) + shiftY * 0.25 * t;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.strokeStyle = `${pal.gridRay}${(0.07 + 0.16 * t * intensity).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawStageCornerReticles(ctx, w, h, theme) {
    const pal = getStagePalette(theme);
    const pad = 12;
    const arm = 10;
    ctx.save();
    ctx.strokeStyle = pal.isDark ? 'rgba(61, 220, 151, 0.28)' : 'rgba(232, 180, 74, 0.22)';
    ctx.lineWidth = 1;
    const corners = [
      [pad, pad, 1, 1],
      [w - pad, pad, -1, 1],
      [pad, h - pad, 1, -1],
      [w - pad, h - pad, -1, -1]
    ];
    for (const [cx, cy, dx, dy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * arm, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * arm);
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
      const theme = getCurrentTheme();
      const pal = getStagePalette(theme);
      const hl = stageObj.engine.highlightsView();
      const keyX = hl[0] || w * 0.5;
      const keyY = hl[1] || h * 0.34;
      const rimAngle = Number.isFinite(hl[2]) ? hl[2] : -0.6;
      const spec = hl[3] || 0.35;
      const rotX = hl[4] || 0;
      const rotY = hl[5] || 0;
      const gridShiftX = hl[6] || 0;
      const gridShiftY = hl[7] || 0;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. Luxury Studio Cyclorama Backdrop (#09110E -> #12211B, richer emerald/champagne rim in dark mode)
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.30, w * 0.05, w * 0.5, h * 0.52, Math.max(w, h) * 0.86);
      bg.addColorStop(0, pal.cycTop);
      bg.addColorStop(0.46, pal.cycMid);
      bg.addColorStop(1, pal.cycEdge);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 2. Perspective floor grid + architectural telemetry ticks
      drawCycloramaFloor(ctx, w, h, gridShiftX, gridShiftY, isHero3dEnabled() ? 1 : 0.6, theme);
      drawStageCornerReticles(ctx, w, h, theme);

      // 3. Warm Key-Light Spotlight + Emerald/Champagne Rim Bloom
      const keyGrad = ctx.createRadialGradient(keyX, keyY, 6, keyX, keyY, Math.max(w, h) * 0.58);
      keyGrad.addColorStop(0, `rgba(232, 180, 74, ${(0.14 * spec * pal.rimBoost).toFixed(3)})`);
      keyGrad.addColorStop(0.28, `rgba(184, 242, 85, ${(0.10 * spec * pal.rimBoost).toFixed(3)})`);
      keyGrad.addColorStop(0.56, pal.isDark
        ? `rgba(61, 220, 151, ${(0.16 * spec).toFixed(3)})`
        : `rgba(28, 102, 72, ${(0.16 * spec).toFixed(3)})`);
      keyGrad.addColorStop(1, 'rgba(9, 17, 14, 0)');
      ctx.fillStyle = keyGrad;
      ctx.fillRect(0, 0, w, h);

      if (pal.isDark) {
        const rimGlow = ctx.createRadialGradient(w * 0.5, h * 0.78, w * 0.10, w * 0.5, h * 0.78, Math.max(w, h) * 0.55);
        rimGlow.addColorStop(0, `rgba(61, 220, 151, ${(0.12 * spec + 0.05).toFixed(3)})`);
        rimGlow.addColorStop(0.5, `rgba(232, 180, 74, ${(0.06 * spec + 0.02).toFixed(3)})`);
        rimGlow.addColorStop(1, 'rgba(5, 10, 8, 0)');
        ctx.fillStyle = rimGlow;
        ctx.fillRect(0, 0, w, h);
      }

      // 4. Machined Brushed-Metal Anodized Circular Pedestal Ring beneath S0 frame
      const pedX = w * 0.5 + gridShiftX * 0.25;
      const pedY = h * 0.78 + gridShiftY * 0.15;
      const rx = Math.min(w * 0.35, 222);
      const ry = rx * 0.27;
      const squash = ry / rx;
      const skirtDepth = 7.5;

      // Soft contact shadow ellipse on studio floor
      ctx.save();
      ctx.translate(pedX, pedY + skirtDepth + 2);
      ctx.scale(1, squash);
      const shadow = ctx.createRadialGradient(0, 0, rx * 0.18, 0, 0, rx * 1.18);
      shadow.addColorStop(0, 'rgba(0, 0, 0, 0.86)');
      shadow.addColorStop(0.62, 'rgba(4, 9, 7, 0.56)');
      shadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 1.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Extruded machined cylinder side wall (anodized bevel thickness)
      ctx.save();
      const sideGrad = ctx.createLinearGradient(pedX - rx, pedY, pedX + rx, pedY);
      sideGrad.addColorStop(0, '#070C0A');
      sideGrad.addColorStop(0.22, '#1A2D24');
      sideGrad.addColorStop(0.45, '#2E493D');
      sideGrad.addColorStop(0.58, '#4E5840');
      sideGrad.addColorStop(0.78, '#172921');
      sideGrad.addColorStop(1, '#070C0A');
      ctx.beginPath();
      ctx.ellipse(pedX, pedY, rx, ry, 0, 0, Math.PI, false);
      ctx.ellipse(pedX, pedY + skirtDepth, rx, ry, 0, Math.PI, 0, true);
      ctx.closePath();
      ctx.fillStyle = sideGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      // Top machined brushed-metal ring surface & concentric grooves
      ctx.save();
      ctx.translate(pedX, pedY);
      ctx.scale(1, squash);

      // Anodized deck fill (multi-stop metallic sheen)
      const deckGrad = ctx.createLinearGradient(-rx, -rx * 0.45, rx, rx * 0.45);
      deckGrad.addColorStop(0, '#0E1915');
      deckGrad.addColorStop(0.28, '#1E332A');
      deckGrad.addColorStop(0.48, '#304D40');
      deckGrad.addColorStop(0.62, '#22352C');
      deckGrad.addColorStop(0.84, '#15251E');
      deckGrad.addColorStop(1, '#0B1410');
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fillStyle = deckGrad;
      ctx.fill();

      // Brushed metal concentric lathe grooves
      const latheRings = [0.955, 0.91, 0.865, 0.79, 0.735];
      for (let i = 0; i < latheRings.length; i += 1) {
        const rr = rx * latheRings[i];
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.strokeStyle = i % 2 === 0
          ? 'rgba(255, 255, 255, 0.08)'
          : 'rgba(0, 0, 0, 0.42)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      // Precision radial telemetry degree ticks on anodized bezel
      const tickCount = 48;
      for (let t = 0; t < tickCount; t += 1) {
        const ang = (t / tickCount) * Math.PI * 2;
        const delta = Math.abs(Math.atan2(Math.sin(ang - rimAngle), Math.cos(ang - rimAngle)));
        const nearSpec = Math.max(0, 1 - delta / 1.05);
        const rIn = rx * (t % 4 === 0 ? 0.885 : 0.905);
        const rOut = rx * 0.95;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * rIn, Math.sin(ang) * rIn);
        ctx.lineTo(Math.cos(ang) * rOut, Math.sin(ang) * rOut);
        ctx.strokeStyle = nearSpec > 0.1
          ? `rgba(232, 180, 74, ${(0.20 + nearSpec * 0.55 * spec).toFixed(3)})`
          : 'rgba(130, 184, 154, 0.16)';
        ctx.lineWidth = t % 4 === 0 ? 1.4 : 0.9;
        ctx.stroke();
      }

      // Recessed dark optical velvet inner well
      const wellR = rx * 0.70;
      const wellGrad = ctx.createRadialGradient(0, -wellR * 0.12, wellR * 0.1, 0, 0, wellR);
      wellGrad.addColorStop(0, '#0C1712');
      wellGrad.addColorStop(0.75, '#070C0A');
      wellGrad.addColorStop(1, '#040706');
      ctx.beginPath();
      ctx.arc(0, 0, wellR, 0, Math.PI * 2);
      ctx.fillStyle = wellGrad;
      ctx.fill();

      // Inner chamfer bevel ring
      ctx.beginPath();
      ctx.arc(0, 0, wellR, 0, Math.PI * 2);
      ctx.strokeStyle = pal.isDark ? 'rgba(61, 220, 151, 0.34)' : 'rgba(232, 180, 74, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Outer base anodized rim
      ctx.beginPath();
      ctx.arc(0, 0, rx * 0.985, 0, Math.PI * 2);
      ctx.strokeStyle = pal.isDark ? 'rgba(61, 220, 151, 0.28)' : 'rgba(130, 184, 154, 0.26)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Crisp 45° specular arc reacting to Rust get_stage_highlights_ptr() rimAngle
      const arcR = rx * 0.835;
      const arcHalf = Math.PI * 0.25; // 45-degree half-span (90° optical sweep)
      // Wide champagne/emerald bloom arc
      ctx.beginPath();
      ctx.arc(0, 0, arcR, rimAngle - arcHalf * 1.25, rimAngle + arcHalf * 1.25);
      ctx.strokeStyle = pal.isDark
        ? `rgba(61, 220, 151, ${(0.22 * spec + 0.10).toFixed(3)})`
        : `rgba(232, 180, 74, ${(0.20 * spec + 0.08).toFixed(3)})`;
      ctx.lineWidth = 6.5;
      ctx.stroke();

      // Primary 45° champagne-chartreuse machined specular arc
      ctx.beginPath();
      ctx.arc(0, 0, arcR, rimAngle - arcHalf, rimAngle + arcHalf);
      ctx.strokeStyle = `rgba(232, 180, 74, ${(0.45 * spec + 0.24).toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Hot specular inner filament (champagne -> chartreuse/ivory peak)
      ctx.beginPath();
      ctx.arc(0, 0, arcR, rimAngle - arcHalf * 0.55, rimAngle + arcHalf * 0.55);
      ctx.strokeStyle = `rgba(184, 242, 85, ${(0.58 * spec + 0.28).toFixed(3)})`;
      ctx.lineWidth = 1.7;
      ctx.stroke();

      // Opposite subtle emerald rim bounce
      ctx.beginPath();
      ctx.arc(0, 0, rx * 0.98, rimAngle + Math.PI - 0.55, rimAngle + Math.PI + 0.55);
      ctx.strokeStyle = pal.isDark
        ? `rgba(61, 220, 151, ${(0.40 * spec + 0.14).toFixed(3)})`
        : `rgba(61, 220, 151, ${(0.24 * spec + 0.08).toFixed(3)})`;
      ctx.lineWidth = 1.8;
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
        layerTag: 'ROOT',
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
        const kTag = `K${i + 1}`;
        const idx = addNode(1, x, -52, -42, 2, {
          kind: 'motivator',
          badge: m.id || kTag,
          layerTag: kTag,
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
          layerTag: isSel ? 'ACTIVE' : 'PLAN',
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
          layerTag: 'REMIX',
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
      if (maxW <= 4) return '…';
      if (c.measureText(str).width <= maxW) return str;
      let out = str;
      while (out.length > 1 && c.measureText(`${out}…`).width > maxW) {
        out = out.slice(0, -1);
      }
      return `${out}…`;
    }

    function evalCubicPointAndTangent(x0, y0, cx0, cy0, cx1, cy1, x1, y1, tRaw) {
      const t = clamp(tRaw, 0, 1);
      const mt = 1 - t;
      const x = mt * mt * mt * x0 + 3 * mt * mt * t * cx0 + 3 * mt * t * t * cx1 + t * t * t * x1;
      const y = mt * mt * mt * y0 + 3 * mt * mt * t * cy0 + 3 * mt * t * t * cy1 + t * t * t * y1;
      const dx = 3 * mt * mt * (cx0 - x0) + 6 * mt * t * (cx1 - cx0) + 3 * t * t * (x1 - cx1);
      const dy = 3 * mt * mt * (cy0 - y0) + 6 * mt * t * (cy1 - cy0) + 3 * t * t * (y1 - cy1);
      const angle = Math.hypot(dx, dy) > 1e-4 ? Math.atan2(dy, dx) : Math.PI * 0.5;
      return { x, y, angle };
    }

    function drawPartialCubic(c, x0, y0, cx0, cy0, cx1, cy1, x1, y1, revealT) {
      const steps = Math.max(2, Math.round(24 * clamp(revealT, 0, 1)));
      const maxT = clamp(revealT, 0, 1);
      c.beginPath();
      c.moveTo(x0, y0);
      for (let i = 1; i <= steps; i += 1) {
        const pt = evalCubicPointAndTangent(x0, y0, cx0, cy0, cx1, cy1, x1, y1, (i / steps) * maxT);
        c.lineTo(pt.x, pt.y);
      }
    }

    function drawLayerPill(c, x, y, label, fgColor, bgColor, bdColor, sc) {
      c.save();
      c.font = `700 ${Math.max(7.2, 8.2 * sc).toFixed(1)}px "JetBrains Mono", ui-monospace, monospace`;
      const textW = c.measureText(label).width;
      const padH = 5 * sc;
      const pillW = textW + padH * 2;
      const pillH = 14.5 * sc;
      drawRoundedRect(c, x, y - pillH * 0.5, pillW, pillH, 3.5 * sc);
      c.fillStyle = bgColor;
      c.fill();
      c.strokeStyle = bdColor;
      c.lineWidth = Math.max(0.8, 0.95 * sc);
      c.stroke();

      c.fillStyle = fgColor;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(label, x + padH, y + 0.3 * sc);
      c.restore();
      return pillW;
    }

    function renderLineage(size) {
      const { w, h, dpr } = size;
      const theme = getCurrentTheme();
      const pal = getStagePalette(theme);
      const hl = stageObj.engine.highlightsView();
      const keyX = hl[0] || w * 0.5;
      const keyY = hl[1] || h * 0.3;
      const spec = hl[3] || 0.35;
      const gridShiftX = hl[6] || 0;
      const gridShiftY = hl[7] || 0;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Dual-theme Obsidian Cyclorama background
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.25, 24, w * 0.5, h * 0.5, Math.max(w, h) * 0.88);
      bg.addColorStop(0, pal.cycTop);
      bg.addColorStop(0.5, pal.cycMid);
      bg.addColorStop(1, pal.cycEdge);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      drawCycloramaFloor(ctx, w, h, gridShiftX, gridShiftY, 0.72, theme);
      drawStageCornerReticles(ctx, w, h, theme);

      // Overhead warm-champagne / emerald ambient spot
      const spot = ctx.createRadialGradient(keyX, keyY, 10, keyX, keyY, Math.max(w, h) * 0.56);
      spot.addColorStop(0, `rgba(232, 180, 74, ${(0.08 * spec * pal.rimBoost).toFixed(3)})`);
      spot.addColorStop(0.38, pal.isDark
        ? `rgba(61, 220, 151, ${(0.14 * spec).toFixed(3)})`
        : `rgba(61, 220, 151, ${(0.09 * spec).toFixed(3)})`);
      spot.addColorStop(1, 'rgba(9, 17, 14, 0)');
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, w, h);

      // 1. Dual-Pass Glow 3D Cubic Bezier Ribbons + Directional Flow Chevron Dot (T15)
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

        const isActivePath = emph >= 0.72;
        ctx.save();
        if (isActivePath) {
          // Pass 1: Soft outer emerald/lime atmospheric halo
          drawPartialCubic(ctx, x0, y0, cx0, cy0, cx1, cy1, x1, y1, rev);
          ctx.strokeStyle = pal.isDark
            ? `rgba(61, 220, 151, ${(0.24 * emph + 0.06).toFixed(3)})`
            : `rgba(184, 242, 85, ${(0.20 * emph + 0.05).toFixed(3)})`;
          ctx.lineWidth = 6.2;
          ctx.lineCap = 'round';
          ctx.stroke();

          // Pass 1b: Tight chartreuse bloom
          drawPartialCubic(ctx, x0, y0, cx0, cy0, cx1, cy1, x1, y1, rev);
          ctx.strokeStyle = `rgba(184, 242, 85, ${(0.28 * emph).toFixed(3)})`;
          ctx.lineWidth = 3.2;
          ctx.stroke();

          // Pass 2: Crisp inner specular filament
          drawPartialCubic(ctx, x0, y0, cx0, cy0, cx1, cy1, x1, y1, rev);
          const filGrad = ctx.createLinearGradient(x0, y0, x1, y1);
          filGrad.addColorStop(0, pal.isDark ? '#3DDC97' : '#85E8AC');
          filGrad.addColorStop(0.55, '#B8F255');
          filGrad.addColorStop(1, '#E8B44A');
          ctx.strokeStyle = filGrad;
          ctx.globalAlpha = clamp(0.68 + emph * 0.3, 0, 1);
          ctx.lineWidth = 1.9;
          ctx.stroke();

          // Directional flow chevron dot at active tip (deterministic from reveal_t, zero idle loops)
          const tip = evalCubicPointAndTangent(x0, y0, cx0, cy0, cx1, cy1, x1, y1, rev);
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, 4.6, 0, Math.PI * 2);
          ctx.fillStyle = pal.isDark ? 'rgba(61, 220, 151, 0.32)' : 'rgba(184, 242, 85, 0.28)';
          ctx.fill();

          ctx.save();
          ctx.translate(tip.x, tip.y);
          ctx.rotate(tip.angle);
          ctx.beginPath();
          ctx.moveTo(-3.4, -2.8);
          ctx.lineTo(3.2, 0);
          ctx.lineTo(-3.4, 2.8);
          ctx.strokeStyle = '#E8B44A';
          ctx.lineWidth = 1.5;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(0, 0, 2.0, 0, Math.PI * 2);
          ctx.fillStyle = '#B8F255';
          ctx.fill();
          ctx.restore();
        } else {
          // Subtle secondary connection
          drawPartialCubic(ctx, x0, y0, cx0, cy0, cx1, cy1, x1, y1, rev);
          ctx.strokeStyle = pal.isDark
            ? `rgba(61, 220, 151, ${(0.10 + emph * 0.14).toFixed(3)})`
            : `rgba(110, 184, 148, ${(0.08 + emph * 0.12).toFixed(3)})`;
          ctx.lineWidth = 3.4;
          ctx.stroke();

          drawPartialCubic(ctx, x0, y0, cx0, cy0, cx1, cy1, x1, y1, rev);
          ctx.strokeStyle = `rgba(128, 184, 154, ${(0.24 + emph * 0.36).toFixed(3)})`;
          ctx.lineWidth = 1.25;
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. Painter's Sorted Tactile Chamfered Industrial Plates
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
        const meta = nodeMeta[id] || {
          kind: 'plan',
          badge: `#${id}`,
          layerTag: 'NODE',
          title: `Node ${id}`,
          status: '',
          isChartreuse: false
        };

        const cw = 170 * sc;
        const ch = 66 * sc;
        const lift = (hoverT * 3.5 + selectT * 5) * sc;
        const x = sx - cw * 0.5;
        const y = sy - ch * 0.5 - lift;
        const chamfer = 6.5 * sc;
        const isSelected = selectT > 0.35 || meta.isChartreuse;
        const isRoot = meta.kind === 's0';
        const isMotivator = meta.kind === 'motivator';
        const isBranch = meta.kind === 'branch';

        const accentColor = isSelected
          ? pal.chartreuse
          : isRoot
            ? pal.champagne
            : isMotivator
              ? pal.emerald
              : isBranch
                ? '#6EE7A8'
                : '#52D196';

        ctx.save();
        ctx.globalAlpha = alpha;

        // Multi-tier contact & ambient drop shadow
        drawChamferedRect(ctx, x + 2.5 * sc, y + 7 * sc, cw, ch, chamfer);
        ctx.fillStyle = pal.isDark ? 'rgba(0, 0, 0, 0.62)' : 'rgba(0, 0, 0, 0.46)';
        ctx.fill();

        // Tactile anodized / obsidian-emerald plate body
        drawChamferedRect(ctx, x, y, cw, ch, chamfer);
        const cardGrad = ctx.createLinearGradient(x, y, x + cw * 0.25, y + ch);
        if (isSelected) {
          cardGrad.addColorStop(0, pal.isDark ? '#1E4633' : '#1A3A2B');
          cardGrad.addColorStop(0.55, '#12261D');
          cardGrad.addColorStop(1, '#0B1611');
        } else if (isRoot) {
          cardGrad.addColorStop(0, '#222116');
          cardGrad.addColorStop(0.5, '#141B17');
          cardGrad.addColorStop(1, '#0B120F');
        } else {
          cardGrad.addColorStop(0, pal.isDark ? '#152A21' : '#14231C');
          cardGrad.addColorStop(1, '#0A130F');
        }
        ctx.fillStyle = cardGrad;
        ctx.fill();

        // Outer beveled border
        ctx.strokeStyle = isSelected
          ? pal.chartreuse
          : hoverT > 0.2
            ? pal.emerald
            : isRoot
              ? 'rgba(232, 180, 74, 0.56)'
              : pal.isDark
                ? 'rgba(61, 220, 151, 0.36)'
                : 'rgba(130, 178, 152, 0.34)';
        ctx.lineWidth = (isSelected ? 1.75 : hoverT > 0.2 ? 1.35 : 1.05) * sc;
        ctx.stroke();

        // Inner recessed chamfer hairline
        drawChamferedRect(ctx, x + 1.8 * sc, y + 1.8 * sc, cw - 3.6 * sc, ch - 3.6 * sc, Math.max(2, chamfer - 1.5 * sc));
        ctx.strokeStyle = isSelected ? 'rgba(184, 242, 85, 0.18)' : 'rgba(255, 255, 255, 0.06)';
        ctx.lineWidth = Math.max(0.7, 0.9 * sc);
        ctx.stroke();

        // Top-edge specular gradient sweep
        const specPeak = clamp((keyX - x) / Math.max(1, cw), 0.18, 0.82);
        const topSpec = ctx.createLinearGradient(x + chamfer, y, x + cw - chamfer, y);
        topSpec.addColorStop(0, 'rgba(255, 255, 255, 0)');
        topSpec.addColorStop(Math.max(0.04, specPeak - 0.22), isSelected ? 'rgba(184, 242, 85, 0.25)' : 'rgba(232, 180, 74, 0.14)');
        topSpec.addColorStop(specPeak, isSelected
          ? `rgba(229, 250, 185, ${clamp(rim * 0.9, 0.55, 1).toFixed(3)})`
          : isRoot
            ? `rgba(232, 180, 74, ${clamp(rim * 0.75, 0.35, 0.95).toFixed(3)})`
            : `rgba(61, 220, 151, ${(0.42 * rim * pal.rimBoost).toFixed(3)})`);
        topSpec.addColorStop(Math.min(0.96, specPeak + 0.22), 'rgba(110, 231, 168, 0.12)');
        topSpec.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.beginPath();
        ctx.moveTo(x + chamfer, y + 1.1 * sc);
        ctx.lineTo(x + cw - chamfer, y + 1.1 * sc);
        ctx.strokeStyle = topSpec;
        ctx.lineWidth = 1.6 * sc;
        ctx.stroke();

        // Left status accent bar
        const barX = x + 6 * sc;
        const barY = y + 8 * sc;
        const barW = 3.2 * sc;
        const barH = ch - 16 * sc;
        drawRoundedRect(ctx, barX, barY, barW, barH, 1.6 * sc);
        ctx.fillStyle = accentColor;
        ctx.fill();

        // Layer pill tag + ID badge + Right-aligned Status
        const contentX = x + 13.5 * sc;
        const rightEdge = x + cw - 9 * sc;
        const topY = y + 17.5 * sc;

        const primaryTag = meta.badge || meta.layerTag || `#${id}`;
        const pillBg = isSelected
          ? 'rgba(184, 242, 85, 0.18)'
          : isRoot
            ? 'rgba(232, 180, 74, 0.16)'
            : 'rgba(61, 220, 151, 0.12)';
        const pillBd = isSelected
          ? 'rgba(184, 242, 85, 0.52)'
          : isRoot
            ? 'rgba(232, 180, 74, 0.45)'
            : 'rgba(61, 220, 151, 0.28)';

        let cursorX = contentX;
        const firstPillW = drawLayerPill(ctx, cursorX, topY, primaryTag, accentColor, pillBg, pillBd, sc);
        cursorX += firstPillW + 4 * sc;

        if (meta.layerTag && meta.layerTag !== primaryTag && (rightEdge - cursorX) > 74 * sc) {
          const secW = drawLayerPill(
            ctx,
            cursorX,
            topY,
            meta.layerTag,
            isRoot ? '#F5D58E' : 'rgba(205, 224, 214, 0.88)',
            'rgba(255, 255, 255, 0.05)',
            'rgba(255, 255, 255, 0.14)',
            sc
          );
          cursorX += secW + 4 * sc;
        }

        if (meta.status) {
          const availStatusW = Math.max(24 * sc, rightEdge - cursorX - 4 * sc);
          ctx.font = `600 ${Math.max(7.5, 8.6 * sc).toFixed(1)}px "Be Vietnam Pro", system-ui, sans-serif`;
          ctx.fillStyle = isSelected
            ? 'rgba(229, 250, 185, 0.94)'
            : isRoot
              ? 'rgba(244, 215, 148, 0.88)'
              : 'rgba(195, 214, 203, 0.76)';
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(trimText(ctx, meta.status, availStatusW), rightEdge, topY + 0.3 * sc);
        }

        // Crisp Vietnamese Title with clean truncation
        ctx.font = `700 ${Math.max(9, 11.2 * sc).toFixed(1)}px "Be Vietnam Pro", system-ui, sans-serif`;
        ctx.fillStyle = '#F2F6F3';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(trimText(ctx, meta.title, rightEdge - contentX), contentX, y + 43.5 * sc);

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
      ? [
          { code: '04', label: '04 Prompt Assets', glyph: 'json' },
          { code: '03', label: '03 Kênh & Waves', glyph: 'waves' },
          { code: '02', label: '02 SKU & Định mức', glyph: 'bars' },
          { code: '01', label: '01 Lịch triển khai', glyph: 'calendar' }
        ]
      : [
          { code: '04', label: 'JSON Runner', glyph: 'json' },
          { code: '03', label: 'Prompt Studio', glyph: 'sliders' },
          { code: '02', label: 'Visual Board', glyph: 'board' },
          { code: '01', label: 'S0 Fidelity Lock', glyph: 'reticle' }
        ];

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

    function getIsoChamferPoints(cx, cy, rx, ry, ch = 0.14) {
      const top = [cx, cy - ry];
      const right = [cx + rx, cy];
      const bottom = [cx, cy + ry];
      const left = [cx - rx, cy];
      const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      return [
        lerp(left, top, 1 - ch),
        lerp(top, right, ch),
        lerp(top, right, 1 - ch),
        lerp(right, bottom, ch),
        lerp(right, bottom, 1 - ch),
        lerp(bottom, left, ch),
        lerp(bottom, left, 1 - ch),
        lerp(left, top, ch)
      ];
    }

    function tracePoints(c, pts, dy = 0) {
      c.beginPath();
      c.moveTo(pts[0][0], pts[0][1] + dy);
      for (let i = 1; i < pts.length; i += 1) {
        c.lineTo(pts[i][0], pts[i][1] + dy);
      }
      c.closePath();
    }

    function drawIsoPlateGlyphs(c, cx, cy, rx, ry, glyph, isTop, pal) {
      c.save();
      c.transform(rx * 0.44, ry * 0.44, -rx * 0.44, ry * 0.44, cx, cy);
      const lineStroke = isTop
        ? (pal.isDark ? 'rgba(229, 250, 185, 0.72)' : 'rgba(184, 242, 85, 0.75)')
        : 'rgba(130, 200, 165, 0.48)';
      const softFill = isTop
        ? 'rgba(61, 220, 151, 0.22)'
        : 'rgba(61, 220, 151, 0.14)';
      const accentFill = isTop ? 'rgba(232, 180, 74, 0.65)' : 'rgba(184, 242, 85, 0.42)';

      if (glyph === 'calendar') {
        // 4x3 schedule cells
        for (let r = 0; r < 3; r += 1) {
          for (let col = 0; col < 4; col += 1) {
            const x = -0.68 + col * 0.36;
            const y = -0.52 + r * 0.36;
            c.fillStyle = (r === 0 && col === 1) || (r === 1 && col === 2) || (r === 2 && col === 0)
              ? accentFill
              : softFill;
            c.fillRect(x, y, 0.28, 0.25);
            c.strokeStyle = lineStroke;
            c.lineWidth = 0.03;
            c.strokeRect(x, y, 0.28, 0.25);
          }
        }
      } else if (glyph === 'bars') {
        // Metric bar chart + baseline
        c.strokeStyle = lineStroke;
        c.lineWidth = 0.035;
        c.beginPath();
        c.moveTo(-0.68, 0.52);
        c.lineTo(0.68, 0.52);
        c.stroke();
        const heights = [0.42, 0.86, 0.62, 1.04, 0.55];
        heights.forEach((bh, idx) => {
          const x = -0.60 + idx * 0.27;
          c.fillStyle = idx === 3 ? accentFill : softFill;
          c.fillRect(x, 0.52 - bh, 0.18, bh);
          c.strokeRect(x, 0.52 - bh, 0.18, bh);
        });
      } else if (glyph === 'waves') {
        // Multi-channel wave tracks
        const tracks = [-0.45, -0.08, 0.29];
        tracks.forEach((ty, idx) => {
          c.fillStyle = softFill;
          c.fillRect(-0.68, ty, 1.36, 0.18);
          c.fillStyle = idx === 1 ? accentFill : lineStroke;
          c.fillRect(-0.52 + idx * 0.18, ty + 0.03, 0.58 - idx * 0.08, 0.12);
        });
      } else if (glyph === 'json') {
        // Prompt JSON structured lines
        const widths = [0.78, 1.08, 0.92, 0.64];
        widths.forEach((lw, idx) => {
          const ly = -0.48 + idx * 0.28;
          c.fillStyle = idx === 0 ? accentFill : lineStroke;
          c.fillRect(-0.64, ly, 0.14, 0.10);
          c.fillStyle = softFill;
          c.fillRect(-0.42, ly, lw * 0.72, 0.10);
        });
      } else if (glyph === 'sliders') {
        // Parameter sliders
        [-0.42, 0, 0.42].forEach((sy, idx) => {
          c.strokeStyle = lineStroke;
          c.lineWidth = 0.04;
          c.beginPath();
          c.moveTo(-0.64, sy);
          c.lineTo(0.64, sy);
          c.stroke();
          const kx = [-0.18, 0.28, -0.35][idx];
          c.fillStyle = idx === 1 ? accentFill : lineStroke;
          c.beginPath();
          c.arc(kx, sy, 0.11, 0, Math.PI * 2);
          c.fill();
        });
      } else if (glyph === 'board') {
        // 2x2 storyboard cards
        for (let r = 0; r < 2; r += 1) {
          for (let col = 0; col < 2; col += 1) {
            const bx = -0.62 + col * 0.68;
            const by = -0.54 + r * 0.60;
            c.fillStyle = (r === 0 && col === 1) ? accentFill : softFill;
            c.fillRect(bx, by, 0.56, 0.46);
            c.strokeStyle = lineStroke;
            c.lineWidth = 0.03;
            c.strokeRect(bx, by, 0.56, 0.46);
          }
        }
      } else {
        // S0 Fidelity Lock reticle + product frame
        c.strokeStyle = accentFill;
        c.lineWidth = 0.045;
        c.strokeRect(-0.56, -0.56, 1.12, 1.12);
        c.strokeStyle = lineStroke;
        c.lineWidth = 0.035;
        c.beginPath();
        c.arc(0, 0, 0.32, 0, Math.PI * 2);
        c.stroke();
        c.beginPath();
        c.moveTo(-0.44, 0);
        c.lineTo(0.44, 0);
        c.moveTo(0, -0.44);
        c.lineTo(0, 0.44);
        c.stroke();
      }
      c.restore();
    }

    function renderStack(size) {
      const { w, h, dpr } = size;
      const theme = getCurrentTheme();
      const pal = getStagePalette(theme);
      const hl = stageObj.engine.highlightsView();
      const spread = clamp(stageObj.engine.spring_get(0), 0, 1.4);
      const spec = hl[3] || 0.35;
      const shiftX = hl[6] || 0;
      const shiftY = hl[7] || 0;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Dual-theme Obsidian Cyclorama backdrop
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.34, 8, w * 0.5, h * 0.52, Math.max(w, h) * 0.88);
      bg.addColorStop(0, pal.cycTop);
      bg.addColorStop(0.55, pal.cycMid);
      bg.addColorStop(1, pal.cycEdge);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle floor horizon line
      const floorY = h * 0.72;
      ctx.beginPath();
      ctx.moveTo(w * 0.08, floorY);
      ctx.lineTo(w * 0.92, floorY);
      ctx.strokeStyle = pal.isDark ? 'rgba(61, 220, 151, 0.16)' : 'rgba(130, 184, 154, 0.12)';
      ctx.lineWidth = 1;
      ctx.stroke();

      const cx = w * 0.5 + shiftX * 0.22;
      const baseCy = h * 0.68 + shiftY * 0.12;
      const pw = Math.min(w * 0.40, h * 0.88, 134);
      const ph = pw * 0.31;
      const gap = (10.5 + spread * 7.0) * (h / 150);
      const plateDepth = 4.5;

      // Studio Floor Layer Depth Shadow Projection
      const shadowScale = 1 + spread * 0.14;
      const shadowPts = getIsoChamferPoints(cx, baseCy + 11 + spread * 3.5, pw * shadowScale, ph * shadowScale, 0.14);
      ctx.save();
      tracePoints(ctx, shadowPts, 0);
      const floorShadow = ctx.createRadialGradient(cx, baseCy + 11, pw * 0.1, cx, baseCy + 11, pw * 1.15);
      floorShadow.addColorStop(0, `rgba(0, 0, 0, ${(0.72 - spread * 0.18).toFixed(3)})`);
      floorShadow.addColorStop(0.7, 'rgba(3, 8, 6, 0.34)');
      floorShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = floorShadow;
      ctx.fill();
      ctx.restore();

      // 4 Tactile Chamfered Isometric Translucent Glass / Anodized Plates
      for (let i = 0; i < layers.length; i += 1) {
        const layer = layers[i];
        const cy = baseCy - i * gap;
        const isTop = i === layers.length - 1;
        const pts = getIsoChamferPoints(cx, cy, pw, ph, 0.14);

        ctx.save();

        // Inter-plate soft cast shadow onto plate below
        if (i > 0) {
          ctx.save();
          tracePoints(ctx, pts, gap * 0.45);
          ctx.fillStyle = `rgba(0, 0, 0, ${(0.24 - spread * 0.08).toFixed(3)})`;
          ctx.fill();
          ctx.restore();
        }

        // Extruded 3D side bevel faces (left-front & right-front)
        // Left-front thickness (indices 5..7)
        ctx.beginPath();
        ctx.moveTo(pts[5][0], pts[5][1]);
        ctx.lineTo(pts[6][0], pts[6][1]);
        ctx.lineTo(pts[7][0], pts[7][1]);
        ctx.lineTo(pts[7][0], pts[7][1] + plateDepth);
        ctx.lineTo(pts[6][0], pts[6][1] + plateDepth);
        ctx.lineTo(pts[5][0], pts[5][1] + plateDepth);
        ctx.closePath();
        ctx.fillStyle = isTop ? '#0E241B' : '#091510';
        ctx.fill();

        // Right-front lit chamfer thickness (indices 3..5)
        ctx.beginPath();
        ctx.moveTo(pts[3][0], pts[3][1]);
        ctx.lineTo(pts[4][0], pts[4][1]);
        ctx.lineTo(pts[5][0], pts[5][1]);
        ctx.lineTo(pts[5][0], pts[5][1] + plateDepth);
        ctx.lineTo(pts[4][0], pts[4][1] + plateDepth);
        ctx.lineTo(pts[3][0], pts[3][1] + plateDepth);
        ctx.closePath();
        ctx.fillStyle = isTop
          ? (pal.isDark ? '#25523E' : '#1E4634')
          : '#12271E';
        ctx.fill();

        // Translucent frosted glass / anodized top face
        tracePoints(ctx, pts, 0);
        const plateGrad = ctx.createLinearGradient(cx - pw, cy - ph, cx + pw, cy + ph);
        if (isTop) {
          plateGrad.addColorStop(0, pal.isDark ? 'rgba(34, 78, 58, 0.86)' : 'rgba(26, 62, 46, 0.88)');
          plateGrad.addColorStop(0.5, pal.isDark ? 'rgba(20, 48, 36, 0.82)' : 'rgba(18, 42, 32, 0.84)');
          plateGrad.addColorStop(1, 'rgba(11, 22, 17, 0.88)');
        } else {
          plateGrad.addColorStop(0, `rgba(22, 48, 37, ${(0.56 + i * 0.07).toFixed(2)})`);
          plateGrad.addColorStop(1, `rgba(10, 20, 16, ${(0.66 + i * 0.05).toFixed(2)})`);
        }
        ctx.fillStyle = plateGrad;
        ctx.fill();

        // Etched micro UI wireframe glyphs projected on plate plane
        drawIsoPlateGlyphs(ctx, cx, cy, pw, ph, layer.glyph, isTop, pal);

        // Crisp rim border + top specular highlight
        tracePoints(ctx, pts, 0);
        ctx.strokeStyle = isTop
          ? (pal.isDark
            ? `rgba(184, 242, 85, ${(0.65 + spec * 0.35).toFixed(3)})`
            : `rgba(184, 242, 85, ${(0.52 + spec * 0.38).toFixed(3)})`)
          : pal.isDark
            ? `rgba(61, 220, 151, ${(0.34 + i * 0.08).toFixed(3)})`
            : `rgba(110, 231, 168, ${(0.24 + i * 0.07).toFixed(3)})`;
        ctx.lineWidth = isTop ? 1.55 : 1.0;
        ctx.stroke();

        // Upper-left chamfered champagne specular edge
        ctx.beginPath();
        ctx.moveTo(pts[7][0], pts[7][1]);
        ctx.lineTo(pts[0][0], pts[0][1]);
        ctx.lineTo(pts[1][0], pts[1][1]);
        ctx.lineTo(pts[2][0], pts[2][1]);
        ctx.strokeStyle = isTop
          ? `rgba(232, 180, 74, ${(0.55 + spec * 0.4).toFixed(3)})`
          : 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = isTop ? 1.5 : 0.9;
        ctx.stroke();

        // Compact side index callout when expanded on hover, or crisp top title
        if (isTop) {
          ctx.font = '700 9.5px "JetBrains Mono", ui-monospace, monospace';
          const tw = ctx.measureText(layer.label).width;
          drawRoundedRect(ctx, cx - tw * 0.5 - 7, cy - 8.5, tw + 14, 17, 4.5);
          ctx.fillStyle = 'rgba(7, 13, 10, 0.78)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(232, 180, 74, 0.45)';
          ctx.lineWidth = 0.9;
          ctx.stroke();

          ctx.fillStyle = '#EBF8C6';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(layer.label, cx, cy + 0.3);
        } else if (spread > 0.08) {
          ctx.globalAlpha = clamp((spread - 0.08) * 1.4, 0, 0.9);
          ctx.font = '600 8px "JetBrains Mono", ui-monospace, monospace';
          ctx.fillStyle = pal.isDark ? '#6EE7A8' : '#94DFB8';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(layer.code, cx + pw + 7, cy);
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
      const activeBtn = $('.wc-studio-nav-list [data-studio-view-btn].is-active')
        || $('.wc-studio-nav-list [data-studio-view-btn][aria-current="page"]')
        || $('.wc-studio-nav-list [data-studio-view-btn]');
      if (!activeBtn) return;

      // Measure offsetTop directly relative to .wc-studio-nav-list so hiding/showing
      // .wc-studio-nav-intro or parent transforms never introduce vertical drift.
      let targetY;
      let targetH;
      if (activeBtn.offsetParent === navList) {
        targetY = activeBtn.offsetTop;
        targetH = activeBtn.offsetHeight;
      } else {
        const listRect = navList.getBoundingClientRect();
        const btnRect = activeBtn.getBoundingClientRect();
        targetY = btnRect.top - listRect.top + navList.scrollTop;
        targetH = btnRect.height;
      }
      if (!targetH) return;

      indicator.style.transition = 'none';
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

    stageObj.onThemeChange = () => measureActive(true);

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

    if (typeof ResizeObserver === 'function') {
      const navShell = navList.closest('.wc-studio-nav');
      const ro = new ResizeObserver(() => measureActive(true));
      ro.observe(navList);
      if (navShell && navShell !== navList) ro.observe(navShell);
    }
    if (document.fonts && typeof document.fonts.ready?.then === 'function') {
      document.fonts.ready.then(() => measureActive(true)).catch(() => {});
    }

    stageObj.swapWasm = () => swapToWasmIfAvailable(stageObj, setupEngine);
    stageUpdaters.push(stageObj);
    return stageObj;
  }

  // =========================================================================
  // Global Lifecycle: Theme Parity, Reduced Motion, Visibility, WASM Hydration
  // =========================================================================
  function handleThemeChange() {
    for (const up of stageUpdaters) {
      up.onThemeChange?.();
      up.dirty = true;
    }
    requestFrame();
  }

  window.addEventListener('studio:theme-changed', handleThemeChange);
  let postTransitionSettleTimer = 0;
  window.addEventListener('studio:view-changed', () => {
    if (postTransitionSettleTimer) window.clearTimeout(postTransitionSettleTimer);
    postTransitionSettleTimer = window.setTimeout(() => {
      postTransitionSettleTimer = 0;
      for (const up of stageUpdaters) up.dirty = true;
      requestFrame();
    }, 360);
  });
  if (typeof MutationObserver === 'function' && document.documentElement) {
    new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.attributeName === 'data-at-theme') {
          handleThemeChange();
          break;
        }
      }
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-at-theme'] });
  }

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
