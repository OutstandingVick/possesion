import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eventLine, impactLine } from './commentary';

test('event lines', () => {
  assert.deepEqual(
    eventLine({
      seq: 1,
      minute: 8,
      type: 'card',
      team: 'away',
      detail: 'red',
      player: 'Leny Yoro',
    }),
    { emoji: '🟥', text: "8' Yoro sent off" },
  );
  assert.equal(
    eventLine({ seq: 2, minute: 10, type: 'goal', team: 'home', player: 'Dominik Szoboszlai' })
      .text,
    "10' GOAL! Szoboszlai scores for Liverpool",
  );
});

test('impact picks the biggest mover', () => {
  assert.equal(
    impactLine([
      { title: '3+ goals in the match', before: 10, after: 10.5, status: 'open' },
      { title: 'United to score', before: 10, after: 6, status: 'open' },
    ]),
    "your 'United to score' just took a hit",
  );
  assert.equal(
    impactLine([{ title: 'United get a card', before: 10, after: 30, status: 'won' }]),
    "your 'United get a card' is in the bag ✅",
  );
  assert.equal(impactLine([]), undefined);
});
