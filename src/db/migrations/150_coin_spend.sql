-- Oyun içi altın harcamaları: bölümde devam (+5 top) ve canları doldurma.
ALTER TABLE coin_ledger
  MODIFY reason ENUM('level_reward','item_purchase','purchase','purchase_refund','adjust','level_continue','lives_refill') NOT NULL;
