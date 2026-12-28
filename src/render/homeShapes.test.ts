import { describe, expect, it } from 'vitest';
import { growCity } from '../engine/buildings';
import { CommandBus } from '../engine/commands';
import { planZoneStroke, zoneCommand, zoneValue } from '../engine/zones';
import { flatWorld } from '../test/worlds';
import { buildBuildingMesh } from './buildingMesh';
import { emptyMotion, rgbOf } from './buildingModels';
import { homeShape } from './homeShapes';
import { workShape } from './workShapes';

const FORMS = [['house', 2], ['row', 3], ['block', 6]] as const;
const DEMAND = { homes: 100, shops: 100, offices: 100, industry: 100 };

/** Grown, finished homes along one side of a street. */
function street(side: 'N' | 'S' | 'E' | 'W', density = 'low') {
  const world = flatWorld({ size: 48 });
  const along = side === 'N' || side === 'S';
  for (let i = 8; i <= 34; i += 1) world.addRoadCell(along ? i : 20, along ? 20 : i);
  const near = side === 'N' || side === 'W' ? 21 : 16;
  const from = along ? { x: 8, z: near } : { x: near, z: 8 };
  const to = along ? { x: 34, z: near + 3 } : { x: near + 3, z: 34 };
  const plan = planZoneStroke(world, 'zone', from, to, zoneValue('homes', density), { mode: 'sandbox', residents: 100_000 });
  new CommandBus().execute(zoneCommand(world, plan)!);
  for (let day = 2; day < 14; day += 1) growCity(world, 1, { day, mode: 'sandbox', demand: DEMAND });
  return world;
}

describe('grown homes are built from parts (owner request 2026-12-28)', () => {
  it('keeps every part on its own plot, for every plot size and many seeds', () => {
    for (const [form, floors] of FORMS) {
      for (let w = 1; w <= 4; w += 1) {
        for (let d = 1; d <= 4; d += 1) {
          for (let seed = 1; seed <= 40; seed += 1) {
            const { parts, body } = homeShape(form, seed * 131, w * 8, d * 8, floors);
            expect(Math.min(body.w, body.d)).toBeGreaterThan(3);
            for (const part of parts) {
              const label = `${form} ${w}x${d} seed ${seed} ${part.kind} ${part.colour}`;
              expect(Math.min(part.w, part.h, part.d), label).toBeGreaterThan(0);
              expect(Math.abs(part.x) + part.w / 2, label).toBeLessThanOrEqual(w * 4 + 0.001);
              expect(Math.abs(part.z) + part.d / 2, label).toBeLessThanOrEqual(d * 4 + 0.001);
            }
          }
        }
      }
    }
  });

  it('is the same home every time, and neighbours differ', () => {
    expect(homeShape('house', 77, 16, 16, 2)).toEqual(homeShape('house', 77, 16, 16, 2));
    const looks = new Set(Array.from({ length: 30 }, (_, i) => JSON.stringify(homeShape('house', i * 977, 16, 16, 2).parts.map((part) => part.kind + part.colour))));
    expect(looks.size).toBeGreaterThan(5);
  });

  it('puts the front door on the street side of its own plot, whichever way the street runs', () => {
    for (const side of ['N', 'S', 'E', 'W'] as const) {
      const world = street(side);
      const homes = world.buildings.filter((item) => item.front === side);
      expect(homes.length, side).toBeGreaterThan(0);
      for (const home of homes) {
        world.buildings = [home];
        const { positions, colors } = buildBuildingMesh(world);
        const doors = ['#2f4a6b', '#8c3b32', '#3f6148', '#5a4636'].map((hex) => rgbOf(hex).map(Math.fround).join());
        const spots: number[] = [];
        for (let i = 0; i < positions.length; i += 3) {
          if (doors.includes(`${colors[i]},${colors[i + 1]},${colors[i + 2]}`)) spots.push(positions[i + (side === 'N' || side === 'S' ? 2 : 0)]);
        }
        const door = (spots.reduce((sum, at) => sum + at, 0) / spots.length + (world.size * world.cellMeters) / 2) / world.cellMeters;
        const middle = side === 'N' || side === 'S' ? (home.z0 + home.z1 + 1) / 2 : (home.x0 + home.x1 + 1) / 2;
        expect(Math.sign(door - middle), side).toBe(side === 'S' || side === 'E' ? 1 : -1);
        const half = (world.size * world.cellMeters) / 2;
        // Nothing leaves the plot, so nothing stands on the road or on the neighbour.
        for (let i = 0; i < positions.length; i += 3) {
          const x = (positions[i] + half) / world.cellMeters;
          const z = (positions[i + 2] + half) / world.cellMeters;
          expect(x).toBeGreaterThanOrEqual(home.x0 - 0.02);
          expect(x).toBeLessThanOrEqual(home.x1 + 1.02);
          expect(z).toBeGreaterThanOrEqual(home.z0 - 0.02);
          expect(z).toBeLessThanOrEqual(home.z1 + 1.02);
        }
      }
    }
  });

  it('draws roofs that face the sky and plants that face outwards, for both ridge directions', () => {
    const world = street('E');
    const { positions, normals } = buildBuildingMesh(world);
    let slopes = 0;
    const floor = world.cornerHeight(20, 20);
    for (let i = 0; i < positions.length; i += 9) {
      const top = Math.max(positions[i + 1], positions[i + 4], positions[i + 7]);
      // Above the eaves everything that leans must lean upwards: a roof wound the wrong way would not.
      if (top > floor + 6.6 && Math.abs(normals[i + 1]) > 0.1 && Math.abs(normals[i + 1]) < 0.95) {
        slopes += 1;
        expect(normals[i + 1]).toBeGreaterThan(0);
      }
    }
    expect(slopes).toBeGreaterThan(20);
  });

  it('redraws a kept home exactly as before, and afresh when it changes', () => {
    const world = street('N');
    const first = buildBuildingMesh(world);
    expect(buildBuildingMesh(world)).toEqual(first);
    const home = world.buildings[0];
    home.floors += 1;
    expect(buildBuildingMesh(world).positions).not.toEqual(first.positions);
    home.floors -= 1;
    expect(buildBuildingMesh(world)).toEqual(first);
    // A building pulled down takes its triangles with it.
    world.buildings = world.buildings.slice(1);
    expect(buildBuildingMesh(world).indices.length).toBeLessThan(first.indices.length);
  });

  it('stays light: a home is a small part of an approved model', () => {
    for (const density of ['low', 'medium', 'high']) {
      const world = street('S', density);
      expect(world.buildings.length, density).toBeGreaterThan(0);
      const each = buildBuildingMesh(world).indices.length / 3 / world.buildings.length;
      expect(each).toBeLessThan(350);
    }
  });
});

describe('grown shops, offices and factories (owner request 2026-12-28)', () => {
  const KINDS = [
    ['shops', 'low', 1], ['shops', 'medium', 2], ['shops', 'high', 3],
    ['offices', 'low', 3], ['offices', 'medium', 5], ['offices', 'high', 10], ['offices', 'high', 13],
    ['industry', 'low', 2], ['industry', 'medium', 3], ['industry', 'high', 3],
  ] as const;

  it('keeps every part, lit wall and chimney on its own plot, for every plot size and many seeds', () => {
    for (const [type, density, floors] of KINDS) {
      for (let w = 1; w <= 4; w += 1) {
        for (let d = 1; d <= 4; d += 1) {
          for (let seed = 1; seed <= 30; seed += 1) {
            const shape = workShape(type, density, seed * 131, w * 8, d * 8, floors);
            expect(Math.min(shape.body.w, shape.body.d)).toBeGreaterThan(3);
            for (const part of [...shape.parts, ...(shape.lit ?? [])]) {
              const inside =
                Math.min(part.w, part.h, part.d) > 0 &&
                Math.abs(part.x) + part.w / 2 <= w * 4 + 0.001 &&
                Math.abs(part.z) + part.d / 2 <= d * 4 + 0.001;
              if (!inside) throw new Error(`${type} ${density} ${w}x${d} seed ${seed}: ${JSON.stringify(part)}`);
            }
            for (const outlet of shape.smoke ?? []) {
              expect(shape.parts.some((part) => part.kind === 'drum' && Math.abs(part.y + part.h - outlet.y) < 0.01 && part.x === outlet.x)).toBe(true);
            }
          }
        }
      }
    }
  });

  it('stays light, differs between neighbours, and only industry smokes', () => {
    for (const [type, density, floors] of KINDS) {
      const world = street('N', 'low');
      for (const building of world.buildings) Object.assign(building, { typeId: type, densityId: density, floors, form: { shops: 'shop', offices: 'office', industry: 'workshop' }[type] });
      const motion = emptyMotion();
      const each = buildBuildingMesh(world, undefined, motion).indices.length / 3 / world.buildings.length;
      expect(each, `${type} ${density}`).toBeLessThan(420);
      expect(motion.smoke.length > 0, type).toBe(type === 'industry');
      const looks = new Set(Array.from({ length: 20 }, (_, i) => JSON.stringify(workShape(type, density, i * 977, 16, 16, floors).parts)));
      expect(looks.size, `${type} ${density}`).toBeGreaterThan(5);
    }
  });
});

describe('each level looks different (owner request 2026-12-28)', () => {
  const FORMS = [
    ['homes', 'house', 2, 5], ['homes', 'row', 3, 5], ['homes', 'block', 6, 5],
    ['shops', 'low', 1, 3], ['shops', 'medium', 2, 3], ['shops', 'high', 3, 3],
    ['offices', 'low', 3, 3], ['offices', 'medium', 5, 3], ['offices', 'high', 10, 3],
    ['industry', 'low', 2, 3], ['industry', 'medium', 3, 3], ['industry', 'high', 3, 3],
  ] as const;
  const draw = (type: string, kind: string, seed: number, w: number, d: number, floors: number, level: number) =>
    type === 'homes' ? homeShape(kind, seed, w, d, floors, level) : workShape(type, kind, seed, w, d, floors, level);

  it('adds parts at every level, on every plot, without leaving it', () => {
    for (const [type, kind, floors, top] of FORMS) {
      for (let w = 1; w <= 4; w += 1) {
        for (let d = 1; d <= 4; d += 1) {
          for (let seed = 1; seed <= 12; seed += 1) {
            let last = 0;
            for (let level = 1; level <= top; level += 1) {
              // Same floors on purpose: the look alone has to tell the levels apart.
              const { parts } = draw(type, kind, seed * 131, w * 8, d * 8, floors, level);
              if (parts.length <= last) throw new Error(`${type} ${kind} ${w}x${d}: level ${level} looks like the one before`);
              last = parts.length;
              const out = parts.find((p) => Math.min(p.w, p.h, p.d) <= 0 || Math.abs(p.x) + p.w / 2 > w * 4 + 0.001 || Math.abs(p.z) + p.d / 2 > d * 4 + 0.001);
              if (out) throw new Error(`${type} ${kind} ${w}x${d} level ${level} seed ${seed}: ${JSON.stringify(out)}`);
            }
          }
        }
      }
    }
  });

  it('is drawn again when a building levels up', () => {
    const world = street('N');
    const before = buildBuildingMesh(world).indices.length;
    world.buildings[0].level = 2;
    expect(buildBuildingMesh(world).indices.length).toBeGreaterThan(before);
  });
});
