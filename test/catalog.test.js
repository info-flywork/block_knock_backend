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

test('GET /worlds sözleşmeye uyar; düz liste, number ASC, level_count levels\'tan, herkese açık önbellek', async () => {
  const r = await t.request('GET', '/worlds');
  assert.equal(r.status, 200);
  assert.ok(Array.isArray(r.body.data));
  assertShape(r.body.data, fixture('worlds.json'));
  assert.deepEqual(r.body.data, fixture('worlds.json'));
  assert.equal(r.headers.get('cache-control'), 'public, max-age=300');
  assert.equal((await t.request('GET', '/worlds')).queries, 0, 'ikinci istek önbellekten');
});

test('GET /store/items sözleşmeye uyar; sıra: category, sort_order', async () => {
  const r = await t.request('GET', '/store/items');
  assert.equal(r.status, 200);
  assertShape(r.body.data, fixture('store_items.json'));
  const items = r.body.data.items;
  assert.equal(items.length, 17);
  assert.equal(items[0].category, 'cannon');
  const cannons = items.filter((i) => i.category === 'cannon').map((i) => i.sort_order);
  assert.deepEqual(cannons, [...cannons].sort((x, y) => x - y));
  assert.equal(items.findIndex((i) => i.category === 'ball'), cannons.length, 'önce cannon, sonra ball');
  assert.equal(items.find((i) => i.id === 'cannon_wood').unlock_world_number, 3);
  assert.equal(r.headers.get('cache-control'), 'public, max-age=300');
});

test('GET /store/coin-packs kimlik ister', async () => {
  assert.equal((await t.request('GET', '/store/coin-packs')).status, 401);
});

test('GET /store/coin-packs sözleşmeye uyar; fiyat etiketi dile göre', async () => {
  const r = await t.request('GET', '/store/coin-packs', { token: 'test:a' });
  assert.equal(r.status, 200);
  assertShape(r.body.data, fixture('coin_packs.json'));
  assert.deepEqual(r.body.data.items.map((p) => p.id), [
    'offer_starter', 'bundle_mini', 'bundle_epic', 'bundle_premium', 'bundle_lux', 'bundle_legend', 'no_ads',
    'coins_1k', 'coins_5k', 'coins_10k', 'coins_25k', 'coins_50k', 'coins_100k',
  ]);
  const [offer, , , premium] = r.body.data.items;
  assert.deepEqual([offer.kind, offer.coins, offer.discount_percent, offer.no_ads, offer.lives_minutes], ['offer', 1000, 90, false, 60]);
  assert.deepEqual(
    [premium.kind, premium.coins, premium.triple_shots, premium.giant_shots, premium.mega_shots, premium.rocket_shots, premium.lives_minutes, premium.no_ads, premium.tag],
    ['bundle', 8000, 8, 8, 8, 8, 720, true, 'popular'],
  );
  const en = await t.request('GET', '/store/coin-packs', { token: 'test:a', headers: { 'Accept-Language': 'en-US,en;q=0.9' } });
  assert.deepEqual(en.body.data.items.map((p) => p.price_label), [
    '$1.99', '$6.99', '$13.99', '$29.99', '$69.99', '$139.99', '$4.99', '$2.99', '$11.99', '$22.99', '$46.99', '$79.99', '$139.99',
  ]);
  const de = await t.request('GET', '/store/coin-packs', { token: 'test:a', headers: { 'Accept-Language': 'de-DE,de;q=0.9' } });
  assert.match(de.body.data.items[0].price_label, /^1,99\s\$$/);
  const bad = await t.request('GET', '/store/coin-packs', { token: 'test:a', headers: { 'Accept-Language': '!!!' } });
  assert.match(bad.body.data.items[0].price_label, /1[.,]99/);
});

test('servis: bölüm kataloğu, arama yardımcıları, varsayılan sahip olunanlar', async () => {
  const c = t.deps.catalog;
  const levels = await c.levels();
  assert.equal(levels.length, 1000);
  assert.equal(levels[0].id, 'w1-l1');
  assert.equal(levels[0].index, 0);
  assert.equal(levels[200].world_id, 'w2');
  assert.equal(levels[0].counted_blocks, levels[0].blocks.length);
  assert.ok(Array.isArray(levels[0].star_thresholds));
  assert.equal((await c.levelById('w1-l9')).number, 9);
  assert.equal((await c.worldById('w2')).code, 'beach');
  assert.equal((await c.itemById('cannon_tomato')).is_world_reward, true);
  assert.equal((await c.packByProductId('Block_Knock_coins_5k')).id, 'coins_5k');
  assert.equal((await c.packByProductId('block_knock_coins_5k')).id, 'coins_5k');
  assert.equal((await c.packById('coins_10k')).coins, 10000);
  assert.equal(await c.levelById('yok'), null);
  assert.deepEqual((await c.defaultOwnedItemIds()).sort(), ['ball_classic', 'ball_football', 'cannon_classic_blue', 'cannon_mint']);
  assert.equal((await c.firstWorld()).id, 'w1');
  assert.equal((await c.firstLevel()).id, 'w1-l1');
});
