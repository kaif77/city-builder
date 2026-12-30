import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, cornerHeight, openTerrain, startCity } from './helpers';

const terrain = JSON.parse(readFileSync(new URL('../../src/data/terrain.json', import.meta.url), 'utf8')) as {
  tools: Array<{ id: string; shape: string; locked?: boolean }>;
};

type Terra = {
  world: {
    scenery: Array<{ id: string; x: number; z: number; w: number; d: number; removed?: boolean }>;
    start: { x: number; z: number };
    treasury: number | null;
    isWater: (x: number, z: number) => boolean;
    size: number;
  };
};

type PondWorld = {
  start: { x: number; z: number };
  cellHeight: (x: number, z: number) => number;
  setCornerHeight: (x: number, z: number, value: number) => void;
  setWaterLevel: (x: number, z: number, level: number) => void;
  markCellsDirty: (cells: Array<{ x: number; z: number }>) => void;
  touch: () => number;
};

async function sceneryCell(page: Page) {
  return page.evaluate(() => {
    const world = (window as unknown as { __terra: Terra }).__terra.world;
    const item = world.scenery.find((entry) => entry.w === 2 && entry.d === 2) ?? world.scenery[0];
    return { x: item.x, z: item.z, w: item.w, d: item.d };
  });
}

async function hoverCell(page: Page, x: number, z: number) {
  const point = await cellPoint(page, x, z);
  await page.mouse.move(point.x - 3, point.y - 3);
  await page.mouse.move(point.x, point.y);
  await expect(page.getByTestId('preview-label')).toBeVisible();
  return page.getByTestId('preview-label');
}

async function money(page: Page): Promise<number | null> {
  return page.evaluate(() => (window as unknown as { __terra: Terra }).__terra.world.treasury);
}

test.describe('New City wizard', () => {
  test('three steps, validation, back, loading text and the HUD', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/');
    await page.getByTestId('new-city').click();
    await expect(page.getByTestId('wizard')).toHaveAttribute('data-step', '1');
    for (const id of ['green-valley', 'tea-slopes', 'coral-bay', 'twin-lakes']) {
      await expect(page.getByTestId(`map-${id}`)).toBeVisible();
    }
    // Arrow keys change the map.
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('map-tea-slopes')).toHaveAttribute('aria-selected', 'true');
    await page.getByTestId('map-twin-lakes').click();
    await expect(page.getByTestId('selected-map-name')).toHaveText('Twin Lakes');
    await page.getByTestId('wizard-next').click();

    // Step 2: sizes the map offers only (Twin Lakes has no 384).
    await expect(page.getByTestId('size-128')).toBeVisible();
    await expect(page.getByTestId('size-256')).toBeVisible();
    await expect(page.getByTestId('size-384')).toHaveCount(0);
    await expect(page.getByTestId('style-american-hometown')).toHaveAttribute('aria-pressed', 'true');

    const name = page.getByTestId('city-name-input');
    await expect(name).not.toHaveValue('');
    await name.fill('');
    await page.getByTestId('wizard-next').click();
    await expect(page.getByTestId('wizard-error')).toHaveText('Give your city a name.');
    await name.fill('x'.repeat(33));
    await page.getByTestId('wizard-next').click();
    await expect(page.getByTestId('wizard-error')).toHaveText('That name is too long (32 letters max).');
    await name.fill('Maple Bend');
    await page.getByTestId('mode-tough').click();
    await page.getByTestId('wizard-next').click();

    // Step 3: summary, then Back and forward again.
    await expect(page.getByTestId('summary-name')).toHaveText('Maple Bend');
    await expect(page.getByTestId('summary-money')).toContainText('55,000');
    await page.getByTestId('wizard-back').click();
    await expect(page.getByTestId('wizard')).toHaveAttribute('data-step', '2');
    await expect(page.getByTestId('city-name-input')).toHaveValue('Maple Bend');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('wizard')).toHaveAttribute('data-step', '3');
    await page.getByTestId('wizard-build').click();

    await expect(page.getByTestId('loading-screen')).toBeVisible();
    await expect(page.getByTestId('loading-tip')).not.toBeEmpty();
    await expect(page.getByTestId('game-screen')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('city-name')).toHaveText('Maple Bend');
    await expect(page.getByTestId('year')).toHaveText('1 Mar 1950');
    await expect(page.getByTestId('money-value')).toContainText('55,000');
    await expect(page.getByTestId('population-value')).toHaveText('0 people');
    // Phase 5: an empty city has no mood to average, so the HUD shows a dash, not a number.
    await expect(page.getByTestId('approval-value')).toHaveText('No mood yet');
    expect(errors).toEqual([]);
  });

  test('Esc on step 1 goes back to the title screen', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('new-city').click();
    await expect(page.getByTestId('wizard')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('title-screen')).toBeVisible();
  });

  test('full browser storage blocks Build here with a message and makes no city', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'storage', {
        value: { estimate: async () => ({ usage: 100, quota: 100 }) },
      });
    });
    await page.goto('/');
    await page.getByTestId('new-city').click();
    await page.getByTestId('wizard-next').click();
    await page.getByTestId('wizard-next').click();
    await page.getByTestId('wizard-build').click();
    await expect(page.getByTestId('wizard-error')).toHaveText(
      'Your browser storage is full. Delete or export a city first.',
    );
    await expect(page.getByTestId('loading-screen')).toHaveCount(0);
  });

  test('Sandbox shows unlimited money and every map loads', async ({ page }) => {
    test.setTimeout(90_000); // walks through every tool / map
    for (const map of ['tea-slopes', 'coral-bay', 'twin-lakes']) {
      const errors = collectErrors(page);
      await startCity(page, { map, mode: 'sandbox' });
      await expect(page.getByTestId('money-value')).toHaveText('No limit');
      expect(errors).toEqual([]);
    }
  });

  test('New City with unsaved changes asks to save first', async ({ page }) => {
    await startCity(page);
    await openTerrain(page);
    await page.getByTestId('terrain-tool-raise').click();
    const start = await page.evaluate(() => (window as unknown as { __terra: Terra }).__terra.world.start);
    await centerOn(page, start.x + 6, start.z + 6);
    const point = await cellPoint(page, start.x + 6, start.z + 6);
    await page.mouse.move(point.x, point.y);
    await page.mouse.down();
    await page.waitForTimeout(400);
    await page.mouse.up();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('pause-menu')).toBeVisible();
    await page.getByRole('button', { name: 'New city' }).click();
    await expect(page.getByTestId('unsaved-prompt')).toBeVisible();
    await expect(page.getByTestId('unsaved-prompt')).toContainText('Save your city first?');
    await page.getByTestId('unsaved-cancel').click();
    await expect(page.getByTestId('unsaved-prompt')).toHaveCount(0);
    await page.getByRole('button', { name: 'New city' }).click();
    await page.getByTestId('unsaved-discard').click();
    await expect(page.getByTestId('wizard')).toBeVisible();
  });
});

test.describe('Terrain tools', () => {
  test('every terrain tool arms from its panel and shows a green preview before any click', async ({ page }) => {
    test.setTimeout(90_000); // walks through every tool / map
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', map: 'coral-bay' });
    await openTerrain(page);
    const start = await page.evaluate(() => (window as unknown as { __terra: Terra }).__terra.world.start);
    // A small inland pond for Fill water (the sea itself cannot be drained).
    const pond = await page.evaluate(() => {
      const world = (window as unknown as { __terra: { world: PondWorld } }).__terra.world;
      const x = world.start.x - 12;
      const z = world.start.z - 12;
      const level = world.cellHeight(x, z) - 0.5;
      for (let dz = 0; dz <= 1; dz += 1) for (let dx = 0; dx <= 1; dx += 1) world.setCornerHeight(x + dx, z + dz, level - 2);
      world.setWaterLevel(x, z, level);
      world.markCellsDirty([{ x, z }]);
      world.touch();
      return { x, z };
    });
    const sea = await page.evaluate(() => {
      const world = (window as unknown as { __terra: Terra }).__terra.world;
      for (let z = 0; z < world.size; z += 1) {
        const x = Math.floor(world.size / 2);
        if (world.isWater(x, z) && !world.isWater(x, z + 1)) return { x, z: z - 2 };
      }
      return { x: 0, z: 0 };
    });
    for (const tool of terrain.tools) {
      await page.getByTestId(`terrain-tool-${tool.id}`).click();
      await expect(page.getByTestId(`terrain-tool-${tool.id}`)).toHaveAttribute('aria-pressed', 'true');
      const target = tool.id === 'fill-water' ? pond : { x: start.x + 10, z: start.z + 10 };
      await centerOn(page, target.x, target.z);
      const label = await hoverCell(page, target.x, target.z);
      await expect(label, tool.id).toHaveAttribute('data-allowed', 'true');
      await expect(page.getByTestId('terrain-live')).not.toBeEmpty();
      const text = (await label.textContent()) ?? '';
      expect(text).not.toContain('{');
      expect(text).not.toContain('terrain.');
    }
    // Fill water over the sea is red: the sea can't be drained (bug hunt B-03).
    await page.getByTestId('terrain-tool-fill-water').click();
    await centerOn(page, sea.x, sea.z);
    const seaLabel = await hoverCell(page, sea.x, sea.z);
    await expect(seaLabel).toHaveAttribute('data-allowed', 'false');
    await expect(seaLabel).toContainText("can't be drained");
    expect(errors).toEqual([]);
  });

  test('every terrain tool shows a red, hatched preview with a reason where it is not allowed', async ({ page }) => {
    test.setTimeout(90_000); // walks through every tool / map
    await startCity(page, { mode: 'classic' });
    await openTerrain(page);
    await page.getByTestId('brush-S').click();
    const shed = await sceneryCell(page);
    await centerOn(page, shed.x + 1, shed.z + 1);
    for (const tool of terrain.tools) {
      const button = page.getByTestId(`terrain-tool-${tool.id}`);
      if (tool.locked) {
        // Locked below 500 residents in Classic: the card says so and will not arm.
        await expect(button).toHaveAttribute('data-locked', 'true');
        await button.click();
        await expect(page.getByTestId('toast')).toHaveText('Unlocks at 500 residents.');
        await expect(button).toHaveAttribute('aria-pressed', 'false');
        continue;
      }
      await button.click();
      // Fill water on dry ground has nothing to fill; everything else is held by the building.
      const label = await hoverCell(page, shed.x + (shed.w > 1 ? 1 : 0), shed.z + (shed.d > 1 ? 1 : 0));
      await expect(label, tool.id).toHaveAttribute('data-allowed', 'false');
      const reason = await label.getAttribute('data-reason');
      expect(['msg.terrain.heldBy', 'msg.terrain.noWater'], tool.id).toContain(reason);
      const text = (await label.textContent()) ?? '';
      expect(text.length).toBeGreaterThan(5);
      expect(text).not.toContain('scenery.');
    }
  });

  test('a real Raise stroke lifts the ground, charges money, and Undo restores both', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page);
    await openTerrain(page);
    await page.getByTestId('terrain-tool-raise').click();
    await page.getByTestId('brush-L').click();
    const start = await page.evaluate(() => (window as unknown as { __terra: Terra }).__terra.world.start);
    const cell = { x: start.x + 8, z: start.z + 8 };
    await centerOn(page, cell.x, cell.z);
    const before = await cornerHeight(page, cell.x, cell.z);
    const moneyBefore = await money(page);
    const point = await cellPoint(page, cell.x, cell.z);
    await page.mouse.move(point.x, point.y);
    await expect(page.getByTestId('preview-label')).toHaveAttribute('data-allowed', 'true');
    await expect(page.getByTestId('preview-label')).toContainText('Raise +');
    await page.mouse.down();
    await page.waitForTimeout(1000);
    await page.mouse.up();
    const after = await cornerHeight(page, cell.x, cell.z);
    expect(after).toBeGreaterThan(before + 0.5);
    const spent = (moneyBefore as number) - ((await money(page)) as number);
    expect(spent).toBeGreaterThan(0);
    await expect(page.getByTestId('undo')).toBeEnabled();

    await page.getByTestId('undo').click();
    expect(await cornerHeight(page, cell.x, cell.z)).toBeCloseTo(before, 4);
    expect(await money(page)).toBe(moneyBefore);
    await page.getByTestId('redo').click();
    expect(await cornerHeight(page, cell.x, cell.z)).toBeCloseTo(after, 4);
    expect(errors).toEqual([]);
  });

  test('a real Lower stroke digs down; Esc mid-drag keeps the work as one undo step', async ({ page }) => {
    await startCity(page);
    await openTerrain(page);
    await page.getByTestId('terrain-tool-lower').click();
    const start = await page.evaluate(() => (window as unknown as { __terra: Terra }).__terra.world.start);
    const cell = { x: start.x - 8, z: start.z + 6 };
    await centerOn(page, cell.x, cell.z);
    const before = await cornerHeight(page, cell.x, cell.z);
    const point = await cellPoint(page, cell.x, cell.z);
    await page.mouse.move(point.x, point.y);
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(page.getByTestId('terrain-tool-lower')).toHaveAttribute('aria-pressed', 'false');
    const dug = await cornerHeight(page, cell.x, cell.z);
    expect(dug).toBeLessThan(before - 0.3);
    await page.keyboard.press('Control+z');
    expect(await cornerHeight(page, cell.x, cell.z)).toBeCloseTo(before, 4);
  });

  test('brush keys, strength keys and the panel controls change the brush', async ({ page }) => {
    await startCity(page);
    await openTerrain(page);
    await page.getByTestId('terrain-tool-raise').click();
    await expect(page.getByTestId('brush-M')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press(']');
    await expect(page.getByTestId('brush-L')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('[');
    await page.keyboard.press('[');
    await expect(page.getByTestId('brush-S')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Shift+BracketRight');
    await expect(page.getByTestId('brush-strength-value')).toHaveText('55%');
    await page.keyboard.press('Shift+BracketLeft');
    await page.keyboard.press('Shift+BracketLeft');
    await expect(page.getByTestId('brush-strength-value')).toHaveText('45%');
    await page.getByTestId('brush-hard').click();
    await expect(page.getByTestId('brush-hard')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('terrain-tool-canal').click();
    await page.getByTestId('canal-width-2').click();
    await expect(page.getByTestId('canal-width-2')).toHaveAttribute('aria-pressed', 'true');
  });

  test('Shift+\\ toggles the elevation view', async ({ page }) => {
    await startCity(page);
    await page.keyboard.press('Shift+Backslash');
    await expect(page.getByTestId('elevation-badge')).toBeVisible();
    await expect(page.getByTestId('game-screen')).toHaveAttribute('data-elevation', 'true');
    await page.keyboard.press('Shift+Backslash');
    await expect(page.getByTestId('elevation-badge')).toHaveCount(0);
  });
});

test.describe('Camera', () => {
  type Rig = { rig: { targetX: number; targetZ: number; zoom: number; tilt: number } };
  const rig = (page: Page) => page.evaluate(() => ({ ...(window as unknown as { __terra: Rig }).__terra.rig }));

  test('Home flies back to the start; zoom and tilt stay inside the limits', async ({ page }) => {
    await startCity(page, { map: 'tea-slopes' });
    const home = await rig(page);
    await page.keyboard.down('w');
    await page.waitForTimeout(500);
    await page.keyboard.up('w');
    const moved = await rig(page);
    expect(Math.hypot(moved.targetX - home.targetX, moved.targetZ - home.targetZ)).toBeGreaterThan(20);
    await page.keyboard.press('Home');
    const back = await rig(page);
    expect(back.targetX).toBeCloseTo(home.targetX, 0);
    expect(back.targetZ).toBeCloseTo(home.targetZ, 0);

    const canvas = page.locator('[data-testid="city-canvas"] canvas');
    const box = await canvas.boundingBox();
    if (!box) throw new Error('no canvas');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    for (let i = 0; i < 30; i += 1) await page.mouse.wheel(0, -400);
    expect((await rig(page)).zoom).toBeGreaterThanOrEqual(20);
    for (let i = 0; i < 40; i += 1) await page.mouse.wheel(0, 600);
    expect((await rig(page)).zoom).toBeLessThanOrEqual(1200);
  });

  test('the camera never goes under the ground', async ({ page }) => {
    await startCity(page, { map: 'tea-slopes' });
    const results = await page.evaluate(() => {
      const terra = (window as unknown as {
        __terra: {
          rig: { tilt: number; zoom: number; yaw: number };
          center: (x: number, z: number, zoom?: number) => void;
          camera: () => { x: number; y: number; z: number };
          ground: (x: number, z: number) => number;
          world: { size: number };
        };
      }).__terra;
      const out: number[] = [];
      for (let i = 0; i < 12; i += 1) {
        terra.rig.tilt = 15;
        terra.rig.yaw = i * 0.5;
        terra.center((i * 37) % terra.world.size, (i * 53) % terra.world.size, 20);
        const camera = terra.camera();
        out.push(camera.y - terra.ground(camera.x, camera.z));
      }
      return out;
    });
    for (const gap of results) expect(gap).toBeGreaterThanOrEqual(2);
  });
});
