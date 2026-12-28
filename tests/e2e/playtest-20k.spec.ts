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
