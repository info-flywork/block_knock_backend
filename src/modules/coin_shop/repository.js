'use strict';

/**
 * Yalnızca SQL (purchases şablon tablosu, players). Kullanıcıya ait her sorgu user_id ile filtrelenir; değerler parametreli (?).
 * @param {import('../../config/db').Db} db
 */
function createCoinShopRepository(db) {
  return {
    /** Kullanıcının bu ürün için son 15 dakikadaki en yeni satın alması (ix_purchases_user + kullanıcı başına az satır) */
    recentPurchase(userId, productId) {
      return db.one(
        `SELECT id FROM purchases
         WHERE user_id = ? AND product_id = ? AND created_at > UTC_TIMESTAMP(3) - INTERVAL 15 MINUTE
         ORDER BY created_at DESC LIMIT 1`,
        [userId, productId],
      );
    },
    /** Güncel bakiye */
    async balance(userId) {
      const row = await db.one('SELECT coins FROM players WHERE user_id = ?', [userId]);
      return row ? Number(row.coins) : 0;
    },
  };
}

module.exports = { createCoinShopRepository };
