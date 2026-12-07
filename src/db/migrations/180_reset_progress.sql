-- Test sürümü: herkesin bölüm ilerlemesi bir kez sıfırlanır (Dünya 1 Bölüm 1).
-- Altın, satın alınan toplar/gülleler, güç hakları ve eğitim durumu korunur.
DELETE FROM level_progress;
DELETE FROM player_worlds WHERE world_id <> 'w1';
UPDATE player_worlds SET reward_claimed_at = NULL;
UPDATE players SET current_world_id = 'w1', current_level_id = 'w1-l1', total_stars = 0;
