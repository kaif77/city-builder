import { expect, test, type Page } from '@playwright/test';
import { centerOn, collectErrors, menuItem, openStory, openTool, setSpeed, startCity, closeWords, signKinds } from './helpers';

/** The Living Map frame (hud-toolbar.md section 22), played as a player does. */

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Six lived-in homes without power beside a street, near the city's start. */
async function darkHomes(page: Page) {
  return page.evaluate(() => {
    const w = (window as any).__terra.world;
    const x = Math.floor(w.start.x);
    const z = Math.floor(w.start.z);
    for (let i = -2; i < 14; i += 1) w.addRoadCell(x + i, z);
    w.buildings = Array.from({ length: 6 }, (_, i) => ({
      id: `t${i}`, typeId: 'homes', densityId: 'low', nameKey: 'zone.type.homes', form: 'house', zoneValue: 1, x0: x + i, z0: z + 1, x1: x + i, z1: z + 1, cells: [{ x: x + i, z: z + 1 }],
      floors: 1, level: 1, state: 'built', builtDay: 1, daysLeft: 0, moveInLeft: 0, capacity: 10, residents: 10, jobs: 0, placedBy: 'growth', cardId: null, variant: 0, front: 'N', paid: 0, placedDay: 1, noSewageDays: 0,
    }));
    w.population = 60;
    w.touchBuildings();
    w.touchUtilities();
    return { x: x + 3, z };
  });
}

/** Buttons of the frame that lie over each other or off the screen. */
const clashes = (page: Page) =>
  page.evaluate(() => {
    const shown = [...document.querySelectorAll<HTMLElement>('.topbar button, .left-rail button, .wheel-button, .wheel-core')].filter((item) => item.offsetWidth > 0 && getComputedStyle(item).visibility !== 'hidden');
    const boxes = shown.map((item) => ({ name: item.dataset.testid ?? item.dataset.group ?? '', box: item.getBoundingClientRect() }));
    const bad: string[] = [];
    boxes.forEach((a, i) => {
      if (a.box.left < 0 || a.box.top < 0 || a.box.right > window.innerWidth || a.box.bottom > window.innerHeight) bad.push(`${a.name} is off the screen`);
      for (const b of boxes.slice(i + 1)) {
        // The wheel's buttons are round: their corners may meet, their faces may not.
        const round = a.box.width === b.box.width && a.box.width > 60;
        const apart = round ? Math.hypot(a.box.x - b.box.x, a.box.y - b.box.y) >= a.box.width : a.box.right <= b.box.left + 1 || b.box.right <= a.box.left + 1 || a.box.bottom <= b.box.top + 1 || b.box.bottom <= a.box.top + 1;
        if (!apart) bad.push(`${a.name} and ${b.name}`);
      }
    });
    return bad;
  });

for (const size of [{ width: 1440, height: 900 }, { width: 1280, height: 720 }, { width: 1024, height: 768 }, { width: 768, height: 1024 }, { width: 375, height: 740 }]) {
  test(`${size.width} px: nothing in the frame overlaps, and every group opens on screen`, async ({ page }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await page.setViewportSize(size);
    await startCity(page, { mode: 'classic', name: 'A Rather Long City Name' });
    if (size.width <= 900) await page.getByTestId('wheel-toggle').click();
    await expect(page.locator('.wheel-button')).toHaveCount(7);
    await page.waitForTimeout(500);
    const bad = await clashes(page);
    // The city's name and the time are links in one small card, made larger for fingers.
    expect(bad.filter((text) => !/^(city-name|date|time-menu-button|day) and (city-name|date|time-menu-button|day)$/.test(text))).toEqual([]);
    for (const id of ['housing', 'roads', 'utilities', 'services', 'parks', 'layers', 'bulldoze']) {
      await openTool(page, id);
      const panel = page.locator('.tool-dock');
      await expect(panel).toBeVisible();
      await page.waitForTimeout(250);
      const box = (await panel.boundingBox())!;
      expect(box.x, id).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, id).toBeLessThanOrEqual(size.width + 1);
      expect(box.y, id).toBeGreaterThan(40);
      expect(box.y + box.height, id).toBeLessThanOrEqual(size.height + 1);
      if (size.width > 900) {
        const wheel = (await page.locator('.wheel-button').first().boundingBox())!;
        expect(box.x + box.width, id).toBeLessThanOrEqual(wheel.x + 1);
      }
      await panel.getByTestId('panel-close').or(panel.locator('.panel-close')).first().click();
      await expect(panel).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  });
}

test('each ring opens its page, a second click closes it, and Esc closes it too', async ({ page }) => {
  const errors = collectErrors(page);
  await startCity(page, { mode: 'classic' });
  for (const tab of ['money', 'mood', 'supplies', 'people'] as const) await openStory(page, tab);
  await page.getByTestId('population').click();
  await expect(page.locator('[data-panel="story"]')).toHaveCount(0);
  await openStory(page, 'mood');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-panel="story"]')).toHaveCount(0);
  await expect(page.getByTestId('pause-menu')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the speed button steps 1, 2, 4 and wakes a paused clock', async ({ page }) => {
  await startCity(page);
  const pill = page.getByTestId('speed-pill');
  await setSpeed(page, 1);
  for (const next of ['2', '4', '1']) {
    await pill.click();
    await expect(pill).toHaveAttribute('data-speed', next);
  }
  await page.getByTestId('speed-pause').click();
  await expect(pill).toHaveAttribute('data-speed', '0');
  await pill.click();
  await expect(pill).toHaveAttribute('data-speed', '1');
});

test('a card from "All" goes straight into the hand, and an unbuildable one says why', async ({ page }) => {
  await startCity(page, { mode: 'classic' });
  await page.locator('button[data-group="build"]').click();
  await expect(page.locator('[data-panel="all-build"]')).toBeVisible();
  await page.locator('[data-testid^="all-card-"][data-locked="false"]').first().click();
  // On a short window the panel folds to its title once a card is in the hand, so the ground is free.
  await expect(page.locator('[data-panel="housing"]')).toBeAttached();
  await expect(page.locator('.place-card.armed')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.locator('button[data-group="services"]').click();
  await expect(page.locator('[data-testid^="all-card-"][data-locked="true"]').first()).toContainText(/\d/);
});

test('a problem at a building is a sign on its roof, never also a label or a message; the switch turns labels off', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await startCity(page, { mode: 'classic' });
  const at = await darkHomes(page);
  await centerOn(page, at.x, at.z, 200, 0);
  // building-signs.md rule 5 (approved after the Living Map drawing): no doubles.
  await expect.poll(() => signKinds(page), { timeout: 20_000 }).toContain('power');
  await expect(page.locator('.map-label[data-label="noPower"]')).toHaveCount(0);
  await expect(page.locator('[data-testid="city-warning"][data-warning="noPower"]')).toHaveCount(0);

  // The useful places keep their labels, and no label lies over the words of a sign.
  const labels = page.locator('.map-label.shown');
  await closeWords(page);
  await expect(labels.first()).toBeVisible({ timeout: 20_000 });
  const covered = await page.evaluate(() => {
    const boxes = (selector: string) => [...document.querySelectorAll(selector)].map((item) => item.getBoundingClientRect()).filter((box) => box.width > 0);
    return boxes('.map-label.shown').some((a) => boxes('.sign-bubble').some((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom));
  });
  expect(covered).toBe(false);

  // A tool in the hand needs a clear map; the signs stay.
  await page.keyboard.press('t');
  await page.getByTestId('road-card-street').click();
  await expect(labels).toHaveCount(0);
  expect(await signKinds(page)).toContain('power');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(labels.first()).toBeVisible();

  await menuItem(page, 'labels-switch');
  await page.keyboard.press('Escape');
  await expect(labels).toHaveCount(0);
  expect(await signKinds(page)).toContain('power');
  expect(errors).toEqual([]);
});

test('on a phone Redo, search and the city talk are in the menu', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await startCity(page);
  await page.getByTestId('more-button').click();
  for (const id of ['menu-button', 'redo-menu', 'rail-feed', 'rail-quests', 'rail-region', 'rail-builders', 'open-catalogue', 'walk-button', 'drive-button', 'labels-switch']) {
    await expect(page.getByTestId('more-menu').getByTestId(id)).toHaveCount(1);
  }
  await page.getByTestId('more-menu').getByTestId('rail-feed').click();
  await expect(page.locator('[data-panel="feed"]')).toBeVisible();
  await expect(page.getByTestId('more-menu')).toHaveCount(0);
});

for (const width of [1440, 1280, 1024]) {
  test(`${width} px: a fire alert covers neither the menu, the icons nor the guide`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await startCity(page, { mode: 'sandbox' });
    await darkHomes(page);
    await openTool(page, 'disasters');
    await page.getByTestId('disaster-card-fire').click();
    await page.getByTestId('panel-fold').click();
    const home = await page.evaluate(() => (window as any).__terra.world.buildings[0].cells[0]);
    await centerOn(page, home.x, home.z, 120, 0);
    const at = await page.evaluate(({ x, z }) => (window as any).__terra.project(x + 0.5, z + 0.5), home);
    await page.mouse.click(at.x, at.y);
    await expect(page.getByTestId('disaster-alert')).toBeVisible();
    const covered = await page.evaluate(() => {
      const alert = document.querySelector('.disaster-alert')!.getBoundingClientRect();
      return ['.topbar .city-card', '.topbar .speed-card', '.left-rail', '.tutorial-card', '.wheel-button', '.tool-dock'].filter((name) =>
        [...document.querySelectorAll(name)].some((item) => {
          const box = item.getBoundingClientRect();
          return box.width > 0 && box.left < alert.right && box.right > alert.left && box.top < alert.bottom && box.bottom > alert.top;
        }),
      );
    });
    expect(covered).toEqual([]);
  });
}
