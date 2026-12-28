/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity } from './helpers';

/** What the 20,000-resident play-test found (docs/reviews/play-test-20k-2026-12-28.md), group by group. */

/** Put one finished building of every kind on flat, free ground, in a row, and say where each one is. */
async function rowOfEverything(page: Page) {
  return page.evaluate(() => {
    const w = (window as any).__terra.world;
    const cards: Array<[string, string, number, number]> = [
      ['kindergarten', 'education', 2, 2],
      ['clinic', 'health', 2, 2],
      ['policePost', 'police', 1, 2],
      ['fireStation', 'fire', 2, 3],
      ['cemetery', 'deathcare', 4, 4],
      ['pocketPark', 'parks', 1, 1],
    ];
    const free = (x: number, z: number) =>
      w.inBounds(x, z) && !w.isWater(x, z) && !w.occupantAt(x, z) && !w.roadCells.has(w.cellIndex(x, z)) && w.slopePercent(x, z) < 12;
    let spot: { x: number; z: number } | null = null;
    for (let dz = -34; dz < 34 && !spot; dz += 1) {
      for (let dx = -40; dx < 14 && !spot; dx += 1) {
        const x0 = w.start.x + dx;
        const z0 = w.start.z + dz;
        let ok = true;
        for (let x = x0; x < x0 + 26 && ok; x += 1) for (let z = z0; z < z0 + 5 && ok; z += 1) ok = free(x, z);
        if (ok) spot = { x: x0, z: z0 };
      }
    }
    if (!spot) return null;
    const out: Record<string, { x: number; z: number }> = {};
    let x = spot.x;
    const z = spot.z;
    let n = 900;
    for (const [cardId, serviceId, width, depth] of cards) {
      n += 1;
      const id = `s${n}`;
      const record = { id, cardId, serviceId, x0: x, z0: z, x1: x + width - 1, z1: z + depth - 1, daysLeft: 0, builtDay: 1, paid: 0, switchedOff: false, equipLevel: 0 };
      w.services = [...w.services, record];
      for (let cx = x; cx < x + width; cx += 1) for (let cz = z; cz < z + depth; cz += 1) w.addBuildingCell(cx, cz, 'service.card', id);
      out[serviceId] = { x, z };
      x += width + 1;
    }
    w.landmarks = [...w.landmarks, { id: 'l900', cardId: 'monument', x0: x, z0: z, x1: x, z1: z, builtDay: 1, paid: 0 }];
    w.addBuildingCell(x, z, 'landmark.monument.name', 'l900');
    out.landmark = { x, z };
    x += 2;
    w.decor = [...w.decor, { id: 'd900', cardId: 'flowerBed', x, z }];
    out.decor = { x, z };
    x += 2;
    out.empty = { x, z };
    w.touchServices();
    w.touch();
    return out;
  });
}

const clickCell = async (page: Page, at: { x: number; z: number }) => {
  const point = await cellPoint(page, at.x, at.z);
  await page.mouse.click(point.x, point.y);
};

test.describe('group 1: trust', () => {
  for (const view of [{ width: 1440, height: 900 }, { width: 375, height: 760 }]) {
    test(`a plain click on any building opens its card, one at a time (${view.width} px) (132)`, async ({ page }) => {
      test.setTimeout(120_000);
      const errors = collectErrors(page);
      await page.setViewportSize(view);
      await startCity(page, { mode: 'classic', path: '/?quality=low', keepStartingRoad: true });
      const at = await rowOfEverything(page);
      if (!at) throw new Error('no free row');
      // A phone has the top bar and the guide over the upper map, so the building is shown lower down there.
      const phone = view.width < 700;
      const lift = phone ? -0.17 : 0.3;
      if (phone) await page.getByTestId('tutorial-collapse').click();
      const names: Record<string, string> = {
        education: 'Kindergarten', health: 'Clinic', police: 'Police post', fire: 'Fire station', deathcare: 'Cemetery', parks: 'Pocket park',
      };
      for (const [kind, name] of Object.entries(names)) {
        await centerOn(page, at[kind].x, at[kind].z, 120, lift);
        await clickCell(page, at[kind]);
        await expect(page.getByTestId('inspector-name'), kind).toHaveText(name);
        await expect(page.getByTestId('tool-panel')).toHaveCount(1);
        if (phone) await page.getByTestId('panel-close').click();
      }
      for (const kind of ['landmark', 'decor']) {
        await centerOn(page, at[kind].x, at[kind].z, 120, lift);
        await clickCell(page, at[kind]);
        await expect(page.getByTestId('info-card'), kind).toHaveAttribute('data-kind', kind);
        await expect(page.getByTestId('info-card-text')).not.toBeEmpty();
        await expect(page.getByTestId('tool-panel')).toHaveCount(1);
        if (phone) await page.getByTestId('panel-close').click();
      }
      // Empty ground closes the card.
      await clickCell(page, at.empty);
      await expect(page.getByTestId('info-card')).toHaveCount(0);
      // With a build tool in hand a click builds or refuses; it never opens a card.
      await page.locator('[data-category="bulldoze"]').click();
      await centerOn(page, at.health.x, at.health.z, 120, lift);
      await clickCell(page, at.health);
      await expect(page.getByTestId('inspector-name')).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }

  test('closing a panel puts its tool away, so a later click or drag builds nothing (84, 90)', async ({ page }) => {
    test.setTimeout(120_000);
    await startCity(page, { mode: 'classic', path: '/?quality=low', keepStartingRoad: true });
    const at = await rowOfEverything(page);
    if (!at) throw new Error('no free row');
    const count = () => page.evaluate(() => (window as any).__terra.world.services.length);
    await page.locator('[data-category="bulldoze"]').click();
    await page.getByTestId('panel-close').click();
    await centerOn(page, at.health.x, at.health.z, 120, 0.3);
    const before = await count();
    await clickCell(page, at.health);
    expect(await count()).toBe(before);
    await expect(page.getByTestId('bulldoze-confirm-bar')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await page.locator('[data-category="parks"]').click();
    await page.getByTestId('service-card-pocketPark').click();
    // Another panel opens over it: the park must not stay in hand.
    await page.keyboard.press('m');
    await page.keyboard.press('m');
    await clickCell(page, at.empty);
    expect(await count()).toBe(before);
  });

  test('the Pause key stops the clock and leaves the map in the player\'s hands (19)', async ({ page }) => {
    await startCity(page, { mode: 'classic', path: '/?quality=low' });
    await page.getByTestId('speed-2').click();
    await page.keyboard.press('p');
    await expect(page.getByTestId('pause-menu')).toHaveCount(0);
    await expect(page.getByTestId('speed-pause')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('p');
    await expect(page.getByTestId('speed-2')).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('group 2: smoke and approval', () => {
  /** A coal plant with homes east and west of it, set down in the open. */
  const smokyVillage = (page: Page) =>
    page.evaluate(() => {
      const w = (window as any).__terra.world;
      // Free, dry, flat ground wide enough for the plant, the homes and a second plant below them.
      const free = (cx: number, cz: number) => w.inBounds(cx, cz) && !w.isWater(cx, cz) && !w.occupantAt(cx, cz) && !w.roadCells.has(w.cellIndex(cx, cz)) && w.slopePercent(cx, cz) < 12;
      let { x, z } = w.start;
      find: for (z = w.start.z - 40; z < w.start.z + 40; z += 1) {
        for (x = w.start.x - 40; x < w.start.x + 20; x += 1) {
          let ok = true;
          for (let cx = x; cx < x + 26 && ok; cx += 1) for (let cz = z; cz < z + 13 && ok; cz += 1) ok = free(cx, cz);
          if (ok) break find;
        }
      }
      const homes = [];
      for (let i = 0; i < 6; i += 1) {
        const at = { x: x + 14 + i * 2, z };
        homes.push({ id: `h9${i}`, typeId: 'homes', densityId: 'low', nameKey: 'zone.type.homes', form: 'house', zoneValue: 0, x0: at.x, z0: at.z, x1: at.x, z1: at.z, cells: [at], floors: 1, level: 1, state: 'built', builtDay: 1, daysLeft: 0, moveInLeft: 0, capacity: 5, residents: 5, jobs: 0, placedBy: 'growth', cardId: null, variant: 0, front: 'N', paid: 0, placedDay: 1, noSewageDays: 0 });
        w.addBuildingCell(at.x, at.z, 'zone.type.homes', `h9${i}`);
      }
      w.buildings = [...w.buildings, ...homes];
      w.population += 30;
      w.utilities.push({ id: 'u900', cardId: 'coalPlant', categoryId: 'power', nameKey: 'utility.building.coalPlant', x0: x, z0: z, x1: x + 3, z1: z + 2, cells: [{ x, z }], state: 'running', daysLeft: 0, builtDay: 1, paid: 0, stored: 0 });
      w.touchUtilities();
      w.touchBuildings();
      w.touch();
      return { x, z };
    });

  for (const size of [{ width: 1440, height: 900 }, { width: 375, height: 740 }]) {
    test(`the approval card names the smoke, and tips open the tool, at ${size.width} px (40, 83, 86, 87, 130)`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize(size);
      await startCity(page, { mode: 'classic', path: '/?quality=low' });
      await page.getByTestId('speed-pause').click();
      await smokyVillage(page);
      await page.getByTestId('approval').click();
      await expect(page.getByTestId('approval-line-pollution')).toBeVisible();
      await expect(page.getByTestId('smoke-source-plant')).toContainText('Homes hit: 6');
      await page.getByTestId('approval-tab-tips').click();
      const tip = page.locator('[data-tip="u:u900"]');
      await expect(tip).toContainText('Large gain');
      const box = await tip.boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(size.width);
      await tip.locator('[data-option="windInstead"] button').click();
      await expect(page.locator('[data-panel="utilities"]')).toBeVisible();
      await page.getByTestId('panel-close').first().click();
      await page.getByTestId('approval').click();
      await page.getByTestId('approval-unhappiest').click();
      await expect(page.getByTestId('home-mood')).toContainText('Smoke and noise');
      expect(errors).toEqual([]);
    });
  }

  test('a plant shows how many homes its smoke will hit, and the Air layer has a colour for each word (20, 28, 99)', async ({ page }) => {
    await startCity(page, { mode: 'classic', path: '/?quality=low' });
    await page.getByTestId('speed-pause').click();
    const at = await smokyVillage(page);
    await page.keyboard.press('l');
    await page.getByTestId('utility-card-coalPlant').click();
    await centerOn(page, at.x + 4, at.z + 8, 160, 0.3);
    const point = await cellPoint(page, at.x + 4, at.z + 8);
    await page.mouse.move(point.x, point.y);
    await expect(page.getByTestId('preview-label')).toContainText('Smoke: homes hit 6');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.keyboard.press('i');
    await page.getByTestId('layer-air').click();
    await expect(page.getByTestId('layer-headline')).toContainText('All homes: 6');
    const colours = await page.locator('.legend-swatch').evaluateAll((items) => items.map((item) => getComputedStyle(item).backgroundColor));
    expect(new Set(colours).size).toBe(5);
  });
});
