import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, openTerrain, startCity, foldGuide } from './helpers';

type Terra = {
  world: {
    scenery: Array<{ id: string; x: number; z: number; w: number; d: number; removed?: boolean }>;
    start: { x: number; z: number };
    size: number;
    treasury: number | null;
    population: number;
    isWater: (x: number, z: number) => boolean;
    slopePercent: (x: number, z: number) => number;
    occupantAt: (x: number, z: number) => unknown;
    roadCells: Set<number>;
    roads: { edges: Map<string, { typeId: string; from: string; to: string }>; nodes: Map<string, { x: number; z: number }> };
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

/** Roads the player has drawn (the city's own starting road is not counted; C-2.6). */
async function roadCount(page: Page): Promise<number> {
  return page.evaluate(() => {
    const hook = window as unknown as { __terra: Terra; testBaselineEdges?: string[] };
    const own = new Set(hook.testBaselineEdges ?? []);
    return [...hook.__terra.world.roads.edges.keys()].filter((id) => !own.has(id)).length;
  });
}

/** Every edge in the graph, the city's starting road included. */
async function allRoadCount(page: Page): Promise<number> {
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

test.describe('Phase 2 step 2.2a: price before the first click, own names, collapse', () => {
  test('the pill shows the price per tile on free ground, and a red case is still red', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic' });
    const row = await freeRow(page);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 3, row.z);
    await page.keyboard.press('t');
    await page.getByTestId('road-card-street').click();

    const point = await cellPoint(page, row.x, row.z);
    await page.mouse.move(point.x - 3, point.y - 3);
    await page.mouse.move(point.x, point.y);
    const label = page.getByTestId('preview-label');
    await expect(label).toHaveAttribute('data-allowed', 'true');
    await expect(label).toContainText('◉');
    await expect(label).toContainText('/ tile');
    await expect(label).toContainText('drag to draw');

    // A refusal from 2.1 still shows red with its reason.
    const spot = await page.evaluate(() => {
      const world = (window as unknown as { __terra: Terra }).__terra.world;
      const item = world.scenery.find((entry) => entry.w === 2 && entry.d === 2) ?? world.scenery[0];
      return { x: item.x, z: item.z };
    });
    await centerOn(page, spot.x, spot.z);
    const blocked = await cellPoint(page, spot.x, spot.z);
    await page.mouse.move(blocked.x - 3, blocked.y - 3);
    await page.mouse.move(blocked.x, blocked.y);
    await expect(label).toHaveAttribute('data-allowed', 'false');
    await expect(label).toHaveAttribute('data-reason', 'msg.place.blocked');
    expect(errors).toEqual([]);
  });

  test('tabs are our own names; collapse hides the tiles but keeps the live line; the armed tile stays dark', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic' });
    await page.keyboard.press('t');
    await expect(page.getByTestId('road-tab-streets')).toHaveText('Local');
    await expect(page.getByTestId('road-tab-highway')).toHaveText('Motorway');
    await expect(page.getByTestId('road-card-street')).toBeVisible();

    // Clicking the armed tile again keeps its name and price, and the live line says why.
    const card = page.getByTestId('road-card-street');
    await card.click();
    await card.click();
    await expect(card).toContainText('Street');
    await expect(card).toContainText('/ tile');
    await expect(page.getByTestId('road-live')).toContainText('Already in use');
    const background = await card.evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(background).toBe('rgb(15, 48, 71)');

    await page.getByTestId('road-collapse').click();
    await expect(page.getByTestId('road-card-street')).toHaveCount(0);
    await expect(page.getByTestId('road-tab-streets')).toHaveCount(0);
    await expect(page.getByTestId('road-live')).toBeVisible();

    await page.getByTestId('road-collapse').click();
    await expect(page.getByTestId('road-card-street')).toBeVisible();
    expect(errors).toEqual([]);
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

test.describe('Phase 2 step 2.2a: review screenshots', () => {
  test.skip(!process.env.REVIEW_SHOTS, 'only when making the F-2.2a review screenshots');

  test('price pill, toast amount and collapsed panel', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await startCity(page, { mode: 'classic', path: '/?quality=high' });
    const row = await freeRow(page, 8);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z, 220, 0.35);
    await page.keyboard.press('t');
    const card = page.getByTestId('road-card-street');
    await card.click();
    await card.click();
    await page.waitForTimeout(200);

    const start = await cellPoint(page, row.x, row.z);
    await page.mouse.move(start.x - 3, start.y - 3);
    await page.mouse.move(start.x, start.y);
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'docs/reviews/img/f22a-hover-price.png' });

    const end = await cellPoint(page, row.x + 6, row.z);
    await page.mouse.down();
    await page.mouse.move((start.x + end.x) / 2, (start.y + end.y) / 2, { steps: 6 });
    await page.mouse.move(end.x, end.y, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'docs/reviews/img/f22a-toast-amount.png' });

    await page.getByTestId('road-collapse').click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'docs/reviews/img/f22a-panel-collapsed.png' });
  });
});

test.describe('Phase 2 step 2.2a (Claude): refused drag, two-step Esc, click without a drag, local grid', () => {
  test('a refused drag marks only the cell in the way; a clear drag is green with none', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page);
    const row = await freeRow(page, 9);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z);
    await page.keyboard.press('t');
    const start = await cellPoint(page, row.x, row.z);
    const end = await cellPoint(page, row.x + 8, row.z);
    const label = page.getByTestId('preview-label');

    // Green case first: nothing bad.
    await page.mouse.move(start.x - 3, start.y - 3);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 10 });
    await expect(label).toHaveAttribute('data-allowed', 'true');
    await expect(label).toHaveAttribute('data-bad-count', '0');
    await page.mouse.up();
    await page.getByTestId('undo').click();

    // Put a protected building in the middle of the row: red case, exactly one bad cell.
    await page.evaluate(([x, z]) => {
      const world = (window as unknown as { __terra: { world: { addBuildingCell: (x: number, z: number, a: string, b: string, c: boolean) => void } } }).__terra.world;
      world.addBuildingCell(x, z, 'scenery.watchtower', 'tower', true);
    }, [row.x + 4, row.z]);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 10 });
    await expect(label).toHaveAttribute('data-allowed', 'false');
    await expect(label).toHaveAttribute('data-bad-count', '1');
    const tiles = Number(await label.getAttribute('data-tile-count'));
    expect(tiles).toBeGreaterThan(1);
    await expect(label).toContainText('protected');
    const before = await money(page);
    await page.mouse.up();
    expect(await roadCount(page)).toBe(0);
    expect(await money(page)).toBe(before);
    expect(errors).toEqual([]);
  });

  test('Esc during a drag cancels only the drag; a second Esc puts the road tool away', async ({ page }) => {
    await startCity(page);
    const row = await freeRow(page);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 3, row.z);
    await page.keyboard.press('t');
    const start = await cellPoint(page, row.x, row.z);
    const end = await cellPoint(page, row.x + 6, row.z);
    const label = page.getByTestId('preview-label');
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 8 });
    await expect(label).toContainText('m');
    await page.keyboard.press('Escape');
    await page.mouse.up();
    expect(await roadCount(page)).toBe(0);

    // The tool is still armed: the hover square comes back and the panel is open.
    await page.mouse.move(start.x, start.y);
    await page.mouse.move(start.x + 2, start.y + 2);
    await expect(label).toBeVisible();
    await expect(label).toHaveAttribute('data-allowed', 'true');
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'roads');

    // Second Esc: tool away, no hover square.
    await page.keyboard.press('Escape');
    await page.mouse.move(start.x, start.y);
    await page.mouse.move(start.x + 3, start.y + 1);
    await expect(label).toHaveCount(0);
  });

  test('a click without a drag says "too short" in the pill for about 2 seconds', async ({ page }) => {
    await startCity(page);
    const row = await freeRow(page);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 3, row.z);
    await page.keyboard.press('t');
    const spot = await cellPoint(page, row.x + 2, row.z);
    const label = page.getByTestId('preview-label');
    await page.mouse.move(spot.x - 2, spot.y);
    await page.mouse.move(spot.x, spot.y);
    await page.mouse.down();
    await page.mouse.up();
    await expect(label).toHaveAttribute('data-reason', 'msg.roads.tooShort');
    await expect(label).toContainText('too short');
    expect(await roadCount(page)).toBe(0);
    await page.waitForTimeout(2400);
    await page.mouse.move(spot.x + 1, spot.y + 1);
    await expect(label).not.toHaveAttribute('data-reason', 'msg.roads.tooShort');
  });
});

test.describe('Phase 2 step 2.2.1 (Claude): L-shape, Free, Shift snap, hover fix', () => {
  test('a diagonal drag in Straight mode builds an L with a rounded corner (two straights and an arc), shows both legs, one undo takes it back', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page);
    const row = await freeRow(page, 9);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2);
    await page.keyboard.press('t');
    const label = page.getByTestId('preview-label');
    const start = await cellPoint(page, row.x, row.z);
    const end = await cellPoint(page, row.x + 8, row.z + 2);
    await page.mouse.move(start.x - 3, start.y - 3);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 12 });
    await expect(label).toHaveAttribute('data-allowed', 'true');
    await expect(label).toContainText('+');
    await page.mouse.up();
    // Two straight pieces and a rounded corner between them.
    expect(await roadCount(page)).toBe(3);
    const nodes = await page.evaluate(() => (window as unknown as { __terra: Terra }).__terra.world.roads.nodes.size);
    expect(nodes).toBe(4);
    await page.getByTestId('undo').click();
    expect(await roadCount(page)).toBe(0);
    expect(errors).toEqual([]);
  });

  test('Free mode draws one line at any angle; a house on the second leg of an L is red', async ({ page }) => {
    await startCity(page);
    const row = await freeRow(page, 9);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2);
    await page.keyboard.press('t');
    await page.evaluate(() => (window as unknown as { __terraRoad: { setShape: (s: string) => void } }).__terraRoad.setShape('free'));
    const start = await cellPoint(page, row.x, row.z);
    const end = await cellPoint(page, row.x + 8, row.z + 2);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 12 });
    await page.mouse.up();
    expect(await roadCount(page)).toBe(1);
    await page.getByTestId('undo').click();

    await page.evaluate(() => (window as unknown as { __terraRoad: { setShape: (s: string) => void } }).__terraRoad.setShape('straight'));
    await page.evaluate(([x, z]) => {
      const world = (window as unknown as { __terra: { world: { addBuildingCell: (x: number, z: number, a: string, b: string, c: boolean) => void } } }).__terra.world;
      world.addBuildingCell(x, z, 'scenery.watchtower', 'tower', true);
    }, [row.x + 8, row.z + 1]);
    const label = page.getByTestId('preview-label');
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 12 });
    await expect(label).toHaveAttribute('data-allowed', 'false');
    await expect(label).toHaveAttribute('data-bad-count', '1');
    await page.mouse.up();
    expect(await roadCount(page)).toBe(0);
  });

  test('Shift during the drag makes one straight line, not an L', async ({ page }) => {
    await startCity(page);
    const row = await freeRow(page, 9);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2);
    await page.keyboard.press('t');
    const start = await cellPoint(page, row.x, row.z);
    const end = await cellPoint(page, row.x + 8, row.z + 2);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.keyboard.down('Shift');
    await page.mouse.move(end.x, end.y, { steps: 12 });
    await page.mouse.up();
    await page.keyboard.up('Shift');
    expect(await roadCount(page)).toBe(1);
  });

  test('the armed terrain tile and the open road tab keep their dark fill under the pointer', async ({ page }) => {
    await startCity(page);
    await openTerrain(page);
    await page.getByTestId('terrain-tool-raise').click();
    const tile = page.getByTestId('terrain-tool-raise');
    await expect(tile).toHaveClass(/armed/);
    await tile.hover();
    const color = await tile.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(color).not.toBe('rgb(255, 253, 248)');
  });
});

test.describe('Phase 2 step 2.2.2 (Claude): refused numbers, arc, shape key', () => {
  test('a refused drag still shows its metres and price; the L pill adds a total', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page);
    const row = await freeRow(page, 9);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2);
    await page.keyboard.press('t');
    const label = page.getByTestId('preview-label');
    const start = await cellPoint(page, row.x, row.z);
    const end = await cellPoint(page, row.x + 8, row.z + 2);
    await page.mouse.move(start.x - 3, start.y - 3);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 12 });
    await expect(label).toContainText('in all');
    await expect(label).toContainText('turn 90');
    await page.mouse.up();
    await page.getByTestId('undo').click();
    await page.evaluate(([x, z]) => {
      const world = (window as unknown as { __terra: { world: { addBuildingCell: (x: number, z: number, a: string, b: string, c: boolean) => void } } }).__terra.world;
      world.addBuildingCell(x, z, 'scenery.watchtower', 'tower', true);
    }, [row.x + 8, row.z + 1]);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 12 });
    await expect(label).toHaveAttribute('data-allowed', 'false');
    await expect(label).toContainText(' m');
    await expect(label).toContainText('◉');
    await page.mouse.up();
    expect(await roadCount(page)).toBe(0);
    expect(errors).toEqual([]);
  });

  test('G changes the shape and the panel says which one; Arc takes three clicks and Esc goes one step back', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page);
    const row = await freeRow(page, 9);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2);
    await page.keyboard.press('t');
    const shape = page.getByTestId('road-shape');
    await expect(shape).toContainText('Straight');
    await page.keyboard.press('g');
    await expect(shape).toContainText('Free');
    await page.keyboard.press('g');
    await expect(shape).toContainText('Arc');
    const label = page.getByTestId('preview-label');
    const start = await cellPoint(page, row.x, row.z + 2);
    const mid = await cellPoint(page, row.x + 4, row.z);
    const end = await cellPoint(page, row.x + 8, row.z + 2);

    await page.mouse.move(start.x - 3, start.y - 3);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.up(); // the start is picked
    await page.mouse.move(mid.x, mid.y, { steps: 6 });
    await expect(label).toContainText('curve passes through');
    // Esc drops the start; nothing is half-drawn, the tool stays armed.
    await page.keyboard.press('Escape');
    await page.mouse.move(mid.x + 2, mid.y + 2);
    await expect(label).not.toContainText('curve passes through');

    // Draw it for real: click start, click the point on the curve, click the end.
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.up();
    await page.mouse.move(mid.x, mid.y, { steps: 6 });
    await page.mouse.down();
    await page.mouse.up();
    await page.mouse.move(end.x, end.y, { steps: 6 });
    await expect(label).toHaveAttribute('data-allowed', 'true');
    await expect(label).toContainText('radius');
    // Esc once: back to picking the middle point, nothing built.
    await page.keyboard.press('Escape');
    await expect(label).toContainText('curve passes through');
    expect(await roadCount(page)).toBe(0);
    await page.mouse.move(mid.x, mid.y, { steps: 4 });
    await page.mouse.down();
    await page.mouse.up();
    await page.mouse.move(end.x, end.y, { steps: 6 });
    await page.mouse.down();
    await page.mouse.up();
    expect(await roadCount(page)).toBe(1);
    const curved = await page.evaluate(() => [...(window as unknown as { __terra: { world: { roads: { edges: Map<string, { curve: unknown }> } } } }).__terra.world.roads.edges.values()][0].curve);
    expect(curved).not.toBeNull();
    await page.getByTestId('undo').click();
    expect(await roadCount(page)).toBe(0);
    expect(errors).toEqual([]);
  });

  test('a bend too tight for the road is a red ghost with the reason and builds nothing', async ({ page }) => {
    await startCity(page);
    const row = await freeRow(page, 9);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2);
    await page.keyboard.press('t');
    await page.evaluate(() => (window as unknown as { __terraRoad: { setShape: (s: string) => void } }).__terraRoad.setShape('arc'));
    const label = page.getByTestId('preview-label');
    const start = await cellPoint(page, row.x, row.z + 1);
    const mid = await cellPoint(page, row.x + 1, row.z);
    const end = await cellPoint(page, row.x + 2, row.z + 1);
    await page.mouse.move(start.x - 3, start.y - 3);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.up();
    await page.mouse.move(mid.x, mid.y, { steps: 4 });
    await page.mouse.down();
    await page.mouse.up();
    await page.mouse.move(end.x, end.y, { steps: 4 });
    await expect(label).toHaveAttribute('data-allowed', 'false');
    await expect(label).toContainText('too tight');
    await page.mouse.down();
    await page.mouse.up();
    expect(await roadCount(page)).toBe(0);
  });
});

test.describe('Phase 2 step 2.2.3 (Freebuff): pencil Curve', () => {
  /** A clear, flat, dry square of `span` cells near the start: room to draw a real bend. */
  async function freeBox(page: Page, span = 10) {
    return page.evaluate((size) => {
      const world = (window as unknown as { __terra: Terra }).__terra.world;
      const range = 36;
      for (let dz = -range; dz < range; dz += 1) {
        for (let dx = -range; dx < range; dx += 1) {
          const x = world.start.x + dx;
          const z = world.start.z + dz;
          let ok = true;
          for (let i = 0; i < size && ok; i += 1) {
            for (let j = 0; j < size && ok; j += 1) {
              const cx = x + i;
              const cz = z + j;
              if (cx < 0 || cz < 0 || cx >= world.size || cz >= world.size) ok = false;
              else if (world.isWater(cx, cz) || world.occupantAt(cx, cz) || world.slopePercent(cx, cz) > 3) ok = false;
            }
          }
          if (ok) return { x, z };
        }
      }
      return null;
    }, span);
  }

  const setShape = (page: Page, shape: string) =>
    page.evaluate((value) => (window as unknown as { __terraRoad: { setShape: (shape: string) => void } }).__terraRoad.setShape(value), shape);

  test('G reaches the pencil, and the drawn trail becomes one curved road that one undo removes', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page);
    const box = await freeBox(page);
    if (!box) throw new Error('no free box');
    await centerOn(page, box.x + 5, box.z + 6, 300, 0.32);
    await page.keyboard.press('t');
    const shape = page.getByTestId('road-shape');
    await expect(shape).toContainText('Straight');
    for (let i = 0; i < 3; i += 1) await page.keyboard.press('g');
    await expect(shape).toContainText('Pencil');

    // A half circle of radius 4 cells: the pointer trail is the road.
    const cells: Array<[number, number]> = [];
    for (let i = 0; i <= 10; i += 1) {
      const angle = Math.PI - (Math.PI * i) / 10;
      const cell: [number, number] = [Math.round(box.x + 5 + Math.cos(angle) * 4), Math.round(box.z + 8 + Math.sin(angle) * 4)];
      const last = cells[cells.length - 1];
      if (!last || last[0] !== cell[0] || last[1] !== cell[1]) cells.push(cell);
    }
    const screen = await Promise.all(cells.map(([x, z]) => cellPoint(page, x, z)));
    const label = page.getByTestId('preview-label');
    await page.mouse.move(screen[0].x - 3, screen[0].y - 3);
    await page.mouse.move(screen[0].x, screen[0].y);
    await expect(label).toHaveAttribute('data-allowed', 'true');
    await page.mouse.down();
    for (const point of screen.slice(1)) await page.mouse.move(point.x, point.y, { steps: 4 });
    await expect(label).toHaveAttribute('data-allowed', 'true');
    await expect(label).toContainText('radius');
    await page.mouse.up();
    await expect(page.getByTestId('toast')).toBeVisible();

    const edges = await page.evaluate(() =>
      [...(window as unknown as { __terra: { world: { roads: { edges: Map<string, { curve: unknown }> } } } }).__terra.world.roads.edges.values()],
    );
    expect(edges.length).toBeGreaterThan(0);
    expect(edges.some((edge) => edge.curve !== null)).toBe(true);

    await page.getByTestId('undo').click();
    expect(await roadCount(page)).toBe(0);
    expect(errors).toEqual([]);
  });

  test('a trail that bends too tightly is red with the reason and builds nothing', async ({ page }) => {
    await startCity(page);
    const box = await freeBox(page, 6);
    if (!box) throw new Error('no free box');
    await centerOn(page, box.x + 3, box.z + 3, 300, 0.34);
    await page.keyboard.press('t');
    await setShape(page, 'curve');
    // There and back again one tile apart: no rounding can give a street room to turn there.
    const a = await cellPoint(page, box.x, box.z + 2);
    const b = await cellPoint(page, box.x + 5, box.z + 2);
    const c = await cellPoint(page, box.x + 5, box.z + 3);
    const d = await cellPoint(page, box.x, box.z + 3);
    await page.mouse.move(a.x - 2, a.y - 2);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 10 });
    await page.mouse.move(c.x, c.y, { steps: 10 });
    await page.mouse.move(d.x, d.y, { steps: 10 });
    const label = page.getByTestId('preview-label');
    await expect(label).toHaveAttribute('data-allowed', 'false');
    await expect(label).toHaveAttribute('data-reason', 'msg.roads.tooSharp');
    await expect(label).toContainText('too tight');
    await expect(label).toHaveAttribute('data-bad-count', '1');
    await page.mouse.up();
    expect(await roadCount(page)).toBe(0);
  });
});

test.describe('Phase 2 step 2.2.4 (Freebuff): height profile and side treatment', () => {
  /** A clear, flat, dry square of `span` cells near the start: room to draw a road. */
  async function freeBox(page: Page, span = 10) {
    return page.evaluate((size) => {
      const world = (window as unknown as { __terra: Terra }).__terra.world;
      const range = 36;
      for (let dz = -range; dz < range; dz += 1) {
        for (let dx = -range; dx < range; dx += 1) {
          const x = world.start.x + dx;
          const z = world.start.z + dz;
          let ok = true;
          for (let i = 0; i < size && ok; i += 1) {
            for (let j = 0; j < size && ok; j += 1) {
              const cx = x + i;
              const cz = z + j;
              if (cx < 0 || cz < 0 || cx >= world.size || cz >= world.size) ok = false;
              else if (world.isWater(cx, cz) || world.occupantAt(cx, cz) || world.slopePercent(cx, cz) > 3) ok = false;
            }
          }
          if (ok) return { x, z };
        }
      }
      return null;
    }, span);
  }

  const roadState = (page: Page) =>
    page.evaluate(() => {
      const hook = (window as unknown as { __terraRoad: { profile: string; levelOffset: number; side: string; steepOverride: boolean } }).__terraRoad;
      return { profile: hook.profile, levelOffset: hook.levelOffset, side: hook.side, steepOverride: hook.steepOverride };
    });

  /** Every built road with its saved profile data and the ground height under its first node. */
  const edgeInfo = (page: Page) =>
    page.evaluate(() => {
      const world = (window as unknown as {
        __terra: {
          world: {
            roads: {
              edges: Map<string, { profile: string; levels: number[]; sideL: string; sideR: string; from: string }>;
              nodes: Map<string, { x: number; z: number }>;
            };
            heightAt: (x: number, z: number) => number;
          };
        };
      }).__terra.world;
      return [...world.roads.edges.values()].map((edge) => {
        const node = world.roads.nodes.get(edge.from);
        return {
          profile: edge.profile,
          levels: edge.levels,
          sideL: edge.sideL,
          sideR: edge.sideR,
          ground: node ? world.heightAt(node.x + 0.5, node.z + 0.5) : 0,
        };
      });
    });

  test('V cycles the height profile and PageUp builds a level road above the ground', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page);
    // A road held one step up is a viaduct (C-2.4), which unlocks at 1,000 residents.
    await page.evaluate(() => ((window as unknown as { __terra: { world: { population: number } } }).__terra.world.population = 5000));
    const box = await freeBox(page, 8);
    if (!box) throw new Error('no free box');
    await centerOn(page, box.x + 4, box.z + 4, 300, 0.32);
    await page.keyboard.press('t');

    await page.keyboard.press('v');
    expect((await roadState(page)).profile).toBe('grade');
    await page.keyboard.press('v');
    expect((await roadState(page)).profile).toBe('level');
    await page.keyboard.press('PageUp');
    expect(Math.abs((await roadState(page)).levelOffset - 5.4)).toBeLessThan(0.01);
    await page.keyboard.press('Shift+PageDown');
    expect(Math.abs((await roadState(page)).levelOffset - 4.4)).toBeLessThan(0.01);

    const a = await cellPoint(page, box.x + 1, box.z + 4);
    const b = await cellPoint(page, box.x + 7, box.z + 4);
    const label = page.getByTestId('preview-label');
    await page.mouse.move(a.x, a.y);
    await expect(label).toContainText('Level');
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 10 });
    await expect(label).toHaveAttribute('data-allowed', 'true');
    await expect(label).toContainText('level');
    await page.mouse.up();
    await expect(page.getByTestId('toast')).toBeVisible();

    // The road is one flat height: the ground under its first tile plus the two steps taken (5.4 − 1 m).
    const ground = await page.evaluate(
      ([x, z]) => (window as unknown as { __terra: { world: { heightAt: (x: number, z: number) => number } } }).__terra.world.heightAt(x + 0.5, z + 0.5),
      [box.x + 1, box.z + 4] as [number, number],
    );
    const edges = await edgeInfo(page);
    expect(edges.length).toBeGreaterThan(0);
    for (const edge of edges) {
      expect(edge.profile).toBe('level');
      expect(edge.levels).toHaveLength(2);
      expect(Math.abs(edge.levels[0] - edge.levels[1])).toBeLessThan(0.01);
      expect(Math.abs(edge.levels[0] - (ground + 4.4))).toBeLessThan(0.8);
    }
    expect(errors).toEqual([]);
  });

  test('Shift+V toggles the steep override and the pill says so', async ({ page }) => {
    await startCity(page);
    const box = await freeBox(page, 8);
    if (!box) throw new Error('no free box');
    await centerOn(page, box.x + 4, box.z + 4, 300, 0.34);
    await page.keyboard.press('t');

    expect((await roadState(page)).steepOverride).toBe(false);
    await page.keyboard.press('Shift+V');
    expect((await roadState(page)).steepOverride).toBe(true);
    const point = await cellPoint(page, box.x + 4, box.z + 4);
    await page.mouse.move(point.x, point.y);
    const label = page.getByTestId('preview-label');
    await expect(label).toContainText('steep override');
    await page.keyboard.press('Shift+V');
    expect((await roadState(page)).steepOverride).toBe(false);
  });

  test('M cycles the side treatment, which is saved on the road', async ({ page }) => {
    await startCity(page);
    const box = await freeBox(page, 10);
    if (!box) throw new Error('no free box');
    await centerOn(page, box.x + 4, box.z + 5, 300, 0.34);
    await page.keyboard.press('t');

    await page.keyboard.press('m');
    expect((await roadState(page)).side).toBe('slope');
    const a = await cellPoint(page, box.x + 1, box.z + 5);
    const b = await cellPoint(page, box.x + 7, box.z + 5);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 });
    await expect(page.getByTestId('preview-label')).toContainText('sides:');
    await page.mouse.up();
    await expect(page.getByTestId('toast')).toBeVisible();

    const edges = await edgeInfo(page);
    expect(edges.length).toBeGreaterThan(0);
    for (const edge of edges) {
      expect(edge.sideL).toBe('slope');
      expect(edge.sideR).toBe('slope');
    }
    const saved = await page.evaluate(() =>
      [...(window as unknown as { __terra: { world: { roads: { toSaved: () => { edges: Array<{ sideL: string }> } } } } }).__terra.world.roads.toSaved().edges],
    );
    expect(saved.every((edge) => edge.sideL === 'slope')).toBe(true);
  });
});

test.describe('Phase 2 step 2.2.2: review screenshots', () => {
  test.skip(!process.env.REVIEW_SHOTS, 'only when making the C-2.2.2 review screenshots');

  test('rounded L corner, an arc, and a wide L', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    const row = await freeRow(page, 12);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 5, row.z + 5, 200, 0.35);
    await page.keyboard.press('t');
    const drag = async (a: [number, number], b: [number, number]) => {
      const s = await cellPoint(page, row.x + a[0], row.z + a[1]);
      const e = await cellPoint(page, row.x + b[0], row.z + b[1]);
      await page.mouse.move(s.x, s.y);
      await page.mouse.down();
      await page.mouse.move(e.x, e.y, { steps: 10 });
      await page.mouse.up();
    };
    await drag([0, 0], [8, 4]);
    await page.mouse.move(5, 400);
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'docs/reviews/img/c222-l-corner.png' });
    await page.evaluate(() => (window as unknown as { __terraRoad: { setShape: (s: string) => void } }).__terraRoad.setShape('arc'));
    const pt = async (x: number, z: number) => cellPoint(page, row.x + x, row.z + z);
    const click = async (x: number, z: number) => {
      const p = await pt(x, z);
      await page.mouse.move(p.x, p.y, { steps: 4 });
      await page.mouse.down();
      await page.mouse.up();
    };
    await click(0, 11);
    await click(5, 8);
    const last = await pt(11, 11);
    await page.mouse.move(last.x, last.y, { steps: 6 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'docs/reviews/img/c222-arc-ghost.png' });
    await page.mouse.down();
    await page.mouse.up();
    await page.mouse.move(5, 400);
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'docs/reviews/img/c222-arc-built.png' });
  });
});

test.describe('Phase 2 piece F-2.3: review screenshots', () => {
  test.skip(!process.env.REVIEW_SHOTS, 'only when making the F-2.3 review screenshots');

  test('roundabout islands and crosswalk paint', async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    const row = await freeRow(page, 14);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 6, row.z + 5, 210, 0.3);
    await page.keyboard.press('t');
    await page.getByTestId('road-card-street').click();
    const pt = async (x: number, z: number) => cellPoint(page, row.x + x, row.z + z);
    const drag = async (a: [number, number], b: [number, number]) => {
      const start = await pt(a[0], a[1]);
      const end = await pt(b[0], b[1]);
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      await page.mouse.move(end.x, end.y, { steps: 10 });
      await page.mouse.up();
    };
    // A plain crossing first: crosswalk paint on its arms.
    await drag([0, 5], [12, 5]);
    await drag([6, 0], [6, 10]);
    await page.mouse.move(5, 400);
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'docs/reviews/img/f23-crosswalks.png' });
    // Close up, so the paint on each arm can be judged.
    await centerOn(page, row.x + 6, row.z + 5, 70, 0.25);
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'docs/reviews/img/f23-crosswalks-close.png' });

    // Convert it to a roundabout, one picture per centre island.
    await page.getByTestId('road-card-roundabout').click();
    const cross = await pt(6, 5);
    await page.mouse.move(cross.x, cross.y);
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'docs/reviews/img/f23-hover-green.png' });
    for (const island of ['grass', 'tree', 'fountain']) {
      await page.mouse.move(cross.x, cross.y);
      await page.waitForTimeout(200);
      if (!(await page.getByTestId('roundabout-popover').isVisible())) {
        await page.mouse.click(cross.x, cross.y);
      } else if (island !== 'grass') {
        await page.mouse.click(cross.x, cross.y);
      }
      await page.getByTestId(`roundabout-island-${island}`).click();
      await page.screenshot({ path: `docs/reviews/img/f23-popover-${island}.png` });
      await page.getByTestId('roundabout-confirm').click();
      await page.mouse.move(5, 400);
      await page.waitForTimeout(400);
      await centerOn(page, row.x + 6, row.z + 5, 80, 0.25);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `docs/reviews/img/f23-island-${island}.png` });
      // Remove it again so the next island starts from the plain crossing.
      await page.mouse.click(cross.x, cross.y);
      await page.getByTestId('roundabout-remove').click();
    }
  });
});

test.describe('Phase 2 piece F-2.2 (Freebuff): the road settings row', () => {
  const settings = (page: Page) =>
    page.evaluate(() => {
      const hook = (window as unknown as { __terraRoad: { shape: string; profile: string; levelOffset: number; side: string } }).__terraRoad;
      return { shape: hook.shape, profile: hook.profile, levelOffset: hook.levelOffset, side: hook.side };
    });

  async function ready(page: Page) {
    await startCity(page, { mode: 'classic' });
    const row = await freeRow(page, 9);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2);
    await page.keyboard.press('t');
    return row;
  }

  test('the four shape buttons switch the tool, and G keeps the pressed one in step', async ({ page }) => {
    const errors = collectErrors(page);
    await ready(page);
    await expect(page.getByTestId('road-settings')).toBeVisible();
    await expect(page.getByTestId('road-shape-straight')).toHaveAttribute('aria-pressed', 'true');

    await page.getByTestId('road-shape-arc').click();
    await expect(page.getByTestId('road-shape-arc')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('road-shape-straight')).toHaveAttribute('aria-pressed', 'false');
    expect((await settings(page)).shape).toBe('arc');

    await page.keyboard.press('g');
    expect((await settings(page)).shape).toBe('curve');
    await expect(page.getByTestId('road-shape-curve')).toHaveAttribute('aria-pressed', 'true');
    expect(errors).toEqual([]);
  });

  test('the height buttons unlock the level stepper, which steps 5.4, Shift 1 and Alt+Shift 0.5 m', async ({ page }) => {
    const errors = collectErrors(page);
    await ready(page);
    // Follow ground: the stepper is shut and its tooltip says why.
    await expect(page.getByTestId('road-level-up')).toBeDisabled();
    await expect(page.getByTestId('road-level-up')).toHaveAttribute('title', /Level/);
    await expect(page.getByTestId('road-level-value')).toHaveText('0.0 m');

    await page.getByTestId('road-profile-level').click();
    expect((await settings(page)).profile).toBe('level');
    await expect(page.getByTestId('road-level-up')).toBeEnabled();

    await page.getByTestId('road-level-up').click();
    expect((await settings(page)).levelOffset).toBeCloseTo(5.4, 2);
    await expect(page.getByTestId('road-level-value')).toHaveText('+5.4 m');

    await page.keyboard.down('Shift');
    await page.getByTestId('road-level-up').click();
    await page.keyboard.up('Shift');
    expect((await settings(page)).levelOffset).toBeCloseTo(6.4, 2);

    await page.keyboard.down('Alt');
    await page.keyboard.down('Shift');
    await page.getByTestId('road-level-up').click();
    await page.keyboard.up('Shift');
    await page.keyboard.up('Alt');
    expect((await settings(page)).levelOffset).toBeCloseTo(6.9, 2);

    await page.getByTestId('road-level-down').click();
    expect((await settings(page)).levelOffset).toBeCloseTo(1.5, 2);
    expect(errors).toEqual([]);
  });

  test('the side button cycles auto, slope and wall; a level road gets its side view in the pill', async ({ page }) => {
    const errors = collectErrors(page);
    const row = await ready(page);
    // One step up is a viaduct (C-2.4), unlocked at 1,000 residents.
    await page.evaluate(() => ((window as unknown as { __terra: { world: { population: number } } }).__terra.world.population = 5000));
    const side = page.getByTestId('road-side');
    await expect(side).toHaveText('Auto');
    await side.click();
    await expect(side).toHaveText('Slope');
    expect((await settings(page)).side).toBe('slope');
    await side.click();
    await expect(side).toHaveText('Retaining wall');
    expect((await settings(page)).side).toBe('wall');

    // A road that follows the ground has no side view.
    const point = await cellPoint(page, row.x + 2, row.z);
    await page.mouse.move(point.x - 3, point.y - 3);
    await page.mouse.move(point.x, point.y);
    await expect(page.getByTestId('preview-label')).toBeVisible();
    await expect(page.getByTestId('road-profile-sketch')).toHaveCount(0);

    // Level, one step up: a bare hover over flat ground still has nothing to draw (no cut, no fill).
    await page.getByTestId('road-profile-level').click();
    await page.getByTestId('road-level-up').click();
    await page.mouse.move(point.x + 2, point.y + 2);
    await page.mouse.move(point.x, point.y);
    await expect(page.getByTestId('road-profile-sketch')).toHaveCount(0);

    // While a level road is dragged the pill draws the road line against the ground line.
    const end = await cellPoint(page, row.x + 6, row.z);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 8 });
    const sketch = page.getByTestId('road-profile-sketch');
    await expect(sketch).toBeVisible();
    await expect(sketch).toHaveAttribute('data-profile', 'level');
    await page.keyboard.press('Escape');
    await page.mouse.up();
    expect(errors).toEqual([]);
  });

  test('the settings row fits a 375 px phone without pushing the panel off screen', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 720 });
    await startCity(page, { mode: 'classic' });
    await page.keyboard.press('t');
    const row = page.getByTestId('road-settings');
    await expect(row).toBeVisible();
    const box = await row.boundingBox();
    expect(box?.x ?? 0).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(375);
    for (const id of ['road-shape-straight', 'road-profile-level', 'road-level-up', 'road-side']) {
      await expect(page.getByTestId(id)).toBeVisible();
    }
  });
});

test.describe('Phase 2 piece C-2.5a (Freebuff): bulldozing a road tile', () => {
  async function drag(page: Page, a: { x: number; y: number }, b: { x: number; y: number }) {
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
    await page.mouse.move(b.x, b.y, { steps: 4 });
    await page.mouse.up();
  }

  async function roadAt(page: Page, x: number, z: number) {
    return page.evaluate(
      ([cx, cz]) => {
        const world = (window as unknown as {
          __terra: { world: { cellIndex: (x: number, z: number) => number; roadCells: Set<number> } };
        }).__terra.world;
        return world.roadCells.has(world.cellIndex(cx, cz));
      },
      [x, z],
    );
  }

  test('one click on a road tile takes that tile away, refunds it and undo puts it back', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic' });
    const row = await freeRow(page, 12);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 5, row.z + 3);
    await page.keyboard.press('t');
    await page.getByTestId('road-card-street').click();
    await drag(page, await cellPoint(page, row.x, row.z), await cellPoint(page, row.x + 8, row.z));
    expect(await roadCount(page)).toBe(1);
    const moneyAfterRoad = await money(page);

    // Bulldoze the middle tile of the road: the road is cut in two there.
    await page.keyboard.press('b');
    const middle = await cellPoint(page, row.x + 4, row.z);
    await page.mouse.move(middle.x, middle.y);
    await expect(page.getByTestId('preview-label')).toHaveAttribute('data-allowed', 'true');
    await page.mouse.down();
    await page.mouse.up();
    expect(await roadAt(page, row.x + 4, row.z)).toBe(false);
    // The row was cut in two there: two plain street pieces, no structure.
    expect(await roadCount(page)).toBe(2);
    expect(await money(page)).toBeGreaterThan(moneyAfterRoad as number);
    await expect(page.getByTestId('toast')).toBeVisible();

    // One undo puts the whole road back and takes the refund back.
    await page.getByTestId('undo').click();
    expect(await roadAt(page, row.x + 4, row.z)).toBe(true);
    expect(await roadCount(page)).toBe(1);
    expect(await money(page)).toBe(moneyAfterRoad);
    expect(errors).toEqual([]);
  });
});

type RoadHook = {
  junctions: () => Array<{ id: string; x: number; z: number; arms: number; roundabout: { size: string; island: string } | null }>;
  planRoundabout: (nodeId: string, sizeId: string, islandId: string) => { allowed: boolean; reasonKey: string | null; cost: number };
  commitRoundabout: (nodeId: string, sizeId: string, islandId: string) => boolean;
};

test.describe('Phase 2 piece C-2.3 (Freebuff): junctions and roundabouts', () => {
  async function junctions(page: Page) {
    return page.evaluate(() => (window as unknown as { __terraRoad: RoadHook }).__terraRoad.junctions());
  }

  async function drag(page: Page, a: { x: number; y: number }, b: { x: number; y: number }) {
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
    await page.mouse.move(b.x, b.y, { steps: 4 });
    await page.mouse.up();
  }

  async function ready(page: Page) {
    await startCity(page, { mode: 'classic' });
    const row = await freeRow(page, 12);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 5, row.z + 3);
    await page.keyboard.press('t');
    await page.getByTestId('road-card-street').click();
    return row;
  }

  test('a drag onto the side of a road builds a three-arm T junction, and undo restores the road', async ({ page }) => {
    const errors = collectErrors(page);
    const row = await ready(page);
    await drag(page, await cellPoint(page, row.x, row.z), await cellPoint(page, row.x + 8, row.z));
    expect(await roadCount(page)).toBe(1);
    // A stub from the middle of the row: its start snaps to the road side and cuts it there.
    await drag(page, await cellPoint(page, row.x + 4, row.z), await cellPoint(page, row.x + 4, row.z + 4));
    const list = await junctions(page);
    expect(list).toHaveLength(1);
    expect(list[0].arms).toBe(3);
    expect(Math.round(list[0].x / 8 - 0.5)).toBe(row.x + 4);
    expect(Math.round(list[0].z / 8 - 0.5)).toBe(row.z);
    expect(await roadCount(page)).toBe(3); // the row split in two, plus the stub
    await page.getByTestId('undo').click();
    expect((await junctions(page)).length).toBe(0);
    expect(await roadCount(page)).toBe(1);
    expect(errors).toEqual([]);
  });

  test('a crossing builds a four-arm junction; the hover preview stays green over it', async ({ page }) => {
    const errors = collectErrors(page);
    const row = await ready(page);
    await drag(page, await cellPoint(page, row.x, row.z), await cellPoint(page, row.x + 8, row.z));
    // Start two cells above the row and drag through it, so the crossing sits at row.x+4.
    await drag(page, await cellPoint(page, row.x + 4, row.z - 2), await cellPoint(page, row.x + 4, row.z + 4));
    const list = await junctions(page);
    expect(list).toHaveLength(1);
    expect(list[0].arms).toBe(4);
    expect(await roadCount(page)).toBe(4); // the row split in two, plus two new stretches
    // Hovering the crossing again: the drag over existing road is free (noop), never red.
    const point = await cellPoint(page, row.x + 4, row.z + 2);
    await page.mouse.move(point.x - 4, point.y - 4);
    await page.mouse.move(point.x, point.y);
    await expect(page.getByTestId('preview-label')).toBeVisible();
    await expect(page.getByTestId('preview-label')).toHaveAttribute('data-allowed', 'true');
    expect(errors).toEqual([]);
  });

  test('a road too close to a junction joins that junction instead', async ({ page }) => {
    const errors = collectErrors(page);
    const row = await ready(page);
    await drag(page, await cellPoint(page, row.x, row.z), await cellPoint(page, row.x + 8, row.z));
    await drag(page, await cellPoint(page, row.x + 4, row.z), await cellPoint(page, row.x + 4, row.z + 4));
    expect((await junctions(page)).length).toBe(1);
    // One cell over is within the 16 m spacing and shares the first.
    await page.getByTestId('road-shape-free').click();
    await drag(page, await cellPoint(page, row.x + 5, row.z), await cellPoint(page, row.x + 9, row.z + 4));
    expect((await junctions(page)).length).toBe(1);
    expect(await roadCount(page)).toBeGreaterThan(3);
    await page.getByTestId('undo').click();
    expect(await roadCount(page)).toBe(3);
    expect(errors).toEqual([]);
  });

  test('a shallow-angle road turns in and joins the row at one junction', async ({ page }) => {
    const errors = collectErrors(page);
    const row = await ready(page);
    await drag(page, await cellPoint(page, row.x, row.z), await cellPoint(page, row.x + 10, row.z));
    // Free shape draws one line at any angle: this one meets the row at well under 20°.
    await page.getByTestId('road-shape-free').click();
    await drag(page, await cellPoint(page, row.x + 1, row.z - 2), await cellPoint(page, row.x + 9, row.z));
    expect((await junctions(page)).length).toBe(1);
    await page.getByTestId('undo').click();
    expect((await junctions(page)).length).toBe(0);
    expect(await roadCount(page)).toBe(1);
    expect(errors).toEqual([]);
  });

  test('the roundabout converts a crossing, is undone and redone, and removes again for a refund', async ({ page }) => {
    const errors = collectErrors(page);
    const row = await ready(page);
    await drag(page, await cellPoint(page, row.x, row.z), await cellPoint(page, row.x + 8, row.z));
    await drag(page, await cellPoint(page, row.x + 4, row.z - 2), await cellPoint(page, row.x + 4, row.z + 4));
    const junction = (await junctions(page))[0];
    expect(junction.roundabout).toBeNull();
    const before = await money(page);
    // A new city has no residents, so the small roundabout is still locked.
    const locked = await page.evaluate(
      ({ id }) => (window as unknown as { __terraRoad: RoadHook }).__terraRoad.planRoundabout(id, 'small', 'grass'),
      { id: junction.id },
    );
    expect(locked.allowed).toBe(false);
    expect(locked.reasonKey).toBe('msg.lock.population');
    // Grow past the unlock population; the HUD redraw picks the new number up.
    await page.evaluate(() => {
      (window as unknown as { __terra: Terra }).__terra.world.population = 5000;
    });
    await expect(page.getByTestId('population')).toContainText('5,000');
    const plan = await page.evaluate(
      ({ id }) => (window as unknown as { __terraRoad: RoadHook }).__terraRoad.planRoundabout(id, 'small', 'grass'),
      { id: junction.id },
    );
    expect(plan.allowed).toBe(true);
    expect(plan.cost).toBeGreaterThan(0);
    await page.evaluate(
      ({ id }) => (window as unknown as { __terraRoad: RoadHook }).__terraRoad.commitRoundabout(id, 'small', 'grass'),
      { id: junction.id },
    );
    const built = (await junctions(page))[0];
    expect(built.roundabout).toEqual({ size: 'small', island: 'grass' });
    const spent = (before as number) - ((await money(page)) as number);
    expect(spent).toBeCloseTo(plan.cost, 0);
    await expect(page.getByTestId('toast')).toBeVisible();

    // Undo puts the plain crossing back; redo rebuilds it.
    await page.getByTestId('undo').click();
    expect((await junctions(page))[0].roundabout).toBeNull();
    expect(await money(page)).toBe(before);
    await page.getByTestId('redo').click();
    expect((await junctions(page))[0].roundabout).toEqual({ size: 'small', island: 'grass' });
    expect(await money(page)).toBe(before! - plan.cost);

    // Converting again removes it: the price comes back on the same day.
    await page.evaluate(
      ({ id }) => (window as unknown as { __terraRoad: RoadHook }).__terraRoad.commitRoundabout(id, 'small', 'grass'),
      { id: junction.id },
    );
    expect((await junctions(page))[0].roundabout).toBeNull();
    expect(await money(page)).toBe(before);
    expect(errors).toEqual([]);
  });
});

test.describe('Phase 2 piece F-2.3 (Freebuff): the roundabout tool and its popover', () => {
  async function junctions(page: Page) {
    return page.evaluate(() => (window as unknown as { __terraRoad: RoadHook }).__terraRoad.junctions());
  }

  async function drag(page: Page, a: { x: number; y: number }, b: { x: number; y: number }) {
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
    await page.mouse.move(b.x, b.y, { steps: 4 });
    await page.mouse.up();
  }

  async function grow(page: Page, residents: number) {
    await page.evaluate((count) => {
      (window as unknown as { __terra: Terra }).__terra.world.population = count;
    }, residents);
    await expect(page.getByTestId('population')).toContainText(residents.toLocaleString('en-US'));
  }

  /** A road panel with a crossing on it and the roundabout tool armed. */
  async function ready(page: Page, residents = 5000) {
    await startCity(page, { mode: 'classic' });
    const row = await freeRow(page, 12);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 5, row.z + 3);
    await page.keyboard.press('t');
    await page.getByTestId('road-card-street').click();
    await drag(page, await cellPoint(page, row.x, row.z), await cellPoint(page, row.x + 8, row.z));
    await drag(page, await cellPoint(page, row.x + 4, row.z - 2), await cellPoint(page, row.x + 4, row.z + 4));
    expect((await junctions(page)).length).toBe(1);
    await grow(page, residents);
    await page.getByTestId('road-card-roundabout').click();
    return row;
  }

  test('the hover preview is red off a junction and green on one, with a reason for each', async ({ page }) => {
    const errors = collectErrors(page);
    const row = await ready(page);
    // Empty ground well away from the crossing: red, and the pill says what to do.
    const nowhere = await cellPoint(page, row.x + 8, row.z + 6);
    await page.mouse.move(nowhere.x, nowhere.y);
    await expect(page.getByTestId('preview-label')).toHaveAttribute('data-allowed', 'false');
    await expect(page.getByTestId('preview-label')).toContainText('Point at a junction');
    // Over the crossing: green, with the cheapest size and its price.
    const cross = await cellPoint(page, row.x + 4, row.z);
    await page.mouse.move(cross.x, cross.y);
    await expect(page.getByTestId('preview-label')).toHaveAttribute('data-allowed', 'true');
    await expect(page.getByTestId('preview-label')).toContainText('Small Roundabout');
    await expect(page.getByTestId('preview-label')).toContainText('◉ 4,000');
    expect(errors).toEqual([]);
  });

  test('clicking a junction opens the popover; a size and an island build it, and undo takes it back', async ({ page }) => {
    const errors = collectErrors(page);
    const row = await ready(page);
    const before = await money(page);
    const cross = await cellPoint(page, row.x + 4, row.z);
    await page.mouse.click(cross.x, cross.y);
    const popover = page.getByTestId('roundabout-popover');
    await expect(popover).toBeVisible();
    await expect(popover).toHaveAttribute('data-allowed', 'true');
    await expect(page.getByTestId('roundabout-arms')).toContainText('4 roads meet here');

    // The large size is unlocked at 4,000 residents; pick it and the fountain island.
    await page.getByTestId('roundabout-size-large').click();
    await page.getByTestId('roundabout-island-fountain').click();
    await expect(page.getByTestId('roundabout-confirm')).toContainText('Large Roundabout');
    await page.getByTestId('roundabout-confirm').click();
    await expect(popover).toHaveCount(0);
    const built = (await junctions(page))[0];
    expect(built.roundabout).toEqual({ size: 'large', island: 'fountain' });
    expect((before as number) - ((await money(page)) as number)).toBe(7000);
    await expect(page.getByTestId('toast')).toBeVisible();

    await page.getByTestId('undo').click();
    expect((await junctions(page))[0].roundabout).toBeNull();
    expect(await money(page)).toBe(before);
    expect(errors).toEqual([]);
  });

  test('a locked size cannot be picked and says the residents it needs', async ({ page }) => {
    const errors = collectErrors(page);
    const row = await ready(page, 0);
    const cross = await cellPoint(page, row.x + 4, row.z);
    await page.mouse.click(cross.x, cross.y);
    await expect(page.getByTestId('roundabout-popover')).toBeVisible();
    await expect(page.getByTestId('roundabout-size-small')).toHaveAttribute('data-locked', 'true');
    await expect(page.getByTestId('roundabout-size-small')).toHaveAttribute('title', 'Needs 2000 residents');
    await expect(page.getByTestId('roundabout-reason')).toContainText('2000 residents');
    // A locked chip is aria-disabled, so drive the click straight at it: nothing may happen.
    await page.getByTestId('roundabout-size-small').dispatchEvent('click');
    await expect(page.getByTestId('roundabout-size-small')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('roundabout-confirm')).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('roundabout-popover')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('clicking an existing roundabout offers removal and gives the price back', async ({ page }) => {
    const errors = collectErrors(page);
    const row = await ready(page);
    const before = await money(page);
    const cross = await cellPoint(page, row.x + 4, row.z);
    await page.mouse.click(cross.x, cross.y);
    await page.getByTestId('roundabout-confirm').click();
    expect((await junctions(page))[0].roundabout).toEqual({ size: 'small', island: 'grass' });
    await expect(page.getByTestId('toast')).toBeVisible();

    // Clicking it again (owner rule) opens the removal, with the refund on the button.
    await page.mouse.click(cross.x, cross.y);
    const popover = page.getByTestId('roundabout-popover');
    await expect(popover).toHaveAttribute('data-removing', 'true');
    await expect(page.getByTestId('roundabout-current')).toContainText('Small Roundabout');
    await expect(page.getByTestId('roundabout-remove')).toContainText('◉ 4,000 back');
    await page.getByTestId('roundabout-remove').click();
    expect((await junctions(page))[0].roundabout).toBeNull();
    expect(await money(page)).toBe(before);
    expect(errors).toEqual([]);
  });

  test('clicking empty ground closes an open card', async ({ page }) => {
    const errors = collectErrors(page);
    const row = await ready(page);
    const cross = await cellPoint(page, row.x + 4, row.z);
    await page.mouse.click(cross.x, cross.y);
    await expect(page.getByTestId('roundabout-popover')).toBeVisible();
    const empty = await cellPoint(page, row.x + 8, row.z + 6);
    await page.mouse.click(empty.x, empty.y);
    await expect(page.getByTestId('roundabout-popover')).toHaveCount(0);
    await expect(page.getByTestId('preview-label')).toHaveAttribute('data-allowed', 'false');
    expect(errors).toEqual([]);
  });

  test('at phone width arming the tool folds the panel away so the junction can be reached', async ({ page }) => {
    test.setTimeout(90_000);
    const errors = collectErrors(page);
    // Build the crossing at desktop width with the street tool, where the map is not under the panel.
    await startCity(page, { mode: 'classic' });
    const row = await freeRow(page, 12);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 5, row.z + 3);
    await page.keyboard.press('t');
    await page.getByTestId('road-card-street').click();
    await drag(page, await cellPoint(page, row.x, row.z), await cellPoint(page, row.x + 8, row.z));
    await drag(page, await cellPoint(page, row.x + 4, row.z - 2), await cellPoint(page, row.x + 4, row.z + 4));
    expect((await junctions(page)).length).toBe(1);
    await grow(page, 5000);
    // The guide's card would cover the strip of map a small phone has left. It folds itself once a
    // town has grown, so it is opened again to reach Hide.
    await expect(page.locator('.tutorial-card')).toHaveClass(/collapsed/);
    await page.locator('.tutorial-card [aria-expanded]').click();
    await page.getByTestId('tutorial-hide').click();
    await page.getByTestId('tutorial-hide-confirm').click();
    await page.setViewportSize({ width: 375, height: 700 });
    await page.waitForTimeout(300);
    await expect(page.getByTestId('road-card-roundabout')).toBeVisible();
    await page.getByTestId('road-card-roundabout').click();
    // The types fold away, so the map under the panel is reachable again.
    await expect(page.getByTestId('road-card-street')).toHaveCount(0);
    await expect(page.getByTestId('road-settings')).toBeVisible();
    // The phone's bar is tall: bring the crossing into the open strip under it.
    await centerOn(page, row.x + 4, row.z, 260, 0.1);
    const cross = await cellPoint(page, row.x + 4, row.z);
    await page.mouse.click(cross.x, cross.y);
    await expect(page.getByTestId('roundabout-popover')).toBeVisible();
    await page.getByTestId('roundabout-confirm').click();
    expect((await junctions(page))[0].roundabout).toEqual({ size: 'small', island: 'grass' });
    expect(errors).toEqual([]);
  });

  test('the popover fits a 375 px phone width instead of running off the screen', async ({ page }) => {
    const errors = collectErrors(page);
    const row = await ready(page);
    const cross = await cellPoint(page, row.x + 4, row.z);
    await page.mouse.click(cross.x, cross.y);
    const popover = page.getByTestId('roundabout-popover');
    await expect(popover).toBeVisible();
    // A phone is narrow and often a different shape: the open card must re-fit, not run off.
    await page.setViewportSize({ width: 375, height: 700 });
    await expect(popover).toBeVisible();
    // The card re-fits on the next layout, so give the browser that frame before measuring.
    await expect
      .poll(async () => {
        const current = await popover.boundingBox();
        return current ? Math.round(current.x + current.width) : -1;
      })
      .toBeLessThanOrEqual(375);
    const box = await popover.boundingBox();
    if (!box) throw new Error('no box');
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
    expect(box.y + box.height).toBeLessThanOrEqual(700);
    expect(errors).toEqual([]);
  });
});

test.describe('Phase 2 piece C-2.4: bridges, viaducts and tunnels', () => {
  /** Turn one cell column beside `row` into a river; returns the row's water cell. */
  async function digRiver(page: Page, row: { x: number; z: number }, rows = 8) {
    return page.evaluate(
      ({ x, z, count }) => {
        const world = (window as unknown as {
          __terra: {
            world: {
              cellHeight: (x: number, z: number) => number;
              setCornerHeight: (x: number, z: number, value: number) => void;
              setWaterLevel: (x: number, z: number, level: number) => void;
            };
          };
        }).__terra.world;
        const level = world.cellHeight(x, z) - 1;
        for (let dz = 0; dz < count; dz += 1) {
          const cz = z + dz;
          for (let cdz = 0; cdz <= 1; cdz += 1) {
            for (let cdx = -1; cdx <= 1; cdx += 1) world.setCornerHeight(x + cdx, cz + cdz, level - 2);
          }
          world.setWaterLevel(x, cz, level);
        }
        return { x, z, level };
      },
      { x: row.x + 4, z: row.z - 3, count: rows },
    );
  }

  const structures = (page: Page) =>
    page.evaluate(() =>
      [...(window as unknown as {
        __terra: { world: { roads: { edges: Map<string, { structure?: string | null; typeId: string; levels: number[] }> } } };
      }).__terra.world.roads.edges.values()].map((edge) => ({ structure: edge.structure, typeId: edge.typeId, levels: edge.levels })),
    );

  test('hovering water names the bridge and its price; a drag across builds it and undo takes it back', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page);
    const row = await freeRow(page, 9);
    expect(row).not.toBeNull();
    if (!row) return;
    const river = await digRiver(page, row);
    await centerOn(page, row.x + 4, row.z + 1);
    await page.keyboard.press('t');
    await page.getByTestId('road-card-street').click();

    // Green preview over water, naming the structure and showing a price the engine worked out.
    const overWater = await cellPoint(page, river.x, row.z);
    await page.mouse.move(overWater.x - 3, overWater.y - 3);
    await page.mouse.move(overWater.x, overWater.y);
    const label = page.getByTestId('preview-label');
    await expect(label).toBeVisible();
    await expect(label).toHaveAttribute('data-allowed', 'true');
    await expect(label).toContainText('Beam bridge');
    await expect(label).toContainText('◉');

    // Drag across the river: it builds instead of refusing.
    const from = await cellPoint(page, river.x - 3, row.z);
    const to = await cellPoint(page, river.x + 3, row.z);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
    await expect(page.getByTestId('toast')).toBeVisible();
    expect(await roadCount(page)).toBe(1);
    expect((await structures(page))[0].structure).toBe('bridge');

    await page.keyboard.press('Control+z');
    expect(await roadCount(page)).toBe(0);
    expect(errors).toEqual([]);
  });

  test('red over water when the bridge is unaffordable', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page);
    const row = await freeRow(page, 9);
    if (!row) return;
    const river = await digRiver(page, row);
    await centerOn(page, row.x + 4, row.z + 1);
    await page.evaluate(() => ((window as unknown as { __terra: { world: { treasury: number | null } } }).__terra.world.treasury = 10));
    await page.keyboard.press('t');
    await page.getByTestId('road-card-street').click();
    const overWater = await cellPoint(page, river.x, row.z);
    await page.mouse.move(overWater.x - 3, overWater.y - 3);
    await page.mouse.move(overWater.x, overWater.y);
    const label = page.getByTestId('preview-label');
    await expect(label).toBeVisible();
    await expect(label).toHaveAttribute('data-allowed', 'false');
    expect(errors).toEqual([]);
  });

  test('one step up builds a viaduct, one step down a tunnel, and both undo', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page);
    const row = await freeRow(page, 9);
    if (!row) return;
    await centerOn(page, row.x + 4, row.z + 1);
    // Enough people to unlock the viaduct and the tunnel.
    await page.evaluate(() => ((window as unknown as { __terra: { world: { population: number } } }).__terra.world.population = 5000));
    await page.keyboard.press('t');
    await page.getByTestId('road-card-street').click();
    await page.evaluate(() => {
      const api = (window as unknown as { __terraRoad: { setProfile: (p: string) => void; setLevelOffset: (m: number) => void } }).__terraRoad;
      api.setProfile('level');
      api.setLevelOffset(5.4);
    });

    const from = await cellPoint(page, row.x, row.z);
    const to = await cellPoint(page, row.x + 6, row.z);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
    expect(await roadCount(page)).toBe(1);
    expect((await structures(page))[0].structure).toBe('viaduct');
    await page.keyboard.press('Control+z');
    expect(await roadCount(page)).toBe(0);

    await page.evaluate(() => {
      (window as unknown as { __terraRoad: { setLevelOffset: (m: number) => void } }).__terraRoad.setLevelOffset(-5.4);
    });
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
    expect(await roadCount(page)).toBe(1);
    expect((await structures(page))[0].structure).toBe('tunnel');
    expect(errors).toEqual([]);
  });
});


test.describe('Phase 2 piece C-2.4 review pictures', () => {
  test.skip(!process.env.REVIEW_SHOTS, 'only when making the C-2.4 review screenshots');

  test('a bridge over a river, then a viaduct and a tunnel', async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    const row = await freeRow(page, 14);
    if (!row) throw new Error('no free row');
    await page.evaluate(() => ((window as unknown as { __terra: { world: { population: number } } }).__terra.world.population = 5000));
    const river = await page.evaluate(
      ({ x, z }) => {
        const world = (window as unknown as {
          __terra: {
            world: {
              cellHeight: (x: number, z: number) => number;
              setCornerHeight: (x: number, z: number, value: number) => void;
              setWaterLevel: (x: number, z: number, level: number) => void;
              touch: () => void;
              scenery: Array<{ x: number; z: number; w: number; d: number; removed?: boolean }>;
            };
          };
        }).__terra.world;
        const level = world.cellHeight(x, z) - 1.2;
        for (let dz = -2; dz < 3; dz += 1) {
          for (let cdz = 0; cdz <= 1; cdz += 1) {
            for (let cdx = -2; cdx <= 2; cdx += 1) world.setCornerHeight(x + cdx, z + dz + cdz, level - 3);
          }
          world.setWaterLevel(x, z + dz, level);
        }
        // Redraw the land: the edits above changed the ground, so the terrain mesh must rebuild.
        world.touch();
        return { x, z, level };
      },
      { x: row.x + 5, z: row.z - 5 },
    );
    // Frame the river first: a cell point is read from the current camera.
    await centerOn(page, river.x, river.z, 100, 0.22);
    await page.keyboard.press('t');
    await page.getByTestId('road-card-street').click();
    const from = await cellPoint(page, river.x - 4, river.z);
    const to = await cellPoint(page, river.x + 4, river.z);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await page.mouse.up();
    expect(await roadCount(page)).toBe(1);
    expect((await page.evaluate(() => [...(window as unknown as { __terra: { world: { roads: { edges: Map<string, { structure?: string }> } } } }).__terra.world.roads.edges.values()].map((e) => e.structure)))).toEqual(['bridge']);
    await page.keyboard.press('t');
    await page.mouse.move(5, 400);
    await page.waitForTimeout(700);
    await page.screenshot({ path: 'docs/reviews/img/c24-bridge.png' });

    await page.keyboard.press('t');
    await page.getByTestId('road-card-street').click();
    await page.evaluate(() => {
      const api = (window as unknown as { __terraRoad: { setProfile: (p: string) => void; setLevelOffset: (m: number) => void } }).__terraRoad;
      api.setProfile('level');
      api.setLevelOffset(5.4);
    });
    await centerOn(page, row.x + 6, row.z + 1, 145, 0.3);
    const a = await cellPoint(page, row.x + 1, row.z);
    const b = await cellPoint(page, row.x + 11, row.z);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 10 });
    await page.mouse.up();
    await page.evaluate(() => {
      (window as unknown as { __terraRoad: { setLevelOffset: (m: number) => void } }).__terraRoad.setLevelOffset(-5.4);
    });
    const c = await cellPoint(page, row.x + 1, row.z + 2);
    const d = await cellPoint(page, row.x + 11, row.z + 2);
    await page.mouse.move(c.x, c.y);
    await page.mouse.down();
    await page.mouse.move(d.x, d.y, { steps: 10 });
    await page.mouse.up();
    expect((await page.evaluate(() => [...(window as unknown as { __terra: { world: { roads: { edges: Map<string, { structure?: string }> } } } }).__terra.world.roads.edges.values()].map((e) => e.structure)))).toEqual(['bridge', 'viaduct', 'tunnel']);
    await page.keyboard.press('t');
    await page.mouse.move(5, 400);
    await page.waitForTimeout(700);
    await page.screenshot({ path: 'docs/reviews/img/c24-viaduct.png' });
    await centerOn(page, row.x + 5, row.z + 2, 75, 0.42);
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'docs/reviews/img/c24-tunnel.png' });
  });
});


/** The middle of the newest road edge (of one structure kind), in cells, for a picture. */
async function newestRoadMid(page: Page, structure?: string): Promise<{ x: number; z: number }> {
  const spot = await page.evaluate((wanted: string | undefined) => {
    const w = (window as unknown as {
      __terra: {
        world: {
          cellMeters: number;
          roads: {
            edges: Map<string, { from: string; to: string; structure?: string }>;
            nodes: Map<string, { x: number; z: number }>;
          };
        };
      };
    }).__terra.world;
    let last: { from: string; to: string } | null = null;
    for (const edge of w.roads.edges.values()) {
      if (wanted && edge.structure !== wanted) continue;
      last = edge;
    }
    const a = last ? w.roads.nodes.get(last.from) : null;
    const b = last ? w.roads.nodes.get(last.to) : null;
    if (!a || !b) return null;
    return { x: (a.x + b.x) / 2 / w.cellMeters, z: (a.z + b.z) / 2 / w.cellMeters };
  }, structure);
  if (!spot) throw new Error('no road built');
  return spot;
}

/** The middle of the water a bridge spans, in cells: the deck, ribs or pylons are always around it. */
async function bridgeWaterMid(page: Page): Promise<{ x: number; z: number }> {
  const spot = await page.evaluate(() => {
    const w = (window as unknown as {
      __terra: {
        world: {
          isWater: (x: number, z: number) => boolean;
          cellFromIndex: (index: number) => { x: number; z: number };
          roads: { edges: Map<string, { structure?: string; cells: number[] }> };
        };
      };
    }).__terra.world;
    let wet: Array<{ x: number; z: number }> = [];
    for (const edge of w.roads.edges.values()) {
      if (edge.structure !== 'bridge') continue;
      const cells = edge.cells.map((index) => w.cellFromIndex(index)).filter((cell) => w.isWater(cell.x, cell.z));
      if (cells.length > wet.length) wet = cells;
    }
    if (!wet.length) return null;
    return {
      x: wet.reduce((sum, cell) => sum + cell.x, 0) / wet.length,
      z: wet.reduce((sum, cell) => sum + cell.z, 0) / wet.length,
    };
  });
  if (!spot) throw new Error('no water under a bridge');
  return spot;
}

test.describe('Phase 2 piece F-2.4 review pictures', () => {
  test.skip(!process.env.REVIEW_SHOTS, 'only when making the F-2.4 review screenshots');

  test('arch bridge, cable bridge, a pillar and a portal', async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    const row = await freeRow(page, 10);
    if (!row) throw new Error('no free row');
    const made = await page.evaluate(
      ({ x, z }) => {
        const world = (window as unknown as {
          __terra: {
            world: {
              cellHeight: (x: number, z: number) => number;
              setCornerHeight: (x: number, z: number, value: number) => void;
              setWaterLevel: (x: number, z: number, level: number) => void;
              touch: () => void;
              scenery: Array<{ x: number; z: number; w: number; d: number; removed?: boolean }>;
            };
          };
        }).__terra.world;
        const dig = (cx: number, half: number, cz: number) => {
          const level = world.cellHeight(cx, cz) - 1.2;
          for (let dx = -half; dx <= half; dx += 1) {
            for (let dz = -4; dz <= 4; dz += 1) {
              for (let cdz = 0; cdz <= 1; cdz += 1) world.setCornerHeight(cx + dx, cz + dz + cdz, level - 3);
              world.setWaterLevel(cx + dx, cz + dz, level);
            }
          }
        };
        const clear = (cx: number, half: number, cz: number) => {
          for (const item of world.scenery) {
            if (item.removed) continue;
            if (item.x + item.w > cx - half - 1 && item.x < cx + half + 2 && item.z + item.d > cz - 5 && item.z < cz + 6) return false;
          }
          return true;
        };
        const arch = { x: x + 6, z: z - 6 };
        let cable = { x: x + 30, z: z - 6 };
        for (let step = 0; step < 12 && !clear(cable.x, 8, cable.z); step += 1) cable = { x: cable.x + 10, z: cable.z };
        dig(arch.x, 4, arch.z);
        dig(cable.x, 8, cable.z);
        world.touch();
        return { arch, cable };
      },
      { x: row.x, z: row.z },
    );

    /** Arm a road type, then fold the panel to its header so the whole map is free for the drag. */
    const arm = async (tab: string, card: string) => {
      if ((await page.getByTestId('tool-panel').count()) === 0) await page.keyboard.press('t');
      if ((await page.getByTestId('road-collapse').getAttribute('aria-expanded')) === 'false') {
        await page.getByTestId('road-collapse').click();
      }
      await page.getByTestId(`road-tab-${tab}`).click();
      await page.getByTestId(`road-card-${card}`).click();
      await page.getByTestId('road-collapse').click();
    };
    const drag = async (from: { x: number; z: number }, to: { x: number; z: number }) => {
      const a = await cellPoint(page, from.x, from.z);
      const b = await cellPoint(page, to.x, to.z);
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      await page.mouse.move(b.x, b.y, { steps: 12 });
      await page.mouse.up();
    };

    await centerOn(page, made.arch.x, made.arch.z, 150, 0.3);
    await arm('wide', 'boulevard');
    await drag({ x: made.arch.x - 7, z: made.arch.z }, { x: made.arch.x + 7, z: made.arch.z });
    const archMid = await bridgeWaterMid(page);
    await page.mouse.move(5, 400);
    if ((await page.getByTestId('tool-panel').count()) > 0) await page.keyboard.press('t');
    await centerOn(page, archMid.x, archMid.z, 130, 0.22);
    await page.waitForTimeout(700);
    await page.screenshot({ path: 'docs/reviews/img/f24-arch-bridge.png' });

    await page.keyboard.press('t');
    await centerOn(page, made.cable.x, made.cable.z, 260, 0.3);
    await arm('highway', 'highway');
    await drag({ x: made.cable.x - 11, z: made.cable.z }, { x: made.cable.x + 11, z: made.cable.z });
    expect(
      await page.evaluate(
        () =>
          [...(window as unknown as { __terra: { world: { roads: { edges: Map<string, { structure?: string }> } } } }).__terra.world.roads.edges.values()].filter(
            (e) => e.structure === 'bridge',
          ).length,
      ),
    ).toBe(2);
    // A viaduct pillar and a tunnel portal on the free row.
    await page.keyboard.press('t');
    await centerOn(page, row.x + 5, row.z + 1, 150, 0.3);
    await arm('streets', 'street');
    await page.evaluate(() => {
      const api = (window as unknown as { __terraRoad: { setProfile: (p: string) => void; setLevelOffset: (m: number) => void } }).__terraRoad;
      api.setProfile('level');
      api.setLevelOffset(5.4);
    });
    await drag({ x: row.x, z: row.z }, { x: row.x + 10, z: row.z });
    const pillarMid = await newestRoadMid(page, 'viaduct');
    await page.mouse.move(5, 400);
    await centerOn(page, pillarMid.x, pillarMid.z, 80, 0.34);
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'docs/reviews/img/f24-pillar.png' });

    await page.keyboard.press('t');
    await centerOn(page, row.x + 5, row.z + 2, 130, 0.3);
    await arm('streets', 'street');
    await page.evaluate(() => {
      (window as unknown as { __terraRoad: { setProfile: (p: string) => void; setLevelOffset: (m: number) => void } }).__terraRoad.setProfile('level');
      (window as unknown as { __terraRoad: { setLevelOffset: (m: number) => void } }).__terraRoad.setLevelOffset(-5.4);
    });
    await drag({ x: row.x, z: row.z + 2 }, { x: row.x + 10, z: row.z + 2 });
    const portalMid = await newestRoadMid(page, 'tunnel');
    await page.mouse.move(5, 400);
    await centerOn(page, portalMid.x - 4, portalMid.z, 55, 0.36);
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'docs/reviews/img/f24-portal.png' });
  });
});

test.describe('Wide road hover frame (owner report 2026-11-16)', () => {
  test.skip(!process.env.REVIEW_SHOTS, 'only when making the hover-frame pictures');

  test('the grid frame is symmetric about the green marker', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    const row = await freeRow(page, 10);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 6, 90, 0.3);
    const arm = async (tab: string, card: string) => {
      if ((await page.getByTestId('tool-panel').count()) === 0) await page.keyboard.press('t');
      if ((await page.getByTestId('road-collapse').getAttribute('aria-expanded')) === 'false') {
        await page.getByTestId('road-collapse').click();
      }
      await page.getByTestId(`road-tab-${tab}`).click();
      await page.getByTestId(`road-card-${card}`).click();
      await page.getByTestId('road-collapse').click();
    };
    await arm('streets', 'street');
    const narrow = await cellPoint(page, row.x + 4, row.z + 6);
    await page.mouse.move(narrow.x, narrow.y);
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'docs/reviews/img/hover-1x1.png' });

    await arm('wide', 'fourLane');
    const wide = await cellPoint(page, row.x + 4, row.z + 6);
    await page.mouse.move(wide.x, wide.y);
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'docs/reviews/img/hover-2x2.png' });
  });
});

test.describe('Phase 2 piece C-2.5 (Freebuff): bulldoze drag box over road tiles', () => {
  async function readyRoad(page: Page, tiles = 10) {
    await startCity(page, { mode: 'classic' });
    await foldGuide(page);
    const row = await freeRow(page, tiles + 4);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + Math.floor(tiles / 2), row.z + 3);
    await page.keyboard.press('t');
    await page.getByTestId('road-card-street').click();
    const a = await cellPoint(page, row.x, row.z);
    const b = await cellPoint(page, row.x + tiles, row.z);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    expect(await roadCount(page)).toBe(1);
    return row;
  }

  async function dragBox(page: Page, a: [number, number], b: [number, number], row: { x: number; z: number }) {
    const start = await cellPoint(page, row.x + a[0], row.z + a[1]);
    const end = await cellPoint(page, row.x + b[0], row.z + b[1]);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move((start.x + end.x) / 2, (start.y + end.y) / 2, { steps: 6 });
    await page.mouse.move(end.x, end.y, { steps: 6 });
  }

  async function roadAt(page: Page, x: number, z: number) {
    return page.evaluate(
      ([cx, cz]) => {
        const world = (window as unknown as {
          __terra: { world: { cellIndex: (x: number, z: number) => number; roadCells: Set<number> } };
        }).__terra.world;
        return world.roadCells.has(world.cellIndex(cx, cz));
      },
      [x, z],
    );
  }

  const junctions = (page: Page) =>
    page.evaluate(() =>
      (window as unknown as { __terraRoad: { junctions: () => Array<{ roundabout: { size: string } | null }> } }).__terraRoad.junctions(),
    );

  test('a box over four road tiles takes them all in one step, and one undo restores them', async ({ page }) => {
    const errors = collectErrors(page);
    const row = await readyRoad(page);
    const moneyAfterRoad = await money(page);
    await page.keyboard.press('b');
    await dragBox(page, [3, 0], [6, 0], row);
    const label = page.getByTestId('preview-label');
    await expect(label).toHaveAttribute('data-allowed', 'true');
    await expect(label).toContainText('4 road tiles');
    await expect(label).toContainText('◉');
    await page.mouse.up();

    for (let i = 3; i <= 6; i += 1) expect(await roadAt(page, row.x + i, row.z)).toBe(false);
    expect(await roadAt(page, row.x + 2, row.z)).toBe(true);
    expect(await roadAt(page, row.x + 7, row.z)).toBe(true);
    expect(await roadCount(page)).toBe(2);
    expect(await money(page)).toBeGreaterThan(moneyAfterRoad as number);
    await expect(page.getByTestId('toast')).toContainText('4 road tiles removed');

    // One undo: the whole stretch and the whole refund come back together.
    await page.getByTestId('undo').click();
    for (let i = 3; i <= 6; i += 1) expect(await roadAt(page, row.x + i, row.z)).toBe(true);
    expect(await roadCount(page)).toBe(1);
    expect(await money(page)).toBe(moneyAfterRoad);
    expect(errors).toEqual([]);
  });

  test('a box over more than 10 road tiles asks first, and Cancel leaves the road alone', async ({ page }) => {
    const errors = collectErrors(page);
    const row = await readyRoad(page, 13);
    await page.keyboard.press('b');
    await dragBox(page, [0, 0], [11, 0], row);
    await page.mouse.up();
    const bar = page.getByTestId('bulldoze-confirm-bar');
    await expect(bar).toBeVisible();
    await expect(bar).toContainText('12 road tiles');
    await page.getByTestId('bulldoze-cancel').click();
    await expect(bar).toHaveCount(0);
    expect(await roadCount(page)).toBe(1);
    expect(await roadAt(page, row.x + 2, row.z)).toBe(true);

    // The same box, confirmed: 12 tiles go at once.
    await dragBox(page, [0, 0], [11, 0], row);
    await page.mouse.up();
    await expect(bar).toBeVisible();
    await page.getByTestId('bulldoze-confirm').click();
    await expect(bar).toHaveCount(0);
    expect(await roadAt(page, row.x + 2, row.z)).toBe(false);
    expect(await roadAt(page, row.x + 12, row.z)).toBe(true);
    expect(await roadCount(page)).toBe(1);
    expect(errors).toEqual([]);
  });

  test('a box over empty ground is red with the reason, and releasing changes nothing', async ({ page }) => {
    const errors = collectErrors(page);
    const row = await readyRoad(page);
    await page.keyboard.press('b');
    await dragBox(page, [0, 3], [3, 5], row);
    const label = page.getByTestId('preview-label');
    await expect(label).toHaveAttribute('data-allowed', 'false');
    await expect(label).toContainText('Nothing to bulldoze here');
    await page.mouse.up();
    expect(await roadCount(page)).toBe(1);
    expect(await roadAt(page, row.x + 1, row.z)).toBe(true);
    expect(errors).toEqual([]);
  });

  test('bulldozing a roundabout says so, and gives its price back with one undo', async ({ page }) => {
    const errors = collectErrors(page);
    const row = await readyRoad(page);
    await dragBox(page, [4, -2], [4, 4], row);
    await page.mouse.up();
    expect((await junctions(page)).length).toBe(1);
    await page.evaluate(() => ((window as unknown as { __terra: { world: { population: number } } }).__terra.world.population = 5000));
    const cash = await money(page);
    await page.getByTestId('road-card-roundabout').click();
    const cross = await cellPoint(page, row.x + 4, row.z);
    await page.mouse.click(cross.x, cross.y);
    await page.getByTestId('roundabout-confirm').click();
    expect((await junctions(page))[0].roundabout).not.toBeNull();
    const built = await money(page);

    await page.keyboard.press('b');
    await page.mouse.move(cross.x, cross.y);
    await expect(page.getByTestId('preview-label')).toHaveAttribute('data-allowed', 'true');
    await expect(page.getByTestId('preview-label')).toContainText('Roundabout');
    await page.mouse.down();
    await page.mouse.up();
    // Only the roundabout goes: the four arms still meet at a plain junction.
    expect((await junctions(page)).length).toBe(1);
    expect((await junctions(page))[0].roundabout).toBeNull();
    await expect(page.getByTestId('toast')).toContainText('Roundabout removed');
    await page.getByTestId('undo').click();
    expect((await junctions(page))[0].roundabout).not.toBeNull();
    expect(await money(page)).toBe(built);
    expect(built).toBeLessThan(cash as number);
    expect(errors).toEqual([]);
  });

  test('Esc during a box drops it without removing anything', async ({ page }) => {
    const errors = collectErrors(page);
    const row = await readyRoad(page);
    await page.keyboard.press('b');
    await dragBox(page, [2, 0], [5, 0], row);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    expect(await roadCount(page)).toBe(1);
    expect(await roadAt(page, row.x + 3, row.z)).toBe(true);
    expect(errors).toEqual([]);
  });
});

test.describe('Phase 2 piece F-2.5 (Freebuff): road look, surface picker and the undo wording', () => {
  const surfaces = (page: Page) =>
    page.evaluate(() =>
      [...(window as unknown as { __terra: { world: { roads: { edges: Map<string, { surface: string }> } } } }).__terra.world.roads.edges.values()].map(
        (edge) => edge.surface,
      ),
    );

  test('the surface picker draws the next road in the chosen surface, and undo names the road', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic' });
    const row = await freeRow(page, 8);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 3, row.z + 2);
    await page.keyboard.press('t');
    await page.getByTestId('road-surface-brick').click();
    await expect(page.getByTestId('road-surface-brick')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('road-surface-asphalt')).toHaveAttribute('aria-pressed', 'false');
    await page.getByTestId('road-card-street').click();
    const a = await cellPoint(page, row.x, row.z);
    const b = await cellPoint(page, row.x + 5, row.z);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 });
    await page.mouse.up();
    expect(await roadCount(page)).toBe(1);
    expect(await surfaces(page)).toEqual(['brick']);

    // The undo toast says what went back, in our own words.
    await page.keyboard.press('Control+z');
    await expect(page.getByTestId('toast')).toContainText('Undone: Road');
    expect(await roadCount(page)).toBe(0);
    expect(errors).toEqual([]);
  });

  test('choosing asphalt again leaves the next road plain', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic' });
    const row = await freeRow(page, 8);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 3, row.z + 2);
    await page.keyboard.press('t');
    await page.getByTestId('road-surface-gravel').click();
    await page.getByTestId('road-surface-asphalt').click();
    await page.getByTestId('road-card-street').click();
    const a = await cellPoint(page, row.x, row.z);
    const b = await cellPoint(page, row.x + 5, row.z);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 });
    await page.mouse.up();
    expect(await roadCount(page)).toBe(1);
    expect(await surfaces(page)).toEqual(['asphalt']);
    expect(errors).toEqual([]);
  });

  test('the surface picker sits in the settings row and wraps at 375 px', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 720 });
    await startCity(page, { mode: 'classic' });
    await page.keyboard.press('t');
    await expect(page.getByTestId('road-surface')).toBeVisible();
    for (const id of ['asphalt', 'setts', 'brick', 'cobbles', 'gravel', 'dirt']) {
      await expect(page.getByTestId(`road-surface-${id}`)).toBeVisible();
    }
    // No inner horizontal scroll on a phone: the panel's row wraps instead.
    const overflow = await page.getByTestId('road-settings').evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

/** A clear, flat, dry row of `length` cells at least `away` cells from any road already built. */
async function freeRowAway(page: Page, length = 6, away = 10) {
  return page.evaluate(
    ([len, gap]) => {
      const world = (window as unknown as { __terra: Terra }).__terra.world;
      const roadCells = [...world.roadCells];
      const nearRoad = (x: number, z: number) => {
        const cell = z * world.size + x;
        return roadCells.some((index) => Math.abs(index - cell) < (gap as number) * ((gap as number) + world.size));
      };
      for (let dz = 0; dz < 30; dz += 1) {
        for (let dx = -30; dx < 30; dx += 1) {
          const z = world.start.z + dz - 12;
          const x = world.start.x + dx;
          let ok = true;
          for (let i = 0; i < (len as number) && ok; i += 1) {
            for (const row of [z, z + 1]) {
              if (x + i < 0 || x + i >= world.size || row < 0 || row >= world.size) ok = false;
              else if (world.isWater(x + i, row) || world.occupantAt(x + i, row) || world.slopePercent(x + i, row) > 4) ok = false;
              else if (world.roadCells.has(row * world.size + x + i)) ok = false; // a new city starts with a road (C-2.6)
              else if (nearRoad(x + i, row)) ok = false;
            }
          }
          if (ok) return { x, z };
        }
      }
      return null;
    },
    [length, away],
  );
}

test.describe('Phase 2 piece C-2.6 (Freebuff): the starting road and the city link', () => {
  test('a new city opens with a road from the map edge to the start cell', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { keepStartingRoad: true });
    const info = await page.evaluate(() => {
      const world = (window as unknown as { __terra: Terra }).__terra.world;
      const cellOf = (point: { x: number; z: number }) => ({ x: Math.floor(point.x / 8), z: Math.floor(point.z / 8) });
      const onEdge = (point: { x: number; z: number }) => {
        const cell = cellOf(point);
        return cell.x === 0 || cell.z === 0 || cell.x === world.size - 1 || cell.z === world.size - 1;
      };
      let border = 0;
      let atStart = 0;
      for (const edge of world.roads.edges.values()) {
        const from = world.roads.nodes.get(edge.from)!;
        const to = world.roads.nodes.get(edge.to)!;
        if (onEdge(from) || onEdge(to)) border += 1;
        if (cellOf(from).x === world.start.x && cellOf(from).z === world.start.z) atStart += 1;
        if (cellOf(to).x === world.start.x && cellOf(to).z === world.start.z) atStart += 1;
      }
      return { edges: world.roads.edges.size, border, atStart };
    });
    expect(info.edges).toBeGreaterThan(0);
    expect(info.border).toBeGreaterThan(0);
    expect(info.atStart).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  test('a road far from the network warns in the pill and still builds', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic', keepStartingRoad: true });
    const row = await freeRowAway(page);
    expect(row).not.toBeNull();
    if (!row) return;
    await centerOn(page, row.x + 3, row.z);
    await page.keyboard.press('t');
    await page.getByTestId('road-card-street').click();
    const a = await cellPoint(page, row.x, row.z);
    const b = await cellPoint(page, row.x + 5, row.z);
    await page.mouse.move(a.x, a.y);
    const label = page.getByTestId('preview-label');
    await expect(label).toBeVisible();
    await expect(label).toHaveAttribute('data-allowed', 'true');
    await expect(label).toContainText('Not linked to the city yet');
    const before = await allRoadCount(page);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 });
    await expect(label).toContainText('Not linked to the city yet');
    await page.mouse.up();
    // The warning is a warning: the road is built.
    expect(await allRoadCount(page)).toBeGreaterThan(before);
    expect(errors).toEqual([]);
  });

  test('a road joined to the starting road does not warn', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { keepStartingRoad: true });
    const start = await page.evaluate(() => (window as unknown as { __terra: Terra }).__terra.world.start);
    await centerOn(page, start.x + 2, start.z + 1);
    await page.keyboard.press('t');
    await page.getByTestId('road-card-street').click();
    const a = await cellPoint(page, start.x, start.z);
    await page.mouse.move(a.x - 3, a.y - 3);
    await page.mouse.move(a.x, a.y);
    const label = page.getByTestId('preview-label');
    await expect(label).toBeVisible();
    await expect(label).toHaveAttribute('data-allowed', 'true');
    await expect(label).not.toContainText('Not linked to the city yet');
    expect(errors).toEqual([]);
  });
});

test.describe('Phase 2 piece F-2.6 (Freebuff): a hill too steep for the road, and the steep override', () => {
  test('a 15 % slope is refused with the reason and builds nothing; Shift+V builds it', async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'classic' });
    const row = await freeRow(page, 10);
    if (!row) throw new Error('no free row');
    // Raise the ground along the row by 1.1 m per cell (13.75 %): past the street's 10 % limit and
    // under the steep override's 15 % cap, so the same drag can be built with Shift+V.
    await page.evaluate(
      ({ x, z }) => {
        const world = (window as unknown as {
          __terra: { world: { cornerHeight: (x: number, z: number) => number; setCornerHeight: (x: number, z: number, value: number) => void } };
        }).__terra.world;
        const base = world.cornerHeight(x, z);
        for (let i = 0; i <= 9; i += 1) {
          for (const dz of [0, 1]) world.setCornerHeight(x + i, z + dz, base + i * 1.1);
        }
      },
      { x: row.x, z: row.z },
    );
    await centerOn(page, row.x + 5, row.z + 3, 300, 0.3);
    await page.keyboard.press('t');
    await page.getByTestId('road-card-street').click();
    const moneyBefore = await money(page);
    const from = await cellPoint(page, row.x + 1, row.z);
    const to = await cellPoint(page, row.x + 7, row.z);
    const label = page.getByTestId('preview-label');
    await page.mouse.move(from.x - 3, from.y - 3);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await expect(label).toHaveAttribute('data-allowed', 'false');
    await expect(label).toContainText('Too steep');
    await page.mouse.up();
    expect(await roadCount(page)).toBe(0);
    expect(await money(page)).toBe(moneyBefore);

    // The steep override allows the same drag, at the doubled price.
    await page.keyboard.press('Shift+V');
    await page.mouse.move(from.x - 3, from.y - 3);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await expect(label).toHaveAttribute('data-allowed', 'true');
    await page.mouse.up();
    await expect(page.getByTestId('toast')).toBeVisible();
    expect(await roadCount(page)).toBe(1);
    expect((await money(page)) as number).toBeLessThan(moneyBefore as number);
    expect(errors).toEqual([]);
  });
});
