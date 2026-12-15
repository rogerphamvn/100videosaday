use std::cell::UnsafeCell;

pub const MAX_NODES: usize = 64;
pub const MAX_EDGES: usize = 96;
pub const MAX_SPRINGS: usize = 64;

pub const NODE_STRIDE: usize = 12;
pub const EDGE_STRIDE: usize = 10;
pub const HIGHLIGHTS_LEN: usize = 8;

const CAM_DIST: f32 = 920.0;
const MIN_VIEW_Z: f32 = 120.0;
const MAX_DT: f32 = 0.05;
const MAX_SUBSTEP: f32 = 1.0 / 120.0;
const REVEAL_DURATION_SEC: f32 = 0.40;
const NODE_HALF_W: f32 = 86.0;
const NODE_HALF_H: f32 = 34.0;

#[inline]
fn finite_or(v: f32, fallback: f32) -> f32 {
    if v.is_finite() {
        v
    } else {
        fallback
    }
}

#[derive(Clone, Copy, Debug)]
struct SpringSlot {
    value: f32,
    velocity: f32,
    target: f32,
    omega: f32,
    zeta: f32,
    settled: bool,
}

impl SpringSlot {
    const fn new(initial: f32, omega: f32, zeta: f32) -> Self {
        Self {
            value: initial,
            velocity: 0.0,
            target: initial,
            omega,
            zeta,
            settled: true,
        }
    }

    fn preset_params(preset: u32) -> (f32, f32) {
        match preset {
            0 => (38.0, 0.98), // hover ~120ms
            1 => (21.0, 0.96), // select ~220ms
            2 => (12.5, 0.98), // expand ~400ms
            3 => (29.0, 1.00), // exit ~160ms
            _ => (21.0, 0.96),
        }
    }

    fn set_target(&mut self, target: f32, preset: u32, reduced_motion: bool) {
        let t = finite_or(target, self.target);
        let (omega, zeta) = Self::preset_params(preset);
        self.omega = omega;
        self.zeta = zeta;
        self.target = t;
        if reduced_motion {
            self.value = t;
            self.velocity = 0.0;
            self.settled = true;
        } else if (self.value - t).abs() < 1e-4 && self.velocity.abs() < 1e-3 {
            self.value = t;
            self.velocity = 0.0;
            self.settled = true;
        } else {
            self.settled = false;
        }
    }

    fn snap(&mut self, value: f32) {
        let v = finite_or(value, self.value);
        self.value = v;
        self.target = v;
        self.velocity = 0.0;
        self.settled = true;
    }

    fn snap_to_target(&mut self) {
        self.value = self.target;
        self.velocity = 0.0;
        self.settled = true;
    }

    fn step_rk4(&mut self, dt: f32) {
        if self.settled {
            return;
        }
        let w2 = self.omega * self.omega;
        let c = 2.0 * self.zeta * self.omega;
        let tgt = self.target;

        let accel = |pos: f32, vel: f32| -> f32 { -c * vel - w2 * (pos - tgt) };

        let x0 = self.value;
        let v0 = self.velocity;
        let a0 = accel(x0, v0);

        let x1 = x0 + 0.5 * dt * v0;
        let v1 = v0 + 0.5 * dt * a0;
        let a1 = accel(x1, v1);

        let x2 = x0 + 0.5 * dt * v1;
        let v2 = v0 + 0.5 * dt * a1;
        let a2 = accel(x2, v2);

        let x3 = x0 + dt * v2;
        let v3 = v0 + dt * a2;
        let a3 = accel(x3, v3);

        self.value = x0 + (dt / 6.0) * (v0 + 2.0 * v1 + 2.0 * v2 + v3);
        self.velocity = v0 + (dt / 6.0) * (a0 + 2.0 * a1 + 2.0 * a2 + a3);

        if !self.value.is_finite() || !self.velocity.is_finite() {
            self.snap_to_target();
            return;
        }

        if (self.value - self.target).abs() < 1e-4 && self.velocity.abs() < 1e-3 {
            self.value = self.target;
            self.velocity = 0.0;
            self.settled = true;
        }
    }
}

#[derive(Clone, Copy)]
struct NodeInput {
    id: u32,
    layer: u32,
    x: f32,
    y: f32,
    z: f32,
    flags: u32,
    hover: SpringSlot,
    select: SpringSlot,
}

impl NodeInput {
    const fn empty() -> Self {
        Self {
            id: 0,
            layer: 0,
            x: 0.0,
            y: 0.0,
            z: 0.0,
            flags: 0,
            hover: SpringSlot::new(0.0, 38.0, 0.98),
            select: SpringSlot::new(0.0, 21.0, 0.96),
        }
    }
}

#[derive(Clone, Copy)]
struct EdgeInput {
    from_idx: u32,
    to_idx: u32,
    weight: f32,
    active: u32,
}

impl EdgeInput {
    const fn empty() -> Self {
        Self {
            from_idx: 0,
            to_idx: 0,
            weight: 1.0,
            active: 0,
        }
    }
}

#[derive(Clone, Copy)]
struct ProjectedNode {
    orig_idx: usize,
    id: f32,
    screen_x: f32,
    screen_y: f32,
    depth_z: f32,
    scale: f32,
    alpha: f32,
    hover_t: f32,
    select_t: f32,
    rim_intensity: f32,
    tilt_x: f32,
    tilt_y: f32,
    flags: f32,
}

impl ProjectedNode {
    const fn empty() -> Self {
        Self {
            orig_idx: 0,
            id: 0.0,
            screen_x: 0.0,
            screen_y: 0.0,
            depth_z: CAM_DIST,
            scale: 1.0,
            alpha: 1.0,
            hover_t: 0.0,
            select_t: 0.0,
            rim_intensity: 0.25,
            tilt_x: 0.0,
            tilt_y: 0.0,
            flags: 0.0,
        }
    }
}

pub struct Engine {
    scene_kind: u32,
    viewport_w: f32,
    viewport_h: f32,
    reduced_motion: bool,

    nodes: [NodeInput; MAX_NODES],
    node_count: usize,
    edges: [EdgeInput; MAX_EDGES],
    edge_count: usize,

    selected_node: i32,
    hovered_node: i32,

    // Internal camera & pointer springs (never collide with user slots)
    cam_yaw: SpringSlot,
    cam_pitch: SpringSlot,
    cam_zoom: SpringSlot,
    cam_pan_x: SpringSlot,
    cam_pan_y: SpringSlot,
    cam_mode_3d: SpringSlot,

    ptr_x: SpringSlot,
    ptr_y: SpringSlot,
    ptr_active: SpringSlot,

    reveal_t: f32,
    reveal_active: bool,

    // User-addressable spring slots
    springs: [SpringSlot; MAX_SPRINGS],

    // Computed FFI output buffers
    node_out: [f32; MAX_NODES * NODE_STRIDE],
    sorted_orig_indices: [usize; MAX_NODES],
    sorted_screen_cache: [(f32, f32, f32); MAX_NODES], // (screen_x, screen_y, scale) by orig_idx
    edge_out: [f32; MAX_EDGES * EDGE_STRIDE],
    rendered_edge_count: usize,
    highlights_out: [f32; HIGHLIGHTS_LEN],
}

impl Engine {
    pub const fn new() -> Self {
        Self {
            scene_kind: 0,
            viewport_w: 960.0,
            viewport_h: 540.0,
            reduced_motion: false,
            nodes: [NodeInput::empty(); MAX_NODES],
            node_count: 0,
            edges: [EdgeInput::empty(); MAX_EDGES],
            edge_count: 0,
            selected_node: -1,
            hovered_node: -1,
            cam_yaw: SpringSlot::new(0.0, 12.5, 0.98),
            cam_pitch: SpringSlot::new(0.12, 12.5, 0.98),
            cam_zoom: SpringSlot::new(1.0, 21.0, 0.96),
            cam_pan_x: SpringSlot::new(0.0, 21.0, 0.96),
            cam_pan_y: SpringSlot::new(0.0, 21.0, 0.96),
            cam_mode_3d: SpringSlot::new(1.0, 12.5, 0.98),
            ptr_x: SpringSlot::new(0.0, 38.0, 0.98),
            ptr_y: SpringSlot::new(0.0, 38.0, 0.98),
            ptr_active: SpringSlot::new(0.0, 29.0, 1.00),
            reveal_t: 1.0,
            reveal_active: false,
            springs: [SpringSlot::new(0.0, 21.0, 0.96); MAX_SPRINGS],
            node_out: [0.0; MAX_NODES * NODE_STRIDE],
            sorted_orig_indices: [0; MAX_NODES],
            sorted_screen_cache: [(0.0, 0.0, 1.0); MAX_NODES],
            edge_out: [0.0; MAX_EDGES * EDGE_STRIDE],
            rendered_edge_count: 0,
            highlights_out: [0.0; HIGHLIGHTS_LEN],
        }
    }

    pub fn init_scene(&mut self, scene_kind: u32, viewport_w: f32, viewport_h: f32) {
        self.scene_kind = scene_kind;
        self.viewport_w = finite_or(viewport_w, 960.0).max(1.0);
        self.viewport_h = finite_or(viewport_h, 540.0).max(1.0);
        self.clear_graph();

        let (yaw, pitch, mode_3d) = match scene_kind {
            1 => (0.08, 0.18, 1.0),
            2 | 3 => (0.35, 0.28, 1.0),
            _ => (0.0, 0.12, 1.0),
        };
        self.cam_yaw.snap(yaw);
        self.cam_pitch.snap(pitch);
        self.cam_zoom.snap(1.0);
        self.cam_pan_x.snap(0.0);
        self.cam_pan_y.snap(0.0);
        self.cam_mode_3d.snap(mode_3d);
        self.ptr_x.snap(0.0);
        self.ptr_y.snap(0.0);
        self.ptr_active.snap(0.0);
        self.reveal_t = 1.0;
        self.reveal_active = false;
        self.recompute_outputs();
    }

    pub fn resize_viewport(&mut self, viewport_w: f32, viewport_h: f32) {
        self.viewport_w = finite_or(viewport_w, self.viewport_w).max(1.0);
        self.viewport_h = finite_or(viewport_h, self.viewport_h).max(1.0);
        self.recompute_outputs();
    }

    pub fn set_reduced_motion(&mut self, enabled: u32) {
        self.reduced_motion = enabled != 0;
        if self.reduced_motion {
            self.cam_yaw.snap_to_target();
            self.cam_pitch.snap_to_target();
            self.cam_zoom.snap_to_target();
            self.cam_pan_x.snap_to_target();
            self.cam_pan_y.snap_to_target();
            self.cam_mode_3d.snap_to_target();
            self.ptr_x.snap(0.0);
            self.ptr_y.snap(0.0);
            self.ptr_active.snap(0.0);
            self.reveal_t = 1.0;
            self.reveal_active = false;
            for i in 0..self.node_count {
                self.nodes[i].hover.snap_to_target();
                self.nodes[i].select.snap_to_target();
            }
            for s in &mut self.springs {
                s.snap_to_target();
            }
        }
        self.recompute_outputs();
    }

    pub fn clear_graph(&mut self) {
        self.node_count = 0;
        self.edge_count = 0;
        self.rendered_edge_count = 0;
        self.selected_node = -1;
        self.hovered_node = -1;
        self.recompute_outputs();
    }

    pub fn push_node(&mut self, id: u32, layer: u32, x: f32, y: f32, z: f32, flags: u32) -> u32 {
        if self.node_count >= MAX_NODES {
            return u32::MAX;
        }
        let idx = self.node_count;
        self.nodes[idx] = NodeInput {
            id,
            layer,
            x: finite_or(x, 0.0),
            y: finite_or(y, 0.0),
            z: finite_or(z, 0.0),
            flags,
            hover: SpringSlot::new(0.0, 38.0, 0.98),
            select: SpringSlot::new(0.0, 21.0, 0.96),
        };
        self.node_count += 1;
        self.recompute_outputs();
        idx as u32
    }

    pub fn push_edge(&mut self, from_idx: u32, to_idx: u32, weight: f32, active: u32) -> u32 {
        if self.edge_count >= MAX_EDGES {
            return u32::MAX;
        }
        let idx = self.edge_count;
        self.edges[idx] = EdgeInput {
            from_idx,
            to_idx,
            weight: finite_or(weight, 1.0).clamp(0.0, 1.0),
            active,
        };
        self.edge_count += 1;
        self.recompute_outputs();
        idx as u32
    }

    pub fn set_camera_target(
        &mut self,
        yaw: f32,
        pitch: f32,
        zoom: f32,
        pan_x: f32,
        pan_y: f32,
        mode_3d: f32,
    ) {
        let rm = self.reduced_motion;
        self.cam_yaw
            .set_target(finite_or(yaw, 0.0).clamp(-1.4, 1.4), 2, rm);
        self.cam_pitch
            .set_target(finite_or(pitch, 0.0).clamp(-1.2, 1.2), 2, rm);
        self.cam_zoom
            .set_target(finite_or(zoom, 1.0).clamp(0.25, 3.0), 1, rm);
        self.cam_pan_x
            .set_target(finite_or(pan_x, 0.0).clamp(-2400.0, 2400.0), 1, rm);
        self.cam_pan_y
            .set_target(finite_or(pan_y, 0.0).clamp(-2400.0, 2400.0), 1, rm);
        self.cam_mode_3d
            .set_target(finite_or(mode_3d, 1.0).clamp(0.0, 1.0), 2, rm);
        self.recompute_outputs();
    }

    pub fn set_pointer(&mut self, norm_x: f32, norm_y: f32, active: u32) {
        let nx = finite_or(norm_x, 0.0).clamp(-1.5, 1.5);
        let ny = finite_or(norm_y, 0.0).clamp(-1.5, 1.5);
        let act = if active != 0 { 1.0 } else { 0.0 };
        let rm = self.reduced_motion;
        if rm {
            self.ptr_x.snap(0.0);
            self.ptr_y.snap(0.0);
            self.ptr_active.snap(0.0);
        } else {
            self.ptr_x.set_target(nx, 0, false);
            self.ptr_y.set_target(ny, 0, false);
            self.ptr_active.set_target(act, if active != 0 { 0 } else { 3 }, false);
        }
        self.recompute_outputs();
    }

    pub fn select_node(&mut self, node_idx: i32) {
        self.selected_node = node_idx;
        let rm = self.reduced_motion;
        for i in 0..self.node_count {
            let target = if i as i32 == node_idx { 1.0 } else { 0.0 };
            self.nodes[i]
                .select
                .set_target(target, if target > 0.5 { 1 } else { 3 }, rm);
        }
        self.recompute_outputs();
    }

    pub fn hover_node(&mut self, node_idx: i32) {
        self.hovered_node = node_idx;
        let rm = self.reduced_motion;
        for i in 0..self.node_count {
            let target = if i as i32 == node_idx { 1.0 } else { 0.0 };
            self.nodes[i]
                .hover
                .set_target(target, if target > 0.5 { 0 } else { 3 }, rm);
        }
        self.recompute_outputs();
    }

    pub fn hit_test(&self, px: f32, py: f32) -> i32 {
        if !px.is_finite() || !py.is_finite() || self.node_count == 0 {
            return -1;
        }
        // Iterate front-to-back (reverse of painter's order)
        for sorted_i in (0..self.node_count).rev() {
            let base = sorted_i * NODE_STRIDE;
            let sx = self.node_out[base + 1];
            let sy = self.node_out[base + 2];
            let scale = self.node_out[base + 4];
            let hw = NODE_HALF_W * scale;
            let hh = NODE_HALF_H * scale;
            if (px - sx).abs() <= hw && (py - sy).abs() <= hh {
                return self.sorted_orig_indices[sorted_i] as i32;
            }
        }
        -1
    }

    pub fn trigger_reveal(&mut self) {
        if self.reduced_motion {
            self.reveal_t = 1.0;
            self.reveal_active = false;
        } else {
            self.reveal_t = 0.0;
            self.reveal_active = true;
        }
        self.recompute_outputs();
    }

    pub fn spring_set(&mut self, slot: u32, target: f32, preset: u32) {
        let idx = slot as usize;
        if idx >= MAX_SPRINGS {
            return;
        }
        self.springs[idx].set_target(target, preset, self.reduced_motion);
    }

    pub fn spring_snap(&mut self, slot: u32, value: f32) {
        let idx = slot as usize;
        if idx >= MAX_SPRINGS {
            return;
        }
        self.springs[idx].snap(value);
    }

    pub fn spring_get(&self, slot: u32) -> f32 {
        let idx = slot as usize;
        if idx >= MAX_SPRINGS {
            return 0.0;
        }
        self.springs[idx].value
    }

    pub fn step(&mut self, dt_sec: f32) -> u32 {
        let dt = finite_or(dt_sec, 0.0).clamp(0.0, MAX_DT);

        if self.reduced_motion {
            self.set_reduced_motion(1);
            return 0;
        }

        if dt > 0.0 {
            let substeps = ((dt / MAX_SUBSTEP).ceil() as u32).max(1);
            let sub_dt = dt / (substeps as f32);

            for _ in 0..substeps {
                self.cam_yaw.step_rk4(sub_dt);
                self.cam_pitch.step_rk4(sub_dt);
                self.cam_zoom.step_rk4(sub_dt);
                self.cam_pan_x.step_rk4(sub_dt);
                self.cam_pan_y.step_rk4(sub_dt);
                self.cam_mode_3d.step_rk4(sub_dt);
                self.ptr_x.step_rk4(sub_dt);
                self.ptr_y.step_rk4(sub_dt);
                self.ptr_active.step_rk4(sub_dt);

                for i in 0..self.node_count {
                    self.nodes[i].hover.step_rk4(sub_dt);
                    self.nodes[i].select.step_rk4(sub_dt);
                }

                for s in &mut self.springs {
                    s.step_rk4(sub_dt);
                }
            }

            if self.reveal_active {
                self.reveal_t += dt / REVEAL_DURATION_SEC;
                if self.reveal_t >= 1.0 {
                    self.reveal_t = 1.0;
                    self.reveal_active = false;
                }
            }
        }

        self.recompute_outputs();

        if self.is_animating() {
            1
        } else {
            0
        }
    }

    fn is_animating(&self) -> bool {
        if self.reveal_active {
            return true;
        }
        if !self.cam_yaw.settled
            || !self.cam_pitch.settled
            || !self.cam_zoom.settled
            || !self.cam_pan_x.settled
            || !self.cam_pan_y.settled
            || !self.cam_mode_3d.settled
            || !self.ptr_x.settled
            || !self.ptr_y.settled
            || !self.ptr_active.settled
        {
            return true;
        }
        for i in 0..self.node_count {
            if !self.nodes[i].hover.settled || !self.nodes[i].select.settled {
                return true;
            }
        }
        for s in &self.springs {
            if !s.settled {
                return true;
            }
        }
        false
    }

    fn recompute_outputs(&mut self) {
        let cx = self.viewport_w * 0.5;
        let cy = self.viewport_h * 0.5;
        let mode_3d = self.cam_mode_3d.value.clamp(0.0, 1.0);
        let zoom = self.cam_zoom.value.clamp(0.25, 3.0);
        let pan_x = self.cam_pan_x.value;
        let pan_y = self.cam_pan_y.value;

        let ptr_influence = if self.reduced_motion {
            0.0
        } else {
            mode_3d * self.ptr_active.value
        };
        let eff_yaw = (self.cam_yaw.value + self.ptr_x.value * 0.14 * ptr_influence) * mode_3d;
        let eff_pitch = (self.cam_pitch.value - self.ptr_y.value * 0.10 * ptr_influence) * mode_3d;

        let (sy, cy_rot) = (eff_yaw.sin(), eff_yaw.cos());
        let (sp, cp_rot) = (eff_pitch.sin(), eff_pitch.cos());

        let mut projected = [ProjectedNode::empty(); MAX_NODES];
        for i in 0..self.node_count {
            let n = &self.nodes[i];
            let hover_t = n.hover.value.clamp(0.0, 1.0);
            let select_t = n.select.value.clamp(0.0, 1.0);

            // Hover/select lift slightly forward along +Z in 3D
            let z_lift = (hover_t * 14.0 + select_t * 22.0) * mode_3d;
            let z_in = n.z + z_lift;

            // Rotate around Y (yaw), then around X (pitch)
            let x1 = n.x * cy_rot + z_in * sy;
            let z1 = -n.x * sy + z_in * cy_rot;
            let y2 = n.y * cp_rot + z1 * sp;
            let z2 = -n.y * sp + z1 * cp_rot;

            let view_z = (CAM_DIST - z2).max(MIN_VIEW_Z);
            let persp = 1.0 + mode_3d * ((CAM_DIST / view_z) - 1.0);
            let scale = zoom * persp;

            let screen_x = cx + (x1 + pan_x) * scale;
            let screen_y = cy + (y2 + pan_y) * scale;

            let depth_fade = (1.0 - ((view_z - CAM_DIST) / 900.0).clamp(-0.15, 0.24)).clamp(0.72, 1.0);
            let layer_boost = (3.0 - (n.layer as f32).min(3.0)) * 0.015;
            let alpha = (depth_fade + layer_boost * 0.2 + hover_t * 0.18 + select_t * 0.25).clamp(0.0, 1.0);
            let rim_intensity = (0.25 + layer_boost + hover_t * 0.45 + select_t * 0.65).clamp(0.0, 1.2);

            let tilt_x = if self.reduced_motion || mode_3d <= 0.001 {
                0.0
            } else {
                (-self.ptr_y.value * 3.0 * ptr_influence + hover_t * 1.5) * mode_3d
            };
            let tilt_y = if self.reduced_motion || mode_3d <= 0.001 {
                0.0
            } else {
                (self.ptr_x.value * 3.0 * ptr_influence) * mode_3d
            };

            self.sorted_screen_cache[i] = (screen_x, screen_y, scale);

            projected[i] = ProjectedNode {
                orig_idx: i,
                id: n.id as f32,
                screen_x,
                screen_y,
                depth_z: view_z,
                scale,
                alpha,
                hover_t,
                select_t,
                rim_intensity,
                tilt_x,
                tilt_y,
                flags: n.flags as f32,
            };
        }

        // Depth-sort back-to-front by depth_z (largest depth_z = farthest back first)
        let active_slice = &mut projected[..self.node_count];
        active_slice.sort_by(|a, b| b.depth_z.total_cmp(&a.depth_z));

        for (i, p) in active_slice.iter().enumerate() {
            self.sorted_orig_indices[i] = p.orig_idx;
            let base = i * NODE_STRIDE;
            self.node_out[base] = p.id;
            self.node_out[base + 1] = p.screen_x;
            self.node_out[base + 2] = p.screen_y;
            self.node_out[base + 3] = p.depth_z;
            self.node_out[base + 4] = p.scale;
            self.node_out[base + 5] = p.alpha;
            self.node_out[base + 6] = p.hover_t;
            self.node_out[base + 7] = p.select_t;
            self.node_out[base + 8] = p.rim_intensity;
            self.node_out[base + 9] = p.tilt_x;
            self.node_out[base + 10] = p.tilt_y;
            self.node_out[base + 11] = p.flags;
        }

        // Compute edges in screen space using original index cache
        let mut out_edge_idx = 0usize;
        for i in 0..self.edge_count {
            let e = self.edges[i];
            let fi = e.from_idx as usize;
            let ti = e.to_idx as usize;
            if fi >= self.node_count || ti >= self.node_count {
                continue;
            }
            let (fx, fy, fscale) = self.sorted_screen_cache[fi];
            let (tx, ty, tscale) = self.sorted_screen_cache[ti];

            let x0 = fx;
            let y0 = fy + 22.0 * fscale;
            let x1 = tx;
            let y1 = ty - 22.0 * tscale;
            let dy = (y1 - y0) * 0.48;
            let cx0 = x0;
            let cy0 = y0 + dy;
            let cx1 = x1;
            let cy1 = y1 - dy;

            let from_sel = self.nodes[fi].select.value;
            let to_sel = self.nodes[ti].select.value;
            let from_hov = self.nodes[fi].hover.value;
            let to_hov = self.nodes[ti].hover.value;
            let endpoint_boost = (from_sel.max(to_sel) * 1.0).max(from_hov.max(to_hov) * 0.72);
            let base_weight = e.weight * if e.active != 0 { 0.85 } else { 0.35 };
            let emphasis = base_weight.max(endpoint_boost).clamp(0.0, 1.0);

            let base = out_edge_idx * EDGE_STRIDE;
            self.edge_out[base] = x0;
            self.edge_out[base + 1] = y0;
            self.edge_out[base + 2] = cx0;
            self.edge_out[base + 3] = cy0;
            self.edge_out[base + 4] = cx1;
            self.edge_out[base + 5] = cy1;
            self.edge_out[base + 6] = x1;
            self.edge_out[base + 7] = y1;
            self.edge_out[base + 8] = self.reveal_t;
            self.edge_out[base + 9] = emphasis;
            out_edge_idx += 1;
        }
        self.rendered_edge_count = out_edge_idx;

        // Stage highlights (8 f32s):
        // [key_light_x, key_light_y, rim_angle_rad, spec_intensity, pedestal_rot_x, pedestal_rot_y, grid_shift_x, grid_shift_y]
        let px_eff = if self.reduced_motion {
            0.0
        } else {
            self.ptr_x.value * self.ptr_active.value
        };
        let py_eff = if self.reduced_motion {
            0.0
        } else {
            self.ptr_y.value * self.ptr_active.value
        };

        let key_light_x = self.viewport_w * (0.5 + px_eff * 0.22);
        let key_light_y = self.viewport_h * (0.34 + py_eff * 0.16);
        let rim_angle_rad = if px_eff.abs() < 1e-4 && py_eff.abs() < 1e-4 {
            -0.6
        } else {
            py_eff.atan2(px_eff)
        };
        let spec_intensity = if self.reduced_motion {
            0.35
        } else {
            0.35 + 0.45 * self.ptr_active.value
        };
        let pedestal_rot_x = if self.reduced_motion {
            0.0
        } else {
            -py_eff * 3.5 * mode_3d
        };
        let pedestal_rot_y = if self.reduced_motion {
            0.0
        } else {
            px_eff * 3.5 * mode_3d
        };
        let grid_shift_x = -px_eff * 18.0 * mode_3d + pan_x * 0.15;
        let grid_shift_y = -py_eff * 10.0 * mode_3d + pan_y * 0.15;

        self.highlights_out = [
            key_light_x,
            key_light_y,
            rim_angle_rad,
            spec_intensity,
            pedestal_rot_x,
            pedestal_rot_y,
            grid_shift_x,
            grid_shift_y,
        ];
    }
}

struct SyncEngine(UnsafeCell<Engine>);
// Safety: wasm32-unknown-unknown is single-threaded; native tests serialize FFI access or use Engine directly.
unsafe impl Sync for SyncEngine {}

static ENGINE: SyncEngine = SyncEngine(UnsafeCell::new(Engine::new()));

#[inline]
fn with_engine<R>(f: impl FnOnce(&mut Engine) -> R) -> R {
    // Safety: single-threaded WASM FFI boundary (serialized in native tests).
    unsafe { f(&mut *ENGINE.0.get()) }
}

#[no_mangle]
pub extern "C" fn init_scene(scene_kind: u32, viewport_w: f32, viewport_h: f32) {
    with_engine(|e| e.init_scene(scene_kind, viewport_w, viewport_h));
}

#[no_mangle]
pub extern "C" fn resize_viewport(viewport_w: f32, viewport_h: f32) {
    with_engine(|e| e.resize_viewport(viewport_w, viewport_h));
}

#[no_mangle]
pub extern "C" fn set_reduced_motion(enabled: u32) {
    with_engine(|e| e.set_reduced_motion(enabled));
}

#[no_mangle]
pub extern "C" fn clear_graph() {
    with_engine(|e| e.clear_graph());
}

#[no_mangle]
pub extern "C" fn push_node(id: u32, layer: u32, x: f32, y: f32, z: f32, flags: u32) -> u32 {
    with_engine(|e| e.push_node(id, layer, x, y, z, flags))
}

#[no_mangle]
pub extern "C" fn push_edge(from_idx: u32, to_idx: u32, weight: f32, active: u32) -> u32 {
    with_engine(|e| e.push_edge(from_idx, to_idx, weight, active))
}

#[no_mangle]
pub extern "C" fn set_camera_target(
    yaw: f32,
    pitch: f32,
    zoom: f32,
    pan_x: f32,
    pan_y: f32,
    mode_3d: f32,
) {
    with_engine(|e| e.set_camera_target(yaw, pitch, zoom, pan_x, pan_y, mode_3d));
}

#[no_mangle]
pub extern "C" fn set_pointer(norm_x: f32, norm_y: f32, active: u32) {
    with_engine(|e| e.set_pointer(norm_x, norm_y, active));
}

#[no_mangle]
pub extern "C" fn select_node(node_idx: i32) {
    with_engine(|e| e.select_node(node_idx));
}

#[no_mangle]
pub extern "C" fn hover_node(node_idx: i32) {
    with_engine(|e| e.hover_node(node_idx));
}

#[no_mangle]
pub extern "C" fn hit_test(px: f32, py: f32) -> i32 {
    with_engine(|e| e.hit_test(px, py))
}

#[no_mangle]
pub extern "C" fn trigger_reveal() {
    with_engine(|e| e.trigger_reveal());
}

#[no_mangle]
pub extern "C" fn spring_set(slot: u32, target: f32, preset: u32) {
    with_engine(|e| e.spring_set(slot, target, preset));
}

#[no_mangle]
pub extern "C" fn spring_snap(slot: u32, value: f32) {
    with_engine(|e| e.spring_snap(slot, value));
}

#[no_mangle]
pub extern "C" fn spring_get(slot: u32) -> f32 {
    with_engine(|e| e.spring_get(slot))
}

#[no_mangle]
pub extern "C" fn step(dt_sec: f32) -> u32 {
    with_engine(|e| e.step(dt_sec))
}

#[no_mangle]
pub extern "C" fn get_nodes_ptr() -> *const f32 {
    with_engine(|e| e.node_out.as_ptr())
}

#[no_mangle]
pub extern "C" fn get_node_count() -> u32 {
    with_engine(|e| e.node_count as u32)
}

#[no_mangle]
pub extern "C" fn get_edges_ptr() -> *const f32 {
    with_engine(|e| e.edge_out.as_ptr())
}

#[no_mangle]
pub extern "C" fn get_edge_count() -> u32 {
    with_engine(|e| e.rendered_edge_count as u32)
}

#[no_mangle]
pub extern "C" fn get_stage_highlights_ptr() -> *const f32 {
    with_engine(|e| e.highlights_out.as_ptr())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn spring_settles_without_overshoot_across_presets() {
        for preset in 0..=3 {
            let mut eng = Engine::new();
            eng.init_scene(0, 800.0, 600.0);
            eng.spring_snap(0, 0.0);
            eng.spring_set(0, 100.0, preset);

            let mut max_val = 0.0_f32;
            let mut settled = false;
            for _ in 0..240 {
                let active = eng.step(1.0 / 60.0);
                let v = eng.spring_get(0);
                assert!(v.is_finite());
                if v > max_val {
                    max_val = v;
                }
                if active == 0 {
                    settled = true;
                    break;
                }
            }
            assert!(settled, "preset {preset} did not settle within 4s");
            assert!(
                max_val <= 100.05,
                "preset {preset} overshot target: max={max_val}"
            );
            assert!((eng.spring_get(0) - 100.0).abs() < 1e-4);
        }
    }

    #[test]
    fn idle_settle_returns_zero_and_parks_raf() {
        let mut eng = Engine::new();
        eng.init_scene(1, 1000.0, 600.0);
        // Freshly initialized scene is settled immediately
        assert_eq!(eng.step(0.016), 0);

        eng.trigger_reveal();
        assert_eq!(eng.step(0.016), 1);

        let mut returned_zero = false;
        for _ in 0..60 {
            if eng.step(0.016) == 0 {
                returned_zero = true;
                break;
            }
        }
        assert!(returned_zero, "reveal should settle to 0");
        assert_eq!(eng.step(0.016), 0);
    }

    #[test]
    fn reduced_motion_snaps_immediately() {
        let mut eng = Engine::new();
        eng.init_scene(1, 800.0, 600.0);
        let n0 = eng.push_node(1, 0, 0.0, 0.0, 0.0, 0);
        eng.set_reduced_motion(1);

        eng.spring_snap(2, 10.0);
        eng.spring_set(2, 250.0, 2);
        assert_eq!(eng.spring_get(2), 250.0);

        eng.set_camera_target(0.4, 0.3, 1.5, 40.0, -20.0, 1.0);
        eng.select_node(n0 as i32);
        eng.hover_node(n0 as i32);
        eng.trigger_reveal();
        eng.set_pointer(0.8, -0.6, 1);

        assert_eq!(eng.step(0.016), 0);
        assert_eq!(eng.highlights_out[4], 0.0); // pedestal_rot_x
        assert_eq!(eng.highlights_out[5], 0.0); // pedestal_rot_y
        assert_eq!(eng.node_out[6], 1.0); // hover_t snapped
        assert_eq!(eng.node_out[7], 1.0); // select_t snapped
    }

    #[test]
    fn perspective_3d_vs_planar_2d_projection() {
        let mut eng = Engine::new();
        eng.init_scene(0, 800.0, 600.0);
        eng.set_camera_target(0.0, 0.0, 1.0, 0.0, 0.0, 0.0);
        eng.set_reduced_motion(1);

        eng.push_node(10, 0, 100.0, -50.0, -180.0, 0);
        eng.push_node(20, 3, 100.0, -50.0, 180.0, 0);
        eng.step(0.016);

        // In 2D planar mode (mode_3d = 0), both nodes have identical scale=1.0 and x/y
        let sx0 = eng.node_out[1];
        let sy0 = eng.node_out[2];
        let sc0 = eng.node_out[4];
        let sx1 = eng.node_out[NODE_STRIDE + 1];
        let sy1 = eng.node_out[NODE_STRIDE + 2];
        let sc1 = eng.node_out[NODE_STRIDE + 4];
        assert!((sx0 - 500.0).abs() < 1e-3);
        assert!((sy0 - 250.0).abs() < 1e-3);
        assert!((sc0 - 1.0).abs() < 1e-3);
        assert!((sx1 - 500.0).abs() < 1e-3);
        assert!((sy1 - 250.0).abs() < 1e-3);
        assert!((sc1 - 1.0).abs() < 1e-3);

        // Switch to 3D perspective (mode_3d = 1)
        eng.set_camera_target(0.0, 0.0, 1.0, 0.0, 0.0, 1.0);
        eng.step(0.016);

        // Back node (z=-180) is at index 0 with smaller scale; front node (z=+180) is at index 1 with larger scale
        let back_id = eng.node_out[0];
        let back_scale = eng.node_out[4];
        let front_id = eng.node_out[NODE_STRIDE];
        let front_scale = eng.node_out[NODE_STRIDE + 4];
        assert_eq!(back_id, 10.0);
        assert_eq!(front_id, 20.0);
        assert!(front_scale > back_scale);
        assert!(eng.node_out[NODE_STRIDE + 1] > eng.node_out[1]);
    }

    #[test]
    fn painters_depth_sort_and_frontmost_hit_test() {
        let mut eng = Engine::new();
        eng.init_scene(1, 1000.0, 600.0);
        eng.set_camera_target(0.0, 0.0, 1.0, 0.0, 0.0, 1.0);
        eng.set_reduced_motion(1);

        // Overlapping nodes at screen center, pushed front-first then back, then mid
        let front = eng.push_node(101, 3, 0.0, 0.0, 150.0, 1);
        let back = eng.push_node(102, 0, 0.0, 0.0, -150.0, 1);
        let mid = eng.push_node(103, 1, 0.0, 0.0, 0.0, 1);
        eng.step(0.016);

        // Sorted back-to-front: back (102), mid (103), front (101)
        assert_eq!(eng.node_out[0], 102.0);
        assert_eq!(eng.node_out[NODE_STRIDE], 103.0);
        assert_eq!(eng.node_out[2 * NODE_STRIDE], 101.0);
        assert!(eng.node_out[3] > eng.node_out[NODE_STRIDE + 3]);
        assert!(eng.node_out[NODE_STRIDE + 3] > eng.node_out[2 * NODE_STRIDE + 3]);

        // Hit test at center must return original index of frontmost node
        assert_eq!(eng.hit_test(500.0, 300.0), front as i32);
        assert_ne!(eng.hit_test(500.0, 300.0), back as i32);
        assert_ne!(eng.hit_test(500.0, 300.0), mid as i32);
        assert_eq!(eng.hit_test(20.0, 20.0), -1);
    }

    #[test]
    fn edges_and_c_abi_roundtrip() {
        init_scene(1, 900.0, 500.0);
        set_reduced_motion(0);
        clear_graph();
        let a = push_node(1, 0, 0.0, -120.0, -80.0, 0);
        let b = push_node(2, 1, 120.0, 80.0, 60.0, 0);
        let e0 = push_edge(a, b, 0.9, 1);
        assert_eq!(a, 0);
        assert_eq!(b, 1);
        assert_eq!(e0, 0);
        assert_eq!(get_node_count(), 2);
        assert_eq!(get_edge_count(), 1);
        trigger_reveal();
        assert_eq!(step(0.016), 1);

        // Safety: test reads valid slice bounds matching get_node_count/get_edge_count
        unsafe {
            let n_ptr = get_nodes_ptr();
            let e_ptr = get_edges_ptr();
            let h_ptr = get_stage_highlights_ptr();
            assert!(!n_ptr.is_null());
            assert!(!e_ptr.is_null());
            assert!(!h_ptr.is_null());
            let nodes = std::slice::from_raw_parts(n_ptr, (get_node_count() as usize) * NODE_STRIDE);
            let edges = std::slice::from_raw_parts(e_ptr, (get_edge_count() as usize) * EDGE_STRIDE);
            let hl = std::slice::from_raw_parts(h_ptr, HIGHLIGHTS_LEN);
            assert!(nodes.iter().all(|v| v.is_finite()));
            assert!(edges.iter().all(|v| v.is_finite()));
            assert!(hl.iter().all(|v| v.is_finite()));
        }
    }
}
