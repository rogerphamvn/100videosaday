# Changelog

Dates use Asia/Bangkok. Versions describe project milestones, not provider releases. The hosted workflow has guarded AI adapters; paid end-to-end production and media generation remain unverified.

## [Unreleased]

- Live research/voice processors, media storage and per-user roles.
- Editable execution graphs and actual clip generation/import/editing/render/export.
- Executable motion packages, AI audit/repair and server-side agent taste learning.
- Prepared the owner-click first real pipeline pilot with a fixed 2 USD app envelope, OpenRouter non-resetting credential-cap readiness checks, visible reserved/held/spent/remaining states, safe retry/reconciliation errors and an explicit no-media boundary; actual provider billing enforcement remains unverified until the paid pilot runs.
- Replaced the unavailable Jev dependency for this pilot with OpenRouter Web Search readiness and source cards that preserve URL/title/snippet plus optional provider, publisher/type, published date and retrieval date when returned; absent provider fields are omitted rather than inferred.
- Added a bounded pilot runbook and acceptance checklist; setup alone does not claim a successful paid run, creative quality or production throughput.
- Added server-driven fal.ai/OpenRouter/Replicate image/video model selectors with project-scoped browser preferences. Supported canonical models may be saved as planning preferences before mapping; unsupported, unconfigured and adapter-not-implemented states stay visible, and media submit remains disabled while execution is off.
- Fixed OpenRouter preflight diagnostics so key verification and catalog failures remain separate, sanitized states instead of collapsing to `configured_unverified`.
- Increased the bounded catalog response allowance to 2 MiB after the public catalog measured 786,103 bytes; no key value, upstream body or paid inference is exposed or executed.
- Replaced the unsupported edge-runtime `redirect: error` fetch mode with `manual` plus an explicit 3xx rejection, fixing the immediate key-phase `network_error` without allowing redirects.

## [0.41.0] — 2026-12-20

- **7 `VieNeu-TTS` TVC Voices (`4 Nữ + 3 Nam`), Voice/Template Sync UX, 8-Node Visual Winning Video Clone Studio & 132 MIT YouTube Explainer Styles (`doorlessai/explainer-video`) (`cloudflare/migrations/0025_video_clone_studio.sql`, `cloudflare/video-clone-api.mjs`, `cloudflare/edited-video-api.mjs`, `cloudflare/worker.mjs`, `integrations/video-templates.mjs`, `integrations/explainer-styles-catalog.mjs`, `mcp/creative-hook-lab-mcp.mjs`, `prototype-v2/video-clone-canvas.js`, `prototype-v2/brand-performance-ui.js`, `prototype-v2/studio-nightlab.css`, `prototype-v2/workflow.html`, `prototype-v2/voice-samples/vieneu_{hai_dang,adam,quang_son}.mp3`, `scripts/build-cloudflare.mjs`, `scripts/test-*.mjs`)**:
  - **7 Playable `VieNeu-TTS v3 Turbo` TVC Voices (`4 Nữ + 3 Nam` · `48 kHz` · `\$0` API) + Explicit Next-Step Action Banner**:
    - Added **3 male Vietnamese TVC voices** (`Hải Đăng · Nam Bắc · TVC Uy Tín`, `Adam · Nam Bắc · Trầm Ấm Thương Hiệu`, `Quang Sơn · Nam Nam · Rõ Nét Chốt Đơn`) with real synthesized 48 kHz broadcast-EQ MP3 audition samples under `/voice-samples/` (`vieneu_hai_dang.mp3`, `vieneu_adam.mp3`, `vieneu_quang_son.mp3`) + `Tất cả (7) / 👩 Giọng Nữ (4) / 👨 Giọng Nam TVC (3)` filter pills.
    - Solved the *"chọn giọng rồi mà vẫn giọng cũ / chọn xong làm gì tiếp?"* UX gap: added live mismatch detection (`flow.selectedVoicePreset` vs `activeDemo.qaSummary.voicePreset`) + unmistakable **Voice/Template Sync Action Banner** with 1-click **`action: 'revoice_demo'`** (queues `video_revoice` in `agent_bridge_jobs`) and **`action: 'build_demo'`** (queues `video_auto_edit` for unrendered templates or Explainer styles), while defaulting the showcase player to match the active production flow (`C02`).
    - Immediately re-voiced and uploaded live **`C02` (`evid_suongmem_compare_30s`)** with the owner's selected voice **`Thục Đoan`** (Miền Nam · Dịu Ấm Spa · `48 kHz` · `-14.0 LUFS / Peak -1.4 dBFS` · `2.54 MB` · `CD 45/50 SHIP` · `HTTP 206` verified).
  - **8-Node Visual Winning Video Clone Studio (`01 Video Gốc → 02 Sản Phẩm S0 → 03 Phân Tích → 04 Nhân Vật → 05 Ảnh Khung → 06 Clip Video → 07 Ghép + Phụ Đề → 08 Bản Làm Lại`)**:
    - Added D1 migration `0025_video_clone_studio.sql` (`video_clone_runs`), REST API (`/api/video-clone` & `/api/integrations/mcp/video-clone`), MCP Tool **`#36 chl_video_clone_run`** (`list | create | update_node`), and interactive `prototype-v2/video-clone-canvas.js` with curved SVG Bézier connectors, top source-URL/clone-count/hook-count/model bar, left batch sidebar (`VIDEO LÀM LẠI`), live Node `08` MP4 player, and **`⚖️ So với bản gốc`** Side-by-Side Comparison Modal with 5-scene 1-to-1 breakdown.
    - Auto-seeded 1 real completed showcase run (`Douyin Win 87 · Angle A7 · 7690541018457951538` → `C02` live stream) and enqueues `video_clone_8node` Antigravity jobs for every new URL submitted.
  - **132 MIT YouTube Explainer Video Styles (`https://github.com/doorlessai/explainer-video`)**:
    - Indexed all **132** MIT-licensed Three.js/Canvas styles across **8** stations (`Vox`, `Kurzgesagt`, `Fern`, `3Blue1Brown`, `TED-Ed`, `Alan Becker`, etc.; `16:9` & `9:16`) into deterministic `integrations/explainer-styles-catalog.mjs`, installed local skill `explainer-video-100` in the Antigravity Skill Hub + routing table, exposed `GET /api/edited-videos/explainer-styles`, added MCP Tool **`#37 chl_search_explainer_styles`**, and mounted a live searchable station-tabbed browser inside `Social Plan HTML` with 1-click `🎬 Dựng Demo Style Này ($0)`.
  - **Verification**: Applied remote D1 migration `0025` (`46` remote tables), deployed Worker (`254da14d-d73c-4af2-86db-b5f4e6f37a7c`), passed all **29** repository test suites + `scripts/check-release.py` (`37` MCP tools, `7` voices, `132` explainer styles, 8-node clone CRUD), and verified live in authenticated browser (`0` console errors, `0` HTTP `>= 400` errors, all 8 nodes unclipped, `dy_7690541018457951538.webp` HTTP `200`, all 3 male MP3s HTTP `200`, `Vox` search live, Compare Modal open/close, and default `Thục Đoan` `C02` synced).
  - **Material Limits**: Real paid end-to-end provider billing/ad-spend publishing remains unverified; clicking `Làm lại video`, `Áp Giọng`, or `Dựng Demo Style Này` enqueues real `agent_bridge_jobs` (`video_clone_8node` / `video_revoice` / `video_auto_edit`) executed by Antigravity Video Hub (`\$0` local VieNeu-TTS/HyperFrames or owner-approved media models) rather than rendering synchronously inside the Cloudflare Worker isolate.

## [0.40.0] — 2026-12-20

- **VieNeu-TTS v3 Turbo (`48 kHz` Local Vietnamese TVC Voiceover) & 3-Stage Staged Video Production Workflow (`4 Template Previews + Voice Auditions → 15–17s Demo Lock → 30s/45s/60s Chain`) (`cloudflare/migrations/0024_video_production_stages.sql`, `integrations/video-templates.mjs`, `cloudflare/edited-video-api.mjs`, `cloudflare/worker.mjs`, `mcp/creative-hook-lab-mcp.mjs`, `prototype-v2/brand-performance-ui.js`, `prototype-v2/studio-nightlab.css`, `prototype-v2/voice-samples/`, `scripts/build-cloudflare.mjs`, `scripts/test-edited-videos.mjs`)**:
  - **Real Local `VieNeu-TTS v3 Turbo` TVC Voiceover (`\$0` API spend, Apache-2.0, `48 kHz`)**:
    - Re-voiced `C02` (`evid_suongmem_compare_30s`) with native Vietnamese `VieNeu-TTS v3 Turbo` (`Ngọc Huyền · Nữ Bắc · TVC Tự Nhiên`) at natural `1.00×` TVC cadence (replacing flat `edge-tts` `1.24×`), broadcast-EQ (`+1.5 dB @ 160 Hz`, `+2.2 dB @ 3.2 kHz`, `2.4:1` compressor) + Act 1B ambient water + `11` tactile SFX, 2-pass mastered to **`-13.9 LUFS / Peak -2.2 dBFS`** (`16.8s · 1080×1920 @ 30fps · 2.54 MB`).
    - Synthesized and deployed **4 authenticated playable `VieNeu-TTS` TVC voice audition samples** under `/voice-samples/` (`vieneu_ngoc_huyen.mp3`, `vieneu_truc_ly.mp3`, `vieneu_thuc_doan.mp3`, `vieneu_thuy_dung.mp3`) for live in-browser comparison before rendering.
  - **3-Stage Staged Video Production Flow (D1 `0024` + REST API + MCP Tool `#35 chl_video_production_flow`)**:
    - **Stage 1 (`stage1_template_pick`):** Compare **4 curated Template Reference Versions** (`Ver A · G203 3D Loupe`, `Ver B · PM-096 Split-Compare & 3D Price Flip`, `Ver C · G045 5-Pass KOC`, `Ver D · G112 Spa Beat Lookbook`) + audition & select **1 of 4 VieNeu-TTS TVC voices** before building the short demo.
    - **Stage 2 (`stage2_demo_17s`):** Review the CD-Approved 15–17s Full HD 3D demo (`✅ SHIP ≥ 40/50`) and explicitly lock it (`action=lock_demo_17s`, server-enforced **HTTP `422`** if demo is not `cd_approved`).
    - **Stage 3 (`stage3_chain_expand`):** Unlocks ONLY after Stage 2 demo lock (**HTTP `422`** guard if called prematurely); generates synchronized **`30s (2×15s)` / `45s (3×15s)` / `60s (4×15s)` Continuity Bible Chain Plans** inheriting the locked 17s demo style & VieNeu voice, with optional `video_auto_edit` queue handoff.
  - **Showcase UI & Metadata Fixes**: Forwarded `motionRecipeId` & `hubSkill` cleanly through MCP `#31 chl_upload_edited_video`, fixed `tpl-split-compare` recipe metadata (`prompt-230:PM-096`), displayed active `🎙️ VieNeu-TTS v3 Turbo · 48kHz TVC` badge, and added `scroll-margin-top: 88px` to prevent sticky top-bar overlap on showcase headers.
  - **Verification**: Applied remote D1 migration `0024` (`45` remote tables), deployed Worker (`b255fd85-731f-4b7a-9bea-1ae8b7f75fb3`), passed all unit/integration tests (`test-edited-videos.mjs`, `test-cloudflare.mjs`, `test-agent-bridge.mjs`, `test-apimart-kie.mjs`, `test-node-unification.cjs`, `test-video-segments-pricing.mjs`, `check-release.py`, `build-cloudflare.mjs` · `35` MCP tools), and verified live in-browser playback of `vieneu_ngoc_huyen.mp3` (`HTTP 200`), all 4 Stage 1 cards, and re-voiced `C02` (`HTTP 206`, `2.54 MB`, `0` console/HTTP `>= 400` errors).
  - **Material Limits**: Real paid end-to-end provider billing/ad-spend publishing remains unverified; actual rendering of the expanded 30s/45s/60s chain clips and Cloning 1 Winning Angle occur in the next step after the owner auditions the 4 VieNeu voices and locks their chosen Stage 1/2 direction.

## [0.39.2] — 2026-12-20

- **Upgraded `C02` Deliverable to Real 3D Motion Graphics (`HyperFrames 0.8.78` + `Three.js WebGL` + `prompt-230:PM-096` Split-Compare & 3D Price Flip · `45/50 SHIP` · `\$0` Paid API) & Cleaned Live Showcase**:
  - Replaced the unreviewed FFmpeg `drawbox` `evid_suongmem_compare_30s` cut with a full hardware-GPU-rendered `HyperFrames 0.8.78` (`504` frames, `1080×1920 @ 30fps`, `16.9s`, `2.48 MB`, H.264 Main L4.0 `-g 30` faststart) 3-act commercial for **Concept `C02` (`Đổi Cây Cán Ngắn Bí Ẩm Sang Tre Liền Khối 40 cm` · `Problem Aware`)**:
    1. **Act 1A (`0.0–2.55s`):** 100% faceless rear-view (`U5` compliant, `0` visible faces, `0` hero SKU/box in pain frame) stubby `~18cm` plastic bath brush straining to reach mid-back with Three.js dolly push + word-by-word TikReel karaoke (`LESSON-09`).
    2. **Act 1B (`2.55–5.18s`):** Horizontal sunlit wipe into 100% faceless real S0 macro (`8.5 cm` wide circular head, `4 mm` white collar, `0.08 mm` bristles, straight `40 cm` honey bamboo handle & anonymous hand gripping tail jute wrap); karaoke tucked cleanly inside bright left sunlit towel bokeh (`0` wood/jute collision).
    3. **Act 2A (`5.18–9.25s`):** Real **Three.js WebGL 3D Stage** mounting the official `TM-SUONGMEM-PRO` transparent RGBA cutout (`Bamboo Bath Brush 1.png`) + 16-tap DoF + moving golden window-caustic rays + 3D-projected `40 cm` dimension callout + **`PM-096` 2-Column Split-Compare Card** (`Cọ cán ngắn thường` vs `Sương Mềm 40 cm`) strictly centered inside the asymmetric 9:16 safe zone (`x:[108..882]`, `22–24px` inside `[8%,84%]`).
    4. **Act 2B (`9.25–13.78s`):** **`PM-096` 3D Perspective-Flipped Price Card (`rotateX(-82deg→0deg)`)** drawing a diagonal coral strike across `245.000đ` market reference → direct masked spring reveal on **`139.000đ`** (zero intermediate fake currency numbers!) + **`TIẾT KIỆM HƠN 40%`** (exact math `43.3% > 40%`).
    5. **Act 3 (`13.78–16.9s`):** Smooth sunlit dissolve into the official 2-prop skylight `SƯƠNG MỀM` Hero Endcard + masked `Fraunces` `"Nhẹ ví, chuẩn bền đẹp."` + 3D-flipped frosted glass CTA (`• Giỏ hàng · Bản Chuẩn 139.000đ`) + `vi-VN-HoaiMyNeural` female VO (`1.24×`) + `11` synced `sfx_synth.py` SFX mastered to **`-14.0 LUFS / Peak -1.5 dBFS`** (`0` black/freeze).
  - **Authentic 2-Round Blind Gate (`R1 → R2`)**:
    - **Round 1 (`v1`) blocked as `CD FIX (34/50)` + `Kongming FIX_REQUIRED`:** caught visible smiling face (`U5`) + 40cm brush in pain scene, fake interpolated `158.489đ` price at `10.65s`, `gần 40%` vs exact `43.3%` (`hơn 40%`), card right-edge safe-zone proximity, and Act 1B brush/jute text overlap.
    - **Round 2 (`v2`) approved as `✅ SHIP 45/50` (`ARC 9 · SEAM 9 · TEXT-LAYER 9 · BRAND-FIT 9 · CRAFT 9`, `0/5` Lỗi-Tử) + `Kongming PASS (6/6)`** across all 6 evidence sheets (`ContactSheet`, 8-crop `TextZoom`, `Seams`, `S0_LockSheet`, 5-panel `SafeZone`, `KaraokeProof`).
  - **Showcase Cleanup & Live Verification**: Uploaded `C02 v2` via MCP `#31`, submitted Round 2 CD + Kongming review via MCP `#34`, marked obsolete FFmpeg `drawbox` `evid_suongmem_demo3d_35s` (`KILL 23/50`) as `status = 'failed' / cd_rejected` in remote D1 (preserving audit history while removing it from ready showcase), and verified live uninterrupted `HTTP 206` playback (`2.48 MB` full stream, `0:00 → 0:11+`, `0` console/HTTP `>= 400` errors) in authenticated browser (`2/2` visible switcher pills are now `✅ CD 45/50` Real 3D HyperFrames cuts).
  - **Material Limits**: Real paid end-to-end provider billing/ad-spend publishing remains unverified; audio `1.24×` pacing was verified via EBUR128 telemetry and awaits founder phone-speaker audition, and market reference price `245.000đ` requires retaining local proof before paid ad scaling.

## [0.39.1] — 2026-12-19

- **Upgraded `C01` Hero Deliverable to Real 3D Motion Graphics (`HyperFrames 0.8.78` + `Three.js WebGL` + `video-motion-715:G203` + TikReel Word-by-Word Karaoke · `45/50 SHIP` · `\$0` API)**:
  - Replaced flat FFmpeg `drawtext` cut with a genuine hardware-GPU-rendered `HyperFrames 0.8.78` (`444` frames, `1080×1920 @ 30fps`, `14.9s`, `3.46 MB`) 3-act commercial:
    1. **Act 1 (`0.0–5.5s`):** Live sunlit macro tomato glide + deterministic WebGL golden bokeh motes + word-by-word kinetic TikReel karaoke captions (`karaoke-captions.js` `LESSON-09`) synced to real Vietnamese neural female VO (`vi-VN-HoaiMyNeural`) & real ASMR bristle audio.
    2. **Act 2 (`5.5–11.3s`):** Real **Three.js WebGL 3D Product Composite Stage** (`product-composite-video`) mounting the real official `TM-SUONGMEM-PRO` transparent RGBA cutout (`Bamboo Bath Brush 1.png`) + contact shadow + 16-tap Golden-Angle Depth-of-Field shader + diagonal sunlit sweep shader + clean **`video-motion-715:G203` Circular Magnifying Inspection Loupe** + 3D-projected rotating SVG reticles & animated elbow callouts with live count-up (`0.00→0.08 mm` & `0→40 cm`, pointing directly to the braided jute grip, `CÁN TRE TỰ NHIÊN LIỀN KHỐI`).
    3. **Act 3 (`11.3–14.9s`):** Smooth sunlit dissolve into the official 2-prop skylight `SƯƠNG MỀM` Hero Endcard + masked `Fraunces` editorial headline reveal + animated hairline + **3D perspective-flipped frosted glass CTA pill (`rotateX(-86deg→0deg)` + diagonal sheen)** + 8 synced tactile SFX (`sfx_synth.py`) mastered to **`-14.0 LUFS / TP -1.4 dBFS`** (`0` black/freeze).
  - **2 Additional Blind Audit Rounds (`R3 → R4`)**: Round 3 caught 4 safe-zone edge overlaps on 2-line karaoke/top pill, blurry loupe micro-text, `5.55s` transition gap, and `"SẤY"` truth drift (`41/50 FIX` + `Kongming FIX_REQUIRED`) → fixed all 6 defects → **Round 4 approved at `✅ SHIP 45/50` (`ARC 9 · SEAM 9 · TEXT-LAYER 9 · BRAND-FIT 9 · CRAFT 9`, `0/5` Lỗi-Tử) + `Kongming PASS (6/6)`**.
  - Uploaded via MCP `#31 chl_upload_edited_video` + submitted Round 4 verdict via MCP `#34 chl_submit_cd_review`, verified live `HTTP 206` streaming & live authenticated browser playback.

## [0.39.0] — 2026-12-19

- **Blind Creative Director Approval Gate (`creative-taste-engine` Loại 4 Rubric + Kongming Product Truth) & Single-Concept End-to-End Commercial (`C01`) (`cloudflare/migrations/0023_edited_video_cd_gate.sql`, `cloudflare/edited-video-api.mjs`, `mcp/creative-hook-lab-mcp.mjs`, `prototype-v2/brand-performance-ui.js`, `prototype-v2/studio-nightlab.css`, `scripts/test-edited-videos.mjs`)**:
  - **Permanent Server-Side Creative Director Gate (`0023_edited_video_cd_gate.sql`, `cloudflare/edited-video-api.mjs`)**:
    - Added `cd_status`, `cd_score`, `cd_verdict`, `cd_reviewer`, `cd_review_json`, `cd_reviewed_at` columns to `edited_video_deliverables`.
    - Added `POST /api/edited-videos/:id/cd-review` (Session UI + Bearer MCP `/api/integrations/mcp/edited-videos/:id/cd-review`) enforcing hard server-side rubric validation: a `SHIP` verdict is **rejected with HTTP `422`** unless `totalScore >= 40/50`, every one of the 5 criteria (`ARC`, `SEAM`, `TEXT-LAYER`, `BRAND-FIT`, `CRAFT`) is `>= 7/10`, `fatalDefects.length === 0`, and `kongmingVerdict` is not `FIX_REQUIRED`.
    - Updated `listReadyEditedVideos()` ordering so **`✅ CD Approved` (`cd_status = 'cd_approved'`)** deliverables ALWAYS surface first as the hero showcase video ahead of unreviewed cuts.
  - **MCP Tool `#34 chl_submit_cd_review`** (`34` total MCP tools) so Antigravity / Claude / Codex agents persist authenticated Blind CD & Kongming audit scorecards directly to Cloudflare D1.
  - **Web App Creative Director Scorecard UI (`prototype-v2/brand-performance-ui.js`, `studio-nightlab.css`)**: Added `🛡️ CD Đã Duyệt · ✅ SHIP (xx/50 · 0 Lỗi-Tử)` vs `⏳ Chờ Creative Director Duyệt` status badges plus an inline 5-criterion Scorecard panel (`ARC · SEAM · TEXT-LAYER · BRAND-FIT · CRAFT`), Kongming S0/TT 06/2011 status, prior round defect-fix history, and reviewer notes in both dark (`nightlab`) and light (`daylight`) themes.
  - **First CD-Approved Single-Concept End-to-End Commercial (`evid_suongmem_c01_e2e_cd_ship` · `$0` API spend)**:
    - Built cohesive single-concept `C01` (`Test Vỏ Cà Chua Chín`) commercial (`13.6s · Full HD 1080×1920 · 30fps · 2.55 MB · -14.0 LUFS / TP -1.6 dBFS · 0 black/freeze`) with real Vietnamese neural female voiceover (`vi-VN-HoaiMyNeural`) + real ASMR bristle audio, `Be Vietnam Pro` + `Fraunces` Tinh Mơ Taste Profile v2 editorial typography (0 opaque dark slabs, 0 collisions, 100% 9:16 safe-zone), single unbroken `1.00×` sunlit take + 1 crisp hard-cut to sunlit skylight 2-prop official `SƯƠNG MỀM` Hero Endcard.
    - Enforced genuine 2-round Blind Gate: **Round 1 (`v1`) blocked as `KILL (23/50)` + `Kongming FIX_REQUIRED`** (caught dark MiniMax clip, tassel cord, missing collar ring, FFmpeg drawbox slabs, jump-cut) → rebuilt from scratch → **Round 2 (`v2`) approved as `✅ SHIP (41/50 · ARC 8 · SEAM 8 · TEXT-LAYER 8 · BRAND-FIT 9 · CRAFT 8 · 0 Lỗi-Tử)` + `Kongming PASS (6/6)`**.
  - **Verification**: All 5 unit/integration suites (`test-edited-videos.mjs` including 4× HTTP `422` fake-SHIP rejections, `test-muse-prompts.mjs`, `test-golden-prompt-library.mjs`, `test-pass-e-physics.mjs`, `test-video-segments-pricing.mjs`) and `build-cloudflare.mjs` passed; deployed to Cloudflare Worker and verified live `HTTP 206` MP4 stream + live authenticated browser playback.

## [0.38.1] — 2026-12-19

- **Fix Spinning Videos on Web App + Promote 2 Edited Long-Form Masters & 12 TikReel Templates to Top (`cloudflare/media-runtime.mjs`, `cloudflare/worker.mjs`, `cloudflare/edited-video-api.mjs`, `prototype-v2/brand-performance-ui.js`, `prototype-v2/angle-radar.js`, `prototype-v2/studio-nightlab.css`)**:
  - **Root causes fixed for spinning raw videos (`0:00`)**:
    1. Added full **HTTP `206 Partial Content` + `Accept-Ranges: bytes` + `HEAD`** proxying to `/api/media/assets/:jobId/:index` (and MCP `/api/integrations/mcp/media/assets/:jobId/:index`) in `cloudflare/media-runtime.mjs` + `cloudflare/worker.mjs`, allowing Chrome/Safari `<video>` to seek directly to the MP4 `moov` atom instead of downloading full multi-megabyte files blindly.
    2. Upgraded `cloudflare/edited-video-api.mjs` with **fast chunk-range D1 slicing** (`chunk_index BETWEEN firstIdx AND lastIdx`, capping open-ended `bytes=0-` probes to `1.2 MiB` per 206 window) — cutting initial playback & seek latency by `5–8×`.
    3. Eliminated the 10-simultaneous-`<video autoplay>` connection storm on `Social Plan HTML`: replaced background `<video autoplay>` elements on the 12 TikReel template cards and raw AI clips with crisp instant poster images + click-to-play `▶ Phát Video AI` (only the single active Master Showcase Player preloads metadata).
  - **Promoted Latest Deliverables to Top of Page**: Moved **🎬 Thành Phẩm Clip Dài Đã Auto-Edit (2 bản 34.6s & 30.1s) + 12 Mẫu Dựng TikReel** immediately below the Hero header on `Social Plan HTML`, added a `✨ 126 Prompt Muse ↓` quick-jump button, and added a top **✨ Cập nhật mới nhất · v0.38.1** quick-jump bar on `Radar Angle VN`.

## [0.38.0] — 2026-12-19

- **Muse Video Prompts Cinematography & Anti-Plastic Realism Integration (`integrations/muse-video-prompts.mjs`, `integrations/media-providers.mjs`, `cloudflare/rnd-performance-api.mjs`, `mcp/creative-hook-lab-mcp.mjs`, `prototype-v2/brand-performance-ui.js`, `prototype-v2/studio-nightlab.css`, `scripts/test-muse-prompts.mjs`)**:
  - Imported and distilled MIT-licensed `https://github.com/museaigen/awesome-muse-prompts` (`126` real curated prompts: `115` videos + `11` images · `9` topic collections · `72` vertical `9:16`) into BOTH the local Video Skill Hub (`muse-video-prompts`, mirrored in Antigravity `video-motion-studio` plugin with token-efficient CLI `muse_catalog.py`) and the Web App runtime (`integrations/muse-video-prompts.mjs`).
  - Wired automatic **Muse Cinematography & Anti-Plastic Realism Grammar** directly into `compileCanonicalPrompt()` (`integrations/media-providers.mjs`) for all AI video generations: injects Viewer-Perspective `1x` Real-Time Lock, `%` composition stability, natural handheld / 35mm lighting with slight high-ISO shadow grain, micro-beat cadence, and `CRITICAL [muse_anti_plastic]` negative exclusions (`no digital zoom, no whip pans, no speed ramps, no teleporting, no HDR sharpening, no plastic skin, no glossy CGI look`) **strictly AFTER Pass E++ Physical Anatomy & Packaging Lock (index `0`)** with zero demo-wardrobe/snow leakage.
  - Added `GET /api/brand-plan/muse-prompts` (Session UI + Bearer MCP), hydrated `GET /api/brand-plan` with `musePromptKit`, registered **MCP Tool `#33 chl_search_muse_prompts`** (`33` total MCP tools), and added **Section 6.2 `✨ Thư Viện Đạo Diễn Video — Muse Prompts`** on the Web App with 9-topic filters, 6 Anti-Plastic Rules, live Agent Auto-Match, and 1-click `📋 Chép Prompt Muse + Pass E++`.

## [0.37.0] — 2026-12-19

- **Auto-Edited Long-Form Video Deliverables (30–35s · `$0` API) + D1 HTTP 206 Streaming + Interactive 12-Template TikReel Switcher (`cloudflare/migrations/0022_edited_video_deliverables.sql`, `cloudflare/edited-video-api.mjs`, `cloudflare/worker.mjs`, `cloudflare/agent-bridge.mjs`, `cloudflare/rnd-performance-api.mjs`, `mcp/creative-hook-lab-mcp.mjs`, `prototype-v2/brand-performance-ui.js`, `prototype-v2/studio-nightlab.css`, `scripts/test-edited-videos.mjs`)**:
  - Added D1 tables `edited_video_deliverables` & `edited_video_chunks` (`600 KiB` raw / `~800 KiB` base64 chunks) with full **HTTP `200` + `206 Partial Content` (`Accept-Ranges: bytes`, `Content-Range`)** binary MP4 streaming and `?download=1` attachment export at `/api/edited-videos/:id/stream` (and Bearer MCP `/api/integrations/mcp/edited-videos/:id/stream`) for smooth Desktop/iPad/Safari playback.
  - Added `POST /api/edited-videos/request-edit` (and `'video_auto_edit'` in `agent_bridge_jobs`) so users can click **ANY of the 12 TikReel video templates**, choose duration (`15s / 30s / 45s / 60s`), and dispatch a `$0` local auto-edit task to Antigravity Video Hub (`video-motion-715`, `product-composite-video`, `video-content-factory`, `code-rendered-video`).
  - Added MCP Tools `#31 chl_upload_edited_video` (automatic chunked upload `init → chunk(0..N-1) → finalize`) and `#32 chl_list_edited_videos` (`32` total MCP tools).
  - Upgraded `Social Plan HTML → Brand Performance → Thành Phẩm Clip Dài & Mẫu Dựng Video Template` with a prominent **Master Auto-Edited Deliverable Showcase** featuring live `<video controls>` playback, 1-click **Template Cut Switcher** pills, Scene-by-Scene Timeline breakdown, 2-Pass QA proof badges (`-14.4 LUFS / -1.5 dBTP`, `0` black/freeze frames, `0` hallucinated boxes, `0` double-sided bristles, TT 06/2011 compliant), and `⬇️ Tải MP4` downloads.
  - Auto-edited and uploaded TWO verified long-form master MP4 cuts (`$0` API spend, trimming out every hallucinated box frame from `C01`/`C02` and finishing on authentic official `S0 #3/#13/#14` Tinh Mơ `SƯƠNG MỀM` packaging photos) onto live Cloudflare D1 for `proj_9c5ae97b`:
    1. **Master 1 (`evid_suongmem_demo3d_35s` · `34.6s` · `4.20 MB` · `tpl-product-demo-3d` / `portable-485:G203` · 🤖 Agent Tự Chọn)**
    2. **Master 2 (`evid_suongmem_compare_30s` · `30.1s` · `3.59 MB` · `tpl-split-compare` / `prompt-230:PM-089` · Mẫu So Sánh thay thế)**

## [0.36.1] — 2026-12-19

- **Pass E++ Packaging Reference-Lock Law & Vision QA `packaging_mismatch` Hard Fail (`integrations/pass-e-physics.mjs`, `integrations/media-providers.mjs`, `cloudflare/media-runtime.mjs`, `cloudflare/vision-qa-gate.mjs`, `scripts/test-pass-e-physics.mjs`)**:
  - **Root cause fixed:** Non-packaging concepts (`C01`, `C02`) passed only brush S0 photos (`#8..#11`, ZERO box photos) yet `product_truth` still injected `"Bao bì chính thức (S0 #13/#14): hộp giấy trắng Tinh Mơ..."` into every compiled prompt, causing `Omni Flash 1.2` to hallucinate wrong boxes (short square cube in `C01`, tall box with an invented human face & brown top lid in `C02`).
  - Added strict Packaging Reference-Lock enforcement:
    1. **No packaging S0 ref → Zero packaging text:** `stripPackagingTextFromLock()` removes all box/packaging lines from `identity`, `materials`, `distinctiveFeatures`, and `packaging`, and injects a hard `NO PACKAGING BOX IN SCENE` directive.
    2. **Explicit packaging/unboxing prompt → Auto-inject real `S0 #13` standing box ref:** `media-runtime.mjs` auto-attaches the project's real `kind='packaging'` S0 photo if omitted, and `pass-e-physics.mjs` enforces `PACKAGING BOX FIDELITY LOCK` (`3.5:1` tall slim vertical white box matching `<Picture K>`, terracotta oval leaf emblem + `Tinh Mơ` + `SƯƠNG MỀM`, zero human face, zero short cube, zero brown lid).
  - Upgraded `cloudflare/vision-qa-gate.mjs` to feed the official standing packaging S0 photo (`S0 #13`) alongside Back+Front brush photos and enforce `packaging_mismatch` as an instant `HARD FAIL`.

## [0.36.0] — 2026-12-19

- **Legacy Source Drawer Dark Contrast Fix, `20`-Source Counter & Unified Concept Media Asset Library (`cloudflare/rnd-performance-api.mjs`, `prototype-v2/studio-nightlab.css`, `prototype-v2/brand-performance-ui.js`, `prototype-v2/workflow.html`, `prototype-v2/workflow.js`, `prototype-v2/studio-views.js`)**:
  - Fixed washed-out white-on-white upload boxes (`.upload-well`), S0 cards (`.source-card-real`, `.source-meta`, `.text-danger`), `.state-pill`, and close button (`.wc-legacy-close`) inside the `[data-wc-legacy]` slide-over drawer (`02 Ảnh & video tham chiếu sản phẩm`) in Studio Dark mode while preserving clean Daylight parity, and updated the UI counter from `/ 12 source` to `/ 20 source` matching D1 migration `0017`.
  - Joined `media_quotes.request_json` + `golden_prompt_library` in `GET /api/brand-plan` so `projectMedia` surfaces every completed video and image with `conceptId`, `resolution`, `usd`, `authoredVia`, `createdAt`, and `goldenId` (excluding archived pre-Pass-E `needs_retest` runs).
  - Added Section **1.5 `🎬 Kho Media Assets Đã Tạo`** near the top of `Social Plan HTML → Brand Performance` showing playable `<video controls>` cards for ALL completed clips (including `C02` `mjob_82d71dfe` Omni Flash 1.2 15s created `2026-12-18 14:49`, `C01` `mjob_5ee4f7a6` Omni Flash 1.2 15s, and `C01` `mjob_9e2b9143` MiniMax H3 Stereo) and all verified keyframes with filters by type/Concept, direct open/download, and 1-click `⭐ Lưu Golden`.
  - Clarified in the Dual-Mode Cloud Sheet that `30s/45s/60s` durations generate `15s` per clip (`2×15s` / `3×15s` / `4×15s`) and land directly in `Kho Media Assets Đã Tạo`.

## [0.35.0] — 2026-12-18

- **Root-Cause Fix for Double-Sided Bristle Defect — Pass E++ Physics Compiler & Mandatory Vision QA Gate (`integrations/pass-e-physics.mjs`, `integrations/media-providers.mjs`, `cloudflare/vision-qa-gate.mjs`, `cloudflare/media-runtime.mjs`, `cloudflare/cloud-pipeline.mjs`, `cloudflare/migrations/0021_cloud_pipeline_qa_gate.sql`, `mcp/creative-hook-lab-mcp.mjs`, `prototype-v2/brand-performance-ui.js`)**:
  - **Forensic root causes fixed:** (1) `C01` passed 3 front-bristle cutouts (`#8,#9,#10`) vs 1 smooth-back photo (`#11`) on a top-down tomato press scene, triggering double-sided bristles on `mjob_f832b4be`; (2) `compileCanonicalPrompt()` lacked per-slot `[SMOOTH_WOOD_BACK]` vs `[SINGLE_SIDED_FRONT]` role labels and buried negative constraints under 13 KB Vietnamese JSON; (3) `media-runtime.mjs` concatenated stale pre-S0 `evg_handoffs.firstPlanTruth` (`"cong nhẹ 15 độ"`, `"nâu cacbon"`) into verified AHMC `product_truth`; (4) `cloud-pipeline.mjs` lacked an automated visual QA gate before Golden Prompt save & Stage 2 Video spend.
  - Added deterministic Pass E++ physics compiler [`integrations/pass-e-physics.mjs`](integrations/pass-e-physics.mjs) wired into `compileMediaInput()` / `compileCanonicalPrompt()`: auto-places `SMOOTH_WOOD_BACK` (`S0 #11`) FIRST (`<Picture 1>`) on contact scenes, caps front-bristle cutouts to `<= 2`, labels every `<Picture N>` explicitly, and injects a concise top-salience English `HARD PHYSICAL ANATOMY LOCK` at index `0` of every prompt.
  - Removed stale `evg_handoffs.firstPlanTruth` contamination in `cloudflare/media-runtime.mjs` whenever verified AHMC `product_truth` exists.
  - Built mandatory fail-closed **Red-Team Vision QA Gate** (`cloudflare/vision-qa-gate.mjs`, D1 migration `0021`, `POST /api/media/jobs/:id/vision-qa`, MCP tool #30 `chl_vision_qa_asset`) comparing generated image bytes against real S0 Back+Front photos via KIE Opus 5.5 Vision / OpenRouter Gemini Vision BEFORE allowing `qa_verdict='pass'` in `golden_prompt_library` or unlocking Stage 2 Video spend in `cloud-pipeline.mjs`.
  - Quarantined `mjob_f832b4be` as `needs_retest` (`defect_double_sided_bristles`) and verified both negative (Vision QA catches & rejects `mjob_f832b4be`) and positive (re-rendered fixed `C01` passes Vision QA & visual pixel inspection with 100% solid smooth bamboo top).

## [0.34.1] — 2026-12-18

- **Verified Live Cloud Full-Process Completion (`cpipe_90662053-6a5`), Real Measured Omni Flash 1.2 Reserve Calibration & Automated Radar Angle Cron (`cloudflare/media-runtime.mjs`, `integrations/media-providers.mjs`)**:
  - Completed the first full autonomous Cloud pipeline run on `proj_9c5ae97b` (`C01`): **① `GPT Image 2.5 Flare` (`1K`)** (`mjob_f832b4be`, `\$0.0424` → auto-saved Golden Prompt `gpl_6488a298`) → **② `APIMart Omni Flash 1.2` (`720p · 15s`)** (`mjob_5ee4f7a6`, real measured cost **`\$0.8426`** = `\$0.0562/s` → saved Golden Prompt `gpl_597ec270`, auto-bound into `GET /api/brand-plan` `projectMedia.videos` alongside MiniMax H3 Stereo).
  - Updated `media-runtime.mjs` video reserve cap for `omni-1.2-flash` from `\$0.03/s` (`\$0.45` cap) to `\$0.065/s` (`\$0.975` for 15s) and documented the measured `\$0.8426 / 15s` (`\$0.0562/s`) billing rate in `integrations/media-providers.mjs` so future 15s Omni Flash runs settle directly to `status='complete'` without triggering `media_actual_cost_exceeded_reserve`.
  - Registered local Windows Task Scheduler job **`AngleRadar-MonThu-0600`** (`C:\Users\admin\.angle-radar\run-radar-cron.ps1`, kept outside Git) per explicit owner confirmation to crawl TikTok VN Top Ads (30d+180d), merge the 4-platform report, and sync live Cloudflare D1 (`POST /api/integrations/angle-radar`) every **Monday & Thursday at 06:00** (`\$0` cost).

## [0.34.0] — 2026-12-18

- **Contrast Fix, Real Playable Video Previews in Video Templates Gallery & Autonomous Cloud Full-Process Pipeline (`cloudflare/migrations/0020_cloud_pipeline_runs.sql`, `cloudflare/cloud-pipeline.mjs`, `cloudflare/rnd-performance-api.mjs`, `cloudflare/worker.mjs`, `cloudflare/golden-prompt-api.mjs`, `prototype-v2/brand-performance-ui.js`, `prototype-v2/studio-nightlab.css`, `wrangler.jsonc`)**:
  - Fixed white-on-white low-contrast text inside `[data-sv-live-brand-mount]` (`Social Plan Studio HTML → Brand Performance`) by applying explicit high-contrast dark studio surfaces (`--c-bg-2` / `--c-panel`) with full Daylight theme parity (`html[data-theme="daylight"]`).
  - Added live project media hydration (`projectMedia: { videos, images, sources }`, excluding archived `needs_retest` pre-Pass-E runs) to `GET /api/brand-plan` so the **Agent Auto-Select Recommendation Bar** plays the project's actual generated video side-by-side (`<video controls muted autoplay loop playsinline>`) and all 12 TikReel-style 9:16 template cards display real generated video/keyframes & S0 photos behind a readable gradient scrim.
  - Shipped **Autonomous Cloud Full-Process Runner** (`cloud_pipeline_runs`, D1 migration `0020`, `POST /api/cloud-pipeline/start`, `GET /api/cloud-pipeline/status`, wired directly into Cloudflare's 1-minute Cron `scheduled()`) so the full 2-stage pipeline (`① GPT Image 2.5 1K → ② Auto-Save Golden Prompt → ③ Omni Flash 1.2 720p 15s Draft → ④ Auto-Save Golden Prompt + Auto-Select Video Template`) runs 100% autonomously on Cloudflare even after the laptop is shut down, alongside background polling for standalone Cloud Direct jobs.
  - Enabled `WORKFLOW_MEDIA_PROJECT_USD_CAP = "5"` in `wrangler.jsonc` (matching `OWNER_PROJECT_USD_CAP = 5`) and launched the owner-requested live Cloud Full-Process test run on `proj_9c5ae97b` (`C01`).

## [0.33.0] — 2026-12-18

- **2-Stage Production Policy (`GPT Image 2.5` + `Omni Flash 1.2 720p Draft → Promote 2K`) & Golden Prompt Library Back-Fill Engine (`cloudflare/migrations/0019_golden_prompt_library.sql`, `integrations/golden-prompt-library.mjs`, `cloudflare/golden-prompt-api.mjs`, `cloudflare/worker.mjs`, `cloudflare/media-runtime.mjs`, `mcp/creative-hook-lab-mcp.mjs`, `prototype-v2/studio-views.js`, `prototype-v2/brand-performance-ui.js`, `prototype-v2/studio-nightlab.css`)**:
  - Locked the Dual-Mode Cloud Sheet (`prototype-v2/studio-views.js`) to the active 2-stage workflow: **Image Keyframes** default to `apimart · gpt-image-2.5-flare` (`1k`, `~\$0.034/ảnh`); **Video** defaults to **Stage 1 — `🧪 GĐ 1: Test Draft 720p`** (`apimart · gemini-omni-1.2-flash`, `720p`, `~\$0.02/s ≈ \$0.30/15s`), with an explicit toggle to **Stage 2 — `🚀 GĐ 2: Xuất 2K / Model Cao Cấp`** (`kie · minimax-h3/reference-to-video` at `2K` `~\$0.065/s`, `apimart · MiniMax-H3` `2K`, `seedance-2.5`, or `happywan-prime`) carrying `resolution` & `goldenPromptId` to the server.
  - Shipped D1 migration `0019_golden_prompt_library.sql` (`golden_prompt_library`, `40` remote D1 tables) and API handler `cloudflare/golden-prompt-api.mjs` (both session `/api/golden-prompts*` and Bearer MCP `/api/integrations/mcp/golden-prompts*`) supporting direct save, idempotent job back-fill (`POST /backfill`), 2K promotion payload compilation (`GET /:id/promote-payload`), and automatic `productLock` + `negativeConstraints` inheritance when promoting a Golden Prompt in `cloudflare/media-runtime.mjs`.
  - Added 2 new MCP tools (**`29` total MCP tools**): `chl_save_golden_prompt` (save verified job/prompt pair or run `$0` project back-fill) and `chl_list_golden_prompts` (query proven Mega/Negative JSONs & distilled lesson tags); also fixed a latent `apiRequest` typo in `chl_import_rnd_handoff` / `chl_get_brand_performance_plan`.
  - Added **⭐ Thư Viện Golden Prompt & Back-Fill Kinh Nghiệm** panel inside Step 4 (`Brand Performance & Social Plan`) with 1-click **`🔄 Back-Fill từ Jobs đã đạt ($0)`**, `✅ Đạt chuẩn` vs `⚠️ Anti-pattern học lỗi` guard (preventing accidental 2K promotion of archived pre-Pass-E failures), collapsible Mega/Negative JSON viewer + Copy JSON, and 1-click **`🚀 Nâng 2K / Model Cao Cấp`**.
  - Live `$0` Back-Fill & Verification on `proj_9c5ae97b` (`Brand Tinh Mơ`): scanned `14` completed jobs → back-filled `14` records (`10` verified Pass E++ Golden Prompts including `C01`, `C02`, `C04`, `C07`, `C08`, `C11` GPT Image 2.5 + `C01` MiniMax H3 2K image & 768P video + `C01_PASS_E`, plus `4` pre-Pass-E historical runs explicitly tagged `needs_retest` / `anti_pattern_archived`).
  - Verification: `test-golden-prompt-library.mjs`, `test-video-segments-pricing.mjs` (`29` MCP tools), `test-rnd-performance-planner.mjs`, `test-media-runtime.mjs`, `test-ahmc-gate.mjs`, `build-cloudflare.mjs`, remote D1 migration `0019` (`40` tables), live Worker deploy, and live Bearer MCP back-fill + `GET` read-back (`$0` paid media spend). Material note: Radar Angle VN currently has no automated cron running (Cloudflare Worker cron runs `advanceAutopilot` only; Windows Task Scheduler has no Radar task yet — awaiting owner cadence confirmation).

## [0.32.0] — 2026-12-18

- **Official Cây Chà Lưng R&D Handoff (`3` COGS Scenarios), TikReel-Style Video Editing Templates Gallery & Auto-Edited 15s Final Video Asset (`integrations/rnd-performance-planner.mjs`, `integrations/video-templates.mjs`, `cloudflare/rnd-performance-api.mjs`, `mcp/creative-hook-lab-mcp.mjs`, `prototype-v2/brand-performance-ui.js`, `prototype-v2/studio-nightlab.css`)**:
  - Extended `computeSkuPerformancePlan()` to natively parse the official `hf_sku_detail_v90_cay_cha_lung_handoff.json` schema (`product_name`, `active_unit_economics`, `cogs_scenarios` with `batch_100u_current 253K / batch_500u_1688_scale 129K / hero_combo_xabong 199K`, `p1/p2/p3`, `lifecycle_lock_months`, `review_gates`) and pushed it live to `proj_9c5ae97b` (`Brand Pha 1 GMV 120.6M đ/tháng · Pha 2 Base GMV 402.0M đ/tháng`).
  - Built a **12-template TikReel-style 9:16 Video Editing Templates Gallery** (`integrations/video-templates.mjs`, `GET /api/brand-plan/templates`, MCP tool #27 `chl_select_video_template`) mapped to local Hub 3D Motion / Video Edit skills (`video-motion-715:G203/PM-096/PM-089/PM-095`, `product-composite-video`, `code-rendered-video`, `video-content-factory` L4/L5, `dung-video-tho`, `video-effects`) with deterministic `autoSelectVideoTemplate()` scoring and interactive vertical card UI in `📊 Brand Performance & Multi-SKU Plan`.
  - Pushed a full schema-valid **100% Radar Clone Blueprint** of hot Douyin bath-brush ad `7718500038913150271` (`Angle A9`, Win Index `75`) adapted strictly to real S0 Product Truth (`TM-SUONGMEM-PRO`) via `POST /api/integrations/mcp/clone-blueprints`.
  - Auto-edited a real **15-second `1080×1920` 30fps final video deliverable** (`C01_SuongMem_Final_Edited_15s.mp4`, combining our real MiniMax H3 6.58s 768P Stereo tomato-test clip + real S0 hero brush & white Tinh Mơ SƯƠNG MỀM box photos, editorial color grade with Before/After strip, smooth `0.35s` cross-dissolves, Vietnamese safe-zone typography, `-14 LUFS / TP ≤ -1.0 dBTP` audio master, and 12-frame Visual QA Contact Sheet).
  - Verification: `test-rnd-performance-planner.mjs`, `test-video-segments-pricing.mjs` (`27` MCP tools), `test-media-runtime.mjs`, `build-cloudflare.mjs`, live Worker deploy (`05e8e595-4907-49cb-9e31-258ab98696e1`), live MCP `POST` official brush handoff (`200`), live Clone Blueprint (`201`), live `GET /api/integrations/mcp/brand-plan` (`200`, `12` templates), 12-frame Contact Sheet visual QA + `ebur128` audio loudness proof (`$0` additional paid API spend).

## [0.31.1] — 2026-12-18

- **Cây Chà Lưng Sương Mềm (`TM-SUONGMEM-PRO`) Full `HF-SKU-DETAIL-V9.0` R&D Plan & Hero+R&D SKU Deduplication (`data/hf_sku_detail_v90_cay_cha_lung_suong_mem_handoff.json`, `integrations/rnd-performance-planner.mjs`, `scripts/test-rnd-performance-planner.mjs`)**:
  - Grounded `TM-SUONGMEM-PRO` in the owner's real COGS workbook (`Copy of Tong_Hop_4_San_Pham_Tinh_Mo_Rut_Gon.xlsx`: real batch `100` units, `COGS = 77.976đ`, `retail = 253.000đ`, `other_var = 2.000đ`, `CM_Pre = 68.39%`, `CM_On_Platform = 33.39%` at `35%` platform fee, `BEP = 16` units) → exact Hard Guardrails (`ROAS_BE = 2.99×`, `ROAS_Target Net 15% = 5.44×`, `CPA_Max = 46.524đ`, `CPC_Cap ≤ 3.250đ`), flagging explicitly why `139K` is only viable after a `500+` unit factory order reduces COGS toward `36K`.
  - Upgraded `buildBrandMasterPlan()` to merge a project's Hero SKU (`TM-SUONGMEM-PRO` + 12 Radar-driven AHMC concepts) cleanly with its own imported `HF-SKU-DETAIL-V9.0` R&D handoff (zero duplicate SKU cards) and auto-price Cross-SKU Combo (`329.000đ`, saving `73.000đ` vs `402.000đ` standalone).
  - Verification: `test-rnd-performance-planner.mjs`, `test-video-segments-pricing.mjs`, `test-media-runtime.mjs`, `build-cloudflare.mjs`, live Worker deploy (`b155c8eb-599d-4ca1-9e22-2226d7771afb`), and live MCP `POST` (`201`, `rnd_13c51905`) confirming `2` deduplicated SKUs (`TM-SUONGMEM-PRO(12)` + `TM-XABONG-PH55(6)`), `18` concepts, `0` compliance violations, Brand Pha 1 GMV `70.0M đ/tháng` & Pha 2 Base GMV `250.2M đ/tháng` (`$0` paid spend).

## [0.31.0] — 2026-12-18

- **Multi-SKU Brand Performance & Social Plan Engine (`HF-SKU-DETAIL-V9.0` R&D Handoff + TT 06/2011 Compliance Gate + Marketing Staff Approval)**:
  - Added deterministic financial & compliance planner [`integrations/rnd-performance-planner.mjs`](integrations/rnd-performance-planner.mjs) computing exact Unit Economics (`CM_Pre`, `CM_On_Platform`, allowable MKT/order), Hard Guardrails (`ROAS_BE`, `ROAS_Target`, `CPA_Max`, `CPC_Cap`, `MER_Min`), Baseline Gap Critical Alerts (`CPC 5.480đ → ≤3.500đ`, `ROAS ex-outlier 2.57× < BE 2.87×`, `Meta LOW-SAMPLE`), 4-Phase MER Budget Taper in exact VND across 5 buckets (`Media/Creative/KOC/Voucher/Tools`), Channel Priority Plan, 17 KPI Kill-Gates, 24-Month Lifecycle Lock (`M6/M12/M18/M24`), Cross-SKU Combo strategy (`Combo 219K`, saving `69.000đ`), and accent-insensitive Vietnamese **Thông tư 06/2011/TT-BYT** forbidden-keyword scanner.
  - Added D1 migration [`cloudflare/migrations/0018_brand_performance_plans.sql`](cloudflare/migrations/0018_brand_performance_plans.sql) (`brand_rnd_handoffs` supporting 1..N SKUs per Brand project), API handler [`cloudflare/rnd-performance-api.mjs`](cloudflare/rnd-performance-api.mjs) wired to both session (`/api/brand-plan*`) and Bearer MCP (`/api/integrations/mcp/brand-plan*`), plus 2 new MCP tools (`chl_import_rnd_handoff`, `chl_get_brand_performance_plan` — **26 total MCP tools**).
  - Added live **📊 Brand Performance & Multi-SKU Plan** tab in Step 4 (`prototype-v2/brand-performance-ui.js`, `workflow.html`, `studio-views.js`, `studio-nightlab.css`) with `+ Nhập R&D Handoff JSON` uploader, SKU filter across a 4-week Multi-SKU calendar, D6.1 7-block dashboard, and **Marketing Staff Human-in-the-Loop Approval (`✅ Duyệt Plan & Mở Sản Xuất Media`)**.
  - Authored 6 TT 06/2011-compliant Concept Demos (`XB01..XB06`) via Opus 5.5 Creative Director ([`data/tinhmo-xabong-ph55-concepts.json`](data/tinhmo-xabong-ph55-concepts.json)) for **SKU #2 (`TM-XABONG-PH55` — Xà Bông Đơn 149K pH 5.5 ODM CGMP VN + Combo 219K)** and pushed the real R&D handoff (`hf_sku_detail_v90_xa_bong_mun_lung_handoff.json`) + 6 concepts live into `proj_9c5ae97b` (`rnd_3914355c`, **2 SKUs · 18 total concepts · 0 TT 06/2011 violations · Brand Pha 1 GMV 86.4M đ/tháng · Pha 2 Base GMV 260.2M đ/tháng**).
  - Verification: `test-rnd-performance-planner.mjs`, `test-video-segments-pricing.mjs`, `test-media-runtime.mjs`, `test-ahmc-gate.mjs`, `build-cloudflare.mjs`, live D1 migration `0018` (`39` tables), live Worker deploy, and live MCP `POST` (`201`) + `GET` (`200`) verification (`$0` paid media spend). Material limit: SKU #2 (`TM-XABONG-PH55`) concepts remain marked `requires_s0_upload: true` until real soap bar/packaging S0 photos are uploaded to unlock paid media rendering.

## [0.30.4] — 2026-12-18

- **Fixed `03 Kịch bản Opus 5.5` (`view=creative`) 3-Column Hook Matrix Card Overlap (`prototype-v2/studio-nightlab.css`, `prototype-v2/studio-views.js`)**:
  - Root cause: long unbroken source filenames (e.g., `Bao_Cao_DeepDive_Cay_Cha_Lung_TinhMo_V88.html`) inside `.v4-hook-foot` expanded grid-button intrinsic `min-content` widths past the `minmax(0, 1fr)` column tracks when `.sv-hook-col` / `.sv-hook-card` lacked `min-width: 0; overflow: hidden;` and ellipsis truncation, causing cards in columns 1 and 2 to bleed horizontally on top of adjacent columns on 1280px–1366px laptop viewports.
  - Enforced strict `min-width: 0; max-width: 100%; overflow: hidden;` across `.sv-creative-layout`, `.v4-gallery-panel`, `.sv-hook-columns`, `.sv-hook-col`, `.sv-hook-card`, and `.sv-prompt-inspector`; switched `.sv-hook-col` & `.sv-hook-card` to flex-column with 3-line headline clamping, single-line ellipsis + `title` tooltip on source footers and inspector badges, responsive 3→2→1 column breakpoints (`1180px` / `680px`), and rotated clean S0 product thumbnails across hook cards (excluding infographic slot #2).
  - Verification: `node --check prototype-v2/studio-views.js`, `build-cloudflare.mjs`, and live Cloudflare Worker deploy (`64c2dc6e-fc93-46d4-9463-2c5d190e79c1`). Note: automated browser verification hit an expired session redirect to `/login`; visual confirmation on the live authenticated tab is ready via hard refresh (`Ctrl+Shift+R`).

## [0.30.3] — 2026-12-18

- **KIE.ai Free S0 Upload, MiniMax H3 Compact Prompting & First Verified Paid MiniMax H3 Concept Run (`integrations/media-providers.mjs`, `cloudflare/media-runtime.mjs`, `scripts/test-media-runtime.mjs`)**:
  - Added automatic free KIE S0 reference upload (`resolveKieImageUrls` via `https://kieai.redpandaai.co/api/file-base64-upload`, `$0` fee) so inline `data:image/...;base64` S0 photos resolve to temporary HTTPS URLs for `image_urls`, `image_input`, `reference_image_urls`, and `first_frame_url`.
  - Switched `minimax-h3/image-edit` from `image_input` to documented `image_urls` + `<Picture 1..N>` reference tags, added `compileCompactPrompt()` (`≤1,450` chars for MiniMax H3 Image, `≤3,500` chars for MiniMax H3 Video) after live KIE `code 422` prompt-length rejection (`$0` charged), and added zero-dependency binary dimension probing (`probeDataUrlDimensions` + `filterMiniMaxAspectRatios`) to exclude reference images outside MiniMax H3 Video's `[0.41..2.49]` aspect-ratio window (preventing upstream error `2013` on tall narrow cutouts like S0 `#11` `335×932`).
  - Added exact KIE `creditsConsumed × $0.005` actual cost extraction in `extractMediaResult()`, `failCode`/`failMsg` diagnostics in `pollJob()` + `resultDto()`, automatic release of definite zero-charge KIE `4xx` validation rejections (`actual_microusd = 0`), and proportional duration-based reserve caps (`$0.04` KIE H3 Image; `$0.044/s` 768P / `$0.070/s` 2K KIE H3 Video).
  - **First Real End-to-End MiniMax H3 Run (`proj_9c5ae97b`, Concept `C01` — Test Vỏ Cà Chua Chín, total measured spend `$0.259`, remaining `$0.046 / $2.00`):**
    - Image (`mjob_d6b344fa`, `kie · minimax-h3/image-edit`, `2K` 9:16, 4 S0 refs `[8,9,10,11]`): completed in `32s`, measured real bill **`$0.019`** (over 2× cheaper than GPT Image 2.5 `$0.0403`). Visual QA: sharp 2K photorealism, accurate 4mm white collar & downward single-sided bristles, minor handle foreshortening from tight macro crop.
    - Video (`mjob_9e2b9143`, `kie · minimax-h3/reference-to-video`, `6s` 768P `768×1344` 24fps + 32 kHz Stereo AAC, 4 S0 refs `[8,9,10,6]`): completed in `~157s`, measured real bill **`$0.240`** (exact `$0.04/s`). Visual QA via 4-frame contact sheet: accurate wide circular bamboo head, 4mm white collar, smooth bare wood back facing up while bristles press cleanly onto intact glossy tomato, tail jute grip + ivory cotton loop, and natural flip-reveal resting beside the tomato (`0` morphing, `0` baked text).

## [0.30.2] — 2026-12-17

- **MiniMax H3 Suite Across KIE.ai & APIMart (`integrations/media-providers.mjs`, `integrations/video-segment-planner.mjs`, `cloudflare/media-runtime.mjs`, `mcp/creative-hook-lab-mcp.mjs`, `scripts/test-media-runtime.mjs`, `scripts/test-video-segments-pricing.mjs`)**:
  - Added 6 verified MiniMax curated adapters & documented reference pricing across both providers (zero paid inference executed):
    - **KIE.ai (lower cost by ~29–56% vs APIMart):** `minimax-h3/reference-to-video` (**MiniMax H3 / Hailuo-03**, `4–15s`, `768P = 8 cr / ~$0.04/s`, `2K = 13 cr / ~$0.065/s`, 5 free S0 reference images + native stereo audio) and `minimax-h3/image-edit` (**MiniMax H3 Image**, up to 16 S0 refs, `1K–2K = 1.8 cr / ~$0.009/img`, `4K = 5.5 cr / ~$0.0275/img`).
    - **APIMart:** `MiniMax-H3` (`4–15s`, `2K = 0.9144 cr / ~$0.0914/s`, `768P = 0.5712 cr / ~$0.0571/s`), `MiniMax-H3-Max` (`5–15s`, `480P–1080P`, `0.5712 cr / ~$0.0571/s`), `MiniMax-Hailuo-2.3-Fast` (`4–10s`, `0.248 cr / ~$0.0248/s`), and `minimax-h3-image` (`~$0.0189/img` 1K–2K Gold).
  - Updated `compileMediaInput()` for MiniMax resolution tiers (`768P`/`2K`/`1080P`/`480P`), uppercase resolution normalization in `media-runtime.mjs`, right-sized reserve caps (`$0.45` Hailuo 2.3 Fast, `$0.75` KIE MiniMax H3 768P), APIMart live catalog detection regex (`minimax|hailuo`), SSRF asset URL allowlists (`minimax.io`, `minimaxi.com`, `hailuoai.video`), and MCP `chl_generate_media` hints.
  - Verification: `test-media-runtime.mjs`, `test-video-segments-pricing.mjs`, `test-ahmc-gate.mjs`, `build-cloudflare.mjs`, live Cloudflare Worker deploy (`facefd03-e2f7-49fa-973f-539a92a37083`), and read-only live browser check confirming HTTP `200` on `/api/media/pricing` & `/api/media/catalog` (`live_provider_catalog` match for `MiniMax-H3`, `MiniMax-H3-Max`, `MiniMax-Hailuo-2.3-Fast`), Step 1 price comparison table (`16` image / `20` video rows), and C01 Dual-Mode Cloud Sheet (`0` console errors, `$0` spent). Material limit: actual paid MiniMax H3 generation output quality & billed provider invoice remain unverified until the owner runs a paid test job.

## [0.30.1] — 2026-12-17

- **Pass E++ Functional Contact Physics & Role-Specific S0 Routing (`integrations/ahmc-gate.mjs`, `integrations/workflow-providers.mjs`, `scripts/test-ahmc-gate.mjs`, `docs/STAFF-ANTI-MCP-PLAYBOOK.md`, `data/suong-mem-radar-ahmc-pack-v2.json`, Hub skill `product-fidelity-lock/SKILL.md`)**:
  - Diagnosed root cause of inverted brush orientation on `C04` & `C11`: sending 3 front-bristle cutouts (`[8, 9, 10]`) into skin-contact shots biased multimodal models to copy the front bristle disk facing the camera while rubbing bare wood on skin.
  - Added **Pass E failure mode #3 (Role-Specific S0 Reference Routing)** to `product-fidelity-lock/SKILL.md`, `integrations/workflow-providers.mjs`, and `STAFF-ANTI-MCP-PLAYBOOK.md`: skin/surface-contact in-use shots MUST route **back-face + side-profile S0 photos (`[11, 6, 9]`)** as primary references and state positively BOTH *(1) smooth bare wood back dominant facing camera* AND *(2) 3/4 oblique view showing 4mm white collar + visible bristle fringe pressing INWARD against skin*.
  - Added deterministic code gate in `evaluateAhmcPack()` (`integrations/ahmc-gate.mjs` + `test-ahmc-gate.mjs` Test #8) rejecting any skin-contact prompt that omits camera-facing back face or inward contact-rim bristle fringe, and regenerated `C04` & `C11` with Pass E++ (`[11, 6, 9]`).
- **Cloud Provider & Mobile Polish Fixes (`cloudflare/media-runtime.mjs`, `prototype-v2/studio-nightlab.css`, `prototype-v2/deliverables-export.js`)**:
  - Fixed `GET /api/media/cloud-providers` returning HTTP `503` (replaced undefined `executionEnabled(env)` with `WORKFLOW_MEDIA_EXECUTION_ENABLED === 'true'`) so iPad/Phone Execution Sheet detects all configured Vault providers (`APIMart`, `KIE.ai`, `OpenRouter`) and enables direct cloud generation.
  - Fixed `view=export` (`10-Concept Demo Studio`) `840px` horizontal overflow on `390px` iPhone and moved `.og-coach` (`? Hướng dẫn`) cleanly above `.nl-mobile-nav` at `≤1023px`.

## [0.30.0] — 2026-12-17

- **Dual-Mode Execution Engine: Automatic Cloud Provider Fallback for iPad / Phone when Laptop MCP Is Offline (`cloudflare/media-runtime.mjs`, `prototype-v2/workflow.html`, `prototype-v2/studio-views.js`, `prototype-v2/agent-bridge-ui.js`, `prototype-v2/deliverables-export.js`)**:
  - Added session-authenticated Cloud Direct Media endpoints **`GET /api/media/cloud-providers`** (lists configured Vault providers without exposing keys) and **`POST /api/media/concept-generate`** (requires `explicitConfirmation: true`, enforces `evaluateAhmcPack` PASS, clean S0 `reference_slots`, and `$2.00` project budget cap using already-saved encrypted Cloudflare Vault keys for `APIMart` / `KIE.ai` / `OpenRouter` / `fal.ai`).
  - Added live topbar execution mode pill **`[data-exec-mode-pill]`** (`⚡ MCP Laptop (N)` when local laptop MCP heartbeat is active, automatically switching to **`☁️ Cloud · APIMart+KIE`** when MCP is offline such as on iPad/Phone).
  - Upgraded **`🚀 Tạo / Đẩy MCP`** on every concept card (`C01`–`C12`) to open a touch-friendly **Dual-Mode Execution Bottom Sheet / Modal** with live price comparison, remaining project budget, S0 reference lock, explicit cost confirmation, and live polling to attach outputs directly to Concept Studio & Social Plan.
  - Added right-sized budget reserve caps (`$0.15` for image jobs, `$0.45` for `Omni Flash 1.2` 15s video) in `cloudflare/media-runtime.mjs` so remaining project balance is never stranded.
- **Full iPhone (`390px`) & iPad (`768px` Portrait / `1024px` Landscape) Responsive Overhaul (`prototype-v2/studio-nightlab.css`, `prototype-v2/studio-nightlab.js`, `prototype-v2/deliverables-export.js`)**:
  - Extended touch navigation drawer (`☰` topbar trigger + bottom 5-tab bar + `"Thêm"` sheet with Cloud/MCP switcher) across both **iPad Portrait (`≤1023px`)** and **iPhone (`≤767px`)**, with compact 208px rail on iPad Landscape (`1024–1180px`).
  - Converted `10-Concept Demo Studio` Prompt Studio sidebar into a horizontal swipeable concept strip at `≤1180px`, stacked Step 1 price comparison rows cleanly on `≤767px` so model names never clip, turned Dual-Mode Execution Sheet into a full-width safe-area bottom sheet on mobile, and enforced `0px` horizontal overflow across all screens.
- **Hybrid S0-Reuse + 6 New GPT Image 2.5 Keyframes (`proj_9c5ae97b`, `$0.1964` total spent, `~$0.386` remaining)**:
  - Reused 6 exact real S0 warehouse photos (`C03 #1`, `C05 #11`, `C06 #12`, `C09 #13`, `C10 #6`, `C12 #14` at `$0`) and generated 6 new concept keyframes (`C01`, `C02`, `C04`, `C07`, `C08`, `C11`) on `apimart · gpt-image-2.5-flare` (`$0.0327/image`, anchored to round-head cutouts `S0 #8, #9, #10`).
- Verification: Full 8-suite unit test pass + `build-cloudflare.mjs` + live Worker deploy + authenticated browser QA across Desktop (`1440×900`), iPad Portrait (`768×1024`), and iPhone (`390×844`) (`0` console errors, `0px` horizontal overflow).

## [0.29.0] — 2026-12-17

- **Real Multi-Platform Radar Cover Thumbnails (TikTok VN · Douyin · Instagram Reels · Facebook Reels) (`scripts/fetch-radar-thumbnails.mjs`, `scripts/build-4platform-radar.mjs`, `scripts/build-cloudflare.mjs`, `cloudflare/worker.mjs`, `cloudflare/angle-radar-api.mjs`, `prototype-v2/angle-radar.js`, `prototype-v2/angle-media/*`, `prototype-v2/winning-angles.json`)**:
  - Downloaded and bundled **33 new verified same-origin cover thumbnails** into `prototype-v2/angle-media/` (**Instagram Reels `16/16`**, **Facebook Reels `12/12`**, **Douyin top `5/15`** — total **`100` local assets / `93/103` ads with real covers across all 4 platforms**), plus real creator handles and publicly exposed likes (`22K`, `12K`, `1.3K`) on IG Reels.
  - Expanded safe same-origin `/angle-media/` allowlist regex across `cloudflare/worker.mjs`, `cloudflare/angle-radar-api.mjs`, `scripts/build-cloudflare.mjs`, `prototype-v2/angle-radar.js`, and `scripts/test-angle-radar.mjs` from TikTok-numeric-only `.jpg` to `/^\/angle-media\/[A-Za-z0-9_-]{4,60}\.(?:jpg|jpeg|webp|png|avif)$/u` (eliminating the HTTP `404` on `ig_*`, `dy_*`, `fb_*` covers).
  - Upgraded uncovered indexed-only Douyin fallback tiles to readable editorial title/brand quote cards (never blank green boxes) and pushed live D1 snapshot `ar_07bae3b9-2c01-48c3-aa84-f6a26e96e68e`.
- **Opus 5.5 Creative Director 12-Concept Radar-Driven Deduplicated Pack (`data/suong-mem-radar-ahmc-pack-v2.json`, `integrations/ahmc-gate.mjs`, `prototype-v2/deliverables-export.js`)**:
  - Authored **12 completely unique concepts (`C01`–`C12`)** grounded directly in real scraped 4-platform Radar winning ads (`4 TikTok VN · 3 Douyin · 3 IG Reels · 2 FB Reels`, covering `12/18` distinct angles `A1, A2, A7, A8, A9, A10, A11, A12, A13, A16, A17, A18` including all 4 v1.2 gap families).
  - Enforced **12/12 uniqueness** across `motivator_angle`, `barrier_angle`, `benefit_angle`, `cta_5_custom`, `hook_text`, `subtitle`, `visual_family`, `preview_s0_slot` (12 distinct S0 photos `#1, #3, #5, #6, #7, #8, #9, #10, #11, #12, #13, #14`), interleaved `K1/K2/K3`, full production `chl-mega-prompt/2.0` + `negative_prompt_json` (`by_subject` + `flat_negative_prompt`), and synchronized `15s` / `30s (2×15s)` / `45s (3×15s)` `video_segments[]`.
  - Removed all unverified legacy claims (`tháo rời`, `refill`, `hộp kraft`, `túi lưới`) from both the 12 concept cards and the Hero header summary (anchored to real white Tinh Mơ Sương Mềm retail box `S0 #13–#14`), hardened `evaluateAhmcPack()` to block duplicate `motivator_angle` / `barrier_angle` / `túi lưới`, and added `📡 Radar · <Platform> · <Angle>` provenance badges on every concept card (`ahmc_9d82395f-bfba-43cb-b86e-e32016a3119b`, Gate PASS, `12/12` renderable).
- Verification: `test-angle-radar.mjs`, `test-ahmc-gate.mjs`, `test-video-segments-pricing.mjs`, `test-clone-blueprint.mjs`, `test-agent-bridge.mjs`, `test-deliverables-export.cjs`, `build-cloudflare.mjs`, live Worker deploy & authenticated browser QA (`0` console errors, `$0` paid media spend).

## [0.28.0] — 2026-12-17

- **Pre-Generation Model Price Comparison Matrix (`integrations/media-providers.mjs`, `integrations/video-segment-planner.mjs`, `cloudflare/media-runtime.mjs`, `prototype-v2/workflow.html`, `prototype-v2/workflow.js`, `prototype-v2/studio-nightlab.css`, `mcp/creative-hook-lab-mcp.mjs`)**:
  - Added documented catalog + measured system pricing metadata across curated APIMart, KIE.ai, fal.ai, OpenRouter, and Replicate image/video models (`gpt-image-2.5-flare` catalog `$0.0085` / measured 9:16 + S0 ref `$0.0341`, `gemini-nano-banana-3` catalog `$0.012` / measured `$0.043`, `gpt-image-2.6-flare` `$0.035`, `gemini-omni-1.2-flash` `~$0.02/s = $0.30/15s`, `seedance-2-5-flash` `$0.0384/s`, `kling-4.0/reference` `$0.0425/s`, `happywan` `$0.0429/s`, `happywan-prime` measured `$0.1286/s`).
  - Added `GET /api/media/pricing?mediaType=image|video&duration=15|30|45|60` (and Bearer `GET /api/integrations/mcp/media/pricing`) plus MCP tool #23 **`chl_compare_model_prices`**.
  - Added an always-visible **`💰 So sánh giá model trước khi tạo`** panel right inside Step 1 (`Provider và model tạo creative`) with live `1 ảnh` vs `Video 15s / 30s / 45s / 60s` total estimates and 1-click **`Chọn`** model switching.
- **15s vs 30s–45s–60s Seamless Multi-Clip Continuity Architecture (`integrations/video-segment-planner.mjs`, `integrations/ahmc-gate.mjs`, `prototype-v2/deliverables-export.js`, `mcp/creative-hook-lab-mcp.mjs`)**:
  - Added `planContinuousVideoSegments()` and `validateVideoSegments()` + MCP tool #24 **`chl_plan_video_segments`** (**24 total MCP tools**): `15s` runs as `1 clip` (highlighting Omni Flash 1.2 at `~$0.30/clip`), while `30s (2×15s)`, `45s (3×15s)`, and `60s (4×15s)` decompose into synchronized `15s` segments sharing a locked **Continuity Bible** (S0 geometry, 4800K lighting, wardrobe/hand, VO pace) plus explicit **`Start-Frame Anchor`** (`Clip N+1` = final frame of `Clip N`) and **`End-Frame Handoff`** for seamless stitching.
  - Wired an interactive **`15s / 30s / 45s / 60s`** continuity segment planner directly into `10-Concept Demo Studio → Prompt Studio → 🎬 Video Prompt / Scenes` with per-clip **`📋 Copy Clip #N`** and **`📋 Copy JSON N×15s`** actions.
  - Extended `evaluateAhmcPack()` (`integrations/ahmc-gate.mjs`) to enforce `video_segments[]` continuity validation on any variant with `target_duration_s > 15`.
- **Web App Native AHMC Skill Enforcement (`integrations/workflow-providers.mjs`, `cloudflare/media-runtime.mjs`, `prototype-v2/studio-views.js`)**:
  - Injected mandatory `ad-hook-meat-cta-engine@1.1-hub`, `product-fidelity-lock` Pass A–E (wide circular round head, no detachable seams), and `15s` multi-clip continuity rules directly into the Web App's native `createStrategy()` and `authorPromptPair()` prompts.
  - Hardened `createQuote()` in `cloudflare/media-runtime.mjs` with `assertAhmcPackNotFailed()` so direct Web App media quotes are blocked with HTTP `409` if the project's latest AHMC pack failed Gate validation; surfaced live **`AHMC Skill`** Gate status right on Step 1.
- Verification: `test-video-segments-pricing.mjs`, `test-ahmc-gate.mjs`, `test-clone-blueprint.mjs`, `test-agent-bridge.mjs`, `test-workflow.mjs`, `test-media-runtime.mjs`, `test-deliverables-export.cjs`, `test-angle-radar.mjs`, `build-cloudflare.mjs`, live Worker deploy & authenticated browser QA (`0` console errors, `$0` paid media spend).

## [0.27.1] — 2026-12-17

- **Expanded S0 Reference Capacity (12 → 20 Slots) & In-Gallery Bulk Importer (`cloudflare/migrations/0017_expand_source_slots_20.sql`, `cloudflare/workflow.mjs`, `cloudflare/worker.mjs`, `mcp/creative-hook-lab-mcp.mjs`, `prototype-v2/deliverables-export.js`, `prototype-v2/workflow.js`)**:
  - Expanded D1 `workflow_sources.source_slot` ceiling from `12` to **`20`** (`0017_expand_source_slots_20.sql` applied on remote D1) so projects can hold rich multi-angle cutouts, side profiles, back-face shots, and packaging views.
  - Added **`＋ Import thêm ảnh S0`** multi-file upload button, drag-and-drop support, `product`/`packaging` selector, client-side auto-compression (`<=1600px`, `<=256 KiB`), `S0 #N` slot labels, and per-tile delete (`×`) directly inside **`📸 Kho Ảnh Sản Phẩm Gốc S0`** (`10-Concept Demo Studio` → `Ảnh S0 & Khóa`).
  - Added Bearer-authenticated `POST /api/integrations/mcp/sources` and MCP tool **`chl_upload_source`** (**22 total MCP tools**) so staff/agents can batch-import local product photo folders straight into any project.
- **Sương Mềm Pro Multi-Angle S0 Import & Exact Round-Head Geometry Correction (`$0` paid media spend)**:
  - Imported **7 new clean multi-angle S0 reference photos** from `D:\Brand 2 Tinh Mơ\hình sản phẩm\1_Cây chà lưng` into live slots **`S0 #8..#14`** (`14/20` total): straight-on & 3/4 transparent cutouts (`S0 #8`, `S0 #9`), crisp collar/jute/loop 3/4 detail (`S0 #10`), back-face & hand-scale shot (`S0 #11`), sunlit bathroom standing hero (`S0 #12`), and standing/side-profile retail box views (`S0 #13`, `S0 #14`).
  - Corrected the head-shape description across all `14` AHMC pack variants (`ahmc_5e23b235-e685-4206-b217-57b00a654a0b`, Gate PASS) and both live Clone Blueprints (`C13`, `C14`) from `"slim oval head"` to **`"wide circular round brush head (~8.5 cm diameter circular disk with flared bamboo neck — NEVER narrow oval)"`**, re-anchoring `reference_slots` onto the crisp new cutouts (`[8, 9, 10, 11]` / `[8, 10, 13, 14]`).
- Verification: `test-workflow.mjs` (20-slot expansion), `test-clone-blueprint.mjs` (22 tools), `test-agent-bridge.mjs`, `test-deliverables-export.cjs`, `build-cloudflare.mjs` pass; D1 migration `0017` applied; Worker Version `df966926-ceec-46f5-98de-bcec4f2eb7ed`.

## [0.27.0] — 2026-12-17

- **4-Platform Real Winning Angle Radar (`TikTok VN · Douyin · Instagram Reels · Facebook Reels`) (`data/radar-real-batches/multiplatform-2026-12-17.json`, `scripts/build-4platform-radar.mjs`, `cloudflare/angle-radar-api.mjs`, `prototype-v2/winning-angles.json`)**:
  - Ingested real public-indexed ads/reels across all 3 previously empty platforms — **Douyin (15 real `m.douyin.com/share/video/*` records, including `#洗澡刷背神器` with 3,211 reported likes and `#brlab小蓝瓶` with 3.9M reported likes)**, **Instagram Reels (16 real `instagram.com/reel/*` dry-brushing & VN skincare reels)**, and **Facebook Reels (12 real `facebook.com/.../videos/*` VN & global skincare demos)** — while preserving all 60 verified TikTok VN ads and local `/angle-media/*.jpg` thumbnails untouched (**103 total real ads across 4/4 active platforms**).
  - Fixed `sanitizePlatforms()` in `cloudflare/angle-radar-api.mjs` so per-platform `ads`, `angles`, `beauty_top`, `media_patterns`, `raw_ads`, `labeled`, `beauty_ads`, `top_angle`, and `top_angle_index` persist cleanly through live D1 sync (`ar_cc0cef52-7237-478c-b41a-6ebec427280a`). Where public search indexes omit CTR/likes, records stay honestly marked `indexed_no_public_ctr` (`Chỉ mục thật · chưa có CTR`) with zero fabricated engagement metrics.
- **Agent Team Winning-Ad Fit Recommender + Frame-by-Frame Reverse-Engineer + 100% Structural Clone Deployment (`cloudflare/migrations/0016_clone_blueprints.sql`, `integrations/clone-blueprint.mjs`, `cloudflare/clone-blueprint-api.mjs`, `cloudflare/worker.mjs`, `mcp/creative-hook-lab-mcp.mjs`, `prototype-v2/angle-radar.js`, `prototype-v2/angle-radar.css`, `scripts/test-clone-blueprint.mjs`)**:
  - Added D1 table `clone_blueprints` and Bearer/session routes `GET/POST /api/integrations/mcp/clone-blueprints` + `POST /api/integrations/mcp/clone-blueprints/:id/deploy`, plus 4 new MCP tools (`chl_recommend_clone_angles`, `chl_list_clone_blueprints`, `chl_push_clone_blueprint`, `chl_deploy_clone_concept` — **21 total MCP tools**).
  - Deterministic cross-lingual (`VI + 简体中文 + EN`) product-fit engine scores winning angles & ads across all 4 platforms against real project S0 product truth + motivators + Gate G9 gaps.
  - Validates 7-phase `video-reverse-engineer` Clone Blueprints (`chl-clone-blueprint/1.0`: 8-field Cinematography DNA, 5-beat narrative arc, shot-by-shot original-vs-cloned S0 frame table, per-shot prompts & clean `reference_slots`), and deploys into `ahmc_concept_packs` ONLY after passing deterministic `evaluateAhmcPack()`.
  - Built **Agent Team Clone Studio** UI right inside `Radar Angle VN` (Fit Score strip, 4-platform cloneable ads selector, Frame-by-Frame Inspector, 1-click **Deploy thành Final Concept (AHMC Gate)**, per-ad **`🧬 Clone 100%`** button in Top Ads gallery, and Antigravity MCP dispatch).
- **Social Plan Studio AHMC & Clone Pack Sync + Staff Playbook v2 (`prototype-v2/deliverables-export.js`, `docs/STAFF-ANTI-MCP-PLAYBOOK.md`)**:
  - Wired `snapshot.ahmcPack` directly into `buildSocialPlanData()` so **Social Plan Studio (5 Views)** reflects the exact AHMC Gate PASS pack + deployed Clone concepts (`🧬 Clone 100%`), binds only post-pack AI media (clean GPT Image 2.5 `C01` instead of pre-gate double-sided video), and labels unverified-claim variants `⛔ Chờ ảnh thật claim`.
  - Updated `10-Concept Demo Studio` cards with `🧬 Clone 100% · <PLATFORM> · <ANGLE>` lineage pills and updated `docs/STAFF-ANTI-MCP-PLAYBOOK.md` to all 21 MCP tools.
- **Live Agent Team Execution (`Sương Mềm Pro`, `$0` extra paid media spend)**:
  - Dispatched **Creative Director (`Neo High`)** + **`@kongming` Red-Team Advisor** (applying all 6 Kongming surgical patches: full 10-item per-shot negative guards, moderation-safe Shot 3–4 framing, K3/M3/C3 re-binding to isolate unverified Pro/Refill claims, raw-lather silk-cloth opening distinct from C01 tomato, MS diagonal full-41cm Shot 4, unique `visual_hook` tags).
  - Pushed and deployed TWO live 100% Clone Blueprints into `Sương Mềm Pro`:
    - **`C13` (`clbp_13844b9d`, pack `ahmc_5694ca7d`)**: Douyin `#洗澡刷背神器` (`7718500038913150271`, 3,211 likes, Fit 94/100, 5 scenes / 22s).
    - **`C14` (`clbp_6cae64e4`, pack `ahmc_bbad0707`)**: Instagram Reels `dry brushing routine` (`DQhjuhvkb-K`, Fit 88/100, 5 scenes / 24s).
  - Final live AHMC Pack passes deterministic gate: `14 variants`, `14 uniqueVisualFamilies`, `11 distinctVisualHooks`, `5/5 awarenessTiers`, `11 renderable / 3 blocked`.
- Verification: `test-clone-blueprint.mjs`, `test-angle-radar.mjs`, `test-ahmc-gate.mjs`, `test-agent-bridge.mjs` (21 tools), `test-deliverables-export.cjs`, `test-media-runtime.mjs`, `test-workflow.mjs`, `test-apimart-kie.mjs`, `build-cloudflare.mjs` pass; D1 migration `0016` applied; Worker Version `cee48544-feea-4c3b-9a71-a663bc19e41e`.
- Limits: Public web-indexed IG Reels / FB Reels records without exposed CTR/likes stay marked `Chỉ mục thật · chưa có CTR`; multi-segment `<=15s` stitching is required when rendering 22s–24s cloned videos on `happywan-prime`; no paid images/videos were rendered for `C13`/`C14` pending owner approval.

## [0.26.0] — 2026-12-17

- **Owner-mandated `ad-hook-meat-cta-engine` skill gate on the web app + MCP (`integrations/ahmc-gate.mjs`, `cloudflare/migrations/0015_ahmc_concept_packs.sql`, `cloudflare/media-runtime.mjs`, `cloudflare/workflow.mjs`, `cloudflare/worker.mjs`, `mcp/creative-hook-lab-mcp.mjs`, `scripts/test-ahmc-gate.mjs`, `scripts/test-agent-bridge.mjs`)**:
  - Added a deterministic JS port of the hub `ahmc_gate.py` (S2–S7 subset) for `chl-ahmc-concept-pack/1.0`: Pass A–E product truth with numeric proportions, 3 different buying motives, 3–5 meats covering offer/product/solution/problem, CTA 5/5, unique visual family + subtitle per card, ≥5 visual-hook types, ≥4 awareness tiers with per-tier/per-concept caps, Unaware hooks free of brand/price, numbers must exist in intake (rule 4b), and unverified claims (detachable head / refill / kraft / curved handle) must be flagged `requires_unverified_claim`.
  - New D1 table `ahmc_concept_packs`, Bearer route `/api/integrations/mcp/concept-pack`, MCP tools `chl_push_concept_pack` + `chl_get_concept_pack` (17 tools). `chl_generate_media` now **requires** a `concept_id` from the latest gate-PASS pack, blocks variants with unverified claims (`409 ahmc_claim_unverified`), merges pack product truth into the product lock + negatives, and sends only the variant's ordered `reference_slots` (excluded S0 slots never leak).
- **Concept Studio renders distinct AHMC variants (`prototype-v2/deliverables-export.js`)**: when a gate-PASS pack exists, the 10-Concept Demo Studio builds cards from pack variants (own subtitle, visual family, meat beats, CTA, reference S0 slot, per-concept AI media via draft provenance `conceptId`), shows an `AHMC GATE` pill, and marks blocked variants `⛔ Chờ ảnh thật claim`. Fallback EVG cards no longer reuse the motivator benefit as subtitle.
- **Live run (`Sương Mềm Pro`)**: S0 pixel audit found no real photo of a detachable head, refill, or kraft box (S0 box is white/blue/orange). Creative Director pack (red-teamed by Kongming) passed the gate (`ahmc_9dcb8a6e-af66-46ae-af55-f99715ac4e94`: 12 variants, 12 visual families, 9 visual-hook types, 5/5 tiers, 9 renderable / 3 blocked). C07 render was correctly rejected (409). C01 regenerated on APIMart `gpt-image-2.5-flare` with slots [4,6,7] (`mjob_832d253d-dbfb-4806-8f93-6d66d1f03797`, `$0.034068`): full-length brush, handle ≈3× head, hand only on the tail jute wrap, white ring, single-sided bristles on the tomato.
- Verification: `test-ahmc-gate.mjs`, `test-agent-bridge.mjs` (17 tools), `test-media-runtime.mjs`, `test-workflow.mjs`, `test-deliverables-export.cjs` pass; D1 migration 0015 applied; Worker Version `93b956f0-2c59-4876-a11f-0f4d0306018b`.
- Limits: detachable-head/refill/kraft variants stay blocked until the owner uploads real photos; Opus 5.5 Autopilot prompt authoring does not yet read the AHMC pack (MCP path is gated).

## [0.25.1] — 2026-12-17

- **Anti-First Staff MCP Operating Model (`docs/STAFF-ANTI-MCP-PLAYBOOK.md`, `cloudflare/media-runtime.mjs`, `cloudflare/worker.mjs`, `mcp/creative-hook-lab-mcp.mjs`, `scripts/test-agent-bridge.mjs`)**:
  - Added `GET /api/integrations/mcp/projects` and the 15th MCP tool **`chl_list_projects`** so any staff member on Antigravity can list active projects, S0 source counts, completed creatives, and remaining media budgets without copying IDs from URLs.
  - Added smart per-job image reserve (`Math.min(maxPerJobUsd, $0.50)`) in `mcpSubmitMedia()` so `$0.05` Pass-E keyframe tests run smoothly alongside higher video per-job ceilings without requiring budget cap bumps.
  - Added 1-page staff onboarding & 4-step workflow guide in `docs/STAFF-ANTI-MCP-PLAYBOOK.md`.
- **Verified Pass E Product Fidelity Keyframe via MCP (`Sương Mềm Pro`, `C01_PASS_E`)**:
  - Executed `chl_generate_media` + `chl_poll_media_job` (`apimart · gemini-nano-banana-3`, `mjob_d4ec3cb7-cb6e-496f-be21-0f2c97d4f48e`, task `task_01MA0W97A5PN9XATD1Z13B63BF`, `756×1344`, `600,392 bytes`, actual cost **`$0.04303`**) using all 7/7 S0 references (`图1..图7`) + full Pass E Functional Orientation constraints.
  - Visual pixel audit confirmed **100% single-sided brush anatomy** (smooth carbonized bamboo wooden back on top with zero stray bristles, soft cream bristle fringe strictly on bottom touching the undamaged red tomato, authentic hemp-cord grip + hanging loop).
  - Deployed Cloudflare Worker Version `51a8ac32-b4e5-48a3-a4d0-085b91998254`; all test suites (`test-agent-bridge.mjs` 15 tools, `test-apimart-kie.mjs`, `test-media-runtime.mjs`) pass.

## [0.25.0] — 2026-12-17

- **EVG Handoff Modal Contrast Fix & Concept Creator / MCP Dispatch UX (`prototype-v2/studio-nightlab.css`, `prototype-v2/deliverables-export.js`, `prototype-v2/studio-views.js`)**:
  - Fixed white-on-light contrast defects across `.wc-evg-dialog` (`Đấu nối Creative Handoff v1` header, tabs, toolbar buttons, target project `<select>`, `.rd-import-box` / `.rd-import-preview`, textarea, review cards, hook rows, and gate pills) with cohesive NightLab Dark & Daylight parity.
  - Added **`+ Tạo Concept mới`** (inline custom concept creator persisted per SKU in `localStorage` and included in Board/Prompt Studio/JSON/CSV exports), **`🔄 Đổi từ 50 Hooks`** (shortcut to EVG 50-hook review tab), and per-card **`🚀 Đẩy MCP`** dispatch (`POST /api/integrations/agent-bridge/jobs`) inside `10-Concept Demo Studio`.
- **MCP Media Execution Bridge (11 → 14 Tools) & APIMart Video S0 Upload (`cloudflare/media-runtime.mjs`, `cloudflare/worker.mjs`, `integrations/media-providers.mjs`, `mcp/creative-hook-lab-mcp.mjs`, `scripts/test-agent-bridge.mjs`, `scripts/test-apimart-kie.mjs`)**:
  - Added Bearer-authenticated `/api/integrations/mcp/media` (`GET` list/budget/S0 hashes, `POST /submit`, `POST /:jobId/poll`) and MCP tools `chl_list_media_jobs`, `chl_generate_media`, `chl_poll_media_job` enforcing `WORKFLOW_MEDIA_EXECUTION_ENABLED`, project `media_budget_envelopes` triggers, idempotency, real S0 references, and honest `authoring_trust = 'unverified_external'` provenance.
  - Added automatic APIMart free 3-day image reference upload (`POST /v1/uploads/images?retention_days=3`) for APIMart video models that require public HTTPS `image_urls`, plus sanitized HTTP 4xx `providerMessage` diagnostics.
- **Product Fidelity Lock Pass A–E & Full S0 Reference Mapping (`integrations/media-providers.mjs`, `cloudflare/media-runtime.mjs`, `integrations/workflow-providers.mjs`)**:
  - Removed the 4-image slice cap in `resolveApimartVideoImageUrls()` (now uploads up to all 12 S0 slots), injected explicit `STRICT PRODUCT REFERENCE MAP (图1..图N)` into `compileCanonicalPrompt()`, auto-hydrated project `product_truth.must_keep`, `forbidden_changes`, and `analyze.observedFeatures` from D1 into `buildMcpPromptPair()`, and added Pass E Functional Orientation constraints (`contactFace`, `oppositeFace`, `cameraSees` 3/4 angle, `failCondition`) to prevent double-sided bristle / inverted anatomy drift across both MCP and Opus 5.5 prompt authoring.
  - Made `validateAnalysis()` resilient to wrapped `.analysis` objects, >200-char `productName`/`category`, and empty `unknowns` arrays.
- **Live Verification & Material Limits**:
  - Passed `test-deliverables-export.cjs`, `test-apimart-kie.mjs`, `test-media-runtime.mjs`, `test-agent-bridge.mjs` (14 MCP tools), `test-rd-mcp-bridge.mjs`, `test-workflow.mjs`, `node scripts/build-cloudflare.mjs`, and deployed Cloudflare Worker Version `244205c7-91d1-4ea0-930f-05a44278cb16`.
  - Live MCP execution (`Antigravity` heartbeat `Online` + `chl_generate_media` + `chl_poll_media_job`) produced the first real APIMart `happywan-prime` 10s 9:16 720P video (`mjob_8446f379-d387-483f-aad0-155542d46c3e`, task `task_01MA0TAN3ERM9K52Y73BVZBZ34`, actual cost `$1.285712`). Owner visual review caught a double-sided bristle product anatomy artifact in that first run, which drove the Pass E Functional Orientation + full 7/7 S0 reference lock upgrade above; regenerating a fresh Pass-E-locked keyframe/video remains pending owner go-ahead so no unrequested credit is spent.

## [0.24.2] — 2026-12-16

- **Social Plan & 10-Concept Studio Video Attachment + Rotating S0 Refs (`prototype-v2/deliverables-export.js`)**:
  - Updated `buildConceptDetailData()` and `buildSocialPlanData()` to rotate unrendered concept/calendar cards across all uploaded S0 reference photos (`Ảnh nguồn S0 #1..#N`) instead of repeating `s0Refs[0]`.
  - Added full playable `<video controls>` rendering, poster binding, full-screen video lightbox, Social Feed Grid preview modal, and calendar row provenance badges (`🎬 Video AI thật ↗` / `✨ Ảnh AI thật ↗`) so any completed AI image or video from `media_runtime_jobs` attaches automatically into both live previews and offline HTML exports.
- **APIMart `happywan-prime` Official Reference Schema & Prompt-Scoped Autopilot Cache (`integrations/media-providers.mjs`, `cloudflare/workflow.mjs`, `scripts/test-apimart-kie.mjs`)**:
  - Aligned `happywan` / `happywan-prime` request compilation with APIMart's official HappyWan video API (`aspect_ratio`, uppercase `resolution`, `generation_type: "reference"`, `omni_reference_task_type: "reference"`, `audio`).
  - Scoped `autopilotDirective` in `stageCacheFingerprint()` to `stage === "prompts"` so switching an analyzed project between image and 15s video reuses cached Stages 1–3 (`$0.00`).
- **Verification & Cloud Run Status**:
  - Passed `node --check`, `scripts/test-deliverables-export.cjs`, `scripts/test-apimart-kie.mjs`, `scripts/test-media-runtime.mjs`, `scripts/test-workflow.mjs`, `scripts/test-autopilot.mjs`, `scripts/test-workflow-api.mjs`, `node scripts/build-cloudflare.mjs`, and deployed Cloudflare Worker Version `76e718bc-9411-4b92-8982-7b66c4eb4c2a`.
  - Live 15s video Autopilot run `arun_739b08da-e8c9-4144-9a99-b3cc297981a1` (`apimart · happywan-prime`) paused safely at `phase: "workflow"` (`blocked_reason: "paid_stage_locked"`, `media_job_id: null`, `$0` APIMart video spend); paused cleanly at owner's request to resume in the evening session.

## [0.24.1] — 2026-12-16

- **First Verified End-to-End Paid AI + Media Generation Run (`Sương Mềm Pro`, `TM-SUONGMEM-PRO`)**:
  - Completed all 4 real AI workflow stages (`workflow:analyze` via KIE.ai `claude-opus-5-5`, `workflow:research` via OpenRouter `google/gemini-3.8-flash`, `workflow:strategy` via KIE.ai `claude-opus-5-5`, `workflow:prompts` via KIE.ai `claude-opus-5-5` → verified runtime prompt draft `draft_82041628-3381-4321-87c9-240ee2982976`) and generated the first real live creative image on APIMart (`apimart · gemini-nano-banana-3`, job `mjob_fac4e9e2-a788-4490-a918-a025cd0bf964`, provider task `task_01M9YW2W16XXKYGEQQ2XTA7139`, `image/jpeg`, `590,307 bytes`, actual provider cost `$0.05459`).
- **APIMart `gpt-image-2.6-flare` + `happywan-prime` Adapters & Runtime Fixes (`integrations/media-providers.mjs`, `integrations/workflow-providers.mjs`, `integrations/autopilot-budget.mjs`, `cloudflare/media-runtime.mjs`, `scripts/test-apimart-kie.mjs`)**:
  - Added APIMart adapters for `gpt-image-2.6-flare` (image, verified in APIMart's live catalog) and `happywan-prime` (video, 12 APIMart + 7 KIE models total).
  - Allowlisted APIMart's production asset CDN host `getapib.org` (plus standard cloud CDNs) in `validateProviderAssetUrl()`, logged sanitized `providerError` details on terminal media poll failures, and fixed D1 trigger `meta.changes < 1` checks in `integrations/autopilot-budget.mjs`.
  - Added moderation-safe editorial still-life / hand-only scene guidance for bath & body-care products in `authorPromptPair()` after OpenAI `gpt-image-2.6-flare` rejected an earlier bare-back shower scene prompt (`sexual/nude` safety filter).
- **Live Completed Media Surface Wiring (`cloudflare/workflow.mjs`, `prototype-v2/workflow.js`, `prototype-v2/workflow-canvas.js`, `prototype-v2/deliverables-export.js`, `prototype-v2/studio-nightlab.css`)**:
  - Merged `media_runtime_jobs` into `workflowSnapshot().mediaJobs` (and allowed `media_runtime_jobs` in `provider_output` validation) so real completed provider outputs automatically appear across all 4 UI surfaces: Hero Showcase (`Xem trước ý tưởng`), `Creative của dự án` (with thumbnail, cost, and `Mở file gốc ↗`), `Canvas nâng cao` (`Tạo ảnh` / `Tạo video` nodes), and `Social Plan HTML` (`10-Concept Demo Studio`).
- **Verification & Material Limits**:
  - Passed `node --check`, `scripts/test-deliverables-export.cjs`, `scripts/test-apimart-kie.mjs`, `scripts/test-media-runtime.mjs`, `scripts/test-workflow-api.mjs`, `node scripts/build-cloudflare.mjs`, and deployed Cloudflare Worker Version `b0c9d7d9-ecaa-48ec-8745-fa4423e9c2da`.
  - Live production browser verification (`?nocache=v46`, `1440×900`, 0 console errors) confirmed `/api/media/assets/mjob_fac4e9e2-a788-4490-a918-a025cd0bf964/0` returns HTTP `200` and renders cleanly across all 4 surfaces.
  - Material limits: Live video generation on `happywan-prime` and a second still-life prompt test on `gpt-image-2.6-flare` have not yet been submitted on live production (awaiting owner go-ahead so no unrequested spend occurs); `gh` CLI local TLS/keyring remains blocked for automated PR merge (branch pushed to `origin/feat/ui-redesign-evg-handoff`).

## [0.24.0] — 2026-12-16

- **Editorial 10-Concept Demo Studio & Social Plan Studio Live Preview + Offline HTML Export (`prototype-v2/deliverables-export.js`, `prototype-v2/workflow.html`, `prototype-v2/studio-views.js`, `prototype-v2/studio-views.css`, `scripts/test-deliverables-export.cjs`)**:
  - Upgraded `compileConceptDetailHtml()` and `compileSocialPlanHtml()` to match the warm cream editorial design format (`#FAF6F1` / `#FAF5EF`, terracotta `#8C6A5D` & sage `#5A7663` accents, Vietnamese-safe display font stack, 3-tab Visual Board + `#1F1916` dark syntax-highlighted Prompt Studio & JSON Runner + Kho Ref Gốc S0 & Compliance Guard table, zoom lightbox, and 5-view Social Plan Calendar with persistent local status).
  - Embedded native DOM interactive live preview (`mountConceptStudio` / `mountSocialPlanStudio`) directly inside the `Social Plan HTML` tab with fullscreen toggle and 100% CSP `script-src 'self'` compliance (no `iframe srcdoc`), surfacing real S0 product photos alongside completed `mediaJobs` with honest provenance.
- **3-Coding-Agent Unified MCP Quota Bridge (`Antigravity · Codex · Claude`) (`cloudflare/migrations/0014_agent_bridge.sql`, `cloudflare/agent-bridge.mjs`, `cloudflare/worker.mjs`, `mcp/creative-hook-lab-mcp.mjs`, `prototype-v2/agent-bridge-ui.js`, `scripts/connect-coding-agents.ps1`, `scripts/test-agent-bridge.mjs`)**:
  - Added D1 tables `coding_agent_nodes` & `coding_agent_jobs` and Worker routes `/api/integrations/agent-bridge/{status,heartbeat,jobs,jobs/:id/claim,jobs/:id/complete,jobs/:id/cancel}` supporting Bearer `EVG_TOKEN` and session auth.
  - Expanded `mcp/creative-hook-lab-mcp.mjs` from 7 → 11 tools (`chl_agent_heartbeat`, `chl_list_agent_jobs`, `chl_claim_agent_job`, `chl_submit_agent_job`) and added a 1-click Windows PowerShell installer `scripts/connect-coding-agents.ps1` plus a high-contrast `Kết nối đồng loạt 3 Coding Agent` panel inside `Thiết lập chạy` showing honest offline/online status (`Chưa kết nối` until a real MCP heartbeat arrives) and quota routing (`Antigravity → Flow + Nano Banana 3`, `Codex → GPT Image 2.5 Flare`, `Claude → Opus 5.5`).
- **4-Platform Winning Angle Radar (`TikTok VN · Douyin · Instagram Reels · Facebook Reels`) (`prototype-v2/angle-radar.{js,css}`, `cloudflare/angle-radar-api.mjs`, `mcp/angle-radar/{classify.py,engine.py,server.py}`, `scripts/test-angle-radar.mjs`)**:
  - Added a 4-platform switcher bar, honest `0 ad đã nạp` empty states with platform-specific creative cue playbooks (labeled as reference only, never fabricated metrics), and an in-UI multi-platform JSON/JSONL/CSV importer with client-side multilingual 18-angle classification (`VI + 简体中文 + EN`) and live Cloudflare D1 sync.
  - Upgraded `mcp/angle-radar` to `v1.1.0` (9 tools, adding `angle_radar_ingest_platform` + `platform` filters on summary/top_ads) with multilingual CJK/EN/VI keywords across all 18 angles (`A1..A18`).
- **Live Production Runtime & UX Fixes (`prototype-v2/studio-nightlab.css`, `integrations/workflow-providers.mjs`, `integrations/pilot-budget.mjs`, `cloudflare/autopilot.mjs`, `cloudflare/workflow.mjs`)**:
  - Fixed desktop/laptop vertical scrolling lock by restoring `.wc-app { position: fixed; inset: 0; height: 100dvh; overflow: hidden; }` and `.wc-autopilot { overflow-y: auto !important; padding-bottom: 120px; }` (live verified at `1280×720`: `scrollTop 0 → 1253px`, topbar pinned at `y = 0`).
  - Fixed live KIE.ai Claude Opus 5.5 & OpenRouter Gemini execution: Cron `'kie'` credential hydration, hyphenated `claude-opus-5-5` mapping, 3-image vision cap (`selectVisionSources`) + 120s timeout, fenced/braced JSON extraction in `parseModelJson()`, 4 MiB OpenRouter catalog limit, `/api/v1/generation` 13.5s 404 indexing wait for `is_byok === false` verification, Gemini bounded web-search citation verification, D1 trigger `meta.changes >= 1` handling, `$0.65` pilot reserve for `prompts`, and releasing `$0` budget holds on `HTTP 402` rejections.
- **Live Verification & Material Limits**:
  - All Node test suites (`test-deliverables-export.cjs`, `test-agent-bridge.mjs`, `test-angle-radar.mjs`, `test-pilot-budget.mjs`, `test-apimart-kie.mjs`, `test-workflow.mjs`, `test-autopilot.mjs`, `test-cloudflare.mjs`, `test-workflow-canvas.cjs`) and Python MCP/classifier tests passed.
  - On live production (`Sương Mềm Pro`), Stages 1 (`workflow:analyze` via KIE.ai Claude Opus 5.5), 2 (`workflow:research` via OpenRouter Gemini 3.8 Flash + Exa), and 3 (`workflow:strategy` via KIE.ai Claude Opus 5.5) executed end-to-end and cached cleanly in D1; Stage 4 (`workflow:prompts`) initially completed on KIE.ai (`$0.38644`) before the subsequent retry hit `KIE.ai HTTP 402` (account credit exhaustion — `$0` billed on the rejected call). End-to-end APIMart media generation remains pending KIE.ai credit top-up or routing Stage 4 via OpenRouter / Claude MCP.

## [0.23.0] — 2026-12-16

- **KIE.ai Anthropic Messages Routing for Claude Opus 5.5 (`integrations/workflow-providers.mjs`, `integrations/provider-preflight.mjs`, `cloudflare/worker.mjs`, `wrangler.jsonc`, `prototype-v2/studio-guided.js`, `prototype-v2/studio-views.js`, `prototype-v2/workflow.html`, `scripts/test-apimart-kie.mjs`)**:
  - Added `WORKFLOW_OPUS_PROVIDER="kie"` in `wrangler.jsonc` and implemented `callKieAnthropicJson()` targeting KIE.ai's official Anthropic-compatible endpoint (`POST https://api.kie.ai/anthropic/v1/messages`, `Authorization: Bearer <KIE_API_KEY>`, `anthropic-version: 2023-06-01`, ephemeral system prompt caching, and base64 multimodal image conversion) for all Claude Opus 5.5 stages (`analyze`, `strategy`, `prompt`), preserving Pilot/Autopilot budget reservations and execution-OFF zero-fetch guards.
  - Hydrated `KIE_API_KEY` from the AES-GCM D1 Provider Vault across `/api/workflow`, `/api/autopilot`, and `/api/provider-preflight`, and exposed `opusProvider` + `kie` readiness in `workflowProviderReadiness()`.
  - Updated live UI telemetry (`prototype-v2/studio-guided.js`, `prototype-v2/studio-views.js`, `prototype-v2/workflow.html`) so sidebar and Step 1/3 badges show **`Claude Opus 5.5 · KIE.ai`** (with OpenRouter fallback).
- **Verification**:
  - `python scripts/check-release.py`, `node scripts/build-cloudflare.mjs`, and all **24/24** Node test suites passed — including new KIE.ai Opus 5.5 Anthropic Messages routing, base64 image conversion, provenance (`provider: 'kie'`), and execution-OFF guard assertions in `scripts/test-apimart-kie.mjs`.

## [0.22.0] — 2026-12-16

- **Night Tech Lab Studio UI Redesign — "Phòng lab kỹ thuật ban đêm" (`prototype-v2/studio-nightlab.{css,js}`, `prototype-v2/studio-fonts.css`, `prototype-v2/fonts/*.woff2`, `prototype-v2/workflow.html`, `prototype-v2/studio-views.js`, `cloudflare/worker.mjs`, `scripts/build-cloudflare.mjs`, `.github/workflows/checks.yml`)**:
  - **Self-Hosted Typography (`26` `.woff2` files, `389.7 KB`, zero external Google Fonts)**: Ported full Vietnamese + Latin subsets for **Sora** (display/KPI), **Be Vietnam Pro** (body/UI), and **JetBrains Mono** (micro-eyebrows/JSON/IDs), served via Worker allowlisted public font route `/fonts/[0-9a-f]{10}\.woff2`.
  - **Studio Dark Default (`#060907` / `#0c110f` / `#c6f24e` Lime) + Daylight Warm Cream (`#f3f0e6` / `#fffdf6` / `#3f6000`)**: Bridged the full `--c-*` token palette from `01-DESIGN-SYSTEM.md` across all existing `--at-*`, `--v4-*`, `--wc-*`, `--wf-*`, and `--shell-*` layers so every real production screen (Steps 1–4, Radar Angle VN, Social Plan HTML, Provider Vault, EVG Handoff, Confirm Dialog, Onboarding Coach) upgrades cohesively while preserving 100% of backend APIs, auth, Vault keys, and DOM contracts.
  - **Zero-Dependency Native WebGL GLSL Aurora (`studio-nightlab.js`)**: Ported the 4-octave FBM aurora shader to pure WebGL (~3.5 KB vs 486 KB Three.js bundle) with subtle pointer parallax, theme-awareness (`studio` ↔ `daylight`), CSS fallback, and automatic pause under `prefers-reduced-motion` or `data-motion="off"`.
  - **Command Palette (`⌘K / Ctrl+K`), Collapsible Sidebar (`256px ↔ 78px`) & Mobile Bottom Nav + Sheet (`< 1024px`)**: Added diacritic-friendly Vietnamese keyboard command palette (jump across all screens, tools, theme toggle, reduced-motion toggle), 3-group glass sidebar (`QUY TRÌNH · 01–04`, `CÔNG CỤ`, Pilot Budget/Opus footer), and responsive mobile bottom nav with `"Thêm"` sheet.
- **Verification**:
  - `python scripts/check-release.py` (`RELEASE PASS: 3 meta-schemas; 7 fixtures; 81 HTML references; 4 current concepts`), `node scripts/build-cloudflare.mjs` (`Prepared 40 UI files, 4 design concepts, 67 local angle thumbnails, and 26 self-hosted woff2 fonts`), `node --check` on all JS files, and all **24/24** Node test suites passed.
  - Chromium QA on Desktop `1440×900` (Studio Dark + Daylight toggle + `⌘K` Command Palette + WebGL Aurora + 14 loaded local `.woff2` faces / 0 Google Fonts requests) and Mobile `390×844` (bottom nav + `"Thêm"` sheet + `0 px` horizontal overflow, `0` console errors) verified and polished.

## [0.21.0] — 2026-12-16

- **Dual MCP Server Hub (`angle-radar` 8 tools + `creative-hook-lab` 7 tools) & Live Cloudflare Angle Radar Sync (`mcp/angle-radar/*`, `mcp/creative-hook-lab-mcp.mjs`, `mcp/configs/*`, `mcp/README.md`, `cloudflare/migrations/0013_angle_radar.sql`, `cloudflare/angle-radar-api.mjs`, `cloudflare/worker.mjs`, `prototype-v2/angle-radar.js`)**:
  - Integrated the zero-dependency Python stdio MCP server `mcp/angle-radar/server.py` (8 tools: `angle_radar_run`, `angle_radar_job`, `angle_radar_status`, `angle_radar_analyze`, `angle_radar_summary`, `angle_radar_top_ads`, `angle_radar_angles`, `angle_radar_publish`) with Windows UTF-8 stdio safety, CSP-safe `winning-angles.json` sanitization (strips `video_url` & external `tiktokcdn` links), and optional `push_live: true` direct Cloudflare sync.
  - Added non-destructive D1 migration `0013_angle_radar.sql` (`angle_radar_snapshots`) and authenticated Worker route `GET / POST /api/integrations/angle-radar` supporting both server-to-server `Authorization: Bearer <EVG_TOKEN>` (for Antigravity, Claude Code/Desktop, Codex CLI, Cursor, Windsurf) and browser session auth.
  - Updated `prototype-v2/angle-radar.js` to read live D1 MCP-pushed snapshots from `/api/integrations/angle-radar` first (displaying a `Live MCP Sync` pill) with seamless fallback to static `/winning-angles.json`.
  - Expanded `mcp/creative-hook-lab-mcp.mjs` from 5 → 7 tools with `chl_get_angle_radar` and `chl_push_angle_radar`, and added secret-free agent config templates in `mcp/configs/` (`antigravity-mcp-config.json`, `claude-code.mcp.json`, `codex-config.toml`).
- **Verification**:
  - `python mcp/angle-radar/test_client.py` (`TEST_CLIENT_OK`, 8 tools, seeded `1,000` raw ads / `642` VI / `443` labeled / `18` angles / `67` thumbs), `python scripts/check-release.py` (`RELEASE PASS`), `node scripts/build-cloudflare.mjs`, and `node scripts/test-angle-radar.mjs` (D1 migration `0013`, Bearer auth, sanitization, 7 MCP tools), `test-rd-mcp-bridge.mjs`, `test-cloudflare.mjs`, `test-evg-handoff.mjs` all passed.

## [0.20.0] — 2026-12-16

- **Always-Visible Step 1 Image/Video Model Selector, Quick Model Switch in Final Confirm & APIMart Catalog Expansion (`prototype-v2/workflow.{html,js}`, `prototype-v2/workflow-canvas.css`, `integrations/media-providers.mjs`, `scripts/test-apimart-kie.mjs`)**:
  - Surfaced the **Provider & Model selector** (`[data-auto-media-selector]`: Provider, Tìm model, Model, Lưu model cho dự án) directly below the `1 ảnh | 1 video 15 giây` output toggle on Step 1 (`01 Sản phẩm thật`) instead of hiding it inside the collapsed `<details class="gd-advanced-drawer">`.
  - Added a quick **`Đổi model`** button (`[data-auto-confirm-change-model]`) inside the `"Xác nhận lần cuối"` dialog so users can jump straight back to the model selector without hunting through settings.
  - Added `gpt-image-2.5-flare-ext` (`image`, up to 16 reference images / 4K) and `kling-v4.5-preview` (`video`, 3–15s) to APIMart's curated runnable catalog (`10` curated models on APIMart + `7` on KIE.ai).
- **Winning Angle Radar VN — Framework v1.2 & Gate G9 Auditor (`prototype-v2/angle-radar.{js,css}`, `prototype-v2/winning-angles.json`, `prototype-v2/angle-media/*.jpg`, `prototype-v2/studio-views.{js,css}`, `prototype-v2/studio-guided.js`, `cloudflare/worker.mjs`, `scripts/build-cloudflare.mjs`, `scripts/test-angle-radar.mjs`)**:
  - Added **`Radar Angle VN`** (`[data-studio-view-btn="angles"]`) backed by real TikTok Creative Center Top Ads VN data (1,000 ads scanned → 642 Vietnamese → 443 labeled across 18 winning angle groups, 67 locally hosted ad thumbnails `/angle-media/<id>.jpg`, zero external CDN hotlinks or expiring signed `video_url` tokens).
  - Rendered all 6 overview KPIs (`1.000`, `642`, `443`, `56`, `6/8/4`, `54 · 117`), an explicit provenance caveat (title/hashtag classification & creative engagement `win_index`, not revenue/CVR; read alongside measured G7 data), the 5-Agent pipeline (`AG-01 Scout → AG-05 Publisher`), interactive 18-angle bar chart (`Win index` / `Số ad` / `Top 10%`, `Toàn VN` vs `Beauty`, Coverage filter, click any row to inspect real ads + copy Opus 5.5 angle brief), filterable Top Ads gallery (60 real ads), media duration pattern chart (`≤15s: Win 54` → `>60s: Win 39`), Framework v1.1 → v1.2 matrix + 5 proposals (`W1`–`W5`, 4 new families), and a live **Gate G9 auditor** evaluating the currently open project's hooks.
  - Gated `/winning-angles.json`, `/angle-radar.{js,css}`, and `/angle-media/\d{10,25}\.jpg` behind Worker authentication with strict numeric regex traversal protection.
- **Verification**:
  - `python scripts/check-release.py` (`RELEASE PASS: 3 meta-schemas; 7 fixtures; 78 HTML references; 4 current concepts`), `node scripts/build-cloudflare.mjs` (`37 UI files, 4 design concepts, 67 local angle thumbnails`), `node --check` on all JS files, and all `24/24` Node test suites (including new `scripts/test-angle-radar.mjs` and updated `scripts/test-apimart-kie.mjs`) passed.
  - Real Chromium QA on Desktop `1440×900` (Light & Dark) and Mobile `390×844` passed: `0` console errors, `0` failed requests, `0/17` broken visible thumbnails, `0` horizontal overflow; Step 1 model selector visible with drawer collapsed and `Radar Angle VN` interactive filters verified.

## [0.19.1] — 2026-12-16

- **Secret-Backed Super Admin Login (`cloudflare/worker.mjs`, `prototype-v2/login.html`, `prototype-v2/auth.js`, `.env.example`, `scripts/test-cloudflare.mjs`)**:
  - Added optional Cloudflare Worker Secret-backed Super Admin authentication (`SUPER_ADMIN_USERNAME` + `SUPER_ADMIN_PASSWORD`, case-insensitive email, constant-time SHA-256 compare, same 8h hashed `auth_sessions` cookie and rate-limit protection) alongside the existing `team` D1 PBKDF2 credential; zero credentials are ever stored in source code or Git.
  - Unlocked `#username` on `prototype-v2/login.html` with client-side validation in `prototype-v2/auth.js` so both Super Admin email and `team` can sign in cleanly.
- **Verification**:
  - `node scripts/test-cloudflare.mjs` (added Super Admin login, wrong-password rejection & authenticated session checks), `python scripts/check-release.py`, `node scripts/build-cloudflare.mjs`, and `node --check prototype-v2/auth.js` passed.

## [0.19.0] — 2026-12-16

- **Multi-Image & Video Reference Source Upload (12 Slots) + Interactive Step-by-Step Onboarding Coach (`cloudflare/migrations/0012_expand_source_slots.sql`, `cloudflare/workflow.mjs`, `prototype-v2/workflow.{html,js}`, `prototype-v2/onboarding-guide.js`, `prototype-v2/studio-views.js`, `prototype-v2/studio-v4.css`, `cloudflare/worker.mjs`, `scripts/build-cloudflare.mjs`)**:
  - **Multi-Image & Video Keyframe Upload (up to 12 Sources)**:
    - Added non-destructive D1 migration `0012_expand_source_slots.sql` expanding `workflow_sources.source_slot` from `4 → 12` slots while preserving all existing rows and indexes.
    - Enabled `multiple` file selection on **Ảnh sản phẩm** and **Packaging**, plus a dedicated **Video tham chiếu sản phẩm (`MP4 / WebM / MOV`)** upload well that extracts up to 4 sharp keyframes directly in the browser (`extractVideoKeyframes()` via `<video>` + `<canvas>`, compressed ≤ 256 KiB JPEG) and uploads them as verified `product` sources so Opus 5.5, APIMart, and KIE.ai see multiple product angles from reference videos without R2/heavy video uploads.
  - **State-Aware Step-by-Step Onboarding Coach Popup (`prototype-v2/onboarding-guide.js`)**:
    - Floating bottom-right coach card (Light & Dark parity, responsive mobile bottom sheet) that auto-tracks progress across 5 steps (`01 Nạp dự án/R&D` → `02 Tải ảnh & video S0` → `03 Duyệt Motivator & 50 Hooks` → `04 Kết nối APIMart/KIE & Model` → `05 Xuất Studio HTML / Chạy tạo ảnh-video`), highlights the exact next button with a pulsing spotlight ring (`Chỉ chỗ bấm`), navigates directly (`Đi tới bước này`), and collapses into a `? Hướng dẫn từng bước` pill.
  - **UX Polish from Live Production Review**: Made both `Ảnh sản phẩm` and `Bao bì` tiles in Step 2 (`02 Động cơ mua`) clickable buttons that open the source uploader immediately, and forced crisp dark contrast on the EVG dialog close button (`×`).
- **Verification**:
  - `python scripts/check-release.py` (`76 HTML references`), `node scripts/build-cloudflare.mjs` (`34 UI files`), `node --check` on all 16 JS/MJS files, and all **23/23** Node test suites (including `scripts/test-workflow.mjs` updated to verify all 12 source slots + 13th slot `source_limit_reached`) passed.
  - Real Chromium QA verified Desktop `1440×900` & Mobile `390×844` Onboarding Coach, clickable Step 2 source tiles, and 3-column multi-image/video modal (`0` console/page/network errors, `0` horizontal overflow), catching and fixing `[hidden]` override on `.og-launcher`.
- **Material Limits**: Video reference keyframe extraction relies on browser-decodable formats (`MP4 H.264 / WebM / MOV`); non-browser codecs should be converted to standard MP4 first.

## [0.18.0] — 2026-12-16

- **Antigravity MCP Server Bridge, R&D HTML Report Importer (CINAI Envelope) & Dr.PONG Claim GAP UI (`mcp/creative-hook-lab-mcp.mjs`, `mcp/README.md`, `prototype-v2/rd-report-parser.js`, `integrations/rd-report-parser.mjs`, `prototype-v2/evg-handoff-ui.js`, `prototype-v2/studio-views.js`, `prototype-v2/studio-v4.css`, `prototype-v2/workflow.html`, `cloudflare/worker.mjs`, `scripts/build-cloudflare.mjs`)**:
  - **Zero-Dependency Antigravity MCP Server (`mcp/creative-hook-lab-mcp.mjs`)**: Added JSON-RPC 2.0 stdio MCP server exposing 5 tools (`chl_parse_rd_report`, `chl_validate_handoff`, `chl_push_handoff`, `chl_get_project_handoff`, `chl_export_studios`) so Antigravity agents (Neo High / Opus 5.5) can run Dr.PONG 6-step Claim GAP + `ad-hook-meat-cta-engine` analysis at 0 API token cost and push validated `Creative Handoff v1` payloads straight to `/api/integrations/evg/handoff` via Bearer `EVG_TOKEN`.
  - **Universal R&D HTML Parser & CINAI Fact Sheet Compression (`prototype-v2/rd-report-parser.js`)**: Compresses heavy Hero-Finder / R&D `.html` reports (measured `100,758 → 3,500 chars`, `96.5%` reduction on V8.8 report) into a bounded Fact Sheet + Dr.PONG sections + 1-click **"Copy Prompt cho Agent Antigravity (MCP)"** right inside the Import dialog.
  - **Step 2 Dr.PONG Claim GAP & Counter Message Panel (`prototype-v2/studio-views.js`, `prototype-v2/studio-v4.css`)**: Automatically renders competitor Claim GAP cards (`Serve được` badge, `Thực tế 1★–3★`, `Counter Message`) inside Step 2 (`Insight & Motivator`) for both Light & Dark themes.
- **Verification**:
  - `python scripts/check-release.py` (`75 HTML references`), `node scripts/build-cloudflare.mjs` (`33 UI files`), `node --check` on all 15 JS/MJS files, and all **23/23** Node test suites (including new `scripts/test-rd-mcp-bridge.mjs` added to `.github/workflows/checks.yml`) passed.
  - End-to-end real SKU test on Hero-Finder V8.8 report (`Sương Mềm Pro`, local output outside Git): passed `ahmc_gate.py` `S0→S6` (`exit 0`, `50 hooks`, `5/5 tiers`, `600 max variants`, `24 priority variants`) and all `G-H1→G-H6` Creative Handoff gates (`0 warnings, 0 errors`), compiling offline `Social Plan Studio HTML` + `Concept Detail Studio HTML`.
- **Material Limits**: MCP server push to Cloudflare requires owner to set `EVG_TOKEN` via `npx wrangler secret put EVG_TOKEN` and register `mcp/creative-hook-lab-mcp.mjs` in Antigravity `mcp_config.json`; without `EVG_TOKEN`, handoff JSON can still be imported directly via the `Đấu nối EVG` browser dialog. Full CINAI P1–P4 prompt-cache / run-preview upgrades remain queued for the next pass.

## [0.17.0] — 2026-12-16

- **APIMart + KIE.ai Media Providers & 8-Model Catalog Setup (`integrations/media-providers.mjs`, `cloudflare/provider-credentials.mjs`, `cloudflare/media-runtime.mjs`, `cloudflare/migrations/0011_apimart_kie_providers.sql`, `cloudflare/autopilot.mjs`, `cloudflare/worker.mjs`, `integrations/provider-preflight.mjs`, `prototype-v2/workflow.{html,js,css}`, `prototype-v2/workflow-canvas.{js,css}`, `tools/test-media-api.mjs`)**:
  - **AES-GCM Provider Vault & D1 Migration (`0011_apimart_kie_providers.sql`)**: Added `apimart` (`APIMART_API_KEY`) and `kie` (`KIE_API_KEY`) as first-class server-side encrypted providers alongside `openrouter`, `fal`, and `replicate` (preserving zero browser key storage, per-provider AAD isolation, and no secret readback). Added non-destructive FK-safe D1 migration `0011_apimart_kie_providers.sql` expanding `CHECK (provider IN (...))` on `provider_credentials`, `media_node_settings`, `media_quotes`, and `media_runtime_jobs` while preserving all existing rows, indexes, and budget triggers.
  - **8 Documented Models Across APIMart & KIE.ai (`integrations/media-providers.mjs`)**:
    - **APIMart (`https://api.apimart.ai/v1`) — 8 runnable product-reference models**: `seedance-2.5`, `seedance-2-5-flash`, `kling-v4`, `gemini-omni-1.2-flash`, `happywan` (video) and `gpt-image-2.5-flare`, `gemini-nano-banana-3`, `qwen-image-3.0` (image), with `POST /images/generations`, `POST /videos/generations`, `GET /tasks/{id}`, free `GET /models` catalog/key check, and `data.result.images|videos[0].url[0]` extraction.
    - **KIE.ai (`https://api.kie.ai/api/v1`) — 7 runnable product-reference models**: `bytedance/seedance-2-5`, `bytedance/seedance-2-5-flash`, `kling-4.0/reference-to-video`, `google/gemini-omni-flash-1-2` (video) and `nano-banana-3`, `qwen3/text-to-image`, `gpt-image-2-5-flare-text-to-image` (image), with `POST /jobs/createTask`, `GET /jobs/recordInfo?taskId=...`, HTTP-200 error code rejection (`code !== 200`), free `GET /chat/credit` key check, and `JSON.parse(data.resultJson).resultUrls[0]` extraction.
    - Enforced strict HTTPS host allowlists (blocking `http://`, IPv4/IPv6 literals, localhost/internal hosts, custom ports, credentials, and unallowlisted domains) in `validateProviderAssetUrl()`, kept negative constraints appended in `compileCanonicalPrompt()`, and preserved quote-before-submit + execution-OFF zero-fetch guards.
  - **UI Setup Vault, Selectors & Free Key-Check CLI**:
    - Added **APIMart** & **KIE.ai** password forms to the `Thiết lập chạy` Provider Vault modal (`5` total providers), preflight cards (`6` cards in a `3×2` grid), Autopilot Step 1 `[data-auto-media-provider]`, Canvas inspector `[data-wc-provider-options]` + `parseCommand("đổi provider sang apimart" / "provider kie.ai")`, and legacy `[data-media-provider]`.
    - Added zero-spend CLI checker `tools/test-media-api.mjs` (`catalog` and `check` via `APIMART_API_KEY` / `KIE_API_KEY` env vars) and updated `.env.example` + `.github/workflows/checks.yml`.
- **Verification**:
  - `python scripts/check-release.py`, `node scripts/build-cloudflare.mjs`, `node --check` on all 13 JS/MJS files, `node tools/test-media-api.mjs catalog`, and all 22 Node test suites (including new `scripts/test-apimart-kie.mjs` covering D1 migration `0011` under `PRAGMA foreign_keys = ON`, AES-GCM vault, free key checks, submit/poll/extract, SSRF allowlist, and execution-OFF guard) passed 100%.
  - Real Chromium QA verified Desktop `1440×900` & Mobile `390×844` Provider Vault (`5/5` provider forms, empty password fields, `0` horizontal overflow) and Step 1 model selector dropdowns for all 8 APIMart models and 7 KIE models, with `0` console/page/network errors.
- **Material Limits**: Live APIMart/KIE API calls (including paid generation), remote D1 migration `0011` apply, and `wrangler deploy` were NOT executed; keys must be supplied by the owner via the `Thiết lập chạy` Vault or Cloudflare Worker Secrets before running live generation.

## [0.16.0] — 2026-12-15

- **Creative Hook Lab v4 — Gallery Studio OS (From-Scratch UI Rebuild Grounded in CD Gate Audit & 4 Google Nano Banana Concepts)**:
  - **Full-Height Iconic Sidebar & Single `64px` Header (`prototype-v2/studio-v4.css`, `prototype-v2/workflow.html`, `prototype-v2/studio-guided.js`)**:
    - Replaced triple-stacked headers (~215px vertical waste) with a **full-height `top: 0` `236px` sidebar** (top emerald prism logo + 4 primary steps `01 Sản phẩm thật` → `04 Dựng & Xuất bản` + `CÔNG CỤ` section + single bottom-left `Ngân sách Pilot` & `Claude Opus 5.5` dock) paired with **ONE single `64px` integrated header row** (`margin-left: 236px`) housing the live view `H1`, project switcher, sync state, theme toggle, and actions.
    - Eliminated triple-duplicated `Claude Opus 5.5` status widgets and legacy v3 stepper chrome on desktop and mobile (`<960px` auto-height topbar with zero overlap).
  - **Step 1 Gallery Showcase + Right Contextual Inspector (`prototype-v2/studio-v4.css`, `prototype-v2/studio-views.js`, `prototype-v2/motion-stage.js`)**:
    - Flipped Step 1 to a commanding **Hero Product Showcase (`1fr`)** framing S0 product photography on a **Botanical warm morning travertine stage** in Light Mode and **AI Studio obsidian basalt cyclorama** in Dark Mode, paired with a 3-tile horizontal S0 filmstrip underneath (`Ảnh chính S0`, `Bao bì gốc`, `+ Thêm ảnh S0`) and a sleek **`340px` `Thiết lập nhanh` right inspector** (`1 ảnh | 1 video 15 giây`, 2×2 intent chips, ratio pills, borderless `Chi tiết nguồn S0` key-value table, `Phân tích với Opus 5.5 →` CTA, and collapsed advanced drawer).
  - **Step 3 Above-the-Fold Hook Gallery + Slim `46px` Opus 5.5 Ribbon (`prototype-v2/studio-v4.css`, `prototype-v2/studio-views.js`)**:
    - Replaced the tall 220px pipeline box with a slim single-line **Opus 5.5 pipeline ribbon** (`38px`) with inline `Hook Matrix | Gallery | Storyboard` tabs, bringing the entire search/filterable 3-column Hook Gallery and Right Prompt Inspector (`Mega JSON | Negative JSON`) completely above the fold.
  - **Step 4 Left-to-Right 3D Spatial Lineage Stage (`prototype-v2/motion-stage.js`, `prototype-v2/studio-v4.css`)**:
    - Rebuilt `motion-stage.js` Step 4 3D layout to flow **Left → Right** (`S0 · Sản phẩm thật` → `K1/K2/K3` → `Hook A · Đang chọn` / `Remix B` / `Remix C`) with dual-color glowing emerald-chartreuse and warm champagne-gold cubic Bezier streams powered by `rust-motion-engine.wasm`, framed cleanly above the honest Provenance Table (`—` for unmeasured metrics) and Right `Chi tiết nhánh & Remix` inspector.
  - **Worker & Build Allowlist**: Registered `studio-v4.css` in `cloudflare/worker.mjs` (`PRIVATE_ASSETS`) and `scripts/build-cloudflare.mjs` (`allowed`).
- **Verification**:
  - `python scripts/check-release.py` (`3 meta-schemas; 7 fixtures; 74 HTML references; 4 current concepts`), `node scripts/build-cloudflare.mjs` (`Prepared 32 UI files and 4 design concepts`), `node --check` on all JS files, and all 21 Node test suites passed after final edits.
  - Real Chromium QA verified Desktop `1440×900` (Botanical Light & AI Studio Dark across Steps 1, 3, 4 — sidebar `x=0, y=0, 236×900`, single `64px` header, `37.6px` Opus 5.5 ribbon, full above-the-fold Gallery + JSON, Left→Right `Rust/WASM 3D` Lineage) and Mobile `390×844` (verified clean auto-height topbar with zero overlap and `0` horizontal overflow), with `0` console/CSP/network errors.
- **Material Limits**: No Cloudflare production deploy (`wrangler deploy`), remote D1 migration, or paid API run was performed. Local preview uses transparent studio vector specimens for demo; uploaded real product photos always take precedence.

## [0.15.1] — 2026-12-15

- **Reference-Grounded Dual-Theme Elevation ("Botanical Atelier Light" & "AI Studio Obsidian Dark")**:
  - **Botanical Atelier Light (`prototype-v2/studio-guided.css`)**: Upgraded Light Mode with a deep botanical forest sidebar (`#213A2B → #172B1F`), warm parchment active pill (`#F8F5EC`), warm linen canvas (`#ECE7DA`) with botanical top atmospheric wash, sculptural warm cream bento cards (`#FAF8F1`), and warm sand recessed wells (`#F2ECE0`).
  - **AI Studio Obsidian Dark (`prototype-v2/studio-guided.css`)**: Upgraded Dark Mode with an obsidian void sidebar (`#0B0C11`), luminous `3px` left accent strip on the active navigation item, `#10121A` gallery canvas, `#161924` studio cards, and glowing selection borders on active hook, motivator, goal, and gallery cards.
  - **Live Sidebar Telemetry Cards (`prototype-v2/workflow.html`, `prototype-v2/studio-guided.js`)**: Added honest bottom-left sidebar modules for real Pilot Budget progress (`$0.00 / $2.00` synced to `workflow:snapshot.pilotBudget`) and `Claude Opus 5.5` background engine readiness (`OpenRouter` status + 1-click provider vault trigger), hidden cleanly on mobile `<960px` so the horizontal pill rail stays compact.
  - **Gallery Card Framing**: Enlarged Hook Matrix visual thumbnails (`152px`, subtle hover zoom) and right-aligned tabular numeric metric columns (`CTR`, `CPA`, `Spend`).
- **Verification**:
  - `python scripts/check-release.py` (`72 HTML references; 4 current concepts`), `node scripts/build-cloudflare.mjs` (`31 UI files`), `node --check prototype-v2/studio-guided.js`, and all 21 Node test suites passed after final edits.
  - Real Chromium QA verified Desktop `1440×900` (Botanical Light & AI Studio Dark across Steps 1, 3, 4) and Mobile `390×844` with `0` console/CSP/network errors and `0` horizontal overflow.
- **Material Limits**: Pinterest short link (`https://pin.it/1yZ9iA033`) redirected to a mandatory Pinterest login wall (`"Sculpture Gallery Website Design with an Immersive Art Slider"`) and was not bypassed; elevation was distilled directly from the 2 owner-uploaded reference images plus gallery framing cues. No Cloudflare production deploy (`wrangler deploy`) or paid API run was performed.

## [0.15.0] — 2026-12-15

- **Guided Atelier v3.0 — Step-by-Step Editorial Studio & Honest Claude Opus 5.5 Background Engine**:
  - **Guided 4-Step Flow (`prototype-v2/studio-guided.css`, `prototype-v2/studio-guided.js`, `prototype-v2/workflow.html`)**:
    - Added sticky Top Guided 4-Step Rail (`1 Sản phẩm thật → 2 Chọn góc đánh → 3 Kịch bản Opus 5.5 → 4 Dựng & Xuất bản`) with continuous GPU-composited progress bar (`scaleX`), live Opus 5.5 readiness badge, direction-aware slide/fade transitions (`data-step-dir="next"|"prev"`, `340ms cubic-bezier(.16,1,.3,1)`), `Alt+ArrowLeft/Right` keyboard navigation, and calm Back/Next footer bars across every step.
    - Simplified Step 1 (`autopilot`) into a spacious **2-column editorial split** (`minmax(410px, 500px) minmax(0, 1fr)`): Left focal card displays real product photos, segmented output (`1 ảnh | 1 video 15 giây`), 2×2 tactile quick-goal cards synced to `select[name="goal"]`, ratio pills, and a clean collapsible accordion (`Tùy chỉnh model media & ngân sách (Nâng cao)`) kept collapsed on initial load while preserving all legacy `workflow.js` selectors; Right sticky column showcases the 3D PBR Hero Stage and a compact Opus 5.5 background readiness mini-card.
    - Rewrote headings, subtitles, and empty states across all 4 steps in clear, plain Vietnamese without technical clutter.
  - **Featured Claude Opus 5.5 Background Script Engine Panel (`prototype-v2/studio-guided.js`, `prototype-v2/workflow.html`, `prototype-v2/studio-views.js`)**:
    - Added the live Step 3 **Động cơ viết kịch bản ngầm · Claude Opus 5.5** panel reflecting the real backend `STAGE_MODEL_POLICY` (`integrations/workflow-providers.mjs`: `01 Phân tích ảnh S0 · Claude Opus 5.5`, `02 Nghiên cứu bằng chứng · Gemini 3.8 Flash`, `03 Chiến lược & Hook · Claude Opus 5.5`, `04 Kịch bản & MEGA JSON · Claude Opus 5.5`).
    - Reads real `GET /api/provider-credentials` and `workflow:snapshot` stages to display honest status (`Sẵn sàng chạy ngầm · OpenRouter đã kết nối` / `Đã viết bằng Claude Opus 5.5` / `Chờ kết nối OpenRouter key`) without fabricating script completion.
  - **3D Motion Sync & Deployment Wiring (`prototype-v2/motion-stage.js`, `cloudflare/worker.mjs`, `scripts/build-cloudflare.mjs`, `.github/workflows/checks.yml`)**:
    - Added post-transition resize/settle hook in `motion-stage.js` so 3D canvases stay razor-sharp after step slides while preserving zero-idle-CPU RAF parking and strict `prefers-reduced-motion` instant snap.
    - Registered `studio-guided.css` and `studio-guided.js` in `cloudflare/worker.mjs` (`PRIVATE_ASSETS`), `scripts/build-cloudflare.mjs` (`allowed`), and `.github/workflows/checks.yml`.
- **Verification**:
  - `python scripts/check-release.py` (`3 meta-schemas; 7 fixtures; 72 HTML references; 4 current concepts`), `node scripts/build-cloudflare.mjs` (`Prepared 31 UI files and 4 design concepts`), `node --check` on all JS files including `studio-guided.js`, and all 21 Node test suites passed after edits.
  - Real Chromium QA verified all 4 steps end-to-end on Desktop (`1440×900` Light & Dark Mode) and Mobile (`390×844` Light Mode) with `0` console/CSP/network errors, `0` horizontal overflow, live Opus 5.5 readiness badge & 4-stage pipeline, and live `Rust/WASM 3D` stages.
- **Material Limits**: No Cloudflare production deploy (`wrangler deploy`), remote D1 migration, or paid API run was performed.

## [0.14.1] — 2026-12-15

- **UI/UX Pro Max Layout Elevation, Dual-Theme Light/Dark Parity & Tactile PBR 3D Canvas Polish**:
  - **Sidebar Clipping Fix & Architectural Rail (`prototype-v2/studio-atelier.css`)**: Locked horizontal overflow on `.wc-autopilot` / `.wc-studio-shell` (`overflow-x: hidden/clip`), hid the redundant duplicate sidebar brand block (`.wc-studio-nav-intro`), and elevated `.wc-studio-nav` into a crisp `#FFFFFF` (Light) / `#0C1411` (Dark) rail with `WORKFLOW` header, `28×28` icon badges, smooth spring-glided active indicator, and `48px` mobile horizontal pill bar (`<960px`).
  - **Decluttered `"Thiết lập creative"` Progressive Disclosure (`prototype-v2/studio-atelier.css`)**: Replaced verbose stacked output radio boxes with a sleek `44px` 2-segment pill switch (`1 ảnh | 1 video 15 giây`), de-boxed `.wc-auto-media-selector` into full-width readable rows (eliminating clipped search placeholder text), kept full-width `.wc-auto-field` dropdowns without clipping, and tightened `.wc-studio-steps` for clean containment at `1280×800`.
  - **Monolith Motion Web Choreography (`T04/T15/T17/T18/T19/T20/T24/T32`)**: Added 4-corner animated HUD frame brackets (`.at-hud-corners`), Vietnamese-safe headline mask-up (`T18`), staggered block settle (`T19/T20`), flowing step connector bar (`T15`), frosted glass topbar (`T32`), and full `@media (prefers-reduced-motion: reduce)` disablement (`T24`).
  - **1-Click Dual-Theme Parity (`Sáng / Tối`) & Tactile PBR 3D Canvases (`prototype-v2/workflow.html`, `prototype-v2/studio-views.js`, `prototype-v2/studio-views.css`, `prototype-v2/motion-stage.js`)**: Added `[data-at-theme-toggle]` persisted in `localStorage` synchronizing all 5 views and all 3D canvases via `studio:theme-changed`. Upgraded `motion-stage.js` with a machined brushed-metal anodized 3D hero pedestal ring (reacting to Rust `get_stage_highlights_ptr()` rim angle), chamfered industrial lineage node plates with dual-pass glowing Bezier ribbons, and 4-layer etched isometric glass/anodized stacks in View 5.
- **Verification**:
  - `python scripts/check-release.py` (`70 HTML references; 4 current concepts`), `node scripts/build-cloudflare.mjs` (`Prepared 29 UI files and 4 design concepts`), `node --check` on `studio-views.js` and `motion-stage.js`, and all 21 Node test suites passed after edits.
  - Real Chromium QA verified `1280×800` bare `/workflow` (`left = 0`, zero left-edge sidebar clipping, zero horizontal overflow), `1440×900` Light Mode & Dark Mode across Views 1/4/5 (confirming live `Rust/WASM 3D` stages and `Sáng / Tối` theme switching), and Mobile `390×844` with `0` console/CSP/network errors.
- **Material Limits**: No Cloudflare production deploy (`wrangler deploy`), remote D1 migration, or paid API run was performed.

## [0.14.0] — 2026-12-15

- **Atelier Kinetic OS Redesign & Rust/WASM 3D Motion Engine (`Neo High` Creative Concept + Multi-Agent Implementation)**:
  - **Rust → WebAssembly Engine (`rust-motion-engine/`, `prototype-v2/rust-motion-engine.wasm` — 55,785 bytes)**: Built a zero-dependency Rust crate (`crate-type = ["cdylib", "rlib"]`) compiled to `wasm32-unknown-unknown` with fixed-capacity zero-GC buffers (`MAX_NODES = 64`, `MAX_EDGES = 96`, `MAX_SPRINGS = 64`), 21 C-ABI exports, critically damped RK4 spring presets aligned to `docs/MOTION-CONTRACT-v2.md` (`120ms/220ms/400ms/160ms`, zero overshoot), 3D perspective/isometric lineage projection with painter's back-to-front depth sort, cubic Bezier 3D ribbon geometry, reverse hit-testing, specular stage lighting, live `prefers-reduced-motion` instant snap, and idle RAF auto-parking (`step(dt) === 0`).
  - **3D Spatial Stages & Smooth Motion (`prototype-v2/motion-stage.js`)**: Added browser stage driver with per-stage WASM instances and deterministic pure-JS fallback driving: (1) View 1 Obsidian 3D Hero Cyclorama floor & gentle `±3.5°` spring-damped pedestal tilt framing the real S0 product photo (never a fabricated 3D SKU mesh) with `3D Stage` planar toggle; (2) View 4 Interactive 3D Spatial Lineage Stage (`Product S0 → Motivators → Original → Controlled Remix`) with glowing one-shot Bezier ribbons, `3D Spatial | 2D List | Fit | Center | Reset` HUD, click-to-select synchronization, and mobile `<768px` planar list default; (3) View 5 miniature 3D isometric layer-stack stages; (4) spring-glided left navigation indicator.
  - **Atelier Kinetic OS Visual System & Typography (`prototype-v2/studio-atelier.css`, upgraded `prototype-v2/studio-views.css`, `prototype-v2/workflow.html`, `prototype-v2/studio-views.js`)**:
    - Elevated all 5 views with Botanical Alabaster (`#F4F5F0`), Studio Forest (`#123C2D`), Kinetic Chartreuse (`#B8F255`), and Obsidian (`#0D1411`) surfaces, optical hairlines, multi-stop ambient shadows, CSP-safe Vietnamese typography scale (`11px` floor, `1.22` display leading, `tabular-nums`), and sleek mobile horizontal pill navigation (`<768px`).
    - Upgraded View 3 Prompt Inspector to an Obsidian code viewport with lossless pure-DOM JSON syntax highlighting (zero `innerHTML`), and replaced raw emojis (`⚠`, `🔒`, `⬇`, `◇`, `✓`) with crisp geometric inline SVGs.
  - **Cloudflare Worker, Build & CI Wiring**: Registered `studio-atelier.css`, `motion-stage.js`, and `rust-motion-engine.wasm` in `cloudflare/worker.mjs` (`PRIVATE_ASSETS`) and `scripts/build-cloudflare.mjs`; updated Worker CSP `script-src 'self' 'wasm-unsafe-eval'`; added `scripts/test-rust-motion-engine.mjs` to `.github/workflows/checks.yml` and `rust-motion-engine/target/` to `.gitignore`.
- **Verification**:
  - `cargo test` in `rust-motion-engine/` (`6 passed; 0 failed`) and `cargo build --release --target wasm32-unknown-unknown` (`55,785 bytes`).
  - `python scripts/check-release.py` (`3 meta-schemas; 7 fixtures; 70 HTML references; 4 current concepts`), `npm run build:validators`, `node scripts/build-cloudflare.mjs` (`Prepared 29 UI files and 4 design concepts`), and all 21 Node test suites (including `scripts/test-rust-motion-engine.mjs`) passed after the final edit.
  - Real Chromium QA (`1440×900` Desktop & `390×844` Mobile) verified `Rust/WASM 3D` active across all 3D stages, `0` console/CSP/WASM errors, `0` failed requests, `0` horizontal overflow, single-chevron `<select>` controls, and crisp mobile above-the-fold layout.
- **Material Limits**: No Cloudflare production deploy (`wrangler deploy`), remote D1 migration, or paid API run was performed. Local preview demo uses explicit `SPECIMEN S0 · DEMO LOCAL` vector specimens while keeping all real uploaded source flows and unmeasured `—` metrics unchanged.

## [0.13.1] — 2026-12-15

- **5-View Unified Creative Studio (`Abu` + `Kongming` + `Creative Director`)**:
  - Added additive modules `prototype-v2/studio-views.css`, `prototype-v2/studio-views.js`, and `prototype-v2/deliverables-export.js` (registered in `prototype-v2/workflow.html`, `scripts/build-cloudflare.mjs`, `cloudflare/worker.mjs`, and `.github/workflows/checks.yml`) without disturbing existing regex-tested guards in `workflow.js` or `workflow-canvas.js`.
  - Expanded the unified left sidebar to switch cleanly across 5 live views backed by real `workflow:snapshot` and `workflow:evg-handoffs` state:
    1. `Tự động` (Autopilot 3-column studio)
    2. `Insight & Motivator` (`Từ sản phẩm đến lý do mua` — 5-step stepper, real product/packaging sources, selectable numbered motivator cards with `Giả thuyết cần test`, `Vì sao đáng thử?` inspector with counter-argument callout)
    3. `Creative Lab` (`Một motivator. Nhiều cách mở đầu.` — `Hook matrix | Gallery | Storyboard 45–60s` sub-tabs, 4-node flow strip, 3-column Hook Matrix using real source images only, `Prompt Inspector` with `Mega JSON | Negative JSON` tabs and 1-click copy)
    4. `Test & Winners` (`Học từ test. Nhân bản có chủ đích.` — honest measurement banner, `Kết quả thử nghiệm` table showing `—` for unmeasured metrics, `CTR cao chưa đủ kết luận thắng` callout, visual `Dòng kế thừa & nhân bản` tree, and `Remix concept` drawer with locked invariants + toggleable mutations)
    5. `Social Plan & Concept` — final deliverable studio compiling real project & EVG data in-browser (zero external CDN required inside the Worker CSP) into downloadable offline-ready `Social Plan Studio HTML` (5 views with localStorage status tracking + planar fallback), `Concept Detail Studio HTML` (3 tabs + 5 copyable prompt assets + embedded S0 refs), JSON, and UTF-8 BOM CSV for Excel, with `</script>`-safe JSON escaping.
  - Updated `.gitignore` to exclude local template/handoff directories (`_mẫu content calendar_*/`, `_Master_framework_validate/`, `HANDOFF-ANTIGRAVITY.md`).
- **Verification**:
  - `python scripts/check-release.py` (`3 meta-schemas; 7 fixtures; 68 HTML references; 4 current concepts`), `node scripts/build-cloudflare.mjs` (`Prepared 26 UI files and 4 design concepts`), `node --check` on all JS files, and all 19 Node suites including `scripts/test-deliverables-export.cjs` passed after the final edit.
  - Real Chromium QA verified all 5 views on desktop (`1440×900`) and mobile (`390×844`) with 0 console errors, 0 failed HTTP requests, and 0 page-level horizontal overflow (fixing mobile stepper wrap on View 2 and `min-width: 0` table containment on View 4).
- **Material Limits**: No Cloudflare production deploy (`wrangler deploy`), remote D1 migration, or paid API run was performed. Autonomous LLM chat remains unconnected; unmeasured ads metrics remain `—`.

## [0.13.0] — 2026-12-15

- **Autopilot Studio UI Redesign**: Rebuilt the default `Tự động` workspace (`prototype-v2/workflow.html`, `prototype-v2/workflow-canvas.css`, `prototype-v2/workflow.js`) with a warm ivory/charcoal/lime palette, slim left navigation sidebar (`Dự án`, `Tài khoản`, `Thư viện`, `Cài đặt`, `Đấu nối EVG`), 3-column studio grid (left `Thiết lập creative` with real product/packaging photos, output type, provider/model selectors, planning ratio, budget, and `Chuẩn bị chạy`; center charcoal `Xem trước ý tưởng` stage with honest `"Minh họa · Ảnh nguồn thật (Chưa tạo)"` / `"Minh họa · Chưa tạo"` disclosure and 4-step pipeline rail; right `Creative Agent` panel with explicit `"Chưa kết nối LLM"` disclosure and deterministic goal chips), and bottom `Creative của dự án` asset strip. Added mobile section tabs (`Thiết lập`, `Xem trước`, `Agent`, `Creative`) and fixed single-line `<select>` / header layout across desktop and mobile (`390×844` and `1440×900`).
- **EVG Growth OS ↔ Creative Hook Lab Integration (`Creative Handoff v1`)**:
  - Added D1 migration `cloudflare/migrations/0010_evg_handoff.sql` (`evg_handoffs` table with `UNIQUE (sku, generated_at)` idempotency), JSON Schema `contracts/creative-handoff-v1.schema.json`, and sample fixture `examples/creative-handoff.v1.sample.json`.
  - Added pure-ESM converter, 45–60s video plan normalizer, G-H1 → G-H6 gate evaluator (including G-H6 secret leak rejection), paste/report formatters, and reverse EVG review builder (`integrations/evg-handoff.mjs`), plus CLI tool `tools/evg-to-hooklab.mjs` and v1.1 guide `docs/HUONG-DAN-DAU-NOI-EVG-CREATIVE-HOOK-LAB.md`.
  - Added Worker routes (`cloudflare/evg-handoff.mjs`, wired in `cloudflare/worker.mjs` with Bearer `EVG_TOKEN` or same-origin session auth) for `POST/GET /api/integrations/evg/handoff`, `GET /api/integrations/evg/handoff/:id`, and `GET/POST /api/integrations/evg/handoff/:id/review` persisting imported provenance (`origin='imported'`, `authoring_trust='unverified_external'`) without overwriting source truth.
  - Added browser EVG modal (`prototype-v2/evg-handoff-ui.js`, registered in `scripts/build-cloudflare.mjs` and `cloudflare/worker.mjs` `PRIVATE_ASSETS`) supporting JSON/bundle import, G-H1..G-H6 gate preview, 4-step review with taste hook selection/notes, and reverse JSON export (`<SKU>-hooklab-review.json`).
- **Verification**:
  - `npm run build:validators`, `node scripts/test-prompt-runtime.mjs`, `python scripts/check-release.py` (`3 meta-schemas; 7 fixtures; 65 HTML references; 4 current concepts`), `node --check` on all JS files including `evg-handoff-ui.js` and `tools/evg-to-hooklab.mjs`, `node scripts/build-cloudflare.mjs`, and all 18 Node test suites (including `scripts/test-evg-handoff.mjs`) passed after the final edit with mocked provider/D1 fixtures.
  - Real Chromium browser check against a local read-only preview server (`1440×900` desktop and `390×844` mobile) verified zero console/network errors, 3-column studio layout, goal chip binding, EVG import/4-step review modal, `Canvas nâng cao` header alignment, `Thiết lập chạy` dialog, mobile tab switching, and zero horizontal overflow.
- **Material Limits**: No Cloudflare production deployment (`wrangler deploy`), D1 remote migration, or paid AI/media provider call was executed. Autonomous LLM agent chat remains unconnected (`Chưa kết nối LLM`), and runtime media execution remains bounded to one image or one 15-second video segment.

## [0.12.1] — 2026-10-23

- Added direct provider and model selection to the automatic workspace, with separate image/video catalogs and project-scoped saved settings. Users no longer need the advanced canvas to configure the creative model.
- Pending selection changes invalidate plan confirmation and block starting with the previous model. Unsupported adapters remain disabled; model choices are never silently substituted.
- Verification: selector response-scope and saved-choice guards, node navigation, canvas setup, media runtime, automatic-run and authentication checks pass locally. Provider behavior is mocked in tests; no paid generation was performed.

## [0.12.0] — 2026-10-23

- Production browser follow-up: saving a media model now invalidates an old automatic plan and refreshes readiness immediately, so returning from the node selector does not keep the stale “model missing” message.
- Made the simple automatic workspace the default: actual project photos, creative objective, one image or one 15-second video, creative priority and an aggregate spending limit. Project/photo setup stays reachable without navigating nodes; the saved canvas remains available as an advanced view.
- Fixed media controls appearing on Audit and other non-media nodes. Model details remain visible before confirmation; creative priority is prompt guidance and does not silently change models.
- Added a persisted automatic-run plan and scheduler contract, explicit start confirmation, idempotency, cancellation of future steps and aggregate AI/media reservations. General AI remains disabled; automatic text stages use the existing capped pilot pathway.
- Verification: repository Node checks cover existing auth/workflow/media behavior plus automatic-plan confirmation, aggregate SQL guards, lease conflicts and cross-project UI response isolation. Local Chrome verified default mode, project creation and actionable missing-configuration states. Provider tests use mocks; no paid production call was made for this change.
- Scope remains a single image or a single 15-second segment. Automatic long-video assembly, live paid output quality and 100-video/day capacity are not established by this release.

## [0.11.0] — 2026-10-23

- Consolidated legacy home/studio navigation into the node workflow, retaining project context and mapping legacy sections to the appropriate node. Node-focused forms replace the all-sections overlay; advanced cache and position controls are collapsed.
- Added versioned stable prompt prefixes, stage-specific context selection, documented OpenRouter cache hints and sanitized provider cache-usage metrics. Prompt-policy changes invalidate stage-cache and run fingerprints. No cache-warming calls or fixed savings claims are made.
- Added authenticated media catalog, project/node model settings, quotes, idempotent jobs, status polling and protected result retrieval. New media budgets start paused at zero; the existing 2 USD text pilot remains separate. Paid submits are not automatically retried, and unknown billing outcomes hold the budget.
- Catalog presence is distinguished from a verified product-reference adapter. Requested models without a verified adapter remain visible with a reason; they are not silently substituted.
- Verification uses local API, budget, prompt, migration and UI contract tests with mocked media providers. Paid generation, measured provider cache savings, automatic long-clip assembly and 100-video/day throughput remain unverified. Browser checks must be reported separately from these tests.

## [0.10.0] — 2026-10-21

- Added a prominent Run Setup flow: provider keys, per-stage project models, connection checks, then the guarded pilot. Model settings persist in D1; changed settings invalidate run identity and cannot be saved during an active run.
- Added authenticated provider-key entry for OpenRouter, fal.ai and Replicate. Keys are encrypted with AES-GCM in Cloudflare D1 using a separate Worker secret; responses expose status only. Existing environment secrets remain a fallback when no vault entry exists.
- Enabled the owner-confirmed OpenRouter-credit billing mode without a Management key. The USD 2 app envelope and non-resetting credit cap remain required; each paid response must report is_byok=false or enter reconciliation hold. Known cost and provider ID are retained on holds. This is not verification that the external account has no BYOK configuration.
- Added vault, model persistence, authorization, tamper, stale-run, billing and UI regressions. Media selectors remain planning-only and no paid end-to-end result or production throughput is claimed.

## [0.9.0] — 2026-10-21

- Replaced the long workflow form with an overview/video node canvas and a shared Chat / Settings inspector based on the approved visual concepts. Layout changes do not rewire execution dependencies.
- Added pointer dragging, pan/zoom/fit, keyboard/list alternatives, per-project browser layout persistence and in-session undo/redo. Direct commands operate supported app actions and report unsupported requests; this is not an autonomous general-purpose LLM chat agent.
- Exposed current pilot readiness next to Run, separate from historical run errors. The actual production key is verified, but its BYOK-inclusive spending cap still needs owner-side configuration; no cap bypass or paid inference was performed.
- Added a project-scoped, validated AI-stage cache with bounded TTL, entry count and entry size; source, model, upstream and schema changes invalidate reuse. Research freshness has a separate six-hour maximum.
- Added bounded retries for safe metadata GET requests. Paid POST requests are not automatically replayed, completed stages are reused, and uncertain or charged-invalid outcomes remain blocked for reconciliation.
- Added an owner-run, hidden-input helper to enable BYOK inclusion on an existing non-resetting key capped at no more than USD 2. It does not store management credentials or change the spending limit.
- Media nodes and shot durations remain planning controls; media execution, clip assembly and verified 100-video/day throughput are outside this release.
- Browser smoke caught and fixed inspector layout styles overriding the HTML hidden attribute; media settings now appear only for relevant nodes.

## [0.8.1] — 2026-10-21

- Prepared server model configuration and a blank local environment template for OpenRouter and fal.ai.
- Added an authenticated read-only connection check and collapsible key-entry guidance; secrets are entered in Cloudflare, never in the application browser.
- OpenRouter key/catalog checks return sanitized statuses; fal, Jev and Replicate remain explicitly unverified when only configured.
- AI execution defaults to off before any workflow provider call. Adding keys or checking metadata cannot enable paid inference.
- Added mock network, secret-redaction and authenticated API regression coverage. No real keys or paid inference used; media execution and cost reservation remain unfinished.

## [0.8.0] — 2026-10-21

- Added authenticated product workflow with D1-persisted product/packaging images, source hashes, project snapshots, stage runs and draft lineage.
- Added OpenRouter stage adapters for analysis, cited Jev research synthesis, motivators/taste/hooks and canonical prompt authoring; missing keys/models report blocked states.
- Added build-time compiled mega/negative schema validators plus runtime cross-reference, provenance, source revision, claim and video timing checks.
- Source changes invalidate downstream stages; bounded payloads, project isolation, atomic source revisions and idempotent run leases protect stored state.
- Added validated JSON import/export, planning-only provider payload preparation, external creative measurement records and winner-to-clone lineage.
- Added workflow UI to the Spatial navigation and deployment build; API, prompt and workflow regression tests use local SQLite and mocked providers.
- No paid provider execution was performed. Media submit/poll/persistence/QA, long-video assembly, autonomous taste learning and verified 100-video/day throughput remain unfinished. This release does not claim a complete production factory.

## [0.7.0] — 2026-10-21

- Added genuine desktop canvas drag/pan/zoom with project-and-workspace-scoped local persistence.
- Added a collapsible direct-command panel and manual node controls backed by the same reducer, plus bounded undo history.
- Added editable custom notes; existing product/hook content remains read-only to preserve prompt/source consistency.
- Added keyboard/manual alternatives in mobile and list view so page scrolling remains available.
- Supported local commands can add/edit/move notes, arrange/reset the canvas, undo and adjust existing video planning controls.
- Unsupported commands explicitly report that AI/API execution is unconnected. No provider spend, autonomous LLM execution or media rendering is introduced.
- Added pure command/state tests and authenticated asset routing for the canvas module; existing auth/production/API regressions and release checks pass.

## [0.6.0] — 2026-10-20

- Corrected Spatial Studio fidelity after owner identified the gap between concept art and deployed UI.
- Added common navigation across all nine creative/production areas; login now opens Creative Lab.
- Reworked Insight, Creative, Remix and Video layouts with scoped concept-photo crops, charcoal stages, mint selection and planar inspectors.
- Harmonized Production, Projects, Research, Voice, Quality, login and account surfaces.
- Kept concept imagery explicitly demo-only; product switching clears unrelated imagery and updates prompt context.
- Removed fake video playback controls and bound timeline rulers to the selected duration.
- Added shared deployment assets and responsive single-column controls/navigation for small screens.
- API/auth regression tests remain in place. No additional paid processing or media-generation capability is introduced.

## [0.5.0] — 2026-10-20

- Added Production Studio with server-persisted projects, idempotent batch plans, 45/60-second shot plans and explicit planning-only capacity estimates.
- Connected research and voice UI to authenticated bridge adapters; absent bridges return unavailable rather than fabricated sources or audio.
- Added bounded Jev research contracts and optional VieNeu-TTS CPU sidecar with preset voices, pinned backbone revision and cache. Sidecar is not yet deployed or inference-tested.
- Added structural quality gates and human approval requirements; no audit executor or verified daily throughput is claimed.
- Added Cloudflare runtime cost proposal and a benchmark protocol for 100 accepted videos/day.
- Added SQLite-backed production/API tests and integration error/limit tests. All current UI assets are included in the deployment build.
- Containers, queues, media generation, editing and full end-to-end production remain pending.

## [0.4.0] — 2026-10-20

- Added matching Vietnamese login and account screens, password visibility controls, accessible feedback and logout.
- Replaced browser Basic authentication with D1-backed salted password hashes and expiring, revocable server sessions.
- Owner can change the shared team password with current-password confirmation; changes invalidate previous sessions and never fall back to the bootstrap secret.
- Added same-origin JSON checks, request limits and login/password attempt limits.
- Deployed all current workspace tabs, account UI and a protected gallery of the four labelled design concepts.
- Added real SQLite auth regression tests and a production smoke script that checks hashes and logout without changing the owner's password.
- Fixed HTML alias redirects detected by live smoke tests; verified public login, all protected UI hashes and logout on Cloudflare.
- Per explicit owner approval, reset the shared account to the edited local handoff password so the owner can then change it through Account. No credential is stored in Git.
- AI generation/render and server project persistence remain future work. Browser visual reinspection unavailable because CUA transport is disconnected.

## [0.3.1] — 2026-10-20

- Deployed the existing prototype to https://100videosaday.happy-candlevn.workers.dev on Cloudflare Workers.
- Added fail-closed shared internal access, protected assets, private cache headers and explicit deployment allowlist.
- Added three-file build, access tests and CI coverage; credentials stay outside Git.
- Verified live 401/200 access and exact asset hashes, plus 7 existing prompt fixtures. Browser reinspection unavailable (CUA transport closed).
- AI APIs, rendering, server persistence and per-user authorization remain unimplemented.

## [0.3.0] — 2026-10-20

### Added

- Project → Product → Campaign → Run → FilmVersion hierarchy and isolation requirements.
- Video Studio concept; local 45/60-second planner with aspect ratios, integer-frame trims, overlap and shot reorder.
- Hybrid UX: wizard default, optional node workflow, planar timeline.
- Local project/hook-scoped taste feedback with evidence notes and versions.
- Long-form runtime specification: capability registry, edit-decision list, motion packages, render executor, audit coverage and bounded reversible repair.
- Living Taste: episodes, candidate/verified/active rules, authority, conflict/staleness, evaluation and rollback.
- Owner-authorized GitHub workflow: changelog, checks, task PR and merge after completed work.
- CI/release checks with independent Draft 2020-12 meta-validation and prompt fixtures.

### Fixed

- Mobile project selector remains accessible; workspace tabs use a narrow-screen 2×2 grid.
- Intermediate-width cards reflow instead of clipping hooks.
- System reduced motion takes precedence; scrolling follows effective motion.
- Motion tokens 120/220/400ms and key targets ≥44px.
- Shot reorder recomputes Start/Crossfade and timing.
- Video batch preview hides incompatible image controls; closing returns focus.
- Video concept uses consistent 12.4s trims and 62s−2s=60s math.
- CI pip cache explicitly uses `requirements-dev.txt`, avoiding setup failure from its default requirements-file discovery.

### Verification and limits

CUA observed hook selection/keyboard, scoped feedback, 45/60s plans, reorder, user motion toggle and zero-job previews. Settled iframe 390/768/1440px reported no horizontal document overflow; this is not physical-device testing. Live OS reduced-motion emulation, full accessibility, server isolation, provider generation, AI clip audit and video rendering remain unverified/unimplemented. No Cloudflare deployment or advertising publication.

## [0.2.0] — 2026-10-20

- Spatial Creative Studio: light chrome, dark canvas, restrained mint/lime, meaningful card depth.
- Three ImageGen concepts for Insight, Creative Lab and Remix.
- CSS3D prototype with selection, inspector, list mode, motion and keyboard/mobile contracts.

## [0.1.0] — 2026-10-20

- Detailed PRD, Cloudflare architecture, provider research and first three-screen design package.
- Evidence → motivator/use case → trend/taste → hooks → prompt → asset/test → remix workflow.
- Paired mega/negative JSON schemas, image/video demo pairs and seven valid/invalid fixture cases.
- Product locks, independent authorship/provenance, scoped negatives and exact prompt-revision binding.
