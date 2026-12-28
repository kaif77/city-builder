import { flatWorld } from './worlds';
import { layStreets } from './perfCity';
import { lotsOf } from '../engine/lots';
import { startBuilding } from '../engine/buildings';
import { zoneValue } from '../engine/zones';
import { utilityCard, type UtilityRecord } from '../engine/utilities';
import { cellsOfRect, serviceCard, type ServiceRecord } from '../engine/services';
import { syncEducation } from '../engine/education';
import type { TerrainWorld } from '../engine/world';

/**
 * The test cities of "Smooth up to 50,000 residents" (DECISIONS 2026-12-28): real streets, lots and
 * buildings from the game's own rules, with plants and services, in Classic mode. Every figure is fixed
 * by the arguments, so two runs measure the same city.
 */
export type SpeedCityKind = 'highrise' | 'mixed';

const HOMES: Record<SpeedCityKind, string[]> = {
  highrise: ['high', 'high', 'high', 'medium'],
  mixed: ['low', 'low', 'low', 'low', 'medium', 'medium', 'high'],
};
/** One block in five is work; the rest are homes, until the residents are reached. */
const WORK = [
  ['shops', 'medium'],
  ['industry', 'medium'],
  ['offices', 'medium'],
] as const;

function addUtility(world: TerrainWorld, cardId: string, x: number, z: number): void {
  const card = utilityCard(cardId)!;
  const cells = cellsOfRect(x, z, x + card.w - 1, z + card.d - 1);
  const id = `u${world.nextUtilityId}`;
  world.nextUtilityId += 1;
  const record: UtilityRecord = {
    id, cardId, categoryId: card.categoryId, nameKey: card.nameKey, x0: x, z0: z, x1: x + card.w - 1, z1: z + card.d - 1,
    cells, state: 'running', daysLeft: 0, builtDay: 1, paid: 0, stored: 0,
  };
  world.utilities = [...world.utilities, record];
  for (const cell of cells) world.addBuildingCell(cell.x, cell.z, card.nameKey, id);
}

function addService(world: TerrainWorld, cardId: string, x: number, z: number): void {
  const card = serviceCard(cardId)!;
  const id = `s${world.nextServiceId}`;
  world.nextServiceId += 1;
  const record: ServiceRecord = {
    id, cardId, serviceId: card.serviceId, x0: x, z0: z, x1: x + card.w - 1, z1: z + card.d - 1,
    daysLeft: 0, builtDay: 1, paid: 0, switchedOff: false, equipLevel: 0,
  };
  world.services = [...world.services, record];
  for (const cell of cellsOfRect(x, z, record.x1, record.z1)) world.addBuildingCell(cell.x, cell.z, card.nameKey, id);
}

export function buildSpeedCity(residents: number, kind: SpeedCityKind, size = 256): TerrainWorld {
  const spacing = 8;
  const world = flatWorld({ size, mode: 'classic' });
  layStreets(world, spacing);
  world.treasury = 1_000_000;
  const blocks: Array<{ x: number; z: number; d: number }> = [];
  for (let z = 3; z + spacing < size - 2; z += spacing) {
    for (let x = 3; x + spacing < size - 2; x += spacing) {
      blocks.push({ x, z, d: Math.hypot(x - size / 2, z - size / 2) });
    }
  }
  blocks.sort((a, b) => a.d - b.d || a.z - b.z || a.x - b.x);

  let people = 0;
  const services = ['clinic', 'policeStation', 'fireStation', 'kindergarten', 'primarySchool', 'highSchool', 'park', 'medicalCentre'];
  const plants = ['gasPlant', 'waterworks', 'sewagePlant', 'landfill'];
  let block = 0;
  for (; block < blocks.length && people < residents; block += 1) {
    const { x, z } = blocks[block];
    if (block % 9 === 4) {
      addService(world, services[Math.floor(block / 9) % services.length], x, z);
      continue;
    }
    if (block % 9 === 7) {
      const id = plants[Math.floor(block / 9) % plants.length];
      addUtility(world, id, x, z);
      continue;
    }
    const work = block % 5 === 2 ? WORK[Math.floor(block / 5) % WORK.length] : null;
    const value = work ? zoneValue(work[0], work[1]) : zoneValue('homes', HOMES[kind][block % HOMES[kind].length]);
    for (let cz = z; cz < z + spacing - 1; cz += 1) {
      for (let cx = x; cx < x + spacing - 1; cx += 1) {
        if (!world.roadCells.has(world.cellIndex(cx, cz))) world.zones[world.cellIndex(cx, cz)] = value;
      }
    }
    world.invalidateLots();
    if (block % 24 === 0 || people > residents * 0.9) people = grow(world, residents, people);
  }
  grow(world, residents, people);
  world.touchUtilities();
  world.touchServices();
  world.touchBuildings();
  syncEducation(world);
  return world;
}

/** Stand a finished, full building on every lot that has none yet; returns the residents. */
function grow(world: TerrainWorld, target: number, start: number): number {
  let people = start;
  for (const lot of lotsOf(world)) {
    if (people >= target) break;
    if (!lot.frontage || world.occupantAt(lot.cells[0].x, lot.cells[0].z)) continue;
    const building = startBuilding(world, lot);
    if (!building) continue;
    building.daysLeft = 0;
    building.moveInLeft = 0;
    building.state = 'built';
    if (building.typeId === 'homes') {
      building.residents = building.capacity;
      people += building.residents;
    } else building.jobs = building.capacity;
  }
  world.population = people;
  world.touchBuildings();
  return people;
}
