// Runs after program.test.ts (same validator), which initialised the house with testKey('house'/'oracle').
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import WebSocket from 'ws';
import { onchainMatchId } from '@possession/shared/client';
import { Broadcaster } from '../../services/oracle/src/broadcast.js';
import { runOracle } from '../../services/oracle/src/oracle.js';
import { OracleSigner } from '../../services/oracle/src/signer.js';
import { ReplaySource } from '../../services/oracle/src/sources/replay.js';
import { ChainSubmitter } from '../../services/oracle/src/submitter.js';
import { ROOT } from '../lib/common.js';
import { localConnection, testKey } from './helpers.js';

const WS_PORT = 18787;

test('oracle plays LIV-MUN to full time with correct counts and broadcasts each event', async () => {
  const conn = localConnection();
  const house = testKey('house');
  const oracle = testKey('oracle');
  const source = ReplaySource.fromFile(resolve(ROOT, 'data/replays/liv-mun-2026-11-22.json'), {
    speed: 90 * 60 * 10, // whole match in ~100 ms of timeline
    fromMinute: 0,
  });
  const matchId = onchainMatchId(source.info.matchId, `test-${Date.now()}`);
  const chain = new ChainSubmitter(conn, oracle, matchId, { log: () => {} });

  const broadcaster = new Broadcaster(WS_PORT);
  const client = new WebSocket(`ws://127.0.0.1:${WS_PORT}`);
  const messages: Array<Record<string, unknown>> = [];
  client.on('message', (data) => messages.push(JSON.parse(String(data))));
  await new Promise((r) => client.once('open', r));

  try {
    const final = await runOracle({
      source,
      signer: new OracleSigner(oracle),
      chain,
      broadcaster,
      house,
      initMatch: true,
      log: () => {},
    });
    assert.equal(final.status, 'fullTime');
    assert.equal(final.lastSeq, 6);
    assert.deepEqual([final.home.goals, final.away.goals], [4, 0]);
    assert.deepEqual([final.home.cards, final.away.cards], [1, 1]);

    // The last broadcast may still be in flight.
    for (let i = 0; i < 50 && !messages.some((m) => m.status === 'fullTime'); i++) {
      await new Promise((r) => setTimeout(r, 20));
    }
    const events = messages.filter((m) => m.type === 'event');
    assert.equal(events.length, 6);
    const last = events.at(-1)!;
    for (const key of ['event', 'signature', 'txSig', 'counts'])
      assert.ok(key in last, `missing ${key}`);
    assert.deepEqual(
      messages.filter((m) => m.type === 'status').map((m) => m.status),
      ['live', 'fullTime'],
    );

    // Running again resumes from chain state and sends nothing new.
    const again = await runOracle({
      source,
      signer: new OracleSigner(oracle),
      chain,
      initMatch: true,
      house,
      log: () => {},
    });
    assert.equal(again.lastSeq, 6);
  } finally {
    client.close();
    await broadcaster.close();
  }
});
