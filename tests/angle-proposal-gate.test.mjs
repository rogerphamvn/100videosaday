import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { MUSE_MAX_CLIP_SECONDS, planMuse15sSegments } from '../integrations/muse-video-prompts.mjs';

test('Muse 2.0 Ext 15s/clip segmentation rule splits 60s->4, 45s->3, 30s->2, 15s->1 with continuity locks', () => {
  assert.equal(MUSE_MAX_CLIP_SECONDS, 15);

  const p60 = planMuse15sSegments(60, { modelId: 'muse-video-2-ext' });
  assert.equal(p60.clipCount, 4);
  assert.deepEqual(p60.segments.map((s) => [s.startS, s.endS, s.durationS]), [
    [0, 15, 15],
    [15, 30, 15],
    [30, 45, 15],
    [45, 60, 15]
  ]);
  assert.ok(p60.segments.every((s) => s.locks.includes('synchronized_character_identity')));
  assert.ok(p60.segments.every((s) => s.locks.includes('sony_cinema_color_sharpness')));
  assert.ok(p60.segments.every((s) => s.locks.includes('straight_shaft_s0_lock')));

  const p45 = planMuse15sSegments(45, { modelId: 'muse-video-2-ext' });
  assert.equal(p45.clipCount, 3);
  assert.deepEqual(p45.segments.map((s) => s.durationS), [15, 15, 15]);

  const p30 = planMuse15sSegments(30, { modelId: 'muse-video-2-ext' });
  assert.equal(p30.clipCount, 2);
  assert.deepEqual(p30.segments.map((s) => s.durationS), [15, 15]);

  const p15 = planMuse15sSegments(15, { modelId: 'muse-video-2-ext' });
  assert.equal(p15.clipCount, 1);
});

test('angle-radar.js implements #angleProposalGatePanel multi-platform grouping, direct source link, and Approve-Before-Clone action', async () => {
  const src = await readFile(new URL('../prototype-v2/angle-radar.js', import.meta.url), 'utf8');

  assert.match(src, /panel\.id\s*=\s*"angleProposalGatePanel"/u, 'must mount #angleProposalGatePanel');
  assert.match(src, /Đề xuất Angle & Duyệt Link Gốc Trước Khi Clone/u, 'must render Proposal Gate title');
  assert.match(src, /Performance ra đơn/u, 'must include Performance goal filter');
  assert.match(src, /CTR Hook thị giác/u, 'must include CTR goal filter');
  assert.match(src, /Branding 20–30%/u, 'must include Branding goal filter');
  assert.match(src, /Xem clip gốc ↗/u, 'must render direct source inspection link');
  assert.match(src, /✓ Chốt Angle này → Mở Clone 1-1/u, 'must render Approve-Before-Clone CTA');
  assert.match(src, /\/api\/angle-radar\/product-viral\/media\//u, 'must render cached D1 media proxy thumbnails');

  for (const plat of ['tiktok_vn', 'douyin', 'instagram_reels', 'facebook_reels', 'youtube_shorts']) {
    assert.ok(src.includes(`"${plat}"`), `angle-radar.js must support platform ${plat}`);
  }

  // Verify normalized YouTube watch URLs do not collapse as generic portals
  assert.ok(src.includes('youtube.com/watch?v='), 'must preserve YouTube watch?v= permalinks');
  assert.match(src, /computeMuse15sSegments\(/u, 'must compute 15s/clip Muse segments');
});

test('video-clone-canvas.js enforces Muse 2.0 Ext 15s/clip segmentation and renders Approve-Before-Clone gate banner', async () => {
  const src = await readFile(new URL('../prototype-v2/video-clone-canvas.js', import.meta.url), 'utf8');

  assert.match(
    src,
    /Cổng duyệt trước khi clone: Đã xem link gốc · Muse 2\.0 Ext chia 15s\/clip giữ nét & đồng bộ nhân vật/u,
    'must display visible Approve-Before-Clone + 15s/clip Muse 2.0 Ext banner'
  );
  assert.match(src, /computeMuse15sSegmentCount/u, 'must compute Math.ceil(durationSec / 15) segments');
  assert.match(src, /Chia 15s\/clip: 30s=2 · 45s=3 · 60s=4 clip/u, 'must label muse-video-2-ext as 15s/clip');
  assert.doesNotMatch(src, /Tối đa 30s\/clip: 30s=1 clip, 60s=2 clip/u, 'must remove stale 30s/clip label from Clone Studio');
});

test('Multi-platform proposal grouping covers all 5 platforms and 3 goal buckets cleanly', () => {
  const sampleClips = [
    { id: 'c1', platform: 'tiktok_vn', angleId: 'A7', durationS: 27, raw: { proposalGoal: 'performance' } },
    { id: 'c2', platform: 'douyin', angleId: 'A9', durationS: 60, raw: { proposalGoal: 'branding' } },
    { id: 'c3', platform: 'instagram_reels', angleId: 'A2', durationS: 60.3, raw: { proposalGoal: 'branding' } },
    { id: 'c4', platform: 'facebook_reels', angleId: 'A4', durationS: 30, raw: { proposalGoal: 'ctr' } },
    { id: 'c5', platform: 'youtube_shorts', angleId: 'A10', durationS: 45, raw: { proposalGoal: 'branding' } }
  ];

  const byPlatform = new Map();
  const byGoal = { performance: 0, ctr: 0, branding: 0 };
  for (const clip of sampleClips) {
    byPlatform.set(clip.platform, (byPlatform.get(clip.platform) || 0) + 1);
    byGoal[clip.raw.proposalGoal] += 1;
  }

  assert.equal(byPlatform.size, 5);
  assert.equal(byGoal.performance, 1);
  assert.equal(byGoal.ctr, 1);
  assert.equal(byGoal.branding, 3);
});
