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

test('F-2.5 turning-circle bulb after the hillside fix', async ({ page }) => {
  test.setTimeout(180_000);
  await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
  const row = await page.evaluate(() => {
    const w = (window as unknown as {
      __terra: {
        world: {
          start: { x: number; z: number };
          size: number;
          isWater: (x: number, z: number) => boolean;
          occupantAt: (x: number, z: number) => unknown;
          slopePercent: (x: number, z: number) => number;
        };
      };
    }).__terra.world;
    for (let dz = 0; dz < 30; dz += 1) {
      for (let dx = -30; dx < 30; dx += 1) {
        const z = w.start.z + dz - 5;
        const x = w.start.x + dx;
        let ok = true;
        for (let i = 0; i < 8 && ok; i += 1) {
          for (const rowZ of [z, z + 1]) {
            if (x + i < 0 || x + i >= w.size || rowZ >= w.size) ok = false;
            else if (w.isWater(x + i, rowZ) || w.occupantAt(x + i, rowZ) || w.slopePercent(x + i, rowZ) > 4) ok = false;
          }
        }
        if (ok) return { x, z };
      }
    }
    return null;
  });
  if (!row) throw new Error('no free row');
  // Tilt the ground into a steady 6 % hillside across the whole dead end, so a bulb that used to sit
  // flat at the highest ground shows whether it now lies on the hill.
  await page.evaluate(({ x, z }) => {
    const w = (window as unknown as {
      __terra: {
        world: {
          cornerHeight: (x: number, z: number) => number;
          setCornerHeight: (x: number, z: number, value: number) => void;
          touch: () => void;
        };
      };
    }).__terra.world;
    for (let cx = x - 4; cx <= x + 16; cx += 1) {
      for (let cz = z - 4; cz <= z + 6; cz += 1) {
        w.setCornerHeight(cx, cz, w.cornerHeight(cx, cz) + (cx - x) * 0.5);
      }
    }
    w.touch();
  }, row);
  await centerOn(page, row.x + 4, row.z + 2, 120);
  await page.keyboard.press('t');
  await page.getByTestId('road-card-street').click();
  const a = await cellPoint(page, row.x, row.z);
  const b = await cellPoint(page, row.x + 6, row.z);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 10 });
  await page.mouse.up();
  await page.mouse.move(1250, 60);
  await centerOn(page, row.x + 6, row.z + 1.5, 70);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/f25-bulb-hillside.png` });
  await centerOn(page, row.x + 3, row.z + 2, 160);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/f25-bulb-hillside-wide.png` });
});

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

test('P-4.2/P-4.5 utilities panel and the power layer', async ({ page }) => {
  test.setTimeout(180_000);
  await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
  await page.getByTestId('speed-pause').click();

  await page.keyboard.press('l');
  await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'utilities');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/ui-utilities-1440.png` });

  // A plant on the map, so the counter and the art are in the shot.
  const spot = await page.evaluate(() => {
    const w = (window as unknown as { __terra: Terra['__terra'] }).__terra.world as unknown as {
      start: { x: number; z: number };
      size: number;
      isWater: (x: number, z: number) => boolean;
      occupantAt: (x: number, z: number) => unknown;
    };
    for (let dz = -10; dz <= 10; dz += 1) {
      for (let dx = -10; dx <= 10; dx += 1) {
        const x = w.start.x + dx;
        const z = w.start.z + dz;
        if (w.isWater(x, z) || w.occupantAt(x, z) || w.isWater(x + 1, z + 1)) continue;
        return { x, z };
      }
    }
    return { x: w.start.x, z: w.start.z };
  });
  await centerOn(page, spot.x + 1, spot.z + 1, 260);
  await page.getByTestId('utility-card-windTurbine').click();
  const point = await cellPoint(page, spot.x, spot.z);
  await page.mouse.click(point.x, point.y);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/ui-utilities-placed-1440.png` });

  await page.keyboard.press('i');
  await page.getByTestId('layer-power').click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/ui-layer-power-1440.png` });

  await page.setViewportSize({ width: 375, height: 780 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/ui-layer-power-375.png` });
  await page.keyboard.press('l');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/ui-utilities-375.png` });
});

test('the new Buildings panel (wide bar with thumbnails)', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await startCity(page, { mode: 'classic', path: '/?quality=high' });
  await page.getByTestId('speed-pause').click();
  await page.keyboard.press('y');
  await page.waitForFunction(() => {
    const images = Array.from(document.querySelectorAll('.place-card img')) as HTMLImageElement[];
    return images.length > 0 && images.every((image) => image.complete && image.naturalWidth > 0);
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/ui-buildings-panel-1440.png` });
  await page.getByTestId('place-help-toggle').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/ui-buildings-help-1440.png` });

  await page.setViewportSize({ width: 375, height: 780 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/ui-buildings-panel-375.png` });
});

test('the new Utilities panel (wide bar with thumbnails)', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await startCity(page, { mode: 'classic', path: '/?quality=high' });
  await page.getByTestId('speed-pause').click();
  await page.keyboard.press('l');
  await page.waitForFunction(() => {
    const images = Array.from(document.querySelectorAll('.utility-panel .place-card img')) as HTMLImageElement[];
    return images.length > 0 && images.every((image) => image.complete && image.naturalWidth > 0);
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/ui-utilities-panel-1440.png` });

  await page.setViewportSize({ width: 375, height: 780 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/ui-utilities-panel-375.png` });
});

test('the Services panel (wide bar with thumbnails)', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await startCity(page, { mode: 'classic', path: '/?quality=high' });
  await page.getByTestId('speed-pause').click();
  await page.keyboard.press('c');
  await page.waitForFunction(() => {
    const images = Array.from(document.querySelectorAll('.services-panel .place-card img')) as HTMLImageElement[];
    return images.length > 0 && images.every((image) => image.complete && image.naturalWidth > 0);
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/ui-services-panel-1440.png` });

  await page.setViewportSize({ width: 375, height: 780 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/ui-services-panel-375.png` });
});

test('the Road, Terrain and Zone panel headers', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await startCity(page, { mode: 'classic', path: '/?quality=high' });
  await page.getByTestId('speed-pause').click();
  for (const panel of ['roads', 'terrain', 'zones']) {
    await page.locator(`[data-category="${panel}"]`).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/ui-${panel}-panel-1440.png` });
  }
});

test('P-5.2 the Budget panel taxes tab', async ({ page }) => {
  test.setTimeout(180_000);
  await startCity(page, { mode: 'classic', path: '/?quality=high' });
  await page.getByTestId('speed-pause').click();
  await page.getByTestId('money').click();
  await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'budget');
  await page.getByTestId('tax-slider-homes').fill('20');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/ui-budget-1440.png` });
  await page.setViewportSize({ width: 375, height: 780 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/ui-budget-375.png` });
});
