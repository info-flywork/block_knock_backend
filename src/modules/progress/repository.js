'use strict';

/**
 * Yalnızca SQL (level_progress, level_attempts + players ilerleme alanları, player_worlds hediye). Kullanıcıya ait her sorgu
 * user_id ile filtrelenir; değerler parametreli (?). `conn` verilirse sorgu o transaction bağlantısında çalışır.
 * @param {import('../../config/db').Db} db
 */
function createProgressRepository(db) {
  return {
    /** Kullanıcının bütün bölüm ilerlemesi (≤ 40 satır, PK öneki) */
    listProgress(userId) {
      return db.query('SELECT level_id, stars, best_percent FROM level_progress WHERE user_id = ?', [userId]);
    },

    /** Splash için oyuncu satırı (player servisindeki sütunlarla aynı) */
    findPlayer(userId) {
      return db.one(
        `SELECT coins, current_world_id, current_level_id, total_stars, equipped_cannon_id, equipped_ball_id, tutorial_completed, triple_shots, giant_shots, mega_shots, rocket_shots, nickname, avatar, no_ads
         FROM players WHERE user_id = ?`, [userId]);
    },

    /** Splash: öğeler + açılan dünyalar + görülen bloklar + bölüm ilerlemesi TEK sorguda (sorgu bütçesi). Sıralama bellekte. */
    splashRows(userId) {
      return db.query(
        `SELECT 'item' AS k, item_id AS a, 0 AS b, 0 AS c, DATE_FORMAT(created_at, '%Y%m%d%H%i%s%f') AS o
           FROM player_items WHERE user_id = ?
         UNION ALL
         SELECT 'world', pw.world_id, pw.reward_claimed_at IS NOT NULL, 0, LPAD(w.number, 5, '0')
           FROM player_worlds pw JOIN worlds w ON w.id = pw.world_id WHERE pw.user_id = ?
         UNION ALL
         SELECT 'seen', block_type, 0, 0, '' FROM player_seen_blocks WHERE user_id = ?
         UNION ALL
         SELECT 'level', level_id, stars, best_percent, '' FROM level_progress WHERE user_id = ?`,
        [userId, userId, userId, userId]);
    },

    /** Tek bölümün ilerlemesi (kilitli okuma) */
    findProgress(userId, levelId, conn) {
      return db.one('SELECT stars, best_percent, first_passed_at FROM level_progress WHERE user_id = ? AND level_id = ? FOR UPDATE',
        [userId, levelId], conn);
    },

    /** Deneme olayı var mı (idempotency) */
    hasAttempt(userId, attemptId, conn) {
      return db.one('SELECT attempt_id FROM level_attempts WHERE user_id = ? AND attempt_id = ?', [userId, attemptId], conn);
    },

    insertAttempt(a, conn) {
      return db.run(
        `INSERT INTO level_attempts (user_id, attempt_id, level_id, reported_percent, reported_balls_left, reported_combo_count,
           reported_tnt_count, reported_gold_count, reported_cleared, percent, balls_left, combo_count, tnt_count, gold_count,
           cleared, clipped, stars, passed, coins_awarded)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [a.userId, a.attemptId, a.levelId, a.rep.percent, a.rep.balls_left, a.rep.combo_count, a.rep.tnt_count, a.rep.gold_count,
          a.rep.cleared ? 1 : 0, a.clip.percent, a.clip.balls_left, a.clip.combo_count, a.clip.tnt_count, a.clip.gold_count,
          a.clip.cleared ? 1 : 0, a.clip.clipped ? 1 : 0, a.stars, a.passed ? 1 : 0, a.coins], conn);
    },

    /** Rekor GREATEST; oyun sayısı +1; ilk geçiş zamanı yalnızca bir kez */
    upsertProgress(userId, levelId, stars, percent, passed, conn) {
      return db.run(
        `INSERT INTO level_progress (user_id, level_id, stars, best_percent, plays, first_passed_at)
         VALUES (?, ?, ?, ?, 1, ${passed ? 'CURRENT_TIMESTAMP(3)' : 'NULL'})
         ON DUPLICATE KEY UPDATE stars = GREATEST(stars, VALUES(stars)), best_percent = GREATEST(best_percent, VALUES(best_percent)),
           plays = plays + 1, first_passed_at = COALESCE(first_passed_at, VALUES(first_passed_at))`,
        [userId, levelId, stars, percent], conn);
    },

    /** Yıldız toplamı + (verilirse) güncel bölüm / dünya */
    updatePlayerProgress(userId, gained, current, conn) {
      return db.run(
        `UPDATE players SET total_stars = total_stars + ?, current_level_id = COALESCE(?, current_level_id),
           current_world_id = COALESCE(?, current_world_id) WHERE user_id = ?`,
        [gained, current?.levelId ?? null, current?.worldId ?? null, userId], conn);
    },

    /** Sıralama: geçilen en yüksek bölüm yükseldiyse kaydeder */
    raiseBestLevel(userId, number, conn) {
      return db.run(
        `UPDATE players SET best_level = ?, best_level_at = CURRENT_TIMESTAMP(3)
         WHERE user_id = ? AND best_level < ?`,
        [number, userId, number], conn);
    },

    /** Dünya satırı (hediye durumu), kilitli */
    findPlayerWorldForUpdate(userId, worldId, conn) {
      return db.one('SELECT reward_claimed_at FROM player_worlds WHERE user_id = ? AND world_id = ? FOR UPDATE', [userId, worldId], conn);
    },

    markRewardClaimed(userId, worldId, conn) {
      return db.run(
        `INSERT INTO player_worlds (user_id, world_id, reward_claimed_at) VALUES (?, ?, CURRENT_TIMESTAMP(3))
         ON DUPLICATE KEY UPDATE reward_claimed_at = CURRENT_TIMESTAMP(3)`,
        [userId, worldId], conn);
    },
  };
}

module.exports = { createProgressRepository };
