// Developer tool: bake card thumbnails from our own approved models.
// Run with `node scripts/gen-thumbs.mjs`. Writes public/thumbs/<modelId>.png.
// The pictures come from the model preview sheet's own day-time render, so the
// card art is the same art the game draws, made once instead of every frame.
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';

const PORT = 4400;
const URL = `http://localhost:${PORT}/model-preview.html`;
const WIDTH = 240;
const HEIGHT = 180;

const root = process.cwd();
const data = JSON.parse(await readFile(path.join(root, 'src/data/placedBuildings.json'), 'utf8'));
const modelIds = [...new Set(Object.values(data.cardModels))];

async function waitForServer() {
  for (let i = 0; i < 100; i += 1) {
    try {
      const response = await fetch(`${URL}?only=us-clapboard-home`);
      if (response.ok && (await response.text()).includes('id="sheet"')) return;
    } catch {
      // still starting
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error('vite dev server did not start');
}

const server = spawn(path.join(root, 'node_modules/.bin/vite'), ['--port', String(PORT), '--strictPort'], {
  cwd: root,
  stdio: 'ignore',
});

let browser;
try {
  await waitForServer();
  browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  page.on('console', (message) => {
    if (message.type() === 'error') console.error('page:', message.text());
  });
  page.on('pageerror', (error) => console.error('page error:', error.message));
  await page.goto(`${URL}?only=${modelIds.join(',')}`, { waitUntil: 'domcontentloaded' });
  try {
    await page.waitForSelector('#sheet[data-ready="true"]', { timeout: 120_000 });
  } catch (error) {
    console.error('sheet text:', await page.locator('#sheet').textContent().catch(() => '(none)'));
    throw error;
  }

  const shots = await page.evaluate(({ ids, width, height }) => {
    const out = [];
    for (const id of ids) {
      const section = document.querySelector(`[data-testid="model-${id}"]`);
      const img = section?.querySelector('.views img');
      if (!img) {
        out.push({ id, src: null });
        continue;
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      context.drawImage(img, 0, 0, width, height);
      out.push({ id, src: canvas.toDataURL('image/png') });
    }
    return out;
  }, { ids: modelIds, width: WIDTH, height: HEIGHT });

  await mkdir(path.join(root, 'public/thumbs'), { recursive: true });
  for (const shot of shots) {
    if (!shot.src || !shot.src.startsWith('data:image/png;base64,')) {
      throw new Error(`No render for ${shot.id}`);
    }
    const bytes = Buffer.from(shot.src.slice('data:image/png;base64,'.length), 'base64');
    if (bytes.length < 2000) throw new Error(`Suspiciously small render for ${shot.id}`);
    await writeFile(path.join(root, 'public/thumbs', `${shot.id}.png`), bytes);
    console.log(`${shot.id}.png ${bytes.length} bytes`);
  }
  console.log(`Wrote ${shots.length} building thumbnails.`);

  const utilityPage = await browser.newPage({ viewport: { width: 400, height: 300 } });
  utilityPage.on('pageerror', (error) => console.error('utility page error:', error.message));
  await utilityPage.goto(`http://localhost:${PORT}/utility-thumb-gen.html`, { waitUntil: 'domcontentloaded' });
  await utilityPage.waitForSelector('#sheet[data-ready="true"]', { timeout: 120_000 });
  const utilityShots = await utilityPage.evaluate(() => window.__utilityThumbs);
  for (const [id, src] of Object.entries(utilityShots)) {
    if (!src.startsWith('data:image/png;base64,')) throw new Error(`No render for ${id}`);
    const bytes = Buffer.from(src.slice('data:image/png;base64,'.length), 'base64');
    if (bytes.length < 1000) throw new Error(`Suspiciously small render for ${id}`);
    await writeFile(path.join(root, 'public/thumbs', `${id}.png`), bytes);
    console.log(`${id}.png ${bytes.length} bytes`);
  }
  console.log(`Wrote ${Object.keys(utilityShots).length} utility thumbnails.`);

  const servicePage = await browser.newPage({ viewport: { width: 400, height: 300 } });
  servicePage.on('pageerror', (error) => console.error('service page error:', error.message));
  await servicePage.goto(`http://localhost:${PORT}/service-thumb-gen.html`, { waitUntil: 'domcontentloaded' });
  await servicePage.waitForSelector('#sheet[data-ready="true"]', { timeout: 120_000 });
  const serviceShots = await servicePage.evaluate(() => window.__serviceThumbs);
  for (const [id, src] of Object.entries(serviceShots)) {
    if (!src.startsWith('data:image/png;base64,')) throw new Error(`No render for ${id}`);
    const bytes = Buffer.from(src.slice('data:image/png;base64,'.length), 'base64');
    if (bytes.length < 1000) throw new Error(`Suspiciously small render for ${id}`);
    await writeFile(path.join(root, 'public/thumbs', `${id}.png`), bytes);
    console.log(`${id}.png ${bytes.length} bytes`);
  }
  console.log(`Wrote ${Object.keys(serviceShots).length} service thumbnails.`);
} finally {
  await browser?.close();
  server.kill('SIGTERM');
}
