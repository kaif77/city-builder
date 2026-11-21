import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity } from './helpers';

/**
 * Phase 15B — the decorative tour buses (`tourism.md` §6).
 *
 * Visitors stay counts; these are pictures on the vehicle stream. A bus circles the road cells
 * beside the city's landmarks, so the browser cases build a landmark next to the starting road and
 * read the scene's own vehicle totals: a city with no bus line has no buses until a landmark stands
 * beside a road.
 */

/** A free, dry, gently sloped cell that has a road on one side, nearest the city's start. */
async function roadsideSpot(page: Page, w = 1, d = 1) {
  return page.evaluate(
    ({ w, d }) => {
      const world = (window as unknown as {
        __terra: {
          world: {
            start: { x: number; z: number };
            roadCells: Set<number>;
            cellIndex: (x: number, z: number) => number;
            inBounds: (x: number, z: number) => boolean;
            isWater: (x: number, z: number) => boolean;
            slopePercent: (x: number, z: number) => number;
            landmarks: Array<{ x0: number; z0: number; x1: number; z1: number }>;
            buildings: Array<{ x0: number; z0: number; x1: number; z1: number }>;
          };
        };
      }).__terra.world;
      const sx = Math.round(world.start.x);
      const sz = Math.round(world.start.z);
      const taken = [...world.landmarks, ...world.buildings];
      const steps: Array<[number, number]> = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      for (let radius = 0; radius <= 24; radius += 1) {
        for (let z = sz - radius; z <= sz + radius; z += 1) {
          for (let x = sx - radius; x <= sx + radius; x += 1) {
            if (Math.max(Math.abs(x - sx), Math.abs(z - sz)) !== radius) continue;
            if (!world.roadCells.has(world.cellIndex(x, z))) continue;
            for (const [dx, dz] of steps) {
              const x0 = x + dx;
              const z0 = z + dz;
              let slope = 0;
              let ok = true;
              for (let dz2 = 0; dz2 < d && ok; dz2 += 1) {
                for (let dx2 = 0; dx2 < w && ok; dx2 += 1) {
                  const cx = x0 + dx2;
                  const cz = z0 + dz2;
                  if (!world.inBounds(cx, cz) || world.isWater(cx, cz)) ok = false;
                  else if (taken.some((rect) => cx >= rect.x0 && cx <= rect.x1 && cz >= rect.z0 && cz <= rect.z1)) {
                    ok = false;
                  } else {
                    slope = Math.max(slope, world.slopePercent(cx, cz));
                  }
                }
              }
              if (ok && slope <= 20) return { x: x0, z: z0 };
            }
          }
        }
      }
      return null;
    },
    { w, d },
  );
}

async function landmarkCount(page: Page): Promise<number> {
  return page.evaluate(
    () => (window as unknown as { __terra: { world: { landmarks: unknown[] } } }).__terra.world.landmarks.length,
  );
}

async function busCount(page: Page): Promise<number> {
  return page.evaluate(
    () => (window as unknown as { __terra: { vehicles: () => { buses: number } } }).__terra.vehicles().buses,
  );
}

async function clickCell(page: Page, x: number, z: number) {
  const point = await cellPoint(page, x, z);
  await page.mouse.click(point.x, point.y);
}

test.describe('Phase 15B — decorative tour buses', () => {
  test('a landmark beside the road brings a bus, in front of the player', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', keepStartingRoad: true });

    // A fresh city has no bus line, so the scene's bus total is the tour buses only.
    expect(await busCount(page)).toBe(0);

    const spot = await roadsideSpot(page);
    expect(spot).not.toBeNull();
    await centerOn(page, spot!.x, spot!.z, 140, 0.35);
    await page.waitForTimeout(250);
    await page.keyboard.press('n');
    await page.getByTestId('landmark-card-monument').click();
    await clickCell(page, spot!.x, spot!.z);
    await expect.poll(() => landmarkCount(page)).toBe(1);
    await page.getByTestId('tool-panel').getByRole('button', { name: 'Close' }).click();

    // The bus appears on the next frame and stays: it is not a car that parks at the end of a route.
    await expect.poll(() => busCount(page), { timeout: 5000 }).toBe(1);
    // Close enough that the bus is a bus, on the street beside the monument (it starts its circle
    // at the landmark's own roadside cell).
    await centerOn(page, spot!.x, spot!.z, 200, 0.3);
    await page.waitForTimeout(900);
    await page.screenshot({ path: 'docs/reviews/img/tour-bus-1440.png' });
    await page.waitForTimeout(1500);
    expect(await busCount(page)).toBe(1);
    expect(errors).toEqual([]);
  });

  test('the buses also circle at phone width', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 720 });
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', keepStartingRoad: true });
    expect(await busCount(page)).toBe(0);

    const spot = await roadsideSpot(page);
    expect(spot).not.toBeNull();
    // Place the landmark record on the world directly: this case checks the vehicles at phone
    // width, not the landmark panel (the 1440 case builds it with the real tool).
    await page.evaluate(
      ({ x, z }) => {
        const world = (window as unknown as {
          __terra: {
            world: {
              landmarks: Array<Record<string, unknown>>;
              touchLandmarks: () => void;
            };
          };
        }).__terra.world;
        world.landmarks.push({ id: 'l1', cardId: 'monument', x0: x, z0: z, x1: x, z1: z, builtDay: 1, paid: 0 });
        world.touchLandmarks();
      },
      { x: spot!.x, z: spot!.z },
    );

    await expect.poll(() => busCount(page), { timeout: 5000 }).toBe(1);
    await centerOn(page, spot!.x, spot!.z, 140, 0.35);
    await page.waitForTimeout(600);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    await page.screenshot({ path: 'docs/reviews/img/tour-bus-375.png' });
    expect(errors).toEqual([]);
  });
});
