import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity, foldGuide } from './helpers';

type Hook = {
  world: { start: { x: number; z: number } };
  zonesShown: () => boolean;
  frame: (x: number, y: number, w: number, h: number) => { mean: number; max: number };
};
const zonesShown = (page: Page) => page.evaluate(() => (window as unknown as { __terra: Hook }).__terra.zonesShown());

for (const quality of ['high', 'low'] as const) {
  for (const width of [1440, 375]) {
    test(`zone colours show only with the Zones tool, on ${quality} at ${width} px`, async ({ page }) => {
      test.setTimeout(90_000);
      const errors = collectErrors(page);
      await page.setViewportSize({ width, height: 800 });
      await startCity(page, { mode: 'sandbox', path: `/?quality=${quality}` });
      await page.getByTestId('speed-pause').click();
      await expect.poll(() => zonesShown(page)).toBe(false);

      await page.keyboard.press('z');
      await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'zones');
      await expect.poll(() => zonesShown(page)).toBe(true);
      await page.getByTestId('zone-card-homes').click();
      await expect.poll(() => zonesShown(page)).toBe(true);

      // Esc puts the card down, then closes the panel.
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('tool-panel')).toHaveCount(0);
      await expect.poll(() => zonesShown(page)).toBe(false);

      // Another tool does not bring them back.
      await page.keyboard.press('t');
      await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'roads');
      expect(await zonesShown(page)).toBe(false);
      expect(errors).toEqual([]);
    });
  }
}

test('the picture is drawn close by, far away and after a resize', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1200, height: 800 });
  await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
  await page.getByTestId('speed-pause').click();
  const start = await page.evaluate(() => (window as unknown as { __terra: Hook }).__terra.world.start);
  const brightness = () => page.evaluate(() => (window as unknown as { __terra: Hook }).__terra.frame(300, 200, 400, 300).mean);
  // 575 metres is in the middle of the fade; beyond 700 the shade is left out.
  const seen: number[] = [];
  for (const zoom of [60, 300, 575, 900]) {
    await centerOn(page, start.x, start.z, zoom, 0);
    seen.push(await brightness());
  }
  await page.setViewportSize({ width: 700, height: 900 });
  await centerOn(page, start.x, start.z, 300, 0);
  seen.push(await page.evaluate(() => (window as unknown as { __terra: Hook }).__terra.frame(100, 200, 400, 300).mean));
  for (const mean of seen) {
    expect(mean).toBeGreaterThan(70);
    expect(mean).toBeLessThan(210);
  }
  expect(await cellPoint(page, start.x, start.z)).toBeTruthy();
  expect(errors).toEqual([]);
});

for (const quality of ['high', 'low'] as const) {
  test(`bushes make room for a road and come back with undo, on ${quality}`, async ({ page }) => {
    test.setTimeout(90_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', path: `/?quality=${quality}` });
    await page.getByTestId('speed-pause').click();
    const start = await page.evaluate(() => (window as unknown as { __terra: Hook }).__terra.world.start);
    // The road is drawn on open ground, clear of the bars, the panel and the guide.
    await foldGuide(page);
    await centerOn(page, start.x + 4, start.z + 4, 130, 0.3);
    const small = () =>
      page.evaluate(() => {
        const at = (window as unknown as { __terra: { motion: () => Record<string, number> } }).__terra.motion();
        return at.bushes + at.flowers + at.tufts;
      });
    await expect.poll(small).toBeGreaterThan(10);
    await page.waitForTimeout(300);
    const before = await small();

    await page.keyboard.press('t');
    await page.getByTestId('road-card-street').click();
    const from = await cellPoint(page, start.x + 3, start.z + 4);
    const to = await cellPoint(page, start.x + 11, start.z + 4);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 });
    await page.mouse.move(to.x, to.y, { steps: 5 });
    await page.mouse.up();
    await expect.poll(small).toBeLessThan(before);
    await page.getByTestId('undo').click();
    await expect.poll(small).toBe(before);
    expect(errors).toEqual([]);
  });
}

for (const [quality, width] of [['high', 1440], ['low', 375]] as const) {
  test(`cars drive in the street and stand in the car parks, on ${quality} at ${width} px`, async ({ page }) => {
    test.setTimeout(90_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width, height: 900 });
    await startCity(page, { mode: 'sandbox', path: `/?quality=${quality}` });
    const start = await page.evaluate(() => (window as unknown as { __terra: Hook }).__terra.world.start);
    await page.evaluate(({ x, z }) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { world } = (window as any).__terra;
      for (let i = -10; i <= 10; i += 1) world.addRoadCell(x + i, z);
      for (let i = -9; i <= 9; i += 3) {
        const cells = [0, 1, 2].flatMap((dx) => [1, 2, 3, 4].map((dz) => ({ x: x + i + dx, z: z + dz })));
        const id = `cars${i}`;
        world.buildings = [...world.buildings, { id, typeId: 'shops', densityId: 'low', cardId: null, state: 'built', front: 'N', x0: x + i, x1: x + i + 2, z0: z + 1, z1: z + 4, cells, floors: 1, level: 1, daysLeft: 0, residents: 0, jobs: 4 }];
      }
      world.touchBuildings();
    }, start);
    await centerOn(page, start.x, start.z + 1, 90, 0);
    const seen = () => page.evaluate(() => (window as unknown as { __terra: { motion: () => Record<string, number> } }).__terra.motion());
    await expect.poll(async () => (await seen()).parked, { timeout: 15_000 }).toBeGreaterThan(0);
    await expect.poll(async () => (await seen()).vehicles, { timeout: 30_000 }).toBeGreaterThan(0);
    await centerOn(page, start.x, start.z, 2500, 0);
    await expect.poll(async () => (await seen()).parked).toBe(0);
    expect(errors).toEqual([]);
  });
}

for (const [quality, width] of [['high', 1440], ['low', 375]] as const) {
  test(`a tree-lined street grows its trees, loses them with undo and gets them back, on ${quality} at ${width} px`, async ({ page }) => {
    test.setTimeout(90_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width, height: 900 });
    await startCity(page, { mode: 'sandbox', path: `/?quality=${quality}` });
    await page.getByTestId('speed-pause').click();
    const reach = width < 500 ? 4 : 8;
    // Dry, level ground: a bridge has no trees, and this map is a new one every time.
    const start = await page.evaluate((reach) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { world } = (window as any).__terra;
      for (let far = 0; far < 60; far += 1) {
        for (const z of [world.start.z - far, world.start.z + far]) {
          for (let x = world.start.x - 40; x < world.start.x + 40; x += 1) {
            let free = true;
            for (let i = -reach - 1; i <= reach + 1 && free; i += 1) {
              for (let k = -1; k <= 1 && free; k += 1) free = !world.isWater(x + i, z + k) && !world.occupantAt(x + i, z + k) && !world.roadCells.has((z + k) * world.size + x + i) && world.slopePercent(x + i, z + k) < 4;
            }
            if (free) return { x, z };
          }
        }
      }
      throw new Error('no level ground');
    }, reach);
    await centerOn(page, start.x, start.z, 200, 0.3);
    const trees = () => page.evaluate(() => (window as unknown as { __terra: { motion: () => Record<string, number> } }).__terra.motion().street);
    expect(await trees()).toBe(0);

    await page.keyboard.press('t');
    await page.getByTestId('road-tab-curbside').click();
    await page.getByTestId('road-card-curbTrees').click();
    const from = await cellPoint(page, start.x - reach, start.z);
    const to = await cellPoint(page, start.x + reach, start.z);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 });
    await page.mouse.move(to.x, to.y, { steps: 5 });
    await page.mouse.up();
    await expect.poll(trees).toBeGreaterThan(3);
    const grown = await trees();
    await page.keyboard.press('Escape');
    await page.keyboard.press('ControlOrMeta+z');
    await expect.poll(trees).toBe(0);
    await page.keyboard.press('ControlOrMeta+y');
    await expect.poll(trees).toBe(grown);
    expect(errors).toEqual([]);
  });
}
