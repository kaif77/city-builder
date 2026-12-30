/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, closeWords, collectErrors, startCity, openTool, setSpeed, openRail, openApproval, foldGuide } from './helpers';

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
      await openTool(page, 'services');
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
      await setSpeed(page, 4);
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
      await openApproval(page);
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
      test.setTimeout(120_000);
      const errors = collectErrors(page);
      await page.setViewportSize(view);
      await startCity(page, { path: '/?quality=low' });
      if (view.width < 700) await page.getByTestId('tutorial-collapse').click();
      await page.getByTestId('speed-pause').click();
      await page.waitForFunction(() => (window as any).__terra.signs?.()?.turns.first === false);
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
      const state = () => page.evaluate(() => { const w = (window as any).__terra.world; const p = w.utilities.find((u: any) => u.id === 'u900'); return { state: p?.state, wear: p?.wear, money: w.treasury, repairing: !!p?.work }; });
      // It is out of view: an arrow leads there, and the plant says what is wrong (building-signs.md).
      await page.locator('[data-testid="sign-arrow"][data-sign="broken"]').click();
      const warning = page.locator('[data-testid="sign-bubble"][data-sign="broken"]');
      await expect(warning).toBeVisible();
      await warning.getByTestId('sign-fix').click();
      await expect(page.getByTestId('plant-care')).toContainText('Broken');
      await expect(page.getByTestId('plant-repair')).toContainText('7,500');
      await shot(page, `wear-broken-${view.width}`);
      await page.getByTestId('plant-repair').click();
      // A builder team repairs it (part 5): paid at once, done when the team is.
      expect(await state()).toEqual({ state: 'broken', wear: 120, money: ids.money - 7500, repairing: true });
      await page.getByTestId('plant-auto').click();
      await expect(page.getByTestId('plant-auto')).toContainText('on');
      await page.keyboard.press('ControlOrMeta+z');
      expect(await state()).toEqual({ state: 'broken', wear: 120, money: ids.money, repairing: false });
      await shot(page, `wear-undone-${view.width}`);
      await page.getByTestId('plant-repair').click();
      await setSpeed(page, 4);
      await expect.poll(async () => (await state()).state, { timeout: 45_000 }).not.toBe('broken');
      expect((await state()).wear).toBeLessThan(2);
      await expect(page.getByTestId('plant-care')).toContainText('Condition: good');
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
        await openRail(page, 'rail-feed');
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
    test(`all work stands in one list, and stopped rebuilding says why (${size.width} px)`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize(size);
      await startCity(page);
      await homesOnAStreet(page, 12);
      // The homes are painted high; nobody wants to move in, so the work cannot start.
      const homes = await page.evaluate(() => {
        const w = (window as any).__terra.world;
        const old = w.buildings.filter((b: any) => b.typeId === 'homes' && b.state === 'built');
        const [low1, high] = [16, 18]; // homes, low and high density
        for (const home of old) {
          home.placedBy = 'growth';
          home.zoneValue = low1;
          home.rebuild = { value: high, perDay: 2, stroke: 1 };
          for (const cell of home.cells) w.setZoneValue(cell.x, cell.z, high);
        }
        const low = () => { w.demandNow = { ...(w.demandNow ?? {}), homes: 3, shops: 0, offices: 0, industry: 0 }; };
        low();
        (window as any).__low = setInterval(low, 50);
        w.touchBuildings();
        return old.length;
      });
      expect(homes).toBeGreaterThan(3);
      // Every waiting home is under a sign, and a building site gets a ring.
      const zonePins = () => page.evaluate(() => (window as any).__terra.sitePins().filter((pin: any) => pin.zone).map((pin: any) => [pin.kind, pin.count]));
      await expect.poll(async () => (await zonePins()).filter(([kind]: [string]) => kind === 'wait').reduce((sum: number, [, n]: [string, number]) => sum + n, 0)).toBe(homes);
      await page.evaluate(() => {
        const w = (window as any).__terra.world;
        const site = w.buildings.find((b: any) => b.rebuild);
        delete site.rebuild;
        Object.assign(site, { state: 'constructing', replaces: true, daysLeft: 0.3, densityId: 'high', residents: 0 });
        w.touchBuildings();
      });
      await expect.poll(async () => (await zonePins()).filter(([kind]: [string]) => kind.startsWith('work-')).length).toBe(1);
      await shot(page, `zone-signs-${size.width}`);
      await openRail(page, 'rail-builders');
      const row = page.getByTestId('work-rebuild-high-demand');
      await expect(row).toContainText(`${homes - 1}`, { timeout: 15_000 });
      await expect(row).toContainText('few people want to move in');
      await expect(page.getByTestId('work-rebuild-homes-high').getByRole('progressbar')).toBeVisible();
      await expect(page.getByTestId('work-stopped')).toBeVisible();
      await row.scrollIntoViewIfNeeded();
      await shot(page, `builders-work-${size.width}`);
      await page.getByTestId('work-fix-rebuild-high-demand').click();
      await expect(page.locator('.demand-card')).toBeVisible();
      await shot(page, `builders-work-fix-${size.width}`);
      // The list of problems says it as well.
      await page.keyboard.press('Escape');
      await openRail(page, 'rail-feed');
      await expect(page.locator('[data-testid="needs-you-row"][data-warning="rebuildStopped"]')).toContainText('The work stopped because few people want to move in');
      expect(errors).toEqual([]);
    });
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
      // On a phone the icon and its number are in the menu.
      if (size.width < 700) await page.getByTestId('more-button').click();
      await expect(page.locator('[data-testid="rail-badge-builders"]:visible')).toHaveText('2', { timeout: 15_000 });
      await openRail(page, 'rail-builders');
      await expect(page.getByTestId('builders-wait-s906')).toBeVisible({ timeout: 15_000 });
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
      const kinds = () => page.evaluate(() => (window as any).__terra.sitePins().map((pin: any) => String(pin.kind).split('-')[0]).sort());
      await expect.poll(kinds).toEqual(['wait', 'wait', 'work', 'work', 'work', 'work', 'work']);
      if (size.width > 900) await page.getByTestId('panel-close').click();
      await foldGuide(page);
      await shot(page, `builders-map-${size.width}`);
      // On a phone the guide's next step can open over the clinic; fold it away, as a player would.
      const guide = page.getByRole('button', { name: 'Collapse the guide' });
      if (await guide.isVisible()) await guide.click();
      const point = await cellPoint(page, at.x + 18, at.z + 5);
      await page.mouse.click(point.x, point.y);
      await expect(page.getByText(/Waits for a team, number 1 in line/)).toBeVisible();
      expect(errors).toEqual([]);
    });
  }
});

/** Bring a tile to where nothing covers the map, on a phone too, and say where it is. */
async function openPoint(page: Page, x: number, z: number) {
  const height = page.viewportSize()!.height;
  for (let back = 0; back < 30; back += 3) {
    await centerOn(page, x - back / 2, z - back / 2);
    const point = await cellPoint(page, x, z);
    if (point.y > height * 0.45) return point;
  }
  throw new Error('the tile stays under the top bar');
}

test('the top bar stays one line on a small laptop in a rich city', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await startCity(page);
  await page.evaluate(() => {
    const w = (window as any).__terra.world;
    w.treasury = 1_234_567;
    w.population = 45_678;
  });
  await expect(page.getByTestId('money')).toContainText('1,234,567');
  const bar = await page.locator('header.topbar').boundingBox();
  expect(bar!.height).toBeLessThan(85);
  await shot(page, 'bar-1280');
});

test.describe('builder teams, the choices', () => {
  test.setTimeout(90_000);
  for (const size of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
    test(`names, speed, a second team and a big project (${size.width} px)`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize(size);
      await startCity(page);
      const at = await homesOnAStreet(page);
      await page.evaluate(({ x, z }) => {
        const w = (window as any).__terra.world;
        w.treasury = 500_000;
        w.builders.milestones = 3;
        w.builders.teams[0] = { id: 0, name: null, built: 30, bonus: 0, gold: false, job: null };
        w.services = [...w.services, { id: 's900', cardId: 'clinic', serviceId: 'health', x0: x, z0: z + 4, x1: x + 1, z1: z + 5, daysLeft: 2, builtDay: 0, paid: 12000, switchedOff: false, equipLevel: 0 }];
        for (let dx = 0; dx < 2; dx += 1) for (let dz = 0; dz < 2; dz += 1) w.addBuildingCell(x + dx, z + 4 + dz, 'service.building.clinic', 's900');
        w.touchServices();
      }, at);
      const terra = (code: string) => page.evaluate(code);
      await openRail(page, 'rail-builders');
      await expect(page.getByTestId('builders-team-0')).toContainText('Building: Clinic', { timeout: 15_000 });
      await expect(page.getByTestId('team-stars-0')).toContainText('★★★');
      // A team's name: refused when another has it, kept when it is new.
      await page.getByTestId('team-rename-0').click();
      await page.getByTestId('team-name-input').fill('slow & steady');
      await page.getByTestId('team-name-save').click();
      await expect(page.getByTestId('team-name-taken')).toBeVisible();
      await page.getByTestId('team-name-input').fill('Red Boots');
      await page.getByTestId('team-name-save').click();
      await expect(page.getByTestId('builders-team-0')).toContainText('Red Boots');
      await shot(page, `builders-names-${size.width}`);
      await page.getByTestId('panel-close').click();
      // The building's own card: fast, back to careful, and a second team.
      if (size.width < 700) await page.getByTestId('tutorial-collapse').click();
      const point = await openPoint(page, at.x, at.z + 5);
      // The words over a dark home may stand in front of the site; × puts them away.
      await page.waitForTimeout(1000);
      await closeWords(page);
      await page.mouse.click(point.x, point.y);
      await expect(page.getByTestId('builder-work')).toBeVisible();
      const money = await terra('window.__terra.world.treasury') as number;
      await page.getByTestId('speed-fast').click();
      await expect(page.getByTestId('speed-note')).toContainText('4,800');
      expect(await terra('window.__terra.world.treasury')).toBe(money - 4800);
      await page.getByTestId('speed-careful').click();
      expect(await terra('window.__terra.world.treasury')).toBe(money);
      await page.getByTestId('second-send').click();
      await expect(page.getByText(/Red Boots and Slow & Steady are building this together/)).toBeVisible();
      await shot(page, `builders-choices-${size.width}`);
      await page.getByTestId('second-back').click();
      await expect(page.getByTestId('second-send')).toBeVisible();
      await page.getByTestId('panel-close').click();
      // A big project, from the first day to its plaque.
      await page.evaluate(({ x, z }) => {
        const w = (window as any).__terra.world;
        const record = { id: 'l900', cardId: 'theater', x0: x + 6, z0: z + 4, x1: x + 7, z1: z + 6, builtDay: 0, paid: 9000, left: 4.8 };
        w.landmarks = [...w.landmarks, record];
        for (let cx = record.x0; cx <= record.x1; cx += 1) for (let cz = record.z0; cz <= record.z1; cz += 1) w.addBuildingCell(cx, cz, 'landmark.theater.name', 'l900');
        w.touchLandmarks();
      }, at);
      await expect.poll(() => terra(`window.__terra.world.builders.teams.filter((team) => team.job === 'l900').length`)).toBe(3);
      const stage = await openPoint(page, at.x + 6, at.z + 6);
      // A worker who happens to stand on that spot takes the first click, as designed (part 7).
      await expect(async () => {
        await closeWords(page);
        await page.mouse.click(stage.x, stage.y);
        await expect(page.getByTestId('info-card-text')).toContainText('stage 3 of 4', { timeout: 1500 });
      }).toPass({ timeout: 15_000 });
      await shot(page, `project-${size.width}`);
      await page.getByTestId('project-pause').click();
      await expect(page.getByTestId('info-card-text')).toContainText('Paused at stage 3 of 4');
      expect(await terra(`window.__terra.world.builders.teams.filter((team) => team.job === 'l900').length`)).toBe(0);
      await page.getByTestId('project-pause').click();
      await terra(`window.__terra.world.landmarks.find((item) => item.id === 'l900').left = 0.01`);
      await expect(page.getByTestId('built-by')).toContainText('Built by', { timeout: 20_000 });
      await shot(page, `project-done-${size.width}`);
      expect(errors).toEqual([]);
    });
  }
});

test.describe('builder teams, the fun', () => {
  test.setTimeout(90_000);
  for (const size of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
    test(`crews can be poked, take tea and put things right (${size.width} px)`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize(size);
      await startCity(page);
      const at = await homesOnAStreet(page);
      await page.evaluate(({ x, z }) => {
        const w = (window as any).__terra.world;
        w.treasury = 500_000;
        w.builders.milestones = 3;
        for (let i = 0; i < 8; i += 1) {
          const [x0, z0] = [x + (i % 4) * 4, z + 4 + Math.floor(i / 4) * 5];
          const id = `s${900 + i}`;
          w.services = [...w.services, { id, cardId: 'clinic', serviceId: 'health', x0, z0, x1: x0 + 1, z1: z0 + 1, daysLeft: 1.6, builtDay: 0, paid: 12000, switchedOff: false, equipLevel: 0 }];
          for (let dx = 0; dx < 2; dx += 1) for (let dz = 0; dz < 2; dz += 1) w.addBuildingCell(x0 + dx, z0 + dz, 'service.building.clinic', id);
        }
        w.touchServices();
      }, at);
      if (size.width < 700) await page.getByTestId('tutorial-collapse').click();
      await centerOn(page, at.x + 7, at.z + 7, 95, 0);
      const fun = (code: string) => page.evaluate(`window.__terra.fun().${code}`) as Promise<any>;
      await expect.poll(async () => (await fun('look()')).crews.length, { timeout: 20_000 }).toBeGreaterThan(3);
      const crews = (await fun('look()')).crews as Array<{ id: string; personality: string }>;
      await shot(page, `crew-work-${size.width}`);
      // Click a worker: a line appears, and the building's card stays closed.
      const box = (await page.getByTestId('city-canvas').boundingBox())!;
      const spots = (await fun('look()')).spots as Array<{ x: number; y: number }>;
      const inside = spots.filter((spot) => spot.y > size.height * 0.4 && spot.y < size.height * (size.width < 700 ? 0.84 : 0.75) && spot.x > 60 && spot.x < size.width * (size.width < 700 ? 0.9 : 0.7));
      expect(inside.length).toBeGreaterThan(0);
      await page.mouse.click(box.x + inside[0].x, box.y + inside[0].y);
      await expect(page.locator('.fun-bubble:not([hidden])').first()).toBeVisible();
      await expect(page.getByTestId('tool-panel')).toHaveCount(0);
      for (const act of ['tea', 'oops', 'quirk']) {
        for (const crew of crews) await fun(`perform('${crew.id}', '${act}')`);
        await shot(page, `crew-${act}-${size.width}`);
      }
      // Outfits come with finished jobs, in the panel.
      await page.evaluate(() => ((window as any).__terra.world.builders.teams[0].built = 40));
      await openRail(page, 'rail-builders');
      await page.getByTestId('builders-idle').click();
      await page.getByTestId('team-outfit-0').selectOption('dino');
      await page.getByTestId('team-outfit-1').selectOption('pirate');
      await page.getByTestId('team-outfit-2').selectOption('pink');
      await shot(page, `crew-outfits-panel-${size.width}`);
      await page.getByTestId('panel-close').click();
      await shot(page, `crew-outfits-${size.width}`);
      expect(errors).toEqual([]);
    });
  }
});

test.describe('animations that tell you something', () => {
  test.setTimeout(90_000);
  for (const size of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
    test(`cranes, services on the road, people and money on the map (${size.width} px)`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize(size);
      await startCity(page);
      const at = await homesOnAStreet(page);
      await page.evaluate(({ x, z }) => {
        const w = (window as any).__terra.world;
        w.treasury = 500_000;
        const add = (id: string, cardId: string, serviceId: string, x0: number, z0: number, wide: number, daysLeft: number) => {
          w.services = [...w.services, { id, cardId, serviceId, x0, z0, x1: x0 + wide - 1, z1: z0 + 1, daysLeft, builtDay: 0, paid: 100, switchedOff: false, equipLevel: 0 }];
          for (let dx = 0; dx < wide; dx += 1) for (let dz = 0; dz < 2; dz += 1) w.addBuildingCell(x0 + dx, z0 + dz, `service.building.${cardId}`, id);
        };
        // The street runs along z + 2 (homesOnAStreet), so these stand on its other side.
        const road = [...w.roadCells].map((index: number) => w.cellFromIndex(index)).filter((cell: any) => cell.x >= x && cell.x <= x + 12 && Math.abs(cell.z - z) < 6);
        const side = road[0].z + 1;
        add('s900', 'fireStation', 'fire', x, side, 3, 0);
        add('s901', 'clinic', 'health', x + 4, side, 2, 0);
        add('s902', 'clinic', 'health', x + 8, side, 2, 1.7);
        add('s903', 'park', 'parks', x + 4, side + 3, 2, 0);
        w.health = w.buildings.map((home: any) => ({ buildingId: home.id, sick: 2, uncovered: 0 }));
        w.touchServices();
      }, at);
      if (size.width < 700) await page.getByTestId('tutorial-collapse').click();
      await centerOn(page, at.x + 6, at.z + 3, 120, 0);
      const life = () => page.evaluate(() => (window as any).__terra.fun().look().life) as Promise<any>;
      await expect.poll(async () => (await life()).cranes, { timeout: 20_000 }).toBe(1);
      await expect.poll(async () => (await life()).people, { timeout: 20_000 }).toBeGreaterThan(0);
      const sent = await page.evaluate(() => {
        const w = (window as any).__terra.world;
        const home = w.buildings[w.buildings.length - 1];
        w.fires = [{ buildingId: home.id, day: 1, minute: 480, burned: 0, sinceRoll: 0, arrived: null, out: false }];
        w.fireRevision += 1;
        return (window as any).__terra.fun().send('ambulance');
      });
      expect(sent).toBe(true);
      await expect.poll(async () => (await life()).trips.map((trip: any) => trip.kind), { timeout: 15_000 }).toContain('fire');
      await shot(page, `life-drive-${size.width}`);
      await expect.poll(async () => (await life()).trips.find((trip: any) => trip.kind === 'fire')?.phase, { timeout: 20_000 }).toBe('stop');
      await shot(page, `life-fire-${size.width}`);
      await page.evaluate(({ x, z }) => (window as any).__terra.fun().float('−◉ 800', false, x + 6, z + 3), at);
      await expect(page.locator('.fun-float:not([hidden])')).toHaveCount(1);
      await expect(page.locator('.fun-float:not([hidden])')).toHaveCount(0, { timeout: 10_000 });
      expect(errors).toEqual([]);
    });
  }
});

test.describe('each building its own idea', () => {
  test.setTimeout(120_000);
  for (const size of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
    test(`a full cemetery, bigger classes, a power store and a question about a park (${size.width} px)`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize(size);
      await startCity(page);
      const at = await homesOnAStreet(page);
      await page.evaluate(({ x, z }) => {
        const w = (window as any).__terra.world;
        w.treasury = 500_000;
        w.population = 1500;
        const road = [...w.roadCells].map((index: number) => w.cellFromIndex(index)).filter((cell: any) => cell.x >= x && cell.x <= x + 12 && Math.abs(cell.z - z) < 6);
        const side = road[0].z + 1;
        const add = (id: string, cardId: string, serviceId: string, x0: number, z0: number, wide: number, deep: number, more = {}) => {
          w.services = [...w.services, { id, cardId, serviceId, x0, z0, x1: x0 + wide - 1, z1: z0 + deep - 1, daysLeft: 0, builtDay: 0, paid: 100, switchedOff: false, equipLevel: 0, ...more }];
          for (let dx = 0; dx < wide; dx += 1) for (let dz = 0; dz < deep; dz += 1) w.addBuildingCell(x0 + dx, z0 + dz, `service.building.${cardId}`, id);
        };
        add('s900', 'cemetery', 'deathcare', x, side, 4, 4, { plotsUsed: 20 });
        add('s901', 'primarySchool', 'education', x + 5, side, 3, 2);
        add('s902', 'park', 'parks', x + 9, side, 2, 2);
        w.touchServices();
        w.touchUtilities();
      }, at);
      if (size.width < 700) await page.getByTestId('tutorial-collapse').click();
      await centerOn(page, at.x + 6, at.z + 3, 140, 0);
      const spaces = () => page.evaluate(() => { const yard = (window as any).__terra.world.services.find((item: any) => item.id === 's900'); return yard.spaces ?? 20; }) as Promise<number>;
      // The full cemetery is in Needs you now, and its button opens the card with the choices.
      const answer = async (id: string) => {
        await openRail(page, 'rail-feed');
        const row = page.locator(`[data-testid="needs-you-row"][data-warning="${id}"]`);
        await expect(row).toBeVisible({ timeout: 20_000 });
        await row.getByTestId('needs-you-fix').click();
      };
      await answer('cemeteryFull');
      const idea = page.getByTestId('building-idea');
      await expect(idea).toContainText('There is no free space');
      for (const id of ['extend', 'another', 'crematorium']) await expect(page.getByTestId(`idea-${id}`)).toBeVisible();
      await expect(page.getByTestId('inspector-close-park')).toBeVisible();
      await idea.scrollIntoViewIfNeeded();
      await shot(page, `idea-cemetery-${size.width}`);
      const before = await spaces();
      await page.getByTestId('idea-extend').click();
      expect(await spaces()).toBe(before + 15);
      await expect(idea).toContainText('Free spaces: 1');
      await page.getByTestId('undo').click();
      expect(await spaces()).toBe(before);
      await page.getByTestId('idea-crematorium').click();
      await expect(page.locator('[data-testid="tool-panel"][data-panel="services"]')).toBeVisible();
      await page.getByTestId('panel-close').first().click();
      // The question about the park names the place and says what each answer does.
      await page.evaluate(() => {
        const w = (window as any).__terra.world;
        w.decisions = { ...w.decisions, open: { id: 'parkEvent', who: 'resident_june', left: 3, scale: 1, place: { id: 's902', x: w.services[2].x0 + 1, z: w.services[2].z0 + 1, nameKey: 'service.building.park' } } };
        w.touchUtilities();
      });
      await answer('decision');
      const card = page.locator('[data-decision="parkEvent"]');
      await expect(card).toContainText('The neighbours are happier for 2 days (+8)');
      await expect(card).toContainText('10 % more cars on those days');
      await shot(page, `idea-question-${size.width}`);
      await page.getByTestId('decision-music').click();
      await expect(card).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }
});

test.describe('the city cat and the goat', () => {
  test.setTimeout(150_000);
  for (const size of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
    test(`find it, name it, see the album; catch the goat (${size.width} px)`, async ({ page }) => {
      const errors = collectErrors(page);
      await page.setViewportSize(size);
      await startCity(page);
      const at = await homesOnAStreet(page);
      if (size.width < 700) await page.getByTestId('tutorial-collapse').click();
      await page.waitForFunction(() => (window as any).__terra.fun() !== null);
      const animals = () => page.evaluate(() => { const list = (window as any).__terra.fun().look().animals; return { cat: list.cat, goat: list.goat, spot: list.spot, goatSpot: list.goatSpot, state: JSON.parse(JSON.stringify(list.state)) }; }) as Promise<any>;
      const click = async (what: 'cat' | 'goat') => {
        await closeWords(page);
        await expect.poll(async () => (await animals())[what], { timeout: 15_000 }).toBe(1);
        await page.waitForTimeout(1200);
        const spot = await page.evaluate(() => (window as any).__terra.fun().look().spots[0]);
        await page.mouse.click(spot.x, spot.y);
      };
      // The cat on the roof of a house: a click finds it and leaves the house alone.
      const roof = await page.evaluate(({ x, z }) => {
        const w = (window as any).__terra.world;
        const home = w.buildings.filter((item: any) => item.x0 >= x && item.z0 >= z - 3).sort((a: any, b: any) => Math.abs(a.x0 - x - 6) - Math.abs(b.x0 - x - 6))[0];
        w.animals.spot = { kind: 'roof', id: home.id, x: (home.x0 + home.x1 + 1) / 2, z: (home.z0 + home.z1 + 1) / 2 };
        w.animals.left = 280;
        return { x: home.x0, z: home.z0 };
      }, at);
      const look = async (x: number, z: number) => centerOn(page, x - (size.width < 700 ? 1.5 : 0), z - (size.width < 700 ? 1.5 : 0), size.width < 700 ? 80 : 60, 0);
      await look(roof.x, roof.z);
      await expect.poll(async () => (await animals()).cat, { timeout: 15_000 }).toBe(1);
      await page.waitForTimeout(500);
      await shot(page, `cat-roof-${size.width}`);
      await click('cat');
      await expect(page.getByTestId('cat-album')).toBeVisible();
      await expect(page.getByTestId('inspector')).toHaveCount(0);
      await expect(page.getByTestId('cat-count')).toContainText('1 of 12');
      await page.getByTestId('cat-name').fill('Toast');
      await page.getByTestId('cat-name-save').click();
      expect((await animals()).state.name).toBe('Toast');
      await shot(page, `cat-album-${size.width}`);
      await page.getByTestId('panel-close').click();
      // Paused: gone. A tool in hand: not clickable.
      await page.getByTestId('speed-pause').click();
      await expect.poll(async () => (await animals()).cat).toBe(0);
      await setSpeed(page, 1);
      // Biscuit escapes from a petting farm.
      await page.evaluate(({ x, z }) => {
        const w = (window as any).__terra.world;
        w.services = [...w.services, { id: 's950', cardId: 'pettingFarm', serviceId: 'parks', x0: x + 14, z0: z + 6, x1: x + 17, z1: z + 9, daysLeft: 0, builtDay: 0, paid: 100, switchedOff: false, equipLevel: 0 }];
        for (let i = 0; i < 4; i += 1) for (let j = 0; j < 4; j += 1) w.addBuildingCell(x + 14 + i, z + 6 + j, 'service.building.pettingFarm', 's950');
        w.touchServices();
        w.animals.spot = null;
        w.animals.left = 999;
        const cells = [...w.roadCells].map((index: number) => w.cellFromIndex(index)).filter((cell: any) => cell.x === x + 7 && Math.abs(cell.z - z) < 6);
        w.animals.goat = { kind: 'queue', x: x + 7.5, z: cells[0].z + 0.5, left: 175, clicks: 0, cat: false };
      }, at);
      const money = await page.evaluate(() => (window as any).__terra.world.treasury);
      const goat = (await animals()).state.goat;
      await look(goat.x, goat.z);
      await expect.poll(async () => (await animals()).goat, { timeout: 15_000 }).toBe(1);
      await page.waitForTimeout(500);
      await shot(page, `goat-queue-${size.width}`);
      await click('goat');
      expect((await animals()).state.goat.clicks).toBe(1);
      await click('goat');
      await shot(page, `goat-hop-${size.width}`);
      await click('goat');
      await expect(page.getByTestId('toast')).toContainText('Biscuit is caught');
      expect((await animals()).state.album).toEqual(['roof', 'goat']);
      expect(await page.evaluate(() => (window as any).__terra.world.treasury)).toBeGreaterThanOrEqual(money + 200 - 1);
      expect(errors).toEqual([]);
    });
  }
});

test.describe('surprises and running jokes', () => {
  test.setTimeout(180_000);
  for (const size of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
    test(`the statue arrives, moves and comes back; a duck is sent home; the jokes (${size.width} px)`, async ({ page }) => {
      const errors = collectErrors(page);
      const wide = size.width > 700;
      await page.setViewportSize(size);
      await startCity(page);
      const at = await homesOnAStreet(page);
      await page.getByTestId(wide ? 'tutorial-hide' : 'tutorial-collapse').click();
      await page.waitForFunction(() => (window as any).__terra.fun() !== null);
      const world = (code: string) => page.evaluate(`(() => { const w = window.__terra.world; return ${code}; })()`) as Promise<any>;
      await page.evaluate(() => { const w = (window as any).__terra.world; w.population = 2500; w.animals.on = false; });
      // Midnight brings the statue.
      await page.keyboard.press('Control+Shift+D');
      await page.getByTestId('dev-skip-day').click();
      await page.keyboard.press('Control+Shift+D');
      await expect(page.getByTestId('dev-skip-day')).toHaveCount(0);
      const statue = () => world(`w.decor.find((item) => item.cardId === 'mayorStatue') ?? null`);
      await expect.poll(statue).not.toBeNull();
      const first = await statue();
      await expect(page.getByText(/they put up a statue of you/).first()).toBeVisible({ timeout: 45_000 });
      await shot(page, `statue-news-${size.width}`);
      const open = async (x: number, z: number, zoom = 110) => {
        for (let back = 0; back < 12; back += 1) {
          await centerOn(page, x - back / 2, z - back / 2, zoom, 0);
          const point = await cellPoint(page, x, z);
          if (point.y > size.height * (wide ? 0.4 : 0.48)) return point;
        }
        throw new Error('covered');
      };
      const point = await open(first.x, first.z);
      // The words over the dark homes may stand in front of it; × puts them away.
      await page.waitForTimeout(1000);
      await closeWords(page);
      await page.mouse.click(point.x, point.y);
      await expect(page.getByTestId('info-card')).toHaveAttribute('data-kind', 'statue');
      await expect(page.getByTestId('info-card-text')).toContainText('A thank-you from the people');
      await shot(page, `statue-card-${size.width}`);
      // Move it: red on a house, green on free ground, one click, one undo.
      await page.getByTestId('info-action').click();
      const home = await world(`(() => { const b = w.buildings.reduce((a, c) => Math.abs(c.x0 - ${first.x}) < Math.abs(a.x0 - ${first.x}) ? c : a); return { x: b.x0, z: b.z0 }; })()`);
      const free = await page.evaluate((spot) => {
        const w = (window as any).__terra.world;
        for (let r = 2; r < 12; r += 1) for (let dx = -r; dx <= r; dx += 1) for (const dz of [r, -r]) {
          const [x, z] = [spot.x + dx, spot.z + dz];
          if (!w.occupantAt(x, z) && !w.isWater(x, z) && !w.roadCells.has(w.cellIndex(x, z)) && w.slopePercent(x, z) < 10) return { x, z };
        }
        return null;
      }, first);
      await open(home.x, home.z, 160);
      await hoverCell(page, home.x, home.z);
      await shot(page, `statue-red-${size.width}`);
      await expect(page.getByTestId('preview-label')).toHaveAttribute('data-allowed', 'false');
      const target = await open(free!.x, free!.z, 160);
      await hoverCell(page, free!.x, free!.z);
      await expect(page.getByTestId('preview-label')).toHaveAttribute('data-allowed', 'true');
      await page.mouse.click(target.x, target.y);
      await expect.poll(async () => { const s = await statue(); return { x: s.x, z: s.z }; }).toEqual(free);
      expect(await world('w.treasury')).toBeGreaterThan(0);
      await page.keyboard.press('ControlOrMeta+z');
      expect(await statue()).toEqual(first);
      // A giant duck beside the bench, and its way home.
      const duckAt = free!;
      await page.evaluate(({ x, z }) => { const w = (window as any).__terra.world; w.decor = [...w.decor, { id: 'd900', cardId: 'rubberDuck', x, z }]; w.touchDecor(); }, duckAt);
      const duck = await open(duckAt.x, duckAt.z);
      await page.waitForTimeout(500);
      await shot(page, `duck-${size.width}`);
      await page.mouse.click(duck.x, duck.y);
      await expect(page.getByTestId('info-card')).toHaveAttribute('data-kind', 'duck');
      await page.getByTestId('info-action').click();
      expect(await world(`w.decor.some((item) => item.cardId === 'rubberDuck')`)).toBe(false);
      await expect(page.getByTestId('toast')).toContainText('It looked back once');
      if (wide) {
        // A real roundabout for Gary, drawn and built by hand.
        const road = async (a: [number, number], b: [number, number]) => {
          const s = await cellPoint(page, at.x + a[0], at.z + a[1]);
          const e = await cellPoint(page, at.x + b[0], at.z + b[1]);
          await page.mouse.move(s.x, s.y);
          await page.mouse.down();
          await page.mouse.move((s.x + e.x) / 2, (s.y + e.y) / 2, { steps: 4 });
          await page.mouse.move(e.x, e.y, { steps: 4 });
          await page.mouse.up();
        };
        await centerOn(page, at.x + 7, at.z + 12);
        await page.keyboard.press('t');
        await page.getByTestId('road-card-street').click();
        await road([1, 12], [13, 12]);
        await road([7, 8], [7, 16]);
        await page.getByTestId('road-card-roundabout').click();
        const cross = await cellPoint(page, at.x + 7, at.z + 12);
        await page.mouse.click(cross.x, cross.y);
        await page.getByTestId('roundabout-confirm').click();
        await page.keyboard.press('Escape');
        await page.keyboard.press('Escape');
        if (await page.getByTestId('pause-menu').isVisible()) await page.keyboard.press('Escape');
        const node = await world('[...w.roads.junctions.keys()][0]');
        await page.evaluate(({ id, spot }) => {
          const w = (window as any).__terra.world;
          const day = (window as any).__terra.fun().look() && 1;
          w.surprises.gary = { node: id, since: day - 40 };
          w.surprises.told.cone = 3;
          w.surprises.told.pigeon = 3;
          w.surprises.pothole = { x: spot.x + 3, z: spot.z + 12, open: true };
        }, { id: node, spot: at });
        await centerOn(page, at.x + 7, at.z + 12, 90, 0);
        const seen = () => page.evaluate(() => (window as any).__terra.fun().look().surprises) as Promise<string[]>;
        await expect.poll(seen).toContain('gary');
        await page.waitForTimeout(600);
        await shot(page, 'gary-1440');
        await open(first.x, first.z, 50);
        await page.waitForTimeout(600);
        await shot(page, 'statue-jokes-1440');
        await page.evaluate(() => { const t = (window as any).__terra; t.world.surprises.big = 1; });
        await centerOn(page, at.x + 9, at.z + 14, 60, 0);
        await expect.poll(seen).toContain('big');
        await page.waitForTimeout(600);
        await shot(page, 'big-1440');
        // The switch in Settings sends all of it away.
        await page.evaluate(() => { (window as any).__terra.world.surprises.on = false; });
        await expect.poll(seen).toEqual([]);
      }
      expect(errors).toEqual([]);
    });
  }
});
