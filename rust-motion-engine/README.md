# `rust-motion-engine`

Deterministic, zero-dependency Rust → WebAssembly (`wasm32-unknown-unknown`) 3D spatial projection, painter's depth-sort, hit-testing, and critically damped RK4 spring physics engine for **Creative Hook Lab**.

## Design Constraints

- **Zero external crates**: Pure `std` / `core` math for instant offline builds and minimal `.wasm` footprint.
- **Zero GC churn**: Fixed-capacity static buffers (`MAX_NODES = 64`, `MAX_EDGES = 96`, `MAX_SPRINGS = 64`).
- **Idle-zero RAF parking**: `step(dt_sec)` clamps `dt <= 0.05`s, sub-steps `<= 1/120`s with RK4 integration, and returns `1` while animating or `0` once all springs and reveals settle.
- **Accessible by contract**: `set_reduced_motion(1)` snaps all springs, camera transitions, reveals, and pointer tilt immediately.

## Spring Presets (`spring_set(slot, target, preset)`)

| Preset | Intent | Target Duration | `omega` (rad/s) | `zeta` |
|---:|---|---:|---:|---:|
| `0` | Hover | ~120 ms | `38.0` | `0.98` |
| `1` | Select | ~220 ms | `21.0` | `0.96` |
| `2` | Expand / Camera | ~400 ms | `12.5` | `0.98` |
| `3` | Exit | ~160 ms | `29.0` | `1.00` |

## Coordinate & Buffer Conventions

- **World Space**: `+X` right, `+Y` down (screen-aligned), `+Z` toward viewer (`CAM_DIST = 920.0`).
- **Painter's Order**: `get_nodes_ptr()` is sorted back-to-front by `depth_z` descending (`depth_z = view_z`, larger = farther back). `hit_test(px, py)` scans front-to-back and returns the original insertion index (`0..node_count`, or `-1`).
- **Nodes (`NODE_STRIDE = 12` floats)**:
  `[id, screen_x, screen_y, depth_z, scale, alpha, hover_t, select_t, rim_intensity, tilt_x, tilt_y, flags]`
- **Edges (`EDGE_STRIDE = 10` floats)**:
  `[x0, y0, cx0, cy0, cx1, cy1, x1, y1, reveal_t, emphasis]`
- **Stage Highlights (`8` floats)**:
  `[key_light_x, key_light_y, rim_angle_rad, spec_intensity, pedestal_rot_x, pedestal_rot_y, grid_shift_x, grid_shift_y]`

## Build & Test

```powershell
$env:PATH = "$env:USERPROFILE\.cargo\bin;" + $env:PATH
cd rust-motion-engine
cargo test
cargo build --release --target wasm32-unknown-unknown
Copy-Item target\wasm32-unknown-unknown\release\rust_motion_engine.wasm ..\prototype-v2\rust-motion-engine.wasm -Force
```
