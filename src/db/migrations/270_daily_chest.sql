-- Günlük Sandık: 24 saatte bir ücretsiz sandık (altın + bomba / roket hakkı;
-- sınırsız can istemcide). Ödül istemcide çekilir, sunucu üst sınırlara
-- sıkıştırır ve 24 saat kuralını uygular. claim_id tekrarı çift ödül vermez.
ALTER TABLE coin_ledger
  MODIFY reason ENUM('level_reward','item_purchase','purchase','purchase_refund','adjust','level_continue','lives_refill','world_reward','powerup','summit_reward','daily_chest') NOT NULL;

CREATE TABLE daily_chest_claims (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  claim_id VARCHAR(64) NOT NULL,
  coins INT UNSIGNED NOT NULL DEFAULT 0,
  giant TINYINT UNSIGNED NOT NULL DEFAULT 0,
  rocket TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_daily_chest_user_claim (user_id, claim_id),
  KEY ix_daily_chest_user_time (user_id, created_at),
  CONSTRAINT fk_daily_chest_user_id FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
