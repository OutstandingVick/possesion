import { test } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { PriceStream } from './stream.js';

const PORT = 18_789;

function collect(url: string): Promise<{ ws: WebSocket; msgs: unknown[] }> {
  return new Promise((resolve) => {
    const ws = new WebSocket(url);
    const msgs: unknown[] = [];
    ws.on('message', (d) => msgs.push(JSON.parse(String(d))));
    ws.once('open', () => resolve({ ws, msgs }));
  });
}
const tick = () => new Promise((r) => setTimeout(r, 100));

test('squad channels only reach subscribers; prices reach everyone', async () => {
  const stream = new PriceStream(PORT);
  const a = await collect(`ws://127.0.0.1:${PORT}/?channel=squad:A`);
  const plain = await collect(`ws://127.0.0.1:${PORT}`);
  await tick();
  stream.publish({ type: 'prices', seq: 1 });
  stream.publishTo('squad:A', { type: 'squad', markValue: 100 });
  stream.publishTo('squad:B', { type: 'squad', markValue: 50 });
  await tick();
  assert.deepEqual(a.msgs, [
    { type: 'prices', seq: 1 },
    { channel: 'squad:A', type: 'squad', markValue: 100 },
  ]);
  assert.deepEqual(plain.msgs, [{ type: 'prices', seq: 1 }]);

  // Late subscriber via message gets the latest squad:B value immediately.
  plain.ws.send(JSON.stringify({ subscribe: 'squad:B' }));
  await tick();
  assert.deepEqual(plain.msgs.at(-1), { channel: 'squad:B', type: 'squad', markValue: 50 });

  a.ws.close();
  plain.ws.close();
  await stream.close();
});
