'use strict';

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

test('GET /player kimlik ister', async () => {
  assert.equal((await t.request('GET', '/player')).status, 401);
});

test('POST /player/tutorial/complete kimlik ister', async () => {
  assert.equal((await t.request('POST', '/player/tutorial/complete')).status, 401);
});

test('POST /player/seen-blocks kimlik ister', async () => {
  assert.equal((await t.request('POST', '/player/seen-blocks')).status, 401);
});

test('POST /store/items/:id/purchase kimlik ister', async () => {
  assert.equal((await t.request('POST', '/store/items/x1/purchase')).status, 401);
});

test('POST /store/items/:id/equip kimlik ister', async () => {
  assert.equal((await t.request('POST', '/store/items/x1/equip')).status, 401);
});


const A = 'test:a';
const post = (url, token = A, body) => t.request('POST', url, { token, body });
const uidOf = (uid) => t.deps.db.one('SELECT id FROM users WHERE firebase_uid = ?', [uid]).then((r) => r.id);
const setCoins = async (uid, coins) => t.deps.db.run('UPDATE players SET coins = ? WHERE user_id = ?', [coins, await uidOf(uid)]);

test('GET /player sözleşmeye uyar; ilk çağrıda varsayılanlarla oluşur, id "me"', async () => {
  const r = await t.request('GET', '/player', { token: A });
  assert.equal(r.status, 200);
  assertShape(r.body.data, fixture('player.json'));
  const d = r.body.data;
  assert.equal(d.id, 'me');
  assert.equal(d.coins, 0);
  assert.equal(d.current_world_id, 'w1');
  assert.equal(d.current_level_id, 'w1-l1');
  assert.equal(d.equipped_cannon_id, 'cannon_classic_blue');
  assert.equal(d.equipped_ball_id, 'ball_classic');
  assert.deepEqual(d.unlocked_world_ids, ['w1']);
  assert.deepEqual(d.claimed_reward_world_ids, []);
  assert.deepEqual(d.seen_block_types, []);
  assert.equal(d.tutorial_completed, false);
  assert.ok(d.owned_item_ids.includes('cannon_classic_blue') && d.owned_item_ids.includes('ball_classic'));
  assert.equal((await t.request('GET', '/player', { token: A })).queries <= 5, true);
});

test('eşzamanlı ilk GET /player tek kayıt oluşturur', async () => {
  const rs = await Promise.all(Array.from({ length: 4 }, () => t.request('GET', '/player', { token: 'test:race' })));
  assert.ok(rs.every((r) => r.status === 200));
  const n = await t.deps.db.one('SELECT COUNT(*) AS n FROM players WHERE user_id = ?', [await uidOf('race')]);
  assert.equal(Number(n.n), 1);
});

test('POST /player/tutorial/complete: data null, bayrak kalıcı, tekrar zararsız', async () => {
  for (let i = 0; i < 2; i += 1) {
    const r = await post('/player/tutorial/complete', A, {});
    assert.equal(r.status, 200);
    assert.equal(r.body.data, null);
  }
  assert.equal((await t.request('GET', '/player', { token: A })).body.data.tutorial_completed, true);
  assert.equal((await post('/player/tutorial/complete', A, { x: 1 })).status, 422);
});

test('POST /player/seen-blocks: sıralı, idempotent, bilinmeyen tür 422', async () => {
  for (const b of ['steel', 'gold', 'steel']) {
    const r = await post('/player/seen-blocks', A, { block_type: b });
    assert.equal(r.status, 200);
    assert.equal(r.body.data, null);
  }
  assert.deepEqual((await t.request('GET', '/player', { token: A })).body.data.seen_block_types, ['gold', 'steel']);
  assert.equal((await post('/player/seen-blocks', A, { block_type: 'lava' })).status, 422);
  assert.equal((await post('/player/seen-blocks', A, {})).status, 422);
});

test('satın alma: yetersiz coin 409 insufficient_coins, yeterliyse düşer + defter, tekrar çift ücret yok', async () => {
  const priced = (await t.deps.catalog.items()).find((i) => i.price !== null && i.category === 'cannon');
  await t.request('GET', '/player', { token: 'test:buyer' });
  const r0 = await post(`/store/items/${priced.id}/purchase`, 'test:buyer');
  assert.equal(r0.status, 409);
  assert.equal(r0.body.message, 'insufficient_coins');
  await setCoins('buyer', priced.price + 10);
  const r1 = await post(`/store/items/${priced.id}/purchase`, 'test:buyer');
  assert.equal(r1.status, 200);
  assert.equal(r1.body.data, null);
  assert.equal((await post(`/store/items/${priced.id}/purchase`, 'test:buyer')).status, 200);
  const p = (await t.request('GET', '/player', { token: 'test:buyer' })).body.data;
  assert.equal(p.coins, 10);
  assert.ok(p.owned_item_ids.includes(priced.id));
  const led = await t.deps.db.query('SELECT delta, balance_after, reason, ref FROM coin_ledger WHERE user_id = ?', [await uidOf('buyer')]);
  assert.equal(led.length, 1);
  assert.deepEqual({ ...led[0] }, { delta: -priced.price, balance_after: 10, reason: 'item_purchase', ref: priced.id });
});

test('satın alma: bilinmeyen öğe 404 item_not_found, fiyatsız öğe 409 not_purchasable', async () => {
  const r = await post('/store/items/yok/purchase');
  assert.equal(r.status, 404);
  assert.equal(r.body.message, 'item_not_found');
  const free = (await t.deps.catalog.items()).find((i) => i.price === null && i.unlock_world_number !== null);
  const r2 = await post(`/store/items/${free.id}/purchase`, 'test:c');
  assert.equal(r2.status, 409);
  assert.equal(r2.body.message, 'not_purchasable');
});

test('eşzamanlı satın alma: bakiye negatife düşmez, tek ücret', async () => {
  const priced = (await t.deps.catalog.items()).find((i) => i.price !== null && i.category === 'ball');
  await t.request('GET', '/player', { token: 'test:conc' });
  await setCoins('conc', priced.price);
  const rs = await Promise.all(Array.from({ length: 4 }, () => post(`/store/items/${priced.id}/purchase`, 'test:conc')));
  assert.ok(rs.every((r) => r.status === 200));
  assert.equal((await t.request('GET', '/player', { token: 'test:conc' })).body.data.coins, 0);
});

test('kuşanma: sahip değilse 409 item_not_owned, sahipse güncellenir, bilinmeyen 404', async () => {
  const items = await t.deps.catalog.items();
  const priced = items.find((i) => i.price !== null && i.category === 'cannon');
  const r = await post(`/store/items/${priced.id}/equip`, 'test:e');
  assert.equal(r.status, 409);
  assert.equal(r.body.message, 'item_not_owned');
  assert.equal((await post('/store/items/yok/equip', 'test:e')).status, 404);
  await setCoins('e', priced.price);
  await post(`/store/items/${priced.id}/purchase`, 'test:e');
  const ok = await post(`/store/items/${priced.id}/equip`, 'test:e');
  assert.equal(ok.status, 200);
  assert.equal(ok.body.data, null);
  assert.equal((await t.request('GET', '/player', { token: 'test:e' })).body.data.equipped_cannon_id, priced.id);
});

test('sahiplik: oyuncu verisi kullanıcıya özel (A nın coin / öğeleri B ye geçmez)', async () => {
  const priced = (await t.deps.catalog.items()).find((i) => i.price !== null);
  await t.request('GET', '/player', { token: 'test:own1' });
  await setCoins('own1', priced.price);
  await post(`/store/items/${priced.id}/purchase`, 'test:own1');
  const b = (await t.request('GET', '/player', { token: 'test:own2' })).body.data;
  assert.equal(b.coins, 0);
  assert.ok(!b.owned_item_ids.includes(priced.id));
  assert.equal((await post(`/store/items/${priced.id}/equip`, 'test:own2')).status, 409);
});

test('servis yardımcıları: credit / debit defteri, 0 tutar defter yazmaz, yetmezse 409', async () => {
  const uid = await uidOf('own1');
  await t.deps.db.tx(async (conn) => {
    assert.equal(await t.deps.player.credit(uid, 50, 'adjust', 'x', conn), 50);
    assert.equal(await t.deps.player.credit(uid, 0, 'adjust', 'x', conn), 50);
    assert.equal(await t.deps.player.debit(uid, 20, 'adjust', 'y', conn), 30);
  });
  const led = await t.deps.db.query('SELECT delta, balance_after FROM coin_ledger WHERE user_id = ? AND reason = ? ORDER BY id', [uid, 'adjust']);
  assert.deepEqual(led.map((l) => [l.delta, l.balance_after]), [[50, 50], [-20, 30]]);
  await assert.rejects(t.deps.db.tx((conn) => t.deps.player.debit(uid, 999, 'adjust', null, conn)), { status: 409, message: 'insufficient_coins' });
});

test('performans: GET /player (çok kullanıcılı veri)', async () => {
  await t.request('GET', '/player', { token: 'test:perf' });
  const users = Array.from({ length: 2000 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
  await t.seedRows('users', users.length, (i) => ({ id: users[i], firebase_uid: `bulk${i}` }));
  await t.seedRows('players', users.length, (i) => ({ user_id: users[i], current_world_id: 'w1', current_level_id: 'w1-l1', equipped_cannon_id: 'cannon_classic_blue', equipped_ball_id: 'ball_classic' }));
  await t.seedRows('player_items', users.length, (i) => ({ user_id: users[i], item_id: 'ball_classic', source: 'default' }));
  const p = await t.perf('GET', '/player', { token: 'test:perf' });
  assert.ok(p.p95 <= 120, `p95 ${p.p95}`);
  assert.ok(p.maxQueries <= 5, `${p.maxQueries} sorgu`);
  assert.ok(p.bytes <= 60_000);
});

test('POST /levels/:id/continue ve /lives/refill: ücret düşer, yetersizse 409, aynı spend_id çift ücret almaz', async () => {
  await t.request('GET', '/player', { token: 'test:spender' });
  const c0 = await post('/levels/w1-l3/continue', 'test:spender', { spend_id: 'cont-0001' });
  assert.equal(c0.status, 409);
  assert.equal(c0.body.message, 'insufficient_coins');
  await setCoins('spender', 1900);
  const c1 = await post('/levels/w1-l3/continue', 'test:spender', { spend_id: 'cont-0001' });
  assert.equal(c1.status, 200);
  assert.equal(c1.body.data.coins, 1000);
  // kuyruk tekrarı: aynı spend_id ikinci kez düşmez
  assert.equal((await post('/levels/w1-l3/continue', 'test:spender', { spend_id: 'cont-0001' })).body.data.coins, 1000);
  const r1 = await post('/lives/refill', 'test:spender', { spend_id: 'refill-0001' });
  assert.equal(r1.status, 200);
  assert.equal(r1.body.data.coins, 100);
  assert.equal((await post('/lives/refill', 'test:spender', { spend_id: 'refill-0002' })).status, 409);
  const led = await t.deps.db.query('SELECT delta, reason FROM coin_ledger WHERE user_id = ? ORDER BY id', [await uidOf('spender')]);
  assert.deepEqual(led.map((r) => [r.delta, r.reason]), [[-900, 'level_continue'], [-900, 'lives_refill']]);
  assert.equal((await post('/levels/yok/continue', 'test:spender', { spend_id: 'cont-0002' })).status, 404);
  assert.equal((await post('/lives/refill', 'test:spender', {})).status, 422);
});

test('POST /powerups/:kind/buy: triple 700 / giant 900 altın düşer, tekrar güvenli, bilinmeyen tür 422', async () => {
  await t.request('GET', '/player', { token: 'test:power' });
  await setCoins('power', 1650);
  const a = await post('/powerups/triple/buy', 'test:power', { spend_id: 'pw-000001' });
  assert.equal(a.status, 200);
  assert.equal(a.body.data.coins, 950);
  assert.equal((await post('/powerups/triple/buy', 'test:power', { spend_id: 'pw-000001' })).body.data.coins, 950);
  assert.equal((await post('/powerups/giant/buy', 'test:power', { spend_id: 'pw-000002' })).body.data.coins, 50);
  const no = await post('/powerups/giant/buy', 'test:power', { spend_id: 'pw-000003' });
  assert.equal(no.status, 409);
  assert.equal((await post('/powerups/laser/buy', 'test:power', { spend_id: 'pw-000004' })).status, 422);
  let p = (await t.request('GET', '/player', { token: 'test:power' })).body.data;
  assert.equal(p.triple_shots, 1);
  assert.equal(p.giant_shots, 1);
  assert.equal((await post('/powerups/triple/use', 'test:power', { use_id: 'use-000001' })).status, 200);
  await post('/powerups/triple/use', 'test:power', { use_id: 'use-000001' });
  await post('/powerups/triple/use', 'test:power', { use_id: 'use-000002' });
  p = (await t.request('GET', '/player', { token: 'test:power' })).body.data;
  assert.equal(p.triple_shots, 0);
  assert.equal(p.giant_shots, 1);
});

test('POST /powerups/mega|rocket: dev top 1200, roket 1500; ayrı sayaçlar, kullanım düşer', async () => {
  await t.request('GET', '/player', { token: 'test:power2' });
  await setCoins('power2', 3000);
  assert.equal((await post('/powerups/mega/buy', 'test:power2', { spend_id: 'pm-000001' })).body.data.coins, 1800);
  assert.equal((await post('/powerups/rocket/buy', 'test:power2', { spend_id: 'pr-000001' })).body.data.coins, 300);
  assert.equal((await post('/powerups/rocket/buy', 'test:power2', { spend_id: 'pr-000002' })).status, 409);
  let p = (await t.request('GET', '/player', { token: 'test:power2' })).body.data;
  assert.deepEqual([p.triple_shots, p.giant_shots, p.mega_shots, p.rocket_shots], [0, 0, 1, 1]);
  assert.equal((await post('/powerups/rocket/use', 'test:power2', { use_id: 'use-r00001' })).status, 200);
  await post('/powerups/rocket/use', 'test:power2', { use_id: 'use-r00001' });
  p = (await t.request('GET', '/player', { token: 'test:power2' })).body.data;
  assert.deepEqual([p.mega_shots, p.rocket_shots], [1, 0]);
});

test('POST /lives/buy-one: tek can 300 altın, tekrar güvenli, yetersizse 409', async () => {
  await t.request('GET', '/player', { token: 'test:life1' });
  await setCoins('life1', 400);
  const a = await post('/lives/buy-one', 'test:life1', { spend_id: 'life-0001' });
  assert.equal(a.status, 200);
  assert.equal(a.body.data.coins, 100);
  assert.equal((await post('/lives/buy-one', 'test:life1', { spend_id: 'life-0001' })).body.data.coins, 100);
  assert.equal((await post('/lives/buy-one', 'test:life1', { spend_id: 'life-0002' })).status, 409);
});
