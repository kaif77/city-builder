import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity } from './helpers';

type Point = { x: number; z: number };

/**
 * Phase 6 — services (P-6.2): the Services panel, placing a building with one click, the
 * construction days, the switch, and the panel on a phone.
 */

/** A free 2×2 block of flat, dry, unoccupied ground touching a road (8-neighbour). */
async function spotBesideRoad(page: Page): Promise<Point | null> {
  return page.evaluate(() => {
    const w = (window as unknown as {
      __terra: {
        world: {
          size: number;
          roadCells: Set<number>;
          isWater: (x: number, z: number) => boolean;
          slopePercent: (x: number, z: number) => number;
          occupantAt: (x: number, z: number) => unknown;
        };
      };
    }).__terra.world;
    const free = (x: number, z: number) =>
      x >= 1 && z >= 1 && x < w.size - 1 && z < w.size - 1 &&
      !w.isWater(x, z) && !w.occupantAt(x, z) && w.slopePercent(x, z) <= 15;
    const paved = w.roadCells as Set<number>;
    for (const value of paved) {
      const rx = value % w.size;
      const rz = Math.floor(value / w.size);
      for (const [dx, dz] of [[0, 1], [1, 1], [-2, 1], [0, -2], [-2, -2], [1, -2]] as const) {
        const x = rx + dx;
        const z = rz + dz;
        if (!free(x, z) || !free(x + 1, z) || !free(x + 1, z + 1) || !free(x, z + 1)) continue;
        // It has to touch the street: a building with no road covers nobody.
        let touches = false;
        for (let zz = z - 1; zz <= z + 2 && !touches; zz += 1) {
          for (let xx = x - 1; xx <= x + 2 && !touches; xx += 1) {
            if (paved.has(zz * w.size + xx)) touches = true;
          }
        }
        if (touches) return { x, z };
      }
    }
    return null;
  });
}

async function clickCell(page: Page, x: number, z: number) {
  const point = await cellPoint(page, x, z);
  await page.mouse.click(point.x, point.y);
  await page.waitForTimeout(150);
}

async function services(page: Page) {
  return page.evaluate(() => {
    const world = (window as unknown as {
      __terra: {
        world: {
          services: Array<{ id: string; cardId: string; daysLeft: number; switchedOff: boolean; equipLevel: number }>;
        };
      };
    }).__terra.world;
    return world.services.map((record) => ({
      id: record.id,
      cardId: record.cardId,
      daysLeft: record.daysLeft,
      switchedOff: record.switchedOff,
      equipLevel: record.equipLevel,
    }));
  });
}

test.describe('Phase 6 — services', () => {
  test('the Services panel builds a park where the green footprint says, and undo takes it back', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', map: 'green-valley', keepStartingRoad: true });
    await page.getByTestId('speed-pause').click();

    await page.keyboard.press('c');
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'services');
    await expect(page.getByTestId('service-tab-parks')).toBeVisible();
    // Education is the default tab; the parks tab brings its own cards.
    await page.getByTestId('service-tab-parks').click();
    await expect(page.getByTestId('service-card-park')).toBeVisible();
    await expect(page.getByTestId('service-summary')).toBeVisible();
    await page.getByTestId('service-card-park').click();

    const spot = await spotBesideRoad(page);
    expect(spot).not.toBeNull();
    await centerOn(page, spot!.x + 1, spot!.z + 1, 240);
    await clickCell(page, spot!.x, spot!.z);

    const placed = await services(page);
    expect(placed).toHaveLength(1);
    expect(placed[0].cardId).toBe('park');
    await expect(page.getByTestId(`service-row-${placed[0].id}`)).toBeVisible();

    await page.getByTestId('undo').click();
    expect(await services(page)).toHaveLength(0);
    expect(errors).toEqual([]);
  });

  test('a service building takes its construction days, then says what it is missing, and the switch stops it', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', map: 'green-valley', keepStartingRoad: true });
    await page.getByTestId('speed-pause').click();

    await page.keyboard.press('c');
    await page.getByTestId('service-tab-parks').click();
    await page.getByTestId('service-card-park').click();
    const spot = await spotBesideRoad(page);
    expect(spot).not.toBeNull();
    await centerOn(page, spot!.x + 1, spot!.z + 1, 240);
    await clickCell(page, spot!.x, spot!.z);

    const placed = await services(page);
    expect(placed).toHaveLength(1);
    const id = placed[0].id;
    // Building: the row says so, and the switch cannot be used yet.
    await expect(page.getByTestId(`service-state-${id}`)).toHaveText('Still being built');
    await expect(page.getByTestId(`service-switch-${id}`)).toBeDisabled();

    // Two real game days finish it (the data file's constructionDays).
    await page.evaluate(() => (window as unknown as { __terraLots: { grow: (d: number) => void } }).__terraLots.grow(3));
    await page.waitForTimeout(250);
    expect((await services(page))[0].daysLeft).toBe(0);
    // No power and no water anywhere: the row names what it is missing.
    await expect(page.getByTestId(`service-state-${id}`)).toHaveText('No power');

    await page.getByTestId(`service-switch-${id}`).click();
    await expect(page.getByTestId(`service-state-${id}`)).toHaveText('Switched off');
    expect((await services(page))[0].switchedOff).toBe(true);
    await page.getByTestId(`service-switch-${id}`).click();
    expect((await services(page))[0].switchedOff).toBe(false);
    expect(errors).toEqual([]);
  });

  test('the Services panel fits a phone and the Parks button opens its own tab', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', map: 'green-valley' });
    await page.getByTestId('speed-pause').click();

    await page.setViewportSize({ width: 375, height: 780 });
    await page.waitForTimeout(250);
    await page.locator('[data-category="parks"]').click();
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'services');
    await expect(page.getByTestId('service-tab-parks')).toHaveAttribute('aria-pressed', 'true');

    const box = await page.getByTestId('tool-panel').boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    expect(errors).toEqual([]);
  });

  test('the inspector explains a park, extensions raise its reach, and Esc puts it away', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', map: 'green-valley', keepStartingRoad: true });
    await page.getByTestId('speed-pause').click();

    await page.keyboard.press('c');
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'services');
    await page.getByTestId('service-tab-parks').click();
    await page.getByTestId('service-card-park').click();
    const spot = await spotBesideRoad(page);
    expect(spot).not.toBeNull();
    await centerOn(page, spot!.x + 1, spot!.z + 1, 240);
    await clickCell(page, spot!.x, spot!.z);
    const placed = await services(page);
    expect(placed).toHaveLength(1);
    const id = placed[0].id;

    // Finish the build, so the inspector explains a working building.
    await page.evaluate(() => (window as unknown as { __terraLots: { grow: (d: number) => void } }).__terraLots.grow(3));
    await page.waitForTimeout(250);

    // Its row in the Services panel opens the inspector.
    await page.getByTestId(`service-open-${id}`).click();
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'inspector');
    await expect(page.getByTestId('inspector-name')).toHaveText('Park');
    await expect(page.getByTestId('inspector-reach')).toHaveText('Reach 500 m');
    await expect(page.getByTestId('inspector-equip-level')).toHaveText('Extensions 0 of 2');

    // The first extension: reach and places rise, one undo step buys it back.
    await page.getByTestId('inspector-equip').click();
    await expect(page.getByTestId('inspector-reach')).toHaveText('Reach 545 m');
    await expect(page.getByTestId('inspector-equip-level')).toHaveText('Extensions 1 of 2');
    expect((await services(page))[0].equipLevel).toBe(1);

    // The second, and then it is fully equipped: no third extension.
    await page.getByTestId('inspector-equip').click();
    await expect(page.getByTestId('inspector-reach')).toHaveText('Reach 590 m');
    await expect(page.getByTestId('inspector-equip')).toBeDisabled();
    await expect(page.getByTestId('inspector-equip')).toHaveText('This building is fully equipped.');
    expect((await services(page))[0].equipLevel).toBe(2);

    await page.getByTestId('undo').click();
    await expect(page.getByTestId('inspector-equip-level')).toHaveText('Extensions 1 of 2');
    await expect(page.getByTestId('inspector-reach')).toHaveText('Reach 545 m');
    expect((await services(page))[0].equipLevel).toBe(1);

    // It fits a phone, and Esc puts it away back to the Services panel.
    await page.setViewportSize({ width: 375, height: 780 });
    await page.waitForTimeout(250);
    const box = await page.getByTestId('tool-panel').boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'services');
    expect(errors).toEqual([]);
  });
});
