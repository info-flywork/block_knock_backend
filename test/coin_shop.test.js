'use strict';

// Üretildi: tools/backend_stub.py — kimlik testleri hazır; sözleşme / iş kuralı / sahiplik / performans testlerini yaz
// (todo olanları gerçek teste çevir — altın örnek templates/node_backend_example/test/notes.test.js).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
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
void assertShape;
void fixture;

test('POST /store/coin-packs/:id/purchase kimlik ister', async () => {
  assert.equal((await t.request('POST', '/store/coin-packs/x1/purchase')).status, 401);
});

const PRODUCT = 'Block_Knock_coins_5k';
/** @param {string} token @param {any} [body] @param {Record<string, string>} [headers] @param {string} [pack] */
const buy = (token, body = { product_id: PRODUCT }, headers = {}, pack = 'coins_5k') =>
  t.request('POST', `/store/coin-packs/${pack}/purchase`, { token, body, headers });
const coinsOf = async (uid) => (await t.deps.db.one('SELECT p.coins FROM players p JOIN users u ON u.id = p.user_id WHERE u.firebase_uid = ?', [uid])).coins;

test('POST /store/coin-packs/:id/purchase sözleşmeye uyar (mock alanları)', async () => {
  const r = await buy('test:a', undefined, { 'Idempotency-Key': 'k-contract' });
  assert.equal(r.status, 200);
  assertShape(r.body.data, fixture('coin_pack_purchase.json'));
  assert.equal(r.body.data.pack_id, 'coins_5k');
  assert.equal(r.body.data.coins_added, 5000);
  assert.equal(r.body.data.balance, await coinsOf('a'));
  assert.equal(r.body.data.balance, 5000);
});

test('satın alma: yok paket 404, product uyuşmazlığı 422, fazla alan 422', async () => {
  const none = await buy('test:b', { product_id: PRODUCT }, {}, 'coins_nope');
  assert.equal(none.status, 404);
  assert.equal(none.body.message, 'pack_not_found');
  const mismatch = await buy('test:b', { product_id: 'Block_Knock_1000_coins' });
  assert.equal(mismatch.status, 422);
  assert.equal(mismatch.body.message, 'product_mismatch');
  assert.equal((await buy('test:b', { product_id: PRODUCT, coins: 99999 })).status, 422);
  assert.equal((await buy('test:b', {})).status, 422);
});

test('satın alma: coin tutarı paketten gelir; aynı Idempotency-Key çift coin vermez', async () => {
  const h = { 'Idempotency-Key': 'k-twice' };
  const r1 = await buy('test:c', undefined, h);
  const r2 = await buy('test:c', undefined, h);
  assert.equal(r1.status, 200);
  assert.equal(r2.status, 200);
  assert.equal(r2.body.data.id, r1.body.data.id);
  assert.equal(await coinsOf('c'), 5000);
});

test('satın alma: aynı mağaza işlemi RevenueCat ile yinelense de coin bir kez verilir', async () => {
  t.deps.revenueCat.enabled = true;
  t.deps.revenueCat.getSubscriber = async () => ({
    entitlements: {},
    non_subscriptions: { [PRODUCT]: [{ id: 'rc-1', store_transaction_id: 'tx-rc-1', store: 'app_store', purchase_date: new Date().toISOString() }] },
  });
  try {
    const r1 = await buy('test:d');
    const r2 = await buy('test:d');
    assert.equal(r1.status, 200);
    assert.equal(r2.body.data.id, r1.body.data.id);
    assert.equal(r2.body.data.balance, 5000);
    // işlem yoksa 409 purchase_not_found
    t.deps.revenueCat.getSubscriber = async () => ({ entitlements: {}, non_subscriptions: {} });
    const none = await buy('test:d-none');
    assert.equal(none.status, 409);
    assert.equal(none.body.message, 'purchase_not_found');
    // RevenueCat hatası → 503, coin değişmez
    t.deps.revenueCat.getSubscriber = async () => { throw new Error('timeout'); };
    const down = await buy('test:d-none');
    assert.equal(down.status, 503);
    assert.equal(await coinsOf('d-none'), 0);
  } finally {
    t.deps.revenueCat.enabled = false;
  }
});

test('satın alma: production + RevenueCat kapalı → 503 billing_unavailable', async () => {
  const { createService } = require('../src/modules/coin_shop/service');
  const prod = createService({ ...t.deps, config: { ...t.deps.config, NODE_ENV: 'production' } });
  await t.request('POST', '/purchases/restore', { token: 'test:prod' });
  const { id } = await t.deps.db.one('SELECT id FROM users WHERE firebase_uid = ?', ['prod']);
  await assert.rejects(
    prod.createStoreCoinPacksPurchase({ id }, { id: 'coins_5k', product_id: PRODUCT }),
    (/** @type {any} */ e) => e.status === 503 && e.message === 'billing_unavailable',
  );
  assert.equal(await coinsOf('prod'), 0);
});

test('sahiplik: satın alma yalnızca kendi bakiyesini artırır (A → B etkilenmez)', async () => {
  await buy('test:owner-a', undefined, { 'Idempotency-Key': 'k-own' });
  await t.request('POST', '/purchases/restore', { token: 'test:owner-b' });
  assert.equal(await coinsOf('owner-a'), 5000);
  assert.equal(await coinsOf('owner-b'), 0);
});

test('POST /purchases/restore kimlik ister', async () => {
  assert.equal((await t.request('POST', '/purchases/restore')).status, 401);
});

test('POST /purchases/restore sözleşmeye uyar (mock alanları)', async () => {
  const r = await t.request('POST', '/purchases/restore', { token: 'test:r1', body: {} });
  assert.equal(r.status, 200);
  assertShape(r.body.data, fixture('purchases_restore.json'));
  assert.equal(r.body.data.restored_count, 0);
  assert.equal(r.body.data.balance, 0);
  assert.match(r.body.data.id, /^restore_/);
});

test('restore: RevenueCat işlemlerini bir kez verir, ikincisi 0', async () => {
  t.deps.revenueCat.enabled = true;
  t.deps.revenueCat.getSubscriber = async () => ({
    entitlements: {},
    non_subscriptions: { Block_Knock_1000_coins: [{ id: 'rc-r', store_transaction_id: 'tx-restore-1', store: 'play_store', purchase_date: new Date().toISOString() }] },
  });
  try {
    const r1 = await t.request('POST', '/purchases/restore', { token: 'test:r2' });
    assert.equal(r1.body.data.restored_count, 1);
    assert.equal(r1.body.data.balance, 1000);
    const r2 = await t.request('POST', '/purchases/restore', { token: 'test:r2' });
    assert.equal(r2.body.data.restored_count, 0);
    assert.equal(r2.body.data.balance, 1000);
    t.deps.revenueCat.getSubscriber = async () => { throw new Error('timeout'); };
    const down = await t.request('POST', '/purchases/restore', { token: 'test:r2' });
    assert.equal(down.status, 503);
    assert.equal(await coinsOf('r2'), 1000);
  } finally {
    t.deps.revenueCat.enabled = false;
  }
});

test('paket: coin + dört güç hakkı + reklamsız verilir', async () => {
  const r = await buy('test:bundle', { product_id: 'Block_Knock_bundle_premium' }, { 'Idempotency-Key': 'k-bundle' }, 'bundle_premium');
  assert.equal(r.status, 200);
  assert.equal(r.body.data.coins_added, 8000);
  const row = await t.deps.db.one('SELECT p.coins, p.triple_shots, p.giant_shots, p.mega_shots, p.rocket_shots, p.no_ads FROM players p JOIN users u ON u.id = p.user_id WHERE u.firebase_uid = ?', ['bundle']);
  assert.deepEqual({ ...row }, { coins: 8000, triple_shots: 8, giant_shots: 8, mega_shots: 8, rocket_shots: 8, no_ads: true });
});

test('eski paket kimliği (210) hâlâ verilir, katalogda görünmez', async () => {
  const { consumables } = require('../src/modules/coin_shop/products');
  assert.ok(consumables.Block_Knock_bundle_box);
  assert.equal(await t.deps.catalog.packById('bundle_box'), null);
});

test('reklamsız paket: coin vermez, yalnız reklamları kaldırır', async () => {
  const { consumables } = require('../src/modules/coin_shop/products');
  const calls = [];
  const deps = {
    player: {
      credit: async () => calls.push('credit'),
      addShots: async () => calls.push('shots'),
      setNoAds: async () => calls.push('no_ads'),
    },
  };
  for (const id of ['Block_Knock_no_ads', 'block_knock_no_ads']) {
    calls.length = 0;
    const r = await consumables[id].grant('u1', null, deps);
    assert.deepEqual(calls, ['no_ads']);
    assert.equal(r.coins, 0);
    assert.equal(r.no_ads, true);
  }
});
