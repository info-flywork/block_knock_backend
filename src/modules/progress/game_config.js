'use strict';

// Uygulamanın lib/domain/level/level_logic.dart sabitleriyle AYNI olmalı.
module.exports = {
  STAR_COINS: 10, // yıldız başına
  COMBO_COINS: 2,
  TNT_COINS: 3,
  CLEAR_BONUS: 20, // bölüm tamamen temizlenince
  BALL_COINS: 2, // kalan top başına (yalnızca geçildiyse)
  GOLD_BONUS_BALLS: 2, // altın blok +2 top
  DEFAULT_PASS: 50, // eşik tanımsızsa geçme yüzdesi
  CLEAR_MIN_PERCENT: 99, // pati yardımı yüzdeyi 99'da tutabilir
};
