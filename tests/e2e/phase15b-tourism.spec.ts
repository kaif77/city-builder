import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity, openPeople } from './helpers';

/**
 * Phase 15B — tourism (`tourism.md` §3, §5, §6, §9, §12).
 *
 * The Tourism tab is the Townsfolk panel's second tab: the attractiveness breakdown, the access,
 * the beds, the day's income and the history. A hotel is a Shops card whose capacity is its beds,
 * the module switch lives in Settings, and the panel must fit a phone. Everything here is the real
 * game: a city is started, a monument and a theatre are built, a guesthouse is placed, days are
 * skipped, and the panel is read.
 */

async function clickCell(page: Page, x: number, z: number) {
  const point = await cellPoint(page, x, z);
  await page.mouse.click(point.x, point.y);
}

/**
 * The flattest dry footprint near the city's start that nothing stands on. A landmark may not go on
 * a slope over 20 % and a placed building not over 35 %, so a test that clicks the first cell it
 * sees on a real map gets "Too steep" instead of a build.
 */
async function flatSpot(page: Page, w: number, d: number) {
  return page.evaluate(
    ({ w, d }) => {
      const hook = (window as unknown as {
        __terra: {
          world: {
            start: { x: number; z: number };
            isWater: (x: number, z: number) => boolean;
            slopePercent: (x: number, z: number) => number;
            landmarks: Array<{ x0: number; z0: number; x1: number; z1: number }>;
            buildings: Array<{ x0: number; z0: number; x1: number; z1: number }>;
          };
        };
      }).__terra;
      const world = hook.world;
      const sx = Math.round(world.start.x);
      const sz = Math.round(world.start.z);
      const taken = [...world.landmarks, ...world.buildings];
      let best = { x: sx, z: sz, slope: Number.MAX_VALUE };
      for (let z = sz - 20; z <= sz + 20; z += 1) {
        for (let x = sx - 20; x <= sx + 20; x += 1) {
          let slope = 0;
          let ok = true;
          for (let dz = 0; dz < d && ok; dz += 1) {
            for (let dx = 0; dx < w && ok; dx += 1) {
              const cx = x + dx;
              const cz = z + dz;
              if (world.isWater(cx, cz)) ok = false;
              else if (taken.some((rect) => cx >= rect.x0 && cx <= rect.x1 && cz >= rect.z0 && cz <= rect.z1)) ok = false;
              else slope = Math.max(slope, world.slopePercent(cx, cz));
            }
          }
          if (ok && slope < best.slope) best = { x, z, slope };
        }
      }
      return best;
    },
    { w, d },
  );
}

async function landmarkCount(page: Page): Promise<number> {
  return page.evaluate(
    () => (window as unknown as { __terra: { world: { landmarks: unknown[] } } }).__terra.world.landmarks.length,
  );
}

/** Open the Townsfolk panel and its Tourism tab. */
async function openTourism(page: Page) {
  await openPeople(page);
  await expect(page.getByTestId('tool-panel')).toBeVisible();
  await page.getByTestId('townsfolk-tab-tourism').click();
  await expect(page.getByTestId('tourism-tab')).toBeVisible();
}

test.describe('Phase 15B — tourism', () => {
  test('attractions, a hotel and a day of visitors, and Settings turns the module off', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', keepStartingRoad: true });

    // A monument and a theatre: 16 points of attractions between them.
    const monumentAt = await flatSpot(page, 1, 1);
    await centerOn(page, monumentAt.x, monumentAt.z, 90, 0.4);
    await page.waitForTimeout(300);
    await page.keyboard.press('n');
    await page.getByTestId('landmark-card-monument').click();
    await clickCell(page, monumentAt.x, monumentAt.z);
    await expect.poll(() => landmarkCount(page)).toBe(1);

    const theaterAt = await flatSpot(page, 2, 3);
    await centerOn(page, theaterAt.x, theaterAt.z, 90, 0.4);
    await page.waitForTimeout(300);
    await page.getByTestId('landmark-card-theater').click();
    await clickCell(page, theaterAt.x, theaterAt.z);
    await expect.poll(() => landmarkCount(page)).toBe(2);
    await page.keyboard.press('Escape');

    // The guesthouse from the Shops tab: 20 beds for 3,000.
    const hotelAt = await flatSpot(page, 2, 2);
    await centerOn(page, hotelAt.x, hotelAt.z, 90, 0.4);
    await page.waitForTimeout(300);
    await page.keyboard.press('u');
    const guesthouse = page.getByTestId('place-card-guesthouse');
    await expect(guesthouse).toBeVisible();
    await expect(guesthouse).toHaveAttribute('data-price', '3000');
    await guesthouse.click();
    await clickCell(page, hotelAt.x, hotelAt.z);
    await expect(page.getByTestId('toast')).toContainText('placed');
    await page.keyboard.press('Escape');

    // Let the hotel finish: a handful of skipped days is enough for a small site.
    await page.keyboard.press('Control+Shift+D');
    for (let day = 0; day < 6; day += 1) await page.getByTestId('dev-skip-day').click();
    await page.getByTestId('dev-close').click();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);

    // The block lives on the world and the day tick has written a day into it.
    const tourism = await page.evaluate(
      () =>
        (window as unknown as { __terra: { world: { tourism?: { enabled?: boolean; visitorsHistory?: unknown[] } } } })
          .__terra.world.tourism ?? null,
    );
    expect(tourism).not.toBeNull();

    await openTourism(page);
    // The breakdown is the engine's: 16 from the two landmarks, the rubbish's own penalty, and the
    // road link the city starts with.
    await expect(page.getByTestId('tourism-row-landmarks')).toContainText('+16');
    await expect(page.getByTestId('tourism-row-cleanliness')).toContainText('-');
    await expect(page.getByTestId('tourism-beds')).toContainText('20');
    await expect(page.getByTestId('tourism-visitors')).not.toContainText('0');
    await expect(page.getByTestId('tourism-access-road')).toContainText('1');
    // A Sandbox city has no treasury, so the panel says so instead of quoting a cap of zero.
    await expect(page.getByTestId('tourism-sandbox')).toBeVisible();

    // Settings → Game: the module switch stops the visitors and the panel says so. The first Esc
    // closes the panel, one closes the words over the dark house if they are open, the last opens the pause menu.
    await expect(async () => {
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('pause-menu')).toBeVisible({ timeout: 700 });
    }).toPass({ timeout: 10_000 });
    await page.getByTestId('pause-menu').getByRole('button', { name: 'Settings' }).click();
    const toggle = page.getByTestId('settings-tourism');
    await expect(toggle).toBeChecked();
    await toggle.uncheck();
    await page.getByTestId('settings-close').click();
    await page.getByTestId('pause-menu').getByRole('button', { name: 'Continue' }).click();

    await openPeople(page);
    await page.getByTestId('townsfolk-tab-tourism').click();
    await expect(page.getByTestId('tourism-off')).toBeVisible();
    await expect(page.getByTestId('tourism-visitors')).toContainText('0');

    // The switch belongs to the city, not to the session, so it is stored on the world.
    expect(
      await page.evaluate(
        () =>
          (window as unknown as { __terra: { world: { tourism?: { enabled?: boolean } } } }).__terra.world.tourism
            ?.enabled,
      ),
    ).toBe(false);
    expect(errors).toEqual([]);
  });

  test('the Tourism tab fits a phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 720 });
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', keepStartingRoad: true });
    await openTourism(page);
    await expect(page.getByTestId('tourism-attractiveness')).toBeVisible();
    const overflow = await page.evaluate(() => {
      const panel = document.querySelector('.townsfolk-panel') as HTMLElement | null;
      return panel ? panel.scrollWidth - panel.clientWidth : 0;
    });
    expect(overflow).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });
});
