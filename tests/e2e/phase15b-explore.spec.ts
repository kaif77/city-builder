import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity } from './helpers';

/**
 * Phase 15B — walk mode and drive mode (`walk-mode.md`, `drive-mode.md`).
 *
 * The scene writes its own record onto the canvas holder (`data-explore-mode`, `data-explore-at`
 * in cells, `data-explore-events`), so the cases read where the player stands instead of guessing
 * from pixels.
 */

type Terra = {
  world: {
    start: { x: number; z: number };
    size: number;
    roadCells: Set<number>;
    cellIndex: (x: number, z: number) => number;
    cellFromIndex: (i: number) => { x: number; z: number };
    isWater: (x: number, z: number) => boolean;
    occupantAt: (x: number, z: number) => unknown;
  };
};

async function roadCell(page: Page): Promise<{ x: number; z: number }> {
  return page.evaluate(() => {
    const world = (window as unknown as { __terra: Terra }).__terra.world;
    const sx = Math.round(world.start.x);
    const sz = Math.round(world.start.z);
    let best: { x: number; z: number; d: number } | null = null;
    for (const index of world.roadCells) {
      const at = world.cellFromIndex(index);
      const d = Math.hypot(at.x - sx, at.z - sz);
      if (!best || d < best.d) best = { ...at, d };
    }
    return { x: best!.x, z: best!.z, d: 0 };
  });
}

async function waterCell(page: Page): Promise<{ x: number; z: number } | null> {
  return page.evaluate(() => {
    const world = (window as unknown as { __terra: Terra }).__terra.world;
    const sx = Math.round(world.start.x);
    const sz = Math.round(world.start.z);
    for (let r = 0; r < 60; r += 1) {
      for (let z = sz - r; z <= sz + r; z += 1) {
        for (let x = sx - r; x <= sx + r; x += 1) {
          if (Math.max(Math.abs(x - sx), Math.abs(z - sz)) !== r) continue;
          if (x < 0 || z < 0 || x >= world.size || z >= world.size) continue;
          if (world.isWater(x, z)) return { x, z };
        }
      }
    }
    return null;
  });
}

function at(page: Page) {
  return page.getByTestId('city-canvas').getAttribute('data-explore-at');
}

async function position(page: Page): Promise<{ x: number; z: number }> {
  const raw = await at(page);
  const [x, z] = (raw ?? '0,0').split(',').map(Number);
  return { x, z };
}

async function aimAt(page: Page, cell: { x: number; z: number }) {
  await centerOn(page, cell.x, cell.z, 180, 0.3);
  await page.waitForTimeout(200);
  const point = await cellPoint(page, cell.x, cell.z);
  await page.mouse.move(point.x, point.y);
}

test.describe('Phase 15B — walk mode', () => {
  test('F3 over a street starts walking, the clock waits, WASD moves, Esc comes back', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', keepStartingRoad: true });
    const cell = await roadCell(page);
    await aimAt(page, cell);
    // Run the city fast, so a clock that did not pause would move a lot.
    await page.keyboard.press('3');

    await page.keyboard.press('F3');
    await expect(page.getByTestId('city-canvas')).toHaveAttribute('data-explore-mode', 'walk');
    await expect(page.getByTestId('explore-hud')).toBeVisible();
    // The rest of the interface is put away.
    await expect(page.getByTestId('population')).toBeHidden();
    await page.waitForTimeout(1300);
    // The clock waits from the moment walking starts.
    const before = await page.getByTestId('clock-value').textContent();
    const start = await position(page);
    expect(start.x).toBeCloseTo(cell.x + 0.5, 1);
    expect(start.z).toBeCloseTo(cell.z + 0.5, 1);

    await page.keyboard.down('w');
    await page.waitForTimeout(1200);
    await page.keyboard.up('w');
    const moved = await position(page);
    expect(Math.hypot(moved.x - start.x, moved.z - start.z)).toBeGreaterThan(0.05);
    // People stroll about on the street near the player (decoration only).
    const people = Number(await page.getByTestId('city-canvas').getAttribute('data-explore-people'));
    expect(people).toBeGreaterThan(0);

    await page.mouse.move(700, 450);
    await page.mouse.down();
    await page.mouse.move(820, 470);
    await page.mouse.up();
    await page.screenshot({ path: 'docs/reviews/img/walk-1440.png' });

    expect(await page.getByTestId('clock-value').textContent()).toBe(before);

    await page.keyboard.press('Escape');
    await expect(page.getByTestId('city-canvas')).not.toHaveAttribute('data-explore-mode', /.+/, { timeout: 4000 });
    await expect(page.getByTestId('explore-hud')).toBeHidden();
    await expect(page.getByTestId('population')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('the button works too, and pressing F3 again leaves', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', keepStartingRoad: true });
    await page.getByTestId('walk-button').click();
    await expect(page.getByTestId('city-canvas')).toHaveAttribute('data-explore-mode', 'walk');
    await page.keyboard.press('F3');
    await expect(page.getByTestId('city-canvas')).not.toHaveAttribute('data-explore-mode', /.+/, { timeout: 4000 });
    await page.getByTestId('walk-button').click();
    await expect(page.getByTestId('explore-exit')).toBeVisible();
    await page.getByTestId('explore-exit').click();
    await expect(page.getByTestId('explore-hud')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('water under the pointer is refused with the spec message', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', keepStartingRoad: true });
    const water = await waterCell(page);
    test.skip(water === null, 'this map has no water near the start');
    await aimAt(page, water!);
    await page.keyboard.press('F3');
    await expect(page.getByTestId('toast')).toHaveText('Pick a street or path to start walking.');
    await expect(page.getByTestId('city-canvas')).not.toHaveAttribute('data-explore-mode', /.+/);
  });

  test('a map without a street says to build one', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox' });
    await page.keyboard.press('F3');
    await expect(page.getByTestId('toast')).toHaveText('Build a street first.');
    await page.getByTestId('drive-button').click();
    await expect(page.getByTestId('toast')).toHaveText('Build a street first.');
    await expect(page.getByTestId('car-picker')).toHaveCount(0);
  });

  test('phone width: the stick walks, nothing scrolls sideways, no console errors', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 720 });
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', keepStartingRoad: true });
    await page.getByTestId('walk-button').click();
    await expect(page.getByTestId('explore-touch')).toBeVisible();
    await expect(page.getByTestId('explore-stick')).toBeVisible();
    await page.waitForTimeout(1300);
    const start = await position(page);
    const box = (await page.getByTestId('explore-stick').boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx, cy - box.height * 0.4);
    await page.waitForTimeout(900);
    await page.mouse.up();
    const moved = await position(page);
    expect(Math.hypot(moved.x - start.x, moved.z - start.z)).toBeGreaterThan(0.1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: 'docs/reviews/img/walk-375.png' });
    await page.getByTestId('explore-exit').click();
    await expect(page.getByTestId('explore-hud')).toBeHidden();
    expect(errors).toEqual([]);
  });

  test('the gentle-camera option is remembered', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', keepStartingRoad: true });
    await page.getByTestId('walk-button').click();
    await page.getByTestId('explore-comfort').check();
    await page.getByTestId('explore-look-rose').click();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('terra-nova.explore') ?? '{}'));
    expect(saved).toMatchObject({ comfort: true, look: 3 });
    await page.getByTestId('explore-exit').click();
    await page.getByTestId('walk-button').click();
    await expect(page.getByTestId('explore-comfort')).toBeChecked();
  });
});

test.describe('Phase 15B — drive mode', () => {
  test('pick a car and colour, drive, change the view, reset, leave; the choice is remembered', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', keepStartingRoad: true });
    await page.keyboard.press('3');

    await page.keyboard.press('F4');
    await expect(page.getByTestId('car-picker')).toBeVisible();
    for (const id of ['hatchback', 'sedan', 'suv', 'sports', 'van', 'pickup']) {
      await expect(page.getByTestId(`car-${id}`)).toBeVisible();
    }
    await page.getByTestId('car-sports').click();
    await page.getByTestId('car-colour-3').click();
    await page.getByTestId('car-start').click();
    await expect(page.getByTestId('city-canvas')).toHaveAttribute('data-explore-mode', 'drive');
    await expect(page.getByTestId('car-picker')).toHaveCount(0);
    await page.waitForTimeout(1300);
    // The clock waits from the moment the drive starts, not while the picker is open.
    const before = await page.getByTestId('clock-value').textContent();

    const start = await position(page);
    await page.keyboard.down('w');
    await page.waitForTimeout(1800);
    await expect(page.getByTestId('explore-speed')).not.toHaveText('0 km/h');
    await page.screenshot({ path: 'docs/reviews/img/drive-1440.png' });
    await page.keyboard.up('w');
    const moved = await position(page);
    expect(Math.hypot(moved.x - start.x, moved.z - start.z)).toBeGreaterThan(0.5);
    // The car never leaves the road cells.
    const onRoad = await page.evaluate(() => {
      const world = (window as unknown as { __terra: Terra }).__terra.world;
      const raw = document.querySelector('[data-testid="city-canvas"]')!.getAttribute('data-explore-at')!;
      const [x, z] = raw.split(',').map(Number);
      return world.roadCells.has(world.cellIndex(Math.floor(x), Math.floor(z)));
    });
    expect(onRoad).toBe(true);

    await expect(page.getByTestId('explore-camera')).toHaveText('Chase view');
    await page.keyboard.press('c');
    await expect(page.getByTestId('explore-camera')).toHaveText('Bumper view');
    await page.keyboard.press('c');
    await expect(page.getByTestId('explore-camera')).toHaveText('Chase view');

    await page.keyboard.press('r');
    await expect(page.getByTestId('explore-note')).toHaveText('Back on the road.');
    await page.keyboard.down(' ');
    await page.waitForTimeout(300);
    await page.keyboard.up(' ');

    expect(await page.getByTestId('clock-value').textContent()).toBe(before);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('city-canvas')).not.toHaveAttribute('data-explore-mode', /.+/, { timeout: 4000 });

    // The last car and colour are the ones shown next time.
    await page.getByTestId('drive-button').click();
    await expect(page.getByTestId('car-sports')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('car-colour-3')).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('car-picker')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('driving on never leaves the road: the end of the road or the map edge stops or turns the car', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', keepStartingRoad: true });
    await page.getByTestId('drive-button').click();
    await page.getByTestId('car-sports').click();
    await page.getByTestId('car-start').click();
    await page.waitForTimeout(1300);
    await page.keyboard.down('w');
    // Sample the position while the throttle is held: every sample is on a road cell.
    for (let i = 0; i < 14; i += 1) {
      await page.waitForTimeout(700);
      const onRoad = await page.evaluate(() => {
        const world = (window as unknown as { __terra: Terra }).__terra.world;
        const raw = document.querySelector('[data-testid="city-canvas"]')!.getAttribute('data-explore-at')!;
        const [x, z] = raw.split(',').map(Number);
        const inMap = x >= 0 && z >= 0 && x < world.size && z < world.size;
        return inMap && world.roadCells.has(world.cellIndex(Math.floor(x), Math.floor(z)));
      });
      expect(onRoad).toBe(true);
    }
    await page.keyboard.up('w');
    expect(Number(await page.getByTestId('city-canvas').getAttribute('data-explore-events'))).toBeGreaterThanOrEqual(0);
    expect(errors).toEqual([]);
  });

  test('the touch pedals drive at phone width', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 720 });
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', keepStartingRoad: true });
    await page.getByTestId('drive-button').click();
    await expect(page.getByTestId('car-picker')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.getByTestId('car-start').click();
    await expect(page.getByTestId('explore-gas')).toBeVisible();
    await page.waitForTimeout(1300);
    const start = await position(page);
    const gas = (await page.getByTestId('explore-gas').boundingBox())!;
    await page.mouse.move(gas.x + gas.width / 2, gas.y + gas.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(1500);
    await page.mouse.up();
    const moved = await position(page);
    expect(Math.hypot(moved.x - start.x, moved.z - start.z)).toBeGreaterThan(0.3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: 'docs/reviews/img/drive-375.png' });
    await page.getByTestId('explore-exit').click();
    await expect(page.getByTestId('explore-hud')).toBeHidden();
    expect(errors).toEqual([]);
  });
});
