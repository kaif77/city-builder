import { expect, type Page } from '@playwright/test';

export interface CityOptions {
  map?: string;
  mode?: 'sandbox' | 'classic' | 'tough';
  name?: string;
  size?: number;
  /** Start URL, e.g. '/?quality=high' for review screenshots. */
  path?: string;
}

/** Title → New City wizard (3 steps) → loading → game. */
export async function startCity(page: Page, options: CityOptions = {}) {
  await page.goto(options.path ?? '/');
  await page.getByTestId('new-city').click();
  await expect(page.getByTestId('wizard')).toHaveAttribute('data-step', '1');
  if (options.map) await page.getByTestId(`map-${options.map}`).click();
  await page.getByTestId('wizard-next').click();
  await expect(page.getByTestId('wizard')).toHaveAttribute('data-step', '2');
  if (options.name !== undefined) await page.getByTestId('city-name-input').fill(options.name);
  if (options.size) await page.getByTestId(`size-${options.size}`).click();
  if (options.mode) await page.getByTestId(`mode-${options.mode}`).click();
  await page.getByTestId('wizard-next').click();
  await expect(page.getByTestId('wizard')).toHaveAttribute('data-step', '3');
  await page.getByTestId('wizard-build').click();
  await expect(page.getByTestId('game-screen')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('[data-testid="city-canvas"] canvas')).toBeVisible();
  // Let the first frames draw the chunks.
  await page.waitForFunction(() => Boolean((window as unknown as { __terra?: unknown }).__terra));
}

/** Screen position of the centre of a map cell (uses the scene's debug hook). */
export async function cellPoint(page: Page, x: number, z: number) {
  return page.evaluate(
    ([cx, cz]) => (window as unknown as { __terra: { project: (x: number, z: number) => { x: number; y: number } } }).__terra.project(cx, cz),
    [x + 0.5, z + 0.5],
  );
}

/** Point the camera at a cell, shown in the upper part of the view (clear of the tool panel). */
export async function centerOn(page: Page, x: number, z: number, zoom = 260, lift = 0.3) {
  await page.evaluate(
    ([cx, cz, distance, up]) =>
      (window as unknown as { __terra: { center: (x: number, z: number, zoom?: number, lift?: number) => void } }).__terra.center(
        cx,
        cz,
        distance,
        up,
      ),
    [x + 0.5, z + 0.5, zoom, lift],
  );
  await page.waitForTimeout(100);
}

export async function cornerHeight(page: Page, x: number, z: number): Promise<number> {
  return page.evaluate(
    ([cx, cz]) =>
      (window as unknown as { __terra: { world: { cornerHeight: (x: number, z: number) => number } } }).__terra.world.cornerHeight(cx, cz),
    [x, z],
  );
}

export async function openTerrain(page: Page) {
  if ((await page.locator('[data-panel="terrain"]').count()) === 0) {
    await page.locator('[data-category="terrain"]').click();
  }
  await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'terrain');
}

export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}
