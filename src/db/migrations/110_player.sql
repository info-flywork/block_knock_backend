-- player modülü (blok 110): oyuncu, cüzdan, öğeler, dünyalar, görülen bloklar, para defteri.
CREATE TABLE players (
  user_id CHAR(36) PRIMARY KEY,
  coins INT UNSIGNED NOT NULL DEFAULT 0,
  current_world_id VARCHAR(16) NOT NULL,
  current_level_id VARCHAR(16) NOT NULL,
  total_stars INT UNSIGNED NOT NULL DEFAULT 0,
  equipped_cannon_id VARCHAR(32) NOT NULL,
  equipped_ball_id VARCHAR(32) NOT NULL,
  tutorial_completed TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_players_user_id FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE player_items (
  user_id CHAR(36) NOT NULL,
  item_id VARCHAR(32) NOT NULL,
  source ENUM('default','purchase','world_reward') NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id, item_id),
  KEY ix_player_items_item (item_id),
  CONSTRAINT fk_player_items_user_id FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_player_items_item_id FOREIGN KEY (item_id) REFERENCES store_items (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE player_worlds (
  user_id CHAR(36) NOT NULL,
  world_id VARCHAR(16) NOT NULL,
  unlocked_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  reward_claimed_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id, world_id),
  KEY ix_player_worlds_world (world_id),
  CONSTRAINT fk_player_worlds_user_id FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_player_worlds_world_id FOREIGN KEY (world_id) REFERENCES worlds (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE player_seen_blocks (
  user_id CHAR(36) NOT NULL,
  block_type ENUM('normal','gold','tnt','steel') NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id, block_type),
  CONSTRAINT fk_player_seen_blocks_user_id FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE coin_ledger (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  delta INT NOT NULL,
  balance_after INT UNSIGNED NOT NULL,
  reason ENUM('level_reward','item_purchase','purchase','purchase_refund','adjust') NOT NULL,
  ref VARCHAR(191) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY ix_coin_ledger_user (user_id, created_at),
  CONSTRAINT fk_coin_ledger_user_id FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
