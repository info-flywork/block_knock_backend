'use strict';

const { defineModule } = require('../../core/route');
const { CreateStoreCoinPacksPurchaseParams, CreateStoreCoinPacksPurchaseBody, CreateStoreCoinPacksPurchaseResponse, RestorePurchasesBody, RestorePurchasesResponse } = require('./schemas');

// Yollar Flutter'ın çağırdığıyla BİREBİR (sözleşme). Handler yalnızca servisi çağırır.
module.exports = defineModule('coin_shop', '', [
  {
    method: 'post',
    path: '/store/coin-packs/:id/purchase',
    summary: 'Paket yoksa / pasifse 404 pack_not_found; body.product_id paketin product_id\'si değilse 42',
    auth: 'required',
    rateLimit: { windowMs: 60000, max: 10 },
    request: { params: CreateStoreCoinPacksPurchaseParams, body: CreateStoreCoinPacksPurchaseBody },
    response: CreateStoreCoinPacksPurchaseResponse,
    handler: ({ user, params, body, req, deps }) =>
      deps.coinShop.createStoreCoinPacksPurchase(user, { ...params, ...body, idempotencyKey: req.headers['idempotency-key'] }),
  },
  {
    method: 'post',
    path: '/purchases/restore',
    summary: 'RevenueCat açıksa deps.billing.syncFromRevenueCat(user.id) → restored_count = granted (dah',
    auth: 'required',
    rateLimit: { windowMs: 60000, max: 5 },
    request: { body: RestorePurchasesBody },
    response: RestorePurchasesResponse,
    handler: ({ user, deps }) => deps.coinShop.restorePurchases(user),
  },
]);
