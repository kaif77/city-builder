import { expect, type Page } from '@playwright/test';

export interface CityOptions {
  /** Leave the clock as a new city has it: standing still until something is built. */
  waiting?: boolean;
  map?: string;
  mode?: 'sandbox' | 'classic' | 'tough';
  name?: string;
  size?: number;
  /** Start URL, e.g. '/?quality=high' for review screenshots. */
  path?: string;
  /**
   * Leave the road a new city starts with (C-2.6) on the map. Cases written before that piece expect an
   * empty city, so by default `startCity` takes the starting road away again.
   */
  keepStartingRoad?: boolean;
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
  // A new city waits for its first building (play-test 1). These tests are about a running city, unless they say so.
  if (!options.waiting) await page.getByTestId('speed-1').click();
  // Let the first frames draw the chunks.
  await page.waitForFunction(() => Boolean((window as unknown as { __terra?: unknown }).__terra));
  // Record the city's own roads (C-2.6: a new city starts with one from the map's entrance), so a
  // test can count the roads IT drew without knowing how many the map brought.
  await page.evaluate(() => {
    const hook = window as unknown as { __terra: { world: { roads: { edges: Map<string, unknown> } }; testBaselineEdges?: string[] } };
    hook.testBaselineEdges = [...hook.__terra.world.roads.edges.keys()];
  });
  // Older cases were written against an empty map, so take the starting road away unless asked to keep
  // it: one graph edit, the same kind a bulldoze makes, with no undo record and no money moved.
  if (!options.keepStartingRoad) {
    await page.evaluate(() => {
      const hook = window as unknown as {
        __terra: {
          world: {
            roads: {
              edges: Map<string, unknown>;
              nodes: Map<string, unknown>;
              apply: (change: { addNodes: unknown[]; removeNodes: unknown[]; addEdges: unknown[]; removeEdges: unknown[] }) => void;
            };
          };
        };
        testBaselineEdges?: string[];
      };
      const roads = hook.__terra.world.roads;
      if (roads.edges.size > 0) {
        roads.apply({
          addNodes: [],
          removeNodes: [...roads.nodes.values()],
          addEdges: [],
          removeEdges: [...roads.edges.values()],
        });
      }
      hook.testBaselineEdges = [];
    });
    await page.waitForTimeout(120);
  }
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

/** On a short window a card panel folds to its header once a card is picked; open it to read its list. */
export async function unfoldPanel(page: Page) {
  if ((await page.locator('[data-testid="tool-panel"].folded').count()) > 0) await page.getByTestId('panel-fold').click();
  const list = page.locator('[data-testid="service-list-toggle"][aria-expanded="false"]');
  if ((await list.count()) > 0) await list.click();
}

/** Close the message on screen: news waits behind it, and while the game is paused its reading time stands still. */
export async function closeToast(page: Page) {
  const close = page.getByTestId('toast-close');
  if (await close.isVisible()) await close.click({ timeout: 2000 }).catch(() => {});
}

/** The kinds of the signs that stand over buildings, plants and roads now (building-signs.md). */
export async function signKinds(page: Page): Promise<string[]> {
  return page.evaluate(() => (window as unknown as { __terra: { supplyPins: () => Array<{ kind: string }> } }).__terra.supplyPins().map((pin) => pin.kind));
}

/** Put away the words that stand over buildings, as a player does who wants to click what is behind them. */
export async function closeWords(page: Page) {
  for (let i = 0; i < 12 && (await page.getByTestId('sign-close').count()) > 0; i += 1) {
    await page.getByTestId('sign-close').first().click({ timeout: 1000 }).catch(() => undefined);
    await page.waitForTimeout(250);
  }
}
