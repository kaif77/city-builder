/* eslint-disable @typescript-eslint/no-explicit-any */
import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity } from './helpers';

/** Signs and bubbles on buildings (docs/specs/building-signs.md) in the running game. */
const SHOTS = process.env.SHOTS;
const shot = async (page: Page, name: string) => {
  if (!SHOTS) return;
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
};
const VIEWS = [{ width: 1440, height: 900 }, { width: 375, height: 812 }];

/** Six homes on a street with nothing at all, and the camera over them. */
async function darkStreet(page: Page, homes = 6, apart = 1) {
  const at = await page.evaluate(({ homes, apart }) => {
    const w = (window as any).__terra.world;
    const free = (x: number, z: number) => w.inBounds(x, z) && !w.isWater(x, z) && !w.occupantAt(x, z) && !w.roadCells.has(w.cellIndex(x, z)) && w.slopePercent(x, z) < 8;
    const wide = homes * apart + 6;
    for (let dz = -30; dz < 30; dz += 1) for (let dx = -40; dx < 20; dx += 1) {
      const x0 = w.start.x + dx; const z0 = w.start.z + dz;
      let ok = true;
      for (let x = x0; x < x0 + wide && ok; x += 1) for (let z = z0; z < z0 + 6 && ok; z += 1) ok = free(x, z);
      if (!ok) continue;
      for (let x = x0; x < x0 + wide; x += 1) w.addRoadCell(x, z0 + 3);
      w.buildings = Array.from({ length: homes }, (_, i) => {
        const x = x0 + 2 + i * apart; const z = z0 + 2;
        w.addBuildingCell(x, z, 'zone.type.homes', `b${900 + i}`);
        return { id: `b${900 + i}`, typeId: 'homes', densityId: 'low', nameKey: 'zone.type.homes', x0: x, z0: z, x1: x, z1: z, cells: [{ x, z }], state: 'built', level: 1, residents: 10, jobs: 0, capacity: 10, daysLeft: 0, builtDay: 1, startedDay: 1, floors: 2, placedBy: 'player', noSewageDays: 0, styleId: 'american-hometown', paid: 0, height: 6, variant: 0 };
      });
      w.population = homes * 10;
      w.touchBuildings(); w.touchUtilities();
      return { x: x0 + 2, z: z0 + 2 };
    }
    return null;
  }, { homes, apart });
  if (!at) throw new Error('no free ground');
  return at;
}
/** The signs are loaded and the city has been looked at once: what is wrong from here on is new. */
const ready = (page: Page) => page.waitForFunction(() => (window as any).__terra?.signs?.()?.turns.first === false);
const bubble = (page: Page, sign?: string) => page.locator(`[data-testid="sign-bubble"]${sign ? `[data-sign="${sign}"]` : ''}`);
const open = async (page: Page, view: { width: number; height: number }) => {
  await page.setViewportSize(view);
  await startCity(page, { mode: 'classic', path: '/?quality=low' });
  if (view.width < 700) await page.getByTestId('tutorial-collapse').click();
  await ready(page);
};
/** Let an hour go by, so the city looks at itself. */
const hour = async (page: Page) => {
  await page.getByTestId('speed-1').click();
  await page.waitForTimeout(1500);
  await page.getByTestId('speed-pause').click();
};
const pinSpot = (page: Page, kind: string) => page.evaluate((wanted) => {
  const terra = (window as any).__terra;
  const pin = [...terra.supplyPins(), ...terra.sitePins()].find((item: any) => item.kind === wanted);
  if (!pin) return null;
  const at = terra.signs().tip(pin);
  return { x: at.x, y: at.y - at.size * 0.57 };
}, kind);

test.use({ actionTimeout: 8_000 });

for (const view of VIEWS) {
  const phone = view.width < 700;
  test.describe(`${view.width} px`, () => {
    test('a home without power says so over its roof, not at the side, and the fix button opens Utilities', async ({ page }) => {
      test.setTimeout(60_000);
      const errors = collectErrors(page);
      await open(page, view);
      const at = await darkStreet(page, 1);
      // On a phone the guide's card covers the middle, so the home stands a little lower.
      await centerOn(page, at.x - (phone ? 3 : 0), at.z - (phone ? 3 : 0), 140, 0);
      await hour(page);
      await expect(bubble(page, 'power')).toHaveCount(1);
      await expect(bubble(page, 'power')).toContainText('No power here');
      await expect(bubble(page, 'power')).toContainText('And 3 more problems here.');
      await expect(page.getByTestId('city-warning')).toHaveCount(0);
      const box = (await bubble(page, 'power').boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(view.width);
      if (phone) for (const id of ['sign-fix', 'sign-close']) expect((await page.getByTestId(id).boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await shot(page, `sign-open-${view.width}`);
      // Paused: it stays as long as the player likes. Then it closes and the sign is left.
      await page.waitForTimeout(1200);
      await expect(bubble(page)).toHaveCount(1);
      await page.getByTestId('speed-1').click();
      await expect(bubble(page)).toHaveCount(0, { timeout: 14_000 });
      expect(await pinSpot(page, 'power')).not.toBeNull();
      await shot(page, `sign-closed-${view.width}`);
      await page.getByTestId('speed-pause').click();
      // Read it again, by mouse or by finger.
      const spot = (await pinSpot(page, 'power'))!;
      if (phone) await page.evaluate(({ x, y }) => {
        const canvas = document.elementFromPoint(x, y)!;
        const at = { clientX: x, clientY: y, pointerId: 1, pointerType: 'touch', bubbles: true, button: 0, isPrimary: true };
        canvas.dispatchEvent(new PointerEvent('pointerdown', at));
        canvas.dispatchEvent(new PointerEvent('pointerup', at));
        canvas.dispatchEvent(new PointerEvent('click', at));
      }, spot);
      else { await page.mouse.move(spot.x + 60, spot.y + 60); await page.mouse.move(spot.x, spot.y, { steps: 4 }); }
      await expect(bubble(page, 'power')).toHaveAttribute('data-by', phone ? 'tap' : 'hover');
      await page.getByTestId('sign-fix').click();
      await expect(page.getByTestId('utility-card-windTurbine')).toBeVisible();
      await expect(bubble(page)).toHaveCount(0);
      expect(errors).toEqual([]);
    });

    test('far homes share a bubble, bubbles keep off panels and each other, and City talk shows the way', async ({ page }) => {
      test.setTimeout(60_000);
      const errors = collectErrors(page);
      await open(page, view);
      const at = await darkStreet(page, 6);
      await centerOn(page, at.x + 3, at.z, 900, 0);
      await hour(page);
      await expect(bubble(page).first()).toContainText('6 buildings have no power');
      await shot(page, `sign-group-${view.width}`);
      await page.getByTestId('rail-feed').click();
      const row = page.locator('[data-testid="needs-you-row"][data-warning="noPower"]');
      await expect(row).toBeVisible();
      const clear = () => page.evaluate(() => {
        const boxes = [...document.querySelectorAll('[data-testid="sign-bubble"]')].map((item) => item.getBoundingClientRect());
        const panels = [...document.querySelectorAll('.tool-panel, .left-rail, .topbar, .bottom-bar')].map((item) => item.getBoundingClientRect());
        const hit = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        return boxes.every((a, i) => !panels.some((b) => hit(a, b)) && !boxes.some((b, j) => j > i && hit(a, b)));
      });
      await expect.poll(clear).toBe(true);
      await row.getByTestId('needs-you-show').click();
      await expect(page.locator('[data-testid="sign-bubble"][data-by="show"]')).toBeVisible();
      await shot(page, `sign-show-${view.width}`);
      expect(errors).toEqual([]);
    });

    test('with a tool in hand the words wait and the preview works; an arrow points out of view and flies there', async ({ page }) => {
      test.setTimeout(60_000);
      const errors = collectErrors(page);
      await open(page, view);
      // The tool first: words that a tool cuts off do not come back.
      await page.keyboard.press('b');
      const at = await darkStreet(page, 1);
      await centerOn(page, at.x - (phone ? 3 : 0), at.z - (phone ? 3 : 0), 140, 0);
      await hour(page);
      await expect.poll(() => pinSpot(page, 'power')).not.toBeNull();
      await expect(bubble(page)).toHaveCount(0);
      if (!phone) {
        const home = await cellPoint(page, at.x, at.z);
        await page.mouse.move(home.x, home.y);
        await expect(page.getByTestId('preview-label')).toBeVisible();
      }
      // One Esc puts the tool down, and then the words come; a second one would close them.
      await page.keyboard.press('Escape');
      await page.mouse.move(4, 400);
      // On a phone the tool's panel covers the map until it is closed.
      if (phone) await page.getByTestId('panel-close').first().click();
      await expect(bubble(page, 'power')).toBeVisible();
      await centerOn(page, at.x + 60, at.z, 140, 0);
      const arrow = page.locator('[data-testid="sign-arrow"][data-sign="power"]');
      await expect(arrow).toBeVisible();
      await expect(bubble(page)).toHaveCount(0);
      await expect(page.getByTestId('sign-arrow')).toHaveCount(1);
      await shot(page, `sign-arrow-${view.width}`);
      await arrow.click();
      await expect(arrow).toHaveCount(0);
      expect(await pinSpot(page, 'power')).not.toBeNull();
      expect(errors).toEqual([]);
    });
  });
}

test.describe('what else can happen', () => {
  test('bulldoze, undo and redo take the sign away and back; a saved city opens with signs and without words', async ({ page }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await open(page, VIEWS[0]);
    const at = await darkStreet(page, 1);
    await centerOn(page, at.x, at.z, 140, 0);
    await expect(bubble(page, 'power')).toBeVisible();
    await page.getByTestId('sign-close').click();
    const sign = async () => (await pinSpot(page, 'power')) !== null;
    await page.keyboard.press('b');
    const home = await cellPoint(page, at.x, at.z);
    await page.mouse.move(home.x - 5, home.y);
    await page.mouse.move(home.x, home.y);
    await page.waitForTimeout(300);
    await page.mouse.click(home.x, home.y);
    await expect.poll(sign).toBe(false);
    await page.keyboard.press('ControlOrMeta+z');
    await expect.poll(sign).toBe(true);
    await page.getByRole('button', { name: 'Redo', exact: true }).click();
    await expect.poll(sign).toBe(false);
    await page.keyboard.press('ControlOrMeta+z');
    await expect.poll(sign).toBe(true);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    // Paused: with the clock running the city changes after the save, and the menu rightly asks to save again.
    await page.getByTestId('speed-pause').click();
    await page.getByTestId('save-button').click();
    await expect(page.locator('.toast')).toContainText('Saved');
    await page.getByTestId('menu-button').click();
    await page.getByTestId('pause-main-menu').click();
    await page.getByTestId('title-continue').click();
    await expect(page.getByTestId('game-screen')).toBeVisible({ timeout: 20_000 });
    await ready(page);
    await centerOn(page, at.x, at.z, 140, 0);
    await expect.poll(sign).toBe(true);
    await page.waitForTimeout(1500);
    await expect(bubble(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('photo mode and Walk hide it all, reduced motion shows it without movement', async ({ page }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, VIEWS[0]);
    const at = await darkStreet(page, 1);
    await centerOn(page, at.x, at.z, 140, 0);
    await expect(bubble(page, 'power')).toBeVisible();
    expect(await bubble(page, 'power').evaluate((item) => parseFloat(getComputedStyle(item).animationDuration) || 0)).toBeLessThan(0.02);
    await page.keyboard.press('Shift+P');
    await expect(page.getByTestId('photo-mode')).toBeVisible();
    await expect(page.getByTestId('sign-layer')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('photo-mode')).toHaveCount(0);
    await expect(page.getByTestId('sign-layer')).toHaveCount(1);
    await page.getByRole('button', { name: 'Walk', exact: true }).click();
    await expect(page.getByTestId('sign-layer')).toHaveCount(0);
    await expect(bubble(page)).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

test.describe('without the part that draws the words', () => {
  // The offline copy would hand it over all the same.
  test.use({ serviceWorkers: 'block' });
  test('when the words cannot be loaded, the message stands at the side as before', async ({ page }) => {
    test.setTimeout(60_000);
    await page.route(/assets\/signs-.*\.js/, (route) => route.abort());
    await page.setViewportSize(VIEWS[0]);
    await startCity(page, { mode: 'classic', path: '/?quality=low' });
    await darkStreet(page, 6);
    await hour(page);
    await expect(page.locator('[data-testid="city-warning"][data-warning="noPower"]')).toContainText('6');
    await expect(bubble(page)).toHaveCount(0);
    expect(await page.evaluate(() => (window as any).__terra.supplyPins().length)).toBeGreaterThan(0);
  });
});
