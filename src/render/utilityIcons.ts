import type { UtilityCategoryId } from '../engine/utilities';

/**
 * Our own marks for the four utilities, on a 24 × 24 grid. The top bar draws them as SVG and the map
 * pins draw the same path on a canvas, so a pin and its meter always match.
 */
export const UTILITY_MARK: Record<UtilityCategoryId, { path: string; color: string }> = {
  power: { path: 'M13.5 2.5 5 13.5h5.5L9.5 21.5 19 10h-6Z', color: '#c98a00' },
  water: { path: 'M12 2.5C8.5 7.5 5.5 11 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 11 15.5 7.5 12 2.5Z', color: '#2274b8' },
  sewage: { path: 'M3 4h7v4h7a4 4 0 0 1 4 4v3h-6v-2H8a5 5 0 0 1-5-5ZM15 17h6v3h-6Z', color: '#7a5636' },
  garbage: { path: 'M4 6h5V4h6v2h5v2.5H4ZM5.5 10h13L17.5 21h-11Z', color: '#4d6b45' },
};

/** The mark of a broken road: two road ends with a hole between them. White on red, so it is never taken for a utility. */
export const BREAK_MARK = 'M1.5 7.5h8L7 12l2.5 4.5h-8ZM22.5 7.5h-8L17 12l-2.5 4.5h8Z';
