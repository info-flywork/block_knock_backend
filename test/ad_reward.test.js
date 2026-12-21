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
const claim = (uid, id) => t.request('POST', '/player/ad-reward/claim', { token: `test:${uid}`, body: { claim_id: id } });

test('POST /player/ad-reward/claim kimlik ister', async () => {
  assert.equal((await t.request('POST', '/player/ad-reward/claim', { body: { claim_id: 'ad-00000001' } })).status, 401);
});

test('reklam ödülü: +100 altın; aynı claim_id çift vermez; 24 saatte 5 sınırı', async () => {
  const p0 = await player('ad1');
  assert.equal(p0.no_ads, false);
  const r = await claim('ad1', 'ad-00000001');
  assert.equal(r.status, 200);
  assert.equal(r.body.data.coins, p0.coins + 100);
  assert.equal((await claim('ad1', 'ad-00000001')).body.data.coins, p0.coins + 100);
  for (let i = 2; i <= 5; i++) assert.equal((await claim('ad1', `ad-0000000${i}`)).status, 200);
  const over = await claim('ad1', 'ad-00000006');
  assert.equal(over.status, 409);
  assert.equal(over.body.code, 'AD_REWARD_LIMIT');
  assert.equal((await player('ad1')).coins, p0.coins + 500);
});

test('reklamsız paket alan oyuncuda no_ads true', async () => {
  await player('ad2');
  const { id } = await t.deps.db.one('SELECT id FROM users WHERE firebase_uid = ?', ['ad2']);
  await t.deps.db.run('UPDATE players SET no_ads = 1 WHERE user_id = ?', [id]);
  assert.equal((await player('ad2')).no_ads, true);
});
