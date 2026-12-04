'use strict';

const { defineModule } = require('../../core/route');
const { ListWorldsResponse, ListStoreItemsResponse, ListStoreCoinPacksResponse } = require('./schemas');

/** Herkese açık, nadiren değişen katalog: 5 dk tarayıcı / CDN önbelleği */
const PUBLIC_STATIC = 'public, max-age=300';

// Yollar Flutter'ın çağırdığıyla BİREBİR (sözleşme). Handler yalnızca servisi çağırır.
module.exports = defineModule('catalog', '', [
  {
    method: 'get',
    path: '/worlds',
    summary: 'Dünyalar (düz liste; level_count dahil, number ASC)',
    auth: 'none',
    response: ListWorldsResponse,
    handler: ({ res, deps }) => {
      res.setHeader('Cache-Control', PUBLIC_STATIC);
      return deps.catalog.worlds();
    },
  },
  {
    method: 'get',
    path: '/store/items',
    summary: 'Mağaza öğeleri (top / gülle görünümleri)',
    auth: 'none',
    response: ListStoreItemsResponse,
    handler: async ({ res, deps }) => {
      res.setHeader('Cache-Control', PUBLIC_STATIC);
      return { items: await deps.catalog.items() };
    },
  },
  {
    method: 'get',
    path: '/store/coin-packs',
    summary: 'Coin paketleri (fiyat etiketi kullanıcının diline göre)',
    auth: 'required',
    response: ListStoreCoinPacksResponse,
    handler: async ({ user, req, deps }) => ({
      items: await deps.catalog.coinPacks(req.headers['accept-language'], user?.locale),
    }),
  },
]);
