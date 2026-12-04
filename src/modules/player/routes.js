'use strict';

const { defineModule } = require('../../core/route');
const { GetPlayerResponse, CreatePlayerTutorialCompleteBody, CreatePlayerTutorialCompleteResponse, CreatePlayerSeenBlocksBody, CreatePlayerSeenBlocksResponse, CreateStoreItemsPurchaseParams, CreateStoreItemsPurchaseBody, CreateStoreItemsPurchaseResponse, CreateStoreItemsEquipParams, CreateStoreItemsEquipBody, CreateStoreItemsEquipResponse } = require('./schemas');

// Yollar Flutter'ın çağırdığıyla BİREBİR (sözleşme). Handler yalnızca servisi çağırır.
module.exports = defineModule('player', '', [
  {
    method: 'get',
    path: '/player',
    summary: 'Oyuncu kaydı (yoksa oluşturur)',
    auth: 'required',
    response: GetPlayerResponse,
    handler: ({ user, params, query, body, deps }) => deps.player.ensureAndGet(user),
  },
  {
    method: 'post',
    path: '/player/tutorial/complete',
    summary: 'ensurePlayer; tutorial_completed = 1 (zaten 1 ise değişiklik yok). Gövde boş nesne / yok k',
    auth: 'required',
    rateLimit: { windowMs: 60000, max: 20 },
    request: { body: CreatePlayerTutorialCompleteBody },
    response: CreatePlayerTutorialCompleteResponse,
    handler: ({ user, params, query, body, deps }) => deps.player.createPlayerTutorialComplete(user, { ...params, ...query, ...body }),
  },
  {
    method: 'post',
    path: '/player/seen-blocks',
    summary: 'ensurePlayer; INSERT IGNORE player_seen_blocks (user_id, block_type) — aynı tür tekrar gel',
    auth: 'required',
    rateLimit: { windowMs: 60000, max: 30 },
    request: { body: CreatePlayerSeenBlocksBody },
    response: CreatePlayerSeenBlocksResponse,
    handler: ({ user, params, query, body, deps }) => deps.player.createPlayerSeenBlocks(user, { ...params, ...query, ...body }),
  },
  {
    method: 'post',
    path: '/store/items/:id/purchase',
    summary: 'Tek transaction: lockPlayer (SELECT … FOR UPDATE, yoksa ensurePlayer). Öğe katalogda yoksa',
    auth: 'required',
    rateLimit: { windowMs: 60000, max: 30 },
    request: { params: CreateStoreItemsPurchaseParams, body: CreateStoreItemsPurchaseBody },
    response: CreateStoreItemsPurchaseResponse,
    handler: ({ user, params, query, body, deps }) => deps.player.createStoreItemsPurchase(user, { ...params, ...query, ...body }),
  },
  {
    method: 'post',
    path: '/store/items/:id/equip',
    summary: 'Öğe yoksa 404 item_not_found. Sahip olunmuyorsa (player_items\'ta yok) 409 item_not_owned. ',
    auth: 'required',
    rateLimit: { windowMs: 60000, max: 60 },
    request: { params: CreateStoreItemsEquipParams, body: CreateStoreItemsEquipBody },
    response: CreateStoreItemsEquipResponse,
    handler: ({ user, params, query, body, deps }) => deps.player.createStoreItemsEquip(user, { ...params, ...query, ...body }),
  },
]);
