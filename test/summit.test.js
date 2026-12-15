'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { test, before, after } = require('node:test');
const { setup } = require('./helpers');

/** @type {Awaited<ReturnType<typeof setup>>} */
let t;
before(async () => {
  t = await setup();
});
after(() => t.close());

const player = async (uid) => (await t.request('GET', '/player', { token: `test:${uid}` })).body.data;
const win = (uid) => t.request('POST', '/levels/w1-l1/complete', {
  token: `test:${uid}`,
  body: { attempt_id: randomUUID(), percent: 100, balls_left: 3, combo_count: 0, tnt_count: 0, gold_count: 0, cleared: true },
});
const claim = (uid, claimId, amount) => t.request('POST', '/player/summit/claim', {
  token: `test:${uid}`,
  body: amount === undefined ? { claim_id: claimId } : { claim_id: claimId, amount },
});

test('POST /player/summit/claim kimlik ister', async () => {
  assert.equal((await t.request('POST', '/player/summit/claim', { body: { claim_id: 'summit-1' } })).status, 401);
});

test('zirve ödülü: 9 geçişten önce reddedilir, sonra 5000 altın bakiyeye işlenir; tekrar çift vermez', async () => {
  const before = (await player('s1')).coins;
  for (let i = 0; i < 8; i++) assert.equal((await win('s1')).status, 200);
  assert.equal((await claim('s1', 'summit-100')).status, 409);
  assert.equal((await win('s1')).status, 200);
  const afterWins = (await player('s1')).coins;
  assert.ok(afterWins >= before);

  const r = await claim('s1', 'summit-100');
  assert.equal(r.status, 200);
  assert.equal(r.body.data.coins, afterWins + 5000);
  assert.equal((await player('s1')).coins, afterWins + 5000);

  // aynı pencere (kuyruk tekrarı) → aynı bakiye, ek ödül yok
  const again = await claim('s1', 'summit-100');
  assert.equal(again.status, 200);
  assert.equal(again.body.data.coins, afterWins + 5000);

  // yeni tur aynı 24 saatte: reddedilir
  assert.equal((await claim('s1', 'summit-200')).status, 409);
});

test('zirve ödülü 24 saatte en fazla 1 kez', async () => {
  for (let i = 0; i < 9; i++) await win('s2');
  assert.equal((await claim('s2', 'summit-a1', 500)).status, 200);
  for (let i = 0; i < 9; i++) await win('s2');
  assert.equal((await claim('s2', 'summit-a2', 500)).status, 409);
});

test('zirve payı: bölüşülen miktar işlenir, 50..5000 aralığına sıkıştırılır', async () => {
  for (const [uid, amount, expected] of [['s3', 500, 500], ['s4', 10, 50], ['s5', 99999, 5000]]) {
    for (let i = 0; i < 9; i++) await win(uid);
    const before = (await player(uid)).coins;
    const r = await claim(uid, `summit-${uid}`, amount);
    assert.equal(r.status, 200);
    assert.equal(r.body.data.coins, before + expected);
  }
});

test('zirve payı: geçersiz miktar 422', async () => {
  for (const amount of [0, -5, 1.5, '500']) {
    assert.equal((await claim('s6', 'summit-bad', amount)).status, 422);
  }
});
