import { test } from 'node:test';
import assert from 'node:assert/strict';
import { num, price, check, segments, stats, trip } from '../src/lib/fuel.js';

const e = (id, date, km, liters, total, full = true) => ({ id, date, km, liters, total, full });
const log = [e(1, '2026-10-01', 1000, 60, 108), e(2, '2026-10-11', 1500, 20, 36, false), e(3, '2026-10-21', 2000, 30, 60), e(4, '2026-11-10', 3000, 100, 180)];
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test('number input', () => {
  assert.equal(num('1,789'), 1.789);
  assert.equal(num('82.5'), 82.5);
  assert.equal(num('1.234,50 €'), 1234.5);
  assert.equal(num('48.213', true), 48213);
  assert.equal(num('48213', true), 48213);
  assert.ok(Number.isNaN(num('abc')));
  assert.ok(Number.isNaN(num('')));
});

test('price is recognised as per litre or total', () => {
  assert.deepEqual([price(1.8, 50).mode, price(1.8, 50).total], ['ppl', 90]);
  assert.deepEqual([price(90, 50).mode, price(90, 50).ppl], ['total', 1.8]);
  assert.equal(price(3, 2, 'total').total, 3);
});

test('full-to-full consumption includes partial fills', () => {
  const s = segments(log);
  assert.equal(s.length, 2);
  near(s[0].per100, 5);
  near(s[1].per100, 10);
});

test('averages', () => {
  const s = stats(log);
  near(s.per100, 7.5);
  near(s.costPerKm, 276 / 2000);
  near(s.ppl, 384 / 210);
  near(s.perFill, 96);
});

test('too little data', () => {
  assert.equal(stats([]).count, 0);
  assert.equal(stats([log[0]]).per100, null);
  assert.ok(trip([log[0]], '2026-10-01', '2026-10-02').error);
});

test('trip cost interpolates the odometer', () => {
  const t = trip(log, '2026-10-01', '2026-10-21');
  assert.equal(t.km, 1000);
  near(t.cost, 138);
  near(t.paid, 204);
  assert.equal(t.fills, 3);
  assert.equal(t.partial, false);
  assert.equal(trip(log, '2026-10-06', '2026-10-16').km, 500);
});

test('trip cost uses the live odometer after the last fill', () => {
  assert.equal(trip(log, '2026-11-10', '2026-11-20', { date: '2026-11-20', km: 3400 }).km, 400);
});

test('odometer must fit the date', () => {
  assert.ok(check(log, e(9, '2026-10-05', 2500, 1, 1)));
  assert.ok(check(log, e(9, '2026-10-05', 1000, 1, 1)));
  assert.equal(check(log, e(9, '2026-10-05', 1200, 1, 1)), '');
});

test('the per-litre limit depends on the currency', () => {
  assert.equal(price(18.5, 50, 'auto', 'SEK').mode, 'ppl');
  assert.equal(price(620, 50, 'auto', 'HUF').mode, 'ppl');
  assert.equal(price(31000, 50, 'auto', 'HUF').mode, 'total');
  assert.equal(price(18.5, 50, 'auto', 'CHF').mode, 'total');
});

test('a live odometer far beyond the log is ignored', () => {
  const two = [e(1, '2026-12-17', 3800, 32, 63.1), e(2, '2026-12-27', 4000, 30, 54.94)];
  const t = trip(two, '2026-11-27', '2026-12-27', { date: '2026-12-27', km: 48213 });
  assert.equal(t.km, 200);
  near(t.cost, 54.94);
  assert.equal(t.ignoredOdometer, 48213);
});
