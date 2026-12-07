'use strict';

const { createProgressRepository } = require('./repository');
const { conflict, notFound } = require('../../core/errors');
const { clipAttempt, calculateResult } = require('./game_rules');

/**
 * Bölüm ilerlemesi (kullanıcı başına yıldız / en iyi yüzde), deneme sonuçlarının hile korumalı işlenmesi (kırpma + ham değer saklama + sunucuda ödül hesabı), dünya açma ve dünya hediyesi. register.js `deps.progress` olarak kaydeder.
 * @param {import('../../container').Container} deps
 */
function createService(deps) {
  const repo = createProgressRepository(deps.db);

  /** Katalog bölümleri (blok yerleşimi yok — istemci üretir) + kullanıcının yıldız / rekoru; `rows` verilmezse tek sorguyla okunur */
  async function listLevels(user, progress) {
    const [levels, rows] = await Promise.all([deps.catalog.levels(), progress ?? repo.listProgress(user.id)]);
    const byLevel = new Map(rows.map((r) => [r.level_id, r]));
    return levels.map((l) => {
      const p = byLevel.get(l.id);
      return {
        id: l.id, world_id: l.world_id, number: l.number, ball_count: l.ball_count, star_thresholds: l.star_thresholds,
        special_blocks: l.special_blocks, introduced_block: l.introduced_block ?? null, platform_width: l.platform_width,
        stars: p?.stars ?? 0, best_percent: p?.best_percent ?? 0,
      };
    });
  }

  /** GET /player ile aynı şekil; 4 ayrı okuma yerine tek birleşik sorgu (splash sorgu bütçesi) */
  async function splashPlayer(user) {
    let row = await repo.findPlayer(user.id);
    if (!row) { // ilk açılış: player servisi kaydı oluşturur
      await deps.player.ensureAndGet(user);
      row = await repo.findPlayer(user.id);
    }
    const rows = await repo.splashRows(user.id);
    const of = (k) => rows.filter((r) => r.k === k);
    const byA = (x, y) => (x.a < y.a ? -1 : x.a > y.a ? 1 : 0);
    const worlds = of('world').sort((x, y) => (x.o < y.o ? -1 : x.o > y.o ? 1 : 0));
    return {
      player: {
        id: 'me',
        coins: row.coins,
        current_world_id: row.current_world_id,
        current_level_id: row.current_level_id,
        total_stars: row.total_stars,
        equipped_cannon_id: row.equipped_cannon_id,
        equipped_ball_id: row.equipped_ball_id,
        owned_item_ids: of('item').sort((x, y) => (x.o < y.o ? -1 : x.o > y.o ? 1 : byA(x, y))).map((r) => r.a),
        unlocked_world_ids: worlds.map((r) => r.a),
        claimed_reward_world_ids: worlds.filter((r) => Number(r.b) === 1).map((r) => r.a),
        seen_block_types: of('seen').sort(byA).map((r) => r.a),
        tutorial_completed: Boolean(row.tutorial_completed),
      },
      progress: of('level').map((r) => ({ level_id: r.a, stars: Number(r.b), best_percent: Number(r.c) })),
    };
  }

  return {
    /** GET /levels */
    listLevels: (user) => listLevels(user),

    /** GET /splash — player + worlds + levels tek cevap */
    async getSplash(user) {
      const [{ player, progress }, worlds] = await Promise.all([splashPlayer(user), deps.catalog.worlds()]);
      return { player, worlds, levels: await listLevels(user, progress) };
    },

    /** POST /levels/:id/complete — kırp, ödül hesapla, ilerlet (tek transaction); yanıt null */
    async createLevelsComplete(user, input) {
      const levels = await deps.catalog.levels();
      const level = levels.find((l) => l.id === input.id);
      if (!level) throw notFound('level_not_found', 'NOT_FOUND');
      const worlds = await deps.catalog.worlds();
      const rep = {
        percent: input.percent, balls_left: input.balls_left, combo_count: input.combo_count,
        tnt_count: input.tnt_count, gold_count: input.gold_count, cleared: input.cleared,
      };
      await deps.db.tx(async (conn) => {
        const player = await deps.player.lockPlayer(user.id, conn);
        if (await repo.hasAttempt(user.id, input.attempt_id, conn)) return; // çevrimdışı kuyruk tekrarı: çift ödül yok
        const currentIndex = levels.findIndex((l) => l.id === player.current_level_id);
        if (level.index > currentIndex) throw conflict('level_locked', 'CONFLICT');

        const clip = clipAttempt(level, rep);
        const res = calculateResult(level, clip);
        await repo.insertAttempt({
          userId: user.id, attemptId: input.attempt_id, levelId: level.id, rep, clip,
          stars: res.stars, passed: res.passed, coins: res.total,
        }, conn);
        const old = await repo.findProgress(user.id, level.id, conn);
        await repo.upsertProgress(user.id, level.id, res.stars, clip.percent, res.passed, conn);
        const gained = Math.max(0, res.stars - (old?.stars ?? 0));
        const totalStars = player.total_stars + gained;
        await deps.player.credit(user.id, res.total, 'level_reward', input.attempt_id, conn);

        // ilerleme (uygulamanın applyResult'ıyla birebir)
        let current = null;
        const next = levels[level.index + 1] ?? null;
        const worldCompleted = res.passed && (!next || next.world_id !== level.world_id);
        let unlocked = null;
        if (worldCompleted && next) {
          const nextWorld = worlds.find((w) => w.id === next.world_id);
          if (nextWorld && totalStars >= nextWorld.required_stars) unlocked = nextWorld.id;
        }
        if (res.passed && level.index >= currentIndex && next
          && (next.world_id === level.world_id || unlocked === next.world_id)) {
          current = { levelId: next.id, worldId: next.world_id };
        }
        if (unlocked) await deps.player.unlockWorld(user.id, unlocked, conn);
        await repo.updatePlayerProgress(user.id, gained, current, conn);
      });
      return null;
    },

    /** POST /worlds/:id/reward/claim — dünya bitince bir kez; tekrarda yalnızca kuşanma */
    async createWorldsRewardClaim(user, input) {
      const world = await deps.catalog.worldById(input.id);
      if (!world) throw notFound('world_not_found', 'NOT_FOUND');
      if (!world.reward_item_id) throw conflict('no_reward', 'CONFLICT');
      const item = await deps.catalog.itemById(world.reward_item_id);
      const worldLevels = (await deps.catalog.levels()).filter((l) => l.world_id === world.id);
      const last = worldLevels.reduce((m, l) => (!m || l.number > m.number ? l : m), null);
      await deps.db.tx(async (conn) => {
        await deps.player.lockPlayer(user.id, conn);
        const prog = last ? await repo.findProgress(user.id, last.id, conn) : null;
        if (!prog || prog.stars < 1) throw conflict('world_not_completed', 'CONFLICT');
        const row = await repo.findPlayerWorldForUpdate(user.id, world.id, conn);
        if (!row?.reward_claimed_at) {
          await deps.player.grantItem(user.id, world.reward_item_id, 'world_reward', conn);
          await repo.markRewardClaimed(user.id, world.id, conn);
        }
        if (input.equip && item) await deps.player.equip(user.id, item, conn);
      });
      return null;
    },
  };
}

module.exports = { createService };
