'use strict';

// RevenueCat tüketilebilir ürünleri (coin_packs.product_id ile aynı). Coin tutarı paketten gelir; grant aynı
// transaction'da (conn) kilitli oyuncu satırına yazar, her mağaza işlemi için yalnızca bir kez çağrılır.
const PACKS = { blockknock_coins_1000: 1000, blockknock_coins_3000: 3000, blockknock_coins_8000: 8000 };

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
