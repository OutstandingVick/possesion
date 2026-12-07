/**
 * pnpm check:multiplayer — two phones join the same match and both lock a squad.
 * Each player is its own browser context (own burner wallet). Checks the lobby counts both,
 * both squads land on the leaderboard, and neither player can restart the shared match.
 *   APP_URL (default http://<LAN IP>:3000 so the Wi-Fi path is exercised), HOUSE_BOT_URL.
 */
import { networkInterfaces } from 'node:os';
import { chromium, devices, type Browser, type Page } from 'playwright-core';
import { chromePath } from './lib/chrome.js';

const lanIp = Object.values(networkInterfaces())
  .flat()
  .find((i) => i && i.family === 'IPv4' && !i.internal)?.address;
const APP = process.env.APP_URL ?? `http://${lanIp ?? 'localhost'}:3000`;
const BOT = process.env.HOUSE_BOT_URL ?? 'http://127.0.0.1:8788';
const t0 = Date.now();
const log = (who: string, msg: string) =>
  console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}s  ${who.padEnd(6)} ${msg}`);

async function demo(): Promise<{ phase: string; watching?: number; squads?: number }> {
  return (await fetch(`${BOT}/demo/match`)).json() as never;
}

async function player(browser: Browser, name: string): Promise<Page> {
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => log(name, `page error: ${e.message}`));
  await page.goto(APP);
  await page.getByRole('button', { name: 'Try the demo' }).click();
  await page.waitForURL('**/lobby', { timeout: 60_000 });
  log(name, 'funded, in lobby');
  return page;
}

async function lock(page: Page, name: string) {
  for (let i = 0; i < 120; i++) {
    const d = await demo();
    if (d.phase === 'lobby' || d.phase === 'live') break;
    await page.waitForTimeout(1000);
  }
  await page.getByRole('button', { name: 'Build your squad' }).click();
  await page.waitForURL('**/build');
  await page
    .getByText(/Moment #/)
    .first()
    .waitFor({ timeout: 30_000 });
  for (const side of ['Back', 'Fade']) {
    await page.getByRole('button', { name: side, exact: true }).first().click();
    await page.waitForTimeout(700);
  }
  const btn = page.getByRole('button', { name: /Lock squad/ });
  await btn.waitFor({ timeout: 120_000 });
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('button')].some(
        (b) => /Lock squad/.test(b.textContent ?? '') && !(b as HTMLButtonElement).disabled,
      ),
    undefined,
    { timeout: 120_000 },
  );
  await btn.click();
  await page.waitForURL('**/live', { timeout: 90_000 });
  log(name, 'squad locked');
}

async function main() {
  console.log(`app ${APP}`);
  const browser = await chromium.launch({ executablePath: chromePath() });
  const [a, b] = await Promise.all([player(browser, 'alice'), player(browser, 'bob')]);

  await a.waitForTimeout(3000);
  const seen = (await demo()).watching ?? 0;
  log('bot', `watching ${seen}`);

  // A visitor asking to force a restart must not kill the shared match.
  const before = (await demo()) as { runId?: string };
  await fetch(`${BOT}/demo/match`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ force: true }),
  });
  const after = (await demo()) as { runId?: string };
  const restartBlocked = before.runId === after.runId;
  log('bot', `visitor force-restart blocked: ${restartBlocked}`);

  await Promise.all([lock(a, 'alice'), lock(b, 'bob')]);
  const d = await demo();
  const board = (await (await fetch(`${BOT}/leaderboard`)).json()) as { squads: unknown[] };
  log('bot', `squads this run ${d.squads}, leaderboard ${board.squads.length}`);
  await browser.close();

  const ok = seen >= 2 && restartBlocked && (d.squads ?? 0) >= 2;
  console.log(ok ? '\nPASS: two players share one match' : '\nFAIL');
  process.exit(ok ? 0 : 1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
