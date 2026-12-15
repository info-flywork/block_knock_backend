-- Yalnız reklamları kaldıran paket (4,99 $). Coin ve güç hakkı vermez;
-- satın alınca players.no_ads = 1 (products.js). Mağazada kendi "Reklamsız"
-- bölümünde, Özel Teklif'in hemen altında.
ALTER TABLE coin_packs
  MODIFY kind ENUM('coins','bundle','offer','no_ads') NOT NULL DEFAULT 'coins';

INSERT INTO coin_packs (id, kind, product_id, product_id_android, coins, triple_shots, giant_shots, mega_shots, rocket_shots, lives_minutes, no_ads, discount_percent, price_usd_cents, tag, highlighted, sort_order)
VALUES
  ('no_ads', 'no_ads', 'Block_Knock_no_ads', 'block_knock_no_ads', 0, 0, 0, 0, 0, 0, 1, 0, 499, 'starter', 0, 7);
