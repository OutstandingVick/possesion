import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseConfig } from './config.js';

test('parses --match name, --speed and --from-minute', () => {
  const cfg = parseConfig([
    '--match',
    'liv-mun-2026-11-22',
    '--speed',
    '20',
    '--from-minute',
    '30',
  ]);
  assert.ok(cfg.replayPath.endsWith('data/replays/liv-mun-2026-11-22.json'));
  assert.equal(cfg.speed, 20);
  assert.equal(cfg.fromMinute, 30);
  assert.equal(cfg.wsPort, 8787);
  assert.equal(cfg.initMatch, true);
  assert.equal(cfg.startDelaySec, 0);
});

test('parses --start-delay', () => {
  assert.equal(
    parseConfig(['--match', 'liv-mun-2026-11-22', '--start-delay', '6']).startDelaySec,
    6,
  );
});

test('accepts a pnpm "--" separator and --run', () => {
  const cfg = parseConfig(['--', '--match', 'liv-mun-2026-11-22', '--run', 'demo1', '--no-init']);
  assert.equal(cfg.runId, 'demo1');
  assert.equal(cfg.initMatch, false);
});

test('rejects unknown replays and bad speeds', () => {
  assert.throws(() => parseConfig(['--match', 'nope']), /not found/);
  assert.throws(() => parseConfig(['--match', 'liv-mun-2026-11-22', '--speed', '0']), /speed/);
});
