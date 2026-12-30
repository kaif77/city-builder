import {
  buildingDef,
  constructionDaysForSize,
  cutTreesAt,
  type BuildingRecord,
} from './buildings';
import type { Command } from './commands';
import {
  PLACED_RULES,
  clampFloors,
  clampSize,
  defaultSize,
  placedCapacity,
  placedCard,
  placedPrice,
  type PlacedCard,
} from './placedBuildings';
import type { LotEdge } from './lots';
import { industryPlacementRefusal } from './industry';
import { supplyWarning } from './utilities';
import { hasFrontage, zoneValue } from './zones';
import { buildRefusal } from './ladder';
import { lineNote, lineRefusal } from './builders';
import type { ModeId, TerrainWorld, TileCoord } from './world';
import { redoCheck } from './redoCheck';

/**
 * Placing a building from a card (P-3.5): the outline the player drags, every refusal the spec
 * lists, the price, and the one undo step that takes it away again.
 *
 * The rules here are the placed half of `docs/specs/buildings.md` §3. Grown buildings are validated
 * by zoning instead (P-3.4) — this file never touches a lot.
 */

export const PLACE_TOOL = 'place';

export interface PlacementOptions {
  mode: ModeId;
  /** `null` in Sandbox and for a city with no treasury: placing costs nothing. */
  money: number | null;
  residents: number;
  /** The look picked on the panel (Tab cycles it); defaults to the first. */
  variant?: number;
  /** The front the player turned with R; `null`/missing means "face the nearest street". */
  front?: LotEdge | null;
}

export interface PlacementPlan {
  card: PlacedCard;
  /** Every cell of the clamped outline, in row order. */
  tiles: TileCoord[];
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  w: number;
  d: number;
  floors: number;
  /** The look index this plan will write on the building. */
  variant: number;
  /** The side the front (door) faces, already turned if the player pressed R. */
  front: LotEdge;
  /** Residents (homes) or jobs (the rest) at this size. */
  capacity: number;
  /** What it costs now: 0 when the city has no money (Sandbox) or the card is free. */
  price: number;
  allowed: boolean;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
  /** Allowed, but worth saying: no road reaches this spot yet. */
  warningKey?: string;
  warningVars?: Record<string, string | number>;
  /** The drag hit the card's largest legal outline. */
  atLimit: boolean;
}

/**
 * The footprint a drag covers. Clamped to the card's minimum and maximum, grown away from the
 * anchor in the direction the pointer went, so dragging up or left works as well as down or right.
 * A press without a drag places the card's default size.
 */
export function placementRect(
  anchor: TileCoord,
  pointer: TileCoord,
  card: PlacedCard,
): { x0: number; z0: number; x1: number; z1: number; w: number; d: number; atLimit: boolean } {
  const still = pointer.x === anchor.x && pointer.z === anchor.z;
  const wanted = still
    ? defaultSize(card)
    : clampSize(card, Math.abs(pointer.x - anchor.x) + 1, Math.abs(pointer.z - anchor.z) + 1);
  const { w, d } = wanted;
  const x0 = pointer.x >= anchor.x ? anchor.x : anchor.x - (w - 1);
  const z0 = pointer.z >= anchor.z ? anchor.z : anchor.z - (d - 1);
  return {
    x0,
    z0,
    x1: x0 + w - 1,
    z1: z0 + d - 1,
    w,
    d,
    atLimit: !still && (w === card.size.maxW || d === card.size.maxD),
  };
}

function cellsOf(x0: number, z0: number, x1: number, z1: number): TileCoord[] {
  const cells: TileCoord[] = [];
  for (let z = z0; z <= z1; z += 1) {
    for (let x = x0; x <= x1; x += 1) cells.push({ x, z });
  }
  return cells;
}

/**
 * What one drag would place, and why not when it cannot. Refusals are checked in the order a player
 * would hit them: off the map, water, a slope, something in the way, a locked card, the money.
 * A footprint with no road is **allowed** with a warning (spec §3): it waits for its street.
 */
export function planPlacement(
  world: TerrainWorld,
  card: PlacedCard,
  anchor: TileCoord,
  pointer: TileCoord,
  floorsIn: number,
  options: PlacementOptions,
): PlacementPlan {
  const rect = placementRect(anchor, pointer, card);
  const floors = clampFloors(card, floorsIn);
  const variant = clampVariant(card, options.variant ?? 0);
  const front = options.front ?? frontSide(world, rect.x0, rect.z0, rect.x1, rect.z1);
  const tiles = cellsOf(rect.x0, rect.z0, rect.x1, rect.z1);
  const capacity = placedCapacity(card, tiles.length, floors);
  const free = options.mode === 'sandbox' || options.money === null;
  const price = free ? 0 : placedPrice(card, tiles.length, floors);
  const plan: PlacementPlan = {
    card,
    tiles,
    x0: rect.x0,
    z0: rect.z0,
    x1: rect.x1,
    z1: rect.z1,
    w: rect.w,
    d: rect.d,
    floors,
    variant,
    front,
    capacity,
    price,
    allowed: false,
    reasonKey: null,
    atLimit: rect.atLimit,
  };

  if (!world.inBounds(rect.x0, rect.z0) || !world.inBounds(rect.x1, rect.z1)) {
    return { ...plan, reasonKey: 'msg.place.outside' };
  }
  if (world.isWater(tiles[0].x, tiles[0].z) || tiles.some((cell) => world.isWater(cell.x, cell.z))) {
    return { ...plan, reasonKey: 'msg.place.water' };
  }
  const steep = tiles.find((cell) => world.slopePercent(cell.x, cell.z) > PLACED_RULES.maxSlopePercent);
  if (steep) return { ...plan, reasonKey: 'msg.place.tooSteep' };

  // Something in the way: a building, scenery, a road tile or a prop. The first name is shown and
  // the rest are counted, so the message says what is actually there.
  const blocked = tiles.filter(
    (cell) => world.occupantAt(cell.x, cell.z) || world.roadCells.has(world.cellIndex(cell.x, cell.z)),
  );
  if (blocked.length > 0) {
    const first = blocked[0];
    const occupant = world.occupantAt(first.x, first.z);
    const name = occupant?.nameKey ?? 'map.blocker.road';
    const more = blocked.length - 1;
    return {
      ...plan,
      reasonKey: more > 0 ? 'msg.place.blockedMore' : 'msg.place.blocked',
      reasonVars: more > 0 ? { name, n: more } : { name },
    };
  }

  if (options.mode !== 'sandbox' && options.residents < card.unlockResidents) {
    return { ...plan, reasonKey: 'msg.lock.population', reasonVars: { n: card.unlockResidents } };
  }
  // A specialised industry card needs its resource under the footprint (industry-trade.md §3).
  const missingResource = industryPlacementRefusal(world, card.id, tiles);
  if (missingResource) {
    return { ...plan, reasonKey: missingResource.key, reasonVars: missingResource.vars };
  }
  // The failure ladder speaks here (P-5.8): in the red a new building is refused by name, and a
  // free spot costs nothing so it is never refused.
  const refusal = free ? null : buildRefusal(world, options.money, price);
  if (refusal) return { ...plan, reasonKey: refusal, reasonVars: { cost: price } };
  const line = lineRefusal(world, card.id);
  if (line) return { ...plan, reasonKey: line.key, reasonVars: line.vars };

  // Allowed. A spot with no street is legal and simply waits (spec §3).
  const reached = tiles.some((cell) => hasFrontage(world, cell.x, cell.z));
  const warning = reached
    ? supplyWarning(world, { x0: rect.x0, z0: rect.z0, x1: rect.x1, z1: rect.z1, typeId: card.typeId, capacity })
    : { key: 'msg.place.noAccess' };
  return { ...plan, allowed: true, warningKey: warning?.key ?? lineNote(world, card.id), warningVars: warning?.vars };
}

/**
 * One placed building: its record, its cells, the charge, and one undo step. Undo takes the
 * building away again and the money comes back with it (spec §11).
 */
export function placeCommand(
  world: TerrainWorld,
  plan: PlacementPlan,
  options: { day: number; mode: ModeId },
): Command | null {
  if (!plan.allowed || plan.tiles.length === 0) return null;
  const card = plan.card;
  const def = buildingDef(card.typeId, card.densityId);
  if (!def) return null;
  const cells: TileCoord[] = plan.tiles.map((cell) => ({ ...cell }));
  const id = `b${world.nextBuildingId}`;
  world.nextBuildingId += 1;
  const building: BuildingRecord = {
    id,
    typeId: card.typeId,
    densityId: card.densityId,
    // The dictionary name of the grown type it stands in for: the panel and the feed agree with it.
    nameKey: def.nameKey,
    form: card.form,
    zoneValue: zoneValue(card.typeId, card.densityId),
    x0: plan.x0,
    z0: plan.z0,
    x1: plan.x1,
    z1: plan.z1,
    cells,
    floors: plan.floors,
    level: 1,
    state: 'constructing',
    builtDay: 0,
    daysLeft: constructionDaysForSize(cells.length, plan.floors),
    moveInLeft: 0,
    capacity: plan.capacity,
    residents: 0,
    jobs: 0,
    placedBy: 'player',
    cardId: card.id,
    variant: plan.variant,
    front: plan.front,
    paid: plan.price,
    placedDay: options.day,
    noSewageDays: 0,
  };
  // The charge moves with the building, the same way a road's does: the command owns the money,
  // so one undo step gives back exactly what one placement took (spec §11).
  const pay = (sign: 1 | -1) => {
    if (world.treasury === null || plan.price === 0) return;
    world.treasury = Math.round((world.treasury - sign * plan.price) * 100) / 100;
  };
  return {
    labelKey: 'cmd.place',
    moneyDelta: -plan.price,
    canUndo: () => ({ ok: true }),
    canRedo: () => redoCheck(world, cells, plan.price),
    do: () => {
      world.buildings = [...world.buildings, building];
      for (const cell of cells) world.addBuildingCell(cell.x, cell.z, card.nameKey, id);
      cutTreesAt(world, cells);
      world.markCellsDirty(cells);
      world.touchBuildings();
      pay(1);
    },
    undo: () => {
      world.buildings = world.buildings.filter((item) => item.id !== id);
      for (const cell of cells) world.removeBuildingCell(cell.x, cell.z);
      world.markCellsDirty(cells);
      world.touchBuildings();
      pay(-1);
    },
  };
}

/** The card a place-tool hover is planning, or null when no card is picked. */
export function placeCardOf(cardId: string | undefined | null): PlacedCard | null {
  return cardId ? (placedCard(cardId) ?? null) : null;
}

/** Keep a look index inside the card's own list, so Tab can wrap in both directions. */
export function clampVariant(card: PlacedCard, variant: number): number {
  const count = Math.max(1, card.variants);
  const value = Number.isFinite(variant) ? Math.round(variant) : 0;
  return ((value % count) + count) % count;
}

/** N → E → S → W: the way R turns a front (DECISIONS, P-3.5 step 3). */
export function rotateFront(front: LotEdge): LotEdge {
  const order: LotEdge[] = ['N', 'E', 'S', 'W'];
  return order[(order.indexOf(front) + 1) % order.length];
}

/**
 * The side a new building should face: the nearest street within 4 cells (the reach a lot uses).
 * N and S are checked before W and E on the same ring, so a corner site always picks the same side.
 */
export function frontSide(
  world: TerrainWorld,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
): LotEdge {
  const reach = 4;
  for (let d = 1; d <= reach; d += 1) {
    for (let x = x0 - d; x <= x1 + d; x += 1) {
      if (world.inBounds(x, z0 - d) && world.roadCells.has(world.cellIndex(x, z0 - d))) return 'N';
      if (world.inBounds(x, z1 + d) && world.roadCells.has(world.cellIndex(x, z1 + d))) return 'S';
    }
    for (let z = z0 - d + 1; z <= z1 + d - 1; z += 1) {
      if (world.inBounds(x0 - d, z) && world.roadCells.has(world.cellIndex(x0 - d, z))) return 'W';
      if (world.inBounds(x1 + d, z) && world.roadCells.has(world.cellIndex(x1 + d, z))) return 'E';
    }
  }
  return 'S';
}

/** The placed building under a cell, when it came from a card and may be stretched. */
export function stretchTarget(world: TerrainWorld, tile: TileCoord): BuildingRecord | null {
  const occupant = world.occupantAt(tile.x, tile.z);
  if (occupant?.kind !== 'building') return null;
  const building = world.buildingById(occupant.id);
  if (!building || building.placedBy !== 'player' || !building.cardId) return null;
  return placedCard(building.cardId) ? building : null;
}

/**
 * What stretching an existing placed building would do (P-3.5 step 3).
 *
 * The corner nearest the press stays put and the opposite corner follows the pointer, so a stretch
 * grows or shrinks the building where it stands instead of moving it. Only the **added** cells are
 * checked: the ones the building already holds are its own.
 */
export interface StretchPlan {
  building: BuildingRecord;
  card: PlacedCard;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  w: number;
  d: number;
  tiles: TileCoord[];
  /** Cells the building would gain and lose. */
  added: TileCoord[];
  removed: TileCoord[];
  floors: number;
  capacity: number;
  /** The building's whole price at the new size. */
  price: number;
  /** What the player paid for it before. */
  paid: number;
  /** The move fee, part of `delta` (0 for a stretch, a wing or a cut). */
  fee: number;
  /** Which gesture made this plan; the undo label and the toast read it. */
  kind: StretchMode;
  /** `price − paid + fee`: positive is charged, negative is paid back. */
  delta: number;
  allowed: boolean;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
  warningKey?: string;
  atLimit: boolean;
}

export type StretchMode = 'stretch' | 'wing' | 'cut' | 'move';

interface StretchRect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  w: number;
  d: number;
}

/** A corner stretch: the corner nearest the press stays, the opposite one follows the pointer. */
function rectOfStretch(
  building: BuildingRecord,
  press: TileCoord,
  pointer: TileCoord,
  card: PlacedCard,
): StretchRect {
  const leftEdge = press.x <= (building.x0 + building.x1) / 2;
  const topEdge = press.z <= (building.z0 + building.z1) / 2;
  const fixedX = leftEdge ? building.x1 : building.x0;
  const fixedZ = topEdge ? building.z1 : building.z0;
  let x0 = leftEdge ? Math.min(pointer.x, fixedX) : fixedX;
  let x1 = leftEdge ? fixedX : Math.max(pointer.x, fixedX);
  let z0 = topEdge ? Math.min(pointer.z, fixedZ) : fixedZ;
  let z1 = topEdge ? fixedZ : Math.max(pointer.z, fixedZ);
  const size = clampSize(card, x1 - x0 + 1, z1 - z0 + 1);
  if (leftEdge) x0 = x1 - size.w + 1;
  else x1 = x0 + size.w - 1;
  if (topEdge) z0 = z1 - size.d + 1;
  else z1 = z0 + size.d - 1;
  return { x0, z0, x1, z1, w: size.w, d: size.d };
}

/**
 * A wing or a cut drags one edge along the axis the pointer moved on: outward grows a strip
 * (a wing), inward takes one away (a cut). The opposite edge never moves, and the card's limits
 * still clamp the result, so a cut stops at the minimum and a wing at the maximum.
 */
function rectOfEdge(
  building: BuildingRecord,
  press: TileCoord,
  pointer: TileCoord,
  card: PlacedCard,
  mode: 'wing' | 'cut',
): StretchRect {
  const dx = pointer.x - press.x;
  const dz = pointer.z - press.z;
  let x0 = building.x0;
  let x1 = building.x1;
  let z0 = building.z0;
  let z1 = building.z1;

  // The drag distance is what counts: a wing adds that many cells on the side it went, a cut takes
  // that many off the edge it moved away from.
  if (Math.abs(dx) >= Math.abs(dz)) {
    if (mode === 'wing') {
      if (dx < 0) x0 = building.x0 + dx;
      else if (dx > 0) x1 = building.x1 + dx;
    } else if (dx > 0) {
      x0 = building.x0 + dx;
    } else if (dx < 0) {
      x1 = building.x1 + dx;
    }
  } else if (mode === 'wing') {
    if (dz < 0) z0 = building.z0 + dz;
    else if (dz > 0) z1 = building.z1 + dz;
  } else if (dz > 0) {
    z0 = building.z0 + dz;
  } else if (dz < 0) {
    z1 = building.z1 + dz;
  }

  const size = clampSize(card, x1 - x0 + 1, z1 - z0 + 1);
  // Keep the far edge where it was: only the dragged edge moves.
  if (x0 !== building.x0) x0 = building.x1 - size.w + 1;
  else x1 = building.x0 + size.w - 1;
  if (z0 !== building.z0) z0 = building.z1 - size.d + 1;
  else z1 = building.z0 + size.d - 1;
  return { x0, z0, x1, z1, w: x1 - x0 + 1, d: z1 - z0 + 1 };
}

/**
 * The one place a placed building's new rectangle is priced and checked. A stretch, a wing, a
 * cut and a move differ only in the rectangle they propose, whether a move fee applies, and
 * whether a building with people in it may be resized at all.
 */
function buildStretchPlan(
  world: TerrainWorld,
  building: BuildingRecord,
  card: PlacedCard,
  rect: StretchRect,
  options: PlacementOptions,
  extra: { kind: StretchMode; fee: number; allowOccupied: boolean },
): StretchPlan {
  const floors = building.floors;
  const { x0, x1, z0, z1, w, d } = rect;
  const tiles = cellsOf(x0, z0, x1, z1);
  const current = new Set(building.cells.map((cell) => `${cell.x},${cell.z}`));
  const next = new Set(tiles.map((cell) => `${cell.x},${cell.z}`));
  const added = tiles.filter((cell) => !current.has(`${cell.x},${cell.z}`));
  const removed = building.cells.filter((cell) => !next.has(`${cell.x},${cell.z}`));
  const capacity = placedCapacity(card, tiles.length, floors);
  const free = options.mode === 'sandbox' || options.money === null;
  const price = free ? 0 : placedPrice(card, tiles.length, floors);
  const fee = free ? 0 : extra.fee;
  const delta = free ? 0 : price - building.paid + fee;
  const plan: StretchPlan = {
    building,
    card,
    x0,
    z0,
    x1,
    z1,
    w,
    d,
    tiles,
    added,
    removed,
    floors,
    capacity,
    price,
    paid: building.paid,
    fee,
    kind: extra.kind,
    delta,
    allowed: false,
    reasonKey: null,
    atLimit: extra.kind === 'move' ? false : w === card.size.maxW || d === card.size.maxD,
  };

  if (!world.inBounds(x0, z0) || !world.inBounds(x1, z1)) {
    return { ...plan, reasonKey: 'msg.place.outside' };
  }
  if (added.some((cell) => world.isWater(cell.x, cell.z))) {
    return { ...plan, reasonKey: 'msg.place.water' };
  }
  if (added.some((cell) => world.slopePercent(cell.x, cell.z) > PLACED_RULES.maxSlopePercent)) {
    return { ...plan, reasonKey: 'msg.place.tooSteep' };
  }
  // A cell this building already holds is its own; anything else on an added cell is in the way.
  const blocked = added.filter((cell) => {
    const occupant = world.occupantAt(cell.x, cell.z);
    if (occupant && occupant.id !== building.id) return true;
    return world.roadCells.has(world.cellIndex(cell.x, cell.z));
  });
  if (blocked.length > 0) {
    const first = blocked[0];
    const occupant = world.occupantAt(first.x, first.z);
    const name = occupant?.nameKey ?? 'map.blocker.road';
    const more = blocked.length - 1;
    return {
      ...plan,
      reasonKey: more > 0 ? 'msg.place.blockedMore' : 'msg.place.blocked',
      reasonVars: more > 0 ? { name, n: more } : { name },
    };
  }
  // Spec aspect 21: stretch while empty or under construction. A full building needs an eviction
  // rule nobody has written, so resizing it is refused; moving it is allowed and costs the fee.
  if (!extra.allowOccupied && (building.residents > 0 || building.jobs > 0 || building.moveInLeft > 0)) {
    return { ...plan, reasonKey: 'msg.place.stretchMoved' };
  }
  if (!free && delta > 0) {
    const refusal = buildRefusal(world, options.money, delta);
    if (refusal) return { ...plan, reasonKey: refusal, reasonVars: { cost: delta } };
  }
  const reached = tiles.some((cell) => hasFrontage(world, cell.x, cell.z));
  return {
    ...plan,
    allowed: true,
    warningKey: reached ? undefined : 'msg.place.noAccess',
  };
}

/** A corner stretch of an existing placed building (P-3.5 step 3). */
export function planStretch(
  world: TerrainWorld,
  building: BuildingRecord,
  press: TileCoord,
  pointer: TileCoord,
  options: PlacementOptions,
): StretchPlan | null {
  const card = building.cardId ? placedCard(building.cardId) : undefined;
  if (!card) return null;
  return buildStretchPlan(world, building, card, rectOfStretch(building, press, pointer, card), options, {
    kind: 'stretch',
    fee: 0,
    allowOccupied: false,
  });
}

/** A wing (Shift+drag) or a cut (Ctrl+drag) of an existing placed building (P-3.5 step 4). */
export function planEdge(
  world: TerrainWorld,
  building: BuildingRecord,
  press: TileCoord,
  pointer: TileCoord,
  mode: 'wing' | 'cut',
  options: PlacementOptions,
): StretchPlan | null {
  const card = building.cardId ? placedCard(building.cardId) : undefined;
  if (!card) return null;
  return buildStretchPlan(world, building, card, rectOfEdge(building, press, pointer, card, mode), options, {
    kind: mode,
    fee: 0,
    allowOccupied: false,
  });
}

/**
 * Moving a placed building: it keeps its card, size, floors, look and front and is put down with
 * its top-left corner at the click. Free while empty or under construction; **25 % of its price**
 * once people have moved in (spec aspect 21). Every placement refusal applies to the destination.
 */
export function planMove(
  world: TerrainWorld,
  building: BuildingRecord,
  at: TileCoord,
  options: PlacementOptions,
): StretchPlan | null {
  const card = building.cardId ? placedCard(building.cardId) : undefined;
  if (!card) return null;
  const w = building.x1 - building.x0 + 1;
  const d = building.z1 - building.z0 + 1;
  const rect: StretchRect = { x0: at.x, z0: at.z, x1: at.x + w - 1, z1: at.z + d - 1, w, d };
  const occupied = building.residents > 0 || building.jobs > 0 || building.moveInLeft > 0;
  const free = options.mode === 'sandbox' || options.money === null;
  const price = free ? 0 : placedPrice(card, w * d, building.floors);
  const step = PLACED_RULES.priceRounding;
  const fee = occupied && !free ? Math.round((price * PLACED_RULES.moveFeePercent) / 100 / step) * step : 0;
  return buildStretchPlan(world, building, card, rect, options, {
    kind: 'move',
    fee,
    allowOccupied: true,
  });
}

/**
 * Apply a stretch: the new rectangle, its cells, capacity and paid price, the difference charged
 * (or paid back), and one undo step that puts the building back exactly as it was.
 */
export function stretchCommand(world: TerrainWorld, plan: StretchPlan): Command | null {
  if (!plan.allowed) return null;
  const building = plan.building;
  const before = {
    x0: building.x0,
    z0: building.z0,
    x1: building.x1,
    z1: building.z1,
    cells: building.cells.map((cell) => ({ ...cell })),
    capacity: building.capacity,
    paid: building.paid,
  };
  const after = {
    x0: plan.x0,
    z0: plan.z0,
    x1: plan.x1,
    z1: plan.z1,
    cells: plan.tiles.map((cell) => ({ ...cell })),
    capacity: plan.capacity,
    paid: plan.price,
  };
  const touched = [...before.cells, ...after.cells];
  const apply = (rect: typeof before) => {
    for (const cell of building.cells) world.removeBuildingCell(cell.x, cell.z);
    building.x0 = rect.x0;
    building.z0 = rect.z0;
    building.x1 = rect.x1;
    building.z1 = rect.z1;
    building.cells = rect.cells.map((cell) => ({ ...cell }));
    building.capacity = rect.capacity;
    building.paid = rect.paid;
    for (const cell of building.cells) {
      world.addBuildingCell(cell.x, cell.z, building.nameKey, building.id);
    }
    world.markCellsDirty(touched);
    world.touchBuildings();
  };
  const pay = (sign: 1 | -1) => {
    if (world.treasury === null || plan.delta === 0) return;
    world.treasury = Math.round((world.treasury - sign * plan.delta) * 100) / 100;
  };
  return {
    labelKey: plan.kind === 'move' ? 'cmd.move' : plan.kind === 'wing' ? 'cmd.wing' : plan.kind === 'cut' ? 'cmd.cut' : 'cmd.stretch',
    moneyDelta: -plan.delta,
    canUndo: () => {
      // Something new built on either rectangle blocks the undo, rather than deleting it.
      for (const cell of touched) {
        const occupant = world.occupantAt(cell.x, cell.z);
        if (occupant && occupant.id !== building.id) return { ok: false, reasonKey: 'msg.undo.blockedByLater' };
      }
      return { ok: true };
    },
    canRedo: () => redoCheck(world, touched, plan.delta, building.id),
    do: () => {
      apply(after);
      cutTreesAt(world, plan.added);
      pay(1);
    },
    undo: () => {
      apply(before);
      pay(-1);
    },
  };
}
