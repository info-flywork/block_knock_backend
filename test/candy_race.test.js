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
const claim = (uid, body) => t.request('POST', '/player/candy-race/claim', { token: `test:${uid}`, body });

test('POST /player/candy-race/claim kimlik ister', async () => {
  assert.equal((await t.request('POST', '/player/candy-race/claim', { body: { claim_id: 'race-0001', rank: 1 } })).status, 401);
});

test('şeker koşusu: 8 geçişten önce reddedilir; 1. sıra 3000 altın; tekrar çift vermez; 20 saatte ikincisi reddedilir', async () => {
  for (let i = 0; i < 7; i++) assert.equal((await win('r1')).status, 200);
  assert.equal((await claim('r1', { claim_id: 'race-100000', rank: 1 })).status, 409);
  assert.equal((await win('r1')).status, 200);
  const before = (await player('r1')).coins;

  const r = await claim('r1', { claim_id: 'race-100000', rank: 1 });
  assert.equal(r.status, 200);
  assert.equal(r.body.data.coins, before + 3000);

  const again = await claim('r1', { claim_id: 'race-100000', rank: 1 });
  assert.equal(again.status, 200);
  assert.equal(again.body.data.coins, before + 3000);

  assert.equal((await claim('r1', { claim_id: 'race-200000', rank: 2 })).status, 409);
});

test('şeker koşusu: sıraya göre sabit ödül (2. 1500, 3. 500); ilk 3 dışı geçersiz', async () => {
  for (const [uid, rank, prize] of [['r2', 2, 1500], ['r3', 3, 500]]) {
    for (let i = 0; i < 8; i++) await win(uid);
    const before = (await player(uid)).coins;
    const r = await claim(uid, { claim_id: `race-${uid}-01`, rank });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.coins, before + prize);
  }
  assert.equal((await claim('r4', { claim_id: 'race-r4-0001', rank: 4 })).status, 422);
});
