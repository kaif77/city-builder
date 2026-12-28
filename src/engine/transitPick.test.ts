import { describe, expect, it } from 'vitest';
import { transitPicture } from '../render/transitLayer';
import { flatWorld } from '../test/worlds';
import { previewForTool } from './preview';
import { BUS_STOP_TOOL, LINE_PICK_TOOL, addStop, stopNear, stopTile } from './transit';

function street() {
  const world = flatWorld({ size: 40, mode: 'sandbox' });
  for (let x = 5; x <= 30; x += 1) world.addRoadCell(x, 10);
  return world;
}

describe('bus stops you can hit and see (53, 103)', () => {
  it('a click one tile beside the road means the road; further away it does not', () => {
    const world = street();
    expect(stopTile(world, { x: 12, z: 11 })).toEqual({ x: 12, z: 10 });
    expect(stopTile(world, { x: 12, z: 13 })).toEqual({ x: 12, z: 13 });
    const near = previewForTool(BUS_STOP_TOOL, { x: 12, z: 11 }, world, { money: null, mode: 'sandbox', residents: 99999 });
    expect(near).toMatchObject({ allowed: true, tiles: [{ x: 12, z: 10 }] });
    const far = previewForTool(BUS_STOP_TOOL, { x: 12, z: 13 }, world, { money: null, mode: 'sandbox', residents: 99999 });
    expect(far).toMatchObject({ allowed: false, reasonKey: 'msg.transit.needsRoad' });
  });

  it('while a line is made, a click near a stop picks it, the nearest one first', () => {
    const world = street();
    const a = addStop(world, { x: 10, z: 10 })!;
    const b = addStop(world, { x: 14, z: 10 })!;
    expect(stopNear(world, { x: 11, z: 12 })?.id).toBe(a.id);
    expect(stopNear(world, { x: 13, z: 9 })?.id).toBe(b.id);
    expect(stopNear(world, { x: 25, z: 10 })).toBeUndefined();
    expect(previewForTool(LINE_PICK_TOOL, { x: 11, z: 12 }, world, {}).tiles).toEqual([{ x: 10, z: 10 }]);
  });

  it('the map shows every stop, numbers the picked ones in order, and draws the way between them', () => {
    const world = street();
    const [a, b, c] = [8, 16, 24].map((x) => addStop(world, { x, z: 10 })!);
    const picture = transitPicture(world, { draft: [c.id, a.id] });
    expect(picture.signs.map((sign) => sign.label)).toEqual(['2', '', '1']);
    expect(picture.routes).toHaveLength(1);
    expect(picture.routes[0].cells.length).toBeGreaterThanOrEqual(17);
    expect(transitPicture(world, { draft: [b.id] }).routes).toHaveLength(0);
  });
});
