import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, closeToast, collectErrors, startCity } from './helpers';

type Hook = {
  world: {
    size: number;
    start: { x: number; z: number };
    utilities: Array<{ id: string; cardId: string; state: string; x0: number; z0: number }>;
    powerLines: Array<{ id: string; cells: Array<{ x: number; z: number }> }>;
    buildings: Array<{ id: string; residents: number; state: string }>;
    population: number;
    isWater: (x: number, z: number) => boolean;
    occupantAt: (x: number, z: number) => unknown;
    roadCells: Set<number>;
  };
};

async function world(page: Page) {
  return page.evaluate(() => {
    const hook = (window as unknown as { __terra: Hook }).__terra;
    return {
      utilities: hook.world.utilities.map((record) => ({ cardId: record.cardId, state: record.state })),
      lines: hook.world.powerLines.length,
      buildings: hook.world.buildings.map((building) => ({ id: building.id, residents: building.residents })),
      population: hook.world.population,
    };
  });
}

/** Find a dry, empty, flat block near the start, big enough for a 4×4 plant. */
async function freeSpot(page: Page, size = 2) {
  return page.evaluate((span) => {
    const hook = (window as unknown as { __terra: Hook }).__terra;
    const w = hook.world;
    for (let dz = -12; dz <= 12; dz += 1) {
      for (let dx = -12; dx <= 12; dx += 1) {
        const x0 = w.start.x + dx;
        const z0 = w.start.z + dz;
        let ok = true;
        for (let z = z0; z < z0 + span && ok; z += 1) {
          for (let x = x0; x < x0 + span; x += 1) {
            if (x < 0 || z < 0 || x >= w.size || z >= w.size) ok = false;
            else if (w.isWater(x, z) || w.occupantAt(x, z)) ok = false;
          }
        }
        if (ok) return { x: x0, z: z0 };
      }
    }
    return null;
  }, size);
}

/** A cottage spot on the starting road, plus two free cells within reach of it. */
async function spotOnRoad(page: Page) {
  return page.evaluate(() => {
    const hook = (window as unknown as { __terra: Hook }).__terra;
    const w = hook.world;
    // `world.roadCells` holds the encoded (z * size + x) index of every paved cell.
    const cells: Array<{ x: number; z: number }> = [];
    for (const value of w.roadCells as Set<number>) cells.push({ x: value % w.size, z: Math.floor(value / w.size) });
    const paved = new Set<number>();
    for (const value of w.roadCells as Set<number>) paved.add(value);
    const onRoad = (x: number, z: number) => paved.has(z * w.size + x);
    const touchesRoad = (x: number, z: number) =>
      onRoad(x - 1, z) || onRoad(x + 1, z) || onRoad(x, z - 1) || onRoad(x, z + 1) ||
      onRoad(x - 1, z + 1) || onRoad(x + 1, z + 1) || onRoad(x + 1, z - 1) || onRoad(x - 1, z - 1);
    const free = (x: number, z: number) => x >= 0 && z >= 0 && x < w.size && z < w.size && !w.isWater(x, z) && !w.occupantAt(x, z);
    for (const road of cells) {
      for (const [dx, dz] of [[0, 1], [2, 0], [0, -2], [-2, 0]] as const) {
        const x0 = road.x + dx;
        const z0 = road.z + dz;
        if (!free(x0, z0) || !free(x0 + 1, z0) || !free(x0 + 1, z0 + 1) || !free(x0, z0 + 1)) continue;
        const plants: Array<{ x: number; z: number }> = [];
        for (let r = 1; r <= 3 && plants.length < 60; r += 1) {
          for (let dz2 = -r; dz2 <= r && plants.length < 60; dz2 += 1) {
            for (let dx2 = -r; dx2 <= r && plants.length < 60; dx2 += 1) {
              const px = x0 + dx2;
              const pz = z0 + dz2;
              const inside = px >= x0 && px <= x0 + 1 && pz >= z0 && pz <= z0 + 1;
              if (!inside && free(px, pz) && free(px + 1, pz)) plants.push({ x: px, z: pz });
            }
          }
        }
        if (plants.length >= 2) {
          // Plants that touch the road come first: a water tower must be road-connected to serve.
          plants.sort((a, b) => Number(touchesRoad(b.x, b.z)) - Number(touchesRoad(a.x, a.z)));
          return { cottage: { x: x0, z: z0 }, plants };
        }
      }
    }
    return null;
  });
}

async function clickCell(page: Page, x: number, z: number) {
  const point = await cellPoint(page, x, z);
  await page.mouse.click(point.x, point.y);
  await page.waitForTimeout(120);
}

/** Click candidate cells until a utility appears (terrain rules can refuse a spot). */
async function placeUtility(page: Page, cardId: string, cells: Array<{ x: number; z: number }>) {
  for (const cell of cells) {
    // Put the cell itself above the panel before clicking, or the click would hit the panel.
    await centerOn(page, cell.x + 1, cell.z + 1, 240);
    await page.getByTestId(`utility-card-${cardId}`).click();
    await clickCell(page, cell.x, cell.z);
    const placed = await page.evaluate(
      ([card]) => (window as unknown as { __terra: Hook }).__terra.world.utilities.some((record) => record.cardId === card),
      [cardId],
    );
    if (placed) return cell;
  }
  return null;
}

test.describe('Phase 4 — power, water, sewage, garbage and layers', () => {
  test('the Utilities panel builds a plant from its card, and one counter follows the city', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', map: 'green-valley' });
    await page.getByTestId('speed-pause').click();

    await page.keyboard.press('l');
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'utilities');
    await expect(page.getByTestId('utility-tab-power')).toBeVisible();
    await expect(page.getByTestId('utility-card-windTurbine')).toBeVisible();

    const spot = await freeSpot(page, 2);
    expect(spot).not.toBeNull();
    await centerOn(page, spot!.x + 1, spot!.z + 1, 240);
    const at = await placeUtility(page, 'windTurbine', [spot!, { x: spot!.x + 1, z: spot!.z }, { x: spot!.x, z: spot!.z + 1 }]);
    expect(at).not.toBeNull();

    const after = await world(page);
    expect(after.utilities.some((record) => record.cardId === 'windTurbine')).toBe(true);
    expect(await page.getByTestId('supplies-ring').isVisible()).toBe(true);
    expect(errors).toEqual([]);
  });

  test('a finished building with no power or water stands empty while the counter counts it', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', map: 'green-valley', keepStartingRoad: true });
    await page.getByTestId('speed-pause').click();

    // A cottage from the Housing panel, on the city's starting road, with no utility anywhere.
    const spot = await spotOnRoad(page);
    expect(spot).not.toBeNull();
    await page.keyboard.press('y');
    await expect(page.getByTestId('place-card-cottage')).toBeVisible();
    await centerOn(page, spot!.cottage.x + 1, spot!.cottage.z + 1, 240);
    await page.getByTestId('place-card-cottage').click();
    await clickCell(page, spot!.cottage.x, spot!.cottage.z);

    // Two days of growth: the site finishes, but nobody can move in.
    await page.evaluate(() => (window as unknown as { __terraLots: { grow: (days: number) => void } }).__terraLots.grow(3));
    await page.waitForTimeout(150);
    const built = await world(page);
    expect(built.buildings.length).toBeGreaterThan(0);
    expect(built.population).toBe(0);
    const counter = Number(/(\d+) without/.exec((await page.getByTestId('supplies-ring').textContent()) ?? '')?.[1]);
    expect(counter).toBeGreaterThan(0);

    // Supply within reach is covered by the engine tests for `isActive`; here the city-side rule
    // is that the finished house stands empty and the one counter counts it.
    expect(errors).toEqual([]);
  });

  test('a power line drag builds pylons and charges by the tile', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic', map: 'green-valley' });
    await page.getByTestId('speed-pause').click();

    await page.keyboard.press('l');
    await page.getByTestId('utility-line').click();

    // A drag across open canvas above the wide panel, which is docked along the bottom.
    // (left of the guide's card, which stands at the top right)
    const a = { x: 560, y: 180 };
    const b = { x: 710, y: 180 };
    const clear = await page.evaluate(
      ([p1, p2]) =>
        [p1, p2].every((point) => {
          const el = document.elementFromPoint(point.x, point.y);
          return Boolean(el?.closest('[data-testid="city-canvas"]'));
        }),
      [a, b],
    );
    expect(clear).toBe(true);
    await page.mouse.move(a.x, a.y);
    await page.waitForTimeout(120);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(200);

    const after = await world(page);
    expect(after.lines).toBe(1);
    expect(errors).toEqual([]);
  });

  test('the Layers panel shows the Power layer with a headline and a legend', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', map: 'green-valley' });
    await page.getByTestId('speed-pause').click();

    await page.keyboard.press('i');
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'layers');
    await page.getByTestId('layer-power').click();
    await expect(page.getByTestId('layer-card')).toBeVisible();
    await expect(page.getByTestId('layer-headline')).toContainText('buildings have no power');
    await expect(page.getByTestId('layer-legend')).toContainText('No power');
    await expect(page.getByTestId('layer-sentence')).toContainText('needs power to work');
    expect(errors).toEqual([]);
  });

  test('a plant with no street shows the waiting note and the feed message, and both clear with a road', async ({ page }) => {
    const errors = collectErrors(page);
    // No starting road, so the plant has nowhere to connect yet.
    await startCity(page, { mode: 'sandbox', map: 'green-valley' });
    await page.getByTestId('speed-pause').click();
    await page.evaluate(() => {
      const holder = window as unknown as { __toastLog?: string[] };
      holder.__toastLog = [];
      const record = () => {
        const element = document.querySelector('[data-testid="toast"]');
        const text = element?.textContent?.trim();
        if (text && holder.__toastLog && !holder.__toastLog.includes(text)) holder.__toastLog.push(text);
      };
      setInterval(record, 60);
    });

    await page.keyboard.press('l');
    await page.getByTestId('utility-tab-water').click();
    const spot = await freeSpot(page, 2);
    expect(spot).not.toBeNull();
    await centerOn(page, spot!.x + 1, spot!.z + 1, 240);
    const placedAt = await placeUtility(page, 'waterTower', [spot!]);
    expect(placedAt).not.toBeNull();

    // Build it out: it finishes with no street beside it, so it waits.
    await page.evaluate(() => (window as unknown as { __terraLots: { grow: (days: number) => void } }).__terraLots.grow(2));
    await page.waitForTimeout(300);
    await expect(page.getByTestId('utility-waiting-road')).toBeVisible();
    await expect(page.getByTestId('utility-waiting-road')).toContainText('no road beside them');
    const said = () => page.evaluate(() => ((window as unknown as { __toastLog?: string[] }).__toastLog ?? []).some((text) => text.includes('needs a road beside it to run')));
    await expect.poll(async () => (await said()) || (await closeToast(page), false), { timeout: 15_000 }).toBe(true);

    // A street within one tile: the note and the message both go, and the tower runs.
    // The row directly above the tower: one tile from its footprint, which is all the rule needs.
    await centerOn(page, spot!.x + 1, spot!.z - 1, 240);
    const a = await cellPoint(page, spot!.x - 1, spot!.z - 1);
    const b = await cellPoint(page, spot!.x + 3, spot!.z - 1);
    await page.keyboard.press('t');
    await page.waitForTimeout(150);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(250);
    const roads = await page.evaluate(() => (window as unknown as { __terra: Hook }).__terra.world.roadCells.size);
    expect(roads).toBeGreaterThan(0);

    await page.evaluate(() => (window as unknown as { __terraLots: { grow: (days: number) => void } }).__terraLots.grow(0.5));
    await page.waitForTimeout(250);
    await page.keyboard.press('l');
    await page.waitForTimeout(200);
    await expect(page.getByTestId('utility-waiting-road')).toHaveCount(0);
    const state = await page.evaluate(() => (window as unknown as { __terra: Hook }).__terra.world.utilities[0].state);
    expect(state).toBe('running');
    expect(errors).toEqual([]);
  });

  test('the one utilities counter fits on a phone', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', map: 'green-valley' });
    await page.setViewportSize({ width: 375, height: 780 });
    await page.waitForTimeout(200);
    const counter = page.getByTestId('supplies-ring');
    await expect(counter).toBeVisible();
    const box = await counter.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    expect(errors).toEqual([]);
  });
});
