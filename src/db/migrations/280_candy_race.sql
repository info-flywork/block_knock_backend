-- Şeker Koşusu: 24 saatlik tur, her geçilen bölüm 1 şeker; ilk 3 sıra altın
-- kazanır (3000 / 1500 / 500). Yarış (oyuncu + botlar) istemcide; sunucu sıraya
-- göre ödülü sabit tablodan verir, 20 saatte en fazla 1 ödül kabul eder.
-- claim_id (tur) tekrarı çift ödül vermez.
ALTER TABLE coin_ledger
  MODIFY reason ENUM('level_reward','item_purchase','purchase','purchase_refund','adjust','level_continue','lives_refill','world_reward','powerup','summit_reward','daily_chest','candy_race') NOT NULL;

CREATE TABLE candy_race_claims (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  claim_id VARCHAR(64) NOT NULL,
  `rank` TINYINT UNSIGNED NOT NULL,
  coins INT UNSIGNED NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_candy_race_user_claim (user_id, claim_id),
  KEY ix_candy_race_user_time (user_id, created_at),
  CONSTRAINT fk_candy_race_user_id FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
