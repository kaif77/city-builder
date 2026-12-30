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
  if (!options.waiting) await setSpeed(page, 1);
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
    await openTool(page, 'terrain');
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

/* The Living Map frame (hud-toolbar.md): tools behind seven wheel buttons, numbers behind four rings, the rest in one menu. */

/** Open a tool as a player does: the wheel, its group, then the tab. */
export async function openTool(page: Page, id: string) {
  const button = page.locator(`button[data-category="${id}"]`).first();
  // Services and supplies open on all their cards; the panel itself is one tab further.
  const single = id === 'services' ? { all: 'all-services', tab: 'all-tab-education' } : id === 'utilities' ? { all: 'all-supplies', tab: 'all-tab-power' } : null;
  if (!(await button.isVisible())) {
    const group = await page.evaluate(
      (name) =>
        Object.entries({
          roads: ['roads', 'transport'], build: ['zones', 'housing', 'shops', 'offices', 'industry'], supplies: ['utilities'], services: ['services'],
          green: ['parks', 'landmarks', 'yard', 'surfaces', 'terrain'], bulldoze: ['bulldoze'], views: ['layers', 'districts', 'disasters'],
        }).find((entry) => entry[1].includes(name))?.[0],
      id,
    );
    if (!(await page.locator(`button[data-group="${group}"]`).isVisible())) {
      // On a phone a panel lies over the wheel, and an open panel folds it away.
      const close = page.locator('.tool-dock [data-testid="panel-close"], .tool-panel [data-testid="panel-close"]').first();
      if (!(await page.getByTestId('wheel-toggle').isVisible()) || (await close.isVisible())) await close.click();
      if (!(await page.locator(`button[data-group="${group}"]`).isVisible())) await page.getByTestId('wheel-toggle').click();
    }
    await page.locator(`button[data-group="${group}"]`).click();
    if (!single && (await page.locator(`[data-panel="${id}"]`).count()) === 0 && (await button.isVisible())) await button.click();
  } else {
    await button.click();
  }
  if (single) {
    await expect(page.locator(`[data-panel="${single.all}"], [data-panel="${id}"]`).first()).toBeAttached();
    if (await page.locator(`[data-panel="${single.all}"]`).count()) await page.getByTestId(single.tab).click();
  }
}

/** The number on the speed button; a paused clock starts again with the first click. */
export async function setSpeed(page: Page, speed: 1 | 2 | 4) {
  const pill = page.getByTestId('speed-pill');
  for (let i = 0; i < 4 && (await pill.getAttribute('data-speed')) !== String(speed); i += 1) {
    const before = await pill.getAttribute('data-speed');
    await pill.click();
    await expect(pill).not.toHaveAttribute('data-speed', before!);
  }
  await expect(pill).toHaveAttribute('data-speed', String(speed));
}

/** A button of the menu behind the three lines. */
export async function menuItem(page: Page, id: string) {
  if (!(await page.getByTestId('more-menu').isVisible())) await page.getByTestId('more-button').click();
  await page.getByTestId('more-menu').getByTestId(id).click();
}

/** A button of the icon column, which is in the menu on a phone. */
export async function openRail(page: Page, id: string) {
  const button = page.getByTestId('left-rail').getByTestId(id);
  // Up to 900 px the column is in the menu. By width, not by sight: just after a resize the old frame is still there.
  // Advisors and the city's graphs are in the menu at every width.
  if ((page.viewportSize()?.width ?? 1280) > 900 && !['rail-advisors', 'rail-city'].includes(id)) await button.click();
  else await menuItem(page, id);
}

/** One page of the story behind the numbers. */
export async function openStory(page: Page, tab: 'money' | 'mood' | 'supplies' | 'people') {
  if ((await page.locator(`[data-panel="story"][data-tab="${tab}"]`).count()) > 0) return;
  await page.getByTestId({ money: 'money', mood: 'approval', supplies: 'supplies-ring', people: 'population' }[tab]).click();
  await expect(page.locator(`[data-panel="story"][data-tab="${tab}"]`)).toBeVisible();
}

export async function openBudget(page: Page) {
  await openStory(page, 'money');
  await page.getByTestId('story-budget').click();
}

export async function openApproval(page: Page) {
  await openStory(page, 'mood');
  await page.getByTestId('story-mood-more').click();
}

export async function openChecklist(page: Page) {
  await openStory(page, 'supplies');
  await page.getByTestId('story-checklist').click();
}

export async function openPeople(page: Page) {
  await openStory(page, 'people');
  await page.getByTestId('story-people').click();
}

/** Fold the guide's card to its name, as a player does who needs the ground behind it. */
export async function foldGuide(page: Page) {
  const button = page.locator('.tutorial-card:not(.collapsed) [data-testid="tutorial-collapse"]');
  if (await button.isVisible()) await button.click();
}
