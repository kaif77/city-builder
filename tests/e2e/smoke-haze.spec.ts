import { expect, test, type Page } from '@playwright/test';
import pollution from '../../src/data/pollution.json' with { type: 'json' };
import { centerOn, collectErrors, startCity } from './helpers';

/** The haze over smoky ground (pollution.md §6, trial 2026-12-30). */

type Haze = { view: 'play' | 'layer' | null; cover: number; time: number };
/* eslint-disable @typescript-eslint/no-explicit-any */
const { air: AIR, haze: HAZE } = pollution;
/** The thickest spot, from the numbers in the data file (`hazeCover` in smokeHaze.ts is tested on its own). */
const hazeCover = (air: number, view: 'play' | 'layer') => {
  const share = (from: number, to: number) => Math.min(1, Math.max(0, (air - from) / (to - from)));
  const from = AIR.smogThreshold * AIR.bands[HAZE[view].fromBand];
  return HAZE[view].cover * (HAZE.edge * share(from, from * 1.5) + (1 - HAZE.edge) * share(AIR.smogThreshold, HAZE.fullAt));
};
const haze = async (page: Page): Promise<Haze> => {
  const { on, most, air, time } = await page.evaluate(() => (window as any).__terra.haze());
  const view = !on ? null : most === pollution.haze.layer.cover ? 'layer' : 'play';
  return { view, cover: view ? hazeCover(air, view) : 0, time };
};
const trails = (page: Page): Promise<boolean> => page.evaluate(() => (window as any).__terra.motion().trails);

/** Eight factories with homes on the side the wind comes from, and a coal plant beside them. */
const smokyTown = (page: Page) =>
  page.evaluate(() => {
    const w = (window as any).__terra.world;
    const free = (cx: number, cz: number) => w.inBounds(cx, cz) && !w.isWater(cx, cz) && !w.occupantAt(cx, cz) && !w.roadCells.has(w.cellIndex(cx, cz)) && w.slopePercent(cx, cz) < 12;
    let { x, z } = w.start;
    find: for (z = w.start.z - 40; z < w.start.z + 40; z += 1) {
      for (x = w.start.x - 40; x < w.start.x + 20; x += 1) {
        let ok = true;
        for (let cx = x; cx < x + 34 && ok; cx += 1) for (let cz = z; cz < z + 8 && ok; cz += 1) ok = free(cx, cz);
        if (ok) break find;
      }
    }
    const add = (id: string, typeId: string, cx: number, cz: number) => {
      const home = typeId === 'homes';
      w.buildings = [...w.buildings, { id, typeId, densityId: 'low', nameKey: `zone.type.${typeId}`, form: home ? 'house' : 'works', zoneValue: 0, x0: cx, z0: cz, x1: cx + 1, z1: cz + 1, cells: [{ x: cx, z: cz }, { x: cx + 1, z: cz }, { x: cx, z: cz + 1 }, { x: cx + 1, z: cz + 1 }], floors: 1, level: 1, state: 'built', builtDay: 1, daysLeft: 0, moveInLeft: 0, capacity: 5, residents: home ? 5 : 0, jobs: home ? 0 : 5, placedBy: 'growth', cardId: null, variant: 0, front: 'N', paid: 0, placedDay: 1, noSewageDays: 0 }];
      w.addBuildingCell(cx, cz, `zone.type.${typeId}`, id);
    };
    for (let i = 0; i < 6; i += 1) add(`h9${i}`, 'homes', x + (i % 3) * 3, z + Math.floor(i / 3) * 4);
    for (let i = 0; i < 8; i += 1) add(`f9${i}`, 'industry', x + 16 + (i % 4) * 3, z + Math.floor(i / 4) * 4);
    w.population += 30;
    w.utilities.push({ id: 'u900', cardId: 'coalPlant', categoryId: 'power', nameKey: 'utility.building.coalPlant', x0: x + 29, z0: z, x1: x + 32, z1: z + 2, cells: [{ x: x + 29, z }], state: 'running', daysLeft: 0, builtDay: 1, paid: 0, stored: 0 });
    w.touchUtilities();
    w.touchBuildings();
    w.touch();
    return { x: x + 16, z: z + 3 };
  });

const clearTown = (page: Page) =>
  page.evaluate(() => {
    const w = (window as any).__terra.world;
    w.buildings = w.buildings.filter((building: any) => building.typeId !== 'industry');
    w.utilities.length = 0;
    w.touchUtilities();
    w.touchBuildings();
    w.touch();
  });

/** The switch in Settings, reached the way a player does. */
async function flipSwitch(page: Page) {
  await page.keyboard.press('Escape');
  await page.getByTestId('pause-menu').getByRole('button', { name: 'Settings' }).click();
  await page.getByTestId('settings-smoke-haze').click();
  await page.getByTestId('settings-close').click();
  if (await page.getByTestId('pause-menu').isVisible()) await page.keyboard.press('Escape');
  await expect(page.getByTestId('pause-menu')).toHaveCount(0);
}

test.describe('smoke haze', () => {
  for (const quality of ['high', 'low'] as const) {
    test(`stands over a smoky town, thicker in the Air pollution view, gone with the smoke (${quality})`, async ({ page }) => {
      test.setTimeout(60_000);
      const errors = collectErrors(page);
      await startCity(page, { mode: 'classic', path: `/?quality=${quality}` });
      await page.getByTestId('speed-pause').click();
      await page.waitForTimeout(1200);
      expect((await haze(page)).view).toBeNull();
      const at = await smokyTown(page);
      await centerOn(page, at.x, at.z, 420, 0);
      await expect.poll(async () => (await haze(page)).view).toBe('play');
      const play = await haze(page);
      expect(play.cover).toBeGreaterThan(0.1);
      expect(play.cover).toBeLessThanOrEqual(pollution.haze.play.cover);
      await page.waitForTimeout(500);
      // Low graphics has the haze too, standing still.
      if (quality === 'high') expect((await haze(page)).time).toBeGreaterThan(play.time);
      else expect((await haze(page)).time).toBe(0);

      await page.keyboard.press('i');
      await page.getByTestId('layer-air').click();
      await expect.poll(async () => (await haze(page)).view).toBe('layer');
      expect((await haze(page)).cover).toBeGreaterThan(play.cover);
      await expect(page.getByText('some spreads the other way too')).toBeVisible();
      expect(await trails(page)).toBe(quality === 'high');
      // Another layer keeps its own colours clean.
      await page.getByTestId('layer-landValue').click();
      await expect.poll(async () => (await haze(page)).view).toBeNull();
      await page.getByTestId('layer-landValue').click();
      await expect.poll(async () => (await haze(page)).view).toBe('play');
      expect(await trails(page)).toBe(false);

      await clearTown(page);
      await expect.poll(async () => (await haze(page)).cover).toBe(0);
      expect(errors).toEqual([]);
    });
  }

  test('the switch in Settings hides it in the normal game only, and is remembered', async ({ page }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic', path: '/?quality=high' });
    await page.getByTestId('speed-pause').click();
    await smokyTown(page);
    await expect.poll(async () => (await haze(page)).view).toBe('play');
    await flipSwitch(page);
    await expect.poll(async () => (await haze(page)).view).toBeNull();
    await page.keyboard.press('i');
    await page.getByTestId('layer-air').click();
    await expect.poll(async () => (await haze(page)).view).toBe('layer');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('terra-nova.preferences')!).smokeHaze)).toBe(false);
    expect(errors).toEqual([]);
  });

  test('rain thins it, and dry weather brings it back', async ({ page }) => {
    test.setTimeout(60_000);
    await startCity(page, { mode: 'classic', path: '/?quality=high' });
    await page.getByTestId('speed-pause').click();
    await smokyTown(page);
    // One coal plant alone, so the haze is not at its limit in both weathers.
    await clearTown(page);
    await page.evaluate(() => {
      const w = (window as any).__terra.world;
      const { x, z } = w.start;
      w.utilities.push({ id: 'u901', cardId: 'coalPlant', categoryId: 'power', nameKey: 'utility.building.coalPlant', x0: x, z0: z - 8, x1: x + 3, z1: z - 6, cells: [{ x, z: z - 8 }], state: 'running', daysLeft: 0, builtDay: 1, paid: 0, stored: 0 });
      w.touchUtilities();
      w.touch();
    });
    const weather = async (state: 'rain' | 'clear') => {
      if (!(await page.getByTestId('weather-state-rain').isVisible())) await page.getByTestId('time-menu-button').click();
      await page.getByTestId(`weather-state-${state}`).click();
    };
    await weather('clear');
    await expect.poll(async () => (await haze(page)).cover).toBeGreaterThan(0.05);
    const dry = (await haze(page)).cover;
    await weather('rain');
    await expect.poll(async () => (await haze(page)).cover).toBeLessThan(dry);
    await weather('clear');
    await expect.poll(async () => (await haze(page)).cover).toBeCloseTo(dry);
  });

  test('the switch and the new words fit a phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    await startCity(page, { mode: 'classic', path: '/?quality=low' });
    await page.getByTestId('speed-pause').click();
    await page.keyboard.press('i');
    await page.getByTestId('layer-air').click();
    const words = await page.getByText('some spreads the other way too').boundingBox();
    expect(words!.x).toBeGreaterThanOrEqual(0);
    expect(words!.x + words!.width).toBeLessThanOrEqual(375);
    await page.keyboard.press('i');
    await page.keyboard.press('Escape');
    if (!(await page.getByTestId('pause-menu').isVisible())) await page.keyboard.press('Escape');
    await page.getByTestId('pause-menu').getByRole('button', { name: 'Settings' }).click();
    const box = page.getByTestId('settings-smoke-haze');
    await box.scrollIntoViewIfNeeded();
    const at = await page.locator('label', { has: box }).boundingBox();
    expect(at!.x + at!.width).toBeLessThanOrEqual(375);
    await box.click();
    await expect(box).not.toBeChecked();
  });

  test('stands still with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await startCity(page, { mode: 'classic', path: '/?quality=high' });
    await page.getByTestId('speed-pause').click();
    await smokyTown(page);
    await expect.poll(async () => (await haze(page)).view).toBe('play');
    await page.waitForTimeout(500);
    expect((await haze(page)).time).toBe(0);
    expect(await trails(page)).toBe(false);
  });
});
