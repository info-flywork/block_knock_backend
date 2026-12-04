'use strict';

const { z } = require('zod');
const { GetPlayerResponse } = require('../player/schemas');
const { ListWorldsResponse } = require('../catalog/schemas');

// Üretildi: tools/backend_stub.py — yanıt şemaları Flutter mock JSON'unun BİREBİR karşılığı. Sorgu / gövde
// alanları Flutter çağrısından.

// GET /levels — mock: assets/mock/levels.json
const ListLevelsResponse = z.array(z.object({
  id: z.string(),
  world_id: z.string(),
  number: z.number().int(),
  ball_count: z.number().int(),
  star_thresholds: z.array(z.number().int()),
  special_blocks: z.array(z.string()),
  introduced_block: z.string().nullable(),
  platform_width: z.number().int(),
  blocks: z.array(z.object({
    id: z.string(),
    type: z.string(),
    shape: z.string(),
    color: z.string(),
    x: z.number(),
    y: z.number().int(),
    width: z.number().int(),
    height: z.number().int(),
    rotation: z.number().int(),
  })),
  stars: z.number().int(),
  best_percent: z.number().int(),
}));

// GET /splash — mock: yok
const GetSplashResponse = z.object({ player: GetPlayerResponse, worlds: ListWorldsResponse, levels: ListLevelsResponse });

const CreateLevelsCompleteParams = z.object({ id: z.string().min(1).max(64) });

const CreateLevelsCompleteBody = z
  .object({
    attempt_id: z.string().min(1).max(64),
    percent: z.number().int().min(0).max(100),
    balls_left: z.number().int().min(0).max(999),
    combo_count: z.number().int().min(0).max(999),
    tnt_count: z.number().int().min(0).max(999),
    gold_count: z.number().int().min(0).max(999),
    cleared: z.boolean(),
  })
  .strict();

// POST /levels/:id/complete — mock: assets/mock/ok.json
const CreateLevelsCompleteResponse = null;

const CreateWorldsRewardClaimParams = z.object({ id: z.string().min(1).max(64) });

const CreateWorldsRewardClaimBody = z
  .object({
    equip: z.boolean(),
  })
  .strict();

// POST /worlds/:id/reward/claim — mock: assets/mock/ok.json
const CreateWorldsRewardClaimResponse = null;

module.exports = { ListLevelsResponse, GetSplashResponse, CreateLevelsCompleteParams, CreateLevelsCompleteBody, CreateLevelsCompleteResponse, CreateWorldsRewardClaimParams, CreateWorldsRewardClaimBody, CreateWorldsRewardClaimResponse };
