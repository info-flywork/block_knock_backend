'use strict';

const { z } = require('zod');

// Yanıt şemaları Flutter mock JSON'unun BİREBİR karşılığı (assets/mock/*.json). Katalog uçlarında girdi yok.

// GET /worlds — mock: assets/mock/worlds.json (data düz liste)
const ListWorldsResponse = z.array(z.object({
  id: z.string(),
  number: z.number().int(),
  code: z.string(),
  level_count: z.number().int(),
  required_stars: z.number().int(),
  reward_item_id: z.string().nullable(),
}));

// GET /store/items — mock: assets/mock/store_items.json
const ListStoreItemsResponse = z.object({
  items: z.array(z.object({
    id: z.string(),
    category: z.enum(['cannon', 'ball']),
    code: z.string(),
    rarity: z.enum(['common', 'rare', 'epic', 'legendary']),
    price: z.number().int().nullable(),
    unlock_world_number: z.number().int().nullable(),
    is_world_reward: z.boolean(),
    sort_order: z.number().int(),
  })),
});

// GET /store/coin-packs — mock: assets/mock/coin_packs.json
const ListStoreCoinPacksResponse = z.object({
  items: z.array(z.object({
    id: z.string(),
    product_id: z.string(),
    product_id_android: z.string().nullable(),
    kind: z.enum(['coins', 'bundle', 'offer', 'no_ads']),
    coins: z.number().int(),
    triple_shots: z.number().int().min(0),
    giant_shots: z.number().int().min(0),
    mega_shots: z.number().int().min(0),
    rocket_shots: z.number().int().min(0),
    lives_minutes: z.number().int().min(0),
    no_ads: z.boolean(),
    discount_percent: z.number().int().min(0).max(100),
    price_label: z.string(),
    tag: z.enum(['starter', 'popular', 'best_value']),
    highlighted: z.boolean(),
  })),
});

module.exports = { ListWorldsResponse, ListStoreItemsResponse, ListStoreCoinPacksResponse };
