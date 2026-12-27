import { expect, test } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity } from './helpers';

/** The browser side of `docs/plans/GAME_IMPROVEMENT_PLAN.md` (2026-12-27). */

test('Save, main menu and Continue make one loop, and nothing asks to save twice', async ({ page }) => {
  const errors = collectErrors(page);
  await startCity(page);
  const name = await page.getByTestId('city-name').textContent();
  await page.getByTestId('speed-pause').click();
  await page.getByTestId('save-button').click();
  await expect(page.locator('.toast')).toContainText('Saved');
  await page.getByTestId('menu-button').click();
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  await page.getByTestId('pause-main-menu').click();
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await page.getByTestId('title-continue').click();
  await expect(page.getByTestId('game-screen')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('city-name')).toHaveText(name ?? '');
  expect(errors).toEqual([]);
});

for (const width of [1012, 1280, 375]) {
  test(`every tool and the Menu button fit at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await startCity(page);
    await expect(page.getByTestId('menu-button')).toBeInViewport({ ratio: 1 });
    for (const tool of await page.locator('.bottom-bar .category').all()) await expect(tool).toBeInViewport({ ratio: 1 });
  });
}

test('Approval opens its reasons, and another panel puts the card away', async ({ page }) => {
  await startCity(page);
  await page.getByTestId('approval').click();
  await expect(page.locator('[data-panel="approval"]')).toContainText('Nobody lives here yet');
  await page.getByTestId('money').click();
  await expect(page.locator('[data-panel="approval"]')).toHaveCount(0);
});

test('the spot just built on stays quiet until the pointer moves, then a taken spot is red', async ({ page }) => {
  await startCity(page);
  const spot = await page.evaluate(() => {
    const { world } = (window as unknown as { __terra: { world: {
      size: number; start: { x: number; z: number }; roadCells: Set<number>;
      occupantAt: (x: number, z: number) => unknown; isWater: (x: number, z: number) => boolean; slopePercent: (x: number, z: number) => number;
    } } }).__terra;
    for (let ring = 4; ring < 40; ring += 1) {
      const x = world.start.x + ring;
      const z = world.start.z + ring;
      const free = [0, 1, 2, 3].every((dx) => [0, 1, 2, 3].every((dz) =>
        !world.occupantAt(x + dx, z + dz) && !world.isWater(x + dx, z + dz) &&
        !world.roadCells.has((z + dz) * world.size + x + dx) && world.slopePercent(x + dx, z + dz) < 8));
      if (free) return { x, z };
    }
    return null;
  });
  if (!spot) throw new Error('no free spot');
  await centerOn(page, spot.x, spot.z, 230, 0.36);
  await page.locator('[data-category="housing"]').click();
  await page.getByTestId('place-card-cottage').click();
  const at = await cellPoint(page, spot.x, spot.z);
  await page.mouse.move(at.x, at.y);
  const pill = page.locator('.preview-label');
  await expect(pill).toBeVisible();
  await page.mouse.click(at.x, at.y);
  await expect(page.locator('.toast')).toContainText('placed');
  await expect(pill).toHaveCount(0);
  const away = await cellPoint(page, spot.x + 3, spot.z + 3);
  await page.mouse.move(away.x, away.y);
  await page.mouse.move(at.x, at.y);
  await expect(pill).toContainText('Blocked by');
});
