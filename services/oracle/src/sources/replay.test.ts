import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { ROOT } from '../config.js';
import { ReplaySource } from './replay.js';
import { delayForMinute } from './timeline.js';
import type { SourceItem } from './types.js';

const LIV_MUN = resolve(ROOT, 'data/replays/liv-mun-2026-11-22.json');

test('delayForMinute scales by speed and fast-forwards before fromMinute', () => {
  assert.equal(delayForMinute(90, 0, 10), 9 * 60_000);
  assert.equal(delayForMinute(10, 0, 20), 30_000);
  assert.equal(delayForMinute(5, 30, 10), 0);
  assert.equal(delayForMinute(40, 30, 10), 60_000);
  assert.throws(() => delayForMinute(1, 0, 0));
});

test('schedule is kickoff, every event in seq order, then full time', () => {
  const src = ReplaySource.fromFile(LIV_MUN, { speed: 1, fromMinute: 0 });
  const kinds = src.schedule.map((i) => (i.kind === 'status' ? i.status : `#${i.event.seq}`));
  assert.deepEqual(kinds, ['live', '#1', '#2', '#3', '#4', '#5', '#6', 'fullTime']);
});

test('items() plays the whole timeline in order at high speed', async () => {
  const src = ReplaySource.fromFile(LIV_MUN, { speed: 90 * 60 * 20, fromMinute: 0 }); // ~50 ms
  const seen: SourceItem[] = [];
  const started = Date.now();
  for await (const item of src.items()) seen.push(item);
  assert.equal(seen.length, 8);
  assert.ok(Date.now() - started < 2_000);
});

test('--from-minute emits earlier items immediately', async () => {
  const src = ReplaySource.fromFile(LIV_MUN, { speed: 1, fromMinute: 90 });
  const started = Date.now();
  const seen: SourceItem[] = [];
  for await (const item of src.items()) seen.push(item);
  assert.equal(seen.length, 8);
  assert.ok(Date.now() - started < 500);
});

test('items() stops when aborted', async () => {
  const src = ReplaySource.fromFile(LIV_MUN, { speed: 1, fromMinute: 0 });
  const abort = new AbortController();
  const seen: SourceItem[] = [];
  await assert.rejects(async () => {
    for await (const item of src.items(abort.signal)) {
      seen.push(item);
      abort.abort();
    }
  });
  assert.equal(seen.length, 1);
});
