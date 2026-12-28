/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity } from './helpers';

/** The designs the owner approved (docs/prompts/build-approved-designs.md), part by part, in the running game. */
const SHOTS = process.env.SHOTS;
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(500); // a panel slides in
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

/** A street on flat, free ground with finished homes along one side; the other side stays free. */
async function homesOnAStreet(page: Page, homes = 10, people = 40, pupils = [0, 12, 0, 0]) {
  const at = await page.evaluate(
    ({ homes, people, pupils }) => {
      const w = (window as any).__terra.world;
      const free = (x: number, z: number) =>
        w.inBounds(x, z) && !w.isWater(x, z) && !w.occupantAt(x, z) && !w.roadCells.has(w.cellIndex(x, z)) && w.slopePercent(x, z) < 8;
      for (let dz = -30; dz < 30; dz += 1) {
        for (let dx = -40; dx < 20; dx += 1) {
          const x0 = w.start.x + dx;
          const z0 = w.start.z + dz;
          let ok = true;
          for (let x = x0; x < x0 + 24 && ok; x += 1) for (let z = z0; z < z0 + 9 && ok; z += 1) ok = free(x, z);
          if (!ok) continue;
          for (let x = x0; x < x0 + 24; x += 1) w.addRoadCell(x, z0 + 3);
          for (let i = 0; i < homes; i += 1) {
            const x = x0 + 1 + i * 2;
            const z = z0 + 2;
            const id = `b${8000 + i}`;
            w.buildings = [...w.buildings, {
              id, typeId: 'homes', densityId: 'low', nameKey: 'zone.type.homes', x0: x, z0: z, x1: x, z1: z, cells: [{ x, z }], state: 'built', level: 1,
              residents: people, jobs: 0, capacity: people, daysLeft: 0, builtDay: 1, startedDay: 1, floors: 2, placedBy: 'player', noSewageDays: 0, styleId: 'american-hometown', paid: 0, height: 6, variant: 0,
            }];
            w.education = [...w.education, { buildingId: id, at: pupils, graduated: 0, progress: [0, 0, 0, 0] }];
            w.addBuildingCell(x, z, 'zone.type.homes', id);
            w.population += people;
          }
          w.touchBuildings();
          return { x: x0, z: z0 };
        }
      }
      return null;
    },
    { homes, people, pupils },
  );
  if (!at) throw new Error('no free ground');
  return at;
}

const hoverCell = async (page: Page, x: number, z: number) => {
  const point = await cellPoint(page, x, z);
  await page.mouse.move(point.x - 3, point.y);
  await page.mouse.move(point.x, point.y);
};

test.use({ actionTimeout: 8_000 });

test.describe('who a service building would cover', () => {
  for (const view of [{ width: 1440, height: 900 }, { width: 375, height: 760 }]) {
    test(`the label counts the pupils, the homes light up, and the list says why (${view.width} px)`, async ({ page }) => {
      test.setTimeout(75_000);
      const errors = collectErrors(page);
      await page.setViewportSize(view);
      await startCity(page, { mode: 'sandbox', path: '/?quality=low' });
      const phone = view.width < 700;
      if (phone) await page.getByTestId('tutorial-collapse').click();
      const at = await homesOnAStreet(page);
      await page.getByTestId('speed-pause').click();
      await page.locator('[data-category="services"]').click();
      await page.getByTestId('service-tab-education').click();
      await page.getByTestId('service-card-primarySchool').click();
      await centerOn(page, at.x + 11, at.z + 4, 150, phone ? 0 : 0.3);
      await hoverCell(page, at.x + 10, at.z + 4);
      const label = page.getByTestId('preview-label');
      await expect(label).toContainText('Would cover 120 pupils who have no school place now');
      await expect(label).toContainText('No power here yet, so it waits');
      await shot(page, `cover-hover-${view.width}`);
      const point = await cellPoint(page, at.x + 10, at.z + 4);
      await page.mouse.click(point.x, point.y);
      await expect.poll(() => page.evaluate(() => (window as any).__terra.world.services.length)).toBe(1);
      const id = await page.evaluate(() => (window as any).__terra.world.services[0].id);
      if (phone) await page.getByTestId('panel-fold').click();
      await page.getByTestId('service-list-toggle').click();
      await expect(page.getByTestId(`service-reasons-${id}`)).toContainText('Still being built');
      await page.evaluate(() => {
        const w = (window as any).__terra.world;
        w.services[0].daysLeft = 0;
        w.touchServices();
      });
      await page.getByTestId('service-list-toggle').click();
      await page.getByTestId('service-list-toggle').click();
      await expect(page.getByTestId(`service-reasons-${id}`)).toContainText('No power reaches this street');
      await shot(page, `cover-list-${view.width}`);
      await expect(page.getByTestId(`service-reasons-${id}`)).toBeInViewport();
      await page.getByTestId(`service-fix-${id}`).click();
      await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'utilities');
      expect(errors).toEqual([]);
    });
  }
});

test.describe('seasons you can plan for', () => {
  for (const view of [{ width: 1440, height: 900 }, { width: 375, height: 760 }]) {
    test(`the date opens a calendar whose forecast comes true (${view.width} px)`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize(view);
      await startCity(page, { mode: 'sandbox', path: '/?quality=low' });
      if (view.width < 700) await page.getByTestId('tutorial-collapse').click();
      await expect(page.getByTestId('year')).toHaveText('1 Mar 1950');
      await page.getByTestId('date').click();
      await expect(page.getByTestId('calendar-today')).toHaveText('1 March 1950, spring');
      await shot(page, `calendar-${view.width}`);
      const box = (await page.getByTestId('tool-panel').boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(view.width);
      const said = await page.getByTestId('forecast-1').getAttribute('data-state');
      await page.getByTestId('speed-4').click();
      await expect(page.getByTestId('year')).toHaveText('2 Mar 1950', { timeout: 40_000 });
      await expect.poll(() => page.evaluate(() => (window as any).__terra.world.weather.state)).toBe(said);
      await page.getByTestId('date').click();
      await expect(page.getByTestId('calendar-today')).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }
});

test.describe('city needs and the pace of growth', () => {
  for (const view of [{ width: 1440, height: 900 }, { width: 375, height: 760 }]) {
    test(`the list shows what is missing, opens the right panel and can be refused (${view.width} px)`, async ({ page }) => {
      test.setTimeout(60_000);
      const errors = collectErrors(page);
      await page.setViewportSize(view);
      await startCity(page, { path: '/?quality=low' });
      if (view.width < 700) await page.getByTestId('tutorial-collapse').click();
      await homesOnAStreet(page, 10, 220);
      await page.getByTestId('speed-pause').click();
      await page.evaluate(() => {
        const w = (window as any).__terra.world;
        w.needs = [{ id: 'clinic', days: 12, loss: 1, refused: false }, { id: 'police', days: 6, loss: 0, refused: false }];
        w.economy.history = [1, 2, 3].map((day) => ({ day, approval: 42, income: 0, costs: 0, net: 0 }));
      });
      const card = page.locator('.bell-stat').filter({ hasText: 'Approval' });
      await card.click();
      await page.getByTestId('approval-tab-needs').click();
      await expect(page.getByTestId('need-clinic')).toContainText('Missing for 12 days. It costs 1 approval.');
      await expect(page.getByTestId('need-police')).toContainText('It starts to cost approval in 4 days.');
      await expect(page.getByTestId('needs-next')).toContainText('at 3,000 residents: High school');
      await shot(page, `needs-${view.width}`);
      await page.getByTestId('need-refuse-police').click();
      await expect(page.getByTestId('need-police')).toContainText('You asked people to stop asking');
      await page.getByTestId('need-build-clinic').click();
      await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'services');
      await expect(page.getByTestId('service-card-clinic')).toBeVisible();
      expect(errors).toEqual([]);
    });
  }
});

test.describe('growing care and wear', () => {
  for (const view of [{ width: 1440, height: 900 }, { width: 375, height: 760 }]) {
    test(`a broken plant is said, repaired and undone; tall homes and smoke are explained (${view.width} px)`, async ({ page }) => {
      test.setTimeout(80_000);
      const errors = collectErrors(page);
      await page.setViewportSize(view);
      await startCity(page, { path: '/?quality=low' });
      if (view.width < 700) await page.getByTestId('tutorial-collapse').click();
      await page.getByTestId('speed-pause').click();
      await homesOnAStreet(page, 10, 220);
      const ids = await page.evaluate(() => {
        const w = (window as any).__terra.world;
        w.careDays = 30;
        const home = w.buildings[0];
        for (const b of w.buildings) b.level = 4;
        let spot: any = null;
        const free = (x: number, z: number) => { for (let i = 0; i < 4; i += 1) for (let j = 0; j < 3; j += 1) if (!w.inBounds(x + i, z + j) || w.occupantAt(x + i, z + j) || w.isWater(x + i, z + j) || w.roadCells.has(w.cellIndex(x + i, z + j))) return false; return true; };
        for (let r = 3; r < 30 && !spot; r += 1) for (let dx = -r; dx <= r && !spot; dx += 1) if (free(home.x0 + dx, home.z0 + r)) spot = { x: home.x0 + dx, z: home.z0 + r };
        const cells = []; for (let j = 0; j < 3; j += 1) for (let i = 0; i < 4; i += 1) cells.push({ x: spot.x + i, z: spot.z + j });
        w.utilities = [...w.utilities, { id: 'u900', cardId: 'coalPlant', categoryId: 'power', nameKey: 'utility.name.coalPlant', x0: spot.x, z0: spot.z, x1: spot.x + 3, z1: spot.z + 2, cells, state: 'broken', daysLeft: 0, builtDay: 1, paid: 15000, stored: 0, wear: 120 }];
        for (const c of cells) w.addBuildingCell(c.x, c.z, 'utility.name.coalPlant', 'u900');
        w.touchUtilities(); w.touchBuildings();
        return { home: { x: home.x0, z: home.z0 }, money: w.treasury };
      });
      const state = () => page.evaluate(() => { const w = (window as any).__terra.world; const p = w.utilities.find((u: any) => u.id === 'u900'); return { state: p?.state, wear: p?.wear, money: w.treasury }; });
      const warning = page.locator('[data-warning="plantBroken"]');
      await expect(warning).toBeVisible();
      await warning.getByTestId('city-warning-fix').click();
      await expect(page.getByTestId('plant-care')).toContainText('Broken');
      await expect(page.getByTestId('plant-repair')).toContainText('7,500');
      await shot(page, `wear-broken-${view.width}`);
      await page.getByTestId('plant-repair').click();
      expect(await state()).toEqual({ state: 'running', wear: 0, money: ids.money - 7500 });
      await expect(page.getByTestId('plant-care')).toContainText('Condition: good');
      await page.getByTestId('plant-auto').click();
      await expect(page.getByTestId('plant-auto')).toContainText('on');
      await page.keyboard.press('ControlOrMeta+z');
      expect(await state()).toEqual({ state: 'broken', wear: 120, money: ids.money });
      await shot(page, `wear-undone-${view.width}`);
      expect(errors).toEqual([]);
    });
  }
});

test.describe('city decisions', () => {
  for (const view of [{ width: 1440, height: 900 }, { width: 375, height: 760 }]) {
    test(`a question is asked, shows both sides, and an answer closes it (${view.width} px)`, async ({ page }) => {
      test.setTimeout(80_000);
      const errors = collectErrors(page);
      await page.setViewportSize(view);
      await startCity(page, { path: '/?quality=low' });
      if (view.width < 700) await page.getByTestId('tutorial-collapse').click();
      await page.getByTestId('speed-pause').click();
      await page.evaluate(() => {
        const w = (window as any).__terra.world;
        w.population = 2000;
        w.decisions = { ...w.decisions, open: { id: 'nightShift', who: 'resident_june', left: 3, scale: 2 } };
        w.touchUtilities();
      });
      await homesOnAStreet(page, 4, 100);
      const money = await page.evaluate(() => (window as any).__terra.world.treasury);
      const warning = page.locator('[data-warning="decision"]');
      if (!(await warning.isVisible())) {
        // On a phone only one message shows, so the question is found in the list behind the bell.
        await page.locator('.bell-stat').filter({ hasText: 'Notifications' }).click();
        await page.locator('[data-testid="needs-you-row"][data-warning="decision"]').getByTestId('needs-you-fix').click();
      } else await warning.getByTestId('city-warning-fix').click();
      const card = page.locator('[data-panel="decision"]');
      await expect(card).toContainText('Junie Barlow');
      await expect(card).toContainText('a day for 8 days');
      await expect(card).toContainText('Approval −2 from day 2, for 8 days');
      await shot(page, `decision-${view.width}`);
      await page.getByTestId('decision-untilTen').click();
      await expect(card).toHaveCount(0);
      const after = await page.evaluate(() => { const w = (window as any).__terra.world; return { open: w.decisions.open, effects: w.decisions.effects.length, money: w.treasury }; });
      expect(after).toEqual({ open: null, effects: 1, money });
      expect(errors).toEqual([]);
    });
  }
});

test.describe('builder teams', () => {
  for (const size of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
    test(`buildings wait in line, move up, are called off and get built (${size.width} px)`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize(size);
      await startCity(page);
      const at = await homesOnAStreet(page);
      await page.evaluate(({ x, z }) => {
        const terra = (window as any).__terra;
        const w = terra.world;
        w.treasury = 500_000;
        // Seven clinics across the street: five teams, so two wait.
        for (let i = 0; i < 7; i += 1) {
          const id = `s${900 + i}`;
          const x0 = x + i * 3;
          w.services = [...w.services, { id, cardId: 'clinic', serviceId: 'health', x0, z0: z + 4, x1: x0 + 1, z1: z + 5, daysLeft: 2, builtDay: 0, paid: 12000, switchedOff: false, equipLevel: 0 }];
          for (let dx = 0; dx < 2; dx += 1) for (let dz = 0; dz < 2; dz += 1) w.addBuildingCell(x0 + dx, z + 4 + dz, 'service.building.clinic', id);
        }
        w.touchServices();
      }, at);
      await page.getByTestId('rail-builders').click();
      await expect(page.getByTestId('builders-wait-s906')).toBeVisible({ timeout: 15_000 });
      await expect(page.getByTestId('rail-badge-builders')).toHaveText('2');
      await expect(page.getByTestId('builders-line')).toContainText('1. Clinic');
      await shot(page, `builders-${size.width}`);
      await page.getByTestId('builders-up-s906').click();
      await expect(page.getByTestId('builders-line').locator('li').first()).toHaveAttribute('data-testid', 'builders-wait-s906');
      const money = await page.evaluate(() => (window as any).__terra.world.treasury);
      await page.getByTestId('builders-cancel-s905').click();
      await expect(page.getByTestId('builders-wait-s905')).toBeHidden();
      expect(await page.evaluate(() => (window as any).__terra.world.treasury)).toBeGreaterThanOrEqual(money + 11_000);
      await page.keyboard.press('ControlOrMeta+z');
      await expect(page.getByTestId('builders-wait-s905')).toBeVisible();
      // A waiting building's card says where it stands in line; the map has a sign over every site.
      await page.getByTestId('builders-show-s906').click();
      await centerOn(page, at.x + 10, at.z + 4);
      const kinds = await page.evaluate(() => (window as any).__terra.sitePins().map((pin: any) => pin.kind));
      expect(kinds.filter((kind: string) => kind === 'wait')).toHaveLength(2);
      expect(kinds.filter((kind: string) => kind.startsWith('work-'))).toHaveLength(5);
      if (size.width > 900) await page.getByTestId('panel-close').click();
      await shot(page, `builders-map-${size.width}`);
      const point = await cellPoint(page, at.x + 18, at.z + 5);
      await page.mouse.click(point.x, point.y);
      await expect(page.getByText(/Waits for a team, number 1 in line/)).toBeVisible();
      expect(errors).toEqual([]);
    });
  }
});
