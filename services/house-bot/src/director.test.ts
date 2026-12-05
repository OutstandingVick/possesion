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

test('jump to 55, pre-warm at kickoff, auto-queue at full time', async () => {
  const steps: string[] = [];
  const d = new Director({
    matchName: 'liv-mun-2026-11-22',
    speed: 25,
    preKickoffSec: 30,
    queueSec: 0.02,
    onRun: async (run) => void steps.push(`run ${run}`),
    exec: async (args) => void steps.push(`${args[0]} ${args[args.length - 1]}`),
    spawnOracle: (args) => {
      steps.push(`oracle ${args.join(' ')}`);
      return fakeChild();
    },
    log: () => {},
    statePath,
  });
  d.touch();
  const first = d.start(false, 55).runId!;
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(steps.some((x) => /--from-minute 55 --speed 25/.test(x)));
  assert.ok(d.canJoin());
  d.onOracle({ type: 'status', status: 'live', minute: 55 });
  d.onOracle({ type: 'tick', minute: 56 });
  assert.equal(d.canJoin(), false);
  await new Promise((r) => setTimeout(r, 5));
  const warmed = steps.filter((x) => x.startsWith('scripts/create-markets')).length;
  assert.equal(warmed, 2, 'next run pre-warmed during the match');
  d.onOracle({ type: 'status', status: 'fullTime', minute: 90 });
  assert.ok(d.state().nextRunAt);
  await new Promise((r) => setTimeout(r, 60));
  const next = d.state();
  assert.notEqual(next.runId, first);
  assert.ok(['preparing', 'lobby'].includes(next.phase));
  assert.equal(next.fromMinute, 0);
  // Pre-warmed run reused: no third create-markets.
  assert.equal(steps.filter((x) => x.startsWith('scripts/create-markets')).length, 2);
  d.close();
});

test('adopting a run that was mid-match marks it interrupted', () => {
  const d = new Director({
    matchName: 'liv-mun-2026-11-22',
    speed: 25,
    preKickoffSec: 30,
    onRun: async () => {},
    exec: async () => {},
    spawnOracle: () => fakeChild(),
    log: () => {},
    statePath,
  });
  d.adopt('demo-old', 'live', 10);
  assert.equal(d.state().phase, 'error');
  assert.equal(d.canJoin(), false);
  assert.equal(d.start().phase, 'preparing');
  d.close();
  d.adopt('demo-done', 'fullTime', 90);
  assert.equal(d.state().phase, 'fullTime');
});

test('counts distinct visitors in the last minute', () => {
  const d = new Director({
    matchName: 'liv-mun-2026-11-22',
    speed: 25,
    preKickoffSec: 30,
    onRun: async () => {},
    exec: async () => {},
    spawnOracle: () => fakeChild(),
    log: () => {},
    statePath,
  });
  d.touch('a');
  d.touch('b');
  d.touch('a');
  assert.equal(d.state().watching, 2);
});
