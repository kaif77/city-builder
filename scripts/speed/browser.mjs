/**
 * Frames a second, the midnight pause and the time to open a saved city, in a real browser.
 * Run: node scripts/speed/browser.mjs URL FOLDER_OF_CITY_FILES [quality] [phone|laptop] [part of a city's file name]
 * Add --check at the end to fail when a city misses the targets in src/data/perf-budgets.json (bigCity).
 * Playwright's Chrome runs without a window but with this computer's graphics chip.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const check = process.argv.includes('--check');
const targets = JSON.parse(readFileSync(new URL('../../src/data/perf-budgets.json', import.meta.url), 'utf8')).bigCity;
let missed = 0;
const [, , url, dir, quality = 'high', phone, only = ''] = process.argv.filter((word) => word !== '--check');
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
let told = false;
for (const file of readdirSync(dir).filter((name) => name.endsWith('.city') && name.includes(only)).sort()) {
  const context = await browser.newContext({ viewport: phone === 'phone' ? { width: 390, height: 800 } : { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${url}/?quality=${quality}`);
  if (!told) {
    told = true;
    console.log('graphics:', await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      return gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
    }));
  }
  await page.getByTestId('title-load').click();
  await page.getByTestId('album-import-file').setInputFiles(`${dir}/${file}`);
  const open = page.locator('[data-testid="album-play"]').first();
  await open.waitFor();
  const started = Date.now();
  await open.click();
  await page.waitForFunction(() => window.__terra, null, { timeout: 20000 });
  // The city is open when two frames in a row have been drawn.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const openMs = Date.now() - started;
  await page.waitForTimeout(3000);
  const result = await page.evaluate(async () => {
    const day = () => Number(document.querySelector('[data-testid="day"]').textContent.replace(/\D/g, ''));
    const watch = (ms, until) => new Promise((done) => {
      const gaps = [];
      let last = performance.now();
      const end = last + ms;
      const step = (now) => {
        gaps.push(now - last);
        last = now;
        if (now < end && !(until && until())) requestAnimationFrame(step);
        else done(gaps);
      };
      requestAnimationFrame(step);
    });
    const calm = await watch(3000);
    const from = day();
    document.querySelector('[data-testid="speed-4"]').click();
    let after = 0;
    // Through midnight and four seconds past it: a big city needs a while to reach it.
    const night = await watch(60000, () => (day() !== from ? (after ||= performance.now()) && performance.now() - after > 4000 : false));
    const sorted = [...calm].sort((a, b) => a - b);
    return {
      fps: Math.round((1000 * calm.length) / calm.reduce((a, b) => a + b, 0)),
      slowFrame: Math.round(sorted[Math.floor(sorted.length * 0.95)]),
      worstCalm: Math.round(sorted.at(-1)),
      midnight: Math.round(Math.max(...night)),
      turned: day() !== from,
    };
  });
  console.log(`${file.replace('.city', '')}: ${result.fps} frames a second (slow frames ${result.slowFrame} ms, worst ${result.worstCalm} ms), midnight pause ${result.midnight} ms${result.turned ? '' : ' (day did not turn)'}, opens in ${(openMs / 1000).toFixed(1)} s`);
  if (result.fps < targets.fps || result.midnight >= targets.midnightPauseMs || openMs / 1000 >= targets.openSeconds) missed += 1;
  await context.close();
}
await browser.close();
if (check && missed > 0) {
  console.log(`${missed} cities missed the targets`);
  process.exitCode = 1;
}
