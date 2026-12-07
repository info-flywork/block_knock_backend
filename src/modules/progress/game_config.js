'use strict';

// Uygulamanın lib/domain/level/level_logic.dart sabitleriyle AYNI olmalı.
module.exports = {
  STAR_COINS: 0, // yıldız coin'i yok (yıldız arayüzde gösterilmez)
  COMBO_COINS: 1,
  COMBO_MAX: 3, // kombo coin üst sınırı
  TNT_COINS: 1,
  TNT_MAX: 2, // TNT coin üst sınırı
  CLEAR_BONUS: 5, // bölüm tamamen temizlenince
  BALL_COINS: 0, // kalan top başına (yalnızca geçildiyse)
  GOLD_BONUS_BALLS: 2, // altın blok +2 top
    CLEAR_STARS: 3, // temizlenen bölüm 3 yıldız sayılır (dünya kilidi için)
  CLEAR_MIN_PERCENT: 99, // pati yardımı yüzdeyi 99'da tutabilir
};
