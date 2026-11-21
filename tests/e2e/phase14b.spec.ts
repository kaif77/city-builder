import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './helpers';

/**
 * Phase 14B — the map editor (map-editor.md §17, the browser row).
 *
 * Menu → editor → paint a hill and dig a pond → add a road edge → move the start → the checklist turns
 * green → Save → Test play loads the map → back → the wizard's Custom list has it and a city starts on it.
 * The editor hands out its own cell-to-screen mapping (`window.__editor`), so a click lands on a real cell.
 */

interface EditorHook {
  size: number;
  project: (x: number, z: number) => { x: number; y: number };
  heightAt: (x: number, z: number) => number;
  waterAt: (x: number, z: number) => number;
  start: () => { x: number; z: number };
}

async function editorReady(page: Page) {
  await page.waitForFunction(() => Boolean((window as unknown as { __editor?: unknown }).__editor));
}

function point(page: Page, x: number, z: number) {
  return page.evaluate(
    ([cx, cz]) => (window as unknown as { __editor: EditorHook }).__editor.project(cx, cz),
    [x, z],
  );
}

function heightAt(page: Page, x: number, z: number) {
  return page.evaluate(
    ([cx, cz]) => (window as unknown as { __editor: EditorHook }).__editor.heightAt(cx, cz),
    [x, z],
  );
}

function waterAt(page: Page, x: number, z: number) {
  return page.evaluate(
    ([cx, cz]) => (window as unknown as { __editor: EditorHook }).__editor.waterAt(cx, cz),
    [x, z],
  );
}

function startAt(page: Page) {
  return page.evaluate(() => (window as unknown as { __editor: EditorHook }).__editor.start());
}

async function clickCell(page: Page, x: number, z: number) {
  const at = await point(page, x, z);
  await page.mouse.click(at.x, at.y);
  await page.waitForTimeout(80);
}

/**
 * A held stroke with the armed tool, the way a player paints. A brush tool changes nothing on the
 * press itself: the scene ticks the stroke while the button is held (90 ms a tick), so the hold is
 * what makes Ground and Raise move.
 */
async function strokeCell(page: Page, x: number, z: number) {
  const at = await point(page, x, z);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.waitForTimeout(200);
  await page.mouse.move(at.x + 8, at.y + 4, { steps: 4 });
  await page.waitForTimeout(300);
  await page.mouse.up();
  await page.waitForTimeout(120);
}

test.describe('Phase 14B — the map editor', () => {
  test('draws a map, tests it, saves it and starts a city on it', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);

    await page.goto('/');
    await page.getByTestId('map-editor-open').click();
    await expect(page.getByTestId('map-editor')).toBeVisible();
    // A blank map still needs its edge road, so Test play is shut.
    await expect(page.getByTestId('checklist-edge')).toHaveAttribute('data-ok', 'false');
    await expect(page.getByTestId('editor-test-play')).toBeDisabled();
    await editorReady(page);

    // The name is the map's own text, typed in Details.
    await page.getByTestId('editor-details-open').click();
    await page.getByTestId('editor-name').fill('Harbour Hills');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('checklist-name')).toHaveAttribute('data-ok', 'true');

    // Raise tool (armed on open): a hill above the middle.
    const flat = await heightAt(page, 60, 60);
    await strokeCell(page, 60, 60);
    expect(await heightAt(page, 60, 60)).toBeGreaterThan(flat + 0.2);

    // Pond tool: dig water, undo it, redo it.
    await page.getByTestId('editor-tool-pond').click();
    await strokeCell(page, 44, 44);
    await expect.poll(() => waterAt(page, 44, 44)).toBeGreaterThan(0);
    await page.getByTestId('editor-undo').click();
    // Dry ground stores no water at all (`-Infinity`), which is how the engine marks a dry cell.
    await expect.poll(() => waterAt(page, 44, 44)).toBe(-Infinity);
    await page.getByTestId('editor-redo').click();
    await expect.poll(() => waterAt(page, 44, 44)).toBeGreaterThan(0);

    // A road link on the west border, clicked where the map's own edge sits.
    await page.getByTestId('edge-road').click();
    await clickCell(page, 0, 64);
    await expect(page.getByTestId('checklist-edge')).toHaveAttribute('data-ok', 'true');

    // The start marker: refused on the pond, then moved onto dry ground.
    await page.getByTestId('edge-start').click();
    await clickCell(page, 44, 44);
    await expect(page.getByTestId('editor-message')).toHaveText('Put the start marker on dry, gentle ground.');
    await clickCell(page, 70, 62);
    await expect.poll(() => startAt(page)).toEqual({ x: 70, z: 62 });
    await expect(page.getByTestId('editor-test-play')).toBeEnabled();

    // Save keeps it in the player's own map list.
    await page.getByTestId('editor-save').click();
    await expect(page.getByTestId('editor-toast')).toHaveText('Map saved');

    // Test play: a throwaway Sandbox city from the map's own arrays.
    await page.getByTestId('editor-test-play').click();
    await expect(page.getByTestId('game-screen')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('test-play-bar')).toContainText('Nothing here is saved');
    const tested = await page.evaluate(() => {
      const world = (window as unknown as { __terra: { world: { size: number; customMap?: { name: string }; treasury: number | null } } }).__terra.world;
      return { size: world.size, map: world.customMap?.name, money: world.treasury };
    });
    expect(tested).toEqual({ size: 128, map: 'Harbour Hills', money: null });

    await page.getByTestId('test-play-back').click();
    await expect(page.getByTestId('map-editor')).toBeVisible();
    await expect(page.locator('.editor-map-name')).toHaveText('Harbour Hills');
    await expect(page.getByTestId('editor-test-play')).toBeEnabled();

    await page.getByTestId('editor-back').click();
    await expect(page.getByTestId('title-screen')).toBeVisible();

    // The wizard's Custom section reads the library, and the city starts on the map.
    await page.getByTestId('new-city').click();
    await expect(page.getByTestId('wizard')).toHaveAttribute('data-step', '1');
    const custom = page.getByTestId('wizard-custom');
    await expect(custom).toBeVisible();
    await custom.locator('[data-testid^="custom-map-"]').first().click();
    await expect(page.getByTestId('custom-map-feature')).toBeVisible();
    await expect(page.getByTestId('selected-map-name').first()).toHaveText('Harbour Hills');
    await page.getByTestId('wizard-next').click();
    await expect(page.getByTestId('wizard')).toHaveAttribute('data-step', '2');
    // A custom map brings its own one size: no second choice is offered.
    await expect(page.getByTestId('size-256')).toHaveCount(0);
    await page.getByTestId('city-name-input').fill('Harbour City');
    await page.getByTestId('wizard-next').click();
    await expect(page.getByTestId('wizard')).toHaveAttribute('data-step', '3');
    await page.getByTestId('wizard-build').click();
    await expect(page.getByTestId('game-screen')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('city-canvas')).toBeVisible();
    const city = await page.evaluate(() => {
      const world = (window as unknown as { __terra: { world: { size: number; customMap?: { name: string }; treasury: number | null } } }).__terra.world;
      return { size: world.size, map: world.customMap?.name, money: world.treasury };
    });
    expect(city).toEqual({ size: 128, map: 'Harbour Hills', money: 100_000 });

    // §21: a city turns its own ground into a map from the pause menu.
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('pause-menu')).toBeVisible();
    await page.getByTestId('pause-make-map').click();
    await expect(page.getByTestId('map-editor')).toBeVisible();
    // The derived map is named after the city and carries no money, roads or buildings.
    await expect(page.locator('.editor-map-name')).toHaveText('Harbour City');
    expect(errors).toEqual([]);
  });

  test('the library opens a saved map again and deletes it after asking', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors = collectErrors(page);

    await page.goto('/');
    await page.getByTestId('map-editor-open').click();
    await expect(page.getByTestId('map-editor')).toBeVisible();
    await editorReady(page);
    await page.getByTestId('editor-details-open').click();
    await page.getByTestId('editor-name').fill('Library Hills');
    await page.keyboard.press('Escape');
    await page.getByTestId('edge-road').click();
    await clickCell(page, 0, 64);
    await expect(page.getByTestId('checklist-edge')).toHaveAttribute('data-ok', 'true');
    await page.getByTestId('editor-save').click();
    await expect(page.getByTestId('editor-toast')).toHaveText('Map saved');
    await page.getByTestId('editor-back').click();
    await expect(page.getByTestId('title-screen')).toBeVisible();

    // The library reopens it exactly as it was saved.
    await page.getByTestId('map-library-open').click();
    await expect(page.getByTestId('map-library')).toBeVisible();
    await expect(page.getByTestId('map-card-name')).toHaveText('Library Hills');
    await page.getByTestId('map-open').click();
    await expect(page.getByTestId('map-editor')).toBeVisible();
    await expect(page.locator('.editor-map-name')).toHaveText('Library Hills');
    await page.getByTestId('editor-back').click();
    await expect(page.getByTestId('title-screen')).toBeVisible();

    // Deleting asks first (§3) and then the list is empty again.
    await page.getByTestId('map-library-open').click();
    await expect(page.getByTestId('map-card')).toHaveCount(1);
    await page.getByTestId('map-delete').click();
    await expect(page.getByTestId('map-delete-confirm')).toContainText('Delete Library Hills?');
    await page.getByTestId('map-delete-yes').click();
    await expect(page.getByTestId('map-library-empty')).toBeVisible();
    await expect(page.getByTestId('map-library-message')).toHaveText('Map deleted');
    expect(errors).toEqual([]);
  });

  test('the editor and a test play fit 375 px', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    const errors = collectErrors(page);

    await page.goto('/');
    await page.getByTestId('map-editor-open').click();
    await expect(page.getByTestId('map-editor')).toBeVisible();
    const box = await page.getByTestId('map-editor').boundingBox();
    expect(Math.round(box?.width ?? 0)).toBeLessThanOrEqual(375);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    await editorReady(page);

    // The narrow map area still paints.
    const flat = await heightAt(page, 60, 60);
    await strokeCell(page, 60, 60);
    expect(await heightAt(page, 60, 60)).toBeGreaterThan(flat + 0.2);

    await page.getByTestId('edge-road').click();
    await clickCell(page, 0, 64);
    await expect(page.getByTestId('checklist-edge')).toHaveAttribute('data-ok', 'true');
    await expect(page.getByTestId('checklist-start')).toHaveAttribute('data-ok', 'true');

    await page.getByTestId('editor-test-play').click();
    await expect(page.getByTestId('game-screen')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByTestId('test-play-bar')).toBeVisible();
    await page.getByTestId('test-play-back').click();
    await expect(page.getByTestId('map-editor')).toBeVisible();

    // The library fits the phone width too.
    await page.getByTestId('editor-back').click();
    await expect(page.getByTestId('title-screen')).toBeVisible();
    await page.getByTestId('map-library-open').click();
    await expect(page.getByTestId('map-library')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    await page.getByTestId('map-library-back').click();
    expect(errors).toEqual([]);
  });
});
