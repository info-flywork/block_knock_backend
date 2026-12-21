'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { test, before, after } = require('node:test');
const { setup } = require('./helpers');

/** @type {any} */
let t;
before(async () => { t = await setup(); });
after(async () => { await t?.close(); });

const tok = (uid) => `test:${uid}`;
const player = async (uid) => (await t.request('GET', '/player', { token: tok(uid) })).body.data;
const uidOf = (uid) => t.deps.db.one('SELECT id FROM users WHERE firebase_uid = ?', [uid]).then((r) => r.id);
const nick = (uid, nickname) => t.request('POST', '/player/nickname', { token: tok(uid), body: { nickname } });
const board = async (uid) => (await t.request('GET', '/leaderboard', { token: tok(uid) })).body.data;
async function setBest(uid, best, stars) {
  await player(uid);
  await t.deps.db.run('UPDATE players SET best_level = ?, total_stars = ?, best_level_at = CURRENT_TIMESTAMP(3) WHERE user_id = ?',
    [best, stars, await uidOf(uid)]);
}

test('kimlik ister', async () => {
  assert.equal((await t.request('GET', '/leaderboard')).status, 401);
  assert.equal((await t.request('POST', '/player/nickname', { body: { nickname: 'abc' } })).status, 401);
});

test('ad doğrulama (422) ve kayıt', async () => {
  for (const bad of ['a', 'x'.repeat(17), '<script>', '', 'a\nb']) {
    assert.equal((await nick('v', bad)).status, 422, JSON.stringify(bad));
  }
  const r = await nick('v', '  Kedi Şef_1 ');
  assert.equal(r.status, 200);
  assert.equal(r.body.data.nickname, 'Kedi Şef_1');
  assert.equal((await player('v')).nickname, 'Kedi Şef_1');
});

test('ad benzersiz: başkasındaki ad 409, büyük/küçük harf fark etmez', async () => {
  assert.equal((await nick('u1', 'Şeker Usta')).status, 200);
  const taken = await nick('u2', 'Şeker Usta');
  assert.equal(taken.status, 409);
  assert.equal(taken.body.code, 'NICKNAME_TAKEN');
  assert.equal((await nick('u2', 'şeker usta')).status, 409);
  assert.equal((await player('u2')).nickname, null);
  // kendi adını yeniden kaydetmek sorun değil
  assert.equal((await nick('u1', 'Şeker Usta')).status, 200);
  // ad bırakılınca başkası alabilir
  assert.equal((await nick('u1', 'Yeni Ad')).status, 200);
  assert.equal((await nick('u2', 'Şeker Usta')).status, 200);
});

test('sıra: en yüksek bölüm, eşitlikte yıldız; adı olmayan listede yok', async () => {
  await setBest('l1', 30, 50); await nick('l1', 'Bir');
  await setBest('l2', 40, 10); await nick('l2', 'İki');
  await setBest('l3', 30, 80); await nick('l3', 'Üç');
  await setBest('l4', 99, 300); // adsız
  const b = await board('l1');
  const names = b.entries.map((e) => e.nickname);
  assert.deepEqual(names.slice(0, 3), ['İki', 'Üç', 'Bir']);
  assert.ok(!b.entries.some((e) => e.level === 99));
  const me = b.entries.find((e) => e.is_me);
  assert.equal(me.nickname, 'Bir');
  assert.equal(b.me.rank, me.rank);
  assert.equal(b.me.level, 30);
  const anon = await board('l4');
  assert.equal(anon.me.rank, null);
  assert.equal(anon.me.nickname, null);
});

test('bölüm geçince best_level yükselir, düşmez', async () => {
  await player('bp');
  const r = await t.request('POST', '/levels/w1-l1/complete', {
    token: tok('bp'),
    body: { attempt_id: randomUUID(), percent: 100, balls_left: 3, combo_count: 0, tnt_count: 0, gold_count: 0, cleared: true },
  });
  assert.equal(r.status, 200);
  const row = await t.deps.db.one('SELECT best_level FROM players WHERE user_id = ?', [await uidOf('bp')]);
  assert.equal(row.best_level, 1);
  await nick('bp', 'Geçen');
  assert.equal((await board('bp')).me.level, 1);
});

test('avatar: doğrulama, kayıt ve sıralamada görünür', async () => {
  const av = (uid, avatar) => t.request('POST', '/player/avatar', { token: tok(uid), body: { avatar } });
  assert.equal((await t.request('POST', '/player/avatar', { body: { avatar: 'cat' } })).status, 401);
  assert.equal((await av('a1', 'dragon')).status, 422);
  assert.equal((await player('a1')).avatar, null);
  const r = await av('a1', 'fox');
  assert.equal(r.status, 200);
  assert.equal(r.body.data.avatar, 'fox');
  assert.equal((await player('a1')).avatar, 'fox');
  await setBest('a1', 999, 1); await nick('a1', 'Tilki');
  const b = await board('a1');
  assert.equal(b.entries.find((e) => e.is_me).avatar, 'fox');
  assert.equal(b.me.avatar, 'fox');
});
