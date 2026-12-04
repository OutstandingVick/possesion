import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Lmsr } from './lmsr.js';

const close = (a: number, b: number, eps = 1e-9) =>
  assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test('prices sum to 1', () => {
  const m = new Lmsr(200);
  for (const [y, n] of [
    [0, 0],
    [150, -20],
    [-300, 40],
    [1000, 999],
  ] as const) {
    m.qYes = y;
    m.qNo = n;
    close(m.price('yes') + m.price('no'), 1);
  }
});

test('buy cost is positive and monotonic in shares', () => {
  const m = new Lmsr(200);
  m.anchor(0.4);
  let prev = 0;
  for (const s of [1, 5, 20, 100, 500]) {
    const c = m.buyCost('yes', s);
    assert.ok(c > prev, `cost(${s}) should exceed previous`);
    prev = c;
  }
});

test('cost of a small buy is about price * shares', () => {
  const m = new Lmsr(200);
  m.anchor(0.3);
  close(m.buyCost('yes', 0.001) / 0.001, 0.3, 1e-4);
  close(m.buyCost('no', 0.001) / 0.001, 0.7, 1e-4);
});

test('buying a side raises its price', () => {
  const m = new Lmsr(200);
  m.anchor(0.5);
  m.apply('yes', 50);
  assert.ok(m.price('yes') > 0.5);
});

test('rebalance hits the target price, clamped to [0.01, 0.99]', () => {
  const m = new Lmsr(200);
  m.apply('yes', 123);
  for (const p of [0.05, 0.37, 0.5, 0.91]) {
    m.anchor(p);
    close(m.price('yes'), p);
  }
  m.anchor(1);
  close(m.price('yes'), 0.99);
  m.anchor(0);
  close(m.price('yes'), 0.01);
});

test('buy then sell the same shares round-trips the cost', () => {
  const m = new Lmsr(200);
  m.anchor(0.6);
  const cost = m.buyCost('no', 40);
  m.apply('no', 40);
  close(m.sellProceeds('no', 40), cost, 1e-9);
});

test('sharesForBudget spends at most the budget', () => {
  const m = new Lmsr(200);
  m.anchor(0.25);
  const s = m.sharesForBudget('yes', 20, 1.02);
  assert.ok(m.buyCost('yes', s) * 1.02 <= 20 + 1e-9);
  assert.ok(m.buyCost('yes', s + 0.01) * 1.02 > 20);
});
