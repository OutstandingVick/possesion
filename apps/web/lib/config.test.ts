import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localToPageHost } from './config';

test('local bot URLs follow the page host for LAN players', () => {
  assert.equal(
    localToPageHost('http://127.0.0.1:8788', '192.168.1.26'),
    'http://192.168.1.26:8788',
  );
  assert.equal(localToPageHost('ws://localhost:8789', '192.168.1.26'), 'ws://192.168.1.26:8789');
  assert.equal(localToPageHost('http://127.0.0.1:8788', 'localhost'), 'http://127.0.0.1:8788');
  assert.equal(
    localToPageHost('https://bot.up.railway.app', '192.168.1.26'),
    'https://bot.up.railway.app',
  );
});
