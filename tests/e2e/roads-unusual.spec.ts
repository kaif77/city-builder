import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity, foldGuide } from './helpers';

// Unusual roads drawn with a real mouse on ONE map (owner request 2026-12-27): bends that cross bends, a
// line that weaves over a street, a loop, a figure 8, a ring. Each must build, join and undo.
type P = [number, number];
interface Net {
  nodes: Map<string, { id: string }>;
  edges: Map<string, unknown>;
  edgesAtNode: (id: string) => unknown[];
}
type Hook = { __terra: { world: { size: number; start: { x: number; z: number }; roads: Net; setCornerHeight: (x: number, z: number, h: number) => void; occupantAt: (x: number, z: number) => unknown; isWater: (x: number, z: number) => boolean; cornerHeight: (x: number, z: number) => number } } };

const circle = (cx: number, cz: number, r: number, from: number, to: number): P[] =>
  Array.from({ length: 25 }, (_, i) => {
    const angle = ((from + ((to - from) * i) / 24) * Math.PI) / 180;
    return [cx + r * Math.cos(angle), cz + r * Math.sin(angle)];
  });

/** The gentlest dry, empty square of `span` cells on the map. */
async function gentleBox(page: Page, span: number) {
  return page.evaluate((size) => {
    const world = (window as unknown as Hook).__terra.world;
    let best: { x: number; z: number; rise: number } | null = null;
    for (let z = 4; z + size < world.size - 4; z += 3) {
      for (let x = 4; x + size < world.size - 4; x += 3) {
        let ok = true;
        let rise = 0;
        for (let j = 0; j < size && ok; j += 1) {
          for (let i = 0; i < size && ok; i += 1) {
            if (world.isWater(x + i, z + j) || world.occupantAt(x + i, z + j)) ok = false;
            const h = world.cornerHeight(x + i, z + j);
            rise = Math.max(rise, Math.abs(world.cornerHeight(x + i + 1, z + j) - h), Math.abs(world.cornerHeight(x + i, z + j + 1) - h));
          }
        }
        if (ok && (!best || rise < best.rise)) best = { x, z, rise };
      }
    }
    return best;
  }, span);
}

const net = (page: Page) =>
  page.evaluate(() => {
    const roads = (window as unknown as Hook).__terra.world.roads;
    const ids = [...roads.nodes.keys()];
    const seen = new Set<string>();
    let parts = 0;
    for (const id of ids) {
      if (seen.has(id)) continue;
      parts += 1;
      const queue = [id];
      while (queue.length > 0) {
        const next = queue.pop() as string;
        if (seen.has(next)) continue;
        seen.add(next);
        for (const edge of roads.edgesAtNode(next) as Array<{ from: string; to: string }>) queue.push(edge.from, edge.to);
      }
    }
    return { edges: roads.edges.size, parts, junctions: ids.filter((id) => roads.edgesAtNode(id).length >= 3).length };
  });

test.describe('unusual roads on one map', () => {
  test('bends, weaves, loops and rings all build, join and undo', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox' });
    const span = 34;
    const box = await gentleBox(page, span);
    if (!box) throw new Error('no gentle box');
    await centerOn(page, box.x + span / 2, box.z + span / 2, 470, 0.22);
    await page.keyboard.press('t');
    const fold = page.getByTestId('road-collapse');
    if ((await fold.count()) > 0) await fold.click();
    await foldGuide(page);
    // The helmet folds the wheel away, so the whole map is there to draw on.
    await page.getByTestId('wheel-toggle').click();

    const draw = async (shape: 'curve' | 'straight' | 'free', points: P[]) => {
      await page.evaluate((s) => (window as unknown as { __terraRoad: { setShape: (x: string) => void } }).__terraRoad.setShape(s), shape);
      const at = await Promise.all(points.map(([x, z]) => cellPoint(page, box.x + x, box.z + z)));
      await page.mouse.move(at[0].x, at[0].y);
      await page.mouse.down();
      for (const point of at.slice(1)) await page.mouse.move(point.x, point.y, { steps: 6 });
      const label = page.getByTestId('preview-label');
      await expect(label).toBeVisible();
      const seen = { allowed: await label.getAttribute('data-allowed'), reason: await label.getAttribute('data-reason') };
      await page.mouse.up();
      expect(seen, `${shape} ${JSON.stringify(points[0])}`).toMatchObject({ allowed: 'true' });
    };

    // A bend, a straight road over it, and a street ending on its side.
    await draw('curve', [[2, 12], [6, 8], [11, 6], [16, 8], [20, 12]]);
    await draw('straight', [[11, 1], [11, 14]]);
    expect(await net(page)).toMatchObject({ parts: 1, junctions: 1 });
    // A line that weaves over one street three times.
    await draw('straight', [[1, 18], [30, 18]]);
    const street = await net(page);
    await draw('curve', [[3, 15], [9, 21], [15, 15], [21, 21], [27, 15]]);
    expect((await net(page)).junctions).toBe(street.junctions + 4);
    // A loop over itself, a ring, and a figure 8.
    await draw('curve', [[2, 30], [9, 30], [13, 28], [14, 25], [11, 23], [8, 25], [8, 32]]);
    const looped = await net(page);
    expect(looped.junctions).toBe(street.junctions + 5);
    await draw('curve', circle(21, 28, 4, 180, 540));
    const ringed = await net(page);
    expect(ringed.parts).toBe(looped.parts + 1);
    expect(ringed.junctions).toBe(looped.junctions);
    await draw('curve', [[24, 2], [28, 4], [28, 7], [24, 9], [24, 12], [28, 13], [31, 11], [28, 9], [24, 7], [23, 4]]);
    await page.mouse.move(5, 300);
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'docs/reviews/img/roads-unusual.png' });

    // Each drawing is one undo step, all the way back to the empty map, and redo brings it back.
    const full = await net(page);
    for (let i = 0; i < 7; i += 1) await page.getByTestId('undo').click();
    expect((await net(page)).edges).toBe(0);
    for (let i = 0; i < 7; i += 1) await page.getByTestId('redo').click();
    expect(await net(page)).toEqual(full);
    expect(errors).toEqual([]);
  });

  test('close and flat crossings bend into one junction, shown before the mouse is let go', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = collectErrors(page);
    await startCity(page, { mode: 'sandbox' });
    const span = 34;
    const box = await gentleBox(page, span);
    if (!box) throw new Error('no gentle box');
    await centerOn(page, box.x + span / 2, box.z + span / 2, 470, 0.22);
    await page.keyboard.press('t');
    const fold = page.getByTestId('road-collapse');
    if ((await fold.count()) > 0) await fold.click();
    await foldGuide(page);
    // The helmet folds the wheel away, so the whole map is there to draw on.
    await page.getByTestId('wheel-toggle').click();
    const draw = async (shape: 'curve' | 'straight' | 'free', from: P, to: P) => {
      await page.evaluate((s) => (window as unknown as { __terraRoad: { setShape: (x: string) => void } }).__terraRoad.setShape(s), shape);
      const a = await cellPoint(page, box.x + from[0], box.z + from[1]);
      const b = await cellPoint(page, box.x + to[0], box.z + to[1]);
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      await page.mouse.move(b.x, b.y, { steps: 12 });
      const label = page.getByTestId('preview-label');
      await expect(label).toHaveAttribute('data-allowed', 'true');
      await page.mouse.up();
    };
    // A small street grid, then a diagonal that misses its corners by a tile or two.
    for (const k of [4, 11, 18]) {
      await draw('straight', [2, k + 6], [20, k + 6]);
      await draw('straight', [k, 8], [k, 26]);
    }
    expect((await net(page)).junctions).toBe(9);
    await draw('free', [2, 9], [20, 27]);
    expect(await net(page)).toMatchObject({ parts: 1, junctions: 9 });
    // A road that crosses a street at a very flat angle.
    await draw('straight', [26, 4], [26, 27]);
    const flat = await net(page);
    await draw('free', [23, 6], [29, 25]);
    expect((await net(page)).junctions).toBe(flat.junctions + 1);
    await page.mouse.move(5, 300);
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'docs/reviews/img/roads-merged.png' });
    for (let i = 0; i < 9; i += 1) await page.getByTestId('undo').click();
    expect((await net(page)).edges).toBe(0);
    expect(errors).toEqual([]);
  });
});
