import { hash01 } from './hash01';
import { dressLevel } from './levelLook';
import { FLOOR, PLOT_EDGE, type HomeColour, type HomePart, type HomeShape } from './homeShapes';

/**
 * The parts of a shop, office or factory that grew on its own (owner request 2026-12-28), in the same light way and
 * the same plot frame as the homes: x along the street, +z the street side, metres, (0, 0) the middle of the plot.
 * Signs are blank boards: nothing here carries a name or a logo.
 */
export function workShape(
  typeId: string, densityId: string, seed: number, plotW: number, plotD: number, floors: number, level = 1,
): HomeShape {
  const site: Site = { roll: (salt) => hash01(seed + salt * 7919), plotW, plotD, h: floors * FLOOR, level, parts: [] };
  return dressLevel(plainShape(site, typeId, densityId), typeId, seed, plotW, plotD, level);
}

function plainShape(site: Site, typeId: string, densityId: string): HomeShape {
  if (typeId === 'shops') return densityId === 'high' ? mall(site) : shops(site, densityId === 'medium');
  if (typeId === 'offices') return densityId === 'high' ? tower(site) : offices(site, densityId === 'medium');
  return densityId === 'low' ? workshop(site) : factory(site, densityId === 'high');
}

interface Site {
  roll: (salt: number) => number;
  plotW: number;
  plotD: number;
  h: number;
  level: number;
  parts: HomePart[];
}

type Box = [x: number, y: number, z: number, w: number, h: number, d: number];

function add(site: Site, colour: HomeColour, [x, y, z, w, h, d]: Box, more: Partial<HomePart> = {}): void {
  site.parts.push({ kind: 'box', x, y, z, w, h, d, colour, ...more });
}

/** Machines on a flat roof: never two roofs alike. */
function roofPlant(site: Site, x: number, y: number, z: number, w: number, d: number): void {
  const count = w * d > 150 ? 3 : w * d > 45 ? 2 : 1;
  for (let i = 0; i < count; i += 1) {
    const size = 1.2 + site.roll(90 + i) * 0.9;
    const at = x + ((i + 0.5) / count - 0.5) * w * 0.7;
    add(site, 'steel', [at, y, z - d * (0.05 + site.roll(95 + i) * 0.25), size * 1.3, size * 0.7, size]);
  }
}

function tree(site: Site, x: number, z: number, size: number): void {
  add(site, 'trunk', [x, 0, z, 0.3, size * 0.5, 0.3], { yard: true });
  add(site, 'leaf', [x, size * 0.3, z, size * 0.7, size * 0.8, size * 0.7], { kind: 'blob', yard: true });
}

/** One shop, or a parade of them: glass front, striped awning and a blank sign board on each. */
function shops(site: Site, parade: boolean): HomeShape {
  const { roll, plotW, plotD, h } = site;
  const w = Math.min(plotW - 1.2, parade ? 30 : 13);
  const d = Math.min(plotD - 3.2, 13);
  const front = Math.min(5.5, plotD - d - 0.8);
  const z = plotD / 2 - front - d / 2;
  const face = z + d / 2;
  const units = parade ? Math.max(1, Math.round(w / 8)) : 1;
  const each = w / units;
  for (let i = 0; i < units; i += 1) {
    const x = -w / 2 + each * (i + 0.5);
    const tint = parade ? 0.9 + roll(10 + i) * 0.2 : 1;
    const up = parade ? h + Math.round(roll(20 + i) * 2) * 0.4 : h + 0.5;
    const door = roll(30 + i) > 0.5 ? 1 : -1;
    const awning = (i + (roll(3) > 0.5 ? 1 : 0)) % 2 === 0 ? 'accent' : 'door';
    add(site, roll(15 + i) > 0.5 ? 'wall2' : 'wall', [x, 0, z, each, up, d], { kind: 'walls', tint });
    add(site, 'roof', [x, up, z, each + 0.06, 0.35, d + 0.3], { tint });
    add(site, 'glass', [x - door * each * 0.13, 0.4, face + 0.06, each * 0.6, 2, 0.14]);
    add(site, 'door', [x + door * each * 0.33, 0, face + 0.08, Math.min(1.5, each * 0.2), 2.3, 0.2]);
    add(site, 'trim', [x, 2.65, face + 0.1, each * 0.9, 0.55, 0.22]);
    const stripes = 5;
    const wide = (each * 0.9) / stripes;
    for (let s = 0; s < stripes; s += 1) {
      add(site, s % 2 === 0 ? awning : 'trim', [x + (s - 2) * wide, 2.35, face + 0.75, wide, 0.22, 1.3]);
    }
    roofPlant(site, x, up + 0.35, z, each, d);
    if (front > 2.6) add(site, 'hedge', [x - door * each * 0.33, 0, face + 2, Math.min(1.6, each * 0.25), 0.7, 0.6], { yard: true });
  }
  paving(site, w, face, front);
  sideYard(site, w, z, d);
  return { parts: site.parts, body: { x: 0, z, w, d, h }, top: { x: 0, y: h + 0.4, z, w, d, flat: true } };
}

function paving(site: Site, w: number, face: number, front: number): void {
  add(site, 'path', [0, 0, face + (front - 0.1) / 2, w, 0.08, front - 0.1], { yard: true });
}

/** What is left beside and behind a building: parking bays when there is room, a few trees when there is not. */
function sideYard(site: Site, w: number, z: number, d: number): void {
  const { plotW, plotD, roll } = site;
  const spare = (plotW - w) / 2;
  if (spare > 3.4) {
    for (const side of [-1, 1]) {
      const x = side * (plotW / 2 - spare / 2 + 0.1);
      const long = plotD - 1.4;
      add(site, 'dark', [x, 0, 0, spare - 0.8, 0.07, long], { yard: true });
      const bays = Math.min(5, Math.floor(long / 5));
      for (let i = 0; i < bays; i += 1) add(site, 'trim', [x, 0, ((i + 0.5) / bays - 0.5) * long, spare - 1.2, 0.1, 0.14], { yard: true });
    }
  }
  const behind = z - d / 2 + plotD / 2;
  if (behind > 4) {
    const count = Math.min(4, Math.max(1, Math.floor(w / 6)));
    for (let i = 0; i < count; i += 1) tree(site, ((i + 0.5) / count - 0.5) * w, -plotD / 2 + 2.2, 3.4 + roll(40 + i) * 1.6);
  }
}

/** A mall: a big hall, a taller glass entrance in the middle and a coloured corner. */
function mall(site: Site): HomeShape {
  const { roll, plotW, plotD, h } = site;
  const w = plotW - 1.4;
  const front = plotD > 20 ? 6 : 2.4;
  const d = plotD - front - 0.8;
  const z = plotD / 2 - front - d / 2;
  const face = z + d / 2;
  const side = roll(1) > 0.5 ? 1 : -1;
  const hall = Math.min(w * 0.36, 9);
  add(site, 'wall', [0, 0, z, w, h, d], { kind: 'walls' });
  add(site, 'roof', [0, h, z, w + 0.4, 0.5, d + 0.4]);
  add(site, 'accent', [0, h - 1.5, z, w + 0.2, 0.7, d + 0.2]);
  add(site, 'glass', [0, 0, face + 0.2, w * 0.92, 2.5, 0.5]);
  add(site, 'glass', [0, 0, face - 1, hall, h + 1.6, 3]);
  add(site, 'trim', [0, h + 1.6, face - 1, hall + 0.6, 0.35, 3.4]);
  for (const at of [-0.5, 0, 0.5]) add(site, 'trim', [at * hall, 0, face + 0.52, 0.22, h + 1.6, 0.16]);
  add(site, 'trim', [0, 2.9, face + 1.1, hall + 1.4, 0.3, 1.4]);
  add(site, 'door', [0, 0, face + 0.56, Math.min(3, hall * 0.6), 2.4, 0.2]);
  add(site, 'accent', [side * (w / 2 - 0.9), 0, face - 0.7, 1.8, h + 2.6, 1.8]);
  add(site, 'glass', [0, h + 0.5, z - d * 0.15, w * 0.5, 0.9, Math.min(3, d * 0.3)]);
  roofPlant(site, 0, h + 0.5, z - d * 0.22, w, d * 0.5);
  if (front > 5) {
    add(site, 'dark', [0, 0, face + 1.9 + (front - 2.1) / 2, w, 0.07, front - 2.1], { yard: true });
    const bays = Math.min(8, Math.floor(w / 3));
    for (let i = 0; i <= bays; i += 1) add(site, 'trim', [(i / bays - 0.5) * (w - 0.4), 0, face + front - 2.2, 0.14, 0.1, 3], { yard: true });
  } else paving(site, w, face, front);
  return { parts: site.parts, body: { x: 0, z, w, d, h }, top: { x: 0, y: h + 0.5, z, w, d, flat: true } };
}

/** A small office house, or a bigger block with fins and a glass lobby. */
function offices(site: Site, block: boolean): HomeShape {
  const { roll, plotW, plotD, h } = site;
  const w = Math.min(plotW - 2, block ? 30 : 15);
  const d = Math.min(plotD - 3.4, block ? 26 : 12);
  const front = Math.min(5, (plotD - d) * 0.65);
  const z = plotD / 2 - front - d / 2;
  const face = z + d / 2;
  add(site, roll(1) > 0.5 ? 'wall' : 'wall2', [0, 0, z, w, h, d], { kind: 'walls' });
  add(site, 'roof', [0, h, z, w + 0.5, 0.6, d + 0.5]);
  const lobby = Math.min(w * 0.5, 6);
  add(site, 'glass', [0, 0, face + 0.1, lobby, 2.7, 0.24]);
  add(site, 'door', [0, 0, face + 0.2, 1.7, 2.4, 0.16]);
  add(site, 'trim', [0, 2.9, face + 0.8, lobby + 0.8, 0.28, 1.5]);
  add(site, 'stone', [0, FLOOR - 0.1, z, w + 0.24, 0.35, d + 0.24]);
  if (block) {
    const fins = Math.max(2, Math.min(6, Math.round(w / 4)));
    for (let i = 0; i <= fins; i += 1) {
      for (const at of [face + 0.12, z - d / 2 - 0.12]) {
        add(site, 'trim', [(i / fins - 0.5) * (w - 0.4), FLOOR + 0.25, at, 0.35, h - FLOOR - 0.25, 0.3]);
      }
    }
    add(site, 'accent', [0, h - 0.9, z, w + 0.3, 0.5, d + 0.3]);
    const side = roll(2) > 0.5 ? 1 : -1;
    add(site, 'wall', [side * w * 0.22, h + 0.6, z, w * 0.3, 2.4, d * 0.34], { tint: 0.86 });
  } else {
    for (const at of [-1, 1]) add(site, 'stone', [at * (w / 2 - 0.3), 0, face + 0.1, 0.7, h, 0.3]);
    add(site, 'trim', [0, h + 0.6, z, w * 0.96, 0.5, d * 0.96]);
  }
  roofPlant(site, 0, h + (block ? 0.6 : 1.1), z, w, d);
  gardens(site, lobby, face, front);
  sideYard(site, w, z, d);
  return { parts: site.parts, body: { x: 0, z, w, d, h }, top: { x: 0, y: h + (block ? 0.6 : 1.1), z, w, d, flat: true } };
}

/** The way in, with a planted strip on both sides of it. */
function gardens(site: Site, lobby: number, face: number, front: number): void {
  const { plotW, plotD } = site;
  add(site, 'path', [0, 0, face + (front - 0.1) / 2, lobby, 0.08, front - 0.1], { yard: true });
  const strip = (plotW - lobby) / 2 - 0.9;
  if (strip < 1) return;
  for (const side of [-1, 1]) {
    const x = side * (lobby / 2 + 0.4 + strip / 2);
    add(site, 'hedge', [x, 0, plotD / 2 - PLOT_EDGE - 0.3, strip, 0.7, 0.6], { yard: true });
    if (front > 3 && strip > 3) tree(site, x, face + 1.6, 3.2);
  }
}

/** A tower: a wide foot, a shaft, and a narrower top with a mast. */
function tower(site: Site): HomeShape {
  const { roll, plotW, plotD, h } = site;
  const footW = plotW - 1.4;
  const footD = plotD - 2.6;
  const z = -0.5;
  const face = z + footD / 2;
  const foot = FLOOR * 2;
  const w = Math.min(footW - 1, 22);
  const d = Math.min(footD - 0.8, 20);
  const step = foot + Math.round(((h - foot) * (0.6 + roll(1) * 0.2)) / FLOOR) * FLOOR;
  const topW = w * 0.74;
  const topD = d * 0.74;
  const skin: HomeColour = roll(2) > 0.5 ? 'wall2' : 'wall';
  add(site, 'wall', [0, 0, z, footW, foot, footD], { kind: 'walls' });
  add(site, 'stone', [0, foot, z, footW + 0.3, 0.4, footD + 0.3]);
  add(site, 'glass', [0, 0, face + 0.1, Math.min(footW * 0.6, 9), foot - 0.6, 0.3]);
  add(site, 'door', [0, 0, face + 0.24, 2, 2.5, 0.16]);
  add(site, 'trim', [0, 2.9, face + 0.6, Math.min(footW * 0.5, 7), 0.3, 1]);
  add(site, skin, [0, foot, z, w, step - foot, d], { kind: 'walls' });
  add(site, 'trim', [0, step, z, w + 0.3, 0.45, d + 0.3]);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) add(site, 'trim', [sx * (w / 2 - 0.2), foot, z + sz * (d / 2 - 0.2), 0.7, step - foot, 0.7]);
  }
  const lit = [{ x: 0, y: 0, z, w: footW, h: foot, d: footD }, { x: 0, y: foot, z, w, h: step - foot, d }];
  let top = step;
  if (h - step > FLOOR * 0.9) {
    add(site, skin, [0, step, z, topW, h - step, topD], { kind: 'walls' });
    lit.push({ x: 0, y: step, z, w: topW, h: h - step, d: topD });
    top = h;
  }
  add(site, 'accent', [0, top, z, topW + 0.3, 0.8, topD + 0.3]);
  add(site, 'steel', [0, top + 0.8, z, topW * 0.45, 2.2, topD * 0.45]);
  add(site, 'steel', [topW * 0.12, top + 3, z, 0.25, 4 + roll(3) * 4, 0.25]);
  paving(site, footW, face, plotD / 2 - face);
  return { parts: site.parts, body: { x: 0, z, w: footW, d: footD, h }, lit, frame: { x: 0, z, w: footW, d: footD, h: foot }, top: { x: 0, y: top + 0.8, z, w: topW, d: topD, flat: true } };
}

/** A small workshop: a hall with a roller door, a lean-to office and crates in the yard. */
function workshop(site: Site): HomeShape {
  const { roll, plotW, plotD } = site;
  const h = Math.min(site.h, 4.6 + roll(2) * 0.9 + (site.level - 1) * 1.2);
  const w = Math.min(plotW - 1.4, 14) * (0.88 + roll(3) * 0.12);
  const d = Math.min(plotD - 3.4, 13);
  const front = Math.min(6, (plotD - d) * 0.7);
  const z = plotD / 2 - front - d / 2;
  const face = z + d / 2;
  const side = roll(1) > 0.5 ? 1 : -1;
  add(site, roll(4) > 0.5 ? 'wall2' : 'wall', [0, 0, z, w, h, d]);
  // Some have one ridge to the street, some two smaller ones side by side.
  const bays = w > 9 && roll(5) > 0.5 ? 2 : 1;
  for (let i = 0; i < bays; i += 1) {
    add(site, 'roof', [((i + 0.5) / bays - 0.5) * w, h, z, w / bays + 0.4, Math.min(2.4, w * 0.22), d + 0.5], { kind: 'gable', ridge: 'z' });
  }
  add(site, 'steel', [side * w * 0.16, 0, face + 0.07, Math.min(3.6, w * 0.45), 3.3, 0.16]);
  add(site, 'accent', [side * w * 0.16, 3.4, face + 0.1, Math.min(4.2, w * 0.55), 0.35, 0.22]);
  add(site, 'door', [-side * w * 0.33, 0, face + 0.07, 1.1, 2.3, 0.18]);
  for (const at of [-1, 1]) add(site, 'glass', [at * (w / 2 + 0.02), h - 1.5, z, 0.1, 0.8, d * 0.8]);
  const pipe = h + 2.2;
  add(site, 'steel', [-side * w * 0.3, 0, z - d * 0.25, 0.7, pipe + 0.8, 0.7], { kind: 'drum' });
  add(site, 'dark', [side * w * 0.16, 0, face + (front - 0.1) / 2, Math.min(4, w * 0.5), 0.07, front - 0.1], { yard: true });
  stores(site, face, front, -side);
  fence(site);
  return { parts: site.parts, body: { x: 0, z, w, d, h: site.h }, frame: { x: 0, z, w, d, h }, lit: [], smoke: [{ x: -side * w * 0.3, y: pipe + 0.8, z: z - d * 0.25, radius: 0.5 }] };
}

/** Crates and a container standing on the working side of the yard. */
function stores(site: Site, face: number, front: number, side: number): void {
  const { plotW, roll } = site;
  if (front < 2.6) return;
  const x = side * plotW * 0.27;
  add(site, 'trunk', [x, 0, face + 1.1, 1.3, 1.1, 1.1], { yard: true });
  add(site, 'path', [x + side * 1.3, 0, face + 1, 0.9, 0.8, 0.9], { yard: true });
  if (plotW > 15 && front > 4) add(site, roll(8) > 0.5 ? 'accent' : 'door', [x, 0, face + 3.4, 5.4, 2.3, 2.2], { yard: true });
}

/** A works fence round the sides and back: the street side stays open for the lorries. */
function fence(site: Site): void {
  const { plotW, plotD } = site;
  const x = plotW / 2 - PLOT_EDGE;
  const z = plotD / 2 - PLOT_EDGE;
  for (const side of [-1, 1]) add(site, 'steel', [side * x, 0, 0, 0.1, 1.3, z * 2], { yard: true });
  add(site, 'steel', [0, 0, -z, x * 2, 1.3, 0.1], { yard: true });
}

/** A factory: a hall under a row of ridges, stacks, tanks and loading doors. A plant has more of each. */
function factory(site: Site, big: boolean): HomeShape {
  const { roll, plotW, plotD } = site;
  const h = Math.min(site.h, 8 + (site.level - 1) * 1.6);
  const roomy = plotW > 15;
  const w = (plotW - 1.6) * (roomy ? 0.74 : 1);
  const d = Math.min(plotD - 3.2, 26);
  const front = Math.min(6, (plotD - d) * 0.8);
  const side = roll(1) > 0.5 ? 1 : -1;
  const x = roomy ? (-side * (plotW - 1.6 - w)) / 2 : 0;
  const z = plotD / 2 - front - d / 2;
  const face = z + d / 2;
  add(site, 'wall', [x, 0, z, w, h, d]);
  const ridges = Math.max(1, Math.min(4, Math.round(d / 6)));
  for (let i = 0; i < ridges; i += 1) {
    add(site, 'roof', [x, h, z - d / 2 + (d / ridges) * (i + 0.5), w + 0.4, 1.8, d / ridges], { kind: 'gable', ridge: 'x' });
  }
  add(site, 'accent', [x, h - 0.9, z, w + 0.16, 0.5, d + 0.16]);
  add(site, 'glass', [x, h - 2.6, z, w + 0.1, 1, d * 0.86]);
  add(site, 'glass', [x, h - 2.6, face + 0.03, w * 0.86, 1, 0.12]);
  const doors = Math.max(1, Math.min(3, Math.floor(w / 6)));
  for (let i = 0; i < doors; i += 1) {
    const at = x + ((i + 0.5) / doors - 0.5) * w;
    add(site, 'steel', [at, 0, face + 0.07, Math.min(3.2, w * 0.5), 3.4, 0.16]);
    add(site, 'trim', [at, 3.6, face + 0.6, Math.min(3.8, w * 0.6), 0.22, 1.2]);
  }
  add(site, 'dark', [x, 0, face + (front - 0.1) / 2, w, 0.07, front - 0.1], { yard: true });

  const smoke: NonNullable<HomeShape['smoke']> = [];
  const stacks = big && plotD > 15 ? 2 : 1;
  const stackX = roomy ? x + side * (w / 2 + 1.5) : x + side * (w / 2 - 1.4);
  const wide = big ? 2 : 1.5;
  for (let i = 0; i < stacks; i += 1) {
    const at = z - d / 2 + 1.6 + i * 4;
    const tall = h + (big ? 9 : 6) + roll(20 + i) * 2;
    add(site, 'brick', [stackX, 0, at, wide, tall, wide], { kind: 'drum' });
    add(site, 'trim', [stackX, tall - 1.2, at, wide + 0.16, 0.6, wide + 0.16], { kind: 'drum' });
    smoke.push({ x: stackX, y: tall, z: at, radius: big ? 0.9 : 0.7 });
  }
  if (roomy && plotD > 15) {
    const tanks = big ? 2 : 1;
    const size = Math.min(3.2, plotW - 1.6 - w - 0.5);
    for (let i = 0; i < tanks; i += 1) {
      const at = face - size / 2 - i * (size + 0.7);
      add(site, 'steel', [x + side * (w / 2 + size / 2 + 0.3), 0, at, size, 4.4 + roll(30 + i), size], { kind: 'drum' });
    }
    if (big) add(site, 'steel', [x + side * (w / 2 + size / 2 + 0.3), 5, z, 0.4, 0.4, d * 0.8]);
  }
  fence(site);
  return { parts: site.parts, body: { x, z, w, d, h: site.h }, frame: { x, z, w, d, h }, lit: [], smoke };
}
