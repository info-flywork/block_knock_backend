'use strict';

/**
 * Yalnızca SQL (worlds, levels, store_items, coin_packs). Katalog kullanıcıdan bağımsızdır; değerler parametreli (?).
 * @param {import('../../config/db').Db} db
 */
function createCatalogRepository(db) {
  return {
    /** Dünyalar + bölüm sayısı (uq_levels_world_number indeksinden) — 1 sorgu */
    worlds() {
      return db.query(
        `SELECT w.id, w.number, w.code, w.required_stars, w.reward_item_id,
                (SELECT COUNT(*) FROM levels l WHERE l.world_id = w.id) AS level_count
         FROM worlds w ORDER BY w.number ASC`,
      );
    },

    /** Bütün bölümler (blocks dahil) — dünya sırası, bölüm sırası */
    levels() {
      return db.query(
        `SELECT l.id, l.world_id, l.number, l.ball_count, l.star_thresholds, l.special_blocks, l.introduced_block,
                l.platform_width, l.blocks
         FROM levels l JOIN worlds w ON w.id = l.world_id ORDER BY w.number ASC, l.number ASC`,
      );
    },

    items() {
      return db.query(
        `SELECT id, category, code, rarity, price, unlock_world_number, is_world_reward, sort_order
         FROM store_items ORDER BY category ASC, sort_order ASC, id ASC`,
      );
    },

    coinPacks() {
      return db.query(
        `SELECT id, kind, product_id, product_id_android, coins, triple_shots, giant_shots, mega_shots, rocket_shots, lives_minutes, no_ads, discount_percent, price_usd_cents, tag, highlighted, sort_order
         FROM coin_packs WHERE is_active = 1 ORDER BY sort_order ASC`,
      );
    },
  };
}

module.exports = { createCatalogRepository };
