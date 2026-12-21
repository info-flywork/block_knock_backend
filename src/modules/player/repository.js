'use strict';

/** Güç türü → oyuncu sayaç sütunu (SQL'e yalnızca buradan girer) */
const SHOT_COLUMNS = { triple: 'triple_shots', giant: 'giant_shots', mega: 'mega_shots', rocket: 'rocket_shots' };

/**
 * Yalnızca SQL (players, player_items, player_worlds, player_seen_blocks, coin_ledger). Kullanıcıya ait her sorgu user_id ile filtrelenir; değerler parametreli (?).
 * `conn` verilirse sorgu o transaction bağlantısında çalışır.
 * @param {import('../../config/db').Db} db
 */
function createPlayerRepository(db) {
  const COLS = `user_id, coins, current_world_id, current_level_id, total_stars, equipped_cannon_id, equipped_ball_id,
                tutorial_completed, triple_shots, giant_shots, mega_shots, rocket_shots, nickname, avatar, best_level, best_level_at, no_ads`;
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

    setNickname(userId, nickname) {
      return db.run('UPDATE players SET nickname = ? WHERE user_id = ?', [nickname, userId]);
    },

    setAvatar(userId, avatar) {
      return db.run('UPDATE players SET avatar = ? WHERE user_id = ?', [avatar, userId]);
    },

    /** Sıralama ilk N: adı olan ve en az bir bölüm geçmiş oyuncular */
    leaderboardTop(limit) {
      return db.query(
        `SELECT user_id, nickname, avatar, best_level, total_stars FROM players
         WHERE nickname IS NOT NULL AND best_level > 0
         ORDER BY best_level DESC, total_stars DESC, best_level_at ASC, user_id ASC
         LIMIT ?`,
        [limit],
      );
    },

    /** Oyuncunun önündeki oyuncu sayısı (sıra = bu + 1) */
    leaderboardAhead(p) {
      return db.one(
        `SELECT COUNT(*) AS n FROM players
         WHERE nickname IS NOT NULL AND best_level > 0 AND (
           best_level > ? OR (best_level = ? AND total_stars > ?)
           OR (best_level = ? AND total_stars = ? AND (best_level_at < ? OR (best_level_at = ? AND user_id < ?))))`,
        [p.best_level, p.best_level, p.total_stars, p.best_level, p.total_stars, p.best_level_at, p.best_level_at, p.user_id],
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
      const col = SHOT_COLUMNS[kind];
      if (!col) throw new Error(`unknown powerup kind: ${kind}`);
      return db.run(`UPDATE players SET ${col} = GREATEST(0, CAST(${col} AS SIGNED) + ?) WHERE user_id = ?`, [delta, userId], conn);
    },
    /** Reklamsız paket alındı (geri alınmaz) */
    setNoAds(userId, conn) {
      return db.run('UPDATE players SET no_ads = 1 WHERE user_id = ?', [userId], conn);
    },
    /** Kullanım kaydı; tekrarsa false (INSERT IGNORE) */
    async insertPowerupUse(userId, useId, kind, conn) {
      const r = await db.run('INSERT IGNORE INTO powerup_uses (user_id, use_id, kind) VALUES (?, ?, ?)', [userId, useId, kind], conn);
      return r.affectedRows > 0;
    },

    /** Şeker Zirvesi: bu pencerenin ödülü zaten alındı mı */
    async hasSummitClaim(userId, claimId, conn) {
      const rows = await db.query('SELECT 1 FROM summit_claims WHERE user_id = ? AND claim_id = ? LIMIT 1',
        [userId, claimId], conn);
      return rows.length > 0;
    },
    /** Son 24 saatteki zirve ödülleri (en yenisi önce) */
    recentSummitClaims(userId, conn) {
      return db.query(
        `SELECT created_at FROM summit_claims
         WHERE user_id = ? AND created_at > NOW(3) - INTERVAL 24 HOUR ORDER BY created_at DESC`,
        [userId], conn);
    },
    insertSummitClaim(userId, claimId, conn) {
      return db.run('INSERT INTO summit_claims (user_id, claim_id) VALUES (?, ?)', [userId, claimId], conn);
    },
    /** Günlük Sandık: bu sandık (claim_id) zaten açıldı mı */
    async hasDailyChestClaim(userId, claimId, conn) {
      const rows = await db.query('SELECT 1 FROM daily_chest_claims WHERE user_id = ? AND claim_id = ? LIMIT 1',
        [userId, claimId], conn);
      return rows.length > 0;
    },
    /** Son [hours] saatte açılan günlük sandık sayısı */
    async recentDailyChestClaims(userId, hours, conn) {
      const r = await db.one(
        `SELECT COUNT(*) AS n FROM daily_chest_claims
         WHERE user_id = ? AND created_at > NOW(3) - INTERVAL ? HOUR`,
        [userId, hours], conn);
      return Number(r?.n ?? 0);
    },
    insertDailyChestClaim(userId, claimId, r, conn) {
      return db.run('INSERT INTO daily_chest_claims (user_id, claim_id, coins, giant, rocket) VALUES (?, ?, ?, ?, ?)',
        [userId, claimId, r.coins, r.giant, r.rocket], conn);
    },
    /** Reklam ödülü: bu claim_id zaten işlendi mi */
    async hasAdRewardClaim(userId, claimId, conn) {
      const rows = await db.query('SELECT 1 FROM ad_reward_claims WHERE user_id = ? AND claim_id = ? LIMIT 1',
        [userId, claimId], conn);
      return rows.length > 0;
    },
    /** Son [hours] saatte alınan reklam ödülü sayısı */
    async recentAdRewardClaims(userId, hours, conn) {
      const r = await db.one(
        `SELECT COUNT(*) AS n FROM ad_reward_claims
         WHERE user_id = ? AND created_at > NOW(3) - INTERVAL ? HOUR`,
        [userId, hours], conn);
      return Number(r?.n ?? 0);
    },
    insertAdRewardClaim(userId, claimId, coins, conn) {
      return db.run('INSERT INTO ad_reward_claims (user_id, claim_id, coins) VALUES (?, ?, ?)',
        [userId, claimId, coins], conn);
    },
    /** Şanslı Kutu: bu kutu (claim_id) zaten açıldı mı */
    async hasLuckyBoxClaim(userId, claimId, conn) {
      const rows = await db.query('SELECT 1 FROM lucky_box_claims WHERE user_id = ? AND claim_id = ? LIMIT 1',
        [userId, claimId], conn);
      return rows.length > 0;
    },
    /** Son [hours] saatte açılan Şanslı Kutu sayısı */
    async recentLuckyBoxClaims(userId, hours, conn) {
      const r = await db.one(
        `SELECT COUNT(*) AS n FROM lucky_box_claims
         WHERE user_id = ? AND created_at > NOW(3) - INTERVAL ? HOUR`,
        [userId, hours], conn);
      return Number(r?.n ?? 0);
    },
    insertLuckyBoxClaim(userId, claimId, r, conn) {
      return db.run('INSERT INTO lucky_box_claims (user_id, claim_id, coins, giant, rocket) VALUES (?, ?, ?, ?, ?)',
        [userId, claimId, r.coins, r.giant, r.rocket], conn);
    },
    /** Şeker Koşusu: bu turun (claim_id) ödülü zaten alındı mı */
    async hasCandyRaceClaim(userId, claimId, conn) {
      const rows = await db.query('SELECT 1 FROM candy_race_claims WHERE user_id = ? AND claim_id = ? LIMIT 1',
        [userId, claimId], conn);
      return rows.length > 0;
    },
    /** Son [hours] saatte alınan Şeker Koşusu ödülü sayısı */
    async recentCandyRaceClaims(userId, hours, conn) {
      const r = await db.one(
        `SELECT COUNT(*) AS n FROM candy_race_claims
         WHERE user_id = ? AND created_at > NOW(3) - INTERVAL ? HOUR`,
        [userId, hours], conn);
      return Number(r?.n ?? 0);
    },
    insertCandyRaceClaim(userId, claimId, rank, coins, conn) {
      return db.run('INSERT INTO candy_race_claims (user_id, claim_id, `rank`, coins) VALUES (?, ?, ?, ?)',
        [userId, claimId, rank, coins], conn);
    },
    /** [since] sonrasında geçilen bölüm denemeleri (zirve basamakları) */
    async passedAttemptsSince(userId, since, conn) {
      const r = await db.one('SELECT COUNT(*) AS n FROM level_attempts WHERE user_id = ? AND passed = 1 AND created_at > ?',
        [userId, since], conn);
      return Number(r?.n ?? 0);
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
