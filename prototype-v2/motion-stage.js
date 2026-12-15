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
      cycTop: isDark ? '#142B21' : '#13221B',
      cycMid: isDark ? '#0B1712' : '#0E1713',
      cycEdge: isDark ? '#050A08' : '#080E0B',
      gridRay: isDark ? 'rgba(61, 220, 151, ' : 'rgba(52, 211, 153, ',
      gridCenter: isDark ? 'rgba(232, 180, 74, ' : 'rgba(184, 241, 81, ',
      horizonTick: isDark ? 'rgba(61, 220, 151, 0.24)' : 'rgba(184, 241, 81, 0.16)',
      reticle: isDark ? 'rgba(61, 220, 151, 0.28)' : 'rgba(233, 185, 73, 0.22)',
      horizonLeft: isDark ? 'rgba(61, 220, 151, 0.22)' : 'rgba(130, 184, 154, 0.15)',
      horizonMid: isDark ? 'rgba(232, 180, 74, 0.30)' : 'rgba(233, 185, 73, 0.20)',
      champagne: '#E9B949',
      emerald: '#34D399',
      chartreuse: '#B8F151',
      rimBoost: isDark ? 1.24 : 1.0
    };
  }

  function getHeroStagePalette(theme) {
    const isDark = theme === 'dark';
    if (!isDark) {
      return {
        isDark: false,
        cycTop: '#F0ECE2',
        cycMid: '#EAE5D8',
        cycEdge: '#D8D1C0',
        gridRay: 'rgba(138, 114, 54, ',
        gridCenter: 'rgba(33, 58, 43, ',
        horizonTick: 'rgba(138, 114, 54, 0.24)',
        reticle: 'rgba(138, 114, 54, 0.28)',
        horizonLeft: 'rgba(138, 114, 54, 0.16)',
        horizonMid: 'rgba(33, 58, 43, 0.22)',
        champagne: '#C89B3C',
        emerald: '#2E6F4E',
        chartreuse: '#B8F151',
        rimBoost: 1.0
      };
    }
    return {
      isDark: true,
      cycTop: '#131E1B',
      cycMid: '#0D1415',
      cycEdge: '#090D11',
      gridRay: 'rgba(61, 220, 151, ',
      gridCenter: 'rgba(184, 241, 81, ',
      horizonTick: 'rgba(61, 220, 151, 0.24)',
      reticle: 'rgba(61, 220, 151, 0.28)',
      horizonLeft: 'rgba(61, 220, 151, 0.22)',
      horizonMid: 'rgba(184, 241, 81, 0.30)',
      champagne: '#E9B949',
      emerald: '#34D399',
      chartreuse: '#B8F151',
      rimBoost: 1.24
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

  function drawCycloramaFloor(ctx, w, h, shiftX, shiftY, intensity = 1, theme = 'light', customPal = null) {
    const pal = customPal || getStagePalette(theme);
    const horizonY = h * 0.48;
    const vanishX = w * 0.5 + shiftX * 0.35;
    const vanishY = h * 0.31 + shiftY * 0.15;

    // Subtle horizon datum + architectural telemetry ticks
    ctx.save();
    const horizonGrad = ctx.createLinearGradient(0, horizonY, w, horizonY);
    horizonGrad.addColorStop(0, 'rgba(61, 220, 151, 0)');
    horizonGrad.addColorStop(0.25, pal.horizonLeft);
    horizonGrad.addColorStop(0.5, pal.horizonMid);
    horizonGrad.addColorStop(0.75, pal.horizonLeft);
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
        : `${pal.gridRay}${(0.16 * intensity).toFixed(3)})`;
      ctx.lineWidth = i === 0 ? 1.2 : 0.9;
      ctx.stroke();
    }

    const rows = 9;
    for (let r = 1; r <= rows; r += 1) {
      const t = Math.pow(r / rows, 2.05);
      const y = horizonY + t * (h - horizonY) + shiftY * 0.25 * t;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.strokeStyle = `${pal.gridRay}${(0.06 + 0.14 * t * intensity).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawStageCornerReticles(ctx, w, h, theme, customPal = null) {
    const pal = customPal || getStagePalette(theme);
    const pad = 12;
    const arm = 10;
    ctx.save();
    ctx.strokeStyle = pal.reticle;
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
      const pal = getHeroStagePalette(theme);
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

      // 1. Studio Cyclorama Backdrop (Botanical Warm Daylight vs AI Studio Obsidian)
      const bgFocusX = pal.isDark ? w * 0.5 : w * 0.36;
      const bgFocusY = pal.isDark ? h * 0.30 : h * 0.24;
      const bg = ctx.createRadialGradient(bgFocusX, bgFocusY, w * 0.05, w * 0.5, h * 0.54, Math.max(w, h) * 0.90);
      bg.addColorStop(0, pal.cycTop);
      bg.addColorStop(0.50, pal.cycMid);
      bg.addColorStop(1, pal.cycEdge);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 2. Studio Lighting Atmosphere (Morning Window Shafts + Botanical Dapple vs Volumetric Emerald Beam)
      if (!pal.isDark) {
        // Subtle botanical dappled shadow accents (upper-left & lower-left studio wall/floor)
        ctx.save();
        const dapples = [
          [w * 0.14 + gridShiftX * 0.15, h * 0.22, w * 0.15, h * 0.08, -0.45, 0.055],
          [w * 0.23 + gridShiftX * 0.18, h * 0.31, w * 0.12, h * 0.06, -0.35, 0.045],
          [w * 0.78 + gridShiftX * 0.12, h * 0.28, w * 0.18, h * 0.09, -0.52, 0.042],
          [w * 0.18 + gridShiftX * 0.22, h * 0.78, w * 0.17, h * 0.06, -0.22, 0.055],
          [w * 0.29 + gridShiftX * 0.20, h * 0.85, w * 0.14, h * 0.05, -0.18, 0.045]
        ];
        for (const [dx, dy, rxD, ryD, rot, alpha] of dapples) {
          ctx.save();
          ctx.translate(dx, dy);
          ctx.rotate(rot);
          ctx.scale(1, ryD / rxD);
          const dg = ctx.createRadialGradient(0, 0, rxD * 0.1, 0, 0, rxD);
          dg.addColorStop(0, `rgba(98, 90, 70, ${alpha})`);
          dg.addColorStop(0.65, `rgba(116, 108, 86, ${(alpha * 0.45).toFixed(4)})`);
          dg.addColorStop(1, 'rgba(116, 108, 86, 0)');
          ctx.fillStyle = dg;
          ctx.beginPath();
          ctx.arc(0, 0, rxD, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();

        // Diagonal warm morning window-light shafts
        ctx.save();
        const shaftShift = gridShiftX * 0.35;
        const shafts = [
          [w * 0.06 + shaftShift, w * 0.24, 0.42],
          [w * 0.33 + shaftShift * 0.85, w * 0.16, 0.30],
          [w * 0.56 + shaftShift * 0.65, w * 0.11, 0.18]
        ];
        for (const [sx0, sw, alpha] of shafts) {
          const sxBot = sx0 + h * 0.58;
          const beamGrad = ctx.createLinearGradient(sx0, 0, sxBot + sw * 0.5, h);
          beamGrad.addColorStop(0, `rgba(255, 250, 238, ${alpha.toFixed(3)})`);
          beamGrad.addColorStop(0.55, `rgba(255, 250, 238, ${(alpha * 0.52).toFixed(3)})`);
          beamGrad.addColorStop(1, 'rgba(255, 250, 238, 0)');
          ctx.beginPath();
          ctx.moveTo(sx0, -10);
          ctx.lineTo(sx0 + sw, -10);
          ctx.lineTo(sxBot + sw * 1.15, h + 10);
          ctx.lineTo(sxBot, h + 10);
          ctx.closePath();
          ctx.fillStyle = beamGrad;
          ctx.fill();
        }
        ctx.restore();
      } else {
        // Volumetric emerald-white key beam from upper-left toward pedestal
        ctx.save();
        const beamShift = gridShiftX * 0.32;
        const beamGrad = ctx.createLinearGradient(w * 0.14 + beamShift, 0, w * 0.62, h * 0.88);
        beamGrad.addColorStop(0, `rgba(222, 246, 236, ${(0.12 + 0.06 * spec).toFixed(3)})`);
        beamGrad.addColorStop(0.45, `rgba(61, 220, 151, ${(0.06 + 0.04 * spec).toFixed(3)})`);
        beamGrad.addColorStop(1, 'rgba(9, 13, 17, 0)');
        ctx.beginPath();
        ctx.moveTo(w * 0.04 + beamShift, -10);
        ctx.lineTo(w * 0.34 + beamShift, -10);
        ctx.lineTo(w * 0.78, h + 10);
        ctx.lineTo(w * 0.28, h + 10);
        ctx.closePath();
        ctx.fillStyle = beamGrad;
        ctx.fill();
        ctx.restore();
      }

      // 3. Perspective floor hairlines + architectural telemetry ticks
      drawCycloramaFloor(ctx, w, h, gridShiftX, gridShiftY, isHero3dEnabled() ? (pal.isDark ? 1 : 0.72) : 0.55, theme, pal);
      drawStageCornerReticles(ctx, w, h, theme, pal);

      // 4. Key-Light Spotlight Bloom
      const keyGrad = ctx.createRadialGradient(keyX, keyY, 6, keyX, keyY, Math.max(w, h) * 0.58);
      if (!pal.isDark) {
        keyGrad.addColorStop(0, `rgba(255, 250, 238, ${(0.34 * spec + 0.14).toFixed(3)})`);
        keyGrad.addColorStop(0.34, `rgba(233, 185, 73, ${(0.10 * spec + 0.03).toFixed(3)})`);
        keyGrad.addColorStop(0.68, `rgba(216, 209, 192, ${(0.12 * spec).toFixed(3)})`);
        keyGrad.addColorStop(1, 'rgba(234, 229, 216, 0)');
      } else {
        keyGrad.addColorStop(0, `rgba(226, 248, 238, ${(0.12 * spec * pal.rimBoost).toFixed(3)})`);
        keyGrad.addColorStop(0.28, `rgba(184, 241, 81, ${(0.09 * spec * pal.rimBoost).toFixed(3)})`);
        keyGrad.addColorStop(0.56, `rgba(61, 220, 151, ${(0.15 * spec).toFixed(3)})`);
        keyGrad.addColorStop(1, 'rgba(9, 13, 17, 0)');
      }
      ctx.fillStyle = keyGrad;
      ctx.fillRect(0, 0, w, h);

      if (pal.isDark) {
        const rimGlow = ctx.createRadialGradient(w * 0.5, h * 0.78, w * 0.10, w * 0.5, h * 0.78, Math.max(w, h) * 0.55);
        rimGlow.addColorStop(0, `rgba(61, 220, 151, ${(0.11 * spec + 0.05).toFixed(3)})`);
        rimGlow.addColorStop(0.5, `rgba(184, 241, 81, ${(0.05 * spec + 0.02).toFixed(3)})`);
        rimGlow.addColorStop(1, 'rgba(9, 13, 17, 0)');
        ctx.fillStyle = rimGlow;
        ctx.fillRect(0, 0, w, h);
      }

      // 5. Circular Studio Pedestal Ring beneath S0 frame (Warm Travertine vs Dark Basalt)
      const pedX = w * 0.5 + gridShiftX * 0.25;
      const pedY = h * 0.78 + gridShiftY * 0.15;
      const rx = Math.min(w * 0.35, 222);
      const ry = rx * 0.27;
      const squash = ry / rx;
      const skirtDepth = 8.0;

      // Soft contact shadow ellipse on studio floor
      ctx.save();
      ctx.translate(pedX + (pal.isDark ? 0 : 10), pedY + skirtDepth + 2.5);
      ctx.scale(1, squash);
      const shadow = ctx.createRadialGradient(0, 0, rx * 0.18, 0, 0, rx * 1.18);
      if (!pal.isDark) {
        shadow.addColorStop(0, 'rgba(72, 62, 44, 0.30)');
        shadow.addColorStop(0.62, 'rgba(104, 92, 68, 0.14)');
        shadow.addColorStop(1, 'rgba(104, 92, 68, 0)');
      } else {
        shadow.addColorStop(0, 'rgba(0, 0, 0, 0.88)');
        shadow.addColorStop(0.62, 'rgba(5, 8, 10, 0.58)');
        shadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 1.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Extruded cylinder side wall (Travertine stone vs Dark Basalt)
      ctx.save();
      const sideGrad = ctx.createLinearGradient(pedX - rx, pedY, pedX + rx, pedY);
      if (!pal.isDark) {
        sideGrad.addColorStop(0, '#B0A68F');
        sideGrad.addColorStop(0.20, '#CEC6B2');
        sideGrad.addColorStop(0.42, '#DED7C6');
        sideGrad.addColorStop(0.56, '#EAE4D5');
        sideGrad.addColorStop(0.78, '#C7BEA9');
        sideGrad.addColorStop(1, '#A69C85');
      } else {
        sideGrad.addColorStop(0, '#070A0D');
        sideGrad.addColorStop(0.22, '#131C1B');
        sideGrad.addColorStop(0.45, '#21302B');
        sideGrad.addColorStop(0.58, '#2C3D34');
        sideGrad.addColorStop(0.78, '#121A19');
        sideGrad.addColorStop(1, '#070A0D');
      }
      ctx.beginPath();
      ctx.ellipse(pedX, pedY, rx, ry, 0, 0, Math.PI, false);
      ctx.ellipse(pedX, pedY + skirtDepth, rx, ry, 0, Math.PI, 0, true);
      ctx.closePath();
      ctx.fillStyle = sideGrad;
      ctx.fill();
      ctx.strokeStyle = pal.isDark ? 'rgba(0, 0, 0, 0.68)' : 'rgba(116, 106, 84, 0.34)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      // Top pedestal ring surface & concentric grooves
      ctx.save();
      ctx.translate(pedX, pedY);
      ctx.scale(1, squash);

      const deckGrad = ctx.createLinearGradient(-rx, -rx * 0.45, rx, rx * 0.45);
      if (!pal.isDark) {
        deckGrad.addColorStop(0, '#EAE4D5');
        deckGrad.addColorStop(0.32, '#DED7C6');
        deckGrad.addColorStop(0.66, '#D3CBB8');
        deckGrad.addColorStop(1, '#C7BEA9');
      } else {
        deckGrad.addColorStop(0, '#0B1012');
        deckGrad.addColorStop(0.28, '#16211F');
        deckGrad.addColorStop(0.48, '#22312C');
        deckGrad.addColorStop(0.62, '#182421');
        deckGrad.addColorStop(0.84, '#101818');
        deckGrad.addColorStop(1, '#090D10');
      }
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fillStyle = deckGrad;
      ctx.fill();

      // Concentric architectural lathe grooves
      const latheRings = [0.955, 0.91, 0.865, 0.79, 0.735];
      for (let i = 0; i < latheRings.length; i += 1) {
        const rr = rx * latheRings[i];
        ctx.beginPath();
        ctx.arc(0, 0, rr, 0, Math.PI * 2);
        ctx.strokeStyle = !pal.isDark
          ? (i % 2 === 0 ? 'rgba(255, 252, 245, 0.48)' : 'rgba(116, 104, 80, 0.16)')
          : (i % 2 === 0 ? 'rgba(255, 255, 255, 0.07)' : 'rgba(0, 0, 0, 0.45)');
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      // Precision radial telemetry degree ticks on pedestal bezel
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
        if (!pal.isDark) {
          ctx.strokeStyle = nearSpec > 0.1
            ? `rgba(176, 138, 52, ${(0.24 + nearSpec * 0.45 * spec).toFixed(3)})`
            : 'rgba(64, 86, 68, 0.16)';
        } else {
          ctx.strokeStyle = nearSpec > 0.1
            ? `rgba(184, 241, 81, ${(0.22 + nearSpec * 0.55 * spec).toFixed(3)})`
            : 'rgba(130, 184, 154, 0.16)';
        }
        ctx.lineWidth = t % 4 === 0 ? 1.4 : 0.9;
        ctx.stroke();
      }

      // Recessed inner stone / obsidian well
      const wellR = rx * 0.70;
      const wellGrad = ctx.createRadialGradient(0, -wellR * 0.12, wellR * 0.1, 0, 0, wellR);
      if (!pal.isDark) {
        wellGrad.addColorStop(0, '#D7D0BE');
        wellGrad.addColorStop(0.75, '#CEC6B3');
        wellGrad.addColorStop(1, '#C7BEA9');
      } else {
        wellGrad.addColorStop(0, '#0E1716');
        wellGrad.addColorStop(0.75, '#090E0F');
        wellGrad.addColorStop(1, '#050809');
      }
      ctx.beginPath();
      ctx.arc(0, 0, wellR, 0, Math.PI * 2);
      ctx.fillStyle = wellGrad;
      ctx.fill();

      // Inner chamfer bevel ring
      ctx.beginPath();
      ctx.arc(0, 0, wellR, 0, Math.PI * 2);
      ctx.strokeStyle = pal.isDark ? 'rgba(61, 220, 151, 0.30)' : 'rgba(148, 124, 62, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Outer base rim
      ctx.beginPath();
      ctx.arc(0, 0, rx * 0.985, 0, Math.PI * 2);
      ctx.strokeStyle = pal.isDark ? 'rgba(61, 220, 151, 0.24)' : 'rgba(255, 250, 238, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Crisp 45° specular arc reacting to Rust get_stage_highlights_ptr() rimAngle
      const arcR = rx * 0.835;
      const arcHalf = Math.PI * 0.25;
      if (!pal.isDark) {
        ctx.beginPath();
        ctx.arc(0, 0, arcR, rimAngle - arcHalf * 1.25, rimAngle + arcHalf * 1.25);
        ctx.strokeStyle = `rgba(202, 162, 74, ${(0.18 * spec + 0.08).toFixed(3)})`;
        ctx.lineWidth = 6.0;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, arcR, rimAngle - arcHalf, rimAngle + arcHalf);
        ctx.strokeStyle = `rgba(255, 250, 238, ${(0.52 * spec + 0.28).toFixed(3)})`;
        ctx.lineWidth = 2.4;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, arcR, rimAngle - arcHalf * 0.55, rimAngle + arcHalf * 0.55);
        ctx.strokeStyle = `rgba(202, 162, 74, ${(0.45 * spec + 0.22).toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, rx * 0.98, rimAngle + Math.PI - 0.55, rimAngle + Math.PI + 0.55);
        ctx.strokeStyle = `rgba(46, 111, 78, ${(0.20 * spec + 0.08).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else {
        // Wide emerald/chartreuse bloom arc
        ctx.beginPath();
        ctx.arc(0, 0, arcR, rimAngle - arcHalf * 1.25, rimAngle + arcHalf * 1.25);
        ctx.strokeStyle = `rgba(61, 220, 151, ${(0.20 * spec + 0.08).toFixed(3)})`;
        ctx.lineWidth = 6.5;
        ctx.stroke();

        // Primary 45° chartreuse #B8F151 specular arc
        ctx.beginPath();
        ctx.arc(0, 0, arcR, rimAngle - arcHalf, rimAngle + arcHalf);
        ctx.strokeStyle = `rgba(184, 241, 81, ${(0.50 * spec + 0.28).toFixed(3)})`;
        ctx.lineWidth = 2.6;
        ctx.stroke();

        // Hot specular inner filament
        ctx.beginPath();
        ctx.arc(0, 0, arcR, rimAngle - arcHalf * 0.55, rimAngle + arcHalf * 0.55);
        ctx.strokeStyle = `rgba(232, 252, 188, ${(0.60 * spec + 0.30).toFixed(3)})`;
        ctx.lineWidth = 1.7;
        ctx.stroke();

        // Opposite subtle emerald rim bounce
        ctx.beginPath();
        ctx.arc(0, 0, rx * 0.98, rimAngle + Math.PI - 0.55, rimAngle + Math.PI + 0.55);
        ctx.strokeStyle = `rgba(61, 220, 151, ${(0.38 * spec + 0.14).toFixed(3)})`;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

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
    let camState = { yaw: 0.06, pitch: 0.14, zoom: 1.0, panX: 0, panY: 0 };
    let lineageData = {
      projectName: 'Sản phẩm S0',
      selectedIndex: 0,
      rows: [],
      motivators: [],
      hooks: [],
      mutations: { hook: true, setting: true, format: true }
    };
    let nodeMeta = [];
    let logicalEdges = [];
    let hoveredIdx = -1;
    let lastS0Rect = null;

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
      const fitZoom = clamp(Math.min(w / 760, h / 370), 0.52, 1.24);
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
      logicalEdges = [];
      lastS0Rect = null;

      const addNode = (layer, x, y, z, flags, meta) => {
        const idx = nodeMeta.length;
        const pushed = eng.push_node(idx, layer, x, y, z, flags);
        if (pushed === 0xffffffff) return -1;
        nodeMeta.push(meta);
        return pushed;
      };

      const addEdge = (fromIdx, toIdx, weight, active, streamKind) => {
        if (fromIdx < 0 || toIdx < 0) return;
        const pushed = eng.push_edge(fromIdx, toIdx, weight, active ? 1 : 0);
        if (pushed !== 0xffffffff) {
          logicalEdges.push({ fromIdx, toIdx, weight, active: Boolean(active), streamKind });
        }
      };

      // Left column (x = -260, z = 20): S0 tall glass anchor node card
      const s0Idx = addNode(0, -260, 0, 20, 1, {
        kind: 's0',
        badge: 'S0',
        baseLabel: 'S0 · Sản phẩm thật',
        title: 'S0 · Sản phẩm thật',
        subTitle: lineageData.projectName && lineageData.projectName !== 'Sản phẩm S0'
          ? lineageData.projectName
          : '',
        isChartreuse: false
      });

      // Center column (x = -20, y = -95, 0, +95, z = 0): K1, K2, K3 motivators
      const rawMots = Array.isArray(lineageData.motivators) ? lineageData.motivators.slice(0, 3) : [];
      const motYs = [-95, 0, 95];
      const motFallbacks = ['K1 · Động cơ chính', 'K2 · Động cơ 2', 'K3 · Động cơ 3'];
      const motIndices = motYs.map((my, i) => {
        const m = rawMots[i];
        const kTag = `K${i + 1}`;
        const mTitle = m ? (m.title || m.driver || '').trim() : '';
        const label = mTitle ? `${kTag} · ${mTitle}` : motFallbacks[i];
        const idx = addNode(1, -20, my, 0, 2, {
          kind: 'motivator',
          badge: m?.id || kTag,
          baseLabel: label,
          title: label,
          subTitle: '',
          isChartreuse: false
        });
        addEdge(s0Idx, idx, i === 2 ? 0.84 : 0.94, true, i === 2 ? 'gold' : 'emerald');
        return idx;
      });

      // Right column (x = +240, y = -95, 0, +95, z = -20): Active Hook A & Remix B / Remix C
      const rawRows = Array.isArray(lineageData.rows) ? lineageData.rows : [];
      const rawHooks = Array.isArray(lineageData.hooks) ? lineageData.hooks : [];
      const mut = lineageData.mutations || { hook: true, setting: true, format: true };
      const selSlot = clamp(Number(lineageData.selectedIndex) || 0, 0, 2);
      const rightYs = [-95, 0, 95];
      const rightLabels = ['Hook A', 'Remix B', 'Remix C'];
      let selectedRightIdx = -1;

      const rightIndices = rightYs.map((ry, i) => {
        const row = rawRows[i] || null;
        const hookInfo = rawHooks[i] || null;
        const isSel = i === selSlot;
        const baseLabel = rightLabels[i];
        const title = isSel ? `${baseLabel} · Đang chọn` : baseLabel;
        const subTitle = row?.title && row.title !== 'Chưa có creative'
          ? row.title
          : (hookInfo?.text || '');
        const idx = addNode(2, 240, ry, -20, isSel ? 4 : 3, {
          kind: i === 0 ? 'plan' : 'branch',
          badge: row?.id || (i === 0 ? 'A1' : i === 1 ? 'B1' : 'C1'),
          baseLabel,
          title,
          subTitle,
          rowIndex: i < rawRows.length ? i : undefined,
          isChartreuse: isSel
        });
        if (isSel) selectedRightIdx = idx;
        return idx;
      });

      // Cross-column glowing cubic Bezier energy streams:
      // Primary active paths (K* -> selected active Hook) in emerald-chartreuse;
      // Cross-variant remix branches (K* -> Remix B / Remix C) in warm champagne-gold.
      const remixActive = mut.hook !== false;
      motIndices.forEach((motIdx) => {
        rightIndices.forEach((rightIdx, ri) => {
          const isPrimary = ri === selSlot;
          addEdge(
            motIdx,
            rightIdx,
            isPrimary ? 0.98 : (remixActive ? 0.68 : 0.28),
            isPrimary || remixActive,
            isPrimary ? 'emerald' : 'gold'
          );
        });
      });

      if (selectedRightIdx >= 0) eng.select_node(selectedRightIdx);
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
      const angle = Math.hypot(dx, dy) > 1e-4 ? Math.atan2(dy, dx) : 0;
      return { x, y, angle };
    }

    function drawPartialCubic(c, x0, y0, cx0, cy0, cx1, cy1, x1, y1, revealT) {
      const maxT = clamp(revealT, 0, 1);
      if (maxT >= 0.999) {
        c.beginPath();
        c.moveTo(x0, y0);
        c.bezierCurveTo(cx0, cy0, cx1, cy1, x1, y1);
        return;
      }
      const steps = Math.max(2, Math.round(26 * maxT));
      c.beginPath();
      c.moveTo(x0, y0);
      for (let i = 1; i <= steps; i += 1) {
        const pt = evalCubicPointAndTangent(x0, y0, cx0, cy0, cx1, cy1, x1, y1, (i / steps) * maxT);
        c.lineTo(pt.x, pt.y);
      }
    }

    function drawIsoFloorGrid(c, w, h, shiftX, shiftY) {
      const horizonY = h * 0.28;
      const cx = w * 0.5 + shiftX * 0.35;
      const cy = h * 0.68 + shiftY * 0.22;

      c.save();
      // Subtle floor horizon glow
      const floorGrad = c.createRadialGradient(cx, cy, w * 0.05, cx, cy, Math.max(w, h) * 0.62);
      floorGrad.addColorStop(0, 'rgba(52, 211, 153, 0.06)');
      floorGrad.addColorStop(0.55, 'rgba(52, 211, 153, 0.025)');
      floorGrad.addColorStop(1, 'rgba(8, 14, 11, 0)');
      c.fillStyle = floorGrad;
      c.fillRect(0, horizonY, w, h - horizonY);

      c.beginPath();
      c.rect(0, horizonY, w, h - horizonY);
      c.clip();

      // Isometric diamond grid lines projected in studio depth
      const cols = 13;
      const rows = 9;
      const spreadX = w * 0.64;
      const topY = horizonY + 18;
      const botY = h + 28;
      const isoPoint = (u, v) => {
        const depth = Math.pow(v, 1.35);
        const xScale = 0.44 + 0.72 * depth;
        const px = cx + (u - v * 0.24) * spreadX * xScale + (v - 0.5) * shiftX * 0.45;
        const py = topY + depth * (botY - topY) + depth * shiftY * 0.25;
        return [px, py];
      };

      for (let i = -cols; i <= cols; i += 1) {
        const u = i / 5.5;
        const [xA, yA] = isoPoint(u, 0);
        const [xB, yB] = isoPoint(u, 1);
        c.beginPath();
        c.moveTo(xA, yA);
        c.lineTo(xB, yB);
        c.strokeStyle = i === 0
          ? 'rgba(184, 241, 81, 0.12)'
          : 'rgba(120, 178, 148, 0.08)';
        c.lineWidth = i === 0 ? 1.15 : 0.9;
        c.stroke();
      }

      for (let r = 0; r <= rows; r += 1) {
        const v = r / rows;
        const [xA, yA] = isoPoint(-2.4, v);
        const [xB, yB] = isoPoint(2.4, v);
        c.beginPath();
        c.moveTo(xA, yA);
        c.lineTo(xB, yB);
        c.strokeStyle = `rgba(120, 178, 148, ${(0.04 + 0.08 * v).toFixed(3)})`;
        c.lineWidth = 0.9;
        c.stroke();
      }
      c.restore();
    }

    function drawS0BottleGlyph(c, cx, cy, sc) {
      c.save();
      c.translate(cx, cy);
      c.scale(sc, sc);

      // Subtle glass reflection backing glow
      const aura = c.createRadialGradient(0, 2, 2, 0, 2, 28);
      aura.addColorStop(0, 'rgba(184, 241, 81, 0.16)');
      aura.addColorStop(0.55, 'rgba(52, 211, 153, 0.08)');
      aura.addColorStop(1, 'rgba(14, 23, 19, 0)');
      c.fillStyle = aura;
      c.beginPath();
      c.arc(0, 2, 28, 0, Math.PI * 2);
      c.fill();

      // Frosted glass bottle body
      drawRoundedRect(c, -13, -6, 26, 33, 6);
      const glassGrad = c.createLinearGradient(-13, -6, 13, 27);
      glassGrad.addColorStop(0, 'rgba(218, 234, 222, 0.90)');
      glassGrad.addColorStop(0.55, 'rgba(176, 200, 184, 0.82)');
      glassGrad.addColorStop(1, 'rgba(136, 162, 146, 0.88)');
      c.fillStyle = glassGrad;
      c.fill();
      c.strokeStyle = 'rgba(255, 255, 255, 0.48)';
      c.lineWidth = 1;
      c.stroke();

      // White minimalist bottle label
      drawRoundedRect(c, -8.5, 3, 17, 17, 2);
      c.fillStyle = 'rgba(246, 245, 240, 0.92)';
      c.fill();
      c.strokeStyle = 'rgba(180, 188, 180, 0.45)';
      c.lineWidth = 0.7;
      c.stroke();

      // Metallic silver collar + spray nozzle
      drawRoundedRect(c, -6.5, -14, 13, 8.5, 1.8);
      const collarGrad = c.createLinearGradient(-6.5, -14, 6.5, -14);
      collarGrad.addColorStop(0, '#9DA7A2');
      collarGrad.addColorStop(0.45, '#E4EAE6');
      collarGrad.addColorStop(1, '#848E89');
      c.fillStyle = collarGrad;
      c.fill();

      drawRoundedRect(c, -4.2, -23, 8.4, 9, 1.5);
      c.fillStyle = collarGrad;
      c.fill();
      c.fillStyle = '#2B3631';
      c.fillRect(1.5, -20.5, 2.2, 2.2);

      c.restore();
    }

    function renderLineage(size) {
      const { w, h, dpr } = size;
      const hl = stageObj.engine.highlightsView();
      const keyX = hl[0] || w * 0.5;
      const keyY = hl[1] || h * 0.3;
      const spec = hl[3] || 0.35;
      const gridShiftX = hl[6] || 0;
      const gridShiftY = hl[7] || 0;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Jewel-like dark architectural viewport (#0E1713) in BOTH Light & Dark modes
      const bg = ctx.createRadialGradient(w * 0.32, h * 0.46, 24, w * 0.5, h * 0.5, Math.max(w, h) * 0.88);
      bg.addColorStop(0, '#13221B');
      bg.addColorStop(0.52, '#0E1713');
      bg.addColorStop(1, '#080E0B');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      drawIsoFloorGrid(ctx, w, h, gridShiftX, gridShiftY);
      drawStageCornerReticles(ctx, w, h, 'dark');

      // Overhead emerald/champagne ambient studio wash
      const spot = ctx.createRadialGradient(keyX, keyY, 10, keyX, keyY, Math.max(w, h) * 0.56);
      spot.addColorStop(0, `rgba(184, 241, 81, ${(0.06 * spec + 0.02).toFixed(3)})`);
      spot.addColorStop(0.42, `rgba(52, 211, 153, ${(0.09 * spec + 0.03).toFixed(3)})`);
      spot.addColorStop(1, 'rgba(14, 23, 19, 0)');
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, w, h);

      // Build screen lookup from WASM/JS projected nodes
      const nodes = stageObj.engine.nodesView();
      const nodeCount = stageObj.engine.get_node_count();
      const screenById = new Array(nodeMeta.length);
      for (let i = 0; i < nodeCount; i += 1) {
        const b = i * NODE_STRIDE;
        const id = Math.round(nodes[b]);
        screenById[id] = {
          sx: nodes[b + 1],
          sy: nodes[b + 2],
          sc: nodes[b + 4],
          alpha: nodes[b + 5],
          hoverT: nodes[b + 6],
          selectT: nodes[b + 7],
          rim: nodes[b + 8]
        };
      }

      // Ambient port bloom behind S0 right exit port
      const s0Screen = screenById[0];
      if (s0Screen) {
        const portX = s0Screen.sx + 76 * s0Screen.sc;
        const portY = s0Screen.sy;
        const s0Aura = ctx.createRadialGradient(portX, portY, 2, portX, portY, 54 * s0Screen.sc);
        s0Aura.addColorStop(0, 'rgba(184, 241, 81, 0.34)');
        s0Aura.addColorStop(0.42, 'rgba(52, 211, 153, 0.14)');
        s0Aura.addColorStop(1, 'rgba(14, 23, 19, 0)');
        ctx.fillStyle = s0Aura;
        ctx.beginPath();
        ctx.arc(portX, portY, 54 * s0Screen.sc, 0, Math.PI * 2);
        ctx.fill();
      }

      // 1. Dual-Color Glowing Left-to-Right Cubic Bezier Energy Streams
      const edges = stageObj.engine.edgesView();
      const edgeCount = stageObj.engine.get_edge_count();
      const revealT = edgeCount > 0 ? clamp(edges[8], 0, 1) : 1;

      for (let i = 0; i < logicalEdges.length; i += 1) {
        const le = logicalEdges[i];
        const fromPos = screenById[le.fromIdx];
        const toPos = screenById[le.toIdx];
        if (!fromPos || !toPos || revealT <= 0.002) continue;

        const fromMeta = nodeMeta[le.fromIdx];
        const toMeta = nodeMeta[le.toIdx];
        const fromHalfW = (fromMeta?.kind === 's0' ? 76 : 84) * fromPos.sc;
        const toHalfW = (toMeta?.kind === 's0' ? 76 : 84) * toPos.sc;

        const x0 = fromPos.sx + fromHalfW;
        const y0 = fromPos.sy - (fromPos.hoverT * 2.5 + fromPos.selectT * 3.5) * fromPos.sc;
        const x1 = toPos.sx - toHalfW;
        const y1 = toPos.sy - (toPos.hoverT * 2.5 + toPos.selectT * 3.5) * toPos.sc;
        const dx = Math.max(38, Math.abs(x1 - x0) * 0.46);
        const cx0 = x0 + dx;
        const cy0 = y0;
        const cx1 = x1 - dx;
        const cy1 = y1;

        const endpointBoost = Math.max(
          Math.max(fromPos.selectT, toPos.selectT),
          Math.max(fromPos.hoverT, toPos.hoverT) * 0.72
        );
        const emph = clamp(Math.max(le.weight, endpointBoost), 0.18, 1);
        const isEmeraldStream = le.streamKind === 'emerald' || toPos.selectT > 0.45;

        ctx.save();
        if (isEmeraldStream) {
          // Pass 1: Soft outer emerald-chartreuse atmospheric halo
          drawPartialCubic(ctx, x0, y0, cx0, cy0, cx1, cy1, x1, y1, revealT);
          ctx.strokeStyle = `rgba(52, 211, 153, ${(0.22 * emph + 0.06).toFixed(3)})`;
          ctx.lineWidth = 6.4;
          ctx.lineCap = 'round';
          ctx.stroke();

          // Pass 2: Tight chartreuse bloom
          drawPartialCubic(ctx, x0, y0, cx0, cy0, cx1, cy1, x1, y1, revealT);
          ctx.strokeStyle = `rgba(184, 241, 81, ${(0.34 * emph).toFixed(3)})`;
          ctx.lineWidth = 3.2;
          ctx.stroke();

          // Pass 3: Crisp emerald-chartreuse specular filament
          drawPartialCubic(ctx, x0, y0, cx0, cy0, cx1, cy1, x1, y1, revealT);
          const emGrad = ctx.createLinearGradient(x0, y0, x1, y1);
          emGrad.addColorStop(0, '#34D399');
          emGrad.addColorStop(0.55, '#B8F151');
          emGrad.addColorStop(1, '#DCFC9B');
          ctx.strokeStyle = emGrad;
          ctx.globalAlpha = clamp(0.70 + emph * 0.30, 0, 1);
          ctx.lineWidth = 1.85;
          ctx.stroke();
        } else {
          // Cross-variant remix branch in warm champagne-gold (#E9B949)
          drawPartialCubic(ctx, x0, y0, cx0, cy0, cx1, cy1, x1, y1, revealT);
          ctx.strokeStyle = `rgba(233, 185, 73, ${(0.18 * emph + 0.04).toFixed(3)})`;
          ctx.lineWidth = 5.2;
          ctx.lineCap = 'round';
          ctx.stroke();

          drawPartialCubic(ctx, x0, y0, cx0, cy0, cx1, cy1, x1, y1, revealT);
          ctx.strokeStyle = `rgba(233, 185, 73, ${(0.28 * emph).toFixed(3)})`;
          ctx.lineWidth = 2.6;
          ctx.stroke();

          drawPartialCubic(ctx, x0, y0, cx0, cy0, cx1, cy1, x1, y1, revealT);
          const goldGrad = ctx.createLinearGradient(x0, y0, x1, y1);
          goldGrad.addColorStop(0, '#D9A438');
          goldGrad.addColorStop(0.5, '#E9B949');
          goldGrad.addColorStop(1, '#F6D983');
          ctx.strokeStyle = goldGrad;
          ctx.globalAlpha = clamp(0.52 + emph * 0.42, 0, 1);
          ctx.lineWidth = 1.45;
          ctx.stroke();
        }

        // Luminous port terminal node dot when stream reaches target
        if (revealT > 0.1) {
          const tip = evalCubicPointAndTangent(x0, y0, cx0, cy0, cx1, cy1, x1, y1, revealT);
          ctx.globalAlpha = 0.92;
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, isEmeraldStream ? 2.6 : 2.1, 0, Math.PI * 2);
          ctx.fillStyle = isEmeraldStream ? '#B8F151' : '#E9B949';
          ctx.fill();
        }
        ctx.restore();
      }

      // 2. Painter's Sorted Translucent Obsidian Glass Cards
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
          baseLabel: `Node ${id}`,
          title: `Node ${id}`,
          subTitle: '',
          isChartreuse: false
        };

        const isRoot = meta.kind === 's0';
        const isSelected = selectT > 0.35 || meta.isChartreuse;
        const cw = (isRoot ? 152 : 168) * sc;
        const ch = (isRoot ? 124 : 46) * sc;
        const lift = (hoverT * 3 + selectT * 4) * sc;
        const x = sx - cw * 0.5;
        const y = sy - ch * 0.5 - lift;
        const radius = (isRoot ? 10 : 8) * sc;

        if (isRoot) {
          lastS0Rect = { nodeIdx: id, x, y, w: cw, h: ch };
        }

        ctx.save();
        ctx.globalAlpha = alpha;

        // Luminous #B8F151 chartreuse outer halo for active selected Hook card
        if (isSelected) {
          drawRoundedRect(ctx, x - 4 * sc, y - 4 * sc, cw + 8 * sc, ch + 8 * sc, radius + 4 * sc);
          ctx.strokeStyle = `rgba(184, 241, 81, ${(0.20 + selectT * 0.14).toFixed(3)})`;
          ctx.lineWidth = 7.5 * sc;
          ctx.stroke();

          drawRoundedRect(ctx, x - 1.5 * sc, y - 1.5 * sc, cw + 3 * sc, ch + 3 * sc, radius + 1.5 * sc);
          ctx.strokeStyle = `rgba(184, 241, 81, ${(0.36 + selectT * 0.16).toFixed(3)})`;
          ctx.lineWidth = 3.2 * sc;
          ctx.stroke();
        }

        // Soft floating elevation drop shadow
        drawRoundedRect(ctx, x + 2 * sc, y + 7 * sc, cw, ch, radius);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
        ctx.fill();

        // Translucent obsidian frosted glass body
        drawRoundedRect(ctx, x, y, cw, ch, radius);
        const cardGrad = ctx.createLinearGradient(x, y, x + cw * 0.35, y + ch);
        if (isSelected) {
          cardGrad.addColorStop(0, 'rgba(30, 56, 38, 0.92)');
          cardGrad.addColorStop(0.6, 'rgba(18, 34, 24, 0.94)');
          cardGrad.addColorStop(1, 'rgba(12, 22, 16, 0.96)');
        } else if (isRoot) {
          cardGrad.addColorStop(0, 'rgba(28, 40, 34, 0.88)');
          cardGrad.addColorStop(0.55, 'rgba(18, 28, 24, 0.92)');
          cardGrad.addColorStop(1, 'rgba(12, 19, 16, 0.95)');
        } else {
          cardGrad.addColorStop(0, 'rgba(26, 36, 32, 0.88)');
          cardGrad.addColorStop(1, 'rgba(15, 22, 19, 0.92)');
        }
        ctx.fillStyle = cardGrad;
        ctx.fill();

        // Crisp frosted glass border (luminous #B8F151 for active card)
        ctx.strokeStyle = isSelected
          ? '#B8F151'
          : hoverT > 0.2
            ? '#34D399'
            : isRoot
              ? 'rgba(178, 212, 192, 0.34)'
              : 'rgba(162, 190, 174, 0.28)';
        ctx.lineWidth = (isSelected ? 1.85 : hoverT > 0.2 ? 1.4 : 1.05) * sc;
        ctx.stroke();

        // Top-edge glass specular sheen
        const specPeak = clamp((keyX - x) / Math.max(1, cw), 0.18, 0.82);
        const topSpec = ctx.createLinearGradient(x + radius, y, x + cw - radius, y);
        topSpec.addColorStop(0, 'rgba(255, 255, 255, 0)');
        topSpec.addColorStop(specPeak, isSelected
          ? `rgba(232, 252, 188, ${clamp(rim * 0.95, 0.55, 1).toFixed(3)})`
          : `rgba(220, 240, 228, ${(0.34 * rim).toFixed(3)})`);
        topSpec.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.beginPath();
        ctx.moveTo(x + radius, y + 1.0 * sc);
        ctx.lineTo(x + cw - radius, y + 1.0 * sc);
        ctx.strokeStyle = topSpec;
        ctx.lineWidth = 1.25 * sc;
        ctx.stroke();

        if (isRoot) {
          // Product bottle glyph inside upper S0 glass frame + "S0 · Sản phẩm thật" label
          drawS0BottleGlyph(ctx, sx, y + 48 * sc, sc * 1.15);

          ctx.font = `650 ${Math.max(9, 11.2 * sc).toFixed(1)}px "Be Vietnam Pro", system-ui, sans-serif`;
          ctx.fillStyle = '#EEF3EF';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(trimText(ctx, meta.title, cw - 18 * sc), sx, y + ch - 21 * sc);
        } else {
          // Centered sleek architectural label for K1..K3 & Hook A / Remix B / Remix C
          const hasSub = Boolean(meta.subTitle) && hoverT > 0.35;
          ctx.font = `${isSelected ? 700 : 600} ${Math.max(8.8, 11.0 * sc).toFixed(1)}px "Be Vietnam Pro", system-ui, sans-serif`;
          ctx.fillStyle = isSelected ? '#F5FBE8' : '#E2EAE5';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            trimText(ctx, meta.title, cw - 20 * sc),
            sx,
            hasSub ? sy - lift - 6.5 * sc : sy - lift + 0.5 * sc
          );

          if (hasSub) {
            ctx.font = `500 ${Math.max(7.2, 8.2 * sc).toFixed(1)}px "Be Vietnam Pro", system-ui, sans-serif`;
            ctx.fillStyle = isSelected ? 'rgba(184, 241, 81, 0.92)' : 'rgba(182, 206, 192, 0.80)';
            ctx.fillText(trimText(ctx, meta.subTitle, cw - 20 * sc), sx, sy - lift + 10 * sc);
          }
        }

        ctx.restore();
      }

      ctx.restore();
    }

    function hitTestLineage(px, py) {
      const hit = stageObj.engine.hit_test(px, py);
      if (hit >= 0) return hit;
      if (
        lastS0Rect
        && px >= lastS0Rect.x
        && px <= lastS0Rect.x + lastS0Rect.w
        && py >= lastS0Rect.y
        && py <= lastS0Rect.y + lastS0Rect.h
      ) {
        return lastS0Rect.nodeIdx;
      }
      return -1;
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
        const hit = hitTestLineage(pt.x, pt.y);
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
        const hit = hitTestLineage(pt.x, pt.y);
        if (hit >= 0) {
          stageObj.engine.select_node(hit);
          nodeMeta.forEach((m, idx) => {
            const active = idx === hit;
            m.isChartreuse = active;
            if (m.kind === 'plan' || m.kind === 'branch') {
              m.title = active ? `${m.baseLabel} · Đang chọn` : m.baseLabel;
            }
          });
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
      camState.yaw = 0.06;
      camState.pitch = 0.14;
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

    let syncRaf = 0;
    const scheduleSnapSync = () => {
      if (syncRaf) window.cancelAnimationFrame(syncRaf);
      syncRaf = window.requestAnimationFrame(() => {
        syncRaf = 0;
        measureActive(true);
      });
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

      // Measure relative to .wc-studio-nav-list padding box with subpixel precision so
      // fixed top:0 .wc-studio-nav, theme switches, and window resizes never drift.
      const listRect = navList.getBoundingClientRect();
      const btnRect = activeBtn.getBoundingClientRect();
      const isUnscaled = listRect.height > 0 && Math.abs(listRect.height - navList.offsetHeight) < 2;
      let targetY;
      let targetH;
      if (isUnscaled && btnRect.height > 0) {
        targetY = btnRect.top - listRect.top - navList.clientTop + navList.scrollTop;
        targetH = btnRect.height;
      } else if (activeBtn.offsetParent === navList) {
        targetY = activeBtn.offsetTop;
        targetH = activeBtn.offsetHeight;
      } else {
        targetY = btnRect.top - listRect.top - navList.clientTop + navList.scrollTop;
        targetH = btnRect.height;
      }
      if (!Number.isFinite(targetY) || !Number.isFinite(targetH) || targetH <= 0) return;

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

    stageObj.onThemeChange = () => {
      measureActive(true);
      scheduleSnapSync();
    };

    const setupEngine = (eng) => {
      eng.init_scene(0, 240, 600);
      stageObj.initialized = false;
      measureActive(true);
    };

    setupEngine(stageObj.engine);
    engineRegistry.add(stageObj.engine);

    const navShell = navList.closest('.wc-studio-nav');
    window.addEventListener('studio:view-changed', () => measureActive(false));
    window.addEventListener('resize', () => {
      measureActive(true);
      scheduleSnapSync();
    });
    navShell?.addEventListener('scroll', () => measureActive(true), { passive: true });
    $$('[data-studio-view-btn]').forEach((btn) => {
      btn.addEventListener('click', () => queueMicrotask(() => measureActive(false)));
    });

    if (typeof MutationObserver === 'function') {
      new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.target !== navList) {
            measureActive(false);
            break;
          }
        }
      }).observe(navList, {
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'aria-current']
      });
    }

    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => {
        measureActive(true);
        scheduleSnapSync();
      });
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
