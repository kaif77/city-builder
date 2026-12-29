import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity, openTool, openRail } from './helpers';

/**
 * Phase 10 — disasters (`docs/specs/disasters.md`). Three browser cases: the panel and the Fire
 * tool, the earthquake and its aftermath, and the phone layout plus the hidden developer panel.
 */

/** Two finished homes beside a street, seeded (their growth flow belongs to Phase 3's cases). */
async function seedHomes(page: Page, count = 2): Promise<Array<{ x: number; z: number }>> {
  return page.evaluate((wanted: number) => {
    const hook = window as unknown as {
      __terra: {
        world: {
          size: number;
          roadCells: Set<number>;
          inBounds: (x: number, z: number) => boolean;
          isWater: (x: number, z: number) => boolean;
          occupantAt: (x: number, z: number) => { id: string } | null;
          buildings: unknown[];
          population: number;
          touchBuildings: () => void;
        };
      };
    };
    const w = hook.__terra.world;
    const placed: Array<{ x: number; z: number }> = [];
    for (const value of w.roadCells) {
      if (placed.length >= wanted) break;
      const x = value % w.size;
      const z = Math.floor(value / w.size);
      const hz = z + 1;
      if (!w.inBounds(x, hz) || w.occupantAt(x, hz) || w.isWater(x, hz)) continue;
      if (w.roadCells.has(hz * w.size + x)) continue;
      if (placed.some((cell) => cell.x === x && cell.z === hz)) continue;
      w.buildings.push({
        id: `disaster-h${placed.length}`,
        typeId: 'homes',
        densityId: 'low',
        nameKey: 'zone.type.homes',
        form: 'house',
        zoneValue: 0,
        x0: x,
        z0: hz,
        x1: x,
        z1: hz,
        cells: [{ x, z: hz }],
        floors: 1,
        level: 1,
        state: 'built',
        builtDay: 1,
        daysLeft: 0,
        moveInLeft: 0,
        capacity: 40,
        residents: 40,
        jobs: 0,
        placedBy: 'growth',
        cardId: null,
        variant: 0,
        front: 'N',
        paid: 0,
        placedDay: 1,
        noSewageDays: 0,
      });
      w.population += 40;
      placed.push({ x, z: hz });
    }
    w.touchBuildings();
    return placed;
  }, count);
}

test.describe('Phase 10 — disasters', () => {
  test('the panel lights a fire, the alert names it and the feed says so', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', map: 'green-valley', keepStartingRoad: true });
    await page.getByTestId('speed-pause').click();
    const homes = await seedHomes(page, 1);
    expect(homes).toHaveLength(1);

    // The rail's new button opens the panel with the five disasters.
    await openTool(page, 'disasters');
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'disasters');
    for (const kind of ['fire', 'tornado', 'earthquake', 'meteor', 'flood']) {
      await expect(page.getByTestId(`disaster-card-${kind}`)).toBeVisible();
    }
    await expect(page.getByTestId('disaster-counts')).toContainText('0 ruins');

    // Fire armed, the panel put away (the tool stays in hand), then a click on the home: the alert
    // card appears and offers Show and Pause.
    await centerOn(page, homes[0].x, homes[0].z, 260, 0.36);
    // Closing a panel puts its tool away (play-test 84); folding it keeps the tool and frees the map.
    await page.getByTestId('disaster-card-fire').click();
    await page.getByTestId('panel-fold').click();
    const point = await cellPoint(page, homes[0].x, homes[0].z);
    await page.mouse.click(point.x, point.y);
    await expect(page.getByTestId('disaster-alert')).toBeVisible();
    await expect(page.getByTestId('disaster-alert-title')).toContainText('Fire');
    await expect(page.getByTestId('disaster-alert-body')).toContainText('on fire');
    await expect(page.getByTestId('disaster-alert-show')).toBeVisible();
    await expect(page.getByTestId('disaster-alert-pause')).toBeVisible();
    // Phase 8's rules: one severity-2 card, through the feed (opened to read it).
    await openRail(page, 'rail-feed');
    await expect(page.getByTestId('feed-post').first()).toContainText('Fire on');
    // The alert never covers an open panel's Close button, at any laptop width.
    for (const width of [1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 720 });
      await expect
        .poll(async () => {
          const alert = (await page.getByTestId('disaster-alert').boundingBox())!;
          const close = (await page.getByTestId('panel-close').boundingBox())!;
          const apart = alert.x >= close.x + close.width || alert.y >= close.y + close.height || alert.y + alert.height <= close.y;
          return apart && alert.x + alert.width <= width;
        })
        .toBe(true);
    }
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.getByTestId('panel-close').click();

    // Pause puts the game in the pause menu, as the spec's alert says it should.
    await page.getByTestId('disaster-alert-pause').click();
    await expect(page.getByTestId('pause-menu')).toBeVisible();
    await page.getByTestId('pause-resume').click();

    expect(errors).toEqual([]);
  });

  test('an earthquake breaks the streets and Repair the streets mends them', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', map: 'green-valley', keepStartingRoad: true });
    await page.getByTestId('speed-pause').click();
    const homes = await seedHomes(page, 2);
    expect(homes.length).toBeGreaterThanOrEqual(2);

    await openTool(page, 'disasters');
    await centerOn(page, homes[0].x, homes[0].z, 260, 0.36);
    // Closing a panel puts its tool away (play-test 84); folding it keeps the tool and frees the map.
    await page.getByTestId('disaster-card-earthquake').click();
    await page.getByTestId('panel-fold').click();
    const point = await cellPoint(page, homes[0].x, homes[0].z);
    await page.mouse.click(point.x, point.y);
    await expect(page.getByTestId('disaster-alert-title')).toContainText('Earthquake');

    // A quake breaks street tiles, so the repair button stops saying "No wrecked streets".
    await page.getByTestId('panel-fold').click();
    const repair = page.getByTestId('disaster-repair');
    await expect(repair).toBeEnabled();
    // Count the number, not a substring: "10 wrecked streets" contains "0 wrecked".
    const wrecked = async () =>
      Number(/^(\d+) wrecked/.exec((await page.getByTestId('disaster-counts').innerText()).split('·')[1].trim())?.[1]);
    expect(await wrecked()).toBeGreaterThan(0);

    await repair.click();
    await expect(page.getByTestId('toast')).toContainText('street tiles repaired');
    expect(await wrecked()).toBe(0);
    await expect(page.getByTestId('disaster-repair')).toBeDisabled();

    expect(errors).toEqual([]);
  });

  test('the panel fits a phone and the developer panel waits for its key', async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 375, height: 720 });
    await startCity(page, { mode: 'classic', map: 'green-valley', keepStartingRoad: true });
    await page.getByTestId('speed-pause').click();

    // The panel never leaves the screen at 375 px.
    await openTool(page, 'disasters');
    const panel = page.getByTestId('tool-panel');
    await expect(panel).toHaveAttribute('data-panel', 'disasters');
    const box = await panel.boundingBox();
    expect(box).not.toBeNull();
    expect((box?.x ?? 0) >= 0).toBe(true);
    expect((box?.x ?? 0) + (box?.width ?? 0) <= 375).toBe(true);
    await expect(page.getByTestId('disaster-card-meteor')).toBeVisible();

    // Ctrl+Shift+D opens the developer panel; it is not on screen before that.
    await expect(page.getByTestId('dev-panel')).toHaveCount(0);
    await page.keyboard.press('Control+Shift+D');
    await expect(page.getByTestId('dev-panel')).toBeVisible();
    await expect(page.getByTestId('dev-counts')).toContainText('FPS');
    await page.getByTestId('dev-spawn-tornado').click();
    await expect(page.getByTestId('dev-spawn-tornado')).toHaveClass(/active/);
    await page.getByTestId('dev-close').click();
    await expect(page.getByTestId('dev-panel')).toHaveCount(0);

    expect(errors).toEqual([]);
  });
});
