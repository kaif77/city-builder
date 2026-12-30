import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, foldGuide, startCity } from './helpers';

// Players' reports of 2026-12-30, drawn with a real mouse and real fingers: the road a player means is the road
// that is built, and a finger that moves the map builds nothing.
type P = [number, number];
type Hook = {
  __terra: { world: { size: number; treasury: number | null; start: { x: number; z: number }; isWater: (x: number, z: number) => boolean; occupantAt: (x: number, z: number) => unknown; cornerHeight: (x: number, z: number) => number; roadCells: Set<number>; roads: { nodes: Map<string, { id: string; x: number; z: number }>; edgesAtNode: (id: string) => Array<{ from: string; to: string }> } } };
  __terraRoad: { setShape: (shape: string) => void; trailLength: number };
};

async function ready(page: Page, mode: 'classic' | 'sandbox' = 'classic') {
  await startCity(page, { mode });
  // The gentlest dry, empty square, so no hill or barn has a say in the result.
  const box = await page.evaluate(() => {
    const { world } = (window as unknown as Hook).__terra;
    const span = 22;
    let best: { x: number; z: number; rise: number } | null = null;
    for (let z = 4; z + span < world.size - 4; z += 3) {
      for (let x = 4; x + span < world.size - 4; x += 3) {
        let ok = true;
        let rise = 0;
        for (let j = 0; j < span && ok; j += 1) {
          for (let i = 0; i < span && ok; i += 1) {
            if (world.isWater(x + i, z + j) || world.occupantAt(x + i, z + j)) ok = false;
            const h = world.cornerHeight(x + i, z + j);
            rise = Math.max(rise, Math.abs(world.cornerHeight(x + i + 1, z + j) - h), Math.abs(world.cornerHeight(x + i, z + j + 1) - h));
          }
        }
        if (ok && (!best || rise < best.rise)) best = { x, z, rise };
      }
    }
    return best;
  });
  if (!box) throw new Error('no gentle square');
  await centerOn(page, box.x + 11, box.z + 11, 330, 0.2);
  await page.keyboard.press('t');
  const fold = page.getByTestId('road-collapse');
  if ((await fold.count()) > 0) await fold.click();
  await foldGuide(page);
  await page.getByTestId('wheel-toggle').click();
  const at = ([x, z]: P) => cellPoint(page, box.x + x, box.z + z);
  const draw = async (from: P, to: P) => {
    const [a, b] = [await at(from), await at(to)];
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await expect(page.getByTestId('preview-label')).toHaveAttribute('data-allowed', 'true');
    await page.mouse.up();
  };
  const state = () =>
    page.evaluate((origin) => {
      const { world } = (window as unknown as Hook).__terra;
      const seen = new Set<string>();
      let networks = 0;
      for (const first of world.roads.nodes.keys()) {
        if (seen.has(first)) continue;
        networks += 1;
        const queue = [first];
        while (queue.length > 0) {
          const id = queue.pop() as string;
          if (seen.has(id)) continue;
          seen.add(id);
          for (const edge of world.roads.edgesAtNode(id)) queue.push(edge.from, edge.to);
        }
      }
      const cells = [...world.roadCells].map((i) => `${(i % world.size) - origin.x},${Math.floor(i / world.size) - origin.z}`);
      return { networks, cells, money: world.treasury };
    }, box);
  return { box, at, draw, state };
}

test.describe('the road a player means', () => {
  test('a closing street joins, a side street starts where pressed, a slip stays straight', async ({ page }) => {
    const errors = collectErrors(page);
    const { draw, state } = await ready(page);
    await draw([1, 18], [20, 18]);
    // A side street that goes further along the road than away from it.
    await draw([4, 18], [14, 12]);
    let now = await state();
    expect(now.cells).toContain('4,15');
    expect(now.cells).not.toContain('14,15');
    await page.getByTestId('undo').click();
    // Two streets, closed one tile past their ends.
    await draw([4, 18], [4, 10]);
    await draw([14, 18], [14, 10]);
    await draw([4, 9], [14, 9]);
    now = await state();
    expect(now.networks).toBe(1);
    expect(now.cells).toContain('9,10');
    // The hand slips one tile on the way: no hook at the end.
    await draw([4, 4], [16, 5]);
    now = await state();
    expect(now.cells).toContain('16,4');
    expect(now.cells).not.toContain('16,5');
    // Each one is one undo step.
    for (let i = 0; i < 5; i += 1) await page.getByTestId('undo').click();
    expect((await state()).cells).toHaveLength(0);
    expect(errors).toEqual([]);
  });

  test('a street squeezed between two junctions is red with the reason, and is not built', async ({ page }) => {
    const errors = collectErrors(page);
    const { at, draw, state } = await ready(page);
    await draw([4, 4], [4, 18]);
    await draw([4, 10], [6, 10]);
    await draw([4, 12], [6, 12]);
    const before = await state();
    const [a, b] = [await at([5, 11]), await at([10, 11])];
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    const label = page.getByTestId('preview-label');
    await expect(label).toHaveAttribute('data-allowed', 'false');
    await expect(label).toContainText('too close to another junction');
    await page.mouse.up();
    await expect(page.getByText(/too close to another junction/).first()).toBeVisible();
    expect(await state()).toEqual(before);
    // Two tiles from the junctions there is room, and it joins.
    await draw([5, 14], [10, 14]);
    expect((await state()).networks).toBe(1);
    expect(errors).toEqual([]);
  });

  test('a street and a one-way street join the end of a four-lane road straight, from both halves', async ({ page }) => {
    const errors = collectErrors(page);
    const { box, draw, state } = await ready(page, 'sandbox');
    const pick = async (tab: string, type: string) => {
      const panel = page.getByTestId('road-collapse');
      if (!(await page.getByTestId(`road-tab-${tab}`).isVisible())) await panel.click();
      await page.getByTestId(`road-tab-${tab}`).click();
      await page.getByTestId(`road-card-${type}`).click();
      if (await panel.isVisible() && (await page.getByTestId(`road-tab-${tab}`).isVisible())) await panel.click();
    };
    // A four-lane road starts on an even tile of the map.
    const z = 6 + ((box.z + 6) % 2);
    for (const type of ['street', 'oneWay1']) {
      for (const half of [0, 1]) {
        await pick('wide', 'fourLane');
        await draw([2, z], [9, z]);
        await pick('streets', type);
        await draw([10, z + half], [18, z + half]);
        const now = await state();
        expect(now.networks, `${type} half ${half}`).toBe(1);
        // Straight in the joining row, whichever half the mouse was on.
        expect(now.cells).toContain(`18,${z}`);
        expect(now.cells).not.toContain(`14,${z + 1}`);
        await page.getByTestId('undo').click();
        await page.getByTestId('undo').click();
        expect((await state()).cells).toHaveLength(0);
      }
    }
    expect(errors).toEqual([]);
  });

  test('a quick pencil stroke keeps its bends', async ({ page }) => {
    const { at, state } = await ready(page);
    await page.evaluate(() => (window as unknown as Hook).__terraRoad.setShape('curve'));
    const path: P[] = Array.from({ length: 49 }, (_, i) => [2 + (16 * i) / 48, 10 + 4 * Math.sin((i / 48) * Math.PI * 2)]);
    const points = await Promise.all(path.map(at));
    await page.mouse.move(points[0].x, points[0].y);
    await page.mouse.down();
    // The whole stroke inside one frame: what a slow computer sees of a normal one.
    await page.evaluate((all) => {
      const canvas = document.querySelector('[data-testid="city-canvas"] canvas') as HTMLCanvasElement;
      for (const point of all) canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: point.x, clientY: point.y, pointerId: 1, pointerType: 'mouse', buttons: 1, bubbles: true }));
    }, points);
    await page.mouse.up();
    const { cells } = await state();
    // Both bends are there: the road goes near the top and the bottom of the wave.
    const near = ([x, z]: P) => cells.some((cell) => { const [cx, cz] = cell.split(',').map(Number); return Math.hypot(cx - x, cz - z) <= 1.5; });
    expect(near([6, 14])).toBe(true);
    expect(near([14, 6])).toBe(true);
  });

  test('the bulldozer takes one tile of a curve, whichever way it was drawn', async ({ page }) => {
    const { at, state } = await ready(page);
    await page.evaluate(() => (window as unknown as Hook).__terraRoad.setShape('curve'));
    const curves = [[6, 1], [14, -1]];
    for (const [row, way] of curves) {
      const points = await Promise.all(Array.from({ length: 25 }, (_, i) => at([10 - way * 7 + (way * 14 * i) / 24, row + 4 * Math.sin((i / 24) * Math.PI)])));
      await page.mouse.move(points[0].x, points[0].y);
      await page.mouse.down();
      for (const point of points) await page.mouse.move(point.x, point.y);
      await page.mouse.up();
    }
    let drawn = (await state()).cells;
    expect(drawn.length).toBeGreaterThan(30);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.keyboard.press('b');
    // Near the end where the curve began: the piece that was left used to swing round into a ring.
    for (const [row, way] of curves) {
      const spot = [10 - way * 5, row + 2];
      const [x, z] = drawn.map((cell) => cell.split(',').map(Number)).sort((p, q) => Math.hypot(p[0] - spot[0], p[1] - spot[1]) - Math.hypot(q[0] - spot[0], q[1] - spot[1]))[0];
      const tile = await at([x, z]);
      await page.mouse.move(tile.x, tile.y);
      await page.mouse.click(tile.x, tile.y);
      await expect.poll(async () => (await state()).cells.includes(`${x},${z}`)).toBe(false);
      const left = (await state()).cells;
      expect(left.filter((cell) => !drawn.includes(cell))).toEqual([]);
      expect(left.length).toBeGreaterThan(drawn.length - 6);
      drawn = left;
    }
  });

  test('a second finger, or a touch the phone takes away, builds and charges nothing', async ({ page }) => {
    const { at, state } = await ready(page);
    const before = await state();
    const client = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', points: Array<{ x: number; y: number }>) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((point, id) => ({ ...point, id })) });
    const [a, b] = [await at([4, 10]), await at([14, 10])];
    const oneFinger = async () => {
      await touch('touchStart', [a]);
      for (let i = 1; i <= 8; i += 1) await touch('touchMove', [{ x: a.x + ((b.x - a.x) * i) / 8, y: a.y + ((b.y - a.y) * i) / 8 }]);
      await page.waitForTimeout(80);
    };
    await oneFinger();
    await touch('touchStart', [b, { x: b.x + 90, y: b.y + 20 }]);
    await touch('touchEnd', []);
    await page.waitForTimeout(150);
    expect(await state()).toEqual(before);
    await oneFinger();
    await touch('touchCancel', []);
    await page.waitForTimeout(150);
    expect(await state()).toEqual(before);
    // One finger, let go: the road is built as before. (The camera stood still: both fingers left at once.)
    await oneFinger();
    await touch('touchEnd', []);
    await expect.poll(async () => (await state()).cells.length).toBeGreaterThan(5);
  });
});
