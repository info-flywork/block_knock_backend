'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { clipAttempt, calculateResult } = require('../src/modules/progress/game_rules');

const level = { ball_count: 10, gold_blocks: 1, tnt_blocks: 2, star_thresholds: [50, 80, 100] };
const rep = (o = {}) => ({ percent: 100, balls_left: 3, combo_count: 2, tnt_count: 1, gold_count: 0, cleared: true, ...o });

test('calculateResult: temizlendi → 3 yıldız; 2 kombo, 1 TNT, 3 top → 8', () => {
  const r = calculateResult(level, clipAttempt(level, rep()));
  assert.equal(r.stars, 3);
  assert.equal(r.total, 2 + 1 + 5); // kombo 2, TNT 1, temizlik 5; kalan top ödülü yok
  assert.equal(r.passed, true);
});

test('calculateResult: geçilmediyse yıldız / top ödülü yok, kombo ve TNT var', () => {
  const r = calculateResult(level, clipAttempt(level, rep({ percent: 40, cleared: false })));
  assert.equal(r.passed, false);
  assert.equal(r.total, 2 + 1);
});

test('calculateResult: yüzde yüksek olsa da temizlenmediyse geçilmez', () => {
  const r = calculateResult(level, clipAttempt(level, rep({ percent: 95, cleared: false })));
  assert.equal(r.passed, false);
  assert.equal(r.stars, 0);
  assert.equal(r.total, 2 + 1);
});

test('clipAttempt: makul değerler değişmez', () => {
  const c = clipAttempt(level, rep());
  assert.equal(c.clipped, false);
  assert.equal(c.cleared, true);
});

test('clipAttempt: aşırı değerler kırpılır', () => {
  const c = clipAttempt(level, rep({ percent: 100, balls_left: 999, combo_count: 999, tnt_count: 999, gold_count: 999 }));
  assert.equal(c.gold_count, 1);
  assert.equal(c.tnt_count, 2);
  assert.equal(c.balls_left, 10 + 2 - 1); // altın +2 top, en az bir atış
  assert.equal(c.combo_count, 1); // shots = 12 - 11
  assert.equal(c.clipped, true);
});

test('clipAttempt: altın yoksa top sayısı ball_count - 1 ile sınırlı', () => {
  assert.equal(clipAttempt(level, rep({ balls_left: 50, gold_count: 0 })).balls_left, 9);
});

test('clipAttempt: cleared yalnızca percent ≥ 99 ise kalır; percent değişmez', () => {
  const a = clipAttempt(level, rep({ percent: 98, cleared: true }));
  assert.equal(a.cleared, false);
  assert.equal(a.percent, 98);
  assert.equal(a.clipped, true);
  assert.equal(clipAttempt(level, rep({ percent: 99, cleared: true })).cleared, true);
});

test('clipAttempt: percent 0..100 aralığına çekilir', () => {
  assert.equal(clipAttempt(level, rep({ percent: 150 })).percent, 100);
});

test('calculateResult: kombo en fazla 3, TNT en fazla 2 coin → toplam en fazla 10', () => {
  const big = { ...level, tnt_blocks: 9 };
  const r = calculateResult(big, clipAttempt(big, rep({ combo_count: 9, tnt_count: 9, balls_left: 2 })));
  assert.equal(r.total, 3 + 2 + 5);
});
