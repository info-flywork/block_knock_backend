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
const claim = (uid, claimId) => t.request('POST', '/player/summit/claim', { token: `test:${uid}`, body: { claim_id: claimId } });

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

  // yeni pencere: son ödülden beri yeniden 9 geçiş gerekir
  assert.equal((await claim('s1', 'summit-200')).status, 409);
});

test('zirve ödülü 24 saatte en fazla 2 kez', async () => {
  for (const id of ['summit-a1', 'summit-a2']) {
    for (let i = 0; i < 9; i++) await win('s2');
    assert.equal((await claim('s2', id)).status, 200);
  }
  for (let i = 0; i < 9; i++) await win('s2');
  assert.equal((await claim('s2', 'summit-a3')).status, 409);
});
