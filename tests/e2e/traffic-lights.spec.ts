import { expect, test, type Page } from '@playwright/test';
import { cellPoint, centerOn, collectErrors, startCity, openTool, foldGuide } from './helpers';

// Cars at a junction with lights, in the running game (owner request 2026-12-28): two roads drawn with the mouse,
// lights placed with the junction card, then the cars are watched for a full cycle.
interface Car { id: number; x: number; z: number; speed: number; lane: number; node: string; edge: string; crossing: string | null }
interface Light { node: string; edge: string; state: 'green' | 'amber' | 'red' | null }
interface Hook {
  __terra: {
    world: {
      size: number;
      population: number;
      buildings: unknown[];
      treasury: number | null;
      roads: { nodes: Map<string, { x: number; z: number }>; edgesAtNode: (id: string) => Array<{ id: string; typeId: string }> };
      occupantAt: (x: number, z: number) => unknown;
      isWater: (x: number, z: number) => boolean;
      cornerHeight: (x: number, z: number) => number;
    };
    cars: () => Car[];
    signals: () => Light[];
  };
}

/** The flattest dry, empty square on the map. */
const flatBox = (page: Page, span: number) =>
  page.evaluate((size) => {
    const { world } = (window as unknown as Hook).__terra;
    let best: { x: number; z: number; rise: number } | null = null;
    for (let z = 4; z + size < world.size - 4; z += 3) {
      for (let x = 4; x + size < world.size - 4; x += 3) {
        let rise = 0;
        for (let j = 0; j < size && rise < 99; j += 1) {
          for (let i = 0; i < size; i += 1) {
            if (world.isWater(x + i, z + j) || world.occupantAt(x + i, z + j)) { rise = 99; break; }
            const h = world.cornerHeight(x + i, z + j);
            rise = Math.max(rise, Math.abs(world.cornerHeight(x + i + 1, z + j) - h), Math.abs(world.cornerHeight(x + i, z + j + 1) - h));
          }
        }
        if (rise < 99 && (!best || rise < best.rise)) best = { x, z, rise };
      }
    }
    return best;
  }, span);

async function drawRoad(page: Page, type: string, from: [number, number], to: [number, number]) {
  await page.getByTestId(`road-card-${type}`).click();
  const a = await cellPoint(page, from[0], from[1]);
  const b = await cellPoint(page, to[0], to[1]);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
  await page.mouse.move(b.x, b.y, { steps: 4 });
  await page.mouse.up();
}

test('cars stop at a red light, queue, and go on green', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = collectErrors(page);
  await startCity(page, { mode: 'sandbox' });
  await foldGuide(page);
  const span = 30;
  const box = await flatBox(page, span);
  if (!box) throw new Error('no flat box');
  const mid = { x: box.x + span / 2, z: box.z + span / 2 };
  await centerOn(page, mid.x, mid.z, 420, 0.25);
  await page.keyboard.press('t');
  await drawRoad(page, 'street', [mid.x, box.z + 3], [mid.x, box.z + span - 4]);
  await drawRoad(page, 'street', [box.x + 3, mid.z], [box.x + span - 4, mid.z]);
  const node = await page.evaluate(() => {
    const { roads } = (window as unknown as Hook).__terra.world;
    return [...roads.nodes.keys()].find((id) => roads.edgesAtNode(id).length === 4) ?? null;
  });
  expect(node).not.toBeNull();
  await page.keyboard.press('Escape');

  // Lights on all four arms, through the junction card.
  await openTool(page, 'transport');
  await page.getByTestId('transport-tab-controls').click();
  await page.getByTestId('transport-place-control').click();
  await centerOn(page, mid.x, mid.z, 320, 0.3);
  const spot = await cellPoint(page, mid.x, mid.z);
  await page.mouse.click(spot.x, spot.y);
  await expect(page.getByTestId('junction-control-card')).toBeVisible({ timeout: 5_000 });
  await page.getByTestId('control-pick-signal').click();
  for (let arm = 0; arm < 4; arm += 1) await page.getByTestId(`control-arm-${arm}-set`).click();
  const lights = () => page.evaluate(() => (window as unknown as Hook).__terra.signals());
  await expect.poll(async () => (await lights()).length).toBe(4);
  await page.getByTestId('junction-control-close').click();

  // A town's worth of people at the ends of the roads, so there is traffic to watch.
  await page.evaluate(({ x, z, size }) => {
    const { world } = (window as unknown as Hook).__terra;
    const make = (id: string, at: [number, number], typeId: string, residents: number, jobs: number) => ({
      id, typeId, densityId: 'low', nameKey: 'building.name.homes', form: 'house', zoneValue: 0, x0: at[0], z0: at[1], x1: at[0], z1: at[1],
      cells: [{ x: at[0], z: at[1] }], floors: 1, level: 1, state: 'built', builtDay: 1, daysLeft: 0, moveInLeft: 0, capacity: 600, residents, jobs,
      placedBy: 'growth', cardId: null, variant: 0, front: 'S', paid: 0, placedDay: 1, noSewageDays: 0,
    });
    const middle = { x: x + size / 2, z: z + size / 2 };
    world.buildings = [
      make('t1', [x + 4, middle.z - 1], 'homes', 600, 0), make('t2', [middle.x - 1, z + 4], 'homes', 600, 0),
      make('t3', [x + size - 5, middle.z - 1], 'shops', 0, 600), make('t4', [middle.x - 1, z + size - 5], 'shops', 0, 600),
    ];
    world.population = 1200;
  }, { x: box.x, z: box.z, size: span });
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await centerOn(page, mid.x, mid.z, 90, 0.05);

  // Watch from inside the page, frame by frame, for a little more than one cycle.
  const seen = await page.evaluate(async (junction) => {
    const hook = (window as unknown as Hook).__terra;
    const pairs = new Set<string>();
    const states = new Set<string>();
    const inside = new Set<number>();
    let ranRed = 0;
    let crossed = 0;
    let queue = 0;
    const redSince = new Map<string, number>();
    const start = performance.now();
    while (performance.now() - start < 36_000) {
      await new Promise((done) => requestAnimationFrame(done));
      const now = performance.now();
      const lights = hook.signals().filter((light) => light.node === junction);
      for (const light of lights) {
        states.add(String(light.state));
        if (light.state !== 'red') redSince.delete(light.edge);
        else if (!redSince.has(light.edge)) redSince.set(light.edge, now);
      }
      pairs.add(lights.map((light) => light.state).filter((state) => state !== 'red').length > 2 ? 'both open' : 'ok');
      const waiting = new Map<string, number>();
      for (const car of hook.cars()) {
        if (car.crossing === junction) {
          if (!inside.has(car.id)) {
            crossed += 1;
            // Red for over two seconds and only now over the line: it ran the light.
            if (now - (redSince.get(car.edge) ?? now) > 2500) ranRed += 1;
          }
          inside.add(car.id);
        } else {
          inside.delete(car.id);
          if (car.node === junction && car.speed < 0.2) waiting.set(car.edge, (waiting.get(car.edge) ?? 0) + 1);
        }
      }
      queue = Math.max(queue, ...waiting.values());
    }
    return { pairs: [...pairs], states: [...states].sort(), ranRed, crossed, queue };
  }, node as string);
  await page.screenshot({ path: 'docs/reviews/img/traffic-lights.png' });
  expect(seen.states).toEqual(['amber', 'green', 'red']);
  expect(seen.pairs).toEqual(['ok']);
  expect(seen.ranRed).toBe(0);
  expect(seen.crossed).toBeGreaterThan(3);
  expect(seen.queue).toBeGreaterThanOrEqual(1);
  console.info(seen);
  expect(errors).toEqual([]);
});
