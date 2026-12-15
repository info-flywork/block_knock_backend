-- Yeni mağaza (Figma 06): coin paketleri 1.000 / 5.500 / 12.000 ve gerçek parayla
-- paketler (coin + 3'lü top + bomba hakkı + süreli sınırsız can).
-- Sınırsız can istemcide tutulur (canlar yerel); sunucu coin ve hakları verir.
ALTER TABLE coin_packs
  ADD COLUMN kind ENUM('coins','bundle') NOT NULL DEFAULT 'coins' AFTER id,
  ADD COLUMN triple_shots INT UNSIGNED NOT NULL DEFAULT 0 AFTER coins,
  ADD COLUMN giant_shots INT UNSIGNED NOT NULL DEFAULT 0 AFTER triple_shots,
  ADD COLUMN lives_minutes INT UNSIGNED NOT NULL DEFAULT 0 AFTER giant_shots;

UPDATE coin_packs SET coins = 5500, price_usd_cents = 499, highlighted = 0 WHERE id = 'coins_3000';
UPDATE coin_packs SET coins = 12000, price_usd_cents = 999, highlighted = 1 WHERE id = 'coins_8000';
UPDATE coin_packs SET price_usd_cents = 99, highlighted = 0 WHERE id = 'coins_1000';
UPDATE coin_packs SET sort_order = sort_order + 10 WHERE kind = 'coins';

INSERT INTO coin_packs (id, kind, product_id, product_id_android, coins, triple_shots, giant_shots, lives_minutes, price_usd_cents, tag, highlighted, sort_order)
VALUES
  ('bundle_sweet', 'bundle', 'Block_Knock_bundle_sweet', 'block_knock_bundle_sweet', 5000, 2, 2, 120, 199, 'starter', 0, 1),
  ('bundle_box', 'bundle', 'Block_Knock_bundle_box', 'block_knock_bundle_box', 15000, 4, 4, 360, 399, 'popular', 0, 2),
  ('bundle_cart', 'bundle', 'Block_Knock_bundle_cart', 'block_knock_bundle_cart', 40000, 10, 10, 720, 799, 'best_value', 0, 3);
