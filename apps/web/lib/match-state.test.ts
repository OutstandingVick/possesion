import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canBuild, pitchState } from './match-state';

const at = (phase: Parameters<typeof pitchState>[0]['phase'], minute = 0, offline = false) =>
  pitchState({ offline, phase, minute, cutoff: 30 });

test('offline wins over any phase', () => {
  assert.equal(at('live', 10, true), 'offline');
});

test('maps director phases to one pitch state', () => {
  assert.equal(at('idle'), 'idle');
  assert.equal(at('error'), 'idle');
  assert.equal(at(undefined), 'idle');
  assert.equal(at('preparing'), 'lobby');
  assert.equal(at('lobby'), 'lobby');
  assert.equal(at('live', 29), 'live-open');
  assert.equal(at('live', 30), 'live-locked');
  assert.equal(at('fullTime', 90), 'full-time');
});

test('slips open only in lobby and before the cutoff', () => {
  assert.deepEqual(
    (['offline', 'idle', 'lobby', 'live-open', 'live-locked', 'full-time'] as const).filter(canBuild),
    ['lobby', 'live-open'],
  );
});
