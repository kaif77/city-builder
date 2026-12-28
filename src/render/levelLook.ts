import { hash01 } from './hash01';
import type { HomeColour, HomePart, HomeShape } from './plotParts';

/**
 * What an upgrade adds to a building that grew on a zone (owner request 2026-12-28: "make each level look
 * different"). Every level keeps all of the one before it, so a player can read the level from the map:
 *   2  flower beds at the street, and a sign, a roof garden or roof vents by type; hedges for a pitched-roof home
 *   3  lamps at the street, and flags, solar panels or a water tower by type; a garden arch for a pitched-roof home
 *   4  (homes) a corner turret on a pitched roof, a top storey on a flat one
 *   5  (homes) a second turret or a mast, and a coloured crown
 * They stand on and around the biggest model of the plot. Same plot frame as `plotParts.ts`; nothing leaves the plot.
 */
export function dressLevel(shape: HomeShape, typeId: string, seed: number, plotW: number, plotD: number, level: number): HomeShape {
  if (level <= 1) return shape;
  const { top } = shape;
  const { x, z, w, d, h } = shape.body;
  const face = z + d / 2;
  const s = hash01(seed + 104729) > 0.5 ? 1 : -1;
  const parts: HomePart[] = [...shape.parts];
  const add = (colour: HomeColour, at: [number, number, number], size: [number, number, number], more: Partial<HomePart> = {}) =>
    parts.push({ kind: 'box', x: at[0], y: at[1], z: at[2], w: size[0], h: size[1], d: size[2], colour, ...more });
  const curb = plotD / 2;

  for (const sx of [-1, 1]) {
    add('accent', [sx * plotW * 0.36, 0, curb - 0.75], [Math.min(2.2, plotW * 0.16), 0.45, 0.8], { yard: true });
  }
  if (level >= 3) {
    for (const sx of [-1, 1]) {
      const post = sx * (plotW / 2 - 0.7);
      add('steel', [post, 0, curb - 0.7], [0.16, 3.2, 0.16], { yard: true });
      add('trim', [post, 3.2, curb - 0.7], [0.5, 0.5, 0.5], { yard: true });
    }
  }

  if (typeId === 'shops') {
    // A blank board on two posts, wider at the top level, with flags beside it.
    const board = top.w * (level >= 3 ? 0.55 : 0.36);
    const at = top.z + top.d * 0.36;
    for (const sx of [-1, 1]) add('steel', [top.x + sx * board * 0.4, top.y, at], [0.2, 1.4, 0.2]);
    add('accent', [top.x, top.y + 0.9, at], [board, 1.8, 0.3]);
    add('trim', [top.x, top.y + 1.2, at + 0.12], [board * 0.88, 1.2, 0.2]);
    if (level >= 3) {
      for (const sx of [-1, 1]) {
        add('steel', [top.x + sx * top.w * 0.44, top.y, at], [0.14, 4, 0.14]);
        add('door', [top.x + sx * (top.w * 0.44 - 0.6), top.y + 3, at], [1.1, 0.8, 0.08]);
      }
    }
  } else if (typeId === 'industry') {
    for (const part of [-0.3, 0, 0.3]) add('steel', [x + part * w, h, z], [1.1, 2.6, 1.1]);
    if (level >= 3) {
      const tx = x + s * Math.max(0, w / 2 - 1.6);
      const tz = face - Math.min(1.6, d / 2);
      add('steel', [tx, h, tz], [0.7, 3.4, 0.7]);
      add('accent', [tx, h + 3.4, tz], [2.6, 2.4, 2.6], { kind: 'drum' });
    }
  } else if (top.flat) {
    add('hedge', [top.x - s * top.w * 0.24, top.y, top.z + top.d * 0.32], [top.w * 0.38, 0.6, top.d * 0.24]);
    add('leaf', [top.x - s * top.w * 0.24, top.y + 0.3, top.z + top.d * 0.32], [1.6, 1.9, 1.6], { kind: 'blob' });
    if (level >= 3) {
      for (const row of [0.22, 0.32, 0.42]) add('glass', [top.x + s * top.w * 0.24, top.y, top.z + top.d * row], [top.w * 0.38, 0.5, top.d * 0.06]);
    }
    if (level >= 4) {
      const loft = top.y + 3.2;
      add('wall2', [top.x, top.y, top.z - top.d * 0.12], [top.w * 0.66, 3.2, top.d * 0.5], { kind: 'walls' });
      add('roof', [top.x, loft, top.z - top.d * 0.12], [top.w * 0.7, 0.4, top.d * 0.54]);
      if (level >= 5) {
        add('accent', [top.x, loft + 0.4, top.z - top.d * 0.12], [Math.min(5, top.w * 0.3), 1.6, Math.min(4, top.d * 0.24)]);
        add('steel', [top.x, loft + 2, top.z - top.d * 0.12], [0.22, 4.5, 0.22]);
      }
    }
  } else {
    for (const sx of [-1, 1]) add('hedge', [sx * (plotW / 2 - 0.55), 0, curb - 2.2], [0.5, 1, 2.4], { yard: true });
    if (level >= 3) {
      for (const sx of [-1, 1]) add('trim', [x + sx * 0.9, 0, curb - 0.6], [0.16, 2.3, 0.16], { yard: true });
      add('trim', [x, 2.3, curb - 0.6], [2.3, 0.18, 0.6], { yard: true });
      add('leaf', [x, 2.3, curb - 0.6], [1.9, 0.8, 1], { kind: 'blob', yard: true });
    }
    // The first turret stands on the open corner, away from a wing or garage.
    const open = x === 0 ? s : Math.sign(x);
    for (const side of level >= 5 ? [open, -open] : level >= 4 ? [open] : []) {
      // It stands a little proud of both walls, so the eaves of the main roof end inside it.
      const proud = Math.min(0.5, plotW / 2 - (side * x + w / 2) - 0.3);
      const tx = x + side * (w / 2 - 1.25 + proud);
      const tz = face - 0.75;
      add('wall2', [tx, 0, tz], [2.5, h + 1.8, 2.5], { kind: 'walls' });
      // The eaves close the pointed roof from below.
      add('trim', [tx, h + 1.65, tz], [2.8, 0.2, 2.8]);
      add('roof', [tx, h + 1.8, tz], [3.1, 3, 3.1], { kind: 'cone' });
      if (level >= 5) add('accent', [tx, h + 1.3, tz], [2.7, 0.5, 2.7]);
    }
  }
  return { ...shape, parts };
}
