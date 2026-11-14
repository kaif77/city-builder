import { expect, test } from '@playwright/test';
import { cellPoint, centerOn, openTerrain, startCity } from './helpers';

/**
 * Screenshots of OUR game for docs/reviews/ (reference comparison). Skipped in
 * normal runs; run with REVIEW_SHOTS=1.
 */
test.skip(!process.env.REVIEW_SHOTS, 'only when making review screenshots');
test.use({ viewport: { width: 1280, height: 800 } });

const OUT = 'docs/reviews/img';

type Terra = {
  __terra: {
    world: { start: { x: number; z: number }; scenery: Array<{ x: number; z: number; w: number; d: number }> };
    rig: { tilt: number; yaw: number };
    center: (x: number, z: number, zoom?: number) => void;
  };
};

test('phase 1 review screenshots', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/?quality=high');
  await page.getByTestId('new-city').click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/p1-wizard-map.png` });
  await page.getByTestId('wizard-next').click();
  await page.screenshot({ path: `${OUT}/p1-wizard-city.png` });
  await page.getByTestId('wizard-next').click();
  await page.screenshot({ path: `${OUT}/p1-wizard-start.png` });
  await page.getByTestId('wizard-build').click();
  await expect(page.getByTestId('loading-screen')).toBeVisible();
  await page.screenshot({ path: `${OUT}/p1-loading.png` });

  for (const map of ['green-valley', 'tea-slopes', 'coral-bay', 'twin-lakes']) {
    await startCity(page, { map, size: 128, path: '/?quality=high' });
    await page.waitForTimeout(800);
    await page.evaluate(() => {
      const terra = (window as unknown as Terra).__terra;
      terra.rig.tilt = 40;
      terra.center(64, 64, 900);
    });
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${OUT}/p1-map-${map}.png` });
  }

  await startCity(page, { path: '/?quality=high' });
  const start = await page.evaluate(() => (window as unknown as Terra).__terra.world.start);
  await page.screenshot({ path: `${OUT}/p1-hud-start.png` });
  await openTerrain(page);
  await page.getByTestId('terrain-tool-raise').click();
  await page.getByTestId('brush-L').click();
  const cell = { x: start.x + 6, z: start.z + 4 };
  await centerOn(page, cell.x, cell.z, 200);
  let point = await cellPoint(page, cell.x, cell.z);
  await page.mouse.move(point.x, point.y);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/p1-terrain-green.png` });
  await page.mouse.down();
  await page.waitForTimeout(2500);
  await page.mouse.up();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/p1-terrain-raised.png` });

  const shed = await page.evaluate(() => (window as unknown as Terra).__terra.world.scenery[0]);
  await page.getByTestId('brush-S').click();
  await page.getByTestId('terrain-tool-lower').click();
  await centerOn(page, shed.x, shed.z, 160);
  point = await cellPoint(page, shed.x, shed.z);
  await page.mouse.move(point.x, point.y);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/p1-terrain-red.png` });

  await page.keyboard.press('Shift+Backslash');
  await centerOn(page, cell.x, cell.z, 380);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/p1-elevation.png` });
});
