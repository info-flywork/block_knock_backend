'use strict';

const { z } = require('zod');

// Yanıt şemaları Flutter mock JSON'unun BİREBİR karşılığı. Gövdesiz uçlar data: null döner.

// GET /player — mock: assets/mock/player.json
const GetPlayerResponse = z.object({
  id: z.string(),
  coins: z.number().int(),
  current_world_id: z.string(),
  current_level_id: z.string(),
  total_stars: z.number().int(),
  equipped_cannon_id: z.string(),
  equipped_ball_id: z.string(),
  owned_item_ids: z.array(z.string()),
  unlocked_world_ids: z.array(z.string()),
  claimed_reward_world_ids: z.array(z.string()),
  seen_block_types: z.array(z.string()),
  tutorial_completed: z.boolean(),
  triple_shots: z.number().int().min(0),
  giant_shots: z.number().int().min(0),
});

const CreatePlayerTutorialCompleteBody = z.object({}).strict();

// POST /player/tutorial/complete — mock: assets/mock/ok.json
const CreatePlayerTutorialCompleteResponse = null;

const CreatePlayerSeenBlocksBody = z
  .object({
    block_type: z.enum(['normal', 'gold', 'tnt', 'steel', 'jar']),
  })
  .strict();

// POST /player/seen-blocks — mock: assets/mock/ok.json
const CreatePlayerSeenBlocksResponse = null;

const CreateStoreItemsPurchaseParams = z.object({ id: z.string().min(1).max(64) });

const CreateStoreItemsPurchaseBody = z.object({}).strict();

// POST /store/items/:id/purchase — mock: assets/mock/ok.json
const CreateStoreItemsPurchaseResponse = null;

const CreateStoreItemsEquipParams = z.object({ id: z.string().min(1).max(64) });

const CreateStoreItemsEquipBody = z.object({}).strict();

// POST /store/items/:id/equip — mock: assets/mock/ok.json
const CreateStoreItemsEquipResponse = null;

const SpendBody = z.object({ spend_id: z.string().min(8).max(64) }).strict();
const SpendResponse = z.object({ coins: z.number().int().min(0) });
const PowerupUseBody = z.object({ use_id: z.string().min(8).max(64) }).strict();
const CreatePowerupBuyParams = z.object({ kind: z.enum(['triple', 'giant']) }).strict();
const CreateLevelContinueParams = z.object({ id: z.string().min(1).max(64) });

module.exports = { PowerupUseBody, CreatePowerupBuyParams, SpendBody, SpendResponse, CreateLevelContinueParams, GetPlayerResponse, CreatePlayerTutorialCompleteBody, CreatePlayerTutorialCompleteResponse, CreatePlayerSeenBlocksBody, CreatePlayerSeenBlocksResponse, CreateStoreItemsPurchaseParams, CreateStoreItemsPurchaseBody, CreateStoreItemsPurchaseResponse, CreateStoreItemsEquipParams, CreateStoreItemsEquipBody, CreateStoreItemsEquipResponse };
