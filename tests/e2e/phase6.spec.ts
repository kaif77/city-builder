import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity, unfoldPanel } from './helpers';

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
    await unfoldPanel(page);
    await expect(page.getByTestId('service-summary')).toBeVisible();
    await page.getByTestId('service-card-park').click();

    const spot = await spotBesideRoad(page);
    expect(spot).not.toBeNull();
    await centerOn(page, spot!.x + 1, spot!.z + 1, 240);
    await clickCell(page, spot!.x, spot!.z);

    const placed = await services(page);
    expect(placed).toHaveLength(1);
    expect(placed[0].cardId).toBe('park');
    await unfoldPanel(page);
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
    await unfoldPanel(page);
    await expect(page.getByTestId(`service-state-${id}`)).toHaveText('Still being built');
    await expect(page.getByTestId(`service-switch-${id}`)).toBeDisabled();

    // Two real game days finish it (the data file's constructionDays).
    await page.evaluate(() => (window as unknown as { __terraLots: { grow: (d: number) => void } }).__terraLots.grow(3));
    await page.waitForTimeout(250);
    expect((await services(page))[0].daysLeft).toBe(0);
    // No power and no water anywhere: the row names what it is missing.
    await unfoldPanel(page);
    await expect(page.getByTestId(`service-state-${id}`)).toHaveText('No power');

    await unfoldPanel(page);
    await page.getByTestId(`service-switch-${id}`).click();
    await expect(page.getByTestId(`service-state-${id}`)).toHaveText('Switched off');
    expect((await services(page))[0].switchedOff).toBe(true);
    await unfoldPanel(page);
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
    // The Parks button opens a panel that says it is parks (baseline fix, 2026-11-19), not services.
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'parks');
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
    await unfoldPanel(page);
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

  test('the Police layer shows crime falling once a station covers the homes', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic', map: 'green-valley', keepStartingRoad: true });
    await page.getByTestId('speed-pause').click();

    // A neighbourhood to police, the two plants a station needs to run, and a free spot for the
    // station. The homes and the plants are seeded because their own flows belong to P-3.4's and
    // Phase 4's cases; the police post below is built through the real Services panel.
    const seed = await page.evaluate(() => {
      const hook = window as unknown as {
        __terra: {
          world: {
            size: number;
            roadCells: Set<number>;
            inBounds: (x: number, z: number) => boolean;
            isWater: (x: number, z: number) => boolean;
            occupantAt: (x: number, z: number) => { id: string } | null;
            buildings: unknown[];
            utilities: unknown[];
            powerLines: unknown[];
            population: number;
            nextUtilityId: number;
            touchUtilities: () => void;
          };
        };
      };
      const w = hook.__terra.world;
      const placed: Array<{ x: number; z: number }> = [];
      for (const value of w.roadCells) {
        if (placed.length >= 8) break;
        const x = value % w.size;
        const z = Math.floor(value / w.size);
        const hz = z + 1;
        if (!w.inBounds(x, hz) || w.occupantAt(x, hz) || w.isWater(x, hz)) continue;
        if (w.roadCells.has(hz * w.size + x)) continue;
        w.buildings.push({
          id: `crime-h${placed.length}`,
          typeId: 'homes',
          densityId: 'low',
          nameKey: 'building.name.homes',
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
      const plant = (cardId: string, x0: number, z0: number) => {
        const cells: Array<{ x: number; z: number }> = [];
        for (let dz = 0; dz < 2; dz += 1) for (let dx = 0; dx < 2; dx += 1) cells.push({ x: x0 + dx, z: z0 + dz });
        w.utilities.push({
          id: `u${w.nextUtilityId}`,
          cardId,
          categoryId: cardId === 'windTurbine' ? 'power' : 'water',
          nameKey: `utility.${cardId}`,
          x0,
          z0,
          x1: x0 + 1,
          z1: z0 + 1,
          cells,
          state: 'running',
          daysLeft: 0,
          builtDay: 1,
          paid: 0,
          stored: 0,
        });
        w.nextUtilityId += 1;
      };
      const first = placed[0];

      // A free 1×2 spot for the police post, beside a street and close to the homes.
      let post: { x: number; z: number } | null = null;
      for (let dz = -3; dz <= 3 && !post; dz += 1) {
        for (let dx = -3; dx <= 3 && !post; dx += 1) {
          const x = first.x + dx;
          const z = first.z + dz;
          if (!w.inBounds(x, z) || !w.inBounds(x, z + 1)) continue;
          if (w.isWater(x, z) || w.isWater(x, z + 1)) continue;
          if (w.occupantAt(x, z) || w.occupantAt(x, z + 1)) continue;
          if (w.roadCells.has(z * w.size + x) || w.roadCells.has((z + 1) * w.size + x)) continue;
          let touches = false;
          for (let zz = z - 1; zz <= z + 2 && !touches; zz += 1) {
            for (let xx = x - 1; xx <= x + 1 && !touches; xx += 1) {
              if (w.roadCells.has(zz * w.size + xx)) touches = true;
            }
          }
          if (touches) post = { x, z };
        }
      }
      if (post) {
        // The station runs on a pylon line beside it and a water tower within reach (16 tiles);
        // a wind turbine reaches only three, which is too short to promise from a free spot.
        w.powerLines.push({ id: 'l1', cells: [{ x: post.x - 1, z: post.z }], paid: 0, builtDay: 1 });
        plant('waterTower', post.x + 2, post.z);
        plant('windTurbine', post.x + 2, post.z + 3);
        w.touchUtilities();
      }
      return { homes: placed.length, post };
    });
    expect(seed.homes).toBe(8);
    expect(seed.post).not.toBeNull();

    // Ten days with no police: crime climbs.
    await page.evaluate(() => (window as unknown as { __terraLots: { grow: (d: number) => void } }).__terraLots.grow(10));
    await page.waitForTimeout(250);

    await page.keyboard.press('i');
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'layers');
    await page.getByTestId('layer-crime').click();
    await expect(page.getByTestId('layer-card')).toHaveAttribute('data-layer', 'crime');
    await expect(page.getByTestId('layer-build')).toHaveText('Build police…');
    const average = async () => {
      const text = (await page.getByTestId('layer-headline').textContent()) ?? '';
      return Number(/average (\d+)/.exec(text)?.[1] ?? -1);
    };
    const before = await average();
    expect(before).toBeGreaterThan(0);

    // The layer's own shortcut opens Services on its police tab, and a post goes down.
    await page.getByTestId('layer-build').click();
    await expect(page.getByTestId('service-tab-police')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('service-card-policePost').click();
    await centerOn(page, seed.post!.x + 1, seed.post!.z + 1, 240);
    await clickCell(page, seed.post!.x, seed.post!.z);
    expect(await services(page)).toHaveLength(1);

    // Two days to build, then crime starts to fall inside the post's reach.
    await page.evaluate(() => (window as unknown as { __terraLots: { grow: (d: number) => void } }).__terraLots.grow(20));
    await page.waitForTimeout(250);
    await page.keyboard.press('i');
    await page.getByTestId('layer-crime').click();
    const after = await average();
    expect(after).toBeLessThan(before);
    expect(errors).toEqual([]);
  });
  test('a fire burns in the street, the alert flies there, and a fire house puts it out', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic', map: 'green-valley', keepStartingRoad: true });
    await page.getByTestId('speed-pause').click();

    // Four homes beside the street, a water tower and a wind turbine for the fire house, and a free
    // 2x2 spot for it near the homes. The homes and the plants are seeded because their own flows
    // belong to P-3.4's and Phase 4's cases; the fire house is built through the real panel.
    const seed = await page.evaluate(() => {
      const hook = window as unknown as {
        __terra: {
          world: {
            size: number;
            roadCells: Set<number>;
            inBounds: (x: number, z: number) => boolean;
            isWater: (x: number, z: number) => boolean;
            occupantAt: (x: number, z: number) => { id: string } | null;
            buildings: unknown[];
            utilities: unknown[];
            population: number;
            nextUtilityId: number;
            touchUtilities: () => void;
          };
        };
      };
      const w = hook.__terra.world;
      const placed: Array<{ x: number; z: number }> = [];
      for (const value of w.roadCells) {
        if (placed.length >= 4) break;
        const x = value % w.size;
        const z = Math.floor(value / w.size);
        const hz = z + 1;
        if (!w.inBounds(x, hz) || w.occupantAt(x, hz) || w.isWater(x, hz)) continue;
        if (w.roadCells.has(hz * w.size + x)) continue;
        w.buildings.push({
          id: `fire-h${placed.length}`,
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
      const plant = (cardId: string, x0: number, z0: number) => {
        const cells: Array<{ x: number; z: number }> = [];
        for (let dz = 0; dz < 2; dz += 1) for (let dx = 0; dx < 2; dx += 1) cells.push({ x: x0 + dx, z: z0 + dz });
        w.utilities.push({
          id: `u${w.nextUtilityId}`,
          cardId,
          categoryId: cardId === 'windTurbine' ? 'power' : 'water',
          nameKey: `utility.${cardId}`,
          x0,
          z0,
          x1: x0 + 1,
          z1: z0 + 1,
          cells,
          state: 'running',
          daysLeft: 0,
          builtDay: 1,
          paid: 0,
          stored: 0,
        });
        w.nextUtilityId += 1;
      };
      const first = placed[0];
      let spot: { x: number; z: number } | null = null;
      for (let dz = -3; dz <= 3 && !spot; dz += 1) {
        for (let dx = -3; dx <= 3 && !spot; dx += 1) {
          const x = first.x + dx;
          const z = first.z + dz;
          if (!w.inBounds(x + 1, z) || !w.inBounds(x, z + 1) || !w.inBounds(x + 1, z + 1)) continue;
          let free = true;
          for (let zz = z; zz <= z + 1 && free; zz += 1) {
            for (let xx = x; xx <= x + 1 && free; xx += 1) {
              if (w.isWater(xx, zz) || w.occupantAt(xx, zz) || w.roadCells.has(zz * w.size + xx)) free = false;
            }
          }
          if (!free) continue;
          let touches = false;
          for (let zz = z - 1; zz <= z + 2 && !touches; zz += 1) {
            for (let xx = x - 1; xx <= x + 2 && !touches; xx += 1) {
              if (w.roadCells.has(zz * w.size + xx)) touches = true;
            }
          }
          if (touches) spot = { x, z };
        }
      }
      if (spot) {
        plant('waterTower', spot.x + 2, spot.z + 2);
        plant('windTurbine', spot.x + 2, spot.z - 1);
        w.touchUtilities();
      }
      return { homes: placed.length, spot };
    });
    expect(seed.homes).toBe(4);
    expect(seed.spot).not.toBeNull();

    // The Fire layer says nothing is burning and offers its own build button.
    await page.keyboard.press('i');
    await page.getByTestId('layer-fire').click();
    await expect(page.getByTestId('layer-card')).toHaveAttribute('data-layer', 'fire');
    await expect(page.getByTestId('layer-headline')).toContainText('0 of 4');
    await expect(page.getByTestId('layer-build')).toHaveText('Build fire…');

    // The button opens Services on its fire tab, and a fire house goes down beside the homes.
    await page.getByTestId('layer-build').click();
    await expect(page.getByTestId('service-tab-fire')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('service-card-volunteerFireHouse').click();
    await centerOn(page, seed.spot!.x + 1, seed.spot!.z + 1, 240);
    await clickCell(page, seed.spot!.x, seed.spot!.z);
    expect(await services(page)).toHaveLength(1);
    // Two construction days, then it is open.
    await page.evaluate(() => (window as unknown as { __terraLots: { grow: (d: number) => void } }).__terraLots.grow(3));
    await page.waitForTimeout(200);

    // A fire in the first home: the alert names it and offers to fly there. Since Phase 8 the feed
    // is the one place a fire is announced (owner answer 2026-11-18), so the card carries Show and
    // there is no second toast for the same fire.
    // The city is paused, so the fire house's own message waits to be read (play-test 126): close it first.
    if (await page.getByTestId('toast-close').count()) await page.getByTestId('toast-close').click();
    const lit = await page.evaluate(() =>
      (window as unknown as { __terraFires: { ignite: (id: string) => boolean } }).__terraFires.ignite('fire-h0'),
    );
    expect(lit).toBe(true);
    await expect(page.getByTestId('toast')).toHaveCount(0);
    await page.getByTestId('rail-feed').click();
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'feed');
    await expect(page.getByTestId('feed-post').first()).toContainText('Fire at');
    await expect(page.getByTestId('feed-show').first()).toBeVisible();
    await page.getByTestId('panel-close').click();

    await page.keyboard.press('i');
    await page.getByTestId('layer-fire').click();
    await expect(page.getByTestId('layer-headline')).toContainText('1 of 4');

    // A day later the engines have put it out and the home is standing.
    await page.evaluate(() => (window as unknown as { __terraLots: { grow: (d: number) => void } }).__terraLots.grow(1));
    await page.waitForTimeout(250);
    const state = await page.evaluate(() => {
      const hook = window as unknown as { __terraFires: { report: () => { burning: number } } };
      return hook.__terraFires.report();
    });
    expect(state.burning).toBe(0);
    // The Fire layer is still open, and says the street is quiet again.
    await expect(page.getByTestId('layer-card')).toHaveAttribute('data-layer', 'fire');
    await expect(page.getByTestId('layer-headline')).toContainText('0 of 4');
    expect(errors).toEqual([]);
  });
  test('a clinic covers a sick street, and switching it off lets people leave', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic', map: 'green-valley', keepStartingRoad: true });
    await page.getByTestId('speed-pause').click();

    // Four homes beside the street, the plants a clinic needs, and a free 2x2 spot near them.
    const seed = await page.evaluate(() => {
      const hook = window as unknown as {
        __terra: {
          world: {
            size: number;
            roadCells: Set<number>;
            inBounds: (x: number, z: number) => boolean;
            isWater: (x: number, z: number) => boolean;
            occupantAt: (x: number, z: number) => { id: string } | null;
            buildings: unknown[];
            utilities: unknown[];
            population: number;
            nextUtilityId: number;
            touchUtilities: () => void;
          };
        };
      };
      const w = hook.__terra.world;
      const placed: Array<{ x: number; z: number }> = [];
      for (const value of w.roadCells) {
        if (placed.length >= 4) break;
        const x = value % w.size;
        const z = Math.floor(value / w.size);
        const hz = z + 1;
        if (!w.inBounds(x, hz) || w.occupantAt(x, hz) || w.isWater(x, hz)) continue;
        if (w.roadCells.has(hz * w.size + x)) continue;
        w.buildings.push({
          id: `health-h${placed.length}`,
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
      const plant = (cardId: string, x0: number, z0: number) => {
        const cells: Array<{ x: number; z: number }> = [];
        for (let dz = 0; dz < 2; dz += 1) for (let dx = 0; dx < 2; dx += 1) cells.push({ x: x0 + dx, z: z0 + dz });
        w.utilities.push({
          id: `u${w.nextUtilityId}`,
          cardId,
          categoryId: cardId === 'windTurbine' ? 'power' : 'water',
          nameKey: `utility.${cardId}`,
          x0,
          z0,
          x1: x0 + 1,
          z1: z0 + 1,
          cells,
          state: 'running',
          daysLeft: 0,
          builtDay: 1,
          paid: 0,
          stored: 0,
        });
        w.nextUtilityId += 1;
      };
      const first = placed[0];
      let spot: { x: number; z: number } | null = null;
      for (let dz = -3; dz <= 3 && !spot; dz += 1) {
        for (let dx = -3; dx <= 3 && !spot; dx += 1) {
          const x = first.x + dx;
          const z = first.z + dz;
          if (!w.inBounds(x + 1, z) || !w.inBounds(x, z + 1) || !w.inBounds(x + 1, z + 1)) continue;
          let free = true;
          for (let zz = z; zz <= z + 1 && free; zz += 1) {
            for (let xx = x; xx <= x + 1 && free; xx += 1) {
              if (w.isWater(xx, zz) || w.occupantAt(xx, zz) || w.roadCells.has(zz * w.size + xx)) free = false;
            }
          }
          if (!free) continue;
          let touches = false;
          for (let zz = z - 1; zz <= z + 2 && !touches; zz += 1) {
            for (let xx = x - 1; xx <= x + 2 && !touches; xx += 1) {
              if (w.roadCells.has(zz * w.size + xx)) touches = true;
            }
          }
          if (touches) spot = { x, z };
        }
      }
      if (spot) {
        plant('waterTower', spot.x + 2, spot.z + 2);
        plant('windTurbine', spot.x + 2, spot.z - 1);
        w.touchUtilities();
      }
      return { homes: placed.length, spot };
    });
    expect(seed.homes).toBe(4);
    expect(seed.spot).not.toBeNull();

    // The Health layer says nobody is ill and offers its own build button.
    await page.keyboard.press('i');
    await page.getByTestId('layer-health').click();
    await expect(page.getByTestId('layer-card')).toHaveAttribute('data-layer', 'health');
    await expect(page.getByTestId('layer-headline')).toContainText('0 of 160');
    await expect(page.getByTestId('layer-build')).toHaveText('Build health…');

    // The button opens Services on its health tab, and a clinic goes down beside the homes.
    await page.getByTestId('layer-build').click();
    await expect(page.getByTestId('service-tab-health')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('service-card-clinic').click();
    await centerOn(page, seed.spot!.x + 1, seed.spot!.z + 1, 240);
    await clickCell(page, seed.spot!.x, seed.spot!.z);
    expect(await services(page)).toHaveLength(1);
    await page.evaluate(() => (window as unknown as { __terraLots: { grow: (d: number) => void } }).__terraLots.grow(3));
    await page.waitForTimeout(200);

    // A sick home: the layer counts the people, and the clinic covers them.
    const infect = (sick: number, days: number) =>
      page.evaluate(
        ([count, uncovered]) =>
          (window as unknown as { __terraHealth: { infect: (id: string, s: number, d: number) => boolean } })
            .__terraHealth.infect('health-h0', count, uncovered),
        [sick, days] as [number, number],
      );
    const step = (days: number) =>
      page.evaluate(
        (d) => (window as unknown as { __terraHealth: { step: (n: number) => unknown } }).__terraHealth.step(d),
        days,
      );

    await infect(12, 0);
    await page.keyboard.press('i');
    await page.getByTestId('layer-health').click();
    await expect(page.getByTestId('layer-headline')).toContainText('12 of 160');

    // Covered: a week with the clinic open costs nobody.
    await infect(12, 6);
    await step(1);
    await page.waitForTimeout(150);
    await expect(page.getByTestId('toast')).not.toContainText('People are leaving');

    // Switch the clinic off in the Services panel, and the same week starts emptying the street.
    await page.keyboard.press('c');
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'services');
    await unfoldPanel(page);
    await page.getByTestId('service-switch-s1').click();
    await page.waitForTimeout(150);
    const populationBefore = await page.evaluate(
      () => (window as unknown as { __terra: { world: { population: number } } }).__terra.world.population,
    );
    await infect(12, 6);
    await step(1);
    // A sign stands on the home, so the news goes to City talk and not into a pop-up (building-signs.md).
    await page.getByTestId('rail-feed').click();
    await expect(page.getByTestId('tool-panel')).toContainText('People are leaving');
    const populationAfter = await page.evaluate(
      () => (window as unknown as { __terra: { world: { population: number } } }).__terra.world.population,
    );
    expect(populationAfter).toBeLessThan(populationBefore);
    expect(errors).toEqual([]);
  });

  test('the Education layer builds a kindergarten, pupils enrol, a term moves them up, and the layer shows it', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic', map: 'green-valley', keepStartingRoad: true });
    await page.getByTestId('speed-pause').click();

    // A street of homes (their own flow belongs to P-3.4), with the power and water a school needs
    // and a free 2×2 spot beside the road. The kindergarten itself goes down through the panel.
    const seed = await page.evaluate(() => {
      const hook = window as unknown as {
        __terra: {
          world: {
            size: number;
            roadCells: Set<number>;
            inBounds: (x: number, z: number) => boolean;
            isWater: (x: number, z: number) => boolean;
            occupantAt: (x: number, z: number) => { id: string } | null;
            buildings: unknown[];
            utilities: unknown[];
            population: number;
            nextUtilityId: number;
            touchUtilities: () => void;
          };
        };
      };
      const w = hook.__terra.world;
      const free = (x: number, z: number) =>
        w.inBounds(x, z) && !w.isWater(x, z) && !w.occupantAt(x, z) &&
        !w.roadCells.has(z * w.size + x);
      const freeBlock = (x: number, z: number, width: number, height: number) => {
        for (let dz = 0; dz < height; dz += 1) {
          for (let dx = 0; dx < width; dx += 1) if (!free(x + dx, z + dz)) return false;
        }
        return true;
      };

      let spot: { x: number; z: number } | null = null;
      for (const value of w.roadCells) {
        const rx = value % w.size;
        const rz = Math.floor(value / w.size);
        const x = rx;
        const z = rz + 1;
        if (!freeBlock(x, z, 2, 2)) continue;
        if (!freeBlock(x + 3, z, 2, 2) || !freeBlock(x, z + 3, 2, 2)) continue;
        spot = { x, z };
        break;
      }
      if (!spot) return { spot: null, homes: 0 };

      // Four homes above the street, 200 people each: 100 pupils in every one.
      let homes = 0;
      for (let index = 0; index < 4; index += 1) {
        const hx = spot.x + index * 3;
        const hz = spot.z - 2;
        if (!freeBlock(hx, hz, 1, 1)) continue;
        w.buildings.push({
          id: `edu-h${index}`,
          typeId: 'homes',
          densityId: 'low',
          nameKey: 'zone.type.homes',
          form: 'house',
          zoneValue: 0,
          x0: hx,
          z0: hz,
          x1: hx,
          z1: hz,
          cells: [{ x: hx, z: hz }],
          floors: 1,
          level: 1,
          state: 'built',
          builtDay: 1,
          daysLeft: 0,
          moveInLeft: 0,
          capacity: 200,
          residents: 200,
          jobs: 0,
          placedBy: 'growth',
          cardId: null,
          variant: 0,
          front: 'S',
          paid: 0,
          placedDay: 1,
          noSewageDays: 0,
        });
        w.population += 200;
        homes += 1;
      }

      const plantAt = (cardId: string, x0: number, z0: number, categoryId: string) => {
        const cells: Array<{ x: number; z: number }> = [];
        for (let dz = 0; dz < 2; dz += 1) for (let dx = 0; dx < 2; dx += 1) cells.push({ x: x0 + dx, z: z0 + dz });
        w.utilities.push({
          id: `u${w.nextUtilityId}`,
          cardId,
          categoryId,
          nameKey: `utility.${cardId}`,
          x0,
          z0,
          x1: x0 + 1,
          z1: z0 + 1,
          cells,
          state: 'running',
          daysLeft: 0,
          builtDay: 1,
          paid: 0,
          stored: 0,
        });
        w.nextUtilityId += 1;
      };
      plantAt('windTurbine', spot.x + 3, spot.z, 'power');
      plantAt('waterTower', spot.x, spot.z + 3, 'water');
      w.touchUtilities();
      return { spot, homes };
    });
    expect(seed.homes).toBe(4);
    expect(seed.spot).not.toBeNull();

    // The Education layer's own button opens Services on its education tab.
    await page.keyboard.press('i');
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'layers');
    await page.getByTestId('layer-education').click();
    await expect(page.getByTestId('layer-card')).toHaveAttribute('data-layer', 'education');
    await expect(page.getByTestId('layer-build')).toHaveText('Build education…');
    await expect(page.getByTestId('layer-headline')).toContainText('pupils');

    await page.getByTestId('layer-build').click();
    await expect(page.getByTestId('service-tab-education')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('service-card-kindergarten').click();
    await centerOn(page, seed.spot!.x + 1, seed.spot!.z + 1, 240);
    await clickCell(page, seed.spot!.x, seed.spot!.z);
    expect(await services(page)).toHaveLength(1);

    // Two days to build, then the homes' children enrol at kindergarten.
    await page.evaluate(() => (window as unknown as { __terraLots: { grow: (d: number) => void } }).__terraLots.grow(3));
    await page.waitForTimeout(250);
    const report = () =>
      page.evaluate(() =>
        (window as unknown as {
          __terraEdu: { report: () => { pupils: number; enrolled: number; byLevel: Array<{ pupils: number; enrolled: number }> } };
        }).__terraEdu.report(),
      );
    const before = await report();
    expect(before.byLevel[0].pupils).toBe(400);
    expect(before.byLevel[0].enrolled).toBe(400);
    expect(before.enrolled).toBe(400);

    // One school year later the same pupils are at primary age: they finish kindergarten and wait,
    // because the city has no primary school yet — the layer says so.
    await page.evaluate(() =>
      (window as unknown as { __terraEdu: { step: (d: number) => void } }).__terraEdu.step(30),
    );
    await page.waitForTimeout(250);
    const after = await report();
    expect(after.byLevel[0].pupils).toBe(0);
    expect(after.byLevel[1].pupils).toBe(400);

    await page.keyboard.press('i');
    await page.getByTestId('layer-education').click();
    await expect(page.getByTestId('layer-headline')).toContainText('0 of 400 pupils');
    await expect(page.getByTestId('layer-legend')).toBeVisible();

    // It fits a phone, with the card and its numbers readable.
    await page.setViewportSize({ width: 375, height: 780 });
    await page.waitForTimeout(250);
    const box = await page.getByTestId('tool-panel').boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    await expect(page.getByTestId('layer-headline')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('a cemetery collects the waiting dead, fills its plots, and a closed one becomes a park', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic', map: 'green-valley', keepStartingRoad: true });
    await page.getByTestId('speed-pause').click();

    // A street of homes, the power and water a cemetery needs, and a free flat 4×4 spot beside it.
    const seed = await page.evaluate(() => {
      const hook = window as unknown as {
        __terra: {
          world: {
            size: number;
            roadCells: Set<number>;
            inBounds: (x: number, z: number) => boolean;
            isWater: (x: number, z: number) => boolean;
            occupantAt: (x: number, z: number) => { id: string } | null;
            slopePercent: (x: number, z: number) => number;
            buildings: unknown[];
            utilities: unknown[];
            population: number;
            nextUtilityId: number;
            touchUtilities: () => void;
          };
        };
      };
      const w = hook.__terra.world;
      const free = (x: number, z: number) =>
        w.inBounds(x, z) && !w.isWater(x, z) && !w.occupantAt(x, z) &&
        !w.roadCells.has(z * w.size + x) && w.slopePercent(x, z) <= 8;
      const freeBlock = (x: number, z: number, width: number, height: number) => {
        for (let dz = 0; dz < height; dz += 1) {
          for (let dx = 0; dx < width; dx += 1) if (!free(x + dx, z + dz)) return false;
        }
        return true;
      };

      let spot: { x: number; z: number } | null = null;
      for (const value of w.roadCells) {
        const rx = value % w.size;
        const rz = Math.floor(value / w.size);
        const x = rx;
        const z = rz + 1;
        if (!freeBlock(x, z, 4, 4)) continue;
        if (!freeBlock(x + 4, z + 4, 4, 3) || !freeBlock(x + 9, z + 4, 2, 2)) continue;
        spot = { x, z };
        break;
      }
      if (!spot) return { spot: null, homes: 0 };

      const homes: string[] = [];
      for (let index = 0; index < 4; index += 1) {
        const hx = spot.x + index * 5;
        const hz = spot.z - 2;
        if (!freeBlock(hx, hz, 1, 1)) continue;
        const id = `dc-h${index}`;
        w.buildings.push({
          id,
          typeId: 'homes',
          densityId: 'low',
          nameKey: 'zone.type.homes',
          form: 'house',
          zoneValue: 0,
          x0: hx,
          z0: hz,
          x1: hx,
          z1: hz,
          cells: [{ x: hx, z: hz }],
          floors: 1,
          level: 1,
          state: 'built',
          builtDay: 1,
          daysLeft: 0,
          moveInLeft: 0,
          capacity: 300,
          residents: 300,
          jobs: 0,
          placedBy: 'growth',
          cardId: null,
          variant: 0,
          front: 'S',
          paid: 0,
          placedDay: 1,
          noSewageDays: 0,
        });
        w.population += 300;
        homes.push(id);
      }

      const plantAt = (cardId: string, x0: number, z0: number, categoryId: string, width: number, height: number) => {
        const cells: Array<{ x: number; z: number }> = [];
        for (let dz = 0; dz < height; dz += 1) for (let dx = 0; dx < width; dx += 1) cells.push({ x: x0 + dx, z: z0 + dz });
        w.utilities.push({
          id: `u${w.nextUtilityId}`,
          cardId,
          categoryId,
          nameKey: `utility.${cardId}`,
          x0,
          z0,
          x1: x0 + width - 1,
          z1: z0 + height - 1,
          cells,
          state: 'running',
          daysLeft: 0,
          builtDay: 1,
          paid: 0,
          stored: 0,
        });
        w.nextUtilityId += 1;
      };
      plantAt('coalPlant', spot.x + 4, spot.z + 4, 'power', 4, 3);
      plantAt('waterTower', spot.x + 9, spot.z + 4, 'water', 2, 2);
      w.touchUtilities();
      return { spot, homes };
    });
    expect(seed.homes).toHaveLength(4);
    expect(seed.spot).not.toBeNull();

    // The Services panel builds the cemetery on its own Deathcare tab.
    await page.keyboard.press('c');
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'services');
    await page.getByTestId('service-tab-deathcare').click();
    await page.getByTestId('service-card-cemetery').click();
    await centerOn(page, seed.spot!.x + 2, seed.spot!.z + 2, 240);
    await clickCell(page, seed.spot!.x, seed.spot!.z);
    expect(await services(page)).toHaveLength(1);
    await page.evaluate(() => (window as unknown as { __terraLots: { grow: (d: number) => void } }).__terraLots.grow(3));
    await page.waitForTimeout(250);

    const report = () =>
      page.evaluate(() =>
        (window as unknown as {
          __terraDeathcare: { report: () => { waiting: number; plotsUsed: number; complaining: number } };
        }).__terraDeathcare.report(),
      );
    const bury = (count: number) =>
      page.evaluate(
        ({ id, n }) =>
          (window as unknown as { __terraDeathcare: { bury: (id: string, n: number) => boolean } })
            .__terraDeathcare.bury(id, n),
        { id: seed.homes[0], n: count },
      );
    const step = (days: number) =>
      page.evaluate(
        (d) => (window as unknown as { __terraDeathcare: { step: (d: number) => number } }).__terraDeathcare.step(d),
        days,
      );

    // Five bodies, collected by road the same day: the plots fill.
    await bury(5);
    await step(1);
    await page.waitForTimeout(150);
    const after = await report();
    expect(after.waiting).toBe(0);
    expect(after.plotsUsed).toBeGreaterThanOrEqual(5);

    // The inspector shows the plots, and closing the cemetery turns it into a memorial park.
    await unfoldPanel(page);
    await page.getByTestId('service-open-s1').click();
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'inspector');
    await expect(page.getByTestId('inspector-plots')).toContainText('spaces used');
    await page.getByTestId('inspector-close-park').click();
    await expect(page.getByTestId('inspector-park-state')).toHaveText('Closed as a memorial park');
    await expect(page.getByTestId('inspector-close-park')).toHaveCount(0);

    // A park collects nobody: three days later the street is unhappy and says so.
    await page.keyboard.press('Escape');
    await bury(2);
    await step(3);
    await page.waitForTimeout(200);
    const waiting = await report();
    expect(waiting.waiting).toBeGreaterThanOrEqual(2);
    expect(waiting.complaining).toBeGreaterThanOrEqual(1);
    await page.getByTestId('rail-feed').click();
    await expect(page.getByTestId('tool-panel')).toContainText('to be laid to rest');

    // It fits a phone.
    await page.setViewportSize({ width: 375, height: 780 });
    await page.waitForTimeout(250);
    const box = await page.getByTestId('tool-panel').boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    expect(errors).toEqual([]);
  });
  test('a drawn park area fills with parks, covers homes, and the Parks layer shows it', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic', map: 'green-valley', keepStartingRoad: true });
    await page.getByTestId('speed-pause').click();

    // Four homes of 500 people beside a street, power and water, a spot for a pocket park and a free 4x4 area.
    const seed = await page.evaluate(() => {
      const hook = window as unknown as {
        __terra: {
          world: {
            size: number;
            roadCells: Set<number>;
            inBounds: (x: number, z: number) => boolean;
            isWater: (x: number, z: number) => boolean;
            occupantAt: (x: number, z: number) => unknown;
            slopePercent: (x: number, z: number) => number;
            buildings: unknown[];
            utilities: unknown[];
            population: number;
            nextUtilityId: number;
            touchUtilities: () => void;
          };
        };
      };
      const w = hook.__terra.world;
      const free = (x: number, z: number) =>
        w.inBounds(x, z) && !w.isWater(x, z) && !w.occupantAt(x, z) &&
        !w.roadCells.has(z * w.size + x) && w.slopePercent(x, z) <= 8;
      const block = (x: number, z: number, width: number, height: number) => {
        for (let dz = 0; dz < height; dz += 1) {
          for (let dx = 0; dx < width; dx += 1) if (!free(x + dx, z + dz)) return false;
        }
        return true;
      };
      let spot: { x: number; z: number } | null = null;
      let area: { x: number; z: number } | null = null;
      for (const value of w.roadCells) {
        const rx = value % w.size;
        const rz = Math.floor(value / w.size);
        const x = rx;
        const z = rz + 1;
        if (!free(x, z)) continue;
        if (!free(x, z - 2) || !free(x + 2, z - 2) || !free(x + 4, z - 2) || !free(x + 6, z - 2)) continue;
        spot = { x, z };
        break;
      }
      for (let z = 3; z < w.size - 5 && !area; z += 1) {
        for (let x = 3; x < w.size - 5; x += 1) {
          if (block(x, z, 4, 4)) {
            area = { x, z };
            break;
          }
        }
      }
      if (!spot || !area) return { spot: null, area: null, homes: 0 };
      let homes = 0;
      for (let index = 0; index < 4; index += 1) {
        const hx = spot.x + index * 2;
        const hz = spot.z - 2;
        if (!block(hx, hz, 1, 1)) continue;
        w.buildings.push({
          id: `pk-h${index}`,
          typeId: 'homes',
          densityId: 'low',
          nameKey: 'zone.type.homes',
          form: 'house',
          zoneValue: 0,
          x0: hx,
          z0: hz,
          x1: hx,
          z1: hz,
          cells: [{ x: hx, z: hz }],
          floors: 1,
          level: 1,
          state: 'built',
          builtDay: 1,
          daysLeft: 0,
          moveInLeft: 0,
          capacity: 500,
          residents: 500,
          jobs: 0,
          placedBy: 'growth',
          cardId: null,
          variant: 0,
          front: 'S',
          paid: 0,
          placedDay: 1,
          noSewageDays: 0,
        });
        w.population += 500;
        homes += 1;
      }
      const plantAt = (cardId: string, x0: number, z0: number, categoryId: string, width: number, height: number) => {
        const cells: Array<{ x: number; z: number }> = [];
        for (let dz = 0; dz < height; dz += 1) for (let dx = 0; dx < width; dx += 1) cells.push({ x: x0 + dx, z: z0 + dz });
        w.utilities.push({
          id: `u${w.nextUtilityId}`,
          cardId,
          categoryId,
          nameKey: `utility.${cardId}`,
          x0,
          z0,
          x1: x0 + width - 1,
          z1: z0 + height - 1,
          cells,
          state: 'running',
          daysLeft: 0,
          builtDay: 1,
          paid: 0,
          stored: 0,
        });
        w.nextUtilityId += 1;
      };
      plantAt('windTurbine', spot.x + 1, spot.z + 1, 'power', 2, 2);
      plantAt('waterTower', spot.x + 4, spot.z + 1, 'water', 2, 2);
      w.touchUtilities();
      return { spot, area, homes };
    });
    expect(seed.homes).toBe(4);
    expect(seed.spot).not.toBeNull();
    expect(seed.area).not.toBeNull();

    // A pocket park serves the two nearest homes; the farthest two lose their place (crowding).
    await page.keyboard.press('c');
    await page.getByTestId('service-tab-parks').click();
    await page.getByTestId('service-card-pocketPark').click();
    await centerOn(page, seed.spot!.x + 1, seed.spot!.z + 1, 240);
    const parkPoint = await cellPoint(page, seed.spot!.x, seed.spot!.z);
    await page.mouse.click(parkPoint.x, parkPoint.y);
    await page.evaluate(() => (window as unknown as { __terraLots: { grow: (d: number) => void } }).__terraLots.grow(3));
    await unfoldPanel(page);
    await page.getByTestId('service-open-s1').click();
    await expect(page.getByTestId('inspector-served')).toContainText('1200');
    await page.getByTestId('panel-close').click();

    // The Parks layer says which homes have no park and offers its own button.
    await page.keyboard.press('i');
    await page.getByTestId('layer-parks').click();
    await expect(page.getByTestId('layer-card')).toHaveAttribute('data-layer', 'parks');
    await expect(page.getByTestId('layer-headline')).toContainText('homes are without a park');
    await expect(page.getByTestId('layer-build')).toHaveText('Build parks…');

    // Its button opens Services on parks; the generator fills a drawn 4x4 area with four parks.
    await page.getByTestId('layer-build').click();
    await expect(page.getByTestId('service-tab-parks')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('parks-fill-area').click();
    await centerOn(page, seed.area!.x + 2, seed.area!.z + 2, 240);
    const from = await cellPoint(page, seed.area!.x, seed.area!.z);
    const to = await cellPoint(page, seed.area!.x + 3, seed.area!.z + 3);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 6 });
    await page.mouse.up();
    await expect(page.getByTestId('toast')).toContainText('4 parks built');
    const count = await page.evaluate(
      () => (window as unknown as { __terra: { world: { services: unknown[] } } }).__terra.world.services.length,
    );
    expect(count).toBe(5);

    // On a phone the panel still fits and the console stays empty.
    await page.setViewportSize({ width: 375, height: 780 });
    await page.waitForTimeout(300);
    const box = await page.getByTestId('tool-panel').boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    expect(errors).toEqual([]);
  });

});
