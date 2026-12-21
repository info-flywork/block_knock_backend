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
  mega_shots: z.number().int().min(0),
  rocket_shots: z.number().int().min(0),
  nickname: z.string().nullable(),
  avatar: z.string().nullable(),
  no_ads: z.boolean(),
});

// POST /player/nickname — harf, rakam, boşluk, _ . - (2–16 karakter)
const UpdateNicknameBody = z
  .object({
    nickname: z.string().trim().min(2).max(16).regex(/^[\p{L}\p{N} _.-]+$/u),
  })
  .strict();
const UpdateNicknameResponse = z.object({ nickname: z.string() });

// POST /player/avatar — hazır hayvan avatarlarından biri
const AVATARS = ['cat', 'bunny', 'puppy', 'panda', 'fox', 'bear', 'chick'];
const UpdateAvatarBody = z.object({ avatar: z.enum(AVATARS) }).strict();
const UpdateAvatarResponse = z.object({ avatar: z.string() });

// GET /leaderboard
const LeaderboardEntry = z.object({
  rank: z.number().int().min(1),
  nickname: z.string(),
  avatar: z.string().nullable(),
  level: z.number().int().min(0),
  stars: z.number().int().min(0),
  is_me: z.boolean(),
});
const GetLeaderboardResponse = z.object({
  entries: z.array(LeaderboardEntry),
  me: z.object({
    rank: z.number().int().min(1).nullable(),
    nickname: z.string().nullable(),
    avatar: z.string().nullable(),
    level: z.number().int().min(0),
    stars: z.number().int().min(0),
  }),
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
const CreatePowerupBuyParams = z.object({ kind: z.enum(['triple', 'giant', 'mega', 'rocket']) }).strict();
const CreateLevelContinueParams = z.object({ id: z.string().min(1).max(64) });
// POST /player/summit/claim — Şeker Zirvesi ödülü; claim_id = yarış turu,
// amount = zirvedekiler arasında bölüşülen pay (yoksa eski istemci: 5000)
const SummitClaimBody = z.object({
  claim_id: z.string().min(8).max(64),
  amount: z.number().int().min(1).max(1000000).optional(),
}).strict();
const SummitClaimResponse = z.object({ coins: z.number().int().min(0) });

const DailyChestClaimBody = z.object({
  claim_id: z.string().min(8).max(64),
  coins: z.number().int().min(0).max(1000000).optional(),
  giant: z.number().int().min(0).max(100).optional(),
  rocket: z.number().int().min(0).max(100).optional(),
}).strict();
const DailyChestClaimResponse = z.object({ coins: z.number().int().min(0) });

// POST /player/ad-reward/claim — ödüllü reklam altını (miktar sunucuda)
const AdRewardClaimBody = z.object({ claim_id: z.string().min(8).max(64) }).strict();
const AdRewardClaimResponse = z.object({ coins: z.number().int().min(0) });

// POST /player/lucky-box/claim — Şanslı Kutu: tek ödül (altın / bomba / roket)
const LuckyBoxClaimBody = DailyChestClaimBody;
const LuckyBoxClaimResponse = DailyChestClaimResponse;

// POST /player/candy-race/claim — Şeker Koşusu ödülü; claim_id = yarış turu,
// rank = bitiş sırası (yalnız ilk 3 ödül alır)
const CandyRaceClaimBody = z.object({
  claim_id: z.string().min(8).max(64),
  rank: z.number().int().min(1).max(3),
}).strict();
const CandyRaceClaimResponse = z.object({ coins: z.number().int().min(0) });

module.exports = { AdRewardClaimBody, AdRewardClaimResponse, LuckyBoxClaimBody, LuckyBoxClaimResponse, CandyRaceClaimBody, CandyRaceClaimResponse, DailyChestClaimBody, DailyChestClaimResponse, SummitClaimBody, SummitClaimResponse, UpdateNicknameBody, UpdateNicknameResponse, UpdateAvatarBody, UpdateAvatarResponse, GetLeaderboardResponse, PowerupUseBody, CreatePowerupBuyParams, SpendBody, SpendResponse, CreateLevelContinueParams, GetPlayerResponse, CreatePlayerTutorialCompleteBody, CreatePlayerTutorialCompleteResponse, CreatePlayerSeenBlocksBody, CreatePlayerSeenBlocksResponse, CreateStoreItemsPurchaseParams, CreateStoreItemsPurchaseBody, CreateStoreItemsPurchaseResponse, CreateStoreItemsEquipParams, CreateStoreItemsEquipBody, CreateStoreItemsEquipResponse };
