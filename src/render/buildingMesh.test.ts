import { describe, expect, it } from 'vitest';
import { flatWorld } from '../test/worlds';
import { CommandBus } from '../engine/commands';
import { placeCommand, planPlacement } from '../engine/placed';
import { placedCard } from '../engine/placedBuildings';
import { constructionDaysForSize } from '../engine/buildings';
import { CELL_METERS, type TerrainWorld } from '../engine/world';
import { buildBuildingMesh, siteStage, siteStageSignature, SITE_STAGES } from './buildingMesh';

/**
 * The parametric building mesh (buildings.md aspect 16, Phase 3 slice; P-3.5 step 3).
 *
 * The look comes from the placed card's own `looks` list, the door sits on the front the plan
 * chose, and everything is still one merged vertex-coloured buffer: no materials, no textures,
 * so a city of thousands stays one draw call.
 */

const OPTIONS = { mode: 'classic' as const, money: 100_000, residents: 5_000 };
const cottage = placedCard('cottage')!;

function streetWorld(): TerrainWorld {
  const world = flatWorld();
  for (let x = 8; x <= 20; x += 1) world.addRoadCell(x, 9);
  return world;
}

function placed(
  variant: number,
  front: 'N' | 'S' | 'E' | 'W' | null,
): { world: TerrainWorld; id: string } {
  const world = streetWorld();
  // Three floors, not the card's default two: P-3.7 draws the approved model at the default size
  // *and* floors, so these cases cover the parametric shape every other building still uses.
  const plan = planPlacement(world, cottage, { x: 10, z: 10 }, { x: 11, z: 11 }, 3, {
    ...OPTIONS,
    variant,
    front,
  });
  const bus = new CommandBus();
  bus.execute(placeCommand(world, plan, { day: 2, mode: 'classic' })!);
  // A finished building draws walls, roof and door; a site draws a scaffold instead.
  const building = world.buildings[0];
  building.state = 'built';
  building.daysLeft = 0;
  world.touchBuildings();
  return { world, id: building.id };
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

function colorOf(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1), 16);
  return [
    toLinear(((value >> 16) & 255) / 255),
    toLinear(((value >> 8) & 255) / 255),
    toLinear((value & 255) / 255),
  ];
}

const same = (a: number, b: number) => Math.abs(a - b) < 1e-4;

/** Every vertex painted in this colour, as positions. */
function verticesOfColor(mesh: ReturnType<typeof buildBuildingMesh>, hex: string): number[][] {
  const wanted = colorOf(hex);
  const out: number[][] = [];
  for (let index = 0; index < mesh.colors.length; index += 3) {
    if (
      same(mesh.colors[index], wanted[0]) &&
      same(mesh.colors[index + 1], wanted[1]) &&
      same(mesh.colors[index + 2], wanted[2])
    ) {
      out.push([mesh.positions[index], mesh.positions[index + 1], mesh.positions[index + 2]]);
    }
  }
  return out;
}

describe('building mesh: look and front (P-3.5 step 3)', () => {
  it('paints the placed card\'s chosen look, not the zone colour', () => {
    const first = placed(0, null);
    const second = placed(2, null);
    const lookA = cottage.looks[0];
    const lookB = cottage.looks[2];
    expect(lookA.wall).not.toBe(lookB.wall);

    const meshA = buildBuildingMesh(first.world);
    const meshB = buildBuildingMesh(second.world);
    expect(verticesOfColor(meshA, lookA.wall).length).toBeGreaterThan(0);
    expect(verticesOfColor(meshA, lookB.wall)).toHaveLength(0);
    expect(verticesOfColor(meshB, lookB.wall).length).toBeGreaterThan(0);
    expect(verticesOfColor(meshB, lookA.wall)).toHaveLength(0);
  });

  it('puts the door on the front the plan chose, and turns it with R', () => {
    const south = placed(0, 'S');
    const north = placed(0, 'N');
    const half = (south.world.size * CELL_METERS) / 2;
    const cz = ((10 + 11 + 1) / 2) * CELL_METERS - half;

    const doorSouth = verticesOfColor(buildBuildingMesh(south.world), '#5a4636');
    const doorNorth = verticesOfColor(buildBuildingMesh(north.world), '#5a4636');
    expect(doorSouth.length).toBeGreaterThan(0);
    expect(doorNorth.length).toBeGreaterThan(0);
    // Every door vertex of a south-facing house is on the +z side of its own middle.
    expect(doorSouth.every((point) => point[2] > cz)).toBe(true);
    expect(doorNorth.every((point) => point[2] < cz)).toBe(true);
  });

  it('keeps the whole city in one merged, vertex-coloured buffer (no materials)', () => {
    const { world } = placed(0, null);
    const mesh = buildBuildingMesh(world);
    expect(Object.keys(mesh).sort()).toEqual(['colors', 'facade', 'indices', 'normals', 'positions']);
    expect(mesh.positions.length).toBeGreaterThan(0);
    expect(mesh.positions.length).toBe(mesh.colors.length);
    expect(mesh.positions.length).toBe(mesh.normals.length);
  });
});

describe('building site progress', () => {
  function site(): { world: TerrainWorld; total: number } {
    const { world } = placed(0, null);
    const building = world.buildings[0];
    building.state = 'constructing';
    building.daysLeft = 1;
    // Use the real total the engine would have given this site.
    const total = constructionDaysForSize(building.cells.length, building.floors);
    building.daysLeft = total;
    world.touchBuildings();
    return { world, total };
  }

  it('starts at step 0 and reaches the last step just before it finishes', () => {
    const { world, total } = site();
    const building = world.buildings[0];
    expect(siteStage(building)).toBe(0);
    building.daysLeft = total * 0.01;
    expect(siteStage(building)).toBe(SITE_STAGES - 1);
  });

  it('never goes backwards as days pass and always stays in range', () => {
    const { world, total } = site();
    const building = world.buildings[0];
    let last = -1;
    for (let step = 0; step <= 20; step += 1) {
      building.daysLeft = total * (1 - step / 20);
      const stage = siteStage(building);
      expect(stage).toBeGreaterThanOrEqual(last);
      expect(stage).toBeGreaterThanOrEqual(0);
      expect(stage).toBeLessThan(SITE_STAGES);
      last = stage;
    }
  });

  it('draws taller walls inside the scaffold as the site advances', () => {
    const { world, total } = site();
    const building = world.buildings[0];
    const height = (mesh: ReturnType<typeof buildBuildingMesh>) => {
      let max = -Infinity;
      for (let i = 1; i < mesh.positions.length; i += 3) max = Math.max(max, mesh.positions[i]);
      return max;
    };
    const wallTop = (mesh: ReturnType<typeof buildBuildingMesh>) => {
      const wall = verticesOfColor(mesh, '#d3b48d');
      return wall.length ? Math.max(...wall.map((v) => v[1])) : -Infinity;
    };
    const early = wallTop(buildBuildingMesh(world));
    building.daysLeft = total * 0.5;
    const middle = wallTop(buildBuildingMesh(world));
    building.daysLeft = total * 0.05;
    const late = wallTop(buildBuildingMesh(world));
    expect(middle).toBeGreaterThan(early);
    expect(late).toBeGreaterThan(middle);
    expect(height(buildBuildingMesh(world))).toBeGreaterThan(0);
  });

  it('changes the signature only when a site moves to its next step', () => {
    const { world, total } = site();
    const building = world.buildings[0];
    const a = siteStageSignature(world.buildings);
    building.daysLeft = total * 0.99;
    expect(siteStageSignature(world.buildings)).toBe(a);
    building.daysLeft = total * 0.5;
    expect(siteStageSignature(world.buildings)).not.toBe(a);
  });
});
