import districtsData from '../data/districts.json';
import type { TerrainWorld } from '../engine/world';

/**
 * District name labels (Phase 13B, `districts.md` §12; owner answer 18a).
 *
 * One label per district, at most 64, standing over the middle of the district's cells. The scene
 * draws each as a sprite, and shows them only from the medium zoom out — the same switch the Layers
 * panel offers. This module only works out the text, the colour and where each label stands, so the
 * rule is testable without a WebGL context.
 */

export const LABEL_RULES = {
  maxCount: districtsData.labels.maxCount,
  maxZoomMeters: districtsData.labels.maxZoomMeters,
} as const;

export interface DistrictLabel {
  id: number;
  name: string;
  color: string;
  /** The middle of the district's cells, in cell coordinates (the centre of the label). */
  x: number;
  z: number;
}

/** The labels to draw, in district order, capped at the data file's limit. A nameless district gets none. */
export function districtLabels(world: TerrainWorld): DistrictLabel[] {
  if (world.districts.length === 0) return [];
  const sums = new Map<number, { x: number; z: number; n: number }>();
  for (let index = 0; index < world.districtCells.length; index += 1) {
    const id = world.districtCells[index];
    if (!id) continue;
    const entry = sums.get(id) ?? { x: 0, z: 0, n: 0 };
    entry.x += index % world.size;
    entry.z += Math.floor(index / world.size);
    entry.n += 1;
    sums.set(id, entry);
  }
  const labels: DistrictLabel[] = [];
  for (const district of world.districts) {
    if (labels.length >= LABEL_RULES.maxCount) break;
    const name = district.name.trim();
    if (!name) continue;
    const sum = sums.get(district.id);
    if (!sum) continue;
    labels.push({
      id: district.id,
      name,
      color: district.color,
      x: sum.x / sum.n + 0.5,
      z: sum.z / sum.n + 0.5,
    });
  }
  return labels;
}

/** True when the camera is far enough out for the labels to be worth drawing. */
export function labelsVisibleAt(zoom: number): boolean {
  return zoom >= LABEL_RULES.maxZoomMeters;
}
