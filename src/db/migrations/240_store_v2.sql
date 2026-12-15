-- Mağaza v2 (Figma 06v2): Özel Teklif (Başlangıç Paketi, %90 indirim), 6 paket
-- (Mini · Epik · Premium · Lüks · Efsane) ve 6 coin paketi (1.000 – 100.000).
-- Paketler artık dört gücü de verir (3'lü top, gökkuşağı bombası, dev top, roket);
-- Epik ve üstü reklamları kaldırır. Eski paketler silinmez, pasife alınır (eski
-- mağaza işlemleri products.js'deki kimliklerle hâlâ verilebilir).
ALTER TABLE coin_packs
  MODIFY kind ENUM('coins','bundle','offer') NOT NULL DEFAULT 'coins',
  ADD COLUMN mega_shots INT UNSIGNED NOT NULL DEFAULT 0 AFTER giant_shots,
  ADD COLUMN rocket_shots INT UNSIGNED NOT NULL DEFAULT 0 AFTER mega_shots,
  ADD COLUMN no_ads TINYINT(1) NOT NULL DEFAULT 0 AFTER lives_minutes,
  ADD COLUMN discount_percent TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER no_ads;

ALTER TABLE players
  ADD COLUMN no_ads TINYINT(1) NOT NULL DEFAULT 0 AFTER rocket_shots;

UPDATE coin_packs SET is_active = 0;

INSERT INTO coin_packs (id, kind, product_id, product_id_android, coins, triple_shots, giant_shots, mega_shots, rocket_shots, lives_minutes, no_ads, discount_percent, price_usd_cents, tag, highlighted, sort_order)
VALUES
  ('offer_starter', 'offer', 'Block_Knock_offer_starter', 'block_knock_offer_starter', 1000, 1, 1, 1, 1, 60, 0, 90, 199, 'starter', 0, 1),
  ('bundle_mini', 'bundle', 'Block_Knock_bundle_mini', 'block_knock_bundle_mini', 2000, 1, 1, 1, 1, 180, 0, 0, 699, 'starter', 0, 2),
  ('bundle_epic', 'bundle', 'Block_Knock_bundle_epic', 'block_knock_bundle_epic', 4000, 3, 3, 3, 3, 360, 1, 0, 1399, 'starter', 0, 3),
  ('bundle_premium', 'bundle', 'Block_Knock_bundle_premium', 'block_knock_bundle_premium', 8000, 8, 8, 8, 8, 720, 1, 0, 2999, 'popular', 0, 4),
  ('bundle_lux', 'bundle', 'Block_Knock_bundle_lux', 'block_knock_bundle_lux', 20000, 18, 18, 18, 18, 2160, 1, 0, 6999, 'starter', 0, 5),
  ('bundle_legend', 'bundle', 'Block_Knock_bundle_legend', 'block_knock_bundle_legend', 60000, 36, 36, 36, 36, 4320, 1, 0, 13999, 'best_value', 0, 6),
  ('coins_1k', 'coins', 'Block_Knock_coins_1k', 'block_knock_coins_1k', 1000, 0, 0, 0, 0, 0, 0, 0, 299, 'starter', 0, 11),
  ('coins_5k', 'coins', 'Block_Knock_coins_5k', 'block_knock_coins_5k', 5000, 0, 0, 0, 0, 0, 0, 0, 1199, 'starter', 0, 12),
  ('coins_10k', 'coins', 'Block_Knock_coins_10k', 'block_knock_coins_10k', 10000, 0, 0, 0, 0, 0, 0, 0, 2299, 'starter', 0, 13),
  ('coins_25k', 'coins', 'Block_Knock_coins_25k', 'block_knock_coins_25k', 25000, 0, 0, 0, 0, 0, 0, 0, 4699, 'starter', 0, 14),
  ('coins_50k', 'coins', 'Block_Knock_coins_50k', 'block_knock_coins_50k', 50000, 0, 0, 0, 0, 0, 0, 0, 7999, 'starter', 0, 15),
  ('coins_100k', 'coins', 'Block_Knock_coins_100k', 'block_knock_coins_100k', 100000, 0, 0, 0, 0, 0, 0, 0, 13999, 'starter', 0, 16);
