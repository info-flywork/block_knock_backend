'use strict';

// RevenueCat tüketilebilir ürünleri (coin_packs.product_id = App Store, product_id_android = Google Play). Coin tutarı paketten gelir; grant aynı
// transaction'da (conn) kilitli oyuncu satırına yazar, her mağaza işlemi için yalnızca bir kez çağrılır.
const PACKS = {
  Block_Knock_1000_coins: 1000,
  Block_Knock_3000: 3000,
  Block_Knock_8000: 8000,
  block_knock_1000_coins: 1000,
  block_knock_3000_coins: 3000,
  block_knock_8000_coins: 8000,
};

/** @type {Record<string, { description: string, grant: (userId: string, conn: any, deps: any) => Promise<Record<string, unknown>> }>} */
const consumables = {};
for (const [productId, coins] of Object.entries(PACKS)) {
  consumables[productId] = {
    description: `${coins} coin`,
    async grant(userId, conn, deps) {
      await deps.player.credit(userId, coins, 'purchase', productId, conn);
      return { coins };
    },
  };
}

module.exports = { entitlements: [], consumables };
