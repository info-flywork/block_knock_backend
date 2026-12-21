-- Ödüllü reklam: mağazada "Reklam izle, +100 altın". Reklam istemcide
-- izlenir; sunucu günlük sınırı (24 saatte en çok 5) uygular. claim_id
-- tekrarı çift ödül vermez.
ALTER TABLE coin_ledger
  MODIFY reason ENUM('level_reward','item_purchase','purchase','purchase_refund','adjust','level_continue','lives_refill','world_reward','powerup','summit_reward','daily_chest','candy_race','lucky_box','ad_reward') NOT NULL;

CREATE TABLE ad_reward_claims (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  claim_id VARCHAR(64) NOT NULL,
  coins INT UNSIGNED NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_ad_reward_user_claim (user_id, claim_id),
  KEY ix_ad_reward_user_time (user_id, created_at),
  CONSTRAINT fk_ad_reward_user_id FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
