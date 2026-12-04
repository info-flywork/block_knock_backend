-- Kavanoz (jar) blok türü: cam, çarpınca/düşünce kırılır.
ALTER TABLE levels
  MODIFY introduced_block ENUM('normal','gold','tnt','steel','jar') NULL;
ALTER TABLE player_seen_blocks
  MODIFY block_type ENUM('normal','gold','tnt','steel','jar') NOT NULL;
