'use strict';

const { createCatalogRepository } = require('./repository');

const TTL_S = 300;
const TAGS = ['catalog'];

/** JSON sütunu sürücüden nesne ya da metin gelebilir */
const asJson = (v) => (typeof v === 'string' ? JSON.parse(v) : v);

/**
 * Oyunun sabit içeriği: dünyalar, bölümler, mağaza öğeleri, coin paketleri. Tohum migration'da; değişiklik ucu yok
 * (süreç yeniden başlayınca tazelenir). Diğer modüller okumaları `deps.catalog` üzerinden (önbellekli) alır.
 * @param {import('../../container').Container} deps
 */
function createService(deps) {
  const repo = createCatalogRepository(deps.db);

  /** @param {string} key @param {() => Promise<any>} load */
  const cached = (key, load) => deps.cache.wrap(key, TTL_S, load, TAGS);

  /** Accept-Language'ın ilk etiketi → yoksa kullanıcı dili → 'en'; geçersiz etiket sıradakine düşer */
  function pickLocale(header, userLocale) {
    const first = String(header ?? '').split(',')[0].split(';')[0].trim();
    for (const cand of [first, userLocale]) {
      if (!cand || cand === '*') continue;
      try {
        const ok = Intl.NumberFormat.supportedLocalesOf([cand])[0];
        if (ok) return ok;
      } catch {
        // geçersiz etiket: sıradakini dene
      }
    }
    return 'en';
  }

  const api = {
    /** GET /worlds — düz liste, level_count dahil */
    worlds() {
      return cached('catalog:worlds', async () => (await repo.worlds()).map((w) => ({
        id: w.id,
        number: w.number,
        code: w.code,
        level_count: Number(w.level_count),
        required_stars: w.required_stars,
        reward_item_id: w.reward_item_id ?? null,
      })));
    },

    /** Bölüm kataloğu: dünya / bölüm sırasıyla; index (0'dan) ve blok sayıları eklenir (başka modüller kullanır) */
    levels() {
      return cached('catalog:levels', async () => (await repo.levels()).map((l, index) => {
        const blocks = asJson(l.blocks);
        return {
          ...l,
          index,
          star_thresholds: asJson(l.star_thresholds),
          special_blocks: asJson(l.special_blocks),
          blocks,
          gold_blocks: blocks.filter((b) => b.type === 'gold').length,
          tnt_blocks: blocks.filter((b) => b.type === 'tnt').length,
          counted_blocks: blocks.filter((b) => b.type !== 'steel').length,
        };
      }));
    },

    /** GET /store/items */
    items() {
      return cached('catalog:items', async () => (await repo.items()).map((i) => ({
        id: i.id,
        category: i.category,
        code: i.code,
        rarity: i.rarity,
        price: i.price ?? null,
        unlock_world_number: i.unlock_world_number ?? null,
        is_world_reward: Boolean(i.is_world_reward),
        sort_order: i.sort_order,
      })));
    },

    /** Paket satırları önbellekli; fiyat etiketi coinPacks'te her istekte biçimlenir */
    packs() {
      return cached('catalog:coin_packs', () => repo.coinPacks());
    },

    /** GET /store/coin-packs — etiket kullanıcı diline göre (BE-4) */
    async coinPacks(acceptLanguage, userLocale) {
      const fmt = new Intl.NumberFormat(pickLocale(acceptLanguage, userLocale), { style: 'currency', currency: 'USD' });
      return (await api.packs()).map((p) => ({
        id: p.id,
        product_id: p.product_id,
        product_id_android: p.product_id_android ?? null,
        kind: p.kind ?? 'coins',
        coins: p.coins,
        triple_shots: p.triple_shots ?? 0,
        giant_shots: p.giant_shots ?? 0,
        mega_shots: p.mega_shots ?? 0,
        rocket_shots: p.rocket_shots ?? 0,
        lives_minutes: p.lives_minutes ?? 0,
        no_ads: Boolean(p.no_ads),
        discount_percent: p.discount_percent ?? 0,
        price_label: fmt.format(p.price_usd_cents / 100),
        tag: p.tag,
        highlighted: Boolean(p.highlighted),
      }));
    },

    async levelById(id) { return (await api.levels()).find((l) => l.id === id) ?? null; },
    async worldById(id) { return (await api.worlds()).find((w) => w.id === id) ?? null; },
    async itemById(id) { return (await api.items()).find((i) => i.id === id) ?? null; },
    async packById(id) { return (await api.packs()).find((p) => p.id === id) ?? null; },
    async packByProductId(productId) { return (await api.packs()).find((p) => p.product_id === productId || p.product_id_android === productId) ?? null; },

    /** Varsayılan sahip olunan öğeler: fiyatsız, dünya kilidi olmayan, ödül olmayan */
    async defaultOwnedItemIds() {
      return (await api.items())
        .filter((i) => i.price === null && i.unlock_world_number === null && !i.is_world_reward)
        .map((i) => i.id);
    },
    async firstWorld() { return (await api.worlds())[0] ?? null; },
    async firstLevel() { return (await api.levels())[0] ?? null; },
  };
  return api;
}

module.exports = { createService };
