'use strict';

const C = require('./game_config');

/**
 * Bildirilen deneme değerlerini bölümün gerçek sınırlarına kırpar (hile koruması). Saf fonksiyon.
 * @param {{ ball_count: number, gold_blocks: number, tnt_blocks: number }} level
 * @param {{ percent: number, balls_left: number, combo_count: number, tnt_count: number, gold_count: number, cleared: boolean }} rep
 */
function clipAttempt(level, rep) {
  const gold = Math.min(rep.gold_count, level.gold_blocks);
  const tnt = Math.min(rep.tnt_count, level.tnt_blocks);
  const total = level.ball_count + C.GOLD_BONUS_BALLS * gold;
  const ballsLeft = Math.min(rep.balls_left, Math.max(0, total - 1)); // en az bir atış yapılmıştır
  const shots = total - ballsLeft;
  const combo = Math.min(rep.combo_count, shots); // atış başına en çok bir kombo
  const percent = Math.min(100, Math.max(0, rep.percent));
  const cleared = rep.cleared && percent >= C.CLEAR_MIN_PERCENT;
  const clipped = gold !== rep.gold_count || tnt !== rep.tnt_count || ballsLeft !== rep.balls_left
    || combo !== rep.combo_count || percent !== rep.percent || cleared !== rep.cleared;
  return { percent, balls_left: ballsLeft, combo_count: combo, tnt_count: tnt, gold_count: gold, cleared, clipped };
}

/**
 * Ödül hesabı — uygulamanın calculateResult'ıyla birebir.
 * @param {object} _level
 * @param {{ percent: number, balls_left: number, combo_count: number, tnt_count: number, cleared: boolean }} a kırpılmış değerler
 */
function calculateResult(_level, a) {
  // Bölüm yalnızca bütün bloklar devrilince geçilir; yüzde eşiği yok.
  const passed = a.cleared;
  const stars = passed ? C.CLEAR_STARS : 0;
  const passThreshold = 100;
  const starCoins = passed ? stars * C.STAR_COINS : 0;
  const comboCoins = Math.min(a.combo_count * C.COMBO_COINS, C.COMBO_MAX);
  const tntCoins = Math.min(a.tnt_count * C.TNT_COINS, C.TNT_MAX);
  const clearBonus = a.cleared ? C.CLEAR_BONUS : 0;
  const ballCoins = passed ? a.balls_left * C.BALL_COINS : 0;
  return {
    stars, passThreshold, passed, starCoins, comboCoins, tntCoins, clearBonus, ballCoins,
    total: starCoins + comboCoins + tntCoins + clearBonus + ballCoins,
  };
}

module.exports = { clipAttempt, calculateResult };
