import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity } from './helpers';

/**
 * Phase 11 — traffic and buses (`docs/specs/traffic.md`, `public-transport.md`). Two browser cases:
 * the Transport panel with a real bus line drawn from stops, and the traffic map layer with its
 * advice line. Every case runs at 1440 px with an empty console.
 */

/** Two road cells of the starting road, far enough apart for a line. */
async function roadCells(page: Page): Promise<Array<{ x: number; z: number }>> {
  return page.evaluate(() => {
    const hook = window as unknown as {
      __terra: { world: { size: number; roadCells: Set<number> } };
    };
    const w = hook.__terra.world;
    const cells: Array<{ x: number; z: number }> = [];
    for (const value of w.roadCells) {
      if (cells.length >= 2) break;
      const x = value % w.size;
      const z = Math.floor(value / w.size);
      if (cells.length === 0) {
        cells.push({ x, z });
        continue;
      }
      const first = cells[0];
      if (Math.abs(first.x - x) + Math.abs(first.z - z) >= 6) cells.push({ x, z });
    }
    return cells;
  });
}

test.describe('Phase 11 — traffic and transport', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('a drawn junction takes a signal from its control card', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', map: 'green-valley', keepStartingRoad: true });
    await page.getByTestId('speed-pause').click();

    // Seed a three-arm junction in the road graph (roads belong to Phase 1/2's cases): the thing this
    // case tests is the control card, its rules and its undo.
    const spot = await page.evaluate(() => {
      const hook = window as unknown as {
        __terra: {
          world: {
            roads: {
              apply: (change: { addNodes: unknown[]; removeNodes: unknown[]; addEdges: unknown[]; removeEdges: unknown[] }) => void;
              nodes: Map<string, unknown>;
              edges: Map<string, unknown>;
            };
            cellIndex: (x: number, z: number) => number;
            heightAt: (x: number, z: number) => number;
            cellMeters: number;
          };
        };
      };
      const w = hook.__terra.world;
      const cx = 60;
      const cz = 60;
      const y = w.heightAt(cx + 0.5, cz + 0.5);
      const m = w.cellMeters;
      const centre = { id: 'centre', x: cx * m + m / 2, y, z: cz * m + m / 2 };
      const arms = [
        { id: 'west', x: (cx - 2) * m + m / 2, y, z: cz * m + m / 2 },
        { id: 'east', x: (cx + 2) * m + m / 2, y, z: cz * m + m / 2 },
        { id: 'south', x: cx * m + m / 2, y, z: (cz + 2) * m + m / 2 },
      ];
      const edge = (id: string, other: string, cell: number) => ({
        id,
        from: 'centre',
        to: other,
        typeId: 'street',
        curve: null,
        profile: 'follow',
        levels: [],
        structure: null,
        surface: 'asphalt',
        sideL: 'auto',
        sideR: 'auto',
        builtDay: 1,
        cells: [cell],
      });
      w.roads.apply({
        addNodes: [centre, ...arms],
        removeNodes: [...w.roads.nodes.values()],
        addEdges: [
          edge('e-west', 'west', w.cellIndex(cx - 1, cz)),
          edge('e-east', 'east', w.cellIndex(cx + 1, cz)),
          edge('e-south', 'south', w.cellIndex(cx, cz + 1)),
        ],
        removeEdges: [...w.roads.edges.values()],
      });
      return { x: cx, z: cz };
    });
    expect(spot).not.toBeNull();
    if (!spot) return;
    await centerOn(page, spot.x, spot.z, 320, 0.3);

    await page.locator('[data-category="transport"]').click();
    await page.getByTestId('transport-tab-controls').click();
    await page.getByTestId('transport-place-control').click();
    await expect(page.getByTestId('transport-place-control')).toHaveAttribute('aria-pressed', 'true');
    const seeded = await page.evaluate(() => {
      const hook = window as unknown as {
        __terra: { world: { roads: { nodes: Map<string, unknown>; edges: Map<string, unknown> }; roadCells: Set<number> } };
      };
      return { nodes: hook.__terra.world.roads.nodes.size, edges: hook.__terra.world.roads.edges.size };
    });
    expect(seeded).toEqual({ nodes: 4, edges: 3 });
    await centerOn(page, spot.x, spot.z, 320, 0.3);
    const junction = await cellPoint(page, spot.x, spot.z);
    await page.mouse.click(junction.x, junction.y);
    await expect(page.getByTestId('junction-control-card')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('control-arm-0')).toContainText('Street');
    await page.getByTestId('control-pick-stop').click();
    await page.getByTestId('control-arm-0-set').click();
    await expect(page.getByTestId('control-arm-0')).toContainText('Stop sign');
    await page.getByTestId('control-arm-0-remove').click();
    await expect(page.getByTestId('control-arm-0')).toContainText('Nothing here yet');
    await page.getByTestId('junction-control-close').click();
    await expect(page.getByTestId('junction-control-card')).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('places two stops, draws a bus line and shows its card', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', map: 'green-valley', keepStartingRoad: true });
    await page.getByTestId('speed-pause').click();

    await page.locator('[data-category="transport"]').click();
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'transport');
    await expect(page.getByTestId('transport-coverage')).toBeVisible();

    const cells = await roadCells(page);
    expect(cells.length).toBe(2);
    await centerOn(page, cells[0].x, cells[0].z, 320, 0.35);

    await page.getByTestId('transport-place-stop').click();
    for (const cell of cells) {
      await centerOn(page, cell.x, cell.z, 320, 0.35);
      const point = await cellPoint(page, cell.x, cell.z);
      await page.mouse.click(point.x, point.y);
    }
    await expect(page.getByTestId('toast')).toContainText('Bus stop built', { timeout: 5_000 });

    await page.getByTestId('transport-new-line').click();
    await expect(page.getByTestId('transport-claim')).toBeVisible();
    for (const cell of cells) {
      await centerOn(page, cell.x, cell.z, 320, 0.35);
      const point = await cellPoint(page, cell.x, cell.z);
      await page.mouse.click(point.x, point.y);
    }
    await expect(page.getByTestId('transport-draft')).toContainText('1.');
    await page.getByTestId('transport-finish-line').click();

    await expect(page.getByTestId('line-line-1')).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId('line-line-1')).toHaveAttribute('data-status', 'active');
    await expect(page.getByTestId('line-line-1')).toContainText('Every');
    await page.getByTestId('line-line-1-buses-up').click();
    await expect(page.getByTestId('line-line-1-buses')).toHaveText('3');
    await page.getByTestId('line-line-1-pause').click();
    await expect(page.getByTestId('line-line-1')).toHaveAttribute('data-status', 'paused');

    // The cars are on the roads too: the scene's own hook reports what it is drawing.
    await page.waitForTimeout(600);
    const totals = await page.evaluate(
      () => (window as unknown as { __terra: { vehicles: () => { cars: number; buses: number } } }).__terra.vehicles(),
    );
    expect(totals.cars).toBeGreaterThan(0);

    expect(errors).toEqual([]);
  });

  test('the traffic layer names the commute and gives advice', async ({ page }) => {
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox', map: 'green-valley', keepStartingRoad: true });
    await page.getByTestId('speed-pause').click();

    await page.keyboard.press('i');
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'layers');
    await page.getByTestId('layer-traffic').click();
    await expect(page.getByTestId('layer-card')).toHaveAttribute('data-layer', 'traffic');
    await expect(page.getByTestId('layer-headline')).toContainText('commute');
    await expect(page.getByTestId('layer-advice')).toBeVisible();
    await expect(page.getByTestId('layer-legend')).toContainText('Jammed');

    expect(errors).toEqual([]);
  });

  test('the Transport panel fits a phone', async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width: 375, height: 740 });
    await startCity(page, { mode: 'sandbox', map: 'green-valley', keepStartingRoad: true });
    await page.getByTestId('speed-pause').click();
    await page.locator('[data-category="transport"]').click();
    await expect(page.getByTestId('tool-panel')).toHaveAttribute('data-panel', 'transport');
    const box = await page.getByTestId('tool-panel').boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(376);
    }
    await page.getByTestId('transport-tab-controls').click();
    await expect(page.getByTestId('transport-place-control')).toBeVisible();
    expect(errors).toEqual([]);
  });
});
