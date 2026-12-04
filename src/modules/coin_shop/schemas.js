'use strict';

const { z } = require('zod');

// Üretildi: tools/backend_stub.py — yanıt şemaları Flutter mock JSON'unun BİREBİR karşılığı. Sorgu / gövde
// alanları Flutter çağrısından; TODO(f2f) olan tip ve sınırları tamamla.

const CreateStoreCoinPacksPurchaseParams = z.object({ id: z.string().min(1).max(64) });

const CreateStoreCoinPacksPurchaseBody = z
  .object({
    product_id: z.string().min(1).max(100),
  })
  .strict();

// POST /store/coin-packs/:id/purchase — mock: assets/mock/coin_pack_purchase.json
const CreateStoreCoinPacksPurchaseResponse = z.object({
  id: z.string(),
  pack_id: z.string(),
  coins_added: z.number().int(),
  balance: z.number().int(),
});

const RestorePurchasesBody = z.object({}).strict();

// POST /purchases/restore — mock: assets/mock/purchases_restore.json
const RestorePurchasesResponse = z.object({
  id: z.string(),
  restored_count: z.number().int(),
  balance: z.number().int(),
});

module.exports = { CreateStoreCoinPacksPurchaseParams, CreateStoreCoinPacksPurchaseBody, CreateStoreCoinPacksPurchaseResponse, RestorePurchasesBody, RestorePurchasesResponse };
