import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity } from './helpers';

/** What the December 2026 play-test found and fixed: `docs/reviews/play-test-2026-12-27.md`. */

type Hook = {
  world: {
    size: number;
    start: { x: number; z: number };
    roadCells: Set<number>;
    utilities: Array<{ x0: number; z0: number; state: string; daysLeft: number }>;
    cellFromIndex: (index: number) => { x: number; z: number };
    occupantAt: (x: number, z: number) => unknown;
    isWater: (x: number, z: number) => boolean;
    slopePercent: (x: number, z: number) => number;
    touchUtilities: () => void;
  };
  motion: () => { spinners: number; spin: number };
  project: (x: number, z: number) => { x: number; y: number };
};

/** A free 2 × 2 spot with its long side on the street a new city starts with. */
const besideRoad = (page: Page) =>
  page.evaluate(() => {
    const { world } = (window as unknown as { __terra: Hook }).__terra;
    for (const index of [...world.roadCells].reverse()) {
      const road = world.cellFromIndex(index);
      const cells = [0, 1].flatMap((dx) => [1, 2].map((dz) => ({ x: road.x + dx, z: road.z + dz })));
      const free = cells.every(
        ({ x, z }) =>
          x > 8 && z > 8 && x < world.size - 8 && z < world.size - 8 &&
          !world.occupantAt(x, z) && !world.isWater(x, z) &&
          !world.roadCells.has(z * world.size + x) && world.slopePercent(x, z) < 4,
      );
      if (free) return { x: road.x, z: road.z + 1 };
    }
    return null;
  });

const mapPoint = (page: Page) =>
  page.evaluate(() => {
    const hook = (window as unknown as { __terra: Hook }).__terra;
    return hook.project(hook.world.start.x, hook.world.start.z);
  });

const motion = (page: Page) => page.evaluate(() => (window as unknown as { __terra: Hook }).__terra.motion());

/** Place a wind turbine beside the starting street and let its construction finish. */
async function turbine(page: Page) {
  const at = await besideRoad(page);
  if (!at) throw new Error('no free spot beside the street');
  await centerOn(page, at.x, at.z, 260, 0.3);
  await page.locator('[data-category="utilities"]').click();
  await page.getByTestId('utility-card-windTurbine').click();
  const spot = await cellPoint(page, at.x, at.z);
  await page.mouse.move(spot.x - 2, spot.y);
  await page.mouse.move(spot.x, spot.y);
  await expect(page.getByTestId('preview-label')).toHaveAttribute('data-allowed', 'true');
  await page.mouse.click(spot.x, spot.y);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.evaluate(() => {
    const { world } = (window as unknown as { __terra: Hook }).__terra;
    for (const record of world.utilities) Object.assign(record, { state: 'running', daysLeft: 0 });
    world.touchUtilities();
  });
  return at;
}

test.describe('play-test fixes', () => {
  for (const reduced of [false, true]) {
    test(`a running wind turbine ${reduced ? 'stands still with reduced motion' : 'turns'}`, async ({ page }) => {
      test.setTimeout(90_000);
      const errors = collectErrors(page);
      await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
      await startCity(page, { mode: 'sandbox', path: '/?quality=high', keepStartingRoad: true });
      await turbine(page);
      await expect.poll(async () => (await motion(page)).spinners).toBeGreaterThan(0);
      const before = (await motion(page)).spin;
      await page.waitForTimeout(700);
      const after = (await motion(page)).spin;
      if (reduced) expect(after).toBe(before);
      else expect(after).not.toBe(before);
      expect(errors).toEqual([]);
    });
  }

  test('the bulldozer names a power plant, asks first, and one undo brings it back', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', path: '/?quality=high', keepStartingRoad: true });
    await page.getByTestId('speed-pause').click();
    const at = await turbine(page);
    const count = () => page.evaluate(() => (window as unknown as { __terra: Hook }).__terra.world.utilities.length);
    expect(await count()).toBe(1);
    await page.keyboard.press('b');
    const spot = await cellPoint(page, at.x, at.z);
    await page.mouse.move(spot.x - 2, spot.y);
    await page.mouse.move(spot.x, spot.y);
    await expect(page.getByTestId('preview-label')).toContainText('Wind turbine');
    await page.mouse.click(spot.x, spot.y);
    expect(await count()).toBe(1);
    await page.getByTestId('bulldoze-confirm').click();
    expect(await count()).toBe(0);
    await page.keyboard.press('Control+z');
    expect(await count()).toBe(1);
    expect(errors).toEqual([]);
  });

  test('changing the graphics keeps the camera where the player left it', async ({ page }) => {
    test.setTimeout(90_000);
    await startCity(page, { mode: 'sandbox', keepStartingRoad: true });
    const start = await page.evaluate(() => (window as unknown as { __terra: Hook }).__terra.world.start);
    await centerOn(page, start.x - 12, start.z + 9, 210, 0);
    const before = await mapPoint(page);
    const quality = page.locator('[data-quality]');
    await page.keyboard.press('Escape');
    await page.getByTestId('pause-menu').getByRole('button', { name: 'Settings' }).click();
    await page.getByTestId('settings-graphics-low').click();
    await expect(quality).toHaveAttribute('data-quality', 'low');
    await expect.poll(async () => Math.round((await mapPoint(page)).x)).toBe(Math.round(before.x));
    expect(Math.round((await mapPoint(page)).y)).toBe(Math.round(before.y));
  });

  test('shortcuts and open dialogs never scroll the map', async ({ page }) => {
    await startCity(page, { mode: 'sandbox', keepStartingRoad: true });
    await page.waitForTimeout(400);
    const before = await mapPoint(page);
    // macOS never reports the S coming back up while Cmd is held.
    await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', metaKey: true, bubbles: true })));
    await page.waitForTimeout(400);
    expect(await mapPoint(page)).toEqual(before);
    await page.getByTestId('drive-button').click();
    await expect(page.getByTestId('car-sedan')).toBeVisible();
    await page.keyboard.down('w');
    await page.waitForTimeout(400);
    await page.keyboard.up('w');
    expect(await mapPoint(page)).toEqual(before);
  });

  for (const width of [1280, 1440]) {
    test(`the top bar fits a ${width} px screen, and a selected tab stays readable under the pointer`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await startCity(page, { mode: 'classic', name: 'A Rather Long Name' });
      const over = await page.evaluate(() => {
        const bar = document.querySelector('.topbar')!;
        return bar.scrollWidth - bar.clientWidth;
      });
      expect(over).toBeLessThanOrEqual(0);
      await page.getByTestId('money').click();
      await page.getByTestId('budget-tab-funding').click();
      await page.waitForTimeout(300);
      const colours = await page.getByTestId('budget-tab-funding').evaluate((element) => {
        const style = getComputedStyle(element);
        return [style.color, style.backgroundColor];
      });
      expect(colours).toEqual(['rgb(255, 255, 255)', 'rgb(47, 143, 87)']);
    });
  }

  test('a locked bus stop says how many residents it needs', async ({ page }) => {
    await startCity(page, { mode: 'classic', keepStartingRoad: true });
    await page.locator('[data-category="transport"]').click();
    await page.getByTestId('transport-place-stop').click();
    const start = await page.evaluate(() => (window as unknown as { __terra: Hook }).__terra.world.start);
    await centerOn(page, start.x, start.z, 260, 0.4);
    const spot = await cellPoint(page, start.x, start.z);
    await page.mouse.move(spot.x - 2, spot.y);
    await page.mouse.move(spot.x, spot.y);
    await expect(page.getByTestId('preview-label')).toContainText('Unlocks at 1000 residents');
  });
});
