-- Yeni güçler: dev top ('mega', 1200 altın) ve roket ('rocket', 1500 altın).
-- 'giant' türü gökkuşağı bombası olarak kalır.
ALTER TABLE players
  ADD COLUMN mega_shots INT UNSIGNED NOT NULL DEFAULT 0 AFTER giant_shots,
  ADD COLUMN rocket_shots INT UNSIGNED NOT NULL DEFAULT 0 AFTER mega_shots;

ALTER TABLE powerup_uses
  MODIFY kind ENUM('triple','giant','mega','rocket') NOT NULL;
