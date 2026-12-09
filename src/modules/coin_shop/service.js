'use strict';

const { randomUUID } = require('node:crypto');
const { createCoinShopRepository } = require('./repository');
const { notFound, conflict, unprocessable, unavailable } = require('../../core/errors');

/**
 * Coin paketi satın alma ve geri yükleme. Coin yalnızca doğrulanmış mağaza işlemi için, paketin tutarıyla verilir
 * (billing.grantConsumable / syncFromRevenueCat — işlem başına bir kez). register.js `deps.coinShop` olarak kaydeder.
 * @param {import('../../container').Container} deps
 */
function createService(deps) {
  const repo = createCoinShopRepository(deps.db);

  /** RevenueCat hatası → 503 (coin değişmez) */
  async function sync(userId) {
    try {
      return await deps.billing.syncFromRevenueCat(userId);
    } catch (err) {
      deps.logger.warn('revenuecat_sync_failed', { userId, error: /** @type {any} */ (err)?.message });
      throw unavailable('billing_unavailable', 'BILLING_UNAVAILABLE');
    }
  }

  return {
    /** POST /store/coin-packs/:id/purchase — coin paketten gelir, istemciden değil
     * @param {any} user @param {any} input */
    async createStoreCoinPacksPurchase(user, input) {
      const pack = await deps.catalog.packById(input.id);
      if (!pack) throw notFound('pack_not_found', 'NOT_FOUND');
      // iOS App Store veya Google Play kimliği
      const productId = input.product_id;
      if (productId !== pack.product_id && productId !== pack.product_id_android) throw unprocessable('product_mismatch');
      await deps.player.ensurePlayer(user.id);

      if (deps.revenueCat.enabled) {
        await sync(user.id);
      } else if (deps.config.NODE_ENV !== 'production') {
        await deps.billing.grantConsumable(user.id, productId, `dev:${input.idempotencyKey || randomUUID()}`, 'dev');
      } else {
        throw unavailable('billing_unavailable', 'BILLING_UNAVAILABLE');
      }

      const purchase = await repo.recentPurchase(user.id, productId);
      if (!purchase) throw conflict('purchase_not_found', 'CONFLICT');
      return { id: purchase.id, pack_id: pack.id, coins_added: pack.coins, balance: await repo.balance(user.id) };
    },

    /** POST /purchases/restore — daha önce verilmemiş tüketilebilir işlemleri verir
     * @param {any} user */
    async restorePurchases(user) {
      await deps.player.ensurePlayer(user.id);
      let restored = 0;
      if (deps.revenueCat.enabled) restored = (await sync(user.id)).granted ?? 0;
      return { id: `restore_${randomUUID()}`, restored_count: restored, balance: await repo.balance(user.id) };
    },
  };
}

module.exports = { createService };
