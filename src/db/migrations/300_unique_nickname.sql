-- Oyuncu adı benzersiz: aynı adı iki oyuncu alamaz. Karşılaştırma sütunun
-- harmanlamasıyla (utf8mb4_unicode_ci): büyük/küçük harf ayrımı yok ("Ali" =
-- "ali"). Önce var olan tekrarlar ayrılır: adı ilk alan (en eski oyuncu) adını
-- korur, diğerlerinin adına kimliğinden 4 karakter eklenir.
UPDATE players p
JOIN players q
  ON q.nickname = p.nickname
 AND (q.created_at < p.created_at OR (q.created_at = p.created_at AND q.user_id < p.user_id))
SET p.nickname = CONCAT(LEFT(p.nickname, 15), '-', LEFT(REPLACE(p.user_id, '-', ''), 4));

ALTER TABLE players
  ADD UNIQUE KEY uq_players_nickname (nickname);
