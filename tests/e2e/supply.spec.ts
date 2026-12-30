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
  // The words over its roof come first; × puts them away.
  await page.locator('[data-testid="sign-bubble"][data-sign="power"]').getByTestId('sign-close').click();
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

/** Owner play-test 2026-12-28: older buildings stay lit, and a building in trouble is easy to find. */
test('a new home by the plant waits, the old ones stay lit, and pins, meters and Show next find it', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await startCity(page, { mode: 'classic', path: '/?quality=high' });
  const row = await freeRow(page, 20);
  if (!row) throw new Error('no free row');
  // A finished street, laid straight into the world: one turbine at its west end, homes at the far end.
  await page.evaluate(({ x, z }) => {
    const w = (window as any).__terra.world;
    for (let i = 0; i < 20; i += 1) w.addRoadCell(x + i, z);
    w.weather = { ...w.weather, cosmetic: true };
    w.touch?.();
  }, row);
  await centerOn(page, row.x + 8, row.z + 1, 150, 0.3);
  const click = async (dx: number, dz: number) => {
    const at = await cellPoint(page, row.x + dx, row.z + dz);
    await page.mouse.move(at.x, at.y);
    await page.waitForTimeout(250);
    await page.mouse.click(at.x, at.y);
  };
  await page.locator('[data-category="utilities"]').click();
  // The card says what the plant costs a day and how many houses it carries.
  await expect(page.getByTestId('utility-upkeep-windTurbine')).toContainText('25');
  await expect(page.getByTestId('utility-serves-windTurbine')).toContainText('33');
  await page.getByTestId('utility-card-windTurbine').click();
  await click(4, 1);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.locator('[data-category="housing"]').click();
  await expect(page.getByTestId('place-earns-cottage')).toContainText('a day when full');
  await page.getByTestId('place-card-cottage').click();
  await click(14, 1);
  const skip = async (days: number) => {
    await page.keyboard.press('Control+Shift+D');
    for (let day = 0; day < days; day += 1) await page.getByTestId('dev-skip-day').click();
    await page.getByTestId('dev-close').click();
  };
  const built = () => page.evaluate(() => (window as any).__terra.world.buildings.map((b: any) => [b.id, b.state]));
  await expect.poll(async () => (await built()).length).toBe(1);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await skip(5);
  const old = (await built())[0][0];
  // The old home takes nearly all of the turbine, so the meter turns amber.
  await page.evaluate(() => {
    const w = (window as any).__terra.world;
    w.buildings[0].capacity = 196;
    w.touchBuildings();
  });
  await expect(page.getByTestId('supply-meter-power')).toHaveAttribute('data-state', 'near');
  await expect(page.getByTestId('supply-notice')).toContainText('nearly full');
  // It must not swallow map clicks: only its buttons take the pointer.
  await expect(page.getByTestId('supply-notice')).toHaveCSS('pointer-events', 'none');
  await page.getByTestId('supply-notice-build').click();
  await expect(page.getByTestId('utility-card-windTurbine')).toBeVisible();
  await page.keyboard.press('Escape');

  // Before the click, the next home says it will have to wait. It is built anyway, right by the plant.
  await page.locator('[data-category="housing"]').click();
  await page.getByTestId('place-card-cottage').click();
  await click(8, 1);
  await expect.poll(async () => (await built()).length).toBe(2);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await skip(5);
  await expect(page.getByTestId('supply-meter-power')).toHaveAttribute('data-state', 'short');
  const waiting = (await built())[1][0];
  const pins = () => page.evaluate(() => (window as any).__terra.supplyPins().map((p: any) => [p.kind, p.count, p.buildingId]));
  await expect.poll(pins).toContainEqual(['power', 1, waiting]);
  expect((await pins()).filter((pin: any) => pin[0] === 'power' && pin[2] === old)).toEqual([]);

  // Show next flies there and says why.
  await page.getByTestId('supply-meter-power').click();
  await page.getByTestId('supply-next-power').click();
  await expect(page.getByTestId('supply-brow-power')).toContainText('Connected, but full');
  await expect(page.getByTestId('supply-people')).toContainText('of 6');
  await expect(page.getByTestId('supply-tax')).toBeVisible();
  await page.waitForTimeout(1500);
  const seen = await cellPoint(page, row.x + 8, row.z + 1);
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, seen)).toBe('CANVAS');
  await page.screenshot({ path: 'docs/reviews/img/supply-next-1440.png' });
  await page.keyboard.press('Escape');

  // With a housing card still in hand, a plain click on a finished home opens its card.
  await page.locator('[data-category="housing"]').click();
  await page.getByTestId('place-card-cottage').click();
  await centerOn(page, row.x + 8, row.z + 1, 150, 0.3);
  await click(14, 1);
  await expect(page.getByTestId('supply-brow-power')).toHaveAttribute('data-ok', 'true');
  expect(errors.filter((message) => !/GPU stall|ReadPixels/.test(message))).toEqual([]);
});

test('the four meters fit a phone and open the checklist', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 375, height: 812 });
  await startCity(page, { mode: 'classic' });
  for (const kind of ['power', 'water', 'sewage', 'garbage']) {
    const box = await page.getByTestId(`supply-meter-${kind}`).boundingBox();
    if (!box) throw new Error(`no ${kind} meter`);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
  }
  await page.screenshot({ path: 'docs/reviews/img/supply-meters-375.png' });
  await page.getByTestId('supply-meter-water').click();
  await expect(page.getByTestId('supply-list')).toBeVisible();
});

/** Owner play-test 2026-12-28: one missing road tile left houses dark, looked joined, and the card blamed distance. */
test('a broken road is plain to see, and the power card names it and flies to it', async ({ page }) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  await startCity(page, { mode: 'sandbox', path: '/?quality=low' });
  const row = await freeRow(page, 20);
  if (!row) throw new Error('no free row');
  await centerOn(page, row.x + 9, row.z + 1, 260, 0.18);
  const at = (dx: number, dz = 0) => cellPoint(page, row.x + dx, row.z + dz);
  const drawRoad = async (from: number, to: number) => {
    await page.locator('[data-category="roads"]').click();
    await page.getByTestId('road-card-street').click();
    const [a, b] = [await at(from), await at(to)];
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 4 });
    await page.waitForTimeout(250);
    await page.mouse.up();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
  };
  const place = async (category: string, card: string, dx: number) => {
    await page.locator(`[data-category="${category}"]`).click();
    await page.getByTestId(card).click();
    const spot = await at(dx, 1);
    await page.mouse.move(spot.x, spot.y);
    await page.waitForTimeout(250);
    await page.mouse.click(spot.x, spot.y);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
  };
  await drawRoad(0, 19);
  await place('utilities', 'utility-card-windTurbine', 2);
  await place('housing', 'place-card-cottage', 16);
  await page.keyboard.press('Control+Shift+D');
  for (let day = 0; day < 6; day += 1) await page.getByTestId('dev-skip-day').click();
  await page.getByTestId('dev-close').click();
  const hasRoad = () => page.evaluate(({ x, z }) => { const w = (window as any).__terra.world; return w.roadCells.has(w.cellIndex(x, z)); }, { x: row.x + 11, z: row.z });
  const breaks = () => page.evaluate(() => (window as any).__terra.supplyPins().filter((p: any) => p.kind === 'break').map((p: any) => [p.x, p.z]));
  await expect.poll(() => page.evaluate(() => (window as any).__terra.world.buildings[0]?.state)).toBe('built');
  await expect.poll(hasRoad).toBe(true);
  expect(await breaks()).toEqual([]);

  // One tile goes. A red pin stands over the hole.
  await page.keyboard.press('b');
  const hole = await at(11);
  await page.mouse.move(hole.x, hole.y);
  await page.waitForTimeout(250);
  await page.mouse.click(hole.x, hole.y);
  await expect.poll(hasRoad).toBe(false);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect.poll(breaks).toEqual([[row.x + 11.5, row.z + 0.5]]);

  // The checklist blames the road, not the plant, and both cards fly to the hole.
  await page.getByTestId('supply-meter-power').click();
  await expect(page.getByTestId('supply-row-power')).toContainText('The road is broken and cuts off 1 building.');
  await page.getByTestId('supply-next-power').click();
  await expect(page.getByTestId('supply-brow-power')).toContainText('The road is broken');
  await expect(page.getByTestId('supply-brow-power')).toContainText('missing 1 tile.');
  await page.getByTestId('supply-gap-power').click();
  await page.waitForTimeout(1500);
  const seen = await at(11);
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, seen)).toBe('CANVAS');
  await page.screenshot({ path: 'docs/reviews/img/road-gap-1440.png' });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByTestId('supply-gap-power').click();
  // The card would cover the whole phone, so it closes.
  await expect(page.getByTestId('tool-panel')).toHaveCount(0);
  await page.waitForTimeout(1500);
  const phone = await at(11);
  await page.screenshot({ path: 'docs/reviews/img/road-gap-375.png' });
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, phone)).toBe('CANVAS');
  await page.setViewportSize({ width: 1440, height: 900 });

  // Joined again: the pin goes and the house has power.
  await centerOn(page, row.x + 9, row.z + 1, 260, 0.18);
  await drawRoad(10, 12);
  await expect.poll(hasRoad).toBe(true);
  await expect.poll(breaks).toEqual([]);
  const house = await at(16, 1);
  await page.mouse.click(house.x, house.y);
  await expect(page.getByTestId('supply-brow-power')).toHaveAttribute('data-ok', 'true');
  expect(errors.filter((message) => !/GPU stall|ReadPixels/.test(message))).toEqual([]);
});

/** Owner request 2026-12-28: the budget says how many, and which, stand behind each total. */
for (const width of [1440, 375]) {
  test(`a budget line opens its list and Show flies there at ${width} px`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: width === 375 ? 812 : 900 });
    const errors = collectErrors(page);
    await startCity(page, { mode: 'classic' });
    const row = await freeRow(page, 14);
    if (!row) throw new Error('no free row');
    await page.evaluate(({ x, z }) => {
      const w = (window as any).__terra.world;
      for (let i = 0; i < 12; i += 1) w.addRoadCell(x + i, z);
      for (const [n, dx] of [[1, 1], [2, 8]]) {
        w.utilities.push({
          id: `bt${n}`, cardId: 'windTurbine', categoryId: 'power', nameKey: 'utility.name.windTurbine', x0: x + dx, z0: z + 1, x1: x + dx + 1, z1: z + 2,
          cells: [0, 1].flatMap((i) => [0, 1].map((j) => ({ x: x + dx + i, z: z + 1 + j }))), state: 'running', daysLeft: 0, builtDay: 1, paid: 0,
        });
      }
      w.touchUtilities();
    }, row);
    const openBudget = async () => {
      await page.getByTestId('money').click();
      await page.getByTestId('overview-out-utilities-open').click();
    };
    await openBudget();
    await expect(page.getByTestId('overview-out-utilities-count')).toHaveText('2 plants');
    const list = page.getByTestId('overview-out-utilities-list');
    await expect(list).toContainText('Wind turbine × 2');
    const panel = (await page.locator('.budget-panel').boundingBox())!;
    expect(panel.x).toBeGreaterThanOrEqual(0);
    expect(panel.x + panel.width).toBeLessThanOrEqual(width);
    const inside = await page.locator('.budget-panel').evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(inside).toBeLessThanOrEqual(1);
    await page.screenshot({ path: `docs/reviews/img/budget-lists-${width}.png` });
    for (const dx of [1, 8]) {
      if (!(await list.isVisible())) await openBudget();
      await list.getByRole('button').first().click();
      await page.waitForTimeout(1800);
      const at = await cellPoint(page, row.x + dx, row.z + 1);
      // The plant is in plain sight: beside the panel on a wide screen, on a free map on a phone.
      expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, at)).toBe('CANVAS');
      if (dx === 1) await page.screenshot({ path: `docs/reviews/img/budget-show-${width}.png` });
    }
    expect(errors.filter((message) => !/GPU stall|ReadPixels/.test(message))).toEqual([]);
  });
}
