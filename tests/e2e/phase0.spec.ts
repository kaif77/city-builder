import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const categories = JSON.parse(
  readFileSync(new URL('../../src/data/categories.json', import.meta.url), 'utf8'),
) as Array<{ id: string; labelKey: string; hotkey: string | null }>;
const hotkeys = JSON.parse(
  readFileSync(new URL('../../src/data/hotkeys.json', import.meta.url), 'utf8'),
) as { keys: Record<string, string> };

const categoryList = categories;
const keyMap = hotkeys.keys;

async function startCity(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByTestId('new-city').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
  await expect(page.locator('[data-testid="city-canvas"] canvas')).toBeVisible();
}

test('title screen, New City and language switch', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/');
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await expect(page.getByTestId('new-city')).toHaveText('New City');

  await page.getByTestId('lang-si').click();
  await expect(page.getByTestId('new-city')).toHaveText('නව නගරයක්');
  await page.getByTestId('lang-ta').click();
  await expect(page.getByTestId('new-city')).toHaveText('புதிய நகரம்');
  await page.getByTestId('lang-en').click();

  await page.getByTestId('new-city').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
  expect(errors).toEqual([]);
});

test('every bottom-bar category opens its panel by click', async ({ page }) => {
  await startCity(page);
  for (const category of categoryList) {
    await page.locator(`[data-category="${category.id}"]`).click();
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
  const button = page.locator('[data-category="zones"]');
  await button.click();
  await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'zones');
  await button.click();
  await expect(page.getByTestId('tool-panel')).toHaveCount(0);
  await button.click();
  await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'zones');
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
  await page.locator('[data-category="roads"]').click();
  await page.getByTestId('arm-tool').click();

  const canvas = page.locator('[data-testid="city-canvas"] canvas');
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;

  const label = page.getByTestId('preview-label');
  let sawGreen = false;
  let sawRed = false;
  let redText = '';

  for (let y = box.y + 130; y < box.y + box.height * 0.68 && !(sawGreen && sawRed); y += 34) {
    for (let x = box.x + 30; x < box.x + box.width - 30 && !(sawGreen && sawRed); x += 34) {
      await page.mouse.move(x, y);
      if ((await label.count()) === 0) continue;
      const allowed = await label.getAttribute('data-allowed');
      if (allowed === 'true') sawGreen = true;
      if (allowed === 'false') {
        sawRed = true;
        redText = (await label.textContent()) ?? '';
      }
    }
  }

  expect(sawGreen, 'expected a green allowed tile').toBe(true);
  expect(sawRed, 'expected a red blocked tile').toBe(true);
  expect(redText.trim().length).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

for (const language of ['en', 'si', 'ta'] as const) {
  test(`no missing translation keys or console errors (${language})`, async ({ page }) => {
    const missing: string[] = [];
    const errors: string[] = [];
    page.on('console', (message) => {
      const text = message.text();
      if (message.type() === 'error') errors.push(text);
      if (text.includes('[i18n]')) missing.push(text);
    });
    await page.goto('/');
    if (language !== 'en') await page.getByTestId(`lang-${language}`).click();
    await page.getByTestId('new-city').click();
    await expect(page.getByTestId('game-screen')).toBeVisible();

    for (const category of categoryList) {
      await page.locator(`[data-category="${category.id}"]`).click();
    }

    expect(missing).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('speed buttons switch the game speed', async ({ page }) => {
  await startCity(page);
  await page.getByTestId('speed-2').click();
  await expect(page.getByTestId('speed-2')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('speed-pause').click();
  await expect(page.getByTestId('speed-pause')).toHaveAttribute('aria-pressed', 'true');
});

test('Tamil text at 375 px wraps without clipping the page', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/');
  await page.getByTestId('lang-ta').click();
  await expect(page.getByTestId('new-city')).toHaveText('புதிய நகரம்');
  const cardFits = await page.locator('.title-card').evaluate((node) => node.scrollWidth <= node.clientWidth + 1);
  expect(cardFits).toBe(true);
  await page.getByTestId('new-city').click();
  await expect(page.getByTestId('game-screen')).toBeVisible();
  const pageFits = await page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth + 1,
  );
  expect(pageFits).toBe(true);
});

test('at 375 px the bottom bar labels hide and the bar scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await startCity(page);
  const firstLabel = page.locator('.category-label').first();
  await expect(firstLabel).toBeHidden();
  const overflowing = await page.locator('.bottom-bar').evaluate((node) => node.scrollWidth > node.clientWidth);
  expect(overflowing).toBe(true);
});
