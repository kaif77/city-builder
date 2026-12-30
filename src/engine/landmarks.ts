import landmarkData from '../data/landmarks.json';
import { BUILDERS, buildersOn, lineRefusal, projectRefusal } from './builders';
import { savedBuiltWith, type BuiltWith } from './buildersState';
import type { Command } from './commands';
import { decorCard } from './decor';
import { CELL_METERS, type ModeId, type TerrainWorld, type TileCoord } from './world';
import { redoCheck } from './redoCheck';

/**
 * Landmarks (Phase 13B, `docs/specs/building-catalog.md` §19; owner answers 1a, 2a and 9a).
 *
 * Five cards, **one of each per city**. A landmark is its own record rather than a zoned building:
 * it pays no tax, needs no road, and gives the whole city its bonus — approval, land value around
 * it, a share of every shop's income, or (Phase 15B) tourism points. `attraction` is read by
 * `tourism.ts`; nothing here computes a visitor.
 *
 * Every number is in `src/data/landmarks.json`.
 */

export interface LandmarkCard {
  id: string;
  nameKey: string;
  descriptionKey: string;
  cost: number;
  w: number;
  d: number;
  unlockResidents: number;
  approval?: number;
  landValue?: number;
  landValueRadiusMeters?: number;
  shopIncomePercent?: number;
  /** Tourism points the landmark is worth (`tourism.ts`, Phase 15B). */
  attraction?: number;
  form: string;
}

/** The tool that builds a landmark card. It is a press: the card is anchored at its top-left cell. */
export const LANDMARK_TOOL = 'landmark:place';

export const LANDMARK_CARDS = landmarkData.cards as LandmarkCard[];
export const LANDMARK_RULES = {
  maxSlopePercent: landmarkData.maxSlopePercent,
} as const;

const CARD_BY_ID = new Map(LANDMARK_CARDS.map((card) => [card.id, card]));

export function landmarkCard(id: string | null | undefined): LandmarkCard | undefined {
  return id ? CARD_BY_ID.get(id) : undefined;
}

export interface LandmarkRecord extends BuiltWith {
  /** Days of work left on a big project; missing once it stands (builder-teams.md §22). */
  left?: number;
  paused?: boolean;
  id: string;
  cardId: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  builtDay: number;
  paid: number;
}

export function landmarkBuilt(world: TerrainWorld, cardId: string): LandmarkRecord | undefined {
  return world.landmarks.find((record) => record.cardId === cardId);
}

export interface LandmarkPlan {
  card: LandmarkCard;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  tiles: TileCoord[];
  price: number;
  allowed: boolean;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
}

/** What one click would build. The card is anchored at its top-left corner under the pointer. */
export function planLandmark(
  world: TerrainWorld,
  cardId: string,
  at: TileCoord,
  options: { mode: ModeId; money: number | null; residents: number },
): LandmarkPlan | null {
  const card = landmarkCard(cardId);
  if (!card) return null;
  const x0 = Math.round(at.x);
  const z0 = Math.round(at.z);
  const x1 = x0 + card.w - 1;
  const z1 = z0 + card.d - 1;
  const tiles: TileCoord[] = [];
  for (let z = z0; z <= z1; z += 1) {
    for (let x = x0; x <= x1; x += 1) tiles.push({ x, z });
  }
  const free = options.mode === 'sandbox' || options.money === null;
  const plan: LandmarkPlan = {
    card,
    x0,
    z0,
    x1,
    z1,
    tiles,
    price: free ? 0 : card.cost,
    allowed: false,
    reasonKey: null,
  };
  if (landmarkBuilt(world, card.id)) return { ...plan, reasonKey: 'msg.landmarks.onlyOne' };
  if (!world.inBounds(x0, z0) || !world.inBounds(x1, z1)) return { ...plan, reasonKey: 'msg.place.outside' };
  if (tiles.some((cell) => world.isWater(cell.x, cell.z))) return { ...plan, reasonKey: 'msg.place.water' };
  if (tiles.some((cell) => world.slopePercent(cell.x, cell.z) > LANDMARK_RULES.maxSlopePercent)) {
    return { ...plan, reasonKey: 'msg.place.tooSteep' };
  }
  const blocked = tiles.find(
    (cell) => world.occupantAt(cell.x, cell.z) || world.roadCells.has(world.cellIndex(cell.x, cell.z)),
  );
  if (blocked) return { ...plan, reasonKey: 'msg.place.blocked', reasonVars: { name: world.occupantAt(blocked.x, blocked.z)?.nameKey ?? 'map.blocker.road' } };
  if (options.mode !== 'sandbox' && options.residents < card.unlockResidents) {
    return { ...plan, reasonKey: 'msg.lock.population', reasonVars: { n: card.unlockResidents } };
  }
  if (!free && options.money !== null && options.money < card.cost) {
    return { ...plan, reasonKey: 'msg.money.notEnough', reasonVars: { cost: card.cost } };
  }
  const project = projectRefusal(world) ?? lineRefusal(world, null);
  if (project) return { ...plan, reasonKey: project.key, reasonVars: project.vars };
  return { ...plan, allowed: true };
}

/** Build the landmark: one charge, its cells claimed, one undo step. */
export function landmarkCommand(world: TerrainWorld, plan: LandmarkPlan, day: number): Command | null {
  if (!plan.allowed) return null;
  const record: LandmarkRecord = {
    id: `l${world.nextLandmarkId}`,
    cardId: plan.card.id,
    x0: plan.x0,
    z0: plan.z0,
    x1: plan.x1,
    z1: plan.z1,
    builtDay: day,
    paid: plan.price,
    ...(buildersOn(world) ? { left: BUILDERS.project.days } : {}),
  };
  world.nextLandmarkId += 1;
  // A prop standing where the landmark goes is displaced and refunded, the same rule a grown
  // building follows (`decoration-surfaces.md` §4). Undo puts the prop back and takes the refund back.
  const displaced = world.decor.filter((item) =>
    plan.tiles.some((cell) => cell.x === item.x && cell.z === item.z),
  );
  const refund = displaced.reduce((sum, item) => sum + (decorCard(item.cardId)?.price ?? 0), 0);
  const charge = plan.price - refund;
  const pay = (sign: 1 | -1) => {
    if (world.treasury === null || charge === 0) return;
    world.treasury = Math.round((world.treasury - sign * charge) * 100) / 100;
  };
  return {
    labelKey: 'cmd.landmark',
    // The prop refund is part of the same step, so the recorded delta is what the city actually paid.
    moneyDelta: -charge,
    canUndo: () => ({ ok: true }),
    canRedo: () => redoCheck(world, plan.tiles, charge),
    do: () => {
      world.landmarks = [...world.landmarks, record];
      for (const cell of plan.tiles) world.addBuildingCell(cell.x, cell.z, plan.card.nameKey, record.id);
      if (displaced.length > 0) {
        const gone = new Set(displaced.map((item) => item.id));
        world.decor = world.decor.filter((item) => !gone.has(item.id));
        world.markCellsDirty(displaced.map((item) => ({ x: item.x, z: item.z })));
        world.touchDecor();
      }
      world.markCellsDirty(plan.tiles);
      world.touchLandmarks();
      pay(1);
    },
    undo: () => {
      world.landmarks = world.landmarks.filter((entry) => entry.id !== record.id);
      for (const cell of plan.tiles) world.removeBuildingCell(cell.x, cell.z);
      if (displaced.length > 0) {
        world.decor = [...world.decor, ...displaced.map((item) => ({ ...item }))];
        world.markCellsDirty(displaced.map((item) => ({ x: item.x, z: item.z })));
        world.touchDecor();
      }
      world.markCellsDirty(plan.tiles);
      world.touchLandmarks();
      pay(-1);
    },
  };
}

/** The finished ones: a landmark brings nothing while it is being built. */
export const standing = (world: TerrainWorld): LandmarkRecord[] => world.landmarks.filter((record) => !record.left);

export interface LandmarkBonuses {
  /** Flat approval points the city's landmarks are worth together. */
  approval: number;
  /** Percent added to every shop's income (10 = +10 %). */
  shopIncomePercent: number;
}

/** The city-wide bonuses, read by approval and the budget. One landmark each, so a plain sum. */
export function landmarkBonuses(world: TerrainWorld): LandmarkBonuses {
  let approval = 0;
  let shopIncomePercent = 0;
  for (const record of standing(world)) {
    const card = landmarkCard(record.cardId);
    if (!card) continue;
    approval += card.approval ?? 0;
    shopIncomePercent += card.shopIncomePercent ?? 0;
  }
  return { approval: Math.round(approval * 10) / 10, shopIncomePercent };
}

export function landmarkApproval(world: TerrainWorld): number {
  return landmarkBonuses(world).approval;
}

/** Every shop's income multiplier: 1 with no landmark, 1.10 with a depot. */
export function landmarkShopFactor(world: TerrainWorld): number {
  return 1 + landmarkBonuses(world).shopIncomePercent / 100;
}

/**
 * The land-value bonus a landmark gives, greatest first: every cell within the card's radius takes
 * its value, and the strongest landmark wins on a cell two of them reach.
 */
export function landmarkLandValueField(world: TerrainWorld): Float32Array {
  const size = world.size;
  const field = new Float32Array(size * size);
  for (const record of standing(world)) {
    const card = landmarkCard(record.cardId);
    if (!card?.landValue) continue;
    const radius = Math.max(0, Math.round((card.landValueRadiusMeters ?? 0) / CELL_METERS));
    const cx = Math.floor((record.x0 + record.x1) / 2);
    const cz = Math.floor((record.z0 + record.z1) / 2);
    for (let dz = -radius; dz <= radius; dz += 1) {
      const z = cz + dz;
      if (z < 0 || z >= size) continue;
      for (let dx = -radius; dx <= radius; dx += 1) {
        const x = cx + dx;
        if (x < 0 || x >= size) continue;
        if (dx * dx + dz * dz > radius * radius) continue;
        const index = z * size + x;
        if (card.landValue > field[index]) field[index] = card.landValue;
      }
    }
  }
  return field;
}

export function landmarkValueAt(world: TerrainWorld, x: number, z: number): number {
  const field = landmarkLandValueField(world);
  if (!world.inBounds(x, z)) return 0;
  return field[world.cellIndex(x, z)] ?? 0;
}

export function landmarksToSave(world: TerrainWorld): LandmarkRecord[] {
  return world.landmarks.map((record) => ({ ...record }));
}

export function applySavedLandmarks(world: TerrainWorld, raw: unknown): void {
  world.landmarks = [];
  let next = 1;
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (!entry || typeof entry !== 'object') continue;
      const item = entry as Record<string, unknown>;
      const cardId = typeof item.cardId === 'string' ? item.cardId : '';
      const card = landmarkCard(cardId);
      if (!card) continue;
      if (world.landmarks.some((record) => record.cardId === cardId)) continue;
      const x0 = Number(item.x0);
      const z0 = Number(item.z0);
      if (!world.inBounds(x0, z0) || !world.inBounds(x0 + card.w - 1, z0 + card.d - 1)) continue;
      const id = typeof item.id === 'string' && item.id ? item.id : `l${next}`;
      const paid = Number(item.paid);
      const builtDay = Number(item.builtDay);
      world.landmarks.push({
        id,
        cardId,
        x0,
        z0,
        x1: x0 + card.w - 1,
        z1: z0 + card.d - 1,
        builtDay: Number.isFinite(builtDay) ? builtDay : 0,
        paid: Number.isFinite(paid) ? paid : card.cost,
        ...(Number(item.left) > 0 ? { left: Math.min(BUILDERS.project.days, Number(item.left)) } : {}),
        ...(item.paused === true && Number(item.left) > 0 ? { paused: true } : {}),
        ...savedBuiltWith(item),
      });
      for (let z = z0; z < z0 + card.d; z += 1) {
        for (let x = x0; x < x0 + card.w; x += 1) world.addBuildingCell(x, z, card.nameKey, id);
      }
      const numeric = Number(id.replace(/^l/, ''));
      if (Number.isFinite(numeric)) next = Math.max(next, Math.floor(numeric) + 1);
    }
  }
  world.nextLandmarkId = next;
  world.touchLandmarks();
}
