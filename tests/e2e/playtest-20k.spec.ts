/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, closeWords, collectErrors, startCity, openTool, setSpeed, menuItem, openRail, openBudget, openApproval, openChecklist, openStory } from './helpers';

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
      await openTool(page, 'bulldoze');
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
    await openTool(page, 'bulldoze');
    await page.getByTestId('panel-close').click();
    await centerOn(page, at.health.x, at.health.z, 120, 0.3);
    const before = await count();
    await clickCell(page, at.health);
    expect(await count()).toBe(before);
    await expect(page.getByTestId('bulldoze-confirm-bar')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await openTool(page, 'parks');
    await page.getByTestId('service-card-pocketPark').click();
    // Another panel opens over it: the park must not stay in hand.
    await page.keyboard.press('m');
    await page.keyboard.press('m');
    await clickCell(page, at.empty);
    expect(await count()).toBe(before);
  });

  test('the Pause key stops the clock and leaves the map in the player\'s hands (19)', async ({ page }) => {
    await startCity(page, { mode: 'classic', path: '/?quality=low' });
    await setSpeed(page, 2);
    await page.keyboard.press('p');
    await expect(page.getByTestId('pause-menu')).toHaveCount(0);
    await expect(page.getByTestId('speed-pause')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('p');
    await expect(page.getByTestId('speed-pill')).toHaveAttribute('data-speed', '2');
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
      await openApproval(page);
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
      await openApproval(page);
      await page.getByTestId('approval-unhappiest').click();
      await expect(page.getByTestId('home-mood')).toContainText('Smoke and noise');
      // Esc closes the card before the pause menu comes, and no panel opens behind that menu (fair play, 2026-12-29).
      await page.getByTestId('panel-close').first().click();
      if (!(await page.locator('[data-panel="approval"]').isVisible())) await openApproval(page);
      await expect(page.locator('[data-panel="approval"]')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.locator('[data-panel="approval"]')).toHaveCount(0);
      await expect(page.getByTestId('pause-menu')).toHaveCount(0);
      // Words over a smoky home would take this Esc first.
      await closeWords(page);
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('pause-menu')).toBeVisible();
      await page.keyboard.press('c');
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('pause-menu')).toHaveCount(0);
      await expect(page.getByTestId('tool-panel')).toHaveCount(0);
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

/** Draw a street by hand between two cells of one row. */
const drawStreet = async (page: Page, a: { x: number; z: number }, b: { x: number; z: number }) => {
  const phone = page.viewportSize()!.width < 500;
  await page.keyboard.press('t');
  await page.getByTestId('road-card-street').click();
  await centerOn(page, (a.x + b.x) / 2, a.z, 150, phone ? 0.05 : 0.3);
  if (phone) {
    // A finger: the first touch tucks the panel away, so the whole map is there for the drag.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true });
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: { x: number; y: number }) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at.x, y: at.y }] : [] });
    const free = { x: 60, y: 140 };
    await touch('touchStart', free);
    await touch('touchEnd');
    await expect(page.getByTestId('hand-strip')).toBeVisible();
    await expect(page.getByTestId('tool-panel')).toBeHidden();
    const from = await cellPoint(page, a.x, a.z);
    const to = await cellPoint(page, b.x, b.z);
    await touch('touchStart', from);
    for (let i = 1; i <= 6; i += 1) await touch('touchMove', { x: from.x + ((to.x - from.x) * i) / 6, y: from.y + ((to.y - from.y) * i) / 6 });
    await touch('touchEnd');
    return;
  }
  const from = await cellPoint(page, a.x, a.z);
  const to = await cellPoint(page, b.x, b.z);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.mouse.up();
};

/** A finished wind turbine in the open, two tiles from where a road could reach it, waiting for that road. */
const idleTurbine = (page: Page) =>
  page.evaluate(() => {
    const w = (window as any).__terra.world;
    const free = (x: number, z: number) => w.inBounds(x, z) && !w.isWater(x, z) && !w.occupantAt(x, z) && !w.roadCells.has(w.cellIndex(x, z)) && w.slopePercent(x, z) < 8;
    for (let r = 6; r < 50; r += 1) {
      for (const [x, z] of [[w.start.x - r, w.start.z - r], [w.start.x + r, w.start.z - r], [w.start.x - r, w.start.z + r], [w.start.x + r, w.start.z + r]]) {
        let ok = true;
        for (let i = -5; i <= 5 && ok; i += 1) for (let k = -5; k <= 5 && ok; k += 1) ok = free(x + i, z + k);
        if (!ok) continue;
        w.utilities.push({ id: 'u900', cardId: 'windTurbine', categoryId: 'power', nameKey: 'utility.name.windTurbine', x0: x, z0: z, x1: x, z1: z, cells: [{ x, z }], state: 'waitingRoad', daysLeft: 0, builtDay: 1, paid: 0, stored: 0 });
        w.touchUtilities();
        w.touch();
        return { x, z };
      }
    }
    throw new Error('no free ground');
  });

test.describe('group 3: warnings before it hurts', () => {
  for (const size of [{ width: 1440, height: 900 }, { width: 375, height: 740 }]) {
    test(`a plant with no road has a warning, a pin and a checklist line, and a road fixes it while paused, at ${size.width} px (45, 49, 50, 75)`, async ({ page }) => {
      test.setTimeout(90_000);
      const errors = collectErrors(page);
      await page.setViewportSize(size);
      await startCity(page, { mode: 'classic', path: '/?quality=low' });
      const at = await idleTurbine(page);
      // A new city waits for its first building; the plant above was put in behind the screen's back, so run a moment.
      await setSpeed(page, 1);
      await page.getByTestId('speed-pause').click();
      // It says so on the plant itself (building-signs.md), and nothing about it stands at the side.
      const idle = () => page.evaluate(() => (window as any).__terra.supplyPins().filter((pin: any) => pin.plantId).map((pin: any) => pin.kind));
      await expect.poll(idle).toEqual(['break']);
      await expect(page.getByTestId('city-warning')).toHaveCount(0);
      await openRail(page, 'rail-feed');
      await page.locator('[data-testid="needs-you-row"][data-warning="plantNoRoad"]').getByTestId('needs-you-show').click();
      await expect(page.locator('[data-testid="sign-bubble"][data-sign="break"]')).toContainText('no road touches it');
      // On a phone the panel has already made way for the map.
      if (size.width > 700) await page.getByTestId('panel-close').first().click();
      await openChecklist(page);
      await expect(page.getByTestId('supply-idle-power')).toContainText('Wind turbine');
      await page.getByTestId('supply-idle-show-power').click();
      await expect(page.getByTestId('supply-plant-state')).toContainText('Waiting for a road');
      await page.getByTestId('panel-close').first().click();
      // A street right beside it, drawn while the clock stands still. Let the camera land first.
      await page.waitForTimeout(1500);
      await drawStreet(page, { x: at.x - 3, z: at.z - 1 }, { x: at.x + 3, z: at.z - 1 });
      await expect.poll(() => page.evaluate(() => (window as any).__terra.world.utilities.find((item: any) => item.id === 'u900').state)).toBe('running');
      await expect.poll(idle).toEqual([]);
      await expect(page.locator('[data-testid="sign-bubble"]')).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }

  test('a demand bar opens its reasons, and a locked density says so on the button (26, 65, 111)', async ({ page }) => {
    await startCity(page, { mode: 'classic', path: '/?quality=low' });
    await openStory(page, 'people');
    await page.getByTestId('demand-homes').click();
    await expect(page.getByTestId('demand-card')).toContainText('No open jobs');
    await page.getByTestId('demand-industry').click();
    await expect(page.getByTestId('demand-card')).toHaveAttribute('data-type', 'industry');
    await page.getByTestId('demand-card-close').click();
    await expect(page.getByTestId('demand-card')).toHaveCount(0);
    await page.keyboard.press('z');
    await page.getByTestId('zone-card-homes').click();
    await expect(page.getByTestId('zone-density-medium')).toContainText('Unlocks at 500 residents');
    await expect(page.getByTestId('zone-density-low')).toHaveText('Low');
  });

  test('a plant one tile from the road moves to it (74)', async ({ page }) => {
    await startCity(page, { mode: 'classic', path: '/?quality=low' });
    await page.getByTestId('speed-pause').click();
    const at = await idleTurbine(page);
    await drawStreet(page, { x: at.x - 4, z: at.z - 3 }, { x: at.x + 4, z: at.z - 3 });
    // Two tiles from the street: the plant's own edge misses it by one.
    const spot = { x: at.x + 2, z: at.z - 1 };
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.keyboard.press('l');
    await page.getByTestId('utility-card-windTurbine').click();
    await centerOn(page, spot.x, spot.z, 160, 0.3);
    const point = await cellPoint(page, spot.x, spot.z);
    await page.mouse.move(point.x, point.y);
    await expect(page.getByTestId('preview-label')).toHaveAttribute('data-allowed', 'true');
    await expect(page.getByTestId('preview-label')).not.toContainText('No road touches it');
    await page.mouse.click(point.x, point.y);
    const built = await page.evaluate(() => { const record = (window as any).__terra.world.utilities.at(-1); return { x: record.x0, z: record.z0 }; });
    expect(built).not.toEqual(spot);
    expect(Math.abs(built.x - spot.x) + Math.abs(built.z - spot.z)).toBe(1);
  });
});

/** A row of finished homes with people in them along a street, for the bulldozer box. */
async function streetOfHomes(page: Page, at: { x: number; z: number }, count: number) {
  await page.evaluate(([x, z, n]) => {
    const w = (window as any).__terra.world;
    for (let i = 0; i < n; i += 1) {
      const id = `b${900 + i}`;
      w.buildings.push({ id, typeId: 'homes', densityId: 'low', nameKey: 'building.name.homes', form: 'house', zoneValue: 0, x0: x + i, z0: z, x1: x + i, z1: z, cells: [{ x: x + i, z }], floors: 2, level: 1, state: 'built', builtDay: 1, daysLeft: 0, moveInLeft: 0, capacity: 5, residents: 5, jobs: 0, placedBy: 'growth', cardId: null, variant: 0, front: 's', paid: 0, placedDay: 1, noPowerDays: 0, noWaterDays: 0, noSewageDays: 0 });
      w.addBuildingCell(x + i, z, 'building.name.homes', id);
      w.population += 5;
    }
    w.touch();
  }, [at.x, at.z, count] as const);
}

test.describe('group 4: fewer clicks, steady panels, messages', () => {
  test('a new city waits for the first thing the player builds; the guide shows, skips and asks before it hides (1, 3, 4)', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic', path: '/?quality=low', waiting: true });
    await expect(page.getByTestId('speed-pause')).toHaveAttribute('aria-pressed', 'true');
    const time = await page.getByTestId('clock-value').textContent();
    const camera = () => page.evaluate(() => JSON.stringify((window as any).__terra.camera(), (_key, value) => (typeof value === 'number' ? Math.round(value * 100) / 100 : value)));
    const before = await camera();
    await page.getByTestId('tutorial-show').click();
    await expect.poll(camera).not.toBe(before);
    await expect.poll(camera, { timeout: 15_000 }).toBe(before);
    expect(await page.getByTestId('clock-value').textContent()).toBe(time);

    const step = await page.getByTestId('tutorial-card').getAttribute('data-step');
    await page.getByTestId('tutorial-skip').click();
    await expect(page.getByTestId('tutorial-card')).not.toHaveAttribute('data-step', step!);
    await page.getByTestId('tutorial-hide').click();
    await expect(page.getByTestId('tutorial-ask')).toContainText('Settings');
    await expect(page.getByTestId('tutorial-card')).toBeVisible();

    const at = await idleTurbine(page);
    await drawStreet(page, { x: at.x - 4, z: at.z - 3 }, { x: at.x + 4, z: at.z - 3 });
    await expect(page.getByTestId('speed-pill')).toHaveAttribute('data-speed', '1');
    expect(errors).toEqual([]);
  });

  test('a panel keeps its place whichever tab is open, and opens folded when it was left folded (5, 6, 10, 13, 27, 32, 43, 57)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=low' });
    for (const [key, prefix, panel] of [['l', 'utility-tab-', 'utilities'], ['c', 'service-tab-', 'services'], ['z', 'zone-card-', 'zones'], ['i', 'layer-', 'layers']]) {
      await page.keyboard.press(key);
      const tabs = page.locator(`.tool-panel[data-panel="${panel}"] button:not(.primary)[data-testid^="${prefix}"]:not([data-testid$="-all"])`);
      const tops = new Set<number>();
      for (let i = 0; i < (await tabs.count()); i += 1) {
        await tabs.nth(i).click();
        // The place in the layout, without the slide of an opening panel.
        tops.add(await page.locator(`.tool-panel[data-panel="${panel}"]`).evaluate((node) => (node as HTMLElement).offsetTop));
      }
      expect([...tops], key).toHaveLength(1);
      await page.getByTestId('panel-close').first().click();
    }
    await page.keyboard.press('z');
    await page.getByTestId('panel-fold').click();
    await page.getByTestId('panel-close').click();
    await page.keyboard.press('z');
    await expect(page.locator('.tool-panel')).toHaveClass(/folded/);
  });

  test('a bulldozer box asks once, counts the people, leaves the street, and undoes in one step (25, 102, 112)', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic', path: '/?quality=low', waiting: true });
    // A pause pressed by hand in a city that has not begun is the player's: building does not end it.
    await page.getByTestId('speed-pause').click();
    const at = await idleTurbine(page);
    const row = { x: at.x - 4, z: at.z - 3 };
    await drawStreet(page, row, { x: row.x + 8, z: row.z });
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('speed-pause')).toHaveAttribute('aria-pressed', 'true');
    await streetOfHomes(page, { x: row.x + 1, z: row.z - 1 }, 5);
    const state = () => page.evaluate(() => { const w = (window as any).__terra.world; return { homes: w.buildings.length, people: w.population, roads: w.roadCells.size }; });
    const before = await state();
    await page.keyboard.press('b');
    const a = await cellPoint(page, row.x + 1, row.z);
    const b = await cellPoint(page, row.x + 5, row.z - 1);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 6 });
    await expect(page.getByTestId('preview-label')).toContainText('Buildings to remove: 5');
    await page.mouse.up();
    await expect(page.getByTestId('bulldoze-question')).toContainText('Buildings: 5');
    await expect(page.getByTestId('bulldoze-question')).toContainText('home: 25');
    expect(await state()).toEqual(before);
    await page.getByTestId('bulldoze-confirm').click();
    expect(await state()).toEqual({ homes: before.homes - 5, people: before.people - 25, roads: before.roads });
    // The next click lands on the street behind them: a near miss asks first.
    await page.mouse.click(a.x, a.y);
    await expect(page.getByTestId('bulldoze-question')).toContainText('This is a road');
    await page.getByTestId('bulldoze-cancel').click();
    expect((await state()).roads).toBe(before.roads);
    await page.keyboard.press('ControlOrMeta+z');
    expect(await state()).toEqual(before);
    expect(errors).toEqual([]);
  });

  test('a road that was refused keeps its message when the next one is built (33)', async ({ page }) => {
    await startCity(page, { mode: 'classic', path: '/?quality=low' });
    const at = await idleTurbine(page);
    await page.evaluate(([x, z]) => (window as any).__terra.world.addBuildingCell(x, z, 'utility.name.windTurbine', 'u900'), [at.x, at.z] as const);
    // Four tiles, through the turbine: longer would let go over the road panel, which is another refusal.
    await drawStreet(page, { x: at.x, z: at.z - 3 }, { x: at.x, z: at.z + 1 });
    await expect(page.getByTestId('toast-refused')).toContainText('Road not built');
    // The same refusal again comes in again, so the player sees that the second try was heard too.
    await page.getByTestId('toast-refused').evaluate((node) => node.setAttribute('data-old', 'yes'));
    await page.keyboard.press('Escape');
    await page.getByTestId('panel-close').first().click();
    await drawStreet(page, { x: at.x, z: at.z - 3 }, { x: at.x, z: at.z + 1 });
    await expect(page.getByTestId('toast-refused')).toContainText('Road not built');
    await expect(page.getByTestId('toast-refused')).not.toHaveAttribute('data-old', 'yes');
    await page.keyboard.press('Escape');
    await page.getByTestId('panel-close').first().click();
    await drawStreet(page, { x: at.x - 4, z: at.z - 3 }, { x: at.x + 4, z: at.z - 3 });
    await expect(page.getByTestId('toast')).toContainText('built');
    await expect(page.getByTestId('toast-refused')).toBeVisible();
  });

  test('an open road panel leaves every button of the guide free on a small laptop', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await startCity(page, { mode: 'classic', path: '/?quality=low' });
    await page.keyboard.press('t');
    await expect(page.getByTestId('road-settings')).toBeVisible();
    await page.getByTestId('tutorial-hide').click({ timeout: 5000 });
    await page.getByTestId('tutorial-hide-confirm').click({ timeout: 5000 });
    await expect(page.locator('.tutorial-card')).toHaveCount(0);
  });

  test('graphics are lowered after a drag, never during it: the road is built', async ({ page }) => {
    test.setTimeout(100_000);
    // Chosen as a player does: a ?quality= address would hold the graphics where they are.
    await page.addInitScript(() => localStorage.setItem('terra-nova.preferences', JSON.stringify({ graphics: 'medium', autoDropFps: true })));
    await startCity(page, { mode: 'classic' });
    const at = await idleTurbine(page);
    await page.keyboard.press('t');
    await page.getByTestId('road-card-street').click();
    await centerOn(page, at.x, at.z, 150, 0.3);
    const roads = () => page.evaluate(() => (window as any).__terra.world.roads.edges.size as number);
    const sameCanvas = () => page.evaluate(() => document.querySelector('[data-testid="city-canvas"] canvas')?.getAttribute('data-first') === 'yes');
    const before = await roads();
    const from = await cellPoint(page, at.x - 3, at.z);
    const to = await cellPoint(page, at.x + 3, at.z);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 4 });
    // A slow computer: every frame takes 60 ms longer, well under the 25 pictures a second that lower the graphics.
    await page.evaluate(() => {
      document.querySelector('[data-testid="city-canvas"] canvas')!.setAttribute('data-first', 'yes');
      const slow = () => { const end = performance.now() + 60; while (performance.now() < end); requestAnimationFrame(slow); };
      requestAnimationFrame(slow);
    });
    await page.waitForTimeout(16_000);
    expect(await sameCanvas()).toBe(true);
    await page.mouse.up();
    await expect.poll(roads).toBeGreaterThan(before);
    // The lower graphics do come, once the hand is off the button.
    await expect.poll(sameCanvas, { timeout: 40_000 }).toBe(false);
  });

  test('Centre goes home at the height the player works at (30)', async ({ page }) => {
    await startCity(page, { mode: 'sandbox', path: '/?quality=low' });
    const rig = () => page.evaluate(() => ({ ...(window as any).__terra.rig }));
    const start = await rig();
    await page.evaluate(() => { const g = (window as any).__terra; g.center(g.world.start.x + 20, g.world.start.z + 10, 700, 0); });
    await menuItem(page, 'camera-home');
    await expect.poll(async () => Math.round((await rig()).targetX)).toBe(Math.round(start.targetX));
    expect((await rig()).zoom).toBeCloseTo(700, 0);
  });
});

test('the budget offers Sandbox on its overview only, and its tabs stay where they are (13)', async ({ page }) => {
  await startCity(page, { mode: 'classic', path: '/?quality=low' });
  await openBudget(page);
  const tops = new Set<number>();
  for (const tab of ['overview', 'taxes', 'funding', 'policies']) {
    await page.getByTestId(`budget-tab-${tab}`).click();
    tops.add(await page.getByTestId('budget-tab-taxes').evaluate((node) => (node as HTMLElement).offsetTop));
    await expect(page.getByTestId('mode-switch-button')).toHaveCount(tab === 'overview' ? 1 : 0);
  }
  expect(tops.size).toBe(1);
});

test.describe('group 5: money and growth', () => {
  /** A straight stretch of river three to five tiles wide, with dry ground on both sides: where a dam would stand. */
  const riverSpot = (page: Page) =>
    page.evaluate(() => {
      const w = (window as any).__terra.world;
      for (let dz = 0; dz < w.size / 2; dz += 1) {
        for (const z of [w.start.z + dz, w.start.z - dz]) {
          for (let x = 2; x < w.size - 8; x += 1) {
            if (!w.inBounds(x, z) || !w.inBounds(x + 4, z + 1)) continue;
            const row = [0, 1, 2, 3, 4].map((i) => w.isWater(x + i, z) && w.isWater(x + i, z + 1));
            if (!row[0] && row[1] && row[2] && !w.isWater(x, z) && !w.occupantAt(x, z)) return { x, z };
          }
        }
      }
      return null;
    });

  test('a dam stands in the river, shows above the bank, and undoes (55, 76, 121)', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    const at = await riverSpot(page);
    if (!at) throw new Error('no river');
    await page.keyboard.press('l');
    await page.getByTestId('utility-card-hydroDam').click();
    await centerOn(page, at.x, at.z, 150, 0.2);
    const point = await cellPoint(page, at.x, at.z);
    await page.mouse.move(point.x, point.y);
    await expect(page.getByTestId('preview-label')).toHaveAttribute('data-allowed', 'true');
    await page.mouse.click(point.x, point.y);
    const built = () => page.evaluate(() => (window as any).__terra.world.utilities.map((item: any) => ({ x0: item.x0, z0: item.z0 })));
    expect(await built()).toEqual([{ x0: at.x, z0: at.z }]);
    await page.evaluate(() => {
      const w = (window as any).__terra.world;
      w.utilities[0].state = 'running';
      w.utilities[0].daysLeft = 0;
      w.touchUtilities();
    });
    if (process.env.SHOT_DIR) {
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(800);
      await page.screenshot({ path: `${process.env.SHOT_DIR}/dam.png` });
    }
    await page.keyboard.press('ControlOrMeta+z');
    expect(await built()).toEqual([]);
    expect(errors).toEqual([]);
  });

  for (const size of [{ width: 1440, height: 900 }, { width: 375, height: 740 }]) {
    test(`the bond says what it is based on, taxes on work cost demand, and a district can wait, at ${size.width} px (66, 70, 71, 92, 115)`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize(size);
      await startCity(page, { mode: 'classic', path: '/?quality=low' });
      await openBudget(page);
      await page.getByTestId('budget-tab-overview').click();
      await expect(page.getByTestId('loan-basis-bond')).toContainText('20 days of your income');
      await expect(page.getByTestId('loan-locked-bond')).not.toBeEmpty();
      await page.getByTestId('budget-tab-taxes').click();
      await expect(page.getByTestId('tax-approval-homes')).toContainText('+4');
      await expect(page.getByTestId('tax-approval-shops')).toHaveCount(0);
      const slider = page.getByTestId('tax-slider-shops');
      await slider.fill('10');
      await expect(page.getByTestId('tax-demand-shops')).toContainText('−');
      const box = await page.getByTestId('tax-row-shops').boundingBox();
      expect(box!.x + box!.width).toBeLessThanOrEqual(size.width);
      await page.getByTestId('panel-close').first().click();
      await openTool(page, 'districts');
      await page.getByTestId('district-new-name').fill('Old Town');
      await page.getByTestId('district-new-save').click();
      const pause = page.getByTestId('district-pause-growth');
      await pause.click();
      await expect(pause).toHaveAttribute('aria-pressed', 'true');
      if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/district-${size.width}.png` });
      expect(await page.evaluate(() => (window as any).__terra.world.districts[0].pauseGrowth)).toBe(true);
      await pause.click();
      await expect(pause).toHaveAttribute('aria-pressed', 'false');
      expect(errors).toEqual([]);
    });
  }
});

test.describe('group 6: looks', () => {
  /** How bright the middle of the map is on the screen, 0 to 255. */
  const brightness = async (page: Page, name: string): Promise<number> => {
    const clip = { x: 360, y: 170, width: 560, height: 150 };
    const shot = await page.screenshot({ clip, ...(process.env.SHOT_DIR ? { path: `${process.env.SHOT_DIR}/${name}.png` } : {}) });
    return page.evaluate(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      const { data: pixels } = context.getImageData(0, 0, image.width, image.height);
      let sum = 0;
      for (let i = 0; i < pixels.length; i += 4) sum += pixels[i] * 0.3 + pixels[i + 1] * 0.59 + pixels[i + 2] * 0.11;
      return sum / (pixels.length / 4);
    }, shot.toString('base64'));
  };

  test('night, rain, the edge of the map and an empty street stay readable (12, 14, 41, 68, 77)', async ({ page }) => {
    test.setTimeout(120_000);
    page.setDefaultTimeout(10_000);
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    await page.getByTestId('speed-pause').click();
    const row = await page.evaluate(() => {
      const w = (window as any).__terra.world;
      const open = (x: number, z: number) => !w.isWater(x, z) && !w.occupantAt(x, z) && w.slopePercent(x, z) < 4;
      for (let dz = 0; dz < 40; dz += 1) for (let x = w.start.x - 20; x < w.start.x + 20; x += 1) if ([...Array(12).keys()].every((i) => open(x + i, w.start.z + dz))) return { x, z: w.start.z + dz };
      return null;
    });
    if (!row) throw new Error('no level row');
    await centerOn(page, row.x + 5, row.z, 170, 0.25);
    await page.keyboard.press('t');
    // Fold the panel: it stands over this part of the street.
    await page.getByTestId('road-collapse').click();
    const [from, to] = [await cellPoint(page, row.x, row.z), await cellPoint(page, row.x + 11, row.z)];
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 6 });
    await page.mouse.up();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    expect(await page.evaluate(({ x, z }) => (window as any).__terra.world.roadCells.has(z * (window as any).__terra.world.size + x + 5), row)).toBe(true);

    const sky = async (time: string, weather: string) => {
      await page.getByTestId('time-menu-button').click();
      await page.getByTestId(`time-preset-${time}`).click();
      await page.getByTestId(`weather-state-${weather}`).click();
      await page.getByTestId('time-menu-button').click();
      await page.waitForTimeout(1200);
    };
    await sky('afternoon', 'clear');
    const noon = await brightness(page, 'noon');
    await sky('night', 'clear');
    const night = await brightness(page, 'night');
    expect(night / noon).toBeGreaterThan(0.4);
    await sky('afternoon', 'rain');
    await brightness(page, 'rain');
    await sky('afternoon', 'clear');
    if (process.env.SHOT_DIR) {
      const water = await page.evaluate(() => {
        const w = (window as any).__terra.world;
        const edge = [...Array(w.size).keys()].map((i) => ({ x: i, z: w.size - 2 })).concat([...Array(w.size).keys()].map((i) => ({ x: w.size - 2, z: i })));
        return { size: w.size, edge: edge.find((c) => w.isWater(c.x, c.z)) ?? null };
      });
      for (const [name, at] of [['corner', { x: water.size - 3, z: water.size - 3 }], ['river', water.edge]] as const) {
        if (!at) continue;
        await centerOn(page, at.x, at.z, 190, 0);
        await page.waitForTimeout(500);
        await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` });
      }
      await centerOn(page, row.x + 5, row.z, 170, 0.25);
    }

    // No two rows of a legend say the same.
    await page.keyboard.press('i');
    for (const id of ['traffic', 'power', 'water', 'sewage', 'garbage']) {
      await page.getByTestId(`layer-${id}`).click();
      const words = await page.getByTestId('layer-legend').locator('li').allTextContents();
      expect(words.length).toBeGreaterThan(1);
      expect(new Set(words).size).toBe(words.length);
      await page.waitForTimeout(400);
      if (process.env.SHOT_DIR && id !== 'water') await page.screenshot({ path: `${process.env.SHOT_DIR}/layer-${id}.png` });
    }
    expect(errors).toEqual([]);
  });
});

test.describe('group 7: messages and City talk', () => {
  for (const size of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
    test(`${size.width} px: problems, residents and small news each have their place (126)`, async ({ page }) => {
      test.setTimeout(120_000);
      page.setDefaultTimeout(15_000);
      const errors = collectErrors(page);
      await page.setViewportSize(size);
      await startCity(page, { mode: 'classic', path: '/?quality=low' });
      // Six homes on a street, without a plant or a tower.
      await page.evaluate(() => {
        const w = (window as any).__terra.world;
        const { x, z } = w.start;
        for (let i = 0; i < 8; i += 1) w.addRoadCell(x + i, z);
        w.buildings = Array.from({ length: 6 }, (_, i) => ({
          id: `t${i}`, typeId: 'homes', densityId: 'low', nameKey: 'zone.type.homes', form: 'house', zoneValue: 1, x0: x + i, z0: z + 1, x1: x + i, z1: z + 1, cells: [{ x: x + i, z: z + 1 }],
          floors: 1, level: 1, state: 'built', builtDay: 1, daysLeft: 0, moveInLeft: 0, capacity: 10, residents: 10, jobs: 0, placedBy: 'growth', cardId: null, variant: 0, front: 'N', paid: 0, placedDay: 1, noSewageDays: 0,
        }));
        w.population = 60;
        w.touchBuildings();
        w.touchUtilities();
      });
      await setSpeed(page, 1);
      // On a phone the icons, with their numbers, are in the menu.
      const menu = async () => { if (size.width <= 900) await page.getByTestId('more-button').click(); };
      const problems = page.locator('[data-testid="rail-badge-problems"]:visible');
      await menu();
      await expect(problems).toHaveCount(1);
      // The two numbers do not look alike.
      const colours = await page.evaluate(() => ['rail-badge-problems', 'rail-badge-feed'].map((id) => getComputedStyle([...document.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)].find((item) => item.offsetWidth > 0)!).backgroundColor));
      expect(colours[0]).not.toBe(colours[1]);
      await menu();
      // On the map a warning stands over its place; with the labels off it is in the column, as here.
      await menuItem(page, 'labels-switch');
      await page.keyboard.press('Escape');

      // The six homes say it with signs over their roofs, not at the side (building-signs.md).
      await expect.poll(() => page.evaluate(() => (window as any).__terra.supplyPins().filter((pin: any) => pin.kind === 'power').reduce((sum: number, pin: any) => sum + pin.count, 0))).toBe(6);
      await expect(page.locator('[data-testid="city-warning"][data-warning="noPower"]')).toHaveCount(0);

      // Somebody speaks within the Chatty pace.
      await openRail(page, 'rail-feed');
      await expect(page.locator('[data-testid="needs-you-row"][data-warning="noPower"]')).toContainText('6');
      const voice = page.getByTestId('voice').first();
      await expect(voice).toBeVisible({ timeout: 25_000 });
      await expect(voice.getByTestId('resident-face')).toBeVisible();
      await expect(voice.getByTestId('voice-same')).toContainText('60 people');
      await menu();
      await expect(page.getByTestId('rail-badge-feed')).toHaveCount(0);
      await expect(problems).toHaveCount(1);
      await menu();
      const spills = await page.evaluate(() => {
        const panel = document.querySelector('[data-testid="tool-panel"]')!;
        return panel.scrollWidth - panel.clientWidth;
      });
      expect(spills).toBeLessThanOrEqual(1);
      if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/talk-${size.width}.png` });

      // Paused, nobody speaks.
      await page.getByTestId('speed-pause').click();
      const before = await page.getByTestId('voice').count();
      await page.waitForTimeout(17_000);
      expect(await page.getByTestId('voice').count()).toBe(before);

      await page.getByTestId('raise-approval').click();
      await expect(page.getByTestId('approval-tips')).toBeVisible();
      expect(errors).toEqual([]);
    });
  }
});

test('from Parks under Green, the Services group opens its own tabs, and the wheel follows', async ({ page }) => {
  await startCity(page, { mode: 'classic', path: '/?quality=low' });
  await page.keyboard.press('k');
  await expect(page.locator('button[data-group="green"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('service-card-park')).toBeVisible();
  await openTool(page, 'services');
  await expect(page.locator('button[data-group="services"]')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('service-tab-health').click();
  await expect(page.getByTestId('service-tab-health')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('service-tab-parks')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('service-card-park')).toHaveCount(0);
});

test('messages take their usual place again when the window goes from desktop to phone size and back', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await startCity(page, { mode: 'classic', path: '/?quality=low' });
  const stack = page.getByTestId('message-stack');
  const place = async () => {
    await menuItem(page, 'save-button');
    await expect(stack.locator(':scope > *').first()).toBeVisible();
    await page.waitForTimeout(700); // the pile looks for its place four times a second
    const box = (await stack.boundingBox())!;
    return `${Math.round(box.x)},${Math.round(box.y)}`;
  };
  const before = await place();
  await page.setViewportSize({ width: 390, height: 800 });
  expect(await place()).not.toBe(before);
  await page.setViewportSize({ width: 1440, height: 900 });
  expect(await place()).toBe(before);
});
