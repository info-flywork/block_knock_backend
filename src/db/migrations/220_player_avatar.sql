-- Oyuncunun seçtiği hazır profil avatarı (sıralamada herkese görünür).
-- NULL: seçilmemiş; istemci addan kararlı bir avatar seçer.
ALTER TABLE players
  ADD COLUMN avatar VARCHAR(16) NULL;
