-- Dünya hediyesi artık 500 altın (eşya yerine).
ALTER TABLE coin_ledger
  MODIFY reason ENUM('level_reward','item_purchase','purchase','purchase_refund','adjust','level_continue','lives_refill','world_reward') NOT NULL;
