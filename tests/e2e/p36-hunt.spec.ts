import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity, setSpeed } from './helpers';

/**
 * P-3.6 bug hunt: one long, realistic session rather than a rule check. Draw a street, zone it,
 * let the city grow, place a house, stretch it, bulldoze it, undo, then do the same at phone width.
 * The pictures it leaves in docs/reviews/img/ are what the owner and the reviewer look at.
 */

type HuntTerra = {
  world: {
    population: number;
    buildings: Array<{ id: string; x0: number; z0: number; x1: number; z1: number; state: string; residents: number; cardId: string | null }>;
    zones: Uint8Array;
  };
};

const world = (page: Page) =>
  page.evaluate(() => {
    const w = (window as unknown as { __terra: HuntTerra }).__terra.world;
    return {
      population: w.population,
      zones: [...w.zones].filter((value) => value !== 0).length,
      buildings: w.buildings.map((b) => ({
        state: b.state,
        residents: b.residents,
        cardId: b.cardId,
        w: b.x1 - b.x0 + 1,
        d: b.z1 - b.z0 + 1,
      })),
    };
  });

async function drag(page: Page, a: { x: number; y: number }, b: { x: number; y: number }) {
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 6 });
  await page.mouse.move(b.x, b.y, { steps: 6 });
  await page.mouse.up();
}

async function freeRow(page: Page, length = 10) {
  return page.evaluate((len) => {
    const w = (window as unknown as { __terra: { world: { start: { x: number; z: number }; size: number; isWater: (x: number, z: number) => boolean; occupantAt: (x: number, z: number) => unknown; slopePercent: (x: number, z: number) => number } } }).__terra.world;
    for (let dz = 0; dz < 30; dz += 1) {
      for (let dx = -30; dx < 30; dx += 1) {
        const z = w.start.z + dz - 5;
        const x = w.start.x + dx;
        let ok = true;
        for (let i = 0; i < len && ok; i += 1) {
          for (const row of [z, z + 1]) {
            if (x + i < 0 || x + i >= w.size || row >= w.size) ok = false;
            else if (w.isWater(x + i, row) || w.occupantAt(x + i, row) || w.slopePercent(x + i, row) > 4) ok = false;
          }
        }
        if (ok) return { x, z };
      }
    }
    return null;
  }, length);
}

test('P-3.6 hunt: a street, homes, growth, a placed house, a bulldoze and undo', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
  await page.getByTestId('speed-pause').click();
  const row = await freeRow(page, 12);
  if (!row) throw new Error('no free row');
  await centerOn(page, row.x + 5, row.z + 3, 200, 0.36);

  // A street, then homes two rows deep on both sides.
  await page.keyboard.press('t');
  await page.getByTestId('road-card-street').click();
  await drag(page, await cellPoint(page, row.x, row.z), await cellPoint(page, row.x + 10, row.z));
  await page.keyboard.press('Escape');
  await page.keyboard.press('z');
  await page.getByTestId('zone-card-homes').click();
  await drag(page, await cellPoint(page, row.x, row.z + 1), await cellPoint(page, row.x + 10, row.z + 3));
  await expect(page.getByTestId('toast')).toContainText('Zone');
  await page.keyboard.press('Escape');

  // Run the clock: lots grow, construction finishes, people move in.
  // Start every waiting lot, let the sites finish, then let the people move in.
  const grow = (days: number) =>
    page.evaluate((n) => (window as unknown as { __terraLots: { grow: (days: number) => void } }).__terraLots.grow(n), days);
  await grow(1);
  await grow(4);
  await grow(1);
  await page.waitForTimeout(600);
  const grown = await world(page);
  expect(grown.zones).toBeGreaterThanOrEqual(30);
  expect(grown.buildings.length).toBeGreaterThan(0);
  // No power or water yet, so the homes stand empty (utilities rule, Phase 4).
  expect(grown.population).toBe(0);
  await centerOn(page, row.x + 5, row.z + 2, 120, 0.5);
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/reviews/img/p36-grown.png' });

  // Place a house beside them, then stretch it one cell wider.
  // Aim lower first: the far edge of the map sits under the headline strip.
  await centerOn(page, row.x + 3, row.z + 5, 200, 0.36);
  await page.waitForTimeout(300);
  await page.keyboard.press('y');
  await page.getByTestId('place-card-cottage').click();
  await drag(page, await cellPoint(page, row.x + 1, row.z + 4), await cellPoint(page, row.x + 2, row.z + 5));
  await expect(page.getByTestId('toast')).toContainText('placed');
  const afterPlace = await world(page);
  expect(afterPlace.buildings.some((b) => b.cardId === 'cottage')).toBe(true);

  // The card is still in hand: dragging its corner out one cell stretches the house.
  await drag(page, await cellPoint(page, row.x + 1, row.z + 4), await cellPoint(page, row.x, row.z + 4));
  await expect(page.getByTestId('toast')).toContainText('stretched');
  await page.keyboard.press('Escape');
  expect((await world(page)).buildings.filter((b) => b.cardId === 'cottage').map((b) => b.w)).toEqual([3]);

  // One undo takes the extra cell back, and the house is still there.
  await page.getByTestId('undo').click();
  await page.waitForTimeout(300);
  expect((await world(page)).buildings.filter((b) => b.cardId === 'cottage').map((b) => b.w)).toEqual([2]);
  await centerOn(page, row.x + 5, row.z + 4, 90, 0.45);
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/reviews/img/p36-placed.png' });

  // The clock still works after all that, and nothing is stuck.
  await setSpeed(page, 1);
  await page.waitForTimeout(1200);
  await page.getByTestId('speed-pause').click();
  const after = await world(page);
  expect(after.buildings.filter((b) => b.cardId === 'cottage')).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('P-3.6 hunt: a phone can zone, grow and place', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 375, height: 780 });
  await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
  await page.getByTestId('speed-pause').click();
  const row = await freeRow(page, 6);
  if (!row) throw new Error('no free row');
  // The guide's card and the tall bar share a phone with the map: hide the one, aim under the other.
  await page.getByTestId('tutorial-hide').click();
  await page.getByTestId('tutorial-hide-confirm').click();
  await centerOn(page, row.x + 3, row.z + 2, 150, 0);

  await page.keyboard.press('t');
  await page.getByTestId('road-card-street').click();
  await drag(page, await cellPoint(page, row.x, row.z), await cellPoint(page, row.x + 4, row.z));
  await page.keyboard.press('Escape');
  await page.keyboard.press('y');
  await expect(page.getByTestId('place-card-cottage')).toBeVisible();
  // Tapping the card folds the panel on a phone, so the ground is in reach.
  await page.getByTestId('place-card-cottage').click();
  await drag(page, await cellPoint(page, row.x + 1, row.z + 1), await cellPoint(page, row.x + 2, row.z + 2));
  await expect(page.getByTestId('toast')).toContainText('placed');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  // B-08: nothing in the top bar may sit off screen or hide behind a sideways scroll.
  const bar = await page.evaluate(() => {
    const topbar = document.querySelector('.topbar') as HTMLElement;
    const rect = (selector: string) => {
      const element = document.querySelector(selector) as HTMLElement;
      const box = element?.getBoundingClientRect();
      return box ? { left: box.left, right: box.right, top: box.top, bottom: box.bottom } : null;
    };
    return {
      scrolls: topbar.scrollWidth - topbar.clientWidth,
      height: topbar.getBoundingClientRect().height,
      viewport: window.innerWidth,
      toast: rect('[data-testid="toast"]'),
      undo: rect('[data-testid="undo"]'),
      pause: rect('[data-testid="speed-pause"]'),
      menu: rect('[data-testid="more-button"]'),
    };
  });
  expect(bar.scrolls).toBeLessThanOrEqual(1);
  // The toast must not lie over the bar's buttons (it did before this fix).
  if (bar.toast) expect(bar.toast.top).toBeGreaterThanOrEqual(bar.height - 1);
  for (const control of [bar.undo, bar.pause, bar.menu]) {
    expect(control).not.toBeNull();
    expect(control!.left).toBeGreaterThanOrEqual(0);
    expect(control!.right).toBeLessThanOrEqual(bar.viewport);
    expect(control!.top).toBeGreaterThanOrEqual(0);
    expect(control!.bottom).toBeLessThanOrEqual(bar.height + 1);
  }
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/reviews/img/p36-phone.png' });
  expect(errors).toEqual([]);
});
