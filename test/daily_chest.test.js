'use strict';

const assert = require('node:assert/strict');
const { test, before, after } = require('node:test');
const { setup } = require('./helpers');

/** @type {Awaited<ReturnType<typeof setup>>} */
let t;
before(async () => {
  t = await setup();
});
after(() => t.close());

const player = async (uid) => (await t.request('GET', '/player', { token: `test:${uid}` })).body.data;
const claim = (uid, body) => t.request('POST', '/player/daily-chest/claim', { token: `test:${uid}`, body });

test('POST /player/daily-chest/claim kimlik ister', async () => {
  assert.equal((await t.request('POST', '/player/daily-chest/claim', { body: { claim_id: 'chest-0001' } })).status, 401);
});

test('günlük sandık: altın ve haklar işlenir; aynı claim_id tekrarı çift vermez; 23 saatte ikinci sandık reddedilir', async () => {
  const p0 = await player('c1');
  const r = await claim('c1', { claim_id: 'chest-2026-12-15', coins: 300, giant: 2, rocket: 1 });
  assert.equal(r.status, 200);
  assert.equal(r.body.data.coins, p0.coins + 300);
  const p1 = await player('c1');
  assert.equal(p1.coins, p0.coins + 300);
  assert.equal(p1.giant_shots, p0.giant_shots + 2);
  assert.equal(p1.rocket_shots, p0.rocket_shots + 1);

  const again = await claim('c1', { claim_id: 'chest-2026-12-15', coins: 300, giant: 2, rocket: 1 });
  assert.equal(again.status, 200);
  assert.equal(again.body.data.coins, p0.coins + 300);
  assert.equal((await player('c1')).giant_shots, p0.giant_shots + 2);

  assert.equal((await claim('c1', { claim_id: 'chest-2026-12-16', coins: 100 })).status, 409);
});

test('günlük sandık: üst sınırlara sıkıştırılır (500 altın, 2 bomba, 1 roket)', async () => {
  const p0 = await player('c2');
  const r = await claim('c2', { claim_id: 'chest-big-0001', coins: 99999, giant: 50, rocket: 9 });
  assert.equal(r.status, 200);
  const p1 = await player('c2');
  assert.equal(p1.coins, p0.coins + 500);
  assert.equal(p1.giant_shots, p0.giant_shots + 2);
  assert.equal(p1.rocket_shots, p0.rocket_shots + 1);
});

test('günlük sandık: yalnız can ödülü (altın 0) de kabul edilir', async () => {
  const p0 = await player('c3');
  const r = await claim('c3', { claim_id: 'chest-lives-01' });
  assert.equal(r.status, 200);
  assert.equal(r.body.data.coins, p0.coins);
});
