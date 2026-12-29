import type { LateKind } from '../render/supplyPins';

/** Our own drawings for the later signs, on the same 24 × 24 grid as `utilityIcons.ts`. */
export const MARKS: Record<LateKind, { path: string; color: string }> = {
  // A flame, white on red.
  fire: { path: 'M12.500 1.500C13 6 18.500 8.500 18.500 14.500a6.500 6.500 0 0 1-13 0c0-3 1.500-4.500 2.800-6.500.6 1.600 1.200 2.300 2.200 2.800C10.200 7.500 10.800 4 12.500 1.500Z', color: '#ffffff' },
  // A thermometer.
  ill: { path: 'M9 4.500a3 3 0 0 1 6 0V13a5 5 0 1 1-6 0ZM11 6v8.300a2.800 2.800 0 1 0 2 0V6Z', color: '#b3261e' },
  // A quiet leaf.
  rest: { path: 'M4 20C3 10 9 4 20.500 3.500 21 14 15.500 19.500 7.500 18.300L5.500 21ZM8 16.500 15.500 8.500 7 14.500Z', color: '#5b5a6e' },
  // Two squares that do not match.
  emptying: { path: 'M2.500 2.500h11v3.500h-7.500v7.500h-3.500ZM9.500 9.500h12v12h-12Z', color: '#a04a12' },
  // An arrow going down.
  declining: { path: 'M9 3h6v9h5l-8 9-8-9h5Z', color: '#a04a12' },
  // An arch in the ground, full; and the same with a line of space.
  cemeteryFull: { path: 'M6 18V9a6 6 0 0 1 12 0v9h3v3H3v-3Z', color: '#5b5a6e' },
  cemeteryLow: { path: 'M6 18V9a6 6 0 0 1 12 0v9h3v3H3v-3ZM9 9.500v5h6v-5Z', color: '#5b5a6e' },
  // A car from the front; two of them, one behind the other, when the road is nearly full.
  roadNearFull: { path: 'M4 10 6 5h12l2 5v8h-3v-2H7v2H4ZM7.500 7 6.500 10h11l-1-3ZM6 12v2h3v-2ZM15 12v2h3v-2Z', color: '#b3261e' },
  roadFilling: { path: 'M4 10 6 5h12l2 5v8h-3v-2H7v2H4ZM7.500 7 6.500 10h11l-1-3ZM6 12v2h3v-2ZM15 12v2h3v-2Z', color: '#a8660a' },
  // A house with a cross where its door was.
  abandoned: { path: 'M12 2.500 2 11h3v10h14V11h3ZM8.500 11.500l1.500-1.500 2 2 2-2 1.500 1.500-2 2 2 2-1.500 1.500-2-2-2 2-1.500-1.500 2-2Z', color: '#5d5a57' },
  // A school cap.
  schoolFull: { path: 'M12 4 1 9.500 12 15l8-4v6h2V9.500ZM5.500 13.500V17c2 3 11 3 13 0v-3.500L12 17Z', color: '#2f6f8f' },
  // A tower with a small flame at its foot.
  tallFire: { path: 'M4 2.500h10V11c-2 2-3 4-3 6.500 0 1.500.4 2.800 1 4H4ZM6.500 5v2h2V5ZM10 5v2h2V5ZM6.500 9.500v2h2v-2ZM17.500 11c.3 2.500 3.500 4 3.500 7a3.700 3.700 0 0 1-7.400 0c0-3 3-4 3.900-7Z', color: '#a8660a' },
};
