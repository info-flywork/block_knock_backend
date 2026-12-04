'use strict';

const { defineModule } = require('../../core/route');
const { ListLevelsResponse, GetSplashResponse, CreateLevelsCompleteParams, CreateLevelsCompleteBody, CreateLevelsCompleteResponse, CreateWorldsRewardClaimParams, CreateWorldsRewardClaimBody, CreateWorldsRewardClaimResponse } = require('./schemas');

// Yollar Flutter'ın çağırdığıyla BİREBİR (sözleşme). Handler yalnızca servisi çağırır.
module.exports = defineModule('progress', '', [
  {
    method: 'get',
    path: '/levels',
    summary: 'data DÜZ LİSTE (sendRaw, List). Bütün dünyaların bütün bölümleri tek cevapta (40 bölüm, ~1',
    auth: 'required',
    response: ListLevelsResponse,
    handler: ({ user, params, query, body, deps }) => deps.progress.listLevels(user, { ...params, ...query, ...body }),
  },
  {
    method: 'get',
    path: '/splash',
    summary: 'Splash ekran ucu (E1): açılışın üç okumasını tek cevapta döndürür → { player, worlds, leve',
    auth: 'required',
    response: GetSplashResponse,
    handler: ({ user, params, query, body, deps }) => deps.progress.getSplash(user, { ...params, ...query, ...body }),
  },
  {
    method: 'post',
    path: '/levels/:id/complete',
    summary: 'Tek transaction. (1) Bölüm katalogda yoksa 404 level_not_found. (2) lockPlayer FOR UPDATE.',
    auth: 'required',
    rateLimit: { windowMs: 60000, max: 30 },
    request: { params: CreateLevelsCompleteParams, body: CreateLevelsCompleteBody },
    response: CreateLevelsCompleteResponse,
    handler: ({ user, params, query, body, deps }) => deps.progress.createLevelsComplete(user, { ...params, ...query, ...body }),
  },
  {
    method: 'post',
    path: '/worlds/:id/reward/claim',
    summary: 'Tek transaction, lockPlayer. Dünya yoksa 404 world_not_found. reward_item_id NULL → 409 no',
    auth: 'required',
    rateLimit: { windowMs: 60000, max: 20 },
    request: { params: CreateWorldsRewardClaimParams, body: CreateWorldsRewardClaimBody },
    response: CreateWorldsRewardClaimResponse,
    handler: ({ user, params, query, body, deps }) => deps.progress.createWorldsRewardClaim(user, { ...params, ...query, ...body }),
  },
]);
