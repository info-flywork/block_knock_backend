'use strict';

// ÜRETİLDİ: scripts/register.js (npm run register) — elle düzenleme; modül klasörüne dosya ekle.

/** @type {import('../core/route').Module[]} */
const modules = [
  require('./catalog/routes'),
  require('./coin_shop/routes'),
  require('./player/routes'),
  require('./progress/routes'),
];

/** @param {import('../container').Container} c */
function registerServices(c) {
  c.catalog = require('./catalog/service').createService(c);
  c.coinShop = require('./coin_shop/service').createService(c);
  c.player = require('./player/service').createService(c);
  c.progress = require('./progress/service').createService(c);
}

/** @type {import('../jobs').Job[]} */
const jobs = [
];

/** @type {Record<string, Record<string, { title: string, body: string }>>} */
const templates = Object.assign({}, {});

const products = {
  entitlements: [...(require('./coin_shop/products').entitlements || [])],
  consumables: Object.assign({}, require('./coin_shop/products').consumables || {}),
};

/** @type {((user: any, deps: any) => Promise<void>)[]} */
const purgeHooks = [];

module.exports = { modules, registerServices, jobs, templates, products, purgeHooks };
