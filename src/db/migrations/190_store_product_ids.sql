-- Mağaza ürün kimlikleri: App Store Connect'teki kimlikler (product_id) ve
-- Google Play kimlikleri (product_id_android; Play büyük harf kabul etmez).
ALTER TABLE coin_packs ADD COLUMN product_id_android VARCHAR(100) NULL AFTER product_id;
UPDATE coin_packs SET product_id = 'Block_Knock_1000_coins', product_id_android = 'block_knock_1000_coins' WHERE id = 'coins_1000';
UPDATE coin_packs SET product_id = 'Block_Knock_3000', product_id_android = 'block_knock_3000_coins' WHERE id = 'coins_3000';
UPDATE coin_packs SET product_id = 'Block_Knock_8000', product_id_android = 'block_knock_8000_coins' WHERE id = 'coins_8000';
ALTER TABLE coin_packs ADD UNIQUE KEY ux_coin_packs_android (product_id_android);
