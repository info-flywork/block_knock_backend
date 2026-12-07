'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { test, before, after } = require('node:test');
const { setup } = require('./helpers');

/** @type {Awaited<ReturnType<typeof setup>>} */
let t;
before(async () => {
  t = await setup();
});
after(() => t.close());

/** test/fixtures/<ad> — Flutter mock'unun `data` alanı */
function fixture(name) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', name), 'utf8')).data;
}

/** Mock JSON'daki her alan yanıtta aynı tipte var mı (Flutter modeli bunu okur) */
function assertShape(actual, mock, where = 'data') {
  if (mock === null || mock === undefined) return;
  if (Array.isArray(mock)) {
    assert.ok(Array.isArray(actual), `${where} liste olmalı`);
    if (mock.length && actual.length) assertShape(actual[0], mock[0], `${where}[0]`);
    return;
  }
  if (typeof mock === 'object') {
    for (const k of Object.keys(mock)) {
      assert.ok(actual && k in actual, `${where}.${k} yanıtta yok`);
      assertShape(actual[k], mock[k], `${where}.${k}`);
    }
    return;
  }
  if (actual !== null) assert.equal(typeof actual, typeof mock, `${where} tipi`);
}

const A = 'test:a';
const uidOf = (uid) => t.deps.db.one('SELECT id FROM users WHERE firebase_uid = ?', [uid]).then((r) => r.id);
const player = async (uid) => (await t.request('GET', '/player', { token: `test:${uid}` })).body.data;
/** w1-l1'de TNT yok: tnt_count 1 gönderilse de sunucu 0'a kırpar → 2 + 0 + 5 = 7 */
/** @param {Record<string, any>} [o] @returns {any} */
const attempt = (o = {}) => ({ attempt_id: randomUUID(), percent: 100, balls_left: 3, combo_count: 2, tnt_count: 1, gold_count: 0, cleared: true, ...o });
const complete = (uid, levelId, body = attempt()) => t.request('POST', `/levels/${levelId}/complete`, { token: `test:${uid}`, body });
/** Oyuncunun güncel bölümünü / yıldızını doğrudan ayarlar (kilit testleri için) */
async function setPlayer(uid, { level, world, stars }) {
  await player(uid);
  await t.deps.db.run('UPDATE players SET current_level_id = ?, current_world_id = ?, total_stars = ? WHERE user_id = ?',
    [level, world, stars, await uidOf(uid)]);
}

test('GET /levels kimlik ister', async () => {
  assert.equal((await t.request('GET', '/levels')).status, 401);
});

test('GET /levels sözleşmeye uyar; ilerleme yoksa 0 / 0, sıra dünya / bölüm', async () => {
  const r = await t.request('GET', '/levels', { token: A });
  assert.equal(r.status, 200);
  assertShape(r.body.data, fixture('levels.json'));
  assert.equal(r.body.data.length, 1000);
  assert.equal(r.body.data[0].id, 'w1-l1');
  assert.ok(r.body.data.every((l) => l.stars === 0 && l.best_percent === 0));
  assert.ok(!('index' in r.body.data[0]) && !('gold_blocks' in r.body.data[0]) && !('blocks' in r.body.data[0]));
});

test('GET /splash kimlik ister', async () => {
  assert.equal((await t.request('GET', '/splash')).status, 401);
});

test('GET /splash: player + worlds + levels; GET /player ile aynı', async () => {
  await t.request('GET', '/splash', { token: 'test:splash' }); // ilk çağrı oyuncuyu oluşturur
  const r = await t.request('GET', '/splash', { token: 'test:splash' });
  assert.equal(r.status, 200);
  assertShape(r.body.data.player, fixture('player.json'));
  assertShape(r.body.data.worlds, fixture('worlds.json'));
  assertShape(r.body.data.levels, fixture('levels.json'));
  assert.equal(r.body.data.player.id, 'me');
  assert.deepEqual(r.body.data.player, await player('splash'));
  assert.ok(r.queries <= 5, `${r.queries} sorgu`);
  assert.deepEqual(r.body.data.levels, (await t.request('GET', '/levels', { token: 'test:splash' })).body.data);
});

test('POST /levels/:id/complete kimlik ister', async () => {
  assert.equal((await t.request('POST', '/levels/x1/complete')).status, 401);
});

test('complete: sözleşme (data null), ödül hesabı ve ilerleme', async () => {
  const r = await complete('c1', 'w1-l1');
  assert.equal(r.status, 200);
  assertShape(r.body.data, fixture('ok.json'));
  assert.equal(r.body.data, null);
  const p = await player('c1');
  assert.equal(p.coins, 7); // TNT'siz bölüm: kombo 2 + temizlik 5 (TNT kırpılır)
  assert.equal(p.total_stars, 3);
  assert.equal(p.current_level_id, 'w1-l2');
  const lv = (await t.request('GET', '/levels', { token: 'test:c1' })).body.data[0];
  assert.equal(lv.stars, 3);
  assert.equal(lv.best_percent, 100);
});

test('complete: tnt_count bölümdeki TNT sayısıyla kırpılır, ham değer saklanır', async () => {
  const lv = (await t.deps.catalog.levels()).find((l) => l.tnt_blocks === 0);
  await setPlayer('clip', { level: lv.id, world: lv.world_id, stars: 0 });
  const id = randomUUID();
  const r = await complete('clip', lv.id, attempt({ attempt_id: id, tnt_count: 500, combo_count: 999, balls_left: 999 }));
  assert.equal(r.status, 200);
  const row = await t.deps.db.one('SELECT * FROM level_attempts WHERE attempt_id = ?', [id]);
  assert.equal(row.reported_tnt_count, 500);
  assert.equal(row.tnt_count, 0);
  assert.equal(row.reported_balls_left, 999);
  assert.equal(row.balls_left, lv.ball_count - 1);
  assert.equal(Number(row.clipped), 1);
  assert.equal(row.combo_count, 1);
  const p = await player('clip');
  assert.equal(p.coins, row.coins_awarded);
  assert.ok(row.coins_awarded < 200);
});

test('complete: aynı attempt_id iki kez → coin bir kez, tek satır', async () => {
  const body = attempt();
  assert.equal((await complete('idem', 'w1-l1', body)).status, 200);
  assert.equal((await complete('idem', 'w1-l1', body)).status, 200);
  assert.equal((await player('idem')).coins, 7);
  const n = await t.deps.db.one('SELECT COUNT(*) AS n FROM level_attempts WHERE user_id = ?', [await uidOf('idem')]);
  assert.equal(Number(n.n), 1);
  const plays = await t.deps.db.one('SELECT plays FROM level_progress WHERE user_id = ? AND level_id = ?', [await uidOf('idem'), 'w1-l1']);
  assert.equal(plays.plays, 1);
});

test('complete: rekor yalnızca yükselir; temizlenince 3 yıldız, tekrar eklenmez', async () => {
  await complete('rec', 'w1-l1', attempt({ percent: 60, cleared: false }));
  assert.equal((await player('rec')).total_stars, 0);
  await complete('rec', 'w1-l1', attempt({ percent: 30, cleared: false }));
  let lv = (await t.request('GET', '/levels', { token: 'test:rec' })).body.data[0];
  assert.equal(lv.stars, 0);
  assert.equal(lv.best_percent, 60);
  await complete('rec', 'w1-l1', attempt());
  lv = (await t.request('GET', '/levels', { token: 'test:rec' })).body.data[0];
  assert.equal(lv.stars, 3);
  assert.equal((await player('rec')).total_stars, 3);
  await complete('rec', 'w1-l1', attempt());
  assert.equal((await player('rec')).total_stars, 3);
});

test('complete: geçilmeyen deneme sonraki bölümü açmaz', async () => {
  await complete('fail', 'w1-l1', attempt({ percent: 20, cleared: false, combo_count: 0, tnt_count: 0, balls_left: 0 }));
  const p = await player('fail');
  assert.equal(p.current_level_id, 'w1-l1');
  assert.equal(p.coins, 0);
});

test('complete: kilitli bölüm → 409 level_locked', async () => {
  const r = await complete('lock', 'w1-l3');
  assert.equal(r.status, 409);
  assert.equal(r.body.message, 'level_locked');
  assert.equal((await player('lock')).coins, 0);
});

test('complete: bilinmeyen bölüm → 404 level_not_found', async () => {
  const r = await complete('nf', 'nope');
  assert.equal(r.status, 404);
  assert.equal(r.body.message, 'level_not_found');
});

test('complete: doğrulama (422) ve izinsiz alan', async () => {
  for (const bad of [{ percent: 101 }, { percent: -1 }, { balls_left: -1 }, { combo_count: 1000 }, { cleared: 'yes' }, { attempt_id: '' }, { attempt_id: 'x'.repeat(65) }, { user_id: 'baska' }, { coins: 9999 }]) {
    assert.equal((await complete('val', 'w1-l1', { ...attempt(), ...bad })).status, 422, JSON.stringify(bad));
  }
  const { cleared, ...missing } = attempt();
  void cleared;
  assert.equal((await complete('val', 'w1-l1', missing)).status, 422);
});

test('complete: dünyanın son bölümü + yeterli yıldız → sonraki dünya açılır', async () => {
  await setPlayer('wu', { level: 'w1-l200', world: 'w1', stars: 399 });
  assert.equal((await complete('wu', 'w1-l200')).status, 200);
  const p = await player('wu');
  assert.equal(p.total_stars, 402);
  assert.ok(p.unlocked_world_ids.includes('w2'));
  assert.equal(p.current_level_id, 'w2-l1');
  assert.equal(p.current_world_id, 'w2');
});

test('complete: yıldız yetersizse sonraki dünya açılmaz, bölüm ilerlemez', async () => {
  await setPlayer('wn', { level: 'w1-l200', world: 'w1', stars: 0 });
  assert.equal((await complete('wn', 'w1-l200', attempt({ percent: 55, cleared: false }))).status, 200);
  const p = await player('wn');
  assert.ok(!p.unlocked_world_ids.includes('w2'));
  assert.equal(p.current_level_id, 'w1-l200');
  assert.equal(p.total_stars, 0);
});

test('POST /worlds/:id/reward/claim kimlik ister', async () => {
  assert.equal((await t.request('POST', '/worlds/w1/reward/claim')).status, 401);
});

const claim = (uid, world, equip = false) => t.request('POST', `/worlds/${world}/reward/claim`, { token: `test:${uid}`, body: { equip } });

test('claim: tamamlanmamış dünya → 409 world_not_completed', async () => {
  await player('g1');
  const r = await claim('g1', 'w1');
  assert.equal(r.status, 409);
  assert.equal(r.body.message, 'world_not_completed');
});

test('claim: sözleşme, ödül bir kez verilir, equip kuşandırır, tekrar idempotent', async () => {
  await player('g2');
  await t.deps.db.run('INSERT INTO level_progress (user_id, level_id, stars, best_percent, plays) VALUES (?, ?, 1, 60, 1)', [await uidOf('g2'), 'w1-l200']);
  const r = await claim('g2', 'w1');
  assert.equal(r.status, 200);
  assertShape(r.body.data, fixture('ok.json'));
  let p = await player('g2');
  assert.ok(p.owned_item_ids.includes('cannon_tomato'));
  assert.ok(p.claimed_reward_world_ids.includes('w1'));
  assert.equal(p.equipped_cannon_id, 'cannon_classic_blue');
  assert.equal(p.coins, 0);
  const again = await claim('g2', 'w1', true);
  assert.equal(again.status, 200);
  p = await player('g2');
  assert.equal(p.equipped_cannon_id, 'cannon_tomato');
  assert.equal(p.owned_item_ids.filter((i) => i === 'cannon_tomato').length, 1);
});

test('claim: ödülsüz dünya → 409 no_reward; bilinmeyen dünya → 404 world_not_found', async () => {
  const a = await claim('g3', 'w2');
  assert.equal(a.status, 409);
  assert.equal(a.body.message, 'no_reward');
  const b = await claim('g3', 'nope');
  assert.equal(b.status, 404);
  assert.equal(b.body.message, 'world_not_found');
});

test('claim: doğrulama — equip zorunlu boolean, izinsiz alan', async () => {
  assert.equal((await t.request('POST', '/worlds/w1/reward/claim', { token: 'test:g4', body: {} })).status, 422);
  assert.equal((await t.request('POST', '/worlds/w1/reward/claim', { token: 'test:g4', body: { equip: 'x' } })).status, 422);
  assert.equal((await t.request('POST', '/worlds/w1/reward/claim', { token: 'test:g4', body: { equip: true, user_id: 'x' } })).status, 422);
});

test('sahiplik: A\'nın ilerlemesi / hediyesi B\'ye geçmez', async () => {
  await complete('own-a', 'w1-l1');
  const lv = (await t.request('GET', '/levels', { token: 'test:own-b' })).body.data[0];
  assert.equal(lv.stars, 0);
  assert.equal((await player('own-b')).coins, 0);
  // B'nin attempt_id'si A ile çakışsa da kendi kaydı oluşur
  const body = attempt();
  await complete('own-a', 'w1-l2', body);
  assert.equal((await complete('own-b', 'w1-l1', body)).status, 200);
  assert.equal((await player('own-b')).coins, 7);
  assert.equal((await claim('own-b', 'w1')).status, 409);
});

test('performans: GET /levels ve /splash (2000+ satır, başka kullanıcılar)', async () => {
  await t.request('GET', '/splash', { token: 'test:perf' }); // oyuncu kaydı oluşur, katalog ısınır
  const me = await uidOf('perf');
  const levels = (await t.deps.catalog.levels()).map((l) => l.id);
  const others = (await t.deps.db.query('SELECT id FROM users WHERE id <> ? LIMIT 60', [me])).map((r) => r.id);
  await t.deps.db.run('DELETE FROM level_progress');
  const rows = [];
  for (const u of others) for (const l of levels) rows.push({ user_id: u, level_id: l, stars: 1, best_percent: 60, plays: 1 });
  await t.seedRows('level_progress', rows.length, (i) => rows[i]);
  await t.seedRows('level_attempts', 2000, (i) => ({
    user_id: others[i % others.length], attempt_id: `perf-${i}`, level_id: levels[i % levels.length], reported_percent: 60,
    reported_balls_left: 1, reported_combo_count: 0, reported_tnt_count: 0, reported_gold_count: 0, reported_cleared: 0, percent: 60,
    balls_left: 1, combo_count: 0, tnt_count: 0, gold_count: 0, cleared: 0, clipped: 0, stars: 1, passed: 1, coins_awarded: 10,
    created_at: new Date(Date.now() - i * 1000),
  }));
  // Not: sözleşme gereği 1000 bölüm tek cevapta, blok yerleşimi olmadan (istemci üretir) → bayt sınırı bu iki uçta 300 KB
  for (const url of ['/levels', '/splash']) {
    const p = await t.perf('GET', url, { token: 'test:perf' });
    assert.ok(p.p95 <= 120, `${url} p95 ${p.p95}`);
    assert.ok(p.maxQueries <= 5, `${url} ${p.maxQueries} sorgu`);
    assert.ok(p.bytes <= 300_000, `${url} ${p.bytes} bayt`);
  }
});
