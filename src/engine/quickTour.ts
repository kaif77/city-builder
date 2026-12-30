import data from '../data/quickTour.json';

/** The quick tour of the screen (tutorial.md §22): which cards there are and where each one stands. */

export interface TourStop {
  id: string;
  /** The first of these that is on the screen is lit; none means the card stands in the middle. */
  at: string[];
  picture?: string;
}

export const TOUR = data as { stops: TourStop[]; lightPadding: number; cardGap: number; screenEdge: number; followMs: number };

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** One box round all of them, or null when none can be seen. */
export function boxAround(boxes: readonly Box[]): Box | null {
  const seen = boxes.filter((box) => box.width > 0 && box.height > 0);
  if (seen.length === 0) return null;
  const left = Math.min(...seen.map((box) => box.left));
  const top = Math.min(...seen.map((box) => box.top));
  return { left, top, width: Math.max(...seen.map((box) => box.left + box.width)) - left, height: Math.max(...seen.map((box) => box.top + box.height)) - top };
}

/** Where the card stands: under the lit thing, else over it, else beside it, and always whole on the screen. */
export function placeCard(lit: Box | null, card: { width: number; height: number }, screen: { width: number; height: number }): { left: number; top: number } {
  const edge = TOUR.screenEdge;
  const gap = TOUR.cardGap;
  const keep = (value: number, size: number, room: number) => Math.round(Math.max(edge, Math.min(value, room - size - edge)));
  const middle = { left: keep((screen.width - card.width) / 2, card.width, screen.width), top: keep((screen.height - card.height) / 2, card.height, screen.height) };
  if (!lit) return middle;
  const left = keep(lit.left + lit.width / 2 - card.width / 2, card.width, screen.width);
  const under = lit.top + lit.height + gap;
  if (under + card.height + edge <= screen.height) return { left, top: Math.round(under) };
  const over = lit.top - gap - card.height;
  if (over >= edge) return { left, top: Math.round(over) };
  const top = keep(lit.top + lit.height / 2 - card.height / 2, card.height, screen.height);
  const before = lit.left - gap - card.width;
  if (before >= edge) return { left: Math.round(before), top };
  const after = lit.left + lit.width + gap;
  if (after + card.width + edge <= screen.width) return { left: Math.round(after), top };
  return middle;
}
