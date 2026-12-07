'use strict';

/**
 * Yalnızca SQL (players, player_items, player_worlds, player_seen_blocks, coin_ledger). Kullanıcıya ait her sorgu user_id ile filtrelenir; değerler parametreli (?).
 * `conn` verilirse sorgu o transaction bağlantısında çalışır.
 * @param {import('../../config/db').Db} db
 */
function createPlayerRepository(db) {
  const COLS = `user_id, coins, current_world_id, current_level_id, total_stars, equipped_cannon_id, equipped_ball_id,
                tutorial_completed, triple_shots, giant_shots`;
  return {
    /** Oyuncu satırı (PK) */
    find(userId, conn) {
      return db.one(`SELECT ${COLS} FROM players WHERE user_id = ?`, [userId], conn);
    },

    /** Kilitli okuma (cüzdan değişiklikleri) */
    findForUpdate(userId, conn) {
      return db.one(`SELECT ${COLS} FROM players WHERE user_id = ? FOR UPDATE`, [userId], conn);
    },

    /** Yarışa dayanıklı oluşturma */
    insertPlayer(p, conn) {
      return db.run(
        `INSERT IGNORE INTO players (user_id, coins, current_world_id, current_level_id, equipped_cannon_id, equipped_ball_id)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [p.userId, p.coins, p.worldId, p.levelId, p.cannonId, p.ballId], conn,
      );
    },

    insertItems(userId, itemIds, source, conn) {
      if (!itemIds.length) return Promise.resolve({ affectedRows: 0, insertId: 0 });
      return db.run('INSERT IGNORE INTO player_items (user_id, item_id, source) VALUES ?',
        [itemIds.map((id) => [userId, id, source])], conn);
    },

    insertWorld(userId, worldId, conn) {
      return db.run('INSERT IGNORE INTO player_worlds (user_id, world_id) VALUES (?, ?)', [userId, worldId], conn);
    },

    insertSeenBlock(userId, blockType) {
      return db.run('INSERT IGNORE INTO player_seen_blocks (user_id, block_type) VALUES (?, ?)', [userId, blockType]);
    },

    ownedItemIds(userId) {
      return db.query('SELECT item_id FROM player_items WHERE user_id = ? ORDER BY created_at ASC, item_id ASC', [userId]);
    },

    hasItem(userId, itemId, conn) {
      return db.one('SELECT item_id FROM player_items WHERE user_id = ? AND item_id = ?', [userId, itemId], conn);
    },

    /** Açılan dünyalar (dünya sırasıyla) */
    worlds(userId) {
      return db.query(
        `SELECT pw.world_id, pw.reward_claimed_at FROM player_worlds pw JOIN worlds w ON w.id = pw.world_id
         WHERE pw.user_id = ? ORDER BY w.number ASC`,
        [userId],
      );
    },

    seenBlocks(userId) {
      return db.query('SELECT block_type FROM player_seen_blocks WHERE user_id = ? ORDER BY block_type ASC', [userId]);
    },

    setTutorialCompleted(userId) {
      return db.run('UPDATE players SET tutorial_completed = 1 WHERE user_id = ? AND tutorial_completed = 0', [userId]);
    },

    setCoins(userId, coins, conn) {
      return db.run('UPDATE players SET coins = ? WHERE user_id = ?', [coins, userId], conn);
    },

    /** Sütun yalnızca sabit eşlemeden seçilir (girdi SQL'e girmez) */
    setEquipped(userId, category, itemId, conn) {
      const col = category === 'cannon' ? 'equipped_cannon_id' : 'equipped_ball_id';
      return db.run(`UPDATE players SET ${col} = ? WHERE user_id = ?`, [itemId, userId], conn);
    },

    /** Güç hakkı sayacı: delta (+1 alım, -1 kullanım); 0'ın altına inmez */
    addShots(userId, kind, delta, conn) {
      const col = kind === 'triple' ? 'triple_shots' : 'giant_shots';
      return db.run(`UPDATE players SET ${col} = GREATEST(0, CAST(${col} AS SIGNED) + ?) WHERE user_id = ?`, [delta, userId], conn);
    },
    /** Kullanım kaydı; tekrarsa false (INSERT IGNORE) */
    async insertPowerupUse(userId, useId, kind, conn) {
      const r = await db.run('INSERT IGNORE INTO powerup_uses (user_id, use_id, kind) VALUES (?, ?, ?)', [userId, useId, kind], conn);
      return r.affectedRows > 0;
    },

    /** Aynı harcama (reason + ref) daha önce yazıldı mı — kuyruk tekrarı */
    async hasLedger(userId, reason, ref, conn) {
      const rows = await db.query('SELECT 1 FROM coin_ledger WHERE user_id = ? AND reason = ? AND ref = ? LIMIT 1',
        [userId, reason, ref], conn);
      return rows.length > 0;
    },
    insertLedger(userId, delta, balanceAfter, reason, ref, conn) {
      return db.run('INSERT INTO coin_ledger (user_id, delta, balance_after, reason, ref) VALUES (?, ?, ?, ?, ?)',
        [userId, delta, balanceAfter, reason, ref], conn);
    },
  };
}

module.exports = { createPlayerRepository };
