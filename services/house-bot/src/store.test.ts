import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SquadStore } from './store.js';

test('squads round-trip through SQLite and update in place', () => {
  const store = new SquadStore(':memory:');
  const s = {
    pubkey: 'S1',
    owner: 'O',
    matchState: 'M',
    squadId: 3,
    totalStake: 100,
    status: 'active' as const,
    createdAt: 1,
    legs: [
      { market: 'a', side: 'yes' as const, shares: 10, costUsdc: 5, sold: false, soldUsdc: 0 },
    ],
  };
  store.upsert(s);
  store.upsert({ ...s, status: 'settled', payout: 10 });
  assert.deepEqual(store.get('S1'), { ...s, status: 'settled', payout: 10 });
  assert.equal(store.byMatch('M').length, 1);
  assert.equal(store.byMatch('X').length, 0);
  store.close();
});

test('faucet log persists across store instances', async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const path = join(mkdtempSync(join(tmpdir(), 'faucet-')), 'db.sqlite');
  const a = new SquadStore(path);
  a.faucet.add('1.2.3.4', 1000, 'owner');
  a.faucet.add('5.6.7.8', 2000);
  a.close();
  const b = new SquadStore(path);
  assert.equal(b.faucet.count(0), 2);
  assert.equal(b.faucet.count(0, '1.2.3.4'), 1);
  assert.equal(b.faucet.count(1500), 1);
  b.close();
});
