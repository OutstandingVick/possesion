import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { resilientFetch } from './rpc.js';

const serve = (handler: (n: number) => number) =>
  new Promise<{ url: string; hits: () => number; close: () => void }>((resolve) => {
    let n = 0;
    const s = createServer((_, res) => {
      res.statusCode = handler(++n);
      res.end('{"ok":true}');
    }).listen(0, '127.0.0.1', () =>
      resolve({
        url: `http://127.0.0.1:${(s.address() as AddressInfo).port}`,
        hits: () => n,
        close: () => s.close(),
      }),
    );
  });

test('retries 429 then succeeds on the primary', async () => {
  const p = await serve((n) => (n < 2 ? 429 : 200));
  const res = await resilientFetch({ primary: p.url, attempts: 3 })(p.url, { method: 'POST' });
  assert.equal(res.status, 200);
  assert.equal(p.hits(), 2);
  p.close();
});

test('falls back when the primary keeps failing', async () => {
  const p = await serve(() => 503);
  const f = await serve(() => 200);
  const logs: string[] = [];
  const res = await resilientFetch({ primary: p.url, fallback: f.url, attempts: 2, log: (m) => logs.push(m) })(
    p.url,
    { method: 'POST' },
  );
  assert.equal(res.status, 200);
  assert.equal(p.hits(), 2);
  assert.equal(f.hits(), 1);
  assert.match(logs[0]!, /fallback/);
  p.close();
  f.close();
});
