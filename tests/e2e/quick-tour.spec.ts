import { expect, test, type Page } from '@playwright/test';
import { collectErrors, menuItem } from './helpers';

/** The quick tour of the screen (tutorial.md §22), as a player who has never been here. */
test.use({ storageState: { cookies: [], origins: [] } });

async function newCity(page: Page) {
  await page.getByTestId('new-city').click();
  await page.getByTestId('wizard-next').click();
  await page.getByTestId('wizard-next').click();
  await page.getByTestId('wizard-build').click();
  await expect(page.getByTestId('game-screen')).toBeVisible({ timeout: 30_000 });
}
const tour = (page: Page) => page.getByTestId('quick-tour');
const minute = (page: Page) => page.getByTestId('clock-value').textContent();

for (const size of [{ width: 1440, height: 900 }, { width: 1280, height: 640 }, { width: 375, height: 740 }]) {
  test(`seven cards beside the things they are about, then June Pell's steps (${size.width} px)`, async ({ page }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await page.setViewportSize(size);
    await page.goto('/');
    await newCity(page);
    await expect(tour(page)).toBeVisible();
    await expect(page.getByTestId('tutorial-card')).toHaveCount(0);
    for (const [index, id] of ['welcome', 'money', 'rings', 'wheel', 'time', 'news', 'signs'].entries()) {
      await expect(tour(page)).toHaveAttribute('data-stop', id);
      await page.waitForTimeout(450);
      const card = (await page.getByTestId('tour-card').boundingBox())!;
      expect(card.x).toBeGreaterThanOrEqual(0);
      expect(card.x + card.width).toBeLessThanOrEqual(size.width);
      expect(card.y).toBeGreaterThanOrEqual(0);
      expect(card.y + card.height).toBeLessThanOrEqual(size.height);
      const light = page.getByTestId('tour-light');
      const points = index > 0 && index < 6;
      await expect(light).toHaveCount(points ? 1 : 0);
      if (points) {
        const lit = (await light.boundingBox())!;
        expect(card.x < lit.x + lit.width && card.x + card.width > lit.x && card.y < lit.y + lit.height && card.y + card.height > lit.y).toBe(false);
      }
      for (const button of await page.locator('.tour-actions button').all()) {
        const box = (await button.boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeLessThan(56); // its words stay on one line
        expect(box.x + box.width).toBeLessThanOrEqual(card.x + card.width);
      }
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/tour-${size.width}-${id}.png` });
      await page.getByTestId('tour-next').click();
    }
    await expect(tour(page)).toHaveCount(0);
    await expect(page.getByTestId('tutorial-card')).toHaveAttribute('data-step', 'look');
    expect(errors).toEqual([]);
  });
}

test('Skip ends it for good, a saved city never opens it, and Settings brings it back', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await newCity(page);
  await page.getByTestId('tour-skip').click();
  await expect(tour(page)).toHaveCount(0);
  await expect(page.getByTestId('tutorial-card')).toBeVisible();

  // Again from Settings, at once; the city waits while it is open.
  await page.getByTestId('speed-pill').click();
  await menuItem(page, 'menu-button');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByTestId('settings-tour').click();
  await expect(tour(page)).toHaveAttribute('data-stop', 'welcome');
  await expect(page.getByTestId('settings-modal')).toHaveCount(0);
  const before = await minute(page);
  await page.keyboard.press('t');
  await page.mouse.click(500, 500);
  await page.waitForTimeout(1500);
  expect(await minute(page)).toBe(before);
  await expect(page.locator('[data-panel="roads"]')).toHaveCount(0);
  await page.keyboard.press('ArrowRight');
  await expect(tour(page)).toHaveAttribute('data-stop', 'money');
  // The card moves along with the window.
  await page.setViewportSize({ width: 375, height: 740 });
  await expect.poll(async () => { const box = (await page.getByTestId('tour-card').boundingBox())!; return box.x >= 0 && box.x + box.width <= 375; }).toBe(true);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.keyboard.press('Escape');
  await expect(tour(page)).toHaveCount(0);
  await expect(page.getByTestId('pause-menu')).toHaveCount(0);
  await expect.poll(() => minute(page)).not.toBe(before);

  // Another new city: not again.
  await menuItem(page, 'save-button');
  await expect(page.locator('.toast').filter({ hasText: 'Saved' }).first()).toBeVisible();
  await page.goto('/');
  await newCity(page);
  await expect(page.getByTestId('tutorial-card')).toBeVisible();
  await expect(tour(page)).toHaveCount(0);

  // Asked for on the title screen: not in a saved city, but in the next new one.
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByTestId('settings-tour').click();
  await expect(page.getByTestId('settings-tour-asked')).toBeVisible();
  await page.getByTestId('settings-close').click();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByTestId('game-screen')).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  await expect(tour(page)).toHaveCount(0);
  await page.goto('/');
  await newCity(page);
  await expect(tour(page)).toBeVisible();
  expect(errors).toEqual([]);
});
