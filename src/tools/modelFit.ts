// Pure helpers for the art-test preview sheet: fit a model to its catalogue
// footprint and check it against the art quality bar (building-catalog.md §16).

export interface Footprint {
  w: number;
  d: number;
}

export interface Size3 {
  x: number;
  y: number;
  z: number;
}

export interface ModelStats {
  triangles: number;
  size: Size3; // size after fitting, in metres
  textured: boolean;
  emissive: boolean;
  meshes: number;
  category?: string;
  /** Triangles per detail level, close to far (empty if none). */
  lodTriangles?: number[];
  /** Number of colour versions. */
  variants?: number;
}

export interface CheckResult {
  id: string;
  label: string;
  pass: boolean;
  detail: string;
}

/** Share of the lot edge kept free so buildings do not touch their neighbours. */
export const LOT_MARGIN = 0.06;

/**
 * Uniform scale that makes the model's ground plan fit inside its lot
 * (footprint cells x cellMeters, minus a small margin), keeping proportions.
 */
export function fitScale(raw: Size3, footprint: Footprint, cellMeters: number): number {
  if (!(raw.x > 0) || !(raw.z > 0)) return 1;
  const usableW = footprint.w * cellMeters * (1 - LOT_MARGIN * 2);
  const usableD = footprint.d * cellMeters * (1 - LOT_MARGIN * 2);
  return Math.min(usableW / raw.x, usableD / raw.z);
}

/**
 * If the model is longer in depth than width but its lot is wider than deep
 * (or the other way round), turn it a quarter so it uses the lot well.
 */
export function needsQuarterTurn(raw: Size3, footprint: Footprint): boolean {
  if (footprint.w === footprint.d) return false;
  return footprint.w > footprint.d ? raw.z > raw.x * 1.15 : raw.x > raw.z * 1.15;
}

export function checkModel(
  stats: ModelStats,
  footprint: Footprint,
  cellMeters: number,
  triangleBudget: number,
): CheckResult[] {
  const lotW = footprint.w * cellMeters;
  const lotD = footprint.d * cellMeters;
  const fill = (stats.size.x * stats.size.z) / (lotW * lotD);
  const fits = stats.size.x <= lotW + 1e-6 && stats.size.z <= lotD + 1e-6;
  return [
    {
      id: 'triangles',
      label: 'Triangle budget',
      pass: stats.triangles > 0 && stats.triangles <= triangleBudget,
      detail: `${stats.triangles.toLocaleString('en')} / ${triangleBudget.toLocaleString('en')}`,
    },
    {
      id: 'footprint',
      label: 'Fits its lot',
      pass: fits && fill >= 0.35,
      detail: `${stats.size.x.toFixed(1)} × ${stats.size.z.toFixed(1)} m on a ${lotW} × ${lotD} m lot (${Math.round(fill * 100)}% used)`,
    },
    {
      id: 'textured',
      label: 'Has textures',
      pass: stats.textured,
      detail: stats.textured ? 'colour texture found' : 'no colour texture',
    },
    {
      id: 'night',
      label: 'Night lights (glow)',
      pass: stats.emissive,
      detail: stats.emissive ? 'glow map found' : 'no glow map: we add lit windows in clean-up',
    },
    lodCheck(stats.lodTriangles ?? []),
    {
      id: 'variants',
      label: 'Colour versions',
      pass: (stats.variants ?? 1) >= 2 || !['housing', 'shops'].includes(stats.category ?? ''),
      detail: `${stats.variants ?? 1} version(s)${['housing', 'shops'].includes(stats.category ?? '') ? ' (homes and shops need 2+)' : ''}`,
    },
  ];
}

/** 3 detail levels, each with fewer triangles than the one before. */
export function lodCheck(levels: number[]): CheckResult {
  const ok = levels.length === 3 && levels[1] < levels[0] && levels[2] < levels[1] && levels[2] > 0;
  return {
    id: 'lods',
    label: '3 detail levels',
    pass: ok,
    detail: levels.length ? levels.map((n) => n.toLocaleString('en')).join(' → ') : 'none yet',
  };
}
