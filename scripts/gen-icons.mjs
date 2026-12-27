// Draw the app icons from the game's own title mark (pwa-release.md §16, owner answer 17).
// Run with `node scripts/gen-icons.mjs`. Writes public/icons/*.png and favicon.svg.
// No icon pack, no image service: the diamond, the sky and the hills are ours, made in code.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';

const OUT = path.resolve('public/icons');

const SKY = `
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2b3d4a"/>
      <stop offset="1" stop-color="#5a7b7d"/>
    </linearGradient>
    <linearGradient id="warm" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f3e7cf" stop-opacity="0.32"/>
      <stop offset="1" stop-color="#f3e7cf" stop-opacity="0"/>
    </linearGradient>
  </defs>`;

/** The mark itself, in a 512 box, with the diamond at its centre. */
function mark({ maskable = false } = {}) {
  const pad = maskable ? 0.78 : 1;
  const inner = `
    <g transform="translate(256 256) scale(${pad}) translate(-256 -256)">
      <circle cx="256" cy="196" r="120" fill="url(#warm)"/>
      <path d="M0 372 L132 300 L236 348 L344 286 L512 356 V512 H0 Z" fill="#33514c"/>
      <path d="M0 424 L150 372 L292 412 L418 360 L512 402 V512 H0 Z" fill="#23303a"/>
      <path d="M256 112 L344 256 L256 400 L168 256 Z" fill="none" stroke="#f3e7cf" stroke-width="16" stroke-linejoin="round"/>
      <path d="M256 158 L310 256 L256 354 L202 256 Z" fill="#f3e7cf" fill-opacity="0.22"/>
      <path d="M168 256 H344" stroke="#f3e7cf" stroke-width="10" stroke-opacity="0.55"/>
    </g>`;
  return inner;
}

function svg({ size = 512, maskable = false, radius = 96 }) {
  const background = maskable
    ? `<rect width="512" height="512" fill="#23303a"/>`
    : `<rect width="512" height="512" rx="${radius}" fill="#23303a"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
    ${SKY}${background}${mark({ maskable })}
  </svg>`;
}

await mkdir(OUT, { recursive: true });

// The scalable favicon is the same drawing, so the tab and the installed icon never disagree.
await writeFile(path.join(OUT, 'favicon.svg'), svg({ size: 64, radius: 40 }), 'utf8');

const browser = await chromium.launch();
const page = await browser.newPage();
const targets = [
  { file: 'icon-192.png', size: 192, maskable: false },
  { file: 'icon-512.png', size: 512, maskable: false },
  { file: 'icon-maskable-512.png', size: 512, maskable: true },
  { file: 'apple-touch-icon-180.png', size: 180, maskable: false },
  { file: 'favicon-32.png', size: 32, maskable: false },
];
for (const target of targets) {
  await page.setViewportSize({ width: target.size, height: target.size });
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${svg({ size: target.size, maskable: target.maskable })}</body></html>`,
  );
  await page.screenshot({ path: path.join(OUT, target.file), omitBackground: true });
  console.log(`[icons] ${target.file}`);
}
await browser.close();
