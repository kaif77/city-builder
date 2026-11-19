import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity } from './helpers';

/**
 * Card models (batch 1): library, university, hospital and police HQ draw their own approved
 * models once built. Placed beside a street in Sandbox; days skipped so construction ends.
 */
const CARDS = [
  { id: 'library', tab: 'education', w: 2, d: 2 },
  { id: 'university', tab: 'education', w: 4, d: 4 },
  { id: 'hospital', tab: 'health', w: 4, d: 3 },
  { id: 'policeHQ', tab: 'police', w: 3, d: 3 },
  { id: 'fireHQ', tab: 'fire', w: 3, d: 3 },
  { id: 'crematorium', tab: 'deathcare', w: 2, d: 2 },
  { id: 'cemetery', tab: 'deathcare', w: 4, d: 4 },
  { id: 'carousel', tab: 'parks', w: 2, d: 2 },
];

async function spot(page: Page, w: number, d: number) {
  return page.evaluate(([bw, bd]) => {
    const world = (window as unknown as {
      __terra: {
        world: {
          size: number;
          roadCells: Set<number>;
          isWater: (x: number, z: number) => boolean;
          slopePercent: (x: number, z: number) => number;
          occupantAt: (x: number, z: number) => unknown;
        };
      };
    }).__terra.world;
    const free = (x: number, z: number) =>
      x >= 1 && z >= 1 && x < world.size - 1 && z < world.size - 1 && !world.isWater(x, z) && !world.occupantAt(x, z) && world.slopePercent(x, z) <= 6;
    for (const value of world.roadCells) {
      const rx = value % world.size;
      const rz = Math.floor(value / world.size);
      for (const [dx, dz] of [[0, 1], [-bw + 1, 1], [0, -bd], [-bw + 1, -bd]] as const) {
        const x = rx + dx;
        const z = rz + dz;
        let ok = true;
        for (let zz = z - 1; zz <= z + bd && ok; zz += 1) {
          for (let xx = x - 1; xx <= x + bw && ok; xx += 1) {
            const inside = xx >= x && xx < x + bw && zz >= z && zz < z + bd;
            if (inside && !free(xx, zz)) ok = false;
            if (!inside && world.occupantAt(xx, zz)) ok = false;
          }
        }
        if (ok) return { x, z };
      }
    }
    return null;
  }, [w, d]);
}

test('the batch-1 cards place, finish building and draw without console errors', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await startCity(page, { mode: 'sandbox', map: 'green-valley', keepStartingRoad: true });
  await page.getByTestId('speed-pause').click();
  for (const card of CARDS) {
    if (!(await page.getByTestId('tool-panel').isVisible()) || (await page.getByTestId('tool-panel').getAttribute('data-panel')) !== 'services') {
      await page.keyboard.press('c');
    }
    await page.getByTestId(`service-tab-${card.tab}`).click();
    await expect(page.getByTestId(`service-card-${card.id}`).locator('img')).toBeVisible();
    await page.getByTestId(`service-card-${card.id}`).click();
    const at = await spot(page, card.w, card.d);
    expect(at, card.id).not.toBeNull();
    await centerOn(page, at!.x + card.w / 2, at!.z + card.d / 2, 240);
    const point = await cellPoint(page, at!.x, at!.z);
    await page.mouse.click(point.x, point.y);
    await page.waitForTimeout(150);
    const count = await page.evaluate(
      (id) => (window as unknown as { __terra: { world: { services: Array<{ cardId: string }> } } }).__terra.world.services.filter((r) => r.cardId === id).length,
      card.id,
    );
    expect(count, card.id).toBe(1);
  }
  await page.evaluate(() => (window as unknown as { __terraLots: { grow: (d: number) => void } }).__terraLots.grow(40));
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: /close/i }).first().click().catch(() => undefined);
  await page.keyboard.press('Escape');
  for (const card of CARDS) {
    const rec = await page.evaluate(
      (id) => (window as unknown as { __terra: { world: { services: Array<{ cardId: string; x0: number; z0: number; x1: number; z1: number }> } } }).__terra.world.services.find((r) => r.cardId === id),
      card.id,
    );
    await centerOn(page, (rec!.x0 + rec!.x1) / 2 + 0.5, (rec!.z0 + rec!.z1) / 2 + 0.5, 150, 0);
    await page.screenshot({ path: `test-results/card-${card.id}.png` });
  }
  expect(errors).toEqual([]);
});
