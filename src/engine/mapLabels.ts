import living from '../data/livingMap.json';
import { homesHappiness } from './approval';
import type { Demand } from './buildings';
import { utilityMeters, type UtilityMeter } from './supplyInfo';
import type { UtilityCategoryId } from './utilities';
import type { TerrainWorld } from './world';
import { fillable, zoneAtValue } from './zones';

/**
 * The dark labels on the map (hud-toolbar.md, Living Map): good news and useful places, never a problem.
 * Problems are the city's own warnings (`cityWarnings.ts`). Every fact here is measured, not guessed: when
 * the city has nothing that meets the rule, there is no label.
 */

export const LABELS = living.labels;

export interface MapFact {
  id: string;
  kind: 'spot' | 'supply' | 'mood';
  /** Text keys and numbers for the bold line and the line under it. */
  title: string;
  line?: string;
  vars: Record<string, string | number>;
  supply?: UtilityCategoryId;
  /** Tile position, and metres above the ground. */
  x: number;
  z: number;
  up: number;
}

/**
 * The block of open land that would take the most homes: dry, empty, not zoned, close to a road the city
 * already has. Null when homes are not wanted or no block is big enough.
 */
export function goodSpotForHomes(world: TerrainWorld, demand: Demand): MapFact | null {
  if (demand.homes < LABELS.goodSpotDemand) return null;
  const block = LABELS.goodSpotBlockTiles;
  const reach = LABELS.goodSpotRoadTiles;
  const blocks = new Map<number, { n: number; x: number; z: number }>();
  const seen = new Uint8Array(world.size * world.size);
  const wide = Math.ceil(world.size / block);
  for (const road of world.roadCells) {
    const rx = road % world.size;
    const rz = Math.floor(road / world.size);
    for (let z = rz - reach; z <= rz + reach; z += 1) {
      for (let x = rx - reach; x <= rx + reach; x += 1) {
        if (!world.inBounds(x, z)) continue;
        const cell = world.cellIndex(x, z);
        if (seen[cell]) continue;
        seen[cell] = 1;
        if (!fillable(world, x, z) || world.buildingCells.has(cell) || zoneAtValue(world.zones[cell])) continue;
        const key = Math.floor(z / block) * wide + Math.floor(x / block);
        const item = blocks.get(key) ?? { n: 0, x: 0, z: 0 };
        blocks.set(key, { n: item.n + 1, x: item.x + x, z: item.z + z });
      }
    }
  }
  // The nearest to where people live wins between equal blocks: a far road end is no place to start a street.
  const homes = world.buildings.filter((item) => item.residents > 0);
  if (homes.length === 0) return null;
  const middle = { x: homes.reduce((sum, item) => sum + item.x0, 0) / homes.length, z: homes.reduce((sum, item) => sum + item.z0, 0) / homes.length };
  let best: { x: number; z: number; away: number } | null = null;
  for (const item of blocks.values()) {
    if (item.n < LABELS.goodSpotLeastTiles) continue;
    const at = { x: item.x / item.n, z: item.z / item.n };
    const away = Math.hypot(at.x - middle.x, at.z - middle.z);
    if (!best || away < best.away) best = { ...at, away };
  }
  return best ? { id: 'spot', kind: 'spot', title: 'label.goodSpot', line: 'label.goodSpotLine', vars: { n: Math.round(demand.homes) }, x: best.x, z: best.z, up: 2 } : null;
}

/** The block of homes with the best mood, when there are enough homes there to call it one. */
export function happiestBlock(world: TerrainWorld): MapFact | null {
  const size = LABELS.streetBlockTiles;
  const blocks = new Map<string, { people: number; mood: number; homes: number; x: number; z: number }>();
  for (const { home, happiness } of homesHappiness(world)) {
    const key = `${Math.floor(home.x0 / size)}:${Math.floor(home.z0 / size)}`;
    const item = blocks.get(key) ?? { people: 0, mood: 0, homes: 0, x: 0, z: 0 };
    item.people += home.residents;
    item.mood += happiness * home.residents;
    item.homes += 1;
    item.x += (home.x0 + home.x1 + 1) / 2;
    item.z += (home.z0 + home.z1 + 1) / 2;
    blocks.set(key, item);
  }
  let best: { mood: number; x: number; z: number } | null = null;
  for (const item of blocks.values()) {
    const mood = item.mood / item.people;
    if (item.homes < LABELS.streetLeastHomes || mood < LABELS.streetLeastMood || (best && mood <= best.mood)) continue;
    best = { mood, x: item.x / item.homes, z: item.z / item.homes };
  }
  return best ? { id: 'happiest', kind: 'mood', title: 'label.happiest', line: 'label.happiestLine', vars: { n: Math.round(best.mood) }, x: best.x, z: best.z, up: 12 } : null;
}

/** The fullest supply that is still fine, over its biggest plant: "Water 64% used". */
export function supplyFact(world: TerrainWorld, meters: readonly UtilityMeter[] = utilityMeters(world)): MapFact | null {
  const meter = meters
    .filter((item) => item.state === 'ok' && item.used > 0)
    .sort((a, b) => b.percent - a.percent)[0];
  const plant = meter && world.utilities.find((record) => record.categoryId === meter.kind && record.state === 'running');
  if (!plant) return null;
  return {
    id: `supply-${meter.kind}`, kind: 'supply', supply: meter.kind, title: `label.supply.${meter.kind}`, vars: { n: Math.round(meter.percent) },
    x: (plant.x0 + plant.x1 + 1) / 2, z: (plant.z0 + plant.z1 + 1) / 2, up: 16,
  };
}

/** The facts that mean looking at the whole city: asked once a day and after a change. */
export function mapFacts(world: TerrainWorld, demand: Demand): MapFact[] {
  return [goodSpotForHomes(world, demand), happiestBlock(world)].filter((fact) => fact !== null);
}

/** The same facts with the numbers of this moment, so a label never says something else than the ring and the panels. */
export function factsNow(world: TerrainWorld, facts: readonly MapFact[], demand: Demand, meters: readonly UtilityMeter[]): MapFact[] {
  const spot = facts.find((fact) => fact.kind === 'spot');
  return [
    spot && demand.homes >= LABELS.goodSpotDemand ? { ...spot, vars: { n: Math.round(demand.homes) } } : null,
    supplyFact(world, meters),
    ...facts.filter((fact) => fact.kind !== 'spot'),
  ].filter((fact) => fact !== null);
}

export interface LabelBox {
  id: string;
  /** The point on the screen the label stands on, and its size. */
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Which labels can be shown now, the most important first: all of it on the free part of the screen, and
 * none over a panel or another label.
 */
export function labelsThatFit(labels: readonly LabelBox[], area: Rect, taken: readonly Rect[], most = Infinity): Set<string> {
  const shown = new Set<string>();
  const used: Rect[] = [...taken];
  for (const label of labels) {
    if (shown.size >= most) break;
    const box = { left: label.x - label.width / 2, right: label.x + label.width / 2, top: label.y - label.height, bottom: label.y };
    if (box.left < area.left || box.right > area.right || box.top < area.top || box.bottom > area.bottom) continue;
    const gap = LABELS.gapPixels;
    if (used.some((other) => box.left < other.right + gap && box.right > other.left - gap && box.top < other.bottom + gap && box.bottom > other.top - gap)) continue;
    used.push(box);
    shown.add(label.id);
  }
  return shown;
}

/** The first sentence in bold and the rest under it. The full stop goes with the bold line. */
export function headAndRest(text: string): [string, string] {
  const end = text.search(/[.!?] /);
  return end < 0 ? [text.replace(/\.$/, ''), ''] : [text.slice(0, end + (text[end] === '.' ? 0 : 1)), text.slice(end + 2)];
}
