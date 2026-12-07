/** pnpm shots:landing — phone screenshots of the landing page into docs/landing/. APP_URL overrides. */
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, devices } from 'playwright-core';
import { chromePath } from './lib/chrome.js';
import { ROOT } from './lib/common.js';

const APP = process.env.APP_URL ?? 'http://localhost:3000/';
const OUT = resolve(ROOT, 'docs/landing');

async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: chromePath() });
  const page = await (await browser.newContext({ ...devices['iPhone 13'] })).newPage();
  await page.goto(APP);
  await page.waitForTimeout(2500);
  const shots: [string, string][] = [
    ['1-title', 'window.scrollTo(0, 0)'],
    ['2-cabinet', 'window.scrollTo(0, innerHeight * 1.9)'],
    ['3-press-start', `document.getElementById('hero').scrollIntoView()`],
    ['4-join', `document.getElementById('join').scrollIntoView()`],
    ['5-menu', `document.querySelector('[aria-label="Main menu"]').scrollIntoView()`],
    ['6-carousel', `document.getElementById('feature-live').scrollIntoView({ block: 'center' })`],
    ['7-options', `document.getElementById('options').scrollIntoView(); window.scrollBy(0, 420)`],
  ];
  for (const [name, js] of shots) {
    await page.evaluate(js);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: resolve(OUT, `${name}.png`) });
    console.log(`  ${name}.png`);
  }
  await browser.close();
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
