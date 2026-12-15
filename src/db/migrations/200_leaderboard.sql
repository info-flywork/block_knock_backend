-- Sıralama: oyuncunun kendi girdiği ad + geçilen en yüksek bölüm (ve ne zaman).
-- Sıra: best_level ↓, total_stars ↓, best_level_at ↑ (önce ulaşan önde).
ALTER TABLE players
  ADD COLUMN nickname VARCHAR(20) NULL,
  ADD COLUMN best_level INT UNSIGNED NOT NULL DEFAULT 0,
  ADD COLUMN best_level_at DATETIME(3) NULL,
  ADD INDEX ix_players_rank (best_level, total_stars, best_level_at);

-- Mevcut oyuncular: geçtikleri en yüksek bölümün tek sıra numarası
-- (dünyalar ardışık dizilir; bölüm numarası dünya içidir: w2-l1 = 201)
UPDATE players p
  JOIN (
    SELECT lp.user_id,
           MAX((SELECT COUNT(*) FROM levels l2 JOIN worlds w2 ON w2.id = l2.world_id
                WHERE w2.number < w.number OR (w2.number = w.number AND l2.number <= l.number))) AS n,
           MAX(lp.first_passed_at) AS at
    FROM level_progress lp
      JOIN levels l ON l.id = lp.level_id
      JOIN worlds w ON w.id = l.world_id
    WHERE lp.stars > 0
    GROUP BY lp.user_id
  ) x ON x.user_id = p.user_id
  SET p.best_level = x.n, p.best_level_at = COALESCE(x.at, CURRENT_TIMESTAMP(3));
