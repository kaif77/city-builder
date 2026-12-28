import manifest from '../data/americanModels.json';
import data from '../data/zoneModels.json';
import type { BuildingRecord } from '../engine/buildings';
import { styleLook } from '../engine/styles';
import { hash01, seedOf } from './hash01';
import { PLOT_EDGE, type HomeColour, type HomePart } from './plotParts';

/**
 * Which catalogue models stand on a zoned plot (owner request 2026-12-28: zones should build the catalogue's
 * own buildings, as the reference game does, and not plain shapes of their own). A plot is any size from 1×1
 * to 4×4 cells and the catalogue holds a few sizes, so a plot is filled along its street, model beside model:
 * a 3-wide plot takes a 2-wide house and a 1-wide one. What is left behind them is garden or parking.
 *
 * Everything is worked out from the building's own number, so the same city always looks the same and
 * nothing is saved. Frame: x along the street, +z the street side, metres, (0, 0) the middle of the plot.
 */
export interface ZonePiece {
  model: string;
  x: number;
  z: number;
  /** Its own lot in metres. */
  w: number;
  d: number;
}

const CELL = manifest.cellMeters;
const FOOTPRINTS = new Map(manifest.models.map((model) => [model.id, model.footprint]));

const CAR_COLOURS: readonly HomeColour[] = ['steel', 'carRed', 'carBlue', 'carCream', 'carGreen'];

export const ZONE_MODEL_CLASSES = data.classes as Record<string, Record<string, number>>;
export const MODEL_DETAIL = data.detail;

/** Fill a plot of `cellsW` × `cellsD` cells along its street. Empty when the zone has no models. */
export function planPlot(typeId: string, densityId: string, seed: number, cellsW: number, cellsD: number): ZonePiece[] {
  const list = ZONE_MODEL_CLASSES[`${typeId}/${densityId}`];
  if (!list) return [];
  const picked: Array<{ model: string; w: number; d: number }> = [];
  let left = cellsW;
  while (left > 0) {
    const fits = Object.entries(list).flatMap(([model, weight]) => {
      const size = FOOTPRINTS.get(model);
      if (!size || size.w > left || size.d > cellsD) return [];
      // Bigger models far more often, or a wide plot would be a row of its smallest building.
      return [{ model, ...size, weight: weight * (size.w * size.d) ** 1.4 }];
    });
    if (fits.length === 0) break;
    let roll = hash01(seed + (picked.length + 1) * 6841) * fits.reduce((sum, fit) => sum + fit.weight, 0);
    const pick = fits.find((fit) => (roll -= fit.weight) < 0) ?? fits[fits.length - 1];
    picked.push(pick);
    left -= pick.w;
  }
  if (hash01(seed + 4801) > 0.5) picked.reverse();
  let from = (-cellsW * CELL) / 2;
  return picked.map(({ model, w, d }) => {
    const piece = { model, x: from + (w * CELL) / 2, z: ((cellsD - d) * CELL) / 2, w: w * CELL, d: d * CELL };
    from += w * CELL;
    return piece;
  });
}

/** The models of a building that grew on a zone; none for one placed by hand. */
export function plotOf(building: Pick<BuildingRecord, 'id' | 'cardId' | 'typeId' | 'densityId' | 'front' | 'x0' | 'x1' | 'z0' | 'z1'>): ZonePiece[] {
  if (building.cardId) return [];
  const spanX = building.x1 - building.x0 + 1;
  const spanZ = building.z1 - building.z0 + 1;
  const sideways = building.front === 'E' || building.front === 'W';
  return planPlot(building.typeId, building.densityId, seedOf(building.id), sideways ? spanZ : spanX, sideways ? spanX : spanZ);
}

/** What fills the ground behind the models: a garden for homes, a marked car park for the rest. */
export function plotGrounds(typeId: string, seed: number, pieces: readonly ZonePiece[], cellsD: number): HomePart[] {
  const parts: HomePart[] = [];
  const back = (-cellsD * CELL) / 2;
  const add = (colour: HomeColour, at: [number, number, number], size: [number, number, number], more: Partial<HomePart> = {}) =>
    parts.push({ kind: 'box', x: at[0], y: at[1], z: at[2], w: size[0], h: size[1], d: size[2], colour, yard: true, ...more });
  pieces.forEach((piece, i) => {
    const deep = piece.z - piece.d / 2 - back;
    if (deep < CELL / 2) return;
    const roll = (salt: number) => hash01(seed + (i + 1) * 911 + salt * 7919);
    const middle = back + deep / 2;
    const edge = back + PLOT_EDGE;
    const tree = (x: number, z: number, size: number, round: boolean) => {
      add('trunk', [x, 0, z], [0.3, size * 0.5, 0.3]);
      add('leaf', [x, size * 0.3, z], [size * 0.75, size * 0.85, size * 0.75], { kind: round ? 'blob' : 'cone' });
    };
    if (typeId === 'homes') {
      const inside = piece.w - PLOT_EDGE * 2;
      const hedge = roll(1) > 0.5;
      const colour = hedge ? 'hedge' : 'trim';
      const thick = hedge ? 0.5 : 0.1;
      add(colour, [piece.x, 0, edge + thick / 2], [inside, 0.9, thick]);
      for (const side of [-1, 1]) add(colour, [piece.x + side * (inside / 2 - thick / 2), 0, middle], [thick, 0.9, deep - PLOT_EDGE * 2]);
      const trees = Math.min(5, Math.max(1, Math.round((piece.w * deep) / 60)));
      for (let t = 0; t < trees; t += 1) {
        tree(piece.x + ((t + 0.5) / trees - 0.5) * (piece.w - 4), back + 2.4 + roll(10 + t) * Math.max(0, deep - 4.8), 3.4 + roll(20 + t) * 2, roll(30 + t) > 0.35);
      }
      // A lawn terrace by the back door, and a vegetable bed at the far end.
      add('stone', [piece.x, 0, piece.z - piece.d / 2 - 1.3], [Math.min(4, piece.w * 0.45), 0.08, 2.4]);
      if (deep > 10) for (let row = 0; row < 3; row += 1) add('trunk', [piece.x - piece.w * 0.22, 0, back + 2 + row * 1.1], [piece.w * 0.3, 0.14, 0.6]);
      return;
    }
    add('dark', [piece.x, 0, middle], [piece.w - 0.5, 0.06, deep - 0.4]);
    const bays = Math.max(1, Math.floor((piece.w - 1) / 2.7));
    const long = Math.min(5, deep - 1.6);
    const start = piece.x - (bays * 2.7) / 2;
    for (let b = 0; b <= bays; b += 1) add('trim', [start + b * 2.7, 0, back + 0.6 + long / 2], [0.12, 0.09, long]);
    for (let b = 0; b < bays; b += 1) {
      if (roll(40 + b) > 0.55) continue;
      const x = start + (b + 0.5) * 2.7;
      add(CAR_COLOURS[Math.floor(roll(60 + b) * CAR_COLOURS.length)], [x, 0.35, back + 0.8 + long / 2], [1.8, 0.65, 4]);
      add('glass', [x, 1, back + 0.6 + long / 2], [1.55, 0.55, 2]);
    }
    if (deep > 10) for (const side of [-1, 1]) tree(piece.x + side * (piece.w / 2 - 1.4), back + deep - 1.6, 3.4, true);
  });
  return parts;
}

export interface ModelPaint {
  wall: string;
  roof: string;
  accent: string;
  /** How far the colours lean to the city style's own (`styleLook`), 0 to 1. */
  style: { wall: string; roof: string; accent: string } | null;
}

/** The colours of one model on a plot. The home style is the models' own; every other style tints them. */
export function modelPaint(building: Pick<BuildingRecord, 'typeId' | 'densityId' | 'styleId'>, seed: number, index: number): ModelPaint {
  const roll = (salt: number) => hash01(seed + index * 3571 + salt * 7919);
  const pick = (list: readonly string[], salt: number) => list[Math.floor(roll(salt) * list.length)];
  const { typeId, densityId, styleId } = building;
  const walls =
    typeId === 'industry' ? data.walls.works
    : typeId === 'homes' && densityId === 'low' ? data.walls.siding
    : roll(5) > 0.3 ? data.walls.brick : data.walls.siding;
  return {
    wall: pick(walls, 1),
    roof: pick(data.roofs, 2),
    accent: pick(data.accents, 3),
    style: styleId && styleId !== 'american-hometown' ? styleLook(styleId, typeId) : null,
  };
}

export const STYLE_SHARE = data.styleShare;
