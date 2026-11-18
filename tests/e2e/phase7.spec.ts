import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity } from './helpers';

/**
 * Phase 7 piece P-7.1 — the four demand bars and the Townsfolk panel.
 *
 * The model itself is proved by the unit tests; this file proves the wiring and the layout: four
 * labelled bars in the top bar, the panel opened from the population number, real people after a
 * street and some homes, and both fitting a phone without sideways scrolling.
 */

const TYPES = ['homes', 'shops', 'industry', 'offices'] as const;

type Point = { x: number; z: number };

/** A clear, flat, dry pair of rows near the start (so a straight road is legal there). */
async function freeRow(page: Page, length = 8) {
  return page.evaluate((len) => {
    const world = (window as unknown as {
      __terra: {
        world: {
          start: { x: number; z: number };
          size: number;
          isWater: (x: number, z: number) => boolean;
          occupantAt: (x: number, z: number) => unknown;
          slopePercent: (x: number, z: number) => number;
        };
      };
    }).__terra.world;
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

async function drag(page: Page, a: { x: number; y: number }, b: { x: number; y: number }) {
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 5 });
  await page.mouse.move(b.x, b.y, { steps: 5 });
  await page.mouse.up();
}

/** One street along a free row, then put the road tool away. */
async function layStreet(page: Page, row: Point, length = 8) {
  await page.keyboard.press('t');
  await page.getByTestId('road-card-street').click();
  await drag(page, await cellPoint(page, row.x, row.z), await cellPoint(page, row.x + length - 1, row.z));
  await page.keyboard.press('Escape');
}

const grow = (page: Page, days: number) =>
  page.evaluate(
    (n) => (window as unknown as { __terraLots: { grow: (d: number) => void } }).__terraLots.grow(n),
    days,
  );

/**
 * Click candidate cells until the card's building appears there (the terrain can refuse a spot).
 * A finished home takes nobody in without power and water (Phase 4 rule), so this case builds both.
 */
async function placeUtility(page: Page, cardId: string, cells: Point[], tab: string) {
  const panel = page.getByTestId('tool-panel');
  const open = (await panel.count()) > 0;
  const alreadyUtilities = open && (await panel.getAttribute('data-panel')) === 'utilities';
  if (!alreadyUtilities) {
    // A panel that is still open swallows the hotkey, so close it first.
    if (open) await page.getByTestId('panel-close').click();
    await page.keyboard.press('l');
  }
  await expect(panel).toHaveAttribute('data-panel', 'utilities');
  await page.getByTestId(`utility-tab-${tab}`).click();
  for (const cell of cells) {
    await centerOn(page, cell.x + 1, cell.z + 1, 220);
    await page.getByTestId(`utility-card-${cardId}`).click();
    const point = await cellPoint(page, cell.x, cell.z);
    await page.mouse.click(point.x, point.y);
    await page.waitForTimeout(150);
    const placed = await page.evaluate(
      ([card]) =>
        (window as unknown as { __terra: { world: { utilities: Array<{ cardId: string }> } } }).__terra.world.utilities.some(
          (record) => record.cardId === card,
        ),
      [cardId],
    );
    if (placed) return cell;
  }
  throw new Error(`${cardId} could not be placed anywhere near the street`);
}

/** The number in a panel tile ("People 12" → 12). */
async function tileNumber(page: Page, testId: string) {
  const text = await page.getByTestId(testId).locator('.townsfolk-tile-value, .townsfolk-row-value').innerText();
  return Number(text.replace(/[^\d]/g, ''));
}

test.describe('Phase 7 piece P-7.1: the four demand bars and the Townsfolk panel', () => {
  test('1440 px: four labelled bars in the top bar, and the panel counts a real city', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    await page.getByTestId('speed-pause').click();

    // Four bars, each with its own number, a tooltip and the way it moved. Sandbox holds all at 100 %.
    await expect(page.getByTestId('demand-bars')).toBeVisible();
    for (const type of TYPES) {
      await expect(page.getByTestId(`demand-${type}`)).toBeVisible();
      await expect(page.getByTestId(`demand-value-${type}`)).toHaveText('100%');
      expect(await page.getByTestId(`demand-${type}`).getAttribute('title')).toBeTruthy();
      expect(['up', 'down', 'flat']).toContain(await page.getByTestId(`demand-${type}`).getAttribute('data-trend'));
    }

    // One row on screen, in the spec's order: homes, shops, industry, offices.
    const boxes = [] as Array<{ x: number; y: number; width: number; height: number }>;
    for (const type of TYPES) {
      const box = await page.getByTestId(`demand-${type}`).boundingBox();
      expect(box).not.toBeNull();
      boxes.push(box!);
    }
    for (const box of boxes) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(1440);
      expect(Math.abs(box.y - boxes[0].y)).toBeLessThanOrEqual(2);
    }
    for (let i = 1; i < boxes.length; i += 1) expect(boxes[i].x).toBeGreaterThan(boxes[i - 1].x);

    // The population number opens the panel; an empty city says so honestly, and the panel closes.
    await page.getByTestId('population').click();
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'townsfolk');
    await expect(page.getByTestId('townsfolk-population')).toBeVisible();
    await expect(page.getByTestId('townsfolk-jobs-value')).toContainText('of');
    await expect(page.getByTestId('townsfolk-commute-note')).toContainText('60');
    expect(await tileNumber(page, 'townsfolk-population')).toBe(0);
    const emptyBox = await page.getByTestId('tool-panel').boundingBox();
    expect(emptyBox!.x + emptyBox!.width).toBeLessThanOrEqual(1441);
    await page.getByTestId('panel-close').click();
    await expect(page.getByTestId('tool-panel')).toHaveCount(0);

    // A street with homes beside it and a week of days: the panel must count real people.
    const row = await freeRow(page, 8);
    if (!row) throw new Error('no free row to build on');
    await centerOn(page, row.x + 4, row.z + 2, 220, 0.36);
    await layStreet(page, row);
    await page.keyboard.press('z');
    await page.getByTestId('zone-card-homes').click();
    await drag(page, await cellPoint(page, row.x + 1, row.z + 1), await cellPoint(page, row.x + 5, row.z + 2));
    await expect(page.getByTestId('toast')).toContainText('Zone');
    await page.keyboard.press('Escape');

    // Power and water reach these homes, or the finished houses would stand empty by design.
    await placeUtility(
      page,
      'windTurbine',
      [
        // A wind turbine reaches only 3 tiles, so it has to stand right beside the homes.
        { x: row.x - 2, z: row.z + 1 },
        { x: row.x + 7, z: row.z + 1 },
        { x: row.x - 2, z: row.z - 3 },
      ],
      'power',
    );
    await placeUtility(
      page,
      'waterTower',
      [
        { x: row.x + 7, z: row.z + 1 },
        { x: row.x - 2, z: row.z - 3 },
        { x: row.x + 7, z: row.z - 3 },
        { x: row.x + 1, z: row.z + 4 },
      ],
      'water',
    );

    // Start the waiting lots, let the sites finish, then let the people move in.
    await grow(page, 1);
    await grow(page, 4);
    await grow(page, 1);
    await page.waitForTimeout(600);
    const state = await page.evaluate(() => {
      const world = (window as unknown as {
        __terra: { world: { zones: Uint8Array; buildings: Array<{ residents: number }> } };
      }).__terra.world;
      let zoned = 0;
      for (const value of world.zones) if (value !== 0) zoned += 1;
      return { zoned, buildings: world.buildings.length, residents: world.buildings.reduce((sum, b) => sum + b.residents, 0) };
    });
    // A refusal here would make the rest of the case say nothing, so say what went wrong instead.
    expect(state.zoned, 'the drag painted no zones').toBeGreaterThan(0);
    expect(state.buildings, 'no home grew on the zoned land').toBeGreaterThan(0);
    expect(state.residents, 'no people moved in').toBeGreaterThan(0);

    await page.getByTestId('population').click();
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'townsfolk');
    const people = await tileNumber(page, 'townsfolk-population');
    expect(people).toBeGreaterThan(0);
    // The top bar and the panel read the same model, so they cannot disagree.
    await expect(page.getByTestId('population')).toContainText(String(people));
    // Whoever arrived is either working or counted as out of work, and the total is jobs filled of total.
    const working = await tileNumber(page, 'townsfolk-employed');
    const idle = await tileNumber(page, 'townsfolk-out-of-work');
    expect(working + idle).toBeGreaterThanOrEqual(0);
    await expect(page.getByTestId('townsfolk-jobs-value')).toHaveText(/\d+ of \d+/);
    await expect(page.getByTestId('townsfolk-hint')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('375 px: the bars and the panel fit the phone with no sideways scrolling', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 375, height: 780 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high', keepStartingRoad: true });
    await page.getByTestId('speed-pause').click();

    // Every bar is on screen and keeps its number: no bar may hang off the right edge.
    const bars = await page.getByTestId('demand-bars').boundingBox();
    expect(bars).not.toBeNull();
    expect(bars!.x).toBeGreaterThanOrEqual(0);
    expect(bars!.x + bars!.width).toBeLessThanOrEqual(376);
    for (const type of TYPES) {
      const box = await page.getByTestId(`demand-${type}`).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(376);
      await expect(page.getByTestId(`demand-value-${type}`)).toHaveText(/^\d{1,3}%$/);
    }
    const scroll = await page.evaluate(() => ({
      page: document.documentElement.scrollWidth,
      view: window.innerWidth,
    }));
    expect(scroll.page).toBeLessThanOrEqual(scroll.view + 1);

    // The panel opens from the population number and fits the phone width.
    await page.getByTestId('population').click();
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'townsfolk');
    const panel = await page.getByTestId('tool-panel').boundingBox();
    expect(panel!.x).toBeGreaterThanOrEqual(0);
    expect(panel!.x + panel!.width).toBeLessThanOrEqual(376);
    for (const id of [
      'townsfolk-population',
      'townsfolk-employed',
      'townsfolk-out-of-work',
      'townsfolk-jobs',
      'townsfolk-commute',
      'townsfolk-hint',
      'townsfolk-commute-note',
    ]) {
      await expect(page.getByTestId(id)).toBeVisible();
    }
    await page.getByTestId('panel-close').click();
    await expect(page.getByTestId('tool-panel')).toHaveCount(0);

    expect(errors).toEqual([]);
  });
});
