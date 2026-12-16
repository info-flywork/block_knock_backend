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
const claim = (uid, body) => t.request('POST', '/player/lucky-box/claim', { token: `test:${uid}`, body });

test('POST /player/lucky-box/claim kimlik ister', async () => {
  assert.equal((await t.request('POST', '/player/lucky-box/claim', { body: { claim_id: 'lucky-0001' } })).status, 401);
});

test('şanslı kutu: altın ve haklar işlenir; aynı claim_id tekrarı çift vermez; 23 saatte ikinci sandık reddedilir', async () => {
  const p0 = await player('lb1');
  const r = await claim('lb1', { claim_id: 'lucky-2026-12-15', coins: 300, giant: 1, rocket: 1 });
  assert.equal(r.status, 200);
  assert.equal(r.body.data.coins, p0.coins + 300);
  const p1 = await player('lb1');
  assert.equal(p1.coins, p0.coins + 300);
  assert.equal(p1.giant_shots, p0.giant_shots + 1);
  assert.equal(p1.rocket_shots, p0.rocket_shots + 1);

  const again = await claim('lb1', { claim_id: 'lucky-2026-12-15', coins: 300, giant: 1, rocket: 1 });
  assert.equal(again.status, 200);
  assert.equal(again.body.data.coins, p0.coins + 300);
  assert.equal((await player('lb1')).giant_shots, p0.giant_shots + 1);

  assert.equal((await claim('lb1', { claim_id: 'lucky-2026-12-16', coins: 100 })).status, 409);
});

test('şanslı kutu: üst sınırlara sıkıştırılır (500 altın, 1 bomba, 1 roket)', async () => {
  const p0 = await player('lb2');
  const r = await claim('lb2', { claim_id: 'lucky-big-0001', coins: 99999, giant: 50, rocket: 9 });
  assert.equal(r.status, 200);
  const p1 = await player('lb2');
  assert.equal(p1.coins, p0.coins + 500);
  assert.equal(p1.giant_shots, p0.giant_shots + 1);
  assert.equal(p1.rocket_shots, p0.rocket_shots + 1);
});

test('şanslı kutu: yalnız can ödülü (altın 0) de kabul edilir', async () => {
  const p0 = await player('lb3');
  const r = await claim('lb3', { claim_id: 'lucky-lives-01' });
  assert.equal(r.status, 200);
  assert.equal(r.body.data.coins, p0.coins);
});
