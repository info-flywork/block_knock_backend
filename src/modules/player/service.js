'use strict';

const { createPlayerRepository } = require('./repository');
const { conflict, notFound } = require('../../core/errors');
const { isDuplicate } = require('../../config/db');

/** Şeker Zirvesi (uygulamadaki SummitRepository / SummitRace ile aynı) */
const SUMMIT_STEPS = 9;
const SUMMIT_REWARD = 5000; // zirvedekiler arasında bölüşülen toplam
const SUMMIT_MIN_SHARE = 50;
// Günlük Sandık üst sınırları (uygulamanın daily_chest_repository.dart ile aynı)
const CHEST_MAX = { coins: 500, giant: 2, rocket: 1 };
// Saat farkı ve kuyruk gecikmesi payı: 24 yerine 23 saat
const CHEST_COOLDOWN_HOURS = 23;
// Şanslı Kutu üst sınırları (uygulamanın lucky_box_repository.dart ile aynı)
const LUCKY_MAX = { coins: 500, giant: 1, rocket: 1 };
const LUCKY_COOLDOWN_HOURS = 47; // istemci: 3 günde bir (en az 48 saat)
// Ödüllü reklam: mağazada reklam başına altın; 24 saatte en çok AD_DAILY_MAX
const AD_COINS = 100;
const AD_DAILY_MAX = 5;
// Şeker Koşusu (uygulamadaki candy_race_repository.dart ile aynı): sıra → altın
const RACE_PRIZES = { 1: 3000, 2: 1500, 3: 500 };
const RACE_COOLDOWN_HOURS = 20;
// İlk 3'e girmek için en az bu kadar bölüm geçilmiş olmalı (son 72 saatte)
const RACE_MIN_PASSED = 8;

/**
 * Oyuncu kaydı (cihaz kullanıcısı başına bir), cüzdan (sunucuda yetkili coin + para defteri), sahip olunan / kuşanılan öğeler, açılan dünyalar, görülen blok türleri, eğitim bayrağı. Coin değiştiren her işlem bu servisin kilitli yardımcılarından geçer. — iş kuralları (design.json behavior). register.js `deps.player` olarak kaydeder.
 * @param {import('../../container').Container} deps
 */
function createService(deps) {
  const repo = createPlayerRepository(deps.db);
  const STARTING_COINS = 0;
  const CONTINUE_COST = 900; // bölümde devam: +5 top (istemci GameConfig ile aynı)
  const REFILL_COST = 900; // canları tamamen doldurma
  const LIFE_COST = 300; // tek can
  // Bir güç hakkı: 3'lü top 700, bomba ('giant' türü) 900, dev top 1200, roket 1500
  const POWERUP_COST = { triple: 700, giant: 900, mega: 1200, rocket: 1500 };
  const LEADERBOARD_SIZE = 100;

  /** Tek seferlik harcama: aynı spend_id tekrar gelirse altın ikinci kez düşmez */
  async function spendOnce(userId, cost, reason, ref) {
    return deps.db.tx(async (conn) => {
      const row = await lockPlayer(userId, conn);
      if (await repo.hasLedger(userId, reason, ref, conn)) return { coins: row.coins };
      return { coins: await move(userId, -cost, reason, ref, conn) };
    });
  } // uygulamanın GameConfig başlangıç bakiyesi

  /** Kayıt yoksa varsayılanlarla oluşturur (INSERT IGNORE — yarışa dayanıklı); conn verilirse onun transaction'ında */
  async function ensurePlayer(userId, conn) {
    const run = async (c) => {
      if (await repo.find(userId, c)) return;
      const [world, level, defaults] = await Promise.all([
        deps.catalog.firstWorld(), deps.catalog.firstLevel(), deps.catalog.defaultOwnedItemIds(),
      ]);
      const inserted = await repo.insertPlayer({
        userId, coins: STARTING_COINS, worldId: world.id, levelId: level.id,
        cannonId: 'cannon_classic_blue', ballId: 'ball_classic',
      }, c);
      if (inserted.affectedRows === 0) return; // yarışı başka istek kazandı
      await repo.insertItems(userId, defaults, 'default', c);
      await repo.insertWorld(userId, world.id, c);
    };
    return conn ? run(conn) : deps.db.tx(run);
  }

  /** ensure + SELECT … FOR UPDATE; satırı döndürür */
  async function lockPlayer(userId, conn) {
    // önce kilitli okuma: tx'te tutarsız (eski) anlık görüntü oluşmasın — eşzamanlı istekler son durumu görür
    const locked = await repo.findForUpdate(userId, conn);
    if (locked) return locked;
    await ensurePlayer(userId, conn);
    return repo.findForUpdate(userId, conn);
  }

  /** Bakiyeyi kilitli satırda değiştirir ve deftere yazar; yeni bakiyeyi döndürür */
  async function move(userId, delta, reason, ref, conn) {
    const row = await lockPlayer(userId, conn);
    const next = row.coins + delta;
    if (next < 0) throw conflict('insufficient_coins', 'INSUFFICIENT_COINS');
    if (delta === 0) return next;
    await repo.setCoins(userId, next, conn);
    await repo.insertLedger(userId, delta, next, reason, ref ?? null, conn);
    return next;
  }

  /** Oyuncu yanıtı (id daima "me") — 4 okuma sorgusu */
  async function getPlayer(userId, row) {
    const [p, items, worlds, seen] = await Promise.all([
      row ?? repo.find(userId), repo.ownedItemIds(userId), repo.worlds(userId), repo.seenBlocks(userId),
    ]);
    return {
      id: 'me',
      coins: p.coins,
      current_world_id: p.current_world_id,
      current_level_id: p.current_level_id,
      total_stars: p.total_stars,
      equipped_cannon_id: p.equipped_cannon_id,
      equipped_ball_id: p.equipped_ball_id,
      owned_item_ids: items.map((r) => r.item_id),
      unlocked_world_ids: worlds.map((w) => w.world_id),
      claimed_reward_world_ids: worlds.filter((w) => w.reward_claimed_at).map((w) => w.world_id),
      seen_block_types: seen.map((r) => r.block_type),
      tutorial_completed: Boolean(p.tutorial_completed),
      triple_shots: p.triple_shots ?? 0,
      giant_shots: p.giant_shots ?? 0,
      mega_shots: p.mega_shots ?? 0,
      rocket_shots: p.rocket_shots ?? 0,
      nickname: p.nickname ?? null,
      avatar: p.avatar ?? null,
      no_ads: Boolean(p.no_ads),
    };
  }

  async function itemOr404(id) {
    const item = await deps.catalog.itemById(id);
    if (!item) throw notFound('item_not_found', 'NOT_FOUND');
    return item;
  }

  return {
    ensurePlayer,
    lockPlayer,
    /** Kilitli satırda bakiye ekler (defter: reason, ref) */
    credit: (userId, amount, reason, ref, conn) => move(userId, amount, reason, ref, conn),
    /** Kilitli satırda bakiye düşer; yetmezse 409 insufficient_coins */
    debit: (userId, amount, reason, ref, conn) => move(userId, -amount, reason, ref, conn),
    async grantItem(userId, itemId, source, conn) {
      await repo.insertItems(userId, [itemId], source, conn);
    },
    async equip(userId, item, conn) {
      await repo.setEquipped(userId, item.category, item.id, conn);
    },
    async unlockWorld(userId, worldId, conn) {
      await repo.insertWorld(userId, worldId, conn);
    },
    async addShots(userId, kind, delta, conn) {
      await repo.addShots(userId, kind, delta, conn);
    },
    /** Mağaza paketi reklamları kaldırdı */
    setNoAds: (userId, conn) => repo.setNoAds(userId, conn),
    getPlayer,

    /** POST /player/nickname — sıralamada görünen ad */
    async updateNickname(user, input) {
      await ensurePlayer(user.id);
      try {
        await repo.setNickname(user.id, input.nickname);
      } catch (err) {
        // uq_players_nickname: ad başka oyuncuda (büyük/küçük harf fark etmez)
        if (isDuplicate(err)) throw conflict('nickname_taken', 'NICKNAME_TAKEN');
        throw err;
      }
      return { nickname: input.nickname };
    },

    /** POST /player/avatar — profil avatarı (sıralamada görünür) */
    async updateAvatar(user, input) {
      await ensurePlayer(user.id);
      await repo.setAvatar(user.id, input.avatar);
      return { avatar: input.avatar };
    },

    /** GET /leaderboard — geçilen en yüksek bölüme göre ilk 100 + oyuncunun kendi sırası */
    async getLeaderboard(user) {
      await ensurePlayer(user.id);
      const [rows, me] = await Promise.all([repo.leaderboardTop(LEADERBOARD_SIZE), repo.find(user.id)]);
      const ranked = Boolean(me.nickname) && me.best_level > 0;
      const ahead = ranked ? Number((await repo.leaderboardAhead({ ...me, user_id: user.id })).n) : 0;
      return {
        entries: rows.map((r, i) => ({
          rank: i + 1, nickname: r.nickname, avatar: r.avatar ?? null, level: r.best_level, stars: r.total_stars, is_me: r.user_id === user.id,
        })),
        me: {
          rank: ranked ? ahead + 1 : null, nickname: me.nickname ?? null, avatar: me.avatar ?? null, level: me.best_level, stars: me.total_stars,
        },
      };
    },

    /** GET /player — kayıt yoksa oluşturur */
    async ensureAndGet(user) {
      const row = await repo.find(user.id); // kayıt varken ek ensure sorgusu yok (en çok 4 okuma)
      if (row) return getPlayer(user.id, row);
      await ensurePlayer(user.id);
      return getPlayer(user.id);
    },

    /** POST /player/tutorial/complete */
    async createPlayerTutorialComplete(user) {
      await ensurePlayer(user.id);
      await repo.setTutorialCompleted(user.id);
      return null;
    },

    /** POST /player/seen-blocks — aynı tür tekrar gelirse yine 200 */
    async createPlayerSeenBlocks(user, input) {
      await ensurePlayer(user.id);
      await repo.insertSeenBlock(user.id, input.block_type);
      return null;
    },

    /** POST /store/items/:id/purchase — fiyat katalogtan; zaten sahipse sessizce 200 (kuyruk tekrarı) */
    async createStoreItemsPurchase(user, input) {
      const item = await itemOr404(input.id);
      await deps.db.tx(async (conn) => {
        await lockPlayer(user.id, conn);
        if (await repo.hasItem(user.id, item.id, conn)) return;
        if (item.price === null) throw conflict('not_purchasable', 'CONFLICT');
        await move(user.id, -item.price, 'item_purchase', item.id, conn);
        await repo.insertItems(user.id, [item.id], 'purchase', conn);
      });
      return null;
    },

    /** POST /levels/:id/continue — 500 altın; yetmezse 409 insufficient_coins */
    async createLevelContinue(user, input) {
      await deps.catalog.levelById(input.id).then((l) => { if (!l) throw notFound('level_not_found', 'NOT_FOUND'); });
      return spendOnce(user.id, CONTINUE_COST, 'level_continue', `${input.id}:${input.spend_id}`);
    },

    /** POST /lives/refill — 900 altın (canlar istemcide tutulur) */
    async createLivesRefill(user, input) {
      return spendOnce(user.id, REFILL_COST, 'lives_refill', input.spend_id);
    },

    /** POST /lives/buy-one — tek can 300 altın (canlar istemcide) */
    async createLivesBuyOne(user, input) {
      return spendOnce(user.id, LIFE_COST, 'lives_refill', `one:${input.spend_id}`);
    },

    /** POST /powerups/:kind/buy — bir hak: triple 700, giant (bomba) 900, mega 1200, rocket 1500 altın */
    async createPowerupBuy(user, input) {
      const ref = `${input.kind}:${input.spend_id}`;
      return deps.db.tx(async (conn) => {
        const row = await lockPlayer(user.id, conn);
        if (await repo.hasLedger(user.id, 'powerup', ref, conn)) return { coins: row.coins };
        const coins = await move(user.id, -POWERUP_COST[input.kind], 'powerup', ref, conn);
        await repo.addShots(user.id, input.kind, 1, conn);
        return { coins };
      });
    },

    /** POST /powerups/:kind/use — bir hak düşer; aynı use_id tekrarında no-op */
    async createPowerupUse(user, input) {
      await deps.db.tx(async (conn) => {
        await lockPlayer(user.id, conn);
        if (await repo.insertPowerupUse(user.id, input.use_id, input.kind, conn)) {
          await repo.addShots(user.id, input.kind, -1, conn);
        }
      });
      return null;
    },

    /**
     * POST /player/summit/claim — Şeker Zirvesi payı bakiyeye işlenir.
     * Yarış (100 kişi, botlar) cihazda; pay = 5000 / zirvedeki kişi, istemci
     * gönderir, sunucu SUMMIT_MIN_SHARE..SUMMIT_REWARD aralığına sıkıştırır.
     * Sınır: son 24 saatte en az SUMMIT_STEPS geçilen bölüm ve 24 saatte en
     * fazla 1 ödül. Aynı claim_id tekrarı çift ödül vermez.
     */
    async createSummitClaim(user, input) {
      const amount = Math.min(SUMMIT_REWARD, Math.max(SUMMIT_MIN_SHARE, input.amount ?? SUMMIT_REWARD));
      return deps.db.tx(async (conn) => {
        const row = await lockPlayer(user.id, conn);
        if (await repo.hasSummitClaim(user.id, input.claim_id, conn)) return { coins: row.coins };
        const recent = await repo.recentSummitClaims(user.id, conn);
        if (recent.length >= 1) throw conflict('summit_limit', 'CONFLICT');
        const dayAgo = new Date(Date.now() - 24 * 3600 * 1000);
        if (await repo.passedAttemptsSince(user.id, dayAgo, conn) < SUMMIT_STEPS) {
          throw conflict('summit_not_reached', 'CONFLICT');
        }
        await repo.insertSummitClaim(user.id, input.claim_id, conn);
        return { coins: await move(user.id, amount, 'summit_reward', input.claim_id, conn) };
      });
    },

    /**
     * POST /player/daily-chest/claim — Günlük Sandık ödülü. Ödül istemcide
     * çekilir (çevrimdışı da açılsın); sunucu CHEST_MAX'a sıkıştırır, altını
     * bakiyeye, bomba (giant) / roket haklarını oyuncuya işler. Sınır: son
     * CHEST_COOLDOWN_HOURS saatte en fazla 1 sandık. Aynı claim_id tekrarı
     * çift ödül vermez.
     */
    async createDailyChestClaim(user, input) {
      const clamp = (v, max) => Math.min(max, Math.max(0, v ?? 0));
      const r = {
        coins: clamp(input.coins, CHEST_MAX.coins),
        giant: clamp(input.giant, CHEST_MAX.giant),
        rocket: clamp(input.rocket, CHEST_MAX.rocket),
      };
      return deps.db.tx(async (conn) => {
        const row = await lockPlayer(user.id, conn);
        if (await repo.hasDailyChestClaim(user.id, input.claim_id, conn)) return { coins: row.coins };
        if (await repo.recentDailyChestClaims(user.id, CHEST_COOLDOWN_HOURS, conn) > 0) {
          throw conflict('daily_chest_limit', 'CONFLICT');
        }
        await repo.insertDailyChestClaim(user.id, input.claim_id, r, conn);
        if (r.giant) await repo.addShots(user.id, 'giant', r.giant, conn);
        if (r.rocket) await repo.addShots(user.id, 'rocket', r.rocket, conn);
        const coins = r.coins ? await move(user.id, r.coins, 'daily_chest', input.claim_id, conn) : row.coins;
        return { coins };
      });
    },

    /**
     * POST /player/ad-reward/claim — mağazada ödüllü reklam: AD_COINS altın.
     * Reklam istemcide izlenir; sınır: 24 saatte en çok AD_DAILY_MAX. Aynı
     * claim_id tekrarı çift ödül vermez.
     */
    async createAdRewardClaim(user, input) {
      return deps.db.tx(async (conn) => {
        const row = await lockPlayer(user.id, conn);
        if (await repo.hasAdRewardClaim(user.id, input.claim_id, conn)) return { coins: row.coins };
        if (await repo.recentAdRewardClaims(user.id, 24, conn) >= AD_DAILY_MAX) {
          throw conflict('ad_reward_limit', 'AD_REWARD_LIMIT');
        }
        await repo.insertAdRewardClaim(user.id, input.claim_id, AD_COINS, conn);
        const coins = await move(user.id, AD_COINS, 'ad_reward', input.claim_id, conn);
        return { coins };
      });
    },

    /**
     * POST /player/lucky-box/claim — Şanslı Kutu ödülü (tek ödül). Ödül
     * istemcide çekilir; sunucu LUCKY_MAX'a sıkıştırır. Sınır: son
     * LUCKY_COOLDOWN_HOURS saatte en fazla 1 kutu. Aynı claim_id tekrarı çift
     * ödül vermez.
     */
    async createLuckyBoxClaim(user, input) {
      const clamp = (v, max) => Math.min(max, Math.max(0, v ?? 0));
      const r = {
        coins: clamp(input.coins, LUCKY_MAX.coins),
        giant: clamp(input.giant, LUCKY_MAX.giant),
        rocket: clamp(input.rocket, LUCKY_MAX.rocket),
      };
      return deps.db.tx(async (conn) => {
        const row = await lockPlayer(user.id, conn);
        if (await repo.hasLuckyBoxClaim(user.id, input.claim_id, conn)) return { coins: row.coins };
        if (await repo.recentLuckyBoxClaims(user.id, LUCKY_COOLDOWN_HOURS, conn) > 0) {
          throw conflict('lucky_box_limit', 'CONFLICT');
        }
        await repo.insertLuckyBoxClaim(user.id, input.claim_id, r, conn);
        if (r.giant) await repo.addShots(user.id, 'giant', r.giant, conn);
        if (r.rocket) await repo.addShots(user.id, 'rocket', r.rocket, conn);
        const coins = r.coins ? await move(user.id, r.coins, 'lucky_box', input.claim_id, conn) : row.coins;
        return { coins };
      });
    },

    /**
     * POST /player/candy-race/claim — Şeker Koşusu ödülü. Yarış (oyuncu +
     * botlar) cihazda; istemci bitiş sırasını gönderir, altın RACE_PRIZES
     * tablosundan gelir. Sınır: son 72 saatte en az RACE_MIN_PASSED geçilen
     * bölüm ve RACE_COOLDOWN_HOURS saatte en fazla 1 ödül. Aynı claim_id
     * tekrarı çift ödül vermez.
     */
    async createCandyRaceClaim(user, input) {
      const coins = RACE_PRIZES[input.rank];
      return deps.db.tx(async (conn) => {
        const row = await lockPlayer(user.id, conn);
        if (await repo.hasCandyRaceClaim(user.id, input.claim_id, conn)) return { coins: row.coins };
        if (await repo.recentCandyRaceClaims(user.id, RACE_COOLDOWN_HOURS, conn) > 0) {
          throw conflict('candy_race_limit', 'CONFLICT');
        }
        const since = new Date(Date.now() - 72 * 3600 * 1000);
        if (await repo.passedAttemptsSince(user.id, since, conn) < RACE_MIN_PASSED) {
          throw conflict('candy_race_not_reached', 'CONFLICT');
        }
        await repo.insertCandyRaceClaim(user.id, input.claim_id, input.rank, coins, conn);
        return { coins: await move(user.id, coins, 'candy_race', input.claim_id, conn) };
      });
    },

    /** POST /store/items/:id/equip */
    async createStoreItemsEquip(user, input) {
      const item = await itemOr404(input.id);
      await ensurePlayer(user.id);
      if (!(await repo.hasItem(user.id, item.id))) throw conflict('item_not_owned', 'CONFLICT');
      await repo.setEquipped(user.id, item.category, item.id);
      return null;
    },
  };
}

module.exports = { createService };
