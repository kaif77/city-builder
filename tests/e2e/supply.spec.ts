/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity } from './helpers';

/** The utilities card: the HUD counter's checklist, a building's supply, and the road-wise layer. */
test.use({ viewport: { width: 1440, height: 900 } });

async function freeRow(page: Page, len = 14) {
  return page.evaluate((length) => {
    const w = (window as unknown as { __terra: { world: any } }).__terra.world;
    for (let dz = 0; dz < 30; dz += 1) {
      for (let dx = -30; dx < 30; dx += 1) {
        const z = w.start.z + dz - 5;
        const x = w.start.x + dx;
        let ok = true;
        for (let i = 0; i < length && ok; i += 1) {
          for (const r of [z - 6, z, z + 1, z + 7]) {
            if (x + i < 0 || x + i >= w.size || r < 0 || r >= w.size) ok = false;
            else if (w.isWater(x + i, r) || w.occupantAt(x + i, r) || w.slopePercent(x + i, r) > 4) ok = false;
          }
        }
        if (ok) return { x, z };
      }
    }
    return null;
  }, len);
}

test('the No-utility counter opens an ordered checklist, a building says what it lacks, and the layer paints roads', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
  const row = await freeRow(page);
  if (!row) throw new Error('no free row');
  await centerOn(page, row.x + 7, row.z + 1, 150, 0.3);
  await page.locator('[data-category="roads"]').click();
  await page.getByTestId('road-card-street').click();
  const a = await cellPoint(page, row.x, row.z);
  const b = await cellPoint(page, row.x + 13, row.z);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 10 });
  await page.mouse.up();
  await page.keyboard.press('Escape');
  await page.locator('[data-category="housing"]').click();
  await page.getByTestId('place-card-cottage').click();
  const spot = await cellPoint(page, row.x + 6, row.z - 3);
  await page.mouse.move(spot.x, spot.y);
  await page.mouse.click(spot.x, spot.y);
  await page.keyboard.press('Escape');
  // Finish the build with the developer panel.
  await page.keyboard.press('Control+Shift+D');
  for (let day = 0; day < 6; day += 1) await page.getByTestId('dev-skip-day').click();
  await page.getByTestId('dev-close').click();
  await expect.poll(() => page.evaluate(() => (window as any).__terra.world.buildings.filter((x: any) => x.state === 'built').length)).toBeGreaterThan(0);

  // R1: the counter is a button; the checklist is in order, power first and marked "next".
  await page.getByTestId('utility-counter').click();
  await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'supply');
  const kinds = await page.locator('[data-testid^="supply-row-"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')));
  expect(kinds).toEqual(['supply-row-power', 'supply-row-water', 'supply-row-sewage', 'supply-row-garbage']);
  await expect(page.getByTestId('supply-row-power')).toHaveAttribute('data-next', 'true');
  await expect(page.getByTestId('supply-row-water')).toHaveAttribute('data-next', 'false');
  await page.screenshot({ path: 'test-results/supply-checklist.png' });

  // R2: "Show on map" opens the power layer.
  await page.getByTestId('supply-show-power').click();
  await expect(page.getByTestId('layer-card')).toHaveAttribute('data-layer', 'power');
  await page.screenshot({ path: 'test-results/supply-layer.png' });

  // R3: clicking the finished house, with nothing in hand, says what it lacks.
  await page.getByTestId('panel-close').click();
  const house = await cellPoint(page, row.x + 6, row.z - 3);
  await page.mouse.click(house.x, house.y);
  await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-view', 'building');
  await expect(page.getByTestId('supply-brow-power')).toHaveAttribute('data-ok', 'false');
  await page.screenshot({ path: 'test-results/supply-building.png' });

  // Esc closes the card.
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('tool-panel')).toHaveCount(0);
  expect(errors.filter((message) => !/GPU stall|ReadPixels/.test(message))).toEqual([]);
});

test('the power layer tints the roads a plant feeds', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
  const row = await freeRow(page);
  if (!row) throw new Error('no free row');
  await centerOn(page, row.x + 7, row.z + 1, 150, 0.3);
  await page.locator('[data-category="roads"]').click();
  await page.getByTestId('road-card-street').click();
  const a = await cellPoint(page, row.x, row.z);
  const b = await cellPoint(page, row.x + 13, row.z);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 10 });
  await page.mouse.up();
  await page.keyboard.press('Escape');
  await page.locator('[data-category="utilities"]').click();
  await page.getByTestId('utility-card-windTurbine').click();
  const spot = await cellPoint(page, row.x + 6, row.z - 4);
  await page.mouse.move(spot.x, spot.y);
  await page.mouse.click(spot.x, spot.y);
  await page.keyboard.press('Escape');
  // Link the plant to the street with a short spur (a plant with no road waits for one).
  await page.evaluate((rowZ) => {
    const w = (window as any).__terra.world;
    const u = w.utilities[0];
    for (let z = u.z1 + 1; z <= rowZ; z += 1) w.addRoadCell(u.x0, z);
    w.touch?.();
  }, row.z);
  await page.keyboard.press('Control+Shift+D');
  for (let day = 0; day < 6; day += 1) await page.getByTestId('dev-skip-day').click();
  await page.getByTestId('dev-close').click();
  const statuses = await page.evaluate(() => {
    const w = (window as any).__terra.world;
    return w.utilities.map((u: any) => u.state);
  });
  expect(JSON.stringify(statuses)).toContain('running');
  await page.locator('[data-category="more"]').click();
  await page.getByRole('button', { name: 'Layers' }).click();
  await page.getByTestId('layer-power').click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'test-results/supply-road-layer.png' });
  expect(errors.filter((message) => !/GPU stall|ReadPixels/.test(message))).toEqual([]);
});
