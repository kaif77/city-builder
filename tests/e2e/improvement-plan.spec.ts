import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity, openTool, menuItem, openBudget, openApproval } from './helpers';

/** The browser side of `docs/plans/GAME_IMPROVEMENT_PLAN.md` (2026-12-27). */

test('Save, main menu and Continue make one loop, and nothing asks to save twice', async ({ page }) => {
  const errors = collectErrors(page);
  await startCity(page);
  const name = await page.getByTestId('city-name').textContent();
  await page.getByTestId('speed-pause').click();
  await menuItem(page, 'save-button');
  await expect(page.locator('.toast')).toContainText('Saved');
  await menuItem(page, 'menu-button');
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  await page.getByTestId('pause-main-menu').click();
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await page.getByTestId('title-continue').click();
  await expect(page.getByTestId('game-screen')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('city-name')).toHaveText(name ?? '');
  expect(errors).toEqual([]);
});

for (const width of [1012, 1280, 1440, 1720, 375]) {
  test(`every tool group, the menu button and the top bar fit at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await startCity(page);
    await expect(page.getByTestId('more-button')).toBeInViewport({ ratio: 1 });
    const over = await page.locator('.topbar').evaluate((bar) => bar.scrollWidth - bar.clientWidth);
    expect(over).toBeLessThanOrEqual(1);
    if (width === 375) await page.getByTestId('wheel-toggle').click();
    await expect(page.locator('.wheel-button')).toHaveCount(7);
    for (const tool of await page.locator('.wheel-button').all()) await expect(tool).toBeInViewport({ ratio: 1 });
  });
}

test('Approval opens its reasons, and another panel puts the card away', async ({ page }) => {
  await startCity(page);
  await openApproval(page);
  await expect(page.locator('[data-panel="approval"]')).toContainText('Nobody lives here yet');
  await openBudget(page);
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
  await openTool(page, 'housing');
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

type Live = {
  __terra: {
    world: {
      size: number; population: number; roadCells: Set<number>; start: { x: number; z: number };
      cellFromIndex: (index: number) => { x: number; z: number }; occupantAt: (x: number, z: number) => unknown;
      isWater: (x: number, z: number) => boolean; slopePercent: (x: number, z: number) => number; services: unknown[];
    };
    motion: () => { people: number; reach: boolean };
  };
  __terraProgress: { advance: () => unknown };
};

const live = (page: Page) => page.evaluate(() => (window as unknown as Live).__terra.motion());

/** The far end of the street a new city starts with: its last cell, and the way it points over free ground. */
const roadEnd = (page: Page) =>
  page.evaluate(() => {
    const { world } = (window as unknown as Live).__terra;
    const has = (x: number, z: number) => world.roadCells.has(z * world.size + x);
    for (const index of world.roadCells) {
      const { x, z } = world.cellFromIndex(index);
      const around = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => has(x + dx, z + dz));
      if (around.length !== 1 || x < 10 || z < 10 || x > world.size - 10 || z > world.size - 10) continue;
      const [dx, dz] = [-around[0][0], -around[0][1]];
      const next = { x: x + dx, z: z + dz };
      if (!world.occupantAt(next.x, next.z) && !world.isWater(next.x, next.z) && world.slopePercent(next.x, next.z) < 6) return { x, z, next };
    }
    return null;
  });

test('a street grows by one tile from its end, and one undo takes it back', async ({ page }) => {
  await startCity(page, { mode: 'classic', keepStartingRoad: true });
  const end = await roadEnd(page);
  if (!end) throw new Error('no road end');
  await centerOn(page, end.x, end.z, 200, 0.2);
  await page.keyboard.press('t');
  await page.getByTestId('road-card-street').click();
  const roads = () => page.evaluate(() => (window as unknown as Live).__terra.world.roadCells.size);
  const before = await roads();
  const from = await cellPoint(page, end.x, end.z);
  const to = await cellPoint(page, end.next.x, end.next.z);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2);
  await page.mouse.move(to.x, to.y);
  await expect(page.getByTestId('preview-label')).toHaveAttribute('data-allowed', 'true');
  await page.mouse.up();
  expect(await roads()).toBe(before + 1);
  await page.keyboard.press('Control+z');
  expect(await roads()).toBe(before);
});

for (const reduced of [false, true]) {
  test(`people walk the pavements ${reduced ? 'only without reduced motion' : 'near the camera'}`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await startCity(page, { mode: 'classic', keepStartingRoad: true });
    const end = await roadEnd(page);
    if (!end) throw new Error('no road end');
    await page.evaluate(() => ((window as unknown as Live).__terra.world.population = 5000));
    await centerOn(page, end.x, end.z, 180);
    if (reduced) {
      await page.waitForTimeout(800);
      expect((await live(page)).people).toBe(0);
    } else {
      await expect.poll(async () => (await live(page)).people).toBeGreaterThan(3);
      await centerOn(page, end.x, end.z, 600);
      await expect.poll(async () => (await live(page)).people).toBe(0);
    }
    expect(errors).toEqual([]);
  });
}

test('a new clinic lights the streets it reaches, then the glow goes away', async ({ page }) => {
  const errors = collectErrors(page);
  await startCity(page, { mode: 'sandbox', keepStartingRoad: true });
  const spot = await page.evaluate(() => {
    const { world } = (window as unknown as Live).__terra;
    for (const index of world.roadCells) {
      const road = world.cellFromIndex(index);
      for (const dz of [1, -3]) {
        const cells = [0, 1, 2].flatMap((x) => [0, 1, 2].map((z) => ({ x: road.x + x, z: road.z + dz + z })));
        const free = cells.every(({ x, z }) => x > 8 && z > 8 && x < world.size - 8 && z < world.size - 8 && !world.occupantAt(x, z) &&
          !world.roadCells.has(z * world.size + x) && !world.isWater(x, z) && world.slopePercent(x, z) < 4);
        if (free) return { x: road.x, z: road.z + dz };
      }
    }
    return null;
  });
  if (!spot) throw new Error('no free spot');
  await centerOn(page, spot.x, spot.z, 260, 0.3);
  await page.keyboard.press('c');
  await page.getByTestId('service-tab-parks').click();
  await page.getByTestId('service-card-park').click();
  const at = await cellPoint(page, spot.x, spot.z);
  await page.mouse.move(at.x - 2, at.y);
  await page.mouse.move(at.x, at.y);
  await page.mouse.click(at.x, at.y);
  expect(await page.evaluate(() => (window as unknown as Live).__terra.world.services.length)).toBe(1);
  await expect.poll(async () => (await live(page)).reach).toBe(true);
  await page.waitForTimeout(900);
  // The scene once said the glow was on while the road hid it, so look at the picture itself.
  const street = { x: at.x - 60, y: at.y - 60, width: 120, height: 90 };
  const yellow = async () => {
    const shot = (await page.screenshot({ clip: street })).toString('base64');
    return page.evaluate(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      const { data: px } = context.getImageData(0, 0, image.width, image.height);
      let count = 0;
      // The street is grey: much more red than blue on it, with red over green, is the glow.
      for (let i = 0; i < px.length; i += 4) if (px[i] > 120 && px[i] >= px[i + 1] && px[i] - px[i + 2] > 30) count += 1;
      return count;
    }, shot);
  };
  const lit = await yellow();
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/reach.png` });
  await expect.poll(async () => (await live(page)).reach, { timeout: 6000 }).toBe(false);
  expect(lit).toBeGreaterThan((await yellow()) + 300);
  expect(errors).toEqual([]);
});

test('what a city has just earned is announced, and Show me picks it', async ({ page }) => {
  const errors = collectErrors(page);
  await startCity(page, { mode: 'classic' });
  const grow = (people: number) =>
    page.evaluate((count) => {
      const w = window as unknown as Live;
      w.__terra.world.population = count;
      w.__terraProgress.advance();
    }, people);
  await grow(8000);
  // The new stage has its own card first; the news waits behind it.
  await expect(page.getByTestId('now-open')).toHaveCount(0);
  await page.getByTestId('celebration-close').click();
  await expect(page.getByTestId('now-open')).toContainText('more');
  await page.getByTestId('now-open-close').click();
  await expect(page.getByTestId('now-open')).toHaveCount(0);
  await grow(10_000);
  await page.getByTestId('celebration-close').click();
  await page.getByTestId('now-open-close').click();
  // An ordinary day, with no new stage: the card comes by itself.
  await grow(12_000);
  await expect(page.getByTestId('now-open')).toContainText('Now open:');
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/open.png` });
  await page.getByTestId('now-open-show').click();
  await expect(page.getByTestId('now-open')).toHaveCount(0);
  await expect(page.getByTestId('tool-panel')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the Services panel leaves more than half of a laptop screen to the map', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await startCity(page);
  await page.keyboard.press('c');
  const box = await page.getByTestId('tool-panel').boundingBox();
  expect(box!.height).toBeLessThan(400);
});
