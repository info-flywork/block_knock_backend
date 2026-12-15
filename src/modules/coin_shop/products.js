'use strict';

// RevenueCat tüketilebilir ürünleri (coin_packs.product_id = App Store, product_id_android = Google Play).
// Ödül paketten gelir: coin + (paketlerde) güç hakları (3'lü top, bomba, dev top, roket) ve reklamsız.
// Süreli sınırsız can istemcide uygulanır (canlar yerel). grant aynı transaction'da (conn) kilitli oyuncu
// satırına yazar, her mağaza işlemi için yalnızca bir kez çağrılır. Tutarlar migration 240 ile aynı;
// eski (210) kimlikler geri yükleme / geç gelen işlemler için listede kalır.
const shots = (n) => ({ triple: n, giant: n, mega: n, rocket: n });
const PACKS = [
  { ids: ['Block_Knock_offer_starter', 'block_knock_offer_starter'], coins: 1000, ...shots(1) },
  // migration 260: yalnız reklamsız
  { ids: ['Block_Knock_no_ads', 'block_knock_no_ads'], coins: 0, noAds: true },
  { ids: ['Block_Knock_bundle_mini', 'block_knock_bundle_mini'], coins: 2000, ...shots(1) },
  { ids: ['Block_Knock_bundle_epic', 'block_knock_bundle_epic'], coins: 4000, ...shots(3), noAds: true },
  { ids: ['Block_Knock_bundle_premium', 'block_knock_bundle_premium'], coins: 8000, ...shots(8), noAds: true },
  { ids: ['Block_Knock_bundle_lux', 'block_knock_bundle_lux'], coins: 20000, ...shots(18), noAds: true },
  { ids: ['Block_Knock_bundle_legend', 'block_knock_bundle_legend'], coins: 60000, ...shots(36), noAds: true },
  { ids: ['Block_Knock_coins_1k', 'block_knock_coins_1k'], coins: 1000 },
  { ids: ['Block_Knock_coins_5k', 'block_knock_coins_5k'], coins: 5000 },
  { ids: ['Block_Knock_coins_10k', 'block_knock_coins_10k'], coins: 10000 },
  { ids: ['Block_Knock_coins_25k', 'block_knock_coins_25k'], coins: 25000 },
  { ids: ['Block_Knock_coins_50k', 'block_knock_coins_50k'], coins: 50000 },
  { ids: ['Block_Knock_coins_100k', 'block_knock_coins_100k'], coins: 100000 },
  // eski mağaza (210)
  { ids: ['Block_Knock_1000_coins', 'block_knock_1000_coins'], coins: 1000 },
  { ids: ['Block_Knock_3000', 'block_knock_3000_coins'], coins: 5500 },
  { ids: ['Block_Knock_8000', 'block_knock_8000_coins'], coins: 12000 },
  { ids: ['Block_Knock_bundle_sweet', 'block_knock_bundle_sweet'], coins: 5000, triple: 2, giant: 2 },
  { ids: ['Block_Knock_bundle_box', 'block_knock_bundle_box'], coins: 15000, triple: 4, giant: 4 },
  { ids: ['Block_Knock_bundle_cart', 'block_knock_bundle_cart'], coins: 40000, triple: 10, giant: 10 },
];

/** @type {Record<string, { description: string, grant: (userId: string, conn: any, deps: any) => Promise<Record<string, unknown>> }>} */
const consumables = {};
for (const pack of PACKS) {
  for (const productId of pack.ids) {
    consumables[productId] = {
      description: pack.coins ? `${pack.coins} coin` : 'no ads',
      async grant(userId, conn, deps) {
        if (pack.coins) await deps.player.credit(userId, pack.coins, 'purchase', productId, conn);
        for (const kind of ['triple', 'giant', 'mega', 'rocket']) {
          if (pack[kind]) await deps.player.addShots(userId, kind, pack[kind], conn);
        }
        if (pack.noAds) await deps.player.setNoAds(userId, conn);
        return {
          coins: pack.coins,
          triple_shots: pack.triple ?? 0,
          giant_shots: pack.giant ?? 0,
          mega_shots: pack.mega ?? 0,
          rocket_shots: pack.rocket ?? 0,
          no_ads: Boolean(pack.noAds),
        };
      },
    };
  }
}

module.exports = { entitlements: [], consumables, PACKS };
