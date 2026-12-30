import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { cellPoint, centerOn, startCity, openTool, setSpeed } from './helpers';

const categories = JSON.parse(
  readFileSync(new URL('../../src/data/categories.json', import.meta.url), 'utf8'),
) as Array<{ id: string; labelKey: string; hotkey: string | null }>;
const hotkeys = JSON.parse(
  readFileSync(new URL('../../src/data/hotkeys.json', import.meta.url), 'utf8'),
) as { keys: Record<string, string> };

const categoryList = categories;
const keyMap = hotkeys.keys;


test('title screen, New City and English-only language picker', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/');
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await expect(page.getByTestId('new-city')).toHaveText('New City');
  await expect(page.getByTestId('lang-en')).toBeVisible();
  await expect(page.getByTestId('lang-si')).toHaveCount(0);
  await expect(page.getByTestId('lang-ta')).toHaveCount(0);

  await startCity(page);
  await expect(page.getByTestId('game-screen')).toBeVisible();
  expect(errors).toEqual([]);
});

test('every tool opens its panel by click', async ({ page }) => {
  await startCity(page);
  for (const category of categoryList) {
    await openTool(page, category.id);
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', category.id);
  }
});

test('every category hotkey opens its panel', async ({ page }) => {
  await startCity(page);
  for (const category of categoryList) {
    if (!category.hotkey) continue;
    const binding = keyMap[category.hotkey];
    await page.keyboard.press(binding);
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', category.id);
  }
});

test('toggling a panel twice collapses it and reopening works (E-UI-03)', async ({ page }) => {
  await startCity(page);
  const button = page.locator('button[data-group="roads"]');
  await button.click();
  await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'roads');
  await button.click();
  await expect(page.getByTestId('tool-panel')).toHaveCount(0);
  await button.click();
  await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'roads');
});

test('Esc cancels the tool first, then the panel, then opens pause', async ({ page }) => {
  await startCity(page);
  await page.keyboard.press('b');
  await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'bulldoze');
  await expect(page.getByTestId('bulldoze-armed')).toHaveClass(/armed/);

  await page.keyboard.press('Escape');
  await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'bulldoze');
  await expect(page.getByTestId('bulldoze-armed')).not.toHaveClass(/armed/);
  await expect(page.getByTestId('pause-menu')).toHaveCount(0);

  await page.keyboard.press('Escape');
  await expect(page.getByTestId('tool-panel')).toHaveCount(0);

  await page.keyboard.press('Escape');
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  await page.getByTestId('pause-resume').click();
  await expect(page.getByTestId('pause-menu')).toHaveCount(0);
});

test('hover preview shows green and red tiles with a reason before any click', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await startCity(page);
  await openTool(page, 'housing');
  // Since P-3.5 the Housing panel is the Buildings panel and arms its first card on opening, so the
  // hover footprint is live straight away.
  await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'housing');
  await expect(page.getByTestId('place-card-cottage')).toHaveAttribute('aria-pressed', 'true');

  // Phase 1 world: hover a known open cell, a river cell and a scenery building.
  const label = page.getByTestId('preview-label');
  let sawGreen = false;
  let sawRed = false;
  let redText = '';
  const cells = await page.evaluate(() => {
    const world = (window as unknown as {
      __terra: {
        world: {
          size: number;
          start: { x: number; z: number };
          scenery: Array<{ x: number; z: number }>;
          isWater: (x: number, z: number) => boolean;
          occupantAt: (x: number, z: number) => unknown;
        };
      };
    }).__terra.world;
    let water = { x: 0, z: 0 };
    for (let x = 0; x < world.size; x += 1) {
      if (world.isWater(x, world.start.z)) {
        water = { x, z: world.start.z };
        break;
      }
    }
    // The place tool's default footprint is 2×2, so the "green" cell must have clear ground around it.
    const clear = (x: number, z: number) => {
      for (let dz = 0; dz < 2; dz += 1) {
        for (let dx = 0; dx < 2; dx += 1) {
          const cx = x + dx;
          const cz = z + dz;
          if (cx >= world.size || cz >= world.size) return false;
          if (world.isWater(cx, cz) || world.occupantAt(cx, cz)) return false;
        }
      }
      return true;
    };
    let free = { x: world.start.x, z: world.start.z };
    for (let z = 2; z < world.size - 2 && !clear(free.x, free.z); z += 1) {
      for (let x = 2; x < world.size - 2; x += 1) {
        if (clear(x, z)) {
          free = { x, z };
          break;
        }
      }
    }
    return [free, water, world.scenery[0]];
  });
  for (const cell of cells) {
    await centerOn(page, cell.x, cell.z);
    const point = await cellPoint(page, cell.x, cell.z);
    await page.mouse.move(point.x - 2, point.y - 2);
    await page.mouse.move(point.x, point.y);
    await expect(label).toBeVisible();
    const allowed = await label.getAttribute('data-allowed');
    if (allowed === 'true') sawGreen = true;
    if (allowed === 'false') {
      sawRed = true;
      redText = (await label.textContent()) ?? '';
    }
  }

  expect(sawGreen, 'expected a green allowed tile').toBe(true);
  expect(sawRed, 'expected a red blocked tile').toBe(true);
  expect(redText.trim().length).toBeGreaterThan(0);
  expect(redText).not.toContain('{');
  expect(redText).not.toContain('scenery.');
  expect(redText).not.toContain('map.');
  expect(errors).toEqual([]);
});

test('no missing translation keys or console errors (en)', async ({ page }) => {
  const missing: string[] = [];
  const errors: string[] = [];
  page.on('console', (message) => {
    const text = message.text();
    if (message.type() === 'error') errors.push(text);
    if (text.includes('[i18n]')) missing.push(text);
  });
  await startCity(page);

  for (const category of categoryList) {
    await openTool(page, category.id);
  }

  expect(missing).toEqual([]);
  expect(errors).toEqual([]);
});

test('speed buttons switch the game speed', async ({ page }) => {
  await startCity(page);
  await setSpeed(page, 2);
  await expect(page.getByTestId('speed-pill')).toHaveAttribute('data-speed', '2');
  await page.getByTestId('speed-pause').click();
  await expect(page.getByTestId('speed-pause')).toHaveAttribute('aria-pressed', 'true');
});

test('title screen and city at 375 px do not clip the page', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/');
  await expect(page.getByTestId('new-city')).toHaveText('New City');
  const cardFits = await page.locator('.title-card').evaluate((node) => node.scrollWidth <= node.clientWidth + 1);
  expect(cardFits).toBe(true);
  await startCity(page);
  const pageFits = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth + 1,
  );
  expect(pageFits).toBe(true);
});

test('at 375 px the tool wheel folds away, and every tool is in sight when it opens', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await startCity(page);
  await expect(page.locator('.wheel-button')).toHaveCount(0);
  await page.getByTestId('wheel-toggle').click();
  await expect(page.locator('.wheel-button')).toHaveCount(7);
  await page.waitForTimeout(400);
  // Bulldoze and Districts used to be scrolled out of sight (play-test 2026-12-27).
  const outside = await page
    .locator('.wheel-button')
    .evaluateAll((nodes) => nodes.filter((node) => node.getBoundingClientRect().right > window.innerWidth || node.getBoundingClientRect().left < 0).length);
  expect(outside).toBe(0);
});
