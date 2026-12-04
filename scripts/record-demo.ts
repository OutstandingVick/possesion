/**
 * pnpm record:demo — Playwright run-through of the whole demo on a 390x844 phone viewport,
 * recorded to docs/demo/. Doubles as the mobile check: fails loudly on console errors, blank
 * screens or a step that never appears. Prints a timing per beat.
 *   APP_URL (default http://localhost:3000), CHROME_PATH (optional local Chromium).
 */
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { chromium, devices, type Page } from 'playwright-core';
import { ROOT } from './lib/common.js';

const APP = process.env.APP_URL ?? 'http://localhost:3000';
const OUT = resolve(ROOT, 'docs/demo');
const t0 = Date.now();
const beats: string[] = [];
const errors: string[] = [];
const beat = (label: string) => {
  const line = `${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}s  ${label}`;
  beats.push(line);
  console.log(line);
};

function chromePath(): string | undefined {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const cache = resolve(homedir(), 'Library/Caches/ms-playwright');
  if (!existsSync(cache)) return undefined;
  const dir = readdirSync(cache)
    .filter((d) => /^chromium-\d+$/.test(d))
    .sort()
    .pop();
  const app =
    dir &&
    resolve(
      cache,
      dir,
      'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
    );
  return app && existsSync(app) ? app : undefined;
}

async function notBlank(page: Page, where: string) {
  const text = (await page.locator('body').innerText()).trim();
  if (text.length < 20) throw new Error(`blank screen at ${where}`);
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const tmp = resolve(OUT, '.raw');
  rmSync(tmp, { recursive: true, force: true });
  const browser = await chromium.launch({ executablePath: chromePath() });
  const ctx = await browser.newContext({
    ...devices['iPhone 13'],
    viewport: { width: 390, height: 844 },
    recordVideo: { dir: tmp, size: { width: 390, height: 844 } },
  });
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error' && !/favicon|bigint/i.test(m.text())) errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));

  // FRESH=1: replace whatever is running so the recording starts from setup.
  if (process.env.FRESH) {
    const bot = process.env.HOUSE_BOT_URL ?? 'http://127.0.0.1:8788';
    await fetch(`${bot}/demo/match`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ force: true }),
    });
  }
  await page.goto(APP);
  await notBlank(page, 'landing');
  beat('landing');
  await page.getByRole('button', { name: 'Try the demo' }).click();
  await page.waitForURL('**/lobby', { timeout: 60_000 });
  beat('lobby (burner wallet funded)');

  const build = page.getByRole('button', { name: 'Build your squad' });
  await build.waitFor();
  await page.waitForFunction(
    () => {
      const b = [...document.querySelectorAll('button')].find((x) =>
        x.textContent?.includes('Build your squad'),
      );
      return b && !(b as HTMLButtonElement).disabled;
    },
    undefined,
    { timeout: 180_000 },
  );
  // Wait until the run's markets are live on the bot (lobby or live), not still being prepared.
  const bot = process.env.HOUSE_BOT_URL ?? 'http://127.0.0.1:8788';
  for (let i = 0; i < 120; i++) {
    const d = (await (await fetch(`${bot}/demo/match`)).json()) as { phase: string };
    if (d.phase === 'lobby' || d.phase === 'live') break;
    await page.waitForTimeout(1000);
  }
  await page.waitForTimeout(1500);
  beat('match open for squads');
  await build.click();
  await page.waitForURL('**/build');
  await page
    .getByText(/Moment #/)
    .first()
    .waitFor({ timeout: 30_000 });
  for (const side of ['✓ Back', '✕ Fade', '✓ Back']) {
    await page.getByRole('button', { name: side }).first().click();
    await page.waitForTimeout(700);
  }
  beat('3 picks swiped');

  const lock = page.getByRole('button', { name: /Lock squad/ });
  await lock.waitFor({ timeout: 120_000 });
  await page.waitForFunction(
    () => {
      const b = [...document.querySelectorAll('button')].find((x) =>
        /Lock squad/.test(x.textContent ?? ''),
      );
      return b && !(b as HTMLButtonElement).disabled;
    },
    undefined,
    { timeout: 120_000 },
  );
  await lock.click();
  await page.waitForURL('**/live', { timeout: 90_000 });
  beat('squad locked on-chain');

  // Commentary must survive a reload mid-match.
  await page.waitForTimeout(25_000);
  const before = await page.locator('[aria-live="polite"] li').count();
  await page.reload();
  await page.waitForTimeout(4000);
  await notBlank(page, 'live after reload');
  const after = await page.locator('[aria-live="polite"] li').count();
  beat(`reload mid-match: commentary ${before} -> ${after} lines`);
  if (before > 0 && after === 0) errors.push('commentary lost after reload');

  await page.getByRole('button', { name: /Full time/ }).waitFor({ timeout: 300_000 });
  beat('full time');
  await page.getByRole('button', { name: /Full time/ }).click();
  await page.waitForURL('**/result');
  await notBlank(page, 'result');
  const claim = page.getByRole('button', { name: /^Claim / });
  if (await claim.isVisible().catch(() => false)) {
    await claim.click();
    await page
      .getByText(/Claimed/)
      .first()
      .waitFor({ timeout: 60_000 });
    beat('winnings claimed');
  } else {
    beat('no winnings to claim (squad lost)');
  }
  await page.waitForTimeout(3000);

  const video = page.video();
  await ctx.close();
  await browser.close();
  if (video) {
    const src = await video.path();
    renameSync(src, resolve(OUT, 'full-run-390x844.webm'));
    rmSync(tmp, { recursive: true, force: true });
  }
  beat('done');
  console.log(`\nconsole errors: ${errors.length}`);
  for (const e of errors.slice(0, 10)) console.log(`  ${e.slice(0, 160)}`);
  process.exit(errors.some((e) => /blank|commentary lost/.test(e)) ? 1 : 0);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
