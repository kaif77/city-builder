/**
 * The light parts drawn around the catalogue models on a zoned plot: gardens, car parks, plinths, and what an
 * upgrade adds (`levelLook.ts`). They go into the merged building mesh, so a plot costs no extra draw call.
 *
 * Everything is in the plot's own frame, in metres: x runs along the street, +z is the street side, (0, 0) is
 * the middle of the plot. `buildingMesh.ts` turns it to the real street and draws it.
 */
export type HomeColour =
  | 'wall' | 'wall2' | 'roof' | 'door' | 'trim' | 'stone' | 'brick' | 'path' | 'hedge' | 'leaf' | 'trunk'
  | 'accent' | 'glass' | 'steel' | 'dark' | 'carRed' | 'carBlue' | 'carCream' | 'carGreen';

export interface HomePart {
  /** `walls` carry windows; `cone` and `blob` are plants, `drum` is round. */
  kind: 'walls' | 'box' | 'cone' | 'blob' | 'drum';
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  colour: HomeColour;
  /** Stands on the ground of the yard, not on the house's own level floor. */
  yard?: boolean;
}

interface Walls { x: number; z: number; w: number; d: number; h: number }

export interface HomeShape {
  parts: HomePart[];
  /** The walls of the biggest model on the plot: what the marks and an upgrade's additions sit on. */
  body: Walls;
  /** Its roof. */
  top: { x: number; y: number; z: number; w: number; d: number; flat: boolean };
  /** The models' own lots: on a slope each stands on a stone plinth of this size. */
  plinths: Array<{ x: number; z: number; w: number; d: number }>;
}

/** Nothing is drawn closer than this to the edge of the plot. */
export const PLOT_EDGE = 0.35;
