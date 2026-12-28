import { dressLevel } from './levelLook';
import { hash01 } from './hash01';

/**
 * The parts of a home that grew on its own (owner request 2026-12-28: "make the zoned homes look better
 * like the placed ones"). The approved models are 2,400 to 4,500 triangles and fit two plot sizes only; a city
 * holds thousands of grown homes on plots from 1×1 to 4×4. So these are our own light shapes in the same
 * spirit: porch, door, chimney, dormer, wing or garage, path, fence and trees, picked by the home's seed.
 *
 * Everything is in the plot's own frame, in metres: x runs along the street, +z is the street side, (0, 0) is
 * the middle of the plot. `buildingMesh.ts` turns it to the real street and draws it.
 */
export type HomeColour =
  | 'wall' | 'wall2' | 'roof' | 'door' | 'trim' | 'stone' | 'brick' | 'path' | 'hedge' | 'leaf' | 'trunk'
  | 'accent' | 'glass' | 'steel' | 'dark';

export interface HomePart {
  /** `walls` carry windows; `gable` is a roof, its ends in the wall colour; `cone` and `blob` are plants, `drum` is round. */
  kind: 'walls' | 'box' | 'gable' | 'cone' | 'blob' | 'drum';
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  colour: HomeColour;
  /** Which way a gable's ridge runs. */
  ridge?: 'x' | 'z';
  /** Colour multiplier, so the houses of a terrace differ. */
  tint?: number;
  /** Stands on the ground of the yard, not on the house's own level floor. */
  yard?: boolean;
}

export interface HomeShape {
  parts: HomePart[];
  /** The main body: what the scaffold wraps and the lit windows sit on. */
  body: { x: number; z: number; w: number; d: number; h: number };
  /** The walls an upgrade paints, when they are not the body's. */
  frame?: { x: number; z: number; w: number; d: number; h: number };
  /** The roof an upgrade builds on; left out, it is a pitched one on the frame. */
  top?: { x: number; y: number; z: number; w: number; d: number; flat: boolean };
  /** The walls with lit windows, when they are not simply the body. An empty list has none. */
  lit?: Array<{ x: number; y: number; z: number; w: number; h: number; d: number }>;
  /** Where chimneys let out their smoke. */
  smoke?: Array<{ x: number; y: number; z: number; radius: number }>;
}

export const FLOOR = 3.2;
/** Nothing is drawn closer than this to the edge of the plot. */
export const PLOT_EDGE = 0.35;

export function homeShape(form: string, seed: number, plotW: number, plotD: number, floors: number, level = 1): HomeShape {
  const plain = form === 'row' ? terrace : form === 'block' ? flats : house;
  return dressLevel(plain(seed, plotW, plotD, floors), 'homes', seed, plotW, plotD, level);
}

function house(seed: number, plotW: number, plotD: number, floors: number): HomeShape {
  const roll = (salt: number) => hash01(seed + salt * 7919);
  const parts: HomePart[] = [];
  const side = roll(1) > 0.5 ? 1 : -1;
  const roomy = plotW >= 15;
  const wingW = roomy ? 4.6 : 0;
  const w = Math.min(roomy ? 8.6 + roll(2) * 1.4 : 6.4, plotW - 1.6);
  const d = Math.min(7 + roll(3) * 1.6, plotD - 3);
  const h = floors * FLOOR;
  const front = Math.min(5, (plotD - d) * 0.6);
  const x = roomy ? (-side * wingW) / 2 : 0;
  const z = plotD / 2 - front - d / 2;
  const face = z + d / 2;

  parts.push({ kind: 'walls', x, y: 0, z, w, h, d, colour: 'wall' });
  const ridge = roll(4) > 0.45 ? 'x' : 'z';
  const rise = Math.min(3.4, (ridge === 'x' ? d : w) * 0.4);
  parts.push({ kind: 'gable', x, y: h, z, w: w + 0.8, h: rise, d: d + 0.8, colour: 'roof', ridge });
  parts.push({ kind: 'box', x: x - side * w * 0.28, y: h, z: z - d * 0.22, w: 0.9, h: rise + 0.7, d: 0.9, colour: 'brick' });
  if (ridge === 'x' && w > 6) {
    const dormerZ = z + d * 0.24;
    parts.push({ kind: 'box', x: x + side * w * 0.18, y: h + 0.3, z: dormerZ, w: 1.9, h: rise * 0.5, d: 2, colour: 'wall' });
    parts.push({ kind: 'gable', x: x + side * w * 0.18, y: h + 0.3 + rise * 0.5, z: dormerZ, w: 2.4, h: 0.9, d: 2.4, colour: 'roof', ridge: 'z' });
  }

  // The street side: a covered porch over the door, or a small roof when the front yard is short.
  const doorX = x - side * w * 0.16;
  const porchD = Math.min(2, front - 0.6);
  const porchW = Math.min(w * (roll(5) > 0.5 ? 0.92 : 0.5), w);
  const porchX = porchW > w * 0.6 ? x : doorX;
  parts.push({ kind: 'box', x: doorX, y: 0, z: face + 0.08, w: 1.3, h: 2.4, d: 0.2, colour: 'door' });
  parts.push({ kind: 'box', x: porchX, y: 0, z: face + porchD / 2, w: porchW, h: 0.3, d: porchD, colour: 'trim' });
  parts.push({ kind: 'box', x: porchX, y: 2.75, z: face + porchD / 2, w: porchW + 0.3, h: 0.25, d: porchD + 0.2, colour: 'roof' });
  for (const post of [-1, 1]) {
    parts.push({ kind: 'box', x: porchX + post * (porchW / 2 - 0.15), y: 0.3, z: face + porchD - 0.15, w: 0.2, h: 2.45, d: 0.2, colour: 'trim' });
  }

  if (roomy) {
    const garage = roll(6) > 0.4;
    const wingX = x + side * (w / 2 + wingW / 2);
    const wingD = d * 0.75;
    const wingH = garage || floors < 2 ? 2.9 : FLOOR * (floors - 1);
    const wingZ = z - (d - wingD) / 2;
    const wingFace = wingZ + wingD / 2;
    parts.push({ kind: garage ? 'box' : 'walls', x: wingX, y: 0, z: wingZ, w: wingW, h: wingH, d: wingD, colour: 'wall' });
    parts.push({ kind: 'gable', x: wingX, y: wingH, z: wingZ, w: wingW + 0.5, h: 1.7, d: wingD + 0.6, colour: 'roof', ridge: 'z' });
    if (garage) {
      parts.push({ kind: 'box', x: wingX, y: 0, z: wingFace + 0.06, w: 3, h: 2.2, d: 0.14, colour: 'trim' });
      const run = plotD / 2 - wingFace - 0.1;
      parts.push({ kind: 'box', x: wingX, y: 0, z: wingFace + run / 2, w: 3, h: 0.08, d: run, colour: 'stone', yard: true });
    }
  }

  yard(parts, roll, plotW, plotD, doorX, face + porchD, z - d / 2, roomy ? { x: x + side * (w / 2 + wingW / 2), w: 3.4 } : null);
  return { parts, body: { x, z, w, d, h } };
}

/** The path to the door, a fence or hedge with a gate in it, and what grows behind and beside the house. */
function yard(
  parts: HomePart[],
  roll: (salt: number) => number,
  plotW: number,
  plotD: number,
  doorX: number,
  porchEdge: number,
  back: number,
  drive: { x: number; w: number } | null,
): void {
  const line = plotD / 2 - PLOT_EDGE;
  const run = plotD / 2 - 0.1 - porchEdge;
  if (run > 0.2) parts.push({ kind: 'box', x: doorX, y: 0, z: porchEdge + run / 2, w: 1.2, h: 0.08, d: run, colour: 'path', yard: true });

  const style = roll(11);
  if (style > 0.25) {
    const fence = style > 0.6;
    const thick = fence ? 0.12 : 0.6;
    const tall = fence ? 0.9 : 0.8;
    const colour: HomeColour = fence ? 'trim' : 'hedge';
    const edge = plotW / 2 - PLOT_EDGE;
    // The gate stays open in front of the path, and so does the drive.
    const gaps = [{ x: doorX, w: 1.6 }, ...(drive ? [drive] : [])].sort((a, b) => a.x - b.x);
    let from = -edge;
    for (const gap of [...gaps, { x: edge, w: 0 }]) {
      const to = gap.x - gap.w / 2;
      if (to - from > 0.4) parts.push({ kind: 'box', x: (from + to) / 2, y: 0, z: line - thick / 2, w: to - from, h: tall, d: thick, colour, yard: true });
      from = Math.max(from, gap.x + gap.w / 2);
    }
    for (const at of [-1, 1]) {
      parts.push({ kind: 'box', x: at * (edge - thick / 2), y: 0, z: 0, w: thick, h: tall, d: line * 2 - thick * 2, colour, yard: true });
    }
  }

  const tree = (x: number, z: number, size: number, round: boolean) => {
    parts.push({ kind: 'box', x, y: 0, z, w: 0.3, h: size * 0.5, d: 0.3, colour: 'trunk', yard: true });
    parts.push({ kind: round ? 'blob' : 'cone', x, y: size * 0.3, z, w: size * 0.7, h: size * 0.8, d: size * 0.7, colour: 'leaf', yard: true });
  };
  const behind = back + plotD / 2;
  if (behind > 4) {
    const trees = Math.min(4, 1 + Math.floor((plotW * behind) / 60));
    for (let i = 0; i < trees; i += 1) {
      const x = ((i + 0.5) / trees - 0.5) * (plotW - 4) + (roll(20 + i) - 0.5);
      tree(x, -plotD / 2 + 2.2 + roll(30 + i) * Math.max(0, behind - 4.4), 3.6 + roll(40 + i) * 1.8, roll(50 + i) > 0.4);
    }
  }
  parts.push({ kind: 'blob', x: doorX - 1.9 > -plotW / 2 + 1 ? doorX - 1.7 : doorX + 1.7, y: -0.1, z: Math.min(porchEdge + 0.4, plotD / 2 - 1.1), w: 1, h: 1, d: 1, colour: 'hedge', yard: true });
}

function terrace(seed: number, plotW: number, plotD: number, floors: number): HomeShape {
  const roll = (salt: number) => hash01(seed + salt * 7919);
  const parts: HomePart[] = [];
  const w = plotW - 1;
  const d = Math.min(9.5, plotD - 3);
  const h = floors * FLOOR;
  const front = Math.min(4, (plotD - d) * 0.6);
  const z = plotD / 2 - front - d / 2;
  const face = z + d / 2;
  const units = Math.max(1, Math.round(w / 7));
  const each = w / units;
  for (let i = 0; i < units; i += 1) {
    const x = -w / 2 + each * (i + 0.5);
    const tint = 0.88 + roll(60 + i) * 0.22;
    const colour: HomeColour = roll(70 + i) > 0.6 ? 'wall2' : 'wall';
    const doorX = x - each * 0.25;
    parts.push({ kind: 'walls', x, y: 0, z, w: each, h, d, colour, tint });
    if (roll(80 + i) > 0.45) {
      parts.push({ kind: 'gable', x, y: h, z, w: each + 0.05, h: 2.6, d: d + 0.6, colour: 'roof', ridge: 'z', tint });
    } else {
      parts.push({ kind: 'box', x, y: h, z, w: each + 0.05, h: 0.6, d: d + 0.5, colour: 'roof', tint: tint * 1.15 });
      parts.push({ kind: 'box', x: x + each * 0.3, y: h + 0.6, z: z - d * 0.2, w: 0.8, h: 1.2, d: 0.8, colour: 'brick' });
    }
    parts.push({ kind: 'box', x: doorX, y: 0, z: face + 0.08, w: 1.2, h: 2.4, d: 0.2, colour: 'door', tint });
    parts.push({ kind: 'box', x: doorX, y: 0, z: face + 0.6, w: 1.6, h: 0.35, d: 1.2, colour: 'stone' });
    parts.push({ kind: 'box', x: doorX, y: 2.6, z: face + 0.4, w: 1.7, h: 0.2, d: 0.8, colour: 'trim' });
    // A bay window beside the door.
    parts.push({ kind: 'walls', x: x + each * 0.2, y: 0, z: face + 0.4, w: Math.min(2.6, each * 0.4), h: FLOOR * 2, d: 0.8, colour, tint });
    const run = plotD / 2 - 0.1 - face - 1.2;
    if (run > 0.2) parts.push({ kind: 'box', x: doorX, y: 0, z: face + 1.2 + run / 2, w: 1.1, h: 0.08, d: run, colour: 'path', yard: true });
    if (front > 1.8) {
      parts.push({ kind: 'box', x: x + each * 0.2, y: 0, z: plotD / 2 - PLOT_EDGE - 0.25, w: each * 0.5, h: 0.8, d: 0.5, colour: 'hedge', yard: true });
    }
  }
  const behind = z - d / 2 + plotD / 2;
  if (behind > 4) {
    for (let i = 0; i < units; i += 1) {
      parts.push({ kind: 'blob', x: -w / 2 + each * (i + 0.5), y: 0.6, z: -plotD / 2 + 2, w: 2.6, h: 3, d: 2.6, colour: 'leaf', yard: true });
    }
  }
  return { parts, body: { x: 0, z, w, d, h } };
}

function flats(seed: number, plotW: number, plotD: number, floors: number): HomeShape {
  const roll = (salt: number) => hash01(seed + salt * 7919);
  const parts: HomePart[] = [];
  const w = plotW - 3.4;
  const d = plotD - 3.4;
  const h = floors * FLOOR;
  const face = d / 2;
  parts.push({ kind: 'walls', x: 0, y: 0, z: 0, w, h, d, colour: 'wall' });
  parts.push({ kind: 'box', x: 0, y: h, z: 0, w: w + 0.6, h: 0.7, d: d + 0.6, colour: 'roof' });
  parts.push({ kind: 'box', x: 0, y: FLOOR, z: 0, w: w + 0.24, h: 0.3, d: d + 0.24, colour: 'trim' });
  parts.push({ kind: 'box', x: 0, y: 0, z: face + 0.08, w: Math.min(2.4, w * 0.4), h: 2.6, d: 0.2, colour: 'door' });
  parts.push({ kind: 'box', x: 0, y: 2.8, z: face + 0.6, w: Math.min(3.6, w * 0.6), h: 0.25, d: 1.2, colour: 'trim' });
  // Balconies up the street side, in one or two columns.
  const columns = w > 11 ? [-0.3, 0.3] : [roll(5) > 0.5 ? 0.28 : -0.28];
  for (const column of columns) {
    for (let floor = 1; floor < floors; floor += 1) {
      parts.push({ kind: 'box', x: column * w, y: floor * FLOOR + 0.35, z: face + 0.55, w: Math.min(3, w * 0.36), h: 1, d: 1.1, colour: 'trim' });
    }
  }
  for (const at of [-1, 1]) {
    parts.push({ kind: 'box', x: at * w * 0.32, y: 0, z: plotD / 2 - PLOT_EDGE - 0.3, w: w * 0.3, h: 0.8, d: 0.6, colour: 'hedge', yard: true });
  }
  return { parts, body: { x: 0, z: 0, w, d, h }, top: { x: 0, y: h + 0.7, z: 0, w, d, flat: true } };
}
