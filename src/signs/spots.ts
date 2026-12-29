import type { Box } from '../ui/messageTiming';

const GAP = 8;
const overlaps = (a: Box, b: Box): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/**
 * Where a bubble stands: over its sign, or under it when there is no room above, moved sideways until all of it
 * can be read. `x, y` is the tip of the sign and `sign` its height, in pixels. Null when both spots are taken.
 */
export function bubbleSpot(x: number, y: number, sign: number, size: { width: number; height: number }, area: Box, taken: readonly Box[] = []): Box | null {
  const left = Math.max(area.left, Math.min(area.right - size.width, x - size.width / 2));
  for (const top of [y - sign - GAP - size.height, y + GAP]) {
    const box = { left, top, right: left + size.width, bottom: top + size.height };
    if (top >= area.top && box.bottom <= area.bottom && !taken.some((item) => overlaps(box, item))) return box;
  }
  return null;
}

/** Where an arrow stands: on the edge of the free part of the screen in direction `dx, dy`, or as near to that as there is room. */
export function edgeSpot(dx: number, dy: number, size: number, area: Box, taken: readonly Box[]): { x: number; y: number } | null {
  const half = size / 2;
  const w = area.right - area.left - size;
  const h = area.bottom - area.top - size;
  if (w <= 0 || h <= 0) return null;
  const reach = Math.min(w / 2 / Math.max(1e-6, Math.abs(dx)), h / 2 / Math.max(1e-6, Math.abs(dy)));
  const px = w / 2 + dx * reach;
  const py = h / 2 + dy * reach;
  // The way round the edge, clockwise from the top left corner.
  const start = py <= 0.5 ? px : px >= w - 0.5 ? w + py : py >= h - 0.5 ? w + h + (w - px) : 2 * w + h + (h - py);
  const round = 2 * (w + h);
  const at = (t: number): { x: number; y: number } => {
    const d = ((t % round) + round) % round;
    const [x, y] = d <= w ? [d, 0] : d <= w + h ? [w, d - w] : d <= 2 * w + h ? [2 * w + h - d, h] : [0, round - d];
    return { x: area.left + half + x, y: area.top + half + y };
  };
  for (let away = 0; away <= round / 4; away += size / 2) {
    for (const t of away === 0 ? [start] : [start + away, start - away]) {
      const spot = at(t);
      const box = { left: spot.x - half, right: spot.x + half, top: spot.y - half, bottom: spot.y + half };
      if (!taken.some((item) => overlaps(box, item))) return spot;
    }
  }
  return null;
}
