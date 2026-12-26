import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import worker, { authInternals } from '../cloudflare/worker.mjs';
import { handleFollowChannelsApi } from '../cloudflare/angle-radar-api.mjs';
import {
  VIRAL_FOLLOW_CHANNELS_META,
  VIRAL_FOLLOW_CHANNELS_SEED
} from '../cloudflare/viral-follow-channels-data.mjs';

function makeSqliteEnv(applyMigrations = []) {
  const db = new DatabaseSync(':memory:');
  for (const sql of applyMigrations) {
    db.exec(sql);
  }
  class Statement {
    constructor(sql, values = []) { Object.assign(this, { sql, values }); }
    bind(...values) { return new Statement(this.sql, values); }
    async first() { return db.prepare(this.sql).get(...this.values) || null; }
    async all() { return { results: db.prepare(this.sql).all(...this.values) }; }
    async run() {
      const r = db.prepare(this.sql).run(...this.values);
      return { success: true, meta: { changes: Number(r.changes) } };
    }
  }
  return {
    db,
    env: {
      AUTH_DB: {
        prepare: (sql) => new Statement(sql),
        async batch(stmts) {
          const out = [];
          for (const s of stmts) out.push(await s.run());
          return out;
        }
      }
    }
  };
}

test('data/viral-follow-channels.json matches ESM seed module with all 41 verified US/VN/Global channels and 7 owner seeds', async () => {
  const raw = await readFile(new URL('../data/viral-follow-channels.json', import.meta.url), 'utf8');
  const json = JSON.parse(raw);

  assert.equal(json.total_channels, 41);
  assert.equal(json.channels.length, 41);
  assert.equal(VIRAL_FOLLOW_CHANNELS_SEED.length, 41);
  assert.equal(json.owner_seed_count, 7);
  assert.deepEqual(json.channels, VIRAL_FOLLOW_CHANNELS_SEED);
  assert.equal(json.schema_version, VIRAL_FOLLOW_CHANNELS_META.schema_version);

  const ids = new Set();
  for (const ch of json.channels) {
    assert.ok(ch.id && !ids.has(ch.id), `Duplicate or missing id: ${ch.id}`);
    ids.add(ch.id);
    assert.match(ch.url, /^https:\/\//u, `Invalid channel URL: ${ch.url}`);
    assert.ok(['VN', 'US', 'GLOBAL'].includes(ch.market));
    assert.ok(['drama_storytelling', 'tvc_creative_ads', 'pro_product_intro', 'comedy_viral_skits'].includes(ch.category));
    assert.ok(['S', 'A', 'B'].includes(ch.tier));
    for (const s of ch.sample_urls || []) {
      assert.match(s, /^https:\/\//u, `Invalid sample URL for ${ch.id}: ${s}`);
    }
  }

  assert.equal(json.market_counts.VN, 23);
  assert.equal(json.market_counts.US, 16);
  assert.equal(json.market_counts.GLOBAL, 2);

  // Verify all 7 owner-seeded FB channels & exact sample reel/video URLs
  const byId = new Map(json.channels.map((c) => [c.id, c]));
  for (const id of [
    'vn_sunhouse_group',
    'vn_le_tuan_khang',
    'vn_minh_ca_duoi',
    'vn_xe_layy',
    'vn_anh_mat_vuong',
    'vn_chinh_nghia',
    'vn_vu_tru_xa_lo'
  ]) {
    const ch = byId.get(id);
    assert.ok(ch, `Missing owner seed channel ${id}`);
    assert.equal(ch.owner_seed, true, `${id} must be owner_seed: true`);
    assert.ok(ch.benchmark_metrics, `${id} must include verified FB benchmark_metrics`);
  }

  assert.ok(byId.get('vn_sunhouse_group').sample_urls.includes('https://www.facebook.com/reel/1164750093201547'));
  const ltk = byId.get('vn_le_tuan_khang');
  assert.equal(ltk.followers, 3642423);
  assert.ok(ltk.sample_urls.some((u) => u.includes('1773046596932217')));
  assert.ok(ltk.sample_urls.some((u) => u.includes('1040103891156415')));
  assert.ok(ltk.sample_urls.some((u) => u.includes('1667352990335554')));

  assert.ok(byId.get('vn_minh_ca_duoi').sample_urls.includes('https://www.facebook.com/reel/29090603807257346'));
  assert.equal(byId.get('vn_minh_ca_duoi').benchmark_metrics.reaction_rate_vs_play_pct, 2.895);

  assert.ok(byId.get('vn_xe_layy').sample_urls.includes('https://www.facebook.com/reel/1185367470490933'));
  assert.equal(byId.get('vn_xe_layy').benchmark_metrics.asl_sec, 2.75);

  assert.ok(byId.get('vn_anh_mat_vuong').sample_urls.includes('https://www.facebook.com/reel/2429781334426031'));
  assert.equal(byId.get('vn_anh_mat_vuong').benchmark_metrics.asl_sec, 1.88);

  assert.ok(byId.get('vn_chinh_nghia').sample_urls.includes('https://www.facebook.com/reel/1210646146770533/'));
  assert.equal(byId.get('vn_chinh_nghia').benchmark_metrics.view_to_play_ratio_pct, 58.3);

  assert.ok(byId.get('vn_vu_tru_xa_lo').sample_urls.includes('https://www.facebook.com/reel/2082370582469746'));
  assert.equal(byId.get('vn_vu_tru_xa_lo').benchmark_metrics.view_to_play_ratio_pct, 50.9);
});

test('handleFollowChannelsApi serves static fallback when D1 absent and supports lazy DDL + create + update_meta + validation', async () => {
  const staticRes = await handleFollowChannelsApi(
    new Request('https://studio.example/api/angle-radar/follow-channels'),
    {},
    'session_ui'
  );
  assert.equal(staticRes.status, 200);
  const staticJson = await staticRes.json();
  assert.equal(staticJson.ok, true);
  assert.equal(staticJson.storage, 'static_fallback');
  assert.equal(staticJson.totalCount, 41);
  assert.equal(staticJson.ownerSeedCount, 7);

  // Unmigrated D1 should auto-create table via lazy CREATE TABLE IF NOT EXISTS
  const { env } = makeSqliteEnv([]);
  const getOwner = await handleFollowChannelsApi(
    new Request('https://studio.example/api/angle-radar/follow-channels?ownerSeed=1'),
    env,
    'session_ui'
  );
  assert.equal(getOwner.status, 200);
  const ownerJson = await getOwner.json();
  assert.equal(ownerJson.storage, 'd1_live');
  assert.equal(ownerJson.totalCount, 41);
  assert.equal(ownerJson.filteredCount, 7);

  // Reject invalid URLs and seed overwrite
  const badUrlRes = await handleFollowChannelsApi(
    new Request('https://studio.example/api/angle-radar/follow-channels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Bad JS Channel', url: 'javascript:alert(1)', market: 'VN', category: 'comedy_viral_skits' })
    }),
    env,
    'session_ui'
  );
  assert.equal(badUrlRes.status, 400);

  const httpUrlRes = await handleFollowChannelsApi(
    new Request('https://studio.example/api/angle-radar/follow-channels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Insecure Channel', url: 'http://example.com', market: 'VN', category: 'comedy_viral_skits' })
    }),
    env,
    'session_ui'
  );
  assert.equal(httpUrlRes.status, 400);

  const overwriteSeedRes = await handleFollowChannelsApi(
    new Request('https://studio.example/api/angle-radar/follow-channels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'vn_sunhouse_group', name: 'Fake', url: 'https://example.com', market: 'VN', category: 'pro_product_intro' })
    }),
    env,
    'session_ui'
  );
  assert.equal(overwriteSeedRes.status, 409);

  // Create a valid user-added channel
  const createRes = await handleFollowChannelsApi(
    new Request('https://studio.example/api/angle-radar/follow-channels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Bếp Nhà An',
        handle: '@bepnhaan',
        url: 'https://www.tiktok.com/@bepnhaan',
        market: 'VN',
        platform: 'tiktok',
        category: 'pro_product_intro',
        tier: 'A',
        hook_signature: 'Đặt chảo nóng lên bếp + âm thanh xèo 0.5s',
        retention_secret: 'Demo rửa 1 chạm cuối clip',
        what_to_study: 'Ánh sáng cửa sổ bếp thật VN',
        sample_urls: ['https://www.tiktok.com/@bepnhaan/video/1234567890', 'javascript:evil()'],
        notes: 'Test thêm mới từ Web App'
      })
    }),
    env,
    'session_ui'
  );
  assert.equal(createRes.status, 201);
  const createJson = await createRes.json();
  assert.equal(createJson.ok, true);
  assert.equal(createJson.totalCount, 42);
  assert.equal(createJson.channel.source_kind, 'user_added');
  assert.ok(!JSON.stringify(createJson.channel.sample_urls).includes('javascript:'));

  // Update follow status & notes on seeded channel without clobbering benchmark metrics
  const metaRes = await handleFollowChannelsApi(
    new Request('https://studio.example/api/angle-radar/follow-channels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_meta',
        id: 'vn_chinh_nghia',
        is_following: false,
        notes: 'Làm 1 tập "Nhân viên bán chảo ở thế giới nói thật"'
      })
    }),
    env,
    'session_ui'
  );
  assert.equal(metaRes.status, 200);
  const metaJson = await metaRes.json();
  assert.equal(metaJson.channel.is_following, false);
  assert.equal(metaJson.channel.owner_seed, true);
  assert.equal(metaJson.channel.benchmark_metrics.view_to_play_ratio_pct, 58.3);
  assert.match(metaJson.channel.notes, /thế giới nói thật/u);

  // Confirm search & market filters work on merged D1 state
  const searchRes = await handleFollowChannelsApi(
    new Request('https://studio.example/api/angle-radar/follow-channels?market=VN&q=b%E1%BA%BFp%20nh%C3%A0%20an'),
    env,
    'session_ui'
  );
  const searchJson = await searchRes.json();
  assert.equal(searchJson.totalCount, 42);
  assert.equal(searchJson.userAddedCount, 1);
  assert.equal(searchJson.filteredCount, 1);
  assert.equal(searchJson.channels[0].name, 'Bếp Nhà An');
});

test('Worker gates /api/angle-radar/follow-channels behind session auth & same-origin POST', async () => {
  const authSql = await readFile(new URL('../cloudflare/migrations/0001_auth.sql', import.meta.url), 'utf8');
  const followSql = await readFile(new URL('../cloudflare/migrations/0032_viral_follow_channels.sql', import.meta.url), 'utf8');
  const { db, env } = makeSqliteEnv([authSql, followSql]);

  // Unauthenticated GET -> 401
  const unauthGet = await worker.fetch(new Request('https://studio.example/api/angle-radar/follow-channels'), env);
  assert.equal(unauthGet.status, 401);

  // Cross-origin POST -> 403
  const crossPost = await worker.fetch(
    new Request('https://studio.example/api/angle-radar/follow-channels', {
      method: 'POST',
      headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'X', url: 'https://example.com' })
    }),
    env
  );
  assert.equal(crossPost.status, 403);

  // Create valid session & verify authenticated GET returns 41 channels
  const now = Math.floor(Date.now() / 1000);
  const rawToken = 'valid-test-session-token-0123456789';
  const tokenHash = await authInternals.sha256(rawToken);
  db.prepare(
    'INSERT INTO auth_credentials (id, username, salt, password_hash, iterations, credential_version, created_at, updated_at) VALUES (1, ?, ?, ?, ?, 1, ?, ?)'
  ).run('team', 'salt', 'hash', 100000, now, now);
  db.prepare(
    'INSERT INTO auth_sessions (token_hash, credential_version, created_at, expires_at, revoked_at) VALUES (?, 1, ?, ?, NULL)'
  ).run(tokenHash, now, now + 3600);

  const okGet = await worker.fetch(
    new Request('https://studio.example/api/angle-radar/follow-channels', {
      headers: { Cookie: `${authInternals.COOKIE_NAME}=${rawToken}` }
    }),
    env
  );
  assert.equal(okGet.status, 200);
  const okJson = await okGet.json();
  assert.equal(okJson.ok, true);
  assert.equal(okJson.totalCount, 41);
  assert.equal(okJson.storage, 'd1_live');
});

test('angle-radar.js mounts #followChannelsLibraryPanel safely with no innerHTML usage, 4 categories, Copy Brief & Add Channel form', async () => {
  const src = await readFile(new URL('../prototype-v2/angle-radar.js', import.meta.url), 'utf8');
  assert.match(src, /panel\.id\s*=\s*"followChannelsLibraryPanel"/u);
  assert.match(src, /Kho Thư Viện Kênh Follow \(US & VN\)/u);
  assert.match(src, /\/api\/angle-radar\/follow-channels/u);
  assert.match(src, /Drama Siêu Cuốn/u);
  assert.match(src, /TVC Creative Ads/u);
  assert.match(src, /Giới Thiệu SP \(Sunhouse\)/u);
  assert.match(src, /Hài · Giải Trí \(Lê Tuấn Khang\)/u);
  assert.match(src, /Copy Brief cho Content Director/u);
  assert.match(src, /\+ Thêm Kênh Follow Mới/u);
  assert.match(src, /noopener noreferrer/u);
  assert.doesNotMatch(src, /innerHTML/u);
});
