import { test } from 'node:test';
import assert from 'node:assert/strict';
import { originAllowed } from './api.js';

test('CORS origin allow-list with wildcards', () => {
  const allowed = ['https://possession.vercel.app', 'https://possession-*.vercel.app'];
  assert.equal(originAllowed('https://possession.vercel.app', allowed), true);
  assert.equal(originAllowed('https://possession-git-main-x.vercel.app', allowed), true);
  assert.equal(originAllowed('https://evil.example', allowed), false);
  assert.equal(originAllowed('https://possession.vercel.app.evil.io', allowed), false);
  assert.equal(originAllowed(undefined, allowed), false);
  assert.equal(originAllowed('https://anything', []), true);
});
