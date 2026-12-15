-- Şeker Zirvesi ödülü (art arda 9 bölüm → 5000 altın) sunucu bakiyesine
-- işlenir; yoksa coin paketi alındığında sunucu bakiyesi yereldeki ödülü
-- siliyordu. claim_id = uygulamadaki etkinlik penceresi (tekrar → çift ödül yok).
ALTER TABLE coin_ledger
  MODIFY reason ENUM('level_reward','item_purchase','purchase','purchase_refund','adjust','level_continue','lives_refill','world_reward','powerup','summit_reward') NOT NULL;

CREATE TABLE summit_claims (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  claim_id VARCHAR(64) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_summit_claims_user_claim (user_id, claim_id),
  KEY ix_summit_claims_user_time (user_id, created_at),
  CONSTRAINT fk_summit_claims_user_id FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
