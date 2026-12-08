/**
 * pnpm check:launch — a stranger on a phone, against production (390×844).
 * Fresh browser -> Kick off -> demo wallet funded -> fresh match -> lobby -> 5-pick slip -> lock ->
 * values move -> sell one pick -> full time -> claim -> share card -> leaderboard.
 * Screenshots + a JSON report land in docs/launch-check/. /health is checked before and after.
 *   APP_URL (default https://possessionmarkets.vercel.app), HOUSE_BOT_URL (default the Fly app).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Page } from 'playwright-core';
import { chromePath } from './lib/chrome.js';

const APP = process.env.APP_URL ?? 'https://possessionmarkets.vercel.app';
const BOT = process.env.HOUSE_BOT_URL ?? 'https://possession-house.fly.dev';
const OUT = join(import.meta.dirname, '..', 'docs', 'launch-check');
mkdirSync(OUT, { recursive: true });

type Step = { n: number; name: string; ok: boolean; note?: string; shot?: string; sec: number };
const steps: Step[] = [];
const consoleErrors: string[] = [];
const t0 = Date.now();
let n = 0;

async function health() {
  return (await fetch(`${BOT}/health`)).json() as Promise<{ status: string; run?: unknown }>;
}

async function step(page: Page, name: string, fn: () => Promise<string | void>) {
  n++;
  const slug = `${String(n).padStart(2, '0')}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const shot = `docs/launch-check/${slug}.png`;
  let ok = true;
  let note: string | undefined;
  try {
    note = (await fn()) || undefined;
  } catch (err) {
    ok = false;
    note = String((err as Error).message).split('\n')[0];
  }
  await page.screenshot({ path: join(OUT, `${slug}.png`) }).catch(() => {});
  const sec = Math.round((Date.now() - t0) / 1000);
  steps.push({ n, name, ok, note, shot, sec });
  console.log(`${String(sec).padStart(5)}s  ${ok ? 'PASS' : 'FAIL'}  ${name}${note ? ` — ${note}` : ''}`);
  return ok;
}

const enabled = (page: Page, label: RegExp, timeout = 120_000) =>
  page.waitForFunction(
    (src) =>
      [...document.querySelectorAll('button')].some(
        (b) => new RegExp(src).test(b.textContent ?? '') && !(b as HTMLButtonElement).disabled,
      ),
    label.source,
    { timeout },
  );

const slipValue = async (page: Page) =>
  (await page.locator('main').innerText()).match(/Cash out slip · \$([\d,.]+)/)?.[1] ?? null;

async function main() {
  const before = await health();
  console.log(`app ${APP}\nbot ${BOT}\nhealth before: ${before.status}`);

  const browser = await chromium.launch({ executablePath: chromePath() });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  ctx.setDefaultTimeout(45_000);
  const page = await ctx.newPage();
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
  page.on('pageerror', (e) => consoleErrors.push(`pageerror: ${e.message}`));

  await step(page, 'Landing', async () => {
    await page.goto(APP, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Kick off' }).first().waitFor();
  });

  await step(page, 'Kick off to pitch', async () => {
    await page.getByRole('button', { name: 'Kick off' }).first().click();
    await page.waitForURL('**/pitch**', { timeout: 30_000 });
  });

  await step(page, 'Demo wallet funded', async () => {
    await page.getByText(/Balance \$\d/).or(page.getByRole('alert')).first().waitFor({ timeout: 90_000 });
    const alert = page.getByRole('alert');
    if (await alert.isVisible().catch(() => false)) throw new Error(await alert.innerText());
    return (await page.getByText(/Balance \$/).first().innerText()).trim();
  });

  await step(page, 'Start a fresh match', async () => {
    const start = page.getByRole('button', { name: 'Start a fresh match' });
    if (await start.isVisible().catch(() => false)) await start.click();
    return `state ${await page.locator('[data-state]').getAttribute('data-state')}`;
  });

  await step(page, 'Lobby', async () => {
    await enabled(page, /Build your slip/, 180_000);
    return `state ${await page.locator('[data-state]').getAttribute('data-state')}`;
  });

  await step(page, '5-pick slip', async () => {
    await page.getByRole('button', { name: 'Build your slip' }).click();
    await page.waitForURL('**/build');
    await page.getByText(/Moment #/).first().waitFor({ timeout: 30_000 });
    for (let i = 0; i < 5; i++) {
      // A swipe deck: the top card is always the next moment.
      await page.getByRole('button', { name: i % 2 ? 'Fade' : 'Back', exact: true }).first().click();
      await page.waitForTimeout(700);
    }
    return (await page.getByText(/\/5 picks/).first().innerText()).trim();
  });

  await step(page, 'Lock slip', async () => {
    await enabled(page, /Lock slip/, 180_000);
    await page.getByRole('button', { name: /Lock slip/ }).click();
    await page.waitForURL('**/live', { timeout: 90_000 });
  });

  await step(page, 'Values move', async () => {
    const a = await slipValue(page);
    for (let i = 0; i < 60; i++) {
      await page.waitForTimeout(2000);
      const b = await slipValue(page);
      if (a && b && a !== b) return `$${a} -> $${b}`;
    }
    throw new Error(`slip value stuck at $${a}`);
  });

  await step(page, 'Sell one pick', async () => {
    await enabled(page, /^Sell$/, 60_000);
    await page.getByRole('button', { name: 'Sell', exact: true }).first().click();
    await page.getByRole('button', { name: 'Sell', exact: true }).last().click();
    await page.getByText(/Sold|sold for/i).first().waitFor({ timeout: 60_000 });
  });

  await step(page, 'Full time', async () => {
    const ft = page.getByRole('button', { name: /Full time/ });
    await ft.waitFor({ timeout: 600_000 });
    await ft.click();
    await page.waitForURL('**/result');
  });

  await step(page, 'Claim', async () => {
    const claim = page.getByRole('button', { name: /^Claim / });
    if (!(await claim.isVisible().catch(() => false))) return 'nothing to claim (slip lost)';
    await claim.click();
    await page.getByText(/Claimed/).first().waitFor({ timeout: 90_000 });
  });

  await step(page, 'Share card', async () => {
    await page.evaluate(() => {
      // No native share sheet in headless Chrome: fall back to the copy path.
      (navigator as { share?: unknown }).share = undefined;
    });
    const share = page.getByRole('button', { name: /Share your squad/ });
    await share.scrollIntoViewIfNeeded();
    await share.click().catch(() => {});
    const href = await page.locator('a[href*="/share"]').first().getAttribute('href').catch(() => null);
    await page.goto(href ? new URL(href, APP).toString() : `${APP}/share`);
    await page.waitForLoadState('networkidle');
  });

  await step(page, 'Leaderboard', async () => {
    await page.goto(`${APP}/leaderboard`);
    await page.getByText(/Leaderboard/i).first().waitFor();
    await page.waitForTimeout(2000);
  });

  await browser.close();
  const after = await health();
  const report = {
    app: APP,
    bot: BOT,
    viewport: '390x844',
    healthBefore: before,
    healthAfter: after,
    steps,
    consoleErrors,
  };
  writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  console.log(`health after: ${after.status}`);
  console.log(`${steps.filter((s) => s.ok).length}/${steps.length} steps passed, ${consoleErrors.length} console errors`);
  process.exit(steps.every((s) => s.ok) ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
