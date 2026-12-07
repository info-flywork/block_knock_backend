-- Güç hakları (3'lü gülle, dev gülle): 100 altına bir hak; oyuncuda sayaç.
ALTER TABLE coin_ledger
  MODIFY reason ENUM('level_reward','item_purchase','purchase','purchase_refund','adjust','level_continue','lives_refill','world_reward','powerup') NOT NULL;

ALTER TABLE players
  ADD COLUMN triple_shots INT UNSIGNED NOT NULL DEFAULT 0,
  ADD COLUMN giant_shots INT UNSIGNED NOT NULL DEFAULT 0;

-- Kullanım tekrarı (kuyruk yeniden gönderimi) çift düşmesin
CREATE TABLE powerup_uses (
  user_id CHAR(36) NOT NULL,
  use_id VARCHAR(64) NOT NULL,
  kind ENUM('triple','giant') NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id, use_id),
  CONSTRAINT fk_powerup_uses_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
