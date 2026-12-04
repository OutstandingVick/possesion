import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import type { ChildProcess } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Director } from './director.js';

const statePath = join(tmpdir(), `demo-run-${process.pid}.json`);

const fakeChild = () =>
  Object.assign(new EventEmitter(), {
    exitCode: null,
    kill: () => true,
  }) as unknown as ChildProcess;

test('fresh run: prepare -> lobby -> live -> full time, events deduped', async () => {
  const steps: string[] = [];
  const d = new Director({
    matchName: 'liv-mun-2026-11-22',
    speed: 10,
    preKickoffSec: 60,
    onRun: async (run) => void steps.push(`run ${run}`),
    exec: async (args) => void steps.push(args[0]!),
    spawnOracle: (args) => {
      steps.push(`oracle ${args.slice(-6).join(' ')}`);
      return fakeChild();
    },
    log: () => {},
    statePath,
  });
  const s0 = d.start();
  assert.equal(s0.phase, 'preparing');
  assert.match(s0.runId!, /^demo-/);
  // A second call while preparing returns the same run.
  assert.equal(d.start().runId, s0.runId);
  await new Promise((r) => setTimeout(r, 10));
  const s1 = d.state();
  assert.equal(s1.phase, 'lobby');
  assert.ok(s1.kickoffAt! > Date.now() + 55_000);
  assert.deepEqual(steps.slice(0, 2), ['scripts/create-markets.ts', 'scripts/create-alt.ts']);
  assert.equal(steps[2], `run ${s0.runId}`);
  assert.match(steps[3]!, /--speed 10 --no-init --start-delay 60/);

  d.onOracle({ type: 'status', status: 'live', minute: 0 });
  d.onOracle({ type: 'tick', minute: 3 });
  const ev = { seq: 1, minute: 8, type: 'card', team: 'away' };
  d.onOracle({ type: 'event', event: ev });
  d.onOracle({ type: 'event', event: ev });
  assert.equal(d.state().phase, 'live');
  assert.equal(d.state().events.length, 1);
  assert.equal(d.state().minute, 8);
  d.onOracle({ type: 'status', status: 'fullTime', minute: 90 });
  assert.equal(d.state().phase, 'fullTime');
  // After full time a new call starts a new run.
  assert.notEqual(d.start().runId, s0.runId);
  d.close();
});

test('setup failure surfaces as phase error', async () => {
  const d = new Director({
    matchName: 'x',
    speed: 10,
    preKickoffSec: 60,
    onRun: async () => {},
    exec: async () => {
      throw new Error('create-markets failed (1): no SOL');
    },
    log: () => {},
    statePath,
  });
  d.start();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(d.state().phase, 'error');
  assert.match(d.state().error!, /no SOL/);
});
