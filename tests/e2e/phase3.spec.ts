import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, closeToast, collectErrors, startCity, openTool, foldGuide } from './helpers';

type LotInfo = {
  id: string;
  state: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  cells: Array<{ x: number; z: number }>;
  frontage: { x: number; z: number; edge: string } | null;
};

type Terra = {
  world: {
    start: { x: number; z: number };
    size: number;
    zones: Uint8Array;
    lots: LotInfo[];
    zoneValueAt: (x: number, z: number) => number;
    roadCells: Set<number>;
    isWater: (x: number, z: number) => boolean;
    slopePercent: (x: number, z: number) => number;
    occupantAt: (x: number, z: number) => unknown;
  };
};

/** A clear, flat, dry pair of rows near the start (so a straight road is legal there). */
async function freeRow(page: Page, length = 8) {
  return page.evaluate((len) => {
    const world = (window as unknown as { __terra: Terra }).__terra.world;
    const range = 30;
    for (let dz = 0; dz < range; dz += 1) {
      for (let dx = -range; dx < range; dx += 1) {
        const z = world.start.z + dz - 5;
        const x = world.start.x + dx;
        let ok = true;
        for (let i = 0; i < len && ok; i += 1) {
          for (const row of [z, z + 1]) {
            if (x + i < 0 || x + i >= world.size || row >= world.size) ok = false;
            else if (world.isWater(x + i, row) || world.occupantAt(x + i, row) || world.slopePercent(x + i, row) > 4) ok = false;
          }
        }
        if (ok) return { x, z };
      }
    }
    return null;
  }, length);
}

/** Record every toast that appears, so a message that has already faded can still be asserted. */
async function watchToasts(page: Page) {
  await page.evaluate(() => {
    const holder = window as unknown as { __toastLog?: string[] };
    holder.__toastLog = [];
    const record = () => {
      const element = document.querySelector('[data-testid="toast"]');
      const text = element?.textContent?.trim();
      if (text && holder.__toastLog && !holder.__toastLog.includes(text)) holder.__toastLog.push(text);
    };
    new MutationObserver(record).observe(document.body, { childList: true, subtree: true, characterData: true });
    record();
  });
}

async function sawToast(page: Page, part: string) {
  return page.evaluate((wanted) => (window as unknown as { __toastLog?: string[] }).__toastLog?.some((text) => text.includes(wanted)) ?? false, part);
}

const zoneCount = (page: Page) =>
  page.evaluate(() => {
    const zones = (window as unknown as { __terra: Terra }).__terra.world.zones;
    let count = 0;
    for (const value of zones) if (value !== 0) count += 1;
    return count;
  });

async function drag(page: Page, a: { x: number; y: number }, b: { x: number; y: number }) {
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 5 });
  await page.mouse.move(b.x, b.y, { steps: 5 });
  await page.mouse.up();
}

/** Draw one street along a free row, then put the road tool away. */
async function layStreet(page: Page, row: { x: number; z: number }, length = 8) {
  await page.keyboard.press('t');
  await page.getByTestId('road-card-street').click();
  await drag(page, await cellPoint(page, row.x, row.z), await cellPoint(page, row.x + length - 1, row.z));
  await page.keyboard.press('Escape');
}

test.describe('Phase 3 piece P-3.1: zone data, rules and the rectangle brush', () => {
  test('Z opens the Zones panel, a drag beside a street paints a rectangle, and one undo clears it', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    // Paused: growth now starts the moment a lot has road and demand, so these cases about zones and
    // lots drive it by hand (the P-3.4 cases use __terraLots.grow, which is the real day path).
    await page.getByTestId('speed-pause').click();
    const row = await freeRow(page, 8);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2, 220, 0.36);
    await layStreet(page, row);

    await page.keyboard.press('z');
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'zones');
    await page.getByTestId('zone-card-homes').click();

    // Hovering one cell below the street: allowed, and the panel says what would be painted.
    const hover = await cellPoint(page, row.x + 2, row.z + 1);
    await page.mouse.move(hover.x, hover.y);
    await expect(page.getByTestId('zone-live')).toContainText('Zone: 1 tile');
    expect(await page.getByTestId('preview-label').getAttribute('data-allowed')).toBe('true');

    // Drag a 2 x 2 rectangle two cells below the street.
    await drag(page, await cellPoint(page, row.x + 2, row.z + 1), await cellPoint(page, row.x + 3, row.z + 2));
    await expect(page.getByTestId('toast')).toContainText('Zone: 4 tiles');
    expect(await zoneCount(page)).toBe(4);

    await page.getByTestId('undo').click();
    expect(await zoneCount(page)).toBe(0);
    expect(errors).toEqual([]);
  });

  test('a zone with no road in reach is refused with its reason and paints nothing', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    // Paused: growth now starts the moment a lot has road and demand, so these cases about zones and
    // lots drive it by hand (the P-3.4 cases use __terraLots.grow, which is the real day path).
    await page.getByTestId('speed-pause').click();
    await page.keyboard.press('z');
    await page.getByTestId('zone-card-homes').click();
    const far = await page.evaluate(() => {
      const world = (window as unknown as { __terra: Terra }).__terra.world;
      const hasRoadWithin = (x: number, z: number) => {
        for (let dz = -4; dz <= 4; dz += 1) {
          for (let dx = -4; dx <= 4; dx += 1) {
            if (world.roadCells.has((z + dz) * world.size + x + dx)) return true;
          }
        }
        return false;
      };
      for (let dz = 6; dz < 24; dz += 1) {
        for (let dx = -12; dx < 12; dx += 1) {
          const x = world.start.x + dx;
          const z = world.start.z + dz;
          if (x < 1 || z < 1 || x >= world.size - 1 || z >= world.size - 1) continue;
          if (world.isWater(x, z) || world.occupantAt(x, z) || world.slopePercent(x, z) > 10) continue;
          if (hasRoadWithin(x, z)) continue;
          return { x, z };
        }
      }
      return { x: world.start.x + 6, z: world.start.z + 6 };
    });
    await centerOn(page, far.x, far.z, 220, 0.4);
    const point = await cellPoint(page, far.x, far.z);
    await page.mouse.move(point.x, point.y);
    await expect(page.getByTestId('preview-label')).toHaveAttribute('data-reason', 'msg.zoning.noRoad');
    await expect(page.getByTestId('preview-label')).toContainText('Zones need a road next to them.');
    await page.mouse.down();
    await page.mouse.up();
    expect(await zoneCount(page)).toBe(0);
  });

  test('De-zone clears painted cells, and the panel lock comes from the data', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'classic', path: '/?quality=high' });
    await page.getByTestId('speed-pause').click();
    const row = await freeRow(page, 8);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2, 220, 0.36);
    await layStreet(page, row);
    await page.keyboard.press('z');
    // Classic, 0 residents: offices start at 1,000, so their high density is locked.
    // Homes: medium starts at 500 residents and high at 4,000, so both are locked at 0.
    expect(await page.getByTestId('zone-density-medium').getAttribute('data-locked')).toBe('true');
    expect(await page.getByTestId('zone-density-high').getAttribute('data-locked')).toBe('true');
    // Offices: low already starts at 1,000 residents.
    expect(await page.getByTestId('zone-card-offices').getAttribute('data-locked')).toBe('true');
    await page.getByTestId('zone-card-homes').click();

    await drag(page, await cellPoint(page, row.x + 2, row.z + 1), await cellPoint(page, row.x + 3, row.z + 1));
    expect(await zoneCount(page)).toBe(2);
    await page.getByTestId('zone-card-dezone').click();
    await drag(page, await cellPoint(page, row.x + 2, row.z + 1), await cellPoint(page, row.x + 3, row.z + 1));
    expect(await zoneCount(page)).toBe(0);
  });

  test('review pictures of the zone overlay', async ({ page }) => {
    test.skip(!process.env.REVIEW_SHOTS, 'only when making the P-3.1 review screenshots');
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    // Paused: growth now starts the moment a lot has road and demand, so these cases about zones and
    // lots drive it by hand (the P-3.4 cases use __terraLots.grow, which is the real day path).
    await page.getByTestId('speed-pause').click();
    const row = await freeRow(page, 12);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 5, row.z + 3, 200, 0.34);
    await layStreet(page, row, 10);
    await page.keyboard.press('z');
    await page.getByTestId('zone-card-homes').click();
    await drag(page, await cellPoint(page, row.x + 1, row.z + 1), await cellPoint(page, row.x + 4, row.z + 3));
    await page.getByTestId('zone-card-shops').click();
    await drag(page, await cellPoint(page, row.x + 6, row.z + 1), await cellPoint(page, row.x + 8, row.z + 2));
    await page.screenshot({ path: 'docs/reviews/img/p31-zones.png' });

    // A hover with no road in reach: the red square and the reason.
    await centerOn(page, row.x + 5, row.z + 9, 200, 0.4);
    const far = await cellPoint(page, row.x + 5, row.z + 9);
    await page.mouse.move(far.x, far.y);
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'docs/reviews/img/p31-no-road.png' });

    // The panel at phone width.
    await page.setViewportSize({ width: 375, height: 780 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'docs/reviews/img/p31-phone.png' });
  });
});

/** A flat, dry, empty rectangle of land, at least `width` × `height`, near the start. */
async function freeArea(page: Page, width: number, height: number) {
  return page.evaluate(
    ([w, h]) => {
      const world = (window as unknown as { __terra: Terra }).__terra.world;
      const range = 30;
      for (let dz = -4; dz < range; dz += 1) {
        for (let dx = -range; dx < range; dx += 1) {
          const x0 = world.start.x + dx;
          const z0 = world.start.z + dz;
          if (x0 < 2 || z0 < 2 || x0 + w + 1 >= world.size || z0 + h + 1 >= world.size) continue;
          let ok = true;
          for (let z = z0 - 1; z <= z0 + h + 1 && ok; z += 1) {
            for (let x = x0 - 1; x <= x0 + w + 1 && ok; x += 1) {
              if (world.isWater(x, z) || world.occupantAt(x, z) || world.slopePercent(x, z) > 4) ok = false;
            }
          }
          if (ok) return { x: x0, z: z0 };
        }
      }
      return null;
    },
    [width, height] as const,
  );
}

/** Four streets around a block of land, leaving its inside empty (see P-3.2 fill). */
async function ringRoads(page: Page, x0: number, z0: number, width: number, height: number) {
  // T opens the Roads panel, but it also closes it, so only press when the card is not there
  // (a second ring in the same test used to hang here).
  if ((await page.getByTestId('road-card-street').count()) === 0) await page.keyboard.press('t');
  await page.getByTestId('road-card-street').click();
  const drag2 = (a: { x: number; z: number }, b: { x: number; z: number }) => drag(page, a, b);
  const top = await cellPoint(page, x0, z0);
  const topEnd = await cellPoint(page, x0 + width - 1, z0);
  await drag2(top, topEnd);
  const bottom = await cellPoint(page, x0, z0 + height - 1);
  const bottomEnd = await cellPoint(page, x0 + width - 1, z0 + height - 1);
  await drag2(bottom, bottomEnd);
  const leftA = await cellPoint(page, x0, z0 + 1);
  const leftB = await cellPoint(page, x0, z0 + height - 2);
  await drag2(leftA, leftB);
  const rightA = await cellPoint(page, x0 + width - 1, z0 + 1);
  const rightB = await cellPoint(page, x0 + width - 1, z0 + height - 2);
  await drag2(rightA, rightB);
  await page.keyboard.press('Escape');
}

test.describe('Phase 3 piece P-3.2: fill and paint brushes', () => {
  test('Fill zones a whole closed block in one click, and one undo takes it back', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    // Paused: growth now starts the moment a lot has road and demand, so these cases about zones and
    // lots drive it by hand (the P-3.4 cases use __terraLots.grow, which is the real day path).
    await page.getByTestId('speed-pause').click();
    const area = await freeArea(page, 7, 5);
    if (!area) throw new Error('no free area');
    await centerOn(page, area.x + 3, area.z + 2, 240, 0.36);
    await ringRoads(page, area.x, area.z, 7, 5);

    await page.keyboard.press('z');
    await page.getByTestId('zone-card-homes').click();
    await page.getByTestId('zone-brush-fill').click();
    await expect(page.getByTestId('zone-brush-fill')).toHaveAttribute('aria-pressed', 'true');

    // Hovering inside the block: the preview covers the block and the line counts it.
    const inside = await cellPoint(page, area.x + 3, area.z + 2);
    await page.mouse.move(inside.x, inside.y);
    await expect(page.getByTestId('zone-live')).toContainText('Zone: 15 tiles');
    expect(await page.getByTestId('preview-label').getAttribute('data-allowed')).toBe('true');

    await page.mouse.down();
    await page.mouse.up();
    await expect(page.getByTestId('toast')).toContainText('Zone: 15 tiles');
    expect(await zoneCount(page)).toBe(15);

    await page.getByTestId('undo').click();
    expect(await zoneCount(page)).toBe(0);
    expect(errors).toEqual([]);
  });

  test('Fill refuses land that is open to the map edge, and says why', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    // Paused: growth now starts the moment a lot has road and demand, so these cases about zones and
    // lots drive it by hand (the P-3.4 cases use __terraLots.grow, which is the real day path).
    await page.getByTestId('speed-pause').click();
    const area = await freeArea(page, 6, 6);
    if (!area) throw new Error('no free area');
    await centerOn(page, area.x + 3, area.z + 3, 240, 0.4);
    await page.keyboard.press('z');
    await page.getByTestId('zone-card-homes').click();
    await page.getByTestId('zone-brush-fill').click();
    const open = await cellPoint(page, area.x + 3, area.z + 3);
    await page.mouse.move(open.x, open.y);
    await expect(page.getByTestId('preview-label')).toHaveAttribute('data-reason', 'msg.zoning.fillOpen');
    await page.mouse.down();
    await page.mouse.up();
    expect(await zoneCount(page)).toBe(0);
  });

  test('Paint follows the pointer cell by cell and undoes as one stroke', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    // Paused: growth now starts the moment a lot has road and demand, so these cases about zones and
    // lots drive it by hand (the P-3.4 cases use __terraLots.grow, which is the real day path).
    await page.getByTestId('speed-pause').click();
    const row = await freeRow(page, 10);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2, 240, 0.36);
    await layStreet(page, row, 10);

    await page.keyboard.press('z');
    await page.getByTestId('zone-card-homes').click();
    await page.getByTestId('zone-brush-paint').click();
    await expect(page.getByTestId('zone-brush-paint')).toHaveAttribute('aria-pressed', 'true');

    // A zig-zag: three cells along, then down, three across, then down (7 cells, no repeats).
    const a = await cellPoint(page, row.x + 1, row.z + 1);
    const b = await cellPoint(page, row.x + 3, row.z + 1);
    const c = await cellPoint(page, row.x + 3, row.z + 2);
    const d = await cellPoint(page, row.x + 5, row.z + 2);
    const e = await cellPoint(page, row.x + 5, row.z + 3);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 10 });
    await page.mouse.move(c.x, c.y, { steps: 5 });
    await page.mouse.move(d.x, d.y, { steps: 10 });
    await page.mouse.move(e.x, e.y, { steps: 5 });
    await page.mouse.up();

    await expect(page.getByTestId('toast')).toContainText('tiles');
    expect(await zoneCount(page)).toBe(7);
    await page.getByTestId('undo').click();
    expect(await zoneCount(page)).toBe(0);
    expect(errors).toEqual([]);
  });

  test('review pictures of the fill and paint brushes', async ({ page }) => {
    test.skip(!process.env.REVIEW_SHOTS, 'only when making the P-3.2 review screenshots');
    test.setTimeout(150_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    // Paused: growth now starts the moment a lot has road and demand, so these cases about zones and
    // lots drive it by hand (the P-3.4 cases use __terraLots.grow, which is the real day path).
    await page.getByTestId('speed-pause').click();
    const area = await freeArea(page, 9, 7);
    if (!area) throw new Error('no free area');
    await centerOn(page, area.x + 4, area.z + 3, 220, 0.36);
    await ringRoads(page, area.x, area.z, 5, 5);
    await ringRoads(page, area.x + 4, area.z + 2, 5, 5);
    await page.keyboard.press('z');
    await page.getByTestId('zone-card-shops').click();
    await page.getByTestId('zone-brush-fill').click();
    const inside = await cellPoint(page, area.x + 2, area.z + 2);
    await page.mouse.move(inside.x, inside.y);
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'docs/reviews/img/p32-fill.png' });
    await page.mouse.down();
    await page.mouse.up();
    await page.getByTestId('zone-card-homes').click();
    await page.getByTestId('zone-brush-paint').click();
    const a = await cellPoint(page, area.x + 6, area.z + 1);
    const b = await cellPoint(page, area.x + 8, area.z + 1);
    const c = await cellPoint(page, area.x + 8, area.z + 3);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.move(c.x, c.y, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'docs/reviews/img/p32-paint.png' });
    await page.setViewportSize({ width: 375, height: 780 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'docs/reviews/img/p32-phone.png' });
  });
});

/** The lots the game has worked out right now. */
const lotsNow = (page: Page) =>
  page.evaluate(() => {
    const world = (window as unknown as { __terra: Terra }).__terra.world;
    return world.lots.map((lot) => ({
      id: lot.id,
      state: lot.state,
      x0: lot.x0,
      z0: lot.z0,
      x1: lot.x1,
      z1: lot.z1,
      cells: lot.cells.length,
      frontage: lot.frontage,
    }));
  });

test.describe('Phase 3 piece P-3.3: lots, road loss and idle decay', () => {
  test('painted cells group into lots, the panel counts them and each faces a road', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    // Paused: growth now starts the moment a lot has road and demand, so these cases about zones and
    // lots drive it by hand (the P-3.4 cases use __terraLots.grow, which is the real day path).
    await page.getByTestId('speed-pause').click();
    const row = await freeRow(page, 10);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2, 230, 0.36);
    await layStreet(page, row, 10);

    await page.keyboard.press('z');
    await page.getByTestId('zone-card-homes').click();
    await drag(page, await cellPoint(page, row.x + 1, row.z + 1), await cellPoint(page, row.x + 4, row.z + 3));
    expect(await zoneCount(page)).toBe(12);

    const lots = await lotsNow(page);
    expect(lots.length).toBeGreaterThan(0);
    for (const lot of lots) {
      expect(lot.state).toBe('waiting');
      expect(lot.x1 - lot.x0 + 1).toBeLessThanOrEqual(4);
      expect(lot.z1 - lot.z0 + 1).toBeLessThanOrEqual(4);
      expect(lot.frontage).not.toBeNull();
    }
    await expect(page.getByTestId('zone-lots')).toContainText(`Waiting lots: ${lots.length}`);
    expect(errors).toEqual([]);
  });

  test('bulldozing the street warns every lot, and a new street brings the access back', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    await foldGuide(page);
    // Paused: growth now starts the moment a lot has road and demand, so these cases about zones and
    // lots drive it by hand (the P-3.4 cases use __terraLots.grow, which is the real day path).
    await page.getByTestId('speed-pause').click();
    const row = await freeRow(page, 10);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2, 230, 0.36);
    await layStreet(page, row, 10);
    await page.keyboard.press('z');
    await page.getByTestId('zone-card-homes').click();
    await drag(page, await cellPoint(page, row.x + 1, row.z + 1), await cellPoint(page, row.x + 3, row.z + 2));
    const waiting = (await lotsNow(page)).length;
    expect(waiting).toBeGreaterThan(0);

    // Bulldoze the whole street: the zones stay, the lots lose their road.
    await page.keyboard.press('Escape');
    await page.keyboard.press('b');
    for (let i = 0; i < 10; i += 1) {
      const point = await cellPoint(page, row.x + i, row.z);
      await page.mouse.click(point.x, point.y);
    }
    await page.keyboard.press('Escape');
    const blocked = await lotsNow(page);
    expect(blocked.every((lot) => lot.state === 'noAccess' && lot.frontage === null)).toBe(true);
    await page.keyboard.press('z');
    await expect(page.getByTestId('zone-lots')).toContainText(`no road: ${blocked.length}`);

    // A street back beside them: waiting again.
    await page.keyboard.press('Escape');
    await layStreet(page, row, 10);
    await expect.poll(async () => (await lotsNow(page)).every((lot) => lot.state === 'waiting')).toBe(true);
  });

  test('re-zoning one cell splits the lots there, and one undo puts the grouping back', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    // Paused: growth now starts the moment a lot has road and demand, so these cases about zones and
    // lots drive it by hand (the P-3.4 cases use __terraLots.grow, which is the real day path).
    await page.getByTestId('speed-pause').click();
    const row = await freeRow(page, 10);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2, 230, 0.36);
    await layStreet(page, row, 10);

    await page.keyboard.press('z');
    await page.getByTestId('zone-card-homes').click();
    await drag(page, await cellPoint(page, row.x + 1, row.z + 1), await cellPoint(page, row.x + 4, row.z + 3));
    const before = (await lotsNow(page)).map((lot) => lot.id);

    // Paint one cell as shops: lots may not span two zones, so the grouping changes there.
    await page.getByTestId('zone-card-shops').click();
    await page.mouse.click(
      (await cellPoint(page, row.x + 2, row.z + 2)).x,
      (await cellPoint(page, row.x + 2, row.z + 2)).y,
    );
    const after = await lotsNow(page);
    const values = await page.evaluate(() => {
      const world = (window as unknown as { __terra: Terra }).__terra.world;
      return world.lots.map((lot) => new Set(lot.cells.map((cell) => world.zoneValueAt(cell.x, cell.z))).size);
    });
    expect(values.every((size) => size === 1)).toBe(true);
    expect(after.map((lot) => lot.id)).not.toEqual(before);

    await page.getByTestId('undo').click();
    expect((await lotsNow(page)).map((lot) => lot.id)).toEqual(before);
  });

  test('a waiting lot goes back to unzoned after 60 idle days, and one undo restores it', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    // Paused: growth now starts the moment a lot has road and demand, so these cases about zones and
    // lots drive it by hand (the P-3.4 cases use __terraLots.grow, which is the real day path).
    await page.getByTestId('speed-pause').click();
    const row = await freeRow(page, 10);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2, 230, 0.36);
    await layStreet(page, row, 10);
    await page.keyboard.press('z');
    await page.getByTestId('zone-card-homes').click();
    await drag(page, await cellPoint(page, row.x + 1, row.z + 1), await cellPoint(page, row.x + 3, row.z + 2));
    expect(await zoneCount(page)).toBe(6);

    // 59 days: still waiting. One more: every waiting lot goes back to unzoned, as one step.
    const early = await page.evaluate(() => (window as unknown as { __terraLots: { age: (d: number) => number } }).__terraLots.age(59));
    expect(early).toBe(0);
    expect(await zoneCount(page)).toBe(6);
    const decayed = await page.evaluate(() => (window as unknown as { __terraLots: { age: (d: number) => number } }).__terraLots.age(1));
    expect(decayed).toBe(6);
    await closeToast(page);
    await expect(page.getByTestId('toast')).toContainText('went back to unzoned');
    expect(await zoneCount(page)).toBe(0);
    expect((await lotsNow(page)).length).toBe(0);

    await page.getByTestId('undo').click();
    expect(await zoneCount(page)).toBe(6);
    expect(errors).toEqual([]);
  });

  test('review pictures of lots and road loss', async ({ page }) => {
    test.skip(!process.env.REVIEW_SHOTS, 'only when making the P-3.3 review screenshots');
    test.setTimeout(150_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    // Paused: growth now starts the moment a lot has road and demand, so these cases about zones and
    // lots drive it by hand (the P-3.4 cases use __terraLots.grow, which is the real day path).
    await page.getByTestId('speed-pause').click();
    const row = await freeRow(page, 14);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 5, row.z + 3, 210, 0.34);
    await layStreet(page, row, 12);
    await page.keyboard.press('z');
    await page.getByTestId('zone-card-homes').click();
    await drag(page, await cellPoint(page, row.x + 1, row.z + 1), await cellPoint(page, row.x + 5, row.z + 3));
    await page.getByTestId('zone-card-shops').click();
    await drag(page, await cellPoint(page, row.x + 7, row.z + 1), await cellPoint(page, row.x + 10, row.z + 2));
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'docs/reviews/img/p33-lots.png' });

    await page.keyboard.press('Escape');
    await page.keyboard.press('b');
    for (let i = 0; i < 12; i += 1) {
      const point = await cellPoint(page, row.x + i, row.z);
      await page.mouse.click(point.x, point.y);
    }
    await page.keyboard.press('Escape');
    await page.keyboard.press('z');
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'docs/reviews/img/p33-noroad.png' });

    await page.setViewportSize({ width: 375, height: 780 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'docs/reviews/img/p33-phone.png' });
  });
});

type BuildingInfo = {
  id: string;
  typeId: string;
  densityId: string;
  state: string;
  daysLeft: number;
  moveInLeft: number;
  residents: number;
  capacity: number;
  level: number;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  zoneValue: number;
  cells: Array<{ x: number; z: number }>;
};

/** The grown buildings the game has right now. */
const buildingsNow = (page: Page) =>
  page.evaluate(() => {
    const world = (window as unknown as { __terra: { world: { buildings: BuildingInfo[] } } }).__terra.world;
    return world.buildings.map((building) => ({
      id: building.id,
      typeId: building.typeId,
      densityId: building.densityId,
      state: building.state,
      daysLeft: building.daysLeft,
      residents: building.residents,
      capacity: building.capacity,
      level: building.level,
      x0: building.x0,
      z0: building.z0,
      x1: building.x1,
      z1: building.z1,
      zoneValue: building.zoneValue,
      cells: building.cells,
    }));
  });

/** Run real growth for these game days (the same path the clock takes). */
const growDays = (page: Page, days: number) =>
  page.evaluate(
    (count) =>
      (window as unknown as { __terraLots: { grow: (d: number) => { started: unknown[]; completed: unknown[] } } }).__terraLots.grow(count),
    days,
  );

/** True when every cell under each building still carries the zone it grew for. */
const wrongZoneCount = (page: Page) =>
  page.evaluate(() => {
    const world = (window as unknown as {
      __terra: { world: { buildings: BuildingInfo[]; zoneValueAt: (x: number, z: number) => number } };
    }).__terra.world;
    return world.buildings.filter((building) =>
      building.cells.some((cell) => world.zoneValueAt(cell.x, cell.z) !== building.zoneValue),
    ).length;
  });

test.describe('Phase 3 piece P-3.4: grown buildings, construction and population', () => {
  test('a waiting lot starts construction, finishes, and its residents move in', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    // Paused: growth now starts the moment a lot has road and demand, so these cases about zones and
    // lots drive it by hand (the P-3.4 cases use __terraLots.grow, which is the real day path).
    await page.getByTestId('speed-pause').click();
    const row = await freeRow(page, 10);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2, 230, 0.36);
    await layStreet(page, row, 10);

    await page.keyboard.press('z');
    await page.getByTestId('zone-card-homes').click();
    await drag(page, await cellPoint(page, row.x + 1, row.z + 1), await cellPoint(page, row.x + 4, row.z + 3));
    expect(await zoneCount(page)).toBe(12);
    expect((await buildingsNow(page)).length).toBe(0);

    // One day: every waiting lot starts building, with days still to run.
    await growDays(page, 1);
    const started = await buildingsNow(page);
    expect(started.length).toBeGreaterThan(0);
    for (const building of started) {
      expect(building.state).toBe('constructing');
      expect(building.daysLeft).toBeGreaterThan(0);
      expect(building.typeId).toBe('homes');
      expect(building.level).toBe(1);
    }

    // Enough days: they are finished, and nothing has moved in yet. The toast may already have faded
    // on a slow machine, so watch for it instead of reading it after the fact.
    await watchToasts(page);
    await growDays(page, 4);
    const finished = await buildingsNow(page);
    expect(finished.every((building) => building.state === 'built')).toBe(true);
    await expect
      .poll(async () => (await sawToast(page, 'waiting for power, water or a drain')) || (await closeToast(page), false), { timeout: 15_000 })
      .toBe(true);

    // Nobody moves into a home with no power or water (Phase 4). Supply it, and a day later they do.
    await growDays(page, 1);
    const residentsNow = async () => (await buildingsNow(page)).reduce((sum, building) => sum + building.residents, 0);
    expect(await residentsNow()).toBe(0);
    for (const card of ['coalPlant', 'waterTower'] as const) {
      await page.evaluate((cardId) => {
        const world = (window as unknown as { __terra: { world: { utilities: Array<Record<string, unknown>>; roadCells: Set<number>; size: number; touchUtilities: () => void } } }).__terra.world;
        const road = [...world.roadCells][0];
        const x = road % world.size;
        const z = Math.floor(road / world.size) - 1;
        world.utilities.push({
          id: `test-${cardId}`, cardId, categoryId: cardId === 'coalPlant' ? 'power' : 'water', nameKey: `utility.${cardId}`,
          x0: x, z0: z, x1: x, z1: z, cells: [{ x, z }], state: 'running', daysLeft: 0, builtDay: 1, paid: 0, stored: 0,
        });
        world.touchUtilities();
      }, card);
    }
    await growDays(page, 1);
    expect(await residentsNow()).toBeGreaterThan(0);
    await expect(page.getByTestId('population-value')).not.toHaveText('0 people');
    expect(errors).toEqual([]);
  });

  test('homes appear a few at a time, from staked-out plots (owner request 2026-12-28)', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=low' });
    await page.getByTestId('speed-pause').click();
    const row = await freeRow(page, 14);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 6, row.z + 2, 190, 0.3);
    await layStreet(page, row, 14);
    await page.keyboard.press('z');
    await page.getByTestId('zone-card-homes').click();
    await drag(page, await cellPoint(page, row.x, row.z + 1), await cellPoint(page, row.x + 13, row.z + 4));
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    const plots = await page.evaluate(
      () => (window as unknown as { __terraLots: { summary: () => { waiting: number } } }).__terraLots.summary().waiting,
    );
    expect(plots).toBeGreaterThan(5);

    const models = () =>
      page.evaluate(() => (window as unknown as { __terra: { models: () => { placed: number; buildings: number; triangles: number } } }).__terra.models());
    expect((await models()).placed).toBe(0);

    // The first plot starts at once; the others wait their turn, and all of them get one.
    await growDays(page, 1 / 144);
    expect((await buildingsNow(page)).length).toBe(1);
    await growDays(page, 0.25);
    const some = (await buildingsNow(page)).length;
    expect(some).toBeGreaterThan(1);
    expect(some).toBeLessThan(plots);
    for (let day = 0; day < 6; day += 1) await growDays(page, 1);
    expect((await buildingsNow(page)).length).toBe(plots);

    // Every finished plot is filled with models from the catalogue, and they are on the screen.
    for (let day = 0; day < 4; day += 1) await growDays(page, 1);
    expect((await buildingsNow(page)).every((building) => building.state === 'built')).toBe(true);
    await expect.poll(async () => (await models()).placed, { timeout: 5000 }).toBeGreaterThanOrEqual(plots);
    await expect.poll(async () => (await models()).triangles, { timeout: 5000 }).toBeGreaterThan(1000);
    if (process.env.REVIEW_SHOTS) {
      await page.waitForTimeout(4000);
      await page.screenshot({ path: 'docs/reviews/img/zone-models-street.png' });
    }

    expect(errors).toEqual([]);
  });

  test('painting another zone over a house marks it wrong-zone, and its own zone clears it', async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    // Paused: growth now starts the moment a lot has road and demand, so these cases about zones and
    // lots drive it by hand (the P-3.4 cases use __terraLots.grow, which is the real day path).
    await page.getByTestId('speed-pause').click();
    const row = await freeRow(page, 10);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2, 230, 0.36);
    await layStreet(page, row, 10);
    await page.keyboard.press('z');
    await page.getByTestId('zone-card-homes').click();
    await drag(page, await cellPoint(page, row.x + 1, row.z + 1), await cellPoint(page, row.x + 2, row.z + 2));
    await growDays(page, 1);
    await growDays(page, 4);
    const building = (await buildingsNow(page))[0];
    expect(building.state).toBe('built');
    expect(await wrongZoneCount(page)).toBe(0);

    // Shops over the building's cells: it is marked, and it keeps running.
    await page.getByTestId('zone-card-shops').click();
    await drag(
      page,
      await cellPoint(page, building.x0, building.z0),
      await cellPoint(page, building.x1, building.z1),
    );
    expect(await wrongZoneCount(page)).toBe(1);
    expect((await buildingsNow(page))[0].state).toBe('built');

    // Homes again: the mark goes.
    await page.getByTestId('zone-card-homes').click();
    await drag(
      page,
      await cellPoint(page, building.x0, building.z0),
      await cellPoint(page, building.x1, building.z1),
    );
    expect(await wrongZoneCount(page)).toBe(0);
  });

  test('bulldozing a grown building pays nothing and leaves the zone behind', async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    // Paused: growth now starts the moment a lot has road and demand, so these cases about zones and
    // lots drive it by hand (the P-3.4 cases use __terraLots.grow, which is the real day path).
    await page.getByTestId('speed-pause').click();
    const row = await freeRow(page, 10);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2, 230, 0.36);
    await layStreet(page, row, 10);
    await page.keyboard.press('z');
    await page.getByTestId('zone-card-homes').click();
    await drag(page, await cellPoint(page, row.x + 1, row.z + 1), await cellPoint(page, row.x + 2, row.z + 2));
    await growDays(page, 1);
    await growDays(page, 4);
    await growDays(page, 1);
    const before = await buildingsNow(page);
    expect(before.length).toBeGreaterThan(0);
    const moneyBefore = await page.evaluate(() => (window as unknown as { __terra: { world: { treasury: number } } }).__terra.world.treasury);

    await page.keyboard.press('Escape');
    await page.keyboard.press('b');
    const point = await cellPoint(page, before[0].x0, before[0].z0);
    await page.mouse.click(point.x, point.y);
    const after = await buildingsNow(page);
    expect(after.length).toBe(before.length - 1);
    const moneyAfter = await page.evaluate(() => (window as unknown as { __terra: { world: { treasury: number } } }).__terra.world.treasury);
    expect(moneyAfter).toBe(moneyBefore);
    // Undo puts the building (and its people) back.
    await page.getByTestId('undo').click();
    expect((await buildingsNow(page)).length).toBe(before.length);
  });

  test('review pictures of grown buildings', async ({ page }) => {
    test.skip(!process.env.REVIEW_SHOTS, 'only when making the P-3.4 review screenshots');
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
    // Paused: growth now starts the moment a lot has road and demand, so these cases about zones and
    // lots drive it by hand (the P-3.4 cases use __terraLots.grow, which is the real day path).
    await page.getByTestId('speed-pause').click();
    const row = await freeRow(page, 14);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 5, row.z + 3, 210, 0.34);
    await layStreet(page, row, 12);
    await page.keyboard.press('z');
    await page.getByTestId('zone-card-homes').click();
    await drag(page, await cellPoint(page, row.x + 1, row.z + 1), await cellPoint(page, row.x + 5, row.z + 3));
    await page.getByTestId('zone-card-shops').click();
    await drag(page, await cellPoint(page, row.x + 7, row.z + 1), await cellPoint(page, row.x + 9, row.z + 2));
    await page.getByTestId('zone-card-industry').click();
    await drag(page, await cellPoint(page, row.x + 1, row.z + 5), await cellPoint(page, row.x + 3, row.z + 6));
    // A day of building sites.
    await growDays(page, 1);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'docs/reviews/img/p34-sites.png' });

    // Finish them and let the people move in.
    for (let i = 0; i < 4; i += 1) await growDays(page, 1);
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'docs/reviews/img/p34-built.png' });

    await page.setViewportSize({ width: 375, height: 780 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'docs/reviews/img/p34-phone.png' });
  });
});

test.describe('Phase 3 piece P-3.5: the Buildings panel and placed buildings', () => {
  test('Y opens the Housing cards, a dragged footprint places a house, and one undo takes it back', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'classic', path: '/?quality=high' });
    await page.getByTestId('speed-pause').click();
    const row = await freeRow(page, 10);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2, 220, 0.36);
    await layStreet(page, row);

    await page.keyboard.press('y');
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'housing');
    await expect(page.getByTestId('place-card-cottage')).toBeVisible();
    // The price on the tile is the price the click charges (900 = 6 residents at 150).
    expect(await page.getByTestId('place-card-cottage').getAttribute('data-price')).toBe('900');
    await page.getByTestId('place-card-cottage').click();

    // The footprint follows the pointer, green and priced, before any click.
    const hover = await cellPoint(page, row.x + 2, row.z + 1);
    await page.mouse.move(hover.x, hover.y);
    await expect(page.getByTestId('preview-label')).toHaveAttribute('data-allowed', 'true');
    await expect(page.getByTestId('preview-label')).toContainText('6 residents');
    await expect(page.getByTestId('preview-label')).toContainText('900');

    const before = await page.evaluate(() => (window as unknown as { __terra: { world: { treasury: number } } }).__terra.world.treasury);
    await drag(page, await cellPoint(page, row.x + 2, row.z + 1), await cellPoint(page, row.x + 3, row.z + 2));
    await expect(page.getByTestId('toast')).toContainText('placed');

    const placed = await page.evaluate(() =>
      (window as unknown as {
        __terra: { world: { buildings: Array<{ placedBy: string; cardId: string | null; paid: number; x0: number; x1: number; state: string }> } };
      }).__terra.world.buildings.map((item) => ({
        placedBy: item.placedBy,
        cardId: item.cardId,
        paid: item.paid,
        width: item.x1 - item.x0 + 1,
        state: item.state,
      })),
    );
    expect(placed).toHaveLength(1);
    expect(placed[0]).toMatchObject({ placedBy: 'player', cardId: 'cottage', paid: 900, width: 2, state: 'constructing' });
    const after = await page.evaluate(() => (window as unknown as { __terra: { world: { treasury: number } } }).__terra.world.treasury);
    expect(before - after).toBe(900);

    await page.getByTestId('undo').click();
    expect(
      await page.evaluate(() => (window as unknown as { __terra: { world: { buildings: unknown[] } } }).__terra.world.buildings.length),
    ).toBe(0);
    const refunded = await page.evaluate(() => (window as unknown as { __terra: { world: { treasury: number } } }).__terra.world.treasury);
    expect(refunded).toBe(before);
    expect(errors).toEqual([]);
  });

  test('a footprint over the street is refused with its reason and places nothing', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'classic', path: '/?quality=high' });
    await page.getByTestId('speed-pause').click();
    const row = await freeRow(page, 10);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2, 220, 0.36);
    await layStreet(page, row);

    await page.keyboard.press('y');
    await page.getByTestId('place-card-cottage').click();
    // Right on the street: red, with the reason in the pill.
    const onRoad = await cellPoint(page, row.x + 4, row.z);
    await page.mouse.move(onRoad.x, onRoad.y);
    await expect(page.getByTestId('preview-label')).toHaveAttribute('data-allowed', 'false');
    expect(await page.getByTestId('preview-label').getAttribute('data-reason')).toMatch(/^msg\.place\.blocked/);

    await page.mouse.click(onRoad.x, onRoad.y);
    await expect(page.getByTestId('toast')).toContainText('Blocked');
    expect(
      await page.evaluate(() => (window as unknown as { __terra: { world: { buildings: unknown[] } } }).__terra.world.buildings.length),
    ).toBe(0);
  });

  test('P-3.5 step 3: floors, look, front and stretching a placed house', async ({ page }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'classic', path: '/?quality=high' });
    await page.getByTestId('speed-pause').click();
    const row = await freeRow(page, 10);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2, 220, 0.36);
    await layStreet(page, row);

    await page.keyboard.press('y');
    await page.getByTestId('place-card-cottage').click();

    // [ and ] set the floors, and the pill prices them before the click.
    await page.keyboard.press(']');
    await page.keyboard.press(']');
    await expect(page.getByTestId('place-floors-value')).toHaveText('3');
    const hover = await cellPoint(page, row.x + 2, row.z + 1);
    await page.mouse.move(hover.x, hover.y);
    await expect(page.getByTestId('preview-label')).toContainText('3 floors');
    await expect(page.getByTestId('preview-label')).toContainText('1,350');

    // Tab cycles the card's looks; R turns the front away from "Auto".
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('place-variant-value')).toHaveText('2/3');
    await expect(page.getByTestId('place-front')).toContainText('Auto');
    await page.keyboard.press('r');
    await expect(page.getByTestId('place-front')).not.toContainText('Auto');

    // Place it, then read the record: the plan's floors, look and front were written down.
    await drag(page, await cellPoint(page, row.x + 2, row.z + 1), await cellPoint(page, row.x + 3, row.z + 2));
    await expect(page.getByTestId('toast')).toContainText('placed');
    const built = await page.evaluate(() =>
      (window as unknown as {
        __terra: {
          world: {
            buildings: Array<{ variant: number; front: string | null; floors: number; x0: number; x1: number; capacity: number }>;
          };
        };
      }).__terra.world.buildings.map((item) => ({
        variant: item.variant,
        front: item.front,
        floors: item.floors,
        x0: item.x0,
        x1: item.x1,
        capacity: item.capacity,
      })),
    );
    expect(built).toHaveLength(1);
    expect(built[0].variant).toBe(1);
    expect(['N', 'S', 'E', 'W']).toContain(built[0].front);
    expect(built[0].floors).toBe(3);
    expect(built[0].capacity).toBe(9);
    expect(built[0].x1 - built[0].x0 + 1).toBe(2);
    // Picture for the review: the second look, the door on its front, three floors.
    await centerOn(page, row.x + 2, row.z + 1, 85, 0.62);
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'docs/reviews/img/p35-placed.png' });
    // Back to the working view before the stretch drag.
    await centerOn(page, row.x + 4, row.z + 2, 220, 0.36);
    await page.waitForTimeout(300);

    // The card is still in hand: pressing the house drags its corner out one cell.
    const spare = await page.evaluate(() => (window as unknown as { __terra: { world: { treasury: number } } }).__terra.world.treasury);
    await drag(page, await cellPoint(page, row.x + 2, row.z + 1), await cellPoint(page, row.x + 1, row.z + 1));
    await expect(page.getByTestId('toast')).toContainText('stretched');
    const stretched = await page.evaluate(() =>
      (window as unknown as {
        __terra: { world: { treasury: number; buildings: Array<{ x0: number; x1: number; capacity: number }> } };
      }).__terra.world.buildings.map((item) => ({
        width: item.x1 - item.x0 + 1,
        capacity: item.capacity,
      })),
    );
    expect(stretched[0].width).toBe(3);
    expect(stretched[0].capacity).toBeGreaterThan(built[0].capacity);
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'docs/reviews/img/p35-stretched.png' });
    const charged = await page.evaluate(() => (window as unknown as { __terra: { world: { treasury: number } } }).__terra.world.treasury);
    expect(spare - charged).toBeGreaterThan(0);

    // One undo puts the house, its cells and the money back.
    await page.getByTestId('undo').click();
    expect(
      await page.evaluate(() =>
        (window as unknown as { __terra: { world: { buildings: Array<{ x1: number; x0: number }> } } }).__terra.world.buildings.map(
          (item) => item.x1 - item.x0 + 1,
        ),
      ),
    ).toEqual([2]);

    // Finish it and look: the second look's colours and the door on the front it was given.
    await page.evaluate(() => (window as unknown as { __terraLots: { grow: (days: number) => void } }).__terraLots.grow(4));
    await centerOn(page, row.x + 2, row.z + 1, 80, 0.64);
    await page.waitForTimeout(500);
    await page.screenshot({ path: 'docs/reviews/img/p35-look.png' });
    expect(errors).toEqual([]);
  });

  test('P-3.5 step 4: a wing, a cut and moving a placed house', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'classic', path: '/?quality=high' });
    await page.getByTestId('speed-pause').click();
    const row = await freeRow(page, 10);
    if (!row) throw new Error('no free row');
    await centerOn(page, row.x + 4, row.z + 2, 220, 0.36);
    await layStreet(page, row);

    await page.keyboard.press('y');
    await page.getByTestId('place-card-cottage').click();
    await drag(page, await cellPoint(page, row.x + 2, row.z + 1), await cellPoint(page, row.x + 3, row.z + 2));
    await expect(page.getByTestId('toast')).toContainText('placed');
    const read = () =>
      page.evaluate(() =>
        (window as unknown as {
          __terra: { world: { buildings: Array<{ id: string; x0: number; z0: number; x1: number; z1: number; capacity: number }> } };
        }).__terra.world.buildings.map((item) => ({
          id: item.id,
          x0: item.x0,
          z0: item.z0,
          x1: item.x1,
          z1: item.z1,
          capacity: item.capacity,
        })),
      );
    expect((await read())[0]).toMatchObject({ x0: row.x + 2, x1: row.x + 3, z1: row.z + 2 });

    // Shift+drag outward: a wing appears on that side and is paid for.
    await page.keyboard.down('Shift');
    await drag(page, await cellPoint(page, row.x + 3, row.z + 2), await cellPoint(page, row.x + 4, row.z + 2));
    await page.keyboard.up('Shift');
    await expect(page.getByTestId('toast')).toContainText('extended');
    expect((await read())[0]).toMatchObject({ x0: row.x + 2, x1: row.x + 4 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'docs/reviews/img/p35-wing.png' });

    // Ctrl+drag inward: the wing is cut away again.
    await page.keyboard.down('Control');
    await drag(page, await cellPoint(page, row.x + 4, row.z + 1), await cellPoint(page, row.x + 3, row.z + 1));
    await page.keyboard.up('Control');
    await expect(page.getByTestId('toast')).toContainText('cut back');
    expect((await read())[0]).toMatchObject({ x0: row.x + 2, x1: row.x + 3 });

    // Move: the panel picks it up, the next click puts it down two cells away.
    await page.getByTestId('place-move').click();
    const pick = await cellPoint(page, row.x + 2, row.z + 1);
    await page.mouse.move(pick.x, pick.y);
    await expect(page.getByTestId('preview-label')).toContainText('pick it up');
    await page.mouse.click(pick.x, pick.y);
    await expect(page.getByTestId('place-move')).toHaveAttribute('aria-pressed', 'true');
    const drop = await cellPoint(page, row.x + 6, row.z + 3);
    await page.mouse.move(drop.x, drop.y);
    await expect(page.getByTestId('preview-label')).toContainText('Move');
    await page.mouse.click(drop.x, drop.y);
    await expect(page.getByTestId('toast')).toContainText('moved');
    expect((await read())[0]).toMatchObject({ x0: row.x + 6, z0: row.z + 3, x1: row.x + 7, z1: row.z + 4 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'docs/reviews/img/p35-moved.png' });

    // One undo brings it home.
    await page.getByTestId('undo').click();
    expect((await read())[0]).toMatchObject({ x0: row.x + 2, z0: row.z + 1 });
    expect(errors).toEqual([]);
  });

  test('a card the city has not earned is locked and says what unlocks it', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await startCity(page, { mode: 'classic', path: '/?quality=high' });
    await page.getByTestId('speed-pause').click();
    await page.keyboard.press('o');
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'offices');
    // A brand new city has not reached the office block's population.
    expect(await page.getByTestId('place-card-officeBlock').getAttribute('data-locked')).toBe('true');
    await expect(page.getByTestId('place-card-officeBlock')).toContainText('Unlocks at');
  });
});

test('P-3.5: the Buildings panel fits a 375 px phone and places from there', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 375, height: 780 });
  await startCity(page, { mode: 'sandbox', path: '/?quality=high' });
  await page.getByTestId('speed-pause').click();
  await openTool(page, 'industry');
  await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'industry');
  await expect(page.getByTestId('place-card-workshop')).toBeVisible();
  // The panel must not push the page sideways on a phone.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await expect(page.getByTestId('place-live')).toBeVisible();
});

test('P-3.7: a default-sized house draws its approved model, a stretched one keeps the simple shape', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await startCity(page, { mode: 'classic', path: '/?quality=high' });
  await page.getByTestId('speed-pause').click();
  const row = await freeRow(page, 10);
  if (!row) throw new Error('no free row');
  await centerOn(page, row.x + 4, row.z + 2, 220, 0.36);
  await layStreet(page, row);

  await page.keyboard.press('y');
  await page.getByTestId('place-card-cottage').click();
  await drag(page, await cellPoint(page, row.x + 2, row.z + 1), await cellPoint(page, row.x + 3, row.z + 2));
  await expect(page.getByTestId('toast')).toContainText('placed');

  // Stretch it by one cell first: a building that is not its card's default size keeps the
  // parametric shape, so the two forms can be compared before and after the undo.
  await drag(page, await cellPoint(page, row.x + 2, row.z + 1), await cellPoint(page, row.x + 1, row.z + 1));
  await expect(page.getByTestId('toast')).toContainText('stretched');
  await page.evaluate(() => (window as unknown as { __terraLots: { grow: (days: number) => void } }).__terraLots.grow(4));
  // Put the card away so its footprint ghost does not paint over the house in the picture.
  await page.keyboard.press('Escape');
  await centerOn(page, row.x + 2, row.z + 1, 62, 0.5);
  await page.mouse.move(420, 640);
  await page.waitForTimeout(4000);
  await page.screenshot({ path: 'docs/reviews/img/p37-stretched.png' });

  // One undo takes the extra cell back: the default-size cottage now draws its approved model.
  await page.getByTestId('undo').click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/reviews/img/p37-model.png' });
  const built = await page.evaluate(() =>
    (window as unknown as { __terra: { world: { buildings: Array<{ x0: number; x1: number; floors: number }> } } }).__terra.world.buildings.map(
      (item) => ({ x0: item.x0, x1: item.x1, floors: item.floors }),
    ),
  );
  expect(built).toHaveLength(1);
  expect(built[0].x1 - built[0].x0 + 1).toBe(2);
  // A cottage is two floors, and it stays that way: level-up is out of the MVP (DECISIONS 2026-11-20).
  expect(built[0].floors).toBe(2);
  expect(errors).toEqual([]);
});
