import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity } from './helpers';

type Terra = {
  world: {
    scenery: Array<{ id: string; x: number; z: number; w: number; d: number; removed?: boolean }>;
    start: { x: number; z: number };
    size: number;
    treasury: number | null;
    isWater: (x: number, z: number) => boolean;
    slopePercent: (x: number, z: number) => number;
    occupantAt: (x: number, z: number) => unknown;
    roadCells: Set<number>;
    roads: { edges: Map<string, { typeId: string; from: string; to: string }>; nodes: Map<string, unknown> };
  };
};

/** A clear, flat, dry row of `length` cells near the start (so a straight road is legal there). */
async function freeRow(page: Page, length = 7) {
  return page.evaluate((len) => {
    const world = (window as unknown as { __terra: Terra }).__terra.world;
    const range = 30;
    for (let dz = 0; dz < range; dz += 1) {
      for (let dx = -range; dx < range; dx += 1) {
        const z = world.start.z + dz - 5;
        const x = world.start.x + dx;
        let ok = true;
        for (let i = 0; i < len && ok; i += 1) {
          for (const row of [z, z + 1]) {
            if (x + i < 0 || x + i >= world.size || row >= world.size) ok = false;
            else if (world.isWater(x + i, row) || world.occupantAt(x + i, row) || world.slopePercent(x + i, row) > 4) ok = false;
          }
        }
        if (ok) return { x, z };
      }
    }
    return null;
  }, length);
}

async function money(page: Page): Promise<number | null> {
  return page.evaluate(() => (window as unknown as { __terra: Terra }).__terra.world.treasury);
}

async function roadCount(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __terra: Terra }).__terra.world.roads.edges.size);
}

test.describe('Phase 2 step 2.1: straight roads', () => {
  test('T opens the road panel, a drag builds a straight road and undo takes it back', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page);
    const row = await freeRow(page);
    expect(row).not.toBeNull();
    if (!row) return;
    await centerOn(page, row.x + 3, row.z);

    await page.keyboard.press('t');
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'roads');
    await expect(page.getByTestId('road-card-street')).toBeVisible();
    await expect(page.getByTestId('road-card-highway')).toHaveCount(0);
    await page.getByTestId('road-tab-highway').click();
    await expect(page.getByTestId('road-card-highway')).toHaveAttribute('data-locked', 'true');
    await page.getByTestId('road-tab-streets').click();
    await page.getByTestId('road-card-street').click();

    const start = await cellPoint(page, row.x, row.z);
    const end = await cellPoint(page, row.x + 6, row.z);
    const before = await money(page);

    // Hover before any click: green square and a hint.
    await page.mouse.move(start.x - 4, start.y - 4);
    await page.mouse.move(start.x, start.y);
    const label = page.getByTestId('preview-label');
    await expect(label).toBeVisible();
    await expect(label).toHaveAttribute('data-allowed', 'true');

    // Drag: the live cost shows before release.
    await page.mouse.down();
    await page.mouse.move((start.x + end.x) / 2, (start.y + end.y) / 2, { steps: 6 });
    await page.mouse.move(end.x, end.y, { steps: 6 });
    await expect(label).toHaveAttribute('data-allowed', 'true');
    await expect(label).toContainText('◉');
    expect(await money(page)).toBe(before);
    await page.mouse.up();

    await expect(page.getByTestId('toast')).toBeVisible();
    expect(await roadCount(page)).toBe(1);
    const after = await money(page);
    expect(after).not.toBeNull();
    expect(after as number).toBeLessThan(before as number);

    await page.getByTestId('undo').click();
    expect(await roadCount(page)).toBe(0);
    expect(await money(page)).toBe(before);
    expect(errors).toEqual([]);
  });

  test('Esc during a drag builds nothing and costs nothing', async ({ page }) => {
    await startCity(page);
    const row = await freeRow(page);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 3, row.z);
    await page.keyboard.press('t');
    const start = await cellPoint(page, row.x, row.z);
    const end = await cellPoint(page, row.x + 6, row.z);
    const before = await money(page);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 8 });
    await page.keyboard.press('Escape');
    await page.mouse.up();
    expect(await roadCount(page)).toBe(0);
    expect(await money(page)).toBe(before);
  });

  test('the hover square turns red with a reason over a house or scenery', async ({ page }) => {
    await startCity(page);
    const spot = await page.evaluate(() => {
      const world = (window as unknown as { __terra: Terra }).__terra.world;
      const item = world.scenery.find((entry) => entry.w === 2 && entry.d === 2) ?? world.scenery[0];
      return { x: item.x, z: item.z };
    });
    await centerOn(page, spot.x, spot.z);
    await page.keyboard.press('t');
    const point = await cellPoint(page, spot.x, spot.z);
    await page.mouse.move(point.x - 3, point.y - 3);
    await page.mouse.move(point.x, point.y);
    const label = page.getByTestId('preview-label');
    await expect(label).toBeVisible();
    await expect(label).toHaveAttribute('data-allowed', 'false');
    await expect(label).toHaveAttribute('data-reason', 'msg.place.blocked');
    await expect(label).toContainText('Blocked by');

    // Pressing on a red square starts nothing.
    await page.mouse.down();
    await page.mouse.up();
    expect(await roadCount(page)).toBe(0);
  });

  test('a drag across the scenery shows a red ghost and builds nothing on release', async ({ page }) => {
    await startCity(page);
    const spot = await page.evaluate(() => {
      const world = (window as unknown as { __terra: Terra }).__terra.world;
      const item = world.scenery.find((entry) => entry.w === 2 && entry.d === 2) ?? world.scenery[0];
      return { x: item.x, z: item.z, size: world.size };
    });
    await centerOn(page, spot.x, spot.z);
    await page.keyboard.press('t');
    const start = await cellPoint(page, spot.x - 3, spot.z);
    const end = await cellPoint(page, spot.x + 4, spot.z);
    await page.mouse.move(start.x, start.y);
    const hover = page.getByTestId('preview-label');
    const startAllowed = await hover.getAttribute('data-allowed');
    test.skip(startAllowed !== 'true', 'the start tile is not free on this map');
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 10 });
    await expect(hover).toHaveAttribute('data-allowed', 'false');
    await page.mouse.up();
    expect(await roadCount(page)).toBe(0);
  });
});

test.describe('Phase 2 step 2.1: road panel layout', () => {
  test('hovering a tile lists capacity in the live strip; tiles keep a price and have a glyph', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic' });
    await page.keyboard.press('t');
    await expect(page.getByTestId('road-card-street').getByText('/ tile')).toBeVisible();
    await expect(page.getByTestId('road-glyph-street')).toBeVisible();
    await expect(page.getByTestId('road-group-twoWay')).toBeVisible();
    await expect(page.getByTestId('road-group-people')).toBeVisible();
    await page.getByTestId('road-card-street').hover();
    await expect(page.getByTestId('road-live')).toContainText('veh/h');
    const box = await page.getByTestId('road-card-street').boundingBox();
    expect(box?.height ?? 0).toBeLessThan(70);
    expect(errors).toEqual([]);
  });

  test('Sandbox keeps the price and adds a Free tag', async ({ page }) => {
    await startCity(page, { mode: 'sandbox' });
    await page.keyboard.press('t');
    const card = page.getByTestId('road-card-street');
    await expect(card.getByText('/ tile')).toBeVisible();
    await expect(card.getByText('Free', { exact: true })).toBeVisible();
  });
});

test.describe('Phase 2 step 2.1: bug-hunt fixes', () => {
  async function ready(page: Page) {
    await startCity(page, { mode: 'classic' });
    const row = await freeRow(page);
    expect(row).not.toBeNull();
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 3, row.z);
    await page.keyboard.press('t');
    await page.getByTestId('road-card-street').click();
    return {
      row,
      start: await cellPoint(page, row.x, row.z),
      end: await cellPoint(page, row.x + 6, row.z),
    };
  }

  test('P2-B-01 right-click during a drag cancels it: nothing built, nothing paid', async ({ page }) => {
    const { start, end } = await ready(page);
    const before = await money(page);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 6 });
    await page.mouse.down({ button: 'right' });
    await page.mouse.up({ button: 'right' });
    await page.mouse.up();
    expect(await roadCount(page)).toBe(0);
    expect(await money(page)).toBe(before);
  });

  test('P2-B-09 letting go over the road panel builds nothing', async ({ page }) => {
    const { start, end } = await ready(page);
    const panel = await page.getByTestId('road-card-street').boundingBox();
    expect(panel).not.toBeNull();
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 4 });
    await page.mouse.move((panel?.x ?? 0) + 5, (panel?.y ?? 0) + 5, { steps: 6 });
    await page.mouse.up();
    expect(await roadCount(page)).toBe(0);
  });

  test('P2-B-10 pressing without moving stays green; P2-B-04 the same road again is neutral and free', async ({ page }) => {
    const { start, end } = await ready(page);
    const label = page.getByTestId('preview-label');
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await expect(label).toHaveAttribute('data-allowed', 'true');
    await page.mouse.move(end.x, end.y, { steps: 6 });
    await page.mouse.up();
    expect(await roadCount(page)).toBe(1);
    const paid = await money(page);

    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 6 });
    await expect(label).toHaveAttribute('data-neutral', 'true');
    await expect(label).toContainText('Already a Street here');
    await page.mouse.up();
    expect(await roadCount(page)).toBe(1);
    expect(await money(page)).toBe(paid);
  });

  test('P2-B-05 past the map edge the square is red with "Outside the map"', async ({ page }) => {
    await startCity(page, { mode: 'classic' });
    await centerOn(page, 2, 40);
    await page.keyboard.press('t');
    const point = await cellPoint(page, -4, 40);
    await page.mouse.move(point.x - 3, point.y);
    await page.mouse.move(point.x, point.y);
    const label = page.getByTestId('preview-label');
    await expect(label).toBeVisible();
    await expect(label).toHaveAttribute('data-allowed', 'false');
    await expect(label).toHaveAttribute('data-reason', 'msg.place.outOfBounds');
  });

  test('P2-B-15 the label stays inside the window near the right edge', async ({ page }) => {
    await startCity(page, { mode: 'classic' });
    await page.keyboard.press('t');
    await page.mouse.move(1270, 200);
    await page.mouse.move(1278, 200);
    const label = page.getByTestId('preview-label');
    await expect(label).toBeVisible();
    const box = await label.boundingBox();
    const width = await page.evaluate(() => window.innerWidth);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
  });
});
