/** pnpm brand:icons — render apps/web/public/brand/mark.svg into the favicon and PWA icons. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { chromePath } from './lib/chrome.js';
import { ROOT } from './lib/common.js';

const PUB = resolve(ROOT, 'apps/web/public');
const svg = readFileSync(resolve(PUB, 'brand/mark.svg'), 'utf8');
const BG = '#6331d8';

// [file, size, share of the canvas the mark fills]. Maskable icons keep the mark in the safe zone.
const ICONS: [string, number, number][] = [
  ['favicon.png', 32, 0.94],
  ['icons/apple-touch-icon.png', 180, 0.72],
  ['icons/icon-192.png', 192, 0.76],
  ['icons/icon-512.png', 512, 0.76],
  ['icons/maskable-192.png', 192, 0.58],
  ['icons/maskable-512.png', 512, 0.58],
];

async function main() {
  const browser = await chromium.launch({ executablePath: chromePath() });
  const page = await browser.newPage();
  for (const [file, size, fill] of ICONS) {
    await page.setViewportSize({ width: size, height: size });
    const m = Math.round(size * fill);
    await page.setContent(
      `<body style="margin:0;width:${size}px;height:${size}px;background:${BG};display:grid;place-items:center">
         <div style="width:${m}px;height:${m}px">${svg.replace('<svg ', `<svg width="${m}" height="${m}" `)}</div>
       </body>`,
    );
    await page.screenshot({ path: resolve(PUB, file) });
    console.log(`  ${file} ${size}px`);
  }
  await browser.close();
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
