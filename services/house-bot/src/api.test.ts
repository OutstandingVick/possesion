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

test('production and team-scoped Vercel preview origins', () => {
  const allowed = [
    'https://possessionmarkets.vercel.app',
    'https://possession-*-chinedu-ogbonnas-projects.vercel.app',
  ];
  assert.equal(originAllowed('https://possessionmarkets.vercel.app', allowed), true);
  assert.equal(
    originAllowed('https://possession-abc123-chinedu-ogbonnas-projects.vercel.app', allowed),
    true,
  );
  assert.equal(originAllowed('https://possession-abc123-other.vercel.app', allowed), false);
  assert.equal(originAllowed('http://possessionmarkets.vercel.app', allowed), false);
});
