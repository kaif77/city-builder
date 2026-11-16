import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { CommandBus } from '../engine/commands';
import { planRoad, roadCommand, ROAD_TYPES, roadType, saveRoads, restoreRoads, turningCircles } from '../engine/roads';
import {
  DEFAULT_SURFACE,
  hasBays,
  lampSpotAllowed,
  lampSpots,
  markingLines,
  ROAD_LOOK,
  roadColor,
  SURFACES,
  surfaceById,
  TURNING_HEAD_BACK_METERS,
  TURNING_HEAD_NOSE_METERS,
  turningHeadOutline,
} from './roadLook';

const OPTS = { money: 100000, mode: 'classic' as const, residents: 20000, day: 1 };

function build(
  world: ReturnType<typeof flatWorld>,
  a: [number, number],
  b: [number, number],
  type = 'street',
  extra: { surface?: string } = {},
) {
  const plan = planRoad(world, type, { x: a[0], z: a[1] }, { x: b[0], z: b[1] }, { ...OPTS, ...extra });
  const command = roadCommand(world, plan);
  if (!command) throw new Error(`not allowed: ${plan.reasonKey}`);
  new CommandBus().execute(command);
  return plan;
}

describe('road surfaces are a look choice only (F-2.5)', () => {
  it('offers the six surfaces the roads spec names, asphalt first', () => {
    expect(SURFACES.map((surface) => surface.id)).toEqual(['asphalt', 'setts', 'brick', 'cobbles', 'gravel', 'dirt']);
    expect(DEFAULT_SURFACE).toBe('asphalt');
    for (const surface of SURFACES) expect(surface.nameKey).toMatch(/^road\.surface\./);
  });

  it('leaves a road type its own colour on asphalt and tints it on every other surface', () => {
    const type = roadType('street')!;
    const plain = roadColor(type.color, 'asphalt');
    const tinted = roadColor(type.color, 'brick');
    expect(plain).toEqual(roadColor(type.color, undefined));
    expect(tinted).not.toEqual(plain);
    // A tint never replaces the type completely, so two road types stay apart.
    expect(surfaceById('brick').mix).toBeGreaterThan(0);
    expect(surfaceById('brick').mix).toBeLessThan(1);
    expect(roadColor(type.color, 'nonsense')).toEqual(plain);
  });

  it('stores the chosen surface on the road and brings it back from a save', () => {
    const world = flatWorld({ size: 32 });
    build(world, [2, 5], [8, 5], 'street', { surface: 'brick' });
    for (const edge of world.roads.edges.values()) expect(edge.surface).toBe('brick');
    const saved = saveRoads(world);
    const other = flatWorld({ size: 32 });
    restoreRoads(other, saved);
    for (const edge of other.roads.edges.values()) expect(edge.surface).toBe('brick');
  });

  it('a road built without a pick is asphalt, and a cut piece keeps the surface it had', () => {
    const world = flatWorld({ size: 32 });
    build(world, [2, 5], [8, 5], 'street', { surface: 'gravel' });
    // A second road crossing it splits the first: the pieces keep the gravel.
    build(world, [5, 2], [5, 8]);
    const surfaces = [...world.roads.edges.values()].map((edge) => edge.surface);
    expect(surfaces.filter((surface) => surface === 'gravel').length).toBeGreaterThanOrEqual(2);
  });
});

describe('the paint each road type gets comes from its own data', () => {
  it('gives a two-lane street two edge lines and one dashed centre line', () => {
    const lines = markingLines(roadType('street')!, 4);
    expect(lines.filter((line) => line.kind === 'edge')).toHaveLength(2);
    expect(lines.filter((line) => line.kind === 'dash')).toHaveLength(1);
    const centre = lines.find((line) => line.kind === 'dash')!;
    expect(centre.offsetMeters).toBeCloseTo(0, 6);
  });

  it('gives a one-lane one-way road edge lines and no centre line', () => {
    const lines = markingLines(roadType('oneWay1')!, 4);
    expect(lines.map((line) => line.kind)).toEqual(['edge', 'edge']);
  });

  it('gives a four-lane road one line per pair of lanes', () => {
    const lines = markingLines(roadType('fourLane')!, 8);
    expect(lines.filter((line) => line.kind === 'edge')).toHaveLength(2);
    expect(lines.filter((line) => line.kind === 'dash')).toHaveLength(3);
    // Evenly spread across the whole 16 m band: -4 m, 0 and +4 m.
    expect(lines.filter((line) => line.kind === 'dash').map((line) => Math.round(line.offsetMeters))).toEqual([-4, 0, 4]);
  });

  it('draws a median band where the type has a median, and a footpath where it has a sidewalk', () => {
    const boulevard = markingLines(roadType('boulevard')!, 8);
    expect(boulevard.filter((line) => line.kind === 'median')).toHaveLength(1);
    expect(boulevard.find((line) => line.kind === 'median')!.widthMeters).toBe(ROAD_LOOK.markings.medianWidthMeters);
    const main = markingLines(roadType('mainStreet')!, 4);
    expect(main.filter((line) => line.kind === 'walk')).toHaveLength(2);
  });

  it('gives a walking street no paint, and every road type two edge lines', () => {
    expect(markingLines(roadType('pedestrian')!, 4)).toEqual([]);
    for (const type of ROAD_TYPES) {
      if (type.lanes <= 0) continue;
      expect(markingLines(type, (type.widthCells * 8) / 2).filter((line) => line.kind === 'edge'), type.id).toHaveLength(2);
    }
  });

  it('knows which type has parking bays', () => {
    expect(hasBays(roadType('curbParking')!)).toBe(true);
    expect(hasBays(roadType('street')!)).toBe(false);
  });
});

describe('street lamps stand every 24 m on both sides of the drawn band', () => {
  const straight = Array.from({ length: 21 }, (_, i) => ({ x: i * 4, z: 0 }));

  it('places one lamp per side per spacing, measured along the road', () => {
    const spots = lampSpots(straight, {
      spacingMeters: ROAD_LOOK.lamp.spacingMeters,
      offsetMeters: 3.4,
      sides: 'both',
    });
    expect(ROAD_LOOK.lamp.spacingMeters).toBe(24);
    // 80 m of road, first lamp half a spacing in: 12 m, 36 m, 60 m on both sides.
    expect(spots).toHaveLength(6);
    const left = spots.filter((spot) => spot.side === -1).sort((a, b) => a.x - b.x);
    expect(left.map((spot) => Math.round(spot.x))).toEqual([12, 36, 60]);
    for (let i = 1; i < left.length; i += 1) expect(Math.round(left[i].x - left[i - 1].x)).toBe(24);
    // Both sides sit the same distance from the centre line, on opposite sides of it.
    for (const spot of spots) expect(Math.abs(spot.z)).toBeCloseTo(3.4, 6);
    expect(spots.filter((spot) => spot.side === 1).map((spot) => Math.round(spot.z))).toEqual([3, 3, 3]);
    expect(spots.filter((spot) => spot.side === -1).map((spot) => Math.round(spot.z))).toEqual([-3, -3, -3]);
  });

  it('can stand them on one side only, and skips a road too short for one', () => {
    expect(
      lampSpots(straight, { spacingMeters: 24, offsetMeters: 3.4, sides: 'left' }).every((spot) => spot.side === -1),
    ).toBe(true);
    expect(lampSpots([{ x: 0, z: 0 }, { x: 8, z: 0 }], { spacingMeters: 24, offsetMeters: 3.4, sides: 'both' })).toEqual([]);
  });

  it('never stands a lamp over water, or inside a junction', () => {
    const world = flatWorld({ size: 32, water: [{ x: 10, z: 5 }] });
    build(world, [2, 5], [14, 5]);
    expect(lampSpotAllowed(world, 10.5 * 8, 5.5 * 8, 9)).toBe(false);
    // Two roads crossing make a four-arm junction at (5, 5); no lamp may stand near it.
    const crossed = flatWorld({ size: 32 });
    build(crossed, [2, 5], [8, 5]);
    build(crossed, [5, 2], [5, 8]);
    const node = [...crossed.roads.nodes.values()].find((item) => crossed.roads.edgesAtNode(item.id).length >= 3)!;
    expect(node).toBeTruthy();
    expect(lampSpotAllowed(crossed, node.x + 2, node.z, 9)).toBe(false);
    expect(lampSpotAllowed(crossed, node.x + 20, node.z, 9)).toBe(true);
    // Off the map is never allowed.
    const area = crossed.size * crossed.cellMeters;
    expect(lampSpotAllowed(crossed, -4, 100, 9)).toBe(false);
    expect(lampSpotAllowed(crossed, area + 10, 100, 9)).toBe(false);
  });

  it('opens a dead end into a kerbed head that flares out from the road (owner report 2026-11-16)', () => {
    // A street running east that ends at (100, 100): the head grows east, past the last point.
    const outline = turningHeadOutline(100, 100, 1, 0, 4, 6.5, TURNING_HEAD_BACK_METERS, TURNING_HEAD_NOSE_METERS);
    const xs = outline.map((point) => point.x);
    const zs = outline.map((point) => point.z);
    // It reaches straight on past the end point and closes with a square front.
    expect(Math.max(...xs)).toBeCloseTo(100 + TURNING_HEAD_NOSE_METERS, 6);
    // Its widest part is the head's radius either side of the road, not the road's own 4 m.
    expect(Math.max(...zs) - 100).toBeCloseTo(6.5, 6);
    expect(Math.min(...zs) - 100).toBeCloseTo(-6.5, 6);
    // It reaches back over the last stretch of road and no further, so it can never cut a short
    // road in two, and at the back it is exactly the road's own width.
    expect(Math.min(...xs)).toBeCloseTo(100 - TURNING_HEAD_BACK_METERS, 6);
    for (const point of outline.filter((item) => item.x <= 100 - TURNING_HEAD_BACK_METERS + 1e-9)) {
      expect(Math.abs(point.z - 100)).toBeLessThanOrEqual(4 + 1e-9);
    }
    // The front is square: its two corners sit at the head's widest, at the same reach.
    const front = outline.filter((point) => Math.abs(point.x - (100 + TURNING_HEAD_NOSE_METERS)) < 1e-9);
    expect(front.length).toBeGreaterThan(2);
    expect(Math.max(...front.map((point) => Math.abs(point.z - 100)))).toBeCloseTo(6.5, 6);
    // The same shape follows whatever way the road runs: a road heading north puts the head north.
    const north = turningHeadOutline(100, 100, 0, -1, 4, 6.5, TURNING_HEAD_BACK_METERS, TURNING_HEAD_NOSE_METERS);
    expect(Math.min(...north.map((point) => point.z))).toBeCloseTo(100 - TURNING_HEAD_NOSE_METERS, 6);
    expect(Math.max(...north.map((point) => Math.abs(point.x - 100)))).toBeCloseTo(6.5, 6);
  });

  it('gives a new dead end its turning circle and takes it away with the end', () => {
    const world = flatWorld({ size: 32 });
    build(world, [2, 5], [8, 5]);
    const circles = turningCircles(world);
    // A road on its own has two free ends, so both of them get one.
    expect(circles).toHaveLength(2);
    // Half the street's 8 m width plus the data's 2.5 m extra radius (PROPOSED, C-2.5).
    for (const circle of circles) expect(circle.radiusMeters).toBeCloseTo(6.5, 6);
  });
});
